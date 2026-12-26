import * as T from 'three';
import {foliage, shade, tau} from './paint.js';
import {fountain} from './fountain.js';
import {workshop} from './village.js';
import {footprintBounds, pointInArea} from './scene-kit.js';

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


function makeGround() {
  const W = 2052, H = Math.round(W * (G.y1 - G.y0) / (G.x1 - G.x0));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), sx = W / (G.x1 - G.x0), sy = H / (G.y1 - G.y0);
  c.setTransform(sx, 0, 0, sy, -G.x0 * sx, -G.y0 * sy);
  let s = 71; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(r() * a.length)];
  const ell = (x, y, rx, ry, fill, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, tau); c.fill(); };
  const rrect = (x, y, w, h, rad, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, rad); c.fill(); };
  // Watercolour lawn.
  c.fillStyle = '#c8d186'; c.fillRect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0);
  for (let i = 0; i < 520; i++) ell(G.x0 + r() * 1710, G.y0 + r() * 1120, 28 + r() * 130, 22 + r() * 85,
    pick(['#d6dc99', '#bccd7c', '#e2dfa2', '#b6c977', '#e7d6b6', '#d2d78f']));
  for (let i = 0; i < 900; i++) ell(G.x0 + r() * 1710, G.y0 + r() * 1120, 3 + r() * 9, 2 + r() * 5, i % 2 ? '#ffffff32' : '#6f955028');
  for (let i = 0; i < 460; i++) {
    const x = G.x0 + r() * 1710, y = G.y0 + r() * 1120;
    if (((x - 886) / 325) ** 2 + ((y - 627) / 238) ** 2 < 1.15) continue;
    for (let k = -1; k <= 1; k++) ell(x + k * 3.5, y - 5 + r() * 3, 1.8, 6 + r() * 4, pick(['#8fae52', '#7da14a', '#a9c167']), k * .4);
    if (i % 6 === 0) ell(x + 4, y - 6, 3.4, 2.8, pick(['#ff9db0', '#fff3c9', '#ffd164', '#c7a6f2']));
  }
  // Packed-earth clearing below the plaza and the ice-cream apron above it.
  rrect(540, 824, 850, 330, 120, '#fbdfc5');
  for (let i = 0; i < 70; i++) ell(600 + r() * 740, 870 + r() * 250, 34 + r() * 80, 22 + r() * 46,
    pick(['#fde9d4', '#f9d2b0', '#fff0e0', '#f7d9bb', '#d8d68f', '#e2dfa2']));
  rrect(738, 342, 262, 118, 44, '#fbdfc5');
  for (let i = 0; i < 26; i++) ell(770 + r() * 200, 360 + r() * 85, 18 + r() * 40, 10 + r() * 24, pick(['#fde9d4', '#f9d2b0', '#fff0e0']));
  // Cobbled paths.
  const cob = ['#eccbbd', '#e0b8ab', '#d4aa9f', '#f3d5c4', '#e6c1b2', '#cfa196'];
  const trail = pts => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
  function path(pts, width) {
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#efd7c8'; c.lineWidth = width + 16; trail(pts); c.stroke();
    c.strokeStyle = '#c59e96'; c.lineWidth = width + 3; trail(pts); c.stroke();
    c.strokeStyle = '#e3bfb1'; c.lineWidth = width - 9; trail(pts); c.stroke();
    for (let g = 1; g < pts.length; g++) {
      const [x0, y0] = pts[g - 1], [x1, y1] = pts[g], len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      let row = 0;
      for (let d = 4; d < len; d += 12, row++) for (let off = -width / 2 + 11; off <= width / 2 - 11; off += 14) {
        const o = off + (row % 2) * 6 + (r() - .5) * 2.4, al = d + (r() - .5) * 2.4;
        const px = x0 + ux * al - uy * o, py = y0 + uy * al + ux * o;
        c.fillStyle = pick(cob); c.beginPath(); c.roundRect(px - 6.4, py - 4.6, 12.8, 9.2, 3); c.fill();
        c.strokeStyle = '#a9847f55'; c.lineWidth = 1; c.stroke();
      }
    }
  }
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
  // Blush oval plaza around the fountain.
  ell(886, 627, 305, 216, '#b8978c');
  c.save(); c.beginPath(); c.ellipse(886, 627, 294, 205, 0, 0, tau); c.clip();
  ell(886, 627, 294, 205, '#e9c8bc');
  for (let k = 0; k < 10; k++) {
    const f = 1 - k * .094, n = Math.round(46 * f) + 12;
    for (let j = 0; j < n; j++) {
      const a = tau * (j + k * .45) / n, x = 886 + 294 * f * Math.cos(a), y = 627 + 205 * f * Math.sin(a);
      const pal = [1, 5, 9].includes(k) ? ['#cb806a', '#efaa7d', '#e09a73', '#f0b48d'] : ['#f3cdab', '#f8d6b2', '#f6d4b3', '#f3c7a5', '#fcdfbd', '#f7d9c8'];
      c.save(); c.translate(x, y); c.rotate(a + tau / 4);
      c.fillStyle = pal[Math.floor(r() * pal.length)]; c.beginPath();
      c.ellipse(0, 0, 294 * .037 * f + 9, 205 * .044 * f + 7, 0, 0, tau); c.fill();
      c.strokeStyle = '#c5957d88'; c.lineWidth = 1.4; c.stroke(); c.restore();
    }
  }
  ell(886, 627, 102, 72, '#e7bfae');
  for (let j = 0; j < 16; j++) {
    const a = j * tau / 16, cx = 886 + 80 * Math.cos(a), cy = 627 + 56 * Math.sin(a);
    for (let i = 0; i < 4; i++) { const b = a + i * tau / 4; ell(cx + 9 * Math.cos(b), cy + 7 * Math.sin(b), 8, 6, '#ffe7af'); }
    ell(cx, cy, 5, 4, '#c88052');
  }
  for (let i = 0; i < 90; i++) {
    const a = r() * tau, d = Math.sqrt(r());
    ell(886 + 280 * d * Math.cos(a), 627 + 195 * d * Math.sin(a), 2 + r() * 7, 1.4 + r() * 4, i % 3 ? '#ffffff26' : '#b8776a22');
  }
  c.restore();
  c.strokeStyle = '#a9857a'; c.lineWidth = 7; c.beginPath(); c.ellipse(886, 627, 297, 207, 0, 0, tau); c.stroke();
  // Fallen petals beside the east flower bed.
  for (let i = 0; i < 40; i++) ell(1320 + r() * 260, 700 + r() * 190, 4, 2.4, pick(['#ffb0c0', '#fff1d0', '#ffd164', '#9cc95a']), r() * tau);
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const w = (G.x1 - G.x0) / PLAZA_SCALE, h = (G.y1 - G.y0) / PLAZA_SCALE, mid = toWorld((G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2);
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map}));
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
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map, side: T.DoubleSide}));
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; scene.add(mesh);
  return mesh;
}

// Storybook shop: cream walls, timber frame, 45-degree shingled roof, striped awning.
function shop(add, o) {
  const {w, h, d, wall, roof, band, awn = 0xf4a261, stripe = 0xfff1cc, door = 0, doorColor = 0x9d5a44, trim = timber} = o;
  add('box', stone, 0, .2, 0, w + .26, .42, d + .26);
  add('box', wall, 0, h / 2 + .2, 0, w, h, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('box', trim, sx * (w / 2 - .03), h / 2 + .2, sz * (d / 2 - .03), .18, h + .06, .18);
  const g = w * .68, top = h + .2, ridge = top + w * .48 + .05, half = w / 2 + .34, n = 6;
  add('box', wall, 0, top, 0, g, g, d - .03, Math.PI / 4);
  for (const s of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const u = (k + .5) * half / n;
      add('box', k === n - 1 || k === 2 ? band : roof, s * u, ridge - u, 0, .7, .2, d + .64, -s * Math.PI / 4);
    }
    add('box', trim, s * half * .5, ridge - half * .5 + .07, d / 2 + .3, half * 1.49, .15, .15, -s * Math.PI / 4);
  }
  add('box', trim, 0, ridge + .07, 0, .38, .22, d + .74);
  add('box', 0xbc7155, w * .3, ridge - .05, -d * .14, .5, 1.4, .5);
  add('box', trim, w * .3, ridge + .64, -d * .14, .66, .17, .66);
  const fz = d / 2, dx = door;
  add('box', trim, dx, 1.05, fz + .03, 1.1, 1.8, .16);
  add('box', doorColor, dx, 1.0, fz + .09, .9, 1.62, .12);
  add('round', 0xffce70, dx, 1.04, fz + .155, .42, .5, .05);
  add('round', gold, dx + .26, .94, fz + .18, .075);
  add('box', stone, dx, .15, fz + .36, 1.4, .22, .56);
  if (w >= 4.4) for (const s of [-1, 1]) {
    const x = s * (w / 2 - .95);
    if (Math.abs(x - dx) < 1.05) continue;
    add('box', trim, x, 1.46, fz + .02, 1.0, 1.16, .14);
    add('box', 0xffce70, x, 1.46, fz + .085, .82, .98, .05);
    add('box', cream, x, 1.46, fz + .115, .06, .98, .05);
    add('box', cream, x, 1.46, fz + .115, .82, .06, .05);
    add('box', trim, x, 2.08, fz + .1, 1.14, .12, .2);
    for (const sh of [-1, 1]) add('box', trim, x + sh * .53, 1.46, fz + .08, .15, 1.16, .14);
    add('box', 0x6ba35c, x, .92, fz + .22, 1.04, .22, .28);
    for (let k = -3; k <= 3; k++) {
      add('petal', k % 2 ? 0x5a9a62 : 0x86b43e, x + k * .13, 1.04, fz + .28, .11, .09, .12);
      add('petal', blooms[(k + 4 + s) % 4], x + k * .13, 1.13 + (k % 2) * .05, fz + .34, .09, .08, .09);
    }
  }
  if (awn !== null) {
    const aw = Math.min(w - .9, 2.9), edge = w / 2 - .42;
    const j0 = Math.ceil((-edge - dx) / .36), j1 = Math.floor((edge - dx) / .36);
    for (let j = j0; j <= j1; j++) {
      const x = dx + j * .36;
      if (Math.abs(x - dx) > aw + .04) continue;
      add('box', j % 2 ? stripe : awn, x, 2.28, fz + .38, .37, .085, .9, 0, .34);
      add('round', j % 2 ? stripe : awn, x, 2.04, fz + .82, .16, .18, .055);
    }
  }
}

function bench(k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  for (const s of [-.86, .86]) {
    for (const dz of [-.25, .25]) add('post', bronze, s, .34, dz, .054, .68, .054);
    add('box', bronze, s, .81, -.27, .09, .8, .09, 0, .12);
    add('box', bronze, s, .68, 0, .1, .07, .65);
    add('round', gold, s, .69, .29, .071);
  }
  for (let i = -1; i <= 1; i++) {
    add('box', 0xc07542, 0, .46, i * .204, 2.02, .09, .185);
    add('box', 0xb45d39, 0, .89 + i * .176, -.25 - i * .021, 2.02, .15, .08, 0, -.12);
  }
  add('contact', 0xffffff, 0, .015, 0, 3, 1.5, 1, 0, -tau / 4);
  place(0, 0);
}

function blossoms(add, x0, x1, z0, z1, y, count, s) {
  for (let i = 0; i < count; i++) {
    const fx = x0 + (x1 - x0) * rnd(), fz = z0 + (z1 - z0) * rnd();
    add('petal', i % 3 === 0 ? 0x5a9a62 : 0x86b43e, fx, y - .05 * s, fz, .17 * s, .11 * s, .16 * s);
    add('petal', blooms[i % 4], fx, y + .04 * s, fz, .12 * s, .095 * s, .12 * s);
    add('petal', 0xffd85a, fx, y + .105 * s, fz, .058 * s);
  }
}

function planter(k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  const greens = [0x6b9a58, 0x86b45c, 0xa3c366, 0xc6d778];
  add('box', 0xc47d5e, 0, .3, 0, 4.4, .56, 2.2);
  for (const s of [-1, 1]) { add('box', 0xe39775, 0, .62, s * 1.1, 4.56, .16, .2); add('box', 0xe39775, s * 2.2, .62, 0, .2, .16, 2.38); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('box', 0xb26a4f, sx * 2.12, .36, sz * 1.02, .24, .72, .24);
  add('box', 0x7c5a45, 0, .58, 0, 4.1, .08, 1.9);
  for (let i = 0; i < 8; i++) add('round', greens[i % 4], -1.75 + i * .5, .76 + (i % 2) * .08, (i % 3 - 1) * .45, .62, .46, .62);
  blossoms(add, -1.85, 1.85, -.75, .75, 1.02, 30, .95);
  add('contact', 0xffffff, 0, .015, 0, 5.2, 3, 1, 0, -tau / 4);
  place(0, 0);
}

function flowerbed(k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  const greens = [0x6b9a58, 0x86b45c, 0xa3c366, 0xc6d778, 0x7fae5b];
  add('box', 0xc47d5e, 0, .32, 0, 5.2, .6, 3.5);
  for (const s of [-1, 1]) { add('box', 0xe39775, 0, .66, s * 1.72, 5.38, .16, .22); add('box', 0xe39775, s * 2.58, .66, 0, .22, .16, 3.66); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('box', 0xb26a4f, sx * 2.5, .44, sz * 1.63, .26, .88, .26);
  add('box', 0x7c5a45, 0, .62, 0, 4.9, .08, 3.2);
  for (let i = 0; i < 14; i++) { const a = i * 2.3; add('round', greens[i % 5], Math.sin(a) * 1.9 + (i % 3 - 1) * .35, .88 + (i % 3) * .08, Math.cos(a * 1.7) * 1.05, .78, .56, .72); }
  blossoms(add, -2.3, 2.3, -1.45, 1.45, 1.17, 54, 1.15);
  for (let i = 0; i < 8; i++) {
    const fx = -2.3 + i * .66;
    add('round', 0x5a9a62, fx, 1.1, -1.62, .22, .18, .16);
    add('petal', blooms[i % 4], fx, .64 + .05 * Math.sin(i * 2), -1.78, .1, .09, .08);
  }
  add('contact', 0xffffff, 0, .015, 0, 6.2, 4.5, 1, 0, -tau / 4);
  place(0, 0);
}

function arch(k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  const rose = 0xd9786a, deep = 0xa8564f;
  for (const s of [-1, 1]) {
    add('box', deep, s * .85, .14, 0, .34, .28, .34);
    add('post', rose, s * .85, 1.45, 0, .095, 2.6, .095);
    add('post', deep, s * .85, .52, 0, .145, .14, .145);
    add('post', cream, s * .85, 2.52, 0, .16, .12, .16);
    add('spike', 0xc98a5a, s * .36, 2.16, 0, .24, .34, .24, Math.PI);
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      add('round', [0x63a05a, 0xff8fa0, 0xfff1c9, 0xffc94a][i % 4], s * .36 + .14 * Math.cos(a), 2.42 + .05 * Math.sin(i), .14 * Math.sin(a), .13, .11, .13);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.4;
      add('round', i % 2 ? 0x5a9a62 : 0x84b955, s * .85 + .11 * Math.sin(a), .65 + i * .42, .09 * Math.cos(a), .16, .15, .16);
      add('petal', blooms[i % 4], s * .85 + .16 * Math.sin(a + .8), .78 + i * .42, .12, .09, .08, .09);
    }
  }
  add('rim', rose, 0, 3.12, 0, .86, .86, .86);
  add('rim', cream, 0, 3.12, 0, .8, .8, .8);
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14;
    add('round', i % 3 === 0 ? 0x5a9a62 : blooms[i % 4], .86 * Math.cos(a), 3.12 + .86 * Math.sin(a), .07, .16, .15, .16);
  }
  add('post', bronze, 0, 3.86, 0, .03, .26, .03);
  add('box', gold, 0, 3.63, 0, .2, .26, .2);
  add('round', 0xffdf8a, 0, 3.63, .1, .1, .09, .06);
  add('spike', bronze, 0, 3.82, 0, .17, .14, .17);
  add('contact', 0xffffff, 0, .015, 0, 2.6, 1.4, 1, 0, -tau / 4);
  place(0, 0);
}

function noticeBoard(k, x, z, yaw, s = 1) {
  const {add, place} = k; place(x, z, yaw, s);
  const wood = 0xa5664e, honey = 0xd98c50;
  for (const s of [-1, 1]) {
    add('post', wood, s * 1.15, 1.35, 0, .085, 2.7, .085);
    add('post', honey, s * 1.15, .08, 0, .15, .16, .15);
    add('box', wood, s * 1.15, 2.7, 0, .22, .16, .22);
  }
  add('box', wood, 0, 1.72, .02, 2.9, 1.62, .16);
  add('box', 0xfff1cc, 0, 1.72, .11, 2.56, 1.3, .05);
  add('rim', honey, 0, 2.56, .06, .36, .36, .36);
  add('round', 0xc97358, 0, 2.56, .14, .14, .14, .08);
  const notes = [[-.85, 1.95, .32, .4, 0xbd8ff4], [-.25, 2.0, .38, .44, 0xfff7db], [.42, 1.94, .34, .38, 0xffb0c0], [.92, 2.0, .3, .36, 0xffe08a], [-.55, 1.45, .42, .34, 0xfff7db], [.25, 1.5, .46, .34, 0xbd8ff4], [.85, 1.48, .32, .36, 0xffb0c0]];
  notes.forEach(([nx, ny, nw, nh, col], i) => {
    add('box', col, nx, ny, .15, nw, nh, .03, (i % 3 - 1) * .08);
    add('box', 0x8a6a5a, nx, ny + .06, .175, nw * .55, .035, .02, (i % 3 - 1) * .08);
    add('box', 0x8a6a5a, nx, ny - .04, .175, nw * .42, .03, .02, (i % 3 - 1) * .08);
  });
  add('contact', 0xffffff, 0, .02, 0, 3.6, 1.6, 1, 0, -tau / 4);
  place(0, 0);
}

function tree(k, x, z, s, pink, yaw) {
  const {add, place} = k; place(x, z, yaw);
  const trunk = 0x834937;
  const pal = pink ? [0xad5375, 0xd66b84, 0xf494a4, 0xffbac0, 0xffdad0] : [0x377569, 0x509452, 0x81b943, 0xb7d954, 0xe4ef86];
  add('post', trunk, 0, .55 * s, 0, .38 * s, 1.1 * s, .38 * s);
  add('post', trunk, 0, 1.35 * s, 0, .28 * s, 1.0 * s, .28 * s);
  for (let i = 0; i < 4; i++) { const a = i * tau / 4 + .4; add('round', trunk, .3 * s * Math.sin(a), .12 * s, .3 * s * Math.cos(a), .26 * s, .18 * s, .3 * s); }
  const lobes = [[0, 3.1, 0, 2.0], [-1.4, 2.75, .5, 1.5], [1.35, 2.8, -.35, 1.45], [-.5, 3.85, .55, 1.4], [.85, 3.95, .2, 1.35], [.1, 4.6, -.3, 1.25], [-1.1, 3.55, -.85, 1.25], [1.1, 3.4, .9, 1.2], [0, 3.2, 1.15, 1.35]];
  lobes.forEach(([lx, ly, lz, lr], i) => {
    const col = i === 6 || i === 7 ? pal[0] : i === 0 || i === 3 ? pal[2] : i === 8 ? pal[3] : pal[1];
    add('round', col, lx * s, ly * s, lz * s, lr * s, lr * .86 * s, lr * s);
  });
  for (let i = 0; i < 7; i++) { const a = i * 2.3; add('round', pal[4], Math.sin(a) * 1.5 * s, 4.1 * s + (i % 3) * .35 * s, Math.cos(a) * 1.1 * s, .55 * s, .42 * s, .55 * s); }
  for (let i = 0; i < 10; i++) { const a = i * 2.1 + .5; add('petal', i % 3 ? pal[3] : pal[4], Math.sin(a) * 1.75 * s, (3.0 + ((i * 7) % 10) * .18) * s, Math.cos(a) * 1.5 * s, .32 * s, .22 * s, .3 * s); }
  add('contact', 0xffffff, 0, .02, 0, 5.4 * s, 4.8 * s, 1, 0, -tau / 4);
  place(0, 0);
}

function bush(k, x, z, s, pink, yaw) {
  const {add, place} = k; place(x, z, yaw);
  const pal = pink ? [0x9d5a78, 0xc9778e, 0xf0a3b3, 0xffd3d8] : [0x4f8d55, 0x72ab4f, 0x9cc95a, 0xc7dc6e];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? .62 * s : .3 * s; add('round', pal[i % 3], Math.sin(a) * d, .34 * s + (i % 2) * .12 * s, Math.cos(a) * d * .7, .55 * s, .44 * s, .52 * s); }
  for (let i = 0; i < 10; i++) { const a = i * 1.9; add('petal', i % 3 ? (pink ? 0xffe27a : 0xff8fa0) : 0xfff7db, Math.sin(a) * .78 * s, (.62 + (i % 4) * .1) * s, Math.cos(a) * .55 * s, .11 * s, .09 * s, .11 * s); }
  add('contact', 0xffffff, 0, .015, 0, 2 * s, 1.6 * s, 1, 0, -tau / 4);
  place(0, 0);
}

function busStop(k, x, z) {
  const {add, place} = k; place(x, z, 0);
  add('post', bronze, 0, .12, 0, .24, .24, .24);
  add('post', timber, 0, 1.45, 0, .075, 2.75, .075);
  add('post', gold, 0, 2.78, 0, .11, .14, .11);
  add('round', cream, 0, 2.28, .1, .54, .54, .07);
  add('rim', timber, 0, 2.28, .12, .54, .54, .54);
  add('box', gold, 0, 2.28, .19, .62, .3, .05);
  add('box', 0x66ccd6, -.16, 2.33, .22, .2, .12, .03);
  add('box', 0x66ccd6, .14, 2.33, .22, .2, .12, .03);
  add('round', 0x54323a, -.19, 2.12, .2, .09, .09, .05);
  add('round', 0x54323a, .19, 2.12, .2, .09, .09, .05);
  add('box', 0xfff1cc, 0, 1.02, .1, .42, .56, .07);
  add('contact', 0xffffff, 0, .02, 0, 1.5, 1.1, 1, 0, -tau / 4);
  place(0, 0);
}

// Compact fully 3D villagers, one shared material/geometry pool.
const geo = {ball: new T.SphereGeometry(1, 14, 10), cyl: new T.CylinderGeometry(1, 1, 1, 12), box: new T.BoxGeometry(1, 1, 1)};
const matCache = new Map();
const vmat = color => { if (!matCache.has(color)) matCache.set(color, new T.MeshLambertMaterial({color})); return matCache.get(color); };
const shadowMat = new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false});
function piece(parent, g, color, x, y, z, sx, sy = sx, sz = sx, rz = 0, rx = 0) {
  const m = new T.Mesh(g, vmat(color));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, 0, rz);
  parent.add(m); return m;
}
const LOOKS = {
  buster: {skin: 0xf0b48f, hair: 0x9a9aa2, shirt: 0x9cc3e6, vest: 0x38587e, pants: 0x3f4a63, shoes: 0x3a2e2c, hat: 'captain', hatColor: 0x38587e, stache: true, s: 1.02},
  flora: {skin: 0xf3bd98, hair: 0xb8563e, shirt: 0x8fc07a, dress: 0x5f9a6b, apron: 0xfff1d6, sleeve: 0x8fc07a, pants: 0x6b8f5a, long: true, hat: 'straw', s: .98},
  sammy: {skin: 0xf6c3a0, hair: 0x8a5a3c, shirt: 0xffc94a, pants: 0x4b8fa8, shoes: 0xfff4e2, hat: 'kid', hatColor: 0xe85a4f, s: .8},
  gus: {skin: 0xeab08d, hair: 0x8d8a86, shirt: 0x6f9bc7, vest: 0x4f7ea8, pants: 0x77715e, shoes: 0x4b3a34, hat: 'post', hatColor: 0x4f7ea8, stache: true, bag: true, s: 1.0},
};
function villager(look) {
  const g = new T.Group();
  for (const k of [-1, 1]) {
    piece(g, geo.cyl, look.pants, k * .14, .28, 0, .1, .46, .1);
    piece(g, geo.ball, look.shoes || 0x5b3a30, k * .14, .075, .05, .125, .085, .17);
  }
  if (look.dress) piece(g, geo.cyl, look.dress, 0, .58, 0, .34, .62, .3);
  piece(g, geo.ball, look.shirt, 0, .74, 0, .3, .36, .25);
  if (look.vest) piece(g, geo.ball, look.vest, 0, .72, .01, .315, .33, .265);
  if (look.apron) { piece(g, geo.box, look.apron, 0, .6, .22, .36, .52, .06); piece(g, geo.box, look.apron, 0, .86, .2, .22, .16, .06); }
  for (const k of [-1, 1]) {
    piece(g, geo.cyl, look.sleeve || look.shirt, k * .33, .79, 0, .075, .44, .075, -k * .42);
    piece(g, geo.ball, look.skin, k * .42, .59, .03, .085, .085, .085);
  }
  piece(g, geo.cyl, look.skin, 0, 1.03, 0, .11, .2, .11);
  piece(g, geo.ball, look.skin, 0, 1.25, 0, .275, .27, .27);
  piece(g, geo.ball, look.hair, 0, 1.36, -.04, .29, .2, .29);
  if (look.long) piece(g, geo.ball, look.hair, 0, 1.17, -.2, .25, .3, .17);
  for (const k of [-1, 1]) {
    piece(g, geo.ball, 0x3a2a2c, k * .1, 1.27, .24, .036, .045, .03);
    piece(g, geo.ball, 0xf79a94, k * .16, 1.18, .2, .045, .032, .03);
  }
  if (look.stache) piece(g, geo.ball, look.hair, 0, 1.15, .25, .15, .04, .05);
  if (look.hat === 'captain') {
    piece(g, geo.cyl, look.hatColor, 0, 1.5, 0, .29, .13, .29);
    piece(g, geo.box, 0x2f3548, 0, 1.45, .24, .44, .045, .24);
    piece(g, geo.ball, gold, 0, 1.53, .27, .055, .05, .03);
  } else if (look.hat === 'straw') {
    piece(g, geo.cyl, 0xecd08c, 0, 1.5, 0, .46, .055, .46);
    piece(g, geo.cyl, 0xecd08c, 0, 1.59, 0, .22, .18, .22);
    piece(g, geo.cyl, 0xd9786a, 0, 1.54, 0, .228, .055, .228);
    piece(g, geo.ball, 0xff8fa0, .21, 1.56, .15, .07, .06, .07);
  } else if (look.hat === 'post') {
    piece(g, geo.cyl, look.hatColor, 0, 1.51, 0, .285, .14, .285);
    piece(g, geo.box, look.hatColor, 0, 1.465, .22, .36, .04, .22);
    piece(g, geo.ball, gold, 0, 1.54, .27, .05, .05, .03);
  } else if (look.hat === 'kid') {
    piece(g, geo.cyl, look.hatColor, 0, 1.5, 0, .29, .13, .29);
    piece(g, geo.box, look.hatColor, 0, 1.455, -.22, .34, .04, .22);
    piece(g, geo.ball, gold, 0, 1.5, .29, .05, .05, .03);
  }
  if (look.bag) {
    piece(g, geo.box, 0x9d5a44, .42, .62, .03, .3, .3, .13, -.08);
    piece(g, geo.box, 0x7a4434, 0, .86, .24, .07, .72, .05, .72);
    piece(g, geo.box, 0xfff1cc, -.43, .58, .16, .26, .18, .04);
  }
  const sh = new T.Mesh(new T.PlaneGeometry(1, 1), shadowMat);
  sh.rotation.x = -tau / 4; sh.position.y = .018; sh.scale.setScalar(1.55); g.add(sh);
  g.scale.setScalar(look.s);
  return g;
}

export function storyWorld(scene, kit, area) {
  const props = area.props || [], blockers = area.blockers || [], npcs = area.npcs || [];
  const triggers = area.triggers || [];
  const add = kit.add, place = kit.place;

  scene.add(makeGround());
  const far = new T.Mesh(new T.PlaneGeometry(260, 210), new T.MeshLambertMaterial({color: 0xbfcb82}));
  far.rotation.x = -tau / 4; far.position.y = -.06; scene.add(far);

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
    else if (id.startsWith('planter')) { planter(kit, w.x, w.z, yaw, clamp((fb?.w ?? 4.4) / 4.45, .82, 1.16)); beds.push(w); }
    else if (id === 'flowerbed-east') { flowerbed(kit, w.x, w.z, -.165, clamp((fb?.w ?? 5.2) / 5.2, .82, 1.15)); beds.push(w); }
    else if (id.startsWith('arch')) { arch(kit, w.x, w.z, yaw, clamp(span / 3.2, .95, 1.38)); arches.push(w); }
    else if (id === 'notice-board') noticeBoard(kit, w.x, w.z, yaw, clamp(span / 3.5, 1, 1.28));
    else if (id.startsWith('tree')) tree(kit, w.x, w.z, id === 'tree-west' ? 1.12 : 1.02, id === 'tree-southeast', yaw);
    else if (id.startsWith('bush')) bush(kit, w.x, w.z, clamp(span / 2.65, .62, 1.65), id === 'bush-southeast', yaw);
  }

  // Building blockers become storybook shops and cottages. The row fronts are
  // matched to their real door triggers (market, parlor, cafe, arcade), so the
  // door offset and sign follow the authored trigger x coordinate.
  const looks = {
    market: {wall: 0xffe5b4, roof: 0xc45145, band: 0xf5d9a6, awn: 0xf4a261, stripe: 0xfff1cc, h: 2.85, label: 'Market'},
    parlor: {wall: 0xfdeacb, roof: 0x477e92, band: 0xbfe3ee, awn: 0x7fb7df, stripe: 0xfff7e6, h: 2.75, label: 'Parlor'},
    cafe: {wall: 0xffeac2, roof: 0xb85c4a, band: 0xf3c98a, awn: 0xf6c445, stripe: 0xfff5dc, h: 2.9, label: 'Cafe'},
    arcade: {wall: 0xf2e4ff, roof: 0x5b6fa8, band: 0xc7b7f0, awn: 0x7d8fd6, stripe: 0xfff4ff, h: 2.95, label: 'Arcade'},
  };
  const boxes = blockers.map(poly => ({
    minX: Math.min(...poly.map(q => q[0])), maxX: Math.max(...poly.map(q => q[0])),
    minY: Math.min(...poly.map(q => q[1])), maxY: Math.max(...poly.map(q => q[1])),
  }));
  const doors = triggers.filter(t => t.polygon && !t.kind).map(t => {
    const xs = t.polygon.map(q => q[0]), ys = t.polygon.map(q => q[1]);
    return {id: t.id, area: t.target?.area, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), cx: (Math.min(...xs) + Math.max(...xs)) / 2};
  });
  const row = boxes.filter(b => b.maxY <= 520 && b.maxX <= 1600 && b.maxY - b.minY < 400).sort((a, b) => (a.minX + a.maxX) - (b.minX + b.maxX));
  row.forEach(b => {
    const cx = (b.minX + b.maxX) / 2;
    // Match the shop front to the nearest authored door trigger for this block.
    const near = doors.filter(t => looks[t.area] && t.cx >= b.minX - 45 && t.cx <= b.maxX + 45)
      .sort((a, c) => Math.abs(a.cx - cx) + Math.abs(a.maxY - b.maxY) * .5 - (Math.abs(c.cx - cx) + Math.abs(c.maxY - b.maxY) * .5))[0];
    const L = near ? looks[near.area] : looks.market;
    const w = clamp((b.maxX - b.minX) / PLAZA_SCALE, 4.6, 8.4), d = clamp((b.maxY - b.minY) / PLAZA_SCALE, 4, 5.6);
    const frontZ = (b.maxY - PLAZA_CENTER.y) / PLAZA_SCALE, wx = (cx - PLAZA_CENTER.x) / PLAZA_SCALE, wz = frontZ - d / 2;
    const door = clamp((near ? near.cx : cx) - cx, -(w / 2 - 1.25) * PLAZA_SCALE, (w / 2 - 1.25) * PLAZA_SCALE) / PLAZA_SCALE;
    const signW = Math.min(w - 1.4, 2.78);
    const signX = clamp(wx + door, wx - (w / 2 - .35 - signW / 2), wx + (w / 2 - .35 - signW / 2));
    place(wx, wz, 0);
    shop(add, {...L, w, d, door, doorColor: 0x9d5a44});
    place(0, 0);
    sign(scene, L.label, signX, L.h + .14, frontZ + .5, 0, signW, .86);
  });
  for (const b of boxes) {
    if (b.maxY > 540 && b.minX < 500) {
      const w = 7.4, d = 4.8, h = 3.3, wx = (290 - PLAZA_CENTER.x) / PLAZA_SCALE, frontZ = (560 - PLAZA_CENTER.y) / PLAZA_SCALE, wz = frontZ - d / 2;
      const trig = doors.find(t => t.cx >= b.minX && t.cx <= b.maxX && t.maxY >= 520 && t.maxY <= 590);
      const door = clamp((Math.max(trig ? trig.cx : 360, 360) - 290) / PLAZA_SCALE, -(w / 2 - 1.7), w / 2 - 1.7);
      place(wx, wz, 0);
      shop(add, {wall: 0xf6d5d8, roof: 0xc97358, band: 0xf3b49a, awn: 0xf4a261, stripe: 0xfff1cc, h, w, d, door});
      place(0, 0);
      sign(scene, 'Home', wx, h + .18, frontZ + .5, 0, 2.4, .78);
    } else if (row.includes(b)) continue;
    else if (b.minY > 900) {
      const w = clamp((b.maxX - b.minX) / PLAZA_SCALE, 3.2, 4.6), d = clamp((b.maxY - b.minY) / PLAZA_SCALE, 1.7, 2.6);
      const wx = ((b.minX + b.maxX) / 2 - PLAZA_CENTER.x) / PLAZA_SCALE, wz = ((b.minY + b.maxY) / 2 - PLAZA_CENTER.y) / PLAZA_SCALE;
      const yaw = Math.atan2(-wx, -wz);
      place(wx, wz, yaw);
      shop(add, {wall: 0xffedc6, roof: 0x61896c, band: 0xd6e3b0, awn: 0xf4a261, stripe: 0xfff1cc, h: 2.2, w, d, door: 0});
      place(0, 0);
      sign(scene, 'Post', wx + Math.sin(yaw) * (d / 2 + .5), 3.05, wz + Math.cos(yaw) * (d / 2 + .5), yaw, 2.2, .72);
    } else if (b.maxX - b.minX < 130) {
      const w = clamp((b.maxX - b.minX) / PLAZA_SCALE, 2.2, 3.2), d = clamp((b.maxY - b.minY) / PLAZA_SCALE, 3, 4.4);
      const wx = ((b.minX + b.maxX) / 2 - PLAZA_CENTER.x) / PLAZA_SCALE, frontZ = (b.maxY - PLAZA_CENTER.y) / PLAZA_SCALE;
      place(wx, frontZ - d / 2, 0);
      shop(add, {wall: 0xffefd0, roof: 0xaf566c, band: 0xf6c1b0, awn: 0xf4a261, stripe: 0xfff1cc, h: 2.35, w, d, door: 0});
      place(0, 0);
    }
  }

  // Bus stop is a signpost at its real NPC point.
  const bus = npcs.find(n => n.id === 'bus-stop');
  const bp = bus ? toWorld(bus.point.x, bus.point.y) : toWorld(878, 945);
  busStop(kit, bp.x, bp.z);
  sign(scene, 'Bus Stop', bp.x, 1.5, bp.z + .13, 0, 1.5, .47);

  // Backdrop vista: tree line behind the shops, far hills, framing ring.
  for (let i = 0; i < 14; i++) tree(kit, (40 + i * 130 - 885) / PLAZA_SCALE, (38 + (i % 2) * 12 - 627) / PLAZA_SCALE, 1.42 + (i % 3) * .14, i % 5 === 2, i * 1.3);
  for (let i = 0; i < 26; i++) {
    if (i % 5 === 4) continue;
    const a = i * tau / 26 + .12, r = 25 + (i % 3) * 2.2;
    tree(kit, Math.sin(a) * r, Math.cos(a) * r, 1.15 + (i % 3) * .2, i % 7 === 3, a);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14 + .22, r = 38 + (i % 3) * 5;
    add('round', i % 2 ? 0x8fbf9a : 0xa9cc8c, Math.sin(a) * r, -2.6, Math.cos(a) * r, 15 + (i % 3) * 4, 7 + (i % 4) * 2, 13 + (i % 2) * 3);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16 + .1, r = 21.5 + (i % 2) * 1.6;
    if (Math.abs(Math.sin(a)) < .4 && i % 2 === 0) continue;
    bush(kit, Math.sin(a) * r, Math.cos(a) * r, 1.0 + (i % 3) * .25, i % 6 === 2, a);
  }
  place(0, 0);

  // Bunting between the four plaza arches.
  const colors = [0xff7890, 0xfff7db, 0xffb635, 0xbd8ff4, 0x7fd4bd, 0xffa07a];
  const flags = [], rope = [];
  if (arches.length >= 3) {
    const ring = [...arches].sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      const drop = .32 + len * .045, ry = Math.atan2(-dz, dx), top = 3.82;
      const at = u => [a.x + dx * u, top - drop * Math.sin(u * Math.PI), a.z + dz * u];
      for (let k = 0; k < 13; k++) { const [x, y, z] = at((k + .5) / 13); flags.push({x, y: y - .02, z, ry, k, i}); }
      for (let k = 0; k < 16; k++) rope.push(...at(k / 16), ...at((k + 1) / 16));
    }
  }
  let flagMesh = null;
  if (flags.length) {
    const fg = new T.BufferGeometry();
    fg.setAttribute('position', new T.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.44, 0], 3));
    fg.computeVertexNormals();
    flagMesh = new T.InstancedMesh(fg, new T.MeshLambertMaterial({side: T.DoubleSide}), flags.length);
    flagMesh.frustumCulled = false;
    flags.forEach((f, idx) => flagMesh.setColorAt(idx, new T.Color(colors[(f.k + f.i * 2) % colors.length])));
    if (flagMesh.instanceColor) flagMesh.instanceColor.needsUpdate = true;
    flagMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(flagMesh);
  }
  if (rope.length) {
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rope, 3));
    scene.add(new T.LineSegments(rg, new T.LineBasicMaterial({color: 0x874938, transparent: true, opacity: .8})));
  }

  // Butterflies hover over the flower beds.
  const bGeo = new T.BufferGeometry();
  bGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.6, .5, .05, -.5, -.3, 0, 0, 0, 0, .5, -.3, 0, .6, .5, .05], 3));
  bGeo.computeVertexNormals();
  const bMesh = new T.InstancedMesh(bGeo, new T.MeshBasicMaterial({side: T.DoubleSide}), 10);
  bMesh.frustumCulled = false; bMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const bCols = [0xff9db8, 0x9fd8f0, 0xffe07a, 0xc7a6f2, 0xffffff];
  for (let i = 0; i < 10; i++) bMesh.setColorAt(i, new T.Color(bCols[i % bCols.length]));
  if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
  scene.add(bMesh);

  // Villagers turn and shuffle to wherever the real core puts them.
  const npcGroups = new Map();
  for (const npc of npcs) {
    const look = LOOKS[npc.id]; if (!look) continue;
    const g = villager(look), w = toWorld(npc.point.x, npc.point.y), yaw = FACING_YAW[npc.facing] ?? 0;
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
  const leafMats = [false, true].map(pink => new T.SpriteMaterial({map: foliage(pink), alphaTest: .5, transparent: false}));
  const crown = (wx, wz, y, size, pink) => {
    const sp = new T.Sprite(leafMats[Number(pink)]);
    sp.position.set(wx, y, wz); sp.scale.setScalar(size); sp.renderOrder = 1; scene.add(sp);
  };
  for (let i = 0; i < 30; i++) { const w = toWorld(90 + i * 55, 65 + rnd() * 90); crown(w.x, w.z, 5.4 + rnd() * 2.4, 4.1 + rnd() * 2, i % 3 === 0); }
  for (let i = 0; i < 19; i++) {
    const y = 250 + i * 46;
    const a = toWorld(55 + rnd() * 46, y), b = toWorld(1680 + rnd() * 46, y);
    crown(a.x, a.z, 2.9 + rnd() * 3.2, 3.2 + rnd() * 1.5, i % 4 === 0);
    crown(b.x, b.z, 2.9 + rnd() * 3.2, 3.2 + rnd() * 1.5, i % 3 === 1);
  }
  for (let i = 0; i < 22; i++) { const w = toWorld(180 + i * 68, 1090 + rnd() * 45); crown(w.x, w.z, 1.9 + rnd() * 1.5, 2.6 + rnd() * 1.5, i % 3 === 0); }
  for (const [px, py] of [[165, 870], [1578, 466], [1612, 862]]) for (let j = 0; j < 7; j++) {
    const a = j * 2.4, w = toWorld(px + Math.sin(a) * 54, py + Math.cos(a) * 42);
    crown(w.x, w.z, 4.5 + j * .58, 4.1 + rnd() * 1.4, j % 2 === 0);
  }
  // Flat fallen petals stay low and unobtrusive; flowering stems belong in the
  // authored planters/beds rather than sprouting through open walk lanes.
  const blooms = [0xff8da5, 0xfff4cc, 0xffcf5c, 0xc3a1ee, 0xffb37a, 0xffffff];
  for (let i = 0; i < 105; i++) {
    const x = (rnd() * 2 - 1) * 18.6, z = (rnd() * 2 - 1) * 10.1;
    if (Math.hypot(x, z) < 2.8) continue;
    add('petal', i % 3 ? 0xffb8c7 : 0xfff3d5, x, .045, z, .14, .024, .075, 0, 0, rnd() * tau);
  }
  const buntingColors = [0xf7a3b5, 0xffda79, 0x9ed8cb, 0xa9c9ee, 0xd5b3eb];
  const lamps = [[-16.8, 7.1], [-9.4, 9.4], [9.4, 9.4], [16.8, 7.1], [18.3, -1.2], [-18.3, -1.2]]
    .map(([x, z]) => decorSpot(area, x, z, .55));
  for (const {x, z} of lamps) {
    add('post', 0x485062, x, 1.5, z, .085, 3.0, .085);
    add('round', 0xffe3a1, x, 3.18, z, .25, .31, .25);
    add('rim', 0xffd170, x, 3.18, z, .25, .25, .25);
    add('spike', 0x485062, x, 3.5, z, .2, .28, .2);
    add('round', 0xffdf8e, x, 3.8, z, .07);
    add('contact', 0xffffff, x, .03, z, 3.4, 2.6, 1, 0, -tau / 4);
  }
  for (let s = 0; s < 3; s++) {
    const {x: ax, z: az} = lamps[s], {x: bx, z: bz} = lamps[s + 1];
    for (let k = 0; k < 17; k++) {
      const u = (k + .5) / 17, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      const y = 3.32 - .78 * Math.sin(u * Math.PI);
      add('flag', buntingColors[k % 5], x, y - .24, z, .27, .48, .04, Math.PI);
      add('box', 0x8f6750, x, y, z, .28, .025, .025, Math.atan2(bx - ax, bz - az));
    }
  }
  // Midground blossom trees, flowering shrubs and bunting bring the playtest
  // plaza's lushness into the real street view without blocking real exits.
  const lushTrees = [[-15.4, -4.9, true, 1.16], [-15.0, 1.5, false, 1.04], [-8.5, -6.15, true, 1.1],
    [-2.2, -6.35, false, 1.04], [3.5, -6.25, true, 1.02], [10.3, -6.45, true, 1.12],
    [15.7, -2.6, false, 1.04], [-5.7, 7.5, true, 1.08], [5.7, 7.9, false, 1.02]]
    .map(([x, z, pink, size]) => ({...decorSpot(area, x, z, 1.05), pink, size}));
  for (const {x, z, pink, size} of lushTrees) {
    add('post', 0x8e5b43, x, 1.45, z, .17, 2.9, .17);
    add('post', 0x8e5b43, x + .28, 1.55, z, .09, 2.2, .09, -.32);
    crown(x, z, 3.35, 2.7 * size, pink);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4 + .3, r = .82 * size;
      crown(x + Math.sin(a) * r, z + Math.cos(a) * r * .8, 2.95 + (j % 3) * .34, (1.85 + (j % 3) * .2) * size, pink && j % 3 !== 2);
    }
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
      n.g.position.y = .01 + Math.abs(Math.sin(t * (3 + n.step * 7) + n.phase)) * (.02 + n.step * .05);
    }
    if (flagMesh) {
      flags.forEach((f, idx) => {
        dummy.position.set(f.x + .03 * Math.sin(t * 1.7 + f.k * .7 + f.i), f.y + .02 * Math.sin(t * 2.2 + f.k * .5), f.z);
        dummy.rotation.set(0, f.ry, .16 * Math.sin(t * 2.1 + f.k * .8 + f.i));
        dummy.scale.set(1, 1, 1); dummy.updateMatrix(); flagMesh.setMatrixAt(idx, dummy.matrix);
      });
      flagMesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < 10; i++) {
      const c = beds.length ? beds[i % beds.length] : {x: 0, z: 0}, a = t * .5 + i * 1.7, r = 1.15 + .55 * Math.sin(t * .6 + i);
      dummy.position.set(c.x + Math.cos(a) * r, .78 + .32 * Math.sin(t * 1.7 + i * 2), c.z + Math.sin(a) * r * .7);
      const flap = .35 + .65 * Math.abs(Math.sin(t * 13 + i));
      dummy.scale.set(.24 * flap + .05, .24, .24);
      dummy.rotation.set(.3 * Math.sin(t * 8 + i), -a, .45 * Math.sin(t * 13 + i));
      dummy.updateMatrix(); bMesh.setMatrixAt(i, dummy.matrix);
    }
    bMesh.instanceMatrix.needsUpdate = true;
  }
  return {update, setNpc, hideNpcs};
}
