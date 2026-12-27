import * as T from 'three';

// Draws a scene, then repaints the frame as watercolour on paper.
//   scene (HDR + depth) -> flattened washes -> ink, pigment, sky, paper
// Pigment noise is sampled at the reconstructed world position, so it stays on
// the surfaces when the camera moves. Only the faint paper tooth is screen
// anchored, because the paper is what the viewer is holding.

// Light behaves like a brush: a surface is either bare or under one lavender
// wash, with a single soft border between. Every Lambert material shares this.
T.ShaderChunk.lights_lambert_pars_fragment = T.ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  `float facing = dot( geometryNormal, directLight.direction );
#ifdef MOVING
  float dotNL = mix( .42, 1., smoothstep( -.75, .45, facing ) ); // skin and cloth turn gently, with no hard edge
#else
  float dotNL = smoothstep( -.08, .3, facing ) * ( .9 + .1 * saturate( facing ) );
#endif`);

// Cast shadows are washes too: their borders wander.
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace('shadowCoord.xyz /= shadowCoord.w;', `shadowCoord.xyz /= shadowCoord.w;
  vec2 wander = shadowCoord.xy * shadowMapSize * .033;
  shadowCoord.xy += ( 1.7 * vec2( sin( wander.x * 2.1 + 1.3 * sin( wander.y * 1.7 ) ), cos( wander.y * 2.3 + 1.1 * sin( wander.x * 1.9 ) ) ) + .7 * vec2( sin( wander.y * 6.1 + wander.x * 2. ), cos( wander.x * 5.3 ) ) ) / shadowMapSize;`);

// Nothing in the paintings is ruler straight. One slow field bends the whole
// world, so walls lean and beams sag while everything that touches stays joined.
// Shadows are cast and received before the bend, so they still line up.
const BEND = `
vec4 bent = vec4( transformed, 1. );
#ifdef USE_INSTANCING
  bent = instanceMatrix * bent;
#endif
bent = modelMatrix * bent;
float high = clamp( bent.y, 0., 7. ), rise = smoothstep( .15, 1.6, bent.y );
vec3 bend = vec3( .036 * high * sin( bent.x * .42 + bent.z * .31 + .8 ), .035 * rise * sin( bent.x * .9 + bent.z * .6 ), .012 * high * sin( bent.x * .33 - bent.z * .4 ) );
#ifndef MOVING
  bend += vec3( .02, .012, .008 ) * ( .25 + .75 * rise ) * sin( bent.yxx * vec3( 2.3, 2.9, 2.1 ) + bent.zzy * vec3( 1.7, 2.2, 1.6 ) );
#endif
mvPosition.xyz += mat3( viewMatrix ) * bend; gl_Position = projectionMatrix * mvPosition;`;
for (const name of ['lambert', 'basic']) T.ShaderLib[name].vertexShader = T.ShaderLib[name].vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + BEND);

// Brushwork. `aGrain` is a part's own (along, across, across) in metres, longest
// side first; instanced parts read it from their scale. Strokes follow it, and
// brown things get a few pen lines of wood grain. Things that move wear their
// pigment, and tell the painting pass so with alpha .9.
T.ShaderLib.lambert.vertexShader = 'attribute vec3 aGrain; varying vec3 vGrain; varying vec3 vWorn;\n' + T.ShaderLib.lambert.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vGrain = aGrain; vWorn = position;
  #ifdef USE_INSTANCING
  if ( aGrain == vec3( 0. ) ) {
    vec3 size = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) ), part = position * size;
    vGrain = size.y > max( size.x, size.z ) ? part.yxz : size.z > size.x ? part.zxy : part.xyz;
    vGrain.x += instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7 + instanceMatrix[3].y * 2.3;
  }
  #endif`);
T.ShaderLib.lambert.fragmentShader = `varying vec3 vGrain; varying vec3 vWorn;
float bh( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float bn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( bh( i ), bh( i + vec2( 1, 0 ) ), f.x ), mix( bh( i + vec2( 0, 1 ) ), bh( i + vec2( 1, 1 ) ), f.x ), f.y ); }
` + T.ShaderLib.lambert.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  #ifdef MOVING
    diffuseColor.rgb *= .9 + .2 * ( .6 * bn( vWorn.xy * .07 + vWorn.z * .05 ) + .4 * bn( vWorn.zy * .19 + 7. ) );
  #else
  if ( vGrain != vec3( 0. ) ) {
    float across = vGrain.y + vGrain.z * 1.37, far = smoothstep( .012, .05, fwidth( across ) );
    float stroke = .6 * bn( vec2( vGrain.x * .9, across * 7. ) ) + .4 * bn( vec2( vGrain.x * 2.3 + 9., across * 19. ) );
    diffuseColor.rgb *= 1. + .3 * ( stroke - .5 ) * ( 1. - .5 * far );
    vec3 c = diffuseColor.rgb; float brown = smoothstep( 1.25, 1.7, c.r / max( c.g, .01 ) ) * smoothstep( 1.1, 1.5, c.g / max( c.b, .01 ) ) * ( 1. - smoothstep( .55, .8, c.r ) );
    float lines = abs( bn( vec2( vGrain.x * .7, across * 11. + 3. ) ) - .5 );
    diffuseColor.rgb *= 1. - .34 * brown * ( 1. - smoothstep( .015, .05, lines ) ) * ( 1. - far );
  }
  #endif`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { // Shade is a lilac glaze of its own, so it greys grass and gold toward lilac, not olive.
    vec3 bare = max( diffuseColor.rgb, vec3( .004 ) ); float lit = clamp( reflectedLight.directDiffuse.g / ( bare.g * .5 ), 0., 1. );
    reflectedLight.indirectDiffuse *= mix( vec3( 1. ), vec3( dot( bare, vec3( .32, .56, .12 ) ) ) / bare, ( .12 + .2 * smoothstep( .0, .2, ( bare.g - bare.r ) / bare.g ) ) * ( 1. - lit ) );
    // However many lamps there are, paint never gets lighter than itself.
    vec3 glow = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / bare; float most = max( glow.r, max( glow.g, glow.b ) );
    float cap = most > .92 ? ( .92 + .1 * ( 1. - exp( -( most - .92 ) * 3. ) ) ) / most : 1.; reflectedLight.directDiffuse *= cap; reflectedLight.indirectDiffuse *= cap;
  }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
  #ifdef MOVING
    gl_FragColor.a = .9;
  #endif`);

// For water, petals and sparks: colour with no pen line round it.
export const unlined = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=.1;'); };

// Gives a geometry its brush direction, measured along its longest side.
export function grain(g, offset = 0) {
  g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()), p = g.attributes.position, out = new Float32Array(p.count * 3);
  const order = s.y > Math.max(s.x, s.z) ? [1, 0, 2] : s.z > s.x ? [2, 0, 1] : [0, 1, 2];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; out.set([v[order[0]] + offset, v[order[1]], v[order[2]]], i * 3); }
  g.setAttribute('aGrain', new T.BufferAttribute(out, 3)); return g;
}

// Full light adds up to plain paper white; the shade alone is a lavender glaze.
export function paperLight(sun, hemi, {indoor = false} = {}) {
  hemi.color.setRGB(.69, .55, .87); hemi.groundColor.setRGB(.66, .5, .77); hemi.intensity = Math.PI;
  sun.color.setRGB(.41, .51, .16); sun.intensity = Math.PI;
  if (indoor) { hemi.color.setRGB(.8, .68, .8); hemi.groundColor.setRGB(.78, .62, .68); sun.color.setRGB(.28, .36, .2); }
}

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float a=.5, s=0.;
  for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; }
  return s;
}
float hash3(vec3 p){ p=fract(p*vec3(.1031,.1130,.1337)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float noise3(vec3 p){
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec4 a=vec4(hash3(i),hash3(i+vec3(1,0,0)),hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)));
  vec4 b=vec4(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)));
  vec4 m=mix(a,b,f.z); vec2 n=mix(m.xz,m.yw,f.x); return mix(n.x,n.y,f.y);
}
float cloud3(vec3 p){ return .56*noise3(p)+.29*noise3(p*2.07+5.)+.15*noise3(p*4.3+11.); }`;

const FULLSCREEN = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Four-sector Kuwahara: each pixel takes the calmest neighbouring patch, which
// melts shading into flat washes and keeps silhouettes crisp.
const WASH = `
uniform sampler2D tScene; uniform vec2 texel; varying vec2 vUv;
void sector(vec2 dir, inout vec3 best, inout float low){
  vec3 m=vec3(0.), q=vec3(0.);
  for(int y=0;y<=RADIUS;y++) for(int x=0;x<=RADIUS;x++){
    vec3 c=min(texture2D(tScene,vUv+vec2(x,y)*dir*texel).rgb,vec3(4.));
    m+=c; q+=c*c;
  }
  float n=float((RADIUS+1)*(RADIUS+1)); m/=n; q=abs(q/n-m*m);
  float v=q.r+q.g+q.b;
  if(v<low){ low=v; best=m; }
}
void main(){
  vec3 best=vec3(0.); float low=1e9;
  sector(vec2(1,1),best,low); sector(vec2(-1,1),best,low);
  sector(vec2(1,-1),best,low); sector(vec2(-1,-1),best,low);
  gl_FragColor=vec4(best,1.);
}`;

const SPACE = `
float linearDepth(vec2 uv){
  float d=texture2D(tDepth,uv).x;
  return near*far/(far-d*(far-near));
}
vec3 worldAt(vec2 uv, float raw){
  vec4 v=invProjection*vec4(vec3(uv,raw)*2.-1.,1.);
  return (cameraWorld*vec4(v.xyz/v.w,1.)).xyz;
}`;

// Where the pen went: r is how much of the pixel it covers, g how hard it pressed.
const INK = `
uniform sampler2D tScene, tDepth; uniform vec2 texel; uniform float near, far, pixel;
uniform mat4 invProjection, cameraWorld; varying vec2 vUv;
${NOISE}
${SPACE}
// 1/z is linear across a plane in screen space, so its second difference is
// zero on every flat surface at any angle. Only real folds and gaps draw ink.
float crease(vec2 uv, float w){
  float c=1./linearDepth(uv); vec2 o=texel*w;
  float h=1./linearDepth(uv+vec2(o.x,0.))+1./linearDepth(uv-vec2(o.x,0.))-2.*c;
  float v=1./linearDepth(uv+vec2(0.,o.y))+1./linearDepth(uv-vec2(0.,o.y))-2.*c;
  return (abs(h)+abs(v))/c;
}
// Colour with the shade taken out: the lavender glaze multiplies by a known
// ratio, so projecting it away leaves only what the pen would have followed.
vec3 paintOnly(vec2 uv){
  vec3 c=log(max(texture2D(tScene,uv).rgb,vec3(.012))); const vec3 glaze=vec3(.527,.835,.160);
  return c-glaze*dot(c,glaze);
}
float contour(vec2 uv, float w){
  vec2 o=texel*w; return length(paintOnly(uv+vec2(o.x,0.))-paintOnly(uv-vec2(o.x,0.)))+length(paintOnly(uv+vec2(0.,o.y))-paintOnly(uv-vec2(0.,o.y)));
}
void main(){
  vec4 source=texture2D(tScene,vUv);
  // The pixel beside a blade sees the same depth step, so it must stay quiet too.
  vec2 r1=texel*pixel*1.6;
  float quiet=min(source.a,min(min(texture2D(tScene,vUv+vec2(r1.x,0.)).a,texture2D(tScene,vUv-vec2(r1.x,0.)).a),
    min(texture2D(tScene,vUv+vec2(0.,r1.y)).a,texture2D(tScene,vUv-vec2(0.,r1.y)).a)));
  float leafy=1.-smoothstep(.35,.6,quiet), crisp=smoothstep(.55,.65,quiet)*(1.-smoothstep(.75,.9,source.a));
  vec3 nib=worldAt(vUv,min(texture2D(tDepth,vUv).x,.9999)); float z=min(linearDepth(vUv),60.);
  // A loaded nib swells and thins along its stroke.
  float press=noise3(nib*1.1)*.7+noise3(nib*2.9+9.)*.3;
  float w=pixel*mix(.7,1.9,smoothstep(.25,.75,press))*mix(1.15,.7,smoothstep(14.,42.,z));
  float edge=smoothstep(mix(.012,.16,leafy),mix(.05,.4,leafy),crease(vUv,w));
  // Inside marks: seams, stripes, tiles, frames. Lighter than silhouettes.
  float inside=smoothstep(.16,.42,contour(vUv,w*.5))*(1.-leafy)*(1.-crisp)*(1.-smoothstep(20.,38.,z));
  // Painted floors carry their own ink.
  float ground=1.-smoothstep(.04,.09,abs(nib.y)), keep=smoothstep(.15,.25,quiet)*(1.-ground);
  float line=max(edge,inside*.85)*keep;
  // It also lifts now and then, and lets go in the distance.
  float force=mix(.6,1.,smoothstep(.3,.7,edge))*(smoothstep(.2,.36,noise3(nib*1.7+31.))*.5+.5)*(1.-.8*smoothstep(24.,54.,z));
  gl_FragColor=vec4(line,line*force,0.,1.);
}`;

// A soft lilac wash gathers wherever one thing meets another: under eaves, in
// folds, at the foot of a wall. It is what makes separate parts sit together.
const HOLLOW = `
uniform sampler2D tDepth; uniform vec2 texel; uniform float near, far; uniform vec2 spread;
uniform mat4 invProjection, cameraWorld; varying vec2 vUv;
${SPACE}
void main(){
  float raw=texture2D(tDepth,vUv).x; if(raw>=.99999){ gl_FragColor=vec4(0.); return; }
  vec3 p=worldAt(vUv,raw), e=vec3(texel*2.,0.);
  vec3 r=worldAt(vUv+e.xz,texture2D(tDepth,vUv+e.xz).x)-p, l=p-worldAt(vUv-e.xz,texture2D(tDepth,vUv-e.xz).x);
  vec3 u=worldAt(vUv+e.zy,texture2D(tDepth,vUv+e.zy).x)-p, d=p-worldAt(vUv-e.zy,texture2D(tDepth,vUv-e.zy).x);
  vec3 n=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(u,u)<dot(d,d)?u:d)); float z=linearDepth(vUv), sum=0.;
  for(int i=0;i<14;i++){
    float k=float(i)+.5, a=k*2.39996, s=sqrt(k/14.); vec2 at=vUv+vec2(cos(a),sin(a))*s*spread/z;
    vec3 v=worldAt(at,texture2D(tDepth,at).x)-p; float far2=length(v);
    sum+=max(dot(n,v)/(far2+.001)-.12,0.)*(1.-smoothstep(.3,.62,far2));
  }
  gl_FragColor=vec4(clamp(sum/14.*3.2,0.,1.)*(1.-smoothstep(20.,40.,z)),0.,0.,1.);
}`;

const PAINT = `
uniform sampler2D tScene, tWash, tBroad, tDepth, tInk, tHollow;
uniform vec2 texel; uniform float near, far, time, outdoor, inkStrength, pixel, page;
uniform mat4 invProjection, cameraWorld;
uniform vec3 skyTop, skyLow, ink, sunDir; uniform vec2 slide;
varying vec2 vUv;
${NOISE}
${SPACE}
vec3 paintedSky(vec3 dir){
  float up=clamp(dir.y,0.,1.);
  vec3 col=mix(skyLow,skyTop,smoothstep(-.01,.24,up+.05*(fbm(dir.xz*3.)-.5)));
  // Clouds lie on a flat ceiling: they thin toward the horizon and never wrap.
  vec2 p=dir.xz/(up+.16)*1.15+vec2(time*.006,0.);
  float body=fbm(p)+.3*fbm(p*2.7+4.);
  float cloud=smoothstep(.7,.84,body)*smoothstep(.015,.08,up);
  // Pigment pools just outside a cloud where the wet edge dried.
  float rim=smoothstep(.6,.7,body)*(1.-smoothstep(.7,.78,body));
  col=mix(col,vec3(1.,.985,.95),cloud*.9);
  col*=1.-.09*rim*smoothstep(.015,.08,up);
  float glow=pow(max(dot(dir,normalize(sunDir)),0.),14.);
  col=mix(col,vec3(.97,.93,.83),(1.-smoothstep(0.,.13,up))*.75);
  return col+vec3(.12,.08,.02)*glow;
}
// The page's own unsteadiness. It is pinned to the world at Fae's distance, so
// lines hold still while the camera travels.
vec2 tremor(float size, float seed){ vec2 p=(vUv/texel/pixel+slide)/size+seed; return vec2(noise(p),noise(p+37.))-.5; }
void main(){
  vec2 hand=(tremor(120.,3.)*5.5+tremor(34.,11.)*2.6)*pixel*texel;
  float text=texture2D(tScene,vUv+hand).a; hand*=1.-.75*smoothstep(.55,.65,text)*(1.-smoothstep(.75,.85,text));
  vec2 pen=vUv+hand;
  // The colour was laid after the drawing and never quite meets its line.
  vec2 at=pen+tremor(70.,23.)*3.6*pixel*texel;
  float raw=texture2D(tDepth,at).x;
  vec3 pos=worldAt(at,raw);
  vec3 dir=normalize(pos-cameraWorld[3].xyz);
  float z=linearDepth(at);
  bool sky=raw>=.99999; float level=0.; // 1 on painted floors, which carry their own ink
  // Materials may write alpha: .1 grass and spray (no ink), .3 foliage (outline only), .7 lettering (crisp).
  vec4 source=texture2D(tScene,at);
  // The pixel beside a blade sees the same depth step, so it must stay quiet too.
  vec2 r1=texel*pixel*1.6;
  float quiet=min(source.a,min(min(texture2D(tScene,at+vec2(r1.x,0.)).a,texture2D(tScene,at-vec2(r1.x,0.)).a),
    min(texture2D(tScene,at+vec2(0.,r1.y)).a,texture2D(tScene,at-vec2(0.,r1.y)).a)));
  float leafy=1.-smoothstep(.35,.6,quiet), crisp=smoothstep(.55,.65,quiet)*(1.-smoothstep(.75,.9,source.a)); // quiet: leaf edges blend past .7
  vec3 fine=texture2D(tWash,at).rgb, broad=texture2D(tBroad,at).rgb;
  // Where the wash disagrees sharply with the source, the source holds the
  // antialiased silhouette, so keep it there.
  float seam=smoothstep(.03,.16,distance(fine,source.rgb))*(1.-leafy);
  vec3 col=mix(source.rgb,fine,.85*(1.-crisp)*(1.-.7*seam));
  // Plants are drawings already; other surfaces bleed a little.
  col=mix(mix(col,broad,.16*(1.-crisp)*(1.-seam)),source.rgb,.9*leafy);

  if(sky && outdoor>.5) col=paintedSky(dir);
  if(!sky){
    float near01=1.-smoothstep(20.,46.,z);
    vec3 q=pos;
    // Thin the pigment: colour is a stain on white paper, so density is what
    // gets diluted. Hue survives, mud does not.
    float calm=1.-crisp, worn=smoothstep(.8,.87,source.a)*(1.-smoothstep(.93,.98,source.a)), still=calm*(1.-worn);
    vec3 p=sqrt(clamp(col,0.,1.3)); float l0=dot(p,vec3(.3,.59,.11));
    vec3 density=max(1.-p,0.); density*=mix(mix(.84,.75,smoothstep(.2,.8,l0))*mix(1.16,1.,outdoor),.95,worn)*(1.-.5*crisp)+.5*crisp;
    density-=mix(.32,.16,worn)*max(density-.42,0.)*calm;
    p=1.-density; float l=dot(p,vec3(.3,.59,.11)); p=max(mix(vec3(l),p,1.22),0.);
    // Big wet blooms wander over whole groups of things and nudge their hue.
    vec3 bend=vec3(noise3(q*.7+7.),noise3(q*.7+17.),noise3(q*.7+29.))*1.5;
    float pool=cloud3(q*.42+bend), pool2=cloud3(q*1.05-bend*.8+40.);
    float hue=smoothstep(.36,.64,pool), hue2=smoothstep(.35,.6,pool2);
    vec3 drift=mix(vec3(1.,.955,.985),vec3(1.012,1.,.94),hue)*mix(vec3(.965,.985,1.),vec3(1.01),hue2);
    p*=mix(vec3(1.),drift,still);
    level=1.-smoothstep(.04,.09,abs(pos.y));
    // Granulation: pigment settles in the paper's hollows, thickest where it is dense.
    float tooth=noise3(q*13.)*.6+noise3(q*29.)*.4-.5;
    p*=1.+(.035+.1*(1.-l))*tooth*near01*still;
    // Some spots are never quite covered.
    float gap=smoothstep(.62,.68,cloud3(q*.9+bend*.6+80.)); p=mix(p,vec3(.995,.98,.945),gap*.2*outdoor*still*smoothstep(.5,.85,l));
    p=min(p,vec3(1.,.985,.955));
    // Far things are paler, simpler washes, and at last bare paper.
    float away=smoothstep(21.,58.,z)*outdoor; float g=dot(p,vec3(.3,.59,.11));
    p=mix(p,mix(mix(vec3(g),p,.72),vec3(.985,.965,.9),.62),away);
    col=p*p;
  }
  // Washes dry darker at their borders.
  vec3 blur=.25*(texture2D(tWash,at+texel*vec2(5,0)).rgb+texture2D(tWash,at-texel*vec2(5,0)).rgb
    +texture2D(tWash,at+texel*vec2(0,5)).rgb+texture2D(tWash,at-texel*vec2(0,5)).rgb);
  float pooled=clamp(dot(blur-texture2D(tWash,at).rgb,vec3(.33)),0.,.2);
  if(!sky) col*=1.-pooled*1.1*(1.-smoothstep(20.,40.,z));

  if(!sky){
    vec2 o=texel*4.; float hollow=(texture2D(tHollow,at).r*2.+texture2D(tHollow,at+o).r+texture2D(tHollow,at-o).r+texture2D(tHollow,at+vec2(o.x,-o.y)).r+texture2D(tHollow,at+vec2(-o.x,o.y)).r)/6.;
    col*=mix(vec3(1.),vec3(.60,.46,.72),smoothstep(.06,.6,hollow)*(1.-leafy)*(1.-.7*crisp));
  }
  // The nib's stroke, smoothed and cut again so its edge is clean.
  vec4 stroke=texture2D(tInk,pen)*2.; vec2 nib=texel*pixel*1.15;
  for(int i=0;i<8;i++){ float a=float(i)*.785398; stroke+=texture2D(tInk,pen+vec2(cos(a),sin(a))*nib); }
  stroke*=.1; float line=smoothstep(.2,.52,stroke.r)*clamp(stroke.g/max(stroke.r,.01),0.,1.);
  // Ink is red-brown, leaning toward the colour it borders.
  vec3 deep=ink*mix(vec3(1.),normalize(col+.05)*1.73,.55);
  col=mix(col,deep,line*inkStrength);

  // The painting stops before the sheet does.
  vec2 margin=min(vUv,1.-vUv)*vec2(1.,.72)+(fbm(vUv*vec2(9.,5.)+3.)-.5)*.05;
  col=mix(vec3(.985,.96,.9),col,mix(1.,smoothstep(-.006,.012,min(margin.x,margin.y)),outdoor*page));

  col=pow(clamp(col,0.,1.),vec3(1./2.2));
  vec2 grain=gl_FragCoord.xy/pixel;
  float tooth=(noise(grain*.55)+.6*noise(grain*1.3))/1.6-.5;
  col*=1.+.045*tooth;
  gl_FragColor=vec4(col,1.);
}`;

const linear = hex => new T.Color(hex);

export function createWatercolor(renderer, {quality = 'high'} = {}) {
  const size = new T.Vector2(), clock = {start: performance.now()};
  const target = new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, samples: quality === 'low' ? 0 : 4});
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const wash = new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, depthBuffer: false});
  const ink = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
  const hollow = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
  const broad = new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, depthBuffer: false}), halfTexel = {value: new T.Vector2()};
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  const stage = new T.Scene(); quad.frustumCulled = false; stage.add(quad);
  const flat = {depthTest: false, depthWrite: false, toneMapped: false, vertexShader: FULLSCREEN};
  const texel = {value: new T.Vector2()};
  const washMaterial = new T.ShaderMaterial({...flat, fragmentShader: WASH,
    defines: {RADIUS: quality === 'low' ? 2 : 3}, uniforms: {tScene: {value: target.texture}, texel}});
  const broadMaterial = new T.ShaderMaterial({...flat, fragmentShader: WASH, defines: {RADIUS: 3}, uniforms: {tScene: {value: wash.texture}, texel: halfTexel}});
  const u = {
    tScene: {value: target.texture}, tWash: {value: wash.texture}, tBroad: {value: broad.texture}, tDepth: {value: target.depthTexture}, tInk: {value: ink.texture}, tHollow: {value: hollow.texture}, spread: {value: new T.Vector2()}, texel,
    near: {value: .1}, far: {value: 100}, time: {value: 0}, outdoor: {value: 1}, inkStrength: {value: .94}, pixel: {value: 1}, page: {value: 1}, slide: {value: new T.Vector2()},
    invProjection: {value: new T.Matrix4()}, cameraWorld: {value: new T.Matrix4()},
    skyTop: {value: linear('#9fd0e6')}, skyLow: {value: linear('#eef3e6')}, ink: {value: linear('#7a3a2e')},
    sunDir: {value: new T.Vector3(-24, 42, 12)},
  };
  const inkMaterial = new T.ShaderMaterial({...flat, fragmentShader: INK, uniforms: u});
  const hollowMaterial = new T.ShaderMaterial({...flat, fragmentShader: HOLLOW, uniforms: u});
  const paint = new T.ShaderMaterial({...flat, fragmentShader: PAINT, uniforms: u});

  function resize() {
    renderer.getDrawingBufferSize(size);
    if (target.width === size.x && target.height === size.y) return;
    target.setSize(size.x, size.y); wash.setSize(size.x, size.y); ink.setSize(size.x, size.y); hollow.setSize(size.x >> 1, size.y >> 1); broad.setSize(size.x >> 1, size.y >> 1);
    texel.value.set(1 / size.x, 1 / size.y); halfTexel.value.set(2 / size.x, 2 / size.y);
  }
  function pass(material, output) {
    quad.material = material; renderer.setRenderTarget(output); renderer.render(stage, camera);
  }
  return {
    uniforms: u,
    // look: {outdoor, skyTop, skyLow, sunDir}
    setLook(look) {
      u.outdoor.value = look.outdoor ? 1 : 0;
      if (look.skyTop) u.skyTop.value.set(look.skyTop);
      if (look.skyLow) u.skyLow.value.set(look.skyLow);
      if (look.sunDir) u.sunDir.value.copy(look.sunDir);
    },
    render(scene, view) {
      resize();
      renderer.setRenderTarget(target); renderer.render(scene, view);
      u.pixel.value = renderer.getPixelRatio();
      u.spread.value.set(view.projectionMatrix.elements[0], view.projectionMatrix.elements[5]).multiplyScalar(.27);
      // Where the page has travelled, in CSS pixels at Fae's distance.
      const reach = scene.userData.lens ?? 9, px = size.y / u.pixel.value * view.projectionMatrix.elements[5] / 2 / reach, m = view.matrixWorld.elements;
      const fx = m[12] - m[8] * reach, fy = m[13] - m[9] * reach, fz = m[14] - m[10] * reach;
      u.slide.value.set((fx * m[0] + fy * m[1] + fz * m[2]) * px, (fx * m[4] + fy * m[5] + fz * m[6]) * px);
      u.near.value = view.near; u.far.value = view.far; 
      u.time.value = (performance.now() - clock.start) / 1000;
      u.invProjection.value.copy(view.projectionMatrixInverse); u.cameraWorld.value.copy(view.matrixWorld);
      pass(washMaterial, wash); pass(broadMaterial, broad); pass(inkMaterial, ink); pass(hollowMaterial, hollow); pass(paint, null);
    },
    dispose() {
      target.depthTexture.dispose(); target.dispose(); wash.dispose(); broad.dispose(); ink.dispose(); inkMaterial.dispose(); hollow.dispose(); hollowMaterial.dispose();
      washMaterial.dispose(); broadMaterial.dispose(); paint.dispose(); quad.geometry.dispose();
    },
  };
}
