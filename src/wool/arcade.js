import {BoxGeometry} from 'three';
import {ball, blend, pillow, spin, yarn} from './knit.js';
import {FUZZ, ringPoints, star} from './dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, INKY, WOOD} from './sets.js';
import {NAP, button, cord, cushion, edging, rib} from './furnish.js';
import {letters} from './lettering.js';

// The arcade's own pieces. Each is sewn round the middle of its footprint, facing
// +z into the room; screens and bulbs are yarn that glows. The machines you play are
// special things, sewn as written under any coat.
const TAU = Math.PI * 2;
// The room is full of big soft things, so each wears its fibres thinly.
const body = (b, w, h, d, at, color, more = {}) => cushion(b, w, h, d, at, color, {hair: 220, len: .036, wide: .0052, ...more});
const felt = (b, w, h, d, at, color, more = {}) => b.add(pillow(w, h, d, Math.min(w, h, d) * .45, .006, 1.1), {color, kind: 'knit', uv: .8, at, ...NAP, hair: 180, wide: .0056, ...more});
const glow = (b, w, h, d, at, color, more = {}) => b.add(pillow(w, h, d, Math.min(w, h, d) * .45, 0, 1.1), {color, kind: 'glow', at, ...more});
const line = (b, points, r, color, more = {}) => cord(b, points, r, color, {hair: 260, ...more});
const square = (b, side, at, color) => b.add(new BoxGeometry(side, side, .02), {color, kind: 'glow', at});
const bead = (b, at, r, color, more = {}) => b.add(ball(r, r, r, 10), {color, at, ...more});

// What is going on behind each cabinet's glass, on a screen `w` by `h` about (0, y).
const SCREENS = [
  {back: 0x2f6a4a, play(b, w, h, y, z) { // three moles up out of their holes, and the mallet
    for (const [x, dy] of [[-.3, -.14], [0, .03], [.3, -.17]]) {
      glow(b, .3, .08, .02, [x * w, y + dy - .1, z], 0x1f4a34);
      b.add(ball(.09, .11, .05, 12), {color: 0xd9a070, at: [x * w, y + dy, z + .02], kind: 'knit', uv: .4});
      for (const s of [-1, 1]) bead(b, [x * w + s * .03, y + dy + .03, z + .07], .016, INKY);
      bead(b, [x * w, y + dy - .01, z + .075], .022, 0xf2a0a8);
    }
    line(b, [[.24 * w, y + .1, z + .04], [.34 * w, y + .26, z + .04]], .025, GOLD);
    b.add(ball(.11, .065, .05, 10), {color: CORAL, at: [.22 * w, y + .08, z + .05], turn: [0, 0, -.5], kind: 'knit', uv: .4});
  }},
  {back: 0x2b2c66, play(b, w, h, y, z) { // a comet on its way up, among stars
    for (let i = 0; i < 14; i++) bead(b, [(((i * 7) % 13) / 13 - .46) * w, y + (((i * 5) % 11) / 11 - .45) * h, z], .012, 0xfff3c8, {kind: 'glow'});
    line(b, [[.17 * w, y + .09, z + .02], [-.1 * w, y - .14, z + .02], [-.36 * w, y - .24, z + .02]], .075, 0xffb35a, {taper: .85, kind: 'glow'});
    bead(b, [.2 * w, y + .12, z + .04], .1, 0xffd277, {kind: 'glow'});
    bead(b, [.2 * w, y + .12, z + .12], .05, 0xfff2c0, {kind: 'glow'});
  }},
  {back: 0x23465c, play(b, w, h, y, z) { // rows of little square invaders
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * w * .22, v = y + .2 - j * .16, color = [0xe8c24c, 0x66c8b8, 0xe87a9a][j];
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, 1]]) square(b, .036, [x + dx * .04, v + dy * .04, z + .01], color);
    }
    glow(b, .14, .05, .02, [0, y - .29, z + .01], 0xfff2c0);
    glow(b, .04, .06, .02, [0, y - .245, z + .01], 0xfff2c0);
  }},
  {back: 0x51306b, play(b, w, h, y, z) { // neon beams from a lamp down to the floor
    for (let i = 0; i < 5; i++) line(b, [[0, y + .1, z + .01], [(i - 2) * w * .22, y - h / 2 + .04, z + .01]], .018, [0xffd24a, 0x66d8c8, 0xff8ac0][i % 3], {kind: 'glow'});
    bead(b, [0, y + .12, z], .13, 0xe8a83c, {kind: 'glow'});
    glow(b, .22, .1, .05, [0, y - .25, z + .04], 0xc84a62);
  }},
  {back: 0x2f3d74, play(b, w, h, y, z) { // a trail of stars to race along
    for (let i = 0; i < 6; i++) star(b, {at: [(i - 2.5) * w * .14, y + .08 + Math.sin(i * 1.7) * .16, z + .03], turn: [Math.PI / 2, 0, 0]}, .055, i % 2 ? 0xfff0a8 : 0xffc0d4);
    bead(b, [0, y - .22, z + .03], .09, 0x6fbfe8, {kind: 'glow'});
  }},
];

/** A cabinet `w` wide and `h` high under its own name. */
export function cabinet(b, {w, h, d, body: coat, light, accent, variant, label}) {
  b.asWritten(() => {
    const front = d / 2, ink = 0x3a2038;
    body(b, w + .1, h, d, [0, h / 2, 0], coat);
    body(b, w + .14, .18, d + .02, [0, .09, .02], blend(coat, 0x2a1a30, .35));
    for (const s of [-1, 1]) line(b, [[s * (w / 2 + .02), .2, front], [s * (w / 2 + .03), h / 2, front + .02], [s * (w / 2 + .01), h - .1, front]], .055, accent);
    line(b, [[-w / 2, h - .03, front - .02], [0, h + .01, front - .02], [w / 2, h - .03, front - .02]], .06, accent);
    // the marquee: a felt plate ringed with little bulbs
    felt(b, w - .12, .38, .1, [0, h - .31, front + .02], light);
    for (let i = 0; i < 9; i++) for (const y of [h - .145, h - .475]) bead(b, [(i - 4) * (w - .24) / 8, y, front + .075], .022, i % 2 ? 0xfff6d8 : accent, {kind: 'glow'});
    letters(b, label, {at: [0, h - .31, front + .095], size: .19, color: ink});
    // the screen in its twisted surround
    const sw = w - .28, sh = .68, sy = h - .93;
    felt(b, w - .12, .84, .07, [0, sy, front], 0x3a2c50);
    glow(b, sw, sh, .03, [0, sy, front + .045], SCREENS[variant].back);
    edging(b, sw + .05, sh + .05, [0, sy, front + .075], .045, CREAM);
    SCREENS[variant].play(b, sw, sh, sy, front + .07);
    // the control shelf stands proud of it all
    const ledge = h - 1.52;
    b.add(pillow(w + .04, .15, .42, .06, .01), {color: accent, kind: 'knit', uv: .8, at: [0, ledge, front + .1], turn: [.14, 0, 0], ...NAP});
    line(b, [[-w * .24, ledge + .07, front + .12], [-w * .26, ledge + .29, front + .12]], .03, 0x57466f);
    bead(b, [-w * .26, ledge + .31, front + .12], .075, 0xd8485c, {kind: 'knit', uv: .4, ...FUZZ, hair: 900});
    [light, 0xe8606f, 0x66bfb0].forEach((color, i) => button(b, [w * (.04 + i * .14), ledge + .11, front + .17], .055, color));
    // a sunburst under the shelf, and the coin door
    const top = ledge - .16, foot = .22;
    felt(b, w - .16, top - foot + .06, .05, [0, (top + foot) / 2, front + .005], accent);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (i + .5) / 7, x = -Math.cos(a) * (w / 2 - .14), y = foot + .05 + Math.sin(a) * (top - foot - .1); line(b, [[x * .12, foot + .05, front + .045], [x, Math.min(top, y), front + .045]], .035, i % 2 ? light : coat); }
    felt(b, .3, .34, .07, [0, foot + .17, front + .05], 0x54406a);
    for (const s of [-1, 1]) glow(b, .03, .09, .02, [s * .06, foot + .21, front + .095], 0xf0c860);
    button(b, [0, foot + .07, front + .095], .035, CREAM);
  });
}

/** The token machine by the door. */
export function tokenMachine(b) {
  felt(b, .52, .16, .42, [0, .08, 0], 0x2c2744);
  body(b, .54, 1.04, .42, [0, .65, 0], 0xe0a844);
  felt(b, .6, .2, .46, [0, 1.22, .02], 0x2a2540);
  letters(b, 'TOKENS', {at: [0, 1.22, .275], size: .078, color: 0xffe08a});
  felt(b, .3, .28, .05, [0, .66, .215], 0x3a3358);
  glow(b, .14, .045, .02, [0, .72, .25], 0xd860b0);
  line(b, [[.1, .56, .25], [.1, .48, .29]], .022, 0x9aa5ae);
  edging(b, .46, .94, [0, .65, .215], .022, CREAM);
}

// Something small and soft to win: round body, ears, a muzzle and two eyes.
function plush(b, x, y, z, color, s = 1) {
  const coat = {kind: 'knit', uv: .4, ...FUZZ, hair: 420, wide: .0044};
  b.add(ball(.14 * s, .13 * s, .14 * s, 12), {color, at: [x, y + .13 * s, z], ...coat});
  for (const e of [-1, 1]) b.add(ball(.055 * s, .06 * s, .05 * s, 8), {color, at: [x + e * .1 * s, y + .24 * s, z], ...coat});
  b.add(ball(.07 * s, .055 * s, .045 * s, 8), {color: 0xfff3dc, at: [x, y + .11 * s, z + .11 * s]});
  for (const e of [-1, 1]) bead(b, [x + e * .045 * s, y + .16 * s, z + .128 * s], .019 * s, INKY);
  bead(b, [x, y + .125 * s, z + .155 * s], .022 * s, 0x4a3340);
}
const PLUSH = [0xf6bd63, 0x6fc3d7, 0xe482a8, 0xf6a8c0, 0x9d8ad8, 0x8ecb7a];

/** The prize counter: panelled front, brass rail, till, rolls of tickets and a crate of toys. */
export function ticketCounter(b, {w, d}) {
  const front = d / 2, top = 1.19, brass = 0xd9a441;
  felt(b, w + .04, .18, d + .02, [0, .09, 0], 0x5e3330);
  body(b, w, 1, d, [0, .58, 0], 0xb85c4a);
  const panels = Math.max(3, Math.round(w / 1.05));
  for (let i = 0; i < panels; i++) {
    const x = -w / 2 + (i + .5) * w / panels;
    felt(b, w / panels - .18, .72, .06, [x, .66, front + .01], i % 2 ? 0xffe9c9 : 0xf6c96a);
    edging(b, w / panels - .34, .54, [x, .66, front + .05], .026, 0x8c4a40);
  }
  body(b, w + .14, .14, d + .12, [0, 1.13, 0], 0xd9a870);
  line(b, [[-w / 2 - .04, 1.07, front + .07], [w / 2 + .04, 1.07, front + .07]], .045, 0x8c4a40);
  line(b, [[-w / 2 + .25, .24, front + .16], [w / 2 - .25, .24, front + .16]], .04, brass);
  for (const s of [-1, 1]) line(b, [[s * (w / 2 - .3), .24, front + .16], [s * (w / 2 - .3), .24, front + .01]], .028, brass);
  // the till
  const till = w / 2 - 1;
  body(b, .66, .48, .5, [till, top + .25, 0], rib(0x6d6a90), {uv: .65, hair: 500});
  felt(b, .58, .14, .42, [till, top + .52, -.04], 0x3a3858);
  glow(b, .34, .11, .03, [till, top + .43, .265], 0x5fb8c4);
  for (let i = 0; i < 6; i++) button(b, [till - .16 + (i % 3) * .16, top + .27 - Math.floor(i / 3) * .11, .27], .044, i % 2 ? 0xf6c96a : 0xf6a8c0);
  // tickets, wound up in rolls
  felt(b, 1.3, .08, .56, [-w / 2 + 1.15, top + .04, .08], 0x7a4b3a);
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + .74 + i * .27;
    for (let k = 0; k < 4; k++) line(b, ringPoints(.082, [x, top + .11 + k * .048, .12], 10), .032, k === 2 ? (i % 2 ? 0xf6a8c0 : 0xf6c96a) : 0xfff0dc, {closed: true, ply: 0});
  }
  // a crate of prizes
  body(b, 1.7, .34, .56, [.06, top + .17, -.06], 0x9c6b48);
  line(b, [[-.79, top + .34, .23], [.91, top + .34, .23]], .036, CREAM);
  for (let i = 0; i < 6; i++) plush(b, -.56 + i * .25, top + .34 + (i % 2) * .02, -.06 + (i % 2) * .1, PLUSH[i], .92);
}
/** The scalloped awning on the wall behind the counter. */
export function valance(b, w) {
  const stripes = Math.max(5, Math.round(w / .5));
  for (let i = 0; i < stripes; i++) {
    const x = -w / 2 + (i + .5) * w / stripes, color = i % 2 ? 0xf6c96a : 0xe88973;
    felt(b, w / stripes, .3, .1, [x, 2.44, .05], color);
    b.add(ball(w / stripes / 2, .11, .06, 10), {color, at: [x, 2.29, .08], kind: 'knit', uv: .5, ...NAP});
    bead(b, [x, 2.2, .1], .035, CREAM);
  }
  line(b, [[-w / 2, 2.6, .08], [w / 2, 2.6, .08]], .05, CREAM);
}

/** The claw machine, open-sided, its prizes in a heap under the claw. */
export function clawMachine(b, {w, d}) {
  b.asWritten(() => {
    const front = d / 2, pink = 0xe86a9a, blush = 0xffd1e2;
    body(b, w, .8, d, [0, .44, 0], rib(0xfff0dc), {uv: .65, hair: 320});
    body(b, w + .04, .2, d + .04, [0, .11, 0], pink);
    body(b, w * .96, .12, d * .96, [0, .86, 0], blush);
    felt(b, .8, .34, .06, [w * .22, .5, front + .02], 0x4b4566);
    glow(b, .34, .08, .02, [w * .22, .57, front + .062], 0xe8b850);
    for (let i = 0; i < 2; i++) button(b, [w * .1 + i * .26, .43, front + .075], .075, i ? 0xf6a8c0 : 0x7fd0bd);
    felt(b, .68, .42, .06, [-w * .28, .44, front + .02], 0x3b3354);
    felt(b, .52, .26, .04, [-w * .28, .46, front + .05], 0x171326);
    line(b, [[-w * .28 - .3, .33, front + .08], [-w * .28 + .3, .33, front + .08]], .032, CREAM);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      line(b, [[x * (w / 2 - .12), .84, z * (d / 2 - .12)], [x * (w / 2 - .12), 1.5, z * (d / 2 - .12)], [x * (w / 2 - .12), 2.14, z * (d / 2 - .12)]], .075, CREAM);
      bead(b, [x * (w / 2 - .12), 2.08, z * (d / 2 - .12) + .02], .1, blush, {...FUZZ, hair: 900});
    }
    felt(b, w * .84, 1.18, .07, [0, 1.46, -d / 2 + .12], rib(0x9fd0dc), {uv: .65});
    glow(b, w * .66, .04, d * .5, [0, 2.06, 0], 0xd8c89a);
    const toys = [0xffb3c6, 0xffe08a, 0x9fe3d0, 0xb8a6ef, 0xffc58f, 0x8fd3f0, 0xf6a0b8, 0xfff0c2, 0xf6bd63, 0xe482a8];
    for (let i = 0; i < 11; i++) {
      const x = -w * .3 + (i % 6) * w * .12 + (i % 2) * .05, z = -d * .18 + Math.floor(i / 6) * d * .26 + (i % 3) * .04, r = .14 + (i % 3) * .025;
      plush(b, x, .9 + Math.floor(i / 6) * .08, z, toys[i % toys.length], r / .14);
    }
    // the claw on its rail
    line(b, [[0, 2, -d * .45], [0, 2, d * .45]], .03, 0x8d92a8);
    line(b, [[.1, 2, .02], [.1, 1.72, .02]], .024, 0x8d92a8);
    bead(b, [.1, 1.68, .02], .095, GOLD, {kind: 'knit', uv: .4, ...FUZZ, hair: 900});
    for (const [x, z] of [[-.2, 0], [.2, 0], [0, .2]]) line(b, [[.1, 1.66, .02], [.1 + x, 1.54, .02 + z], [.1 + x * .75, 1.38, .02 + z * .75]], .028, GOLD);
    body(b, w * .99, .28, d * .96, [0, 2.24, 0], blush);
    body(b, w * .96, .1, d * .9, [0, 2.4, 0], pink);
    for (let i = 0; i < 12; i++) bead(b, [(i - 5.5) * w * .072, 2.14, front + .02], .03, i % 2 ? 0xffd6e8 : 0xf09ac0, {kind: 'glow'});
    felt(b, w * .52, .34, .08, [0, 2.3, front + .02], pink);
    edging(b, w * .52 - .04, .3, [0, 2.3, front + .065], .03, CREAM);
    letters(b, 'CLAW', {at: [0, 2.3, front + .085], size: .19, color: 0xfff6ea});
  });
}

/** Skee-ball along +x: three lanes up to their rings. Returns the height of the ramp's middle. */
export function skeeBall(b, {w, d}) {
  const length = w - .5, rise = .92, tilt = Math.atan2(rise, length), mid = .16 + rise / 2 + .1, slope = [0, 0, tilt];
  b.asWritten(() => {
    const along = (x, up = 0) => [x * Math.cos(tilt) - up * Math.sin(tilt), mid + x * Math.sin(tilt) + up * Math.cos(tilt)];
    b.add(pillow(length, .15, d * .84, .06, 0, 1.1), {color: 0xe0b077, kind: 'knit', uv: .8, at: [0, mid, 0], turn: slope, ...NAP});
    for (const s of [-1, 1]) { const [x0, y0] = along(-length / 2 - .06, .16), [x1, y1] = along(length / 2 + .06, .16); line(b, [[x0, y0, s * d * .45], [(x0 + x1) / 2, (y0 + y1) / 2, s * d * .45], [x1, y1, s * d * .45]], .11, 0x9c6b48); }
    for (const z of [-.16, .16]) { const [x0, y0] = along(-length / 2, .1), [x1, y1] = along(length / 2, .1); line(b, [[x0, y0, z * d], [x1, y1, z * d]], .036, 0x8a5a3c); }
    body(b, .2, .32, d * .92, [-length / 2 + .1, .27, 0], 0x8a5a3c);
    // the target board, ringed in coiled yarn
    const hx = length / 2 + .06;
    body(b, .18, 1.15, d * .94, [hx, 1.58, 0], 0x7a5240);
    for (const z of [-d * .27, 0, d * .27]) {
      for (let i = 0; i < 3; i++) line(b, Array.from({length: 12}, (_, k) => [hx - .115, 1.8 + Math.cos(k / 12 * TAU) * (.17 - i * .05), z + Math.sin(k / 12 * TAU) * (.17 - i * .05)]), .027, [0x6fc3d7, 0x8fd17c, 0xffd166][i], {closed: true, ply: 2, around: 8, step: .04, hair: 700});
      bead(b, [hx - .12, 1.8, z], .045, 0x201820);
      felt(b, .04, .15, .2, [hx - .13, 2.14, z], 0xfff3df);
    }
    for (let i = 0; i < 9; i++) bead(b, [hx - .1, 2.26, (i - 4) * d * .1], .028, 0xe8b850, {kind: 'glow'});
    line(b, [[hx, 2.22, -d * .49], [hx, 2.22, d * .49]], .07, 0x8a5a3c);
    // balls waiting at the low end
    for (const z of [-d * .27, 0, d * .27]) {
      const at = [-length / 2 + .38, .37, z];
      b.add(ball(.1, .1, .1, 14), {color: 0xe9d5b2, at, kind: 'knit', uv: .4, ...FUZZ, hair: 900});
      line(b, ringPoints(.097, at, 10), .012, 0x8c6b5d, {closed: true, ply: 0});
    }
    for (const x of [-length / 2 + .25, 0, length / 2 - .16]) {
      const tall = x < 0 ? .42 : x > 0 ? 1.06 : .72;
      for (const s of [-1, 1]) line(b, [[x, 0, s * d * .38], [x, tall / 2, s * d * .38], [x, tall, s * d * .38]], .07, 0x8a5a3c);
    }
  });
  return mid;
}

/** The gumball machine: pompoms in a globe of wound yarn. */
export function gumballMachine(b) {
  b.asWritten(() => {
    const knit = {kind: 'knit', uv: .6, ...NAP};
    b.add(spin([[.02, 0], [.36, .01], [.34, .09], [.18, .18], [.17, .42], [.27, .62], [.02, .63]], {detail: 20}), {color: 0x4a5068, ...knit});
    b.add(spin([[.02, .58], [.28, .6], [.29, .86], [.28, 1.02], [.02, 1.04]], {detail: 20}), {color: 0xd64b5a, ...knit});
    for (const [r, y] of [[.33, 1.05], [.31, 1.66]]) line(b, ringPoints(r, [0, y, 0], 16), .055, 0xf3c965, {closed: true});
    felt(b, .22, .2, .09, [0, .82, .27], 0xf3c965);
    felt(b, .09, .12, .03, [0, .83, .32], 0x3a2d33);
    button(b, [0, .68, .29], .065, 0xd64b5a);
    const colors = [0xf26d7a, 0xf6c445, 0x6fc3d7, 0x8ecb7a, 0xb99fd2, 0xff9f6e, 0xf7a8c0, 0x9fe0c0];
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, r = (Math.floor((i % 21) / 7) + 1) * .085;
      b.add(ball(.066, .064, .066, 8), {color: colors[i % colors.length], at: [Math.sin(a) * r, 1.13 + (i % 7) * .06, Math.cos(a) * r * .85], kind: 'knit', uv: .35, ...FUZZ, hair: 500});
    }
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; line(b, [[.31, 1.07], [.4, 1.26], [.41, 1.45], [.31, 1.65]].map(([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r]), .016, CREAM); }
    b.add(spin([[.02, 1.66], [.33, 1.69], [.27, 1.82], [.15, 1.88], [.02, 1.9]], {detail: 20}), {color: 0xd64b5a, ...knit});
    bead(b, [0, 1.94, 0], .085, 0xf3c965, {...FUZZ, hair: 900});
  });
}

/** A sagging cord of pompom bulbs from x = `from` to `to`, on a wall, its top at `y`. */
export function bulbCord(b, from, to, y, colors) {
  const long = to - from, swags = Math.max(1, Math.round(long / 2.4)), swing = long / swags;
  const drop = x => { const u = ((x - from) % swing) / swing; return y - .05 - .16 * 4 * u * (1 - u); };
  line(b, Array.from({length: swags * 6 + 1}, (_, i) => { const x = from + i * long / (swags * 6); return [x, drop(Math.min(x, to - .001)), .1]; }), .022, CREAM);
  for (let x = from + .25, i = 0; x < to - .1; x += .42, i++) {
    bead(b, [x, drop(x) - .04, .11], .03, DARKWOOD);
    b.add(ball(.07, .09, .07, 10), {color: colors[i % colors.length], at: [x, drop(x) - .13, .11], kind: 'glow'});
  }
  for (const x of [from, to]) button(b, [x, y - .05, .12], .07, CORAL);
}

/** A twisted frame for a picture `w` by `h`, with a button to hang it from. */
export function pictureFrame(b, w, h, color) {
  felt(b, w + .14, h + .14, .05, [0, 0, 0], color);
  edging(b, w + .07, h + .07, [0, 0, .06], .055, blend(color, WOOD, .35));
  button(b, [0, h / 2 + .16, .05], .055, GOLD);
}
