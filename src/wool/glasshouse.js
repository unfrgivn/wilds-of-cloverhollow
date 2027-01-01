import * as T from 'three';
import {Batch, ball, between, blend, pillow, reseed, yarn} from './knit.js';
import {FUZZ, SHORT} from './dolls.js';

// The old greenhouse: a brick footing, white-yarn glazing bars and thin panes, with a
// glass roof leaning off the back wall. The sides stay low and the south stays open,
// so nothing ever stands between the camera and the floor.
const FRAME = 0xf6ecd2, BRICK = 0xb9765a, MORTAR = 0xd9a383;
const FOOT = .56, EAVE = 2.8, RIDGE = 3.72, LEAN = 1.15, LOW = 1.4, BAY = 1.35;

/** Every sheet of glass in one mesh, each given by its four corners taken in turn. */
function glazing(scene, sheets) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(sheets.flat(2), 3)); geo.setIndex(sheets.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k))); geo.computeVertexNormals();
  scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({color: 0xcdefe8, transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide})));
}

const bar = (b, points, r = .055, color = FRAME) => b.add(yarn(points, r, {tension: .1}), {color, kind: 'yarn', ...SHORT});
// A streak of light stitched across a pane.
const glint = (b, x, y, z, size) => {
  for (const [dx, long] of [[0, .42], [.17, .24]]) b.add(yarn([[x + dx * size, y, z], [x + (dx + long * .6) * size, y + long * size, z]], .017, {ply: 0, taper: .5}), {color: 0xffffff, kind: 'glow'});
};

// Two courses of knitted brick from one end to the other, with a sill along the top.
function footing(b, from, to) {
  const dx = to[0] - from[0], dz = to[1] - from[1], long = Math.hypot(dx, dz), count = Math.max(1, Math.round(long / .6)), step = long / count, turn = Math.atan2(-dz, dx);
  for (let row = 0; row < 2; row++) for (let i = 0; i < count + row; i++) {
    const a = Math.max(0, (i - row * .5) * step), c = Math.min(long, (i + 1 - row * .5) * step), u = (a + c) / 2 / long;
    b.add(pillow(c - a - .03, .24, .3, .06, .01), {color: blend(BRICK, MORTAR, between(0, .7)), kind: 'knit', at: [from[0] + dx * u, .13 + row * .25, from[1] + dz * u], turn: [0, turn, 0], ...SHORT});
  }
  bar(b, [[from[0], FOOT, from[1]], [to[0], FOOT, to[1]]], .085);
}

/** Builds it round the floor `x0..x1` by `zN..zS`, leaving `door` open in the back wall. */
export function glasshouse(scene, {x0, x1, zN, zS, door}) {
  reseed(57);
  const b = new Batch(), sheets = [];
  const ridge = zN - LEAN;
  for (const [from, to] of [[x0, door[0]], [door[1], x1]]) {
    const bays = Math.max(1, Math.round((to - from) / BAY)), wide = (to - from) / bays;
    footing(b, [from, zN], [to, zN]);
    for (let i = 0; i <= bays; i++) {
      const x = from + i * wide;
      bar(b, [[x, FOOT, zN], [x, EAVE, zN]], .065);
      bar(b, [[x, EAVE, zN], [x, RIDGE, ridge]], .05);
      b.add(ball(.09, .13, .09, 10), {color: 0xc9b48e, at: [x, RIDGE + .08, ridge], ...FUZZ});
      if (i === bays) continue;
      sheets.push([[x, FOOT, zN - .02], [x + wide, FOOT, zN - .02], [x + wide, EAVE, zN - .02], [x, EAVE, zN - .02]]);
      sheets.push([[x, EAVE, zN], [x + wide, EAVE, zN], [x + wide, RIDGE, ridge], [x, RIDGE, ridge]]);
      if (i % 2 === 0) glint(b, x + wide * .18, 2.08, zN + .02, wide * .8);
      else glint(b, x + wide * .3, .82, zN + .02, wide * .62);
    }
    for (const [y, r] of [[1.92, .045], [EAVE, .095]]) bar(b, [[from, y, zN], [to, y, zN]], r);
    bar(b, [[from, RIDGE, ridge], [to, RIDGE, ridge]], .08);
  }
  // Each side steps down from the back wall to a wall she can see over.
  for (const x of [x0, x1]) {
    const start = zN + 1.25, bays = Math.max(1, Math.round((zS - start) / BAY)), deep = (zS - start) / bays;
    footing(b, [x, zN], [x, zS]);
    bar(b, [[x, EAVE, zN], [x, LOW, start]], .065);
    sheets.push([[x, FOOT, zN], [x, FOOT, start], [x, LOW, start], [x, EAVE, zN]]);
    for (let i = 0; i <= bays; i++) {
      const z = start + i * deep;
      bar(b, [[x, FOOT, z], [x, LOW, z]]);
      b.add(ball(.1, .1, .1, 10), {color: 0xc9b48e, at: [x, LOW + .08, z], ...FUZZ});
      if (i < bays) sheets.push([[x, FOOT, z], [x, FOOT, z + deep], [x, LOW, z + deep], [x, LOW, z]]);
    }
    bar(b, [[x, LOW, start], [x, LOW, zS]], .075);
  }
  // The way out: two stout posts with lamps, and an arch over the gap.
  for (const x of door) {
    bar(b, [[x, 0, zN + .08], [x, EAVE + .3, zN + .08]], .11);
    b.add(pillow(.34, .4, .34, .1, .02), {color: BRICK, kind: 'knit', at: [x, .2, zN + .1], ...SHORT});
    b.add(ball(.15, .19, .15), {color: 0xffe2a2, kind: 'glow', at: [x, EAVE + .52, zN + .08]});
  }
  const middle = (door[0] + door[1]) / 2, half = (door[1] - door[0]) / 2;
  bar(b, [[door[0], EAVE - .2, zN + .2], [middle - half * .6, EAVE + .58, zN + .25], [middle, RIDGE, zN + .25], [middle + half * .6, EAVE + .58, zN + .25], [door[1], EAVE - .2, zN + .2]], .1);
  bar(b, [[door[0], 2.2, zN + .2], [door[1], 2.2, zN + .2]], .08, 0xa98a68);
  // Warm string lights along the eave.
  for (let i = 0; i < 16; i++) {
    const x = x0 + .6 + i * (x1 - x0 - 1.2) / 15;
    b.add(ball(.06, .075, .06, 8), {color: i % 2 ? 0xffe2a2 : 0xfff0c8, kind: 'glow', at: [x, EAVE - .2 + Math.sin(i * .7) * .07, zN + .2]});
  }
  // Baskets hung from the back wall, well above anybody's head.
  for (const x of [x0 + 4.2, x0 + 7.2, x1 - 6.4, x1 - 3.2]) {
    bar(b, [[x, EAVE - .02, zN + .3], [x, 2.45, zN + .34]], .018, 0x8f6a50);
    b.add(ball(.24, .2, .24, 14), {color: 0xc09064, at: [x, 2.3, zN + .34], ...FUZZ});
    for (let k = 0; k < 5; k++) b.add(ball(.085, .085, .085, 8), {color: [0xf0a2b2, 0xffd56b, 0xb99be0, 0x8fbe7a, 0x7fb06b][k], at: [x + Math.cos(k * 1.26) * .17, 2.45 + k % 2 * .06, zN + .34 + Math.sin(k * 1.26) * .15], ...FUZZ});
  }
  glazing(scene, sheets); b.mesh(scene);
}
