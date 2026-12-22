// Three.js interiors for Fae's house: the real bedroom and kitchen from the
// shipped area data, mapped with the same 38 px -> 1 unit campaign transform.
import * as T from 'three';
import {mapPoint} from './campaign-math.js';
import {shade} from './paint.js';

const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const at = (px, py) => mapPoint(px, py);
const mat = color => new T.MeshLambertMaterial({color});
function box(scene, color, x, y, z, w, h, d, ry = 0, cast = true) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function round(scene, color, x, y, z, w, h = w, d = w) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 10), mat(color));
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function cyl(scene, color, x, y, z, r, h, rd = r) {
  const mesh = new T.Mesh(new T.CylinderGeometry(r, rd, h, 16), mat(color));
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function plane(scene, material, x, y, z, w, d) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function paint(texture, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  texture.image = c; texture.needsUpdate = true; return texture;
}
function floorTexture(kind) {
  const texture = new T.CanvasTexture(document.createElement('canvas'));
  texture.colorSpace = T.SRGBColorSpace;
  return paint(texture, 1024, 640, (g, w, h) => {
    if (kind === 'bedroom') {
      g.fillStyle = '#d7ae7c'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = (y / 32) % 2 ? '#cb9d6d' : '#ddb886'; g.fillRect(0, y, w, 4);
        for (let x = (y / 32) % 2 ? 80 : 0; x < w; x += 210) g.fillRect(x, y, 3, 32);
      }
      for (let i = 0; i < 150; i++) {
        g.fillStyle = i % 2 ? '#fff3cf22' : '#84563217';
        g.beginPath(); g.ellipse((i * 193) % w, (i * 97) % h, 18 + i % 30, 5 + i % 7, .12, 0, Math.PI * 2); g.fill();
      }
      g.save(); g.translate(w * .5, h * .52); g.beginPath(); g.ellipse(0, 0, 250, 150, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#9c7894'; g.fillRect(-260, -160, 520, 320);
      g.strokeStyle = '#ffe5b4'; g.lineWidth = 18; g.beginPath(); g.ellipse(0, 0, 220, 125, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffe7bd'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i - 5.5) * 35, Math.sin(i * 2.2) * 22, 8, 0, Math.PI * 2); g.fill(); }
      g.restore();
    } else {
      g.fillStyle = '#e9d3ac'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
        g.fillStyle = ((x + y) / 64) % 2 ? '#f7e7c7' : '#e7cca0'; g.fillRect(x + 2, y + 2, 60, 60);
      }
      g.save(); g.translate(w * .46, h * .58); g.fillStyle = '#8fb5a4'; g.beginPath(); g.roundRect(-180, -75, 360, 150, 22); g.fill();
      g.strokeStyle = '#fff1d3'; g.lineWidth = 10; g.beginPath(); g.roundRect(-162, -58, 324, 116, 15); g.stroke(); g.restore();
    }
  });
}
function wall(scene, color, x, z, w, h, ry = 0, d = .22) {
  const m = box(scene, color, x, h / 2, z, w, h, d, ry);
  box(scene, 0xc88a66, x, .32, z + (ry === 0 ? d / 2 + .02 : 0), w * Math.cos(ry), .45, .08, ry, false);
  box(scene, 0xfff0d4, x, h - .12, z, w * Math.cos(ry), .18, d + .06, ry, false);
  return m;
}
function person(scene, coat, hair, skin = 0xf2bc97, hat = null, apron = null) {
  const group = new T.Group();
  const add = (mesh) => { group.add(mesh); return mesh; };
  const g = (geo, color, x, y, z) => { const m = new T.Mesh(geo, mat(color)); m.position.set(x, y, z); return add(m); };
  for (const s of [-1, 1]) {
    g(new T.CylinderGeometry(.095, .085, .48, 8), 0x56607a, s * .12, .27, 0);
    g(new T.SphereGeometry(.105, 9, 6).scale(1, .6, 1.4), 0x66463d, s * .12, .07, .05);
    g(new T.CylinderGeometry(.075, .07, .52, 8), coat, s * .32, .97, 0).rotation.z = s * .18;
    g(new T.SphereGeometry(.085, 9, 6), skin, s * .38, .69, 0);
  }
  g(new T.CylinderGeometry(.23, .31, .7, 12), coat, 0, .84, 0);
  if (apron !== null) g(new T.BoxGeometry(.36, .52, .06), apron, 0, .82, .25).rotation.x = -.05;
  g(new T.SphereGeometry(.255, 16, 11), skin, 0, 1.48, 0);
  g(new T.SphereGeometry(.266, 16, 10).scale(1.03, .76, 1.02), hair, 0, 1.58, -.03);
  g(new T.SphereGeometry(.115, 10, 7), hair, 0, 1.72, -.22);
  for (const s of [-1, 1]) {
    g(new T.SphereGeometry(.027, 7, 5), 0x452c2a, s * .092, 1.48, .235);
    g(new T.SphereGeometry(.045, 7, 5).scale(1, .55, .4), 0xf39a8c, s * .145, 1.4, .215);
  }
  g(new T.SphereGeometry(.05, 8, 5).scale(1, .5, .5), 0xd58477, 0, 1.39, .25);
  if (hat !== null) { g(new T.CylinderGeometry(.36, .39, .06, 18), hat, 0, 1.73, 0); g(new T.CylinderGeometry(.2, .25, .22, 16), hat, 0, 1.85, 0); }
  const shadow = new T.Mesh(new T.PlaneGeometry(1.25, .9), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .03; group.add(shadow);
  scene.add(group); return group;
}
function windowFrame(scene, x, y, z, w = 2.1, h = 1.55, curtain = 0xf2bd78, ry = 0) {
  const group = new T.Group(); group.position.set(x, y, z); group.rotation.y = ry; scene.add(group);
  const add = (geo, color, px, py, pz) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({color})); m.position.set(px, py, pz); group.add(m); return m; };
  add(new T.PlaneGeometry(w, h), 0x9fdcf0, 0, 0, .025);
  add(new T.PlaneGeometry(w * .8, h * .28), 0xd8f4ff, -.08 * w, -.27 * h, .03);
  add(new T.PlaneGeometry(w * .26, h * .2), 0xffffff, .24 * w, .25 * h, .035);
  for (const px of [-w / 2, 0, w / 2]) add(new T.BoxGeometry(.075, h + .12, .09), 0xfff6df, px, 0, .05);
  for (const py of [-h / 2, 0, h / 2]) add(new T.BoxGeometry(w + .14, .075, .09), 0xfff6df, 0, py, .05);
  for (const s of [-1, 1]) {
    add(new T.PlaneGeometry(w * .25, h + .32), curtain, s * (w / 2 + w * .11), 0, .07);
    add(new T.CylinderGeometry(.04, .04, h + .36, 8).rotateZ(.08), 0xcb8d52, s * (w * .4), 0, .08);
  }
  add(new T.BoxGeometry(w + .3, .16, .24), 0xcb8d52, 0, -h / 2 - .1, .08);
  return group;
}
function placeNpcs(scene, area, styles) {
  const groups = {};
  for (const npc of area.npcs) {
    const s = styles[npc.id] ?? {};
    groups[npc.id] = person(scene, s.coat ?? 0xb18db9, s.hair ?? 0x6a4432, s.skin ?? 0xf2bc97, s.hat ?? null, s.apron ?? null);
  }
  const setNpc = (id, px, py, facing = 'down') => {
    const group = groups[id]; if (!group) return;
    const p = at(px, py); group.position.set(p.x, 0, p.z); group.rotation.y = FACING_YAW[facing] ?? 0;
  };
  for (const npc of area.npcs) setNpc(npc.id, npc.point.x, npc.point.y, npc.facing);
  return {setNpc};
}

export function bedroomWorld(scene, _kit, area) {
  const floor = new T.MeshLambertMaterial({map: floorTexture('bedroom')});
  plane(scene, floor, -9.5, 0, -4.5, 26.5, 16);
  // Walls with the real doorway and window on the back wall.
  const back = -8.95;
  wall(scene, 0xf6e4c8, -14.35, back, 6.85, 3.25);
  wall(scene, 0xf6e4c8, -5.5, back, 4.75, 3.25);
  box(scene, 0xf6e4c8, -9.47, 2.93, back, 3.2, .64, .22);
  wall(scene, 0xf2ddbd, -19.15, -4.5, 9.3, 3.05, -.314);
  wall(scene, 0xf2ddbd, -.8, -4.55, 10, 3.05, .48);
  for (const x of [-11.08, -7.86]) box(scene, 0x925b40, x, 1.26, back + .06, .22, 2.52, .34);
  box(scene, 0x925b40, -9.47, 2.54, back + .06, 3.44, .22, .34);
  plane(scene, new T.MeshLambertMaterial({color: 0x8b6b5b}), -9.47, .005, -10.4, 3.1, 2.6);
  box(scene, 0x6f5045, -9.47, 1.2, -10.55, 3.2, 2.4, .15);
  windowFrame(scene, -6.9, 1.85, back + .16, 2.0, 1.45);
  // Bed, reading pillow and the little journal.
  const bx = -14.4, bz = -6.15;
  box(scene, 0x8a563c, bx, .26, bz, 3.15, .46, 3.9);
  box(scene, 0xfff3d9, bx, .58, bz + .05, 2.9, .34, 3.55);
  box(scene, 0x9b7ca9, bx, .78, bz + .52, 2.9, .16, 2.3);
  box(scene, 0xb294c2, bx, .87, bz + 1.12, 2.9, .07, .45);
  box(scene, 0x8a563c, bx, .92, bz - 2.03, 3.3, 1.6, .2);
  box(scene, 0xfff8ea, bx, .87, bz - 1.35, 1.5, .22, .78);
  const bp = at(420, 405);
  round(scene, 0xb99ed0, bp.x, .78, bp.z, .48, .21, .48);
  box(scene, 0x8c5b44, bp.x, .96, bp.z + .04, .42, .1, .55, .22);
  box(scene, 0xffe7a5, bp.x, 1.02, bp.z + .04, .33, .02, .44, .22, false);
  // Desk and chair along the bottom-left wall.
  const dx = -15.3, dz = -1.55;
  box(scene, 0xc48a5e, dx, .84, dz, 5.2, .18, 1.55);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(scene, 0x935f43, dx + sx * 2.35, .4, dz + sz * .62, .19, .8, .19);
  box(scene, 0x9b7ca9, dx - 1.1, .25, dz - .15, 2.1, .9, .55);
  box(scene, 0xfff3dc, dx + .75, .97, dz - .05, 1.4, .09, .8, .1);
  cyl(scene, 0xe6a642, dx + 1.75, 1.3, dz - .28, .08, .72);
  round(scene, 0xffe18c, dx + 1.75, 1.64, dz - .28, .32, .2, .32);
  const chair = at(283, 560);
  box(scene, 0xb37a51, chair.x, .55, chair.z, .9, .14, .9);
  box(scene, 0xb37a51, chair.x, .94, chair.z - .37, .9, 1.05, .14);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(scene, 0x89573e, chair.x + sx * .36, .27, chair.z + sz * .36, .12, .54, .12);
  // Shelf, books and the cat cushion.
  const sh = at(868, 522);
  box(scene, 0x996445, sh.x, 1.42, sh.z, 1.65, 2.84, .56);
  for (let row = 0; row < 4; row++) {
    box(scene, 0x6f4838, sh.x, .55 + row * .64, sh.z + .3, 1.46, .075, .05);
    for (let i = 0; i < 7; i++) box(scene, [0xef8e8d, 0xf3c964, 0x80b7ae, 0xb898cd, 0xf6ead0][i % 5],
      sh.x - .58 + i * .19, .78 + row * .64, sh.z + .16, .14, .36 + (i % 3) * .06, .26, i % 2 ? .15 : -.1);
  }
  const cb = at(884, 630);
  round(scene, 0x66b3b1, cb.x, .16, cb.z, 1.05, .22, .88);
  round(scene, 0xfff0d5, cb.x, .25, cb.z, .82, .14, .67);
  round(scene, 0xf4b7c3, cb.x, .31, cb.z, .3, .08, .34);
  // A toy ball and little wall pictures warm the corners.
  const ball = at(700, 530); round(scene, 0xffc95e, ball.x, .22, ball.z, .22);
  for (const [px, py, color] of [[-16.6, -8.9, 0x9bc8d5], [-13.6, -8.9, 0xf3b8aa]]) {
    const p = at(px, py); box(scene, 0x8f5c42, p.x, 2.15, back + .15, .9, .75, .08, 0, false);
    box(scene, color, p.x, 2.15, back + .2, .72, .58, .03, 0, false);
  }
  const npc = placeNpcs(scene, area, {mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8}});
  return {setNpc: npc.setNpc, update() {}};
}

export function kitchenWorld(scene, _kit, area) {
  const floor = new T.MeshLambertMaterial({map: floorTexture('kitchen')});
  plane(scene, floor, -3.45, 0, -3.35, 20, 12.5);
  // Back wall with tiled backsplash, side walls with the real stair/door gaps.
  wall(scene, 0xf8e7c9, -3.45, -8.72, 18.5, 3.15);
  box(scene, 0xc6e1d7, -3.45, 1.02, -8.58, 18, 1.72, .06, 0, false);
  for (let i = 0; i < 18; i++) box(scene, 0xf7f1dc, -11.8 + i, 1.12 + (i % 2) * .46, -8.52, .025, .09, .02, 0, false);
  wall(scene, 0xf5e2c2, -12.72, -4.8, 7.9, 3.05);
  box(scene, 0xf5e2c2, -12.72, 2.86, .55, 2.4, .58, .22);
  for (let i = 0; i < 5; i++) box(scene, i % 2 ? 0xc69570 : 0xb7805e, -12.72, .28 + i * .17, .4 + i * .42, 2.4, .17, .46);
  wall(scene, 0xf5e2c2, 5.7, -6.6, 4.3, 3.05, Math.PI / 2);
  wall(scene, 0xf5e2c2, 5.7, 1.2, 1.5, 3.05, Math.PI / 2);
  box(scene, 0xf5e2c2, 5.7, 2.86, -1.85, 4.95, .58, .22);
  for (const z of [-4.24, .54]) box(scene, 0x925b40, 5.58, 1.26, z, .32, 2.52, .24);
  box(scene, 0x8b5f46, 5.58, 2.55, -1.85, .34, .22, 5.15);
  windowFrame(scene, 5.52, 1.8, -1.85, 2.2, 2.05, 0xffe2a4, -Math.PI / 2);
  // Fridge and open shelves against the back wall.
  const fr = at(600, 335);
  box(scene, 0xf5efe1, fr.x, 1.25, fr.z, 1.15, 2.5, .95);
  box(scene, 0xd7e4df, fr.x, 1.72, fr.z + .49, 1.02, 1.42, .05, 0, false);
  box(scene, 0xd7e4df, fr.x, .53, fr.z + .49, 1.02, .82, .05, 0, false);
  for (const y of [1.1, 1.95]) cyl(scene, 0xaeb7b4, fr.x + .42, y, fr.z + .55, .035, .38);
  for (let i = 0; i < 4; i++) {
    const px = -10.6 + i * 1.0;
    box(scene, 0xd3b08c, px, 1.75 + (i % 2) * .55, -8.45, 1.05, .82, .55);
    for (let k = 0; k < 5; k++) cyl(scene, [0xd47f7e, 0xe7cf7b, 0x86b8a8, 0xf3ead8, 0xc39bd0][k % 5], px - .35 + k * .17, 1.62 + (i % 2) * .55, -7.98, .09, .34);
  }
  // Island with sink and a fruit bowl; the real level is at this side.
  const is = at(499, 506);
  box(scene, 0xb57d55, is.x, .48, is.z, 4.25, .96, 2.1);
  box(scene, 0xfff3da, is.x, 1.01, is.z, 4.55, .16, 2.35);
  box(scene, 0x78aeb4, is.x + 1.1, 1.1, is.z, 1.35, .06, 1.0, 0, false);
  box(scene, 0xe5f4f2, is.x + 1.1, 1.13, is.z, 1.2, .02, .86, 0, false);
  cyl(scene, 0xb4b9b8, is.x + 1.05, 1.38, is.z - .46, .045, .72);
  for (let i = 0; i < 5; i++) round(scene, [0xffac7e, 0xf26f78, 0xf4cd65, 0x9fcb7a, 0xf7a95f][i], is.x - 1.35 + i * .14, 1.17 + (i > 2 ? .12 : 0), is.z + .1, .16);
  cyl(scene, 0x6ca9b8, is.x - 1.1, 1.13, is.z + .1, .46, .1);
  // Dining table with chairs and the pancake breakfast.
  const dt = at(788, 450);
  cyl(scene, 0x9e6847, dt.x, .74, dt.z, 1.55, .14);
  cyl(scene, 0xc28a5f, dt.x, .36, dt.z, .23, .72);
  cyl(scene, 0x9e6847, dt.x, .06, dt.z, .62, .12);
  round(scene, 0xfff1d6, dt.x, .83, dt.z, 1.3, .025, 1.3);
  const bp = at(785, 448);
  cyl(scene, 0xfff7e8, bp.x, .87, bp.z, .45, .05);
  for (let i = 0; i < 4; i++) cyl(scene, i % 2 ? 0xf0b45d : 0xffd188, bp.x, .94 + i * .055, bp.z, .27 - i * .012, .055);
  round(scene, 0xffdf6d, bp.x, 1.17, bp.z, .07);
  for (const [ox, oz] of [[-.2, .06], [.17, -.1], [.12, .16]]) round(scene, 0x5d6db3, bp.x + ox, 1.1, bp.z + oz, .065);
  for (const [ox, oz] of [[0, 2.05], [-2.15, 0], [2.15, 0], [0, -2.05]]) {
    const x = dt.x + ox, z = dt.z + oz;
    box(scene, 0xb37a51, x, .54, z, 1.0, .13, 1.0);
    box(scene, 0xb37a51, x + (ox === 0 ? 0 : Math.sign(ox) * .43), .95, z + (oz === 0 ? 0 : Math.sign(oz) * .43), 1.0, .98, .13, ox === 0 ? 0 : Math.PI / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(scene, 0x89573e, x + sx * .38, .27, z + sz * .38, .12, .54, .12);
  }
  // Sofa, stairs opening and newel post.
  const sf = at(746, 666);
  box(scene, 0x6d9e98, sf.x, .46, sf.z, 3.25, .82, 1.25);
  box(scene, 0x7db2aa, sf.x, 1.04, sf.z + .48, 3.25, 1.15, .32);
  for (const s of [-1, 1]) box(scene, 0x5e8d87, sf.x + s * 1.52, .82, sf.z, .32, 1.05, 1.28);
  for (const s of [-1, 1]) box(scene, 0xffd9a2, sf.x + s * .7, .97, sf.z - .12, 1.05, .24, .95);
  box(scene, 0xf0b6c0, sf.x - .8, 1.02, sf.z - .15, .55, .26, .88, .23);
  const nw = at(384, 705);
  cyl(scene, 0x8a5840, nw.x, 1.2, nw.z, .26, 2.4, .16);
  round(scene, 0xe5ae6c, nw.x, 2.52, nw.z, .32, .26, .32);
  // Ceiling lamp glow.
  const light = new T.PointLight(0xffdfae, 18, 17, 2);
  light.position.set(-4, 3.7, -3.3); scene.add(light);
  round(scene, 0xfff0c2, -4, 3.72, -3.3, .38, .22, .38);
  const npc = placeNpcs(scene, area, {
    mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8},
    'milo-hoodie': {coat: 0x816b9d, hair: 0x5e4035},
    oliver: {coat: 0x88a56f, hair: 0x8e6a4b},
  });
  return {setNpc: npc.setNpc, update() {}};
}
