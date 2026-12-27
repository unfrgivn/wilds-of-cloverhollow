import * as T from 'three';
import {actor} from './party.js';
import {meadow} from './meadow.js';
import {chimes} from './chimes.js';
import {adventure} from './adventure.js';
import {village,workshop} from './village.js';
import {fountain} from './fountain.js';
import {createWorld,createBody,resetBody,stepBody} from './physics.js';

const params=new URLSearchParams(location.search);
const inspect=params.has('inspect');
const battle=params.has('battle');

const scene=new T.Scene();
scene.background=new T.Color('#b5e7f7');
scene.fog=new T.Fog('#ffefdb',11,40);
const camera=new T.PerspectiveCamera(49,1,3.8,70);
const canvas=document.createElement('canvas');
const renderer=new T.WebGLRenderer({canvas,context:canvas.getContext('webgl2',{alpha:false,antialias:true})});
document.body.append(renderer.domElement);
scene.userData.camera=camera;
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
const world=createWorld({blocks});
const faeBody=createBody({radius:.28});
const catBody=createBody({radius:.22,speed:7.4,runSpeed:7.4});
import {mountPad} from './touch-3d.js';
const keys=new Set();
const axis=new T.Vector3(0,1,0);
const p=fae.pos, c=cat.pos;
const quest=adventure(p,scene);
let yaw,high,blend,fightBlend,last=0,state=null;
let tapPrimary=false,tapSpecial=false,jumpQueued=false;
const spawn=battle?{fae:[.7,-41.9],cat:[-.32,-41.15]}:{fae:[-1.35,5.6],cat:[.03,5.85]};
function place(body,pos,x,z) {
  resetBody(body,x,z);
  pos.set(body.x,body.y,body.z);
}
function reset() {
  yaw=0; high=false; blend=0; fightBlend=0;
  place(faeBody,p,spawn.fae[0],spawn.fae[1]);
  place(catBody,c,spawn.cat[0],spawn.cat[1]);
  fae.reset();
  cat.reset();
}
reset();
window.onkeydown=e=>{
  keys.add(e.code);
  if(!e.repeat && e.code==='KeyC') high=!high;
  if(!e.repeat && e.code==='KeyR' && state?.phase!=='calm') reset();
  if(e.code==='Space') {
    e.preventDefault();
    if(!e.repeat) jumpQueued=true;
  }
  if(!e.repeat && e.code==='KeyF') quest.act();
  if(!e.repeat && e.code==='KeyJ') tapPrimary=true;
  if(!e.repeat && e.code==='KeyK') tapSpecial=true;
  if(!e.repeat && e.code==='KeyH') document.body.classList.toggle('hide');
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear(); tapPrimary=tapSpecial=jumpQueued=false;};
const pad=mountPad(code=>window.onkeydown(new KeyboardEvent('keydown',{code})),code=>keys.delete(code),true);
const pressed=(...codes)=>Number(codes.some(k=>keys.has(k)));
const local=new T.Vector3(), normalPos=new T.Vector3(), normalLook=new T.Vector3();
const combatPos=new T.Vector3(), combatLook=new T.Vector3(), look=new T.Vector3();
renderer.setAnimationLoop(ms=>{
  const t=ms/1000,dt=Math.min(.06,Math.max(0,t-last));
  last=t;
  yaw+=dt*1.75*(pressed('KeyQ')-pressed('KeyE'));
  const stick=pad.stickMove();
  const dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft') || stick.x;
  const dz=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp') || stick.y;
  const sprint=!!pressed('ShiftLeft','ShiftRight');
  let mx=0,mz=0;
  if(dx||dz) {
    const length=Math.hypot(dx,dz),vx=dx/length,vz=dz/length;
    mx=vx*Math.cos(yaw)+vz*Math.sin(yaw);
    mz=-vx*Math.sin(yaw)+vz*Math.cos(yaw);
  }
  const oldX=p.x,oldZ=p.z;
  stepBody(world,faeBody,dt,{moveX:mx,moveZ:mz,sprint,jump:jumpQueued});
  jumpQueued=false;
  p.set(faeBody.x,faeBody.y,faeBody.z);

  const oldCatX=c.x,oldCatZ=c.z;
  const toX=p.x-c.x,toZ=p.z-c.z,distance=Math.hypot(toX,toZ);
  let catMx=0,catMz=0;
  if(distance>.85) {
    const want=Math.min(7.4,(distance-.85)*8);
    catMx=toX/distance*want/7.4;
    catMz=toZ/distance*want/7.4;
  }
  stepBody(world,catBody,dt,{moveX:catMx,moveZ:catMz,sprint:false,jump:false});
  c.set(catBody.x,catBody.y,catBody.z);

  const primary=keys.has('KeyJ') || tapPrimary;
  const special=tapSpecial;
  tapPrimary=false; tapSpecial=false;
  state=quest.tick(dt,yaw,{primary,special}) || {};
  const calm=state.phase==='calm';
  const attackPose=Number.isFinite(state.attackPose)?Math.min(1,Math.max(0,state.attackPose)):0;
  const specialPose=Number.isFinite(state.specialPose)?Math.min(1,Math.max(0,state.specialPose)):0;
  // Face the raccoon throughout a live calm-down so attacks and casts aim
  // cleanly without flickering between shots while moving.
  const faceYaw=calm?Math.atan2(2-p.x,-44-p.z):null;
  fae.draw(p.x-oldX,p.z-oldZ,t,dt,{
    grounded:faeBody.grounded,vy:faeBody.vy,attackPose,specialPose,faceYaw
  });
  cat.draw(c.x-oldCatX,c.z-oldCatZ,t,dt,{grounded:catBody.grounded,vy:catBody.vy});
  animate(t,p,sprint && Math.hypot(p.x-oldX,p.z-oldZ)>.002);
  river(t);
  music(t,state,p);

  // Rise over the frog before its crown crosses the character's sightline.
  local.set(p.x,p.y,p.z).applyAxisAngle(axis,-yaw);
  const obstruction=T.MathUtils.smoothstep(-local.z,0,2.3)*(1-T.MathUtils.smoothstep(Math.abs(local.x),1.2,3.6))*(1-T.MathUtils.smoothstep(-local.z,5,8));
  blend+=(Number(high || obstruction)-blend)*(1-Math.exp(-dt*8));
  fightBlend+=((calm?1:0)-fightBlend)*(1-Math.exp(-dt*4.5));
  normalPos.set(0,3.35+7.8*blend,5.75+.7*blend).applyAxisAngle(axis,yaw);
  normalPos.x+=p.x; normalPos.z+=p.z;
  normalLook.set(p.x,1.37-.55*blend,p.z);
  // During a live calm-down, keep Fae and the raccoon comfortably in frame.
  const focusX=(p.x+2)/2, focusZ=(p.z-44)/2;
  const span=Math.hypot(p.x-2,p.z+44);
  const halfWidth=Math.max(.35,Math.tan(camera.fov*Math.PI/360)*camera.aspect);
  const fit=(span/2+1.8)/halfWidth;
  const compact=innerHeight<500;
  const reach=Math.max(compact?9.6:8.5,fit*1.15,span*1.05+2.8);
  const height=3.5+reach*.16+2*blend;
  combatPos.set(0,height,reach).applyAxisAngle(axis,yaw);
  combatPos.x+=focusX; combatPos.z+=focusZ;
  // Lift the party above the compact battle panel on short landscape screens.
  const hudLift=compact?.8:.55;
  combatLook.set(focusX,1.05-hudLift-.25*blend+p.y*.2,focusZ);
  camera.position.lerpVectors(normalPos,combatPos,fightBlend);
  look.lerpVectors(normalLook,combatLook,fightBlend);
  camera.lookAt(look);
  renderer.render(scene,camera);
  if(inspect) window.roamStats={
    x:p.x,y:p.y,z:p.z,grounded:faeBody.grounded,yaw,blend,
    ...state,...renderer.info.render,...renderer.info.memory
  };
});
