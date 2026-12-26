import * as T from 'three';
import {actor} from './party.js';
import {tree, bush, flowerPatch} from './scene-kit.js';
import {shade} from './paint.js';
import {createCritterModel} from './critter-models.js';
import {combatFx} from './combat-fx.js';
import {RACCOON, ARENA_RADIUS, createCombat, combatView, stepCombat} from './combat.js';
import {FIXED_STEP, moveInput} from './campaign-math.js';

// Keep the sandbox coordinate system local. The campaign party stays at its
// collision-tested approach point while this scene owns movement and effects.
export function createArena() {
  const scene = new T.Scene(), fx = combatFx(scene);
  scene.background = new T.Color(0x457c66);
  const sun = new T.DirectionalLight(0xffe5b8, 2.1);
  sun.position.set(-5, 8, 4);
  const rim = new T.DirectionalLight(0xffefcc, .95);
  rim.position.set(4, 3, -6);
  scene.add(sun, rim, new T.HemisphereLight(0xe3efff, 0xdeb998, 1.45));
  const fae = actor(scene, 'fae'), cat = actor(scene, 'maddie');
  const {x, z} = RACCOON;
  const field = new T.Group(); field.position.set(x, 0, z); scene.add(field);
  // A sunlit clearing. Keep the near bank low and the fighting radius clear.
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=1024;
  const brush=canvas.getContext('2d');
  const wash=brush.createRadialGradient(447,470,64,512,512,510);
  wash.addColorStop(0,'#dce49c'); wash.addColorStop(.47,'#b7d585');
  wash.addColorStop(.7,'#77b476'); wash.addColorStop(1,'#457c66');
  brush.fillStyle=wash; brush.fillRect(0,0,1024,1024);
  let seed=712;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  // Broken washes follow the slope. Leave the worn centre quiet behind pulses.
  const dab=(u,v,w,h,angle,color)=>{
    brush.fillStyle=color;
    brush.beginPath(); brush.ellipse(u,v,w,h,angle,0,Math.PI*2); brush.fill();
  };
  for(let i=0;i<540;i++) {
    const u=random()*1024,v=random()*1024, angle=.3*Math.sin(v*.018);
    const color=i%3?'#fff5b113':'#32695114';
    for(let j=0;j<4;j++) dab(u+random()*40,v+random()*18,12+random()*45,6+random()*12,angle,color);
  }
  for(let i=0;i<310;i++) {
    const a=random()*Math.PI*2, radius=365*Math.sqrt(random());
    const u=512+Math.cos(a)*radius,v=512+Math.sin(a)*radius;
    const edge=radius>250;
    if(!edge && random()>.32) continue;
    for(let j=0;j<(edge?12:5);j++) {
      const x=u+random()*48-24,y=v+random()*26-13, size=1.5+random()*2;
      if(i%3) {
        for(let k=-1;k<=1;k++) dab(x+k*size,y-size,size*.38,size*(k?1:1.6),.3+k*.52,k?'#39724844':'#fff9ba77');
      } else {
        const spin=random()*Math.PI*2;
        dab(x+1,y+2,size*1.8,size,0,'#315f4730');
        for(let k=0;k<3;k++) {
          const theta=spin+k*Math.PI*2/3;
          const dx=Math.cos(theta)*size,dy=Math.sin(theta)*size;
          dab(x+dx,y+dy,size,size*.82,theta,'#528a50ac');
          dab(x+dx,y+dy-.6,size*.64,size*.28,theta+Math.PI/2,'#daeb8ca0');
        }
      }
    }
  }
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
  const turf=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial({map}));
  turf.rotation.x=-Math.PI/2; field.add(turf);
  const beyond=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshLambertMaterial({color:0x457c66}));
  beyond.rotation.x=-Math.PI/2; beyond.position.y=-.03; field.add(beyond);
  const shadow=new T.Mesh(new T.PlaneGeometry(2.6,1.55),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=.015; field.add(shadow);
  for(let i=0;i<24;i++) {
    const angle=(i+random()*.6)*Math.PI/12, dx=Math.cos(angle), dz=Math.sin(angle);
    const bank=9.45+random()*1.3;
    flowerPatch(field,dx*bank,dz*bank,.38+random()*.42,4+i%5,i+17);
    if(dz>.35) continue;
    bush(field,dx*10.8,dz*10.8,.77+random()*.42,i%4===1);
    if(i%3===0) tree(field,dx*13,dz*13,.9+random()*.45,i%2===0,angle);
  }
  const foes = new Map();
  function foeFor(kind) {
    if (!foes.has(kind)) {
      const model = createCritterModel(kind, scene);
      model.root.position.set(x, 0, z);
      foes.set(kind, model);
    }
    return foes.get(kind);
  }
  let foe, combat, id, species, events = [], oldX, oldZ;
  const p = fae.pos;
  function start(critter) {
    id = critter.id; species = critter.species;
    foe = foeFor(species);
    for (const model of foes.values()) model.root.visible = model === foe;
    p.set(x-1,0,z+3); oldX=p.x; oldZ=p.z;
    cat.pos.set(p.x-.8,0,p.z+.2); fae.reset(); cat.reset();
    events=[]; fx.clear(); combat=createCombat();
  }
  function constrain() {
    const dx=p.x-x, dz=p.z-z, distance=Math.hypot(dx,dz);
    const radius=Math.max(1.55,Math.min(ARENA_RADIUS-.35,distance));
    p.x=x+dx*radius/distance; p.z=z+dz*radius/distance;
  }
  function tick(dx,dy,y,primary,special) {
    const move=moveInput(dx,dy);
    p.x+=move.x*FIXED_STEP*5; p.z+=move.y*FIXED_STEP*5; p.y=y; constrain();
    const result=stepCombat(combat,FIXED_STEP,p,{primary,special});
    combat=result.state;
    for(const event of result.events) {
      if(event.type==='pulse-hit') {p.x=event.toX; p.z=event.toZ; constrain();}
      events.push(event);
    }
    return result.outcome;
  }
  function draw(camera,t,dt) {
    const v={...combatView(combat),phase:'calm',events};
    fae.draw(p.x-oldX,p.z-oldZ,t,dt,{...v,grounded:p.y===0,faceYaw:Math.atan2(x-p.x,z-p.z)});
    oldX=p.x; oldZ=p.z;
    const cx=cat.pos.x, cz=cat.pos.z;
    cat.pos.x+=(p.x-.85-cx)*(1-Math.exp(-6*dt)); cat.pos.z+=(p.z+.32-cz)*(1-Math.exp(-6*dt));
    cat.draw(cat.pos.x-cx,cat.pos.z-cz,t,dt);
    foe.draw(t,v.calm/100,{x:p.x-x,z:p.z-z,pulse:v.pulse,specialPose:v.specialPose??0,dt});
    fx.update(dt,t,v,p); events=[];
    const mx=(x+p.x)/2, mz=(z+p.z)/2;
    const reach=Math.max(7.4+Math.abs(z-p.z)*.89,(Math.abs(x-p.x)+3.3)*1.22/camera.aspect);
    const pitch=.81+Math.min(.32,Math.max(0,reach-11)*.03);
    camera.position.set(mx,reach*Math.sin(pitch),mz+reach*Math.cos(pitch)); camera.lookAt(mx,.95,mz);
    return {...combatView(combat),id,species,x:p.x,z:p.z,visible:foe.root.visible};
  }
  return {scene,start,tick,draw};
}
