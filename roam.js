import * as T from 'three';
import {actor} from './party.js';
import {meadow} from './meadow.js';
import {chimes} from './chimes.js';
import {adventure} from './adventure.js';
import {village,workshop} from './village.js';
import {fountain} from './fountain.js';

const scene=new T.Scene();
scene.background=new T.Color('#b5e7f7');
scene.fog=new T.Fog('#ffefdb',11,40);
const camera=new T.PerspectiveCamera(49,1,3.8,70);
const renderer=new T.WebGLRenderer({antialias:true});
document.body.append(renderer.domElement);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.onresize=resize;
const sun=new T.DirectionalLight('#fff1cd',1.95);
sun.position.set(-20,40,-8);
sun.target.position.set(0,0,-20);
scene.add(sun.target);
renderer.shadowMap.enabled=sun.castShadow=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,far:96});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.022;
sun.shadow.radius=3;
scene.add(sun,new T.HemisphereLight('#fff7fe','#ffd6db',1.68));
const blocks=[[0,0,2.57]];
const kit=workshop(scene);
village(scene,kit,blocks);
const animate=fountain(scene,kit);
const river=meadow(scene,kit,blocks);
const music=chimes(scene,kit,blocks);
kit.finish();

const fae=actor(scene,'fae'),cat=actor(scene,'maddie');
const keys=new Set();
const axis=new T.Vector3(0,1,0);
const p=fae.pos;
const quest=adventure(p);
let yaw,high,blend,last=0;
function reset() {
  yaw=0; high=false; blend=0;
  p.set(-1.35,0,5.6);
  cat.pos.set(.03,0,5.85);
}
reset();
window.onkeydown=e=>{
  keys.add(e.code);
  if(!e.repeat && e.code==='KeyC') high=!high;
  if(e.code==='KeyR' && !quest.busy()) reset();
  if(e.code==='Space') {
    e.preventDefault();
    if(!e.repeat) quest.act();
  }
  if(!e.repeat && e.code==='KeyH') document.body.classList.toggle('hide');
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>keys.clear();
const pressed=(...codes)=>Number(codes.some(k=>keys.has(k)));
function constrain(pos,previous) {
  // Project into the plaza, bridge or park without pulling a walker sideways
  // through the river bank when they approach it outside the bridge.
  if(pos.z<=-25.6 || (previous.z<=-25.6 && Math.abs(pos.x)>1.55)) {
    pos.z=T.MathUtils.clamp(pos.z,-46,-25.6);
    pos.x=T.MathUtils.clamp(pos.x,-10,10);
  } else if(pos.z<-7.5 && (Math.abs(pos.x)<=1.55 || previous.z<-7.9)) {
    pos.x=T.MathUtils.clamp(pos.x,-1.55,1.55);
  } else pos.clampLength(0,7.9);
  for(const [x,z,r] of blocks) {
    const d=Math.hypot(pos.x-x,pos.z-z);
    if(d<r && d>0) {
      pos.x=x+(pos.x-x)*r/d;
      pos.z=z+(pos.z-z)*r/d;
    }
  }
}
const inspect=new URLSearchParams(location.search).has('inspect');
renderer.setAnimationLoop(ms=>{
  const t=ms/1000,dt=Math.min(.06,t-last);
  last=t;
  yaw+=dt*1.75*(pressed('KeyQ')-pressed('KeyE'));
  const dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft');
  const dz=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
  const sprint=pressed('ShiftLeft','ShiftRight');
  const step=new T.Vector3(dx,0,dz).normalize().applyAxisAngle(axis,yaw);
  if(quest.busy()) step.set(0,0,0);
  const old=p.clone();
  p.addScaledVector(step,dt*(sprint?6:3.3));
  constrain(p,old);
  const oldCat=cat.pos.clone();
  const follow=p.clone().sub(cat.pos);
  follow.setLength(Math.max(0,follow.length()-1)*(1-Math.exp(-10*dt)));
  cat.pos.add(follow);
  constrain(cat.pos,oldCat);
  fae.draw(p.x-old.x,p.z-old.z,t,dt);
  cat.draw(cat.pos.x-oldCat.x,cat.pos.z-oldCat.z,t,dt);
  animate(t,p,sprint && p.distanceTo(old)>.002);
  river(t);
  const state=quest.tick(dt,yaw);
  music(t,state,p);
  // Rise over the frog before its crown crosses the character's sightline.
  const local=p.clone().applyAxisAngle(axis,-yaw);
  const obstruction=T.MathUtils.smoothstep(-local.z,0,2.3)*(1-T.MathUtils.smoothstep(Math.abs(local.x),1.2,3.6))*(1-T.MathUtils.smoothstep(-local.z,5,8));
  blend+=(Number(high || obstruction)-blend)*(1-Math.exp(-dt*8));
  camera.position.set(0,3.35+7.8*blend,5.75+.7*blend).applyAxisAngle(axis,yaw).add(p);
  camera.lookAt(p.x,1.37-.55*blend,p.z);
  renderer.render(scene,camera);
  if(inspect) window.roamStats={x:p.x,z:p.z,yaw,blend,...state,...renderer.info.render,...renderer.info.memory};
});
