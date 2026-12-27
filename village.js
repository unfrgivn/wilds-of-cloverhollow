import * as T from 'three';
import {clayMaterial,clusters,fuse,rigid} from './clay.js';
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
      const mat=flat?new T.MeshBasicMaterial({map:shade(),transparent:true,depthWrite:false}):kind==='petal'?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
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
