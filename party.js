import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {press} from './clay.js';
import {shade} from './paint.js';

const ink=0x5b3530, skin=0xffc59f, paper=0xfff9ed, gold=0xffd565, coral=0xf68676;
const hair=0x94553e, auburn=0xaf6948, plum=0x756492, lilac=0x9981bc;
const ginger=0xffad63, stripe=0xd87240, cream=0xffebcd;
const sides=[-1,1];
const wash=new T.MeshLambertMaterial({vertexColors:true}); wash.defines={MOVING:''};

// Sculpt in centimetres. Bake the painted pieces into one mesh per moving joint.
export function joint(parent,x=0,y=0,z=0) {
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// Everything soft is pressed into one skin; hairlines, stars and shapes given
// with `add` are laid on top. `crisp` keeps small things, like eyes, as they are.
export function sculpt(node,build,{crisp=false,melt=1.5}={}) {
  const pieces=[], clay=[];
  const tinted=hex=>new T.Color(hex).toArray();
  function add(shape,color,x=0,y=0,z=0,roll=0,yaw=0) {
    const g=shape.index ? shape.toNonIndexed() : shape;
    g.rotateZ(roll).rotateY(yaw).translate(x,y,z);
    const c=new T.Color(color), n=g.attributes.position.count, rgb=new Float32Array(n*3);
    for(let i=0;i<n;i++) rgb.set([c.r,c.g,c.b],3*i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3)); g.deleteAttribute('uv');
    pieces.push(g);
  }
  const put=(kind,color,at,size,roll=0,yaw=0,more={})=>clay.push({kind,color,size,blend:melt,...more,
    matrix:new T.Matrix4().makeRotationY(yaw).multiply(new T.Matrix4().makeRotationZ(roll)).setPosition(...at)});
  // Top to bottom: [height, half-width, half-depth, x, z, band below, pitch].
  function profile(base,rows) {
    if(rows.some(r=>r[6])) { // a leaning tail: string its rings into a tube
      let hue=base; const path=rows.map(([y,w,d,x=0,z=0,tint])=>{ hue=tint??hue; return [x,y,z,Math.max(.6,(w+d)/2),hue]; });
      for(let i=1;i<path.length;i++) line(path[i-1][4],0,path[i-1],path[i]);
      return;
    }
    const bands=[]; let hue=tinted(base);
    for(const row of rows) { if(row[5]!==undefined) hue=tinted(row[5]); bands.push([row[0],hue]); }
    const lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9];
    for(const [y,w,d,x=0,z=0] of rows) [[x,w],[y,0],[z,d]].forEach(([v,r],i)=>{ lo[i]=Math.min(lo[i],v-r); hi[i]=Math.max(hi[i],v+r); });
    const middle=lo.map((v,i)=>(v+hi[i])/2), size=lo.map((v,i)=>Math.max(.5,(hi[i]-v)/2));
    put('profile',base,middle,size,0,0,{rows,middle,stain:bands.some(b=>b[1]!==bands[0][1]) ? y=>{
      let paint=bands[0][1]; for(const [top,c] of bands) if(y+middle[1]<=top) paint=c; return paint;
    } : undefined});
  }
  function oval(c,x,y,z,w,h,d,roll=0,yaw=0) {
    if(crisp || Math.min(w,h,d)<1.45) add(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z,roll,yaw);
    else put('ball',c,[x,y,z],[w,h,d],roll,yaw,Math.max(w,h,d)<3.5?{blend:.3}:{});
  }
  function box(c,x,y,z,w,h,d,r,roll=0) {
    if(Math.min(w,h,d)<2.6) add(new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z,roll);
    else put('box',c,[x,y,z],[w,h,d],roll,0,{round:Math.min(r*1.25,w/2.1,h/2.1,d/2.1)});
  }
  function line(c,r,...points) {
    if(r && (crisp || r<1.6)) {
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      return add(new T.TubeGeometry(path,12,r,6),c);
    }
    const path=r ? new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))).getPoints(10).map(p=>[p.x,p.y,p.z,r]) : points;
    const size=[0,1,2].map(i=>Math.max(...path.map(p=>Math.abs(p[i])+p[3])));
    put('tube',c,[0,0,0],size,0,0,{points:path});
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
  build({add,oval,box,line,star,profile});
  if(clay.length) { const g=press(clay,{cell:1.05}); g.deleteAttribute('aGrain'); node.add(new T.Mesh(g,wash)); }
  if(pieces.length) node.add(new T.Mesh(mergeGeometries(pieces),wash));
}

export function eyes(head,x,y,z) {
  const lids=joint(head,0,y,z);
  sculpt(lids,({oval})=>{
    for(const s of sides) {
      oval(0x38232a,x*s,0,0,3.35,4.75,2,0,s*.35);
      oval(0x9a5940,x*s,-1.75,1.45,2.35,2,.65,0,s*.35);
      oval(0x301e29,x*s,.45,1.72,2.18,3,.62,0,s*.35);
      oval(paper,x*s-.8,1.6,2.38,1.05,1.12,.5);
    }
  },{crisp:true});
  return lids;
}

function fae(body) {
  const head=joint(body,0,141,0), lids=eyes(head,13,-4,30.2), song=joint(head,0,-13.2,31.2);
  sculpt(song,({add})=>{ // wide open and smiling: flat on top, corners up, bent round the face
    const open=(k,z)=>{
      const g=new T.ShapeGeometry(new T.Shape().moveTo(-7*k,2.6*k).quadraticCurveTo(0,.6*k,7*k,2.6*k).bezierCurveTo(6.6*k,-9.4*k,-6.6*k,-9.4*k,-7*k,2.6*k),14), at=g.attributes.position;
      for(let i=0;i<at.count;i++) at.setZ(i,z-at.getX(i)**2*.017-Math.min(0,at.getY(i))**2*.012);
      g.computeVertexNormals(); return g;
    };
    add(open(1.16,1.1),ink); add(open(1,1.5),0x8a2f3c); add(open(.52,1.9).translate(0,-2.9,0),0xf08f8c);
  });
  sculpt(head,({oval,line,star,profile})=>{
    profile(0x8e503a,[[35,0,0],[30,22,21,0,-5],[20,33,30,0,-6],[6,38,33,0,-6],
      [-9,37,31,0,-8],[-21,33,25,0,-11],[-29,25,17,0,-14],[-33,0,0,0,-15]],24);
    oval(skin,0,-2,5,34,29,28);
    line(ink,.85,[-6.4,-11.2,30.7],[-3.2,-13.4,31],[0,-14.1,31],[3.2,-13.4,31],[6.4,-11.2,30.7]);
    oval(hair,0,15,-3,37,22,33);
    oval(0xb4b3be,-8,30,-17,11,7,12);
    oval(hair,-10,33,-22,15,11,14);
    oval(auburn,-17,35,-18,9,8,10);
    for(const s of sides) {
      oval(skin,s*33,-6,4,5,7,5);
      oval(0xf18f80,s*20,-10,26.2,5,2.6,1,0,s*.58);
      profile(hair,[[24,4,6,s*22,9],[14,9,12,s*29,10],[1,7,11,s*32,11],
        [-13,5,8,s*32,12],[-22,3.6,5,s*32,11],[-30,0,0,s*30,9]]);
      profile(auburn,[[16,3,4,s*26,17],[6,5,6,s*30,17],[-7,3,4,s*30,18],[-21,0,0,s*29,15]]);
      profile(hair,[[27,0,0,s*20,-9],[23,3,5,s*24,-9.5],[16,6,10,s*28,-10],[0,9,15,s*31,-10],[-16,7,12,s*32,-11],
        [-26,5,7,s*31,-14],[-35,0,0,s*29,-17]]);
      profile(auburn,[[31,4,4,s*9,13],[24,11,9,s*15,19],[15,11,9,s*21,20],
        [7,6,6,s*26,21],[0,0,0,s*30,20]]);
      line(ink,.85,[s*8.5,5.4,31],[s*12.5,6.1,30.2],[s*17,4.2,28]);
    }
    // From behind: broad locks that fall from the crown and turn in at the nape.
    for(const [x,low,tone] of [[-29,-27,hair],[29,-28,hair],[-16,-33,0x9b5a42],[16,-34,0x9b5a42],[0,-36,hair]]) profile(tone,
      [[34,0,0,x*.2,-15],[31,4,4,x*.28,-18],[25,8,7,x*.46,-25],[14,11,8,x*.78,-30.5],[-2,12,8,x*.98,-33],[-18,10,7,x,-31],[-28,6,5,x*.95,-26],[low,0,0,x*.86,-21]]);
    for(const [x,k] of [[-9,-1],[8,1],[23,1]]) line(auburn,1.7,[x*.45,25,-31],[x*.85,10,-38.5+Math.abs(x)*.12],[x*1.02,-6,-40+Math.abs(x)*.14],[x*1.04+k,-20,-36+Math.abs(x)*.1]);
    profile(hair,[[33,2,3,2,12],[27,12,9,-3,20],[19,14,10,-9,24],
      [11,10,7,-15,25],[6,5,4,-20,26],[2,0,0,-25,24]]);
    profile(auburn,[[33,2,3,5,12],[25,10,9,8,22],[16,11,9,6,26],
      [9,7,5,2,30],[3,0,0,-6,33]]);
    line(0xcf8960,1.1,[-16,24,29],[-21,20,29],[-24,16,28]);
    star(ink,24.6,14.5,28.6,9,.62);
    star(gold,25.2,14.5,29.6,8,.62);
  });
  sculpt(body,({oval,box,line,star,profile})=>{
    box(0x3c5683,0,58,0,40,21,30,8);
    profile(plum,[[110,0,0],[106,18,14],[100,24,17],[87,22,18],[76,24,19],
      [69,24,18],[68,22,17,0,0,0x65527e],[63,22,17],[62,19,15],[62,0,0]],20);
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
    line(0x685381,.68,[-14,79,-38.7],[0,78,-39],[14,79,-38.7]);
    line(gold,.95,[12,81,-39],[12,77,-40],[11,76,-40]);
    star(gold,8,92,-36,7,Math.PI);
    oval(paper,-9,91,-35,6,6,1);
    for(const s of sides) oval(coral,-9+2*s,91,-36,2.2,4,1,-s*.65);
    star(paper,-7,74,-39,5,Math.PI);
    oval(0x62b6ba,8,74,-39,4,4,1);
  });
  const limbs=sides.map(s=>{
    const arm=joint(body,s*23,100), leg=joint(body,s*11,55);
    arm.rotation.z=s*.16;
    sculpt(arm,({profile,oval})=>{
      profile(0x9075b0,[[6,0,0,-3*s],[3,7,8,-2*s],[-3,9,10,-s],[-15,8,9,0,-1],
        [-23,9,9.5,0,1],[-26,8,9,0,2],[-27,7,8,0,2,plum],[-32,7,8,0,3],
        [-32,5,6,0,3,skin],[-36,5.8,6.5,0,3],[-40,5,5,-s,3],[-43,0,0,-2*s,3]]);
      oval(skin,-3*s,-35,8,2.6,3.8,2.6);
    });
    sculpt(leg,({oval,box,profile})=>{
      profile(0x3c619b,[[3,0,0],[0,10,13],[-11,10,12],[-13,9,11],[-13,8,9,0,0,skin],
        [-20,7,7.5,0,1],[-24,7,7,0,0],[-24,8,8,0,0,coral],[-27,8,8,0,0,gold],
        [-30,7.8,8,0,0,0x84cdb6],[-33,7.5,7.7,0,0,0x79b9eb],[-36,7,7.3,0,0,lilac],
        [-39,6.8,7,0,0,paper],[-45,6.6,7]],16);
      box(0xe57840,0,-52.5,4,19,5,30,2.5);
      box(paper,0,-46,4,19,12,29,6);
      oval(0xf79555,0,-41,1,9,3,10);
      for(const z of [6,10]) box(paper,0,-39,z,12,2,2,1);
    });
    return {arm,leg,s};
  });
  return (t,step,move,pose={})=>{
    const air=pose.air??0, land=pose.land??0;
    const sing=pose.sing??0, special=pose.special??0;
    const swing=Math.sin(step)*move;
    head.rotation.z=.035*Math.sin(t*2)-swing*.045;
    head.rotation.y=.09*Math.sin(t*1.5)*(1-move)+special*.06*Math.sin(t*8);
    head.rotation.z=sing*.09*Math.sin(t*2.6);
    song.visible=sing>.05 || special>.05;
    song.scale.set(1,Math.max(.45,(.84+.16*Math.sin(t*13)*Math.sin(t*5.3))*Math.max(sing,special)),1);
    head.rotation.x=-.12*special-.17*sing+.1*land-.04*air+.024*Math.sin(t*2.1)*(1-move);
    body.rotation.y=.1*sing*Math.sin(t*2.6)+.05*Math.sin(t*9)*special-.075*swing*(1-air);
    lids.scale.y=blink(t);
    for(const {arm,leg,s} of limbs) {
      let armX=s*swing*.72-.08, armZ=s*(.16+.026*Math.sin(t*2.1)*(1-move));
      let legX=-s*swing*.54;
      let legY=55+move*(7*Math.max(0,s*Math.cos(step))-6*Math.sin(step)**2);
      // Jump: reach up and tuck into a small leap.
      armX+=air*(-1.85);
      armZ+=s*air*.42;
      legX+=air*(s*.34-.18);
      legY+=air*(s>0?8:4);
      // Landing: spread for balance and let the knees give.
      armX+=-.22*land;
      armZ+=s*.3*land;
      legX+=land*(s>0?-.24:.18);
      // Singing: one hand carries the song out, the other rests on her heart.
      const lilt=Math.sin(t*5.2)*.12;
      armX+=((s>0 ? -1.95+lilt : -.95)-armX)*sing;
      armZ+=((s>0 ? .5 : .62)-armZ)*sing;

      // Special cast: both arms lift into a storybook spell-casting V.
      const castBob=Math.sin(t*9)*.07*special;
      armX=armX*(1-special)+special*(-2.15+castBob);
      armZ=armZ*(1-special)+s*.72*special;
      legX+=special*s*.1;
      arm.rotation.x=Math.max(-2.75,armX);
      arm.rotation.z=armZ;
      leg.rotation.x=legX;
      leg.position.y=legY;
    }
  };
}

function maddie(body) {
  const head=joint(body,0,56,24), lids=eyes(head,11,-1,20.6);
  sculpt(head,({oval,add,line,profile})=>{
    profile(ginger,[[22,0,0],[21,11,9],[17,20,15],[10,25,20],[2,28,22],
      [-6,30,21],[-11,28,19],[-16,21,15],[-20,13,10],[-22,0,0]],24);
    profile(cream,[[-4,0,0,0,20],[-7,14,6,0,16],[-10,23,10,0,11],
      [-14,22,12,0,7],[-19,15,10,0,5],[-22,0,0,0,3]],20);
    for(const s of sides) {
      profile(ginger,[[31,0,0,s*22],[29,3,2,s*22],[22,7,4,s*20],[14,11,7,s*17],[8,13,9,s*15]],18);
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
  sculpt(body,({oval,star,profile})=>{
    profile(ginger,[[48,0,0,0,-6],[46,10,23,0,-5],[40,16,31,0,-4],
      [31,18,34,0,-3],[23,17,32,0,-2],[17,14,27,0,0,cream],[13,10,20,0,3],[12,0,0]],24);
    profile(cream,[[39,11,9,0,21],[32,14,13,0,21],[23,13,14,0,18],
      [16,11,14,0,12],[12,0,0,0,6]],16);
    for(const z of [-22,-10,2]) profile(stripe,[[48-z*z*.004,0,0,0,z],
      [46-z*z*.004,11,3,0,z],[40,16.5-z*z*.007,2.5,0,z],[30,18-z*z*.007,0,0,z]]);
    oval(0x4488bf,0,37,23,19,5,17);
    star(gold,0,31,39,6);
  });
  const tail=joint(body,0,32,-30);
  sculpt(tail,({profile})=>{
    profile(cream,[[43,0,0,12,-13],[42,3,3,10,-14,cream,.55],[39,4.6,4.6,7,-16,cream,.5],
      [34,5.5,5.5,4,-19,ginger,.36],[28,6,6,2,-21,stripe,.14],[23,6.3,6.3,1,-21,ginger,-.1],
      [16,6.5,6.5,0,-20,stripe,-.24],[11,6.6,6.6,0,-18,ginger,-.55],
      [6,6.8,6.8,0,-14,ginger,-.98],[3,7,7,0,-8,ginger,-1.3],[1,7,7,0,2,ginger,-1.5]]);
  });
  const paws=[];
  for(const s of sides) for(const end of sides) {
    const leg=joint(body,s*10,27,end*19-3);
    sculpt(leg,({profile})=>{
      const rear=end<0;
      profile(ginger,[[10,0,0,-2*s],[5,7,rear?10:8,-s],[-3,rear?8:7,rear?11:8,0,1],
        [-10,6,rear?8:6,0,rear?1:-1],[-16,5,5,0,-1,cream],[-20,5.5,6,0,0],
        [-23,6.5,8.5,0,2],[-26,6,8,0,2],[-27,4,6,0,2],[-27,0,0,0,2]]);
    });
    paws.push({leg,phase:s*end});
  }
  return (t,step,move,pose={})=>{
    const air=pose.air??0, land=pose.land??0;
    tail.rotation.z=.32*Math.sin(t*1.7)*(1-move)+.37*move*Math.sin(step-.65);
    tail.rotation.x=-.33*move-.24*air+.08*Math.sin(t*2.2)*(1-move);
    head.rotation.z=.065*Math.sin(t*2.4)*(1-move)-.04*move*Math.sin(step);
    head.rotation.y=.16*Math.sin(t*1.8)*(1-move);
    head.rotation.x=-.08*air+.09*land;
    lids.scale.y=blink(t+.8);
    for(const {leg,phase} of paws) {
      leg.rotation.x=-phase*.61*Math.sin(step)*move+air*phase*.32+land*phase*.12;
      leg.position.y=27+move*(5*Math.max(0,phase*Math.cos(step))-4*Math.sin(step)**2)+air*(phase>0?4:0);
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
  body.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  const shadow=new T.Mesh(new T.PlaneGeometry(cat ? .85 : 1.12,cat ? 1.3 : .69),
    new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.022;
  group.add(shadow);
  let sing=0, step=0, move=0, air=0, land=0, wasGrounded=true;
  const clamp01=value=>Math.min(1,Math.max(0,Number.isFinite(value)?value:0));
  return {root:group,pos:group.position,draw(dx,dz,t,dt=1/60,pose={}) {
    const distance=Math.hypot(dx,dz);
    if(Number.isFinite(pose.faceYaw)) {
      const turn=pose.faceYaw-group.rotation.y;
      group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-22*dt));
    } else if(distance>1e-5) {
      const turn=Math.atan2(dx,dz)-group.rotation.y;
      group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-19*dt));
    }
    // One note runs into the next, so the pose holds between them.
    sing=pose.attackPose>.05 ? Math.min(1,sing+dt*9) : Math.max(0,sing-dt*2.6);
    const grounded=pose.grounded!==false;
    if(!wasGrounded && grounded) land=1;
    wasGrounded=grounded;
    air+=((grounded?0:1)-air)*(1-Math.exp(-dt*(grounded?18:15)));
    land*=Math.exp(-dt*9);
    if(land<.001) land=0;
    move+=(Math.min(1,distance/Math.max(dt,.001)/1.7)-move)*(1-Math.exp(-16*dt));
    step+=Math.min(distance*(cat?7:4.6),dt*(cat?23:17));
    body.position.y=move*(cat ? .024 : .036)*Math.cos(step)**2;
    body.scale.y=.01*(1+.006*Math.sin(t*3)*(1-move)-.085*land);
    // Keep the contact shadow on the ground while the character jumps.
    shadow.position.y=.022-group.position.y;
    animate(t,step,move,{
      air,
      land,
      sing,
      special:clamp01(pose.specialPose)
    });
  },reset() {
    sing=0; step=0; move=0; air=0; land=0; wasGrounded=true;
    body.position.y=0;
    body.rotation.y=0;
    group.rotation.y=0;
    body.scale.setScalar(.01);
    shadow.position.y=.022-group.position.y;
  }};
}
