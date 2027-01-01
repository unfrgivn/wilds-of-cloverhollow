import * as T from 'three';
import {Batch, ball, blend, leaf, pillow, reseed, spin, yarn} from './knit.js';
import {FUZZ as FINE, SHORT as CLOSE, star} from './dolls.js';
import {cottage, windowPane} from './sets.js';
import {exitPlan} from './exit-plan.js';
import {mark} from '../scene/marks.js';
import {lettersWide, setType} from './lettering.js';
import {signBoard} from './furnish.js';

// The ways out. A worn path leads off the edge between two things that say where
// it goes, with a signpost to name it. Ways into a house get the
// house; rooms draw their own doors.
// Fewer, wider fibres than a doll wears: every way out of a place adds its own.
const FUZZ = {...FINE, hair: 1400, wide: .004}, SHORT = {...CLOSE, hair: 720, wide: .0037};
const WOOD = 0xa9683c, DARK = 0x7a4630, CREAM = 0xfff1cf, GOLD = 0xf4b81e, CORAL = 0xc94732, TEAL = 0x3f8f98,
  STONE = 0xb7ab9c, SNOW = 0xf6f8fa, LEAF = 0x5f8f4e, MOSS = 0x6f9a4e;
const TAU = Math.PI * 2;
const PATHS = {town: 0xcdb8a2, school: 0xd9b48a, meadow: 0xe0b888, field: 0xd3a874, road: 0xd6b48c, play: 0xe8c08a,
  sea: 0xeed7a8, snow: 0xc9d3e0, woods: 0xb98d62, glow: 0xb8a4d0, cave: 0x8f8798, mill: 0xbfa07c, home: 0xd9b48a};

const post = (b, x, z, tall, color = WOOD, thick = .09) => b.add(yarn([[x, 0, z], [x + .02, tall * .5, z], [x, tall, z]], thick), {color, kind: 'yarn'});
const rope = (b, a, c, color, sag = .18, thick = .035) => b.add(yarn([a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - sag, (a[2] + c[2]) / 2], c], thick), {color, kind: 'yarn'});
const stone = (b, x, y, z, w, h = w * .7, color = STONE) => b.add(ball(w, h, w * .9, 16), {color: (_, py) => blend(color, 0xe2d8c6, .4 + py / h * .4), at: [x, y, z], ...SHORT});
const bloom = (b, x, y, z, color, r = .12) => { for (let i = 0; i < 5; i++) b.add(ball(r * .55, r * .4, r * .55, 9), {color, at: [x + Math.sin(i / 5 * TAU) * r * .7, y, z + Math.cos(i / 5 * TAU) * r * .7]}); b.add(ball(r * .45, undefined, undefined, 9), {color: GOLD, at: [x, y + .04, z]}); };

// One flanking landmark, sewn round the origin. `tall` is how high it may stand.
const SIDES = {
  town(b, tall) { for (let i = 0, y = .2; y < tall - .25; i++, y += .34) b.add(pillow(.56 - i % 2 * .06, .34, .56, .12, .03), {color: i % 2 ? 0xd9c4a8 : STONE, at: [0, y, 0], ...SHORT}); b.add(ball(.17, .2, .17, 14), {color: GOLD, at: [0, tall, 0], ...FUZZ}); },
  school(b, tall) { b.add(pillow(.46, tall - .3, .46, .1, .02), {color: 0xc97a5a, kind: 'knit', at: [0, (tall - .3) / 2, 0], ...SHORT}); b.add(spin([[.3, 0], [.18, .2], [.02, .38]], {detail: 8, smooth: 1}), {color: GOLD, at: [0, tall - .3, 0]}); },
  meadow(b, tall) { post(b, 0, 0, tall); bloom(b, 0, tall + .08, 0, 0xf495a8, .26); bloom(b, .26, .14, .18, CREAM); bloom(b, -.22, .14, .26, 0xc5a6ea); },
  field(b, tall) { for (const s of [-.42, .42]) post(b, s, 0, Math.min(tall, 1.05)); for (const y of [.45, .85]) b.add(yarn([[-.62, y, 0], [.62, y, 0]], .065), {color: 0xd8b07a, kind: 'yarn'}); b.add(pillow(.7, .12, .4, .05), {color: WOOD, at: [0, .24, .28], ...SHORT}); },
  road(b, tall) { stone(b, 0, .34, 0, .34, .46, 0xd8cdb8); for (const s of [-.5, .5]) post(b, s, -.34, Math.min(tall, .8), 0xf1dfbb, .07); b.add(yarn([[-.5, .55, -.34], [.5, .55, -.34]], .05), {color: 0xf1dfbb, kind: 'yarn'}); },
  play(b, tall) { for (let i = -2; i <= 2; i++) post(b, i * .26, 0, .7 - Math.abs(i) % 2 * .08, [CORAL, GOLD, TEAL, 0x9481bf, 0xff9770][i + 2], .09); b.add(yarn([[-.62, .4, .08], [.62, .4, .08]], .045), {color: CREAM, kind: 'yarn'}); if (tall > 1.2) { post(b, 0, -.12, tall, TEAL, .08); b.add(ball(.2), {color: CORAL, at: [0, tall + .12, -.12], ...FUZZ}); } },
  sea(b, tall) { post(b, 0, 0, tall, 0xc7a783, .17); for (let i = -2; i <= 2; i++) b.add(ball(.07, .26, .06, 10), {color: 0xf7c6d8, at: [i * .09, tall + .2, .02], turn: [-.2, 0, -i * .36]}); b.add(yarn([[-.2, tall * .62, .1], [0, tall * .55, .2], [.2, tall * .62, .1]], .045), {color: CREAM, kind: 'yarn'}); },
  snow(b, tall) { const h = tall / 2.4; post(b, 0, 0, .5 * h, DARK, .13); for (const [y, r, up] of [[.35, .72, .9], [.95, .55, .8], [1.55, .38, .75]]) { b.add(spin([[r * h, 0], [r * .55 * h, up * .45 * h], [.02, up * h]], {detail: 16}), {color: 0x3f7250, at: [0, y * h, 0], ...FUZZ}); b.add(yarn(Array.from({length: 17}, (_, i) => [Math.sin(i / 16 * TAU) * r * .96 * h, y * h + .03, Math.cos(i / 16 * TAU) * r * .96 * h]), .055, {closed: true}), {color: SNOW, kind: 'yarn', ...FUZZ}); } stone(b, .4 * h, .08, .3 * h, .3, .16, SNOW); },
  woods(b, tall) { b.add(yarn([[0, -.1, 0], [.06, tall * .5, 0], [-.03, tall, 0]], .22, {ply: 4, twist: .8, taper: .3}), {color: DARK, kind: 'yarn', ...FUZZ}); for (const [x, y, r] of [[0, tall + .18, .52], [-.34, tall - .15, .36], [.32, tall - .05, .34]]) b.add(ball(r, r * .85, r, 16), {color: (_, py) => blend(0x3f7250, 0x7fa552, .5 + py / r * .5), at: [x, y, 0], ...FUZZ}); stone(b, .28, .14, .22, .26, .2, MOSS); },
  glow(b, tall) { post(b, 0, 0, tall, 0x6f5f96); star(b, {at: [0, tall + .22, 0], turn: [Math.PI / 2, 0, 0]}, .28, 0xffe08a); for (const [x, y] of [[.28, tall * .55], [-.24, tall * .8]]) b.add(ball(.08), {color: 0xbfe6ff, kind: 'glow', at: [x, y, .08]}); },
  cave(b, tall) { for (let i = 0, y = .26; y < tall; i++, y += .42) stone(b, i % 2 * .08, y, 0, .46 - i * .03, .32, 0x8f8798); b.add(spin([[.02, 0], [.13, .06], [.11, .36], [.01, .52]], {detail: 6, smooth: 1}), {color: 0x9ed8cc, kind: 'glow', at: [.3, .1, .3], turn: [0, 0, -.25]}); },
  mill(b, tall) { post(b, 0, 0, tall, DARK, .13); b.add(yarn(Array.from({length: 17}, (_, i) => [Math.sin(i / 16 * TAU) * .28, tall + Math.cos(i / 16 * TAU) * .28, .08]), .07, {closed: true}), {color: 0xd9a05a, kind: 'yarn'}); for (let i = 0; i < 6; i++) b.add(ball(.08), {color: 0xd9a05a, at: [Math.sin(i / 6 * TAU) * .39, tall + Math.cos(i / 6 * TAU) * .39, .08]}); },
};
// What joins the two sides overhead, where there is room for it.
const OVER = {
  woods: (b, a, c) => { rope(b, a, c, 0x5d8c54, -.55, .11); for (let i = 1; i < 8; i++) { const u = i / 8; b.add(leaf(.3, .2), {color: 0x86b552, kind: 'petal', at: [a[0] + (c[0] - a[0]) * u, a[1] + .55 * 4 * u * (1 - u) / 2, a[2] + (c[2] - a[2]) * u], turn: [1.2, i, 0]}); } },
  play: (b, a, c) => { rope(b, a, c, CREAM, .4); for (let i = 1; i < 9; i++) { const u = i / 9; b.add(leaf(.34, .16, {blunt: 1.7}), {color: [CORAL, GOLD, TEAL, 0x9481bf][i % 4], kind: 'petal', at: [a[0] + (c[0] - a[0]) * u, a[1] - .4 * 4 * u * (1 - u), a[2] + (c[2] - a[2]) * u], turn: [Math.PI / 2, Math.atan2(-(c[2] - a[2]), c[0] - a[0]), 0]}); } },
  sea: (b, a, c) => rope(b, a, c, CREAM, .45, .06),
  town: (b, a, c) => { rope(b, a, c, DARK, -.4, .07); },
};

const inside = (poly, x, z) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const p = poly[i], q = poly[j];
    if ((p.z > z) !== (q.z > z) && x < (q.x - p.x) * (z - p.z) / (q.z - p.z) + p.x) hit = !hit;
  }
  return hit;
};
// The trigger, and the way out of it: square to the nearest stretch of outline.
function frameOf(area, trigger, onStage) {
  const pts = trigger.polygon.map(([x, y]) => onStage(area, x, y)), walk = area.walkable.map(([x, y]) => onStage(area, x, y));
  const xs = pts.map(p => p.x), zs = pts.map(p => p.z), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
  const c = {x: Math.min(...xs) + w / 2, z: Math.min(...zs) + d / 2};
  let best = null;
  walk.forEach((a, i) => {
    const e = walk[(i + 1) % walk.length], dx = e.x - a.x, dz = e.z - a.z, len = Math.hypot(dx, dz);
    if (len < 1e-3) return;
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (len * len))), far = Math.hypot(c.x - a.x - dx * t, c.z - a.z - dz * t);
    if (!best || far < best.far) best = {far, nx: dz / len, nz: -dx / len, mx: a.x + dx * t, mz: a.z + dz * t};
  });
  let {nx, nz} = best;
  if (inside(walk, best.mx + nx * .2, best.mz + nz * .2)) { nx = -nx; nz = -nz; }
  // Across the way out, and how wide the trigger is that way.
  const ax = -nz, az = nx, span = Math.abs(ax) * w + Math.abs(az) * d, depth = Math.abs(nx) * w + Math.abs(nz) * d;
  return {c, nx, nz, ax, az, span, depth, walk, middle: walk.reduce((sum, p) => sum + p.x / walk.length, 0), spot: p => onStage(area, p.x, p.y)};
}
// Beyond the trigger, turned partly to the camera so a side door still shows its face.
const toCamera = ({nx, nz}) => { const x = -nx, z = -nz + 2; return Math.atan2(x, z); };

// Boards carry on from where the deck stops.
function planks(b, {c, nx, nz, span, walk}) {
  const wide = Math.max(1.3, Math.min(2.4, span * .7)); let from = -1.8;
  while (from < 3 && inside(walk, c.x + nx * from, c.z + nz * from)) from += .1;
  for (let v = from + .2; v < 9; v += .42) b.add(pillow(wide, .07, .36, .03, .01), {color: blend(0xc39363, 0xa9764f, (v * 7 % 1 + 1) % 1), at: [c.x + nx * v, .03, c.z + nz * v], turn: [0, Math.atan2(nx, nz), 0], ...SHORT});
}
// The legs the ground sews on to its own paths, one for each way out on foot.
export function exitWays(area, onStage) {
  return (area.triggers ?? []).flatMap((trigger, i) => {
    const {draw} = exitPlan(area.id, trigger); if (draw !== 'path' && draw !== 'facade') return [];
    const {c, nx, nz, span} = frameOf(area, trigger, onStage);
    return [{x: c.x, z: c.z, nx, nz, width: Math.max(1.3, Math.min(2.4, span * .7)), bend: draw === 'facade' ? 0 : i % 2 ? -1 : 1, stop: draw === 'facade' ? 1.4 : 40}];
  });
}

// Country with no paths drawn in it gets worn ones: from every way out to the most
// open ground, each joining the last where they meet.
export function trailsAcross(area, onStage) {
  const walk = area.walkable, cell = 20, half = cell / 2, cols = Math.ceil(area.width / cell), rows = Math.ceil(area.height / cell), solid = (area.blockers ?? []).map(b => (b.polygon ?? b).map(([x, y]) => ({x, z: y})));
  const outline = walk.map(([x, y]) => ({x, z: y})), open = Array.from({length: cols * rows}, (_, i) => { const x = i % cols * cell + half, y = Math.floor(i / cols) * cell + half; return inside(outline, x, y) && !solid.some(p => inside(p, x, y)); });
  // Steps from each cell to the nearest thing in the way.
  const room = open.map(o => o ? Infinity : 0), next = i => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([dx, dy]) => { const x = i % cols + dx, y = Math.floor(i / cols) + dy; return x < 0 || y < 0 || x >= cols || y >= rows ? [] : [[y * cols + x, Math.hypot(dx, dy)]]; });
  for (let list = room.flatMap((r, i) => r === 0 ? [i] : []); list.length;) { const more = []; for (const i of list) for (const [j] of next(i)) if (room[j] === Infinity) { room[j] = room[i] + 1; more.push(j); } list = more; }
  const place = i => onStage(area, i % cols * cell + half, Math.floor(i / cols) * cell + half), nearest = (x, y) => open.reduce((best, o, i) => { const far = o ? Math.hypot(i % cols * cell + half - x, Math.floor(i / cols) * cell + half - y) : Infinity; return far < best.far ? {i, far} : best; }, {i: -1, far: Infinity}).i;
  const hub = room.reduce((best, r, i) => { const k = Math.min(r, 8) - Math.hypot(i % cols / cols - .5, Math.floor(i / cols) / rows - .5) * 4; return r > 0 && k > best.k ? {i, k} : best; }, {i: -1, k: -Infinity}).i;
  if (hub < 0) return [];
  const cost = open.map(() => Infinity), back = new Map(), todo = [hub]; cost[hub] = 0;
  while (todo.length) { let low = 0; todo.forEach((n, k) => { if (cost[n] < cost[todo[low]]) low = k; }); const [i] = todo.splice(low, 1); for (const [j, step] of next(i)) { const c = cost[i] + step * (1 + 5 / Math.min(6, room[j] || 1)); if (open[j] && c < cost[j]) { if (cost[j] === Infinity) todo.push(j); cost[j] = c; back.set(j, i); } } }
  const worn = new Set();
  return (area.triggers ?? []).flatMap(trigger => {
    if (!['path', 'facade'].includes(exitPlan(area.id, trigger).draw)) return [];
    const mid = k => trigger.polygon.reduce((sum, p) => sum + p[k] / trigger.polygon.length, 0), cells = [];
    for (let i = nearest(mid(0), mid(1)); i !== undefined && i >= 0; i = back.get(i)) { cells.push(i); if (worn.has(i)) break; worn.add(i); }
    let pts = cells.filter((_, n) => n % 6 === 0 || n === cells.length - 1).map(i => { const {x, z} = place(i); return [x, z]; });
    // Corners of the grid are walked off.
    for (let pass = 0; pass < 2; pass++) pts = pts.map((p, n) => n && n < pts.length - 1 ? [0, 1].map(k => (pts[n - 1][k] + 2 * p[k] + pts[n + 1][k]) / 4) : p);
    return [pts];
  });
}

// Every exit is named in yarn. Each name is a mesh of its own, so that it is only drawn
// when it is in view; it carries no fibres and casts no shadow. `at` is the middle of
// the plate and `yaw` the way it faces.
function named(names, name, at, yaw, most = 2.9) {
  const b = new Batch();
  b.within({at, turn: [0, yaw, 0]}, () => signBoard(b, name, {trim: 0xb85c4a, size: .23, h: .46, least: 1.4, most, lean: true}));
  b.mesh(names, {cast: false});
}
function signpost(b, names, x, y, z, name, look, low) {
  const top = low ? 1.05 : 1.7;
  b.within({at: [x, y, z]}, () => { post(b, 0, 0, top, WOOD, .075); b.add(ball(.13, undefined, undefined, 12), {color: PATHS[look], at: [0, top + .5, 0], ...FUZZ}); });
  named(names, name, [x, y + top, z + .1], 0);
}

// The house each way in belongs to. `w` is its wall width and `door` how far the
// door sits from the middle of the front; `extra` dresses the front for its trade.
const pane = 0xbfe8d8, logs = (b, w, h, doorAt, color) => { for (let y = .45; y < h - .2; y += .42) for (const [x0, x1] of [[-doorAt - w / 2 + .1, -.85], [.85, -doorAt + w / 2 - .1]]) if (x1 - x0 > .3) b.add(yarn([[x0, y, .14], [x1, y, .14]], .15), {color, kind: 'yarn', ...SHORT}); };
const HOUSES = {
  'park/milo-house': {w: 3.6, door: .7, wall: 0xc9b4e4, roof: 0x3f8f98, doorColor: 0xe0842e, windows: [[-.8, 1.6, 1.2, 1.1]]},
  'park/rosie-cottage': {w: 4.2, door: 0, wall: 0xf4b6bd, roof: 0xc94732, doorColor: 0x5f9a48, windows: [[-1.4, 1.6, .9, .9], [1.4, 1.6, .9, .9]], extra: (b, w) => { for (let i = 0; i < 14; i++) bloom(b, -w / 2 + .2 + i * (w - .4) / 13, .22 + i % 3 * .06, .3, [0xf495a8, CREAM, 0xc5a6ea][i % 3], .17); }},
  'hills/greenhouse': {w: 4.4, door: 0, wall: 0x9fd4c0, roof: 0x8fd0c4, doorColor: 0xbfe8d8, chimney: false, windows: [[-1.5, 1.85, 1.1, 2.3], [1.5, 1.85, 1.1, 2.3]], pane, extra: (b, w, h) => { for (const x of [-2.1, -.92, .92, 2.1]) b.add(yarn([[x, 0, .2], [x, h, .2]], .07), {color: CREAM, kind: 'yarn'}); for (const y of [.55, h - .15]) b.add(yarn([[-w / 2, y, .2], [-.95, y, .2]], .07), {color: CREAM, kind: 'yarn'}), b.add(yarn([[.95, y, .2], [w / 2, y, .2]], .07), {color: CREAM, kind: 'yarn'}); }},
  'field/gym': {w: 5.6, door: 0, h: 3.6, tall: 1.5, wall: 0xc0664c, roof: 0x5b6a86, doorColor: 0x3f8f98, chimney: false, windows: [[-1.9, 2.3, 1.1, .9], [1.9, 2.3, 1.1, .9]], extra: (b, w, h) => { for (let y = .3, row = 0; y < h - .3; y += .3, row++) for (let x = -w / 2 + .25 + row % 2 * .3; x < w / 2 - .25; x += .6) if (Math.abs(x) > 1 && !(y > 1.7 && y < 2.9 && Math.abs(Math.abs(x) - 1.9) < .75)) b.add(pillow(.5, .2, .06, .03), {color: row % 3 ? 0xa9503c : 0xd07a5c, at: [x, y, .13], ...SHORT}); }},
  'bay/sue-cottage': {w: 3.2, door: 0, h: 3, tall: 2.2, wall: 0x8fd0d6, roof: 0xe8b85a, doorColor: 0xc94732, windows: [[-1.1, 1.55, .7, .9], [1.1, 1.55, .7, .9]]},
  'pass/jordan-cabin': {w: 3.8, door: 0, h: 3, tall: 2.2, wall: 0x9a6848, roof: 0xf2f6fa, doorColor: 0xc94732, windows: [[-1.25, 1.75, .8, .8], [1.25, 1.75, .8, .8]], extra: (b, w, h) => { logs(b, w, h, 0, 0x7a4a34); for (const x of [-w / 2, w / 2]) stone(b, x, .2, .4, .55, .35, SNOW); }},
};
function facade(scene, b, names, area, trigger, {c, nx, nz, depth}, name, height) {
  const house = HOUSES[`${area.id}/${trigger.id}`], {w, door: doorAt, h = 3.3, pane: glass} = house;
  // Behind the trigger, turned partly to the camera; the door is where Fae walks in.
  const out = depth / 2 + .15, x = c.x + nx * out, z = c.z + nz * out, yaw = Math.atan2(-nx, -nz + 1.6), y = height(x, z);
  b.within({at: [x, y, z], turn: [0, yaw, 0]}, () => {
    cottage(b, {x: -doorAt, z: -.1, w, d: 2.4, h, tall: house.tall ?? 2.4, wall: house.wall, roof: house.roof, doorAt, doorColor: house.doorColor, chimney: house.chimney ?? true, windows: glass ? [] : house.windows, hang: scene});
    if (glass) for (const [px, py, pw, ph] of house.windows) windowPane(b, px, py, .02, pw, ph, CREAM, () => glass);
    b.within({at: [0, 0, 0]}, () => house.extra?.(b, w, h, doorAt));
  });
  named(names, name, [x + Math.sin(yaw) * .75, y + h - .35, z + Math.cos(yaw) * .75], yaw);
}

// Names that would otherwise hide behind a neighbour's speech bubble, in area pixels.
const SIGNS = {'park/hills': {x: 1405, y: 335}, 'plaza/playground-path': {x: 585, y: 365}};
// The ski lift is boarded right behind this one.
const LOW = new Set(['pass/woods']);
function pathExit(b, names, area, frame, plan, name, {id, height, deck, at}) {
  const {c, nx, nz, ax, az, span, walk} = frame, south = nz > .5 || LOW.has(`${area.id}/${id}`), tall = south ? 1.05 : 2.2;
  if (deck) planks(b, frame);
  const people = area.npcs.map(n => n.point);
  // The camera looks from the south, so neither side may stand in front of anyone, or of
  // where Fae stands beside them to talk.
  const hides = (x, z, p) => z > p.z && z - p.z < 5 && Math.abs(x - p.x) < 3;
  const free = (x, z) => !inside(walk, x, z) && people.every(q => {
    const p = frame.spot(q);
    return Math.hypot(x - p.x, z - p.z) > .9 && !hides(x, z, p);
  });
  const half = Math.max(.9, Math.min(2.4, span / 2)) + (south ? .75 : .45);
  const sides = [-1, 1].map(s => {
    let pick = null;
    for (const out of [.5, 1.1, 1.8]) for (const more of [0, .45, .9]) {
      const x = c.x + ax * (half + more) * s + nx * out, z = c.z + az * (half + more) * s + nz * out;
      if (!pick && free(x, z) && free(x + .35, z) && free(x - .35, z) && free(x, z + .35)) pick = [x, z];
    }
    // With no room off the path, stand on it, far enough out to leave people in view.
    const spare = [0, 1.5, 3].flatMap(more => [1.8, 2.8, 4].map(out =>
      [c.x + ax * (half + more) * s + nx * out, c.z + az * (half + more) * s + nz * out]));
    const [x, z] = pick ?? spare.find(([x, z]) => people.every(q => !hides(x, z, frame.spot(q)))) ?? spare[0], y = deck ? 0 : height(x, z);
    // Whichever stands on the camera's side of a side exit stays low enough to see over.
    const high = az * s > .5 ? 1.05 : tall;
    b.within({at: [x, y, z]}, () => SIDES[plan.look](b, high));
    return [x, y + high, z];
  });
  if (!south) OVER[plan.look]?.(b, ...sides);
  // The name stands on whichever side is nearer the middle of the area, clear of the path.
  const mid = walk.reduce((m, p) => ({x: m.x + p.x / walk.length, z: m.z + p.z / walk.length}), {x: 0, z: 0});
  // The name stands at the edge of the path, just short of the trigger, where the camera that follows Fae has it.
  const side = (mid.x - c.x) * ax + (mid.z - c.z) * az > 0 ? 1 : -1, out = Math.min(half, 1.4) + (south ? .7 : .35);
  const spots = [side, -side].map(s => [c.x + ax * out * s - nx * .6, c.z + az * out * s - nz * .6]);
  const set = at && frame.spot(at);
  const [x, z] = set ? [set.x, set.z] : spots.find(([x, z]) => people.every(p => Math.hypot(x - frame.spot(p).x, z - frame.spot(p).z) > .9)) ?? spots[0];
  signpost(b, names, x, deck ? 0 : height(x, z), z, name, plan.look, south);
}

// The loft's way down: a stair door in its own short stretch of wall.
function doorway(b, names, x, z, yaw, name) {
  b.within({at: [x, 0, z], turn: [0, yaw, 0]}, () => {
    for (const s of [-1, 1]) b.add(pillow(.55, 2.9, .34, .13, .03), {color: 0xf5e2bd, kind: 'knit', at: [s * 1.02, 1.45, -.05], ...SHORT});
    b.add(pillow(2.6, .5, .34, .13, .02), {color: 0xf5e2bd, kind: 'knit', at: [0, 2.72, -.05], ...SHORT});
    b.add(pillow(1.55, 2.45, .08, .03, .01), {color: 0x4c3745, at: [0, 1.22, -.12], ...SHORT});
    b.add(yarn([[-.8, 0, .08], [-.82, 2.2, .08], [-.6, 2.48, .08], [.6, 2.48, .08], [.82, 2.2, .08], [.8, 0, .08]], .1, {tension: .3}), {color: WOOD, kind: 'yarn', ...SHORT});
    for (let i = 0; i < 5; i++) b.add(pillow(1.4 - i * .14, .14, .14, .05), {color: blend(0xc79a6e, 0x4c3745, i / 6), at: [0, .1 + i * .28, -.02]});
    b.add(pillow(1.8, .07, .6, .03, .01), {color: CORAL, kind: 'knit', at: [0, .04, .42], ...SHORT});
  });
  named(names, name, [x + Math.sin(yaw) * .2, 2.76, z + Math.cos(yaw) * .2], yaw, 2.5);
}

// A name hung out from a side wall on a bracket, so it faces the camera.
function hungSign(b, names, jamb, middle, name) {
  const into = Math.sign(middle - jamb.x), set = setType(name, .23, 2.1), w = Math.max(1.5, ...set.lines.map(line => lettersWide(line, set.size) + .66)), end = jamb.x + into * (w + .14);
  b.add(yarn([[jamb.x, jamb.y + .25, jamb.z - .03], [end, jamb.y + .25, jamb.z - .03]], .06), {color: DARK, kind: 'yarn'});
  b.add(yarn([[jamb.x, jamb.y + .75, jamb.z - .03], [jamb.x + into * w * .6, jamb.y + .27, jamb.z - .03]], .04), {color: DARK, kind: 'yarn'});
  b.add(pillow(.12, .9, .3, .04), {color: WOOD, at: [jamb.x, jamb.y + .45, jamb.z - .03], ...SHORT});
  named(names, name, [jamb.x + into * (w / 2 + .12), jamb.y, jamb.z], 0, 2.6);
}

// A hole in the floor with the ladder's two rails standing out of it.
function hatch(b, names, {c, span, depth}, name) {
  const w = Math.min(1.8, span * .55), d = Math.min(1.4, depth * .5), z = c.z;
  b.add(pillow(w, .05, d, .02, 0), {color: 0x3a2620, at: [c.x, .04, z]});
  b.add(yarn([[c.x - w / 2, .08, z - d / 2], [c.x + w / 2, .08, z - d / 2], [c.x + w / 2, .08, z + d / 2], [c.x - w / 2, .08, z + d / 2]], .09, {closed: true, tension: .1}), {color: WOOD, kind: 'yarn', ...SHORT});
  for (const s of [-1, 1]) b.add(yarn([[c.x + s * .42, .05, z], [c.x + s * .42, 1.25, z + d * .34], [c.x + s * .42, 1.05, z + d * .62]], .075), {color: 0xd8a868, kind: 'yarn'});
  // Low, and to the front, where it hides nobody at the back wall.
  const x = c.x + w / 2 + .75, back = z + d / 2;
  post(b, x, back, .8, WOOD, .075);
  named(names, name, [x, .8, back + .1], 0, 2.2);
  for (const t of [.2, .5]) b.add(yarn([[c.x - .42, t, z + d * .34 * t], [c.x + .42, t, z + d * .34 * t]], .05), {color: 0xd8a868, kind: 'yarn'});
}

// Sews every exit of an area and tags it `exit:<trigger>` for the audit.
export function dressExits(scene, area, onStage, nameOf, marks) {
  if (!(area.triggers ?? []).length) return;
  reseed(311);
  const b = new Batch(), names = new T.Group(), height = scene.userData.land?.height ?? (() => 0), deck = scene.userData.deck === true;
  for (const trigger of area.triggers) {
    const plan = exitPlan(area.id, trigger), frame = frameOf(area, trigger, onStage), place = nameOf(trigger.target.area), name = place.charAt(0).toUpperCase() + place.slice(1);
    const {c, nx, nz, depth} = frame;
    if (plan.draw === 'path') pathExit(b, names, area, frame, plan, name, {id: trigger.id, height, deck, at: SIGNS[`${area.id}/${trigger.id}`]});
    if (plan.draw === 'facade') facade(scene, b, names, area, trigger, frame, name, height);
    if (plan.draw === 'wall') { const out = depth / 2 + .35; doorway(b, names, c.x + nx * out, c.z + nz * out, toCamera(frame), name); }
    if (plan.draw === 'hung') hungSign(b, names, marks.get(`jamb:${trigger.id}`), frame.middle, name);
    if (plan.draw === 'hatch') hatch(b, names, frame, name);
    mark(scene, `exit:${trigger.id}`, c.x, 1, c.z);
  }
  const group = new T.Group(); scene.add(group); b.mesh(group); group.add(names);
}
