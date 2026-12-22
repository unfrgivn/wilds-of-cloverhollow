// Cozy 3D dollhouse interiors for Fae's house. Furniture is real 3D geometry
// placed from the shipped area coordinates; only the back wall stands tall,
// so nothing ever blocks the fixed camera. Palette follows the 2D watercolors.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mapPoint} from './campaign-math.js';
import {shade} from './paint.js';

const SCALE = 38, at = (px, py) => mapPoint(px, py);
const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const C = {
  wall: 0xf7e6c9, wallShade: 0xeed9b9, trim: 0x9b6547, wood: 0xc99766, woodDark: 0x9d6a4b,
  cream: 0xfff2d9, honey: 0xe7b978, lavender: 0xb69bd0, plum: 0x806a9c, pink: 0xf1b4bf,
  mint: 0x9fd2c4, teal: 0x70aeb0, sky: 0x9bd4e8, gold: 0xf4c866, coral: 0xe98772,
  crust: 0xc88652,
};
const mat = (color, opts = {}) => new T.MeshLambertMaterial({color, ...opts});
function soft(scene, color, x, y, z, w, h, d, r = .12, ry = 0, flat = true) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
  const m = new T.Mesh(geo, mat(color)); m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = flat; m.receiveShadow = true; scene.add(m); return m;
}
function ball(scene, color, x, y, z, w, h = w, d = w, r = true) {
  const m = new T.Mesh(new T.SphereGeometry(1, 18, 12), mat(color));
  m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = r; m.receiveShadow = true; scene.add(m); return m;
}
function rod(scene, color, x, y, z, r, h, base = r) {
  const m = new T.Mesh(new T.CylinderGeometry(r, base, h, 16), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function floorTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  if (kind === 'bedroom') {
    g.fillStyle = '#dcb887'; g.fillRect(0, 0, 1024, 640);
    for (let y = 0; y < 640; y += 32) {
      g.fillStyle = (y / 32) % 2 ? '#cf9f70' : '#e4c393'; g.fillRect(0, y, 1024, 4);
      for (let x = (y / 32) % 2 ? 90 : 20; x < 1024; x += 210) { g.fillStyle = '#b9885f66'; g.fillRect(x, y, 3, 32); }
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = i % 2 ? '#fff4d022' : '#a5714a16'; g.beginPath(); g.ellipse((i * 173) % 1024, (i * 97) % 640, 22 + i % 32, 3 + i % 4, .1, 0, Math.PI * 2); g.fill(); }
  } else {
    for (let y = 0; y < 640; y += 64) for (let x = 0; x < 1024; x += 64) {
      g.fillStyle = ((x + y) / 64) % 2 ? '#f8e9c9' : '#ead2a8'; g.fillRect(x + 2, y + 2, 60, 60);
    }
    for (let i = 0; i < 80; i++) { g.fillStyle = i % 2 ? '#fff8e633' : '#c5976a16'; g.beginPath(); g.ellipse((i * 151) % 1024, (i * 83) % 640, 20 + i % 24, 4, 0, 0, Math.PI * 2); g.fill(); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rug(scene, x, z, w, d, base, border, accent) {
  soft(scene, border, x, .025, z, w + .34, .045, d + .34, .22);
  soft(scene, base, x, .055, z, w, .035, d, .2);
  soft(scene, accent, x, .078, z, w * .72, .018, d * .55, .16, 0, false);
}
function backWall(scene, x0, x1, z, gap = null) {
  const h = 3.3, cy = h / 2;
  if (gap === null) soft(scene, C.wall, (x0 + x1) / 2, cy, z, x1 - x0, h, .22, .04);
  else {
    const [g0, g1] = gap;
    if (g0 > x0) soft(scene, C.wall, (x0 + g0) / 2, cy, z, g0 - x0, h, .22, .04);
    if (g1 < x1) soft(scene, C.wall, (g1 + x1) / 2, cy, z, x1 - g1, h, .22, .04);
    soft(scene, C.wall, (g0 + g1) / 2, 2.98, z, g1 - g0, .64, .22, .04);
    soft(scene, C.wallShade, (g0 + g1) / 2, .28, z - .55, g1 - g0, .48, 1.1, .05, 0, false);
  }
  soft(scene, C.wallShade, (x0 + x1) / 2, .78, z + .135, x1 - x0, 1.25, .06, .03, 0, false);
  soft(scene, C.trim, (x0 + x1) / 2, 1.44, z + .16, x1 - x0, .12, .09, .04, 0, false);
  soft(scene, C.trim, (x0 + x1) / 2, 3.22, z + .03, x1 - x0 + .2, .18, .32, .07, 0, false);
  soft(scene, C.woodDark, (x0 + x1) / 2, .11, z + .12, x1 - x0, .22, .1, .04, 0, false);
}
function lowBorder(scene, x0, x1, z0, z1) {
  for (const [x, z, w, d] of [[x0, (z0 + z1) / 2, .14, z1 - z0], [x1, (z0 + z1) / 2, .14, z1 - z0], [(x0 + x1) / 2, z1, x1 - x0, .14]])
    soft(scene, C.trim, x, .12, z, w, .24, d, .045, 0, false);
}
function windowArt(scene, x, y, z, w = 2.3, h = 1.55, curtain = C.honey) {
  soft(scene, C.cream, x, y, z + .11, w + .24, h + .24, .12, .08, 0, false);
  const glass = soft(scene, C.sky, x, y, z + .175, w, h, .03, .03, 0, false);
  soft(scene, 0xdff6ff, x - w * .18, y - h * .2, z + .195, w * .4, h * .24, .015, .02, 0, false);
  for (const px of [-w / 2, 0, w / 2]) soft(scene, C.cream, x + px, y, z + .22, .075, h + .06, .06, .025, 0, false);
  for (const py of [-h / 2, 0, h / 2]) soft(scene, C.cream, x, y + py, z + .22, w + .06, .075, .06, .025, 0, false);
  for (const s of [-1, 1]) {
    soft(scene, curtain, x + s * (w / 2 + .24), y, z + .24, w * .25, h + .38, .1, .05, 0, false);
    ball(scene, 0xffe9ad, x + s * (w / 2 + .24), y - h / 2 - .16, z + .3, .11, .11, .05, false);
  }
  soft(scene, C.woodDark, x, y - h / 2 - .18, z + .24, w + .44, .14, .28, .055);
  return glass;
}
function stringLights(scene, x0, x1, z, y) {
  const colors = [0xffd76e, 0xf5a8a0, 0xa5ddcf, 0xfff1c9];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, x = x0 + (x1 - x0) * u, sag = Math.sin(u * Math.PI) * .32;
    ball(scene, colors[i % colors.length], x, y - sag, z + .28, .075, .085, .075, false);
    if (i > 0) soft(scene, 0x9b765d, (x + x0 + (x1 - x0) * ((i - 1) / 12)) / 2, y - sag + .01, z + .27, .36, .02, .02, .008, 0, false);
  }
}
function person(scene, coat, hair, skin = 0xf2bc97, apron = null, hat = null) {
  const group = new T.Group();
  const add = (geo, color, x, y, z) => { const m = new T.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
  for (const s of [-1, 1]) {
    add(new T.CylinderGeometry(.095, .085, .48, 10), 0x56607a, s * .12, .27, 0);
    add(new T.SphereGeometry(.105, 10, 7).scale(1, .6, 1.4), 0x66463d, s * .12, .07, .05);
    add(new T.CylinderGeometry(.075, .07, .52, 10), coat, s * .32, .97, 0).rotation.z = s * .18;
    add(new T.SphereGeometry(.085, 10, 7), skin, s * .38, .69, 0);
  }
  add(new T.CylinderGeometry(.23, .31, .7, 14), coat, 0, .84, 0);
  if (apron !== null) add(new T.BoxGeometry(.36, .52, .06), apron, 0, .82, .25).rotation.x = -.05;
  add(new T.SphereGeometry(.255, 18, 12), skin, 0, 1.48, 0);
  add(new T.SphereGeometry(.266, 18, 11).scale(1.03, .76, 1.02), hair, 0, 1.58, -.03);
  add(new T.SphereGeometry(.115, 12, 8), hair, 0, 1.72, -.22);
  for (const s of [-1, 1]) {
    add(new T.SphereGeometry(.027, 8, 6), 0x452c2a, s * .092, 1.48, .235);
    add(new T.SphereGeometry(.045, 8, 6).scale(1, .55, .4), 0xf39a8c, s * .145, 1.4, .215);
  }
  add(new T.SphereGeometry(.05, 8, 5).scale(1, .5, .5), 0xd58477, 0, 1.39, .25);
  if (hat !== null) { add(new T.CylinderGeometry(.36, .39, .06, 18), hat, 0, 1.73, 0); add(new T.CylinderGeometry(.2, .25, .22, 16), hat, 0, 1.85, 0); }
  const shadow = new T.Mesh(new T.PlaneGeometry(1.3, .95), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .025; group.add(shadow);
  scene.add(group); return group;
}
function placeNpcs(scene, area, styles) {
  const groups = {};
  for (const npc of area.npcs) {
    const s = styles[npc.id] ?? {};
    groups[npc.id] = person(scene, s.coat ?? 0xb18db9, s.hair ?? 0x6a4432, 0xf2bc97, s.apron ?? null, s.hat ?? null);
  }
  const setNpc = (id, px, py, facing = 'down') => {
    const g = groups[id]; if (!g) return; const p = at(px, py);
    g.position.set(p.x, 0, p.z); g.rotation.y = FACING_YAW[facing] ?? 0;
  };
  for (const npc of area.npcs) setNpc(npc.id, npc.point.x, npc.point.y, npc.facing);
  return setNpc;
}

export function bedroomWorld(scene, _kit, area) {
  const room = {x0: -18.0, x1: 1.6, z0: -9.15, z1: .2};
  const fx = (room.x0 + room.x1) / 2, fz = (room.z0 + room.z1) / 2;
  const floor = new T.Mesh(new T.PlaneGeometry(room.x1 - room.x0 + 1.2, room.z1 - room.z0 + 1.2), new T.MeshLambertMaterial({map: floorTexture('bedroom')}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(fx, 0, fz); floor.receiveShadow = true; scene.add(floor);
  lowBorder(scene, room.x0, room.x1, room.z0, room.z1);
  backWall(scene, room.x0, room.x1, room.z0, [-11.08, -7.86]);
  for (const x of [-11.08, -7.86]) soft(scene, C.woodDark, x, 1.3, room.z0 + .13, .24, 2.55, .3, .06);
  soft(scene, C.woodDark, -9.47, 2.6, room.z0 + .13, 3.46, .24, .3, .06);
  soft(scene, 0x6e5145, -9.47, 1.22, room.z0 - .55, 3.1, 2.4, .12, .05, 0, false);
  windowArt(scene, -6.65, 1.95, room.z0 + .06, 2.05, 1.45);
  stringLights(scene, room.x0 + .8, room.x1 - .7, room.z0 + .05, 3.02);
  // Framed art beside the window and a tiny shelf with plants.
  for (const [px, py, color] of [[-15.8, 2.3, 0xa9d4dd], [-14.3, 2.32, 0xf4b4a7]]) {
    const p = at(px, py); soft(scene, C.woodDark, p.x, 2.2, room.z0 + .17, .88, .72, .08, .05, 0, false);
    soft(scene, color, p.x, 2.2, room.z0 + .22, .68, .52, .03, .04, 0, false);
  }
  rug(scene, at(560, 520).x, at(560, 520).z, 7.2, 4.5, 0xb2a3c9, 0xffe3b5, 0xe8c6d9);
  // Real bed coordinates: handmade patchwork quilt, pillows and headboard.
  const b = at(315, 420);
  soft(scene, C.woodDark, b.x, .5, b.z - 1.4, 6.25, 1.85, .34, .14);
  soft(scene, C.wood, b.x, .34, b.z, 5.95, .5, 4.85, .16);
  soft(scene, 0xfff4e0, b.x, .73, b.z + .05, 5.45, .44, 4.5, .2);
  soft(scene, 0xfff8ea, b.x - 1.35, .89, b.z - 1.5, 2.0, .34, .95, .16, .05);
  soft(scene, 0xfff8ea, b.x + 1.4, .89, b.z - 1.5, 1.25, .32, .9, .15, -.05);
  const quilt = [0xc4a6d6, 0xf3c0c8, 0xf8de98, 0xa8d7cb, 0xa7cde5, 0xf4c5d4];
  for (let i = 0; i < 12; i++) {
    const row = Math.floor(i / 3), col = i % 3;
    soft(scene, quilt[i % 6], b.x - 1.79 + col * 1.8, .99 + row * .035, b.z - .45 + row * 1.08, 1.78, .14, 1.06, .08);
  }
  soft(scene, C.lavender, b.x, 1.09, b.z + 2.08, 5.45, .13, .4, .06);
  // Reading cushion and journal at its real interactable point beside the bed.
  const j = at(420, 405);
  soft(scene, C.lavender, j.x, .2, j.z, 1.5, .3, 1.4, .28);
  soft(scene, 0x8e5c45, j.x, .43, j.z - .06, .72, .12, .9, .05, .22);
  soft(scene, 0xffe4a0, j.x, .505, j.z - .06, .56, .025, .72, .03, .22, false);
  // Desk along the bottom-left wall with lamp, sketchbook and chair.
  const d = at(295, 575);
  soft(scene, C.wood, d.x, .86, d.z, 5.5, .2, 1.75, .09);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) soft(scene, C.woodDark, d.x + sx * 2.42, .42, d.z + sz * .65, .22, .84, .22, .06);
  soft(scene, 0xb993c8, d.x - 1.6, .28, d.z - .08, 2.0, .5, .08, .06);
  soft(scene, 0xfff1d8, d.x + .55, 1.0, d.z - .06, 1.35, .08, .85, .05, .08, false);
  rod(scene, C.gold, d.x + 1.85, 1.52, d.z - .22, .075, .88, .1);
  ball(scene, 0xffe18a, d.x + 1.85, 1.98, d.z - .22, .36, .24, .36, false);
  const ch = at(283, 560);
  soft(scene, 0xc28c60, ch.x + .2, .58, ch.z + .4, 1.28, .2, 1.28, .12);
  soft(scene, 0xc28c60, ch.x + .2, 1.1, ch.z + .98, 1.28, 1.25, .2, .1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) soft(scene, C.trim, ch.x + .2 + sx * .48, .28, ch.z + .4 + sz * .45, .13, .56, .13, .05);
  // Low bookshelf against the right edge: books, bears, blocks.
  const s = at(868, 522);
  soft(scene, C.wood, s.x + .18, 1.5, s.z, 1.8, 3.0, 1.8, .1);
  for (let row = 0; row < 4; row++) {
    soft(scene, C.woodDark, s.x + .18, .62 + row * .68, s.z + .86, 1.58, .08, .12, .03, 0, false);
    for (let i = 0; i < 6; i++) soft(scene, [0xef8e8d, 0xf3c964, C.mint, C.lavender, 0xfff0cf, C.teal][i % 6],
      s.x - .36 + i * .215, .92 + row * .68, s.z + .72, .17, .44 + (i % 3) * .07, .38, .035);
  }
  ball(scene, 0xc58f63, s.x + .2, 3.05, s.z + .72, .34, .32, .32);
  ball(scene, 0xffe4c8, s.x + .2, 3.1, s.z + .84, .22, .22, .22);
  ball(scene, 0xff8f8f, s.x - .25, 2.05, s.z + .8, .25, .24, .25);
  // Lavender cat bed, plus a few colorful blocks.
  const cb = at(884, 630);
  soft(scene, C.lavender, cb.x + .5, .18, cb.z - .55, 2.15, .34, 1.75, .32);
  soft(scene, 0xfff1dd, cb.x + .5, .31, cb.z - .55, 1.55, .16, 1.2, .28);
  for (const [dx, dz, col] of [[-1.4, -1.2, C.coral], [-.7, -1.55, C.gold], [-1.8, -.5, C.mint]])
    soft(scene, col, cb.x + dx, .28, cb.z + dz, .48, .48, .48, .08, .25);
  // Soft room glow.
  const glow = new T.PointLight(0xffe6ba, 12, 22, 2); glow.position.set(-8.5, 5.5, -2.5); scene.add(glow);
  const setNpc = placeNpcs(scene, area, {mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8}});
  return {setNpc, update() {}};
}

export function kitchenWorld(scene, _kit, area) {
  const room = {x0: -12.8, x1: 5.7, z0: -8.85, z1: 1.95};
  const fx = (room.x0 + room.x1) / 2, fz = (room.z0 + room.z1) / 2;
  const floor = new T.Mesh(new T.PlaneGeometry(room.x1 - room.x0 + 1.2, room.z1 - room.z0 + 1.2), new T.MeshLambertMaterial({map: floorTexture('kitchen')}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(fx, 0, fz); floor.receiveShadow = true; scene.add(floor);
  lowBorder(scene, room.x0, room.x1, room.z0, room.z1);
  backWall(scene, room.x0, room.x1, room.z0);
  // Tiled backsplash and window above the sink.
  soft(scene, 0xc6e4dc, fx, 1.25, room.z0 + .165, room.x1 - room.x0 - .8, 1.85, .07, .03, 0, false);
  for (let i = 0; i < 16; i++) soft(scene, 0xf7f3e3, room.x0 + .85 + i * 1.08, 1.05 + (i % 2) * .48, room.z0 + .2, .025, .09, .02, .01, 0, false);
  windowArt(scene, -2.0, 1.98, room.z0 + .08, 2.5, 1.45, 0xffe2a4);
  stringLights(scene, room.x0 + .8, room.x1 - .7, room.z0 + .05, 3.05);
  rug(scene, at(790, 565).x, at(790, 565).z, 7.4, 4.6, C.mint, 0xffefcf, 0xe8c4d0);
  // Fridge and upper/lower cabinets along the real back wall.
  const fr = at(600, 355);
  soft(scene, 0xfff5e5, fr.x, 1.35, fr.z, 1.75, 2.7, 1.3, .14);
  soft(scene, 0xe4f0eb, fr.x, 1.82, fr.z + .67, 1.48, 1.36, .06, .05, 0, false);
  soft(scene, 0xe4f0eb, fr.x, .68, fr.z + .67, 1.48, .78, .06, .05, 0, false);
  for (const y of [1.18, 2.08]) rod(scene, 0xb7c1bd, fr.x + .56, y, fr.z + .74, .035, .38).rotation.z = 0;
  for (let i = 0; i < 3; i++) {
    const cx = -11.15 + i * 1.75;
    soft(scene, C.wood, cx, .55, room.z0 + .48, 1.62, 1.1, 1.06, .1);
    soft(scene, C.cream, cx, 1.14, room.z0 + .48, 1.76, .14, 1.16, .08);
    soft(scene, C.woodDark, cx, 1.15, room.z0 + 1.03, 1.0, .06, .05, .03, 0, false);
    soft(scene, C.wood, cx, 2.52, room.z0 + .36, 1.62, .96, .72, .1);
    soft(scene, C.woodDark, cx, 2.04, room.z0 + .6, 1.06, .05, .06, .03, 0, false);
  }
  for (let i = 0; i < 7; i++) rod(scene, [0xd47f7e, 0xe7cf7b, C.mint, C.cream, C.lavender][i % 5], -11.75 + i * .26, 1.62, room.z0 + 1.06, .1, .36);
  // Island with sink and fruit bowl.
  const is = at(499, 506);
  soft(scene, C.wood, is.x, .5, is.z, 5.0, 1.0, 2.45, .14);
  soft(scene, C.cream, is.x, 1.08, is.z, 5.35, .2, 2.8, .1);
  soft(scene, 0x72acb1, is.x + 1.15, 1.19, is.z, 1.65, .08, 1.18, .09, 0, false);
  soft(scene, 0xe3f5f3, is.x + 1.15, 1.22, is.z, 1.42, .035, .96, .06, 0, false);
  rod(scene, 0xb3bab8, is.x + 1.1, 1.5, is.z - .55, .05, .76);
  rod(scene, 0xb3bab8, is.x + 1.1, 1.86, is.z - .45, .045, .28).rotation.x = Math.PI / 2;
  const bowl = is.x - 1.55; rod(scene, C.teal, bowl, 1.26, is.z + .1, .52, .16, .36);
  for (let i = 0; i < 6; i++) ball(scene, [C.coral, 0xf4cd65, 0x9fcb7a, 0xffb16e, 0xf39b8d, 0xffda8c][i],
    bowl - .26 + (i % 3) * .24, 1.38 + Math.floor(i / 3) * .13, is.z + .04 + (i % 2) * .14, .16);
  // Round wooden dining table, four spindle chairs, pancakes and berries.
  const dt = at(788, 450);
  rod(scene, C.woodDark, dt.x, .38, dt.z, .3, .76, .48);
  rod(scene, C.woodDark, dt.x, .06, dt.z, .72, .12, .82);
  rod(scene, C.wood, dt.x, .82, dt.z, 1.72, .15, 1.72);
  for (const [ox, oz] of [[0, 2.25], [-2.3, 0], [2.3, 0], [0, -2.2]]) {
    const x = dt.x + ox, z = dt.z + oz, alongX = ox !== 0;
    soft(scene, 0xc28c60, x, .62, z, 1.15, .18, 1.15, .1);
    soft(scene, 0xc28c60, x + (alongX ? Math.sign(ox) * .52 : 0), 1.17, z + (alongX ? 0 : Math.sign(oz) * .52), alongX ? .16 : 1.15, 1.38, alongX ? 1.15 : .16, .08);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) soft(scene, C.trim, x + sx * .4, .29, z + sz * .4, .13, .58, .13, .05);
  }
  const bp = at(785, 448);
  rod(scene, 0xfff8ea, bp.x, .95, bp.z, .52, .07);
  for (let i = 0; i < 4; i++) rod(scene, i % 2 ? 0xefb45e : 0xffd38b, bp.x, 1.03 + i * .07, bp.z, .3 - i * .015, .065);
  ball(scene, 0xffdf6d, bp.x, 1.34, bp.z, .09, .06, .09);
  for (const [ox, oz] of [[-.22, .08], [.18, -.1], [.12, .2], [-.02, -.2]]) ball(scene, 0x5d6db3, bp.x + ox, 1.3, bp.z + oz, .075);
  // Sofa and the staircase newel post.
  const sf = at(746, 666);
  soft(scene, 0x78aaa3, sf.x, .5, sf.z - .3, 4.1, .95, 1.35, .26);
  soft(scene, 0x8bbcb3, sf.x, 1.18, sf.z + .52, 4.1, 1.32, .44, .18);
  for (const s of [-1, 1]) soft(scene, 0x64958f, sf.x + s * 1.9, .9, sf.z - .22, .38, 1.3, 1.5, .16);
  for (const s of [-1, 1]) soft(scene, 0xffdca6, sf.x + s * .95, 1.09, sf.z - .36, 1.35, .25, 1.05, .12);
  soft(scene, C.pink, sf.x - 1.05, 1.28, sf.z + .08, .7, .55, .25, .12, .3);
  const nw = at(384, 705); rod(scene, C.woodDark, nw.x, 1.2, nw.z, .28, 2.4, .18); ball(scene, C.honey, nw.x, 2.55, nw.z, .36, .3, .36);
  // Pendant lamp over the island.
  rod(scene, 0x8f674e, is.x, 4.4, is.z, .025, 1.8);
  soft(scene, C.honey, is.x, 3.48, is.z, 1.1, .38, 1.1, .25);
  ball(scene, 0xfff1c2, is.x, 3.25, is.z, .2, .25, .2, false);
  const glow = new T.PointLight(0xffe7ba, 18, 25, 2); glow.position.set(-4, 5, -3); scene.add(glow);
  const setNpc = placeNpcs(scene, area, {
    mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8},
    'milo-hoodie': {coat: 0x816b9d, hair: 0x5e4035},
    oliver: {coat: 0x88a56f, hair: 0x8e6a4b},
  });
  return {setNpc, update() {}};
}
