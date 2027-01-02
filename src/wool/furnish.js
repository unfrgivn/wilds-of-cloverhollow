import {Color, Matrix4, SRGBColorSpace, Vector3} from 'three';
import {Batch, ball, blend, dye, leaf, pillow, spin, yarn} from './knit.js';
import {hangLeaf} from './leaf.js';
import {FUZZ, ringPoints} from './dolls.js';
import {CORAL, CREAM, DARKWOOD, GOLD, INKY, TEAL, WOOD, curtain, windowPane} from './sets.js';
import {BOLD, SIGNED, fitType, letters, lettersWide, setType} from './lettering.js';

// Furniture any room can have. Each piece is sewn round its own origin, facing
// +z into the room, with y = 0 on the floor unless it hangs on a wall.
const TAU = Math.PI * 2;
export const NAP = {hair: 380, len: .042, wide: .0048};
const FLUFF = {...FUZZ, hair: 900, len: .046, wide: .0046};

// ---------- the coat everyday things wear ----------
// Soft plush felt, the coat of Fae's kitchen: whatever is written here as knitted
// is sewn as felt, ribs and all, its fibres long and loose, and corner posts and
// pots lose their twist. Signs and special things keep their stitches by sewing
// inside `Batch.asWritten`.
const PLUSH = {hair: 430, len: .064, wide: .0054, lift: .95};
const felted = piece => {
  if (piece.kind !== 'knit') return piece;
  const {hair = 0, len = .05, color} = piece, fuzz = hair > 150 && hair < 420 && len >= .03 ? PLUSH : {};
  return {...piece, ...fuzz, kind: 'plush', color: color?.plain ?? color};
};
export const sewing = () => new Batch(felted);

// A stuffed body, a length of yarn and a run of it round a rectangle. Big faces
// are nearly flat, so they are cut coarsely. Thin yarn is spun as one strand, and
// thick yarn carries the most fuzz: a smooth rope reads as plastic.
// Under a coat it is domed: rounder, with swollen faces whose middles stay where
// they were, so whatever is sewn just in front of one is not swallowed.
function stuffed(w, h, d, soft) {
  const small = Math.min(w, h, d);
  if (!soft) return pillow(w, h, d, Math.min(small, .3) * .42, .012, 1.1);
  const puff = Math.min(.03, small * .18);
  return pillow(w - 2 * puff, h - 2 * puff, d - 2 * puff, Math.min(small, .4) * .5, puff, .3);
}
export const cushion = (b, w, h, d, at, color, more = {}) => b.add(stuffed(w, h, d, b.coat), {color, kind: 'knit', uv: .8, at, ...NAP, ...more});
/** Ridges of knitted rib, sewn into a body's colour. */
export const rib = color => Object.assign(x => Math.floor((x + 9) / .085) % 2 ? color : blend(color, 0x3a2a44, .14), {plain: color});
export function cord(b, points, r, color, {ply = r < .03 ? 0 : r < .06 ? 2 : 3, around = !ply ? 6 : ply < 3 ? 11 : 16, step = r * (ply ? 1.4 : 3), hair = r < .06 ? 500 : 800, ...more} = {}) {
  b.add(yarn(points, r, {ply, around, step, ...more}), {color, kind: 'yarn', hair, len: r < .06 ? .036 : .055, wide: .0046});
}
export const edging = (b, w, h, [x, y, z], r, color, more = {}) => cord(b, [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], r, color, {closed: true, tension: .12, ...more});
// A second thread wound up a post of radius `r`, so that it reads as wrapped.
function wound(b, [x, z], from, to, r, color) {
  const turns = Math.round((to - from) / .24), points = Array.from({length: turns * 8 + 1}, (_, i) => { const a = i / 8 * TAU; return [x + Math.sin(a) * r, from + (to - from) * i / (turns * 8), z + Math.cos(a) * r]; });
  cord(b, points, .032, color, {ply: 2, around: 8, step: .06});
}
/** A button, sewn on with a cross of thread. */
export function button(b, at, r = .05, color = GOLD) {
  b.add(ball(r, r, r * .45, 12), {color, at, kind: 'knit', uv: .5, hair: 1100, len: .022, wide: .004});
  for (const s of [-1, 1]) b.add(yarn([[at[0] - r * .34, at[1] - s * r * .34, at[2] + r * .46], [at[0] + r * .34, at[1] + s * r * .34, at[2] + r * .46]], r * .11, {ply: 0, around: 5, step: r * .4}), {color: CREAM, kind: 'yarn'});
}

// ---------- signs ----------
/**
 * A felt plate with its name embroidered on it, centred on the origin. A name wider
 * than `most` takes two lines. `lean` is for the many signposts out of doors.
 * Returns the plate's width and height.
 */
export function signBoard(b, text, {trim = TEAL, ink = 0x3d2430, cloth = CREAM, size = .27, h = .48, least = 2, most = Infinity, lean = false} = {}) {
  const set = setType(text, size, most - .5), pitch = set.size * 1.5;
  const w = Math.max(least, ...set.lines.map(line => lettersWide(line, set.size) + .5)), tall = h + (set.lines.length - 1) * pitch;
  const fuzz = hair => ({hair: lean ? 0 : hair});
  b.asWritten(() => {
    cushion(b, w + .16, tall + .16, .1, [0, 0, 0], trim, fuzz(NAP.hair));
    b.add(pillow(w, tall, .08, .04, .008, 1.1), {color: cloth, kind: 'knit', uv: .9, at: [0, 0, .045], ...NAP, ...fuzz(300)});
    edging(b, w - .02, tall - .02, [0, 0, .09], .042, trim, lean ? {ply: 2, around: 6, step: .11, hair: 0} : {});
    set.lines.forEach((line, i) => letters(b, line, {at: [0, ((set.lines.length - 1) / 2 - i) * pitch, .112], size: set.size, color: ink, lean}));
    if (!lean) for (const s of [-1, 1]) button(b, [s * (w / 2 + .03), 0, .09], .05);
  });
  return {w, h: tall};
}

/** A sign on two posts, its plate's middle `y` up. */
export function standingSign(b, text, {y = 1, post = WOOD, ...how} = {}) {
  b.within({at: [0, y, .02]}, () => {
    const {w, h} = signBoard(b, text, how);
    for (const s of [-1, 1]) {
      cord(b, [[s * (w / 2 - .2), -y, -.1], [s * (w / 2 - .2), 0, -.1], [s * (w / 2 - .2), h / 2 + .04, -.1]], .07, post, {twist: 1.8, hair: 200});
      b.add(ball(.09, .09, .09, 10), {color: GOLD, at: [s * (w / 2 - .2), h / 2 + .13, -.1], ...FLUFF, hair: 600});
    }
  });
}

// ---------- signs of a given size ----------
// An area may have many, so they carry no fibres and are cut coarsely. Each one's
// face sits where a flat sign's would, so nothing standing in front of it is swallowed.
// Their stitches are fine, so that they do not fight the words.
const panel = (b, w, h, d, at, color) => b.add(pillow(w, h, d, Math.min(.035, h / 4), .003, 3, 2), {color, kind: 'knit', uv: 2.2, at});

/** Sews `work` into a mesh of its own at a place under `parent`, so it is only drawn when in view. */
export function sewOn(parent, [x, y, z], work, {ry = 0, rx = 0, rz = 0, cast = false} = {}) {
  const b = new Batch(); work(b);
  const sewn = b.mesh(parent, {cast, name: 'sewn'});
  sewn.position.set(x, y, z); sewn.rotation.set(rx, ry, rz, 'YXZ');
  return sewn;
}
/** Words stitched to fill a `w` by `h` space about `at`, its front. */
export function words(b, text, {at: [x, y, z] = [0, 0, 0], w, h, color, weight = SIGNED}) {
  const {lines, size} = fitType(text, w, h, weight);
  lines.forEach((line, i) => letters(b, line, {at: [x, y + ((lines.length - 1) / 2 - i) * size * 1.5, z], size, color, lean: true, around: 5, pace: 2, thick: size * weight.thick, gap: weight.gap}));
}
/**
 * A sign `w` by `h` about the origin: knitted cloth in a `trim` border, its words
 * (if any) as large as fit. Dark words on pale cloth read best in yarn, so one
 * lettered pale on a colour is turned round: cream cloth, that colour for its
 * border, and words dyed a deep shade of it.
 */
export function plate(b, text, {w, h, trim, cloth, ink}) {
  const edge = Math.min(.055, h * .1), hsl = {h: 0, s: 0, l: 0};
  if (text && dye(ink).getHSL(hsl, SRGBColorSpace).l > .75) {
    const own = dye(cloth).getHSL(hsl, SRGBColorSpace);
    [trim, cloth, ink] = [cloth, CREAM, new Color().setHSL(own.h, Math.min(own.s, .6), .17, SRGBColorSpace)];
  }
  panel(b, w, h, .07, [0, 0, -.02], trim);
  panel(b, w - edge * 2, h - edge * 2, .05, [0, 0, 0], cloth);
  if (text) words(b, text, {at: [0, 0, .031], w: w - edge * 2 - Math.max(h * .36, w * .1, .11), h: h - edge * 2, color: ink});
}
/** A slate `w` by `h` about the origin in a wooden frame: a heading, and a line stitched under it for each other. */
export function slate(b, [head, ...rest], {w, h}) {
  panel(b, w, h, .05, [0, 0, -.025], 0xa8714b);
  panel(b, w - .07, h - .07, .04, [0, 0, -.01], 0x38443d);
  const each = (h - .11) / (rest.length + 1.25), top = h / 2 - .055;
  words(b, head, {at: [0, top - each * .625, .016], w: w - .13, h: each * 1.25, color: 0xfff3da, weight: BOLD});
  rest.forEach((line, i) => words(b, line, {at: [0, top - each * (1.75 + i), .016], w: w - .13, h: each, color: 0xf6d9a4, weight: BOLD}));
}
/** A board `w` by `h` about the origin: its title over three pinned cards, each with a little picture. */
export function pinBoard(b, title, {w, h}) {
  panel(b, w, h, .05, [0, 0, -.025], 0x4f6f5a);
  words(b, title, {at: [0, h * .18, .008], w: w - .1, h: h * .62, color: 0xfff6dc, weight: BOLD});
  const wide = w * .21, tall = h * .3;
  [[0xfff6dc, 0xe2737c], [0xfbe3cf, 0xe8a82c], [0xeef0d4, 0x4f9a72]].forEach(([card, ink], i) => b.within({at: [(i - 1) * w * .29, -h * .3, .008], turn: [0, 0, (i - 1) * -.05]}, () => {
    panel(b, wide, tall, .03, [0, 0, 0], card);
    const r = tall * .2, round = Array.from({length: 11}, (_, k) => { const a = k / 10 * TAU + TAU / 4, far = i === 1 && k % 2 ? r * .45 : r; return [Math.cos(a) * far, tall * .14 + Math.sin(a) * far, .022]; });
    b.add(yarn(round, r * .3, {ply: 0, around: 4, step: r * .6, tension: i === 1 ? 0 : .5}), {color: ink, kind: 'yarn'});
    for (const y of [-.18, -.33]) b.add(yarn([[-wide * .32, tall * y, .02], [wide * .32, tall * y, .02]], tall * .025, {ply: 0, around: 4, step: wide * .3}), {color: 0x8a6a5c, kind: 'yarn'});
    button(b, [0, tall * .42, .02], Math.min(.03, tall * .09), ink);
  }));
}

// ---------- doors ----------
/** Twisted posts and a lintel round an opening `w` wide and `h` high. */
export function doorFrame(b, {w, h, color = WOOD, trim = CREAM}) {
  for (const s of [-1, 1]) {
    cord(b, [[s * (w / 2 + .06), .1, .04], [s * (w / 2 + .07), h * .5, .04], [s * (w / 2 + .06), h + .02, .04]], .13, color, {ply: 4, twist: 1});
    wound(b, [s * (w / 2 + .065), .04], .36, h - .06, .13, blend(color, trim, .6));
    cord(b, [[s * (w / 2 - .09), 0, .1], [s * (w / 2 - .09), h - .08, .1]], .035, trim);
    cushion(b, .4, .36, .36, [s * (w / 2 + .07), .18, .06], blend(color, 0x4c2f2a, .25));
    b.add(ball(.13, .13, .11, 14), {color: CREAM, at: [s * (w / 2 + .06), h + .1, .16], ...FLUFF});
  }
  cord(b, [[-w / 2 - .3, h + .08, .04], [0, h + .12, .04], [w / 2 + .3, h + .08, .04]], .14, color, {ply: 4, twist: 1});
  cord(b, [[-w / 2 + .07, h - .08, .1], [w / 2 - .07, h - .08, .1]], .035, trim);
}
/** A stuffed door leaf, hinged at the origin and reaching along +x. */
export function doorLeaf(b, {w, h, color}) {
  cushion(b, w, h, .11, [w / 2, h / 2, 0], color, {allRound: true}); // it swings
  for (const z of [.075, -.075]) {
    edging(b, w - .12, h - .12, [w / 2, h / 2, z], .035, blend(color, CREAM, .65));
    edging(b, w - .36, h * .34, [w / 2, h * .25, z], .025, blend(color, 0x2f4f54, .35));
    const round = Math.min(.24, w * .26);
    b.add(ball(round, round, .025, 18), {color: 0xcfeee6, kind: 'glow', at: [w / 2, h * .7, z]});
    cord(b, ringPoints(round).map(([x, , y]) => [w / 2 + x, h * .7 + y, z * 1.3]), .04, CREAM, {closed: true});
    for (const across of [[[-round, 0], [round, 0]], [[0, -round], [0, round]]]) cord(b, across.map(([x, y]) => [w / 2 + x, h * .7 + y, z * 1.4]), .018, CREAM);
    button(b, [w * .84, h * .45, z * 1.4], .07);
  }
}
/** A threshold cord and a knitted mat with a tasselled edge, running out into the room. */
export function doorMat(b, {w, color = CORAL}) {
  cord(b, [[-w * .66, .04, .04], [w * .66, .04, .04]], .06, WOOD);
  cushion(b, w, .07, .7, [0, .035, .48], (x, y, z) => Math.floor((z + 1) / .14) % 2 ? color : blend(color, CREAM, .45), {uv: .65, ...FLUFF, hair: 1100, len: .06});
  cord(b, [[-w / 2 + .02, .06, .15], [w / 2 - .02, .06, .15], [w / 2 - .02, .06, .81], [-w / 2 + .02, .06, .81]], .05, color, {closed: true, tension: .1});
}
/** The rope that finishes a wall which stops in the open: smooth under a felt coat. */
export function cornerPost(b, h, color) {
  cord(b, [[0, 0, 0], [.02, h / 2, 0], [0, h, 0]], .11, color, b.coat ? {ply: 0, step: .2, hair: 900} : {ply: 3, twist: .9, step: .2});
}

/**
 * The frames, mats, leaves and wall joins of a room built with `casing: false`.
 * `mats` colours each way's mat, and `put` stands a piece in one of the room's batches.
 */
export function sewOpenings(scene, room, mats, put) {
  const color = room.theme.wainscot;
  for (const post of room.posts) put(post.x, 0, post.z, 0, b => cornerPost(b, post.h, post.color));
  for (const {id, along, lo, hi, ry, hand, doorH, street, leafed} of room.openings) {
    const span = hi - lo, c = (lo + hi) / 2, mid = along(c, -.02);
    put(mid.x, 0, mid.z, ry, b => { doorFrame(b, {w: span, h: doorH}); doorMat(b, {w: span * .76, color: mats[id]}); });
    // Doors to the street stand open beyond the wall, where only their edges show.
    for (const s of street ? [-1, 1] : []) { const p = along(c + s * span / 2 * hand, .06); put(p.x, .03, p.z, ry + (s < 0 ? 1.95 : Math.PI - 1.95), b => cushion(b, span * .46, doorH - .06, .11, [span * .23, doorH / 2, 0], color)); }
    // A shut leaf swings as Fae walks through, so it is its own mesh on a hinge at its left edge.
    if (leafed) {
      const p = along(c, .03), wide = span - .2, own = sewing();
      doorLeaf(own, {w: wide, h: doorH - .06, color});
      own.mesh(hangLeaf(scene, new Matrix4().makeRotationY(ry).setPosition(p.x - Math.cos(ry) * wide / 2, .03, p.z + Math.sin(ry) * wide / 2)), {cast: false});
    }
  }
}

// ---------- seats and shelves ----------
/** A leg from the floor at `foot` up to `top`: wound with a second thread and pulled into a striped sock. */
export function leg(b, foot, top, {r = .065, color = WOOD, sock = CORAL, high = .5} = {}) {
  const a = new Vector3(...foot), up = new Vector3(...top).sub(a), long = up.length(), at = u => a.clone().addScaledVector(up, u).toArray();
  const side = new Vector3(1, 0, 0).cross(up).normalize(), other = up.clone().cross(side).normalize();
  cord(b, [at(0), at(.5), at(1)], r, color, {twist: 2});
  const turns = Math.max(2, Math.round(long * (1 - high) / .11));
  cord(b, Array.from({length: turns * 8 + 1}, (_, i) => { const t = i / 8 * TAU; return new Vector3(...at(high + (1 - high) * .92 * i / (turns * 8))).addScaledVector(side, Math.cos(t) * r * 1.08).addScaledVector(other, Math.sin(t) * r * 1.08).toArray(); }), .024, blend(color, CREAM, .75), {ply: 2, around: 8, step: .045});
  b.add(yarn([at(0), at(high / 2), at(high)], r * 1.45, {ply: 0, around: 12, step: .035}), {color: (x, y) => Math.floor((y - a.y + 5) / .07) % 2 ? sock : CREAM, kind: 'knit', uv: .6, ...NAP, hair: 600});
  cord(b, ringPoints(r * 1.4).map(([x, , z]) => new Vector3(...at(high)).addScaledVector(side, x).addScaledVector(other, z).toArray()), .03, sock, {closed: true, ply: 2, around: 8});
}
export function stool(b, {h = .68, r = .36, seat = CORAL, legs = WOOD} = {}) {
  b.add(spin([[.02, h - .14], [r * .86, h - .14], [r, h - .07], [r * .9, h], [.02, h + .03]], {detail: 24}), {color: seat, kind: 'knit', uv: .7, ...FLUFF});
  cord(b, ringPoints(r * .99, [0, h - .08, 0], 18), .04, CREAM, {closed: true});
  button(b, [0, h + .035, 0], .05);
  for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; leg(b, [Math.sin(a) * r * 1.02, 0, Math.cos(a) * r * 1.02], [Math.sin(a) * r * .64, h - .12, Math.cos(a) * r * .64], {color: legs}); }
  cord(b, ringPoints(r * .87, [0, h * .34, 0], 16), .03, legs, {closed: true});
}
/** A stuffed plank on two yarn brackets; `y` is its top. */
export function shelf(b, {w, y, d = .36, color = WOOD}) {
  cushion(b, w, .1, d, [0, y - .05, d / 2], color);
  cord(b, [[-w / 2 + .04, y - .05, d + .01], [w / 2 - .04, y - .05, d + .01]], .032, CREAM);
  for (const s of [-1, 1]) cord(b, [[s * (w / 2 - .2), y - .1, d * .8], [s * (w / 2 - .2), y - .3, .06], [s * (w / 2 - .2), y - .1, .06]], .035, DARKWOOD);
}

// ---------- growing things ----------
/** A knitted pot of felt leaves. `s` scales the lot. */
export function pottedPlant(b, {s = 1, pot = TEAL, blooms = [], leaves = 9} = {}) {
  b.within({size: s}, () => {
    // a pot coiled from thick yarn, ring on ring
    for (let k = 0; k < 6; k++) cord(b, ringPoints(.2 + k * .017, [0, .045 + k * .07, 0], 14), .045, k === 5 ? CREAM : k % 2 ? blend(pot, CREAM, .2) : pot, {closed: true, ply: b.coat ? 0 : 2, around: 10, step: .055, ...(b.coat && {hair: 900})});
    b.add(ball(.24, .05, .24, 14), {color: 0x5a3c30, at: [0, .42, 0], ...NAP});
    for (let i = 0; i < leaves; i++) {
      const a = i * 2.4, reach = .1 + (i % 3) * .085, y = .64 + (i % 4) * .13, x = Math.sin(a) * reach, z = Math.cos(a) * reach;
      cord(b, [[x * .2, .4, z * .2], [x * .6, y * .86, z * .6], [x, y, z]], .018, 0x4f7a4c, {ply: 0});
      b.add(leaf(.34, .12, {curl: -.3, cup: .35}), {color: [0x5d8c54, 0x7fa552, 0x477a52][i % 3], at: [x, y, z], turn: [-.35 - (i % 2) * .25, a, 0], hair: 700, len: .028, wide: .0045});
    }
    blooms.forEach((color, i) => {
      const a = i * 2.1 + .7, x = Math.sin(a) * .17, z = Math.cos(a) * .15 + .05, y = .98 + (i % 2) * .16;
      cord(b, [[0, .42, 0], [x * .6, y * .8, z * .6], [x, y, z]], .016, 0x4f7a4c, {ply: 0});
      for (let p = 0; p < 5; p++) b.add(ball(.058, .04, .058, 8), {color, at: [x + Math.sin(p / 5 * TAU) * .065, y, z + Math.cos(p / 5 * TAU) * .065], kind: 'petal'});
      b.add(ball(.045, .045, .045, 8), {color: GOLD, at: [x, y + .03, z]});
    });
  });
}

// ---------- the notice board ----------
const ART = {
  sun: [{ring: .3, color: 0xf0a030}, ...Array.from({length: 6}, (_, i) => { const a = i / 6 * TAU; return {line: [[Math.cos(a) * .5, Math.sin(a) * .5], [Math.cos(a) * .82, Math.sin(a) * .82]], color: 0xf0a030}; })],
  house: [{line: [[-.5, -.6], [-.5, .05]], color: 0x7a4630}, {line: [[.5, -.6], [.5, .05]], color: 0x7a4630}, {line: [[-.5, -.6], [.5, -.6]], color: 0x7a4630}, {line: [[-.72, 0], [0, .65]], color: CORAL}, {line: [[0, .65], [.72, 0]], color: CORAL}, {line: [[-.05, -.6], [-.05, -.2]], color: TEAL}],
  flower: [{line: [[0, -.75], [.05, -.1]], color: 0x4f7a4c}, {line: [[.02, -.45], [.38, -.28]], color: 0x4f7a4c}, {ring: .27, at: [.04, .25], color: 0xd9607a}, {dot: .14, at: [.04, .25], color: GOLD}],
  heart: [{line: [[0, -.55], [-.55, .02], [-.5, .42], [-.24, .52], [0, .24], [.24, .52], [.5, .42], [.55, .02], [0, -.55]], color: CORAL}],
  rainbow: [CORAL, 0xf0a030, 0x5f9a48, TEAL].map((color, i) => ({line: Array.from({length: 7}, (_, k) => { const a = Math.PI * k / 6, r = .8 - i * .17; return [Math.cos(a) * r, Math.sin(a) * r - .35]; }), color})),
  fish: [{line: [[-.65, 0], [-.2, .38], [.25, .2], [.62, -.25], [.62, .3], [.25, -.16], [-.2, -.34], [-.65, 0]], color: TEAL}, {dot: .08, at: [-.38, .08], color: INKY}],
  words: [.42, .1, -.22, -.54].map((y, i) => ({line: [[-.65, y], [0, y + .03], [i % 2 ? .35 : .65, y]], color: 0x6a5060})),
};
/** A square of felt with a child's stitching on it, pinned with a button. */
export function note(b, art, {at, w, h, tilt = 0, color = CREAM, pin = CORAL}) {
  b.within({at, turn: [0, 0, tilt]}, () => {
    b.add(pillow(w, h, .045, .02, .006), {color, kind: 'knit', uv: 1.1, ...NAP});
    edging(b, w - .05, h - .05, [0, 0, .03], .012, blend(color, pin, .55));
    const s = Math.min(w, h) * .44;
    for (const {line, ring, dot, at: [u, v] = [0, 0], color: ink} of ART[art]) {
      if (line) cord(b, line.map(([x, y]) => [x * s, y * s - .02, .038]), .021, ink, {ply: 2, around: 8, tension: .2});
      if (ring) cord(b, ringPoints(ring * s, [0, 0, 0], 10).map(([x, , y]) => [u * s + x, v * s + y - .02, .038]), .021, ink, {closed: true, ply: 2, around: 8});
      if (dot) b.add(ball(dot * s, dot * s, .02, 8), {color: ink, at: [u * s, v * s - .02, .036]});
    }
    button(b, [0, h / 2 - .05, .05], .04, pin);
  });
}
/** A corked board in a yarn-wound frame, `w` by `h` about `y`. Pin `note`s at z = .2. */
export function noticeBoard(b, {w, h, y, wood = WOOD, cork = 0xc98f5c}) {
  cushion(b, w + .26, h + .22, .14, [0, y, .06], DARKWOOD);
  // cork is felt with crumbs of darker and paler wool worked through it
  const crumb = (x, v) => { const n = Math.sin(x * 37.1 + Math.sin(v * 23.3) * 3) * Math.sin(v * 41.7 + x * 11.9); return n > .45 ? blend(cork, 0x6a4030, .45) : n < -.5 ? blend(cork, CREAM, .35) : cork; };
  b.add(pillow(w, h, .08, .03, .004, .07), {color: crumb, at: [0, y, .11], ...FLUFF, hair: 500, len: .036});
  edging(b, w + .08, h + .06, [0, y, .16], .07, wood);
  for (const x of [-1, 1]) for (const v of [-1, 1]) button(b, [x * (w / 2 + .05), y + v * (h / 2 + .03), .22], .055);
}
/** Two posts that stand a board up off the floor, with a knitted roof over it. */
export function boardStand(b, {w, h = 2.6, roof = CORAL}) {
  for (const s of [-1, 1]) {
    cord(b, [[s * (w / 2), 0, .04], [s * (w / 2), h * .5, .04], [s * (w / 2), h + .25, .04]], .1, WOOD, {ply: 4, twist: 1});
    wound(b, [s * (w / 2), .04], .26, h + .1, .108, blend(WOOD, CREAM, .6));
    cushion(b, .34, .24, .42, [s * (w / 2), .12, .08], DARKWOOD);
    b.add(ball(.14, .14, .14, 12), {color: GOLD, at: [s * (w / 2), h + .35, .04], ...FLUFF, hair: 900});
  }
  b.add(spin([[.02, .42], [w * .2, .3], [w / 2 + .34, .02], [w / 2 + .16, -.04], [.02, .02]], {detail: 40, oval: .17}), {color: roof, kind: 'knit', uv: .7, at: [0, h + .24, .08], ...FLUFF, hair: 700});
  cord(b, ringPoints(w / 2 + .32, [0, h + .25, .08], 30, .17), .055, CREAM, {closed: true});
}

// ---------- on the wall ----------
/** A clock centred on the origin, its back to the wall. */
export function wallClock(b, {r = .26} = {}) {
  b.add(ball(r, r, .07, 24), {color: CREAM, kind: 'knit', uv: .9, at: [0, 0, .03], ...FLUFF});
  cord(b, ringPoints(r).map(([x, , y]) => [x, y, .07]), .055, WOOD, {closed: true});
  for (let i = 0; i < 12; i++) b.add(ball(i % 3 ? .012 : .022, undefined, undefined, 6), {color: DARKWOOD, at: [Math.sin(i / 12 * TAU) * r * .74, Math.cos(i / 12 * TAU) * r * .74, .1]});
  for (const [x, y] of [[-r * .34, r * .3], [r * .14, r * .6]]) cord(b, [[0, 0, .11], [x, y, .11]], .018, INKY, {ply: 0});
  button(b, [0, 0, .12], .04);
}
/** A little knitted lamp on a yarn neck, for lighting a picture or a case from above. */
export function lamp(b, {at: [x, y, z], reach = .3, shade = CORAL}) {
  cord(b, [[x, y - .04, z - reach], [x, y + .16, z - reach * .5], [x, y + .08, z]], .022, DARKWOOD);
  b.add(spin([[.13, -.02], [.11, .07], [.02, .12]], {detail: 16}), {color: shade, kind: 'knit', uv: .6, at: [x, y, z], ...FLUFF});
  b.add(ball(.065, .055, .065, 10), {color: 0xffe6a8, kind: 'glow', at: [x, y - .03, z]});
}
const outlook = w => (x, y) => { const hill = -.12 + .08 * Math.sin(x / w * 7) + .04 * Math.sin(x / w * 17); return y < hill - .2 ? 0x5f9250 : y < hill ? 0x86b56a : blend(0xffe2b0, 0x7cc0dc, Math.max(0, Math.min(1, y * 2.2 + .25))); };
/** A window on a bright morning, curtained, its middle on the origin. */
export function wallWindow(b, {w, h, drape = 0xe8a05a}) {
  windowPane(b, 0, 0, .03, w, h, CREAM, outlook(w), 'knit');
  edging(b, w + .14, h + .1, [0, .01, .08], .07, WOOD);
  cord(b, [[-w / 2 - .42, h / 2 + .24, .2], [w / 2 + .42, h / 2 + .24, .2]], .045, DARKWOOD, {ply: 3});
  for (const s of [-1, 1]) { button(b, [s * (w / 2 + .46), h / 2 + .24, .2], .08); curtain(b, s * (w / 2 + .05), h / 2 + .22, h + .36, .22, drape, s); }
}
