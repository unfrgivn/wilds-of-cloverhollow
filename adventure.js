import {initial,advance,song} from './quest.js';

const frog={name:'Fountain Frog',x:0,z:0,r:4.1,event:'talk'};
const bells=[[-7,-32],[6,-34],[-3,-41]].map(([x,z],i)=>({
  name:['Rose bell','Sun bell','Sky bell'][i],x,z,r:2.45,event:song[i]
}));
const friend={name:'Raccoon',x:2,z:-44,r:2.7,event:'meet'};
const pitches=[523,659,784];
let context;
function play(...frequencies) {
  if(!window.AudioContext) return;
  context??=new AudioContext();
  context.resume();
  frequencies.forEach((hz,i)=>{
    const voice=context.createOscillator(),gain=context.createGain();
    const t=context.currentTime+i*.17;
    voice.frequency.value=hz;
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.1,t+.015);
    gain.gain.exponentialRampToValueAtTime(.001,t+.85);
    voice.connect(gain).connect(context.destination);
    voice.start(t);voice.stop(t+.87);
  });
}

export function adventure(p) {
  const el=id=>document.getElementById(id);
  const label=(id,value)=>{if(el(id).textContent!==value) el(id).textContent=value;};
  const distance=target=>Math.hypot(p.x-target.x,p.z-target.z);
  let state=initial(),beat=0,alert=0,needle=0;
  const busy=()=>state.phase==='calm';
  function announce(message,duration=3) {
    label('voice',message);
    alert=duration;
  }
  function nearby() {
    const options=state.phase==='bells'?bells:state.phase==='meet'?[friend]:[frog];
    return options.find(item=>distance(item)<=item.r);
  }
  function act() {
    if(busy()) {
      if(beat<.3) return;
      const hit=Math.abs(needle-.5)<=.16;
      state=advance(state,hit?'hit':'miss');
      beat=0;
      if(!hit) {play(247);announce('Maddie: Wait for the green part!',1.2);}
      else if(busy()) {play(pitches[state.hits-1]);announce('A softer breath…',.8);}
      else {play(...pitches,1046);announce('Raccoon: I remember that song! Thank you, Fae.');}
      return;
    }
    const target=nearby();
    if(!target || state.phase==='done') return;
    state=advance(state,target.event);
    if(state.phase==='done') {
      play(659,784,1046,1318);
      announce('Fountain Frog: The park is singing again! Take this Star Gem.',5);
    } else if(target===frog) {
      play(...pitches);
      announce('Fountain Frog: Raccoon lost his lullaby! Cross the bridge. Ring Rose, Sun, then Sky.',6);
    } else if(target===friend) {
      beat=0; play(392);
      announce('Maddie: Play the lullaby with me.',2);
    } else if(!state.notes) {
      play(330,247); announce('That tune slipped away. Start with Rose.');
    } else {
      play(pitches[state.notes-1]);
      announce(state.notes===3?'The bells sing together. A little face peeks out…':`${target.name}  ♪  ${state.notes} / 3`,1.8);
    }
  }
  function tick(dt,yaw) {
    alert-=dt;
    el('voice').hidden=alert<=0;
    const {phase,notes,hits}=state;
    const park=p.z<-25,bridge=p.z<-13 && !park;
    label('area',park?'Meadow Park':bridge?'Clover Crossing':'Fountain Plaza');
    const site=nearby();
    const target=phase==='bells'?bells[notes]:phase==='meet'?friend:frog;
    let goal=`Talk to ${target.name}`;
    let waypoint=target;
    if(phase==='bells') {
      goal=park?`Ring the ${target.name}  ·  ${notes}/3`:'Cross the bridge to Meadow Park';
      if(!park) waypoint={x:0,z:p.z>-7?-8:-26};
      if(p.z>-.8 && Math.abs(p.x)<3.1) waypoint={x:p.x<0?-3.4:3.4,z:0};
    }
    if(phase==='home' && p.z<-9) {waypoint={x:0,z:park?-25:-8};goal='Return to Fountain Frog';}
    if(phase==='done') goal='★  Star Gem earned  ·  Lullaby restored';
    if(busy()) goal=`Calm Raccoon  ·  ${hits}/3`;
    label('goal',goal);
    el('arrow').hidden=busy() || phase==='done' || distance(target)<=target.r;
    el('arrow').style.transform=`rotate(${Math.atan2(waypoint.x-p.x,p.z-waypoint.z)+yaw}rad)`;
    el('prompt').hidden=!site || busy() || phase==='done';
    if(site) label('action',`${bells.includes(site)?'Ring':'Talk to'} ${site.name}`);
    el('rhythm').hidden=!busy();
    if(busy()) {
      beat+=dt;
      needle=(1-Math.cos(beat*(2.6+hits*.25)))/2;
      el('needle').style.left=`${needle*100}%`;
    }
    return {...state,needle};
  }
  return {tick,act,busy};
}
