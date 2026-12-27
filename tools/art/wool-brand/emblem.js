import {FUZZ, TAU, blend} from '../wool-arcade/studio.js';
import {ball} from '../../../src/wool/knit.js';

// The four-leaf clover the game goes by, sewn in felt. `size` is the width of the
// whole flower in pixels; the stem hangs a little below it.
const LEAF = 0x6cbf58, DEEP = 0x2f8a4e, PALE = 0xd6f09a, GOLD = 0xf4b81e, STEM = 0x57a84c;

// A heart's outline as a distance for each angle round its middle, tip straight down.
const heart = (() => {
  const points = Array.from({length: 720}, (_, i) => {
    const t = i / 720 * TAU, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2;
    return [(Math.atan2(y, x) + TAU) % TAU, Math.hypot(x, y) / 15];
  }).sort((a, b) => a[0] - b[0]);
  return angle => { const a = (angle % TAU + TAU) % TAU, i = points.findIndex(p => p[0] >= a); return points[i < 0 ? 0 : i][1]; };
})();

export function clover(b, cx, cy, size, z = 0) {
  const r = size * .218, reach = r * 1.06;
  b.cord([[cx, cy, z], [cx, cy + size * .2, z + .04], [cx + size * .012, cy + size * .4, z + .04], [cx + size * .08, cy + size * .53, z + .04], [cx + size * .19, cy + size * .575, z + .04]], size * .034, STEM, {...FUZZ, hair: 1900});
  for (let i = 0; i < 4; i++) {
    const turn = i * TAU / 4 + TAU / 8, dx = Math.sin(turn), dy = -Math.cos(turn), x = cx + dx * reach * 1.1, y = cy + dy * reach * 1.1, k = b.m(r);
    b.puff(x, y, z, a => r * heart(a), r * .5, (_, v) => blend(DEEP, LEAF, Math.min(1, .3 + .55 * (v / k + 1))), {cols: 120, rows: 14, lip: .5, spin: -turn, ...FUZZ, hair: 2200});
    // A running stitch up the middle of each leaf.
    const along = (u, side) => [x + dx * r * u + Math.cos(turn) * r * side, y + dy * r * u + Math.sin(turn) * r * side, z + b.m(r * .5) + .012];
    b.stitch([along(-.7, 0), along(-.25, .05), along(.12, .03), along(.42, -.04)], {gap: size * .046, long: size * .029, r: size * .0075, color: PALE});
  }
  b.add(ball(b.m(size * .055), b.m(size * .055), b.m(size * .045), 20), {color: GOLD, at: b.at(cx, cy, z + b.m(r * .42)), hair: 5200, len: .04, wide: .004});
}

const PLUM = 0x4a3180, NIGHT = 0x2c1b52, CREAM = 0xfff1cf;
export function icon(b) {
  const {across: w, down: h} = b, m = b.m(w / 2);
  b.panel(-60, -60, w + 60, h + 60, -.28, (x, y) => blend(PLUM, NIGHT, Math.min(1, Math.hypot(x, y - m * .2) / m * .72)), {deep: .2, round: .05, kind: 'knit', uv: .42, hair: 260});
  const inset = w * .083, c = w * .16, edge = [];
  for (const [x, y, from] of [[w - inset - c, inset + c, -.25], [w - inset - c, h - inset - c, 0], [inset + c, h - inset - c, .25], [inset + c, inset + c, .5]])
    for (let i = 0; i <= 5; i++) { const a = (from + i / 20) * TAU; edge.push([x + Math.cos(a) * c, y + Math.sin(a) * c, -.26]); }
  b.stitch(edge, {gap: w * .058, long: w * .034, r: w * .0066, color: CREAM, closed: true});
  clover(b, w * .49, h * .455, w * .68, -.24);
}

// The felt patches the title's buttons are cut from: a stuffed pad with a running
// stitch round it, photographed on a clear ground and sliced nine ways by CSS.
export const PATCHES = {cream: [0xfff1d2, 0xf2dcae, 0xc94732], coral: [0xe05a4e, 0xc23f3c, CREAM], plum: [0x6a4ea6, 0x4a3180, 0xf7df9a]};
export const patch = name => b => {
  const [light, deep, thread] = PATCHES[name], {across: w, down: h} = b;
  b.panel(8, 8, w - 8, h - 8, 0, (x, y) => blend(light, deep, Math.min(1, Math.max(0, .45 - y / b.m(h)))), {deep: .16, round: b.m(34), puff: .012, hair: 900, len: .03});
  const inset = 30, c = 26, edge = [];
  for (const [x, y, from] of [[w - inset - c, inset + c, -.25], [w - inset - c, h - inset - c, 0], [inset + c, h - inset - c, .25], [inset + c, inset + c, .5]])
    for (let i = 0; i <= 5; i++) { const a = (from + i / 20) * TAU; edge.push([x + Math.cos(a) * c, y + Math.sin(a) * c, .03]); }
  b.stitch(edge, {gap: 25, long: 15, r: 3.6, color: thread, closed: true});
};
