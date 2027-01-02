import {ball, blend, pillow} from './knit.js';
import {FUZZ, ringPoints} from './dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, INKY, TEAL, WOOD, icon} from './sets.js';
import {NAP, button, cord, cushion, edging, lamp, leg, note, pottedPlant, rib, stool} from './furnish.js';
import {letters} from './lettering.js';

// The school hallway's own pieces: the trophy cabinet, the lockers and the
// morning megaphone. Origins and facing as in furnish.js.
const OAK = 0xc08a5d, OAK_LIGHT = 0xe0b887, SILVER = 0xaab4cc;
// A cup wound from one length of yarn, coil on coil up its bowl.
function cup(b, [x, y, z], s, color) {
  cushion(b, .28 * s, .12, .2, [x, y + .06, z], 0x7a4a3a);
  button(b, [x, y + .06, z + .11], .028, CREAM);
  const coil = (low, high, from, to, turns) => Array.from({length: turns * 8 + 1}, (_, i) => { const u = i / (turns * 8), a = u * turns * Math.PI * 2, r = (from + (to - from) * Math.sin(u * Math.PI / 2)) * s; return [x + Math.sin(a) * r, y + low + (high - low) * u * s, z + Math.cos(a) * r * .8]; });
  const wool = {ply: 2, around: 9, step: .036, hair: 800};
  cord(b, coil(.13, .15, .09, .04, 2), .026, color, wool);
  cord(b, [[x, y + .16, z], [x, y + .28, z]], .036, color, wool);
  cord(b, coil(.27, .32, .05, .17, 6), .029, color, wool);
  cord(b, ringPoints(.178 * s, [x, y + .27 + .34 * s, z], 12, .8), .03, blend(color, CREAM, .55), {...wool, closed: true});
  for (const side of [-1, 1]) cord(b, [[x + side * .15 * s, y + .27 + .27 * s, z], [x + side * .27 * s, y + .27 + .25 * s, z], [x + side * .24 * s, y + .27 + .11 * s, z], [x + side * .11 * s, y + .27 + .07 * s, z]], .024, color, wool);
}

/** The oak case of cups, `width` wide, standing `depth` out from its wall. */
export function trophyCabinet(b, {width, depth}) {
  // The hall's one special thing: knitted, whatever the rest of it wears.
  b.asWritten(() => {
    cushion(b, width - .16, 2.72, .28, [0, 1.56, .2], 0x7d5238, {hair: 40});
    cushion(b, width + .1, .34, depth + .06, [0, .17, depth / 2], DARKWOOD);
    cord(b, [[-width / 2 - .02, .35, depth + .05], [width / 2 + .02, .35, depth + .05]], .055, OAK_LIGHT);
    for (const side of [-1, 1]) {
      cushion(b, .22, 2.66, depth, [side * (width / 2 - .1), 1.7, depth / 2], OAK);
      const x = side * (width / 2 - .27);
      cord(b, [[x, .4, depth], [x, 1.7, depth], [x, 2.92, depth]], .09, OAK_LIGHT, {ply: 4, twist: 1.1});
      b.add(ball(.11, .11, .11, 12), {color: GOLD, at: [x, 3.02, depth + .04], ...FUZZ, hair: 900});
    }
    cushion(b, width, .18, depth + .04, [0, 2.96, depth / 2], OAK);
    cushion(b, width + .22, .16, depth + .2, [0, 3.09, depth / 2 + .03], DARKWOOD);
    cord(b, [[-width / 2 - .08, 3.09, depth + .14], [width / 2 + .08, 3.09, depth + .14]], .04, CREAM);
    // an arched pediment with the school's clover sewn on it
    b.add(ball(width / 2 + .05, .54, .13, 40), {color: DARKWOOD, kind: 'knit', uv: .8, at: [0, 3.1, depth - .22], ...NAP, hair: 200});
    cord(b, Array.from({length: 17}, (_, i) => { const a = Math.PI * i / 16; return [-Math.cos(a) * (width / 2 + .03), 3.14 + Math.sin(a) * .5, depth - .15]; }), .06, OAK_LIGHT);
    b.within({at: [0, 3.38, depth - .08], size: .44}, () => icon(b, 'clover'));
    b.add(pillow(width - .34, 2.24, .08, .03, .004), {color: 0x6a4452, kind: 'knit', uv: .6, at: [0, 1.72, .34], ...NAP, hair: 160});
    // two shelves of cups, stood well forward so they read from across the hall
    [1.02, 1.9].forEach((y, row) => {
      cushion(b, width - .34, .09, .34, [0, y, depth - .13], OAK_LIGHT);
      const gap = (width - .68) / 4;
      for (let i = 0; i < 4; i++) cup(b, [(i - 1.5) * gap, y + .04, depth - .08], (i + row) % 2 ? .88 : 1.1, (i + row) % 3 === 2 ? SILVER : 0xd8942a);
    });
    for (const s of [-1, 1]) {
      cushion(b, width / 2 - .34, .52, .14, [s * (width / 4 - .04), .67, depth - .05], OAK_LIGHT);
      edging(b, width / 2 - .52, .34, [s * (width / 4 - .04), .67, depth + .03], .028, DARKWOOD);
      button(b, [s * .16, .67, depth + .04], .07);
      lamp(b, {at: [s * .9, 2.76, depth - .24]});
    }
  });
}

const DOORS = [0x7fb6d8, 0x86c9a6, 0x9fa9dc, 0xf0c872, 0xe39a86, 0x7fb6d8];
/** Six lockers, one left open, with whatever ends up on top of them. */
export function lockerBank(b, {width, depth}) {
  const front = depth / 2, n = DOORS.length, wide = width / n;
  cushion(b, width, .24, depth - .06, [0, .14, 0], 0x6a5660);
  cushion(b, width, 2.22, depth - .12, [0, 1.36, -.02], 0x7c93a6, {hair: 100});
  cushion(b, width + .1, .16, depth + .04, [0, 2.48, 0], 0x6f8597);
  cushion(b, width + .2, .11, depth + .1, [0, 2.6, 0], DARKWOOD);
  cord(b, [[-width / 2 - .06, 2.5, front + .05], [width / 2 + .06, 2.5, front + .05]], .045, CREAM, {ply: 3});
  DOORS.forEach((color, i) => {
    const x = -width / 2 + wide * (i + .5), rim = blend(color, CREAM, .12); // tonal piping: a dark one reads as a hard edge
    if (i === 4) {
      b.add(pillow(wide - .1, 1.84, .06, .03, 0), {color: 0x4a3840, kind: 'knit', at: [x, 1.38, front - .06], ...NAP});
      edging(b, wide - .08, 1.86, [x, 1.38, front], .03, rim);
      cushion(b, wide - .14, .07, .22, [x, 1.22, front + .02], DARKWOOD);
      cushion(b, .22, .08, .24, [x - .1, 1.3, front + .02], GOLD);
      cushion(b, .2, .12, .22, [x + .12, 1.32, front + .04], CORAL);
      cushion(b, .36, .3, .18, [x - .02, .68, front + .04], TEAL, {hair: 500});
      cord(b, [[x - .14, .8, front + .1], [x - .02, .98, front + .1], [x + .1, .8, front + .1]], .025, CREAM);
      b.within({at: [x + wide / 2, 1.38, front + .02], turn: [0, -2.15, 0]}, () => {
        cushion(b, wide - .1, 1.82, .09, [-(wide - .1) / 2, 0, 0], color, {uv: .65});
        edging(b, wide - .2, 1.7, [-(wide - .1) / 2, 0, -.06], .024, rim);
      });
      return;
    }
    cushion(b, wide - .06, 1.86, .14, [x, 1.38, front - .01], rib(color), {uv: .65});
    edging(b, wide - .14, 1.76, [x, 1.38, front + .065], .024, rim);
    for (let k = 0; k < 3; k++) cord(b, [[x - wide * .2, 2.04 + k * .085, front + .075], [x + wide * .2, 2.04 + k * .085, front + .075]], .026, blend(color, INKY, .28), {ply: 0, step: .05, hair: 900});
    b.add(pillow(.28, .22, .05, .025, .006), {color: CREAM, kind: 'knit', uv: .9, at: [x, 1.76, front + .07], hair: 350, len: .022, wide: .004});
    edging(b, .27, .21, [x, 1.76, front + .098], .018, rim);
    letters(b, String(i + 1), {at: [x, 1.76, front + .115], size: .12});
    button(b, [x + wide * .22, 1.34, front + .09], .06);
    cord(b, ringPoints(.045, [0, 0, 0], 8).map(([u, , v]) => [x + wide * .22 + u, 1.23 + v, front + .09]), .014, DARKWOOD, {closed: true, ply: 0});
  });
  note(b, 'heart', {at: [-width / 2 + wide * .5, .98, front + .095], w: .32, h: .34, tilt: -.08, color: 0xfde7ea, pin: TEAL});
  note(b, 'fish', {at: [width / 2 - wide * 2.5, 1.04, front + .095], w: .34, h: .28, tilt: .06, color: 0xfff6e4});
  b.within({at: [-1.1, 2.65, -.05]}, () => pottedPlant(b, {s: .62, leaves: 7}));
  // lost and found: a knitted basket with a scarf trailing out of it
  cushion(b, .72, .3, .52, [1, 2.8, 0], 0xd8a060);
  for (const y of [2.72, 2.86]) cord(b, [[.66, y, .27], [1.34, y, .27]], .028, DARKWOOD);
  cord(b, [[.75, 2.98, 0], [1, 3.04, .14], [1.2, 2.94, .31], [1.24, 2.72, .33]], .07, 0x9a78c0, {ply: 3});
}
/** The changing bench, with a satchel left on it. */
export function lockerBench(b) {
  cushion(b, 2.7, .16, .52, [0, .45, 0], 0xd9a066);
  cord(b, [[-1.28, .45, .27], [1.28, .45, .27]], .03, CREAM);
  for (const x of [-.98, .98]) {
    for (const z of [-.16, .16]) leg(b, [x, 0, z * 1.4], [x, .4, z], {r: .07, sock: TEAL});
    cord(b, [[x, .16, -.2], [x, .16, .2]], .035, WOOD);
  }
  cord(b, [[-.98, .18, 0], [.98, .18, 0]], .04, WOOD);
  cushion(b, .48, .32, .3, [.75, .69, 0], CORAL, {hair: 500});
  cushion(b, .5, .16, .32, [.75, .8, .01], blend(CORAL, 0x5a2030, .25), {hair: 500});
  button(b, [.75, .74, .18], .045);
  cord(b, [[.6, .86, 0], [.68, 1.02, 0], [.84, 1.02, 0], [.92, .86, 0]], .026, CREAM);
}

/** The morning megaphone, resting on its stool. */
export function megaphone(b) {
  stool(b, {h: .68, seat: TEAL});
  // A long slim horn, laid a little round to the room so its mouth and its grip both show.
  b.within({turn: [0, -.42, 0]}, () => b.within({at: [-.36, .8, 0], turn: [0, 0, -Math.PI / 2 + .22]}, () => {
    for (let i = 0; i < 10; i++) { const u = i / 9; cord(b, ringPoints(.055 + .17 * u ** 1.7, [0, .1 + u * .6, 0], 12), .042, i === 3 ? CREAM : CORAL, {closed: true, ply: 2, around: 10, step: .055}); }
    cord(b, ringPoints(.255, [0, .74, 0], 16), .05, CREAM, {closed: true});
    b.add(ball(.21, .02, .21, 16), {color: 0x7d3a48, at: [0, .7, 0], ...NAP});
    cord(b, [[0, -.02, 0], [0, .09, 0]], .055, DARKWOOD);
    cord(b, ringPoints(.07, [0, -.04, 0], 10), .032, CREAM, {closed: true});
    cord(b, [[-.02, .24, 0], [.2, .2, 0], [.22, .34, 0], [.06, .4, 0]], .036, DARKWOOD);
  }));
}
