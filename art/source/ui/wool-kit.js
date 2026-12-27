import * as T from 'three';
import {threadTextures, U} from '/wool/felt.js';
import {setLight} from '/wool/lens.js';
import {Batch, ball, pillow, spin, yarn, leaf, surface, reseed, rnd, blend, thin} from '/wool/knit.js';
import {actor, createCritterModel} from '/wool/players.js';
const SS = 2, OUT = 2; // supersample, and pixels per CSS pixel. One unit is 100 CSS px.
const r = new T.WebGLRenderer({antialias: true, alpha: true}); r.setPixelRatio(1); r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; threadTextures();
const CARD = {sun: [2.6, 2.25, 1.8], sunDir: [-.5, .62, .72], sky: [.62, .64, .72], low: [.52, .42, .36], card: [.4, .35, .3], haze: [0, 0, 0], glow: [0, 0, 0], depth: [900, .0001], clouds: 0, top: [0, 0, 0], under: [0, 0, 0], halo: [0, 0, 0], stars: 0, exposure: .86};
const FUZZ = {hair: 1500, len: .05, wide: .0042}, SHORT = {hair: 1500, len: .026, wide: .0036};
const aces = x => Math.min(1, Math.max(0, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14))), srgb = x => x < .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;
function shoot(w, h, build, {at = [0, 0], zoom = 1, tilt = 0, expo = 1} = {}) {
  const scene = new T.Scene(), group = new T.Group(); scene.add(group); reseed(77);
  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  const span = Math.max(w, h) / 160 + 1; Object.assign(sun.shadow.camera, {left: -span, right: span, top: span, bottom: -span, near: 1, far: 80}); scene.add(sun, sun.target);
  setLight(CARD); const d = U.uSunDir.value; sun.target.position.set(at[0], at[1], 0); sun.position.set(at[0] + d.x * 30, at[1] + d.y * 30, d.z * 30); sun.target.updateMatrixWorld();
  U.uWindow.value.z = 0; for (const f of U.uFeet.value) f.set(0, -50, 0, .3); for (const l of U.uLamp.value) l.set(0, -99, 0, 1);
  build(group, scene);
  const W = w * OUT * SS, H = h * OUT * SS, dist = 60, cam = new T.PerspectiveCamera(2 * Math.atan(h / 200 / zoom / dist) * 180 / Math.PI, w / h, 1, 200);
  cam.position.set(at[0], at[1] + Math.sin(tilt) * dist, Math.cos(tilt) * dist); cam.lookAt(at[0], at[1], 0); cam.updateMatrixWorld(); U.uPixel.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H;
  const target = new T.WebGLRenderTarget(W, H, {type: T.HalfFloatType, samples: 4}); r.setRenderTarget(target); r.setClearColor(0, 0); r.clear(); scene.traverse(o => { o.frustumCulled = false; });
  r.render(scene, cam); const px = new Uint16Array(W * H * 4); r.readRenderTargetPixels(target, 0, 0, W, H, px); r.setRenderTarget(null); target.dispose();
  const cv = document.createElement('canvas'); cv.width = w * OUT; cv.height = h * OUT; const g = cv.getContext('2d'), im = g.createImageData(cv.width, cv.height), F = T.DataUtils.fromHalfFloat;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    let c = [0, 0, 0], a = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const o = ((H - 1 - (y * SS + j)) * W + x * SS + i) * 4, al = Math.min(1, F(px[o + 3])); if (al <= 0) continue; for (let k = 0; k < 3; k++) c[k] += srgb(aces(F(px[o + k]) / al * .64 * expo)) * al; a += al; }
    const o = (y * cv.width + x) * 4; for (let k = 0; k < 3; k++) im.data[o + k] = a ? c[k] / a * 255 : 0; im.data[o + 3] = a / SS / SS * 255; }
  g.putImageData(im, 0, 0); scene.traverse(o => o.geometry?.dispose()); return cv.toDataURL('image/png');
}
// A rounded rectangle walked at an even pace: [x, y, outward x, outward y].
function rim(w, h, rad, gap) {
  const out = [], sx = w / 2 - rad, sy = h / 2 - rad, arc = Math.PI / 2 * rad, sides = [[2 * sx, t => [-sx + t, h / 2, 0, 1]], [arc, t => { const a = Math.PI / 2 - t / rad; return [sx + Math.cos(a) * rad, sy + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]; }], [2 * sy, t => [w / 2, sy - t, 1, 0]], [arc, t => { const a = -t / rad; return [sx + Math.cos(a) * rad, -sy + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]; }], [2 * sx, t => [sx - t, -h / 2, 0, -1]], [arc, t => { const a = -Math.PI / 2 - t / rad; return [-sx + Math.cos(a) * rad, -sy + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]; }], [2 * sy, t => [-w / 2, -sy + t, -1, 0]], [arc, t => { const a = Math.PI - t / rad; return [-sx + Math.cos(a) * rad, sy + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]; }]];
  const all = sides.reduce((s, [l]) => s + l, 0), n = Math.round(all / gap); let k = 0, base = 0;
  for (let i = 0; i < n; i++) { const t = i * all / n; while (t - base > sides[k][0]) base += sides[k++][0]; out.push(sides[k][1](t - base)); } return out;
}
// Blanket stitch over the edge, running stitch inside it, or a laid cord.
function edge(b, kind, w, h, rad, color, z = .09, gap = .25) {
  if (kind === 'whip') for (const [x, y, nx, ny] of rim(w - .02, h - .02, rad, gap)) b.add(yarn([[x - nx * .13 + ny * .015, y - ny * .13 - nx * .015, z * .7], [x - nx * .06, y - ny * .06, z + .035], [x + nx * .02, y + ny * .02, z * .35], [x + nx * .01, y + ny * .01, -z * .4]], .028), {color, kind: 'yarn', hair: 500, len: .03, wide: .0034});
  if (kind === 'run') { const p = rim(w - .26, h - .26, Math.max(.06, rad - .13), gap); for (let i = 0; i < p.length; i++) { const [x, y, nx, ny] = p[i], l = gap * .29; b.add(yarn([[x + ny * -l, y + nx * l, z - .012], [x, y, z + .028], [x + ny * l, y - nx * l, z - .012]], .024), {color, kind: 'yarn', hair: 400, len: .026, wide: .0034}); } }
  if (kind === 'cord') b.add(yarn(rim(w - .03, h - .03, rad, .16).map(([x, y]) => [x, y, z * .4]), .055, {closed: true, ply: 3, twist: .8}), {color, kind: 'yarn', hair: 700, len: .045, wide: .004});
}
const cloth = (b, w, h, color, {rad = .24, d = .16, puff = .03, z = 0, ...o} = {}) => b.add(slab(w, h, d, rad, puff), {color, at: [0, 0, z], ...SHORT, ...o});
// A cut piece of felt: smooth corners, a soft shoulder, a faint swell.
function slab(w, h, d, rad, puff) {
  rad = Math.min(rad, w / 2 - .001, h / 2 - .001); const N = Math.max(120, Math.min(420, Math.round((w + h) * 34))), path = rim(w, h, rad, 2 * (w + h) / 4000), rows = 22, soft = d * .42;
  return surface(N, rows, (a, b, out) => { const [x, y, nx, ny] = path[Math.min(path.length - 1, Math.floor((a % 1) * path.length))];
    if (b > .72) { const t = (b - .72) / .28 * Math.PI / 2 * 1.35, inn = soft * (1 - Math.sin(Math.min(t, Math.PI / 2))); out.set(x - nx * inn, y - ny * inn, d / 2 - soft + soft * Math.cos(t) - Math.max(0, t - Math.PI / 2) * d); return; }
    const k = b / .72, ex = x - nx * soft, ey = y - ny * soft, long = Math.max(0, w - h) / 2, sx = Math.max(-long, Math.min(long, ex)); out.set(sx + (ex - sx) * k, ey * k, d / 2 + puff * (1 - k * k)); }, (a, b, p) => [p.x / .5, p.y / .5], {closed: false, flip: true});
}
const button = (b, x, y, color, s = .13, thread = 0xfff3d6, z = .12) => { b.add(spin([[.001, 0], [s, .0], [s * 1.08, s * .22], [s * .9, s * .42], [s * .74, s * .3], [.001, s * .28]], {detail: 28}), {color, at: [x, y, z], turn: [Math.PI / 2, 0, 0], kind: 'wood'}); for (const t of [.785, -.785]) b.add(yarn([[x - Math.cos(t) * s * .32, y - Math.sin(t) * s * .32, z + s * .3], [x, y, z + s * .52], [x + Math.cos(t) * s * .32, y + Math.sin(t) * s * .32, z + s * .3]], s * .11), {color: thread, kind: 'yarn'}); };
const sew = f => (g) => { const b = new Batch(); f(b); b.mesh(g); };
// Flat stuffed shapes from an outline.
function plush(b, pts, color, {d = .09, at = [0, 0, 0], s = 1, seam, turn = 0, ...o} = {}) {
  const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x * s, y * s))), geo = new T.ExtrudeGeometry(shape, {depth: d * .3, bevelEnabled: true, bevelThickness: d, bevelSize: d * .8, bevelOffset: -d * .5, bevelSegments: 5, curveSegments: 8, steps: 1});
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / .5, p.getY(i) / .5);
  b.add(geo, {color, at, turn: [0, 0, turn], ...SHORT, ...o}); if (seam) b.add(yarn(pts.map(([x, y]) => [x * s * .72 + at[0], y * s * .72 + at[1], at[2] + d * 1.45]), .012, {closed: true}), {color: seam, kind: 'yarn'});
}
const loop = (n, f) => Array.from({length: n}, (_, i) => f(i / n * Math.PI * 2, i));
const HEART = loop(40, t => [Math.sin(t) ** 3 * .16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 100 + .015]);
const LEAF = loop(40, t => [Math.cos(t) * .2, Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 1.5 * .125]).map(([x, y]) => [x * .8 - y * .6, x * .6 + y * .8]);
const STAR = Array.from({length: 10}, (_, i) => { const k = i % 2 ? .1 : .22, t = i / 10 * Math.PI * 2; return [Math.sin(t) * k, Math.cos(t) * k]; });
const BOLT = [[.02, .19], [-.12, -.02], [-.02, -.02], [-.05, -.19], [.12, .04], [.02, .04], [.09, .19]];
const ARROW = [[-.3, .09], [.02, .09], [.02, .22], [.32, 0], [.02, -.22], [.02, -.09], [-.3, -.09]];
const NOTE = null;
const CREAM = 0xf7ead0, OAT = 0xead6b4, CORAL = 0xe0705a, TEAL = 0x3f8f8a, PLUM = 0x5b4272, GOLD = 0xf2b63c, DUSKY = 0x2f3f5c, MOSS = 0x7fa05a, BROWN = 0x6b4030;
const hoop = (b, rad, wood = 0xc98f58) => { b.add(yarn(loop(48, t => [Math.cos(t) * rad, Math.sin(t) * rad, .1]), .062, {closed: true, ply: 0}), {color: wood, kind: 'wood'}); b.add(pillow(.16, .12, .14, .03), {color: 0xd9a94f, kind: 'wood', at: [0, rad + .06, .1]}); };
const TALL = {mom: 1.15, fae: 1, sue: .98, jordan: 1, penny: 1.09};
// Framed on the head: `s` is how large, whatever the doll's own height.
function bust(g, id, {s = 1, y = 0, yaw = .16, happy = true, top} = {}) { const holder = new T.Group(); g.add(holder); const a = id === 'frog' ? createCritterModel('frog', holder) : actor(holder, id); if (id !== 'frog') for (let i = 0; i < 40; i++) a.draw(0, 0, 1.2 + i / 60, 1 / 60, {faceYaw: yaw, happy, still: true}); const k = s / (TALL[id] ?? 1); holder.scale.setScalar(k); holder.position.set(0, -(top ?? 1.4 * (TALL[id] ?? 1)) * k + y, -.6); }
const head = (id, o) => [200, 200, g => bust(g, id, {s: 1.72, ...o})];
const P = {
  // A. Sewn: cut felt with yarn edging.
  'a-talk': [860, 190, sew(b => { cloth(b, 8.3, 1.62, CREAM, {rad: .34}); edge(b, 'whip', 8.3, 1.62, .34, CORAL); })],
  'a-name': [250, 84, sew(b => { cloth(b, 2.26, .62, TEAL, {rad: .24}); edge(b, 'run', 2.26, .62, .24, CREAM, .09, .2); })],
  'a-choice': [420, 72, sew(b => { cloth(b, 3.96, .52, OAT, {rad: .22}); edge(b, 'run', 3.96, .52, .22, 0xb98a5c, .09, .18); button(b, -1.68, 0, 0xb98a5c, .11); })],
  'a-choice-on': [420, 72, sew(b => { cloth(b, 3.96, .52, GOLD, {rad: .22}); edge(b, 'whip', 3.96, .52, .22, CORAL, .09, .17); button(b, -1.68, 0, CORAL, .13); })],
  'a-prompt': [270, 64, sew(b => { cloth(b, 2.44, .44, CREAM, {rad: .21}); edge(b, 'whip', 2.44, .44, .21, TEAL, .08, .16); })],
  'a-pin': [44, 34, sew(b => plush(b, [[-.15, .12], [.15, .12], [.03, -.12], [-.03, -.12]], CREAM, {d: .04}))],
  'a-key': [44, 44, sew(b => button(b, 0, 0, CORAL, .18, CREAM, 0))],
  'a-hud': [300, 150, sew(b => { cloth(b, 2.76, 1.26, PLUM, {rad: .3}); edge(b, 'run', 2.76, 1.26, .3, 0xe9c9a0, .09, .19); })],
  'a-goal': [290, 82, sew(b => { cloth(b, 2.62, .56, CREAM, {rad: .24}); edge(b, 'whip', 2.62, .56, .24, GOLD, .09, .17); })],
  'a-battle': [560, 92, sew(b => { cloth(b, 5.3, .62, DUSKY, {rad: .3}); edge(b, 'run', 5.3, .62, .3, 0xe9c9a0, .09, .19); })],
  'a-tab': [84, 124, sew(b => { cloth(b, .74, 1.1, TEAL, {rad: .2}); })],
  'a-tab-on': [84, 124, sew(b => { cloth(b, .74, 1.1, GOLD, {rad: .2}); })],
  'a-book': [980, 600, sew(b => { cloth(b, 9.5, 5.7, PLUM, {rad: .34, d: .2, z: -.12}); edge(b, 'whip', 9.5, 5.7, .34, GOLD, .02, .24); for (const s of [-1, 1]) b.add(slab(4.5, 5.2, .12, .16, .03), {color: CREAM, at: [s * 2.29, 0, .06], ...SHORT}); for (let i = 0; i < 9; i++) b.add(yarn([[-.12, 2.2 - i * .55, .12], [0, 2.24 - i * .55, .2], [.12, 2.2 - i * .55, .12]], .035), {color: CORAL, kind: 'yarn', ...SHORT}); })],
  'a-pocket': [96, 96, sew(b => { cloth(b, .82, .82, OAT, {rad: .16, d: .06}); edge(b, 'run', .82, .82, .16, 0xb98a5c, .04, .14); })],
  // Little stuffed things any direction can use.
  leaf: [44, 44, sew(b => { plush(b, LEAF, 0x86b45c, {d: .05}); b.add(yarn([[-.17, -.13, .05], [-.06, -.045, .085], [.05, .04, .085], [.1, .08, .07]], .014), {color: 0xe6f0b8, kind: 'yarn'}); })], 'leaf-off': [44, 44, sew(b => plush(b, LEAF, 0x7d6a90, {d: .03}))], 'heart-off': [44, 44, sew(b => plush(b, HEART, 0x7d6a90, {d: .03}))],
  heart: [44, 44, sew(b => plush(b, HEART, CORAL, {d: .055}))], bolt: [44, 44, sew(b => plush(b, BOLT, GOLD, {d: .04}))], star: [44, 44, sew(b => plush(b, STAR, 0x7fb6e0, {d: .05}))], 'bolt-off': [44, 44, sew(b => plush(b, BOLT, 0x7d6a90, {d: .03}))], 'gold-off': [44, 44, sew(b => plush(b, STAR, 0x7d6a90, {d: .03}))], gold: [44, 44, sew(b => plush(b, STAR, GOLD, {d: .05}))],
  arrow: [74, 54, sew(b => plush(b, ARROW, CORAL, {d: .05}))],
  coin: [44, 44, sew(b => button(b, 0, 0, GOLD, .16, CORAL, 0))],
  yarnball: [90, 90, sew(b => { b.add(ball(.3), {color: CORAL, ...SHORT}); for (let i = 0; i < 9; i++) { const q = new T.Quaternion().setFromEuler(new T.Euler(i * .9, i * 1.7, i * .5)); b.add(yarn(loop(26, t => { const v = new T.Vector3(Math.cos(t) * .31, Math.sin(t) * .31, .05 * Math.sin(i)).applyQuaternion(q); return [v.x, v.y, v.z]; }), .034, {closed: true}), {color: i % 3 ? CORAL : 0xf0937a, kind: 'yarn', ...SHORT}); } })],
  // C. One line of yarn, and nothing else.
  'c-line': [760, 34, sew(b => b.add(yarn(Array.from({length: 26}, (_, i) => [-3.6 + i * .288, .035 * Math.sin(i * 1.1) + .02 * Math.sin(i * 2.7), 0]), .046), {color: GOLD, kind: 'yarn', hair: 900, len: .06, wide: .004}))],
  'c-knot': [50, 50, sew(b => plush(b, STAR, GOLD, {d: .05, s: .95}))],
  // Faces.
  'b-faej': [520, 560, g => bust(g, 'fae', {s: 3.5, y: .75, yaw: .3})],
  hoop: [200, 200, sew(b => hoop(b, .8))], disc: [200, 200, sew(b => b.add(slab(1.6, 1.6, .08, .799, .02), {color: OAT, ...SHORT}))],
  'f-mom': head('mom'), 'f-fae': head('fae'), 'f-maddie': head('maddie', {s: 2.5, top: .72, yaw: .3}), 'f-frog': head('frog', {s: 1.35, top: .74}), 'f-sue': head('sue'), 'f-jordan': head('jordan'),
  'b-mom': [520, 560, g => bust(g, 'mom', {s: 3.5, y: .75, yaw: .32})], 'b-fae': [520, 560, g => bust(g, 'fae', {s: 3.5, y: .75, yaw: -.32})],
};
window.names = Object.keys(P); window.make = n => { const [w, h, f, o] = P[n]; return shoot(w, h, f, o); }; window.ready = true;
