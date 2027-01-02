// Where the first chapter ends: the school's supply cellar and the Old Mill
// (yard, gearhouse, bell loft). Laid out from the 2D paintings in
// public/assets/areas. Every prop is one clay pressing or one drawing; whatever
// is solid stands outside the walkable floor of the area.
import * as T from 'three';
import {bellClay} from './contraptions.js';
import {mark} from './marks.js';
import {part, stand as pose, tube} from './clay.js';
import {caseArt, letter, lightSpill, random, sheet, strungArt} from './drawn.js';
import {plate, sewOn, words} from '../wool/furnish.js';
import {paintedBush, paintedTree} from './foliage.js';
import {FLOOR_THEMES, at, buildRoom, flowerPatch, placeNpcs} from './scene-kit.js';

export const MILL_SCENES = new Set(['school-basement', 'mill-yard', 'mill-gearhouse', 'mill-loft']);
const tau = Math.PI * 2, PEN = '#7a4a40', UP = [Math.PI / 2, 0, 0];
const OAK = '#bd8a5b', PALE = '#d9b07e', DARK = '#8a5d45', IRON = '#7d868f', BRASS = '#e9b64f', SACK = '#dcc496', FLOUR = '#fbf4e4', FIZZ = '#b083dc';

// ---------------------------------------------------------------------------
// Drawing: metres in, one picture out.
// ---------------------------------------------------------------------------
function brush(g, seed) {
  const r = random(seed); g.lineCap = g.lineJoin = 'round';
  const b = {r, g,
    wash(x, y, q, color, alpha, flat = 1) { g.save(); g.translate(x, y); g.scale(1, flat); const f = g.createRadialGradient(0, 0, q * .1, 0, 0, q); f.addColorStop(0, color); f.addColorStop(.6, `${color}b0`); f.addColorStop(1, `${color}00`); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); },
    line(x1, y1, x2, y2, width = .016, alpha = .6, color = PEN) { const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / .35)); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x1, y1); for (let i = 1; i <= n; i++) g.lineTo(x1 + (x2 - x1) * i / n + (r() - .5) * .022, y1 + (y2 - y1) * i / n + (r() - .5) * .022); g.stroke(); g.globalAlpha = 1; },
    shape(path, color, width = .018, alpha = .75) { g.globalAlpha = 1; g.beginPath(); path(g); g.fillStyle = color; g.fill(); if (width) { g.globalAlpha = alpha; g.strokeStyle = PEN; g.lineWidth = width; g.stroke(); g.globalAlpha = 1; } },
    // A board: its own tone, light down one edge, grain and a knot or two.
    board(x, y, w, h, color, {pen = .016} = {}) {
      const j = () => (r() - .5) * .02, along = w > h, long = Math.max(w, h), across = Math.min(w, h);
      b.shape(() => { g.moveTo(x + j(), y + j()); g.lineTo(x + w + j(), y + j()); g.lineTo(x + w + j(), y + h + j()); g.lineTo(x + j(), y + h + j()); g.closePath(); }, color, 0);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      for (let i = 0; i < 2 + long * 1.3; i++) b.wash(x + r() * w, y + r() * h, across * (.5 + r() * .7), r() < .5 ? '#fff0cf' : '#8d5a6a', .16, along ? .5 : 1.6);
      for (let i = 0; i < 1 + long * .8; i++) { const u = r() * long * .8, v = across * (.2 + .6 * r()), len = .25 + r() * .8; if (along) b.line(x + u, y + v, x + u + len, y + v + (r() - .5) * .03, .01, .3); else b.line(x + v, y + u, x + v + (r() - .5) * .03, y + u + len, .01, .3); }
      if (r() < .35 && across > .16) { const u = long * (.15 + .7 * r()), kx = along ? x + u : x + w / 2, ky = along ? y + h / 2 : y + u; g.globalAlpha = .45; g.strokeStyle = PEN; g.lineWidth = .01; for (const q of [.02, .045]) { g.beginPath(); g.ellipse(kx, ky, along ? q * 1.6 : q, along ? q : q * 1.6, 0, 0, tau); g.stroke(); } }
      g.restore(); g.globalAlpha = 1;
      if (pen) { b.line(x, y, x + w, y, pen, .5); b.line(x + w, y, x + w, y + h, pen * 1.25, .62); b.line(x, y + h, x + w, y + h, pen * 1.25, .62); b.line(x, y, x, y + h, pen, .5); }
    },
    text(s, x, y, room, size, color = PEN) { letter(g, s, x, y, room, size, color); },
  };
  return b;
}
const pictures = new Map();
function picture(name, w, h, draw, {density = 130, seed = 3} = {}) {
  if (!pictures.has(name)) { const P = Math.min(density, 4096 / Math.max(w, h)); pictures.set(name, sheet(Math.round(w * P), Math.round(h * P), g => { g.scale(P, P); draw(brush(g, seed), g, w, h); })); }
  return pictures.get(name);
}
// A standing picture, foot at the origin, facing +z.
function hang(parent, name, w, h, draw, {x = 0, y = 0, z = 0, yaw = 0, glow = 0, density, seed} = {}) {
  const map = picture(name, w, h, draw, {density, seed}), material = new T.MeshLambertMaterial({map, alphaTest: .5});
  if (glow) { material.emissive.set('#ffffff'); material.emissiveMap = map; material.emissiveIntensity = glow; }
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h, Math.max(1, Math.ceil(w * 2)), Math.max(1, Math.ceil(h * 2))).translate(0, h / 2, 0), material);
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.receiveShadow = true; mesh.name = name; parent.add(mesh); return mesh;
}
// A picture painted on the floor; its edges may be soft.
function lay(parent, name, w, d, draw, {y = .035, density = 110, seed, soft = false} = {}) {
  const map = picture(name, w, d, draw, {density, seed});
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d, Math.ceil(w), Math.ceil(d)).rotateX(-Math.PI / 2), new T.MeshLambertMaterial(soft ? {map, transparent: true, depthWrite: false} : {map, alphaTest: .4}));
  mesh.position.y = y; mesh.receiveShadow = true; mesh.name = name; parent.add(mesh); return mesh;
}

// Each wall gets one painting of its own, hung clear of the plain wall behind it.
function clad(scene, base, name, draw, beyond, height = 5.6) {
  base.northEdges.forEach(({a, b, len, cuts}, n) => {
    const dx = b.x - a.x, dz = b.z - a.z; let nx = dz / len, nz = -dx / len;
    if (((a.x + b.x) / 2 - base.bounds.cx) * nx + ((a.z + b.z) / 2 - base.bounds.cz) * nz < 0) { nx = -nx; nz = -nz; }
    const yaw = Math.atan2(-nx, -nz), flip = dx * Math.cos(yaw) - dz * Math.sin(yaw) < 0, p = flip ? b : a;
    const holes = cuts.map(([lo, hi]) => flip ? [len - hi, len - lo] : [lo, hi]);
    const w = hang(scene, `${name}${n}`, len, height, (br, g, W, H) => {
      draw(br, g, W, H, holes); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fillStyle = '#000'; for (const [lo, hi] of holes) g.fillRect(lo, H - 2.55, hi - lo, 2.6); g.globalCompositeOperation = 'source-over';
    }, {seed: n * 7 + 5, density: 120});
    w.geometry.translate(len / 2, 0, 0); w.position.set(p.x - nx * .035, 0, p.z - nz * .035); w.rotation.y = yaw;
    for (const [lo, hi] of cuts) { const c = (lo + hi) / 2; hang(scene, `${name}-beyond`, hi - lo + .7, 2.75, beyond, {x: a.x + dx / len * c + nx * .34, z: a.z + dz / len * c + nz * .34, yaw, glow: .3, density: 180}); }
  });
}
const flight = (b, W, H) => {
  const {g, r} = b, n = 6, edge = i => [W * (.05 + .25 * (1 - .82 ** i) / (1 - .82 ** n)), H * (.96 - .62 * (1 - .82 ** i) / (1 - .82 ** n))];
  for (let i = 0; i < n; i++) { const [x, y0] = edge(i), [x1, y1] = edge(i + 1), top = y1 + (y0 - y1) * .36;
    b.shape(() => g.rect(x, top, W - x * 2, y0 - top), ['#514c66', '#5a5269', '#685a69', '#7b6766', '#947760', '#ad8b62'][i], .018); b.shape(() => { g.moveTo(x, top); g.lineTo(x1, y1); g.lineTo(W - x1, y1); g.lineTo(W - x, top); g.closePath(); }, ['#a3a0b0', '#b0abb2', '#c2b7b0', '#d6c5ac', '#ead4a4', '#fbe3a6'][i], .018); for (let k = 0; k < 3; k++) b.wash(x + r() * (W - x * 2), y0 - .04, .12, '#35304c', .3, .4); }
};
// Cellar steps climb to a lit hall; the loft's go down into lamplight; the mill gives on its yard.
const stairsUp = (b, g, W, H) => { const {r} = b; g.fillStyle = '#55506a'; g.fillRect(0, 0, W, H); for (let row = 0; row * .27 < H; row++) for (let x = -(row % 2) * .24; x < W; x += .48) b.shape(() => g.roundRect(x + .015, row * .27 + .012, .45, .245, .04), ['#6d6880', '#635e77', '#777189'][Math.floor(r() * 3)], .014, .5);
  b.shape(() => { g.moveTo(W * .33, H * .36); g.lineTo(W * .33, H * .15); g.quadraticCurveTo(W * .5, -H * .06, W * .67, H * .15); g.lineTo(W * .67, H * .36); g.closePath(); }, '#ffe2a0', .035); b.wash(W / 2, H * .2, .45, '#fff8dc', .9); b.wash(W / 2, H * .3, .95, '#ffc873', .45); for (const s of [0, 1]) { const X = x => s ? W - x : x; b.shape(() => { g.moveTo(X(-.05), H); g.lineTo(X(W * .05), H * .96); g.lineTo(X(W * .31), H * .34); g.lineTo(X(W * .31), 0); g.lineTo(X(-.05), 0); g.closePath(); }, s ? '#8a8093' : '#7a738a', .025); for (let k = 1; k < 7; k++) b.line(X(0), H * (.05 + k * .14), X(W * .31), H * (.02 + k * .052), .012, .4); b.wash(X(W * .27), H * .2, .3, '#ffd08a', .55); } flight(b, W, H); for (const s of [0, 1]) b.line(s ? W * .93 : W * .07, H * .62, s ? W * .68 : W * .32, H * .14, .055, 1, '#a9704a'); };
const stairsDown = (b, g, W, H) => { const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#4c3745'); f.addColorStop(.6, '#7a5145'); f.addColorStop(1, '#a87550'); g.fillStyle = f; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += .3) b.line(x, 0, x, H, .02, .35, '#33242f'); b.wash(W / 2, H * .5, .9, '#ffc873', .75); for (const s of [0, 1]) { b.line(s ? W - .4 : .4, H * .95, s ? W - .75 : .75, H * .36, .1, 1, '#c18f5e'); } for (let i = 0; i < 6; i++) { const u = i / 6, x = .42 + u * .34; b.line(x, H * (.92 - u * .5), W - x, H * (.92 - u * .5), .075, 1, ['#dcb283', '#c79a6e', '#a87a58'][Math.floor(i / 2)]); } };
const yardView = (b, g, W, H) => {
  const {r} = b;
  const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#9fd2ea'); f.addColorStop(.45, '#eef4e2'); f.addColorStop(.5, '#c9dc9c'); f.addColorStop(1, '#a9c878'); g.fillStyle = f; g.fillRect(0, 0, W, H); for (const [x, y] of [[.25, .16], [.72, .24]]) b.wash(W * x, H * y, .42, '#ffffff', .9, .4);
  ['#b9d5b4', '#9cc48e'].forEach((c, k) => { g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.moveTo(0, H * .7); for (let x = 0; x <= W + .1; x += .1) g.lineTo(x, H * (.4 + k * .06) + .09 * Math.sin(x * 2.3 + k * 2)); g.lineTo(W, H * .7); g.fill(); });
  b.shape(() => g.rect(-.1, H * .55, W + .2, H * .1), '#86cbd6', .014); b.wash(W * .3, H * .6, .4, '#e6fbff', .8, .25);
  for (const [x, y, q] of [[.1, .5, .3], [.26, .47, .2], [.88, .48, .34], [.72, .46, .18]]) { b.line(W * x, H * y, W * x, H * (y + .1), .07, 1, '#8f6550'); for (const [u, v, c] of [[0, -.1, '#8fb56c'], [-.5, .02, '#a4c47a'], [.5, .04, '#7fa860']]) b.shape(() => g.arc(W * x + u * q, H * y + v * 2, q * .8, 0, tau), c, .012, .45); }
  b.shape(() => { g.moveTo(W * .24, H); g.quadraticCurveTo(W * .3, H * .8, W * .44, H * .66); g.lineTo(W * .57, H * .66); g.quadraticCurveTo(W * .72, H * .8, W * .78, H); g.closePath(); }, '#ecd5a8', .018); for (let i = 0; i < 22; i++) { const v = r(), k = .08 + v * .17; b.shape(() => g.ellipse(W * (.505 + (r() - .5) * 2 * k), H * (.68 + v * .3), .06 + v * .07, .025 + v * .025, 0, 0, tau), i % 2 ? '#dcc194' : '#f7e8c6', .009, .4); }
  b.shape(() => g.rect(W * .43, H * .53, W * .15, H * .14), '#c39363', .018); for (let i = 1; i < 5; i++) b.line(W * .43, H * (.53 + i * .028), W * .58, H * (.53 + i * .028), .012, .6);
  for (const s of [0, 1]) { const x = W * (s ? .59 : .42); for (const y of [.55, .67]) b.line(x, H * y, x, H * y - .2, .045, 1, '#8a5d45'); b.line(x, H * .55 - .16, x, H * .67 - .16, .025, 1, '#f1e2bb'); }
};
const shade = (b, W, y, tall, color, alpha) => { const f = b.g.createLinearGradient(0, y, 0, y + tall); f.addColorStop(0, color); f.addColorStop(1, `${color}00`); b.g.globalAlpha = alpha; b.g.fillStyle = f; b.g.fillRect(0, Math.min(y, y + tall), W, Math.abs(tall)); b.g.globalAlpha = 1; };

// Upright mill boards between heavy posts, white with flour toward the floor.
const millWall = (tones, bay = 0) => (b, g, W, H) => {
  const {r} = b, Y = y => H - y; g.fillStyle = tones[0]; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W;) { const w = Math.min(W - x, .3 + r() * .16); b.board(x, 0, w, H, tones[Math.floor(r() * tones.length)]); x += w; }
  for (let i = 0; i < W * .9; i++) b.wash(r() * W, r() * H, .4 + r() * .8, ['#fff1d0', '#c79ab0', '#f2c79a'][i % 3], .16);
  shade(b, W, Y(3.6), 1.5, '#7f5a78', .26);
  const posts = Math.max(1, Math.round(W / 3.4));
  for (let i = 0; i <= posts; i++) { const x = Math.min(W - .3, Math.max(0, i / posts * W - .15)); b.board(x, 0, .3, H, '#8f6550', {pen: .024}); if (i < posts) for (const s of [0, 1]) { const x0 = s ? (i + 1) / posts * W - .2 : i / posts * W + .2, lean = s ? -.75 : .75; b.shape(() => { g.moveTo(x0, Y(2.02)); g.lineTo(x0 + lean, Y(2.86)); g.lineTo(x0 + lean * 1.26, Y(2.86)); g.lineTo(x0, Y(1.78)); g.closePath(); }, '#b5805a', .02); } }
  b.board(0, Y(3.12), W, .3, '#865c4a', {pen: .024}); b.board(0, Y(.24), W, .24, '#80584a', {pen: .022});
  for (let i = 0; i <= posts; i++) { const x = Math.min(W - .15, Math.max(.15, i / posts * W)); for (const y of [2.9, 3.04]) b.shape(() => g.arc(x, Y(y), .03, 0, tau), '#6d4a3c', .008); }
  if (bay && W > 12) { for (const [q, a] of [[3.4, .5], [2.7, .6], [2.1, .55]]) b.wash(W * bay, Y(1.7), q, '#5d3f4c', a); }
  // Flour hangs on every ledge and drifts against the foot of the wall.
  { const f = g.createLinearGradient(0, Y(1), 0, H); f.addColorStop(0, '#fff9ec00'); f.addColorStop(1, '#fff9ec'); g.globalAlpha = .28; g.fillStyle = f; g.fillRect(0, Y(1), W, 1); }
  for (let i = 0; i < W * 1.4; i++) b.wash(r() * W, Y(r() * .5), .2 + r() * .45, '#fffaf0', .2, .5);
};
// Limewashed cellar brick: whole courses show where the wash has worn away.
const cellarWall = (b, g, W, H) => {
  const {r} = b, Y = y => H - y, bare = Array.from({length: Math.ceil(W / 1.7)}, (_, i) => [(i + r()) * 1.7, .5 + r() * 2.3, .5 + r() * .65]); g.fillStyle = '#d3d3d6'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * 2.4; i++) b.wash(r() * W, r() * H, .35 + r() * .8, ['#ecebe6', '#b3b2c2', '#c2b7c9', '#dcd3c6'][i % 4], .3);
  const tall = .17, wide = .44;
  for (let row = 0; row * tall < H; row++) for (let i = -1; i * wide < W + wide; i++) {
    const x = i * wide + (row % 2) * wide / 2, y = Y((row + 1) * tall), cx = x + wide / 2, cy = (row + .5) * tall, near = Math.max(...bare.map(([u, v, q]) => 1 - Math.hypot((cx - u) * .8, cy - v) / q)), foot = cy < .5 ? .5 : 0, show = Math.max(near * 1.6, foot) + (r() - .5) * .3;
    if (show > .22) { g.globalAlpha = Math.min(.95, .35 + show); g.fillStyle = ['#b58d86', '#a87f7c', '#c09b90', '#a38a90', '#b99a8f'][Math.floor(r() * 5)]; g.beginPath(); g.roundRect(x + .012 + r() * .01, y + .012, wide - .028, tall - .026, .025); g.fill(); g.globalAlpha = .3; g.fillStyle = '#fff1d6'; g.fillRect(x + .04, y + .03, wide * (.3 + .4 * r()), .02); g.globalAlpha = .55; g.strokeStyle = PEN; g.lineWidth = .012; g.beginPath(); g.roundRect(x + .012, y + .012, wide - .028, tall - .026, .025); g.stroke(); }
    else if (r() < .3) b.line(x + .03, y + tall, x + wide * (.4 + .6 * r()), y + tall, .011, .28);
  }
  for (const [u, v, q] of bare) for (let k = 0; k < 9; k++) { const a = k / 9 * tau; b.wash(u + Math.cos(a) * q * 1.05, Y(v + Math.sin(a) * q * .85), .16 + r() * .2, '#dad8d8', .55, .6); }
  g.globalAlpha = .2; g.fillStyle = '#4b4668'; g.fillRect(0, 0, W, H); shade(b, W, Y(4), 3, '#46415f', .62); { const f = g.createLinearGradient(0, 0, W, 0); for (const [u, a] of [[0, '#4d486690'], [.24, '#4d486600'], [.76, '#4d486600'], [1, '#4d486690']]) f.addColorStop(u, a); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(0, 0, W, H); }
  if (W > 12) { b.shape(() => g.roundRect(7.1, Y(3.72), 1.9, .72, .05), '#8d8a98', .03); b.shape(() => g.rect(7.22, Y(3.62), 1.66, .52), '#cfeaf2', .02); g.globalAlpha = 1; for (let i = 0; i < 16; i++) b.line(7.25 + i * .105, Y(3.1), 7.22 + i * .105 + (r() - .5) * .12, Y(3.24 + r() * .16), .035, .95, '#8db36c'); for (let i = 1; i < 5; i++) b.line(7.22 + i * .332, Y(3.62), 7.22 + i * .332, Y(3.1), .04, 1, '#5f6270'); b.wash(8.05, Y(3.3), 1, '#eef8f6', .4, .5); } g.globalAlpha = 1;
  for (let x = 0; x < W;) { const w = Math.min(W - x, .5 + r() * .5); b.shape(() => g.roundRect(x + .015, Y(.27), w - .03, .27, .05), ['#a4a3af', '#9695a4', '#b2b0b8'][Math.floor(r() * 3)], .02); b.wash(x + w * .3, Y(.2), .16, '#fff5e2', .5, .5); x += w; }
};

// ---------------------------------------------------------------------------
// Clay. Each model is pressed whole and stands on y = 0, facing +z.
// ---------------------------------------------------------------------------
const box = (color, p, size, more) => part('box', color, p, size, more), ball = (color, p, size, more) => part('ball', color, p, typeof size === 'number' ? [size, size, size] : size, more);
const post = (color, p, q, h, more) => part('post', color, p, [q, h, q], more), rope = (color, points, radius, blend = .02) => tube(color, points.map(p => [...p, radius]), {blend});
const hoop = (color, p, q, thick, more) => part('ring', color, p, [q, q, q], {turn: UP, tube: thick / q, blend: .015, ...more});
const both = make => [-1, 1].flatMap(make), round = (n, make) => Array.from({length: n}, (_, i) => make(i / n * tau, i)).flat();
// Turned on a lathe: [height, radius] from the top down.
function lathe(color, rows, more = {}) { const top = rows[0][0], low = rows.at(-1)[0], w = Math.max(...rows.map(q => q[1])), middle = [0, (top + low) / 2, 0]; return {kind: 'profile', color, rows: rows.map(([y, q]) => [y, q, q, 0, 0]), middle, size: [w, (top - low) / 2, w], matrix: new T.Matrix4().makeTranslation(...middle), blend: .03, fine: .02, ...more}; }
const moved = (parts, dx, dy, dz) => { const m = new T.Matrix4().makeTranslation(dx, dy, dz); return parts.map(p => ({...p, matrix: m.clone().multiply(p.matrix)})); };

// Named, so a check can say what it is looking at.
function stand(g, name, make, options) { const mesh = pose(g, name, make, options); mesh.name = name; return mesh; }

function barrelParts(color = OAK, inside = null) {
  const out = [lathe(color, [[.98, .31], [.8, .37], [.5, .41], [.2, .37], [0, .31]]), ...[.17, .8].map(y => hoop(IRON, [0, y, 0], .375, .034)), hoop('#a8b0b6', [0, .5, 0], .41, .028),
    ...round(12, a => part('box', '#8f6247', [Math.cos(a) * .415, .5, Math.sin(a) * .415], [.03, .8, .02], {turn: [0, -a, 0], carve: true, blend: .012}))];
  if (inside === null) return [...out, post(PALE, [0, .97, 0], .27, .06, {blend: .01})];
  return [...out, post('#6d4a3c', [0, .96, 0], .26, .16, {carve: true, blend: .02}), ...inside];
}
const barrel = (g, options, kind = 'plain') => stand(g, `mill-barrel-${kind}`, () => barrelParts(kind === 'berry' ? '#b9805a' : OAK, kind === 'berry' ? round(9, (a, i) => [ball(['#c8506d', '#de6a7c', '#8e5aa6'][i % 3], [Math.cos(a) * (i % 2 ? .19 : .11), .97 + (i % 3) * .03, Math.sin(a) * (i % 2 ? .19 : .11)], .085, {blend: .008})])
  : kind === 'paper' ? [[-.1, .06, 1.62, '#f3c6bd'], [.09, .1, 1.78, '#fbf1da'], [.02, -.11, 1.52, '#a9d2c8'], [-.13, -.1, 1.7, '#f3d485']].flatMap(([x, z, h, c]) => [post(c, [x * 1.3, h / 2 + .1, z * 1.3], .08, h - .2, {turn: [z * .5, 0, -x * .5], blend: .01})]) : null), {cell: .024, ...options});

// Flour sacks: heavy bellies, a tied neck, two ears and a stitched patch.
function sackParts(s = 1, mark = '#c98a6a') {
  return [ball(SACK, [0, .36 * s, 0], [.4 * s, .37 * s, .33 * s], {blend: .06}), ball('#cdb283', [0, .13 * s, 0], [.42 * s, .16 * s, .35 * s], {blend: .09}), ball(SACK, [0, .66 * s, 0], [.25 * s, .17 * s, .21 * s], {blend: .08}), post('#cdb283', [0, .85 * s, 0], .1 * s, .16 * s, {blend: .05}),
    hoop('#b9795a', [0, .84 * s, 0], .1 * s, .026 * s), ...both(t => [ball(SACK, [t * .13 * s, .95 * s, 0], [.13 * s, .07 * s, .07 * s], {turn: [0, 0, t * .5], blend: .04})]), ...[.36, .47].map(y => rope(mark, [[-.37 * s, y * s, .1 * s], [-.2 * s, y * s, .262 * s], [0, y * s, .312 * s], [.2 * s, y * s, .262 * s], [.37 * s, y * s, .1 * s]], .026 * s, .012))];
}
const sack = (g, options) => stand(g, 'mill-sack', () => sackParts(), {cell: .028, ...options});
const sacks = (g, options) => stand(g, 'mill-sacks', () => [...moved(sackParts(1, '#c98a6a'), -.46, 0, 0), ...moved(sackParts(.94, '#8fae9b'), .42, 0, .08), ...moved(sackParts(.82, '#d9a45c'), -.03, .7, -.04)], {cell: .031, ...options});

// A spoked oak gear standing in the xy plane, its hub at the origin.
function gearParts(R, teeth, thick, {rim = OAK, tooth = PALE, spokes = 6, hub = DARK} = {}) {
  return [part('post', rim, [0, 0, 0], [R * .93, thick, R * .93], {turn: UP, round: .05}), part('post', '#9a6a4c', [0, 0, 0], [R * .66, thick * 1.6, R * .66], {turn: UP, carve: true, blend: .04}),
    ...round(teeth, a => [part('box', tooth, [Math.cos(a) * R, Math.sin(a) * R, 0], [R * .2, tau * R / teeth * .5, thick * .86], {turn: [0, 0, a], round: .035, blend: .035})]),
    ...round(spokes / 2, a => [part('box', PALE, [0, 0, 0], [R * 1.5, R * .15, thick * .62], {turn: [0, 0, a / 2], round: .04, blend: .05})]),
    part('post', hub, [0, 0, 0], [R * .24, thick * 1.35, R * .24], {turn: UP, round: .05, blend: .04}), part('ring', IRON, [0, 0, thick * .5], [R * .8, R * .8, R * .8], {tube: .03, blend: .012}), part('ring', IRON, [0, 0, thick * .68], [R * .2, R * .2, R * .2], {tube: .16, blend: .015}), part('post', BRASS, [0, 0, thick * .72], [R * .09, .12, R * .09], {turn: UP, blend: .02}),
    ...round(spokes, a => [ball(BRASS, [Math.cos(a) * R * .8, Math.sin(a) * R * .8, thick * .52], [.045, .045, .03], {blend: .008})])];
}
function gear(g, name, R, teeth, thick, options, look) { const hub = new T.Group(); hub.position.set(options.x ?? 0, options.y ?? 0, options.z ?? 0); if (options.flat) hub.rotation.x = -Math.PI / 2; g.add(hub); const wheel = new T.Group(); hub.add(wheel); stand(wheel, `gear-${name}`, () => gearParts(R, teeth, thick, look), {cell: Math.max(.026, R * .021)}); return wheel; }
// Sticky purple soda where it has no business being.
const SODA = {deep: '#8457b4', mid: '#a274d2', pale: '#cda9ee', froth: '#e6d2fa'};
const drip = (x, y, z, len, q) => [{...tube(SODA.mid, [[x, y, z, q * 1.9], [x, y - len * .25, z, q * 1.05], [x, y - len * .65, z, q * .6], [x, y - len, z, q * .62]], {blend: q * 1.5}), blend: q * 1.5}, ball(SODA.mid, [x, y - len - q * .5, z], [q * 1.05, q * 1.45, q * 1.05], {blend: q * .8})];
// A lump of it on the floor.
const fizz = (g, options, seed = 1) => { bubbles(g, options.x, options.y + .12, options.z, seed); return stand(g, `mill-fizz${seed}`, () => {
  const r = random(seed * 5), out = [ball(SODA.deep, [0, .025, 0], [.44, .05, .3], {blend: .07}), ball(SODA.mid, [-.06, .055, -.02], [.32, .065, .22], {blend: .1}), ball(SODA.pale, [-.1, .1, -.03], [.17, .035, .11], {blend: .07})];
  for (let i = 0; i < 5; i++) { const a = i / 5 * tau + r(); out.push(ball(i % 2 ? SODA.deep : SODA.mid, [Math.cos(a) * .38, .03, Math.sin(a) * .25], [.17 + r() * .05, .055, .14], {blend: .12})); }
  for (const [x, z, q] of [[-.24, .12, .062], [.1, -.08, .075], [.29, .1, .05], [-.02, .1, .042], [-.36, -.06, .045]]) out.push(ball(SODA.froth, [x, .1, z], q, {blend: .01}));
  return out;
}, {cell: .02, ...options}); };
// A coat of it round part of a wheel. It humps over each tooth, dips between
// them, creeps down the spokes and drips off whatever faces the floor.
function gooWheel(g, seed, {x = 0, y = 0, z = 0, R, thick, teeth, tooth, from, to, spokes = [], drips = [], flat = false, cell = .03, face = thick / 2, rise = 1}) {
  const P = (r, a, w = 0) => flat ? [x + r * Math.cos(a), y + w, z - r * Math.sin(a)] : [x + r * Math.cos(a), y + r * Math.sin(a), z + w], spin = a => flat ? [-Math.PI / 2, 0, a] : [0, 0, a], q = thick * .5 + .035, middle = (from + to) / 2;
  stand(g, `mill-fizz${seed}`, () => {
    const r = random(seed * 11), n = Math.max(5, Math.ceil((to - from) * R / .13)), coat = Array.from({length: n + 1}, (_, i) => { const u = i / n, a = from + (to - from) * u; return [...P(R * .87, a), q * (.45 + .6 * Math.sin(u * Math.PI) ** .5 + .1 * Math.sin(i * 1.9 + seed))]; });
    const out = [{...tube(SODA.mid, coat, {blend: .08}), blend: .08}];
    for (let i = 0; i < teeth; i++) for (const turn of [-tau, 0, tau]) { const a = i / teeth * tau + turn; if (i % 4 !== 2 && a > from + .02 && a < to - .02) out.push(ball(SODA.mid, P(tooth.r, a, tooth.z ?? 0), tooth.size.map(v => v * (.92 + r() * .16)), {turn: spin(a), blend: .07})); }
    for (const [a, reach] of spokes) out.push({...tube(SODA.mid, [[...P(R * .88, a, face * .5), q * .85], [...P(R * (.92 - reach * .4), a, face * .8), q * .62], [...P(R * (.97 - reach * .8), a, face * .8), q * .46], [...P(R * (.97 - reach), a, face * .8), q * .5]], {blend: .08}), blend: .08}, ...drip(...P(R * (.97 - reach), a, face + .03), .2 + r() * .16, q * .3));
    for (const [a, len, w = 1] of drips) out.push(...drip(...P(R * (flat ? 1.08 : .92), a, flat ? 0 : face * .9), len, (.045 + r() * .012) * w));
    return out;
  }, {cell});
  // Foam gathers on the crest of every hump and along the hem.
  const r = random(seed * 23), foam = [], crest = P(R * (flat ? .95 : 1), middle);
  for (let i = 0; i < teeth; i++) for (const turn of [-tau, 0, tau]) { const a = i / teeth * tau + turn; if (i % 4 !== 2 && a > from + .02 && a < to - .02) for (let k = 0; k < 6; k++) foam.push([...P(tooth.r + (r() - .6) * tooth.size[0], a + (r() - .5) * tooth.size[1] / R, (tooth.z ?? 0) + tooth.size[2] * (.86 + r() * .1)), .022 + r() * .034]); }
  for (let i = 0; i < 34; i++) { const a = from + (to - from) * (.1 + .8 * i / 33); foam.push([...P(R * (.87 + (r() - .5) * .06), a, q * 1.02), .018 + r() * r() * .045]); }
  bubbles(g, ...crest, seed, {wide: (to - from) * R * .32, rise, foam: foam.map(([u, v, w, d]) => [u - crest[0], v - crest[1], w - crest[2], d])});
}
// Soda bubbles: they swell, wander up and pop. Lit from the upper left.
let bead = null;
function bubbles(g, x, y, z, seed, {n = 32, wide = .34, rise = 1, name = 'mill-fizz-bubbles', size = 1, foam = []} = {}) {
  if (!bead) { bead = new T.SphereGeometry(1, 11, 8); const p = bead.attributes.position, rgb = [], c = new T.Color(), rim = new T.Color('#9d6fd0'), core = new T.Color('#ead9fb'), glint = new T.Color('#ffffff'); for (let i = 0; i < p.count; i++) { c.copy(rim).lerp(core, Math.max(0, p.getZ(i) * .7 + p.getY(i) * .5) ** .7); if (p.getX(i) * -.5 + p.getY(i) * .6 + p.getZ(i) * .62 > .86) c.copy(glint); rgb.push(c.r, c.g, c.b); } bead.setAttribute('color', new T.Float32BufferAttribute(rgb, 3)); }
  const mesh = new T.InstancedMesh(bead, new T.MeshLambertMaterial({vertexColors: true, transparent: true, opacity: .74, depthWrite: false, emissive: '#6b4a8c', emissiveIntensity: .35}), n + foam.length), r = random(seed * 17 + 3), o = new T.Object3D();
  // They rise in strings: mostly fine beads, now and then a fat one.
  const strings = Array.from({length: 4}, () => (r() * 2 - 1) * wide), each = Array.from({length: n}, (_, i) => ({x: strings[i % 4] + (r() - .5) * .035, z: .1 + (i % 4) * .05, s: (i % 5 ? .018 + r() * .026 : .06 + r() * .035) * size, off: i / n + (i % 4) * .11, pace: .15 + (i % 4) * .025, sway: i % 4 * 1.7}));
  mesh.name = name; mesh.position.set(x, y, z); mesh.frustumCulled = false; mesh.userData.live = true; g.add(mesh);
  mesh.userData.fizz = t => { each.forEach((b, i) => { const u = (t * b.pace + b.off) % 1, swell = Math.min(1, u * 5) * (u > .95 ? 1.35 * (1 - u) / .05 : 1); o.position.set(b.x + Math.sin(t * 1.6 + b.sway + u * 4) * .035, u * u * .35 * rise + u * .65 * rise, b.z); o.scale.setScalar(Math.max(.0001, b.s * swell)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); foam.forEach(([u, v, w, d], i) => { o.position.set(u, v, w); o.scale.setScalar(d * (.85 + .15 * Math.sin(t * 2.3 + i * 1.7))); o.updateMatrix(); mesh.setMatrixAt(n + i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; };
  mesh.userData.fizz(seed); return mesh;
}
const puddle = (g, w, d, seed) => lay(g, `fizz-puddle${seed}`, w, d, (b, c) => { const {r} = b, blot = (grow, color, alpha) => { c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * tau, q = (.4 + .05 * Math.sin(a * 3 + seed) + .035 * Math.sin(a * 7 + 1)) * grow; c.lineTo(w / 2 + Math.cos(a) * q * w, d / 2 + Math.sin(a) * q * d); } c.fill(); }; blot(1.05, '#6f479b', .6); blot(1, '#a274d2', .95); blot(.8, '#b88fe2', .7); blot(.45, '#d5b8f2', .55); for (let i = 0; i < 22; i++) { const a = r() * tau, q = r() * .34, s = .025 + r() * .06; b.shape(() => c.arc(w / 2 + Math.cos(a) * q * w, d / 2 + Math.sin(a) * q * d, s, 0, tau), i % 2 ? '#f0e9f6' : '#cbb8e0', .008, .35); } }, {soft: true});

// A board on two posts, with its face drawn on.
function placard(g, name, w, h, draw, {x = 0, z = 0, yaw = 0, foot = .75, color = OAK} = {}) {
  const at0 = new T.Group(); at0.position.set(x, 0, z); at0.rotation.y = yaw; g.add(at0);
  stand(at0, `placard${w}x${h}x${foot}`, () => [box(color, [0, foot + h / 2, 0], [w + .16, h + .16, .11], {round: .05}), ...both(s => [rope(DARK, [[s * w * .36, 0, -.08], [s * w * .35, foot + h + .16, -.08]], .06, .03), ball(DARK, [s * w * .36, .05, -.08], [.13, .07, .13], {blend: .05}), ball(PALE, [s * w * .35, foot + h + .2, -.08], .075, {blend: .02})])], {cell: .026});
  hang(at0, `placard-${name}`, w, h, draw, {y: foot, z: .11, density: 260}); return at0;
}
// A cabinet with its front drawn on, the drawing standing clear of the clay.
function cabinet(g, name, w, h, d, rows, options = {}) {
  const at0 = new T.Group(); at0.position.set(options.x ?? 0, 0, options.z ?? 0); at0.rotation.y = options.yaw ?? 0; g.add(at0);
  stand(at0, `cabinet${w}x${h}x${d}`, () => [box('#a8744f', [0, h / 2 + .05, -d / 2], [w + .12, h + .1, d], {round: .05}), {...box('#c58f60', [0, h + .12, -d / 2 + .02], [w + .3, .12, d + .14], {round: .05, blend: .03}), lift: .015}, box('#8a5d45', [0, .07, -d / 2 + .02], [w + .2, .14, d + .08], {round: .05, blend: .03})], {cell: .036});
  const face = caseArt(w, h, rows, options); face.position.set(0, .1, .06); at0.add(face); return at0;
}
// Light on the floor from a lamp somewhere above the picture.
function pool(g, color, w, d, {power = 5, reach = 8, y = 2.8, strength = .5} = {}) {
  const light = new T.PointLight(color, power, reach, 1.6); light.position.set(0, y, .1); g.add(light);
  const spot = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: picture(`lamp-pool${color}`, 1, 1, b => b.wash(.5, .5, .5, color, .8), {density: 128}), transparent: true, opacity: strength, depthWrite: false})); spot.scale.set(w / 2, 1, d / 2); spot.position.y = .052; g.add(spot);
}
// A storm lantern: ringed handle, vented cap, a bright glass behind its cage, a footed base.
function lantern(g, {y = 0, wall = false, power = 2.4, s = 1} = {}) {
  const at0 = new T.Group(); at0.position.set(0, y, wall ? .4 : 0); at0.scale.setScalar(s); g.add(at0);
  stand(at0, 'lantern', () => [lathe('#4d5a63', [[.1, .2], [.07, .22], [.02, .22], [0, .2]]), lathe('#5f6e77', [[.62, .05], [.57, .09], [.54, .17], [.47, .22], [.44, .2]]), hoop('#5f6e77', [0, .27, 0], .185, .014), ...round(4, a => [rope('#4d5a63', [[Math.cos(a + .78) * .19, .08, Math.sin(a + .78) * .19], [Math.cos(a + .78) * .2, .27, Math.sin(a + .78) * .2], [Math.cos(a + .78) * .18, .47, Math.sin(a + .78) * .18]], .016, .008)]), rope('#4d5a63', [[-.19, .46, 0], [-.17, .72, 0], [0, .83, 0], [.17, .72, 0], [.19, .46, 0]], .016, .008)], {cell: .016});
  const glass = stand(at0, 'lantern-glass', () => [lathe('#ffdca0', [[.45, .1], [.38, .14], [.26, .16], [.14, .14], [.1, .11]])], {cell: .016}); glass.material = glass.material.clone(); glass.material.emissive.set('#ff8f2e'); glass.material.emissiveIntensity = .5; glass.castShadow = false;
  if (wall) { const halo = new T.Mesh(new T.CircleGeometry(1.15, 40), new T.MeshBasicMaterial({map: picture('lantern-halo', 1, 1, b => b.wash(.5, .5, .5, '#ffc46a', .75), {density: 128}), transparent: true, depthWrite: false})); halo.position.set(0, .3, -.3); at0.add(halo); }
  if (wall) stand(at0, 'lantern-arm', () => [box(DARK, [0, .8, -.36], [.18, .5, .07], {round: .03}), rope('#4d5a63', [[0, .98, -.34], [0, 1, -.1], [0, .9, 0], [0, .82, 0]], .024, .012), rope('#4d5a63', [[0, .66, -.34], [0, .97, -.12]], .018, .01)], {cell: .018});
  const light = new T.PointLight('#ffcf88', power, 6, 1.6); light.position.set(0, .4, .5); at0.add(light); return at0;
}
// Loose stuff on a floor, all of it flat: straw, spilled grain, floury tracks.
const straw = (b, g, W, H) => { const {r} = b; for (let i = 0; i < 9; i++) b.wash(W * (.5 + (r() - .5) * .5), H * (.5 + (r() - .5) * .5), W * .16, '#ddb35c', .75, .8); for (let i = 0; i < 260; i++) { const a = r() * tau, q = Math.sqrt(r()) * .44, x = W * (.5 + Math.cos(a) * q), y = H * (.5 + Math.sin(a) * q), t = r() * tau, l = .1 + r() * .17; b.line(x, y, x + Math.cos(t) * l, y + Math.sin(t) * l * .7, .036, .95, ['#e9c86f', '#cf9f48', '#f3dc92', '#b98a42'][i % 4]); } };
const tracks = (b, g, W, H) => { const {r} = b; for (let i = 0; i < 14; i++) b.wash(r() * W, H * (.35 + r() * .3), .2 + r() * .25, '#fffaf0', .2, .6); const n = Math.round(W / .62); for (let i = 0; i < n; i++) { const x = .3 + i * (W - .6) / (n - 1), y = H * (.5 + (i % 2 ? .1 : -.1)) + Math.sin(i) * .04, t = (i % 2 ? .12 : -.12); g.save(); g.translate(x, y); g.rotate(t); g.globalAlpha = .5; g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(.03, 0, .125, .052, 0, 0, tau); g.fill(); g.beginPath(); g.roundRect(-.2, -.042, .085, .084, .035); g.fill(); g.restore(); } };

// ---------------------------------------------------------------------------
// Rooms. `spot` stands a group on authored pixels and undoes the plan's squeeze,
// so clay keeps its own proportions.
// ---------------------------------------------------------------------------
function shell(scene, area, outline, theme, doors, doorWidth) {
  const plan = {...area, walkable: outline, triggers: (area.triggers ?? []).filter(t => doors.includes(t.id))};
  const base = buildRoom(scene, plan, {theme, doorWidth}), {x: sx, z: sz} = scene.scale;
  const spot = (px, py, yaw = 0, y = 0) => { const p = at(px, py), hold = new T.Group(), g = new T.Group(); hold.position.set(p.x, y, p.z); hold.scale.set(1 / sx, 1, 1 / sz); g.rotation.y = yaw; hold.add(g); scene.add(hold); return g; };
  return {base, spot};
}

function basement(scene, area) {
  const theme = {...FLOOR_THEMES.warmHome, palette: ['#a9acb8', '#9ea1b0', '#b4b6bf', '#7d8092'], wall: 0xc9c9cf, trim: 0x7d6660, wainscot: 0x9a95a3, outer: 0x8f8d9d, doorMat: 0x6f8f95};
  const {base, spot} = shell(scene, area, [[392, 388], [1000, 388], [1068, 640], [1056, 862], [336, 862], [318, 640]], theme, ['east-hall'], 2.7);
  clad(scene, base, 'cellar', cellarWall, stairsUp);
  { const dark = new T.Mesh(new T.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: '#4a4560'})); const p = at(693, 625); dark.position.set(p.x, -.08, p.z); dark.name = 'cellar-dark'; scene.add(dark); }
  // Worn flagstones, damp and dim at the edges, warm where the lamp falls.
  const rim = [[380, 388], [1012, 388], [1118, 640], [1118, 862], [268, 862], [268, 640]];
  lay(spot(693, 625), 'cellar-flags', 850 / 38 * scene.scale.x, 474 / 38 * scene.scale.z, (b, g, W, H) => {
    const {r} = b, px = ([x, y]) => [(x - 268) / 850 * W, (y - 388) / 474 * H]; g.beginPath(); rim.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...px(p))); g.closePath(); g.clip(); g.fillStyle = '#8d8c9b'; g.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; row++) { const h = .82 + r() * .34; for (let x = -r() * 1.1; x < W;) { const w = .95 + r() * .85; b.shape(() => g.roundRect(x + .025, y + .025, w - .05, h - .05, .09), ['#bcbdc4', '#b0b1bc', '#c6c5c7', '#a9abb8', '#bab5b8'][Math.floor(r() * 5)], .018, .4); for (let k = 0; k < 3; k++) b.wash(x + r() * w, y + r() * h, .2 + r() * .3, ['#e2dfda', '#8f90a6', '#a79fae'][k], .22, .7); if (r() < .22) { const cx = x + w * (.2 + r() * .5); b.line(cx, y + .05, cx + .16, y + h * .5, .014, .45, '#6b6a7c'); b.line(cx + .16, y + h * .5, cx + .05, y + h - .05, .012, .4, '#6b6a7c'); } x += w; } y += h; }
    for (const [x, y, q] of [[.13, .2, 1.1], [.9, .3, 1], [.12, .86, 1.2], [.86, .9, 1.2]]) b.wash(x * W, y * H, q, '#5f6480', .4, .6);
    { const x = W * .52, y = H * .93; b.shape(() => g.ellipse(x, y, .34, .24, 0, 0, tau), '#5d5f6e', .03); for (let i = -2; i < 3; i++) b.line(x + i * .11, y - .17, x + i * .11, y + .17, .035, .9, '#a4a6b2'); }
    const f = g.createRadialGradient(W * .5, H * .5, H * .22, W * .5, H * .5, W * .5); f.addColorStop(0, '#4b466800'); f.addColorStop(.5, '#45406080'); f.addColorStop(1, '#3a3554f2'); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(0, 0, W, H);
  }, {y: .02, density: 120});
  // The children's tree, chalked straight on the flags and half walked away.
  const mural = lay(spot(676, 662), 'tree-mural', 8.2, 5.2, (b, g, W, H) => {
    const {r} = b, dab = (x, y, q, c, a = .85) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); const j = r() * 6; for (let i = 0; i <= 60; i++) { const t = i / 60 * tau, k = q * (.95 + .055 * Math.sin(t * 5 + j) + .035 * Math.sin(t * 9 + j * 2)); g.lineTo(x + Math.cos(t) * k, y + Math.sin(t) * k * .86); } g.fill(); };
    g.globalAlpha = .9; g.fillStyle = '#b98360'; g.beginPath(); g.moveTo(W * .43, H * .97); g.bezierCurveTo(W * .47, H * .8, W * .45, H * .66, W * .4, H * .52); g.lineTo(W * .45, H * .5); g.lineTo(W * .49, H * .62); g.lineTo(W * .53, H * .48); g.lineTo(W * .57, H * .52); g.bezierCurveTo(W * .53, H * .7, W * .54, H * .84, W * .58, H * .97); g.fill();
    for (const [x, y, q, c] of [[.3, .42, .85, '#a9c46e'], [.44, .27, .95, '#bdd07c'], [.6, .26, .92, '#a2c077'], [.7, .43, .84, '#b7ca72'], [.5, .43, .82, '#cddb8d'], [.37, .3, .6, '#d9e29b'], [.62, .4, .55, '#c5d682']]) dab(x * W, y * H, q, c);
    for (let i = 0; i < 26; i++) { const a = r() * tau, q = Math.sqrt(r()), x = W * (.5 + Math.cos(a) * q * .27), y = H * (.36 + Math.sin(a) * q * .24); dab(x, y, .09 + r() * .05, ['#e2706a', '#f3bf55', '#f3a2b4', '#fff2d2'][i % 4], .95); g.globalAlpha = .5; g.strokeStyle = PEN; g.lineWidth = .014; g.stroke(); }
    dab(W * .11, H * .2, .42, '#f6cf62'); for (let i = 0; i < 11; i++) { const a = i / 11 * tau; b.line(W * .11 + Math.cos(a) * .52, H * .2 + Math.sin(a) * .46, W * .11 + Math.cos(a) * .76, H * .2 + Math.sin(a) * .66, .06, .8, '#f3bf55'); }
    for (const [x, c] of [[.12, '#e58e80'], [.22, '#8fb6dc'], [.78, '#b79bd8'], [.88, '#f0a259']]) { b.line(x * W, H * .97, x * W, H * .8, .05, .8, '#86ab68'); for (let k = 0; k < 5; k++) { const a = k / 5 * tau; dab(x * W + Math.cos(a) * .15, H * .76 + Math.sin(a) * .13, .1, c, .9); } dab(x * W, H * .76, .08, '#f6d774', 1); }
    for (const [x, y, c, t] of [[.86, .28, '#8cc5bb', .3], [.93, .46, '#f0a2b2', -.3], [.06, .56, '#a9a0dc', -.2]]) { g.save(); g.translate(x * W, y * H); g.rotate(t); dab(0, 0, .16, c); for (let k = 0; k < 4; k++) { g.lineWidth = .065; g.globalAlpha = .85; g.strokeStyle = c; g.beginPath(); g.moveTo(-.1 + k * .065, -.1); g.lineTo(-.14 + k * .095, -.3); g.stroke(); } g.lineWidth = .06; g.beginPath(); g.moveTo(.13, .02); g.lineTo(.27, -.1); g.stroke(); g.restore(); }
    g.globalCompositeOperation = 'destination-out'; { const f = g.createLinearGradient(0, H * .76, 0, H * .97); f.addColorStop(0, '#00000000'); f.addColorStop(1, '#000000'); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(0, H * .76, W, H * .24); } for (let i = 0; i < 80; i++) { g.globalAlpha = .1 + r() * .35; g.beginPath(); g.ellipse(r() * W, r() * H, .06 + r() * .3, .02 + r() * .05, r() * .5, 0, tau); g.fill(); } g.globalCompositeOperation = 'source-over';
  }, {soft: true, density: 130}); mural.material.opacity = .68; mark(spot(676, 662), 'basement-mural', 0, .15, 0);

  // Supplies along the back wall, a clipboard on its easel, paper in a barrel.
  cabinet(spot(478, 418), 'jars', 2.7, 2.15, .62, ['jars', 'cups', 'books'], {seed: 4}); cabinet(spot(594, 418), 'bins', 2.7, 2.15, .62, ['jars', 'books', 'drawers:3'], {seed: 9});
  barrel(spot(690, 428), {}, 'paper');
  const note = spot(424, 446, .3); mark(note, 'basement-supply-note', 0, 1.7, 0); stand(note, 'note-easel', () => [...both(s => [rope(OAK, [[s * .3, 0, .16], [s * .1, 1.5, -.05]], .035, .02)]), rope(DARK, [[0, 0, -.4], [0, 1.4, -.06]], .035, .02), rope(OAK, [[-.27, .5, .13], [.27, .5, .13]], .04, .02), box('#b57f54', [0, .92, .06], [.64, .82, .07], {turn: [-.13, 0, 0], round: .03, blend: .01}), box(BRASS, [0, 1.31, .05], [.24, .09, .1], {turn: [-.13, 0, 0], round: .03, blend: .01})], {cell: .02});
  const list = hang(note, 'supply-list', .5, .64, (b, g, W, H) => { b.shape(() => g.rect(.01, .01, W - .02, H - .02), '#fffaf0', .012); for (let i = 0; i < 5; i++) { const y = .2 + i * .085; b.shape(() => g.rect(.05, y - .024, .048, .048), '#fffaf0', .009); if (i < 3) b.line(.06, y, .11, y - .03, .014, .9, '#6da06a'); b.line(.14, y, .32 + (i * 7 % 4) * .035, y, .012, .7); } }, {density: 420}); list.position.set(0, .58, .155); list.rotation.x = -.13;
  sewOn(list, [0, .55, 0], b => words(b, 'ART SHOW', {at: [0, 0, .012], w: .44, h: .12, color: '#b4584e'}));

  // The boiler, squat and proud, with its pipes out along the wall.
  const boiler = spot(384, 560, .5); stand(boiler, 'cellar-boiler', () => [lathe('#6f9493', [[2.12, .16], [2.02, .42], [1.82, .62], [1.5, .72], [.7, .74], [.34, .66], [.24, .56]]), ...round(3, a => [ball('#5b7d7e', [Math.cos(a + .5) * .46, .13, Math.sin(a + .5) * .46], [.14, .15, .14], {blend: .05})]), ...[.52, 1.58].map(y => hoop('#c46d4a', [0, y, 0], .735, .05)),
    box('#8aaaa6', [0, .98, .66], [.66, .66, .2], {round: .09, blend: .03}), box('#4b5c62', [0, 1, .72], [.42, .36, .2], {carve: true, round: .06, blend: .02}), ball('#f7b155', [0, .95, .62], [.19, .15, .05], {blend: .01}), ball('#ffe08c', [.01, .92, .65], [.1, .09, .04], {blend: .01}), ...[-.12, 0, .12].map(x => rope('#4b5c62', [[x, .82, .74], [x, 1.18, .74]], .018, .008)), ball(BRASS, [.27, .72, .77], .045, {blend: .01}),
    post('#c46d4a', [0, 2.3, 0], .15, .6, {blend: .05}), part('ring', BRASS, [0, 1.62, .66], [.16, .16, .16], {tube: .2, blend: .02}), ball('#fff8e8', [0, 1.62, .67], [.14, .14, .03], {blend: .01}), rope('#c4584f', [[0, 1.62, .71], [.07, 1.69, .7]], .014, .004),
    ...round(10, a => [ball('#dba27a', [Math.cos(a) * .775, 1.58, Math.sin(a) * .775], .035, {blend: .008}), ball('#dba27a', [Math.cos(a) * .775, .52, Math.sin(a) * .775], .035, {blend: .008})])], {cell: .028});
  const embers = stand(boiler, 'boiler-embers', () => [ball('#ff9d45', [0, .93, .7], [.18, .1, .05], {blend: .04}), ball('#ffd774', [-.06, .99, .71], [.06, .1, .035], {blend: .03}), ball('#ffd774', [.07, .97, .71], [.05, .08, .035], {blend: .03})], {cell: .014}); embers.material = embers.material.clone(); embers.material.emissive.set('#ff7a22'); embers.material.emissiveIntensity = .7; { const heat = new T.PointLight('#ff9a4a', 4, 4.5, 1.6); heat.position.set(0, .9, 1.4); boiler.add(heat); }
  const run = spot(374, 404); stand(run, 'cellar-pipes', () => { // one copper run: up from the boiler, along the wall, down at the far shelf
    const flange = (x, y, z, axis = 'x') => part('post', '#8f4c38', [x, y, z], [.15, .1, .15], {turn: axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? UP : [0, 0, 0], blend: .015});
    return [rope('#c46d4a', [[.26, 2.4, 3.68], [.26, 2.6, 3.66], [.25, 2.74, 3.5], [.27, 2.8, 3.2], [1, 2.8, .5], [1.1, 2.8, .2], [1.32, 2.8, .02], [2.6, 2.78, 0], [5.1, 2.8, 0], [8.4, 2.79, 0], [9, 2.72, .02], [9.16, 2.4, .02], [9.16, .1, .02]], .1, .04), flange(1.4, 2.8, 0), flange(4, 2.79, 0), flange(6.6, 2.8, 0), flange(9.16, 1.4, .02, 'y'), part('post', '#8f4c38', [9.16, .06, .04], [.22, .12, .22], {round: .03, blend: .02}), flange(.6, 2.8, 2, 'z'),
      flange(8.1, 2.79, 0)];
  }, {cell: .04});
  // The valve stands on this manifold; the lever itself belongs to the puzzle.
  stand(spot(520, 594), 'cellar-manifold', () => [box('#77788a', [0, .1, 0], [2.1, .22, 1.36], {round: .07}), box('#8b8c9c', [0, .23, 0], [1.86, .1, 1.12], {round: .05, blend: .03}), rope('#c46d4a', [[-.88, .2, -.3], [-.88, .74, -.3], [-.62, .86, -.34], [.62, .86, -.34], [.88, .74, -.3], [.88, .2, -.3]], .1, .05), ...[-.4, .4].map(x => part('post', '#8f4c38', [x, .86, -.34], [.15, .09, .15], {turn: [0, 0, Math.PI / 2], blend: .015})), ...both(s => [post('#8f4c38', [s * .88, .32, -.3], .16, .1, {blend: .02}), ball(BRASS, [s * .72, .3, .38], [.06, .04, .06], {blend: .01})])], {cell: .028});

  // Beside the door: tubs of poster paint, and a banner for the show.
  stand(spot(966, 424, -.2), 'paint-tubs', () => [['#e58e80', -.3, 0, .02], ['#8fc6b4', .28, 0, .06], ['#f2c767', -.02, .42, .02], ['#b8a2d6', -.02, 0, .5]].flatMap(([c, x, y, z]) => [post('#e9e2d6', [x, y + .2, z], .23, .4, {round: .03, blend: .006}), post(c, [x, y + .22, z], .238, .2, {round: .02, blend: .006}), post('#cfc6ba', [x, y + .41, z], .245, .05, {round: .02, blend: .006}), rope(c, [[x + .17, y + .4, z + .14], [x + .2, y + .26, z + .15]], .035, .02)]), {cell: .024});
  const tape = strungArt(3.3, ['#e58e80', '#f2c767', '#8fc6b4', '#b8a2d6', '#f3a9b7'], {sag: .2}); const tie = spot(824, 394); tape.position.set(0, 3.42, .22); tie.add(tape);
  // Lost and found: a willow basket with a bear looking out of it.
  stand(spot(1022, 724, -.75), 'lost-and-found', () => [lathe('#c99a63', [[.66, .6], [.4, .56], [.06, .46], [0, .44]]), lathe('#7b5540', [[.72, .52], [.5, .5], [.4, .44]], {carve: true}), hoop('#dcb27a', [0, .67, 0], .59, .055), ...[.18, .36, .52].map((y, i) => hoop(i % 2 ? '#b98450' : '#d8ab70', [0, y, 0], .5 + y * .16, .034)),
    ball('#c68f62', [-.12, .74, .02], [.24, .22, .2], {blend: .03}), ball('#c68f62', [-.12, 1.06, .06], [.21, .19, .18], {blend: .02}), ...both(s => [ball('#c68f62', [-.12 + s * .16, 1.22, .04], [.075, .075, .05], {blend: .02}), ball('#4a322c', [-.12 + s * .075, 1.1, .23], .022, {blend: .003})]), ball('#efd2a8', [-.12, 1.02, .22], [.09, .07, .05], {blend: .012}), ball('#4a322c', [-.12, 1.05, .27], [.025, .02, .015], {blend: .003}),
    rope('#e2706a', [[.42, .5, -.1], [.36, 1.0, -.2], [.3, 1.52, -.3]], .05, .02), rope('#8a5d45', [[.3, 1.5, -.3], [.24, 1.68, -.34], [.14, 1.64, -.34]], .03, .015), rope('#8fb6dc', [[.1, .7, .36], [.34, .78, .46], [.5, .6, .52], [.56, .28, .56]], .09, .04), ball('#f2c767', [.3, .78, .16], .17, {blend: .012})], {cell: .024});
  // Folded show chairs leaning together.
  stand(spot(1030, 560, -1.05), 'show-chairs', () => [0, .2, .4].flatMap((d, i) => { const c = ['#e2a06a', '#d98f7a', '#e8b676'][i], lean = z => d + z; return [...both(s => [rope(c, [[s * .32, 0, lean(.42)], [s * .3, 1.32, lean(-.02)]], .042, .02)]), box(c, [0, 1.16, lean(.03)], [.62, .24, .06], {turn: [-.32, 0, 0], round: .025, blend: .015}), box(c, [0, .6, lean(.23)], [.6, .46, .055], {turn: [-.32, 0, 0], round: .025, blend: .015}), rope(c, [[-.3, .24, lean(.34)], [.3, .24, lean(.34)]], .032, .02)]; }), {cell: .026});
  // Bramble's bucket, tipped over in its own ring of fizz.
  const spill = spot(795, 745); mark(spill, 'basement-mop-bucket', .3, .9, -.3); puddle(spill, 2.1, 1.5, 2);  bubbles(spill, -.4, .12, .12, 2, {n: 30, wide: .55, rise: 1, name: 'soda-bubbles', size: 1.05, foam: Array.from({length: 44}, (_, i) => { const a = i * 2.4, q = .1 + .36 * Math.sqrt(i / 44); return [.12 + Math.cos(a) * q * 1.75, .02 - q * .16, .08 + Math.sin(a) * q * .8, .022 + (i * 5 % 7) * .006]; })});
  stand(spill, 'soda-pour', () => [{...tube('#a274d2', [[.12, .36, -.22, .15], [-.04, .33, -.12, .17], [-.2, .2, .0, .17], [-.36, .08, .1, .22]], {blend: .1}), blend: .1}, ball('#a274d2', [-.42, .07, .16], [.4, .1, .28], {blend: .14}), ball('#8457b4', [-.1, .05, .34], [.3, .07, .2], {blend: .12}), ball('#8457b4', [-.72, .04, .3], [.2, .05, .15], {blend: .1}), ball('#cda9ee', [-.34, .15, .1], [.2, .06, .14], {blend: .08}), ...[[-.5, .16, .2, .07], [-.3, .2, .16, .05], [-.16, .14, .3, .06], [-.62, .11, .28, .045], [-.08, .37, -.08, .04]].map(([x, y, z, q]) => ball('#e2cbf8', [x, y, z], q, {blend: .012}))], {cell: .018});
  stand(spill, 'mop-bucket', () => { const tip = new T.Matrix4().compose(new T.Vector3(.36, .27, -.34), new T.Quaternion().setFromEuler(new T.Euler(0, .5, 1.28, 'YXZ')), new T.Vector3(1, 1, 1)), bucket = [lathe('#8fb0b8', [[.46, .3], [.4, .29], [.03, .22], [0, .21]]), lathe('#5d737c', [[.52, .25], [.3, .23], [.1, .19]], {carve: true, blend: .01}), hoop('#c5d6d8', [0, .46, 0], .295, .026), hoop('#c5d6d8', [0, .16, 0], .25, .018), rope('#8d6a58', [[.29, .43, 0], [.2, .3, .28], [0, .26, .34], [-.2, .3, .28], [-.29, .43, 0]], .02, .01)].map(p => ({...p, matrix: tip.clone().multiply(p.matrix)}));
    return [...bucket, rope('#c89a68', [[-.5, .13, .5], [.2, .16, .16], [.95, .2, -.2]], .034, .01), ...Array.from({length: 9}, (_, i) => rope(i % 2 ? '#f6ead2' : '#e5d3b4', [[-.46, .13, .48], [-.7, .11, .46 + (i - 4) * .04], [-.96 - (i % 2) * .05, .05, .52 + (i - 4) * .075]], .052, .03)), ball('#e2706a', [-.47, .14, .49], [.09, .08, .09], {blend: .02})]; }, {cell: .021});
  lay(spill, 'show-schedule', .62, .46, (b, g, W, H) => { b.shape(() => { g.moveTo(.03, .05); g.lineTo(W * .6, .02); g.lineTo(W - .03, .07); g.lineTo(W - .05, H - .04); g.lineTo(W * .3, H - .02); g.lineTo(.02, H - .07); g.closePath(); }, '#fff9ea', .012); b.text('SHOW', W / 2, .13, .4, .1, '#b4584e'); for (let i = 0; i < 3; i++) b.line(.1, .22 + i * .065, W - .12 - i * .06, .22 + i * .065, .012, .6); }, {y: .06, density: 330}).position.set(-1.25, .06, -.3);
  pool(spot(690, 640), '#ffbd62', 10.5, 7.2, {power: 13, reach: 7.5, strength: .8}); lantern(spot(752, 392), {y: 1.75, wall: true, s: 1.25}); lantern(spot(420, 420), {y: 2.32, power: 1.6}); lantern(spot(1010, 640), {power: 2});
  return placeNpcs(scene, area);
}

function gearhouse(scene, area) {
  const theme = {...FLOOR_THEMES.clubhouse, palette: ['#e2c39e', '#d6b48d', '#ecd3b0', '#946c54'], wall: 0xe2c8a5, trim: 0x7a5546, wainscot: 0xb58d6c, outer: 0xecdac0};
  const {base, spot} = shell(scene, area, [[402, 396], [1144, 396], [1212, 650], [1204, 884], [322, 884], [326, 650]], theme, ['mill-yard'], 2.7);
  clad(scene, base, 'gearhouse', millWall(['#e6cdab', '#dcc09d', '#edd8b8', '#d3b592'], .32), yardView);
  const wheels = [], turning = (wheel, rate) => { wheels.push([wheel, rate, wheel.rotation.z]); return wheel; };
  // The great gear, gold and red, turning in its pit so the whole wheel is in view.
  const train = spot(628, 545); lay(train, 'gear-pit', 4.6, 1.3, (b, g, W, H) => { b.shape(() => g.roundRect(.02, .02, W - .04, H - .04, .08), '#8a5d45', .03); g.fillStyle = '#3f2e3a'; g.fillRect(.2, .2, W - .4, H - .4); b.wash(W / 2, H / 2, 1.2, '#8a5548', .6, .3); }, {y: .045, density: 160});
  turning(gear(train, 'great', 1.9, 26, .34, {y: 1.42, z: 0}, {rim: '#e0a04c', tooth: '#f6d592', hub: '#b9503f'}), .22); turning(gear(train, 'pinion', .7, 10, .3, {x: -2.3, y: 2.48, z: -.02}, {rim: '#8f6050', tooth: '#d9b98c', spokes: 4}), -.572);
  stand(train, 'gear-cradle', () => [...both(s => [box(DARK, [0, .13, s * .62], [4.7, .28, .24], {round: .07}), rope(DARK, [[s * .95, .1, .6], [0, 1.36, .5]], .095, .05)]), part('post', IRON, [0, 1.42, .4], [.13, .5, .13], {turn: UP, blend: .03}), part('post', BRASS, [0, 1.42, .68], [.17, .1, .17], {turn: UP, round: .03, blend: .02}), ...both(s => [rope(DARK, [[-2.3 + s * .4, 0, -.5], [-2.3, 2.44, -.34]], .085, .05)]), part('post', IRON, [-2.3, 2.48, -.2], [.1, .5, .1], {turn: UP, blend: .03})], {cell: .036});
  gooWheel(train, 3, {y: 1.42, R: 1.9, thick: .34, teeth: 26, tooth: {r: 1.9, size: [.23, .165, .23]}, from: -.35, to: 1.3, spokes: [[0, .5], [tau / 6, .5]], drips: [[-.18, .3], [.2, .5, 1.1], [.45, .34], [.72, .6, 1.2], [1.2, .5, 1.1]]});
  gooWheel(train, 5, {x: -2.3, y: 2.48, z: -.02, R: .7, thick: .3, teeth: 10, tooth: {r: .73, size: [.14, .14, .2]}, from: .9, to: 2.7, spokes: [[Math.PI / 2, .55]], drips: [[1.05, .3, .8], [2.1, .42], [2.55, .24, .8]], cell: .024, rise: .7});
  { const glow = new T.PointLight('#ffcf85', 12, 7, 1.5); glow.position.set(.3, 2.6, 2.6); train.add(glow); }

  // Millstones in their tub, the hopper above, flour everywhere.
  const mill = spot(432, 584); stand(mill, 'mill-stones', () => [post('#a9764f', [0, .27, 0], 1.32, .54, {round: .06}), ...round(18, a => [box('#7d5743', [Math.cos(a) * 1.325, .27, Math.sin(a) * 1.325], [.03, .5, .03], {turn: [0, -a, 0], carve: true, blend: .012})]), ...[.13, .43].map(y => hoop(IRON, [0, y, 0], 1.325, .04)), ball(FLOUR, [0, .55, 0], [1.24, .1, 1.24], {blend: .05}), post('#c9bfb9', [0, .74, 0], 1.02, .3, {round: .07, blend: .03}), post('#b8adab', [0, 1.02, 0], .98, .24, {round: .08, blend: .012}), hoop('#d8cec4', [0, 1.02, 0], .985, .03),
    ...round(12, a => [box('#978c8e', [Math.cos(a) * .62, 1.15, Math.sin(a) * .62], [.55, .05, .035], {turn: [0, -a - .35, 0], carve: true, blend: .02})]), post('#5b4a4c', [0, 1.14, 0], .17, .14, {carve: true, blend: .03}), part('ring', IRON, [.62, 1.2, .2], [.11, .11, .11], {tube: .26, blend: .02}),
    ball(FLOUR, [.86, .12, 1.12], [.52, .17, .36], {blend: .12}), ball(FLOUR, [.4, .06, 1.42], [.5, .08, .3], {blend: .1}), box(PALE, [.86, .5, 1.22], [.42, .07, .5], {turn: [.5, 0, 0], round: .03, blend: .03}),
    ...both(s => [rope(DARK, [[s * 1.06, .5, -.5], [s * .92, 1.9, -.3]], .075, .04), rope(DARK, [[s * 1.06, .5, .5], [s * .92, 1.9, .3]], .075, .04)]), ...both(s => [rope(OAK, [[-.98, 1.86, s * .32], [.98, 1.86, s * .32]], .07, .04)])], {cell: .034});
  stand(mill, 'mill-hopper', () => [{...part('post', '#cf9f6b', [0, 2.12, 0], [.2, .82, .2], {top: 3.5, round: .04})}, {...part('post', '#8d5f45', [0, 2.24, 0], [.17, .78, .17], {top: 3.6, carve: true, blend: .02})}, hoop('#e0b684', [0, 2.51, 0], .7, .055), hoop(IRON, [0, 2.02, 0], .4, .03), ball('#d9a94e', [0, 2.4, 0], [.6, .13, .6], {blend: .03}), ball('#e2b65c', [.05, 2.5, .02], [.34, .15, .32], {blend: .1}), post('#a9764f', [0, 1.62, 0], .13, .36, {blend: .03})], {cell: .026});
  lay(mill, 'flour-drift', 6.4, 4.4, (b, g, W, H) => { for (let i = 0; i < 60; i++) { const a = b.r() * tau, q = Math.sqrt(b.r()); b.wash(W / 2 + Math.cos(a) * q * W * .38, H / 2 + Math.sin(a) * q * H * .36, .3 + b.r() * .6, '#fffaf0', .3, .7); } }, {soft: true, y: .03});

  // Flour chest under the chute, and the jammed governor gear Fae can inspect.
  const chute = spot(768, 436); stand(chute, 'grain-chute', () => [box('#b98257', [.55, .46, .1], [1.5, .86, .98], {round: .06}), box('#6d4a3c', [.55, .86, .1], [1.28, .5, .76], {round: .05, carve: true, blend: .02}), ...[-.05, 1.15].map(x => box(IRON, [x, .46, .59], [.1, .86, .05], {round: .02, blend: .01})), ball(BRASS, [.55, .66, .6], [.09, .07, .04], {blend: .01}),
    {...box('#c99565', [-.16, 2.3, .06], [.62, 2.5, .5], {turn: [0, 0, .5], round: .05})}, box('#8a5d45', [-.16, 2.3, .3], [.4, 2.62, .22], {turn: [0, 0, .5], carve: true, blend: .02})], {cell: .028});
  stand(chute, 'chute-hatch', () => [box(DARK, [-.86, 3.5, .06], [.98, .82, .84], {round: .06}), box('#c99565', [-.86, 3.5, .5], [.74, .58, .08], {round: .03, blend: .02}), ...[-.2, .2].map(y => box(IRON, [-.86, 3.5 + y, .55], [.8, .07, .04], {round: .015, blend: .01})), ...both(s => [rope(DARK, [[-.86 + s * .36, 3.14, .34], [-.86 + s * .36, 2.62, -.18]], .06, .03)])], {cell: .028});
  stand(chute, 'flour-fall', () => [{...tube(FLOUR, [[-.7, 3.24, .34, .1], [-.2, 2.33, .34, .13], [.24, 1.52, .35, .14], [.42, 1.24, .33, .12], [.54, 1, .27, .12], [.56, .82, .2, .24]], {blend: .1}), blend: .1}, ball(FLOUR, [.55, .72, .12], [.58, .16, .32], {blend: .12}), ball(FLOUR, [.55, .83, .16], [.34, .13, .24], {blend: .14}), ...round(9, (a, i) => [ball('#fffaf0', [.55 + Math.cos(a) * .36, .9 + (i % 3) * .06, .18 + Math.sin(a) * .22], .035 + (i % 2) * .015, {blend: .01})])], {cell: .026});
  const jam = spot(812, 600); mark(jam, 'gearhouse-gears', 0, 1.35, 0); stand(jam, 'gear-stand', () => [post(DARK, [0, .08, 0], .62, .16, {blend: .05}), post(OAK, [0, .4, 0], .17, .7, {top: .8, blend: .08}), ...round(4, a => [rope(DARK, [[Math.cos(a + .8) * .5, .12, Math.sin(a + .8) * .5], [Math.cos(a + .8) * .12, .52, Math.sin(a + .8) * .12]], .055, .04)])], {cell: .028});
  turning(gear(jam, 'governor', .68, 12, .2, {y: .86, flat: true}, {rim: '#6f9a94', tooth: '#a9ccc2', spokes: 4}), .4); gooWheel(jam, 4, {y: .86, R: .68, thick: .2, teeth: 12, tooth: {r: .71, size: [.13, .12, .14]}, from: -1.75, to: -.1, spokes: [[-Math.PI / 4, .6]], drips: [[-1.5, .3], [-1.12, .46, 1.1], [-.7, .28], [-.35, .36, .9]], flat: true, cell: .022, rise: .8}); fizz(jam, {x: -.62, y: 0, z: .5, s: .9}, 6);

  // A knee rail keeps feet clear of the works; the chime notes are chalked on its beam.
  for (const px of [440, 535, 725, 820]) stand(spot(px, 668), 'work-rail', () => [...both(s => [post(DARK, [s * 1.02, .36, 0], .085, .74, {blend: .03}), ball(PALE, [s * 1.02, .77, 0], .1, {blend: .02})]), rope('#e4d0a4', [[-1.02, .62, .02], [-.5, .5, .03], [0, .46, .03], [.5, .5, .03], [1.02, .62, .02]], .035, .02), rope(OAK, [[-1.02, .2, 0], [1.02, .2, 0]], .045, .03)], {cell: .024});
  const chalk = spot(628, 672); mark(chalk, 'gearhouse-flour-notes', 0, 1.45, 0); placard(chalk, 'chime-notes', 1.9, .62, (b, g, W, H) => { g.fillStyle = '#6a5049'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) b.wash(b.r() * W, b.r() * H, .3, '#fff5e2', .16); [['#8fc0ee', Math.PI], ['#f08a7e', -Math.PI / 2], ['#f6d568', 0], ['#97cf86', Math.PI / 2]].forEach(([c, turn], i) => { g.save(); g.translate(.32 + i * .42, H / 2); g.rotate(turn); g.globalAlpha = .95; g.strokeStyle = c; g.lineWidth = .06; g.beginPath(); g.moveTo(-.13, 0); g.lineTo(.13, 0); g.moveTo(.03, -.11); g.lineTo(.14, 0); g.lineTo(.03, .11); g.stroke(); g.restore(); }); }, {foot: .42});

  // The way up, sacks waiting to follow, and grain by the door.
  stand(spot(1108, 496), 'loft-ladder', () => [...both(s => [rope(OAK, [[s * .4, 0, .42], [s * .38, 2, -.72], [s * .36, 4.5, -2.1]], .07, .03)]), ...Array.from({length: 12}, (_, i) => { const y = .32 + i * .36, u = y / 4.5; return rope(PALE, [[-.4, y, .42 - 2.52 * u], [.4, y, .42 - 2.52 * u]], .05, .025); })], {cell: .03});
  sacks(spot(1168, 640, -.55), {}); sack(spot(1184, 760, -.4), {s: .9}); barrel(spot(860, 414), {}); sacks(spot(366, 640, .5), {}); barrel(spot(350, 760), {s: .95}); sack(spot(344, 836, .6), {s: .85});
  stand(spot(1052, 414), 'grain-scoop', () => [lathe('#c99a63', [[.52, .42], [.1, .34], [0, .32]]), hoop('#dcb27a', [0, .52, 0], .42, .04), ball('#f0cf7e', [0, .5, 0], [.36, .16, .36], {blend: .02}), rope(OAK, [[.1, .62, .1], [.36, .98, .02]], .04, .02), ball('#cfd4d6', [.04, .6, .12], [.14, .07, .1], {blend: .02})], {cell: .024});
  // Underfoot: years of flour, the way everyone walks, and the hatch to the wheel pit.
  lay(spot(980, 600), 'floor-tracks', 7.4, 1.7, tracks, {soft: true, seed: 5, y: .036}).rotation.y = 1.25; lay(spot(610, 772), 'floor-tracks-west', 9, 1.9, tracks, {soft: true, seed: 12, y: .036});
  lay(spot(930, 768), 'pit-hatch', 2.5, 1.9, (b, g, W, H) => { b.shape(() => g.roundRect(.03, .03, W - .06, H - .06, .06), '#a97c57', .022); for (let i = 0; i < 6; i++) b.board(.15 + i * (W - .3) / 6, .15, (W - .3) / 6 - .012, H - .3, ['#d6ab7c', '#cc9f70', '#dfb78a'][i % 3], {pen: .016}); for (const y of [.42, H - .56]) b.shape(() => g.roundRect(.2, y, W * .5, .13, .04), '#6b747d', .02); g.globalAlpha = 1; g.strokeStyle = '#59626b'; g.lineWidth = .06; g.beginPath(); g.arc(W * .8, H / 2, .16, 0, tau); g.stroke(); b.shape(() => g.roundRect(W * .8 - .07, H / 2 - .24, .14, .1, .03), '#59626b', .012); }, {y: .04, density: 200});
  lay(spot(1050, 690), 'spilled-straw', 2.6, 1.7, straw, {soft: true, seed: 21, y: .038, density: 200}); lay(spot(470, 730), 'spilled-straw-west', 2, 1.2, straw, {soft: true, seed: 8, y: .038, density: 200});
  // Tools along the near edge and the wall, clear of the walk.
  stand(spot(760, 866), 'floor-broom', () => [rope(OAK, [[-1.3, .1, .1], [.7, .16, -.06]], .04, .02), rope('#c4584f', [[.7, .16, -.06], [.82, .16, -.07]], .075, .02), ...Array.from({length: 9}, (_, i) => rope(i % 2 ? '#e8c36c' : '#cfa24c', [[.82, .15, -.07], [1.1, .12, -.09 + (i - 4) * .035], [1.36, .07, -.1 + (i - 4) * .075]], .035, .02))], {cell: .022});
  stand(spot(1120, 866, .2), 'flour-tub', () => [lathe('#c79566', [[.5, .5], [.46, .52], [.05, .42], [0, .42]]), lathe('#8d5f45', [[.6, .44], [.3, .42], [.22, .4]], {carve: true}), hoop(IRON, [0, .38, 0], .505, .03), hoop(IRON, [0, .14, 0], .455, .03), ball(FLOUR, [0, .34, 0], [.42, .14, .42], {blend: .04})], {cell: .024});
  pool(spot(950, 452), '#fff3cc', 4.6, 3.4, {power: 3, reach: 5, y: 1.8, strength: .7}); lantern(spot(1052, 402), {y: 1.75, wall: true, s: 1.25}); lantern(spot(826, 402), {y: 1.75, wall: true, s: 1.25}); pool(spot(950, 640), '#ffcf88', 6, 4.6, {power: 4, strength: .3});
  const npc = placeNpcs(scene, area);
  return {...npc, wheels};
}

const LOFT_VIEW = seed => (b, g, W, H) => {
  const {r} = b; const arch = q => { g.moveTo(q, H - q); g.lineTo(q, W / 2); g.arc(W / 2, W / 2, W / 2 - q, Math.PI, 0); g.lineTo(W - q, H - q); g.closePath(); };
  b.shape(() => arch(.02), '#a5714e', .026); g.save(); g.beginPath(); arch(.17); g.clip();
  const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#a9d6ea'); f.addColorStop(.62, '#fff0cf'); f.addColorStop(1, '#ffe3b5'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) b.wash(r() * W, H * (.16 + .26 * r()), .25 + r() * .3, '#fffdf6', .85, .45);
  ['#bdd8c4', '#9fc79a', '#86b57e'].forEach((c, k) => { g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + .1; x += .1) g.lineTo(x, H * (.56 + k * .08) + .1 * Math.sin(x * 2.1 + seed + k * 2)); g.lineTo(W, H); g.fill(); });
  for (let i = 0; i < [4, 0, 2][Math.floor(seed / 3)]; i++) { const x = W * (.12 + i * .25) + r() * .1, y = H * (.8 + (i % 2) * .07), s = .22 + r() * .07; b.shape(() => g.rect(x - s * .8, y - s * .5, s * 1.6, s * 1.6), '#fbeed5', .012); b.shape(() => { g.moveTo(x - s * 1.15, y - s * .45); g.lineTo(x, y - s * 1.45); g.lineTo(x + s * 1.15, y - s * .45); g.closePath(); }, ['#db8a78', '#6fa0a8', '#c9786f', '#8fac72'][(i + seed) % 4], .014); b.shape(() => g.rect(x - s * .2, y, s * .4, s * .45), '#ffd98a', .01); }
  g.restore(); g.globalAlpha = 1; b.board(W / 2 - .045, .16, .09, H - .32, '#b98259'); b.board(.15, H * .5, W - .3, .09, '#b98259'); g.beginPath(); arch(.17); g.globalAlpha = .7; g.strokeStyle = PEN; g.lineWidth = .02; g.stroke(); g.globalAlpha = 1;
};
function loft(scene, area) {
  const theme = {...FLOOR_THEMES.clubhouse, palette: ['#e8cba6', '#dcbb94', '#f0d9b8', '#987058'], wall: 0xe9d2b0, trim: 0x8d5f46, wainscot: 0xc18f61, outer: 0xf0d9ba};
  const {base, spot} = shell(scene, area, [[212, 348], [1056, 348], [1124, 640], [1116, 812], [134, 812], [128, 640]], theme, ['mill-gearhouse'], 2.7);
  clad(scene, base, 'loft', millWall(['#ecd6b4', '#e2c9a6', '#f3e1c2', '#d9bd9a']), stairsDown);
  // Sun through three arched windows, over the rooftops.
  for (const [i, px] of [330, 545, 735].entries()) {
    const w = spot(px, 353); hang(w, `loft-window${i}`, 1.7, 2.15, LOFT_VIEW(i * 3 + 1), {y: .86, z: .1, glow: .32, density: 220, seed: i + 4});
    stand(w, 'loft-sill', () => [{...box('#b17c55', [0, .79, .2], [2.06, .13, .42], {round: .05}), lift: -.01}, ...both(s => [rope(DARK, [[s * .78, .72, .3], [s * .78, .42, .1]], .05, .03)])], {cell: .028});
    const sun = lightSpill(1.9, 4.6); sun.position.set(-.3, .05, .5); w.add(sun);
  }
  stand(spot(326, 361), 'sill-geranium', () => [post('#cf7f5f', [0, .97, 0], .12, .24, {top: 1.3, blend: .02}), hoop('#de9574', [0, 1.09, 0], .155, .025), ...round(7, (a, i) => [rope('#7fa860', [[0, 1.1, 0], [Math.cos(a) * .14, 1.24, Math.sin(a) * .1], [Math.cos(a) * .22, 1.3 + (i % 2) * .09, Math.sin(a) * .13]], .018, .012), ball(i % 2 ? '#e2706a' : '#8fb56c', [Math.cos(a) * .22, 1.34 + (i % 2) * .09, Math.sin(a) * .13], [.08, .06, .07], {blend: .01})])], {cell: .017, z: .12});

  // The bell in its frame over the well, at the heart of the loft.
  const well = spot(550, 662); lay(well, 'bell-well', 3.9, 3.5, (b, g, W, H) => { const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#4d3440'); f.addColorStop(.6, '#7a5248'); f.addColorStop(1, '#a87854'); g.fillStyle = f; g.fillRect(0, 0, W, H); for (const s of [0, 1]) b.shape(() => { const x = s ? W : 0, k = s ? -1 : 1; g.moveTo(x, 0); g.lineTo(x + k * .5, .8); g.lineTo(x + k * .5, H); g.lineTo(x, H); g.closePath(); }, '#8f6350', .016); b.board(.5, .3, W - 1, .5, '#94674f'); b.wash(W * .4, H * .55, 1, '#e0a066', .4, .7); for (let i = 0; i < 5; i++) b.board(W * .16, H * (.3 + i * .12), W * .46, H * .115, ['#75504a', '#694641'][i % 2], {pen: .012}); for (let i = 0; i < 4; i++) { g.save(); b.board(0, i ? (i === 1 ? H - .16 : 0) : 0, i < 2 ? W : .16, i < 2 ? .16 : H, '#b98259', {pen: .022}); if (i === 3) b.board(W - .16, 0, .16, H, '#b98259', {pen: .022}); g.restore(); } for (const u of [0, 1]) b.line(W * (.66 + u * .16), .02, W * (.685 + u * .11), H * .74, .1, 1, '#d6a872'); for (let i = 0; i < 7; i++) { const v = i / 7; b.line(W * (.662 + v * .023), H * (.07 + v * .66), W * (.818 - v * .023), H * (.07 + v * .66), .07, 1, ['#e8c593', '#c9a074', '#a37d5e'][Math.floor(i / 2.4)]); } }, {y: .04});
  stand(well, 'bell-frame', () => { const X = 2.26, Z = 1.98; return [...both(s => [-1, 1].flatMap(t => [rope(OAK, [[s * X, 0, t * Z], [s * (X - .16), 1.8, t * (Z - .5)], [s * (X - .34), 3.32, t * .34]], .105, .06), ball(DARK, [s * X, .08, t * Z], [.27, .12, .27], {blend: .06}), rope(DARK, [[s * (X - .2), 2.0, t * (Z - .6)], [s * 1.2, 3.16, 0]], .07, .04)])), {...box(DARK, [0, 3.36, 0], [4.5, .32, .42], {round: .09, blend: .06}), lift: .05}, ...both(s => [box(OAK, [s * (X - .32), 3.24, 0], [.32, .28, 1.1], {round: .07, blend: .05}), box(IRON, [s * .8, 3.02, 0], [.17, .42, .3], {round: .05, blend: .02})]),
    // A red rope, sagging post to post, keeps feet back from the drop.
    ...both(t => [rope('#bf4f45', [[-X, .98, t * Z * .86], [-X * .5, .74, t * Z * .9], [0, .66, t * Z * .92], [X * .5, .74, t * Z * .9], [X, .98, t * Z * .86]], .058, .03)]), ...both(s => [rope('#bf4f45', [[s * X * .96, .98, -1.7], [s * X * .98, .68, 0], [s * X * .96, .98, 1.7]], .058, .03)])]; }, {cell: .04});
  // The bell is strapped to an oak headstock that rocks in two iron hangers.
  mark(well, 'mill-brass-bell', 0, 2.7, .3); const swing = new T.Group(); swing.position.y = 2.9; well.add(swing); const cup = new T.Group(); cup.position.y = -.12; swing.add(cup); bellClay(cup, 'loft', 1.55, {own: false});
  stand(swing, 'bell-yoke', () => [box(OAK, [0, .04, 0], [1.3, .26, .34], {round: .08}), ball(OAK, [0, .16, 0], [.36, .12, .16], {blend: .06}), post(IRON, [0, -.16, 0], .15, .16, {round: .03, blend: .02}), post(IRON, [0, -.27, 0], .26, .07, {round: .03, blend: .02}), ...both(s => [box(IRON, [s * .3, .02, 0], [.09, .3, .39], {round: .02, blend: .004}), part('post', IRON, [s * .74, .04, 0], [.055, .24, .055], {turn: [0, 0, Math.PI / 2], blend: .02})])], {cell: .026});
  stand(well, 'mill-fizz7', () => [...[[.42, .3], [1.12, .36]].flatMap(([x, w]) => [box(SODA.mid, [x, 3.38, 0], [w * 1.5, .4, .52], {round: .17, blend: .1}), ball(SODA.mid, [x - w * .75, 3.42, .05], [w * .5, .13, .22], {blend: .14}), ball(SODA.mid, [x + w * .75, 3.4, .03], [w * .45, .15, .23], {blend: .14})]), {...tube(SODA.mid, [[.5, 3.53, .08, .06], [.78, 3.525, .1, .045], [1.05, 3.53, .08, .06]], {blend: .06}), blend: .06}, ...[[.26, .4, .055], [.44, .26, .05], [.6, .62, .06], [.92, .34, .05], [1.12, .74, .062], [1.34, .32, .045]].flatMap(([x, len, q]) => drip(x, 3.28, .26, len, q))], {cell: .026});
  { const r = random(77); bubbles(well, .85, 3.62, .05, 7, {wide: .6, rise: 1, foam: Array.from({length: 56}, (_, i) => { const u = (i % 2 ? .27 : -.43) + (r() - .5) * (i % 2 ? .62 : .5); return i < 26 ? [u, -.38 + r() * .14, .225, .02 + r() * .03] : [u, -.05 + r() * .03, -.02 + r() * .22, .022 + r() * r() * .06]; })}); }
  { const at = (y, q, a) => [Math.cos(a) * q, y, Math.sin(a) * q], runs = [[.1, -.72, .055], [.55, -.98, .065], [1.0, -.7, .055], [1.4, -1.12, .072], [1.9, -.8, .06], [2.35, -.95, .06]], wide = y => y > -.41 ? .33 + (-.25 - y) * .62 : y > -.78 ? .43 + (-.41 - y) * .19 : y > -1.05 ? .5 + (-.78 - y) * .42 : .62 + (-1.05 - y) * 1.1;
    stand(cup, 'mill-fizz11', () => [{...tube(SODA.mid, Array.from({length: 12}, (_, i) => [...at(-.27, .3, i / 11 * 2.5), .1]), {blend: .1}), blend: .1}, ...runs.flatMap(([a, low, q]) => { const n = 7, path = Array.from({length: n}, (_, i) => { const y = -.27 + (low + .27) * i / (n - 1); return [...at(y, wide(y), a), q * (1.45 - i / (n - 1) * .85)]; }); return [{...tube(SODA.mid, path, {blend: .09}), blend: .09}, ball(SODA.mid, at(low - .03, wide(low) + .02, a), [q * 1.05, q * 1.35, q * 1.05], {blend: .05})]; })], {cell: .022});
    bubbles(cup, 0, -.2, 0, 11, {n: 12, wide: .4, rise: .8, foam: runs.flatMap(([a, low, q]) => [0, .22, .5].map((u, i) => { const y = -.3 + (low + .3) * u, p = at(y, wide(y) + q * 1.25, a + (i - 1) * .06); return [p[0], y + .2, p[2], .02 + i * .008]; }))}); }

  // Bram's ledger on a barrel stand, his grain, and the hoist that lifts it.
  const desk = spot(300, 628); mark(desk, 'mill-loft-ledger', 0, 1.15, 0); stand(desk, 'ledger-stand', () => [post(DARK, [0, .06, 0], .3, .12, {blend: .04}), post(OAK, [0, .42, 0], .1, .74, {blend: .06}), box('#b57f54', [0, .86, 0], [.92, .09, .66], {turn: [.28, 0, 0], round: .04, blend: .03}), box('#8d4f4a', [0, .925, .01], [.8, .05, .54], {turn: [.28, 0, 0], round: .02, blend: .006}), ...both(s => [box('#fff6e2', [s * .19, .965, .01], [.37, .07, .48], {turn: [.28, 0, s * -.07], round: .03, blend: .01})])], {cell: .02});
  const page = lay(desk, 'ledger-page', .7, .42, (b, g, W, H) => { g.clearRect(0, 0, W, H); for (const s of [0, 1]) for (let i = 0; i < 5; i++) b.line(.04 + s * W / 2, .07 + i * .07, W / 2 - .06 + s * W / 2 - (i % 3) * .05, .07 + i * .07, .012, .85); b.shape(() => g.arc(W * .72, H * .6, .045, 0, tau), FIZZ, .008); b.shape(() => g.arc(W * .82, H * .4, .028, 0, tau), '#cba6ee', .008); }, {y: 0, density: 420}); page.position.set(0, 1.065, .0); page.rotation.x = .28;
  sacks(spot(176, 560, 1.3), {}); sack(spot(158, 690, .6), {}); sacks(spot(1080, 560, -1.3), {}); sack(spot(1100, 720, -.5), {s: .9});
  stand(spot(232, 392, .2), 'wheat-sheaves', () => [[-.4, 0, .1], [.32, .06, -.12], [-.02, .3, .04]].flatMap(([x, z, t], k) => [...Array.from({length: 11}, (_, i) => { const a = i * 2.4, q = .05 + .02 * (i % 5); return [rope(i % 2 ? '#e8c36c' : '#d9ac55', [[x + Math.cos(a) * q * 1.9, 0, z + Math.sin(a) * q * 1.6], [x + Math.cos(a) * q * .7 + t * .3, .52, z + Math.sin(a) * q * .7], [x + Math.cos(a) * q * 2.3 + t, 1.02 + (i % 3) * .06, z + Math.sin(a) * q * 2]], .034, .018), ball('#f3d886', [x + Math.cos(a) * q * 2.5 + t * 1.1, 1.14 + (i % 3) * .06, z + Math.sin(a) * q * 2.1], [.05, .12, .05], {turn: [0, 0, -Math.cos(a) * .3 - t], blend: .012})]; }).flat(), hoop('#c4584f', [x + t * .3, .52, z], .125 + k * .001, .03)]), {cell: .026});
  stand(spot(1010, 382), 'sack-hoist', () => [box(DARK, [.5, .08, -.2], [.42, .17, .42], {round: .05, blend: .05}), rope(DARK, [[.5, 0, -.2], [.46, 3.5, -.2]], .11, .05), rope(DARK, [[.5, 3.2, -.2], [-.5, 3.3, .3]], .09, .05), rope(OAK, [[.48, 2.4, -.2], [-.1, 3.22, .1]], .06, .04), part('ring', IRON, [-.46, 3.06, .28], [.16, .16, .16], {tube: .3, blend: .02}), rope('#b98a55', [[-.46, 2.95, .28], [-.45, 1.96, .28]], .042, .015), ...moved(sackParts(.86, '#8fae9b'), -.45, 1.12, .28)], {cell: .03});
  // Two doves who live here.
  for (const [px, py, yaw, y] of [[545, 361, .5, .87], [736, 361, -.7, .87]]) stand(spot(px, py, yaw), 'loft-dove', () => [ball('#f6efe6', [0, .15, 0], [.1, .1, .17], {blend: .03}), ball('#fbf6ee', [0, .27, .11], [.075, .075, .075], {blend: .03}), ball('#d9d4e2', [0, .14, -.2], [.06, .03, .12], {turn: [.25, 0, 0], blend: .02}), ...both(s => [ball('#e3deea', [s * .085, .16, -.03], [.03, .07, .14], {blend: .012}), ball('#4a322c', [s * .05, .29, .165], .012, {blend: .002}), rope('#e79a72', [[s * .035, .0, .02], [s * .035, .07, .01]], .012, .006)]), part('cone', '#e8a55c', [0, .26, .2], [.022, .06, .022], {turn: UP, blend: .004})], {cell: .012, y, z: .12});
  barrel(spot(1046, 398), {}); lantern(spot(806, 354), {y: 1.75, wall: true, s: 1.25}); pool(spot(880, 600), '#ffdc9c', 6.4, 4.6, {power: 3.6, strength: .32});
  // Bram's corner: a rag rug to sit on, chaff off the hoist, baskets under the eaves.
  lay(spot(890, 610), 'rag-rug', 4.2, 2.7, (b, g, W, H) => { const {r} = b, C = ['#c9685c', '#efd9a8', '#6f9a94', '#e0a35c', '#8f7fae', '#f3e6c8']; g.beginPath(); g.ellipse(W / 2, H / 2, W * .47, H * .46, 0, 0, tau); g.fillStyle = '#a86a58'; g.fill(); for (let k = 0; k < 9; k++) { const q = 1 - k / 9.4; g.fillStyle = C[k % 6]; g.globalAlpha = 1; g.beginPath(); g.ellipse(W / 2, H / 2, W * .46 * q, H * .45 * q, 0, 0, tau); g.fill(); g.strokeStyle = PEN; g.lineWidth = .014; g.globalAlpha = .4; g.stroke(); const n = Math.round(58 * q) + 8; for (let i = 0; i < n; i++) { const a = i / n * tau, e = q - .05; b.line(W / 2 + Math.cos(a) * W * .46 * (e + .04), H / 2 + Math.sin(a) * H * .45 * (e + .04), W / 2 + Math.cos(a + .05) * W * .46 * (e - .04), H / 2 + Math.sin(a + .05) * H * .45 * (e - .04), .014, .35); } } }, {soft: true, y: .04, density: 190});
  lay(spot(1010, 470), 'hoist-chaff', 2.8, 2.2, straw, {soft: true, seed: 31, y: .036, density: 200}); lay(spot(260, 520), 'sheaf-chaff', 2.4, 1.7, straw, {soft: true, seed: 14, y: .036, density: 200}); lay(spot(760, 740), 'low-chaff', 2.6, .9, straw, {soft: true, seed: 9, y: .036, density: 200});
  for (const [px, py, k] of [[1112, 660, 0], [1090, 792, 1]]) stand(spot(px, py, k), `loft-basket${k}`, () => [lathe('#c99a63', [[.5, .46], [.3, .44], [.05, .35], [0, .34]]), lathe('#7b5540', [[.6, .4], [.34, .38], [.26, .35]], {carve: true}), hoop('#e0b684', [0, .5, 0], .45, .05), ...[.14, .3].map(y => hoop('#b98450', [0, y, 0], .38 + y * .18, .03)), ...round(7, (a, i) => [ball(k ? ['#d9614f', '#e59a4a'][i % 2] : ['#e8c36c', '#d9ac55'][i % 2], [Math.cos(a) * .22, .44 + (i % 2) * .05, Math.sin(a) * .22], .13, {blend: .015})]), ball(k ? '#a9c46e' : '#f3d886', [0, .52, 0], .13, {blend: .015})], {cell: .024});
  stand(spot(850, 796), 'rope-coil', () => [...[0, 1, 2].map(i => hoop('#e4d0a4', [i * .02, .06 + i * .1, 0], .36 - i * .015, .055)), rope('#e4d0a4', [[.36, .06, 0], [.66, .05, .12], [.95, .05, -.04]], .05, .03)], {cell: .024});
  const npc = placeNpcs(scene, area);
  return {...npc, bell: swing, wheels: []};
}

// ---------------------------------------------------------------------------
// The yard: the mill's long face, its wheel, the creek and the ways across it.
// ---------------------------------------------------------------------------
const FACE = {west: 295, east: 1465, z: 160, h: 6.2};
const millFace = doorX => (b, g, W, H) => {
  const {r} = b, Y = y => H - y, stone = 1.15; g.fillStyle = '#f7e6c6'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * 2; i++) b.wash(r() * W, r() * H, .5 + r() * 1, ['#fff8e4', '#efc9a6', '#dcc3d6', '#f6dca6'][i % 4], .24);
  // Weatherboards above, plaster between timbers below.
  for (let y = 0; y < H - 3.7; y += .34) for (let x = -r() * 2; x < W;) { const w = 2.2 + r() * 2.4; b.board(x, y, w, .35, ['#c9986b', '#bd8b5f', '#d3a578', '#b98660'][Math.floor(r() * 4)]); x += w; }
  shade(b, W, Y(3.6), .8, '#7f5a78', .32);
  for (let x = 0; x < W;) { const w = Math.min(W - x, .45 + r() * .45), rows = [[0, .4], [.4, .38], [.78, .37]]; for (const [y, h] of rows) { const k = (y * 3.1 % 1) * .3; b.shape(() => g.roundRect(x + k + .02, Y(y + h) + .015, w - .035, h - .03, .1), ['#cdbdb0', '#bfaea6', '#dacab7', '#c6b1a2', '#b7a9a6'][Math.floor(r() * 5)], .022); b.wash(x + k + w * .3, Y(y + h * .7), .17, '#fff4e0', .5, .6); } x += w; }
  const bays = Math.round(W / 2.6); for (let i = 0; i <= bays; i++) { const x = Math.min(W - .28, i / bays * W - (i ? .14 : 0)); b.board(x, Y(3.7), .28, 2.55, '#a26e4c', {pen: .026}); if (i < bays && i % 3 !== 1) b.shape(() => { const s = i % 2, x0 = x + (s ? 2.4 : .3), k = s ? -1 : 1; g.moveTo(x0, Y(2.7)); g.lineTo(x0 + k * .95, Y(3.66)); g.lineTo(x0 + k * 1.24, Y(3.66)); g.lineTo(x0, Y(2.42)); g.closePath(); }, '#ad7853', .02); }
  b.board(0, Y(3.84), W, .32, '#9a6747', {pen: .028}); b.board(0, Y(stone + .14), W, .24, '#a26e4c', {pen: .026});
  // Windows with shutters and boxes, warm inside.
  for (const x of [2.1, 6.3, 9.6, 17.3, 24.6, 28.2]) { b.shape(() => g.roundRect(x - .62, Y(3.2), 1.24, 1.45, .06), '#8d5f46', .026); b.shape(() => g.roundRect(x - .5, Y(3.08), 1, 1.22, .04), '#ffdc92', .016); b.wash(x - .1, Y(2.5), .5, '#fff6cf', .8); b.line(x, Y(3.08), x, Y(1.86), .055, 1, '#fff0d2'); b.line(x - .5, Y(2.5), x + .5, Y(2.5), .055, 1, '#fff0d2'); for (const s of [-1, 1]) { b.board(x + s * .86 - .22, Y(3.18), .44, 1.42, '#7fa79f', {pen: .02}); b.shape(() => g.arc(x + s * .86, Y(2.5), .07, 0, tau), '#f4d98c', .012); } b.board(x - .78, Y(1.8), 1.56, .28, '#b57d58', {pen: .02}); for (let i = 0; i < 11; i++) { b.shape(() => g.arc(x - .68 + i * .136, Y(1.86 + (i % 2) * .08), .1, 0, tau), '#8fb56c', 0); b.shape(() => g.arc(x - .68 + i * .136, Y(1.95 + (i % 3) * .06), .06, 0, tau), ['#ee7f66', '#f9c3cd', '#f3bd3f'][i % 3], .01); } }
  // Great double doors standing open on lamplight, the mill's name over them.
  { const f = g.createLinearGradient(0, Y(2.9), 0, Y(0)); f.addColorStop(0, '#5b3c40'); f.addColorStop(.6, '#a4704c'); f.addColorStop(1, '#f0c27c'); b.shape(() => { g.moveTo(doorX - 1.35, Y(0)); g.lineTo(doorX - 1.35, Y(2.3)); g.quadraticCurveTo(doorX, Y(3.3), doorX + 1.35, Y(2.3)); g.lineTo(doorX + 1.35, Y(0)); g.closePath(); }, f, .05); b.wash(doorX, Y(.5), 1.1, '#ffe2a0', .8, .7); for (let k = 1; k < 5; k++) b.line(doorX - 1.35 + k * .12, Y(.12 * k * k * .5), doorX + 1.35 - k * .12, Y(.12 * k * k * .5), .018, .4);
    g.save(); g.globalAlpha = .85; g.strokeStyle = '#7b5140'; g.lineWidth = .09; for (const [x, y, q] of [[doorX - .35, 1.2, .46], [doorX + .42, 1.42, .27]]) { g.beginPath(); g.arc(x, Y(y), q, 0, tau); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * tau; g.beginPath(); g.moveTo(x + Math.cos(a) * q, Y(y) + Math.sin(a) * q); g.lineTo(x + Math.cos(a) * (q + .1), Y(y) + Math.sin(a) * (q + .1)); g.stroke(); } } g.restore();
    for (const s of [-1, 1]) { b.board(doorX + s * 1.95 - .55, Y(2.45), 1.1, 2.43, '#6f9a94', {pen: .03}); b.line(doorX + s * 1.95 - .5, Y(.2), doorX + s * 1.95 + .5, Y(2.3), .11, 1, '#f1dfb6'); for (const y of [.5, 1.9]) b.board(doorX + s * 1.95 - .55, Y(y), 1.1, .14, '#5b7f7b', {pen: .016}); } }
  // Creeper climbing out of the wet corner.
  for (const [x0, n] of [[12, 46], [.5, 30], [W - .7, 34]]) for (let i = 0; i < n; i++) { const u = i / n, x = x0 + Math.sin(u * 7) * .4 + (r() - .5) * (1.3 - u * .7), y = .2 + u * 3.9; b.shape(() => g.ellipse(x, Y(y), .15 + r() * .08, .11 + r() * .05, r() * 3, 0, tau), ['#8fb56c', '#a9c578', '#739f5d'][i % 3], .01, .5); }
  { const f = g.createLinearGradient(0, Y(.7), 0, H); f.addColorStop(0, '#8fae7b00'); f.addColorStop(1, '#8fae7b'); g.globalAlpha = .5; g.fillStyle = f; g.fillRect(0, Y(.7), W, .7); g.globalAlpha = 1; }
};
const sideFace = (b, g, W, H) => { const {r} = b; g.fillStyle = '#c9986b'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, 3.4); g.lineTo(W / 2, 0); g.lineTo(W, 3.4); g.lineTo(W, H); g.fill(); g.save(); g.clip(); for (let y = 0; y < H - 1.15; y += .36) for (let x = -r() * 2; x < W;) { const w = 2 + r() * 2; b.board(x, y, w, .37, ['#c9986b', '#bd8b5f', '#d3a578'][Math.floor(r() * 3)]); x += w; } for (let x = 0; x < W; x += .7) for (let k = 0; k < 3; k++) b.shape(() => g.roundRect(x + (k % 2) * .3 - .2, H - (k + 1) * .39 + .02, .66, .36, .1), ['#cdbdb0', '#bfaea6', '#dacab7'][Math.floor(r() * 3)], .02); g.restore(); b.shape(() => g.arc(W / 2, 2.7, .6, 0, tau), '#ffdc92', .06); b.line(W / 2, 2.1, W / 2, 3.3, .07, 1, '#fff0d2'); b.line(W / 2 - .6, 2.7, W / 2 + .6, 2.7, .07, 1, '#fff0d2'); };
const shingles = (b, g, W, H) => { const {r} = b, tall = .42; g.fillStyle = '#b56a58'; g.fillRect(0, 0, W, H); for (let row = 0; row * tall < H + tall; row++) for (let x = -(row % 2) * .27; x < W; x += .54) b.shape(() => { const y = H - row * tall; g.moveTo(x, y - tall * 1.3); g.lineTo(x, y - .12); g.quadraticCurveTo(x + .27, y + .07, x + .54, y - .12); g.lineTo(x + .54, y - tall * 1.3); g.closePath(); }, ['#c97a64', '#bd6d5a', '#d58c71', '#b0665c', '#cf8468'][Math.floor(r() * 5)], .02, .55); for (let i = 0; i < W; i++) b.wash(r() * W, r() * H, .5 + r(), ['#fff0cf', '#8a6a9c', '#93ad72'][i % 3], .2); };

function mill(scene, doorPx) {
  const a = at(FACE.west, FACE.z), c = at(FACE.east, FACE.z), W = c.x - a.x, D = 7, H = FACE.h, g = new T.Group(); g.position.set(a.x + W / 2, 0, a.z); scene.add(g);
  hang(g, 'mill-face', W, H, millFace((doorPx - FACE.west) / 38), {density: 128});
  for (const s of [-1, 1]) hang(g, 'mill-side', D, H + 3.4, sideFace, {x: s * W / 2, z: -D / 2, yaw: s * Math.PI / 2, density: 90}); hang(g, 'mill-back', W, H, (b, k, w, h) => { for (let y = 0; y < h; y += .36) for (let x = -b.r() * 2; x < w;) { const q = 2 + b.r() * 2; b.board(x, y, q, .37, ['#c9986b', '#bd8b5f', '#d3a578'][Math.floor(b.r() * 3)]); x += q; } }, {z: -D, yaw: Math.PI, density: 60});
  const slope = Math.hypot(D / 2 + .7, 3.4 * (D / 2 + .7) / (D / 2)); for (const s of [1, -1]) { const roof = hang(g, 'mill-roof', W + 1.2, slope, shingles, {density: 100}); roof.geometry.rotateX(-Math.atan2(D / 2, 3.4)); roof.material.side = T.DoubleSide; roof.rotation.y = s > 0 ? 0 : Math.PI; roof.position.set(0, H - 3.4 * .7 / (D / 2) + .12, s > 0 ? .7 : -D - .7); roof.castShadow = true; }
  // Clay eaves and a porch give the drawing its edges.
  const dx = (doorPx - FACE.west) / 38 - W / 2; stand(g, 'mill-porch', () => [...both(s => [rope(DARK, [[s * 1.72, 2.55, .12], [s * 1.72, 2.86, .55], [s * 1.72, 2.94, 1.05]], .085, .05), rope(DARK, [[s * 1.72, 1.9, .1], [s * 1.72, 2.84, .9]], .07, .04)]), {...box('#c97a64', [0, 3.0, .62], [4.1, .15, 1.3], {turn: [.16, 0, 0], round: .06, blend: .04}), lift: -.05}, ...Array.from({length: 9}, (_, i) => ball(i % 2 ? '#d98c72' : '#bd6d5a', [-1.84 + i * .46, 2.87, 1.27], [.25, .09, .09], {blend: .03})),
    box('#c9bcb0', [0, .035, .62], [3.3, .1, 1.05], {round: .04, blend: .02}), rope('#6b4a44', [[1.5, 2.86, .8], [1.5, 2.56, .8]], .02, .01), post('#ffdc8c', [1.5, 2.36, .8], .115, .26, {blend: .01}), part('cone', '#5d737c', [1.5, 2.56, .8], [.18, .15, .18], {blend: .02}), post('#5d737c', [1.5, 2.21, .8], .14, .05, {blend: .01})], {cell: .042, x: dx, z: 0});
  // The name hangs under the porch eave, where the eye already is.
  stand(g, 'mill-sign', () => [box('#a26e4c', [0, 2.42, 1.24], [2.06, .46, .09], {round: .05}), ...both(s => [rope('#6b4a44', [[s * .8, 2.6, 1.24], [s * .8, 2.9, 1.2]], .025, .01)])], {cell: .028, x: dx}); sewOn(g, [dx, 2.42, 1.33], b => plate(b, 'OLD MILL', {w: 1.92, h: .33, trim: '#a26e4c', cloth: '#fff3d6', ink: '#8a4a3c'}));
}
const wheelParts = R => [...both(s => [part('ring', OAK, [0, 0, s * .52], [R * .9, R * .9, R * .9], {tube: .062, blend: .03}), part('ring', DARK, [0, 0, s * .52], [R * .62, R * .62, R * .62], {tube: .06, blend: .03}), ...round(4, a => [part('box', OAK, [0, 0, s * .52], [R * 1.84, .17, .13], {turn: [0, 0, a / 2], round: .05, blend: .04})])]), part('post', DARK, [0, 0, 0], [.3, 1.6, .3], {turn: UP, round: .06, blend: .05}), part('post', IRON, [0, 0, 0], [.12, 2.2, .12], {turn: UP, blend: .03}), part('ring', IRON, [0, 0, .8], [.28, .28, .28], {tube: .2, blend: .02}),
  ...round(16, (a, i) => [part('box', i % 2 ? PALE : '#cfa070', [Math.cos(a) * R * .93, Math.sin(a) * R * .93, 0], [R * .27, .11, 1.12], {turn: [0, 0, a], round: .03, blend: .02}), part('box', '#a9764f', [Math.cos(a + .12) * R * .82, Math.sin(a + .12) * R * .82, 0], [.09, R * .24, 1.06], {turn: [0, 0, a + .12], round: .03, blend: .02})])];

function deck(g, name, w, d, cell = .036) {
  return stand(g, name, () => { const n = Math.round(d / .36), step = d / n, r = random(n * 7); return [...both(s => [rope(DARK, [[s * (w / 2 - .4), -.16, -d / 2], [s * (w / 2 - .4), -.16, d / 2]], .11, .03)]), ...Array.from({length: n}, (_, i) => box(['#c39363', '#b7855a', '#cfa172', '#bb8d62'][Math.floor(r() * 4)], [(r() - .5) * .1, -.055, -d / 2 + step * (i + .5)], [w + (r() - .5) * .16, .15, step - .012], {turn: [0, (r() - .5) * .016, 0], round: .035, blend: .008}))]; }, {cell});
}
// The land plants woods on every side. Trees the mill hides, and trees standing
// behind a nearer one, cost thousands of triangles each and are never seen.
function thinWoods(scene, eye) {
  const m = new T.Matrix4(), p = new T.Vector3(), all = [], west = at(FACE.west, FACE.z), east = at(FACE.east, FACE.z);
  scene.traverse(o => { if (o.isInstancedMesh && o.geometry.index?.count > 4000) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m); all.push({o, m: m.clone(), x: p.x, z: p.z, far: Math.hypot(p.x - eye.x, p.z - eye.z), a: Math.atan2(p.x - eye.x, p.z - eye.z), wide: 2 * m.getMaxScaleOnAxis()}); } });
  const kept = []; for (const tree of all.sort((q, w) => q.far - w.far)) {
    if (tree.z < west.z && tree.x > west.x && tree.x < east.x) continue;
    if (kept.some(k => { const turn = Math.abs(k.a - tree.a), off = Math.min(turn, tau - turn); return off < k.wide / k.far * .42; })) continue; kept.push(tree);
  }
  for (const o of new Set(all.map(q => q.o))) { const mine = kept.filter(q => q.o === o); mine.forEach((q, i) => o.setMatrixAt(i, q.m)); o.count = mine.length; o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }
}
function yard(scene, area) {
  const P = pts => pts.map(([x, y]) => at(x, y)), theme = {...FLOOR_THEMES.lane, palette: ['#dfe0a4', '#cbd68c', '#eadcae'], wild: 0xa6bd78, baseColor: 0xa6bd78, floor: 'grass'};
  // The creek runs west to east, with a race cut up to the wheel.
  const creek = P([[-1500, 420], [-500, 372], [0, 352], [180, 372], [400, 386], [600, 372], [668, 330], [690, 236], [712, 206], [866, 206], [874, 330], [900, 372], [1100, 374], [1300, 384], [1500, 368], [1800, 392], [2300, 372], [3200, 420], [3200, 660], [2300, 610], [1800, 640], [1500, 636], [1300, 650], [1100, 640], [850, 648], [600, 640], [470, 652], [300, 640], [100, 624], [-200, 650], [-600, 620], [-1500, 660]]);
  buildRoom(scene, area, {walls: false, theme, sea: creek, banks: true}); thinWoods(scene, at(800, 560)); const npc = placeNpcs(scene, area);
  const line = pts => pts.map(([x, y]) => { const p = at(x, y); return [p.x, p.z]; });
  scene.userData.land.setPaths([{pts: line([[670, 1120], [668, 1000], [676, 880], [820, 826], [1000, 790], [1102, 700]]), width: 2.5}, {pts: line([[676, 880], [520, 812], [402, 738], [400, 660]]), width: 1.9}, {pts: line([[402, 780], [255, 810]]), width: 1.5}, {pts: line([[1000, 790], [1200, 800], [1365, 806]]), width: 1.6}, {pts: line([[1102, 372], [1100, 290], [1100, 170]]), width: 2.9}, {pts: line([[905, 284], [1100, 284], [1300, 288], [1450, 286]]), width: 2.1}], {fill: '#ecd6ac', light: '#f8e9c8', edge: '#b9946a', kind: 'cobble'});
  const spot = (px, py, yaw = 0, y = 0) => { const p = at(px, py), g = new T.Group(); g.position.set(p.x, y, p.z); g.rotation.y = yaw; scene.add(g); return g; };
  mill(scene, 1100);

  // The wheel in its race, on a stone pier either side of the axle.
  const race = spot(790, 246); mark(race, 'mill-waterwheel', 0, 2.7, 1.2); const wheel = new T.Group(); wheel.position.set(0, 2.05, .1); race.add(wheel); stand(wheel, 'water-wheel', () => wheelParts(2.45), {cell: .05});
  stand(race, 'wheel-trestle', () => [...both(s => [rope(DARK, [[s * .95, -.2, 1.02], [s * .1, 2.02, 1.02]], .12, .06)]), rope(DARK, [[-.62, .72, 1.02], [.62, .72, 1.02]], .08, .05), box(OAK, [0, 2.02, 1.02], [.62, .26, .24], {round: .07, blend: .05}), ...both(s => [box('#bfb0a9', [s * .98, .02, 1.02], [.62, .44, .6], {round: .13, blend: .05})])], {cell: .034});
  stand(race, 'wheel-flume', () => [box('#b98257', [-1.55, 4.62, .1], [3.6, .13, 1.1], {turn: [0, 0, -.05], round: .04}), ...both(s => [box(OAK, [-1.55, 4.8, .1 + s * .55], [3.6, .36, .11], {turn: [0, 0, -.05], round: .04, blend: .02})]), box('#8fd0dc', [-1.5, 4.74, .1], [3.6, .1, .96], {turn: [0, 0, -.05], round: .03, blend: .02}), rope(DARK, [[-2.9, 0, .7], [-2.9, 4.6, .5]], .11, .05), rope(DARK, [[-2.9, 3.4, .56], [-1.9, 4.54, .5]], .07, .04)], {cell: .036});
  const jammed = {y: 2.05, z: .62, R: 2.25, thick: .26, teeth: 16, tooth: {r: 2.3, z: -.42, size: [.4, .13, .66]}, cell: .04};
  gooWheel(race, 8, {...jammed, from: .45, to: 1.75, spokes: [[Math.PI / 4, .5], [Math.PI / 2, .34]], drips: [[.55, .5, 1.3], [.95, .8, 1.5], [1.2, .42, 1.2], [1.42, .95, 1.5], [1.66, .4, 1.2]], rise: 1.3});
  gooWheel(race, 9, {...jammed, from: 2.05, to: 3.1, spokes: [[tau * 3 / 8, .45]], drips: [[2.2, .4, 1.2], [2.62, .8, 1.4], [2.95, .45, 1.2]]});
  stand(race, 'mill-fizz10', () => [{...tube(SODA.mid, [[-.36, 2.12, 1.06, .08], [-.18, 2.2, 1.08, .11], [.1, 2.19, 1.08, .1], [.36, 2.1, 1.06, .08]], {blend: .08}), blend: .08}, ...[[-2.36, 1.15], [-.79, .95], [-1.57, .7], [.79, .6]].flatMap(([a, far]) => { const p = d => [Math.cos(a) * d, 2.05 + Math.sin(a) * d, .7]; return [{...tube(SODA.mid, [[...p(.16), .13], [...p(far * .5), .1], [...p(far), .075]], {blend: .09}), blend: .09}, ...(a < 0 ? drip(...p(far), .3, .05) : [])]; }), ...drip(-.3, 2.08, 1.17, .3, .05), ...drip(.22, 2.08, 1.17, .5, .06)], {cell: .03}); bubbles(race, 0, 2.26, 1.05, 10, {rise: 1.1, wide: .4, foam: Array.from({length: 14}, (_, i) => [-.34 + i * .052, -.03 + (i % 3) * .035, .1, .02 + (i * 7 % 5) * .008])});

  // Bridge: four spans of planks, with a rope rail pegged down each side.
  for (let i = 0; i < 4; i++) { const g = spot(1102.5, 349 + 42 + i * 83.5, i % 2 ? Math.PI : 0); deck(g, 'bridge-span', 4.5, 2.2); for (const s of [-1, 1]) stand(g, 'bridge-rail', () => [...both(t => [rope(DARK, [[0, -.5, t * .98], [0, .98, t * .98]], .1, .04), ball(PALE, [0, 1.04, t * .98], [.13, .1, .13], {blend: .03})]), rope('#ecdcb4', [[0, .92, -1.1], [.02, .76, -.4], [.02, .76, .4], [0, .92, 1.1]], .04, .02), rope(OAK, [[0, .4, -1.1], [0, .4, 1.1]], .055, .03)], {cell: .04, x: s * 2.36}); }
  // Dock, mooring posts, and the miller's boat with a sack aboard.
  for (const i of [0, 1]) deck(spot(400, 462 + 57 + i * 114, i ? Math.PI : 0), 'dock-span', 4.2, 3);
  stand(spot(400, 693), 'dock-sill', () => [box(DARK, [0, -.02, 0], [4.36, .22, .2], {round: .05})], {cell: .03}); stand(spot(1102.5, 686), 'bridge-sill', () => [box(DARK, [0, -.02, 0], [4.7, .22, .2], {round: .05})], {cell: .03});
  stand(spot(311, 600), 'boat-painter', () => [rope('#ecdcb4', Array.from({length: 13}, (_, i) => { const u = i / 12; return [-1.62 * u, .66 - .26 * u - 1.1 * u * (1 - u), .05 - .25 * u]; }), .035, .02)], {cell: .02});
  for (const [x, y] of [[311, 470], [489, 470], [311, 600], [489, 600]]) stand(spot(x, y), 'mooring', () => [post(DARK, [0, .3, 0], .15, 1.5, {blend: .03}), ball('#e9d8b8', [0, 1.06, 0], [.17, .07, .17], {blend: .03}), ...[.6, .7, .8].map(h => hoop('#ecdcb4', [0, h, 0], .165, .04))], {cell: .028});
  lay(spot(232, 540, 1.32), 'boat-ripple', 4.3, 2.4, (b, g, W, H) => { for (const [q, a] of [[.47, .35], [.41, .6]]) { g.globalAlpha = a; g.strokeStyle = '#f4fdfb'; g.lineWidth = .045; g.setLineDash([.9, .22, .4, .3]); g.beginPath(); g.ellipse(W / 2, H / 2, W * q, H * q, 0, 0, tau); g.stroke(); } g.setLineDash([]); b.wash(W / 2, H / 2, 1.3, '#3f7f86', .5, .55); }, {soft: true, y: .05});
  stand(spot(232, 540, 1.32, -.27), 'mill-boat', () => [ball('#7fa79f', [0, .58, 0], [1.58, .56, .68], {blend: .02}), box('#7fa79f', [0, 1.18, 0], [4, 1.1, 2], {carve: true, round: .01, blend: .02}), ball('#8d6550', [0, .7, 0], [1.42, .42, .54], {carve: true, blend: .03}), rope('#f3e2bb', Array.from({length: 25}, (_, i) => [Math.cos(i / 24 * tau) * 1.55, .63, Math.sin(i / 24 * tau) * .655]), .06, .02), rope('#5d8580', Array.from({length: 25}, (_, i) => [Math.cos(i / 24 * tau) * 1.47, .42, Math.sin(i / 24 * tau) * .625]), .03, .02), ...[-.62, .5].map(x => box(PALE, [x, .5, 0], [.3, .07, x < 0 ? 1.16 : 1.2], {round: .03, blend: .02})), ...moved(sackParts(.72, '#d9a45c'), -.08, .22, -.04)], {cell: .032});

  // The terrace: a spare stone, a loaded barrow, barrels and grain.
  stand(spot(1236, 183, .2), 'spare-stone', () => [...both(s => [rope(DARK, [[s * .5, .12, -.85], [s * .5, .12, .85]], .13, .04)]), post('#c9bfb9', [0, .38, 0], .92, .28, {round: .07, blend: .015}), post('#6d5f63', [0, .5, 0], .17, .3, {carve: true, blend: .03}), hoop('#dcd2c8', [0, .42, 0], .915, .03), ...round(12, a => [box('#a1959a', [Math.cos(a) * .56, .525, Math.sin(a) * .56], [.5, .05, .04], {turn: [0, -a - .35, 0], carve: true, blend: .02})])], {cell: .028, s: .74});
  stand(spot(1360, 176, -.12), 'sack-barrow', () => [box('#b98257', [0, .56, 0], [1.5, .12, .86], {round: .04}), ...both(s => [box('#c99565', [0, .74, s * .42], [1.54, .32, .09], {turn: [s * -.2, 0, 0], round: .03, blend: .02}), rope(DARK, [[.7, .54, s * .32], [1.5, .72, s * .36]], .05, .03), rope(DARK, [[.5, .52, s * .32], [.58, 0, s * .34]], .05, .03)]), box('#c99565', [-.76, .8, 0], [.09, .42, .84], {turn: [0, 0, .2], round: .03, blend: .02}), part('ring', IRON, [-.82, .34, 0], [.32, .32, .32], {tube: .17, blend: .02}), ...round(3, a => [rope(OAK, [[-.82 + Math.cos(a / 2) * .3, .34 + Math.sin(a / 2) * .3, 0], [-.82 - Math.cos(a / 2) * .3, .34 - Math.sin(a / 2) * .3, 0]], .035, .02)]), ...moved(sackParts(.8, '#8fae9b'), -.32, .58, 0), ...moved(sackParts(.78, '#c98a6a'), .34, .58, .02)], {cell: .03});
  barrel(spot(984, 182), {}); sacks(spot(922, 184, .1), {}); sacks(spot(1516, 262, -.6), {}); barrel(spot(1498, 330), {s: .95});
  const name = spot(560, 806 - 30, 0); mark(name, 'mill-yard-sign', 0, 1.6, 0); const yardSign = placard(name, 'mill-yard', 1.7, .74, (b, g, W, H) => { g.fillStyle = '#fff3d6'; g.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) b.wash(b.r() * W, b.r() * H, .35, i % 2 ? '#f2cfa2' : '#fffdf4', .3); b.line(.4, .55, 1.16, .55, .045, .9, '#6f9a94'); b.line(1.02, .46, 1.18, .55, .045, .9, '#6f9a94'); b.line(1.02, .64, 1.18, .55, .045, .9, '#6f9a94'); }, {foot: .72});
  sewOn(yardSign, [0, 1.19, .11], b => words(b, 'OLD MILL', {at: [0, 0, .012], w: 1.5, h: .34, color: '#8a4a3c'}));
  // Authored props, at their authored places.
  for (const p of area.props) { const g = spot(p.x, p.y); if (p.kind === 'berry-barrel') barrel(g, {}, 'berry'); else if (p.kind === 'crate') stand(g, 'yard-crate', () => [box(PALE, [0, .4, 0], [.86, .8, .72], {round: .04}), ...both(s => [box(OAK, [0, .12, s * .33], [.94, .14, .1], {round: .03, blend: .01}), box(OAK, [0, .7, s * .33], [.94, .14, .1], {round: .03, blend: .01}), ...both(t => [box(OAK, [t * .4, .41, s * .32], [.13, .84, .13], {round: .03, blend: .01})])]), post('#6d4a3c', [0, .8, 0], .3, .1, {carve: true, blend: .04}), ...round(7, (a, i) => [ball(['#de6f62', '#eb9a4d', '#a9c46e'][i % 3], [Math.cos(a) * .22, .82 + (i % 2) * .05, Math.sin(a) * .18], .12, {blend: .01})])], {cell: .025});
    else if (p.kind === 'fence-bottom') stand(g, 'yard-fence', () => [...[-1.25, 0, 1.25].flatMap(x => [post('#d8b88b', [x, .5, 0], .1, 1.02, {blend: .03}), ball('#efd9b0', [x, 1.03, 0], [.13, .09, .13], {blend: .03})]), rope('#e8cfa2', [[-1.55, .76, .06], [0, .72, .07], [1.55, .77, .06]], .075, .03), rope('#dfc191', [[-1.55, .38, .06], [0, .4, .07], [1.55, .36, .06]], .075, .03)], {cell: .03});
    else mossy(g, p.flip ? 2 : 1); }
  // Banks: boulders, reeds and lilies out of the way of feet.
  [[640, 352], [120, 372], [1540, 352], [1560, 664], [90, 662], [506, 664], [930, 664], [1250, 666], [226, 660]].forEach(([x, y], i) => mossy(spot(x, y, i * 1.3), 1 + i % 2, .7 + (i * 3 % 4) * .11));
  for (const [i, [x, y]] of [[60, 390], [520, 392], [600, 630], [880, 632], [1330, 636], [1420, 392], [1640, 410], [980, 400], [-60, 620], [1660, 616]].entries()) reeds(spot(x, y, i), i % 3);
  for (const [i, [x, y]] of [[560, 500], [760, 560], [900, 480], [1330, 520], [1480, 560], [60, 520], [700, 440]].entries()) stand(spot(x, y, i * 2), 'lily-raft', () => [...[[0, 0, .38], [.62, .2, .3], [.2, -.52, .27]].flatMap(([a, c, q]) => [part('post', '#8fbf86', [a, .02, c], [q, .08, q], {round: .03, blend: .01}), part('box', '#6fb8bd', [a + q * .7, .03, c], [q * .9, .2, q * .2], {turn: [0, .5, 0], carve: true, blend: .01})]), ...round(6, a => [ball('#f9c3cd', [Math.cos(a) * .1, .12, Math.sin(a) * .1], [.085, .06, .05], {turn: [0, -a, .5], blend: .01})]), ball('#f6d568', [0, .15, 0], .05, {blend: .01})], {cell: .03, y: .02});
  for (const [x, y, s, kind] of [[30, 280, 1.25, 'green'], [-150, 210, 1.4, 'pink'], [1590, 210, 1.3, 'autumn'], [1720, 300, 1.35, 'green'], [-40, 720, 1.15, 'autumn'], [1640, 720, 1.2, 'green'], [1800, 560, 1.3, 'pink'], [-190, 520, 1.3, 'green'], [250, 60, 1.3, 'green'], [1540, 60, 1.35, 'green'], [60, 90, 1.5, 'autumn']]) { const p = at(x, y); paintedTree(scene, p.x, p.z, s, kind, x); }
  for (const [x, y, s, kind] of [[330, 262, .95, 'green'], [440, 236, .9, 'pink'], [560, 260, 1, 'green'], [110, 780, .9, 'green'], [1530, 850, .85, 'pink'], [120, 900, .8, 'pink'], [480, 990, .7, 'green'], [860, 992, .7, 'green'], [1240, 984, .72, 'pink'], [1530, 420, .9, 'green']]) { const p = at(x, y); paintedBush(scene, p.x, p.z, s, kind); }
  for (const [i, [x, y]] of [[250, 300], [500, 300], [350, 970], [1060, 985], [1400, 965], [1540, 720], [110, 700]].entries()) { const p = at(x, y); flowerPatch(scene, p.x, p.z, .8, 9, i + 3); }
  return {...npc, wheels: [[wheel, -.42, 0]]};
}
const mossy = (g, kind, s = 1) => stand(g, `mossy${kind}`, () => [ball('#b9aca6', [0, .26, 0], [.62, .4, .46], {blend: .06}), ball('#c9bdb3', [.52, .16, .16], [.38, .27, .32], {blend: .05}), ball('#a99d9c', [-.5, .14, .12], [.34, .23, .3], {blend: .05}),
  // Moss sits in low cushions that run together over the crown.
  ...(kind === 1 ? [[-.16, .6, -.02, .3], [.14, .61, .06, .25], [-.02, .58, .2, .22], [.5, .385, .14, .17], [.34, .46, .2, .13]] : [[.1, .61, -.04, .31], [-.2, .57, .1, .23], [-.5, .335, .12, .16], [-.36, .43, .16, .13], [.24, .53, .2, .16]]).map(([x, y, z, q], i) => ball(['#8fae6c', '#a3bf78', '#9ab671'][i % 3], [x, y, z], [q, q * .46, q * .8], {blend: .035}))], {cell: .04, s});
const reeds = (g, kind) => stand(g, `reeds${kind}`, () => { const r = random(kind * 9 + 4); return Array.from({length: 13}, (_, i) => { const x = (r() - .5) * 1.2, z = (r() - .5) * .5, h = .8 + r() * .75, t = (r() - .5) * .35; return [rope(['#7fa860', '#93b86f', '#6f9a5b'][i % 3], [[x, -.1, z], [x + t * .4, h * .6, z], [x + t, h, z + .02]], .036, .02), ...(i % 3 === 0 ? [ball('#93644a', [x + t * .92, h * .95, z + .02], [.055, .15, .055], {blend: .01})] : [])]; }).flat(); }, {cell: .027});

const SCENES = {'school-basement': basement, 'mill-gearhouse': gearhouse, 'mill-loft': loft, 'mill-yard': yard};
// The works stand jammed until the story sets them going: `run(true)`.
export function millWorld(scene, area) {
  const place = SCENES[area.id](scene, area), {wheels = [], bell = null} = place; let on = false, turned = 0, last = null;
  const goo = [], rising = []; scene.traverse(o => { if (o.name.startsWith('mill-fizz')) goo.push(o); if (o.userData.fizz) rising.push(o); });
  // Once the wheel turns again, the soda that jammed it has washed away.
  return {setNpc: place.setNpc, hideNpcs: place.hideNpcs, groups: place.groups, run(value) { if (value !== on) for (const lump of goo) lump.visible = !value; on = value; },
    update(t) {
      place.update(t); for (const mesh of rising) if (mesh.visible) mesh.userData.fizz(t); const dt = last === null ? 0 : Math.min(.1, Math.max(0, t - last)); last = t; if (on) turned += dt;
      // Jammed gears still strain a little against the fizz.
      const strain = on ? 0 : .012 * Math.max(0, Math.sin(t * 1.7)) * Math.sin(t * 23); for (const [wheel, rate, rest] of wheels) wheel.rotation.z = rest + turned * rate * 1.6 + strain * Math.sign(rate);
      if (bell) bell.rotation.z = (on ? .16 : .035) * Math.sin(t * (on ? 2.1 : 1.1));
    }};
}
