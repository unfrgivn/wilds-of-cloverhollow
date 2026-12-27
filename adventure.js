import {initial,ready,advance,song} from './quest.js';
import {RACCOON,ARENA_RADIUS,combatView,createCombat,distanceToRaccoon,stepCombat} from './combat.js';
import {combatFx} from './combat-fx.js';

const EMPTY={attackPose:0,specialPose:0,charge:0,calm:0,shots:0,specials:0,hitsTaken:0,dodges:0,pulse:null};
const frog={name:'Fountain Frog',x:0,z:0,r:4.1,event:'talk'};
const bells=[[-7,-32],[6,-34],[-3,-41]].map(([x,z],i)=>({
  name:['Rose bell','Sun bell','Sky bell'][i],x,z,r:2.45,event:song[i],
}));
const friend={name:'Raccoon',x:RACCOON.x,z:RACCOON.z,r:RACCOON.r,event:'meet'};
const pitches=[523,659,784];
const scale=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51];

let context;
function audio() {
  if(typeof window==='undefined') return null;
  const Ctor=window.AudioContext||window.webkitAudioContext;
  if(!Ctor) return null;
  context??=new Ctor();
  if(context.state==='suspended') context.resume();
  return context;
}
function tone(hz,at=0,{gain=.1,decay=.85,type='sine'}={}) {
  const ctx=audio();
  if(!ctx) return;
  const voice=ctx.createOscillator(),amp=ctx.createGain();
  const t=ctx.currentTime+at;
  voice.type=type;
  voice.frequency.value=hz;
  amp.gain.setValueAtTime(.001,t);
  amp.gain.exponentialRampToValueAtTime(gain,t+.015);
  amp.gain.exponentialRampToValueAtTime(.001,t+decay);
  voice.connect(amp).connect(ctx.destination);
  voice.start(t);
  voice.stop(t+decay+.02);
}
function play(...frequencies) { frequencies.forEach((hz,i)=>tone(hz,i*.17)); }
function blip(hz,gain=.03,decay=.18,type='triangle',at=0) { tone(hz,at,{gain,decay,type}); }

export function adventure(p,scene) {
  const el=id=>document.getElementById(id);
  const label=(id,value)=>{const node=el(id); if(node && node.textContent!==value) node.textContent=value;};
  const distance=target=>Math.hypot(p.x-target.x,p.z-target.z);
  // `?battle` jumps straight to the raccoon with the bells already rung.
  const shortcut=typeof location!=='undefined' && new URLSearchParams(location.search).has('battle');
  let state=shortcut?ready():initial();
  let battle=null,last={...EMPTY},alert=0,hintTimer=0,hintText='',hintMood='',time=0,inFight=false;
  const fx=scene?combatFx(scene):null;
  const battlePanel=el('battle'),calmMeter=el('calm-meter'),calmFill=el('calm-fill');
  const pips=el('charge-pips')?[...el('charge-pips').children]:[];
  const busy=()=>state.phase==='calm';

  function announce(message,duration=3) {
    label('voice',message);
    alert=duration;
  }
  function nearby() {
    if(busy() || state.phase==='done') return undefined;
    const options=state.phase==='bells'?bells:state.phase==='meet'?[friend]:[frog];
    return options.find(item=>distance(item)<=item.r);
  }

  function act() {
    if(busy() || state.phase==='done') return;
    const target=nearby();
    if(!target) return;
    if(target===friend) {
      state=advance(state,'meet');
      battle=createCombat();
      last={...EMPTY};
      hintTimer=0;
      fx?.clear();
      play(392,523,659);
      hintTimer=4.5;
      hintText='Maddie: Hold J to sing, Space to jump the rings!';
      hintMood='good';
      return;
    }
    state=advance(state,target.event);
    if(state.phase==='done') {
      play(659,784,1046,1318);
      announce('Fountain Frog: The park is singing again! Take this Star Gem.',5);
    } else if(target===frog) {
      play(...pitches);
      announce('Fountain Frog: Raccoon lost his lullaby! Cross the bridge. Ring Rose, Sun, then Sky.',6);
    } else if(!state.notes) {
      play(330,247);
      announce('That tune slipped away. Start with Rose.');
    } else if(state.phase==='meet') {
      play(...pitches);
      announce('The bells sing together. A little face peeks out…');
    } else {
      play(pitches[state.notes-1]);
      announce(`${target.name}  ♪  ${state.notes} / 3`,1.8);
    }
  }

  function paintBattle(view) {
    const calm=Math.max(0,Math.min(100,view.calm));
    const rounded=Math.round(calm);
    label('calm-value',String(rounded));
    if(calmFill) calmFill.style.width=`${calm}%`;
    if(calmMeter) calmMeter.setAttribute('aria-valuenow',String(rounded));
    if(battlePanel) battlePanel.classList.toggle('high',calm>=80);
    for(let i=0;i<pips.length;i++) {
      const fill=Math.max(0,Math.min(1,view.charge-i));
      pips[i].style.setProperty('--fill',fill.toFixed(3));
      pips[i].classList.toggle('on',fill>=1);
    }
    const singing=!!battle && battle.castTimer>0;
    label('battle-tag',singing?'✦ Star Chorus':`♪ ${view.shots} note${view.shots===1?'':'s'}`);
    label('charge-state',singing?'Singing!':view.charge>=1?'Ready!':'Charging');
    const dist=distanceToRaccoon(p.x,p.z);
    let text='Hold J to play notes · Space jump or step out of rings',mood='';
    if(hintTimer>0) { text=hintText; mood=hintMood; }
    else if(view.pulse && view.pulse.phase==='telegraph') { text='Ring under you! Jump or step out!'; mood='warn'; }
    else if(view.specialPose>.5) { text='Star Chorus! ✦ Keep the lullaby glowing.'; mood='star'; }
    else if(dist>ARENA_RADIUS-1.8) { text='Stay close to Raccoon! The song fades past the golden ring.'; mood='warn'; }
    else if(view.charge>=1) { text='Star Chorus ready · press K to sing it!'; mood='ready'; }
    else if(calm>=75) { text='Almost there… keep the notes coming!'; mood='ready'; }
    const hint=el('battle-hint');
    if(hint) {
      label('battle-hint',text);
      if(hint.dataset.mood!==mood) hint.dataset.mood=mood;
    }
  }

  function tick(dt,yaw=0,input={}) {
    dt=Math.min(Math.max(Number(dt)||0,0),.1);
    time+=dt;
    alert-=dt;
    hintTimer-=dt;
    const voice=el('voice');
    if(voice) voice.hidden=alert<=0;
    const fighting=state.phase==='calm' && !!battle;
    const inPark=p.z<-25,onBridge=p.z<-13 && !inPark;
    label('area',inPark?'Meadow Park':onBridge?'Clover Crossing':'Fountain Plaza');
    let view=last,events=[];

    if(fighting) {
      const result=stepCombat(battle,dt,{x:p.x,y:Number(p.y)||0,z:p.z},{primary:!!input.primary,special:!!input.special});
      battle=result.state;
      events=result.events;
      view=combatView(battle);
      for(const ev of events) {
        if(ev.type==='note') blip(scale[ev.color%scale.length],.026,.18,'triangle');
        else if(ev.type==='pulse-start') { blip(392,.022,.14,'triangle'); blip(392,.02,.14,'triangle',.14); }
        else if(ev.type==='special-start') { blip(659,.04,.32,'triangle'); blip(784,.04,.32,'triangle',.055); blip(988,.04,.36,'triangle',.11); }
        else if(ev.type==='special-hit') play(784,988,1175,1568);
        else if(ev.type==='pulse-hit') {
          // roam.js physics owns the body position, so the setback is the calm
          // loss plus dust, bonk and hint rather than teleporting `p` (which
          // the physics body would snap straight back on the next frame).
          hintTimer=1; hintText='Shake it off! Watch the ring next time.'; hintMood='warn';
          blip(196,.05,.26,'triangle'); blip(147,.035,.32,'triangle',.05);
        } else if(ev.type==='pulse-dodge') {
          hintTimer=.85; hintText=ev.jump?'Nice jump! ♪':'Nice dodge! ♪'; hintMood='good';
          blip(880,.028,.16,'triangle'); blip(1318.5,.026,.2,'triangle',.06);
        } else if(ev.type==='denied') {
          hintTimer=.9; hintText=ev.reason==='charge'?'Star Chorus is still charging…':'One Star Chorus at a time!'; hintMood='';
          blip(220,.02,.12,'triangle');
        }
      }
      if(result.outcome==='victory') {
        last={...view,attackPose:0,specialPose:0,pulse:null};
        play(659,784,1046,1318);
        announce('Raccoon: I remember that song! Thank you, Fae.');
        state=advance(state,'victory');
        battle=null;
      } else if(result.outcome==='withdraw') {
        last={...EMPTY};
        play(294,247);
        announce("Maddie: Stay close to Raccoon! Let's try again.",3);
        state=advance(state,'withdraw');
        battle=null;
      } else last=view;
    } else {
      if(last.attackPose||last.specialPose) last={...last,attackPose:Math.max(0,last.attackPose-dt*5),specialPose:Math.max(0,last.specialPose-dt*2.8),pulse:null};
      view=last;
    }

    const inBattle=state.phase==='calm' && !!battle;
    if(inFight!==inBattle) {
      inFight=inBattle;
      if(typeof document!=='undefined') document.body.classList.toggle('in-fight',inBattle);
    }
    if(battlePanel) battlePanel.hidden=!inBattle;
    if(inBattle) paintBattle(view);

    const phase=state.phase,notes=state.notes;
    const site=nearby();
    const target=phase==='bells'?bells[notes]:phase==='meet'?friend:frog;
    let goal='',waypoint=target;
    if(phase==='calm') goal=`Calm Raccoon  ·  ${Math.round(view.calm)}/100`;
    else if(phase==='done') goal='★  Star Gem earned  ·  Lullaby restored';
    else if(phase==='meet') {
      goal=inPark?'Start the lullaby with Raccoon':'Cross the bridge to Meadow Park';
      waypoint=inPark?friend:{x:0,z:p.z>-7?-8:-26};
    } else if(phase==='home') {
      if(p.z<-9) { waypoint={x:0,z:inPark?-25:-8}; goal='Return to Fountain Frog'; }
      else goal='Talk to Fountain Frog';
    } else if(phase==='talk') goal='Talk to Fountain Frog';
    else {
      goal=inPark?`Ring the ${target.name}  ·  ${notes}/3`:'Cross the bridge to Meadow Park';
      if(!inPark) waypoint={x:0,z:p.z>-7?-8:-26};
      if(p.z>-.8 && Math.abs(p.x)<3.1) waypoint={x:p.x<0?-3.4:3.4,z:0};
    }
    label('goal',goal);

    const arrow=el('arrow');
    arrow.hidden=inBattle || phase==='done' || distance(target)<=target.r;
    if(!arrow.hidden) arrow.style.transform=`rotate(${Math.atan2(waypoint.x-p.x,p.z-waypoint.z)+yaw}rad)`;

    const prompt=el('prompt');
    prompt.hidden=inBattle || !site;
    if(site) {
      const verb=phase==='meet'?'Play with':bells.includes(site)?'Ring':'Talk to';
      label('action',`${verb} ${site.name}`);
    }

    if(fx) fx.update(dt,time,{...view,phase:state.phase,inBattle,events},p,scene.userData.camera);
    return {...state,...last};
  }
  return {tick,act,busy};
}
