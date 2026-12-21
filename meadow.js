import * as T from 'three';
import {foliage,rand,tau} from './paint.js';

const bark=0x834937,honey=0xd98c50,cream=0xffe7af,jade=0x368b82;
const flowers=[0xff7789,0xfff9e3,0xffbf39,0xc599ff];

// Paint in world coordinates so the trails meet the bridge and ladder exactly.
function surface(scene,river) {
  const w=river?12:34,h=river?8:30,z=river?-21:-40;
  const canvas=document.createElement('canvas');
  canvas.width=w*64; canvas.height=h*64;
  const c=canvas.getContext('2d');
  c.setTransform(64,0,0,64,w*32,(h/2-z)*64);
  const wash=c.createLinearGradient(0,z-h/2,0,z+h/2);
  const colors=river?['#7bdcc3','#46bcca','#399cc0','#53c8ce','#99edd3']:
    ['#4c9271','#78b858','#b0d864','#afd565','#84c566'];
  colors.forEach((color,i)=>wash.addColorStop(i/4,color));
  c.fillStyle=wash; c.fillRect(-w/2,z-h/2,w,h);
  if(!river) {
    const trail=new Path2D('M0 -25 C0 -31 3 -33 0 -37 S-2 -42 0 -47 M1 -33 Q-3 -35 -7 -32 M1 -35 Q4 -36 6 -34 M-2 -41 Q0 -43 2 -44');
    c.lineCap='round';
    for(const [width,color] of [[3.1,'#e8d87588'],[2.65,'#dbad68'],[2.47,'#f5ce86'],[2,'#ffdf98']]) {
      c.lineWidth=width; c.strokeStyle=color; c.stroke(trail);
    }
  }
  for(let i=0;i<(river?650:13000);i++) {
    const x=rand()*w-w/2,y=z+(rand()-.5)*h,r=.02+rand()**4*.68;
    c.fillStyle=river?(i%5?'#e2ffff55':'#fcfff4dd'):(i%3?'#fff9ac45':'#4882421f');
    c.beginPath(); c.ellipse(x,y,r,river?.012+rand()*.03:r*.48,river?0:rand()*tau,0,tau); c.fill();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  if(river) { map.wrapS=T.RepeatWrapping; map.repeat.x=4; }
  const plane=new T.Mesh(new T.PlaneGeometry(river?48:w,h),new T.MeshLambertMaterial({map}));
  plane.rotation.x=-tau/4; plane.position.set(0,river?-.46:0,z);
  plane.receiveShadow=true; scene.add(plane);
  return map;
}

function crossing(add) {
  add('box',bark,0,-.19,0,3.94,.2,8);
  for(let i=0;i<20;i++) {
    const z=i*.4-3.8;
    add('box',i%3?honey:0xe59f5c,0,-.075,z,4,.15,.385);
    for(const s of [-1,1]) add('post',bark,s*1.57,.003,z,.042,.01,.042);
  }
  for(const s of [-1,1]) {
    add('box',bark,0,-.36,s*4.22,34,.7,.44);
    add('box',honey,s*1.95,.72,0,.15,.15,8);
    add('box',bark,s*1.95,.29,0,.1,.1,8);
    for(let i=-2;i<=2;i++) {
      const x=s*1.95,z=i*1.94;
      add('post',bark,x,.13,z,.145,1.66,.145);
      add('post',cream,x,.91,z,.176,.12,.176);
      if(Math.abs(i)!==2) continue;
      add('post',0xffce66,x,1.16,z,.16,.38,.16);
      add('spike',jade,x,1.46,z,.29,.29,.29);
      add('round',0xffbe45,x,1.6,z,.065);
    }
    for(let i=0;i<54;i++) {
      const x=(i%2?-1:1)*(2.44+Math.floor(i/2)*.54),z=s*(3.85-rand()*.28);
      add('round',i%3?0x89958a:0xb5b5a0,x,-.38,z,.39+rand()*.25,.34+rand()*.2,.55);
      if(i%3) continue;
      for(let j=-2;j<=2;j++) add('spike',j%2?0x5fa760:0x96cb58,x+j*.09,.08,z,.11,.9+rand()*.55,.09,-j*.22);
      add('post',bark,x,.58,z,.055,.28,.055);
      add('post',0x72b354,x,-.426,z-s,.36,.04,.36);
      for(let j=0;j<6;j++) add('petal',0xffabd3,x+.1*Math.sin(j),-.35,z-s+.1*Math.cos(j),.09,.1,.09);
      add('petal',0xffce42,x,-.29,z-s,.074);
    }
  }
}

function clubhouse(add) {
  add('post',bark,0,4,-1,1.12,8,1.12);
  add('box',bark,0,2.52,0,6,.33,4.4);
  for(let i=-7;i<=7;i++) add('box',i%2?honey:0xf2b96c,i*.4,2.72,0,.39,.15,4.5);
  add('box',cream,0,3.94,0,4,2.32,2.6);
  add('box',cream,0,5,0,2.81,2.81,2.58,tau/8);
  add('box',jade,0,3.57,1.32,1.22,1.57,.17);
  add('round',jade,0,4.29,1.32,.61,.58,.09);
  add('round',0xffbc40,.38,3.58,1.44,.093);
  add('round',0xffbf55,0,5.58,1.31,.4,.4,.08);
  add('rim',bark,0,5.58,1.39,.4);
  for(const s of [-1,1]) {
    add('post',bark,s*2,4.78,-1.13,.45,6.45,.45,-s*.62);
    add('post',bark,s*1.28,1.49,.44,.21,2.66,.21,-s*.84);
    for(let j=0;j<8;j++) {
      const x=(j+.5)*.31;
      add('box',j%2?0xd45343:0xe97049,s*x,7.12-x,0,.49,.2,3.54,-s*tau/8);
    }
    add('box',bark,s*1.23,5.87,1.8,3.66,.18,.16,-s*tau/8);
    add('box',bark,s*1.38,3.97,1.32,.95,1.1,.16);
    add('box',0xffcc61,s*1.38,3.97,1.42,.75,.91,.06);
    add('box',cream,s*1.38,3.97,1.47,.07,.91,.06);
    add('box',cream,s*1.38,3.97,1.47,.75,.07,.06);
    add('box',honey,s*.47,1.48,2.36,.13,3.08,.14,0,-.13);
    add('box',bark,s*1.8,3.34,2.13,2.28,.12,.14);
    for(let i=0;i<=5;i++) add('post',honey,s*(.73+i*.43),3.1,2.13,.065,.79,.065);
    for(let i=0;i<5;i++) add('flag',flowers[i%4],s*(.94+i*.43),3.13,2.25,.2,.34,.1,Math.PI);
  }
  for(let j=1;j<=9;j++) add('box',cream,0,.3*j,2.56-j*.039,1.08,.11,.16);
}

export function meadow(scene,kit,blocks) {
  const {add,place}=kit,water=surface(scene,true);
  surface(scene,false);
  place(0,-21); crossing(add);
  place(0,-49); clubhouse(add);
  const leaves=[false,true].map(pink=>new T.SpriteMaterial({map:foliage(pink),alphaTest:.54,transparent:false}));
  function crown(x,y,z,size,pink) {
    const tuft=new T.Sprite(leaves[Number(pink)]);
    tuft.position.set(x,y,z); tuft.scale.setScalar(size); scene.add(tuft);
  }
  for(let i=-3;i<=3;i++) crown(i*1.52,9.2-Math.abs(i)*.82,-51+rand(),5.2,false);
  for(const s of [-1,1]) for(let i=0;i<10;i++) {
    const x=s*(i<7?11.8+rand():5+(i-7)*3.5),z=i<7?-27-i*3.15-rand():-49-rand();
    place(x,z);
    add('post',bark,0,1.9,0,.34,3.8,.34);
    add('contact',0xffffff,0,.012,0,5,4,1,0,-tau/4);
    add('round',0x64a77c,s*4,0,-3,4,4+rand()*4,4);
    for(let j=0;j<4;j++) crown(x+Math.sin(j*2.4)*1.25,3.35+j*.69+rand(),z+Math.cos(j*2.4),4.4,i%4===1);
    for(let j=0;j<5;j++) add('round',j%2?0x80b64d:0x579b5f,-s*rand(),.38,j*.67-1.4,.85,.45+rand()*.6,.73);
  }
  for(let i=0;i<120;i++) {
    const x=(i%2?-1:1)*(i<80?9+rand()*2:3+rand()*6),z=i<80?-26-rand()*20:i<100?-25.6:-46.5;
    place(x,z,rand()*tau);
    for(let j=-1;j<=1;j++) {
      const y=.18+rand()*.23;
      add('petal',0x639d45,j*.21,y*.42,0,.075,y*.65,.08,-j*.48);
      add('petal',flowers[i%4],j*.27,y,0,.121,.088,.12);
      add('petal',0xffda52,j*.27,y+.07,0,.061);
    }
  }
  kit.place(0,0);
  return t=>{ water.offset.x=-(t*.037%1); };
}
