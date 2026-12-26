import * as T from 'three';
import {spiralGeometry} from './frog.js';

const cream=0xffefcc,gold=0xffb637,wood=0x874938,teal=0x397f84;
const shrines=[[-7,-32,0xff4986],[6,-34,0xffdb19],[-3,-41,0x31b5ff]];

function frame(add,color,index) {
  add('contact',0xffffff,0,.018,0,3.5,2.5,1,0,-Math.PI/2);
  add('post',0xd09572,0,.09,0,1.15,.18,.78);
  add('post',cream,0,.21,0,1.09,.1,.72);
  add('post',teal,0,.27,0,.83,.035,.53);
  for(const s of [-1,1]) {
    const x=.84*s;
    add('post',wood,x,1.28,0,.11,2.13,.11);
    add('post',teal,x,.46,0,.17,.4,.17);
    for(const y of [.34,.66,2.13]) add('post',gold,x,y,0,.18,.063,.18);
    add('round',color,x,2.36,.16,.105);
    add('box',cream,.55*s,2.59,0,1.27,.14,1.02,-s*.32);
    add('box',color,.55*s,2.69,0,1.32,.16,1.08,-s*.32);
    for(let i=-2;i<=2;i++) add('round',color,1.15*s,2.48,i*.209,.12,.095,.108);
    add('round',0x72b770,.85*s,.45,.22,.086,.25,.08,-s*.69);
    add('round',0x54ac83,.79*s,.41,.26,.08,.21,.08,s*.86);
    for(let j=0;j<5;j++) {
      const a=j*Math.PI*.4;
      add('round',color,.82*s+.095*Math.sin(a),.5+.095*Math.cos(a),.34,.068);
    }
    add('round',cream,.82*s,.5,.39,.06);
  }
  add('box',wood,0,2.36,0,2.18,.22,.32);
  add('rim',gold,0,2.16,0,.14);
  add('round',gold,0,2.92,0,.1,.1,.62);
  // Countable ivory inlays give the tune a second cue besides hue.
  add('round',teal,0,2.6,.48,.42,.225,.09);
  for(let j=0;j<=index;j++) add('box',cream,(j-index/2)*.205,2.6,.57,.11,.11,.04,Math.PI/4);
}

function raccoon(scene,oval,pup=false, origin={x:2,z:-44}) {
  const fur=pup?0xde994f:0x90919e,mask=pup?0x814427:0x403746,ink=0x201926,pink=0xff9088;
  const body=new T.Group(),head=new T.Group(),tail=new T.Group();
  scene.add(body);
  body.position.set(origin.x,0,origin.z);
  body.add(head,tail);
  head.position.set(0,1.23,.05);
  tail.position.set(.17,.34,-.29);
  // Contiguous cross sections, with colour changes on the skin rather than
  // extra shells for the mask, cheek patches and bib.
  function coat(parent,rows,paint) {
    const points=[],colors=[],faces=[],n=48;
    rows.forEach(([y,w,d,z],i)=>{
      for(let j=0;j<n;j++) {
        const angle=j*2*Math.PI/n, u=Math.sin(angle), v=Math.cos(angle);
        points.push(w*u,y,z+d*v);
        colors.push(...new T.Color(paint(Math.abs(w*u),y,v)).toArray());
        const a=i*n+j,b=i*n+(j+1)%n;
        if(i) faces.push(a-n,b-n,a,b-n,b,a);
      }
    });
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(faces); geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true}));
    parent.add(mesh); return mesh;
  }
  const path=new T.CatmullRomCurve3((pup?[[0,0,0],[.36,.17,-.17],[.57,.48,-.22],[.46,.82,-.17]]:
    [[0,0,0],[.45,.11,-.24],[.84,.38,-.23],[1,.81,-.12],[.87,1.09,0]]).map(p=>new T.Vector3(...p)));
  const plume=new T.TubeGeometry(path,36,1,16,false),vertices=plume.attributes.position;
  const stripes=[];
  for(let i=0;i<vertices.count;i++) {
    const u=Math.floor(i/17)/36, center=path.getPointAt(u);
    const radius=(pup?.115:.25)*Math.sqrt(1-u**6)*(.55+.45*Math.sin(Math.PI*u));
    const p=new T.Vector3().fromBufferAttribute(vertices,i).sub(center).multiplyScalar(radius).add(center);
    vertices.setXYZ(i,p.x,p.y,p.z);
    stripes.push(...new T.Color(pup?(u>.72?cream:fur):(Math.floor(u*7)%2?fur:mask)).toArray());
  }
  plume.setAttribute('color',new T.Float32BufferAttribute(stripes,3)); plume.computeVertexNormals();
  tail.add(new T.Mesh(plume,new T.MeshLambertMaterial({vertexColors:true})));
  coat(body,[[.07,0,0,0],[.12,.33,.27,0],[.27,.44,.36,0],[.45,.45,.39,0],[.64,.39,.34,0],[.8,.33,.29,0],[1,.27,.24,0],[1.04,0,0,0]],
    (x,y,v)=>v>.65&&x<.31&&y>.14?cream:fur);
  coat(body,[[.78,.36,.32,0],[.8,.38,.34,0],[.91,.35,.32,0],[.93,.31,.29,0]],()=>0xbd3935);
  oval(body,gold,0,.798,.345,.078,.092,.026);
  coat(head,[[-.46,0,0,.07],[-.41,.34,.32,.06],[-.3,.54,.42,.045],[-.19,.66,.47,.02],[-.12,pup?.63:.72,.49,0],[-.06,.66,.51,0],[.04,.62,.52,0],[.13,.6,.49,0],[.19,.57,.46,0],[.33,.49,.37,0],[.44,.32,.26,0],[.5,0,0,0]],
    (x,y,v)=>v<.15?fur:y<-.1+.1*x?cream:!pup&&x>.074&&y<.12+.14*x?mask:fur);
  if(pup) {
    coat(head,[[.24,.57,.47,0],[.29,.59,.49,0],[.43,.51,.44,0],[.56,.35,.32,0],[.61,.14,.14,0],[.62,0,0,0]],(x,y)=>y<.29?0x942d2d:0xd84436);
    oval(head,0xb7332f,0,.26,.43,.53,.044,.32,-.04);
    oval(head,0x952e2b,0,.62,0,.075,.045,.075);
  }
  const brows=[],arms=[];
  const chaos=new T.Group(), eyes=[];
  head.add(chaos);
  const spiral=spiralGeometry(), violet=new T.MeshBasicMaterial({color:0x873acb});
  const swirls=[];
  for(const s of [-1,1]) {
    oval(body,mask,s*.25,.115,.122,.184,.118,.24);
    arms.push(oval(body,mask,s*.35,.646,.29,.124,.265,.13));
    if(pup) {
      const ear=coat(head,[[-.38,0,0,.16],[-.34,.115,.085,.16],[-.24,.17,.12,.14],[-.09,.18,.13,.11],[.12,.15,.14,.07],[.26,.12,.11,.04],[.34,0,0,0]],
        (x,y)=>y<-.26?0x683920:mask);
      ear.position.x=s*.583;
      ear.rotation.z=s*.29;
    }
    else {
      oval(head,cream,s*.458,.35,0,.197,.246,.14,-s*.49);
      oval(head,mask,s*.458,.35,.042,.165,.211,.123,-s*.49);
      oval(head,pink,s*.458,.35,.116,.1,.137,.063,-s*.49);
    }
    eyes.push(oval(head,ink,s*.23,.02,.493,.079,.104,.039),
      oval(head,0xffffff,s*.23-.017,.062,.527,.029));
    oval(chaos,0xffefff,s*.23,.02,.493,.14,.14,.052);
    const swirl=new T.Mesh(spiral,violet);
    swirl.position.set(s*.23,.02,.49); swirl.scale.setScalar(1.75);
    chaos.add(swirl); swirls.push(swirl);
    const zig=[0,1,2,3,4].map(i=>new T.Vector3(s*(.69+i*.067),.21+i*.074+(i%2)*.14,0));
    chaos.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(zig),24,.023,6),violet));
    oval(head,pink,s*.397,-.115,.409,.079,.033,.016).rotation.y=s*.48;
    brows.push(oval(head,cream,s*.227,.205,.441,.115,.035,.03));
  }
  oval(head,cream,0,-.126,.446,.235,.17,.137);
  oval(head,ink,0,-.066,.578,.091,.06,.051);
  const mouth=new T.Mesh(new T.TorusGeometry(.073,.016,6,16,Math.PI),new T.MeshLambertMaterial({color:ink}));
  head.add(mouth);
  return (t,state,p)=>{
    const {phase,calm=0,pulse,specialPose=0}=state;
    const happy=phase==='home'||phase==='done';
    chaos.visible=!happy;
    for(const eye of eyes) eye.visible=happy;
    swirls.forEach((mesh,i)=>{mesh.rotation.z=t*(i?4:-4);});
    const comfort=happy?1:Math.min(1,Math.max(0,calm/100));
    const worry=happy?0:1-comfort;
    const fighting=phase==='calm';
    const windup=fighting && pulse && pulse.phase==='telegraph' ? Math.max(0,Math.min(1,pulse.progress)) : 0;
    const burst=fighting && pulse && pulse.phase==='burst' ? Math.max(0,1-(pulse.age-pulse.telegraph)/pulse.burst) : 0;
    const beat=Math.sin(t*6);
    const hop=happy?.14*Math.max(0,beat):fighting?.05*comfort*Math.abs(beat)+.035*windup:0;
    body.rotation.y=Math.atan2(p.x-origin.x,p.z-origin.z);
    body.position.y=hop;
    body.scale.set(1+.07*windup+.05*burst,1-.11*windup+.08*burst,1+.07*windup+.05*burst);
    head.rotation.z=.085*Math.sin(t*3)*(happy?1:.35+.65*comfort)+worry*.045*Math.sin(26*t)+specialPose*.22*Math.sin(t*9);
    head.rotation.x=happy?-.17+.09*beat:-.14*comfort+.1*worry-.16*windup+.16*specialPose*Math.sin(t*8);
    tail.rotation.z=(.17+.07*comfort+.1*specialPose)*Math.sin((4+2.4*comfort+4*specialPose)*t)+.09;
    const grin=happy||comfort>.82;
    mouth.position.set(0,grin?-.148:-.224+.035*comfort,.571);
    mouth.rotation.z=grin?Math.PI:0;
    mouth.scale.setScalar(1+.25*specialPose);
    for(let i=0;i<2;i++) {
      const s=2*i-1;
      brows[i].rotation.z=s*(happy?.15:-.43+.5*comfort-.12*windup+.1*specialPose);
      arms[i].position.x=s*(.27+.2*(happy?1:comfort));
      arms[i].rotation.z=s*(happy?-1.2+.21*beat:.77*worry-.85*comfort+.12*worry*Math.sin(18*t)+.28*specialPose*Math.sin(t*10+i)+.2*windup);
    }
  };
}

function ovalFactory(materials=new Map()) {
  const sphere=new T.SphereGeometry(1,18,12);
  function oval(parent,color,x,y,z,w,h=w,d=w,angle=0) {
    if(!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}));
    const mesh=new T.Mesh(sphere,materials.get(color));
    mesh.castShadow=true;
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.rotation.z=angle;
    parent.add(mesh);
    return mesh;
  }
  return oval;
}

export function woodlandFoe(scene,species,origin) {
  return raccoon(scene,ovalFactory(),species==='pup',origin);
}

export function chimes(scene,kit,blocks) {
  const materials=new Map(),oval=ovalFactory(materials);
  // From the hollow underside, around the rolled lip, up to the suspension loop.
  const profile=[[.01,-.29],[.29,-.48],[.38,-.91],[.56,-1.12],[.62,-1.12],
    [.64,-1.05],[.49,-.89],[.435,-.7],[.4,-.42],[.35,-.3],[.23,-.2],[.01,-.15]];
  const shell=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40);
  const braid=new T.TorusGeometry(.59,.035,8,40);
  const halo=new T.TorusGeometry(.84,.028,6,48);
  const bells=shrines.map(([x,z,color],i)=>{
    blocks.push([x,z,.85]);
    const angle=-x*.055;
    kit.place(x,z,angle);
    frame(kit.add,color,i);
    const pivot=new T.Group();
    pivot.position.set(x,2.22,z);
    pivot.rotation.y=angle;
    const enamel=new T.MeshLambertMaterial({color,emissive:color});
    const bell=new T.Mesh(shell,enamel);
    bell.castShadow=true;
    oval(pivot,gold,0,-.17,0,.14,.1,.14);
    oval(pivot,gold,0,-1.12,0,.149);
    const trim=new T.Mesh(braid,materials.get(gold));
    trim.position.y=-1.012;
    trim.rotation.x=Math.PI/2;
    pivot.add(bell,trim);
    const ring=new T.Mesh(halo,new T.MeshBasicMaterial({color:0xffef89}));
    ring.position.set(x,.32,z);
    ring.visible=false;
    ring.rotation.x=Math.PI/2;
    scene.add(pivot,ring);
    let struck=0;
    return (t,notes)=>{
      const active=notes>i;
      if(active&&!ring.visible) struck=t;
      ring.visible=active;
      ring.position.y=.34+.05*Math.sin(3*t+i);
      const age=t-struck;
      const swing=active?.31*Math.exp(-2*age)*Math.sin(11*age):0;
      pivot.rotation.z=swing+.025*Math.sin(2*t+i);
      enamel.emissiveIntensity=active?.4+Math.abs(swing):.035;
    };
  });
  kit.place(2,-44);
  kit.add('contact',0xffffff,0,.018,0,2.22,1.75,1,0,-Math.PI/2);
  blocks.push([2,-44,.85]);
  kit.place(0,0);
  const animate=raccoon(scene,oval);
  return function update(t,state,p) {
    for(const bell of bells) bell(t,state.notes);
    animate(t,state,p);
  };
}
