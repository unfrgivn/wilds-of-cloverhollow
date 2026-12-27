import * as T from 'three';
import {distantWoods, grass} from './foliage.js';

// One continuous painted ground for an outdoor area: washes, a trodden clearing
// that follows the walkable outline, rolling hills beyond it, and an optional sea.
// Everything is computed from world position, so there are no tiles or seams.
const clock = {value: 0};
export const updateLand = t => { clock.value = t; };

const NOISE = `
float lh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ln(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y); }
float lf(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*ln(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }`;

const GROUND = `
  vec2 p=vLand.xz; vec3 m=texture2D(uMask,(p-uMaskMin)/uMaskSize).rgb;
  float broad=lf(p*.09), mid=lf(p*.42+7.), fine=ln(p*3.1);
  vec3 g=mix(uA,uB,smoothstep(.34,.6,broad));
  g=mix(g,uC,smoothstep(.44,.6,mid)*(uSea>.5&&uSea<1.5?.16:.5));
  if(uSea>.5&&uSea<1.5) g*=1.-.075*smoothstep(.35,.9,sin(p.y*6.+p.x*1.6+lf(p*.5)*16.))*smoothstep(.42,.6,lf(p*.23+20.)); // wind ripples
  g*=1.-.07*smoothstep(.4,.46,mid)*(1.-smoothstep(.46,.54,mid)); // pooled rim
  g*=.97+.06*fine;
  if(uLawn>.5){
    float near=1.-smoothstep(10.,30.,distance(cameraPosition,vLand)), patchy=smoothstep(.44,.62,lf(p*.31+30.));
    vec2 c=p*3.2, id=floor(c); vec2 o=fract(c)-.5-.5*(vec2(lh(id),lh(id+9.))-.5); float a=atan(o.y,o.x), d=length(o);
    float clover=1.-smoothstep(.0,.05,d-.17-.09*abs(cos(a*1.5+lh(id)*6.)));
    g=mix(g,uD*.93,clover*patchy*step(.55,lh(id+3.))*.32*near);
    float strokes=ln(vec2(p.x*9.,p.y*2.6)+lh(floor(p*.4))*4.); g*=1.-.085*smoothstep(.62,.78,strokes)*near; // brush marks
    float daisy=1.-smoothstep(.0,.03,d-.07); g=mix(g,vec3(1.,.96,.86),daisy*step(.93,lh(id+21.))*near);
  }
  float wild=smoothstep(-.3,1.5,-m.r+(mid-.5)*2.4);
  if(uSea>.5&&uSea<1.5){ // a dune line, then real grass inland
    float dune=smoothstep(2.5,6.,-m.r+(mid-.5)*6.)*smoothstep(2.,6.,-m.g);
    g=mix(g,mix(uD,uD*1.12,smoothstep(.45,.6,mid)),dune);
  } else g=mix(g,uD,wild*.55);
  if(uPathKind>=0.){
    float e=m.b+(lf(p*1.1+3.)-.5)*.75+(fine-.5)*.2;
    float body=1.-smoothstep(-.1,.14,e);
    vec3 way=mix(uPath,uPathLight,smoothstep(.4,.62,lf(p*.8+11.))*.7);
    if(uPathKind>.5&&uPathKind<1.5){
      // Hand-laid cobbles: nearest of the jittered cell centres.
      vec2 c=p*vec2(2.1,2.7), base=floor(c); float d1=9., d2=9.; vec2 id=vec2(0.);
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
        vec2 cell=base+vec2(i,j), at=cell+.5+.62*(vec2(lh(cell),lh(cell+17.))-.5); float d=length(c-at);
        if(d<d1){ d2=d1; d1=d; id=cell; } else d2=min(d2,d);
      }
      float near=1.-smoothstep(12.,40.,distance(cameraPosition,vLand));
      way*=.88+.22*lh(id+5.); way=mix(way,uPathEdge,(1.-smoothstep(.04,.16,d2-d1))*.55*near);
    } else {
      float speck=smoothstep(.8,.86,ln(p*5.3+2.));
      way=mix(way,uPathKind>1.5?vec3(.72,.78,.9):uPathEdge,speck*.4);
    }
    // Pigment settles along the trodden border.
    way=mix(way,uPathEdge,smoothstep(-.42,-.04,e)*(uPathKind>1.5?.16:.38));
    g=mix(g,way,body);
  }
  if(uSnow>.5){ // drifts lie in cool shadow on their lee side, with a sparkle on top
    float drift=lf(p*.24+40.); g=mix(g,vec3(.70,.77,.93),smoothstep(.47,.62,drift)*(1.-smoothstep(.62,.74,drift))*.5);
    g+=.12*step(.985,lh(floor(p*22.)))*(1.-smoothstep(6.,16.,distance(cameraPosition,vLand)));
  }
  float wet=0.;
  if(uSea>.5){
    float s=m.g+(lf(p*.35)-.5)*1.8;
    float lap=.32*sin(uTime*.7+ln(p*.25)*7.);
    float w=s+lap;
    if(uSea>1.5) w=s;
    g=mix(g,uSea>1.5?vec3(.40,.27,.17):g*vec3(.86,.78,.68),smoothstep(uSea>1.5?-.8:-1.5,uSea>1.5?-.15:-.5,w)*(uSea>1.5?.75:1.));
    vec3 sea=mix(uShallow,uMid,smoothstep(.3,4.5,s));
    sea=mix(sea,uDeep,smoothstep(4.,15.,s+(mid-.5)*5.));
    float swell=lf(p*vec2(.35,.9)+vec2(uTime*.05,uTime*.13));
    sea*=.94+.14*smoothstep(.42,.58,swell);
    float broken=smoothstep(.32,.5,ln(p*1.3+uTime*.05));
    float roller=fract(s*.34+uTime*.09+ln(p*.2)*.8);
    float foam=(1.-smoothstep(.0,.34,abs(w-.12)))*broken
      +smoothstep(.93,.98,roller)*broken*(1.-smoothstep(2.,6.,s))*.8;
    float glint=smoothstep(.86,.93,ln(p*vec2(2.2,7.)+vec2(uTime*.35,uTime*.8)))*smoothstep(1.5,5.,s);
    vec3 eye=normalize(cameraPosition-vLand);
    sea=mix(sea,uSky,.55*pow(1.-max(eye.y,0.),4.));
    sea=mix(sea,vec3(1.,.99,.95),clamp(foam*.9+glint*.75,0.,1.));
    wet=smoothstep(-.12,.12,w); g=mix(g,sea,wet);
  }
  diffuseColor.rgb=g;`;

const css = v => typeof v === 'string' ? v : `#${v.toString(16).padStart(6, '0')}`;
const inside = (poly, x, z) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
};
// Signed distance to a polygon in world units, positive inside.
function signedDistance(poly, x, z) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return inside(poly, x, z) ? best : -best;
}
function roll(x, z) {
  return 1.15 + .7 * Math.sin(x * .071 + 1.3) * Math.cos(z * .063) + .45 * Math.sin(x * .13 - z * .11 + 2.);
}

// palette: [light, mid, warm, wild]; sea: polygon of {x, z} or null.
// banks: the water is a stream through grass, not a beach.
export function paintedLand(scene, walk, bounds, {palette, sea = null, banks = false, snow = false, hills = true, woods = 'green', tufts = true, seed = 3} = {}) {
  const N = 384, pad = 22, size = Math.max(bounds.w, bounds.d) + pad * 2, minX = bounds.cx - size / 2, minZ = bounds.cz - size / 2;
  const data = new Uint16Array(N * N * 4), half = T.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = minX + (i + .5) / N * size, z = minZ + (j + .5) / N * size, o = (j * N + i) * 4;
    data[o] = half(signedDistance(walk, x, z)); data[o + 1] = half(sea ? signedDistance(sea, x, z) : -99); data[o + 2] = half(99); data[o + 3] = half(1);
  }
  const mask = new T.DataTexture(data, N, N, T.RGBAFormat, T.HalfFloatType);
  mask.minFilter = mask.magFilter = T.LinearFilter; mask.needsUpdate = true;
  const height = (x, z) => {
    const out = Math.hypot(Math.max(0, Math.abs(x - bounds.cx) - bounds.w / 2), Math.max(0, Math.abs(z - bounds.cz) - bounds.d / 2));
    let rise = hills ? T.MathUtils.smoothstep(out, 15, 46) : 0;
    if (rise && sea) rise *= 1 - T.MathUtils.smoothstep(signedDistance(sea, x, z), -16, -3);
    return rise * 7.5 * roll(x, z);
  };
  const geometry = new T.PlaneGeometry(240, 240, 110, 110).rotateX(-Math.PI / 2), pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i) + bounds.cx, pos.getZ(i) + bounds.cz));
  geometry.computeVertexNormals();
  const color = v => ({value: new T.Color(css(v))});
  const uniforms = {uMask: {value: mask}, uMaskMin: {value: new T.Vector2(minX, minZ)}, uMaskSize: {value: size}, uTime: clock, uSea: {value: sea ? (banks ? 2 : 1) : 0}, uPathKind: {value: -1}, uLawn: {value: tufts ? 1 : 0}, uSnow: {value: snow ? 1 : 0}, uPath: color('#efd9b5'), uPathLight: color('#fbf0d8'), uPathEdge: color('#b89a72'),
    uA: color(palette[0]), uB: color(palette[1]), uC: color(palette[2]), uD: color(palette[3]),
    uShallow: color('#b4e6dc'), uMid: color('#6fcbcf'), uDeep: color('#3f9fbd'), uSky: color('#d9eeea')};
  const material = new T.MeshLambertMaterial();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vLand;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = `varying vec3 vLand; uniform sampler2D uMask; uniform vec2 uMaskMin; uniform float uMaskSize,uTime,uSea,uPathKind,uLawn,uSnow;
      uniform vec3 uPath,uPathLight,uPathEdge,uA,uB,uC,uD,uShallow,uMid,uDeep,uSky;\n${NOISE}\n` + shader.fragmentShader.replace('#include <color_fragment>', GROUND);
  };
  material.customProgramCacheKey = () => 'cloverhollow-land';
  const mesh = new T.Mesh(geometry, material); mesh.position.set(bounds.cx, -.02, bounds.cz); mesh.receiveShadow = true; scene.add(mesh);
  material.addEventListener('dispose', () => mask.dispose());

  if (woods) {
    const spots = []; let s = seed * 7919 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 420 && spots.length < 190; i++) {
      const a = r() * Math.PI * 2, d = 17 + r() * 42, x = bounds.cx + Math.cos(a) * (bounds.w / 2 + d), z = bounds.cz + Math.sin(a) * (bounds.d / 2 + d);
      if (sea && signedDistance(sea, x, z) > -4) continue;
      // Clumps with meadows between them, not an even sprinkle.
      if (Math.sin(x * .17 + 2) + Math.cos(z * .15 - x * .06) < -.1) continue;
      spots.push({x, y: height(x, z) - .1, z, s: 1.1 + r() * .8, yaw: r() * 6.3});
    }
    distantWoods(scene, spots, woods);
  }
  if (tufts) grass(scene, {minX: bounds.minX - 12, maxX: bounds.maxX + 12, minZ: bounds.minZ - 14, maxZ: bounds.maxZ + 9, count: 5200, seed,
    // Tufts grow where the wild wash lies, so they start from that same colour.
    colors: palette.slice(0, 3).map(c => `#${new T.Color(css(c)).lerp(new T.Color(css(palette[3])), .5).getHexString()}`),
    accept: (x, z) => {
      const d = signedDistance(walk, x, z);
      if (d > .5 || (sea && signedDistance(sea, x, z) > -2.5)) return false;
      return Math.sin(x * 1.1 + Math.sin(z * .7) * 2) + Math.cos(z * 1.3 - x * .4) > (d > -.6 ? .9 : .5);
    }});
  // routes: [{pts: [[x, z], ...], width}]; kind: 'plain', 'cobble' or 'snow'.
  function setPaths(routes, {fill, light, edge, kind = 'plain'}) {
    const cell = size / N;
    for (const {pts, width} of routes) for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], dx = bx - ax, dz = bz - az, reach = width / 2 + 3;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - minX) / cell)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + reach - minX) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach - minZ) / cell)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + reach - minZ) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = minX + (i + .5) * cell, z = minZ + (j + .5) * cell, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - width / 2, o = (j * N + i) * 4 + 2;
        if (d < T.DataUtils.fromHalfFloat(data[o])) data[o] = half(d);
      }
    }
    uniforms.uPath.value.set(css(fill)); uniforms.uPathLight.value.set(css(light)); uniforms.uPathEdge.value.set(css(edge));
    uniforms.uPathKind.value = kind === 'cobble' ? 1 : kind === 'snow' ? 2 : 0; mask.needsUpdate = true;
  }
  return scene.userData.land = {mesh, height, setPaths};
}
