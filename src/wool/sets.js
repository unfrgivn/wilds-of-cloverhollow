import * as T from 'three';
import {Batch, Fleece, TILE, ball, between, blend, leaf, pick, pillow, plant, reseed, rnd, spin, surface, yarn} from './knit.js';
import {FUZZ, SHORT, clamp, part, ringPoints, star} from './dolls.js';
import {dress} from './frame.js';
import {mark} from '../scene/marks.js';

// Every set is laid out from the game's own area files, so collision, doors and
// prompts land exactly where the wool is.
const SCALE = {bedroom: .716 / 38, kitchen: .951 / 38};
export const spot = (area, px, py) => { const k = SCALE[area] ?? 1 / 38; return {x: (px - 885) * k, z: (py - 627) * k}; };
const TAU = Math.PI * 2, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const CREAM = 0xfff1cf, LINEN = 0xf5d7a4, CORAL = 0xc94732, GOLD = 0xf4b81e, TEAL = 0x3f8f98, WOOD = 0xa9683c, DARKWOOD = 0x7a4630;
const sum = (x, z) => .5 + .22 * Math.sin(x * .31 + 1.3 * Math.sin(z * .17)) + .18 * Math.sin(z * .43 + 1.1 * Math.sin(x * .23 + 2)) + .1 * Math.sin(x * .91 + z * .77);

function stage(name, indoor = false) {
  const scene = new T.Scene(); scene.name = name; dress(scene, {indoor}); const {wool} = scene.userData;
  return {
    scene, moving: [], update(t) { for (const m of this.moving) m(t); },
    set lamps(list) { wool.lamps = list; }, set lampTint(rgb) { wool.lampTint = rgb; }, set window(w) { wool.window = w; }, set flowers(f) { scene.userData.flowers = f; }, get flowers() { return scene.userData.flowers; },
  };
}
// Yarn dashes along a line: the running stitch that holds one felt to another.
function stitches(b, points, {gap = .3, long = .17, thick = .022, color = CREAM, y = .05, closed = false, kind = 'rug'} = {}) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z, h = 0]) => new T.Vector3(x, h + y, z)), closed), n = Math.max(2, Math.round(curve.getLength() / gap));
  for (let i = 0; i < n; i++) { const p = curve.getPointAt((i + .5) / n), d = curve.getTangentAt((i + .5) / n); b.add(ball(thick, thick, long / 2 * between(.75, 1.15), 7), {color, kind, at: [p.x, p.y, p.z], turn: [0, Math.atan2(d.x, d.z) + between(-.16, .16), 0]}); }
}
function runner(b, points, wide, colors, y = .022) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), long = curve.getLength(), rows = Math.ceil(long / .28), side = new T.Vector3(), cols = 10;
  const at = Array.from({length: rows + 1}, (_, i) => [curve.getPointAt(i / rows), curve.getTangentAt(i / rows)]);
  b.add(surface(cols, rows, (a, v, out) => {
    const i = Math.round(v * rows), [p, d] = at[i], k = a * 2 - 1, edge = 1 - Math.abs(k) ** 8; side.set(-d.z, 0, d.x);
    out.copy(p).addScaledVector(side, k * wide / 2 * (1 + .05 * Math.sin(i * .6 + k * 3))); out.y = -.03 + (y + .03) * edge;
  }, (a, v) => [a * wide / TILE, v * long / TILE]), {kind: 'rug', color: (x, _, z) => blend(colors[0], colors[1], sum(x * 2, z * 2)), hair: 190, len: .06, wide: .006, lift: .7});
  for (const s of [-1, 1]) stitches(b, at.filter((_, i) => i % 3 === 0).map(([p, d]) => [p.x - d.z * s * (wide / 2 - .16), p.z + d.x * s * (wide / 2 - .16)]), {y: y + .012});
  return Array.from({length: Math.ceil(long / .5) + 1}, (_, i) => { const p = curve.getPointAt(Math.min(1, i * .5 / long)); return {x: p.x, z: p.z, r: wide / 2 + .15}; });
}

// ---------- scenery ----------
function tree(b, x, z, tall = 3.6, leaves = [0x5f8f4e, 0x7fa552, 0x477a52], y = 0) {
  b.within({at: [x, y, z], turn: [0, rnd() * TAU, 0]}, () => {
    b.add(yarn([[0, -.1, 0], [.05, tall * .22, .04], [-.04, tall * .42, 0], [.02, tall * .6, 0]], .2, {ply: 4, twist: .9, taper: .35}), {color: DARKWOOD, kind: 'yarn', ...FUZZ, hair: 500});
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.add(ball(.13, .1, .3, 10), {color: DARKWOOD, at: [Math.sin(a) * .22, .02, Math.cos(a) * .22], turn: [0, a, 0]}); }
    const heads = [[0, .86, 0, .3], [.24, .66, .1, .23], [-.24, .68, -.05, .24], [.05, .64, -.24, .2], [-.05, .62, .24, .21], [.15, .98, -.08, .16]];
    for (const [hx, hy, hz, r] of heads) b.add(ball(r * tall, r * tall * .88, r * tall, 20), {color: (px, py) => blend(leaves[2], leaves[Math.abs(Math.round(hx * 9)) % 2], .5 + py / (r * tall) * .5), at: [hx * tall, hy * tall, hz * tall], sway: .02, hair: 260, len: .16, wide: .009, lift: 1.3, open: (_, py) => .62 + .38 * clamp(py / (r * tall) + .6, 0, 1)});
    for (let i = 0; i < 9; i++) { const [hx, hy, hz, r] = heads[i % 6], a = rnd() * TAU, u = between(-.1, .7), k = Math.sqrt(1 - u * u) * r * tall; b.add(ball(.09, undefined, undefined, 9), {color: pick([0xff9770, 0xfff1c9, 0xe95c64]), at: [hx * tall + Math.sin(a) * k, hy * tall + u * r * tall * .88, hz * tall + Math.cos(a) * k], sway: .02, hair: 900, len: .06, wide: .005}); }
  });
}
function bush(b, x, z, w = 1, y = 0, colors = [0x4f8450, 0x73994e]) {
  for (let i = 0; i < 4; i++) { const r = between(.34, .52) * w, k = (i / 3 - .5) * 1.5 * w; b.add(ball(r * 1.1, r, r, 16), {color: (_, py) => blend(colors[0], colors[1], .5 + py / r * .5), at: [x + k, y + r * .7, z + between(-.12, .12)], hair: 420, len: .13, wide: .008, lift: 1.3, open: (_, py) => clamp(.7 + py / r * .5, .2, 1)}); }
  for (let i = 0; i < 5; i++) b.add(ball(.06, undefined, undefined, 8), {color: pick([0xfff1c9, 0xe95c64, 0x9481bf]), at: [x + between(-.75, .75) * w, y + between(.4, .72) * w, z + between(.2, .42) * w]});
}
function bench(b, x, z, turn, color = 0x64b4b8) {
  b.within({at: [x, 0, z], turn: [0, turn, 0]}, () => {
    b.add(pillow(2.2, .2, .62, .1, .04), {color, kind: 'knit', at: [0, .5, 0], ...FUZZ, hair: 700}); b.add(pillow(2.2, .5, .17, .08, .03), {color, kind: 'knit', at: [0, .88, -.3], turn: [-.16, 0, 0], ...FUZZ, hair: 700});
    for (const s of [-1, 1]) { b.add(yarn([[s * .9, 0, .2], [s * .92, .45, .2]], .07, {taper: -.2}), {color: WOOD, kind: 'yarn'}); b.add(yarn([[s * .9, 0, -.24], [s * .92, .7, -.3], [s * .94, 1.08, -.36]], .07), {color: WOOD, kind: 'yarn'}); b.add(yarn([[s * 1.05, .52, -.26], [s * 1.08, .78, -.1], [s * 1.08, .76, .18], [s * 1.05, .5, .26]], .055), {color: WOOD, kind: 'yarn'}); }
    for (const s of [-.6, 0, .6]) b.add(ball(.05, .05, .025, 10), {color: GOLD, at: [s, .9, -.19]});
  });
}
function lantern(b, x, z, tall = 2.7) {
  b.add(yarn([[x, 0, z], [x + .02, tall * .5, z], [x, tall, z]], .065, {twist: .7}), {color: DARKWOOD, kind: 'yarn'}); b.add(ball(.2, .1, .2, 12), {color: DARKWOOD, at: [x, .06, z]});
  b.add(ball(.19, .23, .19, 14), {color: 0xffc862, kind: 'glow', at: [x, tall + .2, z]}); b.add(spin([[.24, 0], [.16, .1], [.01, .2]], {detail: 14}), {color: CORAL, at: [x, tall + .36, z], kind: 'knit', ...SHORT}); b.add(yarn(ringPoints(.19, [x, tall + .06, z]), .04, {closed: true}), {color: CORAL, kind: 'yarn'});
  return {x, y: tall + .2, z};
}
function windowPane(b, x, y, z, w, h, frame = CREAM, lit = 0xffb95a) {
  b.within({at: [x, y, z]}, () => {
    b.add(pillow(w, h, .1, .05, .01, .12), {color: typeof lit === 'function' ? lit : (px, py) => blend(lit, 0xff8a4a, clamp(.5 - py / h, 0, 1) * .5), kind: 'glow'});
    b.add(yarn([[-w / 2, -h / 2, .06], [w / 2, -h / 2, .06], [w / 2, h / 2, .06], [-w / 2, h / 2, .06]], .06, {closed: true, tension: .12}), {color: frame, kind: 'yarn', ...SHORT});
    b.add(yarn([[-w / 2, 0, .07], [w / 2, 0, .07]], .03), {color: frame, kind: 'yarn'}); b.add(yarn([[0, -h / 2, .07], [0, h / 2, .07]], .03), {color: frame, kind: 'yarn'});
    b.add(pillow(w + .3, .13, .26, .06, .01), {color: frame, at: [0, -h / 2 - .1, .1], ...SHORT});
  });
}
function door(b, x, z, color, w = 1.35, h = 2.35) {
  b.within({at: [x, 0, z]}, () => {
    b.add(pillow(w, h, .16, .07, .03), {color, at: [0, h / 2, 0], ...FUZZ, hair: 600}); b.add(yarn([[-w / 2 - .05, 0, .06], [-w / 2 - .06, h * .9, .06], [-w * .4, h + .07, .06], [w * .4, h + .07, .06], [w / 2 + .06, h * .9, .06], [w / 2 + .05, 0, .06]], .085, {tension: .4}), {color: CREAM, kind: 'yarn', ...SHORT});
    b.add(ball(.2, .2, .05, 16), {color: 0xffb95a, kind: 'glow', at: [0, h * .72, .09]}); b.add(yarn(ringPoints(.21).map(([px, , pz]) => [px, h * .72 + pz, .12]), .035, {closed: true}), {color: CREAM, kind: 'yarn'});
    b.add(ball(.065), {color: GOLD, at: [w * .34, h * .42, .14]}); b.add(pillow(w + .5, .09, .75, .045, .01), {color: 0xe95c64, at: [0, .045, .5], kind: 'knit', ...SHORT});
  });
}
function icon(b, kind) { // a felt badge, about .9 across
  b.add(ball(.52, .52, .07, 24), {color: CREAM, ...SHORT}); b.add(yarn(ringPoints(.5).map(([x, , y]) => [x, y, .02]), .045, {closed: true}), {color: CORAL, kind: 'yarn'});
  const z = .1;
  if (kind === 'bread') { b.add(ball(.32, .19, .09, 16), {color: 0xd98c42, at: [0, 0, z]}); for (const s of [-.14, 0, .14]) b.add(yarn([[s - .03, -.08, z + .08], [s + .04, .1, z + .08]], .022, {ply: 0}), {color: CREAM}); }
  if (kind === 'cone') { b.add(leaf(.38, .15, {cup: .1, curl: 0, blunt: .8}), {color: 0xd98c42, at: [0, .06, z], turn: [Math.PI / 2, 0, 0], kind: 'petal'}); b.add(ball(.17, .15, .1, 12), {color: 0xff9ab0, at: [0, .13, z]}); b.add(ball(.045), {color: 0xe03a3a, at: [0, .3, z + .02]}); }
  if (kind === 'apple') { b.add(ball(.23, .22, .1, 14), {color: 0xe0403a, at: [0, -.04, z]}); b.add(yarn([[0, .14, z], [.04, .3, z]], .025), {color: DARKWOOD}); b.add(ball(.1, .045, .04, 8), {color: 0x5f9a48, at: [.12, .25, z], turn: [0, 0, .5]}); }
  if (kind === 'game') { b.add(ball(.22, .1, .09, 14), {color: 0x9481bf, at: [0, -.16, z]}); b.add(yarn([[0, -.12, z + .02], [.03, .12, z + .04]], .035), {color: 0x4a4456}); b.add(ball(.1), {color: 0xe95c64, at: [.03, .18, z + .04]}); }
  if (kind === 'clover') for (let i = 0; i < 4; i++) b.add(ball(.13, .13, .05, 10), {color: 0x5f9a48, at: [Math.cos(i * TAU / 4 + .78) * .15, Math.sin(i * TAU / 4 + .78) * .15, z]});
}
// A cottage is a stuffed cushion under a hand-knitted tea cosy.
function cottage(b, {x, z, w, d, h = 3.5, wall, roof, doorAt = 0, doorColor = TEAL, sign, awning, windows = [], tall = 2.6, chimney = true}) {
  b.within({at: [x, 0, z - d / 2]}, () => {
    b.add(pillow(w, h, d, .34, .1, .7), {color: (px, py) => py < -h / 2 + .55 ? blend(wall, 0x6a4a50, .42) : wall, at: [0, h / 2, 0], ...FUZZ, hair: 210, len: .075, wide: .006, open: (_, py) => clamp(.45 + (py + h / 2) * .5, 0, 1)});
    const W = w + 1, D = d + 1.1;
    b.add(surface(40, 22, (a, v, out) => { const k = a * 2 - 1, e = Math.sqrt(Math.max(0, 1 - Math.abs(k) ** 4.5)), th = v * Math.PI; out.set(k * W / 2, Math.sin(th) ** .85 * tall * (.35 + .65 * e) * (e > .02 ? 1 : 0) - .12, Math.cos(th) * D / 2 * (.35 + .65 * e) * (e > .02 ? 1 : 0)); }, (a, v) => [a * W / TILE, v * (D / 2 + tall) * 1.5 / TILE]),
      {color: (px, py) => blend(roof, blend(roof, 0xffc060, .35), .5 + .5 * Math.sin(py * 5.5) > .72 ? .8 : .1), kind: 'knit', uv: .36, at: [0, h, 0], ...FUZZ, hair: 190, len: .12, wide: .008});
    const eave = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, c = Math.cos(a), s = Math.sin(a), p = 2 / 5; eave.push([Math.sign(c) * Math.abs(c) ** p * (W / 2 - .05), h - .1, Math.sign(s) * Math.abs(s) ** p * (D / 2 - .05)]); }
    b.add(yarn(eave, .15, {closed: true, ply: 3, step: .13}), {color: CREAM, kind: 'yarn', ...FUZZ, hair: 420});
    if (chimney) { b.add(yarn([[w * .28, h + tall * .55, -.2], [w * .28, h + tall + .55, -.2]], .27, {ply: 0, step: .12}), {color: blend(wall, 0xc94732, .5), kind: 'knit', uv: .6, ...SHORT}); b.add(yarn(ringPoints(.25, [w * .28, h + tall + .52, -.2]), .1, {closed: true}), {color: CREAM, kind: 'yarn'}); for (let i = 0; i < 4; i++) b.add(ball(.17 + i * .07, undefined, undefined, 12), {color: 0xe8ddd2, kind: 'cotton', at: [w * .28 + i * .2, h + tall + .95 + i * .42, -.2], sway: .05 + i * .03, hair: 250, len: .13, wide: .009}); }
    const front = d / 2 + .1;
    door(b, doorAt, front, doorColor);
    for (const [wx, wy, ww, wh] of windows) windowPane(b, wx, wy, front - .02, ww, wh);
    if (awning) { const [ax, aw, c] = awning, cols = Math.round(aw / .32); b.add(surface(cols * 4, 6, (a, v, out) => { out.set((a - .5) * aw, -.62 * v - (v > .95 ? .16 * Math.abs(Math.sin(a * cols * Math.PI)) : 0) - .1 * v * v, v * 1.15); }, (a, v) => [a * aw / TILE, v * 1.3 / TILE], {flip: true}), {color: px => Math.floor((px + aw / 2) / (aw / cols)) % 2 ? c : CREAM, kind: 'felt', at: [ax, 2.95, front - .05], ...FUZZ, hair: 300}); b.add(yarn([[ax - aw / 2, 2.97, front], [ax + aw / 2, 2.97, front]], .075), {color: CREAM, kind: 'yarn'}); }
    if (sign) b.within({at: [doorAt, h + .3, d / 2 + .72], turn: [-.12, 0, 0], size: 1.25}, () => icon(b, sign));
  });
}
function bunting(b, a, c, drop = .7) {
  const pts = Array.from({length: 13}, (_, i) => { const u = i / 12; return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - drop * 4 * u * (1 - u), a[2] + (c[2] - a[2]) * u]; });
  b.add(yarn(pts, .028, {step: .09}), {color: CREAM, kind: 'yarn', sway: .02});
  const face = Math.atan2(-(c[2] - a[2]), c[0] - a[0]);
  for (let i = 1; i < 12; i++) b.add(leaf(.42, .17, {cup: .05, curl: .02, blunt: 1.7, rows: 5, cols: 2}), {color: [CORAL, GOLD, TEAL, 0x9481bf, 0xff9770][i % 5], at: pts[i], turn: [Math.PI / 2, face, 0], kind: 'petal', sway: .03});
}
function hills(b, list) { for (const [x, z, r, h, c] of list) b.add(ball(r, h, r * .8, 44), {color: (_, py) => blend(c, 0x8aa868, clamp(py / h, 0, 1) * .3), kind: 'hill', uv: .3, at: [x, -h * .3, z], hair: 5, len: .42, wide: .03, open: (_, py) => .5 + .5 * clamp(py / h, 0, 1)}); }

function yarnBall(b, x, y, z, r, color) {
  b.add(ball(r * .94, undefined, undefined, 24), {color: blend(color, 0x503020, .35), at: [x, y, z]});
  for (let k = 0; k < 26; k++) { const a = k * 2.4, tilt = Math.acos(1 - 2 * ((k % 13) + .5) / 13), off = (rnd() - .5) * .9 * r; b.within({at: [x, y, z], turn: [tilt, a, 0]}, () => b.add(yarn(ringPoints(Math.sqrt(r * r - off * off) * .97, [0, off, 0], 14), r * .07, {closed: true, around: 9, step: r * .12}), {color: blend(color, CREAM, rnd() * .25), kind: 'yarn', hair: 200, len: .07, wide: .005})); }
}

// ---------- plaza ----------
const FLAT = {x0: -21.5, x1: 21.5, z0: -15.5, z1: 13};
export function lie(x, z) { // the lie of the land: level where feet go, rolling beyond
  const dx = Math.max(FLAT.x0 - x, 0, x - FLAT.x1), dn = Math.max(FLAT.z0 - z, 0), ds = Math.max(0, z - FLAT.z1), far = Math.hypot(dx, dn);
  return smooth(0, 16, far) * (3.4 + 1.6 * Math.sin(x * .16 + 1) + 1.2 * Math.sin(z * .2 + x * .07)) + smooth(0, 16, ds) * -1.2;
}
function lawn(b, [x0, x1, z0, z1], cell, height, bare, {hair = 150, near = () => true, patch = () => 0} = {}) {
  const cols = Math.round((x1 - x0) / cell), rows = Math.round((z1 - z0) / cell);
  const shade = (x, z) => { const n = sum(x, z), pool = smooth(.52, .84, sum(x * .6 + 9, z * .6 - 4)); return blend(blend(blend(0x2b6a58, 0x5f9250, smooth(.3, .85, n)), 0x23555a, pool * .8), 0x1f5560, patch(x, z)); };
  b.add(surface(cols, rows, (a, v, out) => { const x = x0 + (x1 - x0) * a, z = z1 + (z0 - z1) * v; out.set(x, height(x, z), z); }, (a, v, p) => [p.x / TILE, p.z / TILE]), {kind: 'lawn', color: (x, _, z) => shade(x, z), uv: .62});
  // Sow only where a blade could be seen.
  const area = (x1 - x0) * (z1 - z0), c = new T.Color();
  for (let n = Math.floor(area * hair); n-- > 0;) {
    const x = between(x0, x1), z = between(z0, z1); if (!near(x, z) || bare(x, z)) continue;
    const e = .3, nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), m = Math.hypot(nx, 2 * e, nz), tuft = sum(x * 3, z * 3); if (rnd() > .35 + tuft * .9) continue;
    c.copy(shade(x, z)); const k = .85 + .5 * rnd(); const warm = rnd() < .05 ? .16 : 0;
    b.h.push(x, height(x, z), z, nx / m, 2 * e / m, nz / m, c.r * k + warm * .3, c.g * k + warm * .2, c.b * k + warm * .04, rnd(), rnd(), rnd(), rnd(), between(.055, .125), .0085, 1, 1, 1, 1, 0, 0);
  }
}
function split(scene, b, cell) { // lawn hair in tiles, so distant and off-screen ones cost nothing
  const tiles = new Map(), all = b.h;
  for (let n = 0; n < all.length; n++) { const row = all.row(n), key = `${Math.floor(row[0] / cell)},${Math.floor(row[2] / cell)}`; if (!tiles.has(key)) tiles.set(key, new Fleece()); tiles.get(key).push(...row); }
  b.h = new Fleece(); b.mesh(scene, {cast: false, name: 'lawn'});
  for (const [key, tile] of tiles) { const [i, j] = key.split(',').map(Number); tile.brush(scene, new T.Sphere(new T.Vector3((i + .5) * cell, tile.row(0)[1], (j + .5) * cell), cell * .75)); }
}

export function plaza() {
  const set = stage('plaza'), {scene} = set, P = (x, y) => { const p = spot('plaza', x, y); return [p.x, p.z]; }; reseed(101);
  const MAT = {x: .2, z: .55, rx: 8.1, rz: 6.7}, inMat = (x, z, grow = 0) => ((x - MAT.x) / (MAT.rx + grow)) ** 2 + ((z - MAT.z) / (MAT.rz + grow)) ** 2 < 1;
  const cloth = new Batch(), sand = [0xd9a47c, 0xeac79c]; let trail = [];
  const lead = (pts, w) => { trail = trail.concat(runner(cloth, pts, w, sand)); };
  lead([P(327, 560), P(400, 610), P(520, 620), P(640, 640)], 2.1); lead([P(270, 1250), P(330, 980), P(470, 880), P(650, 790)], 2.6); lead([P(1500, 1250), P(1440, 960), P(1300, 850), P(1130, 760)], 2.6);
  lead([P(1690, 556), P(1540, 560), P(1360, 600), P(1170, 620)], 2.3); lead([P(480, 225), P(490, 340), P(570, 440), P(690, 520)], 2);
  lead([P(700, 355), P(705, 410), P(760, 470)], 1.7); lead([P(938, 355), P(935, 410), P(925, 450)], 1.7); lead([P(1068, 400), P(1050, 440), P(1020, 480)], 1.7); lead([P(1412, 478), P(1400, 530), P(1330, 590)], 1.8); lead([P(878, 1250), P(880, 980), P(885, 880)], 2);
  // The square itself is a quilt.
  const RINGS = [0, .3, .52, .74, 1], quilt = [0xe9b98f, 0xf2d3a8, 0xe59f84, 0xf5dfbe, 0xd98a78, 0xe8c08a];
  cloth.add(quiltTop(MAT, RINGS), {kind: 'rug', color: (x, _, z) => quiltColor(MAT, RINGS, quilt, x, z), hair: 170, len: .065, wide: .006, lift: .7});
  const oval = (k, n = 60) => Array.from({length: n}, (_, i) => [MAT.x + Math.sin(i / n * TAU) * MAT.rx * k, MAT.z + Math.cos(i / n * TAU) * MAT.rz * k]);
  for (const k of [.3, .52, .74]) stitches(cloth, oval(k), {closed: true, y: .062, gap: .27});
  RINGS.slice(0, -1).forEach((r, i) => { const n = SECTORS[i]; if (n > 1) for (let j = 0; j < n; j++) { const th = (j + i * .5) / n * TAU, q = RINGS[i + 1]; stitches(cloth, [r + .02, (r + q) / 2, q - .02].map(k => [MAT.x + Math.sin(th) * MAT.rx * k, MAT.z + Math.cos(th) * MAT.rz * k]), {y: .062, gap: .27}); } });
  cloth.add(yarn(oval(1).map(([x, z]) => [x, .05, z]), .1, {closed: true, step: .12}), {color: CREAM, kind: 'rug', hair: 420, len: .07, wide: .005});
  cloth.mesh(scene, {cast: false});

  const onTrail = (x, z, grow = 0) => trail.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + grow) ** 2);
  const bare = (x, z) => inMat(x, z, .1) || onTrail(x, z);
  const grass = new Batch(); lawn(grass, [-44, 44, -34, 34], .32, lie, bare, {hair: 190, near: (x, z) => x > -27 && x < 27 && z > -17 && z < 17}); split(scene, grass, 4.5);

  const shop = o => { const b = new Batch(); cottage(b, o); b.mesh(scene); };
  shop({x: -15.3, z: -3.35, w: 6, d: 6, h: 3.9, wall: LINEN, roof: CORAL, doorAt: .6, doorColor: TEAL, sign: 'clover', windows: [[-1.9, 1.75, 1.3, 1.3], [1.9, 1.75, 1.3, 1.3]], tall: 3.1});
  shop({x: -6.2, z: -7.75, w: 6.1, d: 5.2, wall: 0xa9c79a, roof: 0xe0842e, doorAt: 1.33, doorColor: 0xc94732, sign: 'apple', awning: [-1.35, 3, 0x5f9a48], windows: [[-1.35, 1.65, 2, 1.25]]});
  shop({x: .25, z: -7.75, w: 5, d: 5.2, h: 3.7, wall: 0xf0b3b0, roof: 0x8f79bd, doorAt: 1.15, doorColor: 0x5f94c8, sign: 'cone', awning: [-1.1, 2.3, 0xe95c64], windows: [[-1.1, 1.65, 1.6, 1.25]]});
  shop({x: 7.2, z: -6.55, w: 7, d: 6, h: 3.8, wall: 0xf3cf86, roof: 0x3f8f98, doorAt: -2.4, doorColor: 0x7a4fb0, sign: 'bread', awning: [1.2, 4, 0xf8aa27], windows: [[.3, 1.65, 1.6, 1.3], [2.3, 1.65, 1.6, 1.3]], tall: 2.9});
  shop({x: 14.2, z: -4.35, w: 6.7, d: 6, h: 3.8, wall: 0xb8a4d8, roof: 0xb84a78, doorAt: -.33, doorColor: 0xe0842e, sign: 'game', awning: [2, 2, 0x5fb3b8], windows: [[2.05, 1.65, 1.5, 1.2], [-2.3, 1.75, 1.2, 1.2]]});

  // Fountain: a knitted basin, two bowls and a gold frog, pouring blue yarn.
  const f = new Batch(), [fx, fz] = P(885, 575), blue = 0x5fb6c4;
  f.within({at: [fx, 0, fz]}, () => {
    f.add(yarn(ringPoints(2.1, [0, .3, 0], 28, .62), .3, {closed: true, ply: 0, around: 18, step: .1}), {color: (x, y) => y > .42 ? CREAM : 0xe8c9a8, kind: 'knit', uv: .7, ...FUZZ, hair: 420}); f.add(yarn(ringPoints(2.15, [0, .57, 0], 28, .62), .09, {closed: true}), {color: CORAL, kind: 'yarn', ...SHORT});
    f.add(surface(48, 10, (a, v, out) => out.set(Math.sin(a * TAU) * 2 * v, .42, Math.cos(a * TAU) * 1.2 * v), (a, v) => [a * 6, v * 3], {flip: true}), {color: blue, kind: 'water'});
    f.add(spin([[.55, .3], [.34, .5], [.24, .9], [.26, 1.35], [.95, 1.62], [1.05, 1.76], [.95, 1.78], [.7, 1.7]], {detail: 28}), {color: 0xf0dcc0, ...FUZZ, hair: 500}); f.add(yarn(ringPoints(1.03, [0, 1.78, 0], 18), .07, {closed: true}), {color: GOLD, kind: 'yarn', ...SHORT}); f.add(ball(.93, .06, .93, 24), {color: blue, at: [0, 1.74, 0], kind: 'water'});
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + between(-.08, .08), s = Math.sin(a), c = Math.cos(a) * .72, w = between(-.09, .09); f.add(yarn([[s * .98, 1.8, c * 1.3], [s * 1.2, 1.7, c * 1.55], [s * 1.36 + w, 1.2, c * 1.62], [s * 1.38 - w, .8, c * 1.62], [s * 1.42, .44, c * 1.6]], .021, {ply: 2, taper: -.5}), {color: blend(blue, 0xffffff, i % 2 * .3), kind: 'water'}); f.add(ball(.14, .05, .14, 9), {color: 0xe6f6f4, kind: 'cotton', at: [s * 1.42, .46, c * 1.6], hair: 900, len: .06}); }
    f.within({at: [0, 1.95, 0], size: .62}, () => { f.add(ball(.42, .36, .4, 18), {color: GOLD, at: [0, .1, 0], ...FUZZ}); for (const s of [-1, 1]) { f.add(ball(.13), {color: GOLD, at: [s * .18, .45, .12]}); f.add(ball(.045), {color: 0x3a2418, at: [s * .18, .47, .235]}); f.add(ball(.14, .1, .2), {color: GOLD, at: [s * .3, -.12, .16]}); } for (let i = 0; i < 6; i++) f.add(yarn([[Math.sin(i) * .16, .5, Math.cos(i) * .16], [Math.sin(i) * .2, .74, Math.cos(i) * .2]], .035, {taper: .5}), {color: 0xffe08a}); f.add(yarn([[0, .22, .4], [0, .7, .9], [0, .1, 1.35], [0, -.35, 1.45]], .05), {color: blue, kind: 'water'}); });
  }); f.mesh(scene);

  const props = new Batch(), COLORS = [0x64b4b8, 0xe98a6a, 0xb79ade, 0xf0b13f, 0x8fbf7a, 0xe98a9a];
  [[885, 439, 0], [885, 711, Math.PI], [765, 507, .85], [1005, 507, -.85], [765, 643, Math.PI - .85], [1005, 643, Math.PI + .85]].forEach(([x, y, turn], i) => { const [a, c] = P(x, y); bench(props, a, c, turn, COLORS[i]); });
  const arches = [[691, 490, [-66, -7], [66, -65]], [1075, 492, [-70, -67], [69, -7]], [632, 822, [-62, -125], [61, -7]], [1155, 825, [-64, -7], [64, -125]]];
  arches.forEach(([x, y, l, r], k) => {
    const a = P(x + l[0], y + l[1]), c = P(x + r[0], y + r[1]), at = u => { const th = Math.PI * u; return [a[0] + (c[0] - a[0]) * (.5 - .5 * Math.cos(th)), 1.3 * Math.min(1, u * 6, (1 - u) * 6) + 1.7 * Math.sin(th), a[1] + (c[1] - a[1]) * (.5 - .5 * Math.cos(th))]; };
    { const b = props;
      b.add(yarn(Array.from({length: 17}, (_, i) => at(i / 16)), .12, {ply: 3}), {color: 0x5d8c54, kind: 'yarn', ...FUZZ, hair: 600});
      for (let i = 1; i < 26; i++) { const [px, py, pz] = at(i / 26), s = between(.1, .19); b.add(ball(s, s * .85, s, 9), {color: [0xe95c64, 0xfff1c9, 0xf8aa27, 0x9481bf, 0xff9770][(i + k) % 5], at: [px + between(-.1, .1), py + between(-.08, .1), pz + between(-.1, .14)], hair: 700, len: .07, wide: .005}); }
    }
  });
  const lamps = [[600, 560], [1190, 560], [235, 900], [1240, 930], [860, 380], [1330, 510]].map(([x, y]) => { const [a, c] = P(x, y); return lantern(props, a, c); });
  bunting(props, [lamps[4].x, 2.7, lamps[4].z], [lamps[0].x, 2.7, lamps[0].z]); bunting(props, [lamps[4].x, 2.7, lamps[4].z], [lamps[1].x, 2.7, lamps[1].z]);
  { const [x, z] = P(396, 763); ((b) => b.within({at: [x, 0, z], turn: [0, .45, 0]}, () => { for (const s of [-1, 1]) b.add(yarn([[s * 1.6, 0, 0], [s * 1.6, 2.2, 0]], .11), {color: WOOD, kind: 'yarn'}); b.add(pillow(3.3, 1.45, .2, .1, .03), {color: 0xc78a58, at: [0, 1.4, 0], ...SHORT}); b.add(spin([[.02, .5], [.5, .25], [2.05, 0], [1.9, -.05]], {detail: 24, oval: .28}), {color: CORAL, kind: 'knit', at: [0, 2.15, 0], ...FUZZ, hair: 400}); [[-1.1, 1.6, 0xfff1cf], [-.35, 1.25, 0xf2b8b0], [.4, 1.62, 0xbfe0d8], [1.1, 1.3, 0xf7df9a]].forEach(([px, py, c], i) => { b.add(pillow(.58, .66, .05, .02, .01), {color: c, at: [px, py, .14], turn: [0, 0, (i % 2 - .5) * .16]}); b.add(ball(.05), {color: CORAL, at: [px, py + .28, .19]}); }); }))(props); }
  for (const [x, y, s] of [[680, 985, 1], [1085, 985, -1]]) { const [a, c] = P(x, y); props.within({at: [a, 0, c], turn: [0, -s * .16, 0]}, () => { props.add(pillow(4.3, .55, 1.25, .2, .03), {color: 0xd98a5a, kind: 'knit', uv: .7, at: [0, .28, 0], ...FUZZ, hair: 420}); props.add(yarn([[-2.05, .55, -.5], [2.05, .55, -.5], [2.05, .55, .5], [-2.05, .55, .5]], .09, {closed: true, tension: .15}), {color: CREAM, kind: 'yarn'}); for (let i = 0; i < 11; i++) props.add(ball(.3, .17, .36, 12), {color: [0x4f8450, 0x73994e, 0x3f7250][i % 3], at: [-1.75 + i * .35, .58, (i % 2 - .5) * .3], hair: 500, len: .09, wide: .007}); }); }
  for (const [x, y, w] of [[500, 1035, 1.6], [1265, 1035, 1.6], [845, 1068, .8], [915, 1068, .8], [1690, 710, .9], [165, 720, 1], [1590, 330, 1.3], [350, 640, .8]]) { const [a, c] = P(x, y); bush(props, a, c, w); }
  // Shop counters are the windows under the awnings.
  mark(scene, 'grocery', -7.55, 2.45, -4.6); mark(scene, 'ice-cream', -.85, 2.45, -4.6); mark(scene, 'bakery', 8.4, 2.45, -3); mark(scene, 'fountain', fx, 2.6, fz);
  { const [x, z] = P(396, 763); mark(scene, 'notice_board', x, 2.5, z); }
  props.mesh(scene);
  const woods = [[165, 860, 4.2], [1578, 340, 3.4], [1885, 880, 3.8]].map(([x, y, h]) => [...P(x, y), h]).concat([[-10.6, -12.5, 4.6], [-22.5, -9, 5], [21.5, -9, 4.6], [3.4, -14.5, 5], [-24, 3, 4.4], [24, 3, 4.6], [11.5, -14.8, 4.8], [-17, -15.5, 5], [24.5, 10, 4], [-25, 11, 4.2]]);
  woods.forEach(([x, z, h], i) => { const b = new Batch(); tree(b, x, z, h, [[0x5f8f4e, 0x86a552, 0x3f7250], [0xe08a4a, 0xf0b050, 0xb85a3a], [0x4f8a7a, 0x6fa88a, 0x356a68]][i % 3], lie(x, z)); b.mesh(scene); });
  const far = new Batch(); hills(far, [[-30, -46, 22, 15, 0x2f6a66], [4, -58, 30, 19, 0x24565e], [36, -48, 24, 15, 0x2c625f], [-62, -40, 26, 17, 0x1f4c58], [66, -36, 26, 16, 0x1f4c58], [-58, 4, 20, 9, 0x2f6a66], [60, 8, 20, 9, 0x2f6a66]]); far.mesh(scene, {cast: false});

  const beds = [], solid = [[-19, -10.6, -16, -3], [-9.8, -2.6, -14, -7], [-2.9, 3.3, -14, -7], [3.2, 11.2, -13, -6], [10.4, 18, -11, -3.8]];
  const clear = (x, z) => !inMat(x, z, .35) && !onTrail(x, z, .25) && !solid.some(([a, c, e, g]) => x > a && x < c && z > e && z < g);
  for (let i = 0; i < 1500 && beds.length < 760; i++) { const cx = between(-21, 21), cz = between(-11, 13); if (!clear(cx, cz) || sum(cx * 2 + 5, cz * 2) < .42) continue; const n = 2 + Math.floor(rnd() * 5), open = rnd() < .42; for (let k = 0; k < n; k++) { const x = cx + between(-.6, .6), z = cz + between(-.6, .6); if (clear(x, z)) beds.push({x, z, y: lie(x, z), open, size: between(.6, 1.15)}); } }
  for (const [x, y, s] of [[680, 985, 1], [1085, 985, -1]]) { const [a, c] = P(x, y); for (let i = 0; i < 34; i++) { const u = between(-1.9, 1.9); beds.push({x: a + u, z: c + u * s * .16 + between(-.4, .4), y: .6, open: true, size: between(.7, 1.1)}); } }
  { const [x, z] = P(1440, 742); for (let i = 0; i < 60; i++) beds.push({x: x + between(-2.4, 2.4), z: z + between(-1.2, 1.2), y: 0, open: i % 3 > 0, size: between(.8, 1.3)}); }
  set.flowers = plant(scene, beds); set.lamps = lamps.map(p => [p.x, p.y, p.z, 2.6]); set.lampTint = [2.3, 1.05, .34];
  return set;
}
const INKY = 0x2b1a1c, SECTORS = [1, 8, 12, 16];
function quiltTop(MAT, RINGS) {
  return surface(144, 30, (a, v, out) => { const k = Math.sqrt(v), th = a * TAU; out.set(MAT.x + Math.sin(th) * MAT.rx * k, v > .97 ? -.02 : .045 - .014 * RINGS.reduce((m, r) => Math.max(m, Math.exp(-(((k - r) * 26) ** 2))), 0), MAT.z + Math.cos(th) * MAT.rz * k); }, (a, v, p) => [p.x / TILE, p.z / TILE], {flip: true});
}
function quiltColor(MAT, RINGS, quilt, x, z) {
  const u = (x - MAT.x) / MAT.rx, w = (z - MAT.z) / MAT.rz, k = Math.min(.999, Math.hypot(u, w)), i = RINGS.findIndex((r, n) => k < RINGS[n + 1]), n = SECTORS[i], j = Math.floor(((Math.atan2(u, w) / TAU + 1) % 1) * n - i * .5 + n) % n;
  return quilt[(i * 2 + j * (i === 3 ? 5 : 1)) % quilt.length];
}

// ---------- rooms ----------
function room(area, corners, {height = 4.3, wall, dado, floor, trim = CREAM, doors = {}}) {
  const set = stage(area, true), {scene} = set, [bl, br, fr, fl] = corners.map(([x, y]) => spot(area, x, y)), back = Math.min(bl.z, br.z) - .55, front = fr.z + .7; reseed(area.length * 13);
  bl.z = br.z = back; fl.z = fr.z = front; bl.x -= .3; br.x += .3; fl.x -= .3; fr.x += .3;
  const base = new Batch(), wide = fr.x - fl.x, deep = front - back;
  const ground = (a, v) => { const l = bl.x + (fl.x - bl.x) * v, r = br.x + (fr.x - br.x) * v; return [l + (r - l) * a, back + deep * v]; };
  base.add(surface(Math.round(wide / .16), Math.round(deep / .16), (a, v, out) => { const [x, z] = ground(a, 1 - v); out.set(x, 0, z); }, (a, v, p) => [p.x / TILE, p.z / TILE]), {kind: 'rug', color: (x, _, z) => floor(x, z), hair: 200, len: .05, wide: .005, lift: .6});
  base.add(yarn([[fl.x, -.05, front], [fr.x, -.05, front]], .17), {color: trim, kind: 'yarn', ...FUZZ, hair: 500});
  base.add(surface(40, 40, (a, v, out) => { const r = v * 46, th = a * TAU; out.set((fl.x + fr.x) / 2 + Math.sin(th) * r, -1.1 - .5 * Math.sin(r * .3 + th * 3), back + deep / 2 + Math.cos(th) * r); }, (a, v, p) => [p.x / TILE, p.z / TILE], {flip: true}), {kind: 'hill', uv: .5, color: 0x24565e});
  base.mesh(scene, {cast: false});
  // A side wall with a door is cut round it: `door` says where along the wall.
  const wallAt = (a, c, cast, door) => { const long = Math.hypot(c.x - a.x, c.z - a.z), b = new Batch(); b.within({at: [(a.x + c.x) / 2, 0, (a.z + c.z) / 2], turn: [0, Math.atan2(-(c.z - a.z), c.x - a.x), 0]}, () => {
    const mid = door ? ((door.z - a.z) / (c.z - a.z) - .5) * long : 0, lo = door ? mid - door.w / 2 : 0, hi = door ? mid + door.w / 2 : 0, end = long / 2 + .15;
    const slab = (x0, x1, y0, y1) => b.add(pillow(x1 - x0, y1 - y0, .36, .16, 0, .35), {color: (x, y) => y + (y0 + y1) / 2 < 1.15 ? dado : typeof wall === 'function' ? wall(x + (x0 + x1) / 2, y) : wall, at: [(x0 + x1) / 2, (y0 + y1) / 2, -.18], ...FUZZ, hair: 220, len: .06, open: (x, y) => clamp(.55 + (y + (y0 + y1) / 2) * .35, 0, 1) * clamp(.5 + (long / 2 - Math.abs(x + (x0 + x1) / 2)) * .5, .5, 1)});
    for (const [x0, x1] of door ? [[-end, lo], [hi, end]] : [[-end, end]]) slab(x0, x1, 0, height);
    if (door) { slab(lo - .1, hi + .1, door.h, height); doorway(b, mid, door); }
    for (const [x0, x1] of door ? [[-long / 2, lo - .1], [hi + .1, long / 2]] : [[-long / 2, long / 2]]) { b.add(yarn([[x0, 1.16, .04], [x1, 1.16, .04]], .06), {color: trim, kind: 'yarn', ...SHORT}); b.add(yarn([[x0, .06, .05], [x1, .06, .05]], .09), {color: trim, kind: 'yarn', ...SHORT}); }
    b.add(yarn([[-long / 2 - .1, height, -.15], [long / 2 + .1, height, -.15]], .13), {color: trim, kind: 'yarn', ...FUZZ, hair: 500});
  }); b.mesh(scene, {cast}); };
  // Its jamb mark is on the wall's face at the end nearer the back, where the sign hangs.
  const hinge = (a, c, door) => { const t = (door.z - door.w / 2 - a.z) / (c.z - a.z); mark(scene, `jamb:${door.id}`, a.x + (c.x - a.x) * t, door.h + .38, door.z - door.w / 2); };
  wallAt(bl, br, false); wallAt(fl, bl, false, doors.left); wallAt(br, fr, false, doors.right);
  if (doors.left) hinge(fl, bl, doors.left); if (doors.right) hinge(br, fr, doors.right);
  set.box = {left: fl.x, right: fr.x, back, front, center: (fl.x + fr.x) / 2};
  return set;
}
// A door set in the wall's own plane (z = 0 is its face): frame, then a shut leaf,
// or a stair climbing away through the opening.
function doorway(b, x, {w, h, stairs}) {
  b.add(yarn([[x - w / 2, 0, .03], [x - w / 2 - .01, h * .9, .03], [x - w * .4, h, .03], [x + w * .4, h, .03], [x + w / 2 + .01, h * .9, .03], [x + w / 2, 0, .03]], .11, {tension: .3}), {color: WOOD, kind: 'yarn', ...SHORT});
  if (stairs) {
    b.add(pillow(w + 2.4, h + .1, .1, .03, 0), {color: 0x35262c, at: [x, h / 2, -1.3], ...SHORT});
    for (const s of [-1, 1]) b.add(pillow(.1, h + .1, 1.3, .03, 0), {color: 0x35262c, at: [x + s * (w / 2 + .06), h / 2, -.68], ...SHORT});
    for (let i = 0; i < 5; i++) b.add(pillow(w - .2, .2, .26, .05), {color: blend(0xe0b078, 0x5a3c3c, i / 5), at: [x, .1 + i * .28, -.08 - i * .19], ...SHORT});
  } else {
    b.add(pillow(w - .06, h - .04, .1, .04, .01), {color: CORAL, at: [x, h / 2, -.07], ...FUZZ, hair: 600});
    b.add(ball(.24, .24, .05, 16), {color: 0xffb95a, kind: 'glow', at: [x, h * .72, -.02]}); b.add(yarn(ringPoints(.25).map(([px, , pz]) => [x + px, h * .72 + pz, 0]), .04, {closed: true}), {color: CREAM, kind: 'yarn'});
    b.add(ball(.08), {color: GOLD, at: [x + w * .34, h * .42, .03]});
  }
  b.add(pillow(w + .2, .05, .4, .02, .01), {color: 0xe95c64, at: [x, .04, .24], kind: 'knit', ...SHORT});
}
function skyWindow(b, set, x, y, w, h) { // the panes are the outdoors: dawn at the bottom, teal above
  windowPane(b, x, y, set.box.back + .02, w, h, CREAM, (px, py) => py < h * (-.22 + .1 * Math.sin(px * 2.6)) ? 0x3f7a5c : blend(0xffa860, 0x3f93a0, clamp((py / h + .2) * 1.7, 0, 1)));
  const z = set.box.back + .32; b.add(yarn([[x - w / 2 - .45, y + h / 2 + .28, z], [x + w / 2 + .45, y + h / 2 + .28, z]], .045), {color: WOOD, kind: 'yarn'});
  set.window = {x, y, w: w / 2, h: h / 2, z: set.box.back};
}
function curtain(b, x, y, h, z, color, s) { b.add(surface(18, 12, (a, v, out) => { const k = a * 2 - 1, pinch = 1 - .45 * Math.exp(-(((v - .62) * 4) ** 2)); out.set(k * .4 * pinch + s * .1 * (1 - pinch), -v * h, .07 * Math.sin(a * 22)); }, (a, v) => [a * 1.2 / TILE, v * h / TILE], {flip: true}), {color, at: [x, y, z], ...FUZZ, hair: 420, sway: (_, py) => -py * .008}); b.add(yarn(ringPoints(.24, [x + s * .04, y - h * .62, z], 10, .5), .035, {closed: true}), {color: GOLD, kind: 'yarn'}); }

export function bedroom() {
  const area = 'bedroom', set = room(area, [[210, 290], [768, 280], [943, 622], [102, 622]], {wall: (x, y) => Math.floor((x + 40) / .55) % 2 ? 0x9a86c4 : 0xa794d0, dado: 0xf0dcc0, floor: (x, z) => Math.abs(x / .62 - Math.round(x / .62)) < .06 ? 0x7a5240 : blend(0x9c7052, 0xae8260, (Math.abs(Math.floor(x / .62 + .5)) * 7 % 5) / 5)});
  const {scene, box} = set, b = new Batch(), at = (x, y) => { const p = spot(area, x, y); return [p.x, 0, p.z]; };
  const wall = new Batch(), [wx] = at(676, 0); skyWindow(wall, set, wx, 2.55, 1.7, 1.6); curtain(wall, wx - 1.1, 3.7, 2.4, box.back + .34, 0xe98a6a, -1); curtain(wall, wx + 1.1, 3.7, 2.4, box.back + .34, 0xe98a6a, 1);
  door(wall, at(525, 0)[0], box.back + .06, TEAL, 1.3, 2.45); wall.mesh(scene, {cast: false}); // the sun is outside these
  b.within({at: at(303, 331), size: [.94, 1, 1]}, () => { // bed, headboard to the left
    b.add(pillow(4.9, .5, 1.75, .14, 0), {color: WOOD, at: [0, .36, 0], ...SHORT}); b.add(pillow(4.75, .34, 1.7, .16, .05), {color: 0x9cc4cc, at: [0, .68, 0], ...FUZZ}); b.add(pillow(.24, 1.8, 1.95, .12, .03), {color: WOOD, at: [-2.4, .9, 0], ...SHORT}); b.add(pillow(.22, 1.1, 1.9, .1, .02), {color: WOOD, at: [2.42, .55, 0], ...SHORT});
    b.add(pillow(.85, .3, 1.25, .15, .06), {color: 0xfff6e2, at: [-1.75, .96, 0], turn: [0, 0, .16], ...FUZZ});
    b.add(pillow(3.2, .3, 1.86, .15, .05, .16), {color: (x, y, z) => [0xe95c64, 0xf8c23a, 0x64b4b8, 0xb79ade, 0xfff1cf, 0x8fbf7a][Math.abs(Math.floor((x + 5) / .46) * 2 + Math.floor((z + 5) / .46) * 3) % 6], kind: 'knit', at: [.72, .8, 0], ...FUZZ, hair: 700});
    b.add(pillow(.42, .07, .34, .03), {color: CORAL, at: [-1.05, 1.08, .45], turn: [0, .4, 0]}); b.add(ball(.05, .02, .05), {color: GOLD, at: [-1.05, 1.13, .45]});
  });
  b.within({at: at(190, 520)}, () => { b.add(pillow(1.6, .16, 3.3, .07, .01), {color: WOOD, at: [0, 1.05, 0], ...SHORT}); for (const [x, z] of [[-.65, -1.45], [.65, -1.45], [-.65, 1.45], [.65, 1.45]]) b.add(yarn([[x, 0, z], [x, 1, z]], .09), {color: DARKWOOD, kind: 'yarn'}); b.add(pillow(.7, .04, .95, .02), {color: CREAM, at: [.1, 1.15, .2], turn: [0, .2, 0]}); [CORAL, TEAL, GOLD].forEach((c, i) => b.add(yarn([[.1 + i * .11, 1.19, 0], [.25 + i * .11, 1.19, .4]], .022, {ply: 0}), {color: c})); b.add(yarn(ringPoints(.13, [-.3, 1.28, -1], 10), .06, {closed: true}), {color: 0x64b4b8, kind: 'yarn'}); [0xe95c64, 0xf8aa27, 0x8fbf7a].forEach((c, i) => b.add(yarn([[-.3, 1.2, -1], [-.34 + i * .07, 1.7, -1.04 + i * .07]], .02, {ply: 0}), {color: c})); });
  b.within({at: at(283, 556)}, () => { b.add(ball(.42, .13, .4, 16), {color: 0xe98a9a, at: [0, .6, 0], kind: 'knit', ...FUZZ}); for (const [x, z] of [[-.25, -.22], [.25, -.22], [-.25, .22], [.25, .22]]) b.add(yarn([[x * 1.2, 0, z * 1.2], [x, .55, z]], .055), {color: WOOD, kind: 'yarn'}); });
  b.within({at: at(868, 405)}, () => { // shelf of storybooks against the right wall
    b.add(pillow(1, 3, 3.5, .1, .02), {color: WOOD, at: [.65, 1.5, 0], turn: [0, -.42, 0], ...SHORT}); for (let r = 0; r < 3; r++) b.within({at: [.65, .35 + r * .92, 0], turn: [0, -.42, 0]}, () => { b.add(pillow(1.02, .1, 3.3, .04), {color: DARKWOOD, at: [-.04, -.04, 0]}); for (let i = 0; i < 11; i++) { const h = between(.45, .68); if (i % 5 !== 4) b.add(pillow(.42, h, .2, .05, .02), {color: pick([0xe95c64, 0xf8aa27, 0x64b4b8, 0x9481bf, 0x8fbf7a, CREAM]), at: [-.38, h / 2, -1.4 + i * .28], turn: [between(-.06, .06), 0, 0], ...SHORT}); else b.add(ball(.15), {color: pick(PALE), at: [-.4, .15, -1.4 + i * .28], ...FUZZ}); } });
  });
  b.within({at: at(884, 598)}, () => { b.add(yarn(ringPoints(.75, [0, .16, 0], 18, .7), .19, {closed: true}), {color: 0x5f94c8, kind: 'yarn', ...FUZZ, hair: 900}); b.add(ball(.68, .1, .48, 18), {color: 0xf7dcc0, at: [0, .1, 0], hair: 1500, len: .09, wide: .004}); b.add(ball(.12), {color: CORAL, at: [.95, .12, .35], ...FUZZ}); });
  const tag = (id, x, y, high, dx = 0) => { const [px, , pz] = at(x, y); mark(scene, id, px + dx, high, pz); };
  mark(scene, 'window', wx, 2.7, box.back + .2); tag('pillow_journal', 303, 355, 1.3, -.98); tag('desk', 190, 520, 1.35); tag('cat_bed', 884, 598, .5); tag('shelf', 868, 405, 2.7, .15);
  b.mesh(scene);
  const rug = new Batch(), [rx, , rz] = at(560, 505); rug.add(surface(72, 14, (a, v, out) => out.set(rx + Math.sin(a * TAU) * 2.5 * v, v > .96 ? .01 : .035, rz + Math.cos(a * TAU) * 1.25 * v), (a, v, p) => [p.x / TILE, p.z / TILE], {flip: true}), {kind: 'rug', color: (x, _, z) => [0xf5dfbe, 0xe98a6a, 0xf5dfbe, 0x64b4b8, 0xf8c23a, 0xf5dfbe][Math.floor(Math.hypot((x - rx) / 2.5, (z - rz) / 1.25) * 5.99)], hair: 700, len: .045, wide: .0045}); rug.add(yarn(ringPoints(2.5, [rx, .04, rz], 26, .5), .07, {closed: true}), {color: CORAL, kind: 'rug', ...FUZZ}); rug.mesh(scene, {cast: false});
  const hung = new Batch(), hoop = (px, py, r, color, art) => hung.within({at: [px, py, box.back + .06]}, () => { hung.add(ball(r, r, .03, 22), {color, ...SHORT}); hung.add(yarn(ringPoints(r).map(([a, , c]) => [a, c, .03]), .05, {closed: true}), {color: WOOD, kind: 'yarn'}); art(r); });
  hoop(box.right - 1.35, 2.9, .5, CREAM, () => { for (let i = 0; i < 4; i++) hung.add(ball(.13, .13, .05, 10), {color: 0x5f9a48, at: [Math.cos(i * TAU / 4 + .78) * .15, Math.sin(i * TAU / 4 + .78) * .15 + .04, .06]}); hung.add(yarn([[0, 0, .07], [.05, -.3, .07]], .025), {color: 0x4f7a4c, kind: 'yarn'}); });
  hoop(box.right - 2.25, 2.25, .36, 0xf2b8b0, () => star(hung, {at: [0, 0, .06], turn: [1.57, 0, 0]}, .17));
  hung.within({at: [box.right - .85, 0, box.back + .75]}, () => { hung.add(pillow(1.3, .75, .85, .12, .03), {color: 0x64b4b8, at: [0, .4, 0], ...FUZZ}); hung.add(yarn([[-.65, .8, .42], [.65, .8, .42]], .05), {color: CREAM, kind: 'yarn'}); hung.add(ball(.3, .34, .28, 16), {color: 0xd98c5a, at: [-.2, 1.08, 0], ...FUZZ}); hung.add(ball(.25, .23, .22, 16), {color: 0xd98c5a, at: [-.2, 1.5, .05], ...FUZZ}); for (const s of [-1, 1]) { hung.add(ball(.09), {color: 0xd98c5a, at: [-.2 + s * .19, 1.68, .02], ...FUZZ}); hung.add(ball(.028), {color: INKY, at: [-.2 + s * .08, 1.53, .26]}); } hung.add(ball(.09, .07, .06), {color: CREAM, at: [-.2, 1.44, .25]}); hung.add(ball(.2), {color: 0xe95c64, at: [.38, .98, .05], ...FUZZ}); });
  hung.mesh(scene, {cast: false});
  // A string of lights and a felt mobile.
  const glow = new Batch(), y = 3.75, lampSpots = []; const sag = i => y - .3 * Math.sin(i / 8 * Math.PI); glow.add(yarn(Array.from({length: 9}, (_, i) => [box.left + 2.4 + i * .52, sag(i), box.back + .2]), .032), {color: CREAM, kind: 'yarn'}); for (let i = 0; i < 8; i++) glow.add(ball(.075, .1, .075, 9), {color: [0xffc862, 0xff9a70, 0xffe0a0][i % 3], kind: 'glow', at: [box.left + 2.66 + i * .52, sag(i + .5) - .085, box.back + .2]}); lampSpots.push([box.left + 4.3, 3.3, box.back + .8, 2.6]);
  glow.mesh(scene, {cast: false}); set.lamps = lampSpots; set.lampTint = [1.3, .7, .3];
  const mobile = part(scene, [box.right - 3.6, 4.4, -3.4], m => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.add(yarn([[0, 0, 0], [Math.sin(a) * .5, -.35 - i * .08, Math.cos(a) * .5]], .01, {ply: 0}), {color: CREAM}); star(m, {at: [Math.sin(a) * .5, -.45 - i * .08, Math.cos(a) * .5], turn: [1.4, a, 0]}, .13, [GOLD, 0xe98a9a, 0x64b4b8][i % 3]); } }); set.moving.push(t => { mobile.rotation.y = t * .25; });
  return set;
}
const PALE = [0xf2b8b0, 0xbfe0d8, 0xf7df9a, 0xd8c8f0];

export function kitchen() {
  const area = 'kitchen', doorZ = y => spot(area, 0, y).z, set = room(area, [[405, 300], [975, 300], [1072, 700], [405, 700]], {doors: {left: {id: 'stairs-up', z: doorZ(625), w: 2, h: 2.65, stairs: true}, right: {id: 'front-door', z: doorZ(555), w: 2, h: 2.7}}, wall: (x, y) => Math.floor((x + 40) / .5) % 2 ? 0xf3cf86 : 0xf6d999, dado: 0x7fb0a0, floor: (x, z) => (Math.floor(x / .95) + Math.floor(z / .95)) % 2 ? 0xf0d9b4 : 0xd98a6a});
  const {scene, box} = set, b = new Batch(), at = (x, y) => { const p = spot(area, x, y); return [p.x, 0, p.z]; }, bz = box.back;
  const wall = new Batch(), [wx] = at(735, 0); skyWindow(wall, set, wx, 2.75, 2, 1.45); curtain(wall, wx - 1.3, 3.75, 1.5, bz + .34, 0xe95c64, -1); curtain(wall, wx + 1.3, 3.75, 1.5, bz + .34, 0xe95c64, 1); wall.mesh(scene, {cast: false});
  b.within({at: [at(600, 0)[0], 0, bz + .5]}, () => { b.add(pillow(1.35, 2.7, .95, .28, .05), {color: 0x7fc4c8, at: [0, 1.38, 0], ...FUZZ, hair: 700}); b.add(yarn([[-.62, 1.75, .5], [.62, 1.75, .5]], .03), {color: CREAM, kind: 'yarn'}); for (const [y, h] of [[1.25, .5], [2.15, .3]]) b.add(yarn([[.45, y - h / 2, .52], [.45, y + h / 2, .52]], .04), {color: GOLD, kind: 'yarn'}); star(b, {at: [-.25, 2.2, .53], turn: [1.57, 0, 0]}, .12); b.add(pillow(.4, .45, .04, .02), {color: CREAM, at: [-.2, 1.35, .52], turn: [0, 0, .1]}); });
  b.within({at: [at(838, 0)[0], 0, bz + .55]}, () => { b.add(pillow(3.6, 1.15, 1, .12, .03), {color: 0xc78a58, at: [0, .58, 0], ...SHORT}); b.add(pillow(3.75, .14, 1.12, .06, .01), {color: CREAM, at: [0, 1.2, 0], ...SHORT}); for (const x of [-1.2, -.1]) { b.add(yarn([[x - .42, .3, .53], [x + .42, .3, .53], [x + .42, .95, .53], [x - .42, .95, .53]], .025, {closed: true, tension: .1}), {color: CREAM, kind: 'yarn'}); b.add(ball(.05), {color: GOLD, at: [x + .28, .65, .55]}); } b.add(pillow(1.05, .8, .08, .06), {color: 0xffa04a, kind: 'glow', at: [1.15, .6, .5]}); b.add(yarn([[.65, .22, .55], [1.65, .22, .55], [1.65, 1, .55], [.65, 1, .55]], .05, {closed: true, tension: .1}), {color: 0x4a4456, kind: 'yarn'}); b.add(ball(.34, .24, .34, 16), {color: CORAL, at: [1.15, 1.5, .05], ...FUZZ}); b.add(ball(.35, .07, .35, 14), {color: 0xe0705a, at: [1.15, 1.68, .05]}); b.add(ball(.055), {color: GOLD, at: [1.15, 1.78, .05]}); for (let i = 0; i < 3; i++) b.add(ball(.1 + i * .05), {color: 0xf0e8dc, kind: 'cotton', at: [1.2 + i * .1, 2 + i * .27, .05], sway: .04 + .03 * i, hair: 500, len: .1}); });
  const [ix, , iz] = at(499, 428); b.within({at: [ix, 0, iz]}, () => { b.add(pillow(3.3, 1.02, 3.3, .14, .03), {color: 0x5f94a8, at: [0, .52, 0], ...SHORT}); b.add(pillow(3.7, .17, 3.7, .08, .01), {color: WOOD, at: [0, 1.1, 0], ...SHORT}); b.add(ball(.55, .12, .55, 18), {color: 0x64b4b8, at: [.6, 1.24, .6], ...SHORT}); [[0, 0, 0xe0403a], [.25, .1, 0xf8aa27], [-.22, .12, 0x8fbf7a], [.05, -.24, 0xe0403a]].forEach(([x, z, c]) => b.add(ball(.17), {color: c, at: [.6 + x, 1.42, .6 + z], ...SHORT})); b.add(pillow(.95, .06, .6, .03), {color: 0xc78a58, at: [-.75, 1.22, .8], turn: [0, .2, 0]}); b.add(ball(.36, .18, .2, 14), {color: 0xd98c42, at: [-.75, 1.38, .8], ...SHORT}); });
  const [dx, , dz] = at(788, 392); b.within({at: [dx, 0, dz]}, () => { // breakfast
    b.add(ball(1.55, .1, 1.05, 30), {color: WOOD, at: [0, 1, 0], ...SHORT}); b.add(yarn(ringPoints(1.53, [0, 1, 0], 24, .68), .06, {closed: true}), {color: CREAM, kind: 'yarn'}); b.add(spin([[.62, .02], [.2, .16], [.16, .9]], {detail: 16}), {color: DARKWOOD}); b.add(ball(.95, .03, .55, 22), {color: 0xe98a9a, at: [0, 1.09, 0], kind: 'knit', ...SHORT}); b.add(ball(.4, .04, .4, 18), {color: 0xfffaf0, at: [0, 1.14, .1]});
    for (let i = 0; i < 5; i++) b.add(ball(.28 - i * .008, .045, .28 - i * .008, 14), {color: i % 2 ? 0xd9914a : 0xeab26a, at: [Math.sin(i * 2) * .02, 1.19 + i * .07, .1], ...SHORT}); b.add(pillow(.13, .06, .13, .03), {color: 0xffe08a, at: [0, 1.52, .1]}); for (let i = 0; i < 6; i++) b.add(ball(.042), {color: 0x4a5aa0, at: [Math.sin(i * 1.1) * .19, 1.51, .1 + Math.cos(i * 1.1) * .17]}); b.add(yarn([[.1, 1.51, .3], [.2, 1.46, .37], [.22, 1.25, .4]], .032, {ply: 0}), {color: 0xb8602a});
    for (const s of [-1, 1]) b.within({at: [s * 2.05, 0, 0], turn: [0, -s * 1.57, 0]}, () => { b.add(ball(.44, .12, .42, 14), {color: 0x64b4b8, at: [0, .62, 0], kind: 'knit', ...FUZZ}); b.add(yarn([[-.34, .6, -.36], [-.32, 1.35, -.42], [0, 1.52, -.44], [.32, 1.35, -.42], [.34, .6, -.36]], .065), {color: WOOD, kind: 'yarn'}); for (const x of [-.28, .28]) b.add(yarn([[x, 0, .26], [x, .55, .22]], .055), {color: WOOD, kind: 'yarn'}); });
  });
  b.within({at: at(746, 612)}, () => { b.add(pillow(2.9, .55, 1.5, .2, .08), {color: 0xb79ade, at: [0, .42, .1], kind: 'knit', ...FUZZ, hair: 800}); b.add(pillow(2.9, 1.05, .5, .22, .08), {color: 0xa586d0, at: [0, .85, -.75], kind: 'knit', ...FUZZ, hair: 800}); for (const s of [-1, 1]) b.add(pillow(.5, .8, 1.6, .22, .05), {color: 0xa586d0, at: [s * 1.5, .55, .05], kind: 'knit', ...FUZZ, hair: 800}); b.add(pillow(.7, .65, .26, .13, .1), {color: GOLD, at: [-.8, .98, -.3], turn: [-.25, .2, .1], ...FUZZ}); b.add(pillow(.7, .65, .26, .13, .1), {color: 0xe98a6a, at: [.75, .96, -.3], turn: [-.25, -.2, -.1], ...FUZZ}); });
  mark(scene, 'fridge', at(600, 0)[0], 2.7, bz + .9); mark(scene, 'island', ix, 1.45, iz); mark(scene, 'breakfast', dx, 1.75, dz);
  b.mesh(scene);
  const hang = new Batch(), hx = (ix + dx) / 2 + .3; hang.add(yarn([[dx, 4.6, dz], [dx, 3.35, dz]], .025), {color: CREAM, kind: 'yarn'}); hang.add(spin([[.62, 0], [.5, .22], [.16, .42], [.05, .5]], {detail: 24}), {color: CORAL, kind: 'knit', at: [dx, 2.95, dz], ...FUZZ}); hang.add(ball(.2), {color: 0xffd890, kind: 'glow', at: [dx, 2.95, dz]}); for (let i = 0; i < 6; i++) hang.add(ball(.09 + i % 2 * .03, .13, .09), {color: [CORAL, 0x8fbf7a, CREAM][i % 3], at: [hx - 1.6 + i * .22, 3.55 - i % 2 * .1, bz + .3], ...FUZZ}); hang.mesh(scene, {cast: false});
  set.lamps = [[dx, 2.7, dz, 2.6], [at(838, 0)[0] + 1.15, .9, bz + 1.4, 1.5]]; set.lampTint = [1.7, .85, .34];
  return set;
}

// ---------- the frog's meadow, laced in an embroidery hoop ----------
export function meadow() {
  const set = stage('meadow'), {scene} = set, R = 10.4; reseed(303);
  const height = (x, z) => { const r = Math.hypot(x, z); return smooth(R + 1, R + 15, r) * (z < 0 ? 2.6 + 1.6 * Math.sin(x * .22) : -.9 + .5 * Math.sin(x * .3)); };
  const grass = new Batch(); lawn(grass, [-30, 30, -26, 26], .3, height, (x, z) => Math.abs(Math.hypot(x, z) - 5.6) < .55 || Math.abs(Math.hypot(x, z) - R) < .3, {hair: 260, near: (x, z) => Math.abs(x) < 17 && z > -15 && z < 15}); split(scene, grass, 4);
  const b = new Batch(); b.add(surface(120, 5, (a, v, out) => { const r = 5.1 + v; out.set(Math.sin(a * TAU) * r, .03 * Math.sin(v * Math.PI) + .01, Math.cos(a * TAU) * r); }, (a, v, p) => [p.x / TILE, p.z / TILE], {flip: true}), {kind: 'rug', color: (x, _, z) => blend(0xe5b98a, 0xf2d3a8, sum(x * 3, z * 3)), hair: 200, len: .06, wide: .006});
  stitches(b, ringPoints(5.6, [0, 0, 0], 40).map(([x, , z]) => [x, z]), {closed: true, y: .055, gap: .34, color: CORAL}); b.add(yarn(ringPoints(R, [0, .12, 0], 40), .2, {closed: true, step: .2}), {color: 0xd9a05a, kind: 'yarn', ...FUZZ, hair: 300}); b.mesh(scene, {cast: false});
  const homes = [[-12.5, -13, LINEN, CORAL, 'clover'], [-4.5, -15.5, 0xa9c79a, 0xe0842e, 'apple'], [4.2, -15.8, 0xf0b3b0, 0x8f79bd, 'cone'], [12.6, -13.2, 0xf3cf86, 0x3f8f98, 'bread']];
  for (const [x, z, wall, roof, sign] of homes) { const h = new Batch(); h.within({at: [0, height(x, z) - .25, 0]}, () => cottage(h, {x, z, w: 5, d: 4.4, h: 3, tall: 2.4, wall, roof, sign, windows: [[-1.5, 1.6, 1, 1], [1.5, 1.6, 1, 1]]})); h.mesh(scene, {cast: false}); }
  const wood = new Batch(); for (const [x, z, h] of [[-8.6, -13, 3.6], [8.4, -13.6, 3.8], [-15.5, -7, 4], [15.5, -7.5, 4.2], [0, -18, 5]]) tree(wood, x, z, h, undefined, height(x, z)); const lamps = [[-10.7, -5.5], [10.7, -5.5], [-6, -10], [6, -10]].map(([x, z]) => lantern(wood, x, z, 2.6)); bunting(wood, [-10.7, 2.7, -5.5], [-6, 2.7, -10], .6); bunting(wood, [-6, 2.7, -10], [6, 2.7, -10], 1); bunting(wood, [6, 2.7, -10], [10.7, 2.7, -5.5], .6); wood.mesh(scene, {cast: false});
  const far = new Batch(); hills(far, [[-26, -36, 20, 14, 0x2f6a66], [8, -46, 28, 18, 0x24565e], [36, -32, 20, 13, 0x2c625f], [-54, -20, 20, 11, 0x1f4c58]]); far.mesh(scene, {cast: false});
  const beds = []; for (let i = 0; i < 520; i++) { const a = rnd() * TAU, r = i % 3 ? between(R + .4, R + 5) : between(6.3, R - .5), x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < 7.5) beds.push({x, z, y: height(x, z), open: rnd() < .38, size: between(.6, 1.15)}); }
  set.flowers = plant(scene, beds); set.lamps = lamps.map(p => [p.x, p.y, p.z, 2.6]); set.lampTint = [2.3, 1.05, .34];
  return set;
}

// ---------- title ----------
const PEN = {
  C: [1.18, [[.98, 1.38], [.6, 1.68], [.16, 1.38], [.02, .82], [.18, .24], [.6, 0], [1.02, .3]]], l: [.52, [[.1, 1.75], [.08, .9], [.12, .2], [.32, .02], [.46, .12]]], o: [1.04, [[.45, .96], [.1, .72], [.06, .3], [.42, 0], [.8, .26], [.8, .7], [.47, .97], [.3, .9]]],
  v: [.94, [[0, .96], [.2, .45], [.39, .02], [.58, .46], [.8, .98]]], e: [1, [[.08, .48], [.45, .5], [.8, .62], [.66, .92], [.38, .97], [.08, .7], [.1, .26], [.42, 0], [.84, .2]]], r: [.76, [[.08, .97], [.12, .5], [.1, 0]], [[.12, .5], [.26, .84], [.48, .97], [.66, .84]]],
  h: [.92, [[.08, 1.75], [.1, .9], [.1, 0]], [[.1, .5], [.3, .9], [.56, .88], [.68, .55], [.68, 0]]], w: [1.22, [[0, .96], [.16, .35], [.3, .02], [.48, .45], [.55, .68], [.64, .42], [.82, .02], [.98, .4], [1.12, .98]]],
};
const FIELDS = [-8.5, -4.6, -1.2, 2.2], seam = (k, x) => k + 1.1 * Math.sin(x * .28 + k * 2) + .012 * x * x;
export function title() {
  const set = stage('title'), {scene} = set; reseed(909);
  const height = (x, z) => .5 * Math.sin(x * .35 + 1) * Math.sin(z * .3) + (z < -2 ? smooth(-2, -14, z) * 2.4 : 0) - smooth(6, 11, z) * 1.6 + .06 * x * x * .12;
  const grass = new Batch(); lawn(grass, [-20, 20, -18, 9], .25, height, () => false, {hair: 420, near: (x, z) => Math.abs(x) < 13 && z > -9 && z < 7, patch: (x, z) => FIELDS.filter(k => z < seam(k, x)).length % 2 * .32}); split(scene, grass, 4);
  const sewn = new Batch(); for (const k of FIELDS) stitches(sewn, Array.from({length: 40}, (_, i) => { const x = -17 + i * .87, z = seam(k, x); return [x, z, height(x, z)]; }), {gap: .42, long: .25, thick: .034, y: .05}); sewn.mesh(scene, {cast: false});
  const word = new Batch(), size = 1.06; let x = -5.55, n = 0;
  [...'Cloverhollow'].forEach((ch, i) => { const [wide, ...strokes] = PEN[ch], wob = .1 * Math.sin(i * 1.9); for (const line of strokes) { const start = n; n += .5; word.add(yarn(line.map(([a, c], k) => [x + a * size, 2.75 + wob + c * size, .07 * Math.sin(k * 1.4)]), .135, {ply: 3, twist: .8, around: 21, step: .05}), {color: blend(CREAM, 0xf5cf98, i % 3 * .16), kind: 'yarn', weave: v => start + v * .16, hair: 620, len: .085, wide: .0045, lift: 1.2}); } x += wide * size; });
  word.mesh(scene); set.strokes = n + 1;
  const b = new Batch(), wood = new Batch(); yarnBall(b, 5.1, height(5.1, 3.6) + .64, 3.6, .7, 0xe98a5a); tree(wood, -9.6, -3, 4.2, undefined, height(-9.6, -3)); tree(wood, 10.4, -4, 4.6, [0xe08a4a, 0xf0b050, 0xb85a3a], height(10.4, -4)); b.mesh(scene); wood.mesh(scene, {cast: false});
  const far = new Batch(); hills(far, [[-18, -26, 16, 10, 0x2f6a66], [6, -34, 24, 13, 0x24565e], [26, -26, 16, 10, 0x2c625f]]); far.mesh(scene, {cast: false});
  const beds = []; for (let i = 0; i < 230; i++) { const s = i % 2 ? 1 : -1, px = i % 5 ? s * between(5, 9.4) : between(-6, 6), z = i % 5 ? between(-1, 3.8) : between(1.8, 3.2); if (Math.hypot(px - 5, z - 4.1) < 1.3 || px > 0 && px < 4.4 && z > 1.5) continue; beds.push({x: px, z, y: height(px, z), open: false, size: i % 5 ? between(.8, 2) : between(.5, .8)}); }
  set.flowers = plant(scene, beds); set.height = height; set.lamps = []; return set;
}
export {yarnBall, stitches, runner, tree, bush, bench, lantern, bunting, hills, lawn, split, windowPane, door, icon, cottage, stage, room, skyWindow, curtain, smooth, sum, CREAM, LINEN, CORAL, GOLD, TEAL, WOOD, DARKWOOD, PALE, INKY};
