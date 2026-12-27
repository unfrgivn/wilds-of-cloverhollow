import {blend, FUZZ, NAP, SHORT, TAU} from './studio.js';
import {ball, between, leaf, rnd, spin, yarn} from '../../../src/wool/knit.js';

// The seven close-ups, sewn over the calibration each game already lays its
// play out from. `c` is that calibration, in picture pixels.
const CREAM = 0xfff1d6, LINEN = 0xf6dcb2, MINT = 0xa5dcc4, TEAL = 0x4fa5a2, DEEP = 0x2f7f84, PINK = 0xf29ab2, CORAL = 0xe8685a, GOLD = 0xf6bf3a, LILAC = 0xcdb5e6, PLUM = 0x8a6bb8, WOOD = 0xd99a58, DARK = 0x6b4030, INKY = 0x33233a;
const mix = (a, b, k) => a + (b - a) * k;
const stripes = (list, wide) => x => list[((Math.floor(x / wide) % list.length) + list.length) % list.length];
const pom = (b, x, y, z, r, color) => b.dot(x, y, z, r * .8, color, {hair: 3000, len: b.m(r) * .55, wide: .0045, detail: 20});
function bulbs(b, x0, x1, y, z, n, colors = [GOLD, PINK, 0x8fe0d0]) { for (let i = 0; i < n; i++) b.dot(mix(x0, x1, (i + .5) / n), y, z, 13, colors[i % colors.length], {kind: 'glow'}); }
function stick(b, x, y, z, color, tall = 92) {
  b.patch(x, y, 56, 24, z + .02, DEEP, FUZZ); b.ring(x, y, 56, 24, 9, CREAM, {z: z + .05});
  b.cord([[x, y, z + .06], [x + 5, y - tall * .5, z + .16], [x + 9, y - tall, z + .22]], 17, 0x8d95a8, {twist: 1.6}); b.dot(x + 10, y - tall - 14, z + .26, 44, color, FUZZ);
}
function button(b, x, y, z, r, color) { b.dot(x, y + 5, z, r * 1.22, blend(color, 0x3a2030, .42), {ry: r * .66, rz: r * .4}); b.dot(x, y - 6, z + .05, r, color, {ry: r * .55, rz: r * .5, ...FUZZ}); }

export const machines = {
  'claw-machine'(b, c) {
    const {glass: g, floor: f, ceiling: up, plate: p} = c, x1 = g.x + g.w, y1 = g.y + g.h, back = -.62, L = f.back.left, R = f.back.right, T = up.back.y, B = f.back.y;
    // Inside: a little knitted room, lit from the front.
    b.cloth([[L, B, back], [R, B, back], [R, T, back], [L, T, back]], (x, y) => blend(0x7fcdbd, 0xd9b9e2, .5 + y * .4), {kind: 'knit', uv: .75});
    b.cloth([[g.x - 40, y1 + 40, .04], [L, B, back], [L, T, back], [g.x - 40, g.y - 40, .04]], 0x6fbcae, {kind: 'knit', uv: .75}); b.cloth([[R, B, back], [x1 + 40, y1 + 40, .04], [x1 + 40, g.y - 40, .04], [R, T, back]], 0x6fbcae, {kind: 'knit', uv: .75});
    b.cloth([[f.front.left - 44, y1 + 40, .04], [f.front.right + 44, y1 + 40, .04], [R, B, back], [L, B, back]], (x, y, z, n, u, v) => (Math.floor(u * 1.25 + 40) + Math.floor(v * 1.25)) % 2 ? 0xf4a3b3 : 0xffe6cf, {lie: 3.2, cols: 90, rows: 50, uv: 1.2, hair: 800});
    b.cloth([[L, T, back], [R, T, back], [x1 + 40, g.y - 40, .04], [g.x - 40, g.y - 40, .04]], 0x9ccfcb);
    for (const [x, y, r] of [[470, 560, 44], [700, 480, 30], [905, 610, 52], [1130, 500, 36], [1010, 740, 28], [590, 760, 34]]) b.star(x, y, back + .03, r, [0xffe9a8, 0xfff8ec, 0xf6bccb][Math.round(x) % 3], {thick: 10, spin: x});
    b.cord([[L, B, back + .04], [R, B, back + .04]], 9, CREAM); b.cord([[L, B, back + .03], [L, T, back + .03]], 8, CREAM); b.cord([[R, B, back + .03], [R, T, back + .03]], 8, CREAM); b.cord([[L, T, back + .03], [R, T, back + .03]], 8, CREAM);
    // The chute: a dark drop with a fat yarn lip.
    const m = c.chute.mouth, lay = y => mix(.04, back, (f.front.y - y) / (f.front.y - B)) + .06, lip = m.map(([x, y]) => [x, y, lay(y)]);
    b.cloth([lip[3], lip[2], lip[1], lip[0]], (x, y) => blend(0x1c1128, 0x4a3468, Math.max(0, Math.min(1, -y * 1.5 - 1.2))), {hair: 0}); b.cord([lip[0], lip[1], lip[2], lip[3]].map(([x, y, z]) => [x, y, z + .05]), 15, MINT, {closed: true, tension: .12, ...FUZZ});
    // The cabinet: striped sides, a lilac marquee and a stuffed shelf.
    const face = {round: .1, deep: .3}; for (const [a, z] of [[14, g.x], [x1, 1586]]) b.panel(a, g.y - 60, z, y1 + 70, .12, stripes([CREAM, MINT], .095), {...face, kind: 'knit', uv: .9, puff: .03});
    b.panel(8, 8, 1592, g.y - 2, .16, CREAM, {...face, round: .17, puff: .05}); b.panel(p.x - 14, p.y - 14, p.x + p.w + 14, p.y + p.h + 14, .235, 0xd6bdf2, {deep: .1, round: .05, kind: 'knit', uv: .8, hair: 260}); b.box(p.x - 14, p.y - 14, p.x + p.w + 14, p.y + p.h + 14, 14, PINK, {z: .27, ...FUZZ}); bulbs(b, 110, 1490, 282, .2, 23);
    b.panel(8, y1 + 2, 1592, 1400, .16, CREAM, {...face, round: .14}); b.panel(24, 1236, 1576, 1420, .34, TEAL, {deep: .4, round: .16, puff: .05, ...FUZZ}); b.stitch([[70, 1262], [800, 1256], [1530, 1262]], {z: .42}); b.stitch([[60, 1186], [800, 1186], [1540, 1186]], {z: .2, color: PINK});
    stick(b, 368, 1334, .42, CORAL, 74); button(b, 1150, 1322, .42, 56, GOLD); button(b, 1290, 1322, .42, 40, PINK);
    b.box(g.x - 6, g.y - 6, x1 + 6, y1 + 6, 17, DEEP, {z: .17, corner: g.radius + 6, ...FUZZ});
    for (const [x, y] of [[62, g.y - 6], [1538, g.y - 6], [62, y1 + 8], [1538, y1 + 8], [48, 46], [1552, 46]]) pom(b, x, y, .3, 38, PINK);
  },

  'skee-lane'(b, c, {skee}) {
    const {near: n, far: f} = c.lane, {board: bd, plate: p, panel: s} = c, lane = (across, y) => { const t = (n.y - y) / (n.y - f.y), l = mix(n.left, f.left, t), r = mix(n.right, f.right, t); return (l + r) / 2 + across * (r - l) / 2; }, depth = y => mix(.5, -.55, (1830 - y) / (1830 - f.y));
    const at = (k, y) => [lane(k, y), y, depth(y)], low = 1830, top = f.y - 6;
    // Lane, gutters and rails.
    b.cloth([at(-1.24, low), at(1.24, low), at(1.24, top), at(-1.24, top)].map(([x, y, z]) => [x, y, z - .05]), 0x3f8f86, {lie: 7, hair: 400});
    b.cloth([at(-1, low), at(1, low), at(1, top), at(-1, top)], (x, y, z, q, u) => [0x86cdb8, 0xb4e2d0][Math.floor(u * .62 + 40) % 2], {lie: 9, kind: 'knit', cols: 80, rows: 60, hair: 420});
    for (const k of [-1, 1]) { b.cord([at(k * 1.02, low), at(k * 1.02, 1300), at(k * 1.02, top)], 15, CREAM, {taper: .55}); b.cord([at(k * 1.31, low), at(k * 1.31, 1300), at(k * 1.31, top)].map(([x, y, z]) => [x, y, z + .06]), 44, GOLD, {taper: .58, ...FUZZ}); b.stitch(Array.from({length: 9}, (_, i) => at(k * .9, mix(low, top + 80, i / 8))), {gap: 46, long: 24, r: 4.5, z: undefined, color: 0xfffaf0}); }
    for (const [y, w] of [[1480, 1], [1270, .8], [1140, .66]]) for (const k of [-1, 0, 1]) { const [x, , z] = at(k * .42, y - (k ? 0 : 26)); b.cord([[x - 26 * w, y + 20 * w - (k ? 0 : 26), z + .03], [x, y - 12 * w - (k ? 0 : 26), z + .03], [x + 26 * w, y + 20 * w - (k ? 0 : 26), z + .03]], 9 * w, CORAL, {tension: .1}); }
    b.cord([[f.left - 28, f.y + 4, -.44], [1200, f.y - 6, -.4], [f.right + 28, f.y + 4, -.44]], 26, MINT, {ply: 0, kind: 'knit', uv: .6, ...FUZZ}); // the hump
    // The hood round the board.
    const mid = bd.x + bd.w / 2, L = bd.x - 98, R = bd.x + bd.w + 98; b.panel(L + 20, 260, R - 20, f.y + 14, -.62, 0xb79ddb, {deep: .2, hair: 300});
    for (const [a, z] of [[L - 6, bd.x - 20], [bd.x + bd.w + 20, R + 6]]) b.panel(a, 230, z, f.y + 24, -.24, PLUM, {deep: .4, round: .09, kind: 'knit', uv: .9, puff: .03});
    b.panel(L - 34, 60, R + 34, 330, -.12, LILAC, {deep: .46, round: .15, puff: .05, ...FUZZ}); b.panel(p.x - 8, p.y - 8, p.x + p.w + 8, p.y + p.h + 8, -.05, 0xffeaa6, {deep: .1, round: .05, kind: 'knit', uv: .8, hair: 260}); b.box(p.x - 10, p.y - 10, p.x + p.w + 10, p.y + p.h + 10, 13, CORAL, {z: -.01, ...FUZZ}); bulbs(b, L, R, 304, -.08, 15);
    // The target, ring by ring, where the balls really land.
    b.panel(bd.x - 14, bd.y - 14, bd.x + bd.w + 14, bd.y + bd.h + 22, -.5, 0xfff0d8, {deep: .1, round: .06, kind: 'knit', uv: .8, hair: 300});
    const unit = Math.min(bd.w / skee.board.width, bd.h / skee.board.height), spot = (x, y) => [mid + x * unit, bd.y + bd.h - y * unit], [cx, cy] = spot(skee.centre.x, skee.centre.y), rings = [...skee.rings].sort((a, q) => q.radius - a.radius);
    rings.forEach((ring, i) => { const r = ring.radius * unit, z = -.47 + i * .035, hole = i === rings.length - 1; b.patch(cx, cy, r, r, z, hole ? 0x1d1220 : [0x9fdccb, 0xd6c0f0, 0xffcfa6, 0xf7aabf][i % 4], hole ? {hair: 0} : {}); b.ring(cx, cy, r, r, hole ? 11 : 9, hole ? CORAL : CREAM, {z: z + .02, n: 28}); });
    for (const side of [-1, 1]) { const [x, y] = spot(side * skee.corners.x, skee.corners.y), r = skee.corners.radius * unit; b.patch(x, y, r, r, -.46, 0x1d1220, {hair: 0}); b.ring(x, y, r, r, 11, GOLD, {z: -.42}); }
    // A slate for show, with a stitched star.
    b.panel(s.x - 22, s.y - 18, s.x + s.w + 22, s.y + s.h + 18, .3, CREAM, {deep: .22, round: .08}); b.panel(s.x, s.y, s.x + s.w, s.y + s.h, .34, 0x4b4560, {deep: .1, round: .05, hair: 200}); for (const k of [.2, .5, .8]) b.star(s.x + s.w * k, s.y + s.h / 2, .36, 46, GOLD, {thick: 14});
    for (const [x, y] of [[L - 30, 64], [R + 30, 64]]) pom(b, x, y, .05, 40, GOLD);
  },

  'mole-cabinet'(b, c) {
    const {plate: p, holes} = c, back = 486, front = 1165, depth = y => mix(-.6, .34, (y - back) / (front - back)), side = (k, y) => { const t = (y - back) / (front - back); return 800 + k * mix(408, 716, t); };
    const at = (k, y, up = 0) => [side(k, y), y, depth(y) + up];
    b.panel(384, 320, 1216, back + 40, -.6, 0x8fd2b4, {deep: .15, kind: 'knit', uv: .9}); for (let i = 0; i < 7; i++) { const x = 470 + i * 110; b.dot(x, 420 + (i % 2) * 24, -.57, 15, CREAM, {rz: 6}); for (let k = 0; k < 5; k++) b.dot(x + Math.cos(k / 5 * TAU) * 21, 420 + (i % 2) * 24 + Math.sin(k / 5 * TAU) * 21, -.58, 14, [PINK, 0xffe08a, LILAC][i % 3], {rz: 6}); }
    // A felt meadow for a deck.
    b.cloth([at(-1.03, front + 6), at(1.03, front + 6), at(1.03, back), at(-1.03, back)], (x, y, z) => blend(0x7fbf72, 0xa9d884, .5 + .3 * Math.sin(x * 3.1 + 1.6 * Math.sin(y * 4)) + .2 * Math.sin(y * 6.5 + x)), {lie: 4, cols: 60, rows: 44, hair: 1300, len: .045, wide: .005});
    for (let i = 0; i < 46; i++) { const y = between(back + 30, front - 40), k = between(-.94, .94), [x, , z] = at(k, y); if (Object.values(holes).some(h => ((x - h.cx) / (h.rx + 96)) ** 2 + ((y - h.cy) / (h.ry + 64)) ** 2 < 1)) continue; const s = mix(.55, 1.15, (y - back) / (front - back)), hue = [0xfff6e0, 0xffb3c4, 0xffe08a, 0xd9c2f2][i % 4]; for (let j = 0; j < 5; j++) b.dot(x + Math.cos(j / 5 * TAU) * 14 * s, y + Math.sin(j / 5 * TAU) * 9 * s, z + .06, 11 * s, hue, {ry: 8 * s, rz: 4, detail: 8}); b.dot(x, y, z + .085, 8 * s, GOLD, {detail: 8}); }
    for (const h of Object.values(holes)) {
      const r = h.rx * .17; b.patch(h.cx, h.cy, h.rx + r * 1.4, h.ry + r * .9, y => depth(y) + .09, 0x7b4f34, NAP); b.patch(h.cx, h.cy, h.rx + 3, h.ry + 3, y => depth(y) + .1, (x, y) => blend(0x150b10, 0x4a2c26, Math.max(0, .35 - (y - b.at(0, h.cy)[1]) * 5)), {hair: 0});
      b.ring(h.cx, h.cy, h.rx + r * .78, h.ry + r * .62, r * .62, 0xc98f5c, {z: y => depth(y) + .13, n: 26, ...FUZZ});
    }
    for (const k of [-1, 1]) { b.cloth(k < 0 ? [at(-1.08, front + 30, .12), at(-1.02, front + 6, .1), at(-1.02, back, .1), [side(-1.1, back), 60, -.4]] : [at(1.02, front + 6, .1), at(1.08, front + 30, .12), [side(1.1, back), 60, -.4], at(1.02, back, .1)], 0x7cc6ab, {kind: 'knit', uv: .9}); b.cord([at(k * 1.06, front + 20, .16), at(k * 1.05, 800, .16), at(k * 1.05, back, .16), [side(k * 1.08, back), 330, -.3], [side(k * 1.08, back), 50, -.3]], 27, PINK, FUZZ); }
    // Marquee and front.
    b.panel(p.x - 46, p.y - 44, p.x + p.w + 46, p.y + p.h + 40, -.28, 0x7cc6ab, {deep: .4, round: .15, puff: .05, ...FUZZ}); b.panel(p.x - 4, p.y - 4, p.x + p.w + 4, p.y + p.h + 4, -.2, 0xffdfe4, {deep: .1, round: .06, kind: 'knit', uv: .8, hair: 260}); b.box(p.x - 6, p.y - 6, p.x + p.w + 6, p.y + p.h + 6, 14, CORAL, {z: -.16, ...FUZZ});
    b.panel(40, front - 6, 1560, 1480, .42, stripes([0x6fc0a4, CREAM], .3), {deep: .4, round: .14, kind: 'knit', uv: .9, puff: .04}); b.cord([[44, front + 4, .46], [800, front + 12, .5], [1556, front + 4, .46]], 24, PINK, FUZZ); for (const x of [40, 1560]) pom(b, x, front + 6, .56, 46, GOLD);
    for (const [x, y] of [[p.x - 40, p.y - 30], [p.x + p.w + 40, p.y - 30]]) pom(b, x, y, .05, 36, GOLD);
  },

  'comet-cabinet'(b, c) {
    const {marquee: p, screen: s, field: f, deck: d} = c, x1 = s.x + s.w, y1 = s.y + s.h, body = 0x67bdb0;
    for (const k of [-1, 1]) { const X = v => 800 + k * v, side = [[704, 30], [704, 460], [612, 640], [612, 1250], [716, 1420], [760, 1650], [760, 1980]]; for (let i = 0; i < side.length - 1; i++) { const [a, y0] = side[i], [z, y2] = side[i + 1], inner = 440; b.cloth(k < 0 ? [[X(z), y2, .08], [X(inner), y2, .05], [X(inner), y0, .05], [X(a), y0, .08]] : [[X(inner), y2, .05], [X(z), y2, .08], [X(a), y0, .08], [X(inner), y0, .05]], body, {kind: 'knit', uv: .9, rows: 10}); } b.cord(side.map(([x, y]) => [X(x), y, .14]), 34, PLUM, {tension: .3, ...FUZZ}); }
    b.panel(110, 14, 1490, 470, .22, body, {deep: .34, round: .17, puff: .05, ...FUZZ}); b.panel(p.x - 4, p.y - 4, p.x + p.w + 4, p.y + p.h + 4, .3, 0xfff0d2, {deep: .1, round: .07, kind: 'knit', uv: .8, hair: 260}); b.box(p.x - 8, p.y - 8, p.x + p.w + 8, p.y + p.h + 8, 17, GOLD, {z: .34, ...FUZZ}); bulbs(b, 190, 1410, 436, .25, 17, [GOLD, CORAL, 0xa9e8f0]);
    b.panel(200, 470, 1400, 660, .02, 0x3f8f92, {deep: .1, kind: 'knit', uv: .9}); for (const [x, y, r, q] of [[330, 560, 48, GOLD], [500, 540, 24, CREAM], [1110, 545, 24, CREAM], [1270, 560, 48, GOLD]]) b.star(x, y, .07, r, q, {thick: 14}); b.dot(800, 566, .06, 50, 0xf0a26a, {rz: 24, ...FUZZ}); b.ring(800, 566, 86, 22, 9, CREAM, {z: .14});
    // The screen: midnight felt with stitched stars, dim enough to play over.
    b.panel(s.x - 52, s.y - 48, x1 + 52, y1 + 46, .1, 0x8a6bb8, {deep: .2, round: .13, puff: .03, ...FUZZ}); b.panel(s.x, s.y, x1, y1, .14, (x, y) => blend(0x090c2c, 0x1c1c58, .5 + y * .4 + .12 * Math.sin(x * 3)), {deep: .08, round: .08, hair: 120, len: .02}); b.box(s.x - 4, s.y - 4, x1 + 4, y1 + 4, 20, 0x46306f, {z: .17, corner: 44, ...FUZZ});
    for (let i = 0; i < 40; i++) { const x = between(f.x + 14, f.x + f.w - 14), y = between(f.y + 12, f.y + f.h - 12); b.dot(x, y, .145, between(2.5, 5), [0x9aa0d8, 0xc9b98a, 0x8fb8d0][i % 3], {detail: 6, hair: 0}); }
    // The deck and its controls.
    b.cloth([[70, d.y + d.h + 14, .56], [1530, d.y + d.h + 14, .56], [1392, d.y - 14, .14], [208, d.y - 14, .14]], 0xffe3b8, {lie: 1.6, kind: 'knit', hair: 700}); b.cord([[208, d.y - 14, .2], [800, d.y - 18, .2], [1392, d.y - 14, .2]], 15, CORAL); b.stitch([[180, d.y + 40, .3], [800, d.y + 34, .3], [1420, d.y + 40, .3]], {color: CORAL});
    stick(b, 496, d.y + 176, .5, CORAL, 120); button(b, 1008, d.y + 170, .5, 62, PINK); button(b, 1184, d.y + 110, .4, 58, GOLD);
    b.panel(64, d.y + d.h + 2, 1536, 2010, .58, body, {deep: .5, round: .15, kind: 'knit', uv: .9, puff: .04}); b.cord([[76, d.y + d.h + 10, .62], [800, d.y + d.h + 16, .66], [1524, d.y + d.h + 10, .62]], 24, GOLD, FUZZ);
    for (const x of [118, 1482]) pom(b, x, 26, .36, 42, CORAL);
  },

  microwave(b, c) {
    const {glass: g, plate: p, display: q, button: k, front: f} = c, x1 = g.x + g.w, y1 = g.y + g.h, back = -.5, L = g.x + 70, R = x1 - 70, T = g.y + 46, B = p.cy - 34;
    b.cloth([[L, B, back], [R, B, back], [R, T, back], [L, T, back]], 0xc7b2a4, {kind: 'knit', uv: .75}); b.cloth([[g.x - 30, y1 + 30, .02], [L, B, back], [L, T, back], [g.x - 30, g.y - 30, .02]], 0xa99084); b.cloth([[R, B, back], [x1 + 30, y1 + 30, .02], [x1 + 30, g.y - 30, .02], [R, T, back]], 0xa99084);
    b.cloth([[g.x - 30, y1 + 30, .02], [x1 + 30, y1 + 30, .02], [R, B, back], [L, B, back]], 0xd8bfa6, {lie: 1.4}); b.cloth([[L, T, back], [R, T, back], [x1 + 30, g.y - 30, .02], [g.x - 30, g.y - 30, .02]], 0x9c857c);
    const lay = y => mix(.02, back, (y1 + 30 - y) / (y1 + 30 - B)) + .06; b.patch(p.cx, p.cy, p.rx, p.ry, lay, 0xa9dcdc, NAP); b.ring(p.cx, p.cy, p.rx - 8, p.ry - 3, 13, 0xe9fbf8, {z: y => lay(y) + .03, n: 30}); b.ring(p.cx, p.cy, p.rx * .66, p.ry * .64, 6, 0x7fc0c4, {z: y => lay(y) + .03, n: 26});
    // The body is a cushion with a mint door.
    const door = 0x9fdcc2, edge = {deep: .3, round: .1}; b.panel(188, 14, 1430, 120, .1, CREAM, {...edge, round: .16, ...FUZZ}); b.panel(1188, 84, 1430, 862, .1, CREAM, {...edge, ...FUZZ});
    b.panel(188, 84, 1192, g.y + 6, .16, door, {...edge, puff: .02}); b.panel(188, y1 - 6, 1192, 862, .16, door, {...edge, puff: .02}); b.panel(188, g.y - 60, g.x + 8, y1 + 60, .15, door, edge); b.panel(x1 - 8, g.y - 60, 1192, y1 + 60, .15, door, edge);
    b.box(g.x - 8, g.y - 8, x1 + 8, y1 + 8, 20, DEEP, {z: .19, corner: g.r + 10, ...FUZZ}); b.stitch([[230, 122], [690, 116], [1150, 122]], {z: .2}); b.stitch([[230, 822], [690, 828], [1150, 822]], {z: .2});
    b.cord([[1134, 290, .34], [1136, 480, .36], [1134, 672, .34]], 24, GOLD, FUZZ); for (const y of [286, 676]) b.dot(1134, y, .26, 38, PLUM, {rz: 34, ...FUZZ});
    b.panel(q.x - 8, q.y - 8, q.x + q.w + 8, q.y + q.h + 8, .16, 0x15111c, {deep: .1, round: .05}); b.box(q.x - 10, q.y - 10, q.x + q.w + 10, q.y + q.h + 10, 9, 0x8d95a8, {z: .17, corner: 18});
    for (let i = 0; i < 9; i++) { const a = -2.4 + i * .6; b.dot(k.cx + Math.sin(a) * 88, 446 - Math.cos(a) * 88, .13, 6, PLUM, {detail: 8}); } b.dot(k.cx, 446, .14, 62, LILAC, {rz: 34, ...FUZZ}); b.cord([[k.cx, 440, .27], [k.cx, 396, .23]], 9, PLUM);
    b.dot(k.cx, k.cy, .1, k.r, 0x8f2a22, {rz: 26}); b.dot(k.cx, k.cy, .15, k.r * .8, 0xe2483a, {rz: 30, ...FUZZ}); b.ring(k.cx, k.cy, k.r - 4, k.r - 4, 8, CREAM, {z: .19});
    // It sits on the navy fridge top the hint is lettered on.
    b.panel(4, 866, 1596, 1070, .3, 0x31406e, {deep: .9, round: .16, kind: 'knit', uv: .9, puff: .03}); b.cloth([[30, 890, .28], [1570, 890, .28], [1520, 770, -.5], [80, 770, -.5]], 0x3f5186, {lie: 1.2}); b.stitch([[60, 918], [800, 914], [1540, 918]], {z: .36, color: 0xf6cf7a});
    
  },

  'fishing-dock'(b, c) {
    const H = c.horizonY, dock = c.dockY;
    b.far.cloth([[-60, H + 60, -1.6], [1660, H + 60, -1.6], [1660, -60, -1.6], [-60, -60, -1.6]], (x, y) => blend(0xffc46a, 0xe8799c, Math.max(0, Math.min(1, (y - .75) * 1.25))), {cols: 40, rows: 30, hair: 260});
    b.far.dot(800, H - 20, -1.5, 104, 0xffd84a, {rz: 14, hair: 2200, len: .11, wide: .006}); for (const [x, y, s] of [[170, 150, 1.35], [430, 205, .9], [1180, 185, 1], [1450, 130, 1.4], [590, 74, .55], [1010, 62, .6]]) for (const [dx, dy, r] of [[-62, 12, 44], [-18, -14, 58], [40, -2, 50], [84, 16, 34], [8, 20, 52]]) b.far.dot(x + dx * s, y + dy * s, -1.45, r * s, 0xffd3d3, {kind: 'cotton', rz: r * .5, ry: r * s * .8, hair: 900, len: .09, wide: .006});
    for (const [x, y, w, h, q] of [[130, H + 30, 420, 90, 0x6d5c9c], [1500, H + 30, 430, 100, 0x6d5c9c], [420, H + 24, 230, 44, 0x9079b4], [1200, H + 24, 210, 44, 0x9079b4]]) b.far.dot(x, y, -1.35, w, q, {ry: h, rz: 40, hair: 420, len: .08, wide: .006, detail: 34});
    for (const [x, t] of [[36, 170], [112, 132], [186, 154], [262, 104], [350, 84], [1564, 168], [1488, 138], [1408, 150], [1330, 100], [1250, 78]]) for (let i = 0; i < 3; i++) b.far.add(spin([[b.m(t * (.36 - i * .08)), 0], [b.m(t * (.2 - i * .05)), b.m(t * .24)], [.004, b.m(t * .46)]], {detail: 16}), {color: blend(0x3f4f7c, 0x4b8a8a, i * .22), at: b.at(x, H + 14 - i * t * .26, -1.28), ...FUZZ});
    // The bay: ropes of yarn, thin at the horizon and fat by the dock.
    const shore = dock + 26; b.cloth([[-60, shore, -.1], [1660, shore, -.1], [1660, H, -1.3], [-60, H, -1.3]], 0x3f9fae, {lie: 8, hair: 0});
    for (let y = H + 5, i = 0; y < shore; i++) { const t = (y - H) / (shore - H), r = mix(3.4, 19, t ** 1.2), z = mix(-1.24, -.04, t), phase = rnd() * 9, glow = Math.abs((i * 7) % 5 - 2) < 1; b.cord(Array.from({length: 26}, (_, j) => { const x = -50 + j * 68; return [x, y + Math.sin(j * mix(1.9, 1.05, t) + phase) * r * .62, z]; }), r, (x) => { const sun = Math.max(0, 1 - Math.abs(x) / mix(.42, .9, t)) * (1 - t) ** 1.2; return blend(blend(i % 3 ? 0x74cdd4 : 0x59b6c6, 0xa4e6de, t * .55 + (glow ? .2 : 0)), 0xffe9b8, sun * .85); }, {twist: .7, hair: 260, len: .03}); y += r * 1.62; }
    // Reeds and rocks frame it.
    for (const k of [-1, 1]) { const X = v => 800 + k * v; for (const [v, y, r] of [[770, 440, 74], [690, 468, 46], [742, 500, 38]]) b.dot(X(v), y, -.4, r, (x, py) => blend(0x8b7ea6, 0xd3c6dc, .5 + py * 3), {ry: r * .66, ...FUZZ}); for (let i = 0; i < 9; i++) { const x = X(790 - i * 17), t = 110 + (i * 53) % 90; b.cord([[x, 480, -.3], [x + k * 6, 480 - t * .5, -.3], [x - k * (8 + i * 3), 480 - t, -.28]], 6, i % 2 ? 0x6fa870 : 0x94bf78, {ply: 0, taper: .7}); } for (const [v, t] of [[748, 215], [716, 170]]) { b.cord([[X(v), 480, -.28], [X(v - 6), 480 - t, -.26]], 5, 0x7f9f58, {ply: 0}); b.dot(X(v - 7), 480 - t - 8, -.25, 13, 0x8a5636, {ry: 36, ...FUZZ}); } }
    // The dock.
    for (let i = 0; i < 13; i++) { const a = i / 13, z = (i + 1) / 13, x = (u, spread) => 800 + (u - .5) * spread, wood = blend(WOOD, [0xf2c48a, 0xc27f48, 0xe8b070][i % 3], .55); b.cloth([[x(a, 2250) + 3, 1090, .5], [x(z, 2250) - 3, 1090, .5], [x(z, 1720) - 2, dock, 0], [x(a, 1720) + 2, dock, 0]], wood, {kind: 'wood', lie: 2, cols: 8, ...FUZZ, hair: 420}); b.cord([[x(a, 2250), 1090, .5], [x(a, 1720), dock, .02]], 5, DARK, {hair: 0}); }
    b.cord([[-40, dock + 2, .05], [800, dock - 2, .07], [1640, dock + 2, .05]], 17, 0xb8733f, {ply: 0, kind: 'wood', ...FUZZ}); 
    for (const k of [-1, 1]) { const x = 800 + k * 546; b.cord([[x, 900, .16], [x, 820, .16], [x, 742, .16]], 54, 0xa9683c, {ply: 0, kind: 'wood', ...FUZZ}); b.dot(x, 750, .17, 55, 0xe2b179, {ry: 20, rz: 50, ...FUZZ}); for (const y of [790, 812, 834]) b.ring(x, y, 58, 14, 11, CREAM, {z: q => .2 + (q - y) * .012}); }
  },

  'taco-truck'(b, c) {
    const {window: w, placemat: m} = c, x1 = w.x + w.w, sill = w.y + w.h, z = -1.2;
    // Outside the hatch: a felted meadow at midday.
    b.far.cloth([[100, 520, z], [1500, 520, z], [1500, 120, z], [100, 120, z]], (x, y) => blend(0xffe6b0, 0x5fb4d8, Math.max(0, Math.min(1, y * 1.1 + .1))), {hair: 260}); for (const [x, y, s] of [[420, 280, .8], [820, 250, 1], [1180, 290, .8]]) for (const [dx, dy, r] of [[-50, 8, 36], [-6, -10, 48], [44, 4, 38]]) b.far.dot(x + dx * s, y + dy * s, z + .1, r * s, 0xfffaf2, {kind: 'cotton', rz: 14, hair: 900, len: .08, wide: .006});
    for (const [x, y, rx, ry, q] of [[380, 560, 470, 120, 0x6fae6c], [1240, 570, 520, 130, 0x5fa36c], [800, 610, 820, 140, 0x93c65e]]) b.far.dot(x, y, z + .2, rx, q, {ry, rz: 40, hair: 900, len: .07, wide: .005, detail: 40});
    for (const [x, t] of [[290, 150], [370, 120], [450, 92], [1330, 160], [1250, 128], [1170, 96]]) { for (let i = 0; i < 3; i++) b.far.add(spin([[b.m(t * (.36 - i * .08)), 0], [b.m(t * (.2 - i * .05)), b.m(t * .26)], [.004, b.m(t * .5)]], {detail: 16}), {color: blend(0x4f9470, 0x8fc48a, i * .2), at: b.at(x, 474 - i * t * .27, z + .34), ...FUZZ}); }
    for (let i = 0; i < 46; i++) b.far.dot(between(w.x, x1), between(590, 690), z + .46, between(11, 18), [0xffe08a, 0xffa9bd, 0xa9c8f2, 0xd9c2f2, 0xfff6e0][i % 5], {...FUZZ, detail: 9});
    // The truck round it.
    const wall = 0xf2b870; b.panel(-40, 100, w.x - 4, 780, .02, wall, {deep: .3, kind: 'knit', uv: .9}); b.panel(x1 + 4, 100, 1640, 780, .02, wall, {deep: .3, kind: 'knit', uv: .9}); b.panel(150, 130, 1450, w.y - 2, 0, 0x7cc6b8, {deep: .2, round: .05}); b.box(w.x - 8, w.y - 8, x1 + 8, sill + 8, 17, TEAL, {z: .08, corner: 22, ...FUZZ});
    b.panel(150, sill - 4, 1450, 764, .16, CREAM, {deep: .4, round: .08, ...FUZZ});
    const cols = 11; for (let i = 0; i < cols; i++) { const x = i * 1600 / cols - 1, X = (i + 1) * 1600 / cols + 1, q = i % 2 ? 0xfff1d6 : 0xf58a4a; b.cloth([[x, 122, .46], [X, 122, .46], [X, -40, .1], [x, -40, .1]], q, {kind: 'knit', uv: .9, cols: 8, rows: 10}); b.patch((x + X) / 2, 122, (X - x) / 2, 38, .47, q, NAP); b.cord([[x + 3, 122, .48], [(x * 3 + X) / 4, 152, .48], [(x + X) / 2, 162, .48], [(x + X * 3) / 4, 152, .48], [X - 3, 122, .48]], 5, i % 2 ? CORAL : CREAM); }
    for (const k of [-1, 1]) { const X = v => 800 + k * v; b.cord([[X(800), 172, .5], [X(700), 214, .5], [X(590), 186, .5]], 4, DARK); [[770, 188], [715, 212], [655, 208], [612, 194]].forEach(([v, y], i) => b.add(leaf(b.m(54), b.m(22), {cup: .05, curl: .02, blunt: 1.7}), {color: [TEAL, GOLD, PINK, PLUM][i], at: b.at(X(v), y, .5), turn: [Math.PI / 2, 0, 0], kind: 'petal'})); }
    // The counter, its mat, and a cook's clutter.
    b.cloth([[-60, 1010, .72], [1660, 1010, .72], [1660, c.counterY - 4, .1], [-60, c.counterY - 4, .1]], (x, y) => blend(0xcf8646, 0xab6431, .5 + .5 * Math.sin(y * 34 + 1.2 * Math.sin(x * 2))), {kind: 'wood', lie: 2, cols: 60, rows: 50, hair: 380}); b.panel(-40, 1000, 1640, 1080, .78, 0x8d4f2a, {deep: .3, round: .08, kind: 'wood'}); b.cord([[-40, c.counterY, .16], [1640, c.counterY, .16]], 13, 0xc98446, FUZZ);
    const zed = y => mix(.1, .72, (y - c.counterY) / (1010 - c.counterY)) + .04, top = m.y - 4, low = m.y + m.h, mat = [[m.x - 6, low, zed(low)], [m.x + m.w + 6, low, zed(low)], [m.x + m.w - 130, top, zed(top)], [m.x + 130, top, zed(top)]];
    b.cloth(mat, (x, y, q, n, u, v) => (Math.floor(u * 3 + 60) + Math.floor(v * 3)) % 2 ? 0xf2cf8e : 0x62b7a8, {lie: 1.7, cols: 90, rows: 40, hair: 700}); b.cord(mat.map(([x, y, q]) => [x, y, q + .03]), 11, CORAL, {closed: true, tension: .08, ...FUZZ});
  },
};
