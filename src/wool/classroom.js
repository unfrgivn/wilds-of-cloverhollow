import {ball, blend, pillow, spin, yarn} from './knit.js';
import {FUZZ, ringPoints, star} from './dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, INKY, TEAL, WOOD} from './sets.js';
import {NAP, button, cord, cushion, edging, leg, note, noticeBoard, pottedPlant, rib} from './furnish.js';
import {letters} from './lettering.js';

// Ms. Maple's own pieces, sewn round the same origins the room lays them out by.
const OAK = 0xc08a5d, OAK_LIGHT = 0xe0b887, CHALK = 0xfff4d8, SLATE = 0x35544a;
const body = (b, w, h, d, at, color, more = {}) => cushion(b, w, h, d, at, color, {hair: 210, len: .036, wide: .0052, ...more});
const line = (b, points, r, color, more = {}) => cord(b, points, r, color, {hair: 260, ...more});
const thread = (b, points, color, r = .022, closed = false) => b.add(yarn(points, r, {ply: 2, around: 7, step: r * 2.2, closed, tension: .35}), {color, kind: 'yarn'});
const bead = (b, at, r, color, more = {}) => b.add(ball(r, r, r, 10), {color, at, ...more});
const fluff = (b, at, r, color, more = {}) => b.add(ball(r, r, r, 12), {color, at, kind: 'knit', uv: .4, ...FUZZ, hair: 700, ...more});

function apple(b, [x, y, z], r) {
  b.add(ball(r, r * .93, r, 14), {color: 0xd8574a, at: [x, y, z], kind: 'knit', uv: .45, ...FUZZ, hair: 900});
  thread(b, [[x, y + r * .8, z], [x + r * .2, y + r * 1.5, z]], DARKWOOD, r * .12);
  b.add(ball(r * .5, r * .16, r * .34, 8), {color: 0x5d8a58, at: [x + r * .55, y + r * 1.25, z], turn: [0, 0, .4]});
}
/** Books lying one on another, their pages showing. */
export function bookStack(b, [x, y, z], colors, {w = .52, d = .36, thick = .07} = {}) {
  colors.forEach((color, i) => {
    const turn = [0, ((i % 3) - 1) * .12, 0], at = [x + (i % 2 ? .02 : -.02), y + thick * (i + .5), z];
    b.add(pillow(w - i * .04 - .04, thick * .62, d - i * .025, .02, 0, 1.1), {color: CREAM, kind: 'knit', uv: .6, at: [at[0], at[1], at[2] + .012], turn, ...NAP, hair: 120});
    for (const s of [-1, 1]) b.add(pillow(w - i * .04, thick * .24, d - i * .025 + .02, .012, 0, 1.1), {color, kind: 'knit', uv: .6, at: [at[0], at[1] + s * thick * .36, at[2]], turn, ...NAP, hair: 200});
  });
}

// ---------- the front wall ----------
/** The chalkboard, `w` by `h` about `y`, its lesson stitched on in yarn. */
export function chalkboard(b, {w, h, y}) {
  // A special thing: knitted, whatever the room wears.
  b.asWritten(() => {
    body(b, w + .2, h + .2, .1, [0, y, .05], DARKWOOD);
    b.add(pillow(w - .04, h - .04, .08, .03, .004, .5), {color: SLATE, kind: 'knit', uv: 1.1, at: [0, y, .1], ...NAP, hair: 160, len: .022});
    edging(b, w + .05, h + .05, [0, y, .15], .085, WOOD);
    for (const s of [-1, 1]) for (const v of [-1, 1]) button(b, [s * (w / 2 + .03), y + v * (h / 2 + .03), .22], .06);
    const z = .165, at = (x, v) => [x, y + v, z];
    letters(b, 'OUR WATER CYCLE', {at: at(-.62, .58), size: .19, color: CHALK});
    thread(b, [at(-1.95, .4), at(-.62, .39), at(.7, .41)], CHALK, .016);
    // sun, cloud, rain, in order, with an arrow between
    ['SUN', 'CLOUD', 'RAIN'].forEach((word, i) => letters(b, word, {at: at([-1.75, -1.02, -.22][i], .23), size: .1, color: 0xffe1a8}));
    for (const x of [-1.44, -.62]) { thread(b, [at(x - .1, .23), at(x + .1, .23)], 0xffe1a8, .014); thread(b, [at(x + .04, .28), at(x + .11, .23), at(x + .04, .18)], 0xffe1a8, .014); }
    thread(b, ringPoints(.18).map(([u, , v]) => at(1.47 + u, .52 + v)), 0xf7d06a, .032, true);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); thread(b, [at(1.47 + c * .25, .52 + s * .25), at(1.47 + c * .34, .52 + s * .34)], 0xf7d06a); }
    for (const [x, v, r] of [[.9, .2, .15], [1.1, .28, .19], [1.32, .2, .14], [1.11, .14, .16]]) b.add(ball(r, r * .85, .05, 14), {color: 0xe8f3f1, kind: 'knit', uv: .4, at: [x, y + v, z], ...FUZZ, hair: 500});
    for (const [x, v] of [[.9, -.08], [1.07, -.12], [1.24, -.08], [1.4, -.14]]) thread(b, [at(x, v), at(x - .06, v - .22)], 0x9fd4e8, .026);
    for (let i = 0; i < 3; i++) thread(b, [at(-1.9, -.04 - i * .14), at(-1.5, .04 - i * .14), at(-1.1, -.04 - i * .14), at(-.7, -.12 - i * .14), at(-.3, -.04 - i * .14)], 0xb7e0d0, .022);
    // what the margins are for: a cat, a star and two blobs
    thread(b, ringPoints(.13).map(([u, , v]) => at(-1.65 + u, -.62 + v)), 0xf7b18d, .02, true);
    for (const s of [-1, 1]) thread(b, [at(-1.65 + s * .11, -.53), at(-1.65 + s * .12, -.42), at(-1.65 + s * .03, -.5)], 0xf7b18d, .018);
    star(b, {at: at(-.9, -.62), turn: [Math.PI / 2, 0, 0]}, .13, 0xf7e0a0);
    fluff(b, at(-.2, -.62), .085, 0xf1a6b4);
    fluff(b, at(-.05, -.66), .06, 0xf1a6b4);
    // the tray, its stubs of chalk and the rubber
    const ledge = y - h / 2 - .13;
    body(b, w + .3, .1, .3, [0, ledge, .16], WOOD);
    line(b, [[-w / 2 - .12, ledge, .31], [w / 2 + .12, ledge, .31]], .035, OAK_LIGHT);
    for (const [x, color, long] of [[-.8, CHALK, .27], [.9, 0xf3bcc7, .21], [.2, 0xa6d4e6, .2]]) line(b, [[x - long / 2, ledge + .08, .2], [x + long / 2, ledge + .08, .2]], .03, color);
    body(b, .26, .09, .13, [.48, ledge + .1, .2], 0x596a73);
    body(b, .24, .04, .11, [.48, ledge + .16, .2], 0xd9c9a8);
  });
}
/** A line of children's pictures pegged up between `-half` and `half`. */
export function clothesline(b, {half, y, z, sag, w, h, art}) {
  const at = u => y - Math.sin(u * Math.PI) * sag;
  line(b, Array.from({length: 13}, (_, i) => [-half + half * 2 * i / 12, at(i / 12), z]), .016, 0xa9866d);
  art.forEach((kind, i) => {
    const u = (i + .5) / art.length, x = -half + half * 2 * u, tilt = ((i % 3) - 1) * .06;
    note(b, kind, {at: [x, at(u) - h / 2 - .04, z + .035], w, h, tilt, color: [0xfff6e4, 0xfde7ea, 0xe6f3ee, 0xe9f1fb, 0xfff1cf][i % 5], pin: i % 2 ? GOLD : CORAL});
  });
  for (const x of [-half, half]) button(b, [x, y, z + .02], .05, CORAL);
}
/** The class rules, on a small felt poster. */
export function rules(b) {
  // A sign, like the chart in the corner and Ms. Maple's name.
  b.asWritten(() => {
    body(b, 1.04, .86, .07, [0, 0, .02], OAK_LIGHT);
    b.add(pillow(.9, .72, .05, .02, .004, 1.1), {color: 0xfff1da, kind: 'knit', uv: .9, at: [0, 0, .065], ...NAP, hair: 200});
    edging(b, .96, .78, [0, 0, .08], .03, WOOD);
    letters(b, 'CLASS RULES', {at: [0, .24, .105], size: .095, color: 0x9a4a38});
    ['BE KIND', 'LISTEN', 'TRY YOUR BEST', 'TAKE CARE'].forEach((rule, i) => {
      const y = .07 - i * .13;
      bead(b, [-.36, y, .105], .03, [CORAL, GOLD, 0x8fbf82, 0x7fb2d8][i]);
      letters(b, rule, {at: [.05, y, .1], size: .065, color: 0x5b4137, lean: true});
    });
  });
}
/** A little lamp on a crooked arm over the poster. */
export function wallLamp(b) {
  button(b, [0, -.02, .05], .08, 0xbc8a3c);
  line(b, [[0, -.02, .06], [0, -.08, .22], [0, .02, .27]], .03, 0xbc8a3c);
  b.add(spin([[.02, 0], [.11, .01], [.14, .1], [.1, .2], [.05, .22]], {detail: 16}), {color: 0xffe8c4, kind: 'knit', uv: .4, at: [0, .03, .27], ...FUZZ, hair: 600});
  bead(b, [0, .27, .27], .07, 0xffe6a8, {kind: 'glow'});
}

// ---------- storage ----------
const yarnBall = (b, at, r, color) => { fluff(b, at, r, color, {hair: 400}); for (const turn of [0, 1.1, 2.2]) b.within({at, turn: [turn, turn * 1.7, 0]}, () => thread(b, ringPoints(r * .97), blend(color, CREAM, .45), r * .13, true)); };
// Things on a shelf, from x = `from` to `to`, standing on `y`.
function shelved(b, from, to, y, z, tall, seed) {
  const colors = [0xe58e80, 0xf2c767, 0x8fc6b4, 0xb8a2d6, 0xf6e6c6, 0x6fa9ad];
  for (let x = from + .08, i = seed; x < to - .06; i++) {
    const color = colors[i % colors.length];
    if (i % 7 === 3 && x < to - .2) { yarnBall(b, [x + .05, y + .09, z], .09, color); x += .25; continue; }
    const wide = .055 + (i * 13 % 5) * .008, high = tall * (.66 + (i * 7 % 4) * .09);
    // each spine is one fat length of wool stood on end: there are dozens
    b.add(yarn([[x + wide / 2, y, z + .05], [x + wide / 2, y + high, z + .05]], wide * .62, {ply: 0, around: 8, step: .045}), {color, kind: 'knit', uv: .6, ...NAP, hair: 260});
    thread(b, [[x + .006, y + high * .76, z + .05 + wide * .66], [x + wide - .006, y + high * .76, z + .05 + wide * .66]], CREAM, .012);
    x += wide + .018;
  }
}
/** The low bookcase under the window: two shelves of books, a globe and a plant on top. */
export function bookcase(b, {w, h, d}) {
  const front = d * .82;
  body(b, w, h, .1, [0, h / 2, .1], 0x8d5d3f);
  for (const s of [-1, 1]) body(b, .14, h, d, [s * (w / 2 - .06), h / 2, d * .32], OAK);
  for (const y of [.07, h / 2, h - .06]) body(b, w - .1, .09, d, [0, y, d * .32], OAK);
  body(b, w + .18, .12, d + .14, [0, h + .03, d * .32], DARKWOOD);
  line(b, [[-w / 2 - .08, h + .03, front + .09], [w / 2 + .08, h + .03, front + .09]], .035, CREAM);
  shelved(b, -w / 2 + .14, w / 2 - .14, .11, front - .14, h / 2 - .14, 0);
  shelved(b, -w / 2 + .14, w / 2 - .14, h / 2 + .045, front - .14, h / 2 - .14, 4);
  b.within({at: [w / 2 - .32, h + .09, d * .42]}, () => pottedPlant(b, {s: .46, pot: CORAL, leaves: 7}));
  globe(b, [-w / 2 + .38, h + .09, d * .42], .15);
}
/** A knitted globe, its lands worked in green, on a brass stand with its ring. */
export function globe(b, [x, y, z], r) {
  b.add(spin([[.02, 0], [r * .75, .01], [r * .75, .05], [r * .24, .1], [r * .2, .16], [.02, .17]], {detail: 14}), {color: 0xbc8a3c, kind: 'knit', uv: .5, at: [x, y, z], ...NAP});
  const mid = y + .17 + r;
  b.add(ball(r, r, r, 28), {color: (px, py, pz) => Math.sin(px / r * 3.1 + 1) * Math.sin(py / r * 3.7) * Math.sin(pz / r * 2.9 + 2) > .06 ? 0x9fc47f : 0x7fbcd6, kind: 'knit', uv: .5, at: [x, mid, z], ...FUZZ, hair: 1300, len: .05});
  line(b, Array.from({length: 13}, (_, i) => { const a = -Math.PI / 2 + i / 12 * Math.PI * 1.15; return [x + Math.cos(a) * r * 1.13 * .94 - Math.sin(a) * r * .38, mid + Math.sin(a) * r * 1.13 * .94 + Math.cos(a) * r * .38, z]; }), r * .08, 0xbc8a3c);
}
/** The cubbies: jars on top, books below, six drawers at the foot. */
export function cubbies(b, {w, h, d}) {
  const front = d / 2 - .04;
  body(b, w, h, .1, [0, h / 2, -d / 2 + .06], 0x8d5d3f);
  for (const s of [-1, 1]) body(b, .14, h, d, [s * (w / 2 - .05), h / 2, -.02], OAK);
  for (const y of [.06, .52, .96]) body(b, w - .08, .08, d - .04, [0, y, -.02], OAK);
  body(b, w + .2, .13, d + .14, [0, h - .02, -.02], DARKWOOD);
  line(b, [[-w / 2 - .09, h - .02, front + .12], [w / 2 + .09, h - .02, front + .12]], .04, CREAM);
  // jars up top: each a knitted pot of wool under a lid
  for (let i = 0; i < 9; i++) {
    const x = -w / 2 + .35 + i * (w - .7) / 8, color = [0xe58e80, 0x8fc6b4, 0xf2c767, 0xb8a2d6, 0x6fa9ad][i % 5];
    b.add(spin([[.02, 0], [.12, .01], [.14, .06], [.14, .24], [.09, .29], [.02, .3]], {detail: 12, smooth: 2}), {color, kind: 'knit', uv: .45, at: [x, 1, front - .18], ...FUZZ, hair: 350});
    b.add(ball(.105, .04, .105, 10), {color: 0xf3d9a8, kind: 'knit', uv: .4, at: [x, 1.31, front - .18], ...FUZZ, hair: 500});
  }
  shelved(b, -w / 2 + .14, w / 2 - .14, .56, front - .16, .36, 2);
  for (let i = 0; i < 6; i++) {
    const each = (w - .16) / 6, x = -w / 2 + .08 + (i + .5) * each, color = [OAK_LIGHT, 0xd9b07a][i % 2];
    body(b, each - .07, .38, .1, [x, .29, front], rib(color), {uv: .65});
    edging(b, each - .17, .28, [x, .29, front + .055], .022, DARKWOOD);
    button(b, [x, .29, front + .06], .05);
  }
  bookStack(b, [-1.5, h + .04, -.02], [CORAL, 0xa6d4e6, 0xf6d581]);
  b.within({at: [1.55, h + .04, -.05]}, () => pottedPlant(b, {s: .62, pot: TEAL, leaves: 7}));
  body(b, .62, .26, .42, [.8, h + .17, -.02], 0xd9b07a);
  for (const y of [h + .11, h + .22]) line(b, [[.52, y, .2], [1.08, y, .2]], .026, DARKWOOD);
  body(b, .34, .14, .03, [.75, h + .36, .16], CREAM);
}
/** Picture books between the beanbags, and the rabbit who is reading them. */
export function readingPile(b) {
  [CORAL, 0xa6d4e6, 0xf6d581, 0xa9d6c2].forEach((color, i) => body(b, .68, .055, .48, [i * .03, .1 + i * .055, -i * .03], color, {turn: [0, .18 + i * .1, 0]}));
  fluff(b, [.78, .14, .28], .16, 0xf6d581);
  fluff(b, [.78, .24, .34], .11, CREAM);
  for (const s of [-1, 1]) { b.add(ball(.035, .12, .035, 8), {color: 0xf3bcc7, at: [.78 + s * .06, .38, .3], turn: [0, 0, -s * .2], kind: 'knit', uv: .4}); bead(b, [.78 + s * .04, .265, .445], .016, INKY); }
  bead(b, [.78, .232, .452], .018, 0xd9607a);
}

// ---------- desks ----------
const LEGS = [0x7fb4b8, 0xe68f7c, 0xf2c15e, 0x9d8fd0, 0x7bbf9a];
const SEATS = [0xa9d6c2, 0xe68f7c, 0xf6d581, 0xb8a5d6, 0x7fb4b8];
/** A pupil's desk and chair, the `i`th, filling a footprint `w` by `d`. */
export function pupilDesk(b, {w, d, i}) {
  const z = -d * .14, wide = Math.min(1.56, w * .84), deep = Math.min(.8, d * .46), top = .79, color = LEGS[i % 5], seat = SEATS[i % 5];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(b, [sx * wide * .41, 0, z + sz * deep * .38], [sx * wide * .38, top - .08, z + sz * deep * .35], {r: .045, color, sock: color, high: .4});
  for (const s of [-1, 1]) line(b, [[s * wide * .39, .34, z - deep * .35], [s * wide * .39, .34, z + deep * .35]], .03, color);
  body(b, wide, .11, deep, [0, top, z], OAK_LIGHT);
  line(b, [[-wide / 2 + .03, top, z + deep / 2 + .005], [wide / 2 - .03, top, z + deep / 2 + .005]], .03, color);
  body(b, wide * .9, .14, deep * .84, [0, top - .11, z], OAK);
  body(b, wide * .62, .14, .04, [0, top - .14, z + deep * .42], 0x5f8f91);
  button(b, [0, top - .14, z + deep * .45], .04);
  // the chair, tucked in, its back on two posts that run down to the floor
  const c = d * .21;
  body(b, .56, .1, .52, [0, .45, c], OAK);
  body(b, .5, .09, .46, [0, .52, c], seat, FUZZ);
  body(b, .58, .34, .1, [0, .9, c + .25], seat, FUZZ);
  edging(b, .46, .22, [0, .9, c + .31], .022, CREAM);
  for (const sx of [-1, 1]) {
    line(b, [[sx * .25, 0, c + .25], [sx * .25, .5, c + .24], [sx * .25, 1.02, c + .26]], .045, color, {twist: 1.8});
    line(b, [[sx * .23, 0, c - .21], [sx * .23, .42, c - .2]], .045, color, {twist: 1.8});
    button(b, [sx * .25, 1.05, c + .29], .045);
  }
  line(b, [[-.24, .18, c + .24], [.24, .18, c + .24]], .028, color);
  // what is on it: a page of sums, a pencil, and one thing each
  const px = i % 2 ? .17 : -.13, on = top + .055;
  b.within({at: [px, on + .012, z - .02], turn: [0, ((i % 3) - 1) * .09, 0]}, () => {
    b.add(pillow(.46, .03, .33, .012, 0, 1.1), {color: 0xfff6e4, kind: 'knit', uv: .9, ...NAP, hair: 120, len: .022});
    for (let k = 0; k < 3; k++) thread(b, [[-.17, .022, -.08 + k * .08], [k === 2 ? .03 : .17, .022, -.08 + k * .08]], 0x7fa9c4, .01);
  });
  line(b, [[-wide * .34, on + .02, z + .2], [-wide * .17, on + .02, z + .08]], .024, 0xf6d581);
  bead(b, [-wide * .34, on + .02, z + .2], .034, 0xf3bcc7);
  if (i === 0) apple(b, [-wide * .33, on + .1, z - .12], .1);
  if (i === 2) bookStack(b, [-wide * .28, on, z - .14], [0xa6d4e6], {w: .38, d: .27, thick: .08});
  if (i === 1 || i === 3) b.within({at: [wide * .31, on, z - .19]}, () => pottedPlant(b, {s: .24, pot: i === 1 ? TEAL : CORAL, leaves: 5}));
  if (i === 4) yarnBall(b, [wide * .3, on + .09, z - .12], .09, 0xb8a2d6);
}

// ---------- Ms. Maple's corner ----------
/** A reading chart: four children's rows of stars under their heading. */
export function starChart(b, {w, h, y}) {
  // A sign: knitted under any coat.
  b.asWritten(() => {
    noticeBoard(b, {w, h, y, cork: 0x7f9fba});
    cushion(b, w - .3, .24, .04, [0, y + h / 2 - .2, .18], 0xfff1cf);
    letters(b, 'STAR READERS', {at: [0, y + h / 2 - .2, .22], size: .13});
    [3, 2, 4, 1].forEach((stars, i) => {
      const x = (i - 1.5) * w * .22;
      cushion(b, w * .17, h - .4, .035, [x, y - .15, .17], [0xfde7ea, 0xfff6e4, 0xe6f3ee, 0xe9f1fb][i]);
      for (let k = 0; k < stars; k++) star(b, {at: [x, y - h / 2 + .14 + k * .14, .215], turn: [Math.PI / 2, 0, 0]}, .066, [GOLD, CORAL, TEAL, 0xb59cff][i]);
    });
  });
}
/** The teacher's desk: two drawer pedestals, a ribbed front and everything Ms. Maple keeps on top, at `z`. */
export function teacherDesk(b, {w, d, z}) {
  const top = .93, front = z + d / 2, on = top + .06;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - .34);
    body(b, .6, .2, d - .06, [x, .1, z], DARKWOOD);
    body(b, .66, .74, d, [x, .52, z], OAK);
    for (let j = 0; j < 2; j++) {
      body(b, .52, .24, .06, [x, .38 + j * .3, front + .02], OAK_LIGHT);
      button(b, [x, .38 + j * .3, front + .06], .05);
    }
  }
  body(b, w - 1.3, .56, .08, [0, .55, front - .06], rib(0x8fc6b4), {uv: .65});
  edging(b, w - 1.46, .4, [0, .55, front - .01], .025, CREAM);
  body(b, w, .12, d + .1, [0, top, z], OAK_LIGHT);
  line(b, [[-w / 2 + .03, top, front + .055], [w / 2 - .03, top, front + .055]], .04, DARKWOOD);

  globe(b, [-1.02, on - .01, z - .02], .25);
  bookStack(b, [-.18, on, z + .14], [CORAL, 0xf6d581, 0xa6d4e6], {w: .56, d: .4, thick: .065});
  b.within({at: [.58, on, z + .08], turn: [0, .06, 0]}, () => {
    for (let i = 0; i < 3; i++) b.add(pillow(.7, .03, .5, .012, 0, 1.1), {color: i % 2 ? 0xfff2de : 0xfff6e4, kind: 'knit', uv: .9, at: [i * .015, .014 + i * .03, 0], turn: [0, -i * .04, 0], ...NAP, hair: 110, len: .022});
    for (let k = 0; k < 4; k++) thread(b, [[-.25, .096, -.15 + k * .09], [k === 3 ? .02 : .25, .096, -.15 + k * .09]], 0x9a86a8, .01);
  });
  // tea, an apple from somebody, and the bell
  b.add(spin([[.02, 0], [.11, .005], [.125, .06], [.13, .22], [.1, .23], [.09, .18], [.02, .18]], {detail: 16}), {color: TEAL, kind: 'knit', uv: .45, at: [.94, on, z - .22], ...FUZZ, hair: 500});
  line(b, [[1.06, on + .18, z - .22], [1.15, on + .12, z - .22], [1.06, on + .06, z - .22]], .026, TEAL);
  apple(b, [-.38, on + .125, z - .22], .13);
  b.add(spin([[.02, 0], [.11, .005], [.115, .04], [.085, .13], [.02, .18]], {detail: 14}), {color: 0xe0a844, kind: 'knit', uv: .45, at: [-.66, on, z - .26], ...FUZZ, hair: 500});
  button(b, [-.66, on + .2, z - .26], .035, 0xbc8a3c);
  body(b, .3, .07, .2, [.26, on + .03, z - .24], 0x8f72a8, {turn: [0, .3, 0]});
  b.asWritten(() => b.within({at: [.06, on + .09, front - .1], turn: [-.4, 0, 0]}, () => {
    body(b, .74, .18, .07, [0, 0, 0], DARKWOOD);
    letters(b, 'MS. MAPLE', {at: [0, 0, .055], size: .085, color: CREAM});
  }));
  // pens in a pot
  b.add(spin([[.02, 0], [.085, .005], [.095, .18], [.07, .19], [.02, .16]], {detail: 14}), {color: 0xa6d4e6, kind: 'knit', uv: .45, at: [1.24, on, z + .24], ...FUZZ, hair: 500});
  for (let p = 0; p < 4; p++) line(b, [[1.22 + p * .012, on + .12, z + .24], [1.17 + p * .045, on + .42, z + .24 + (p % 2 - .5) * .05]], .017, [CORAL, 0xf6d581, 0x8f72a8, TEAL][p]);
  b.within({at: [-.76, on, z - .28]}, () => pottedPlant(b, {s: .32, pot: CORAL, blooms: [0xf3bcc7], leaves: 6}));
  // the lamp, leaning over the globe's side of the desk
  b.add(spin([[.02, 0], [.13, .005], [.12, .05], [.03, .08]], {detail: 14}), {color: 0xbc8a3c, kind: 'knit', uv: .5, at: [-1.34, on, z - .28], ...NAP});
  line(b, [[-1.34, on + .06, z - .28], [-1.32, on + .42, z - .28], [-1.12, on + .52, z - .28]], .028, 0xbc8a3c);
  b.add(spin([[.19, -.1], [.16, .02], [.07, .1], [.02, .11]], {detail: 16}), {color: TEAL, kind: 'knit', uv: .5, at: [-1.08, on + .52, z - .28], turn: [0, 0, .3], ...FUZZ, hair: 500});
  bead(b, [-1.07, on + .42, z - .28], .065, 0xffe6a8, {kind: 'glow'});
}
/** Her chair, with its two cushions. */
export function teacherChair(b) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(b, [sx * .33, 0, sz * .29], [sx * .31, .48, sz * .27], {r: .045, color: 0x8d5d3f, sock: CORAL, high: .45});
  body(b, .76, .12, .68, [0, .52, 0], OAK);
  body(b, .62, .11, .56, [0, .62, 0], 0x7fb4b8, FUZZ);
  for (const s of [-1, 1]) {
    line(b, [[s * .32, .5, -.29], [s * .32, 1.38, -.29]], .05, 0x8d5d3f, {twist: 1.8});
    b.add(ball(.07, .07, .07, 10), {color: GOLD, at: [s * .32, 1.43, -.29], kind: 'knit', uv: .4, ...FUZZ, hair: 500});
  }
  body(b, .6, .46, .09, [0, 1.1, -.29], OAK);
  body(b, .48, .34, .08, [0, 1.11, -.22], 0x9bc9c0, FUZZ);
}
