import * as T from 'three';
import {Batch, ball, blend, leaf, pillow, reseed, spin, yarn} from './knit.js';
import {FUZZ, SHORT, ringPoints} from './dolls.js';
import {boardStand, note, noticeBoard, sewing} from './furnish.js';

// Small things people ask Fae to look at that no area's scenery includes. Each
// `make` sews its thing round the origin, facing the camera, and returns how
// high a prompt should hang. Anything it puts in `loose` is taken away once the
// story variable `gone` is set.
const WOOD = 0xa9683c, DARK = 0x7a4630, CREAM = 0xfff1cf, GOLD = 0xf4b81e, CORAL = 0xc94732, TEAL = 0x3f8f98, STONE = 0xb7ab9c;
const post = (b, x, tall, thick = .07) => b.add(yarn([[x, 0, 0], [x + .02, tall * .5, 0], [x, tall, 0]], thick), {color: WOOD, kind: 'yarn'});

function board(cloth, trim, notes) {
  return b => {
    for (const s of [-.62, .62]) post(b, s, 1.5);
    b.add(pillow(1.7, .95, .14, .07, .02), {color: cloth, at: [0, 1.25, 0], ...SHORT}); b.add(yarn([[-.95, 1.76, 0], [0, 1.96, 0], [.95, 1.76, 0]], .08), {color: trim, kind: 'yarn', ...FUZZ});
    notes.forEach((color, i) => { const x = (i - (notes.length - 1) / 2) * .46; b.add(pillow(.36, .44, .04, .02), {color, at: [x, 1.25 + (i % 2 ? .06 : -.05), .1], turn: [0, 0, i % 2 ? .1 : -.08]}); b.add(ball(.045), {color: CORAL, at: [x, 1.42 + (i % 2 ? .06 : -.05), .14]}); });
    return 2.15;
  };
}
// The park's errand board: a roofed stand with two stitched notes pinned up.
function errands(b) {
  boardStand(b, {w: 1.56, h: 1.5});
  noticeBoard(b, {w: 1.34, h: .74, y: 1.08});
  note(b, 'words', {at: [-.3, 1.08, .19], w: .46, h: .52, tilt: -.07});
  note(b, 'heart', {at: [.3, 1.08, .19], w: .46, h: .52, tilt: .08, color: 0xfde7ea, pin: TEAL});
  return 2.15;
}
function sign(cloth, arrow) {
  return b => { post(b, 0, 1.75, .09); b.add(pillow(1.5, .42, .13, .06, .02), {color: cloth, at: [.12, 1.42, .06], ...SHORT}); b.add(yarn([[-.4, 1.42, .16], [.6, 1.42, .16]], .035), {color: CREAM, kind: 'yarn'}); for (const s of [-1, 1]) b.add(yarn([[.6, 1.42, .16], [.42, 1.42 + s * .12, .16]], .035), {color: CREAM, kind: 'yarn'}); b.add(ball(.13), {color: arrow, at: [0, 1.8, 0], ...FUZZ}); return 2.05; };
}
const rock = (b, x, y, z, w, h = w * .7, color = STONE) => b.add(ball(w, h, w * .85, 18), {color: (_, py) => blend(color, 0xe2d8c6, .4 + py / h * .4), at: [x, y, z], ...SHORT});
const tuft = (b, x, z, color, n = 7, tall = .5) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = .06 + (i % 3) * .05, lean = .16 + (i % 2) * .12; b.add(yarn([[x + Math.sin(a) * r, 0, z + Math.cos(a) * r], [x + Math.sin(a) * (r + lean * .4), tall * .6, z + Math.cos(a) * (r + lean * .4)], [x + Math.sin(a) * (r + lean), tall * (.85 + i % 3 * .12), z + Math.cos(a) * (r + lean)]], .028, {ply: 0, taper: .5}), {color}); } };

function humming(b) { // a lullaby stone with one yarn note stitched on it
  rock(b, 0, .5, 0, .62, .66); rock(b, -.6, .16, .1, .28); rock(b, .58, .14, .14, .24);
  b.add(ball(.12, .1, .05), {color: 0x7a4fb0, at: [-.06, .42, .54]}); b.add(yarn([[.05, .44, .55], [.06, .8, .5], [.22, .7, .5]], .03, {ply: 0}), {color: 0x7a4fb0}); return 1.35;
}
function kite(color) {
  return (b, loose) => { post(b, 0, 2.05, .08); b.add(ball(.13), {color: CREAM, at: [0, 2.1, 0], ...FUZZ});
    loose.add(yarn([[.05, 1.95, .05], [.4, 2.1, .1], [.7, 1.85, .05], [1.05, 2.05, .1], [1.35, 1.85, .05]], .065), {color, kind: 'yarn', ...FUZZ}); for (const [x, y] of [[.5, 2.03], [.95, 2]]) for (const s of [-1, 1]) loose.add(ball(.15, .08, .05), {color, at: [x + s * .13, y + s * .05, .1], turn: [0, 0, s * .4]}); return 2.35; };
}
function burrow(rim) {
  return b => { b.add(ball(1.05, .72, .7, 24), {color: (_, y) => blend(0x5f7f45, 0x8fae5c, .5 + y), at: [0, .2, -.2], ...FUZZ}); b.add(ball(.42, .36, .2, 18), {color: 0x3a2620, at: [0, .32, .38]}); b.add(yarn(ringPoints(.42).map(([x, , y]) => [x, .32 + y * .86, .5]), .07, {closed: true}), {color: rim, kind: 'yarn', ...FUZZ}); tuft(b, -.8, .3, 0x6f9a4e); tuft(b, .8, .3, 0x6f9a4e, 6, .4); return 1.1; };
}
const crystals = color => b => { rock(b, 0, .12, 0, .6, .24, 0xe8cfa2); for (const [x, z, h, t] of [[0, 0, .75, 0], [-.26, .08, .5, .3], [.27, .06, .55, -.32], [.08, .24, .36, -.1]]) b.add(spin([[.02, 0], [.14, .06], [.13, h * .7], [.01, h]], {detail: 6, smooth: 1}), {color, at: [x, .18, z], turn: [0, x * 3, t], kind: 'glow'}); return 1.15; };

function pine(b) {
  b.add(yarn([[0, 0, 0], [0, 1.1, 0]], .15), {color: DARK, kind: 'yarn'});
  for (const [y, r, h] of [[.7, .95, .95], [1.25, .74, .85], [1.8, .5, .8]]) { b.add(spin([[r, 0], [r * .55, h * .45], [.02, h]], {detail: 18}), {color: 0x3f7250, at: [0, y, 0], ...FUZZ}); b.add(yarn(ringPoints(r * .97, [0, y + .03, 0]), .06, {closed: true}), {color: 0xf6f8fa, kind: 'yarn', ...FUZZ}); }
  return 2.6;
}
function bench(b) {
  b.add(pillow(2, .18, .6, .08, .03), {color: 0xe98a6a, kind: 'knit', at: [0, .5, 0], ...FUZZ}); b.add(pillow(2, .46, .16, .07, .03), {color: 0xe98a6a, kind: 'knit', at: [0, .9, -.28], turn: [-.16, 0, 0], ...FUZZ});
  for (const x of [-.82, .82]) for (const z of [-.22, .22]) b.add(yarn([[x, 0, z], [x, .46, z]], .07), {color: WOOD, kind: 'yarn'}); return 1.35;
}
// The story calls the bus stop an NPC, for its travel knot. It stands on that
// NPC's footprint, so the prompt and the thing it names are one.
function busStop(b) {
  for (const [at, size] of [[[0, .5, 0], [2.6, .2, .6]], [[0, .88, -.28], [2.6, .42, .16]]]) b.add(pillow(...size, .08, .03, .12), {color: x => Math.floor((x + 3) / .26) % 2 ? 0x5f94c8 : CREAM, kind: 'knit', at, ...FUZZ, hair: 600});
  for (const s of [-1, 1]) b.add(yarn([[s * 1, 0, 0], [s * 1, .45, 0]], .08), {color: WOOD, kind: 'yarn'});
  b.add(yarn([[1.9, 0, -.1], [1.9, 1.9, -.1]], .06), {color: DARK, kind: 'yarn'}); b.add(ball(.29, .29, .06, 18), {color: 0x5f94c8, at: [1.9, 2.05, -.05], ...SHORT});
  b.add(pillow(.42, .24, .07, .05), {color: GOLD, at: [1.9, 2.07, .04]}); for (const s of [-.12, .12]) b.add(ball(.055, .055, .03), {color: 0x2b1a1c, at: [1.9 + s, 1.95, .06]});
}

const FINDS = {
  plaza: {'lullaby-plaza': {side: -1.1, make: humming}},
  park: {
    'lullaby-park': {side: -1.2, make: b => { tuft(b, 0, 0, 0x6f9a4e, 13, 1.1); for (const [x, y] of [[-.2, 1.2], [.02, 1.45], [.24, 1.15]]) { b.add(yarn([[x * .4, 0, .04], [x, y - .1, .04]], .03, {ply: 0}), {color: 0x86a552}); b.add(ball(.075, .2, .075), {color: DARK, at: [x, y, .04], ...FUZZ}); } return 1.75; }},
    'park-errand-post': {make: errands},
    'spice-tin': {gone: 'spice_found', make: (b, loose) => { tuft(b, -.35, 0, 0x6f9a4e, 6, .3); tuft(b, .36, .05, 0x7fae58, 6, .28); loose.add(spin([[.2, 0], [.23, .03], [.23, .58], [.25, .6], [.24, .7], [.02, .73]], {detail: 20}), {color: CORAL, kind: 'knit', uv: .7, at: [0, 0, 0], ...FUZZ, hair: 700}); loose.add(yarn(ringPoints(.24, [0, .3, 0]), .05, {closed: true}), {color: GOLD, kind: 'yarn', ...SHORT}); loose.add(ball(.06), {color: GOLD, at: [0, .77, 0]}); return 1; }},
    'kite-ribbon-park': {gone: 'kite_tail_park', make: kite(0xe9809c)},
  },
  lane: {
    'lane-berries': {make: b => { for (const [x, r] of [[-.5, .45], [.05, .55], [.55, .42]]) b.add(ball(r, r * .85, r * .8, 18), {color: 0x5f8f4e, at: [x, r * .7, 0], ...FUZZ}); for (let i = 0; i < 11; i++) b.add(ball(.085), {color: i % 3 ? GOLD : 0xe8703a, at: [-.75 + i * .15, .42 + (i % 3) * .19, .43 - Math.abs(i - 5) * .02]}); return 1.2; }},
    'kite-ribbon-lane': {gone: 'kite_tail_lane', make: kite(0xf6cf4e)},
  },
  crossing: {'crossing-bench': {side: -1.35, make: bench}, 'crossing-signpost': {make: sign(TEAL, 0xe98a6a)}, 'kite-ribbon-crossing': {gone: 'kite_tail_crossing', make: kite(0x8fd6b4)}},
  playground: {'town-sprout-playground': {make: b => { b.add(ball(.7, .16, .5, 20), {color: 0x8a5a3c, at: [0, .04, 0], ...FUZZ}); b.add(yarn(ringPoints(.72, [0, .06, 0]).map(([x, y, z]) => [x, y, z * .72]), .06, {closed: true}), {color: STONE, kind: 'yarn'}); b.add(yarn([[0, .12, 0], [.02, .5, .02]], .035, {ply: 0}), {color: 0x6f9a4e}); for (const s of [-1, 1]) b.add(leaf(.32, .2), {color: 0x86b552, at: [.02, .48, .02], turn: [-.3, s * 1.57, 0]}); return .85; }}},
  boardwalk: {'kite-ribbon-boardwalk': {gone: 'kite_tail_boardwalk', make: kite(0x7db8e8)}},
  field: {
    stash: {gone: 'stash_found', make: (b, loose) => { tuft(b, -.55, 0, 0x6f9a4e); loose.add(pillow(.72, .82, .42, .2, .07), {color: 0x8a5fc0, at: [0, .42, 0], ...FUZZ}); loose.add(pillow(.5, .34, .16, .08, .03), {color: 0xa98ad8, at: [0, .3, .24], ...FUZZ}); loose.add(yarn([[-.16, .82, 0], [0, 1, 0], [.16, .82, 0]], .04), {color: GOLD, kind: 'yarn'}); return 1.15; }},
  },
  hills: {
    'lookout-cache': {make: b => { b.add(pillow(.8, .46, .52, .08, .02), {color: WOOD, at: [0, .24, 0], ...SHORT}); b.add(pillow(.88, .2, .58, .09, .03), {color: 0xc78a58, at: [0, .52, 0], ...SHORT}); b.add(ball(.08), {color: GOLD, at: [0, .42, .3]}); tuft(b, -.62, .1, 0x7fae58); return .85; }},
    'hills-gem': {side: -1.2, make: burrow(0x7fc47a)},
    'taco-flyer': {make: b => { post(b, 0, 1.1); b.add(pillow(.62, .78, .05, .02), {color: CREAM, at: [0, 1.15, .1], turn: [0, 0, .07]}); b.add(ball(.2, .13, .05), {color: GOLD, at: [0, 1.12, .15]}); b.add(yarn([[-.17, 1.17, .18], [0, 1.27, .18], [.17, 1.17, .18]], .04), {color: 0x6f9a4e, kind: 'yarn'}); return 1.7; }},
  },
  bay: {
    shells: {make: b => { for (const [x, z, r, color] of [[-.4, 0, .27, 0xf7c6d8], [.05, .15, .32, CREAM], [.48, -.02, .24, 0xf6b49a]]) { for (let i = -2; i <= 2; i++) b.add(ball(r * .24, r * .85, r * .2, 10), {color, at: [x + i * r * .3, r * .62, z], turn: [-.4, 0, -i * .3]}); } return .75; }},
    palms: {make: b => { b.add(ball(.8, .16, .6, 22), {color: 0xf0d29a, at: [0, .02, 0], ...FUZZ}); return .7; }},
    'bay-gem': {make: b => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; rock(b, Math.sin(a) * .85, .13, Math.cos(a) * .6, .24 + (i % 3) * .05); } b.add(ball(.78, .07, .54, 24), {color: 0x5fc4cc, at: [0, .1, 0], ...SHORT}); return .65; }},
    'spice-sea-salt': {make: crystals(0xffd9dc)},
    'coral-pier-board': {make: board(0xe98a7a, TEAL, [CREAM, 0xbfe6e2, 0xf8d27a])},
  },
  pass: {
    'pass-gem': {make: pine}, 'pass-sanctuary': {make: sign(0x6e9a72, GOLD)},
    'spice-pine-sugar': {side: 1.35, make: b => { b.add(yarn([[-.7, .24, 0], [0, .28, .03], [.7, .24, 0]], .22), {color: DARK, kind: 'yarn', ...FUZZ}); for (const [x, h] of [[-.42, .16], [-.1, .22], [.2, .15], [.46, .2]]) b.add(ball(.09, h, .09, 12), {color: 0xf0a63a, at: [x, .45, .12], kind: 'glow'}); return .95; }},
  },
  greenhouse: {'greenhouse-seed-rack': {make: b => { for (const s of [-.72, .72]) post(b, s, 1.75, .06); for (const [y, row] of [[.55, 0], [1.05, 1], [1.55, 2]]) { b.add(pillow(1.6, .08, .5, .03, .01), {color: WOOD, at: [0, y, 0], ...SHORT}); for (let i = 0; i < 4; i++) b.add(pillow(.28, .34, .07, .03), {color: [0xf2a3ac, CREAM, 0xf5d36c, 0xa9cf91][(i + row) % 4], at: [-.54 + i * .36, y + .22, .06], turn: [-.12, 0, i % 2 ? .06 : -.05]}); } return 2.1; }}},
  trail: {'trail-gem': {make: burrow(GOLD)}},
  woods: {
    'lullaby-woods': {make: humming},
    'woods-gem': {make: b => { b.add(yarn([[0, -.1, 0], [.04, 1.1, 0], [-.05, 2.2, 0]], .5, {ply: 5, twist: .5, taper: .15}), {color: DARK, kind: 'yarn', ...FUZZ}); b.add(ball(.62, .3, .58, 20), {color: 0x7f9a4e, at: [-.05, 2.2, 0], ...FUZZ}); b.add(ball(.24, .3, .16, 16), {color: 0x2f1d1a, at: [0, 1.65, .42]}); b.add(yarn([[-.24, 1.65, .5], [0, 1.34, .54], [.24, 1.65, .5], [0, 1.98, .5]], .06, {closed: true}), {color: GOLD, kind: 'yarn', ...FUZZ}); tuft(b, .55, .2, 0x6f9a4e); return 2.55; }},
    'moon-perch': {make: b => { b.add(yarn([[-.85, .95, 0], [-.6, .4, 0], [0, .2, 0], [.6, .4, 0], [.85, .95, 0]], .2), {color: 0x6f7f4e, kind: 'yarn', ...FUZZ}); for (const [x, t] of [[-.3, .5], [.18, -.4]]) b.add(leaf(.42, .14), {color: 0xaebfe0, at: [x, .44, .14], turn: [-.5, t, 0]}); return 1.25; }},
    'spice-woodland-mint': {make: b => { rock(b, .42, .22, -.1, .36, .32, 0x8f9a78); for (const [x, z] of [[-.4, 0], [-.05, .14], [.12, -.16]]) { tuft(b, x, z, 0x3fae72, 6, .42); for (const a of [0, 1.6, 3.1, 4.7]) b.add(leaf(.2, .15), {color: 0x57c98a, at: [x, .3, z], turn: [-.2, a, 0]}); } return .62; }},
  },
};

const middle = held => { held.updateWorldMatrix(true, true); const {x, y, z} = new T.Box3().setFromObject(held).getCenter(new T.Vector3()); return {x, y, z}; };

// Things caught up high or out of reach, for the lasso to bring down. `on` names the mark each
// hangs from, `by` how far off it, and `at` a place in area pixels instead.
const CAUGHT = {
  park: [{id: 'tower', gone: 'kite_down', on: 'tower', by: [-.8, .3, .3], make: b => {
    b.within({turn: [-.1, 0, .22]}, () => {
      b.add(pillow(.98, .98, .07, .06, .01), {color: (x, y) => x > 0 ? y > 0 ? CORAL : GOLD : y > 0 ? GOLD : TEAL, kind: 'knit', turn: [0, 0, Math.PI / 4], ...SHORT});
      b.add(yarn([[0, .7, .06], [0, -.7, .06]], .04), {color: WOOD, kind: 'yarn'}); b.add(yarn([[-.7, 0, .06], [.7, 0, .06]], .04), {color: WOOD, kind: 'yarn'});
      b.add(yarn([[0, -.7, .03], [.2, -.98, .06], [-.12, -1.26, .05], [.12, -1.55, .06]], .04), {color: CREAM, kind: 'yarn'}); for (const [x, y] of [[.16, -.95], [-.08, -1.26]]) for (const s of [-1, 1]) b.add(ball(.14, .07, .05), {color: CORAL, at: [x + s * .12, y, .07], turn: [0, 0, s * .4]});
    });
  }}],
  pass: [{id: 'ski-lift', gone: 'scarf_down', at: [420, 398], by: [0, 1.3, .3], make: b => { for (const s of [0, 1]) b.add(yarn([[-s * .12, .05, -.55], [-s * .16, .16, -.1], [-.05 - s * .22, -.35, .1], [.05 - s * .3, -1.05 + s * .25, .16]], .13), {color: 0xd8322c, kind: 'yarn', ...FUZZ}); for (const [x, y] of [[.05, -1.08], [-.25, -.83]]) for (let i = -1; i < 2; i++) b.add(yarn([[x + i * .07, y, .16], [x + i * .09, y - .2, .17]], .03, {ply: 0}), {color: CREAM}); }}],
  bay: [{id: 'dock-end', gone: 'has_map', at: [1590, 366], by: [0, .2, 0], bobs: true, make: b => { b.within({turn: [0, .3, .85], size: 1.45}, () => { b.add(spin([[.02, -.42], [.2, -.4], [.23, -.3], [.23, .06], [.1, .26], [.085, .5], [.12, .52], [.12, .58]], {detail: 20}), {color: 0x3f9a78, at: [0, 0, 0], ...SHORT}); b.add(ball(.09, .11, .09, 12), {color: 0xc98a52, at: [0, .64, 0]}); b.add(pillow(.26, .34, .3, .06), {color: CREAM, at: [0, -.1, .1]}); b.add(yarn([[-.13, -.1, .27], [.13, -.1, .27]], .025), {color: CORAL, kind: 'yarn'}); }); }}],
  gym: [{id: 'hoop', gone: 'found_clipboard', on: 'hoop', by: [.18, .1, .12], make: b => { b.within({turn: [-.25, .1, .35]}, () => { b.add(pillow(.52, .7, .06, .04, .01), {color: 0xb9794a, ...SHORT}); b.add(pillow(.42, .54, .03, .02), {color: CREAM, at: [0, -.05, .05]}); b.add(pillow(.24, .1, .08, .03), {color: 0x8fa0ac, at: [0, .31, .05]}); for (const y of [.08, -.04, -.16]) b.add(yarn([[-.14, y, .08], [.13, y, .08]], .014, {ply: 0}), {color: 0x7a6a8a}); }); }}],
};

// Holes in things that were painted without one, by the mark they belong to and how far off it.
const HOLES = {
  woods: [{on: 'knothole', by: [.06, -.3, 0], make: b => { b.add(ball(.13, .19, .1, 18), {color: 0x2f1d1a}); b.add(yarn(ringPoints(1, [0, 0, 0]).map(([x, , z]) => [x * .14, z * .2, .05]), .045, {closed: true}), {color: 0xb9794a, kind: 'yarn', ...FUZZ}); }}],
};

// Sews an area's missing things beside the spot Fae stands on, or a step behind it
// if they are tall enough to show over her head, and tells `marks` where they are. Returns what changes with the story.
export function placeFinds(scene, area, onStage, marks) {
  // The park's things are soft felt, as the rest of it is.
  const loose = [], batch = area.id === 'park' ? sewing : () => new Batch(); reseed(77);
  for (const {id, point} of area.interactables) {
    const find = FINDS[area.id]?.[id]; if (!find) continue;
    const {x, z: near} = onStage(area, point.x, point.y), fixed = batch(), taken = batch(), group = new T.Group(), top = find.make(fixed, taken), tall = top > 1.6;
    const px = x + (find.side ?? (tall ? 0 : 1.05)), z = near - (tall ? .75 : .3), y = scene.userData.land?.height?.(px, z) ?? 0; group.position.set(px, y, z); scene.add(group); fixed.mesh(group);
    if (find.gone) { const held = new T.Group(); held.userData.moves = true; group.add(held); taken.mesh(held); loose.push({gone: find.gone, held}); marks.set(`rope:${id}`, middle(held)); }
    marks.set(id, {x: px, y: y + top, z});
  }
  for (const {on, by, make} of HOLES[area.id] ?? []) {
    const from = marks.get(on); if (!from) throw new Error(`${area.id}/${on}: no mark for its hole`);
    const b = new Batch(), group = new T.Group(); make(b); group.position.set(from.x + by[0], from.y + by[1], from.z + by[2]); scene.add(group); b.mesh(group);
  }
  for (const {id, gone, on, at, by, bobs, make} of CAUGHT[area.id] ?? []) {
    const from = at ? {...onStage(area, ...at), y: 0} : marks.get(on); if (!from) throw new Error(`${area.id}/${id}: nothing to hang from`);
    const held = new T.Group(), b = batch(); held.userData.moves = true; make(b); b.mesh(held); scene.add(held);
    held.position.set(from.x + by[0], from.y + by[1], from.z + by[2]); loose.push({gone, held, bobs}); marks.set(`rope:${id}`, middle(held));
  }
  const stop = area.npcs?.find(npc => npc.id === 'bus-stop');
  if (stop) {
    const [a, , c] = stop.footprint, {x, z} = onStage(area, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2), b = new Batch(), group = new T.Group(), y = scene.userData.land?.height?.(x, z) ?? 0;
    busStop(b); group.position.set(x, y, z); scene.add(group); b.mesh(group);
    marks.set('npc:bus-stop', {x: x + 1.9, y: y + 2.5, z});
  }
  return loose;
}
