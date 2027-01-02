import {ball, pillow, spin, surface, yarn} from './knit.js';
import {star} from './dolls.js';

// The special things: knitted with their stitches showing and striped in bright
// yarn, so each is seen at once among the felt. Each is sewn round its own
// origin, facing +z, with y = 0 on the ground.
const TAU = Math.PI * 2;
const CREAM = 0xfff1cf, RED = 0xd8463c, CORAL = 0xe8624f, GOLD = 0xf4b81e, BLUE = 0x3f7fc4, TEAL = 0x2f9a92, WOOD = 0xa9683c, INK = 0x33222a, WATER = 0x5fb6c4;

// Stitches about ten centimetres wide, big enough to read from the camera, and
// only a little loose fibre so that it does not hide them.
const KNIT = {kind: 'knit', uv: .6, hair: 90, len: .045, wide: .0048};
const stripes = (a, b, each) => x => Math.floor((x + 20) / each) % 2 ? a : b;
const pompom = (b, at, r, color) => b.add(ball(r, r, r, 10), {color, at, ...KNIT, uv: .5, hair: 700});
// A ring of yarn standing upright, facing +z.
const hoop = (b, [x, y, z], r, thick, color) => b.add(yarn(Array.from({length: 20}, (_, i) => [x + Math.cos(i / 20 * TAU) * r, y + Math.sin(i / 20 * TAU) * r, z]), thick, {closed: true, ply: 0, around: 5, step: thick * 3.2}), {color, kind: 'yarn'});

/** The bus stop's sign: a barber-striped pole and a round knitted bus. Returns the height of its underside. */
export function busSign(b, x, z) {
  const r = .5, high = 2.06;
  b.add(yarn([[x, 0, z], [x, (high - r) * .5, z], [x, high - r, z]], .075, {ply: 0, around: 10, step: .12}), {color: CREAM, kind: 'yarn'});
  const turns = 6, climb = high - r - .06;
  b.add(yarn(Array.from({length: turns * 8 + 1}, (_, i) => { const a = i / 8 * TAU; return [x + Math.sin(a) * .08, .03 + climb * i / (turns * 8), z + Math.cos(a) * .08]; }), .034, {ply: 0, around: 6, step: .075}), {color: RED, kind: 'yarn'});
  b.add(ball(r, r, .12, 20), {color: BLUE, at: [x, high, z], ...KNIT});
  hoop(b, [x, high, z + .07], r, .055, CREAM);
  // the bus: its body, a row of windows and two wheels
  b.add(pillow(.72, .4, .08, .1, .01, .3, 2), {color: RED, at: [x, high, z + .13], ...KNIT, uv: .8, hair: 0});
  for (const dx of [-.22, 0, .22]) b.add(pillow(.17, .15, .04, .04, .004, .3, 2), {color: CREAM, at: [x + dx, high + .05, z + .18], ...KNIT, uv: .9, hair: 0});
  b.add(yarn([[x - .33, high - .09, z + .18], [x + .33, high - .09, z + .18]], .022, {ply: 0, around: 5, step: .11}), {color: GOLD, kind: 'yarn'});
  for (const dx of [-.21, .21]) { b.add(ball(.09, .09, .05, 9), {color: INK, at: [x + dx, high - .21, z + .17]}); b.add(ball(.035, .035, .03, 7), {color: CREAM, at: [x + dx, high - .21, z + .215]}); }
  pompom(b, [x, high + r + .1, z], .13, GOLD);
  return high - r;
}

/** The bus stop: a striped bench with fat rolled arms, and its sign beside it. */
export function busStop(b) {
  const bands = stripes(RED, CREAM, .25);
  b.add(pillow(2.4, .2, .58, .09, .03, .24), {color: bands, at: [0, .5, 0], ...KNIT});
  b.add(pillow(2.4, .46, .17, .08, .03, .24), {color: bands, at: [0, .9, -.27], turn: [-.16, 0, 0], ...KNIT});
  for (const s of [-1, 1]) {
    b.add(ball(.13, .15, .36, 12), {color: TEAL, at: [s * 1.24, .68, 0], ...KNIT});
    for (const z of [-.18, .18]) b.add(yarn([[s * 1.06, 0, z], [s * 1.04, .24, z], [s * 1.04, .46, z]], .075, {ply: 0, around: 9, step: .1}), {color: WOOD, kind: 'yarn'});
    pompom(b, [s * 1.12, 1.14, -.3], .09, TEAL);
  }
  busSign(b, 1.9, -.1);
}

const OVAL = .62; // the basin's depth as a share of its width
// A point `turn` of the way round an oval of radius `r`, `y` up.
const round = (turn, r, y, oval = OVAL) => [Math.sin(turn * TAU) * r, y, Math.cos(turn * TAU) * r * oval];

// The Fountain Frog, knitted in gold, spouting as he sits.
function frog(b) {
  const skin = {color: GOLD, ...KNIT, uv: .9, hair: 200};
  b.add(ball(.42, .36, .4, 16), {...skin, at: [0, .1, 0]});
  for (const s of [-1, 1]) {
    b.add(ball(.13, .13, .13, 10), {color: GOLD, at: [s * .18, .45, .12]});
    b.add(ball(.075, .075, .05, 9), {color: CREAM, at: [s * .18, .47, .235]});
    b.add(ball(.04, .04, .03, 8), {color: INK, at: [s * .18, .47, .28]});
    b.add(ball(.15, .1, .2, 10), {color: GOLD, at: [s * .3, -.12, .16]});
  }
  b.add(yarn([[-.2, .16, .37], [0, .08, .41], [.2, .16, .37]], .022, {ply: 0, around: 5, step: .06}), {color: CORAL, kind: 'yarn'});
  for (let i = 0; i < 6; i++) b.add(yarn([[Math.sin(i) * .16, .5, Math.cos(i) * .16], [Math.sin(i) * .2, .74, Math.cos(i) * .2]], .035, {taper: .5, ply: 2, around: 6, step: .05}), {color: 0xffe08a, kind: 'yarn'});
  b.add(yarn([[0, .22, .4], [0, .7, .9], [0, .1, 1.35], [0, -.35, 1.45]], .05, {ply: 2, around: 7, step: .07}), {color: WATER, kind: 'water'});
}

/**
 * The plaza fountain: a Fair Isle basin with pompoms round its lip, a striped
 * stem, a bowl, and the frog on top pouring blue yarn. `wobble` scatters the jets.
 */
export function fountain(b, wobble) {
  const zigzag = (x, y, z) => {
    if (y > .5) return CORAL;
    const turn = Math.atan2(x, z / OVAL) / TAU + .5, tooth = Math.abs((turn * 16) % 1 * 2 - 1);
    return y > .18 + tooth * .26 ? TEAL : CREAM;
  };
  b.add(spin([[1.98, .02], [2.3, .1], [2.34, .36], [2.24, .58], [2.04, .6], [1.96, .42]], {detail: 128, oval: OVAL}), {color: zigzag, ...KNIT, uv: .45, hair: 40});
  for (let i = 0; i < 18; i++) pompom(b, round(i / 18, 2.15, .63), .16, [GOLD, CREAM][i % 2]);
  b.add(surface(40, 6, (a, v, out) => out.set(...round(a, 2 * v, .42)), (a, v) => [a * 6, v * 3], {flip: true}), {color: WATER, kind: 'water'});
  const band = (x, y) => y > .72 && y < 1.02 ? TEAL : CREAM;
  b.add(spin([[.55, .3], [.34, .5], [.26, .9], [.28, 1.35]], {detail: 20, smooth: 8}), {color: band, ...KNIT, uv: .5});
  b.add(spin([[.26, 1.33], [.95, 1.6], [1.07, 1.76], [.96, 1.8], [.7, 1.72]], {detail: 32}), {color: (x, y) => y > 1.7 ? CREAM : CORAL, ...KNIT, uv: .5});
  b.add(yarn(Array.from({length: 16}, (_, i) => round(i / 16, 1.03, 1.8, 1)), .07, {closed: true, ply: 2, around: 7, step: .14}), {color: GOLD, kind: 'yarn'});
  b.add(ball(.93, .06, .93, 20), {color: WATER, at: [0, 1.74, 0], kind: 'water'});
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU + wobble(), x = Math.sin(a), z = Math.cos(a) * .72, out = wobble() * 1.1;
    b.add(yarn([[x * .98, 1.8, z * 1.3], [x * 1.2, 1.7, z * 1.55], [x * 1.36 + out, 1.2, z * 1.62], [x * 1.38 - out, .8, z * 1.62], [x * 1.42, .44, z * 1.6]], .024, {ply: 2, taper: -.5, around: 6, step: .08}), {color: i % 2 ? 0x97d0da : WATER, kind: 'water'});
    b.add(ball(.14, .05, .14, 8), {color: 0xe6f6f4, kind: 'cotton', at: [x * 1.42, .46, z * 1.6], hair: 500, len: .06});
  }
  b.within({at: [0, 1.98, 0], size: .74}, () => frog(b));
}

/** Fae's journal, lying shut: knitted covers round its pages, a clover sewn on the front and a band round it. */
export function journal(b) {
  const cover = {color: 0x236f74, ...KNIT, uv: 1, hair: 0};
  for (const y of [.022, .148]) b.add(pillow(.6, .044, .48, .02, .004, .12), {...cover, at: [0, y, 0]});
  b.add(pillow(.56, .09, .45, .02, 0, .3, 2), {color: CREAM, at: [.012, .085, 0], ...KNIT, uv: 2, hair: 0});
  // the pages' edges, knitted in rows round the three open sides
  for (const [i, y] of [.061, .086, .111].entries()) b.add(yarn([[-.25, y, .228], [.296, y, .228], [.296, y, -.228], [-.25, y, -.228]], .0135, {ply: 2, around: 6, step: .022, tension: .05}), {color: i % 2 ? 0xe2c88f : CREAM, kind: 'yarn'});
  b.add(pillow(.08, .17, .49, .04, 0, .2), {color: CORAL, ...KNIT, uv: 1, hair: 0, at: [-.29, .085, 0]});
  for (const [x, z] of [[0, -.065], [.065, 0], [0, .065], [-.065, 0]]) b.add(ball(.058, .024, .058, 10), {color: GOLD, at: [x - .02, .176, z], ...KNIT, uv: 1.4, hair: 0});
  b.add(yarn([[-.02, .18, .06], [.02, .182, .12], [.07, .18, .15]], .012, {ply: 0, around: 5, step: .03}), {color: 0x86b552, kind: 'yarn'});
  // an elastic band right round it
  b.add(yarn([[.19, .17, -.236], [.19, .17, .236], [.19, .008, .236], [.19, .008, -.236]], .014, {closed: true, ply: 0, around: 5, step: .03, tension: .03}), {color: RED, kind: 'yarn'});
}

const DARK = 0x6f4a33;
/** Mom's old toy chest, `w` wide and `d` deep: a Fair Isle body under a striped lid, strapped in gold. */
export function toyChest(b, w, d) {
  const tooth = x => Math.abs(((x + 20) / .56) % 1 * 2 - 1);
  const isle = (x, y) => Math.abs(y) > .21 ? TEAL : y > (tooth(x) - .5) * .34 ? CREAM : RED;
  b.add(pillow(w * .98, .14, d * .98, .03, 0, .6), {color: DARK, at: [0, .07, 0], ...KNIT});
  b.add(pillow(w, .7, d, .022, 0, .07), {color: isle, at: [0, .49, 0], ...KNIT, uv: .7, hair: 40});
  // a dark gap, and a flat lid that stands proud of the box all round
  b.add(pillow(w - .02, .07, d - .02, .02, 0, .5, 2), {color: 0x2c1c16, at: [0, .865, 0], ...KNIT, hair: 0});
  b.add(pillow(w + .14, .2, d + .14, .018, 0, .14), {color: RED, at: [0, .99, 0], ...KNIT, uv: .7, hair: 20});
  // the seam on the lid's lower edge, where it is seen from above, and a piped lip round its flat top
  const round = (y, thick, color) => {
    const x = w / 2 + .062, z = d / 2 + .065;
    b.add(yarn([[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]], thick, {closed: true, ply: 0, around: 7, step: .12, tension: .04}), {color, kind: 'yarn'});
  };
  round(.9, .027, 0x3a241c);
  round(1.085, .02, CREAM);
  for (const x of [-w * .3, w * .3]) { // two bands and a lock between them: a crossed middle one reads as ribbon
    b.add(pillow(.13, .68, .05, .02, 0, .3, 2), {color: GOLD, at: [x, .49, d / 2 + .015], ...KNIT, uv: 1, hair: 0});
    b.add(pillow(.14, .23, d + .18, .05, .008, .3, 2), {color: GOLD, at: [x, .995, 0], ...KNIT, uv: 1, hair: 0});
  }
  b.add(pillow(.3, .34, .08, .05, .008, .3), {color: GOLD, at: [0, .86, d / 2 + .09], ...KNIT, uv: 1.2, hair: 0});
  b.add(ball(.045, .045, .02, 10), {color: INK, at: [0, .89, d / 2 + .135]});
  b.add(pillow(.035, .09, .02, .01, 0, .3, 2), {color: INK, at: [0, .83, d / 2 + .135]});
  // gold caps on the front corners, as a chest wears and a parcel never does
  for (const s of [-1, 1]) for (const y of [.22, .76]) b.add(pillow(.2, .17, .2, .04, .004, .3, 2), {color: GOLD, at: [s * (w / 2 - .06), y, d / 2 - .06], ...KNIT, uv: 1, hair: 0});
}

const STONE = 0xd9cbb4, DUSK = 0x7a5aa8, LILAC = 0xb59cd8, LEAF = 0x6f9a4e;
/** The Dream Memory Shrine: a knitted limestone lantern among the clover, a star on its dusk-purple roof. */
export function dreamShrine(b) {
  const zigzag = x => Math.abs(((x + 20) / .3) % 1 * 2 - 1);
  b.add(pillow(1.5, .24, .85, .1, .01, .08), {color: (x, y) => y > (zigzag(x) - .5) * .1 ? STONE : LILAC, at: [0, .12, 0], ...KNIT, uv: .8});
  b.add(pillow(1.14, .15, .62, .07, .01, .2), {color: 0xb8c7a4, at: [0, .3, 0], ...KNIT, uv: .8});
  // the lantern stands a little proud of its footing, so it is seen across the meadow
  b.within({at: [0, -.05, 0], size: 1.15}, () => {
    b.add(spin([[.28, .34], [.17, .46], [.14, .82], [.18, .92], [.3, 1.0]], {detail: 20, smooth: 6}), {color: (x, y) => y > .56 && y < .68 || y > .76 && y < .84 ? LILAC : STONE, ...KNIT, uv: .7});
    b.add(pillow(.76, .12, .62, .06, .008, .2), {color: STONE, at: [0, 1.06, 0], ...KNIT, uv: .8});
    b.add(pillow(.48, .44, .36, .1, .02, .2), {color: (x, y) => Math.hypot(x, y) < .13 ? 0xfff2b0 : 0xffb42e, at: [0, 1.33, 0], kind: 'glow'});
    for (const x of [-.29, .29]) for (const z of [-.22, .22]) b.add(yarn([[x, 1.1, z], [x, 1.33, z], [x, 1.56, z]], .055, {ply: 2, around: 7, step: .07}), {color: STONE, kind: 'yarn'});
    // a cross of yarn over the window, as a lantern's panes
    b.add(yarn([[0, 1.12, .19], [0, 1.54, .19]], .018, {ply: 0, around: 5, step: .1}), {color: DUSK, kind: 'yarn'});
    b.add(yarn([[-.23, 1.33, .19], [.23, 1.33, .19]], .018, {ply: 0, around: 5, step: .1}), {color: DUSK, kind: 'yarn'});
    const ribs = (x, y, z) => Math.floor((Math.atan2(x, z) / TAU + 1) * 12) % 2 ? DUSK : LILAC;
    b.add(spin([[.7, 1.6], [.54, 1.56], [.32, 1.66], [.14, 1.82], [.02, 1.92]], {detail: 48, oval: .86}), {color: ribs, ...KNIT, uv: .8});
    b.add(yarn(Array.from({length: 20}, (_, i) => round(i / 20, .7, 1.6, .86)), .05, {closed: true, ply: 2, around: 7, step: .1}), {color: GOLD, kind: 'yarn'});
    // the star stands clear of the roof on its own stem
    b.add(yarn([[0, 1.86, 0], [0, 2, 0], [0, 2.13, 0]], .036, {ply: 2, around: 7, step: .05}), {color: CREAM, kind: 'yarn'});
    b.add(ball(.065, .045, .065, 10), {color: GOLD, at: [0, 1.93, 0], ...KNIT, uv: 1.4});
    star(b, {at: [0, 2.22, 0], turn: [Math.PI / 2, 0, 0]}, .19, GOLD);
    b.add(yarn(Array.from({length: 10}, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? .1 : .23; return [Math.sin(a) * r, 2.22 + Math.cos(a) * r, .07]; }), .028, {closed: true, ply: 2, around: 6, step: .05, tension: 0}), {color: 0xffe08a, kind: 'yarn'});
    // three dreams, hung from the eave
    for (const [x, y, color] of [[-.56, 1.24, LILAC], [.56, 1.1, 0x7fc8bc], [.4, 1.3, 0xf5c66c]]) {
      const z = Math.sqrt(1 - (x / .7) ** 2) * .6;
      // a dark thread, looped over the eave
    b.add(yarn([[x, y, z], [x * 1.04, (y + 1.6) / 2, z], [x, 1.6, z]], .0095, {ply: 0, around: 5, step: .06}), {color: 0x4f356f, kind: 'yarn'});
    b.add(yarn(Array.from({length: 10}, (_, i) => [x, 1.6 + Math.cos(i / 10 * TAU) * .075, z + Math.sin(i / 10 * TAU) * .075]), .012, {closed: true, ply: 0, around: 5, step: .04}), {color: 0x4f356f, kind: 'yarn'});
      pompom(b, [x, y, z], .09, color);
    }
  });
  for (const [x, z] of [[-.58, .26], [.6, .24], [-.46, -.3], [.5, -.28]]) {
    for (let i = 0; i < 3; i++) b.add(ball(.11, .075, .11, 10), {color: LEAF, at: [x + Math.cos(i * 2.1) * .09, .28, z + Math.sin(i * 2.1) * .09], ...KNIT, uv: 1.2});
    pompom(b, [x, .38, z], .06, 0xf0a2b2);
  }
}
