import {TILE, ball, blend, pillow, surface, yarn} from './knit.js';
import {FUZZ, ringPoints} from './dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, windowPane} from './sets.js';
import {button, cord, cushion} from './furnish.js';

// Meadow Park's own pieces: the tree house, fences, planters and the picnic.
// They are stood where the park's footprints say, in world metres. The park is
// the heaviest place to draw, so their fibres are long and few.
const TAU = Math.PI * 2;
const THIN = {hair: 90, len: .06, wide: .0075};
const body = (b, w, h, d, at, color, more = {}) => cushion(b, w, h, d, at, color, {...THIN, ...more});
const line = (b, points, r, color, more = {}) => cord(b, points, r, color, {hair: 110, ply: r < .03 ? 0 : 2, around: r < .03 ? 5 : r < .09 ? 8 : 12, step: Math.max(.07, r * 1.6), ...more});

const BARK = 0x88634b, PLASTER = 0xf0d09c, TIMBER = 0xa57652, DECKING = 0xc4955f, SHINGLE = [0xc26d58, 0xd17e63, 0xb45f50];

function lookoutRoof(b, [x, y, z], wide, deep, tall) {
  const spread = k => { const e = Math.sqrt(Math.max(0, 1 - Math.abs(k) ** 4.5)); return [e, e > .02 ? .35 + .65 * e : 0]; };
  b.add(surface(28, 18, (a, v, out) => { const k = a * 2 - 1, [, s] = spread(k), th = v * Math.PI; out.set(k * wide / 2, Math.sin(th) ** .85 * tall * s, Math.cos(th) * deep / 2 * s); }, (a, v) => [a * wide / TILE, v * (deep / 2 + tall) * 1.5 / TILE]),
    {color: (px, py) => SHINGLE[Math.floor(py / .27 + 3) % 3], kind: 'knit', uv: .45, at: [x, y, z], ...FUZZ, hair: 120, len: .1, wide: .009});
  const eave = Array.from({length: 28}, (_, i) => { const a = i / 28 * TAU, c = Math.cos(a), s = Math.sin(a); return [x + Math.sign(c) * Math.abs(c) ** .4 * (wide / 2 - .05), y, z + Math.sign(s) * Math.abs(s) ** .4 * (deep / 2 - .05)]; });
  line(b, eave, .11, CREAM, {closed: true, ply: 3, around: 12, step: .14});
}

/** The tree house on its footprint, `w` wide, its deck coming out to `front`: a
 * special thing, knitted while everything round it is soft felt. */
export function treeHouse(b, {x, z, front, w}) {
  b.asWritten(() => {
    const trunk = x - 1.15, mid = x + .15, house = front - .95;
    // the big trunk and its roots
    line(b, [[trunk, -.05, z - .36], [trunk + .08, 1.2, z - .36], [trunk - .05, 2.4, z - .42], [trunk, 3.5, z - .38]], .46, BARK, {ply: 5, around: 22, twist: .7, step: .2, hair: 300});
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4, c = Math.cos(a), s = Math.sin(a); line(b, [[trunk + c * .25, .7, z - .36 + s * .2], [trunk + c * .6, .2, z - .36 + s * .45], [trunk + c * .95, .03, z - .36 + s * .7]], .16, blend(BARK, DARKWOOD, .5), {taper: .45}); }
    // deck, rail and ladder
    body(b, w + .15, .18, 1.72, [x, 1.42, front - .82], DECKING);
    for (const dz of [-.4, .02, .44]) line(b, [[x - w / 2, 1.52, front - .82 + dz], [x + w / 2, 1.52, front - .82 + dz]], .02, DARKWOOD);
    line(b, [[x - w / 2 - .06, 1.42, front + .07], [x + w / 2 + .06, 1.42, front + .07]], .08, CREAM);
    for (let i = 0; i < 5; i++) { const px = x - w / 2 + .55 + i * ((w - 1.1) / 4); line(b, [[px, .98, front + .02], [px, 1.72, front + .02]], .08, TIMBER); b.add(ball(.1, .1, .1, 10), {color: CREAM, at: [px, 1.76, front + .02], ...FUZZ, hair: 300}); }
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2 - .12);
      line(b, [[px, 1.5, front - .1], [px, 2.38, front - .1]], .07, TIMBER);
      line(b, [[px, 2.34, front + .02], [px, 2.34, front - .94]], .055, DECKING);
      b.add(ball(.11, .11, .11, 10), {color: GOLD, at: [px, 2.46, front - .1], ...FUZZ, hair: 500});
    }
    for (const s of [-1, 1]) line(b, [[-3.9 + s * .23, .03, front - .09], [-3.9 + s * .23, 1.53, front + .33]], .045, DARKWOOD);
    for (let k = 0; k < 5; k++) line(b, [[-4.18, .28 + k * .27, front - .03 + k * .078], [-3.62, .28 + k * .27, front - .03 + k * .078]], .042, DECKING);

    // the house: a stuffed body, timbered, with a lit window, a door and a dormer
    body(b, 4.1, 1.85, 1.25, [mid, 2.55, house], PLASTER);
    line(b, [[mid - 2.08, 1.68, front - .28], [mid + 2.08, 1.68, front - .28]], .085, TIMBER);
    for (const s of [-1, 0, 1]) line(b, [[mid + s * 1.9, 1.65, front - .3], [mid + s * 1.9, 3.45, front - .3]], .075, TIMBER);
    windowPane(b, x - .95, 2.64, front - .29, .76, .7, 0x77a8a4, () => 0xffe5a8);
    line(b, [[x - 1.4, 2.22, front - .2], [x - .5, 2.22, front - .2], [x - .5, 3.06, front - .2], [x - 1.4, 3.06, front - .2]], .07, 0x77a8a4, {closed: true, tension: .12, hair: 300});
    body(b, .95, 1.6, .1, [x + .62, 2.4, front - .3], 0x8a5e4a);
    line(b, [[x + .1, 1.62, front - .22], [x + .1, 2.95, front - .22], [x + .24, 3.22, front - .22], [x + 1, 3.22, front - .22], [x + 1.14, 2.95, front - .22], [x + 1.14, 1.62, front - .22]], .065, CREAM, {tension: .3});
    b.add(ball(.16, .18, .04, 12), {color: 0xffdf9b, kind: 'glow', at: [x + .62, 2.72, front - .235]});
    line(b, ringPoints(.18).map(([u, , v]) => [x + .62 + u, 2.72 + v * 1.1, front - .21]), .03, CREAM, {closed: true});
    button(b, [x + .92, 2.34, front - .22], .08);
    b.add(ball(.3, .3, .05, 18), {color: 0xffe5a8, kind: 'glow', at: [mid, 3.9, front - .2]});
    line(b, ringPoints(.33).map(([u, , v]) => [mid + u, 3.9 + v, front - .16]), .06, TIMBER, {closed: true});
    for (const across of [[[-.3, 0], [.3, 0]], [[0, -.3], [0, .3]]]) line(b, across.map(([u, v]) => [mid + u, 3.9 + v, front - .14]), .024, TIMBER);

    lookoutRoof(b, [mid, 3.44, house], 5.35, 2.5, 1.52);
    for (let k = -4; k <= 4; k++) b.add(ball(.11, .1, .11, 8), {color: 0xe2bd93, at: [mid + k * .55, 3.34, front + .14], ...FUZZ, hair: 300});
    // chimney
    b.add(yarn([[x + 1.3, 4.2, front - 1.45], [x + 1.3, 5.3, front - 1.45]], .26, {ply: 0, around: 14, step: .16}), {color: 0xa56a55, kind: 'knit', uv: .6, ...THIN});
    line(b, ringPoints(.27, [x + 1.3, 5.32, front - 1.45]), .1, CREAM, {closed: true});
    // vines hung with pompoms under the deck
    for (let i = 0; i < 5; i++) { const px = x - 2.6 + i * 1.15; line(b, [[px, 1.36, front + .08], [px + .05, 1.1, front + .16], [px, .94, front + .1]], .028, 0x7a8f5e); b.add(ball(.09, .095, .09, 10), {color: i % 2 ? 0xff9fb3 : 0xfff0c2, at: [px, .92, front + .1], ...FUZZ, hair: 300}); }
  });
}

/** A run of twisted rails between posts, from `a` to `c` on the ground. */
export function fenceRun(b, a, c, color) {
  const long = Math.hypot(c.x - a.x, c.z - a.z), n = Math.max(2, Math.round(long / .72));
  const at = (u, y) => [a.x + (c.x - a.x) * u, y, a.z + (c.z - a.z) * u];
  for (let i = 0; i < n; i++) { const [x, , z] = at(i / (n - 1), 0); fencePost(b, {x, z}, color); }
  for (const y of [.38, .68]) line(b, [at(0, y), at(.5, y - .025), at(1, y)], .048, color);
}
export function fencePost(b, {x, z}, color, fat = .062) {
  line(b, [[x, 0, z], [x, .45, z], [x, .9, z]], fat, color);
  b.add(ball(fat * 1.4, fat * 1.4, fat * 1.4, 8), {color, at: [x, .96, z], ...FUZZ, hair: 300});
}

/** A knitted trough; its flowers are planted in it by whoever stands it. */
export function planter(b, x, z, w, d, ry = 0) {
  b.within({at: [x, 0, z], turn: [0, ry, 0]}, () => {
    body(b, w, .44, d, [0, .27, 0], 0xbc8f66);
    line(b, [[-w / 2 + .03, .5, -d / 2 + .03], [w / 2 - .03, .5, -d / 2 + .03], [w / 2 - .03, .5, d / 2 - .03], [-w / 2 + .03, .5, d / 2 - .03]], .055, CREAM, {closed: true, tension: .12});
    line(b, [[-w / 2, .27, d / 2 + .015], [w / 2, .27, d / 2 + .015]], .03, CORAL);
    b.add(ball(w / 2 - .09, .04, d / 2 - .07, 12), {color: 0x6a4a38, at: [0, .49, 0], ...THIN});
  });
}

// A woven basket: ring on ring of yarn, with a handle over it.
function wicker(b, [x, y, z], w, h, d, color = 0xd09a5e) {
  const rows = Math.max(3, Math.round(h / .09));
  for (let k = 0; k < rows; k++) { const s = .86 + .14 * (k / (rows - 1)); line(b, ringPoints(w / 2 * s, [x, y + .05 + k * (h / rows), z], 16, d / w), .056, k % 2 ? blend(color, DARKWOOD, .3) : color, {closed: true, twist: 1.6, hair: 180}); }
  line(b, ringPoints(w / 2, [x, y + h + .04, z], 16, d / w), .06, CREAM, {closed: true});
  line(b, [[x - w * .38, y + h, z], [x - w * .24, y + h + .36, z], [x, y + h + .46, z], [x + w * .24, y + h + .36, z], [x + w * .38, y + h, z]], .055, color);
}
const fruit = (b, at, r, color) => { b.add(ball(r, r * .92, r, 12), {color, at, kind: 'knit', uv: .7, ...FUZZ, hair: 900}); b.add(yarn([[at[0], at[1] + r * .8, at[2]], [at[0] + r * .15, at[1] + r * 1.3, at[2]]], r * .1, {ply: 0, around: 5}), {color: DARKWOOD, kind: 'yarn'}); };

/** The basket of apples that stands by the fence. */
export function fruitBasket(b, x, z) {
  wicker(b, [x, 0, z], 1.3, .36, .72);
  [[-.3, 0xe0584a, .19], [.1, 0xf4b81e, .16], [.38, 0x8fbf6a, .14]].forEach(([dx, color, r]) => fruit(b, [x + dx, .38, z], r, color));
}

/** A checked blanket with the hamper, some fruit and two breadsticks on it. */
export function picnic(b, x, z) {
  const check = (px, pz) => (Math.floor((px + 9) / .38) + Math.floor((pz + 9) / .38)) % 2 ? 0xf2a9a4 : 0xffecc6;
  b.add(pillow(3.2, .05, 2.25, .025, 0, .19), {color: (px, py, pz) => check(px, pz), kind: 'knit', uv: .8, at: [x, .04, z], ...THIN, hair: 140});
  line(b, [[x - 1.57, .06, z - 1.1], [x + 1.57, .06, z - 1.1], [x + 1.57, .06, z + 1.1], [x - 1.57, .06, z + 1.1]], .045, CORAL, {closed: true, tension: .1});
  wicker(b, [x - .55, .05, z], 1.15, .3, .68);
  body(b, .6, .07, .7, [x - .84, .42, z], CORAL, {uv: .7});
  button(b, [x - .84, .43, z + .37], .05, CREAM);
  fruit(b, [x + .35, .18, z + .2], .15, 0xe0584a);
  fruit(b, [x + .7, .17, z - .13], .13, 0xf4b81e);
  for (let i = 0; i < 2; i++) line(b, [[x + .06 + i * .5, .11, z - .42], [x + .2 + i * .5, .11, z - .08]], .038, 0xd9a05a);
}
/** A low knitted cushion a sign stands on. */
export const footing = (b, x, z, w, d) => body(b, w, .2, d, [x, .1, z], 0xcbb9a0);
