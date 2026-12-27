import * as T from 'three';

export const tau = 2*Math.PI;
let seed=347;
export function rand() {
  seed=seed*16807%2147483647;
  return seed/2147483647;
}

function painted(size,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.translate(size/2,size/2);
  ctx.scale(size/2,size/2);
  paint(ctx);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function spot(c,x,y,r,color,h=r,angle=0) {
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,r,h,angle,0,tau);
  c.fill();
}

let dusk;
export const shade=()=>dusk??=painted(128,c=>{
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#9c82bc88');
  g.addColorStop(.62,'#a189c078');
  g.addColorStop(.86,'#a98fc222');
  g.addColorStop(1,'#a98fc200');
  spot(c,0,0,1,g);
});

export function paving() {
  const map=painted(3072,c=>{
    c.scale(1/17,1/17);
    c.fillStyle='#a6c863';
    c.fillRect(-17,-17,34,34);
    for(let i=0;i<11000;i++) {
      spot(c,rand()*34-17,rand()*34-17,rand()**3+.04,
        i%3?'#fff5982a':'#29787522',rand()*.42+.02,rand()*tau);
    }
    // A pair of split-stone paths leads into the circular rose pavement.
    for(let axis=0;axis<2;axis++) {
      c.rotate(tau/4);
      for(let y=-24;y<24;y++) for(let x=-2;x<=2;x++) {
        c.fillStyle=['#efc99b','#fad7a6','#f6ce9e','#f6dbae'][Math.floor(rand()*4)];
        c.beginPath();
        c.roundRect(x*.63-.3+(y%2)*.08,y*.55,.62,.54,.07);
        c.fill();
      }
    }
    spot(c,0,0,8.22,'#bb896f');
    for(let k=0;k<17;k++) {
      const r=8.2-k*.4, n=Math.round(r*tau/.65);
      const accent=[0,1,10,14].includes(k);
      const colors=accent?['#cb806a','#efaa7d','#e09a73']:['#f3cdab','#f8d6b2','#f6d4b3','#f3c7a5','#fcdfbd'];
      for(let j=0;j<n;j++) {
        const a=tau*(j+k*.45)/n, b=a+tau/n;
        c.beginPath();
        c.arc(0,0,r,a,b);
        c.arc(0,0,r-.4,b,a,true);
        c.closePath();
        c.fillStyle=colors[Math.floor(rand()*colors.length)];
        c.fill();
        c.strokeStyle='#c5957d'; c.lineWidth=.019; c.stroke();
        c.beginPath(); c.arc(0,0,r-.03,a+.007,b-.007);
        c.strokeStyle='#fff3cbb0'; c.stroke();
      }
    }
    for(let j=0;j<24;j++) {
      c.rotate(tau/24);
      c.save(); c.translate(7.8,0);
      for(let i=0;i<4;i++) {
        c.rotate(tau/4);
        spot(c,.135,0,.134,'#ffe7af',.105);
      }
      spot(c,0,0,.055,'#c88052'); c.restore();
    }
    for(let j=0;j<3200;j++) {
      const r=2+rand()*8,a=rand()*tau;
      spot(c,r*Math.sin(a),r*Math.cos(a),rand()*.38,'#fff1b81a',rand()*.19);
      if(j%8===0 && r>4) spot(c,r*Math.sin(a),r*Math.cos(a),.058,'#ff97a5b0',.027,a);
    }
  });
  map.anisotropy=8;
  return map;
}

// Overlapping, irregular leaf washes on each canopy lobe. Alpha-tested edges
// also cut the shadow silhouette, so the light breaks up across the path.
export function foliage(pink) {
  return painted(512,c=>{
    const colors=pink?['#ad5375','#d66b84','#f494a4','#ffbac0','#ffdad0']:
      ['#377569','#509452','#81b943','#b7d954','#e4ef86'];
    spot(c,0,0,.76,colors[0]);
    for(let i=0;i<400;i++) {
      const a=i*2.4,r=.79*Math.sqrt(rand());
      const x=r*Math.sin(a),y=r*Math.cos(a);
      const tone=Math.min(3,Math.max(0,Math.floor(1.9-y*1.8-x*.7+rand()-.5)));
      spot(c,x,y,.12,colors[tone]);
      for(let j=0;j<10;j++) {
        const b=j*tau/10;
        spot(c,x+.12*Math.cos(b),y+.12*Math.sin(b),.045,colors[tone],.032,b);
      }
    }
    for(let j=0;j<380;j++) {
      const a=rand()*tau,r=.85*Math.sqrt(rand()),x=r*Math.sin(a),y=r*Math.cos(a);
      const color=colors[Math.min(4,Math.floor(3.2-y*1.1+rand()*.7))];
      spot(c,x,y,.037,color,.016,-.68);
      spot(c,x-.05,y,.035,color,.015,.73);
    }
  });
}
