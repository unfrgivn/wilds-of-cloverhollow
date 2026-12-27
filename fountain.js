import * as T from 'three';
import {tau,rand} from './paint.js';
import {unlined} from './watercolor.js';

export function fountain(scene,{add,place}) {
  const jade=0x8fd3a6,mint=0xd3efb4,gold=0xffc658,ink=0x7a4a4e;
  const stone=0xe4b092,ivory=0xffe6bc,teal=0x86bfc0;
  add('contact',0xffffff,0,.018,0,6.5,6.5,1,0,-Math.PI/2);
  // Turned stonework: outer lip, recessed mosaic, water and scalloped pedestal.
  for(const [y,r,h,color] of [[.08,2.26,.16,stone],[.19,2.17,.09,ivory],
    [.39,2.07,.36,teal],[.56,2.11,.065,gold],[.66,2.19,.16,ivory],
    [.75,1.95,.03,0x9fd3dc],[.91,.61,.26,stone],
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

  // One painted water disc: slow caustics and faint rings draw the eye down
  // from the jets, over the basin and onto the frog's reflection.
  const rootPos=scene.getWorldPosition(new T.Vector3());
  const poolMaterial=new T.ShaderMaterial({
    uniforms:{
      uTime:{value:0},
      uDeep:{value:new T.Color(0x86c9d8)},
      uLight:{value:new T.Color(0xd6f1ee)},
      uFoam:{value:new T.Color(0xf4ffff)},
      uReflect:{value:new T.Color(0xbfe3cf)},
      uPoolCenter:{value:new T.Vector2(rootPos.x,rootPos.z)},
    },
    vertexShader:`varying vec2 vPool; varying vec2 vWorld; void main(){ vPool=position.xy; vWorld=(modelMatrix*vec4(position,1.0)).xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`
      uniform float uTime; uniform vec2 uPoolCenter; uniform vec3 uDeep,uLight,uFoam,uReflect; varying vec2 vPool; varying vec2 vWorld;
      void main(){
        float r=length(vPool); float a=atan(vPool.y,vPool.x);
        float d=r-1.64;
        float rings=sin(d*54.0-uTime*4.8+sin(a*4.0+uTime*.4)*.7)*exp(-abs(d)*7.5);
        float c1=sin(vPool.x*15.0+uTime*.9+sin(vPool.y*9.0-uTime*.5)*1.2);
        float c2=sin(vPool.y*19.0-uTime*1.1+sin(vPool.x*11.0+uTime*.4)*1.4);
        float caustic=c1*c2;
        float glint=smoothstep(.45,.9,caustic)*smoothstep(.35,.9,sin(vPool.x*36.0-vPool.y*29.0+uTime*.6)*.5+.5);
        float tone=clamp(.44+.42*rings+.22*caustic+.14*(1.0-smoothstep(.3,1.5,r)),0.,1.);
        vec3 col=mix(uDeep,uLight,tone);
        vec2 rel=vWorld-uPoolCenter, toCam=normalize(cameraPosition.xz-uPoolCenter);
        float fwd=dot(rel,toCam), sideways=dot(rel,vec2(-toCam.y,toCam.x));
        float ripple=sin(sideways*11.0+fwd*9.0-uTime*2.3)*.021+sin(fwd*23.0-uTime*3.2)*.011;
        float rf=fwd+ripple, rs=sideways+ripple*.7;
        float body=exp(-rs*rs/.30-(rf-.47)*(rf-.47)/.10);
        float head=exp(-rs*rs/.16-(rf-.68)*(rf-.68)/.05);
        float limbs=exp(-(rs-.34)*(rs-.34)/.018-(rf-.44)*(rf-.44)/.024)
                   +exp(-(rs+.34)*(rs+.34)/.018-(rf-.44)*(rf-.44)/.024);
        float crownMid=exp(-rs*rs/.026-(rf-.95)*(rf-.95)/.020);
        float crownSide=exp(-(rs-.145)*(rs-.145)/.012-(rf-.90)*(rf-.90)/.014)
                       +exp(-(rs+.145)*(rs+.145)/.012-(rf-.90)*(rf-.90)/.014);
        float silhouette=clamp(body*.9+head*.95+limbs*.5+crownMid*.72+crownSide*.55,0.,1.);
        float eyes=exp(-(rs-.19)*(rs-.19)/.0035-(rf-.73)*(rf-.73)/.0045)
                  +exp(-(rs+.19)*(rs+.19)/.0035-(rf-.73)*(rf-.73)/.0045);
        float shimmer=.82+.18*sin(rf*24.0-uTime*3.4+sin(rs*13.0));
        col=mix(col,uReflect,silhouette*shimmer*.7);
        col=mix(col,uReflect*.34,clamp(eyes,0.,1.)*(.38+.18*shimmer));
        col=mix(col,uFoam,clamp(rings*.36+glint*.7,0.,1.));
        col*=1.0-.14*smoothstep(1.35,1.86,r);
        gl_FragColor=vec4(col,.1); // no pen lines on water
        #include <colorspace_fragment>
      }`,
    side:T.DoubleSide,
  });
  const pool=new T.Mesh(new T.CircleGeometry(1.86,72),poolMaterial);
  pool.rotation.x=-Math.PI/2; pool.position.y=.793;
  scene.add(pool);

  // Each jet is a main arc plus a thinner companion strand. Soft tubes with a
  // view-dependent rim fade read as flowing water from the default camera and
  // both orbit views without the flat cut-out look of crossed ribbons.
  const jetAngles=Array.from({length:8},(_,i)=>(i+.5)*tau/8);
  const streams=jetAngles.map((angle,i)=>{
    const at=(r,y,da=0)=>new T.Vector3(r*Math.sin(angle+da),y,r*Math.cos(angle+da));
    return [
      {curve:new T.QuadraticBezierCurve3(at(.81,1.57),at(1.2,2.72),at(1.64,.79)),width:.108,seed:i*.34,landing:at(1.64,.79)},
      {curve:new T.QuadraticBezierCurve3(at(.84,1.56,.06),at(1.28,2.38,.13),at(1.76,.79,.11)),width:.058,seed:i*.34+.57,landing:at(1.76,.79,.11)},
    ];
  });
  const verts=[],streamUv=[],streamNormal=[],streamSeed=[],triangles=[];
  streams.forEach((strands,i)=>{
    strands.forEach((strand,j)=>{
      const angle=jetAngles[i]+(j?.11:0);
      const side=new T.Vector3(-Math.cos(angle),0,Math.sin(angle));
      const segments=22, sides=8, points=Array.from({length:segments+1},(_,k)=>strand.curve.getPoint(k/segments));
      const radiusAt=u=>strand.width*(.72+.28*Math.sin(Math.PI*Math.min(1,u*1.5)))*(1-.58*u*u);
      const base=verts.length/3, ring=sides+1;
      for(let k=0;k<=segments;k++) {
        const u=k/segments, p=points[k];
        const prev=points[Math.max(0,k-1)], next=points[Math.min(segments,k+1)];
        const tangent=new T.Vector3().subVectors(next,prev).normalize();
        const normal=new T.Vector3().crossVectors(tangent,side).normalize();
        const r=radiusAt(u);
        for(let h=0;h<=sides;h++) {
          const theta=h/sides*tau, c=Math.cos(theta), s=Math.sin(theta);
          const nx=normal.x*c+side.x*s, ny=normal.y*c+side.y*s, nz=normal.z*c+side.z*s;
          verts.push(p.x+nx*r,p.y+ny*r,p.z+nz*r);
          streamNormal.push(nx,ny,nz); streamUv.push(u,h/sides); streamSeed.push(strand.seed);
        }
      }
      for(let k=0;k<segments;k++) for(let h=0;h<sides;h++) {
        const a=base+k*ring+h, b=a+ring, d=a+1;
        triangles.push(a,b,d,d,b,b+1);
      }
    });
  });
  const streamGeometry=new T.BufferGeometry();
  streamGeometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  streamGeometry.setAttribute('normal',new T.Float32BufferAttribute(streamNormal,3));
  streamGeometry.setAttribute('uv',new T.Float32BufferAttribute(streamUv,2));
  streamGeometry.setAttribute('aSeed',new T.Float32BufferAttribute(streamSeed,1));
  streamGeometry.setIndex(triangles);
  const streamMaterial=new T.ShaderMaterial({
    uniforms:{uTime:{value:0},uWater:{value:new T.Color(0x9fdde8)},uFoam:{value:new T.Color(0xf2ffff)}},
    vertexShader:`uniform float uTime; attribute float aSeed; varying vec2 vStream; varying float vSeed; varying float vFacing;
      void main(){ vStream=uv; vSeed=aSeed;
        vec3 p=position;
        float wobble=sin(uv.x*19.0-uTime*8.0+aSeed*30.0+uv.y*6.283)*.013*smoothstep(.08,.75,uv.x)*smoothstep(1.0,.78,uv.x);
        p+=normal*wobble;
        vec3 n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(p,1.0);
        vFacing=clamp(dot(n,normalize(-mv.xyz)),0.0,1.0);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`
      uniform float uTime; uniform vec3 uWater,uFoam; varying vec2 vStream; varying float vSeed; varying float vFacing;
      void main(){
        float u=vStream.x, v=vStream.y*6.2831853;
        float flow=u*9.0-uTime*4.8+vSeed*9.0+sin(vSeed*17.0)*2.0;
        float ripple=sin(flow+sin(v)*1.1)*.5+.5;
        float shred=smoothstep(.7,.98,u);
        float gap=smoothstep(.24,.64,.5+.5*sin(flow*1.3+v*3.0));
        float body=mix(.8+.2*ripple,.32+.68*gap,shred);
        float soft=smoothstep(.015,.42,vFacing);
        float highlight=pow(max(vFacing,0.),2.4); // edge samples can extrapolate below zero, and pow then gives NaN
        float ends=(1.0-smoothstep(.95,1.0,u));
        vec3 col=mix(uWater,uFoam,clamp(.08+.36*ripple+.62*highlight,0.,1.));
        gl_FragColor=vec4(col,soft*body*(.78+.22*highlight)*ends*.94);
        #include <colorspace_fragment>
      }`,
    transparent:true, depthWrite:false, side:T.FrontSide,
    // Water lowers the target's alpha, which keeps ink lines behind it from
    // being drawn across the jets.
    blending:T.CustomBlending, blendSrc:T.SrcAlphaFactor, blendDst:T.OneMinusSrcAlphaFactor, blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneMinusSrcAlphaFactor,
  });
  const streamMesh=new T.Mesh(streamGeometry,streamMaterial);
  streamMesh.frustumCulled=false; streamMesh.renderOrder=2;
  scene.add(streamMesh);

  const droplets=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}),128);
  const ripples=new T.InstancedMesh(new T.RingGeometry(.84,1,36).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide}),16);
  const dropFoam=new T.Color(0xffffff), dropMint=new T.Color(0xd3fcff);
  for(let i=0;i<droplets.count;i++) droplets.setColorAt(i,i%5===0?dropMint:dropFoam);
  // Foam collars where each jet wells out of the upper basin rim, so the arcs
  // visibly grow from the stone instead of starting in midair.
  const nozzles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
    new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,depthWrite:false}),32);
  const nozzleFoam=new T.Color(0xf7ffff), nozzleMint=new T.Color(0xccfaff);
  for(let i=0;i<nozzles.count;i++) nozzles.setColorAt(i,i%4===0?nozzleFoam:nozzleMint);
  const nozzlePositions=jetAngles.map(angle=>new T.Vector3(.81*Math.sin(angle),1.628,.81*Math.cos(angle)));
  scene.add(droplets,ripples,nozzles);
  const part=new T.Object3D(), tangent=new T.Vector3(), zAxis=new T.Vector3(0,0,1);
  const foam=new T.Color(0xffffff), waterTint=new T.Color(0x62d4e2), tint=new T.Color();
  const petals=new T.InstancedMesh(new T.SphereGeometry(1.5,7,4),new T.MeshBasicMaterial({onBeforeCompile:unlined}),40);
  const origins=Array.from({length:petals.count},(_,i)=>{
    petals.setColorAt(i,new T.Color(i%3?0xffa7b0:0xfff5cc));
    return [rand()*20-10,rand()*7,rand()*20-10];
  });
  scene.add(petals);
  for(const mesh of [droplets,ripples,petals,nozzles]) {
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  return (t,p,running)=>{
    poolMaterial.uniforms.uTime.value=t;
    streamMaterial.uniforms.uTime.value=t;
    streams.forEach((strands,i)=>{
      let slot=i*16;
      const curve=strands[0].curve;
      for(let k=0;k<2;k++) {
        // Bright pinpricks ride the stream tangent; they add sparkle without
        // breaking the arc into a string of separate beads.
        const u=(t*(1.28+.06*Math.sin(i*2.1))+k*.5+i*.29)%1;
        curve.getPoint(u,part.position);
        curve.getTangent(u,tangent);
        part.position.addScaledVector(tangent,.025);
        const size=Math.sin(Math.PI*u);
        part.quaternion.setFromUnitVectors(zAxis,tangent);
        const w=.014*(.6+.7*size);
        part.scale.set(w,w,(.035+.05*u)*size+.008);
        part.updateMatrix(); droplets.setMatrixAt(slot++,part.matrix);
      }
      for(let k=0;k<2;k++) {
        // A few beads peel away from the thinner end of the arc.
        const u=(t*1.15+k*.47+i*.23)%1;
        if(u<.58) part.scale.setScalar(0);
        else {
          const q=(u-.58)/.42;
          curve.getPoint(u,part.position);
          curve.getTangent(u,tangent);
          const peel=Math.sin(k*5.1+i*2.3)*.05*q;
          part.position.x+=-Math.cos(jetAngles[i])*peel;
          part.position.z+=Math.sin(jetAngles[i])*peel;
          part.position.addScaledVector(tangent,.028);
          part.quaternion.setFromUnitVectors(zAxis,tangent);
          const s=.017*(1-.45*q);
          part.scale.set(s,s,s*(1.5+.6*q));
        }
        part.updateMatrix(); droplets.setMatrixAt(slot++,part.matrix);
      }
      const base=strands[0].landing;
      for(let k=0;k<12;k++) {
        // A little crown of splash droplets lifts, widens and falls back
        // while the companion ripple carries the impact outward below it.
        const phase=(k/12+i*.37+Math.sin(k*7.3+i)*.065+1)%1;
        const u=(t*(.95+.14*Math.sin(k*2+i))+phase)%1;
        const q=u/.68;
        if(q>=1) part.scale.setScalar(0);
        else {
          const swirl=phase*tau;
          const reach=.03+.19*q*(.55+.45*Math.sin(k*2.4+i));
          part.position.set(base.x+Math.cos(swirl+i*2)*reach,
            base.y+.012+(.22+.17*Math.abs(Math.sin(k*1.9+i)))*4*q*(1-q),
            base.z+Math.sin(swirl+i*2)*reach);
          const size=.016+.015*Math.sin(Math.PI*q);
          part.quaternion.identity();
          part.scale.set(size,size*(1+.7*(1-q)),size);
        }
        part.updateMatrix(); droplets.setMatrixAt(slot++,part.matrix);
      }
      for(let k=0;k<2;k++) {
        const u=(t*(1.16+.09*Math.sin(i*3.2))+i*.41+k*.5)%1;
        part.position.set(base.x,.797+k*.0012,base.z);
        part.rotation.set(0,0,0);
        const r=.045+.20*u;
        part.scale.set(r,1,r);
        part.updateMatrix(); ripples.setMatrixAt(i*2+k,part.matrix);
        tint.copy(foam).lerp(waterTint,u*u);
        ripples.setColorAt(i*2+k,tint);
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
    nozzlePositions.forEach((o,i)=>{
      let slot=i*4;
      const pulse=.94+.14*Math.sin(t*4.6+i*1.7);
      part.quaternion.identity();
      part.position.set(o.x,o.y+.018+.006*Math.sin(t*5.2+i*1.3),o.z);
      part.scale.set(.118*pulse,.052*pulse,.106*pulse);
      part.updateMatrix(); nozzles.setMatrixAt(slot++,part.matrix);
      for(let k=0;k<3;k++) {
        const a=i*2.3+k*tau/3+t*.55;
        const reach=.078+.018*Math.sin(t*3.1+i+k);
        part.position.set(o.x+Math.cos(a)*reach,
          o.y+.012+.016*Math.max(0,Math.sin(t*4.7+i*1.9+k*2.1)),o.z+Math.sin(a)*reach);
        const s=.032+.012*Math.sin(t*5.1+i+k*2.4);
        part.scale.set(s,.026,s);
        part.updateMatrix(); nozzles.setMatrixAt(slot++,part.matrix);
      }
    });
    if(ripples.instanceColor) ripples.instanceColor.needsUpdate=true;
    for(const mesh of [droplets,ripples,petals,nozzles]) mesh.instanceMatrix.needsUpdate=true;
  };
}
