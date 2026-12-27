import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {paintedBush} from './foliage.js';
import {grain} from './watercolor.js';

// Cloverhollow's buildings, modelled from the plaza map and the shop sheet.
// Every building is a Group whose origin is the middle of its footprint at
// ground level; its front faces +z. Static parts merge into two meshes.
const tau = Math.PI * 2;
const TIMBER = '#cf946a', DARK = '#a9705a', STONE = '#d9c3a8', CREAM = '#fff3d6', BRASS = '#f0b64a', LEAF = '#7fae5b';

function random(seed) {
  let s = (seed * 7919 + 17) % 2147483647;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };

const NOISE = `
float th(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y); }
float tf(vec2 p){ return .5*tn(p)+.3*tn(p*2.1+3.)+.2*tn(p*4.3+9.); }`;
// Plaster: blotchy pigment, damp foot, and patches where the brick shows.
function plasterMaterial() {
  const m = new T.MeshLambertMaterial({vertexColors: true});
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vWall; varying vec3 vFace;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWall=(modelMatrix*vec4(position,1.)).xyz; vFace=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader = `varying vec3 vWall; varying vec3 vFace;\n${NOISE}\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q=abs(vFace.x)>.6?vWall.zy:vWall.xy;
      float blot=tf(q*.9); diffuseColor.rgb*=.95+.1*blot;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.8,.9),1.-smoothstep(.35,1.3,vWall.y+blot*.5));
      float bare=smoothstep(.665,.69,tf(q*.62+vec2(17.,3.)))*step(abs(vFace.y),.5);
      vec2 b=q*vec2(3.1,6.4); b.x+=.5*mod(floor(b.y),2.); vec2 e=abs(fract(b)-.5);
      vec3 brick=mix(vec3(.80,.46,.36),vec3(.88,.58,.45),th(floor(b)));
      brick=mix(brick,vec3(.90,.78,.70),max(smoothstep(.43,.47,e.x),smoothstep(.38,.44,e.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,brick,bare*.6);`);
  };
  m.customProgramCacheKey = () => 'cloverhollow-plaster';
  return m;
}
let plaster = null, paint = null, cloth = null;
const shared = () => {
  plaster ??= plasterMaterial();
  paint ??= new T.MeshLambertMaterial({vertexColors: true});
  cloth ??= new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide});
};

// Collects coloured parts, then merges them. Parts are nudged a hair off true,
// because nothing in the paintings is ruler straight.
function parts() {
  const bins = {plaster: [], paint: [], cloth: []}, c = new T.Color(), m = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion();
  function put(geometry, color, x = 0, y = 0, z = 0, {rx = 0, ry = 0, rz = 0, bin = 'paint', wobble = .012} = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    if (bin === 'paint') grain(g, hash(x, y, z) * 40);
    m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1)); g.applyMatrix4(m);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.round(X * 9) / 9, b = Math.round(Y * 9) / 9, d = Math.round(Z * 9) / 9;
      p.setXYZ(i, X + (hash(a, b, d) - .5) * wobble * 2, Y + (hash(b, d, a) - .5) * wobble * 2, Z + (hash(d, a, b) - .5) * wobble);
    }
    if (!g.attributes.color) {
      c.set(color); const rgb = new Float32Array(p.count * 3), shade = .95 + .1 * hash(x, y, z);
      for (let i = 0; i < p.count; i++) rgb.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    }
    bins[bin].push(g);
  }
  const box = (color, x, y, z, w, h, d, o = {}) => put(new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r ?? .05, w / 2.1, h / 2.1, d / 2.1)), color, x, y, z, o);
  const rod = (color, x, y, z, r, h, o = {}) => put(new T.CylinderGeometry(o.top ?? r, r, h, o.sides ?? 12), color, x, y, z, o);
  const ball = (color, x, y, z, w, h = w, d = w, o = {}) => put(new T.SphereGeometry(1, 14, 10).scale(w, h, d), color, x, y, z, o);
  function finish(group) {
    shared();
    for (const [name, material] of [['plaster', plaster], ['paint', paint], ['cloth', cloth]]) {
      if (!bins[name].length) continue;
      // Long faces need points along them before they can bend.
      const mesh = new T.Mesh(divide(mergeGeometries(bins[name]), .9), material);
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
  }
  return {put, box, rod, ball, finish};
}

// Splits triangles until no edge is longer than `max` metres.
function divide(g, max) {
  const names = Object.keys(g.attributes), sizes = names.map(n => g.attributes[n].itemSize), width = sizes.reduce((a, b) => a + b), at = names.indexOf('position'), skip = sizes.slice(0, at).reduce((a, b) => a + b, 0), out = [];
  const point = i => { const v = []; for (const n of names) { const a = g.attributes[n]; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); } return v; };
  const far = (a, b) => Math.hypot(a[skip] - b[skip], a[skip + 1] - b[skip + 1], a[skip + 2] - b[skip + 2]), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const cut = (a, b, c) => {
    const ab = far(a, b), bc = far(b, c), ca = far(c, a), long = Math.max(ab, bc, ca);
    if (long <= max) out.push(a, b, c); else if (long === ab) { const m = mid(a, b); cut(a, m, c); cut(m, b, c); } else if (long === bc) { const m = mid(b, c); cut(a, b, m); cut(a, m, c); } else { const m = mid(c, a); cut(a, b, m); cut(m, b, c); }
  };
  for (let i = 0; i < g.attributes.position.count; i += 3) cut(point(i), point(i + 1), point(i + 2));
  const result = new T.BufferGeometry(); let from = 0;
  names.forEach((n, k) => { const data = new Float32Array(out.length * sizes[k]); out.forEach((v, i) => { for (let j = 0; j < sizes[k]; j++) data[i * sizes[k] + j] = v[from + j]; }); result.setAttribute(n, new T.BufferAttribute(data, sizes[k])); from += sizes[k]; });
  return result;
}

function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function archShape(w, h) {
  const s = new T.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return s;
}

// What each window shows: a lit room with that shop's things, drawn in line and wash.
const PEN = '#7a3f34';
const inked = (g, width, color, path) => { g.beginPath(); path(); g.fillStyle = color; g.fill(); g.lineWidth = width; g.strokeStyle = PEN; g.lineJoin = 'round'; g.stroke(); };
function fruit(g, x, y, r, color) { inked(g, 2.6, color, () => g.ellipse(x, y, r, r * .95, 0, 0, tau)); g.fillStyle = '#fffbe8a0'; g.beginPath(); g.ellipse(x - r * .32, y - r * .36, r * .3, r * .2, -.6, 0, tau); g.fill(); }
function plank(g, W, y) { inked(g, 2.6, '#d9a271', () => g.roundRect(-8, y, W + 16, 13, 4)); }
function books(g, W, y, n, x0 = .08) { let x = W * x0; for (let i = 0; i < n; i++) { const w = W * (.035 + .018 * ((i * 7) % 3)), h = 42 + (i * 13) % 26; inked(g, 2.4, ['#d98a80', '#e9bf6c', '#8fb79c', '#a9a3d0', '#e8a86f'][i % 5], () => g.roundRect(x, y - h, w, h, 3)); x += w + 2; } }
const ROOMS = {
  home(g, W, H) { plank(g, W, H * .84); books(g, W, H * .84, 8); inked(g, 2.8, '#ef9d83', () => { g.moveTo(W * .7, H * .32); g.lineTo(W * .88, H * .32); g.lineTo(W * .95, H * .54); g.lineTo(W * .63, H * .54); g.closePath(); }); inked(g, 2.6, '#c98b63', () => g.roundRect(W * .77, H * .54, W * .045, H * .3, 3)); },
  market(g, W, H) { for (const y of [.46, .87]) { plank(g, W, H * y); for (let i = 0; i < 7; i++) fruit(g, W * (.08 + i * .14), H * y - H * .062, H * .066, ['#e27a62', '#f2ae58', '#b6c866', '#f0cd63'][(Math.floor(i / 2) + (y > .5 ? 2 : 0)) % 4]); for (let i = 0; i < 6; i++) fruit(g, W * (.15 + i * .14), H * y - H * .155, H * .06, ['#ea8d72', '#f5bd6c', '#c4d37a', '#f3d67c'][(Math.floor(i / 2) + (y > .5 ? 2 : 0)) % 4]); } },
  parlor(g, W, H) { plank(g, W, H * .86); for (let i = 0; i < 4; i++) { const x = W * (.15 + i * .235), y = H * .86; inked(g, 2.8, '#e8b877', () => { g.moveTo(x, y); g.lineTo(x - W * .06, y - H * .3); g.lineTo(x + W * .06, y - H * .3); g.closePath(); }); const c = ['#f7b7c6', '#fff3d9', '#bfe0cc', '#d3bbe6']; fruit(g, x - W * .03, y - H * .35, H * .085, c[i]); fruit(g, x + W * .035, y - H * .36, H * .08, c[(i + 1) % 4]); fruit(g, x, y - H * .47, H * .08, c[(i + 2) % 4]); } },
  cafe(g, W, H) { for (const y of [.46, .87]) { plank(g, W, H * y); for (let i = 0; i < 4; i++) { const x = W * (.15 + i * .24); inked(g, 2.8, ['#dda060', '#e8b678'][(i + (y > .5 ? 1 : 0)) % 2], () => g.ellipse(x, H * y - H * .078, W * .095, H * .08, 0, 0, tau)); g.lineWidth = 2.2; g.beginPath(); for (const k of [-.045, 0, .045]) { g.moveTo(x + W * k - 6, H * y - H * .11); g.lineTo(x + W * k + 5, H * y - H * .05); } g.stroke(); } } },
  arcade(g, W, H) {
    g.fillStyle = '#c9bdea'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) {
      const x = W * (.055 + i * .32), w = W * .25, top = H * (.2 + (i % 2) * .07), c = ['#a68fdc', '#7fbad2', '#e59abb'][i], lit = ['#bdf3e6', '#ffe49a', '#d6f3ae'][i];
      inked(g, 3, c, () => g.roundRect(x, top, w, H, 16)); inked(g, 2.4, '#fff0c4', () => g.roundRect(x + 9, top + 9, w - 18, H * .1, 6)); inked(g, 2.6, lit, () => g.roundRect(x + 12, top + H * .16, w - 24, H * .22, 5));
      g.fillStyle = '#6a5fa0'; for (const [u, v, s] of [[.25, .3, 9], [.6, .22, 7], [.45, .62, 12], [.72, .66, 6]]) g.fillRect(x + 12 + (w - 24) * u, top + H * (.16 + .22 * v), s, s);
      inked(g, 2.4, '#f3e7f6', () => g.roundRect(x - 5, top + H * .43, w + 10, H * .07, 4)); fruit(g, x + w * .3, top + H * .43, 8, '#e2776c'); fruit(g, x + w * .66, top + H * .46, 5, '#ffd77a');
    }
  },
  door() {},
  post(g, W, H) { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { inked(g, 2.6, '#dba777', () => g.roundRect(W * (.05 + x * .23), H * (.16 + y * .27), W * .205, H * .235, 4)); if ((x + y) % 3) inked(g, 2.2, ['#fffaf0', '#f8dcd4', '#dcebf3'][(x + y) % 3], () => g.roundRect(W * (.075 + x * .23), H * (.28 + y * .27), W * .15, H * .1, 3)); } },
};
function blob(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, tau); g.fill(); g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(x - r * .3, y - r * .35, r * .28, 0, tau); g.fill(); }
function tri(g, x, y, w, h) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - w, y - h); g.lineTo(x + w, y - h); g.fill(); }
const rooms = new Map();
function roomMaterial(kind) {
  if (!rooms.has(kind)) rooms.set(kind, new T.MeshBasicMaterial({map: canvasTexture(384, 320, (g, W, H) => {
    const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#fff6d2'); back.addColorStop(.55, '#ffe7ae'); back.addColorStop(1, '#f3c890');
    g.fillStyle = back; g.fillRect(0, 0, W, H); ROOMS[kind](g, W, H);
    // Sky lying across the pane.
    g.fillStyle = '#e8f2fb78'; g.beginPath(); g.moveTo(W * .08, 0); g.lineTo(W * .36, 0); g.lineTo(W * .1, H); g.lineTo(-W * .18, H); g.fill();
    g.beginPath(); g.moveTo(W * .46, 0); g.lineTo(W * .54, 0); g.lineTo(W * .28, H); g.lineTo(W * .2, H); g.fill();
  })}));
  return rooms.get(kind);
}

// A window set into the wall at z: frame, mullions, sill, lit room.
function pane(group, P, kind, x, y, z, w, h, {arched = false, bars = [1, 1], frame = TIMBER, box = false, seed = 1} = {}) {
  const geometry = arched ? new T.ShapeGeometry(archShape(w, h), 10).translate(0, -h / 2, 0) : new T.PlaneGeometry(w, h);
  const uv = geometry.attributes.uv, p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const glass = new T.Mesh(geometry, roomMaterial(kind)); glass.position.set(x, y, z + .025); group.add(glass);
  if (arched) {
    const ring = archShape(w + .2, h + .1), hole = archShape(w - .02, h - .01); ring.holes.push(hole);
    P.put(new T.ExtrudeGeometry(ring, {depth: .11, bevelEnabled: false, curveSegments: 10}).translate(0, -h / 2, 0), frame, x, y, z, {wobble: .006});
  } else {
    for (const s of [-1, 1]) { P.box(frame, x + s * (w / 2 + .05), y, z + .05, .12, h + .2, .13); P.box(frame, x, y + s * (h / 2 + .05), z + .05, w + .2, .12, .13); }
  }
  for (let i = 1; i <= bars[0]; i++) P.box(frame, x - w / 2 + w * i / (bars[0] + 1), y, z + .055, .045, h - (arched ? w * .1 : 0), .05, {r: .015});
  for (let i = 1; i <= bars[1]; i++) P.box(frame, x, y - h / 2 + h * i / (bars[1] + 1), z + .055, w, .045, .05, {r: .015});
  P.box(frame, x, y - h / 2 - .12, z + .13, w + .38, .1, .3);
  if (box) {
    P.box(DARK, x, y - h / 2 - .3, z + .24, w + .16, .28, .32);
    const r = random(seed);
    for (let i = 0; i < Math.round(w * 9); i++) {
      const fx = x + (r() - .5) * w, fy = y - h / 2 - .1 + r() * .13, fz = z + .18 + r() * .2;
      if (i % 2) P.ball(['#6f9f56', '#93b85e'][i % 4 > 1 ? 1 : 0], fx, fy - .04, fz, .1, .08, .09); else blossom(P, ['#ff8da5', '#fff1cc', '#ffc64f', '#c39bee'][i % 4 + (r() < .5 ? 1 : 0)] ?? '#ff8da5', fx, fy + .05, fz, .075, r() * 6);
    }
  }
}
function blossom(P, color, x, y, z, s, turn = 0) {
  for (let k = 0; k < 5; k++) { const a = turn + k * tau / 5; P.put(new T.SphereGeometry(1, 6, 4).scale(s * .55, s * .55, s * .3), color, x + Math.cos(a) * s * .62, y + Math.sin(a) * s * .62, z, {wobble: 0}); }
  P.put(new T.SphereGeometry(s * .36, 6, 4), '#f2b13c', x, y, z + s * .22, {wobble: 0});
}

// Cloth awning: alternating sewn strips that sag, with a scalloped valance.
function awning(P, x, y, z, w, depth, colors, drop = .42) {
  const n = Math.max(5, Math.round(w / .42)) | 1, sw = w / n, pos = [], col = [], c = new T.Color();
  const tri3 = (a, b, d) => { for (const v of [a, b, d]) { pos.push(...v); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < n; i++) {
    c.set(colors[i % 2]); const x0 = x - w / 2 + i * sw, at = (u, v) => [x0 + sw * u, y - drop * v - .055 * Math.sin(v * Math.PI) + .012 * Math.sin(u * Math.PI), z + depth * v];
    for (let v = 0; v < 5; v++) { const a = at(0, v / 5), b = at(1, v / 5), d = at(0, (v + 1) / 5), e = at(1, (v + 1) / 5); tri3(a, d, b); tri3(b, d, e); }
    const steps = 6, edge = u => [x0 + sw * u, y - drop - .1 - .13 * Math.sin(u * Math.PI), z + depth + .012];
    for (let k = 0; k < steps; k++) { const u0 = k / steps, u1 = (k + 1) / steps, a = [x0 + sw * u0, y - drop, z + depth], b = [x0 + sw * u1, y - drop, z + depth]; tri3(a, edge(u0), b); tri3(b, edge(u0), edge(u1)); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  P.put(g, colors[0], 0, 0, 0, {bin: 'cloth', wobble: 0});
  P.rod(DARK, x, y - drop + .01, z + depth - .01, .025, w, {rz: Math.PI / 2, wobble: 0});
  for (const s of [-1, 1]) P.rod(DARK, x + s * (w / 2 - .2), y - drop / 2 - .24, z + depth * .42, .02, depth * .8, {rx: Math.PI / 2 - .4, wobble: 0});
}

// Hinged on its left edge, so it can swing in when someone walks up.
function door(group, x, z, w, h, color, {window = 'square', knob = BRASS, room = 'home', arched = false} = {}) {
  const P = parts(), hinge = new T.Group(); hinge.position.set(x - w / 2, 0, z); group.add(hinge);
  const dark = `#${new T.Color(color).multiplyScalar(.72).getHexString()}`, base = .2;
  if (arched) P.put(new T.ExtrudeGeometry(archShape(w, h), {depth: .09, bevelEnabled: false, curveSegments: 12}), color, w / 2, base, 0, {wobble: .004});
  else P.box(color, w / 2, base + h / 2, .045, w, h, .09, {r: .03});
  for (let i = 1; i < 4; i++) P.box(dark, w * i / 4, base + h * .45, .095, .018, h * .84, .012, {r: .004, wobble: 0});
  for (const y of [.2, .74]) { P.box(dark, w * .26, base + h * y, .105, w * .46, .055, .02, {r: .01}); }
  P.ball(knob, w * .84, base + h * .46, .16, .055);
  if (window) {
    const s = w * .24, y = base + h * .7;
    const glass = new T.Mesh(window === 'round' ? new T.CircleGeometry(s, 24) : new T.PlaneGeometry(s * 2, s * 2.2), roomMaterial('door')); glass.position.set(w / 2, y, .108); hinge.add(glass);
    if (window === 'round') P.put(new T.TorusGeometry(s, .035, 7, 24), TIMBER, w / 2, y, .11, {wobble: 0});
    else { for (const k of [-1, 1]) { P.box(TIMBER, w / 2 + k * s, y, .11, .05, s * 2.3, .05, {r: .01}); P.box(TIMBER, w / 2, y + k * s * 1.1, .11, s * 2.1, .05, .05, {r: .01}); } P.box(TIMBER, w / 2, y, .115, .03, s * 2.2, .03, {r: .01}); }
  }
  P.finish(hinge); return hinge;
}
function doorway(P, group, x, z, w, h, room) {
  for (const s of [-1, 1]) P.box(TIMBER, x + s * (w / 2 + .08), .2 + h / 2, z + .06, .16, h + .12, .24);
  P.box(TIMBER, x, .2 + h + .08, z + .06, w + .42, .18, .28);
  P.box(STONE, x, .1, z + .38, w + .55, .2, .72, {r: .07}); P.box('#b7a7bb', x, .215, z + .42, w * .8, .03, .42, {r: .012});
  const inside = new T.Mesh(new T.PlaneGeometry(w, h), roomMaterial(room)); inside.position.set(x, .2 + h / 2, z + .012); group.add(inside);
}

// Overlapping U-shaped tiles down a slope from the ridge to an eave.
const tileShape = new T.Shape(); tileShape.moveTo(-.5, .5); tileShape.lineTo(-.5, 0); tileShape.absarc(0, 0, .5, Math.PI, tau, false); tileShape.lineTo(.5, .5); tileShape.closePath();
function tiles(P, {ridge, eave, z0, z1, colors, size = .62, seed = 1}) {
  // ridge and eave are [x, y]; the slope runs between them across z0..z1.
  const dx = eave[0] - ridge[0], dy = eave[1] - ridge[1], len = Math.hypot(dx, dy), rows = Math.ceil(len / (size * .62)), cols = Math.round((z1 - z0) / size), step = (z1 - z0) / cols, r = random(seed);
  const tile = new T.ExtrudeGeometry(tileShape, {depth: .09, bevelEnabled: false, curveSegments: 5}).scale(step * 1.02, size, 1).translate(0, 0, 0);
  const side = Math.sign(dx), tilt = Math.atan2(-dy, Math.abs(dx));
  for (let row = 0; row < rows; row++) for (let i = 0; i < cols + row % 2; i++) {
    const u = (row + .55) / rows, z = z0 + (i + (row % 2 ? 0 : .5)) * step;
    const g = tile.clone().rotateX(-Math.PI / 2 + .12); // lie flat, lifted at the free end
    g.rotateX(tilt).rotateY(side * Math.PI / 2);
    P.put(g, colors[Math.floor(r() * colors.length)], ridge[0] + dx * u, ridge[1] + dy * u + .06, z, {wobble: .008});
  }
}

function signBoard(group, P, draw, x, y, z, w, h, frame, {ry = 0} = {}) {
  P.box(frame, x, y, z, w + .2, h + .2, .14, {r: .1, ry});
  const tex = canvasTexture(768, Math.round(768 * h / w), (g, W, H) => {
    g.fillStyle = CREAM; g.beginPath(); g.roundRect(0, 0, W, H, H * .16); g.fill();
    g.strokeStyle = frame; g.globalAlpha = .55; g.lineWidth = H * .025; g.beginPath(); g.roundRect(H * .07, H * .07, W - H * .14, H - H * .14, H * .1); g.stroke(); g.globalAlpha = 1;
    draw(g, W, H);
  });
  // Alpha .7 keeps lettering crisp through the painting pass.
  const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map: tex, alphaTest: .5, onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=.7;'); }}));
  face.position.set(x + Math.sin(ry) * .13, y, z + Math.cos(ry) * .13); face.rotation.y = ry; group.add(face);
}
function lettering(g, text, x, y, size, width, color = '#5b3530') {
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `bold ${size}px Georgia, "Times New Roman", serif`; size -= 2; } while (g.measureText(text).width > width && size > 20);
  g.fillText(text, x, y);
}
const ICONS = {
  apple(g, x, y, s) { blob(g, x - s * .22, y + s * .06, s * .4, '#d8493c'); blob(g, x + s * .22, y + s * .06, s * .4, '#d8493c'); g.fillStyle = '#7a4a34'; g.fillRect(x - s * .04, y - s * .56, s * .09, s * .32); g.fillStyle = '#7da64a'; g.beginPath(); g.ellipse(x + s * .22, y - s * .44, s * .2, s * .1, -.5, 0, tau); g.fill(); },
  cone(g, x, y, s) { g.fillStyle = '#dd9f5b'; tri(g, x, y + s * .72, s * .3, s * .72); blob(g, x - s * .16, y - s * .1, s * .27, '#f4a9bd'); blob(g, x + s * .17, y - s * .1, s * .27, '#fff0cf'); blob(g, x, y - s * .38, s * .27, '#a9dcc8'); },
  loaf(g, x, y, s) { g.fillStyle = '#c98343'; g.beginPath(); g.ellipse(x, y, s * .62, s * .36, -.15, 0, tau); g.fill(); g.strokeStyle = '#f3d29b'; g.lineWidth = s * .08; for (const k of [-.28, 0, .28]) { g.beginPath(); g.moveTo(x + s * k - s * .08, y - s * .2); g.lineTo(x + s * k + s * .06, y + s * .1); g.stroke(); } },
  pad(g, x, y, s) { g.fillStyle = '#a0a8dc'; g.beginPath(); g.roundRect(x - s * .62, y - s * .32, s * 1.24, s * .64, s * .3); g.fill(); g.fillStyle = CREAM; g.fillRect(x - s * .44, y - s * .06, s * .32, s * .1); g.fillRect(x - s * .33, y - s * .17, s * .1, s * .32); blob(g, x + s * .22, y + s * .07, s * .1, '#ffd15c'); blob(g, x + s * .42, y - s * .08, s * .1, '#ff8da5'); },
  letter(g, x, y, s) { g.fillStyle = '#fffaf0'; g.strokeStyle = '#b85c4a'; g.lineWidth = s * .07; g.beginPath(); g.roundRect(x - s * .55, y - s * .36, s * 1.1, s * .72, s * .08); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - s * .5, y - s * .3); g.lineTo(x, y + s * .08); g.lineTo(x + s * .5, y - s * .3); g.stroke(); blob(g, x, y + s * .1, s * .12, '#e2675c'); },
};
const titled = (icon, text) => (g, W, H) => { ICONS[icon](g, H * .62, H * .5, H * .54); lettering(g, text, W / 2 + H * .38, H * .53, H * .56, W - H * 1.55); };

function planter(group, P, x, z, w, kind = 'green') {
  for (let i = 0; i < 3; i++) P.box(['#b98050', '#a8704a', '#c48d5b'][i], x, .1 + i * .13, z, w, .12, .46, {r: .025});
  P.box('#6e4c3a', x, .42, z, w - .08, .05, .38, {r: .02});
  for (let i = 0; i < Math.max(1, Math.round(w / .5)); i++) { const b = paintedBush(group, x - w / 2 + .28 + i * .48, z, .46, i % 2 ? kind : 'green'); b.position.y = .4; }
}
function crate(P, x, z, y, colors, {w = .72, d = .5, tilt = .28} = {}) {
  P.box('#b98050', x, y + .13, z, w, .24, d, {rx: tilt, r: .025}); P.box('#6e4c3a', x, y + .235, z + .02, w - .08, .04, d - .08, {rx: tilt, r: .01});
  const n = Math.round(w / .16);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const zz = (j - 1) * .15; P.ball(colors[(i + j) % colors.length], x - w / 2 + .1 + i * (w - .2) / (n - 1), y + .3 - zz * Math.sin(tilt), z + zz * Math.cos(tilt), .083, .08, .083, {wobble: .004}); }
}
function barrel(P, x, z, colors) {
  P.put(new T.LatheGeometry([[.25, 0], [.31, .18], [.33, .34], [.31, .5], [.26, .68]].map(([r, y]) => new T.Vector2(r, y)), 16), '#a8704a', x, 0, z);
  for (const y of [.14, .54]) P.put(new T.TorusGeometry(.315, .022, 5, 18).rotateX(Math.PI / 2), '#6d6a72', x, y, z, {wobble: 0});
  for (let i = 0; i < 11; i++) { const a = i * 2.4, d = .055 * Math.sqrt(i) * 1.2; P.ball(colors[i % colors.length], x + Math.cos(a) * d, .74 - d * .2 + (i ? 0 : .06), z + Math.sin(a) * d, .088); }
}

// A squat, round-cornered shop: plinth, plaster, timber posts, fat parapet.
function shell(P, w, h, d, {wall, trim = TIMBER, cap = '#b87850', base = STONE}) {
  P.box(base, 0, .3, 0, w + .22, .62, d + .22, {r: .12});
  const r = random(w * 10 | 0);
  const stone = k => `#${new T.Color(base).multiplyScalar(k).getHexString()}`;
  for (let row = 0; row < 2; row++) for (let x = -w / 2 + row * .22; x < w / 2 - .1;) { const len = .34 + r() * .3; P.box(stone(.84 + r() * .3), Math.min(x + len / 2, w / 2 - .12), .17 + row * .27, d / 2 + .11, len - .045, .235, .07, {r: .06}); x += len; }
  P.put(new RoundedBoxGeometry(w, h, d, 3, .14), wall, 0, h / 2 + .1, 0, {bin: 'plaster', wobble: .018});
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(trim, sx * (w / 2 - .06), h / 2 + .25, sz * (d / 2 - .06), .24, h - .1, .24);
  P.box(cap, 0, h + .2, 0, w + .42, .42, d + .42, {r: .13}); P.box(CREAM, 0, h + .02, 0, w + .3, .09, d + .3, {r: .04});
  P.box('#94765f', 0, h + .36, 0, w - .1, .12, d - .1, {r: .03});
}
// Climbing leaves: real clusters that follow a wandering stem up the wall.
function ivy(group, P, x, z, height, seed = 1, spread = .5) {
  const r = random(seed); let px = x, py = .15;
  for (let i = 0; py < height; i++) {
    const nx = px + (r() - .5) * spread, ny = py + .3 + r() * .18;
    P.box('#7a5a40', (px + nx) / 2, (py + ny) / 2, z + .03, .035, Math.hypot(nx - px, ny - py) + .03, .035, {rz: -Math.atan2(nx - px, ny - py), r: .01});
    const b = paintedBush(group, nx, z + .02, .3 + r() * .22, i % 5 === 3 ? 'pink' : 'green'); b.position.y = ny - .1; b.scale.z *= .45;
    px = nx; py = ny;
  }
}
function lantern(P, group, x, y, z, glows) {
  P.box(DARK, x, y + .32, z + .1, .05, .05, .3, {r: .01}); P.rod(DARK, x, y + .24, z + .24, .012, .14, {wobble: 0});
  P.rod(DARK, x, y + .15, z + .24, .13, .07, {top: .05, sides: 6}); P.rod(DARK, x, y - .13, z + .24, .09, .04, {sides: 6});
  const bulb = new T.Mesh(new T.CylinderGeometry(.085, .075, .22, 8), new T.MeshBasicMaterial({color: '#ffe6a0'})); bulb.position.set(x, y, z + .24); group.add(bulb); glows.push(bulb);
}

const DESIGNS = {
  home({group, P, w, d, doorX, moving, glows}) {
    const h = 3, rise = w * .5 * 1.42, z = d / 2, over = .5;
    P.box(STONE, 0, .28, 0, w + .24, .58, d + .24, {r: .12});
    P.put(new RoundedBoxGeometry(w, h, d, 3, .12), '#dcc8dc', 0, h / 2 + .1, 0, {bin: 'plaster', wobble: .018});
    const gable = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, rise)]);
    P.put(new T.ExtrudeGeometry(gable, {depth: d - .02, bevelEnabled: false}).translate(0, 0, -d / 2), '#dcc8dc', 0, h + .08, 0, {bin: 'plaster', wobble: .012});
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(TIMBER, sx * (w / 2 - .06), h / 2 + .3, sz * (d / 2 - .04), .26, h, .26);
    for (const sz of [-1, 1]) P.box(TIMBER, 0, h + .1, sz * (z - .02), w + .1, .24, .22);
    P.box(TIMBER, 0, h + rise * .5, z, .16, rise * .9, .1); for (const s of [-1, 1]) P.box(TIMBER, s * w * .19, h + rise * .24, z, .13, rise * .52, .1, {rz: s * .62});
    const top = h + rise + .2, edge = w / 2 + .62, drop = edge * 1.42;
    for (const s of [-1, 1]) {
      const len = Math.hypot(edge, drop), a = Math.atan2(drop, edge);
      P.box('#a85f45', s * edge / 2, top - drop / 2 - .06, 0, len, .12, d + over * 2, {rz: -s * a, r: .03});
      tiles(P, {ridge: [0, top + .02], eave: [s * edge, top - drop + .02], z0: -z - over - .05, z1: z + over + .05, colors: ['#e58a62', '#dd7a55', '#eb9a72', '#d96c50', '#e9a57c'], seed: 5 + s});
      for (const sz of [-1, 1]) P.box(TIMBER, s * edge / 2, top - drop / 2 - .08, sz * (z + over + .06), len + .1, .26, .13, {rz: -s * a, r: .04});
    }
    for (let i = 0; i <= Math.round((d + over * 2) / .4); i++) P.rod('#c9614a', 0, top + .1, -z - over + i * .4, .15, .43, {rx: Math.PI / 2, sides: 10});
    // Chimney with a slow curl of smoke.
    P.put(new RoundedBoxGeometry(.7, 1.9, .7, 2, .06), '#d8a184', w * .27, top - drop * .36, -d * .2, {bin: 'plaster'}); P.box('#b87850', w * .27, top - drop * .36 + .98, -d * .2, .86, .16, .86);
    for (const s of [-1, 1]) P.rod('#c9785a', w * .27 + s * .17, top - drop * .36 + 1.16, -d * .2, .11, .26, {top: .09});
    moving.smoke = {x: w * .27, y: top - drop * .36 + 1.35, z: -d * .2};
    doorway(P, group, doorX, z, 1.12, 1.9, 'home'); moving.door = door(group, doorX, z + .1, 1.12, 1.88, '#b98050', {window: 'square', room: 'home'});
    // Little porch hood with its own tiles.
    for (const s of [-1, 1]) { P.box('#a85f45', doorX + s * .5, 2.62, z + .5, 1.2, .1, 1.05, {rz: -s * .62, r: .03}); tiles(P, {ridge: [doorX, 2.99], eave: [doorX + s * 1.05, 2.3], z0: z - .02, z1: z + 1.08, colors: ['#e58a62', '#dd7a55', '#eb9a72'], size: .36, seed: 9 + s}); P.box(TIMBER, doorX + s * .72, 2.18, z + .5, .1, .1, .95); P.box(TIMBER, doorX + s * .72, 1.95, z + .32, .09, .09, .7, {rx: -.75}); }
    for (const x of [-w * .36, w * .36]) if (Math.abs(x - doorX) > 1.35) pane(group, P, 'home', x, 1.75, z, .95, 1.35, {arched: true, bars: [1, 2], box: true, seed: 3 + x});
    const mid = doorX > 0 ? -w * .08 : w * .08; if (Math.abs(mid - doorX) > 1.35) pane(group, P, 'home', mid, 1.75, z, .95, 1.35, {arched: true, bars: [1, 2], box: true, seed: 8});
    pane(group, P, 'home', 0, h + rise * .42, z + .06, .92, 1.15, {arched: true, bars: [1, 1], frame: '#b98050'});
    for (const s of [-1, 1]) if (w / 2 - Math.abs(doorX + s * 1.3) > .4) planter(group, P, doorX + s * 1.3, z + .42, .82, 'pink');
    ivy(group, P, doorX > 0 ? -w / 2 + .3 : w / 2 - .3, z + .12, h + .5, 4); lantern(P, group, doorX - .95, 1.72, z + .04, glows);
    for (const s of [-1, 1]) { const g2 = new T.Group(); g2.rotation.y = s * Math.PI / 2; g2.position.x = s * w / 2; const Q = parts(); pane(g2, Q, 'home', 0, 1.75, 0, .95, 1.35, {arched: true, bars: [1, 2]}); Q.finish(g2); group.add(g2); }
    signBoard(group, P, (g, W, H) => lettering(g, 'Home', W / 2, H * .54, H * .62, W * .7), doorX, 3.42, z + 1.12, 1.25, .42, TIMBER);
  },
  market({group, P, w, d, doorX, moving, glows}) {
    const h = 3.05, z = d / 2, s = doorX >= 0 ? -1 : 1;
    shell(P, w, h, d, {wall: '#ebc5a8'});
    doorway(P, group, doorX, z, 1.1, 1.85, 'market'); moving.door = door(group, doorX, z + .1, 1.1, 1.83, '#cf6244', {room: 'market'});
    const span = w / 2 + Math.abs(doorX) - 1.35, cx = s * (w / 2 - .35 - span / 2); pane(group, P, 'market', cx, 1.5, z, Math.max(1, span - .35), 1.25, {bars: [2, 0]});
    awning(P, 0, 2.95, z + .06, w - .1, 1.05, ['#e8793f', '#f6cc6a']);
    signBoard(group, P, titled('apple', 'Market'), 0, h + .78, z + .16, Math.min(w - .8, 3.3), .92, '#6e9a4b');
    for (let i = 0; i < 2; i++) crate(P, cx - .5 + i * .92, z + .46, .42, [['#d8493c', '#e2675c'], ['#f0a33c', '#f7bf55']][i]);
    P.box('#9a6a48', cx, .3, z + .44, 1.95, .5, .5);
    barrel(P, doorX - s * .98, z + .5, ['#8bb04a', '#a8c65c', '#d8493c']);
    ivy(group, P, -s * (w / 2 - .2), z + .12, 2.6, 7, .3); lantern(P, group, doorX + s * .86, 1.72, z + .04, glows);
  },
  parlor({group, P, w, d, doorX, moving, glows}) {
    const h = 2.8, z = d / 2, s = doorX >= 0 ? -1 : 1;
    shell(P, w, h, d, {wall: '#fbe3cf', trim: '#fff0dc', cap: '#9cc8ea', base: '#b9d8ec'});
    doorway(P, group, doorX, z, 1.06, 1.85, 'parlor'); moving.door = door(group, doorX, z + .1, 1.06, 1.83, '#4f9498', {window: 'round', room: 'parlor'});
    const span = w / 2 + Math.abs(doorX) - 1.3, cx = s * (w / 2 - .35 - span / 2); pane(group, P, 'parlor', cx, 1.62, z, Math.max(1, span - .4), 1.05, {bars: [1, 0], frame: '#fff0dc'});
    // Serving counter with sundae glasses.
    P.box('#fff3dc', cx, .98, z + .36, span - .1, .12, .62, {r: .05}); P.box('#f0afc8', cx, .58, z + .3, span - .3, .7, .4, {r: .06});
    for (let i = 0; i < 3; i++) { const x = cx - .45 + i * .45; P.rod('#d9f0f4', x, 1.13, z + .42, .05, .18, {top: .09}); P.ball(['#f4a9bd', '#fff0cf', '#a9dcc8'][i], x, 1.27, z + .42, .1); P.ball('#d8493c', x, 1.37, z + .42, .03); }
    awning(P, 0, 2.72, z + .06, w - .1, 1, ['#6fa6da', '#eef6fb']);
    signBoard(group, P, titled('cone', 'Parlor'), 0, h + .2, z + .3, Math.min(w - .9, 2.7), .74, '#ef9fbb');
    // The giant sundae everyone meets under.
    const X = s * (w / 2 - 1.05), Y = h + 1.05, Z = -.35;
    P.box('#fff0dc', X, h + .72, Z, 1.5, .68, 1.5, {r: .12});
    P.rod('#f0c25a', X, Y + .5, Z, .5, 1, {top: .82, sides: 20}); for (let i = 0; i < 10; i++) { const a = i * tau / 10; P.box('#d99a45', X + Math.cos(a) * .67, Y + .5, Z + Math.sin(a) * .67, .04, 1, .04, {rz: Math.cos(a) * .3, rx: -Math.sin(a) * .3, r: .01}); } P.put(new T.TorusGeometry(.82, .07, 7, 24).rotateX(Math.PI / 2), '#e0a24d', X, Y + 1, Z);
    for (let i = 0; i < 46; i++) { const u = i / 45, a = u * tau * 3.4, r = .66 * (1 - u) + .05; P.ball(i % 9 < 4 ? '#f7a8bf' : '#fbc3d0', X + Math.cos(a) * r, Y + 1.08 + u * 1.15, Z + Math.sin(a) * r, .3 * (1 - u * .62), .24 * (1 - u * .5)); }
    P.ball('#d8493c', X, Y + 2.38, Z, .16); P.rod('#7a4a34', X + .04, Y + 2.6, Z, .014, .24, {rz: -.3});
    for (let i = 0; i < 22; i++) { const u = .1 + .75 * hash(i, 1, 2), a = i * 2.4, r = .66 * (1 - u) + .05 + .3 * (1 - u * .62); P.box(['#6fa6da', '#fff0cf', '#f0b64a', '#8fcf9f'][i % 4], X + Math.cos(a) * r, Y + 1.1 + u * 1.15, Z + Math.sin(a) * r, .035, .12, .035, {rz: a, rx: a * 2, r: .012}); }
    lantern(P, group, doorX + s * .84, 1.72, z + .04, glows); planter(group, P, -s * (w / 2 - .45), z + .4, .62, 'pink');
  },
  cafe({group, P, w, d, doorX, moving, glows}) {
    // The two-storey one: it gives the row its skyline.
    const h = 2.75, up = 1.62, z = d / 2, s = doorX >= 0 ? -1 : 1;
    P.box(STONE, 0, .3, 0, w + .22, .62, d + .22, {r: .12});
    P.put(new RoundedBoxGeometry(w, h, d, 3, .12), '#f3d999', 0, h / 2 + .1, 0, {bin: 'plaster', wobble: .018});
    P.put(new RoundedBoxGeometry(w + .24, up, d + .24, 3, .12), '#f7e3b2', 0, h + up / 2 + .08, 0, {bin: 'plaster', wobble: .018});
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P.box(TIMBER, sx * (w / 2 - .06), h / 2 + .2, sz * (z - .06), .26, h, .26); P.box(TIMBER, sx * (w / 2 + .06), h + up / 2 + .1, sz * (z + .06), .24, up, .24); }
    P.box(TIMBER, 0, h + .06, 0, w + .42, .26, d + .42); for (let x = -w / 2 + .35; x < w / 2; x += .62) P.box(DARK, x, h - .1, z + .2, .16, .16, .3);
    for (const x of [-w * .17, w * .17]) P.box(TIMBER, x, h + up / 2 + .1, z + .13, .15, up, .1);
    for (const k of [-1, 1]) P.box(TIMBER, k * w * .335, h + .3, z + .13, .1, .5, .09, {rz: k * 1.1});
    for (const x of [-w * .335, 0, w * .335]) pane(group, P, 'home', x, h + .98, z + .12, .74, .92, {arched: true, bars: [1, 2], box: x !== 0, seed: 12});
    const roof = h + up + .1, rise = 1.5;
    for (const k of [-1, 1]) { const half = z + .62, a = Math.atan2(rise, half), len = Math.hypot(rise, half); P.box('#7a5a52', 0, roof + rise / 2 - .05, k * half / 2, w + .9, .12, len, {rx: k * a, r: .03}); }
    // Tiles run along x here, so build them turned and spin the lot.
    const R = parts(), turned = new T.Group(); for (const k of [-1, 1]) tiles(R, {ridge: [0, roof + rise + .06], eave: [k * (z + .68), roof + .0], z0: -w / 2 - .5, z1: w / 2 + .5, colors: ['#5f97a0', '#6ea7ac', '#538791', '#7db3b4'], seed: 21 + k}); R.finish(turned); turned.rotation.y = Math.PI / 2; group.add(turned);
    const end = new T.Shape([new T.Vector2(-z - .1, 0), new T.Vector2(z + .1, 0), new T.Vector2(0, rise)]); for (const k of [-1, 1]) P.put(new T.ExtrudeGeometry(end, {depth: .1, bevelEnabled: false}).rotateY(Math.PI / 2), '#f7e3b2', k * w / 2 - .05, roof - .02, 0, {bin: 'plaster'});
    for (let i = 0; i <= Math.round((w + 1) / .42); i++) P.rod('#4a7c87', -w / 2 - .5 + i * .42, roof + rise + .12, 0, .13, .45, {rz: Math.PI / 2, sides: 10});
    P.put(new RoundedBoxGeometry(.66, 1.6, .66, 2, .05), '#d8a184', -s * w * .32, roof + rise * .8, -d * .2, {bin: 'plaster'}); P.box('#b87850', -s * w * .32, roof + rise * .8 + .84, -d * .2, .82, .15, .82); moving.smoke = {x: -s * w * .32, y: roof + rise * .8 + 1.05, z: -d * .2};
    doorway(P, group, doorX, z, 1.08, 1.85, 'cafe'); moving.door = door(group, doorX, z + .1, 1.08, 1.83, '#4e8fa6', {room: 'cafe'});
    const span = w / 2 + Math.abs(doorX) - 1.3, cx = s * (w / 2 - .35 - span / 2); pane(group, P, 'cafe', cx, 1.5, z, Math.max(1, span - .35), 1.25, {bars: [2, 1]});
    awning(P, 0, 2.62, z + .06, w - .1, .98, ['#f2c964', '#fbf0d2']);
    signBoard(group, P, titled('loaf', 'Cafe'), 0, h + .2, z + .5, Math.min(w - 1.2, 2.5), .78, '#a8704a');
    // Menu easel and a hanging cup.
    P.box(DARK, cx, .58, z + .52, .62, .95, .06, {rx: -.16}); P.box('#4d5f58', cx, .6, z + .56, .52, .78, .03, {rx: -.16, r: .02}); for (let i = 0; i < 4; i++) P.box('#f7efd9', cx - .05 + .06 * (i % 2), .84 - i * .15, z + .605 + i * .024, .3 - .06 * (i % 2), .025, .012, {rx: -.16, r: .005, wobble: .003});
    lantern(P, group, doorX + s * .86, 1.72, z + .04, glows); planter(group, P, -s * (w / 2 - .42), z + .4, .58, 'autumn');
  },
  arcade({group, P, w, d, doorX, moving, glows}) {
    const h = 3.2, z = d / 2, s = doorX >= 0 ? -1 : 1;
    shell(P, w, h, d, {wall: '#c3cbe4', trim: '#a898cc', cap: '#a0a8dc', base: '#a9b2cc'});
    doorway(P, group, doorX, z, 1.12, 1.9, 'arcade'); moving.door = door(group, doorX, z + .1, 1.12, 1.88, '#ffc857', {window: 'round', room: 'arcade'});
    const span = w / 2 + Math.abs(doorX) - 1.35, cx = s * (w / 2 - .35 - span / 2); pane(group, P, 'arcade', cx, 1.6, z, Math.max(1, span - .5), 1.3, {bars: [1, 0], frame: '#a898cc'});
    awning(P, 0, 2.82, z + .06, w - .1, .95, ['#6fbf9f', '#eef6e6']);
    // Marquee: a crown-shaped board ringed with bulbs that chase.
    if (w / 2 - Math.abs(doorX) > 1.7) pane(group, P, 'arcade', doorX - s * 1.35, 1.6, z, .7, 1.3, {bars: [0, 0], frame: '#a898cc'});
    const W = Math.min(w - .4, 3.3), y = h + .72; P.box('#9b92d4', 0, y, z + .1, W + .3, 1.34, .24, {r: .22}); signBoard(group, P, titled('pad', 'Arcade'), 0, y, z + .2, W - .25, .84, '#8f98dd');
    const spots = []; for (let i = 0; i < 30; i++) { const u = i / 30 * (2 * W + 2 * 1.2), half = W / 2 + .02; const p = u < W ? [-half + u, .57] : u < W + 1.2 ? [half, .57 - (u - W)] : u < 2 * W + 1.2 ? [half - (u - W - 1.2), -.57] : [-half, -.57 + (u - 2 * W - 1.2)]; spots.push([p[0], y + p[1], z + .25]); }
    moving.bulbs = spots;
    const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * tau / 10 + Math.PI / 2, r = i % 2 ? .26 : .58; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
    P.put(new T.ExtrudeGeometry(star, {depth: .16, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2}), '#ffd15c', 0, y + 1.05, z + .02); P.rod(DARK, 0, y + .62, z + .1, .05, .3);
    // The loaner cabinet by the wall.
    const X = -s * (w / 2 - .42); P.box('#a797da', X, .82, z + .36, .66, 1.42, .55, {r: .07}); P.box('#8d7cc4', X, 1.6, z + .3, .7, .24, .5, {r: .06}); P.box('#ffb0c8', X, 1.6, z + .56, .56, .15, .03, {r: .02}); P.box('#5d5f8e', X, 1.22, z + .62, .5, .42, .05, {r: .04, rx: -.16}); const screen = new T.Mesh(new T.PlaneGeometry(.42, .33), new T.MeshBasicMaterial({map: gameScreen()})); screen.position.set(X, 1.22, z + .652); screen.rotation.x = -.16; group.add(screen); for (const [u, v, c] of [[-.1, .8, '#ffd15c'], [.12, .55, '#ff8da5'], [-.05, .35, '#8fd3c0']]) for (const k of [-1, 1]) P.ball(c, X + k * .335, v, z + .36 + u, .012, .09, .09); P.box('#8576c4', X, .9, z + .7, .62, .1, .26, {r: .04, rx: .2});
    P.rod('#4a4454', X - .14, 1, z + .7, .018, .13); P.ball('#e2675c', X - .14, 1.08, z + .7, .05); for (let i = 0; i < 2; i++) P.rod(['#ffd15c', '#6fbf9f'][i], X + .08 + i * .12, .965, z + .72, .035, .04);
    lantern(P, group, doorX + s * .88, 1.72, z + .04, glows);
  },
  post({group, P, w, d, doorX, moving, glows}) {
    const h = 2.35, z = d / 2, rise = 1.25;
    P.box(STONE, 0, .22, 0, w + .2, .45, d + .2, {r: .1}); P.put(new RoundedBoxGeometry(w, h, d, 3, .1), '#ffedc6', 0, h / 2 + .08, 0, {bin: 'plaster'});
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(TIMBER, sx * (w / 2 - .05), h / 2 + .15, sz * (z - .05), .2, h, .2);
    const gable = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, rise)]); P.put(new T.ExtrudeGeometry(gable, {depth: d - .02, bevelEnabled: false}).translate(0, 0, -d / 2), '#ffedc6', 0, h + .05, 0, {bin: 'plaster'});
    const top = h + rise + .16, edge = w / 2 + .42, drop = edge * rise / (w / 2);
    for (const k of [-1, 1]) { P.box('#5a7d63', k * edge / 2, top - drop / 2 - .05, 0, Math.hypot(edge, drop), .1, d + .7, {rz: -k * Math.atan2(drop, edge), r: .03}); tiles(P, {ridge: [0, top + .02], eave: [k * edge, top - drop + .02], z0: -z - .4, z1: z + .4, colors: ['#7fae86', '#6f9e79', '#8dbb92', '#648f6e'], size: .38, seed: 31 + k}); P.box(TIMBER, k * edge / 2, top - drop / 2 - .05, z + .4, Math.hypot(edge, drop) + .06, .2, .11, {rz: -k * Math.atan2(drop, edge)}); }
    for (let i = 0; i <= Math.round((d + .7) / .36); i++) P.rod('#567a5e', 0, top + .08, -z - .35 + i * .36, .11, .39, {rx: Math.PI / 2, sides: 9});
    const sx = w > 3.4 ? -.62 : -.5; doorway(P, group, sx, z, .96, 1.7, 'post'); moving.door = door(group, sx, z + .1, .96, 1.68, '#b85c4a', {window: 'square', room: 'post'});
    pane(group, P, 'post', w / 2 - .72, 1.4, z, .8, .85, {bars: [1, 1], box: true, seed: 5}); signBoard(group, P, titled('letter', 'Post'), 0, h + .42, z + .1, Math.min(w - .7, 2), .58, '#b85c4a');
    for (const k of [-1, 1]) { const side = new T.Group(), Q = parts(); side.rotation.y = k * Math.PI / 2; side.position.x = k * w / 2; pane(side, Q, 'post', 0, 1.35, 0, .8, .85, {bars: [1, 1], box: true, seed: 6}); for (const u of [-.3, .3]) Q.box(TIMBER, u * d, h / 2 + .1, .02, .14, h - .2, .1); Q.finish(side); group.add(side); }
    // Pillar box.
    const X = w / 2 + .1; P.rod('#d8493c', X, .55, z + .3, .22, 1, {sides: 18}); P.ball('#d8493c', X, 1.05, z + .3, .25, .16, .25); P.rod('#9f352c', X, .1, z + .3, .26, .16, {sides: 18}); P.box('#4a2b28', X, .86, z + .52, .24, .045, .03, {r: .01}); P.box(CREAM, X, .66, z + .52, .2, .16, .02, {r: .01}); lantern(P, group, sx - .72, 1.9, z + .02, glows);
  },
  cottage({group, P, w, d, doorX, moving, glows}) {
    DESIGNS.post({group, P, w, d, doorX, moving, glows});
  },
};

const smokeTexture = () => canvasTexture(64, 64, g => { const s = g.createRadialGradient(32, 32, 2, 32, 32, 30); s.addColorStop(0, '#fffaf0d0'); s.addColorStop(.6, '#f4ecec70'); s.addColorStop(1, '#ffffff00'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); });
let smokeMap = null;
const gameScreen = () => canvasTexture(128, 100, g => {
  g.fillStyle = '#241f45'; g.fillRect(0, 0, 128, 100); for (let i = 0; i < 26; i++) { g.fillStyle = '#ffffff90'; g.fillRect((i * 47) % 128, (i * 31) % 80, 2, 2); }
  g.fillStyle = '#ff8da5'; for (let y = 0; y < 2; y++) for (let x = 0; x < 6; x++) { g.fillRect(14 + x * 18, 18 + y * 15, 10, 6); g.fillRect(16 + x * 18, 15 + y * 15, 6, 12); }
  g.fillStyle = '#8ef0e0'; g.beginPath(); g.moveTo(64, 74); g.lineTo(54, 92); g.lineTo(74, 92); g.fill(); g.fillStyle = '#ffd66b'; g.fillRect(63, 54, 3, 12); g.fillRect(24, 88, 14, 5);
});

// kind: home market parlor cafe arcade post. doorX is measured from the middle.
export function building(scene, kind, {x, z, w, d, doorX = 0, yaw = 0}) {
  const group = new T.Group(), P = parts(), moving = {}, glows = [];
  group.name = `building-${kind}`; group.position.set(x, 0, z); group.rotation.y = yaw;
  DESIGNS[kind]({group, P, w, d, doorX, moving, glows}); P.finish(group); scene.add(group);
  let bulbs = null; const o = new T.Object3D(), c = new T.Color();
  if (moving.bulbs) {
    bulbs = new T.InstancedMesh(new T.SphereGeometry(.055, 8, 6), new T.MeshBasicMaterial(), moving.bulbs.length);
    moving.bulbs.forEach(([bx, by, bz], i) => { o.position.set(bx, by, bz); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); bulbs.setColorAt(i, c.set('#ffe9a8')); }); group.add(bulbs);
  }
  const puffs = [];
  if (moving.smoke) for (let i = 0; i < 5; i++) {
    const puff = new T.Sprite(new T.SpriteMaterial({map: smokeMap ??= smokeTexture(), transparent: true, depthWrite: false})); group.add(puff); puffs.push(puff);
  }
  const doorAt = new T.Vector3(kind === 'post' ? (w > 3.4 ? -.62 : -.5) : doorX, 0, d / 2 + .6).applyAxisAngle(new T.Vector3(0, 1, 0), yaw).add(group.position);
  let open = 0, last = 0;
  function update(t, who) {
    const dt = Math.min(.05, Math.max(0, t - last)); last = t;
    const near = who && Math.hypot(who.x - doorAt.x, who.z - doorAt.z) < 1.9 ? 1 : 0;
    open += (near - open) * (1 - Math.exp(-dt * 7)); if (moving.door) moving.door.rotation.y = -1.25 * open;
    if (bulbs) { const step = Math.floor(t * 5); for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, c.set((i + step) % 3 ? '#e9b45c' : '#fffbe0')); bulbs.instanceColor.needsUpdate = true; }
    puffs.forEach((puff, i) => { const u = (t * .16 + i / puffs.length) % 1, m = moving.smoke; puff.position.set(m.x + .5 * u * u + .1 * Math.sin(t + i * 2), m.y + u * 2.1, m.z); puff.scale.setScalar(.3 + u * .95); puff.material.opacity = .7 * Math.sin(Math.PI * Math.min(1, u * 1.05)); });
    glows.forEach((bulb, i) => bulb.material.color.setRGB(1, .87 + .04 * Math.sin(t * 5 + i), .56 + .07 * Math.sin(t * 7.3 + i)));
  }
  return {group, update, doorAt};
}
