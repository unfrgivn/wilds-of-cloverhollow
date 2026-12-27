import * as T from 'three';
import {shade, tau} from './paint.js';
import {fountain} from './fountain.js';
import {workshop} from './village.js';
import {part, stand, tube} from './clay.js';
import {random, sheet} from './drawn.js';
import {flowerMound, garland, paintedBush} from './foliage.js';
import {areaBounds, bush, footprintBounds, pointInArea, tree} from './scene-kit.js';
import {paintedLand} from './land.js';
import {folk, hasFolk} from './folk.js';
import {building} from './town.js';

export const PLAZA_SCALE = 38;
export const PLAZA_CENTER = {x: 885, y: 627};
export function toWorld(px, py) {
  return {x: (px - PLAZA_CENTER.x) / PLAZA_SCALE, z: (py - PLAZA_CENTER.y) / PLAZA_SCALE};
}

const FACING_YAW = {down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2};
const timber = 0x874938, cream = 0xffe6bc, gold = 0xf4ae46, bronze = 0x485062, stone = 0xd9b7a0;
const blooms = [0xff7890, 0xfff7db, 0xffb635, 0xbd8ff4];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Logical pixel window painted onto the ground plane (covers walkable plus margins).
const G = {x0: 20, y0: 20, x1: 1730, y1: 1140};
let seed = 29;
const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647);

function polyHas(pts, wx, wz) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > wz) !== (b.z > wz) && wx < (b.x - a.x) * (wz - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
// Keep non-solid scenery outside authored walkable space and solid blockers,
// so trunks, lamps and flower clumps never look walk-through or block exits.
function decorSpot(area, x, z, pad = .7) {
  let px = x, pz = z;
  const blocked = () => pointInArea(area, px, pz) ||
    (area.blockers ?? []).some(poly => polyHas(poly.map(([bx, by]) => toWorld(bx, by)), px, pz));
  let guard = 0;
  while (blocked() && guard++ < 110) {
    const len = Math.hypot(px, pz) || 1;
    px += px / len * .35; pz += pz / len * .35;
  }
  const len = Math.hypot(px, pz) || 1;
  return {x: px + px / len * pad, z: pz + pz / len * pad};
}


export function makeGround() {
  const W = 3420, H = Math.round(W * (G.y1 - G.y0) / (G.x1 - G.x0));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), sx = W / (G.x1 - G.x0), sy = H / (G.y1 - G.y0);
  c.setTransform(sx, 0, 0, sy, -G.x0 * sx, -G.y0 * sy);
  let s = 71; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(r() * a.length)];
  const ell = (x, y, rx, ry, fill, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, tau); c.fill(); };
  const rrect = (x, y, w, h, rad, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, rad); c.fill(); };
  // A wash is one loaded stroke of thin pigment: wandering edge, a darker rim
  // where it dried, and whatever lies beneath showing through.
  function wash(x, y, rx, ry, color, alpha, rim = .5, soft = false) {
    const n = 64, k1 = r() * 9, k2 = r() * 9, k3 = r() * 9, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * tau, f = 1 + .15 * Math.sin(a * 2 + k1) + .1 * Math.sin(a * 3 + k2) + .06 * Math.sin(a * 7 + k3) + .035 * Math.sin(a * 13 + k1) + (r() - .5) * .03; pts.push([x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f]); }
    c.beginPath(); c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    pts.forEach((p, i) => { const q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }); c.closePath();
    c.globalCompositeOperation = 'multiply';
    // Water carries pigment outward: thin in the middle, gathered at the edge.
    c.save(); c.clip(); c.translate(x, y); c.scale(rx * 1.3, ry * 1.3); const g = c.createRadialGradient(-.1, -.1, .05, 0, 0, 1), k = new T.Color(color), css = v => `rgba(${[k.r, k.g, k.b].map(n => Math.round(255 * new T.Color(n, n, n).convertLinearToSRGB().r)).join()},${v})`;
    if (soft) { g.addColorStop(0, css(alpha)); g.addColorStop(.4, css(alpha * .85)); g.addColorStop(.74, css(0)); } else { g.addColorStop(0, css(alpha * .3)); g.addColorStop(.55, css(alpha * .5)); g.addColorStop(1, css(alpha)); } c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    if (rim) { c.strokeStyle = color; c.lineWidth = 1.8; c.globalAlpha = Math.min(1, alpha * rim); c.stroke(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  const INK = '#8d5a50';
  // A few pen strokes that stop short of each other.
  const nib = (width, alpha, draw) => { c.strokeStyle = INK; c.globalAlpha = alpha; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); draw(); c.stroke(); c.globalAlpha = 1; };
  // Lawn: pale yellow-green, laid over paper in big overlapping passes.
  c.fillStyle = '#f0eebc'; c.fillRect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0);
  for (let i = 0; i < 90; i++) wash(G.x0 + r() * 1710, G.y0 + r() * 1120, 70 + r() * 150, 46 + r() * 90, pick(['#d3dba0', '#e2e6b0', '#c3d6a4', '#efe2b4', '#c9dcb8']), .5, 0, true);
  for (let i = 0; i < 40; i++) wash(G.x0 + r() * 1710, G.y0 + r() * 1120, 24 + r() * 46, 14 + r() * 26, pick(['#d9e2a8', '#cfdfb0', '#f0e6ba']), .42, .35);
  for (let i = 0; i < 230; i++) { // sparse drawn tufts, in little families
    const x = G.x0 + r() * 1710, y = G.y0 + r() * 1120;
    nib(1.3, .55, () => { for (let k = -1; k <= 1; k++) { c.moveTo(x + k * 3, y); c.quadraticCurveTo(x + k * 4, y - 5, x + k * 7, y - 8 - 3 * (k === 0)); } });
    if (i % 5 === 0) { ell(x + 9, y - 3, 3.2, 2.6, pick(['#ffb3bf', '#fffaf0', '#ffd98a'])); }
  }
  // Sandy clearing below the plaza and the pale apron before the shops.
  const sand = (x, y, rx, ry) => { c.save(); c.translate(x, y); c.scale(rx, ry); const f = c.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, '#fdf0dcff'); f.addColorStop(.7, '#fdf0dce0'); f.addColorStop(1, '#fdf0dc00'); c.fillStyle = f; c.fillRect(-1, -1, 2, 2); c.restore(); };
  for (let i = 0; i < 46; i++) sand(600 + (i % 12) * 66 + r() * 30, 880 + Math.floor(i / 12) * 72 + r() * 30, 110 + r() * 60, 74 + r() * 36);
  for (let i = 0; i < 12; i++) sand(760 + (i % 6) * 44, 372 + Math.floor(i / 6) * 58, 76, 52);
  for (let i = 0; i < 12; i++) wash(620 + r() * 700, 880 + r() * 220, 60 + r() * 110, 34 + r() * 56, pick(['#fbe3cc', '#f8e8cf', '#f3dfda', '#f1ebc8']), .5, 0, true);
  for (let i = 0; i < 5; i++) wash(770 + r() * 200, 370 + r() * 70, 40 + r() * 40, 20 + r() * 22, pick(['#fbdcc0', '#f3d9d2']), .5, .6);
  // Cobbles: each stone is the patch of ground nearest its own centre, pulled in
  // to leave a paper gap, so stones pack together and never overlap.
  function cobbles(lattice, stepX, stepY, keep, colors) {
    const at = (i, j) => lattice.get(i * 1000 + j), rows = Math.ceil(1140 / stepY), cols = Math.ceil(1730 / stepX);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) lattice.set(i * 1000 + j, [(i + (j % 2) * .5 + (r() - .5) * .5) * stepX, (j + (r() - .5) * .45) * stepY]);
    for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
      const [x, y] = at(i, j), solid = keep(x, y); if (solid <= 0) continue;
      let poly = [[-stepX, -stepY], [stepX, -stepY], [stepX, stepY], [-stepX, stepY]];
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const q = (u || v) && at(i + u, j + v); if (!q) continue;
        const dx = q[0] - x, dy = q[1] - y, len = Math.hypot(dx, dy), lim = len / 2 - 1.15, side = p => (p[0] * dx + p[1] * dy) / len - lim, next = [];
        poly.forEach((p, k) => { const n = poly[(k + 1) % poly.length], d0 = side(p), d1 = side(n); if (d0 <= 0) next.push(p); if (d0 * d1 < 0) { const t = d0 / (d0 - d1); next.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t]); } });
        poly = next;
      }
      if (poly.length < 3) continue;
      c.save(); c.translate(x, y); c.beginPath(); const n = poly.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], round = (p, m) => [p[0] * .72 + m[0] * .28, p[1] * .72 + m[1] * .28];
      c.moveTo(...mid(poly[n - 1], poly[0])); for (let k = 0; k < n; k++) { const e = mid(poly[k], poly[(k + 1) % n]); c.bezierCurveTo(...round(poly[k], mid(poly[(k + n - 1) % n], poly[k])), ...round(poly[k], e), ...e); } c.closePath();
      c.globalAlpha = solid * (.45 + r() * .55); c.fillStyle = pick(colors); c.fill(); c.globalAlpha = solid * (.35 + r() * .3); c.strokeStyle = '#b07f72'; c.lineWidth = .6 + r() * .35; c.stroke(); c.restore();
    }
    c.globalAlpha = 1;
  }
  const trail = pts => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
  const cob = ['#f3cfc3', '#ecc2b6', '#f8dccb', '#e6c5d0', '#f6d6b4', '#dfc6d8', '#fbe8d6'];
  const routes = [], path = (pts, width) => routes.push({pts, width});
  path([[110, 1130], [165, 1010], [300, 915], [450, 852], [560, 812], [640, 790]], 170);
  path([[1680, 1078], [1600, 1030], [1470, 965], [1300, 865], [1140, 790]], 170);
  path([[300, 915], [293, 1000], [290, 1130]], 150);
  path([[1470, 965], [1478, 1035], [1482, 1130]], 160);
  path([[726, 452], [640, 400], [560, 356], [505, 318]], 104);
  path([[476, 40], [474, 150], [478, 235], [486, 275], [505, 318]], 88);
  path([[560, 372], [700, 366], [752, 374]], 72);
  path([[560, 414], [680, 410], [752, 418]], 72);
  path([[352, 584], [430, 600], [510, 628], [606, 690]], 86);
  path([[1058, 442], [1140, 426], [1240, 410], [1320, 410], [1392, 468], [1440, 560], [1560, 562], [1660, 546]], 98);
  path([[1308, 456], [1392, 448], [1432, 468]], 116);
  c.lineCap = c.lineJoin = 'round';
  for (const {pts, width} of routes) { c.strokeStyle = '#dcc3b6'; c.lineWidth = width + 3; trail(pts); c.stroke(); }
  for (const {pts, width} of routes) { c.strokeStyle = '#fcf4ea'; c.lineWidth = width; trail(pts); c.stroke(); }
  const depthIn = (x, y) => Math.max(...routes.map(({pts, width}) => { let best = 1e9; for (let k = 1; k < pts.length; k++) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return width / 2 - best; }));
  cobbles(new Map(), 21, 15, (x, y) => { const d = depthIn(x, y); return d < 7 ? 0 : clamp(.45 + d / 40, 0, 1) * (Math.sin(x * .021) + Math.cos(y * .027 + x * .01) > 1.15 ? .35 : 1); }, cob);
  for (let i = 0; i < 26; i++) { const {pts} = pick(routes), k = Math.floor(r() * (pts.length - 1)), t = r(); wash(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t, 40 + r() * 50, 26 + r() * 30, pick(['#f8dccb', '#eedcea', '#fbe7c8']), .45, .3); }
  // The plaza floor is the showpiece: nearly bare paper, wet blooms of blush and
  // peach drifting across it, held in by one kerb of drawn stones.
  ell(886, 627, 305, 216, '#e9cfc6');
  c.save(); c.beginPath(); c.ellipse(886, 627, 296, 207, 0, 0, tau); c.clip();
  ell(886, 627, 296, 207, '#f9e4d8');
  const glaze = ['#f4c4ba', '#fad2a8', '#ebcbe0', '#fadfb4', '#f3bdb0', '#decdea'];
  for (let i = 0; i < 16; i++) { const a = i * 2.4 + r(), d = .2 + .75 * Math.sqrt(r()); wash(886 + 250 * d * Math.cos(a), 627 + 172 * d * Math.sin(a), 70 + r() * 90, 46 + r() * 60, ['#fbeede', '#f6dcdc', '#eee0ee', '#fbe6d2'][i % 4], .6, 0, true); }
  for (let i = 0; i < 18; i++) { const a = i * 2.4 + r(), d = .35 + .6 * Math.sqrt(r()); wash(886 + 270 * d * Math.cos(a), 627 + 188 * d * Math.sin(a), 16 + r() * 34, 10 + r() * 22, glaze[i % 6], .2 + r() * .18, i % 2 ? .3 : 0); }
  c.restore();
  // Kerb: two drawn lines with a joint every metre or so.
  c.strokeStyle = '#f7e6da'; c.lineWidth = 11; c.beginPath(); c.ellipse(886, 627, 301, 211, 0, 0, tau); c.stroke();
  // Each line is one long stroke whose weight comes and goes.
  c.strokeStyle = INK; c.lineCap = 'round'; c.globalAlpha = .85;
  for (const [rx, ry, lw, k] of [[306, 216, 1.7, 1], [295.5, 205.5, 1.2, 4]]) for (let j = 0; j < 720; j++) { const a = tau * j / 720, off = .7 * Math.sin(a * 9 + k) + .5 * Math.sin(a * 23 + k * 2); c.lineWidth = lw * (1 + .35 * Math.sin(a * 13 + k) + .2 * Math.sin(a * 37)); c.beginPath(); c.ellipse(886, 627, rx + off, ry + off, 0, a, a + tau / 700); c.stroke(); }
  c.globalAlpha = 1;
  for (let j = 0; j < 44; j++) { const a = tau * (j + r() * .3) / 44; nib(1, .6, () => { c.moveTo(886 + 296 * Math.cos(a), 627 + 206 * Math.sin(a)); c.lineTo(886 + 305 * Math.cos(a), 627 + 215 * Math.sin(a)); }); }
  // Fallen petals beside the east flower bed.
  for (let i = 0; i < 40; i++) ell(1320 + r() * 260, 700 + r() * 190, 4, 2.4, pick(['#ffb0c0', '#fff1d0', '#ffd164', '#9cc95a']), r() * tau);
  // Feather the sheet's border so it melts into the surrounding land.
  c.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1] of [[G.x0, 0, G.x0 + 150, 0], [G.x1, 0, G.x1 - 150, 0], [0, G.y0, 0, G.y0 + 110], [0, G.y1, 0, G.y1 - 110]]) {
    const fade = c.createLinearGradient(x0, y0, x1, y1); fade.addColorStop(0, '#000f'); fade.addColorStop(1, '#0000');
    c.fillStyle = fade; c.fillRect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0);
  }
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const w = (G.x1 - G.x0) / PLAZA_SCALE, h = (G.y1 - G.y0) / PLAZA_SCALE, mid = toWorld((G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2);
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map, transparent: true, depthWrite: false}));
  mesh.rotation.x = -tau / 4; mesh.position.set(mid.x, 0, mid.z); mesh.receiveShadow = true;
  return mesh;
}

function sign(scene, text, x, y, z, yaw = 0, w = 2.7, h = .85) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const c = cv.getContext('2d');
  c.fillStyle = '#b85c4a'; c.beginPath(); c.roundRect(0, 0, 512, 160, 36); c.fill();
  c.fillStyle = '#fff3d6'; c.beginPath(); c.roundRect(13, 13, 486, 134, 26); c.fill();
  c.strokeStyle = '#874938'; c.lineWidth = 5; c.beginPath(); c.roundRect(25, 25, 462, 110, 18); c.stroke();
  c.fillStyle = '#f4ae46';
  for (const [fx, fy] of [[40, 38], [472, 38], [40, 122], [472, 122]]) { c.beginPath(); c.arc(fx, fy, 7, 0, tau); c.fill(); }
  c.fillStyle = '#5b3530'; c.font = 'bold 84px Georgia, "Times New Roman", serif';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 83, 432);
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map, side: T.DoubleSide, alphaTest: .5}));
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; scene.add(mesh);
  return mesh;
}

// A bench with a curved seat, a leaf-shaped back and stubby splayed legs.
const BENCH = () => {
  const oak = ['#e7a95c', '#dc9850', '#eab36a', '#e0a055'], back = ['#dd9a55', '#e2a35f', '#d8934e'], leg = '#8d5c58', out = [];
  for (let i = 0; i < 4; i++) out.push(part('box', oak[i], [0, .47 - Math.abs(i - 1.4) * .008, .26 - i * .15], [2.1 - i * .03, .075, .118], {bow: .13, lift: -.012, blend: .002, round: .028}));
  for (let i = 0; i < 3; i++) out.push(part('box', back[i], [0, .67 + i * .155, -.3 - i * .035], [2.02 - i * i * .17, .112, .06], {bow: .13, lift: -.03 - i * .055, turn: [-.16, 0, 0], blend: .002, round: .026}));
  for (const s of [-1, 1]) {
    out.push(tube(leg, [[s * .8, .42, -.2, .055], [s * .86, .2, -.27, .05], [s * .9, .02, -.32, .062]]), tube(leg, [[s * .8, .42, .28, .055], [s * .87, .2, .34, .05], [s * .91, .02, .38, .062]]));
    out.push(tube(leg, [[s * .8, .4, -.26, .05], [s * .81, .72, -.33, .045], [s * .74, 1.02, -.42, .036]], {blend: .012}), tube(leg, [[s * .8, .4, -.24, .045], [s * .81, .4, .3, .045]]));
    out.push(tube('#a8704a', [[s * .96, .66, -.26, .036], [s * .985, .72, .02, .042], [s * .97, .68, .36, .046], [s * .95, .6, .43, .036]]), tube(leg, [[s * .95, .66, .34, .032], [s * .88, .42, .32, .036]]));
  }
  return out;
};
const unseen = new T.MeshLambertMaterial({colorWrite: false, depthWrite: false});
function bench(k, x, z, yaw, s = 1) {
  stand(k.scene, 'bench', BENCH, {x, z, yaw, s, cell: .0185}).castShadow = false;
  // Its shadow is one flat wash; the gaps between slats would only stripe it.
  stand(k.scene, 'bench-shadow', () => [part('box', '#fff', [0, .45, .04], [2.1, .08, .62]), part('box', '#fff', [0, .84, -.34], [2, .5, .06])], {x, z, yaw, s}).material = unseen;
  k.place(x, z, yaw, s); k.add('contact', 0xffffff, 0, .015, 0, 3, 1.6, 1, 0, -tau / 4); k.place(0, 0);
}
const bedOfFlowers = (scene, x, z, yaw, halfW, halfD, top) => flowerMound(scene, x, top, z, yaw, halfW * 2, halfD * 2);

// A long box of unequal boards under a fat, soft-cornered rim.
const BOX = (w, d) => () => {
  const boards = ['#c67a58', '#b96a4c', '#cc8460', '#bf7252'], rim = '#df9a70', out = [part('box', '#8a5f4a', [0, .28, 0], [w - .1, .5, d - .1], {round: .06})], r = random(w * 10 | 0);
  for (const side of [-1, 1]) for (let x = -w / 2, i = 0; x < w / 2 - .12; i++) { const len = Math.min(.5 + r() * .34, w / 2 - x); out.push(part('box', boards[(i + side + 1) % 4], [x + len / 2, .29, side * (d / 2 - .02)], [len - .012, .52 + r() * .04, .1], {round: .035, blend: .003})); x += len; }
  for (const side of [-1, 1]) for (let z = -d / 2 + .06, i = 0; z < d / 2 - .16; i++) { const len = Math.min(.5 + r() * .3, d / 2 - .06 - z); out.push(part('box', boards[(i + 1) % 4], [side * (w / 2 - .02), .29, z + len / 2], [.1, .53, len - .012], {round: .035, blend: .003})); z += len; }
  const R = .085, a = w / 2 + .02, b = d / 2 + .02, y = .6; out.push(tube(rim, [[-a, y, -b, R], [0, y - .02, -b - .02, R * .94], [a, y, -b, R], [a + .02, y, 0, R * .95], [a, y, b, R], [0, y - .025, b + .03, R * 1.06], [-a, y, b, R], [-a - .02, y, 0, R * .95], [-a, y, -b, R]], {blend: .02}));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(part('ball', '#a5644c', [sx * (w / 2 - .12), .04, sz * (d / 2 - .1)], [.16, .1, .16]));
  return out;
};
function flowerBox(scene, k, name, w, d, x, z, yaw, s) {
  stand(scene, name, BOX(w, d), {x, z, yaw, s, cell: .036}); bedOfFlowers(scene, x, z, yaw, (w / 2 + .03) * s, (d / 2 + .03) * s, .6 * s);
  k.place(x, z, yaw, s); k.add('contact', 0xffffff, 0, .015, 0, w * 1.2, d * 1.4, 1, 0, -tau / 4); k.place(0, 0);
}
const planter = (scene, k, x, z, yaw, s) => flowerBox(scene, k, 'planter', 4.4, 2.1, x, z, yaw, s);
const flowerbed = (scene, k, x, z, yaw, s) => flowerBox(scene, k, 'flowerbed', 5.2, 3.5, x, z, yaw, s);
const LANTERN = (y, x = 0) => [part('cone', '#8d5f62', [x, y + .3, 0], [.21, .2, .21], {round: .03}), part('ball', '#8d5f62', [x, y + .42, 0], [.045, .05, .045]), part('ball', '#ffe7a2', [x, y + .1, 0], [.145, .175, .145], {blend: .004}), part('post', '#8d5f62', [x, y - .08, 0], [.105, .06, .105], {round: .02})];
const BASKET = (x, y) => [part('ball', '#c98652', [x, y, 0], [.2, .15, .2], {blend: .02}), part('ring', '#a96a40', [x, y + .07, 0], [.2, .2, .2], {turn: [tau / 4, 0, 0], tube: .16})];
const LAMP = () => {
  const wood = '#b98379';
  return [tube(wood, [[0, .06, 0, .13], [0, .16, 0, .095], [.01, .3, 0, .062], [-.015, 1.2, 0, .052], [.01, 1.85, 0, .06]]), part('ball', wood, [0, .03, 0], [.24, .07, .24]), part('ring', '#9c6864', [0, .38, 0], [.066, .066, .066], {turn: [tau / 4, 0, 0], tube: .4}),
    tube(wood, [[0, 1.5, 0, .034], [.16, 1.74, 0, .03], [.34, 1.8, 0, .028], [.46, 1.72, 0, .026], [.45, 1.62, 0, .024]]), tube(wood, [[.45, 1.62, 0, .016], [.3, 1.36, 0, .014]]), tube(wood, [[.45, 1.62, 0, .016], [.6, 1.36, 0, .014]]), ...LANTERN(1.98), ...BASKET(.45, 1.28)];
};
// The two lamps nearest the reader stay low, so they frame the plaza and never
// stand in front of it.
export function lampPost(scene, k, x, z, s = 1) {
  stand(scene, 'lamp', LAMP, {x, z, s, cell: .024}); paintedBush(scene, x + .45 * s, z + .02, .33 * s, 'flower').position.y = 1.3 * s;
  k.place(x, z, 0, s); k.add('contact', 0xffffff, 0, .015, 0, 1.2, .9, 1, 0, -tau / 4); k.place(0, 0);
}

function arch(scene, k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  const wood = 0xb98a80, dark = 0x9b6f6c, spin = (u, v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v];
  // One bent tube from foot to foot, a little out of true.
  const pts = [[-.98, 0], [-.93, .12], [-.88, 1], [-.9, 2.2], [-.82, 3], [-.45, 3.62], [.06, 3.82], [.52, 3.58], [.86, 2.96], [.9, 2.1], [.87, 1], [.94, .12], [1, 0]].map(([u, y]) => new T.Vector3(u * s, y * s, 0));
  const curve = new T.CatmullRomCurve3(pts), spine = Array.from({length: 40}, (_, i) => { const p = curve.getPointAt(i / 39); return [p.x / s, p.y / s, 0, .058 + .05 * Math.exp(-p.y / s * 9)]; });
  stand(scene, 'arch', () => [tube(wood, spine), ...[-.88, .87].flatMap(u => [part('ring', dark, [u, 1, 0], [.07, .07, .07], {turn: [tau / 4, 0, 0], tube: .4}), part('ball', wood, [u * 1.12, .03, 0], [.2, .07, .2])]), tube(dark, [[.06, 3.8, 0, .02], [.06, 3.5, 0, .02]]), ...LANTERN(3.12, .06)], {x, z, yaw, s, cell: .03});
  const face = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), along = (u0, u1, lift) => Array.from({length: 17}, (_, i) => { const p = curve.getPointAt(u0 + (u1 - u0) * i / 16), [wx, wz] = spin(p.x, .09); return new T.Vector3(wx, p.y + lift, wz); });
  garland(scene, along(.1, .92, .02), .48 * s, face);
  add('contact', 0xffffff, 0, .015, 0, 2.6, 1.4, 1, 0, -tau / 4);
  place(0, 0);
}

// Town notices, drawn the way a town would: lost cat, bake sale, a map, a poem.
function noticeSheet() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 508; const c = cv.getContext('2d');
  c.fillStyle = '#d9a873'; c.fillRect(0, 0, 1024, 508); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#c18f5b55' : '#f0c99a66'; c.fillRect(rnd() * 1024, rnd() * 508, 3, 3); }
  const note = (x, y, w, h, tilt, color, title, draw) => {
    c.save(); c.translate(x, y); c.rotate(tilt); c.fillStyle = '#5b353033'; c.fillRect(-w / 2 + 6, -h / 2 + 8, w, h); c.fillStyle = color; c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = '#5b3530'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText(title, 0, -h / 2 + 44, w - 20); c.strokeStyle = '#8a5a4a'; c.lineWidth = 4; c.lineCap = 'round'; draw(w, h);
    c.fillStyle = '#d8493c'; c.beginPath(); c.arc(0, -h / 2 + 10, 9, 0, tau); c.fill(); c.restore();
  };
  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, tau); c.fill(); };
  const scribble = (x, y, w, n) => { for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(x, y + i * 19); c.quadraticCurveTo(x + w * .4, y + i * 19 - 5, x + w * (i === n - 1 ? .6 : 1), y + i * 19); c.stroke(); } };
  note(135, 140, 200, 220, -.05, '#fff7db', 'LOST CAT', () => { dot(0, 30, 44, '#ffad63'); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 40, 8); c.lineTo(k * 38, -34); c.lineTo(k * 12, -12); c.fill(); dot(k * 16, 24, 6, '#5b3530'); } dot(0, 40, 5, '#e2675c'); });
  note(375, 150, 210, 190, .04, '#ffd9df', 'Bake Sale', () => { dot(0, 34, 40, '#c98343'); dot(0, 18, 36, '#f4a9bd'); dot(0, -20, 9, '#d8493c'); });
  note(640, 140, 240, 200, -.03, '#fff7db', 'Town Map', () => { c.strokeStyle = '#7da64a'; c.beginPath(); c.moveTo(-90, 60); c.quadraticCurveTo(-20, -40, 90, 40); c.stroke(); c.strokeStyle = '#6fa6da'; c.beginPath(); c.arc(10, 24, 22, 0, tau); c.stroke(); c.strokeStyle = '#d8493c'; c.beginPath(); c.moveTo(58, -4); c.lineTo(76, 14); c.moveTo(76, -4); c.lineTo(58, 14); c.stroke(); });
  note(885, 150, 200, 220, .06, '#d9efe0', 'Frog Facts', () => { dot(0, 34, 42, '#7fb777'); for (const k of [-1, 1]) { dot(k * 22, 0, 16, '#7fb777'); dot(k * 22, 0, 8, '#5b3530'); } c.beginPath(); c.arc(0, 38, 20, .3, 2.8); c.stroke(); });
  note(250, 385, 230, 170, .03, '#e2d6f7', 'Arcade Night', () => scribble(-80, 0, 160, 3)); note(520, 395, 200, 160, -.05, '#fff7db', 'Help Wanted', () => scribble(-70, 0, 140, 3)); note(780, 390, 220, 170, .02, '#ffe6b0', 'Clover Fair', () => { for (let i = 0; i < 5; i++) dot(-64 + i * 32, 24 + (i % 2) * 14, 13, ['#ff8da5', '#7fb777', '#6fa6da', '#f0b64a', '#c39bee'][i]); });
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return map;
}

function noticeBoard(scene, k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  stand(scene, 'notice-board', () => {
    const wood = '#b5785a', honey = '#d99a62', out = [part('box', wood, [0, 1.72, .02], [2.7, 1.5, .1], {round: .04})];
    for (const s of [-1, 1]) out.push(tube(wood, [[s * 1.3, .03, 0, .13], [s * 1.24, .2, 0, .085], [s * 1.2, 1.4, 0, .08], [s * 1.24, 2.6, 0, .092]]), part('ball', honey, [s * 1.24, 2.68, 0], [.13, .1, .13]));
    out.push(tube(honey, [[-1.42, 2.44, .07, .09], [-.7, 2.63, .07, .085], [0, 2.72, .07, .1], [.7, 2.63, .07, .085], [1.42, 2.44, .07, .09]]), tube(honey, [[-1.24, .98, .07, .075], [0, .95, .07, .07], [1.24, .98, .07, .075]]), part('ball', '#d8735a', [0, 2.74, .14], [.12, .12, .07], {blend: .004}));
    return out;
  }, {x, z, yaw, s, cell: .03});
  place(0, 0);
  const pinned = new T.Mesh(new T.PlaneGeometry(2.5 * s, 1.24 * s), new T.MeshLambertMaterial({map: noticeSheet()}));
  pinned.position.set(x + Math.sin(yaw) * .142 * s, 1.72 * s, z + Math.cos(yaw) * .142 * s); pinned.rotation.y = yaw; scene.add(pinned);
  place(x, z, yaw, s);
  add('contact', 0xffffff, 0, .02, 0, 3.6, 1.6, 1, 0, -tau / 4);
  place(0, 0);
}

const BUS_STOP = () => {
  const post = '#a9705a', teal = '#7cc3c4';
  return [tube(post, [[0, .05, 0, .14], [0, .16, 0, .1], [.02, .35, 0, .064], [-.02, 1.6, 0, .058], [.02, 2.75, 0, .066]]), part('ball', '#e7b04e', [.02, 2.86, 0], [.1, .1, .1]),
    part('ball', '#fff2d6', [0, 2.28, .1], [.56, .54, .075], {blend: .01}), part('ring', '#b9654e', [0, 2.28, .12], [.55, .53, .55], {tube: .1, blend: .01}),
    part('box', teal, [0, 2.32, .2], [.62, .32, .07], {round: .034, blend: .003}), ...[-.17, .02, .2].map(x => part('box', '#fff7e0', [x, 2.38, .24], [.13, .12, .03], {round: .014, blend: .002})), ...[-.18, .18].map(x => part('ball', '#5b3a3c', [x, 2.13, .21], [.085, .085, .05], {blend: .002}))];
};
function busStop(k, x, z) {
  stand(k.scene, 'bus-stop', BUS_STOP, {x, z, cell: .022}); k.place(x, z, 0); k.add('contact', 0xffffff, 0, .02, 0, 1.5, 1.1, 1, 0, -tau / 4); k.place(0, 0);
}

// Cloth pennants sewn to a sagging cord. Returns the wind.
const FLAGS = ['#f3a0ae', '#fff3d6', '#f4c763', '#c9b0e6', '#9fd6c6', '#f4b08c'];
export function bunting(scene, a, b, drop, n) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), at = u => from.clone().lerp(to, u).setY(a[1] + (b[1] - a[1]) * u - drop * 4 * u * (1 - u)), cord = new T.CatmullRomCurve3(Array.from({length: 25}, (_, i) => at(i / 24)));
  scene.add(new T.Mesh(new T.TubeGeometry(cord, 48, .026, 6), new T.MeshLambertMaterial({color: '#9b6f6c'})));
  const pos = [], col = [], rest = [], idx = [], c = new T.Color(), long = from.distanceTo(to), half = Math.min(.24, long / n * .4), out = new T.Vector3().subVectors(to, from).cross(new T.Vector3(0, 1, 0)).normalize();
  for (let i = 0; i < n; i++) for (let v = 0, base = pos.length / 3; v < 6; v++) for (let k = 0; k < 3; k++) {
    const u = (i + .5) / n + (k - 1) * half * (1 - v / 5.2) / long, p = at(u); c.set(FLAGS[i % 6]).multiplyScalar(v ? 1 : .86);
    p.y -= v / 5 * half * 2.3; pos.push(p.x, p.y, p.z); rest.push([p.x, p.y, p.z, v / 5, i, k - 1]); col.push(c.r, c.g, c.b);
    if (v && k) { const q = base + v * 3 + k; idx.push(q - 4, q - 1, q - 3, q - 3, q - 1, q); }
  }
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(rest.flatMap(() => [0, 1, 0]), 3));
  const cloth = new T.Mesh(g, new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide, onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); }})); cloth.frustumCulled = false; cloth.castShadow = true; scene.add(cloth);
  return t => {
    const p = g.attributes.position; rest.forEach(([x, y, z, v, i, k], j) => { const blow = v * (.1 + .07 * Math.sin(t * 1.3 + i * .5) + .05 * Math.sin(t * 3.4 + i * 1.7 + k)) - .02 * k * k * (1 - v); p.setXYZ(j, x + out.x * blow, y + v * v * .05 * Math.sin(t * 2.6 + i), z + out.z * blow); }); p.needsUpdate = true;
  };
}

export function storyWorld(scene, kit, area) {
  const props = area.props || [], blockers = area.blockers || [], npcs = area.npcs || [];
  const triggers = area.triggers || [];
  const add = kit.add, place = kit.place;

  scene.add(makeGround());
  const bounds = areaBounds(area);
  paintedLand(scene, bounds.pts, bounds, {palette: ['#bfcb82', '#cbd68e', '#d9dfa0', '#9fb86f']});

  // Sculpted fountain follows its real footprint centre and proportions. The
  // authored footprint is an ellipse (2D ground perspective), so the basin
  // fits that same ellipse rather than sitting offset at the old sprite anchor.
  const fountainProp = props.find(p => (p.prop || p.id) === 'fountain');
  const fountainFp = fountainProp ? footprintBounds(fountainProp) : null;
  const fountainRoot = new T.Group();
  fountainRoot.position.set(fountainFp?.cx ?? 0, 0, fountainFp?.cz ?? 0);
  if (fountainFp) fountainRoot.scale.set(fountainFp.w / 4.52, 1, fountainFp.d / 4.52);
  scene.add(fountainRoot);
  const fountainKit = workshop(fountainRoot);
  const animateFountain = fountain(fountainRoot, fountainKit);
  fountainKit.finish();
  const basin = new T.Mesh(new T.CircleGeometry(1.94, 48), new T.MeshBasicMaterial({color: 0x8fe9f2, transparent: true, opacity: .5, depthWrite: false}));
  basin.rotation.x = -tau / 4; basin.position.y = .772; fountainRoot.add(basin);

  // Every parsed visible prop goes where the real area says it is.
  // The fountain's collision footprint centre is the plaza's true symmetry
  // point: benches sit on their own footprint centres and turn to face it,
  // which mirrors the three pairs instead of aiming at the old sprite anchor.
  const plazaCenter = {x: fountainFp?.cx ?? 0, z: fountainFp?.cz ?? 0};
  const arches = [], beds = [];
  for (const p of props) {
    const id = p.prop || p.id || '';
    if (id === 'fountain') continue;
    const fb = footprintBounds(p);
    const w = fb ? {x: fb.cx, z: fb.cz} : toWorld(p.x, p.y);
    const yaw = Math.atan2(-w.x, -w.z);
    const span = fb ? Math.max(fb.w, fb.d) : 2.4;
    if (id.startsWith('bench')) {
      const dx = plazaCenter.x - w.x, dz = plazaCenter.z - w.z;
      const face = Math.hypot(dx, dz) > .05 ? Math.atan2(dx, dz) : yaw;
      bench(kit, w.x, w.z, face, clamp(span / 2.65, .95, 1.48));
    }
    else if (id.startsWith('planter')) { planter(scene, kit, w.x, w.z, yaw, clamp((fb?.w ?? 4.4) / 4.45, .82, 1.16)); beds.push(w); }
    else if (id === 'flowerbed-east') { flowerbed(scene, kit, w.x, w.z, -.165, clamp((fb?.w ?? 5.2) / 5.2, .82, 1.15)); beds.push(w); }
    else if (id.startsWith('arch') && w.x > plazaCenter.x) { for (const s of [-1, 1]) flowerMound(scene, w.x + s * span * .36, 0, w.z, yaw, 1.15, .85); } // arches on this side would stand across the cafe door
    else if (id.startsWith('arch')) { if (w.z > 1) lampPost(scene, kit, w.x, w.z, 1.1); else { arch(scene, kit, w.x, w.z, yaw, clamp(span / 3.2, .95, 1.38)); arches.push(w); } }
    else if (id === 'notice-board') noticeBoard(scene, kit, w.x, w.z, .3, clamp(span / 3.5, 1, 1.28));
    else if (id.startsWith('tree')) tree(scene, w.x, w.z, id === 'tree-west' ? 1.12 : 1.02, id === 'tree-southeast', yaw);
    else if (id === 'bush-southeast') flowerMound(scene, w.x, 0, w.z, yaw, clamp(span / 1.9, 1, 2.2), 1.1); // low, because it sits right before the reader
    else if (id.startsWith('bush')) bush(scene, w.x, w.z, clamp(span / 2.65, .62, 1.65), false, yaw);
  }

  // Building blockers become storybook shops and cottages. The row fronts are
  // matched to their real door triggers (market, parlor, cafe, arcade), so the
  // door offset and sign follow the authored trigger x coordinate.
  const kinds = new Set(['market', 'parlor', 'cafe', 'arcade']), town = [];
  const boxes = blockers.map(poly => ({
    minX: Math.min(...poly.map(q => q[0])), maxX: Math.max(...poly.map(q => q[0])),
    minY: Math.min(...poly.map(q => q[1])), maxY: Math.max(...poly.map(q => q[1])),
  }));
  const doors = triggers.filter(t => t.polygon && !t.kind).map(t => {
    const xs = t.polygon.map(q => q[0]), ys = t.polygon.map(q => q[1]);
    return {id: t.id, area: t.target?.area, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), cx: (Math.min(...xs) + Math.max(...xs)) / 2};
  });
  const row = boxes.filter(b => b.maxY <= 520 && b.maxX <= 1600 && b.maxY - b.minY < 400).sort((a, b) => (a.minX + a.maxX) - (b.minX + b.maxX));
  const fronts = [];
  row.forEach(b => {
    const cx = (b.minX + b.maxX) / 2;
    // Match the shop front to the nearest authored door trigger for this block.
    const near = doors.filter(t => kinds.has(t.area) && t.cx >= b.minX - 45 && t.cx <= b.maxX + 45)
      .sort((a, c) => Math.abs(a.cx - cx) + Math.abs(a.maxY - b.maxY) * .5 - (Math.abs(c.cx - cx) + Math.abs(c.maxY - b.maxY) * .5))[0];
    const w = clamp((b.maxX - b.minX) / PLAZA_SCALE, 4.6, 8.4), d = clamp((b.maxY - b.minY) / PLAZA_SCALE, 4, 5.6);
    const frontZ = (b.maxY - PLAZA_CENTER.y) / PLAZA_SCALE, wx = (cx - PLAZA_CENTER.x) / PLAZA_SCALE, wz = frontZ - d / 2;
    const door = clamp((near ? near.cx : cx) - cx, -(w / 2 - 1.25) * PLAZA_SCALE, (w / 2 - 1.25) * PLAZA_SCALE) / PLAZA_SCALE;
    town.push(building(scene, near?.area ?? 'market', {x: wx, z: wz, w, d, doorX: door})); fronts.push([wx - w / 2, wx + w / 2, frontZ]);
  });
  // Greenery fills the slots between shops, where the drawing used to fall apart.
  fronts.sort((p, q) => p[0] - q[0]).forEach(([, right, front], i) => { const next = fronts[i + 1]; if (!next || next[0] - right > 3 || next[0] - right < -.2) return; const x = (right + next[0]) / 2, z = Math.min(front, next[2]); for (const [dy, dz, size, kind] of [[1.15, -.75, 1.15, 'deep'], [.5, -.55, 1.1, 'green'], [0, -.35, .95, 'flower']]) paintedBush(scene, x, z + dz, size, kind).position.y = dy; });
  for (const b of boxes) {
    if (b.maxY > 540 && b.minX < 500) {
      const w = 7.4, d = 4.8, h = 3.3, wx = (290 - PLAZA_CENTER.x) / PLAZA_SCALE, frontZ = (560 - PLAZA_CENTER.y) / PLAZA_SCALE, wz = frontZ - d / 2;
      const trig = doors.find(t => t.cx >= b.minX && t.cx <= b.maxX && t.maxY >= 520 && t.maxY <= 590);
      const door = clamp((Math.max(trig ? trig.cx : 360, 360) - 290) / PLAZA_SCALE, -(w / 2 - 1.7), w / 2 - 1.7);
      town.push(building(scene, 'home', {x: wx, z: wz, w, d, doorX: door}));
    } else if (row.includes(b)) continue;
    else if (b.minY > 900) continue; // the south-east planter's own footprint
    else if (b.maxX - b.minX < 130) {
      const w = clamp((b.maxX - b.minX) / PLAZA_SCALE, 2.2, 3.2), d = clamp((b.maxY - b.minY) / PLAZA_SCALE, 3, 4.4);
      const wx = ((b.minX + b.maxX) / 2 - PLAZA_CENTER.x) / PLAZA_SCALE, frontZ = (b.maxY - PLAZA_CENTER.y) / PLAZA_SCALE;
      town.push(building(scene, 'cottage', {x: wx, z: frontZ - d / 2, w, d}));
    }
  }

  // Bus stop is a signpost at its real NPC point.
  const bus = npcs.find(n => n.id === 'bus-stop');
  const bp = bus ? toWorld(bus.point.x, bus.point.y) : toWorld(878, 945);
  busStop(kit, bp.x, bp.z);
  sign(scene, 'Bus Stop', bp.x, 1.5, bp.z + .13, 0, 1.5, .47);

  // Backdrop vista: tree line behind the shops, far hills, framing ring.
  for (let i = 0; i < 14; i++) tree(scene, (40 + i * 130 - 885) / PLAZA_SCALE, (38 + (i % 2) * 12 - 627) / PLAZA_SCALE, 1.42 + (i % 3) * .14, i % 5 === 2, i * 1.3);
  for (let i = 0; i < 26; i++) {
    if (i % 5 === 4) continue;
    const a = i * tau / 26 + .12, r = 25 + (i % 3) * 2.2;
    tree(scene, Math.sin(a) * r, Math.cos(a) * r, 1.15 + (i % 3) * .2, i % 7 === 3, a);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16 + .1, r = 21.5 + (i % 2) * 1.6;
    if (Math.abs(Math.sin(a)) < .4 && i % 2 === 0) continue;
    bush(scene, Math.sin(a) * r, Math.cos(a) * r, 1.0 + (i % 3) * .25, i % 6 === 2, a);
  }
  place(0, 0);

  const lines = [];
  if (arches.length === 2) { const [a, b] = [...arches].sort((p, q) => p.x - q.x); lines.push(bunting(scene, [a.x, 4.3, a.z], [b.x, 4.3, b.z], .9, 13)); }

  // Butterflies hover over the flower beds.
  const bGeo = new T.BufferGeometry();
  bGeo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 0, 0, -1, 0, 0, 1, -1, 0, 1, 0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1], 3));
  bGeo.setAttribute('uv', new T.Float32BufferAttribute([0, 1, .5, 1, .5, 0, 0, 0, .5, 1, 1, 1, 1, 0, .5, 0], 2)); bGeo.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]);
  const wings = sheet(128, 128, g => { for (const s of [-1, 1]) for (const [x, y, rx, ry, a] of [[27, 42, 30, 21, .7], [21, 88, 20, 17, -.6]]) for (const [grow, c] of [[4, '#6b3a2e'], [0, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.ellipse(64 + s * x, y, rx + grow, ry + grow, s * a, 0, tau); g.fill(); } g.fillStyle = '#6b3a2e'; g.beginPath(); g.ellipse(64, 66, 5, 30, 0, 0, tau); g.fill(); });
  const bMesh = new T.InstancedMesh(bGeo, new T.MeshBasicMaterial({map: wings, alphaTest: .5, side: T.DoubleSide}), 10);
  bMesh.frustumCulled = false; bMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const bCols = [0xff9db8, 0x9fd8f0, 0xffe07a, 0xc7a6f2, 0xffffff];
  for (let i = 0; i < 10; i++) bMesh.setColorAt(i, new T.Color(bCols[i % bCols.length]));
  if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
  scene.add(bMesh);

  // Villagers turn and shuffle to wherever the real core puts them.
  const npcGroups = new Map();
  for (const npc of npcs) {
    if (!hasFolk(npc.id)) continue;
    const g = folk(npc.id), w = toWorld(npc.point.x, npc.point.y), yaw = FACING_YAW[npc.facing] ?? 0;
    g.position.set(w.x, 0, w.z); g.rotation.y = yaw; g.visible = false; scene.add(g);
    npcGroups.set(npc.id, {g, tx: w.x, tz: w.z, tyaw: yaw, phase: npcGroups.size * 1.7, step: 0});
  }
  function setNpc(id, px, py, facing) {
    const n = npcGroups.get(id); if (!n) return;
    const w = toWorld(px, py);
    n.tx = w.x; n.tz = w.z;
    if (FACING_YAW[facing] !== undefined) n.tyaw = FACING_YAW[facing];
    n.g.visible = true;
  }
  function hideNpcs() {
    for (const n of npcGroups.values()) n.g.visible = false;
  }

  // Lush alternate dressing from the playtest plaza: layered blossom/green
  // canopies, flower banks, lantern posts, bunting and fallen petals. Every
  // flower/lamp sits around the real walkable edges so core collision reads.
  place(0, 0);
  // Flat fallen petals stay low and unobtrusive; flowering stems belong in the
  // authored planters/beds rather than sprouting through open walk lanes.
  const blooms = [0xff8da5, 0xfff4cc, 0xffcf5c, 0xc3a1ee, 0xffb37a, 0xffffff];
  for (let i = 0; i < 24; i++) {
    const x = (rnd() * 2 - 1) * 18.6, z = (rnd() * 2 - 1) * 10.1;
    if (Math.hypot(x, z) < 2.8) continue;
    add('petal', i % 3 ? 0xffb8c7 : 0xfff3d5, x, .036, z, .062, .014, .04, 0, 0, rnd() * tau);
  }
  const lamps = [[-16.8, 7.1], [-9.4, 9.4], [9.4, 9.4], [16.8, 7.1], [18.3, -1.2], [-18.3, -1.2]]
    .map(([x, z]) => decorSpot(area, x, z, .55));
  for (const {x, z} of lamps) {
    stand(scene, 'street-lamp', () => [tube('#8f7480', [[0, .05, 0, .17], [0, .2, 0, .11], [.02, .5, 0, .07], [-.025, 1.8, 0, .06], [.015, 2.95, 0, .07]]), part('ring', '#7c6270', [.01, .55, 0], [.075, .075, .075], {turn: [tau / 4, 0, 0], tube: .4}), ...LANTERN(3.08, .015).map(p => ({...p}))], {x, z, s: 1.02, cell: .03});
    add('contact', 0xffffff, x, .03, z, 2, 1.5, 1, 0, -tau / 4);
  }
  // Midground blossom trees, flowering shrubs and bunting bring the playtest
  // plaza's lushness into the real street view without blocking real exits.
  const lushTrees = [[-15.4, -4.9, true, 1.16], [-15.0, 1.5, false, 1.04], [-8.5, -6.15, true, 1.1],
    [-2.2, -6.35, false, 1.04], [3.5, -6.25, true, 1.02], [10.3, -6.45, true, 1.12],
    [15.7, -2.6, false, 1.04]]
    .map(([x, z, pink, size]) => ({...decorSpot(area, x, z, 1.05), pink, size}));
  for (const {x, z, pink, size} of lushTrees) {
    if (town.some(b => Math.hypot(b.doorAt.x - x, b.doorAt.z - z) < 4.2)) continue; // keep every shop front in view
    tree(scene, x, z, .82 * size, pink);
    add('contact', 0xffffff, x, .026, z, 2.6 * size, 2.0 * size, 1, 0, -tau / 4);
  }
  // A few extra flower clumps dress the authored planter and flowerbed props
  // without spilling solid stems into the walking route.
  for (const bed of beds) {
    for (let j = 0; j < 6; j++) {
      const a = j * 2.3, r = .32 + (j % 3) * .17;
      const fx = bed.x + Math.sin(a) * r, fz = bed.z + Math.cos(a) * r * .55;
      add('petal', blooms[j % 6], fx, .42 + (j % 3) * .035, fz, .085);
    }
  }
  const dummy = new T.Object3D();
  let lastT = 0, lastX = 0, lastZ = 0, hasLast = false;
  function update(t, p) {
    const dt = clamp(t - lastT, 0, .06); lastT = t;
    const moved = hasLast && p ? Math.hypot(p.x - lastX, p.z - lastZ) > .004 : false;
    if (p) { lastX = p.x; lastZ = p.z; hasLast = true; }
    for (const b of town) b.update(t, p);
    animateFountain(t, p || {x: 0, y: 0, z: 0}, moved);
    basin.position.y = .772 + .004 * Math.sin(t * 1.9);
    const bs = 1 + .012 * Math.sin(t * 1.3); basin.scale.set(bs, bs, 1);
    for (const n of npcGroups.values()) {
      const k = 1 - Math.exp(-dt * 9), ox = n.g.position.x, oz = n.g.position.z;
      n.g.position.x += (n.tx - ox) * k; n.g.position.z += (n.tz - oz) * k;
      const dy = Math.atan2(Math.sin(n.tyaw - n.g.rotation.y), Math.cos(n.tyaw - n.g.rotation.y));
      n.g.rotation.y += dy * k;
      const speed = dt > 0 ? Math.hypot(n.g.position.x - ox, n.g.position.z - oz) / dt : 0;
      n.step += (Math.min(1, speed / 1.5) - n.step) * (1 - Math.exp(-dt * 10));
      const near = p ? clamp(1 - (Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z) - 1.4) / 1.8, 0, 1) : 0;
      const stride = Math.sin(t * 8 + n.phase) * n.step;
      n.g.position.y = Math.abs(stride) * .03; n.g.userData.animate(t, stride, near);
    }
    for (const wave of lines) wave(t);
    for (let i = 0; i < 10; i++) {
      const c = beds.length ? beds[i % beds.length] : {x: 0, z: 0}, a = t * .5 + i * 1.7, r = 1.15 + .55 * Math.sin(t * .6 + i);
      dummy.position.set(c.x + Math.cos(a) * r, .78 + .32 * Math.sin(t * 1.7 + i * 2), c.z + Math.sin(a) * r * .7);
      const flap = .35 + .65 * Math.abs(Math.sin(t * 13 + i));
      dummy.scale.set(.15 * flap + .02, .15, .15);
      dummy.rotation.set(.5 + .15 * Math.sin(t * 3 + i), -a, .2 * Math.sin(t * 5 + i));
      dummy.updateMatrix(); bMesh.setMatrixAt(i, dummy.matrix);
    }
    bMesh.instanceMatrix.needsUpdate = true;
  }
  return {update, setNpc, hideNpcs};
}
