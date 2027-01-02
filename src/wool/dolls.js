import * as T from 'three';
import {lookOf} from './cast.js';
import {Batch, ball, between, blend, leaf, pillow, reseed, rnd, spin, yarn} from './knit.js';

// Stuffed dolls. Every limb is its own little cushion on a pivot, and all the
// motion comes from how far the doll really travelled since the last frame.
const TAU = Math.PI * 2, ease = (rate, dt) => 1 - Math.exp(-rate * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FUZZ = {hair: 1700, len: .038, wide: .0034}, SHORT = {hair: 900, len: .024, wide: .003};
const INK = 0x2b1a1c;

function spring(stiff, damp) {
  let x = 0, v = 0;
  return {get at() { return x; }, kick(n) { v += n; }, reset() { x = v = 0; }, to(goal, dt) { for (let n = Math.ceil(dt / .012), h = dt / n; n-- > 0;) { v += (stiff * (goal - x) - damp * v) * h; x += v * h; } return x; }};
}
function part(parent, at, make) {
  const pivot = new T.Group(); pivot.position.set(...at); parent.add(pivot);
  const b = new Batch(); make(b); for (const mesh of b.mesh(pivot).children) mesh.userData.groomed = true; return pivot;
}
const dot = (b, at, r, color, o = {}) => b.add(ball(r, r, r * .5, 10), {at, color, ...o});
function star(b, o, r = .07, color = 0xf4b81e) {
  b.within(o, () => { for (let i = 0; i < 5; i++) b.add(leaf(r * 1.15, r * .42, {rows: 3, cols: 2, cup: .1, curl: 0, blunt: .42}), {color, kind: 'petal', turn: [0, i / 5 * TAU, 0]}); b.add(ball(r * .55, r * .26, r * .55, 8), {color}); });
}

// ---------- people ----------
// Joints for a doll 1.75 tall. Townsfolk are the same doll, let out or taken in.
const HIP = .47, SHOULDER = .86, NECK = .95, HEAD = .32;
// A leg is one cushion, or a thigh and a shin with a knee between them for the rides.
const THIGH = .23, SHIN = .24;
const LEG_PATHS = {whole: [[0, .03, 0], [0, -.16, .004], [0, -.36, 0]], thigh: [[0, .03, 0], [0, -.11, 0], [0, -THIGH, 0]], shin: [[0, 0, 0], [0, -.06, 0], [0, -.13, 0]]};
function legs(b, s, look, half = 'whole') {
  const {pants, skin, shoes, socks, shorts, boots} = look, r = .092, drop = half === 'shin' ? THIGH : 0;
  const sock = y => socks ? socks[Math.min(socks.length - 1, Math.floor((-y - .2) / .155 * socks.length))] ?? skin : skin;
  b.add(yarn(LEG_PATHS[half], r, {ply: 0, around: 12, step: .016}), {color: (x, at) => { const y = at - drop; return y > -.13 || !shorts ? pants : y > -.2 ? skin : sock(y); }, kind: shorts ? 'felt' : 'knit', uv: .9, ...SHORT});
  if (shorts && half !== 'shin') b.add(spin([[.085, .05], [.125, 0], [.13, -.1], [.12, -.145], [.09, -.14]], {detail: 14, smooth: 3}), {color: pants, ...FUZZ});
  if (half === 'thigh') return;
  b.add(ball(.1, .075, .165, 14), {color: (x, y, z) => boots ? shoes : y < -.03 ? look.sole ?? blend(shoes, 0x000000, .35) : z > .1 ? look.toe ?? shoes : shoes, at: [0, -.395 + drop, .05], ...SHORT});
  if (look.sole) { b.add(yarn([[-.05, -.35 + drop, .13], [.05, -.35 + drop, .13]], .011, {ply: 0}), {color: 0xffffff}); b.add(yarn([[-.05, -.33 + drop, .09], [.05, -.33 + drop, .09]], .011, {ply: 0}), {color: 0xffffff}); }
}
function arm(b, s, look) {
  const {shirt, skin, sleeves, stripes, coat} = look, cloth = coat ?? shirt, end = {short: -.13, none: .02}[sleeves] ?? -.25;
  b.add(yarn([[0, .02, 0], [s * .03, -.14, .01], [s * .02, -.29, .03]], .066, {ply: 0, around: 11, step: .02}), {color: (x, y) => y < end ? skin : stripes && !coat && Math.floor(y * 22) % 2 ? stripes : cloth, kind: 'knit', uv: .9, ...FUZZ});
  if (look.cuff) b.add(yarn(ringPoints(.066, [s * .021, -.26, .025]), .024, {closed: true, ply: 0}), {color: look.cuff, kind: 'knit', uv: .6});
  b.add(ball(.068, .075, .062, 12), {color: look.mitts ?? skin, at: [s * .018, -.335, .035], kind: 'skin', ...SHORT});
  b.add(ball(.026, .036, .026, 7), {color: look.mitts ?? skin, at: [-s * .035, -.32, .07], kind: 'skin'});
}
const ringPoints = (r, [x, y, z] = [0, 0, 0], n = 12, oval = 1) => Array.from({length: n}, (_, i) => [x + Math.cos(i / n * TAU) * r, y, z + Math.sin(i / n * TAU) * r * oval]);

function torso(b, look) {
  const {shirt, coat, skirt, apron, pants, vest, stripes, slim = 1} = look, belly = Number(look.belly ?? 0), top = coat ?? vest ?? shirt, w = slim;
  b.add(spin([[.02, .37], [.2 * w, .39], [.245 * w, .47 + .02 * belly], [(.235 + .05 * belly) * w, .62], [.19 * w, .82], [.12, .93], [.03, .97]], {detail: 26, oval: .84 + .1 * belly}),
    {color: (x, y, z) => y < .44 && !skirt ? pants : (coat || vest) && z > .05 && Math.abs(x) < .07 + (.9 - y) * .1 ? stripes && Math.floor(y * 20) % 2 ? stripes : shirt : stripes && !coat && !vest && Math.floor(y * 20) % 2 ? stripes : top, kind: 'knit', uv: .9, open: (x, y) => clamp(.5 + (y - .35) * 1.5, 0, 1), ...FUZZ});
  if (skirt) b.add(spin([[.18 * w, .66], [.25 * w, .56], [.33 * w, .3], [.37 * w, .17], [.33 * w, .16]], {detail: 32, oval: .9, lobes: 12, depth: .1}), {color: skirt, ...FUZZ});
  if (look.hem) b.add(yarn(ringPoints(.225 * w, [0, .43, 0], 14, .84), .034, {closed: true, ply: 0}), {color: look.hem, kind: 'knit', uv: .6, ...SHORT});
  if (apron) { b.add(surfaceApron(skirt ? .37 : .29, w), {color: apron, ...SHORT}); b.add(yarn(ringPoints(.22 * w, [0, .64, 0], 14, .9), .017, {closed: true}), {color: blend(apron, 0x9a6a3a, .25), kind: 'yarn'}); }
  if (look.dungarees) { b.add(pillow(.27 * w, .26, .05, .03, .01), {color: look.dungarees, at: [0, .67, .2 * w], turn: [-.16, 0, 0], ...SHORT}); for (const s of [-1, 1]) { b.add(yarn([[s * .11, .77, .19], [s * .13, .9, .05], [s * .1, .8, -.15], [s * .06, .5, -.21]], .022, {ply: 0}), {color: look.dungarees}); b.add(ball(.022), {color: 0xf4b81e, at: [s * .11, .77, .21]}); } }
  if (look.bib) { b.add(pillow(.26 * w, .26, .035, .03, .01), {color: apron, at: [0, .74, .2 * w], turn: [-.2, 0, 0], ...SHORT}); for (const s of [-1, 1]) b.add(yarn([[s * .1, .86, .17], [s * .12, .93, .02], [s * .06, .92, -.09]], .015, {ply: 0}), {color: apron}); }
  if (look.collar) for (const s of [-1, 1]) b.add(ball(.085, .028, .05, 9), {color: look.collar, at: [s * .07, .915, .1], turn: [.5, 0, -s * .5]});
  if (look.badge) b.add(ball(.032, .032, .014, 9), {color: look.badge, at: [.1 * w, .76, .2 * w + .02]});
  if (look.bow) { for (const s of [-1, 1]) b.add(ball(.062, .042, .026, 9), {color: look.bow, at: [s * .055, .895, .165], turn: [0, 0, s * .3], ...SHORT}); b.add(ball(.022), {color: blend(look.bow, 0x2b1a1c, .2), at: [0, .895, .18]}); }
  if (look.cord) { for (const s of [-1, 1]) b.add(yarn([[s * .12, .93, .06], [s * .1, .84, .17], [s * .02, .73, .21 * w + .02]], .012, {ply: 2}), {color: look.cord, kind: 'yarn'}); for (const s of look.glassy ? [-1, 1] : [0]) b.add(ball(look.glassy ? .055 : .045, look.glassy ? .07 : .035, .045, 12), {color: look.glassy ? look.cord : 0xb8c4cc, at: [s * .05, .7, .21 * w + .04]}); }
  if (look.belt) b.add(yarn(ringPoints(.265 * w, [0, .47, 0], 14, .9), .026, {closed: true, ply: 0}), {color: look.belt});
  if (look.scarf) b.add(yarn(ringPoints(.135, [0, .93, 0], 12, .95), .05, {closed: true}), {color: look.scarf, kind: 'yarn', ...FUZZ});
  if (look.hood === true) look = {...look, hood: blend(shirt, 0xffffff, .22)};
  if (look.hood) {
    b.add(yarn(ringPoints(.15, [0, .925, -.01], 12, .95), .055, {closed: true, ply: 0}), {color: look.hood, kind: 'knit', uv: .7, ...FUZZ});
    for (const s of [-1, 1]) { b.add(yarn([[s * .055, .9, .16], [s * .062, .8, .205], [s * .058, .71, .214]], .011, {ply: 2}), {color: 0xfff1cf, kind: 'yarn'}); b.add(ball(.019), {color: 0xf8aa27, at: [s * .058, .7, .216]}); }
    b.add(yarn([[-.12, .5, .2], [-.09, .61, .2], [.09, .61, .2], [.12, .5, .2]], .011, {ply: 2}), {color: blend(look.hood, 0xffffff, .3), kind: 'yarn'});
  }
}
function surfaceApron(long, w) {
  return spin([[.215 * w, .64], [.29 * w, .5], [.36 * w, .64 - long - .04]], {detail: 20, oval: .95}).applyMatrix4(new T.Matrix4().makeScale(.72, 1, 1.08));
}

// Hair is real yarn: strands laid from the crown over a felt cap.
function hair(b, look, under = false) {
  const {hair: color, cut} = look, light = blend(color ?? 0, 0xffc890, .1), dark = blend(color ?? 0, 0x20101a, .3), R = HEAD;
  if (!color) return;
  const cap = ball(R * 1.045, R * 1.04, R * 1.03, 26), p = cap.attributes.position, long = {bob: -.55, long: -.8, braids: -.1, bun: .05, sidetail: -.1, short: .1, shaggy: -.1, tufts: .05, tousled: .05, curls: -.1, puffs: .05, buns: .05, curltail: -.1}[cut] ?? 0;
  for (let i = 0; i < p.count; i++) { // tuck the cap in under the face
    const x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R, face = z > .25 && y < .52 - .25 * x * x && Math.abs(x) < .88;
    if (face || y < long - .25) { const k = .8; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  }
  if (!under) b.add(cap, {color: dark});
  const lay = (a, down, flare, thick) => { // one strand, at heading a, reaching `down` head-heights below centre
    const s = Math.sin(a), c = Math.cos(a), k = R * 1.06, pts = [[s * .02, k * .99, c * .02], [s * k * .55, k * .86, c * k * .55], [s * k * .97, k * .28, c * k * .97]];
    if (down < -.1) pts.push([s * k * (1.02 + flare), k * (down * .5), c * k * (1 + flare)], [s * k * (.98 + flare), k * down, c * k * (.94 + flare)], [s * k * (.72 + flare), k * (down - .13), c * k * (.72 + flare)]);
    else pts.push([s * k, k * down, c * k]);
    b.add(yarn(pts, thick * between(.88, 1.12), {ply: 3, twist: .55, around: 9, step: .035, taper: .3}), {color: rnd() < .3 ? light : blend(color, light, rnd() * .4), kind: 'yarn', hair: 260, len: .04, wide: .0034});
  };
  if (cut === 'curls') { // loops of boucle, set all over
    for (let i = 0; i < 64; i++) { const y = 1 - i / 63 * 1.2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > .35 && y < .5 || look.hoodUp && z < .3 !== under || look.hat && y > .3) continue; b.add(ball(.075, .07, .075, 9), {color: i % 3 ? color : light, at: [x * R * 1.06, y * R * 1.02, z * R * 1.05], hair: 1100, len: .05, wide: .004}); }
    return;
  }
  if (look.hoodUp) { // only the locks that fall out of the hood
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      const u = i / 7, wave = (i % 2 ? .05 : -.05) * s;
      b.add(yarn([[s * R * .06, R * .9, R * .58], [s * R * (.46 + u * .4), R * .66, R * (.8 - u * .22)], [s * R * (.82 + u * .16), R * .05, R * (.6 - u * .2)], [s * R * (.74 + u * .2) + wave, -R * .7, R * (.68 - u * .16)], [s * R * (.6 + u * .3) - wave, -R * 1.35, R * (.84 - u * .16)], [s * R * (.56 + u * .3), -R * (1.8 + .12 * (i % 3)), R * (.86 - u * .16)]], .034, {ply: 3, twist: .5, around: 8, taper: .3}), {color: i % 3 ? color : light, kind: 'yarn', hair: 420, len: .05});
    }
    return;
  }
  const cropped = cut === 'short' || cut === 'tousled', count = {bob: 21, long: 22, braids: 20, bun: 20, sidetail: 20, short: 20, shaggy: 21, tufts: 11, tousled: 14}[cut] ?? 20, gap = {bob: .94, long: .98, tufts: 1.35}[cut] ?? .98;
  for (let i = 0; i < count; i++) { const a = gap + (TAU - 2 * gap) * i / (count - 1); lay(a, cut === 'long' ? -1.02 + .1 * Math.cos(a) * -1 - .12 * (i % 2) : cut === 'bob' ? -.5 + .13 * Math.cos(a) * -1 - .09 * (i % 2) : cut === 'shaggy' ? -.16 - .2 * rnd() - .12 * Number(Math.cos(a) < 0) : cut === 'tufts' ? -.05 : cropped && Math.cos(a) > -.2 ? .16 - .1 * rnd() : -.12 - .1 * rnd(), cut === 'bob' || cut === 'long' ? .02 : 0, cut === 'bob' || cut === 'long' ? .058 : .05); }
  // The fringe sweeps across from a side parting.
  if (cut !== 'tufts' && !look.hat) for (let i = 0; i < 7; i++) {
    const u = i / 6, x = R * (-.86 + 1.62 * u), y = R * (.42 + .16 * Math.sin(u * Math.PI)), k = R * 1.1;
    b.add(yarn([[R * .2, k * .97, R * .12], [R * .1 + x * .45, R * .95, R * .62], [x * .95, y + R * .2, Math.sqrt(Math.max(.02, k * k * 1.02 - x * x - (y + R * .2) ** 2)) + .012], [x * 1.04 - R * .1, y - R * .08, Math.sqrt(Math.max(.012, k * k * 1.02 - x * x - y * y))]], .046, {ply: 3, twist: .5, around: 9, step: .03, taper: .35}), {color: u % .34 < .17 ? light : color, kind: 'yarn', hair: 200, len: .035, wide: .0034});
  }
  if (!look.hat && !look.hoodUp && look.knot !== false && (cut === 'bob' || cut === 'bun')) { // the bun is a wound ball
    const at = [R * -.12, R * 1.28, -R * .12], r = cut === 'bob' ? .098 : .12;
    b.add(ball(r, r * .9, r, 12), {color: dark, at});
    for (let i = 0; i < 5; i++) b.within({at, turn: [i * .7 + .2, i * 1.3, .5]}, () => b.add(yarn(ringPoints(r * .93, [0, (i - 2) * .013, 0], 10), .03, {closed: true, around: 8}), {color: i % 2 ? color : light, kind: 'yarn', hair: 700, len: .05}));
  }
  if (cut === 'sidetail') for (let i = 0; i < 4; i++) b.add(yarn([[R * .9, 0, -.05], [R * 1.25, -.12, .06 + i * .02], [R * (1 + i * .06), -.32, .12], [R * .92, -.48, .14 - i * .01]], .046, {ply: 3, around: 9, taper: .3}), {color: i % 2 ? color : light, kind: 'yarn', hair: 700, len: .06});
  if (cut === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.add(ball(.068 - i * .003, .058, .06, 10), {color: i % 2 ? color : light, at: [s * R * (.94 + .03 * (i % 2)), -.1 - i * .07, .09 + i * .012], hair: 700, len: .04}); b.add(ball(.045, .03, .045, 8), {color: look.ribbon ?? 0xf2b94a, at: [s * R * .95, -.51, .16]}); }
  if (cut === 'puffs' || cut === 'buns') for (const s of [-1, 1]) {
    const r = cut === 'puffs' ? .15 : .1, at = [s * R * .92, R * (cut === 'puffs' ? .62 : .95), -.04]; b.add(ball(r, r * .95, r, 14), {color: cut === 'puffs' ? color : dark, at, hair: 1900, len: .085, wide: .004});
    if (cut === 'buns') for (let i = 0; i < 4; i++) b.within({at, turn: [i * .7 + .2, i * 1.3, .5]}, () => b.add(yarn(ringPoints(r * .93, [0, (i - 1.5) * .016, 0], 10), .03, {closed: true, around: 8}), {color: i % 2 ? color : light, kind: 'yarn', hair: 700, len: .05}));
    if (look.bows) for (const k of [-1, 1]) b.add(ball(.06, .04, .025, 9), {color: look.bows, at: [at[0] - s * .09 + k * .045, at[1] - .07, .09], turn: [0, 0, k * .4]});
  }
  if (cut === 'curltail') for (let i = 0; i < 9; i++) b.add(ball(.1 - i * .005, .08, .1 - i * .005, 10), {color: i % 2 ? color : light, at: [R * (1.1 + .22 * Math.sin(i * .9)), -.02 - i * .052, .04 + .03 * Math.cos(i * 1.7)], hair: 1100, len: .05});
  if (look.band) b.add(yarn([[-R * 1.1, .02, 0], [-R * .85, R * .8, .04], [0, R * 1.14, .06], [R * .85, R * .8, .04], [R * 1.1, .02, 0]], .034, {ply: 0}), {color: look.band, kind: 'knit', uv: .6, ...SHORT});
  if (look.bandKnot) for (const s of [-1, 1]) b.add(ball(.085, .05, .04, 10), {color: s > 0 ? look.bandKnot : 0xf2c14e, at: [s * .07, R * 1.24, .07], turn: [0, 0, s * .5], ...SHORT});
  if (cut === 'tousled' || cut === 'tufts') for (let i = 0; i < 7; i++) b.add(yarn([[between(-.1, .1), R, between(-.1, .1)], [between(-.2, .2), R * 1.13, between(-.14, .14)], [between(-.3, .3), R * 1.08, between(-.2, .24)]], .034, {taper: .5, around: 8}), {color: i % 2 ? color : light, kind: 'yarn', hair: 700});
}
function hoodUp(b, look) {
  const R = HEAD; b.add(spin([[.01, R * 1.32], [R * .7, R * 1.22], [R * 1.16, R * .75], [R * 1.26, 0], [R * 1.12, -R * .75], [R * .6, -R * .98]], {detail: 30, oval: .92}), {color: look.shirt, kind: 'knit', uv: .8, at: [0, 0, -R * .3], ...FUZZ});
  b.add(yarn(ringPoints(R * 1.08, [0, 0, 0], 20).map(([x, , y]) => [x, y + .01, R * .3 - Math.max(0, y) * .3]), .058, {closed: true, ply: 0}), {color: blend(look.shirt, 0xffffff, .14), kind: 'knit', uv: .7, ...FUZZ});
}
function glasses(b, look) {
  const R = HEAD; for (const s of [-1, 1]) { b.add(yarn(ringPoints(.082, [0, 0, 0], 16).map(([x, , y]) => look.square ? [Math.max(-.082, Math.min(.082, x * 1.4)), 0, Math.max(-.062, Math.min(.062, y * 1.4))] : [x, 0, y]).map(([x, , y]) => [s * .118 + x, y, R * .99 - Math.abs(x + s * .1) * .16]), .012, {closed: true, ply: 0, around: 6}), {color: look.glasses}); b.add(yarn([[s * .2, 0, R * .92], [s * .29, .01, R * .5], [s * .32, 0, .02]], .009, {ply: 0, around: 5}), {color: look.glasses}); }
  b.add(yarn([[-.038, .01, R * 1.01], [0, .022, R * 1.03], [.038, .01, R * 1.01]], .01, {ply: 0, around: 5}), {color: look.glasses});
}
function hat(b, look) {
  const {hat: kind, hatColor: c, brim} = look, R = HEAD; if (!kind) return;
  if (kind === 'straw') { b.add(spin([[.02, .4], [.2, .37], [.27, .25], [.29, .17], [.52, .13], [.55, .11], [.5, .1], [.28, .12]], {detail: 32}), {color: c ?? 0xeac27a, kind: 'knit', uv: .8, turn: [-.12, 0, 0], ...FUZZ}); b.add(yarn(ringPoints(.292, [0, .19, 0], 14), .03, {closed: true}), {color: look.ribbon ?? 0xe95c64, kind: 'yarn', turn: [-.12, 0, 0]}); return; }
  if (look.flaps) for (const s of [-1, 1]) { b.add(ball(.06, .17, .13, 14), {color: c, at: [s * R * 1.1, -.05, .02], ...FUZZ}); b.add(yarn([[s * R * 1.06, -.15, 0], [s * R * 1.02, -.28, .04], [s * R * .98, -.36, .08]], .014), {color: 0xf1e2c2, kind: 'yarn'}); }
  if (kind === 'paper') { b.add(spin([[R * .8, .2], [R * .84, .24], [R * .78, .42], [R * .7, .43], [.01, .36]], {detail: 28, oval: .62}), {color: (x, y) => Math.floor((x + 9) * 14) % 2 ? c : brim, turn: [-.1, 0, 0], ...SHORT}); return; }
  if (kind === 'beanie' || kind === 'slouch') { const s = kind === 'slouch' ? 1 : 0; b.add(spin([[R * 1.1, .1], [R * (1.14 + .12 * s), .22], [R * (.95 + .2 * s), .35], [R * .5, .45], [.01, .47]], {detail: 30}), {color: c, kind: 'knit', uv: .7, turn: [-.12 - .1 * s, 0, 0], ...FUZZ}); b.add(yarn(ringPoints(R * 1.12, [0, .12, 0], 18), .062, {closed: true, ply: 0}), {color: blend(c, 0x2b1a1c, .2), kind: 'knit', uv: .6, ...FUZZ}); if (!s) b.add(ball(.1), {color: look.pom ?? blend(c, 0xfff1cf, .6), at: [0, .53, -.05], hair: 2600, len: .08}); return; }
  if (kind === 'scarf') { b.add(spin([[R * 1.12, .06], [R * 1.13, .2], [R * .9, .33], [.01, .38]], {detail: 28}), {color: c, turn: [-.2, 0, 0], ...FUZZ}); for (const s of [-1, 1]) b.add(ball(.09, .05, .035, 10), {color: blend(c, 0xffffff, .2), at: [s * .08, .4, .1], turn: [0, 0, s * .5], ...SHORT}); for (let i = 0; i < 7; i++) b.add(ball(.02), {color: 0xfff1cf, at: [Math.sin(i - 3) * R * .9, .2 + .05 * (i % 2), Math.cos(i - 3) * R * .95 + .06]}); return; }
  if (kind === 'chef') { b.add(yarn(ringPoints(R * .98, [0, .2, 0], 18), .075, {closed: true, ply: 0}), {color: c, ...FUZZ}); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(ball(.15, .16, .15, 12), {color: c, at: [Math.sin(a) * .2, .4, Math.cos(a) * .2], ...FUZZ}); } b.add(ball(.2, .15, .2, 14), {color: c, at: [0, .5, 0], ...FUZZ}); return; }
  b.add(spin([[R * 1.13, .1], [R * 1.17, .2], [R * (kind === 'peak' ? 1.2 : 1.02), .31], [R * .6, kind === 'peak' ? .37 : .4], [.01, .4]], {detail: 28}), {color: c, kind: 'knit', uv: .8, ...FUZZ});
  b.add(ball(R * .82, .022, R * .5, 16), {color: brim ?? blend(c, 0x101020, .35), at: [0, .13, R * 1.02], turn: [.2, 0, 0], ...SHORT}); b.add(ball(.03), {color: brim ?? blend(c, 0x101020, .25), at: [0, .405, 0]});
  if (look.lamp) b.add(ball(.075, .075, .05, 14), {color: look.lamp, at: [0, .27, R * 1.1]});
  if (kind === 'peak') b.add(ball(.04, .045, .02), {color: 0xf4b81e, at: [0, .24, R * 1.18]});
}
function head(b, look) {
  const R = HEAD, {skin} = look;
  b.add(ball(R, R * .93, R, 28), {color: skin, kind: 'skin', ...look.muzzle ? FUZZ : {}});
  if (look.muzzle) {
    for (const s of [-1, 1]) { b.add(ball(.075, .075, .05, 14), {color: skin, at: [s * R * .86, R * .56, -.02], ...FUZZ}); b.add(ball(.045, .045, .028, 12), {color: look.ear ?? look.muzzle, at: [s * R * .87, R * .56, .03], ...SHORT}); }
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) b.add(yarn([[s * .11, -.1 + k * .02, R * 1.02], [s * .27, -.09 + k * .05, R * .98]], .006, {ply: 0, around: 4, step: .1}), {color: 0xfffaf0});
    if (!look.hat) for (let i = 0; i < 5; i++) b.add(yarn([[(i - 2) * .02, R * .88, .05], [(i - 2) * .05, R * 1.12, .1], [(i - 2) * .06 + .04, R * 1.2, .17]], .028, {taper: .5, around: 8}), {color: blend(skin, 0xffffff, .15), kind: 'yarn', hair: 500});
    b.add(ball(.2, .125, .1, 18), {color: look.muzzle, at: [0, -.1, R * .8], ...SHORT});
  } else for (const s of [-1, 1]) b.add(ball(.055, .07, .035, 10), {color: skin, at: [s * R * .98, -.03, 0], kind: 'skin'});
  for (const s of [-1, 1]) b.add(ball(.052, .037, .012, 12), {color: blend(skin, 0xe9606a, .6), at: [s * .172, -.088, R * .775], turn: [.28, s * .6, 0]});
  b.add(look.muzzle ? ball(.045, .032, .028, 10) : ball(.03, .024, .022, 8), {color: look.muzzle ? 0x4a332b : blend(skin, 0xe95c64, .4), at: [0, -.05, look.muzzle ? R * 1.1 : R], kind: 'skin'});
  for (const s of [-1, 1]) b.add(yarn([[s * .16, .1, R * .84], [s * .115, .122, R * .9], [s * .07, .11, R * .94]], .012, {ply: 0, around: 6}), {color: blend(look.hair ?? 0x6a4030, 0x20101a, .35)});
  if (look.beard) for (let i = 0; i < 17; i++) { // combed strands from cheek to chin
    const a = (i / 16 - .5) * 2.5, x = Math.sin(a) * R, z = Math.cos(a) * R, long = .07 + .08 * Math.cos(a) + .02 * (i % 2);
    b.add(yarn([[x * .93, -.115 + .07 * Math.abs(a), z * .93], [x * .92, -.18 - long * .4, z * .93], [x * .78, -.2 - long, z * .86]], .036, {ply: 3, around: 8, taper: .4}), {color: i % 3 ? look.beard : blend(look.beard, 0xffffff, .2), kind: 'yarn', hair: 700, len: .045});
  }
  if (look.stache) for (const s of [-1, 1]) b.add(yarn([[0, -.085, R * .97], [s * .07, -.1, R * .96], [s * .13, -.075, R * .88]], .032, {taper: .5, around: 8}), {color: look.stache, kind: 'yarn', ...FUZZ});
}

// Under a chaos spell: spinning yarn eyes and a drift of fizzing pompoms.
function spellbound(root, face, eyes, tall) {
  let made = null;
  return (wild, t) => {
    if (wild < .02 && !made) return;
    made ??= {
      dizzy: eyes.map(at => part(face, at, b => { b.add(ball(.062, .068, .02, 12), {color: 0xfffaf0}); b.add(yarn(Array.from({length: 13}, (_, i) => [Math.cos(i * .85) * (.004 + i * .0042), Math.sin(i * .85) * (.004 + i * .0042), .024]), .0085, {ply: 0, around: 6, step: .012}), {color: 0x7a4fb0}); })),
      fizz: Array.from({length: 7}, (_, i) => part(root, [0, 0, 0], b => b.add(ball(.05 + i % 3 * .014, undefined, undefined, 9), {color: [0xf29bc0, 0xb79ade, 0x7fd0c8][i % 3], hair: 3200, len: .07, wide: .004}))),
    };
    made.dizzy.forEach((e, i) => { e.visible = wild > .35; e.rotation.z = t * (i ? -5 : 5); });
    made.fizz.forEach((f, i) => { const u = (t * (.24 + i * .013) + i * .37) % 1, a = i * 2.4 + t * .9; f.visible = wild > .02; f.position.set(Math.cos(a) * .55, .2 + u * tall, -Math.abs(Math.sin(a)) * .55); f.scale.setScalar(Math.max(.001, wild * Math.sin(u * Math.PI))); });
  };
}

// What someone carries, sewn into the left hand.
const HELD = {
  book(b) { b.add(pillow(.05, .23, .17, .02, .01), {color: 0x7a4527, ...SHORT}); b.add(pillow(.035, .2, .15, .01, 0), {color: 0xfff1d8, at: [0, .004, .014]}); },
  case(b) { b.add(pillow(.09, .2, .27, .03, .01), {color: 0x9a5f3a, at: [0, -.12, 0], ...SHORT}); b.add(yarn([[0, -.02, -.06], [0, .03, 0], [0, -.02, .06]], .014), {color: 0x6b4038}); },
  staff(b) { b.add(yarn([[0, -.36, 0], [.01, .1, .01], [0, .62, 0]], .024, {ply: 2}), {color: 0x7a4a2c}); b.add(yarn(ringPoints(.034, [0, .46, 0], 10), .016, {closed: true}), {color: 0x6a93c4, kind: 'yarn'}); },
  oar(b) { b.add(yarn([[0, -.36, 0], [0, .1, 0], [0, .6, 0]], .024, {ply: 0}), {color: 0xa8703f}); b.add(ball(.12, .24, .03, 14), {color: 0xc99058, at: [0, .72, 0], ...SHORT}); },
  broom(b) { b.add(yarn([[0, -.2, 0], [0, .2, 0], [0, .62, 0]], .022, {ply: 0}), {color: 0x8a5238}); b.add(spin([[.02, -.14], [.05, -.18], [.1, -.36], [.02, -.37]], {detail: 14, oval: .6}), {color: 0xc08a54, ...FUZZ}); },
  pail(b) { b.add(spin([[.01, -.24], [.07, -.24], [.1, -.08], [.085, -.08], [.06, -.2]], {detail: 18}), {color: 0x8ec3df, ...SHORT}); b.add(yarn([[0, -.09, -.09], [0, .01, 0], [0, -.09, .09]], .01), {color: 0xfff4e0}); },
  mug(b) { b.add(spin([[.01, -.05], [.055, -.05], [.06, .06], [.045, .06], [.04, 0]], {detail: 16}), {color: 0x9a5a3c, at: [0, 0, .07], ...SHORT}); },
  scroll(b) { b.add(yarn([[-.02, 0, -.12], [0, 0, 0], [.02, 0, .14]], .035, {ply: 0}), {color: 0xebd9b0, ...SHORT}); b.add(yarn(ringPoints(.038, [0, 0, 0], 10).map(([x, y, z]) => [x, z, y]), .01, {closed: true}), {color: 0xc93a30}); },
  crystal(b) { for (const [x, h, t] of [[0, .15, 0], [.045, .1, -.35], [-.045, .09, .35]]) b.add(spin([[.005, 0], [.032, .02], [.03, h * .7], [.002, h]], {detail: 6, smooth: 1}), {color: 0x55c0bc, at: [x, .01, .06], turn: [0, 0, t]}); },
  uke(b) { b.within({at: [.2, .12, .13], turn: [0, -.35, -.95]}, () => { b.add(ball(.13, .125, .05, 18), {color: 0xb5672f, ...SHORT}); b.add(ball(.1, .1, .048, 16), {color: 0xb5672f, at: [0, .15, 0], ...SHORT}); b.add(ball(.04, .04, .012, 12), {color: 0x4a2c20, at: [0, .06, .048]}); b.add(yarn([[0, .2, .02], [0, .44, .02]], .024, {ply: 0}), {color: 0x6b3a22}); for (const s of [-1, 1]) b.add(yarn([[s * .012, -.06, .055], [s * .01, .44, .05]], .005, {ply: 0, around: 4}), {color: 0xfff4e0}); }); },
  bell(b) { b.add(spin([[.085, -.12], [.07, -.08], [.055, .01], [.01, .04]], {detail: 18}), {color: 0xa8dcd6, ...SHORT}); b.add(ball(.02), {color: 0xf4b81e, at: [0, -.13, 0]}); },
};

const BIG = {staff: 1.15, oar: 1.2, broom: 1.15, uke: 1.05, pail: 1.25, case: 1.1};
function person(b, look) { // returns the moving parts
  const root = new T.Group(), body = new T.Group(); root.add(body); reseed(look.seed ?? 11);
  const chest = part(body, [0, 0, 0], b => torso(b, look)), w = look.slim ?? 1;
  const legR = part(body, [.115 * w, HIP, 0], b => legs(b, 1, look)), legL = part(body, [-.115 * w, HIP, 0], b => legs(b, -1, look));
  const armR = part(chest, [.21 * w, SHOULDER, 0], b => arm(b, 1, look)), armL = part(chest, [-.21 * w, SHOULDER, 0], b => arm(b, -1, look));
  const neck = part(chest, [0, NECK, 0], b => b.within({at: [0, HEAD * .92, 0]}, () => { head(b, look); hat(b, look); if (look.glasses) glasses(b, look); }));
  const locks = part(neck, [0, HEAD * .92, 0], b => { hair(b, look); if (look.clip) star(b, {at: [HEAD * .74, HEAD * .62, HEAD * .74], turn: [1.15, .75, 0]}, .088); });
  // A hood that comes down, the curls it hid, and glasses for afterwards.
  const hood = look.hoodUp ? [
    part(neck, [0, HEAD * .1, -HEAD * .75], b => b.within({at: [0, HEAD * .82, HEAD * .75]}, () => hoodUp(b, look))),
    part(neck, [0, HEAD * .92, 0], b => hair(b, look, true)),
    part(neck, [0, HEAD * .92, 0], b => glasses(b, {...look, glasses: 0x98584a})),
  ] : null;
  const eyes = part(neck, [0, HEAD * .92 - .01, 0], b => { for (const s of [-1, 1]) { b.add(ball(.042, .055, .024, 12), {color: INK, at: [s * .118, 0, HEAD * .87], kind: 'wood', turn: [0, s * .34, 0]}); b.add(ball(.015, .015, .008, 7), {color: 0xffffff, at: [s * .118 - .008, .018, HEAD * .87 + .017], kind: 'glow'}); } });
  const smile = part(neck, [0, HEAD * .92 - .112, 0], b => b.add(yarn([[-.058, .014, HEAD * .925], [0, -.014, HEAD * .96], [.058, .014, HEAD * .925]], .012, {ply: 0, around: 6}), {color: 0x8a3a38}));
  const mouth = part(neck, [0, HEAD * .92 - .118, HEAD * .925], b => { b.add(ball(.043, .046, .02, 12), {color: 0x7a2a30}); b.add(ball(.026, .016, .02, 8), {color: 0xe97a7a, at: [0, -.02, .006]}); });
  mouth.scale.setScalar(.001); if (look.stache) smile.visible = false;
  let pack = null;
  if (look.wings) for (const s of [-1, 1]) part(chest, [0, .72, -.2], b => { for (const [up, long, wide] of [[.5, .62, .2], [-.35, .44, .16]]) b.add(leaf(long, wide, {curl: .1, blunt: .6}), {color: look.wings, kind: 'petal', turn: [-Math.PI / 2 + .1, 0, 0], at: [0, 0, 0], ...{turn: [-up, s * 1.45, 0]}, hair: 500, len: .03}); });
  if (look.pack) pack = part(chest, [0, .66, -.2], b => {
    b.add(pillow(.42, .45, .21, .1, .02, .2), {color: 0x64b4b8, at: [0, .02, -.09], ...FUZZ}); b.add(pillow(.33, .2, .08, .04, .01, .2), {color: 0xb79ade, at: [0, -.09, -.21], ...SHORT});
    b.add(yarn([[-.15, -.02, -.25], [.15, -.02, -.25]], .012), {color: 0xff9aa8, kind: 'yarn'}); star(b, {at: [-.1, .13, -.205], turn: [-Math.PI / 2, 0, 0]}, .055); dot(b, [.1, .13, -.2], .045, 0xfff4e0); dot(b, [.1, .13, -.216], .022, 0xe95c64);
    dot(b, [-.09, -.1, -.255], .03, 0x3f9ba0); star(b, {at: [.09, -.1, -.258], turn: [-Math.PI / 2, 0, 0]}, .036, 0xfff1cf);
    b.add(yarn([[-.05, .23, -.08], [0, .3, -.08], [.05, .23, -.08]], .017), {color: 0x8a5a3e, kind: 'yarn'});
    for (const s of [-1, 1]) b.add(yarn([[s * .14, .2, -.02], [s * .155, .26, .16], [s * .165, .14, .36], [s * .17, -.06, .37], [s * .19, -.17, .2], [s * .16, -.18, 0]], .026, {ply: 0}), {color: 0x3f8f98, ...SHORT});
  });
  if (HELD[look.prop]) part(armL, [-.03, -.36, .08], HELD[look.prop]).scale.setScalar(BIG[look.prop] ?? 1.45);
  if (look.muzzle) part(chest, [0, .42, -.2], b => { for (let i = 0; i < 5; i++) b.add(ball(.1 - i * .012, .085 - i * .01, .11, 12), {color: look.skin, at: [0, -.03 * i, -.08 * i], ...FUZZ}); });
  if (look.prop === 'satchel') part(chest, [-.3, .42, .03], b => { b.add(pillow(.12, .26, .3, .05, .02), {color: 0x9a5f3a, ...SHORT}); b.add(yarn([[.02, .12, .1], [.2, .42, .2], [.42, .52, 0], [.2, .42, -.22], [.02, .12, -.1]], .018, {ply: 0}), {color: 0x9a5f3a}); dot(b, [-.07, 0, .06], .03, 0xf4b81e); });
  if (look.sit) { legL.rotation.x = legR.rotation.x = -1.45; body.position.y = -.28; }
  root.scale.setScalar(look.tall ?? 1);
    const spell = spellbound(root, neck, [[-.118, HEAD * .92 - .01, HEAD * .97], [.118, HEAD * .92 - .01, HEAD * .97]], 1.5);
  return {root, body, spell, chest, legL, legR, armL, armR, neck, locks, eyes, smile, mouth, pack, hood, sit: look.sit};
}
// Reaching for places: knees for the legs, aimed and slightly stretchy arms.
function rider(d, look, size) {
  const w = look.slim ?? 1, root = d.root, pole = new T.Vector3(), to = new T.Vector3(), bend = new T.Vector3(), knee = new T.Vector3(), unturn = new T.Quaternion(), shoulder = new T.Vector3(), down = new T.Vector3(0, -1, 0);
  let knees = null, riding = false;
  const local = (out, spot, ox, oz) => out.set(spot.x + ox, spot.y, spot.z + oz).sub(root.position).applyQuaternion(unturn).divideScalar(size);
  const kneel = () => [1, -1].map(s => {
    reseed(look.seed ?? 11);
    const thigh = part(d.body, [s * .115 * w, HIP, 0], b => legs(b, s, look, 'thigh'));
    return {thigh, shin: part(thigh, [0, -THIGH, 0], b => legs(b, s, look, 'shin'))};
  });
  const bendLeg = ({thigh, shin}, spot, ox, oz) => {
    local(to, spot, ox, oz).sub(thigh.position);
    const far = clamp(to.length(), .08, THIGH + SHIN - .001), open = Math.acos(clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far), -1, 1));
    to.normalize(); pole.set(to.x * .4, .25, 1); bend.copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
    knee.copy(to).multiplyScalar(Math.cos(open)).addScaledVector(bend, Math.sin(open));
    thigh.quaternion.setFromUnitVectors(down, knee);
    shin.quaternion.copy(thigh.quaternion).invert();
    knee.multiplyScalar(THIGH); to.multiplyScalar(far).sub(knee).normalize().applyQuaternion(shin.quaternion);
    shin.quaternion.setFromUnitVectors(down, to);
  };
  const aim = (arm, s, spot, ox, oz) => {
    local(to, spot, ox, oz).sub(arm.position); shoulder.set(s * .018, -.335, .035);
    const long = shoulder.length(), stretch = clamp(to.length() / long, .72, 1.45);
    arm.scale.set(1, stretch, 1); arm.quaternion.setFromUnitVectors(shoulder.normalize(), to.normalize());
  };
  return {
    take(pose, ox, oz) {
      knees ??= kneel(); riding = true;
      for (const k of knees) k.thigh.visible = true;
      d.legL.visible = d.legR.visible = false;
      root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ'); unturn.copy(root.quaternion).invert();
      to.set(0, HIP * size, 0).applyQuaternion(root.quaternion);
      root.position.set(pose.hip.x + ox, pose.hip.y, pose.hip.z + oz).sub(to);
      const q = pose.squash; d.body.scale.set(1 - q * .55, 1 + q, 1 - q * .55); d.body.position.set(0, 0, 0); d.body.rotation.set(0, 0, 0); d.chest.rotation.set(0, 0, 0);
      bendLeg(knees[0], pose.footA, ox, oz); bendLeg(knees[1], pose.footB, ox, oz);
      aim(d.armR, 1, pose.handA, ox, oz); aim(d.armL, -1, pose.handB, ox, oz);
      d.neck.rotation.set(pose.head, pose.turn ?? 0, 0);
      // The hair is one cap: more than a nudge and it lifts off her head.
      d.locks.rotation.set(clamp(pose.hair * .2, -.08, .1), 0, 0);
      if (d.pack) {
        // Lying back squashes the backpack against her, or it pokes through whatever she leans on.
        const lean = clamp(-pose.pitch * 2, 0, 1);
        d.pack.rotation.set(clamp(pose.hair * .5, -.25, .3) * (1 - lean), 0, 0);
        d.pack.position.set(0, .66 + .1 * lean, -.2 + .08 * lean); d.pack.scale.z = 1 - .5 * lean;
      }
    },
    /** Back on her own two feet. */
    rest() {
      if (!riding) return;
      riding = false;
      for (const k of knees) k.thigh.visible = false;
      d.legL.visible = d.legR.visible = true;
      for (const limb of [d.legL, d.legR, d.armL, d.armR]) limb.rotation.set(0, 0, 0);
      const yaw = Math.atan2(2 * (root.quaternion.w * root.quaternion.y + root.quaternion.x * root.quaternion.z), 1 - 2 * (root.quaternion.y * root.quaternion.y + root.quaternion.x * root.quaternion.x));
      root.rotation.set(0, yaw, 0, 'XYZ'); d.body.position.set(0, 0, 0); d.locks.rotation.set(0, 0, 0);
      if (d.pack) { d.pack.position.set(0, .66, -.2); d.pack.scale.z = 1; }
    },
  };
}
// Aims a hand at a spot beside the chest, stretching a little, `much` of the way there.
const REST = new T.Vector3(), SPOT = new T.Vector3(), AIM = new T.Quaternion();
function handTo(arm, s, much, x, y, z) {
  if (much < .001) return;
  SPOT.set(x, y, z).sub(arm.position); REST.set(s * .018, -.335, .035); const long = clamp(SPOT.length() / REST.length(), .72, 1.65);
  arm.quaternion.slerp(AIM.setFromUnitVectors(REST.normalize(), SPOT.normalize()), much); arm.scale.y += (long - arm.scale.y) * much;
}
export function doll(scene, id, extra) {
  const look = lookOf(id, extra), fae = id === 'fae', d = person(null, look), {root, body} = d; scene.add(root);
  const size = look.tall ?? 1, offset = (id.length * 1.7 + id.charCodeAt(0)) % 6, squash = spring(260, 15), sway = spring(110, 9), nod = spring(90, 8);
  let walk = 0, phase = 0, turnRate = 0, wasDown = true, air = 0, idle = 0, sung = 0;
  const reach = rider(d, look, size);
  return {
    root, pos: root.position, height: 1.75 * size,
    /** Sits, climbs or stands her exactly as a ride asks (see src/core/rider-pose.ts). */
    ride(pose, ox, oz, t) {
      reach.take(pose, ox, oz);
      const blinkAt = (t * .31 + offset * .37) % 1; d.eyes.scale.y = pose.shut || blinkAt < .035 ? .1 : pose.sat > .5 && pose.shut === undefined ? .7 : 1;
      d.mouth.scale.setScalar(.001); d.smile.scale.setScalar(1); d.spell(0, t); walk = air = 0; wasDown = true;
    },
    /** Where a rope leaves the bottom of a fist, in the world. */
    hand(out, left) { const arm = left ? d.armL : d.armR; arm.updateWorldMatrix(true, false); return arm.localToWorld(out.set(left ? -.018 : .018, -.405, .06)); },
    reset() { walk = phase = air = 0; wasDown = true; squash.reset(); sway.reset(); nod.reset(); },
    draw(dx, dz, t, dt, pose = {}) {
      reach.rest();
      const far = Math.hypot(dx, dz), speed = dt > 0 ? far / dt : 0, grounded = pose.grounded ?? true, sing = Math.max(pose.attackPose ?? 0, pose.specialPose ?? 0, pose.sing ?? 0);
      const want = far > 1e-4 && !pose.still ? Math.atan2(dx, dz) : pose.faceYaw ?? root.rotation.y, turn = Math.atan2(Math.sin(want - root.rotation.y), Math.cos(want - root.rotation.y));
      const step = turn * ease(15, dt); root.rotation.y += step; turnRate += (step / Math.max(dt, .001) - turnRate) * ease(10, dt);
      walk += (clamp(speed / 4.6, 0, 1.15) - walk) * ease(12, dt); air += (Number(!grounded) - air) * ease(18, dt); idle += (Number(walk < .06) - idle) * ease(4, dt); sung += (sing - sung) * ease(16, dt);
      const before = phase; phase += far / (size * (1.25 + .85 * Math.min(1, walk))) * TAU;
      if (grounded && !wasDown) { squash.kick(-3.4); nod.kick(3); } if (!grounded && wasDown) { squash.kick(2.6); nod.kick(-2); } wasDown = grounded;
      const s = Math.sin(phase), c = Math.cos(phase), breath = Math.sin(t * 2.1 + offset), g = walk * (1 - air), vy = pose.vy ?? 0;
      const q = squash.to(clamp(vy * .012, -.08, .08), dt) + .045 * g * Math.cos(phase * 2 + .5) + .008 * breath * idle;
      body.scale.set(1 - q * .55, 1 + q, 1 - q * .55);
      if (!d.sit) {
        body.position.y = .085 * g * Math.abs(c) + .02 * air;
        d.legL.rotation.x = -.92 * g * s - .5 * air; d.legR.rotation.x = .92 * g * s + .35 * air;
        d.legL.position.y = HIP + .07 * g * Math.max(0, c); d.legR.position.y = HIP + .07 * g * Math.max(0, -c);
        body.rotation.x = .17 * g + .1 * air - .05 * sung; body.rotation.z = .055 * g * s - clamp(turnRate * .016, -.16, .16);
      }
      d.chest.rotation.y = .16 * g * s; d.chest.rotation.z = .02 * Math.sin(t * 1.1 + offset) * idle;
      const lift = air * 1.25 + (pose.specialPose ?? 0) * 1.5 + (pose.arms ?? 0), talk = pose.talk ? .5 + .5 * Math.sin(t * 7 + offset) : 0;
      d.armL.rotation.x = .85 * g * s - .15 * sung; d.armR.rotation.x = -.85 * g * s - 1.15 * sung - talk * .5;
      d.armL.rotation.z = -.28 - .03 * breath - .22 * g - lift - .35 * sung; d.armR.rotation.z = .28 + .03 * breath + .22 * g + lift + .1 * sung + (pose.wave ? 2 + .35 * Math.sin(t * 9) : 0);
      d.armL.scale.set(1, 1, 1); d.armR.scale.set(1, 1, 1);
      // A throwing arm stretches a little, or a head this size would hide the hand.
      if (pose.toss) { const arm = pose.toss.left ? d.armL : d.armR; arm.scale.set(1.25, 1.55, 1.25); arm.rotation.x = pose.toss.x; arm.rotation.z = pose.toss.left ? -pose.toss.z : pose.toss.z; }
      const h = pose.hood; if (h && d.hood) {
        const [cowl, curls, specs] = d.hood, held = h.reach * (1 - h.back * .35);
        cowl.rotation.x = -1.75 * h.back; cowl.scale.set(1 - .12 * h.back, 1 - .58 * h.back, 1 - .42 * h.back);
        curls.visible = h.back > .15; curls.scale.setScalar(.82 + .18 * h.back);
        specs.visible = h.glasses > .02; specs.scale.setScalar(.6 + .4 * h.glasses); specs.position.y = HEAD * .92 - .55 * (1 - h.glasses); specs.position.z = .1 * (1 - h.glasses);
        const face = h.wipe + h.don; d.armL.rotation.y = d.armR.rotation.y = 0;
        for (const s of [-1, 1]) handTo(s < 0 ? d.armL : d.armR, s, h.reach, s * (.4 - .04 * h.back), 1.26 - .08 * h.back, .2 - .5 * h.back);
        handTo(d.armR, 1, face, .08 + .1 * h.don + .07 * Math.sin(t * 11) * h.wipe, 1.22, .4);
      }
      const trail = nod.to(-.1 * g + vy * .03, dt), swing = sway.to(-turnRate * .035 + .1 * g * s, dt);
      d.neck.rotation.x = -.1 * g + trail * .5 - .16 * sung + .02 * breath + (pose.look?.[0] ?? 0) + .22 * (h?.wipe ?? 0); d.neck.rotation.y = -.1 * g * s + .14 * Math.sin(t * .43 + offset * 2) * idle + (pose.look?.[1] ?? 0); d.neck.rotation.z = .05 * Math.sin(t * .7 + offset) * idle - swing * .25;
      d.locks.rotation.z = swing * .4; d.locks.rotation.x = clamp(-trail * .3, -.16, .16); d.locks.scale.y = 1 - q * .4;
      if (d.pack) { d.pack.rotation.x = clamp(trail * .8, -.3, .4) + .05 * g * c; d.pack.rotation.z = swing * .5; d.pack.position.y = .66 - clamp(vy * .01, -.05, .05); }
      const blinkAt = (t * .31 + offset * .37) % 1, shut = blinkAt < .035 || blinkAt > .07 && blinkAt < .085 && fae; d.eyes.scale.y = shut || pose.shut ? .1 : pose.happy ? .45 : 1; d.eyes.position.y = HEAD * .92 - .01;
      const open = Math.max(sung * (.7 + .3 * Math.sin(t * 13)), talk * .7); d.mouth.scale.setScalar(Math.max(.001, open)); d.smile.scale.setScalar(open > .15 ? .001 : 1);
      const wild = pose.wild ?? 0; d.spell(wild, t); if (wild > .02) { body.rotation.z += .06 * wild * Math.sin(t * 7); d.neck.rotation.z += .08 * wild * Math.sin(t * 5.8); body.position.y += .05 * wild * Math.abs(Math.sin(t * 6.4)); }
      return grounded && Math.floor(before / Math.PI) !== Math.floor(phase / Math.PI) && walk > .15; // a footfall
    },
  };
}

// ---------- cats and other four-legged friends ----------
const PELTS = {
  maddie: {coat: 0xe8893a, stripe: 0xb8561f, cream: 0xffeccb, eye: 0x4f9a4c, collar: 0x4a7fd0},
  cat: {coat: 0xb8a8a0, stripe: 0x7a6a70, cream: 0xfff1e0, eye: 0xd9a030},
  raccoon: {coat: 0x8a8494, stripe: 0x4a4456, cream: 0xe9e2dc, eye: 0x2b1a1c, mask: true, size: 1.12},
};
export function pet(scene, kind) {
  const look = PELTS[kind], {coat, stripe, cream} = look, root = new T.Group(), body = new T.Group(); root.add(body); scene.add(root); reseed(31);
  const fur = {hair: 2300, len: .042, wide: .0034}, tabby = (x, y, z) => y < -.08 && z > -.1 ? cream : !look.mask && Math.sin(z * 34 + Math.abs(x) * 5) > .62 && y > -.03 ? stripe : coat;
  const trunk = part(body, [0, .37, 0], b => b.add(ball(.185, .175, .31, 24), {color: tabby, ...fur}));
  const paws = [[.1, .17], [-.1, .17], [.1, -.18], [-.1, -.18]].map(([x, z]) => part(body, [x, .33, z], b => { b.add(yarn([[0, .02, 0], [0, -.13, 0], [0, -.26, .01]], .074, {ply: 0, around: 10, step: .025}), {color: coat, ...fur}); if (z < 0) b.add(ball(.105, .14, .15, 12), {color: coat, at: [Math.sign(x) * .03, -.02, .02], ...fur}); b.add(ball(.082, .052, .1, 10), {color: look.mask ? stripe : cream, at: [0, -.28, .025], ...SHORT}); }));
  const neck = part(body, [0, .52, .24], b => b.within({at: [0, .17, .05]}, () => {
    b.add(ball(.265, .225, .225, 26), {color: (x, y, z) => { if (look.mask) return z > .06 && y < .06 && y > -.07 && Math.abs(x) > .05 ? stripe : z > .08 && y > -.1 || z > 0 && y > .02 && y < .11 ? cream : coat; return z > .1 && y < -.01 - Math.abs(x) * .3 ? cream : y > .07 && Math.abs(Math.sin(x * 24)) > .8 ? stripe : coat; }, ...fur});
    b.add(ball(.085, .055, .045, 12), {color: cream, at: [0, -.065, .2], ...SHORT}); b.add(ball(.026, .02, .018, 8), {color: look.mask ? INK : 0xe97a7a, at: [0, -.03, .258]});
    b.add(yarn([[-.045, -.085, .245], [-.02, -.095, .258], [0, -.075, .262], [.02, -.095, .258], [.045, -.085, .245]], .0065, {ply: 0, around: 6}), {color: 0x7a3a34});
    for (const s of [-1, 1]) {
      b.add(spin([[.1, 0], [.082, .06], [.045, look.mask ? .1 : .13], [.005, look.mask ? .12 : .18]], {detail: 12, oval: .55}), {color: coat, at: [s * .155, .14, 0], turn: [0, 0, -s * .3], ...fur}); b.add(ball(.042, .058, .02, 8), {color: 0xf2a0a0, at: [s * .165, .2, .038], turn: [-.1, 0, -s * .3]});
      for (const k of [-1, 1]) b.add(yarn([[s * .1, -.06 + k * .012, .225], [s * .27, -.055 + k * .032, .2]], .0055, {ply: 0, around: 4, step: .1}), {color: 0xfffaf0});
    }
  }));
  const eyes = part(neck, [0, .185, .05], b => { for (const s of [-1, 1]) { b.add(ball(.041, .05, .02, 12), {color: look.mask ? cream : look.eye, at: [s * .098, 0, .194], turn: [0, s * .4, 0]}); b.add(ball(.026, .042, .02, 10), {color: INK, at: [s * .096, 0, .204], turn: [0, s * .4, 0]}); b.add(ball(.011), {color: 0xffffff, at: [s * .094 - .008, .018, .222], kind: 'glow'}); } });
  if (look.collar) { part(neck, [0, .0, .0], b => { b.add(yarn(ringPoints(.155, [0, 0, 0], 12), .03, {closed: true}), {color: look.collar, kind: 'yarn', ...SHORT}); star(b, {at: [0, -.045, .18], turn: [1.35, 0, 0]}, .055); }); }
  const tail = []; let from = part(body, [0, .43, -.27], () => {});
  for (let i = 0; i < 6; i++) { const seg = part(from, i ? [0, 0, -.095] : [0, 0, 0], b => b.add(ball((look.mask ? .092 : .064) - i * .004, (look.mask ? .092 : .064) - i * .004, .1, 12), {color: i === 5 && !look.mask ? cream : i % 2 ? stripe : coat, at: [0, 0, -.05], ...fur})); tail.push(seg); from = seg; }
  const size = look.size ?? 1, spell = spellbound(root, neck, [[-.098, .185, .262], [.098, .185, .262]], 1.1); root.scale.setScalar(size);
  let phase = 0, walk = 0, turnRate = 0, sit = 0, rest = 0, nap = 0;
  let riding = false;
  const reachTo = new T.Vector3(), PAW = new T.Vector3(0, -.28, .025), rest3 = new T.Vector3();
  // A front paw stretched to a spot in the world, such as a handle.
  const hold = (paw, spot, ox, oz) => {
    body.worldToLocal(root.parent.localToWorld(reachTo.set(spot.x + ox, spot.y, spot.z + oz))).sub(paw.position);
    paw.scale.y = clamp(reachTo.length() / PAW.length(), .6, 1.35);
    paw.quaternion.setFromUnitVectors(rest3.copy(PAW).normalize(), reachTo.normalize());
  };
  // Asleep they are one round loaf of cat, tail round the front and chin on top.
  let bun = null, lids = null;
  const curl = () => {
    const arc = (from, to, r, y, n = 14) => Array.from({length: n}, (_, i) => { const a = from + (to - from) * i / (n - 1); return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    lids = part(neck, [0, .185, .05], b => { for (const s of [-1, 1]) b.add(yarn([[s * .055, .005, .212], [s * .098, -.022, .212], [s * .14, .008, .195]], .012, {ply: 0, around: 6}), {color: INK}); });
    return part(body, [0, 0, 0], b => {
      b.add(ball(.37, .21, .31, 26), {color: (x, y, z) => Math.sin(x * 26 + Math.sin(z * 9)) > .5 && y > -.04 ? stripe : coat, at: [0, .19, -.06], ...fur});
      b.add(yarn(arc(-1.9, 1.15, .37, .08), .07, {ply: 0, around: 12, step: .025}), {color: x => x > .2 ? cream : Math.sin(x * 30) > .2 ? stripe : coat, ...fur});
    });
  };
  const letGo = () => { for (const i of [0, 1]) { paws[i].rotation.set(0, 0, 0); paws[i].scale.y = 1; } };
  const me = {
    root, pos: root.position, height: .95 * size, reset() { phase = walk = rest = 0; },
    /** Sat on a seat, or trotting over to it, as a ride asks. */
    ride(pose, ox, oz, t, dt) {
      const x = pose.hip.x + ox, z = pose.hip.z + oz, up = pose.sat > .5;
      const dx = riding && !up ? x - root.position.x : 0, dz = riding && !up ? z - root.position.z : 0;
      if (up) sit = 1; else letGo();
      me.draw(dx, dz, t, dt, {sit: up, faceYaw: pose.yaw, riding: true}); riding = true;
      root.position.set(x, pose.hip.y - .47 + .35 * pose.sat, z); root.rotation.set(pose.pitch * pose.sat * .5, pose.yaw, 0, 'YXZ');
      if (!up) return;
      // Up on her haunches, front paws on the handle.
      root.updateWorldMatrix(true, true); hold(paws[0], pose.handA, ox, oz); hold(paws[1], pose.handB, ox, oz);
    },
    draw(dx, dz, t, dt, pose = {}) {
      if (riding && !pose.riding) { riding = false; letGo(); root.rotation.set(0, pose.faceYaw ?? 0, 0, 'XYZ'); }
      const far = Math.hypot(dx, dz), want = far > 1e-4 ? Math.atan2(dx, dz) : pose.faceYaw ?? root.rotation.y, turn = Math.atan2(Math.sin(want - root.rotation.y), Math.cos(want - root.rotation.y)), step = turn * ease(12, dt);
      root.rotation.y += step; turnRate += (step / Math.max(dt, .001) - turnRate) * ease(8, dt); walk += (clamp(far / Math.max(dt, .001) / 4.2, 0, 1.1) - walk) * ease(11, dt); rest = walk < .05 ? rest + dt : 0;
      nap += (Number(pose.nap === true) - nap) * (pose.nap && !nap ? 1 : ease(6, dt)); sit += (Number(!pose.nap && (rest > .7 || pose.sit === true)) - sit) * ease(6, dt); phase += far / size / 1.15 * TAU;
      const s = Math.sin(phase), run = walk;
      paws[0].rotation.x = .9 * run * s; paws[1].rotation.x = -.9 * run * s; paws[2].rotation.x = -.9 * run * s - 1.25 * sit; paws[3].rotation.x = .9 * run * s - 1.25 * sit;
      const bat = pose.bat ?? 0; paws[0].rotation.x -= 2.4 * bat; if (!riding) { paws[0].rotation.z = .12 * bat; paws[0].scale.y = 1 + .3 * bat; }
      paws[2].position.y = paws[3].position.y = .33 - .2 * sit; body.position.y = .06 * run * Math.abs(Math.cos(phase)); body.rotation.x = .07 * run * Math.sin(phase * 2);
      trunk.rotation.x = -.62 * sit; trunk.position.set(0, .37 - .04 * sit, -.05 * sit); neck.position.set(0, .52 + .1 * sit, .24 - .1 * sit); trunk.scale.y = 1 + .02 * Math.sin(t * 2.2);
      neck.rotation.x = -.05 * run * s + .03 * Math.sin(t * 1.3); neck.rotation.z = .1 * Math.sin(t * .6) * sit; neck.rotation.y = .25 * Math.sin(t * .37) * sit + clamp(turnRate * .05, -.4, .4);
      tail[0].position.y = 0; tail.forEach((seg, i) => { seg.rotation.x = (i ? .24 : .55 - .5 * sit) + .1 * Math.sin(t * 2.3 - i * .7); seg.rotation.y = (.13 + .1 * sit) * Math.sin(t * 1.9 - i * .8) - clamp(turnRate * .03, -.3, .3); });
      const b = (t * .27 + .3) % 1; eyes.scale.y = b < .04 || pose.happy || nap > .5 ? .12 : 1;
      const curled = nap > .5; if (curled) bun ??= curl();
      if (bun) { bun.visible = curled; trunk.visible = tail[0].visible = eyes.visible = !curled; for (const paw of paws) paw.visible = !curled; lids.visible = curled; }
      if (curled) { bun.scale.y = 1 + .04 * Math.sin(t * 1.9); neck.position.set(-.1, .15, .2); neck.rotation.set(.12, -.1, .38); }
      const wild = pose.wild ?? 0; spell(wild, t); if (wild > .02) { body.rotation.z = .09 * wild * Math.sin(t * 7); body.position.y += .08 * wild * Math.abs(Math.sin(t * 6)); } else body.rotation.z = 0;
    },
  };
  return me;
}

// ---------- the Fountain Frog, very full of fizz ----------
export function frog(scene) {
  const root = new T.Group(), body = new T.Group(); root.add(body); scene.add(root); reseed(77);
  const G = 0x5fa850, D = 0x3f8248, fur = {hair: 1900, len: .034, wide: .0034};
  const belly = part(body, [0, .4, 0], b => {
    b.add(ball(.42, .34, .38, 28), {color: (x, y, z) => z > .12 && y < .12 - x * x ? 0xf6efc0 : Math.sin(x * 19) * Math.sin(z * 17 + y * 9) > .62 && y > .04 ? D : G, ...fur});
    for (const s of [-1, 1]) dot(b, [s * .27, .07, .29], .055, 0xf2949a, {turn: [0, s * .75, 0]});
  });
  const ring = part(body, [0, .23, 0], b => { b.add(yarn(ringPoints(.41, [0, 0, 0], 16), .085, {closed: true, ply: 0, around: 16}), {color: x => Math.floor((x + 2) * 5) % 2 ? 0xf8c23a : 0xfff1cf, kind: 'knit', uv: .8, ...fur}); });
  const eyes = part(body, [0, .73, .1], b => { for (const s of [-1, 1]) { b.add(ball(.125, .125, .12, 16), {color: G, at: [s * .18, 0, 0], ...fur}); b.add(ball(.088, .092, .05, 14), {color: 0xfffaf0, at: [s * .185, .012, .085]}); } });
  const calmEyes = part(eyes, [0, 0, 0], b => { for (const s of [-1, 1]) { b.add(ball(.062, .07, .03, 12), {color: INK, at: [s * .18, .012, .12], kind: 'wood'}); b.add(ball(.014), {color: 0xffffff, at: [s * .18 - .014, .034, .15], kind: 'glow'}); } });
  const dizzy = [-1, 1].map(s => part(eyes, [s * .185, .012, .14], b => b.add(yarn(Array.from({length: 15}, (_, i) => [Math.cos(i * .85) * (.005 + i * .0048), Math.sin(i * .85) * (.005 + i * .0048), 0]), .009, {ply: 0, around: 6, step: .012}), {color: 0x7a4fb0})));
  const smile = part(body, [0, .5, .35], b => b.add(yarn([[-.16, .05, -.03], [-.08, 0, .02], [0, -.012, .035], [.08, 0, .02], [.16, .05, -.03]], .012, {ply: 0}), {color: 0x2f5a38}));
  const mouth = part(body, [0, .5, .34], b => { b.add(ball(.14, .1, .06, 14), {color: 0x7a2a38}); b.add(ball(.08, .04, .05, 10), {color: 0xf2949a, at: [0, -.045, .03]}); });
  const legs = [-1, 1].map(s => part(body, [s * .42, .16, .06], b => { b.add(ball(.13, .17, .2, 14), {color: G, ...fur}); for (const k of [-1, 0, 1]) b.add(ball(.05, .032, .12, 10), {color: 0x8fc860, at: [s * .05 + k * .07, -.13, .17], turn: [0, k * .4, 0], ...SHORT}); }));
  const hands = [-1, 1].map(s => part(body, [s * .3, .38, .24], b => { b.add(yarn([[0, 0, 0], [s * .06, -.1, .06], [s * .02, -.17, .1]], .05, {ply: 0}), {color: G, ...fur}); b.add(ball(.06, .045, .06, 10), {color: 0x8fc860, at: [s * .02, -.18, .11], ...SHORT}); }));
  // Fizz is a drift of pompoms that settles as the frog does.
  const fizz = Array.from({length: 9}, (_, i) => part(root, [0, 0, 0], b => b.add(ball(.05 + i % 3 * .016, undefined, undefined, 10), {color: [0xf29bc0, 0xb79ade, 0x7fd0c8][i % 3], hair: 3600, len: .07, wide: .004})));
  const squash = spring(190, 9); let yaw = 0, wild = 1;
  return {
    root, pos: root.position, height: 1.3, kick: n => squash.kick(n), reset() { squash.reset(); },
    draw(t, calm, {x = 0, z = 1, charge = 0, pop = 0, flinch = 0, dt = 1 / 60} = {}) {
      wild += (1 - calm - wild) * ease(4, dt); const want = Math.atan2(x, z); yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * ease(6, dt); root.rotation.y = yaw + .12 * wild * Math.sin(t * 9);
      const bounce = Math.abs(Math.sin(t * (2.2 + 3.2 * wild))) * wild, q = squash.to(-.22 * charge + .3 * pop, dt) + .07 * wild * Math.sin(t * (4.4 + 6.4 * wild)) + .025 * Math.sin(t * 2) * calm;
      body.position.y = .15 * bounce + .5 * Math.sin(Math.PI * clamp(pop, 0, 1)); body.scale.set(1 - q * .6 + .1 * charge, 1 + q, 1 - q * .6 + .1 * charge); body.rotation.z = .09 * wild * Math.sin(t * 5.5) + .05 * calm * Math.sin(t * 1.4) ; body.rotation.x = -.28 * flinch;
      const open = clamp(charge * .5 + pop + .35 * wild * (.5 + .5 * Math.sin(t * 8)) + flinch * .4, 0, 1.2); mouth.scale.set(.5 + .5 * open, Math.max(.001, open), 1); mouth.visible = open > .08; smile.visible = !mouth.visible;
      dizzy.forEach((e, i) => { e.visible = wild > .35; e.rotation.z = t * (i ? -5 : 5); e.scale.setScalar(.9 + .15 * Math.sin(t * 6 + i)); }); calmEyes.visible = wild <= .35;
      eyes.scale.y = calm > .9 ? .78 + .05 * Math.sin(t * 1.3) : (t * .4) % 1 < .03 ? .2 : 1; eyes.position.y = .73 + .02 * Math.sin(t * 7) * wild; belly.scale.setScalar(1 + .16 * charge); ring.rotation.y = t * .8 * wild; ring.position.y = .23 + .04 * Math.sin(t * 6) * wild;
      legs.forEach((l, i) => { l.rotation.x = pop * .9; l.position.y = .16 + .03 * wild * Math.sin(t * 11 + i * 3); }); hands.forEach((h, i) => { h.rotation.x = -.6 * charge - 1.3 * pop - .5 * wild * (.5 + .5 * Math.sin(t * 10 + i * 3)); });
      fizz.forEach((f, i) => { const u = (t * (.24 + i * .013) + i * .37) % 1, a = i * 2.4 + t * .9, r = .78 + .16 * Math.sin(i * 3); f.position.set(Math.cos(a) * r, .25 + u * 1.5, -Math.abs(Math.sin(a)) * r); f.scale.setScalar(Math.max(.001, wild * Math.sin(u * Math.PI) * 1.15)); });
      root.updateMatrixWorld();
    },
  };
}
export {ringPoints, star, part, spring, ease, clamp, FUZZ, SHORT};
