import * as T from 'three';
import {RACCOON,ARENA_RADIUS} from './combat.js';

const NOTE_PALETTE=[0xff6f91,0xffb347,0x63d68d,0x56b8ff,0xb388ff,0xff8a5c];
const STAR_PALETTE=[0xffd75e,0xff9ec4,0x9af0d0,0x8fd8ff,0xd7b3ff,0xffffff];
const TAU=Math.PI*2;

// Three.js visuals for the raccoon lullaby battle. Purely presentational: it
// reads combat events/state and never changes gameplay. Everything is pooled.
export function combatFx(scene) {
  let seed=20261222;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const tint=(color,opacity=1,blending=T.NormalBlending)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,blending});
  const group=new T.Group();
  group.name='lullaby-fx';
  scene.add(group);

  const sphere=new T.SphereGeometry(1,10,7);
  const gem=new T.OctahedronGeometry(1,0);
  const thinRing=new T.RingGeometry(.975,1,96); thinRing.rotateX(-Math.PI/2);
  const ringGeo=new T.RingGeometry(.92,1,56); ringGeo.rotateX(-Math.PI/2);
  const disc=new T.CircleGeometry(1,48); disc.rotateX(-Math.PI/2);
  const GOLD=new T.Color(0xffdf8a), CORAL=new T.Color(0xff856e);

  // Warm boundary ring: the lullaby stays alive while Fae is inside it.
  const arena=new T.Mesh(thinRing,tint(0xffdf8a,.26));
  arena.position.set(RACCOON.x,.045,RACCOON.z);
  arena.scale.set(ARENA_RADIUS,1,ARENA_RADIUS);
  arena.visible=false; arena.renderOrder=2;
  group.add(arena);

  // Raccoon's repeating ground pulse, driven directly by state.pulse.
  const pulseBack=new T.Mesh(ringGeo,tint(0x5b2946,.62));
  const pulseEdge=new T.Mesh(ringGeo,tint(0xff7d42,.95));
  const pulseFill=new T.Mesh(disc,tint(0xff843d,.2));
  const pulseWaveA=new T.Mesh(ringGeo,tint(0xffd75e,.9));
  const pulseWaveB=new T.Mesh(ringGeo,tint(0xff8f7a,.7));
  for(const m of [pulseBack,pulseEdge,pulseFill,pulseWaveA,pulseWaveB]) { m.visible=false; m.renderOrder=4; group.add(m); }
  pulseBack.renderOrder=3;

  const rings=Array.from({length:8},()=>{
    const mesh=new T.Mesh(ringGeo,tint(0xffffff,0));
    mesh.visible=false; mesh.renderOrder=3; group.add(mesh);
    return {mesh,active:false,age:0,delay:0,life:1,from:1,to:2,opacity:1};
  });
  function spawnRing(x,z,color,{from=.3,to=2,life=.5,opacity=.8,delay=0,y=.06}={}) {
    const slot=rings.find(r=>!r.active)??rings.reduce((a,b)=>a.age>b.age?a:b);
    Object.assign(slot,{active:true,age:0,delay,life,from,to,opacity});
    slot.mesh.material.color.setHex(color);
    slot.mesh.position.set(x,y,z);
    slot.mesh.scale.setScalar(.001);
    slot.mesh.material.opacity=0;
    slot.mesh.visible=delay<=0;
  }

  const glows=Array.from({length:4},()=>{
    const mesh=new T.Mesh(sphere,tint(0xffe9a0,.3,T.AdditiveBlending));
    mesh.visible=false; mesh.renderOrder=5; group.add(mesh);
    return {mesh,active:false,age:0,life:.45,from:.5,to:2.2,opacity:.32};
  });
  function spawnGlow(x,y,z,color,{from=.5,to=2.2,life=.45,opacity=.32}={}) {
    const slot=glows.find(g=>!g.active)??glows[0];
    Object.assign(slot,{active:true,age:0,life,from,to,opacity});
    slot.mesh.material.color.setHex(color);
    slot.mesh.position.set(x,y,z);
    slot.mesh.visible=true;
  }

  const particles=Array.from({length:46},()=>{
    const mesh=new T.Mesh(gem,tint(0xffffff,1));
    mesh.visible=false; mesh.renderOrder=6; group.add(mesh);
    return {mesh,active:false,age:0,life:1,vx:0,vy:0,vz:0,gravity:0,spin:0,size:.1,drag:0};
  });
  function spawnParticle(x,y,z,vx,vy,vz,color,size,life,{gravity=5,spin=3,drag=.8}={}) {
    const slot=particles.find(p=>!p.active)??particles.reduce((a,b)=>a.age/a.life>b.age/b.life?a:b);
    Object.assign(slot,{active:true,age:0,life,vx,vy,vz,gravity,spin,size,drag});
    slot.mesh.position.set(x,y,z);
    slot.mesh.material.color.setHex(color);
    slot.mesh.material.opacity=1;
    slot.mesh.scale.set(size,size*1.6,size);
    slot.mesh.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    slot.mesh.visible=true;
  }
  function burst(x,y,z,{count=6,colors=STAR_PALETTE,speed=2.2,up=2.4,gravity=5,size=.1,life=.6,drag=.8,spread=.35}={}) {
    for(let i=0;i<count;i++) {
      const a=TAU*rnd(), r=spread+(1-spread)*rnd(), s=speed*(.35+.65*rnd());
      spawnParticle(
        x+(rnd()-.5)*.24, y+(rnd()-.5)*.24, z+(rnd()-.5)*.24,
        Math.cos(a)*s*r, up*(.45+.8*rnd()), Math.sin(a)*s*r,
        colors[Math.floor(rnd()*colors.length)], size*(.6+.7*rnd()), life*(.65+.45*rnd()),
        {gravity,drag,spin:(rnd()-.5)*12},
      );
    }
  }

  // Rainbow lullaby notes with a short beaded trail, arcing to Raccoon.
  const notes=Array.from({length:4},()=>{
    const head=new T.Mesh(sphere,tint(0xffffff,1));
    const halo=new T.Mesh(sphere,tint(0xffffff,.26,T.AdditiveBlending));
    const trail=Array.from({length:5},()=>new T.Mesh(sphere,tint(0xffffff,.6)));
    head.renderOrder=7; halo.renderOrder=6;
    for(const m of [head,halo,...trail]) { m.visible=false; group.add(m); }
    trail.forEach(m=>{ m.renderOrder=6; });
    return {head,halo,trail,active:false,id:0,age:0,life:1,fromX:0,fromZ:0,tx:RACCOON.x,ty:1.02,tz:RACCOON.z+.34,color:0};
  });
  let noteCursor=0;
  const tmp=new T.Vector3();
  function notePoint(n,u,out) {
    const dx=n.tx-n.fromX, dz=n.tz-n.fromZ, len=Math.hypot(dx,dz)||1;
    const bend=Math.sin(Math.PI*u)*Math.min(.6,len*.075+.14);
    const lift=Math.sin(Math.PI*u)*(.42+Math.min(len,9)*.055);
    out.set(n.fromX+dx*u-dz/len*bend,.96+(n.ty-.96)*u+lift,n.fromZ+dz*u+dx/len*bend);
  }
  function hideNote(n) {
    if(!n.active) return;
    n.active=false;
    n.head.visible=n.halo.visible=false;
    for(const bead of n.trail) bead.visible=false;
  }
  function spawnNote(ev) {
    const slot=notes[noteCursor++%notes.length];
    Object.assign(slot,{active:true,id:ev.id,age:0,life:ev.life,fromX:ev.fromX,fromZ:ev.fromZ,tx:ev.x??RACCOON.x,ty:1.02,tz:(ev.z??RACCOON.z)+.34,color:ev.color});
    const color=NOTE_PALETTE[ev.color%NOTE_PALETTE.length];
    slot.head.material.color.setHex(color); slot.halo.material.color.setHex(color);
    slot.trail.forEach((m,i)=>{ m.material.color.setHex(i%2?0xffffff:color); m.material.opacity=.78-i*.13; m.visible=true; });
    slot.head.visible=slot.halo.visible=true;
  }
  function updateNotes(dt,t) {
    for(const n of notes) {
      if(!n.active) continue;
      n.age+=dt;
      if(n.age>=n.life+.03) { hideNote(n); continue; }
      const u=Math.min(1,n.age/n.life);
      notePoint(n,u,tmp);
      n.head.position.copy(tmp); n.halo.position.copy(tmp);
      const beat=1+.12*Math.sin(t*32+n.id);
      n.head.scale.setScalar(.18*beat); n.halo.scale.setScalar(.3*beat);
      n.head.rotation.y=n.age*14; n.head.rotation.x=n.age*8;
      for(let i=0;i<n.trail.length;i++) {
        notePoint(n,Math.max(0,u-(i+1)*.08),tmp);
        const bead=n.trail[i];
        bead.position.copy(tmp);
        bead.scale.setScalar((.13-i*.017)*(.45+.55*Math.min(1,u*5)));
      }
    }
  }

  function onImpact(ev) {
    const note=notes.find(n=>n.active&&n.id===ev.id);
    if(note) hideNote(note);
    const color=NOTE_PALETTE[(ev.color??0)%NOTE_PALETTE.length];
    const x=ev.x??RACCOON.x, z=(ev.z??RACCOON.z)+.3;
    spawnRing(x,z,color,{from:.32,to:1.02,life:.3,opacity:.72,y:.07});
    burst(x,1.02,z,{count:6,colors:[color,0xffffff,0xffe28a],speed:2.1,up:2.1,gravity:4,size:.085,life:.5,drag:1.1});
  }
  function onCast(ev,p) {
    const x=Number.isFinite(ev.x)?ev.x:p.x, z=Number.isFinite(ev.z)?ev.z:p.z;
    spawnRing(x,z,0xffd75e,{from:.3,to:1.25,life:.32,opacity:.82,y:.06});
    spawnRing(x,z,0xfff0b0,{from:.15,to:.8,life:.26,opacity:.55,y:.08,delay:.05});
    for(let i=0;i<5;i++) {
      const a=TAU*(i+rnd()*.6)/5;
      spawnParticle(x+Math.cos(a)*.45,.35+rnd()*.3,z+Math.sin(a)*.45,Math.cos(a)*.5,1.7+rnd()*1.2,Math.sin(a)*.5,STAR_PALETTE[i%STAR_PALETTE.length],.07+rnd()*.04,.5+rnd()*.25,{gravity:-1.2,drag:1.2,spin:6});
    }
  }
  // Star Chorus: a golden bloom, stacked rainbow shockwaves and plenty of stars.
  function onChorus(ev,p) {
    const x=ev.x??RACCOON.x, z=ev.z??RACCOON.z;
    spawnGlow(x,1,z,0xffe9a0,{from:.3,to:1.25,life:.3,opacity:.24});
    spawnRing(x,z,0xffd75e,{from:.45,to:5.2,life:.62,opacity:.95});
    spawnRing(x,z,0xff9ec4,{from:.3,to:4.1,life:.78,opacity:.8,delay:.09});
    spawnRing(x,z,0x9af0d0,{from:.25,to:3.2,life:.9,opacity:.65,delay:.18});
    spawnRing(x,z,0x8fd8ff,{from:.2,to:2.4,life:.5,opacity:.6,delay:.06});
    burst(x,1.05,z,{count:12,colors:STAR_PALETTE,speed:4.6,up:4.4,gravity:4.2,size:.14,life:.95,drag:.7,spread:.4});
    for(let i=0;i<8;i++) {
      const a=TAU*(i+rnd()*.5)/8, r=1.2+rnd()*1.4;
      spawnParticle(x+Math.cos(a)*r*.55,.5+rnd()*.6,z+Math.sin(a)*r*.55,Math.cos(a)*.35,.9+rnd()*.8,Math.sin(a)*.35,STAR_PALETTE[(i+2)%STAR_PALETTE.length],.085+rnd()*.05,1.15+rnd()*.45,{gravity:-.5,drag:.9,spin:5});
    }
    if(p) spawnRing(p.x,p.z,0xffe6a0,{from:.3,to:1.4,life:.4,opacity:.6,y:.07});
  }
  function onDodge(ev,p) {
    const x=p.x, z=p.z;
    spawnRing(x,z,ev.jump?0x9af0d0:0x8fd8ff,{from:.25,to:.95,life:.3,opacity:.72,y:.07});
    for(let i=0;i<5;i++) {
      const a=TAU*rnd();
      spawnParticle(x+Math.cos(a)*.25,.55+rnd()*.5,z+Math.sin(a)*.25,Math.cos(a)*.7,1.2+(ev.jump?1.2:0),Math.sin(a)*.7,i%2?0xffd75e:0x9af0d0,.065+rnd()*.035,.45+rnd()*.2,{gravity:2.2,drag:1.4,spin:7});
    }
  }
  function onHurt(p) {
    const x=p.x, z=p.z;
    spawnRing(x,z,0xff8f8a,{from:.3,to:1.35,life:.4,opacity:.6,y:.06});
    burst(x,.5,z,{count:6,colors:[0xffb0a0,0xff8f8a,0xffd9b0],speed:1.8,up:1.8,gravity:4.5,size:.075,life:.5,drag:1.6,spread:.2});
    spawnGlow(x,.7,z,0xffb0a0,{from:.4,to:1.1,life:.25,opacity:.22});
  }
  let cheer=0, cheerGap=0, cheerFlip=false;
  function onVictory(ev,p) {
    cheer=1.7; cheerGap=0;
    onChorus({x:RACCOON.x,z:RACCOON.z},p);
    if(p) {
      spawnRing(p.x,p.z,0xffe6a0,{from:.3,to:2.2,life:.55,opacity:.8,y:.07});
      burst(p.x,1,p.z,{count:9,colors:STAR_PALETTE,speed:3.2,up:3.4,gravity:3.2,size:.11,life:.9,drag:.7});
    }
  }
  function clearTransient() {
    notes.forEach(hideNote);
    for(const r of rings) { r.active=false; r.mesh.visible=false; }
    for(const g of glows) { g.active=false; g.mesh.visible=false; }
    for(const q of particles) { q.active=false; q.mesh.visible=false; }
    pulseBack.visible=pulseEdge.visible=pulseFill.visible=pulseWaveA.visible=pulseWaveB.visible=false;
    cheer=0;
  }

  function update(dt,t,state,p) {
    dt=Math.min(Math.max(Number(dt)||0,0),.1);
    for(const ev of state.events??[]) {
      if(ev.type==='note') spawnNote(ev);
      else if(ev.type==='impact') onImpact(ev);
      else if(ev.type==='special-start') onCast(ev,p);
      else if(ev.type==='special-hit') onChorus(ev,p);
      else if(ev.type==='pulse-dodge') onDodge(ev,p);
      else if(ev.type==='pulse-hit') onHurt(p);
      else if(ev.type==='victory') onVictory(ev,p);
      else if(ev.type==='withdraw') clearTransient();
    }

    const calm=state.phase==='calm';
    arena.visible=calm;
    if(calm) {
      const dist=Math.hypot(p.x-RACCOON.x,p.z-RACCOON.z);
      const edge=Math.max(0,Math.min(1,(dist-(ARENA_RADIUS-2.6))/2.6));
      arena.material.color.copy(GOLD).lerp(CORAL,edge);
      arena.material.opacity=.2+.06*Math.sin(t*2.4)+edge*.42;
    }

    const pulse=calm?state.pulse:null;
    if(pulse) {
      const R=pulse.radius;
      if(pulse.phase==='telegraph') {
        const prog=Math.max(0,Math.min(1,pulse.progress));
        pulseBack.visible=true;
        pulseBack.position.set(pulse.x,.058,pulse.z);
        pulseBack.scale.set(R*1.075,1,R*1.075);
        pulseEdge.visible=true;
        pulseEdge.position.set(pulse.x,.066,pulse.z);
        pulseEdge.scale.set(R,1,R);
        pulseEdge.material.color.setHex(prog>.75?0xff5e52:0xff9447);
        pulseEdge.material.opacity=Math.min(1,.78+.16*Math.sin(t*18)+.18*prog);
        pulseFill.visible=true;
        pulseFill.position.set(pulse.x,.06,pulse.z);
        const r=Math.max(.06,R*prog);
        pulseFill.scale.set(r,1,r);
        pulseFill.material.opacity=.14+.22*prog;
        pulseWaveA.visible=pulseWaveB.visible=false;
      } else {
        pulseBack.visible=pulseEdge.visible=pulseFill.visible=false;
        const k=Math.max(0,Math.min(1,(pulse.age-pulse.telegraph)/pulse.burst));
        pulseWaveA.visible=true;
        pulseWaveA.position.set(pulse.x,.075,pulse.z);
        pulseWaveA.scale.set(R*(.84+.42*k),1,R*(.84+.42*k));
        pulseWaveA.material.color.setHex(pulse.hit?0xff7a6a:0x8fe8c0);
        pulseWaveA.material.opacity=.9*(1-k);
        pulseWaveB.visible=true;
        pulseWaveB.position.set(pulse.x,.08,pulse.z);
        pulseWaveB.scale.set(R*(.6+.9*k),1,R*(.6+.9*k));
        pulseWaveB.material.opacity=.6*(1-k);
      }
    } else {
      pulseBack.visible=pulseEdge.visible=pulseFill.visible=pulseWaveA.visible=pulseWaveB.visible=false;
    }

    updateNotes(dt,t);

    for(const r of rings) {
      if(!r.active) continue;
      if(r.delay>0) { r.delay-=dt; if(r.delay>0) continue; r.mesh.visible=true; }
      r.age+=dt;
      const k=r.age/r.life;
      if(k>=1) { r.active=false; r.mesh.visible=false; continue; }
      const e=1-Math.pow(1-k,3), radius=r.from+(r.to-r.from)*e;
      r.mesh.scale.set(radius,1,radius);
      r.mesh.material.opacity=r.opacity*Math.pow(1-k,1.2);
    }
    for(const g of glows) {
      if(!g.active) continue;
      g.age+=dt;
      const k=g.age/g.life;
      if(k>=1) { g.active=false; g.mesh.visible=false; continue; }
      g.mesh.scale.setScalar(g.from+(g.to-g.from)*(1-Math.pow(1-k,2.5)));
      g.mesh.material.opacity=g.opacity*Math.pow(1-k,1.6);
    }
    for(const q of particles) {
      if(!q.active) continue;
      q.age+=dt;
      if(q.age>=q.life) { q.active=false; q.mesh.visible=false; continue; }
      const k=q.age/q.life, damp=Math.exp(-q.drag*dt);
      q.vy-=q.gravity*dt;
      q.vx*=damp; q.vz*=damp;
      if(q.gravity>0) q.vy*=Math.exp(-q.drag*.3*dt);
      q.mesh.position.x+=q.vx*dt;
      q.mesh.position.y+=q.vy*dt;
      q.mesh.position.z+=q.vz*dt;
      if(q.mesh.position.y<.07 && q.vy<0) { q.mesh.position.y=.07; q.vy*=-.35; q.vx*=.7; q.vz*=.7; }
      q.mesh.rotation.x+=q.spin*dt; q.mesh.rotation.y+=q.spin*.7*dt; q.mesh.rotation.z+=q.spin*.4*dt;
      const pop=.55+.45*Math.min(1,q.age*12), shrink=1-.35*k*k;
      q.mesh.scale.set(q.size*pop*shrink,q.size*1.6*pop*shrink,q.size*pop*shrink);
      q.mesh.material.opacity=Math.pow(1-k,.75);
    }

    if(cheer>0) {
      cheer-=dt; cheerGap-=dt;
      if(cheerGap<=0) {
        cheerGap=.16; cheerFlip=!cheerFlip;
        const cx=cheerFlip?RACCOON.x:(p?.x??RACCOON.x), cz=cheerFlip?RACCOON.z:(p?.z??RACCOON.z);
        burst(cx,.9+rnd()*.9,cz,{count:3,colors:STAR_PALETTE,speed:2.4,up:2.6,gravity:2.2,size:.095,life:.85,drag:.9,spread:.2});
      }
    }
  }

  return {update,clear:clearTransient};
}
