import * as T from 'three';
import {eyes, joint, sculpt} from './party.js';
import {shade} from './paint.js';

// The people of Cloverhollow, sculpted with Fae's own tools (centimetres, one
// mesh per moving joint) from their painted sprites. Each has a silhouette you
// can name from across the plaza and one habit that is theirs.
const sides = [-1, 1], INK = 0x5b3530, CREAM = 0xfff3d6, GOLD = 0xf5c04e, BLUSH = 0xf18f80;
const blink = t => Math.min(1, .09 + Math.abs(t % 4.1 - 2.4) * 12);
const tint = (hex, k) => { const c = new T.Color(hex); return (k > 1 ? c.lerp(new T.Color(0xffffff), k - 1) : c.multiplyScalar(k)).getHex(); };

// Highlights warm up as they lighten; mixing in white would turn dark hair grey.
const sheen = hex => { const c = new T.Color(hex); return c.setRGB(c.r * 1.55 + .012, c.g * 1.38 + .006, c.b * 1.2).getHex(); };

const FOLK = {
  flora: {tall: 1.1, skin: 0xf8d0b4, hair: 0x8a4a3a, cut: 'bun', hat: 'straw', shirt: 0xf7e8c8, puff: true, apron: 0x93ad8a, bib: true, pants: 0x85533c, shoes: 0xd8923f, boots: true, habit: 'water', slim: .94},
  buster: {tall: 1.13, skin: 0xf3be94, hair: 0x7a4a33, cut: 'short', brows: 'thick', stache: 0x8a5233, hat: 'peak', hatColor: 0x8c82be, shirt: 0xf5ead6, sleeves: 'short', vest: 0x7faad4, pants: 0xb98f62, shoes: 0x7a4a35, habit: 'salute', slim: 1.12},
  sammy: {tall: .94, skin: 0xf8cba8, hair: 0x5e3a2c, cut: 'shaggy', grin: true, hat: 'cap', hatColor: 0x434a68, brim: 0xe9a540, shirt: 0xd9703f, stripes: CREAM, sleeves: 'short', pants: 0x6484a8, shorts: true, shoes: 0x5b958c, toes: true, phones: 0x4f9c98, prop: 'tickets', habit: 'bounce', slim: .96},
  gus: {tall: 1.08, skin: 0xf8cdb4, hair: 0xdedbd6, cut: 'tufts', stache: 0xf1eee8, hat: 'peak', hatColor: 0x6fa5d5, shirt: 0xd5e5f3, belt: 0x8b5a3c, pants: 0x485a7c, shorts: true, shoes: 0x7d4632, prop: 'satchel', habit: 'letter', slim: 1.2, belly: true},
  mom: {tall: 1.12, skin: 0xf9d3bc, hair: 0x8a5a3e, cut: 'sidetail', shirt: 0x5f8558, coat: 0xcc7a3c, skirt: 0x5f8558, apron: 0xf3ddb8, shoes: 0xa34f38, habit: 'wave', slim: 1},
  dad: {tall: 1.16, skin: 0xf2c197, hair: 0x5b4138, cut: 'tousled', brows: 'thick', glasses: 0x7a5238, square: true, shirt: 0xf6e6c8, collar: 0xfff9ed, vest: 0x6f8fb2, pants: 0xb99a72, cuffs: 0xd2b78f, shoes: 0x75503f, habit: 'nod', slim: 1.14},
  pippa: {tall: .93, skin: 0xa9623f, hair: 0x4f3029, cut: 'puffs', grin: true, bows: 0xf0c34e, shirt: 0xf5ead6, sleeves: 'short', dungarees: 0x6488b0, prop: 'book', scarf: 0xedbe48, pants: 0x6488b0, cuffs: 0xa9c0d8, shoes: 0xc99866, toes: true, habit: 'bounce', slim: 1},
  clara: {tall: 1.09, skin: 0xf9d2bc, hair: 0xa9553f, cut: 'bob', hat: 'slouch', hatColor: 0xf3e2c6, shirt: 0xd0963f, scarf: 0x86b9de, tail: true, pants: 0x3f4a6b, shoes: 0x80503a, boots: true, fleece: 0xf7ecd8, habit: 'sway', slim: 1.08},
  penny: {tall: 1.09, skin: 0xf9d0b3, hair: 0xdda050, cut: 'curltail', grin: true, hat: 'scarf', hatColor: 0x86c4b8, shirt: 0xf6d98a, apron: 0x9fd3cf, apronStripes: true, waveSide: -1, pants: 0x646b88, shoes: 0xc97f4c, habit: 'wave', slim: .96},
  milo: {tall: .94, skin: 0xf9d0b8, hair: 0x2f2c30, cut: 'curls', glasses: 0xa4473a, shirt: 0xdb9e3c, badge: 0xfff3d6, pants: 0x3f4a70, shorts: true, shoes: 0x6d9a68, toes: true, habit: 'nod', slim: .96},
  rosie: {tall: .88, skin: 0xf9d2bc, hair: 0x57382f, cut: 'buns', bows: 0xc93a30, shirt: 0xc93a30, coat: 0xc93a30, skirt: 0xf7ecd6, dots: 0x6b4038, prop: 'case', shoes: 0xf2be35, wellies: true, habit: 'bounce', slim: .9},
  sue: {tall: .98, skin: 0xf9cfb0, hair: 0xe8b765, cut: 'bob', band: 0x97683f, shirt: 0x4f8c8a, hood: true, badge: 0xffd15c, pack: true, pants: 0x6a86a6, shorts: true, socks: [0xf08a78, 0x62b6ba], shoes: 0x8a5a43, toes: true, habit: 'bounce', slim: .96},
  jordan: {tall: 1, skin: 0xf9cdaa, hair: 0x5a3a2d, cut: 'shaggy', grin: true, hat: 'beanie', hatColor: 0xc4652f, shirt: 0xf3e0c0, vest: 0xb9662f, quilt: true, cargo: true, pack: true, pants: 0x75744a, shoes: 0x854a2f, habit: 'nod', slim: 1.02},
  chef: {tall: 1.08, skin: 0xfad3b8, hair: 0xa2553a, cut: 'bob', hat: 'chef', hatColor: 0xfaebcf, shirt: 0xfbe6b4, collar: 0xfbe6b4, apron: 0xc84a3a, bib: true, pants: 0x7d7a50, shoes: 0xb5603a, habit: 'wave', slim: 1},
  barnaby: {tall: 1.08, skin: 0xf8cbae, hair: 0xdcdcdf, cut: 'tufts', brows: 'thick', stache: 0xf1efec, glasses: 0xd49a45, hat: 'cap', hatColor: 0xc48a4a, brim: 0xb0763c, shirt: 0xfbeed6, collar: 0xfbeed6, vest: 0xf0d6a4, coat: 0x809c68, pants: 0x8a5c40, shoes: 0x7a4c38, habit: 'nod', slim: 1.08},
  pippin: {tall: 1.1, skin: 0xf9ceb0, hair: 0x8a4f36, cut: 'tousled', brows: 'thick', shirt: 0xf6dcb4, collar: 0xf6dcb4, apron: 0x84966a, bib: true, badge: 0xd9423a, pants: 0xa8683a, shoes: 0x7d4e3a, habit: 'wave', slim: 1.04},
  marigold: {tall: 1.08, skin: 0xfad0b4, hair: 0xdf9c3e, cut: 'curls', band: 0xf6dc9c, shirt: 0x86985f, coat: 0xe07f58, skirt: 0x86985f, apron: 0xfaecca, bib: true, shoes: 0xb0643c, habit: 'sway', slim: .98},
  danny: {tall: .96, skin: 0xf9cbaa, hair: 0x91563a, cut: 'shaggy', shirt: 0x8fdcb8, collar: 0x8fdcb8, stripes: 0xf8e283, sleeves: 'short', pants: 0xc4965c, shorts: true, cuffs: 0xd0a468, socks: [0xfbf3e6, 0xfbf3e6], shoes: 0x78b2dc, toes: true, habit: 'bounce', slim: .96},
  poppy: {tall: .95, skin: 0xfacbae, hair: 0xb5663c, cut: 'bob', grin: true, bows: 0xf8d666, shirt: 0xf8ecd2, stripes: 0x62a694, sleeves: 'short', dungarees: 0xf0b040, pants: 0xf0b040, cuffs: 0xf6c866, shoes: 0x465680, toes: true, habit: 'bounce', slim: 1},
  teacher: {tall: 1.1, skin: 0xfad0b6, hair: 0x865440, cut: 'bun', glasses: 0xa87858, shirt: 0xfbf0dc, collar: 0xfbf0dc, coat: 0xdcb07a, skirt: 0x44648e, shoes: 0x74483a, habit: 'nod', slim: .94},
  nurse: {tall: 1.1, skin: 0xfad2b8, hair: 0xa8744e, cut: 'bun', shirt: 0x8fc0dc, collar: 0xfffaf0, sleeves: 'short', apron: 0xfffaf0, bib: true, badge: 0xdf5f5c, pants: 0x5f8fb0, shoes: 0xf6f1ea, habit: 'nod', slim: .94},
  'hooded-kid': {tall: .94, skin: 0xf9d0b8, hair: 0x2f2c30, cut: 'curls', shirt: 0x67438c, hood: true, hoodUp: true, badge: 0x5f9896, pants: 0x4a4358, shorts: true, socks: [0x51465a, 0x51465a], shoes: 0x5c4a70, toes: true, habit: 'bounce', slim: 1},
  'milo-hoodie': {tall: .94, skin: 0xf9d0b8, hair: 0x2f2c30, cut: 'curls', glasses: 0x98584a, shirt: 0x67388a, hood: true, badge: 0x5a9490, pants: 0x3e4870, shorts: true, cuffs: 0x56628a, socks: [0x4a4448, 0x4a4448], shoes: 0x4a464e, toes: true, habit: 'nod', slim: .96},
  leo: {tall: .94, skin: 0xfaceb0, hair: 0xbc5c30, cut: 'short', glasses: 0xa45a30, shirt: 0x7ba4a4, stripes: 0xfaeace, prop: 'book', pants: 0xc89c64, shorts: true, cuffs: 0xd4ac74, socks: [0xfbf3e6, 0xfbf3e6], shoes: 0x52688e, toes: true, habit: 'nod', slim: .98},
  bert: {tall: 1.12, skin: 0xf8c6aa, hair: 0xb8b2ae, cut: 'short', brows: 'thick', stache: 0xc6c0ba, shirt: 0x94a47a, collar: 0x94a47a, dungarees: 0x46608e, pants: 0x46608e, cuffs: 0x7c98bc, shoes: 0x8a4e36, boots: true, habit: 'wave', slim: 1.14},
  coach: {tall: 1.14, skin: 0xdc9a6c, hair: 0x5e4034, cut: 'short', brows: 'thick', shirt: 0x46a866, collar: 0x348a5c, badge: 0xf4d36a, stripes: 0xf4f0dc, sleeves: 'short', pants: 0x3f5f78, cuffs: 0xf4f0dc, shoes: 0xe9e2d6, habit: 'nod', slim: 1.04},
  maya: {tall: .95, skin: 0xc68052, hair: 0x5e3a30, cut: 'puffs', bows: 0x7ea2b8, shirt: 0x46507a, apron: 0xfad27c, bib: true, skirt: 0xfad27c, shoes: 0xee9a4c, toes: true, habit: 'sway', slim: .96},
  theo: {tall: .94, skin: 0xf9cbac, hair: 0x5c4036, cut: 'curls', grin: true, shirt: 0xfcf0dc, sleeves: 'short', apron: 0xa4d2b4, bib: true, pants: 0x3e5c98, shorts: true, cuffs: 0x7490c0, socks: [0xfbf3e6, 0xfbf3e6], shoes: 0xee9c50, toes: true, habit: 'bounce', slim: .94},
  'music-teacher': {tall: 1.1, skin: 0xfacdb0, hair: 0x74503c, cut: 'curls', grin: true, shirt: 0xf6b070, scarf: 0xc8a0b4, tail: true, pants: 0x62504a, shoes: 0x844a40, habit: 'sway', slim: .98},
  oliver: {tall: .6, skin: 0xfbd4be, hair: 0x9a6a4c, cut: 'tousled', shirt: 0xf8dc8c, collar: 0xfffaf0, dungarees: 0x7fb0cf, pants: 0x7fb0cf, shoes: 0xe2857a, habit: 'wave', slim: 1.1},
  // People under the chaos spell, once they are themselves again.
  'arcade-keeper': {tall: 1.14, skin: 0xf3bd98, hair: 0xd8a15c, cut: 'tousled', brows: 'thick', grin: true, glasses: 0x5b8f94, shirt: 0xfbeccb, collar: 0xfffaf0, vest: 0x7a6bb0, badge: 0xf4d36a, belt: 0x5c4470, pants: 0x4d5f86, cuffs: 0x7f92b8, shoes: 0xc06a4c, habit: 'nod', slim: 1.06},
  principal: {tall: 1.14, skin: 0xf3c4a4, hair: 0xc9c5c0, cut: 'tufts', brows: 'thick', stache: 0xe4e0da, glasses: 0x7a5238, shirt: 0xfff3dc, collar: 0xfff9ed, coat: 0x9b7657, belt: 0x5f3f31, pants: 0x4b466a, shoes: 0x5f3f31, habit: 'nod', slim: 1.1},
  'art-teacher': {tall: 1.08, skin: 0xf6caac, hair: 0x7b4b35, cut: 'bob', band: 0xe86a6a, shirt: 0xf5e7df, apron: 0x5d8fbd, bib: true, pants: 0x4c6a96, shoes: 0x6a4533, habit: 'sway', slim: .98},
  'taco-chef': {tall: 1.1, skin: 0xe7b38d, hair: 0x3d2b2b, cut: 'short', brows: 'thick', stache: 0x3d2b2b, hat: 'chef', hatColor: 0xfff6e4, shirt: 0xfff0d8, apron: 0xe0703c, bib: true, pants: 0x4c4857, shoes: 0x5a3d30, habit: 'wave', slim: 1.1},
  custodian: {tall: 1.1, skin: 0xeac3a2, hair: 0x9d8878, cut: 'short', stache: 0xb7a493, hat: 'cap', hatColor: 0xd9be7e, brim: 0xb99a58, shirt: 0x9fae8f, dungarees: 0x5f7d86, pants: 0x5f7d86, shoes: 0x4d3c32, habit: 'nod', slim: 1.08},
  'mill-keeper': {tall: 1.12, skin: 0x9b6b4d, hair: 0x4a352d, cut: 'short', brows: 'thick', stache: 0x4a352d, hat: 'peak', hatColor: 0xd8c8a2, shirt: 0xc9774f, apron: 0xe6dac2, bib: true, pants: 0x6b4f3f, shoes: 0x4a362d, habit: 'nod', slim: 1.12},
};
// The paintings stand squatter than Fae: short legs under a full body.
const LEG_CUT = 8;
export const hasFolk = id => Object.hasOwn(FOLK, id);

// A panel that hugs an elliptical body between two angles (0 is the front).
// rows: [height, half-width, half-depth, halfAngle, z]
function wrap(add, color, rows, lift = 1.1, centre = 0) {
  const n = 12, pos = [], idx = [];
  rows.forEach(([y, w, d, half, z = 0], i) => {
    for (let k = 0; k <= n; k++) { const a = Math.PI / 2 - centre + half * (1 - 2 * k / n); pos.push(Math.cos(a) * (w + lift), y, z + Math.sin(a) * (d + lift)); }
    if (i) for (let k = 0; k < n; k++) { const p = (i - 1) * (n + 1) + k, q = p + n + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  });
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
  if (g.attributes.normal.getZ(6) < 0 === Math.abs(centre) < 1) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  add(g, color);
}

function hair(o, {oval, profile, line}) {
  const h = o.hair, light = sheen(h);
  if (o.hoodUp) { for (const [x, y, z] of [[-21, 9, 25], [-9, 15, 29], [4, 16, 29.5], [16, 12, 27]]) profile(h, [[y + 12, 3, 3, x * .8, z - 6], [y + 5, 8, 6, x, z - 1], [y - 3, 6, 5, x * 1.05, z + .5], [y - 9, 0, 0, x * 1.2 + 3, z]]); return; } // the rest is tucked away
  const cap = (low = -21) => profile(h, [[35, 0, 0], [30, 22, 21, 0, -5], [20, 34, 30, 0, -6], [6, 38, 32, 0, -7], [-9, 36, 29, 0, -9], [low, 29, 21, 0, -12], [low - 6, 0, 0, 0, -13]], 22);
  // Combed strands keep the back of the head from reading as a helmet.
  if (!['curls', 'tufts', 'tousled', 'short'].includes(o.cut)) for (const x of [-24, -12, 0, 12, 24]) line(x % 24 ? light : tint(h, .86), 1, [x * .5, o.hat ? 14 : 27, -28 + Math.abs(x) * .2], [x * .95, 4, -38.5 + Math.abs(x) * .42], [x * 1.05, -14, -35 + Math.abs(x) * .4]);
  const fringe = side => { // swept locks, thick at the parting
    profile(h, [[34, 3, 4, 7 * side, 11], [26, 14, 10, 2 * side, 20], [17, 15, 10, -8 * side, 24], [9, 9, 7, -17 * side, 25], [1, 0, 0, -26 * side, 22]]);
    profile(light, [[33, 2, 3, 8 * side, 13], [25, 10, 8, 13 * side, 21], [15, 10, 8, 18 * side, 23], [6, 5, 5, 25 * side, 22], [-3, 0, 0, 30 * side, 18]]);
    line(light, 1, [-9 * side, 27, 28.5], [-15 * side, 21, 29.5], [-20 * side, 14, 28.5]);
  };
  const locks = length => { for (const s of sides) profile(h, [[22, 5, 8, s * 27, 6], [8, 8, 13, s * 32, 5], [-10, 8, 12, s * 33, 3], [length, 6, 8, s * 32, 3], [length - 7, 0, 0, s * 39, 5]]); };
  if (o.cut === 'bun') { cap(); fringe(1); locks(-12); oval(h, 33, -20, -10, 14, 13, 13); line(light, 1.3, [27, -12, 0], [37, -13, 1], [43, -22, -2]); oval(o.shoes, 28, -14, -6, 5, 5, 6); }
  // Big clumps from the crown whose tips break the hairline, front and back.
  const clumps = (front, back, lift) => {
    for (const [i, [x, y]] of front.entries()) profile(i % 2 ? h : light, [[33, 3, 3, x * .35 + 3, 2], [27 + lift, 8, 8, x * .7 + 2, 16], [y + 9, 9, 7, x * .95, 25 - Math.abs(x) * .22], [y, 0, 0, x * 1.12 - 4, 27.5 - Math.abs(x) * .3]]);
    for (const [i, [x, y]] of back.entries()) profile(i % 2 ? light : h, [[31, 4, 4, x * .3, -12], [20 + lift, 9, 7, x * .8, -28 + Math.abs(x) * .2], [y + 11, 9, 7, x, -32 + Math.abs(x) * .38], [y, 0, 0, x * 1.14, -29 + Math.abs(x) * .3]]);
    for (const s of sides) { profile(h, [[18, 5, 9, s * 30, 4], [6, 6, 10, s * 34, 4], [-4, 4, 7, s * 34, 7], [-15, 0, 0, s * 32, 11]]); profile(light, [[22, 5, 8, s * 25, -6], [8, 7, 10, s * 35, -8], [-6, 5, 8, s * 36, -10], [-19, 0, 0, s * 34, -14]]); }
  };
  if (o.cut === 'short' && o.hat) { cap(-13); for (const s of sides) profile(h, [[10, 4, 9, s * 32, -4], [0, 5, 10, s * 34, -4], [-13, 0, 0, s * 33, -4]]); } // the rest is under the hat
  else if (o.cut === 'short') { cap(-13); clumps([[-22, 12], [-11, 15], [1, 16], [12, 14], [23, 11]], [[-24, -16], [-12, -20], [0, -18], [12, -21], [24, -16]], 0); }
  if (o.cut === 'tufts') { profile(h, [[14, 33, 28, 0, -7], [4, 38, 30, 0, -8], [-12, 35, 27, 0, -10], [-22, 25, 17, 0, -13], [-27, 0, 0, 0, -14]], 22); for (const s of sides) { oval(h, s * 33, -3, 2, 7, 11, 9); oval(light, s * 36, -7, 0, 5, 6, 7); } }
  if (o.cut === 'tousled') { cap(-13); clumps([[-24, 7], [-14, 10], [-3, 6], [9, 11], [21, 6]], [[-25, -19], [-13, -25], [0, -21], [13, -26], [25, -18]], 2); for (const [x, y, lean] of [[-9, 40, -.5], [2, 44, .1], [11, 39, .6]]) profile(x === 2 ? light : h, [[y, 0, 0, x + lean * 9, -7], [y - 6, 4, 4, x + lean * 3, -5], [y - 13, 6, 6, x, -4]]); }
  if (o.cut === 'shaggy') { // short chunky tufts that flick out over the ears
    cap(-14); fringe(1);
    for (const s of sides) for (const [y, z, len, c] of [[12, 12, 12, light], [5, 3, 14, h], [-1, -7, 14, h], [-4, 9, 9, h]]) profile(c, [[y + 6, 4, 6, s * 29, z], [y - 1, 5.5, 6.5, s * 33, z], [y - 7, 3.6, 4.6, s * 37, z], [y - len, 0, 0, s * 44, z + 1]]);
    for (const x of [-20, -7, 7, 20]) profile(h, [[-8, 8, 7, x, -26], [-18, 6, 6, x * 1.08, -28], [-26, 0, 0, x * 1.25, -33]]);
  }
  if (o.cut === 'sidetail') { cap(); fringe(-1); locks(-8); profile(h, [[22, 6, 7, -32, -8], [16, 12, 12, -40, -8], [0, 13, 12, -46, -6], [-18, 10, 10, -45, -3], [-31, 5, 6, -41, 0], [-38, 0, 0, -38, 3]]); oval(o.coat, -34, 19, -7, 6, 7, 8); line(light, 1.2, [-44, 12, 5], [-50, -4, 5], [-48, -20, 6]); }
  if (o.cut === 'curltail') { cap(); fringe(-1); locks(-10); profile(h, [[25, 5, 6, 31, -9], [19, 12, 12, 40, -9], [5, 15, 14, 48, -8], [-11, 14, 13, 51, -6], [-24, 10, 10, 48, -4], [-32, 6, 6, 41, -2], [-34, 3, 3.6, 35, -1], [-32, 0, 0, 31, 0]], 16); line(light, 1.5, [43, 17, 4], [57, 1, 5], [57, -15, 5], [47, -27, 5]); line(light, 1.1, [38, 14, 5], [47, 0, 7], [48, -14, 7]); oval(0xe2675c, 32, 21, -8, 6, 7, 7); }
  if (o.cut === 'bob') { cap(-27); if (o.hat) profile(h, [[14, 24, 10, -4, 22], [7, 20, 8, -9, 26], [1, 0, 0, -18, 26]]); else fringe(1); locks(-23); for (const s of sides) { line(light, 1.2, [s * 38, 8, 10], [s * 40, -8, 10], [s * 39, -20, 9]); profile(h, [[-12, 7, 9, s * 34, 6], [-21, 9, 10, s * 37, 6], [-28, 5, 6, s * 43, 7], [-27, 0, 0, s * 49, 8]]); profile(light, [[-8, 4, 5, s * 33, 13], [-20, 5, 5, s * 36, 13], [-26, 0, 0, s * 44, 13]]); } }
  if (o.cut === 'puffs' || o.cut === 'buns') { cap(-17); fringe(1); const big = o.cut === 'puffs'; for (const s of sides) { if (big) for (let i = 0; i < 9; i++) { const a = i * 2.4; oval(i % 3 ? h : light, s * (39 + 8 * Math.cos(a)), 14 + 10 * Math.sin(a), -6 + 7 * Math.sin(a * 1.7), 10, 10, 10); } else { oval(h, s * 24, 36, -8, 13, 12, 12); line(light, 1.2, [s * 17, 38, 3], [s * 24, 43, 3], [s * 32, 38, 2]); } const x = s * (big ? 31 : 21), y = big ? 23 : 26; for (const k of sides) oval(o.bows, x + k * 5.5, y, 11, 6, 4.4, 3, k * .45); oval(tint(o.bows, .85), x, y, 13, 2.6, 2.8, 2.4); } }
  if (o.cut === 'curls') { cap(-18); for (let i = 0; i < 44; i++) { const y = 1 - i / 43 * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, z = Math.sin(a) * r; if (z > .5 && y < .42) continue; oval(i % 4 ? h : light, Math.cos(a) * r * 35, 5 + y * 32, z * 29 - 3, 9.5, 9, 9); } }
}

function hat(o, {oval, profile, star, line, box}) {
  const c = o.hatColor;
  if (o.hat === 'straw') { profile(0xe0ae62, [[24.5, 26, 24], [22, 50, 46], [18.5, 58, 53, 0, 2], [17, 57, 52, 0, 2], [19.5, 26, 24], [19.5, 0, 0]], 26); profile(0xe7bb74, [[45, 0, 0], [44, 18, 17], [38, 26, 24], [24, 29, 27]], 24); profile(0x8fa583, [[31, 28.4, 26.4], [23, 30, 28]], 24); for (const r of [36, 45, 53]) { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; p.push([Math.cos(a) * r, 24.4 - (r - 26) * .16, Math.sin(a) * r * .92]); } line(0xc99650, .7, ...p); } for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; oval(0xffd15c, -20 + 5 * Math.cos(a), 29 + 5 * Math.sin(a), 24, 3.3, 3.3, 1.6); } oval(0xc97b3f, -20, 29, 25.5, 2.8, 2.8, 1.6); }
  if (o.hat === 'peak') { // soft crown spilling over a dark band, with a proper peak
    profile(c, [[43, 0, 0, 0, -4], [42, 20, 19, 0, -4], [37, 35, 32, 0, -4], [31, 41, 37, 0, -4], [25, 39, 35, 0, -4], [21, 34, 31, 0, -4]], 24);
    profile(tint(c, .66), [[23, 35, 32, 0, -3], [14, 36.5, 33, 0, -4], [13, 33, 30, 0, -4]], 24);
    profile(tint(c, .74), [[17, 25, 10, 0, 25], [13.5, 26, 14, 0, 27], [11, 25, 14, 0, 28], [10.4, 22, 12, 0, 27], [12, 0, 0, 0, 24]], 22);
    star(GOLD, 0, 28, 31.5, 7.5);
  }
  if (o.hat === 'cap') { profile(c, [[43, 0, 0], [41, 18, 18, 0, -3], [33, 32, 30, 0, -4], [18, 36.5, 34, 0, -4]], 24); profile(o.brim, [[21, 24, 10, 0, 28], [17, 27, 19, 0, 36], [14.5, 25, 17, 0, 36], [14.5, 0, 0, 0, 30]], 20); star(GOLD, 0, 30, 29, 7); oval(o.brim, 0, 43, -3, 3.5, 2.2, 3.5); for (const a of [-1, 0, 1]) line(tint(c, .75), .6, [a * 16, 41, 2], [a * 27, 32, 15], [a * 33, 20, 20]); }
  if (o.hat === 'beanie' || o.hat === 'slouch') {
    const s = o.hat === 'slouch', lean = s ? -5 : 0;
    profile(c, s ? [[47, 0, 0, lean, -9], [45, 17, 16, lean, -9], [38, 33, 30, lean * .7, -8], [28, 39, 35, lean * .3, -6], [20, 38, 34, 0, -5]] : [[52, 0, 0, 0, -6], [50, 13, 12, 0, -6], [43, 26, 24, 0, -6], [32, 35, 32, 0, -5], [22, 38, 34, 0, -5]], 24);
    profile(tint(c, .84), [[25, 38, 35, 0, -4], [21, 41, 37.6, 0, -4], [12, 41, 37.4, 0, -4], [9, 37, 33, 0, -4]], 24);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); line(tint(c, .68), .6, [x * 40.4, 22.5, z * 37 - 4], [x * 41.6, 17, z * 38 - 4], [x * 40.6, 11, z * 37 - 4]); if (i % 2) line(tint(c, .84), .5, [x * 37.6, 26, z * 34 - 5], [x * 34 + lean * .4, 34, z * 31 - 6], [x * 24 + lean, 43, z * 22 - 8]); }
    if (!s) for (let i = 0; i < 9; i++) { const a = i * 2.4; oval(i % 2 ? c : sheen(c), 5 * Math.cos(a), 54 + 3 * Math.sin(a * 1.6), -6 + 5 * Math.sin(a), 5.4, 5.4, 5.4); }
  }
  if (o.hat === 'scarf') { // a headscarf folded wide, knotted on top
    profile(c, [[36.5, 13, 9, 0, 0], [31, 25, 14, 0, 1], [23, 34, 17, 0, 0], [15, 38, 15, 0, -2], [12, 37, 12, 0, -3]], 24); for (const s of sides) profile(tint(c, 1.08), [[47, 0, 0, s * 15, 8], [43, 5, 4, s * 11, 8], [37, 4, 4, s * 4, 9], [35, 0, 0, 0, 9]]); oval(tint(c, .88), 0, 37, 9, 4.5, 4, 4);
    for (const [x, y] of [[-26, 21], [-15, 28], [0, 27], [15, 28], [26, 21]]) oval(CREAM, x, y, 15.5 - Math.abs(x) * .2, 2, 2, 1.4);
  }
  if (o.hat === 'chef') { // a tall cloth hat, puffed over its band
    profile(c, [[31, 32, 29, 0, -2], [18, 34, 31, 0, -2], [17, 30, 27, 0, -2]], 24); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; oval(c, Math.cos(a) * 20, 40 + 1.5 * Math.sin(i * 2.3), Math.sin(a) * 18 - 2, 14, 11, 14); } oval(c, 0, 47, -2, 22, 11, 20);
    for (const x of [-20, -7, 7, 20]) line(tint(c, .84), .9, [x, 19, 28 - Math.abs(x) * .4], [x * 1.06, 31, 28 - Math.abs(x) * .4]);
  }
  if (o.hoodUp) { // the hood is worn up; hair peeps out at the front
    const h = o.shirt, ring = []; profile(h, [[43, 0, 0, 0, -8], [39, 20, 18, 0, -8], [27, 38, 32, 0, -9], [6, 43, 35, 0, -11], [-15, 39, 30, 0, -11], [-29, 28, 22, 0, -8], [-34, 0, 0, 0, -6]], 24);
    for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; ring.push([Math.sin(a) * 36, 3 + Math.cos(a) * 33, 12 - 4 * Math.cos(a)]); } line(tint(h, 1.12), 4.4, ...ring);
  }
  if (o.band) line(o.band, 2.8, [-36, 4, 0], [-30, 24, 6], [0, 35.5, 9], [30, 24, 6], [36, 4, 0]);
}

function face(o, {oval, line, profile, box}) {
  for (const s of sides) {
    if (o.cut !== 'sidetail') oval(o.skin, s * 33, -6, 3, 5, 7, 5); // a side tail covers the ears
    oval(o.skin === 0xa9623f ? 0xc4613f : BLUSH, s * 20.5, -11, 25.6, 5.4, 3, 1, 0, s * .6);
    const up = o.glasses ? 3 : 0, thick = o.brows === 'thick' ? 1.6 : 1; line(tint(o.hair, .92), thick, [s * 8.5, 8 + up, 31.2 - up * .3], [s * 13, 8.6 + up, 30.2 - up * .3], [s * 18, 5.8 + up, 28.2 - up * .3]); // higher inside than out: kind, never stern
  }
  oval(tint(o.skin, .9), 0, -8, 32.4, 2.3, 1.9, 1.8);
  if (o.stache) for (const s of sides) { profile(o.stache, [[-8, 2, 2, s * 2, 33], [-11.5, 7.5, 5, s * 6.5, 33], [-16, 8, 5, s * 11, 31.4], [-18, 4.4, 4, s * 17, 28], [-14, 0, 0, s * 23.5, 25.5]]); line(tint(o.stache, .84), .5, [s * 3, -11.5, 36], [s * 8, -13.6, 35.4], [s * 14, -14.4, 31.6]); }
  else if (o.grin) { oval(0x8c3b3a, 0, -14, 30.2, 8, 5.2, 1.6); oval(0xfffaf0, 0, -11.8, 31.2, 6.8, 2, 1.2); oval(0xf08d86, 0, -17, 31.2, 4.2, 1.7, 1); }
  else line(INK, .85, [-7.4, -12.2, 30.6], [-3.6, -14.8, 31.1], [0, -15.6, 31.2], [3.6, -14.8, 31.1], [7.4, -12.2, 30.6]);
  if (o.glasses) for (const s of sides) {
    const p = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2, k = o.square ? 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * .86 : 1; p.push([s * 13.5 + Math.cos(a) * 9.4 * k, -4 + Math.sin(a) * (o.square ? 7 : 9.2) * k, 35 - Math.abs(s * 13.5 + Math.cos(a) * 9.4) * .16]); }
    line(o.glasses, 1.15, ...p); line(o.glasses, .7, [s * 22.6, -1, 30.4], [s * 31, 0, 21], [s * 35.5, -1, 6]);
  }
  if (o.glasses) line(o.glasses, 1, [-4, -3, 34.6], [0, -1.6, 35.4], [4, -3, 34.6]);
}

function torso(o, tools) {
  const {oval, box, line, profile, star, add} = tools, w = o.slim, belly = o.belly ? 5 : 0, c = o.shirt;
  const skirted = Boolean(o.skirt), hem = skirted ? 0 : 58;
  const rows = [[111, 0, 0], [108, 12 * w, 11], [103, 19.5 * w, 14.5], [95, 22 * w, 16.4], [82, 24 * w, 18.6 + belly * .7], [70, 25 * w, 19.4 + belly], [64, 24 * w, 18.4 + belly]];
  if (o.stripes) { const s = [[111, 0, 0], [107, 13 * w, 12]]; for (let i = 0; i < 8; i++) { const y = 103 - i * 5; s.push([y, (22 + Math.min(2, i)) * w, 16 + Math.min(2, i * .4), 0, 0, i % 2 ? o.stripes : c]); s.push([y - 4.9, (22.2 + Math.min(2, i)) * w, 16.2 + Math.min(2, i * .4), 0, 0, i % 2 ? o.stripes : c]); } profile(c, [...s, [62, 20 * w, 16], [62, 0, 0]], 20); }
  else profile(c, skirted ? [...rows.slice(0, 4), [78, 21 * w, 16], [78, 0, 0]] : [...rows, [60, 20 * w, 16 + belly], [60, 0, 0]], 20);
  if (skirted) { profile(o.skirt, [[80, 19 * w, 15], [66, 25 * w, 20], [48, 31 * w, 26], [36, 34 * w, 29], [35, 31 * w, 26], [38, 0, 0]], 22); line(tint(o.skirt, .82), 1.1, ...Array.from({length: 17}, (_, i) => { const a = i / 16 * Math.PI * 2; return [Math.cos(a) * 34 * w, 38.5, Math.sin(a) * 29.4]; })); }
  if (o.dots) for (let i = 0; i < 22; i++) { const u = i / 22, a = i * 2.4, y = 42 + u * 32, r = 32.6 - (y - 42) * .4; oval(o.dots, Math.cos(a) * r * w, y, Math.sin(a) * r * .84, 1.6, 1.6, 1.6); }
  if (!skirted) box(o.pants, 0, 57, 0, 39 * w, 20, 29 + belly * 1.6, 8);
  if (o.belt) { profile(o.belt, [[66, 23.4 * w, 18.6 + belly], [60, 22.6 * w, 18.2 + belly]], 20); box(GOLD, 0, 63, 19 + belly, 8, 7, 2.5, 1); }
  if (o.collar || o.vest || o.belly) for (const s of sides) box(o.collar ?? tint(o.shirt, 1.3), s * 6.5, 106, 14.5, 11, 5, 5, 2, s * -.5);
  if (o.collar) profile(o.collar, [[64, 23.6 * w, 18.6], [58.5, 23 * w, 18.2]], 20);
  if (o.badge) { star(o.badge, 9 * w, 91, 17.2, 4.6, .3); }
  // Waistcoats and cardigans wrap the whole back; the shirt shows down the front.
  const over = o.vest ?? o.coat;
  if (over) {
    const low = o.vest ? 63 : skirted && !o.dots ? 46 : 66, grow = low < 60 ? 30 : 26;
    const open = o.vest ? 6.5 : 10.5, shirt = o.skirt && !o.dots ? o.skirt : o.dots ? o.skirt : o.shirt;
    profile(over, [[109, 12.4 * w, 12], [103, 21 * w, 15.8], [94, 23.6 * w, 17.8], [80, 25.4 * w, 19.8 + belly], [low, grow * w, 20.6 + belly + (low < 60 ? 5 : 0)], [low - 1, (grow - 4) * w, 17 + belly]], 22);
    const gap = o.vest ? .3 : .46, extra = low < 60 ? 5 : 0;
    wrap(add, shirt, [[107, 14.6 * w, 13, .3], [103, 21 * w, 15.8, gap], [94, 23.6 * w, 17.8, gap], [80, 25.4 * w, 19.8 + belly, gap], [low, grow * w, 20.6 + belly + extra, gap * 1.1]], .7);
    for (const s of sides) line(tint(over, .8), 1, ...[[103, 21, 15.8], [94, 23.6, 17.8], [80, 25.4, 19.8 + belly], [low + 1, grow, 20.6 + belly + extra]].map(([y, ww, d]) => [s * Math.sin(gap) * (ww * w + .8), y, Math.cos(gap) * (d + .8)]));
    if (o.vest) { for (let i = 0; i < 3; i++) oval(GOLD, 0, 91 - i * 10, 22 + belly, 2.1, 2.1, 1.3); for (const s of sides) box(tint(o.vest, .84), s * 14.5 * w, 74, 18 + belly, 10, 2.4, 2.6, .8); if (o.quilt) for (const y of [71, 79, 87, 95]) for (const c of [-1.15, 1.15, Math.PI - .5, Math.PI + .5]) wrap(add, tint(o.vest, .74), [[y + .8, 25.2 * w - (y > 90 ? 1.6 : 0), 19.6 - (y > 90 ? 1.9 : 0), .55], [y - .8, 25.3 * w - (y > 90 ? 1.6 : 0), 19.7 - (y > 90 ? 1.9 : 0), .55]], .9, c); }
  }
  if (o.apron) {
    const c2 = o.apron, coat = Boolean(o.coat), out = coat ? 1.6 : 0;
    const lower = skirted ? [[82, 25.4, 19.8, .95], [66, 27, 22.4, 1], [50, 30.6, 26, 1.02], [41, 33, 28.4, 1]] : [[82, 24.6, 18.8 + belly * .7, 1.35], [70, 25.4, 19.8 + belly, 1.4], [57, 24.8, 19.6, 1.4], [46, 25.4, 20.4, 1.34]];
    wrap(add, c2, lower.map(([y, ww, d, a]) => [y, ww * w + out, d + out, a]), 1.6);
    wrap(add, tint(c2, .84), [[lower[3][0] + 2, lower[3][1] * w + out, lower[3][2] + out, lower[3][3]], [lower[3][0] - .6, lower[3][1] * w + out, lower[3][2] + out, lower[3][3]]], 2);
    if (o.bib || skirted) { wrap(add, c2, [[104, 20.6 * w + out, 14.8 + out, .5], [95, 23 * w + out, 17 + out, .62], [80, 25 * w + out, 19.4 + out, .8]], 1.6); for (const s of sides) line(tint(c2, .86), 1.7, [s * 9.4 * w, 104, 15.4 + out], [s * 13 * w, 110, 4], [s * 9 * w, 105, -14 - out]); }
    if (o.bib) { wrap(add, tint(c2, .88), [[97, 22.4 * w, 16.6, .26], [88, 24 * w, 18, .26]], 2.5); }
    for (const s of sides) if (!o.apronStripes) wrap(add, tint(c2, .9), [[68, 26 * w + out, 20.6 + out + (skirted ? 2 : 0), .26], [57, 26 * w + out, 20.4 + out + (skirted ? 4.4 : 0), .26]], 2.3, s * .52);
    if (o.apronStripes) for (let i = -4; i <= 4; i++) wrap(add, 0xfff9ed, lower.map(([y, ww, d]) => [y, ww * w, d, .055]), 2.1, i * .29);
    wrap(add, tint(c2, .78), [[83.4, 25 * w + out, 19 + out + belly * .7, 3.14], [80.4, 25.2 * w + out, 19.2 + out + belly * .7, 3.14]], 1.9);
    oval(tint(c2, .86), 0, 81, -21, 2.6, 2.6, 2); for (const s of sides) { line(tint(c2, .9), 1.1, [0, 81, -21], [s * 5, 84, -22], [s * 6, 79, -22], [0, 81, -21]); line(tint(c2, .9), 1.1, [0, 81, -21], [s * 3, 74, -22], [s * 5, 66, -23]); } }
  if (o.dungarees) {
    const d = o.dungarees; wrap(add, d, [[81, 24.2 * w, 18.6, 3.14], [70, 25 * w, 19.4, 3.14], [60, 24 * w, 18.4, 3.14]], 1); wrap(add, d, [[98, 21.6 * w, 15.8, .72], [90, 23 * w, 17.2, .78], [79, 24.6 * w, 18.8, .95]], 1.3);
    wrap(add, tint(d, .82), [[92, 22.8 * w, 17, .4], [82, 24.2 * w, 18.6, .42]], 2.1); line(tint(d, 1.3), .7, [-8, 91.6, 19.4], [0, 91.2, 20.4], [8, 91.6, 19.4]);
    for (const s of sides) { line(d, 2.4, [s * 13, 97, 15.6], [s * 15, 109, 3], [s * 9, 100, -15.6], [s * 7, 80, -20]); oval(GOLD, s * 13, 96, 17.8, 2.3, 2.3, 1.2); }
  }
  if (o.scarf) { profile(o.scarf, [[113, 13, 12], [110, 20, 18, 0, 1], [104, 21, 19, 0, 1], [101, 15, 14, 0, 1]], 20); if (o.tail) { box(o.scarf, 13, 88, 19, 10, 30, 4, 1.6, .1); for (let i = 0; i < 4; i++) box(tint(o.scarf, 1.35), 9.4 + i * 2.7, 71, 19.4, 1.5, 6, 2, .5, .1); } else { oval(tint(o.scarf, .88), 0, 101, 19.6, 4, 3.6, 3); for (const s of sides) profile(o.scarf, [[101, 2, 2, s * 2, 20], [93, 5, 2, s * 6, 20.6], [89, 0, 0, s * 8, 20]]); } }
  if (o.hood) { oval(tint(c, .92), 0, 105, -5, 26, 10, 20); for (const s of sides) { line(0xfff9ed, .85, [s * 5, 105, 14], [s * 5, 96, 18], [s * 6.5, 88, 18.4]); } box(tint(c, .86), 0, 73, 17.6, 27, 13, 4, 2); }
  if (o.phones) { line(o.phones, 2.4, [-20, 108, 4], [0, 113, -14], [20, 108, 4]); for (const s of sides) oval(tint(o.phones, .85), s * 21, 106, 7, 5, 8, 7); }
  if (o.pack) { box(0xb9a8dd, 0, 86, -25, 38 * w, 37, 17, 8); box(0xd8cdf0, 0, 78, -34, 27, 17, 7, 3.4); line(0x8a78b8, .8, [-12, 82, -37.6], [0, 81, -38], [12, 82, -37.6]); for (const s of sides) line(0x8a78b8, 2.4, [s * 15 * w, 76, -18], [s * 18 * w, 105, -4], [s * 15 * w, 101, 14], [s * 17 * w, 78, 15]); star(GOLD, 0, 94, -34, 6, Math.PI); }
  if (o.prop === 'satchel') { line(0x7a4530, 1.9, [-19 * w, 106, 4], [-2, 90, 21 + belly], [22 * w, 66, 14], [24 * w, 62, 0]); box(0x94583a, 29 * w, 58, 3, 11, 24, 27, 3.4); box(0x7f4a30, 33.5 * w, 63, 3, 3.4, 15, 25, 1.6); box(CREAM, 28 * w, 71, 0, 4, 9, 15, .8); box(0xe9f0f6, 30 * w, 70.4, 5, 3, 8, 12, .8); oval(GOLD, 35.6 * w, 57, 3, 1.2, 2.2, 2.2); }
}

function arm(o, s, {profile, oval, box, line, star}) {
  const c = o.coat ?? o.shirt, dark = tint(c, .88), short = o.sleeves === 'short', fat = o.puff ? 3 : 0;
  if (short) profile(c, [[6, 0, 0, -3 * s], [3, 8, 8.5, -2 * s], [-3, 10, 10.5, -s], [-13, 10.4, 10.8], [-14, 8, 8.4], [-14, 6.4, 6.8, 0, 0, o.skin], [-24, 6, 6.6, 0, 2], [-33, 5.6, 6.2, 0, 6], [-39, 6.6, 7, 0, 8.4], [-44, 0, 0, -s, 9.4]]);
  else profile(c, [[6, 0, 0, -3 * s], [3, 7.6 + fat, 8.4 + fat, -2 * s], [-4, 9.6 + fat, 10.4 + fat, -s], [-16, 9 + fat, 9.4 + fat], [-25, 9.6 + fat, 9.8 + fat, 0, 3], [-28.5, 7.6, 8, 0, 4.6, dark], [-32.5, 7.6, 8, 0, 6], [-32.5, 5.4, 6.2, 0, 6, o.skin], [-38, 6.6, 7, 0, 8], [-43.5, 0, 0, -s, 9]]);
  oval(o.skin, -3.6 * s, -35, 13.4, 2.8, 4, 2.8);
  // The waving hand is a separate open palm, shown only while greeting.
  if (o.habit === 'water' && s < 0) { profile(0x8db5c9, [[-46, 9, 9, 0, 12], [-49, 12, 12, 0, 12], [-66, 13, 13, 0, 12], [-67, 0, 0, 0, 12]], 16); line(0x7ba6bd, 2, [0, -47, 2], [0, -38, 6], [0, -39, 17], [0, -48, 23]); line(0x8db5c9, 2.6, [0, -62, 24], [0, -56, 33], [0, -46, 40]); profile(0xa5c8d8, [[-42, 5.6, 5.6, 0, 42], [-46, 2.4, 2.4, 0, 40]], 12); }
  if (o.prop === 'tickets' && s > 0) for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .42; box([0xffd15c, 0xf28c5e, 0xffe29a, 0x8ed3c4][i], Math.sin(-a) * 11, -44 - Math.cos(a) * 11, 13 + i * 1.3, 8, 17, 1, .8, -a); }
  if (o.prop === 'book' && s > 0) { box(0x8fc5a0, 4, -44, 16, 21, 26, 6, 1.6, .14); box(0xfffaf0, 5, -44.4, 16, 19, 23.4, 4.4, 1, .14); star(GOLD, 4, -43, 19.4, 5); }
  if (o.prop === 'case' && s < 0) { box(0xb8322e, 0, -58, 9, 9, 17, 25, 3); box(0x8f2522, 0, -53, 9, 9.6, 1.6, 25.4, .6); line(0x7a4530, 1.4, [0, -50, 2], [0, -43, 5], [0, -43, 13], [0, -50, 16]); oval(GOLD, -5, -54, 9, .9, 2.2, 2.2); }
}

function leg(o, s, {profile, oval, box, line}) {
  const p = o.pants, socks = o.socks?.[s < 0 ? 0 : 1];
  if (o.skirt) profile(o.skin, [[0, 6.6, 7], [-22, 6.2, 6.6], [-40, 6, 6.4]]);
  else if (o.shorts) profile(p, [[3, 0, 0], [0, 10.6, 13], [-15, 11, 12.4], [-16, 11.6, 13, 0, 0, tint(p, 1.18)], [-20, 11.4, 12.8], [-20, 7.4, 8, 0, 0, o.skin], [-31, 7, 7.6], [-31, 7.6, 8.2, 0, 0, socks ?? 0xfff9ed], [-42, 7.2, 7.8]], 16);
  else profile(p, [[3, 0, 0], [0, 10.4, 13], [-20, 9.8, 11], [-38, 9.6, 10.6], ...(o.cuffs ? [[-38, 10.8, 11.8, 0, 0, o.cuffs], [-44, 10.8, 11.8]] : [[-43, 9.8, 10.8]])], 16);
  if (o.boots) { profile(o.shoes, [[-22, 9.8, 11], [-24, 11, 12, 0, 0, o.fleece ?? tint(o.shoes, 1.14)], [-29, 10.8, 11.8, 0, 0], [-29.5, 10.2, 11.2, 0, 0, o.shoes], [-46, 9.6, 11]], 16); if (o.fleece) for (let i = 0; i < 9; i++) { const a = i * .7; oval(o.fleece, Math.cos(a) * 10.4, -26, Math.sin(a) * 11.2, 3.6, 3.4, 3.6); } }
  if (o.cargo) { box(tint(p, .84), s * 10, -21, 1, 4, 11, 12, 1.6); box(tint(p, 1.1), s * 10.8, -16.4, 1, 4, 3, 12.6, 1); }
  if (o.wellies) profile(o.shoes, [[-28, 9.4, 10], [-30, 10.2, 11, 0, 0, tint(o.shoes, 1.2)], [-33, 9.6, 10.4, 0, 0, o.shoes], [-46, 9.4, 10.6]], 16);
  box(tint(o.shoes, .66), 0, -52.6, 4, 19, 4.6, 30, 2.2); box(o.shoes, 0, -46.4, 4, 18.6, 11.6, 28.4, 6);
  if (o.toes) box(0xfff9ed, 0, -48, 14.6, 17, 8, 9, 3.6); else line(tint(o.shoes, .72), .8, [-7, -42, 9], [0, -40.6, 10], [7, -42, 9]);
  oval(o.shoes, 0, -41.6, -1, 8.6, 4, 9.4);
}

// A person as a Group whose feet stand at the origin, facing +z. Call
// userData.animate(t, stride, near) every frame; near 0..1 is how close Fae is.
// Under the chaos spell: spiralling eyes, crackling ears, a wobble and drifting
// fizz. `state` carries the fight's own pulse, so wind-ups show in the body.
function bewitch(group, body, head, limbs) {
  const eyesUp = [], fizz = [], spell = joint(head), VIOLET = 0x873acb; let on = false;
  for (const s of sides) {
    const eye = joint(spell, s * 13.5, -3, 33.5), coil = []; for (let i = 0; i <= 26; i++) { const a = i * .62, r = .8 + i * .3; coil.push([Math.cos(a) * r, Math.sin(a) * r, 1.6]); }
    sculpt(eye, ({oval, line}) => { oval(0xfff4ff, 0, 0, 0, 9.6, 10.2, 1.8); line(VIOLET, 1.05, ...coil); }); eyesUp.push(eye);
    sculpt(spell, ({line}) => line(VIOLET, 1.4, [s * 40, 2, 0], [s * 45, 11, 0], [s * 47, 6, 0], [s * 53, 17, 0], [s * 55, 12, 0], [s * 62, 24, 0]));
  }
  for (let i = 0; i < 7; i++) { const bit = joint(body); sculpt(bit, ({star, oval}) => i % 2 ? star(0xc48bff, 0, 0, 0, 5, .4) : oval(0xe0b8ff, 0, 0, 0, 3.4, 3.4, 3.4)); fizz.push(bit); }
  const calm = group.userData.animate; spell.visible = false; for (const bit of fizz) bit.visible = false;
  group.userData.fizzied = false; group.userData.setChaos = value => { on = group.userData.fizzied = value; };
  group.userData.animate = (t, stride = 0, state = null) => {
    calm(t, stride, typeof state === 'number' ? state : 0); spell.visible = on; for (const bit of fizz) bit.visible = on;
    if (!on) { group.position.y = 0; return; }
    const pulse = state?.pulse, out = pulse?.phase === 'burst' ? T.MathUtils.clamp((pulse.age - pulse.telegraph) / pulse.burst, 0, 1) : 0, wind = pulse?.phase === 'telegraph' ? T.MathUtils.clamp(pulse.progress, 0, 1) : pulse?.phase === 'burst' ? Math.max(0, 1 - out * 2.5) ** 2 : 0;
    group.position.y = .05 * Math.abs(Math.sin(t * 6.4)) + .11 * wind + .07 * Math.sin(Math.PI * out); body.rotation.z += .045 * Math.sin(t * 7.1) + .05 * wind;
    head.rotation.z += .07 * Math.sin(t * 5.8); for (const {a, s} of limbs) { a.rotation.z = s * (.45 + .24 * Math.sin(t * 8.4 + s) + 1.5 * wind + .3 * (state?.specialPose ?? 0)); a.rotation.x -= .5 * wind; }
    eyesUp.forEach((eye, i) => { eye.rotation.z = t * (i ? -4.2 : 4.2); });
    fizz.forEach((bit, i) => { const u = (t * .3 + i / fizz.length) % 1, a = t * .75 + i * 1.9; bit.position.set(Math.sin(a) * 42, 30 + u * 150, Math.cos(a) * 34); bit.scale.setScalar(Math.sin(u * Math.PI)); });
  };
}

export function folk(id, {critter = false} = {}) {
  const o = FOLK[id], group = new T.Group(), body = joint(group); body.scale.setScalar(.01 * o.tall); group.name = `folk-${id}`;
  const head = joint(body, 0, 140, 0), lids = eyes(head, 13, -4, 30.4);
  sculpt(head, tools => { tools.oval(o.skin, 0, -2, 5, 34, 29, 28); face(o, tools); hair(o, tools); hat(o, tools); });
  sculpt(body, tools => torso(o, tools));
  const limbs = sides.map(s => {
    const a = joint(body, s * 23.5 * o.slim, 101), l = joint(body, s * 11 * o.slim, 55);
    sculpt(a, tools => arm(o, s, tools)); sculpt(l, tools => leg(o, s, tools)); return {a, l, s};
  });
  const waver = limbs.find(({s}) => s === (o.waveSide ?? 1)), palm = joint(waver.a, 0, -41, 8.4);
  sculpt(palm, ({oval}) => { oval(o.skin, 0, -2, 0, 6.4, 6.4, 3.4); for (let i = 0; i < 4; i++) oval(o.skin, (i - 1.5) * 3.3, -10 + Math.abs(i - 1.5) * .9, 0, 1.75, 4.8, 1.8, (i - 1.5) * .16); oval(o.skin, -waver.s * 7, -3, .4, 2, 4.2, 1.9, -waver.s * -.9); });
  let letter = null;
  if (o.habit === 'letter') { letter = joint(limbs[0].a, 0, -46, 8); sculpt(letter, ({box, oval}) => { box(0xfffaf0, 0, 0, 0, 15, 10, 1.2, .5); oval(0xe2675c, 0, 0, 1, 1.9, 1.9, .6); }); }
  group.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const contact = new T.Mesh(new T.PlaneGeometry(1.15 * o.tall, .75 * o.tall), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false})); contact.rotation.x = -Math.PI / 2; contact.position.y = .022; group.add(contact);
  // Nobody stands to attention: hands together, hands behind, or one hip out.
  const stance = [[-.5, -.34, 0], [.34, -.1, .035], [-.1, .06, -.045], [-.3, -.12, .05]][[...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % 4];
  const phase = [...id].reduce((n, c) => n + c.charCodeAt(0), 0) * .37; let greet = 0;
  group.userData.animate = (time, stride = 0, near = 0) => {
    const t = time + phase, walk = Math.min(1, Math.abs(stride) * 1.6), idle = 1 - walk, breathe = Math.sin(t * 1.9);
    greet += ((near > .15 ? 1 : 0) - greet) * .08;
    // The habit comes round every few seconds and pauses while they greet Fae.
    const beat = T.MathUtils.smoothstep(Math.sin(t * .62), .35, .8) * idle * (1 - greet);
    const bob = o.habit === 'bounce' ? Math.abs(Math.sin(t * 3.4)) * (1.4 + 4 * greet) * idle : 0;
    body.position.y = .01 * o.tall * (-LEG_CUT + bob + .4 * breathe * idle); body.rotation.z = (o.habit === 'sway' || o.habit === 'bounce' ? .028 * Math.sin(t * 1.7) : .012 * Math.sin(t * 1.1) + stance[2]) * idle;
    head.rotation.y = (.22 * Math.sin(t * .47) * (1 - greet)) * idle; head.rotation.z = .03 * Math.sin(t * 1.3) + .06 * greet * Math.sin(t * 3);
    head.rotation.x = .02 * breathe + (o.habit === 'nod' ? .1 * beat * Math.sin(t * 5) : 0) + (o.habit === 'water' ? .16 * beat : 0) - .05 * greet;
    lids.scale.y = blink(t);
    for (const {a, l, s} of limbs) {
      let x = s * stride * .8 - .06 + stance[0] * idle, z = s * (.17 + .02 * breathe + stance[1] * idle);
      if (s === (o.waveSide ?? 1) && o.habit !== 'water') { x += greet * -2.6; z += s * greet * (.78 + .2 * Math.sin(t * 9)); } // a proper hello
      if (o.habit === 'water') { if (s < 0) { x -= .28 + .62 * beat; z -= .08; } else { x += greet * -2.5; z += greet * (.62 + .2 * Math.sin(t * 9)); } }
      if (o.habit === 'salute' && s > 0) { x -= 2.5 * beat; z += .34 * beat; }
      if (o.habit === 'letter' && s < 0) { x -= 1.2 * beat; }
      if (o.prop === 'tickets' && s > 0) { x -= .55 * (1 - greet); }
      if (o.habit === 'wave' && s < 0) { x -= .5 * beat; z -= .1 * beat; }
      a.rotation.set(x, 0, z); l.rotation.set(-s * stride * .62 + s * stance[2] * 2 * idle, s * .24 * idle, -stance[2] * idle); l.position.y = 55 + 6 * Math.max(0, -s * stride); l.scale.y = 1 - LEG_CUT / 55;
    }
    palm.scale.setScalar(Math.max(.001, greet));
    if (letter) letter.scale.setScalar(Math.max(.001, beat));
  };
  if (critter) bewitch(group, body, head, limbs);
  group.userData.animate(0);
  return group;
}
