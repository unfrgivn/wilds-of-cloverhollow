import * as T from 'three';
import {tau,rand} from './paint.js';

export function fountain(scene,{add,place}) {
  const jade=0x54ac83,mint=0xa5dd94,gold=0xffb637,ink=0x54323a;
  const stone=0xe4b092,ivory=0xffe6bc,teal=0x448b91;
  add('contact',0xffffff,0,.018,0,6.5,6.5,1,0,-Math.PI/2);
  // Turned stonework: outer lip, recessed mosaic, water and scalloped pedestal.
  for(const [y,r,h,color] of [[.08,2.26,.16,stone],[.19,2.17,.09,ivory],
    [.39,2.07,.36,teal],[.56,2.11,.065,gold],[.66,2.19,.16,ivory],
    [.75,1.95,.03,0x439aba],[.776,1.86,.025,0x60d5db],[.91,.61,.26,stone],
    [1.1,.44,.32,teal],[1.22,.51,.09,gold],[1.34,.69,.2,stone],[1.49,.94,.15,ivory],
    [1.59,.83,.07,0x66ccbc]]) {
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,64),new T.MeshLambertMaterial({color}));
    mesh.position.y=y;
    mesh.receiveShadow=mesh.castShadow=true;
    scene.add(mesh);
  }
  for(let j=0;j<48;j++) {
    const a=j*tau/48;
    place(2.07*Math.sin(a),2.07*Math.cos(a),a);
    add('box',j%2?0x7fd4bd:ivory,0,.39,0,.16,.16,.035,Math.PI/4);
    add('box',j%2?stone:ivory,0,.746,0,.259,.019,.23);
  }
  place(0,0);
  add('round',jade,0,1.98,0,.56,.52,.45);
  add('round',mint,0,1.96,.23,.43,.42,.29);
  add('round',jade,0,2.44,0,.72,.415,.57);
  for(const s of [-1,1]) {
    add('round',jade,.53*s,1.86,0,.28,.26,.31);
    add('round',jade,.32*s,2,.37,.119,.35,.14,.26*s);
    for(let i=-1;i<=1;i++) add('round',mint,.41*s+i*.08,1.69,.47,.055,.059,.14);
    add('round',jade,.4*s,2.73,.13,.259);
    add('round',ink,.4*s,2.75,.312,.139,.167,.085);
    add('round',0xfffafa,.4*s-.04,2.815,.385,.044);
    add('round',0xff9b89,.45*s,2.39,.437,.104,.057,.044);
    add('spike',gold,.134*s,3,0,.077,.26,.077,-.28*s);
    add('round',gold,.173*s,3.13,0,.046);
  }
  add('post',gold,0,2.876,0,.197,.117,.197);
  add('spike',gold,0,3.02,0,.079,.32,.079);
  add('round',0xffdc72,0,3.19,0,.054);
  for(let i=-7;i<=7;i++) add('round',ink,i*.029,2.33+i*i*.0016,.551-i*i*.00077,.022);

  const water=new T.MeshBasicMaterial({color:0xa3f5ff,transparent:true,opacity:.83});
  const white=new T.MeshBasicMaterial({color:0xf4ffff});
  const droplets=new T.InstancedMesh(new T.SphereGeometry(1,7,5),white,96);
  const ripples=new T.InstancedMesh(new T.TorusGeometry(1,.044,5,28),white,16);
  const streams=[];
  for(let i=0;i<8;i++) {
    const angle=(i+.5)*tau/8;
    const at=(r,y)=>new T.Vector3(r*Math.sin(angle),y,r*Math.cos(angle));
    const curve=new T.QuadraticBezierCurve3(at(.8,1.59),at(1.24,2.01),at(1.61,.8));
    streams.push(curve);
    scene.add(new T.Mesh(new T.TubeGeometry(curve,16,.043,6),water));
  }
  scene.add(droplets,ripples);
  const part=new T.Object3D();
  const petals=new T.InstancedMesh(new T.SphereGeometry(1,7,4),new T.MeshBasicMaterial(),108);
  const origins=Array.from({length:petals.count},(_,i)=>{
    petals.setColorAt(i,new T.Color(i%3?0xffa7b0:0xfff5cc));
    return [rand()*20-10,rand()*7,rand()*20-10];
  });
  scene.add(petals);
  for(const mesh of [droplets,ripples,petals]) mesh.frustumCulled=false;
  return (t,p,running)=>{
    streams.forEach((curve,i)=>{
      for(let k=0;k<12;k++) {
        const u=(t*1.4+i*.73+k/12)%1;
        curve.getPoint(u,part.position);
        part.position.y+=.045+Math.sin(k*2.4)*.015;
        part.position.x+=.08*u*Math.sin(k*1.6);
        part.scale.setScalar(.018+.017*u);
        part.rotation.set(0,0,0);
        part.updateMatrix(); droplets.setMatrixAt(i*12+k,part.matrix);
      }
      for(let k=0;k<2;k++) {
        const u=(t+i*.38+k*.5)%1;
        part.position.copy(curve.v2);
        part.rotation.x=tau/4;
        part.scale.set(.04+.19*u,.04+.19*u,.1);
        part.updateMatrix(); ripples.setMatrixAt(i*2+k,part.matrix);
      }
    });
    origins.forEach(([x,y,z],i)=>{
      const h=7-(t*.63+y)%7;
      part.position.set(x+Math.sin(t+i)+h*.3,h,z+.45*Math.cos(t+i));
      if(i<10) {
        const u=(t*1.8+y)%1;
        if(running && u<.15) {origins[i][0]=p.x; origins[i][2]=p.z;}
        part.position.set(x+u*.5*Math.cos(i),.34*Math.sin(u*Math.PI),z+u*.5*Math.sin(i));
      }
      part.rotation.set(i+t*2,t+i,t*1.2);
      part.scale.set(.061,.029,.009);
      if(i<10 && !running) part.scale.setScalar(0);
      part.updateMatrix(); petals.setMatrixAt(i,part.matrix);
    });
    for(const mesh of [droplets,ripples,petals]) mesh.instanceMatrix.needsUpdate=true;
  };
}
