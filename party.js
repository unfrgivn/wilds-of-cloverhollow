import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {shade} from './paint.js';

const ink=0x5b3530, skin=0xffc59f, paper=0xfff9ed, gold=0xffd565, coral=0xf68676;
const hair=0x94553e, auburn=0xaf6948, plum=0x756492, lilac=0x9981bc;
const ginger=0xffad63, stripe=0xd87240, cream=0xffebcd;
const sides=[-1,1];
const wash=new T.MeshLambertMaterial({vertexColors:true});

// Sculpt in centimetres. Bake the painted pieces into one mesh per moving joint.
function joint(parent,x=0,y=0,z=0) {
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

function sculpt(node,build) {
  const pieces=[];
  function add(shape,color,x=0,y=0,z=0,roll=0,yaw=0) {
    const g=shape.index ? shape.toNonIndexed() : shape;
    g.rotateZ(roll).rotateY(yaw).translate(x,y,z);
    const paint=new T.Color(color), normals=g.attributes.normal;
    const rgb=new Float32Array(normals.count*3);
    for(let i=0;i<normals.count;i++) {
      const light=.95+.07*normals.getY(i);
      rgb[3*i]=paint.r*light;
      rgb[3*i+1]=paint.g*light;
      rgb[3*i+2]=paint.b*light;
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    pieces.push(g);
  }
  function oval(c,x,y,z,w,h,d,roll,yaw) {
    const n=Math.max(w,h,d)>18 ? 24 : 12;
    add(new T.SphereGeometry(1,n,n/2+2).scale(w,h,d),c,x,y,z,roll,yaw);
  }
  function box(c,x,y,z,w,h,d,r,roll=0) {
    add(new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z,roll);
  }
  function line(c,r,...points) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(new T.TubeGeometry(path,12,r,8),c);
  }
  function star(c,x,y,z,size,yaw=0) {
    const shape=new T.Shape();
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5, r=size*(i%2 ? .49 : 1);
      shape[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    shape.closePath();
    add(new T.ExtrudeGeometry(shape,{depth:1,bevelThickness:.45,bevelSize:.5,bevelSegments:1}),c,x,y,z,0,yaw);
  }
  build({add,oval,box,line,star});
  node.add(new T.Mesh(mergeGeometries(pieces),wash));
}

function eyes(head,x,y,z) {
  const lids=joint(head,0,y,z);
  sculpt(lids,({oval})=>{
    for(const s of sides) {
      oval(0x482a29,x*s,0,0,3.25,4.65,2,0,s*.35);
      oval(paper,x*s-.8,1.6,1.7,.95,1,.5);
    }
  });
  return lids;
}

function fae(body) {
  const head=joint(body,0,141,0), lids=eyes(head,13,-4,30.7);
  sculpt(head,({oval,line,star})=>{
    oval(0x78412f,0,1,-6,38,34,33);
    oval(skin,0,-2,5,34,29,28);
    line(ink,.8,[-4,-12,31],[0,-13.6,30.8],[4,-12,31]);
    oval(hair,0,15,-3,37,22,33);
    oval(0xb4b3be,-8,30,-17,11,7,12);
    oval(hair,-10,33,-22,15,11,14);
    oval(auburn,-17,35,-18,9,8,10);
    for(const s of sides) {
      oval(skin,s*33,-6,4,5,7,5);
      oval(0xf18f80,s*20,-10,26.2,5,2.6,1,0,s*.58);
      oval(hair,s*32,0,9,7,25,10,s*.12);
      oval(auburn,s*33,-5,14,4,17,5,s*.19);
      oval(hair,s*31,-6,-11,8,24,12,s*.29);
      oval(auburn,s*21,16,21,10,19,9,s*.82);
      line(ink,.85,[s*9,4,31],[s*13,5,30],[s*17,4,28]);
      line(hair,1.3,[s*32,-9,10],[s*36,-22,8],[s*42,-25,6]);
    }
    oval(hair,-10,17,25,11,20,9,-.8);
    oval(auburn,5,18,25,10,19,10,.53);
    line(0xcf8960,1.1,[-16,24,29],[-21,20,29],[-24,16,28]);
    star(ink,26,11,28,9,.65);
    star(0xe8f5fc,27,11,29.3,8,.65);
  });
  sculpt(body,({oval,box,line,star})=>{
    box(0x3c5683,0,58,0,40,21,30,8);
    box(plum,0,86,0,46,48,35,14);
    box(0x65527e,0,66,0,45,8,34,4);
    box(0x8872a8,0,77,16,29,14,6,3);
    oval(lilac,0,106,-4,28,10,23);
    for(const s of sides) {
      line(0x76b7c6,3,[s*17,76,-21],[s*19,106,-6],[s*17,104,12],[s*19,78,13]);
      line(paper,.85,[s*5,106,14],[s*5,97,18],[s*7,89,18]);
      oval(gold,s*7,89,18,1.4,2,1.4);
    }
    box(0x935137,4,99,-23,28,20,7,2,-.12);
    box(0xffdaa0,4,108,-23,25,2,4,1,-.12);
    box(0x52628c,0,82,-24,43,43,20,9);
    box(0x8ed3d6,0,83,-26,40,39,19,8);
    box(0xc6aff0,0,75,-34,34,19,9,4);
    box(0xffb8be,0,81,-38,31,2,2,1);
    star(gold,8,92,-36,7,Math.PI);
    oval(paper,-9,91,-35,6,6,1);
    for(const s of sides) oval(coral,-9+2*s,91,-36,2.2,4,1,-s*.65);
    star(paper,-7,74,-39,5,Math.PI);
    oval(0x62b6ba,8,74,-39,4,4,1);
  });
  const limbs=sides.map(s=>{
    const arm=joint(body,s*23,100), leg=joint(body,s*11,55);
    arm.rotation.z=s*.16;
    sculpt(arm,({oval,box})=>{
      oval(0x9075b0,0,-12,0,9,20,10);
      box(plum,0,-28,0,15,8,16,3);
      oval(skin,0,-35,1,6.8,8,7);
      oval(skin,-3*s,-34,6,3,4,3);
    });
    sculpt(leg,({oval,box,add})=>{
      oval(skin,0,-19,0,7.4,19,7.4);
      box(0x3c619b,0,-5,0,20,15,28,5);
      [coral,gold,0x84cdb6,0x79b9eb,lilac,paper].forEach((c,i)=>
        add(new T.CylinderGeometry(8,8,3.55,16),c,0,-25-i*3.5,0));
      box(0xe57840,0,-52.5,4,19,5,30,2.5);
      box(paper,0,-46,4,19,12,29,6);
      oval(0xf79555,0,-41,1,9,3,10);
      for(const z of [6,10]) box(paper,0,-39,z,12,2,2,1);
    });
    return {arm,leg,s};
  });
  return (t,step,move)=>{
    const swing=Math.sin(step)*move;
    head.rotation.z=.035*Math.sin(t*2)-swing*.045;
    head.rotation.y=.09*Math.sin(t*1.5)*(1-move);
    lids.scale.y=blink(t);
    for(const {arm,leg,s} of limbs) {
      arm.rotation.x=s*swing*.72-.08;
      leg.rotation.x=-s*swing*.54;
      leg.position.y=55+move*(7*Math.max(0,s*Math.cos(step))-6*Math.sin(step)**2);
    }
  };
}

function maddie(body) {
  const head=joint(body,0,56,24), lids=eyes(head,11,-1,20.6);
  sculpt(head,({oval,add,line})=>{
    oval(ginger,0,0,0,29,22,22);
    oval(cream,0,-9,5,24,13,16);
    for(const s of sides) {
      add(new T.ConeGeometry(13,26,12).scale(1,1,.65),ginger,s*18,18.62,0,-s*.31);
      add(new T.ConeGeometry(8,17,12).scale(1,1,.45),0xff968a,s*19,18,5,-s*.31);
      oval(stripe,s*8,16,13,2.2,6,3,-s*.35);
      for(const y of [0,5]) oval(stripe,s*25,y,7,4,1.8,7,-s*.23,s*.6);
      oval(cream,s*4,-7,20,6.5,5,3);
      line(ink,.62,[0,-7,23.4],[s*3,-9,23.2],[s*6,-8,23]);
      for(const a of [-1,1]) line(0x94553e,.46,[s*14,-7,18],[s*23,-7+a*2,17],[s*33,-7+a*4,14]);
    }
    oval(stripe,0,15,15,2.5,7,3);
    oval(0xde7168,0,-5.5,23,2.8,2,1.5);
  });
  sculpt(body,({oval,star})=>{
    oval(ginger,0,30,-3,18,18,34);
    oval(cream,0,25,7,16,14,26);
    oval(cream,0,32,21,14,15,13);
    for(const z of [-22,-10,2]) oval(stripe,0,32,z,17,16-z*z*.008,3);
    oval(0x4488bf,0,37,23,19,5,17);
    star(gold,0,31,39,6);
  });
  const tail=joint(body,0,32,-30);
  sculpt(tail,({oval,line})=>{
    line(ginger,6,[0,0,0],[0,8,-16],[1,26,-21],[7,36,-18]);
    oval(stripe,0,13,-18,6.4,4,6.4);
    oval(stripe,1,24,-21,6.5,4,6.5);
    oval(cream,7,36,-18,8,11,8,-.6);
  });
  const paws=[];
  for(const s of sides) for(const end of sides) {
    const leg=joint(body,s*10,27,end*19-3);
    sculpt(leg,({oval})=>{
      oval(ginger,0,-7,0,7,14,end<0?10:7);
      oval(cream,0,-19,0,6,7,6);
      oval(cream,0,-22,2,7,5,9);
    });
    paws.push({leg,phase:s*end});
  }
  return (t,step,move)=>{
    tail.rotation.z=.48*Math.sin(t*3)+.17*move*Math.sin(step);
    tail.rotation.x=-.33*move;
    head.rotation.z=.065*Math.sin(t*2.4);
    head.rotation.y=.16*Math.sin(t*1.8)*(1-move);
    lids.scale.y=blink(t+.8);
    for(const {leg,phase} of paws) {
      leg.rotation.x=-phase*.61*Math.sin(step)*move;
      leg.position.y=27+move*(5*Math.max(0,phase*Math.cos(step))-4*Math.sin(step)**2);
    }
  };
}

function blink(t) {
  return Math.min(1,.09+Math.abs(t%3.7-2.4)*12);
}

export function actor(scene,name) {
  const cat=name==='maddie', group=joint(scene), body=joint(group);
  group.name=name;
  body.scale.setScalar(.01);
  const animate=cat?maddie(body):fae(body);
  const shadow=new T.Mesh(new T.PlaneGeometry(cat ? .85 : 1.12,cat ? 1.3 : .69),
    new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.022;
  group.add(shadow);
  let step=0, move=0;
  return {pos:group.position,draw(dx,dz,t,dt=1/60) {
    const distance=Math.hypot(dx,dz);
    if(distance>1e-5) {
      const turn=Math.atan2(dx,dz)-group.rotation.y;
      group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-19*dt));
    }
    move+=(Math.min(1,distance/Math.max(dt,.001)/1.7)-move)*(1-Math.exp(-16*dt));
    step+=Math.min(distance*(cat?7:4.6),dt*(cat?23:17));
    body.position.y=move*(cat ? .024 : .036)*Math.cos(step)**2;
    body.scale.y=.01*(1+.006*Math.sin(t*3)*(1-move));
    animate(t,step,move);
  }};
}
