import {ball, pillow, yarn} from './knit.js';
import {plate} from './furnish.js';

// The special things: knitted with their stitches showing and striped in bright
// yarn, so each is seen at once among the felt. Each is sewn round its own
// origin, facing +z, with y = 0 on the ground.
const TAU = Math.PI * 2;
const CREAM = 0xfff1cf, RED = 0xd8463c, GOLD = 0xf4b81e, BLUE = 0x3f7fc4, TEAL = 0x2f9a92, WOOD = 0xa9683c, INK = 0x33222a;

// Stitches about ten centimetres wide, big enough to read from the camera, and
// only a little loose fibre so that it does not hide them.
const KNIT = {kind: 'knit', uv: .6, hair: 90, len: .045, wide: .0048};
const stripes = (a, b, each) => x => Math.floor((x + 20) / each) % 2 ? a : b;
const pompom = (b, at, r, color) => b.add(ball(r, r, r, 10), {color, at, ...KNIT, uv: .5, hair: 700});
// A ring of yarn standing upright, facing +z.
const hoop = (b, [x, y, z], r, thick, color) => b.add(yarn(Array.from({length: 20}, (_, i) => [x + Math.cos(i / 20 * TAU) * r, y + Math.sin(i / 20 * TAU) * r, z]), thick, {closed: true, ply: 0, around: 5, step: thick * 3.2}), {color, kind: 'yarn'});

/** The bus stop's sign: a barber-striped pole and a round knitted bus, with its name under it where it had one. */
export function busSign(b, x, z, {words} = {}) {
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
  if (words) b.within({at: [x, high - r - .24, z + .14]}, () => plate(b, words, {w: 1.18, h: .34, trim: RED, cloth: CREAM, ink: INK}));
}

/** The bus stop: a striped bench with fat rolled arms, and its sign beside it. */
export function busStop(b) {
  const bands = stripes(RED, CREAM, .25);
  b.add(pillow(2.4, .2, .58, .09, .03, .24), {color: bands, at: [0, .5, 0], ...KNIT});
  b.add(pillow(2.4, .46, .17, .08, .03, .24), {color: bands, at: [0, .9, -.27], turn: [-.16, 0, 0], ...KNIT});
  for (const s of [-1, 1]) {
    b.add(ball(.13, .15, .36, 12), {color: TEAL, at: [s * 1.24, .68, 0], ...KNIT});
    for (const z of [-.18, .18]) b.add(yarn([[s * 1.06, 0, z], [s * 1.04, .24, z], [s * 1.04, .46, z]], .075, {ply: 0, around: 9, step: .1}), {color: WOOD, kind: 'yarn'});
    pompom(b, [s * 1.2, 1.17, -.3], .09, TEAL);
  }
  busSign(b, 1.9, -.1);
}
