import * as T from 'three';
import {LAMPS, U, threadTextures} from '../../../src/wool/felt.js';
import {dress, settle} from '../../../src/wool/frame.js';
import {setLight} from '../../../src/wool/lens.js';
import {Batch, TILE, ball, blend, pillow, reseed, surface, yarn} from '../../../src/wool/knit.js';

// The photo studio: sews a picture in the game's own wool and photographs it on
// a clear ground. Everything is placed by picture pixels, and `at` allows for
// how near the lens a thing stands, so a hole sewn at a calibrated pixel lands
// on that pixel however deep the set is.
const FAR = 14;
const LOOK = {
  sun: [2.5, 2.05, 1.55], sunDir: [-.3, .5, .81], sky: [.4, .4, .47], low: [.33, .25, .23], card: [.28, .24, .22],
  haze: [.05, .15, .2], glow: [0, 0, 0], depth: [40, .01], clouds: 0, top: [.2, .4, .55], under: [.6, .7, .7], halo: [0, 0, 0], stars: 0, exposure: .7,
};

export const FUZZ = {hair: 1500, len: .042, wide: .0038}, SHORT = {hair: 800, len: .026, wide: .0032}, NAP = {hair: 520, len: .046, wide: .0044};
const TAU = Math.PI * 2;

export class Picture extends Batch {
  constructor(w, h, ppm = 320) { super(); this.across = w; this.down = h; this.ppm = ppm; }
  at(px, py, z = 0) { const k = (FAR - z) / FAR / this.ppm; return [(px - this.across / 2) * k, (this.down / 2 - py) * k, z]; }
  // Far-off things (clouds, hills) that must not throw shadows on the sky.
  get far() { return this.distant ??= new Picture(this.across, this.down, this.ppm); }
  m(px) { return px / this.ppm; }
  // A stuffed panel covering a pixel box, its face at depth z.
  panel(x0, y0, x1, y1, z, color, {deep = .2, round = .1, puff = .02, ...o} = {}) {
    const k = (FAR - z) / FAR / this.ppm;
    return this.add(pillow((x1 - x0) * k, (y1 - y0) * k, deep, round, puff, .5), {color, at: this.at((x0 + x1) / 2, (y0 + y1) / 2, z - deep / 2), ...NAP, ...o});
  }
  // A flat cloth between four corners [px, py, z]: bottom left, bottom right, top right, top left.
  // `lie` is how many metres deep the cloth looks, which squeezes its stitches with distance.
  cloth([bl, br, tr, tl], color, {cols = 24, rows = 18, lie = 0, sag = 0, ...o} = {}) {
    const near = br[0] - bl[0], away = tr[0] - tl[0], s = away / near, long = lie || this.m(Math.abs(bl[1] - tl[1]));
    return this.add(surface(cols, rows, (a, v, out) => {
      const l = k => bl[k] + (tl[k] - bl[k]) * v, r = k => br[k] + (tr[k] - br[k]) * v, z = l(2) + (r(2) - l(2)) * a + sag * Math.sin(a * Math.PI) * Math.sin(v * Math.PI);
      out.set(...this.at(l(0) + (r(0) - l(0)) * a, l(1) + (r(1) - l(1)) * a, z));
    }, (a, v) => { const u = lie ? v * s / (1 - (1 - s) * v) : v; return [(a - .5) * this.m(near) / TILE, u * long / TILE]; }), {color, ...NAP, ...o});
  }
  // Yarn through pixel points [px, py, z?]; r in pixels.
  cord(points, r, color, {z = 0, closed = false, ply = 3, tension = .5, taper = 0, twist = 1.1, ...o} = {}) {
    return this.add(yarn(points.map(p => this.at(p[0], p[1], p[2] ?? z)), this.m(r), {closed, ply, tension, taper, twist}), {color, kind: 'yarn', ...SHORT, ...o});
  }
  box(x0, y0, x1, y1, r, color, {corner = 26, ...o} = {}) {
    const c = corner, p = [[x0 + c, y1], [(x0 + x1) / 2, y1], [x1 - c, y1], [x1 - c * .3, y1 - c * .3], [x1, y1 - c], [x1, (y0 + y1) / 2], [x1, y0 + c], [x1 - c * .3, y0 + c * .3], [x1 - c, y0], [(x0 + x1) / 2, y0], [x0 + c, y0], [x0 + c * .3, y0 + c * .3], [x0, y0 + c], [x0, (y0 + y1) / 2], [x0, y1 - c], [x0 + c * .3, y1 - c * .3]];
    return this.cord(p, r, color, {closed: true, tension: .35, ...o});
  }
  ring(cx, cy, rx, ry, r, color, {z = 0, n = 20, ...o} = {}) {
    const depth = typeof z === 'function' ? z : () => z;
    return this.cord(Array.from({length: n}, (_, i) => { const a = i / n * TAU, y = cy + Math.sin(a) * ry; return [cx + Math.cos(a) * rx, y, depth(y)]; }), r, color, {closed: true, ...o});
  }
  dot(px, py, z, r, color, {ry = r, rz = r, detail = 18, ...o} = {}) { return this.add(ball(this.m(r), this.m(ry), this.m(rz), detail), {color, at: this.at(px, py, z), ...SHORT, ...o}); }
  // A stuffed felt shape: `edge(angle)` is its outline in pixels round (px, py), y up.
  puff(px, py, z, edge, thick, color, {cols = 60, rows = 7, lip = .5, spin = 0, ...o} = {}) {
    return this.add(surface(cols, rows, (a, v, out) => {
      const th = a * TAU, s = 1 - v, r = this.m(edge(th)) * s; out.set(Math.cos(th) * r, Math.sin(th) * r, this.m(thick) * (1 - s ** 2.6) ** lip);
    }, (a, v, p) => [p.x / TILE, p.y / TILE]), {color, at: this.at(px, py, z), turn: [0, 0, spin], ...SHORT, ...o});
  }
  // A flat cut disc lying on a slope: `z` may depend on the pixel row.
  patch(cx, cy, rx, ry, z, color, o = {}) {
    const depth = typeof z === 'function' ? z : () => z;
    return this.add(surface(44, 6, (a, v, out) => { const th = a * TAU, s = 1 - v, y = cy - Math.sin(th) * ry * s; out.set(...this.at(cx + Math.cos(th) * rx * s, y, depth(y))); }, (a, v, p) => [p.x / TILE, p.y / TILE]), {color, ...SHORT, ...o});
  }
  // Running stitches along pixel points.
  stitch(points, {gap = 34, long = 18, r = 3.4, color = 0xfff1cf, z = 0, closed = false} = {}) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2] ?? z)), closed, 'centripetal'), n = Math.max(2, Math.round(curve.getLength() / gap));
    for (let i = 0; i < n; i++) { const p = curve.getPointAt((i + .5) / n), d = curve.getTangentAt((i + .5) / n); this.add(ball(this.m(long / 2), this.m(r), this.m(r), 8), {color, kind: 'yarn', at: this.at(p.x, p.y, p.z), turn: [0, 0, Math.atan2(-d.y, d.x)]}); }
    return this;
  }
  star(px, py, z, r, color, {inner = .5, thick = r * .34, spin = 0, ...o} = {}) {
    const edge = th => { const k = ((th - Math.PI / 2) / TAU * 5 % 1 + 1) % 1, u = Math.abs(k * 2 - 1); return r * (inner + (1 - inner) * u ** 1.35); };
    return this.puff(px, py, z, edge, thick, color, {cols: 80, spin, ...o});
  }
}
export {TAU, blend};

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// The lens's own film curve, over a clear ground: colours arrive multiplied by coverage.
const FILM = `uniform sampler2D tMap; uniform vec2 uStep; uniform float uExposure; varying vec2 vUv;
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec4 sum = vec4(0.); for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) sum += min(texture2D(tMap, vUv + (vec2(x, y) - .5) * uStep), vec4(8.)); sum *= .25;
  vec3 col = aces(sum.rgb / max(sum.a, .001) * uExposure * .74); float grey = dot(col, vec3(.299, .587, .114)); col = mix(vec3(grey), col, 1.2);
  gl_FragColor = vec4(mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col)), sum.a);
}`;

let camera, renderer, film, eye, quad, target;
function open() {
  renderer = new T.WebGLRenderer({antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true});
  renderer.setClearColor(0, 0); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.setPixelRatio(1);
  threadTextures(); camera = new T.PerspectiveCamera(20, 1, 1, 60); camera.position.set(0, 0, FAR);
  film = new T.ShaderMaterial({vertexShader: VERT, fragmentShader: FILM, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: {tMap: {value: null}, uStep: {value: new T.Vector2()}, uExposure: {value: LOOK.exposure}}});
  quad = new T.Scene(); eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), film); mesh.frustumCulled = false; quad.add(mesh);
}
// Sews `make` into a w x h picture and returns it as a PNG data URL.
export function photograph(w, h, make, {ppm = 320, seed = 5, lamps = [], sun = LOOK.sunDir} = {}) {
  if (!renderer) open();
  reseed(seed); const b = new Picture(w, h, ppm), scene = new T.Scene(); dress(scene, {indoor: true}); scene.children.filter(o => o.userData.sky).forEach(o => scene.remove(o));
  make(b, scene); const far = b.distant?.mesh(scene, {cast: false}), near = b.mesh(scene); settle(); setLight({...LOOK, sunDir: sun}); U.uTime.value = 0; U.uWindow.value.set(0, 0, 0, 0);
  for (let i = 0; i < LAMPS; i++) { const l = lamps[i]; if (l) { U.uLamp.value[i].set(...b.at(l.x, l.y, l.z), l.reach); U.uLampTint.value[i].setRGB(...l.tint); } else { U.uLamp.value[i].set(0, -99, 0, 1); U.uLampTint.value[i].setRGB(0, 0, 0); } }
  const light = scene.userData.wool.sun, d = U.uSunDir.value, span = Math.hypot(w, h) / ppm * .56, s = light.shadow.camera;
  light.shadow.mapSize.set(4096, 4096); light.shadow.radius = 5; light.shadow.normalBias = .02; light.position.set(d.x * 20, d.y * 20, d.z * 20); s.left = s.bottom = -span; s.right = s.top = span; s.near = 1; s.far = 40; s.updateProjectionMatrix();
  camera.fov = 2 * Math.atan(h / ppm / 2 / FAR) * 180 / Math.PI; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W = w * 2, H = h * 2; U.uPixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / H;
  target?.dispose(); target = new T.WebGLRenderTarget(W, H, {type: T.HalfFloatType, samples: 4});
  renderer.setSize(w, h, false); film.uniforms.tMap.value = target.texture; film.uniforms.uStep.value.set(1 / W, 1 / H);
  // The distance is photographed on its own first, so the machine throws no shadow across the sky.
  const sheet = new OffscreenCanvas(w, h), paper = sheet.getContext('2d');
  for (const layer of far ? [far, near] : [near]) {
    if (far) { far.visible = layer === far; near.visible = layer === near; }
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.clear(); renderer.render(quad, eye); paper.drawImage(renderer.domElement, 0, 0);
  }
  light.shadow.map?.dispose(); light.shadow.map = null;
  scene.traverse(o => o.geometry?.dispose()); return sheet.convertToBlob({type: 'image/png'}).then(blob => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); }));
}
