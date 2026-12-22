import * as T from 'three';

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

function raccoon(scene,oval) {
  const fur=0x90919e,mask=0x403746,ink=0x201926,pink=0xff9088;
  const body=new T.Group(),head=new T.Group(),tail=new T.Group();
  scene.add(body);
  body.position.set(2,0,-44);
  body.add(head,tail);
  head.position.set(0,1.23,.05);
  tail.position.set(.17,.34,-.29);
  for(let j=0;j<7;j++) {
    const r=.165+.071*Math.sin(j*.52);
    oval(tail,j%2?fur:mask,j*.146,j*j*.021,-.1,r,r,.21);
  }
  oval(body,fur,0,.57,0,.47,.53,.4);
  oval(body,cream,0,.53,.21,.344,.414,.23);
  oval(body,0xe34e50,0,.895,0,.46,.13,.43);
  oval(body,gold,0,.835,.437,.084);
  oval(head,fur,0,0,0,.679,.509,.493);
  const brows=[],arms=[];
  for(const s of [-1,1]) {
    oval(body,mask,s*.25,.115,.122,.184,.118,.24);
    arms.push(oval(body,mask,s*.35,.646,.29,.124,.265,.13));
    oval(head,cream,s*.458,.35,0,.197,.246,.14,-s*.49);
    oval(head,mask,s*.458,.35,.042,.165,.211,.123,-s*.49);
    oval(head,pink,s*.458,.35,.116,.1,.137,.063,-s*.49);
    oval(head,cream,s*.34,-.116,.203,.357,.215,.23,s*.18);
    oval(head,mask,s*.293,.017,.333,.314,.183,.166,-s*.26);
    oval(head,ink,s*.23,.02,.493,.079,.104,.039);
    oval(head,0xffffff,s*.23-.017,.062,.527,.029);
    oval(head,pink,s*.397,-.115,.456,.084,.047,.024);
    brows.push(oval(head,cream,s*.227,.205,.441,.115,.035,.03));
  }
  oval(head,cream,0,-.126,.446,.235,.17,.137);
  oval(head,ink,0,-.066,.578,.091,.06,.051);
  const mouth=new T.Mesh(new T.TorusGeometry(.073,.016,6,16,Math.PI),new T.MeshLambertMaterial({color:ink}));
  head.add(mouth);
  return (t,state,p)=>{
    const {phase,calm=0,pulse,specialPose=0}=state;
    const happy=phase==='home'||phase==='done';
    const comfort=happy?1:Math.min(1,Math.max(0,calm/100));
    const worry=happy?0:1-comfort;
    const fighting=phase==='calm';
    const windup=fighting && pulse && pulse.phase==='telegraph' ? Math.max(0,Math.min(1,pulse.progress)) : 0;
    const burst=fighting && pulse && pulse.phase==='burst' ? Math.max(0,1-(pulse.age-pulse.telegraph)/pulse.burst) : 0;
    const beat=Math.sin(t*6);
    const hop=happy?.14*Math.max(0,beat):fighting?.05*comfort*Math.abs(beat)+.035*windup:0;
    body.rotation.y=Math.atan2(p.x-2,p.z+44);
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

export function chimes(scene,kit,blocks) {
  const sphere=new T.SphereGeometry(1,18,12),materials=new Map();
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
