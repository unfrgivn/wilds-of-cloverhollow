import * as T from 'three';
import {clayMaterial,clusters,fuse,rigid} from './clay.js';
import {unlined} from './watercolor.js';
import {foliage,paving,rand,shade,tau} from './paint.js';

const timber=0x874938,cream=0xffe5b4,gold=0xf4ae46,bronze=0x485062;
const blooms=[0xff7890,0xfff7db,0xffb635,0xbd8ff4];

// Local coordinates for each prop, one shared draw per shape for the entire set.
export function workshop(scene) {
  const shapes={box:new T.BoxGeometry(),round:new T.SphereGeometry(1,16,10),
    post:new T.CylinderGeometry(1,1,1,12),spike:new T.ConeGeometry(1,1,8),
    rim:new T.TorusGeometry(1,.09,6,36),petal:new T.SphereGeometry(1,6,4),
    flag:new T.ConeGeometry(1,1,3),contact:new T.PlaneGeometry()};
  const batches=new Map();
  const origin=new T.Object3D(),part=new T.Object3D();
  function place(x,z,angle=0,scale=1) {
    origin.position.set(x,0,z);
    origin.rotation.y=angle;
    origin.scale.setScalar(scale);
    origin.updateMatrix(); origin.matrix=origin.matrix.clone();
  }
  function add(kind,color,x,y,z,w,h=w,d=w,rz=0,rx=0,ry=0) {
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.set(rx,ry,rz,'YXZ');
    part.updateMatrix();
    if(!batches.has(kind)) batches.set(kind,[]);
    batches.get(kind).push([color,origin.matrix.clone().multiply(part.matrix),origin.matrix]);
  }
  // Solid parts that touch become one piece of clay; loose bits stay instanced.
  const solids={box:'box',round:'ball',post:'post',spike:'cone',rim:'ring'};
  function sculptProps() {
    const parts=[];
    for(const kind of Object.keys(solids)) {
      for(const item of batches.get(kind)??[]) {
        const {matrix,scale}=rigid(item[1]);
        parts.push({kind:solids[kind],color:item[0],matrix,size:scale,from:item,batch:kind,origin:item[2]});
      }
      batches.delete(kind);
    }
    const back=part=>{ if(!batches.has(part.batch)) batches.set(part.batch,[]); batches.get(part.batch).push(part.from); };
    const makes=new Map();
    for(const set of clusters(parts)) {
      // Hairline parts are thinner than the clay can hold.
      const body=set.filter(p=>Math.min(...p.size)*(p.kind==='box'?1:2)>.035);
      set.filter(p=>!body.includes(p)).forEach(back);
      if(body.length<2) { body.forEach(back); continue; }
      const home=body[0].origin, g=fuse(body,home);
      if(!makes.has(g)) makes.set(g,[]);
      makes.get(g).push(home);
    }
    for(const [g,homes] of makes) {
      const mesh=new T.InstancedMesh(g,clayMaterial(),homes.length);
      homes.forEach((m,i)=>mesh.setMatrixAt(i,m)); mesh.castShadow=mesh.receiveShadow=true; mesh.computeBoundingSphere(); scene.add(mesh);
    }
  }
  function finish() {
    sculptProps();
    for(const [kind,items] of batches) {
      const flat=kind==='contact';
      const mat=flat?new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}):kind==='petal'?new T.MeshBasicMaterial({onBeforeCompile:unlined}):new T.MeshLambertMaterial();
      const mesh=new T.InstancedMesh(shapes[kind],mat,items.length);
      items.forEach(([color,matrix],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
      });
      mesh.castShadow=mesh.receiveShadow=!flat && kind!=='petal';
      scene.add(mesh);
    }
  }
  return {add,place,finish,scene};
}

function cottage(add,i) {
  const roof=[0xc45145,0x477e92,0xaf566c,0x61896c][i%4];
  const trim=[0xe88353,0x75b7b3,0xdf7c83,0xa2bc76][i%4];
  add('box',cream,0,1.7,0,5,3.4,4);
  add('box',cream,0,3.35,0,3.4,3.4,3.98,Math.PI/4);
  add('box',timber,0,3.28,2,5.1,.18,.22);
  add('box',timber,0,.23,0,5.15,.46,4.08);
  add('box',0xbc7155,1.55,4.75,-.8,.63,2.3,.65);
  add('box',timber,1.55,5.92,-.8,.84,.2,.86);
  for(const s of [-1,1]) {
    add('box',timber,s*2.4,1.7,2,.19,3.4,.18);
    for(let k=0;k<9;k++) {
      const offset=(k+.5)*.325;
      add('box',k%3?roof:trim,s*offset,5.99-offset,0,.55,.21,4.88,-s*Math.PI/4);
    }
    add('box',timber,s*1.47,4.45,2.45,4.3,.22,.16,-s*Math.PI/4);
    add('box',cream,s*1.47,4.5,2.55,4.3,.08,.07,-s*Math.PI/4);
    const x=s*1.5;
    add('box',timber,x,1.79,2,.99,1.38,.24);
    add('box',0xffce70,x,1.79,2.14,.84,1.2,.04);
    add('box',cream,x,1.79,2.18,.065,1.2,.05);
    add('box',cream,x,1.79,2.18,.84,.07,.05);
    for(const side of [-1,1]) add('box',trim,x+side*.61,1.79,2.07,.26,1.25,.12);
    add('box',timber,x,1.06,2.21,1.3,.28,.46);
    for(let k=-4;k<=4;k++) {
      add('petal',0x619859,x+k*.13,1.26,2.27,.15,.14,.18);
      add('petal',blooms[(k+4+i)%4],x+k*.13,1.33+rand()*.12,2.4,.099);
    }
  }
  add('round',timber,0,1.89,2,.69,.71,.12);
  add('box',timber,0,.93,2,1.38,1.9,.23);
  add('round',roof,0,1.86,2.1,.55,.59,.11);
  add('box',roof,0,.97,2.14,1.1,1.86,.13);
  add('round',gold,.35,1,2.24,.075);
  add('round',0x65b7bf,0,4.28,2,.49,.49,.11);
  add('rim',timber,0,4.28,2.12,.5);
  for(let j=-5;j<=5;j++) {
    const color=j%2?cream:trim;
    add('box',color,j*.37,2.97,2.55,.375,.08,1.25,0,.32);
    add('round',color,j*.37,2.76,3.14,.19,.21,.06);
  }
}

function bench(add) {
  for(const s of [-.86,.86]) {
    for(const z of [-.25,.25]) add('post',bronze,s,.34,z,.054,.68,.054);
    add('box',bronze,s,.81,-.27,.09,.8,.09,-0,.12);
    add('box',bronze,s,.68,0,.1,.07,.65);
    add('round',gold,s,.69,.29,.071);
  }
  for(let k=-1;k<=1;k++) {
    add('box',0xc07542,0,.46,k*.204,2.02,.09,.185);
    add('box',0xb45d39,0,.89+k*.176,-.25-k*.021,2.02,.15,.08,0,-.12);
  }
  add('contact',0xffffff,0,.015,0,3,1.5,1,0,-tau/4);
}

export function village(scene,kit,blocks) {
  const {place,add}=kit;
  const floor=new T.Mesh(new T.PlaneGeometry(34,34),new T.MeshLambertMaterial({map:paving()}));
  floor.rotation.x=-tau/4;
  floor.receiveShadow=true;
  scene.add(floor);
  const leaves=[false,true].map(pink=>new T.SpriteMaterial({map:foliage(pink),transparent:false,alphaTest:.54}));
  for(let i=0;i<32;i++) {
    if(i>=15 && i<=17) continue;
    const a=i*tau/32,x=Math.sin(a),z=Math.cos(a);
    place(15*x,15*z,a+Math.PI);
    if(i%4===0) cottage(add,i/4);
    if(i%4===2) {
      place(11.5*x,11.5*z,a);
      add('post',timber,0,1.8,0,.28,3.6,.28);
      for(const s of [-1,1]) add('post',timber,s*.5,2.6,0,.16,2,.16,-s*.65);
    }
    const radius=i%4===2?11.5:20;
    for(let j=0;j<9;j++) {
      const crown=new T.Sprite(leaves[Number(i%8===2 || i%8===6 && i>9)]);
      crown.position.set(radius*x+Math.sin(j*2.4)*1.65,3.45+rand()+j*.26,radius*z+Math.cos(j*2.4)*1.5);
      crown.scale.setScalar(3.6+rand());
      scene.add(crown);
    }
    place(29*x,29*z);
    if(z>-.83) add('round',0x6dafa0,0,-2,0,7,8+rand()*6,7);
  }
  for(let i=0;i<8;i++) {
    const a=(i+.5)*tau/8,x=Math.sin(a),z=Math.cos(a);
    place(x*6.8,z*6.8,a+Math.PI);
    bench(add);
    blocks.push([x*6.8,z*6.8,1.13]);
    place(x*8.6,z*8.6,a);
    blocks.push([x*8.6,z*8.6,.53]);
    for(const [r,y,h] of [[.24,.13,.26],[.14,.45,.5],[.075,1.76,2.5],[.26,2.96,.12]]) add('post',bronze,0,y,0,r,h,r);
    add('post',0xffdf8a,0,3.26,0,.215,.56,.215);
    for(const s of [-1,1]) add('post',bronze,s*.19,3.26,0,.025,.56,.025);
    add('spike',bronze,0,3.71,0,.39,.42,.39);
    add('round',gold,0,3.96,0,.095);
    // Festoon between adjacent lamp posts.
    const b=a+tau/8;
    for(let k=0;k<21;k++) {
      const u=(k+.5)/21,y=3.76-.64*Math.sin(u*Math.PI);
      place(8.6*(x+(Math.sin(b)-x)*u),8.6*(z+(Math.cos(b)-z)*u),a+tau/16);
      add('box',timber,0,y,0,.34,.024,.023,-.3*Math.cos(u*Math.PI));
      if(k%2) add('flag',blooms[(i+(k-1)/2)%4],0,y-.21,0,.25,.43,.03,Math.PI);
    }
  }
  for(let i=0;i<240;i++) {
    const a=i*2.4,x=Math.sin(a),z=Math.cos(a),r=8.4+rand()*2.5;
    if(Math.min(Math.abs(x),Math.abs(z))<.19) continue;
    place(x*r,z*r,a);
    add('petal',i%2?0x729b4a:0x86b43e,0,.14,0,.41,.32,.38);
    for(let j=0;j<3;j++) {
      const u=rand()-.5,h=.35+rand()*.3;
      add('petal',0x53854c,u,h/2,0,.055,h/2,.055);
      for(let k=0;k<5;k++) add('petal',blooms[i%4],u+.088*Math.sin(k*tau/5),h,.088*Math.cos(k*tau/5),.081,.067,.082);
      add('petal',gold,u,h+.05,0,.066);
    }
  }
  place(0,0);
}
