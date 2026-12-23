// Cozy 3D dollhouse rooms for Fae's house. Floors and furniture follow the
// real walkable polygon and prop footprints from the shipped area data, so
// the 3D paths line up with core collision and nothing blocks the camera.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mapPoint} from './campaign-math.js';
import {shade} from './paint.js';

const SCALE = 38, at = (px, py) => mapPoint(px, py);
const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const C = {
  wall: 0xf8e8cc, wallShade: 0xefdab9, trim: 0xa16d4e, wood: 0xcb9a68, woodDark: 0xa06c4d,
  cream: 0xfff2d9, honey: 0xe8bb79, lavender: 0xb99fd2, plum: 0x816b9d, pink: 0xf2b7c2,
  mint: 0xa0d3c5, teal: 0x70adb0, sky: 0x9dd5e8, gold: 0xf3c965, coral: 0xe88973, leaf: 0x6fa561,
};
const mat = (color, opts = {}) => new T.MeshLambertMaterial({color, ...opts});
function soft(scene, color, x, y, z, w, h, d, r = .12, ry = 0, cast = true) {
  const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), mat(color));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
function ball(scene, color, x, y, z, w, h = w, d = w, cast = true) {
  const m = new T.Mesh(new T.SphereGeometry(1, 18, 12), mat(color));
  m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
function rod(scene, color, x, y, z, r, h, base = r) {
  const m = new T.Mesh(new T.CylinderGeometry(r, base, h, 16), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function floorTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  if (kind === 'bedroom') {
    g.fillStyle = '#ddb98a'; g.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 40) {
      g.fillStyle = (y / 40) % 2 ? '#d0a273' : '#e6c596'; g.fillRect(0, y, 1024, 4);
      for (let x = (y / 40) % 2 ? 90 : 12; x < 1024; x += 200) { g.fillStyle = '#b989603d'; g.fillRect(x, y, 3, 40); }
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = i % 2 ? '#fff4d01c' : '#9d6a4414'; g.beginPath();
      g.ellipse((i * 173) % 1024, (i * 89) % 512, 28 + i % 34, 3 + i % 4, .05, 0, Math.PI * 2); g.fill();
    }
  } else {
    g.fillStyle = '#d9c29b'; g.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 64) for (let x = 0; x < 1024; x += 64) {
      g.fillStyle = ((x + y) / 64) % 2 ? '#f9eaca' : '#ead2a9'; g.fillRect(x + 2, y + 2, 60, 60);
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = i % 2 ? '#fff8e62e' : '#c7976a12'; g.beginPath();
      g.ellipse((i * 153) % 1024, (i * 83) % 512, 22 + i % 22, 4, 0, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(1 / 15, 1 / 10); t.anisotropy = 8; return t;
}
function roomFloor(scene, area, kind) {
  const pts = area.walkable.map(([x, y]) => mapPoint(x, y));
  const shape = new T.Shape();
  pts.forEach((p, i) => i === 0 ? shape.moveTo(p.x, -p.z) : shape.lineTo(p.x, -p.z));
  shape.closePath();
  const floor = new T.Mesh(new T.ShapeGeometry(shape), new T.MeshLambertMaterial({map: floorTexture(kind), side: T.DoubleSide}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = .002; floor.receiveShadow = true; scene.add(floor);
  // Subtle warm mat under the room gives the cutaway a finished edge.
  const under = new T.Mesh(new T.PlaneGeometry(1, 1), mat(0xf2e2cb)); under.rotation.x = -Math.PI / 2; under.position.y = -.03;
  const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
  const bx = Math.min(...xs) - 1.4, bz = Math.min(...zs) - 1.4;
  under.scale.set(Math.max(...xs) - bx + 1.4, Math.max(...zs) - bz + 1.4, 1); under.position.x = (bx + Math.max(...xs) + 1.4) / 2; under.position.z = (bz + Math.max(...zs) + 1.4) / 2;
  scene.add(under);
  // Low painted wainscot trim hugs the walkable edges (never tall side walls).
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dz = b.z - a.z;
    soft(scene, C.trim, (a.x + b.x) / 2, .13, (a.z + b.z) / 2, .16, .26, Math.hypot(dx, dz), .055, Math.atan2(dx, dz), false);
    if (i !== 0) soft(scene, 0xfff0d5, (a.x + b.x) / 2, .29, (a.z + b.z) / 2, .24, .07, Math.hypot(dx, dz), .03, Math.atan2(dx, dz), false);
  }
  return pts;
}
function backWall(scene, x0, x1, z, gap = null) {
  const h = 3.25, cy = h / 2;
  const panel = (ax, bx, y, hh) => soft(scene, C.wall, (ax + bx) / 2, y, z, bx - ax, hh, .2, .035, 0, false);
  if (gap === null) panel(x0, x1, cy, h);
  else {
    panel(x0, gap[0], cy, h); panel(gap[1], x1, cy, h); panel(gap[0], gap[1], 2.94, .62);
    // A lit hallway beyond the opening reads as a real exit, not a dark panel.
    soft(scene, 0xf6dcae, (gap[0] + gap[1]) / 2, 1.15, z - .58, gap[1] - gap[0] - .16, 2.3, .1, .04, 0, false);
    soft(scene, 0xd9b483, (gap[0] + gap[1]) / 2, .028, z - .52, gap[1] - gap[0] - .28, .055, 1.0, .1, 0, false);
    for (const gx of gap) soft(scene, C.trim, gx, 1.22, z + .02, .19, 2.44, .28, .06, 0, false);
    soft(scene, C.trim, (gap[0] + gap[1]) / 2, 2.5, z + .02, gap[1] - gap[0] + .22, .17, .28, .06, 0, false);
    ball(scene, 0xffe5a6, (gap[0] + gap[1]) / 2, 2.86, z + .17, .15, .15, .1, false);
  }
  soft(scene, C.wallShade, (x0 + x1) / 2, .74, z + .12, x1 - x0, 1.16, .05, .025, 0, false);
  soft(scene, C.trim, (x0 + x1) / 2, 1.36, z + .145, x1 - x0, .11, .08, .035, 0, false);
  soft(scene, C.trim, (x0 + x1) / 2, 3.2, z + .02, x1 - x0 + .14, .16, .28, .06, 0, false);
  soft(scene, C.woodDark, (x0 + x1) / 2, .1, z + .1, x1 - x0, .2, .1, .04, 0, false);
}
function windowArt(scene, x, y, z, w = 2.15, h = 1.42, curtain = C.honey) {
  soft(scene, C.cream, x, y, z + .1, w + .22, h + .22, .11, .075, 0, false);
  soft(scene, C.sky, x, y, z + .165, w, h, .025, .03, 0, false);
  soft(scene, 0xdff6ff, x - w * .18, y - h * .18, z + .19, w * .38, h * .22, .015, .02, 0, false);
  for (const px of [-w / 2, 0, w / 2]) soft(scene, C.cream, x + px, y, z + .205, .07, h + .04, .055, .02, 0, false);
  for (const py of [-h / 2, 0, h / 2]) soft(scene, C.cream, x, y + py, z + .205, w + .04, .07, .055, .02, 0, false);
  for (const s of [-1, 1]) {
    soft(scene, curtain, x + s * (w / 2 + .2), y, z + .22, w * .24, h + .34, .085, .045, 0, false);
    ball(scene, 0x8f674f, x + s * (w / 2 + .2), y - h / 2 - .25, z + .25, .055, .055, .055, false);
  }
  soft(scene, C.woodDark, x, y - h / 2 - .17, z + .22, w + .42, .13, .26, .05);
}
function stringLights(scene, x0, x1, z, y) {
  const colors = [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce];
  for (let i = 0; i <= 13; i++) {
    const u = i / 13, x = x0 + (x1 - x0) * u, sag = Math.sin(u * Math.PI) * .3;
    ball(scene, colors[i % 4], x, y - sag, z + .26, .072, .082, .072, false);
    if (i > 0) soft(scene, 0x9b765d, x - (x1 - x0) / 26, y - sag + .03, z + .25, Math.abs(x1 - x0) / 13, .018, .018, .006, 0, false);
  }
}
function rug(scene, x, z, w, d, base, border, accent) {
  soft(scene, border, x, .022, z, w + .3, .04, d + .3, .22, 0, false);
  soft(scene, base, x, .048, z, w, .03, d, .2, 0, false);
  soft(scene, accent, x, .07, z, w * .68, .016, d * .5, .16, 0, false);
}
function person(scene, coat, hair, skin = 0xf2bc97, apron = null) {
  const group = new T.Group();
  const add = (geo, color, x, y, z) => { const m = new T.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
  for (const s of [-1, 1]) {
    add(new T.CylinderGeometry(.085, .075, .44, 10), 0x56607a, s * .11, .25, 0);
    add(new T.SphereGeometry(.095, 10, 7).scale(1, .6, 1.4), 0x66463d, s * .11, .065, .05);
    add(new T.CylinderGeometry(.068, .062, .48, 10), coat, s * .29, .9, 0).rotation.z = s * .18;
    add(new T.SphereGeometry(.078, 10, 7), skin, s * .34, .64, 0);
  }
  add(new T.CylinderGeometry(.2, .27, .62, 14), coat, 0, .78, 0);
  if (apron !== null) add(new T.BoxGeometry(.32, .46, .05), apron, 0, .76, .22).rotation.x = -.05;
  add(new T.SphereGeometry(.235, 18, 12), skin, 0, 1.36, 0);
  add(new T.SphereGeometry(.246, 18, 11).scale(1.03, .76, 1.02), hair, 0, 1.45, -.03);
  add(new T.SphereGeometry(.105, 12, 8), hair, 0, 1.58, -.2);
  for (const s of [-1, 1]) {
    add(new T.SphereGeometry(.025, 8, 6), 0x452c2a, s * .085, 1.36, .216);
    add(new T.SphereGeometry(.042, 8, 6).scale(1, .55, .4), 0xf39a8c, s * .13, 1.29, .2);
  }
  add(new T.SphereGeometry(.047, 8, 6).scale(1, .5, .5), 0xd58477, 0, 1.28, .23);
  const shadow = new T.Mesh(new T.PlaneGeometry(1.2, .88), new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .03; group.add(shadow);
  scene.add(group); return group;
}
function placeNpcs(scene, area, styles) {
  const groups = {};
  for (const npc of area.npcs) {
    const s = styles[npc.id] ?? {};
    groups[npc.id] = person(scene, s.coat ?? 0xb18db9, s.hair ?? 0x6a4432, 0xf2bc97, s.apron ?? null);
  }
  const setNpc = (id, px, py, facing = 'down') => {
    const g = groups[id]; if (!g) return; const p = at(px, py);
    g.position.set(p.x, 0, p.z); g.rotation.y = FACING_YAW[facing] ?? 0;
  };
  for (const npc of area.npcs) setNpc(npc.id, npc.point.x, npc.point.y, npc.facing);
  return setNpc;
}
function shelf(scene, x, z, ry, width, height, length) {
  const group = new T.Group(); group.position.set(x, 0, z); group.rotation.y = ry; scene.add(group);
  const add = (color, px, py, pz, w, h, d, r = .06) => {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), mat(color));
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  add(C.wood, 0, height / 2, 0, width, height, length, .09);
  add(C.woodDark, -width / 2 - .015, height / 2, 0, .06, height * .92, length * .88, .03);
  const rows = 4, cols = 7;
  for (let row = 0; row < rows; row++) {
    const y = .38 + row * (height - .55) / rows;
    add(C.woodDark, -width / 2 - .035, y - .28, 0, .08, .06, length * .86, .025);
    for (let i = 0; i < cols; i++) add([0xef8e8d, 0xf3c964, C.mint, C.lavender, 0xfff0cf, C.teal][((i + row) % 6)],
      -width / 2 - .075, y - .02, -length * .36 + i * length * .72 / (cols - 1), .12, .36 + (i % 3) * .06, .24, .035);
  }
  return group;
}

export function bedroomWorld(scene, _kit, area) {
  roomFloor(scene, area, 'bedroom');
  // North backdrop wall only, with the real hall doorway and window.
  const wallZ = -9.12;
  backWall(scene, -18.0, -3.02, wallZ, [-11.05, -7.88]);
  for (const x of [-11.08, -7.86]) soft(scene, C.woodDark, x, 1.28, wallZ + .11, .22, 2.5, .3, .055);
  soft(scene, C.woodDark, -9.47, 2.56, wallZ + .11, 3.42, .22, .3, .055);
  windowArt(scene, -6.55, 1.92, wallZ + .05, 1.95, 1.4);
  stringLights(scene, -17.3, -3.5, wallZ + .03, 3.03);
  for (const [x, w, color] of [[-15.3, .8, 0xb7dce2], [-13.9, .72, 0xf5c1b3]]) {
    soft(scene, C.woodDark, x, 2.2, wallZ + .14, w + .16, .66, .07, .045, 0, false);
    soft(scene, color, x, 2.2, wallZ + .19, w - .1, .49, .03, .035, 0, false);
  }
  // Real bed footprint: x 180..450, y 288..380 (horizontal, head to the west).
  const bx = -15.0, bz = -7.71;
  soft(scene, C.woodDark, -18.5, 1.05, bz, .24, 2.0, 2.4, .09);
  soft(scene, C.woodDark, -11.5, .42, bz, .22, .62, 2.3, .08);
  soft(scene, C.wood, bx, .24, bz, 6.8, .46, 2.2, .15);
  soft(scene, 0xfff5e3, bx, .59, bz, 6.36, .34, 1.92, .17);
  soft(scene, 0xfffaf0, -17.15, .82, -8.22, 1.45, .27, .86, .13, .04);
  soft(scene, 0xfffaf0, -17.15, .82, -7.2, 1.45, .27, .86, .13, -.04);
  const quilt = [0xc4a6d6, 0xf3c0c8, 0xf8de98, 0xa8d7cb, 0xa7cde5, 0xf4c6d5];
  for (let i = 0; i < 8; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    soft(scene, quilt[i % 6], -15.55 + col * 1.1, .81 + row * .035, -7.77 + row * .94, 1.1, .14, .95, .075);
  }
  soft(scene, C.lavender, -12.12, .885, bz, .33, .15, 1.95, .055);
  // Cushion and journal at the real reading point.
  const j = at(420, 405);
  soft(scene, C.lavender, j.x, .17, j.z, 1.25, .26, 1.05, .24);
  soft(scene, 0x8e5c45, j.x, .37, j.z, .6, .1, .76, .04, .18);
  soft(scene, 0xffe4a0, j.x, .43, j.z, .47, .022, .61, .025, .18, false);
  // Desk along the left wall, inside footprint x95..285, y400..625.
  const dx = -17.55, dz = -3.0;
  soft(scene, C.wood, dx, .84, dz, 3.1, .17, 4.7, .085);
  soft(scene, C.woodDark, dx - 1.22, .77, dz, .5, .82, 4.45, .07);
  soft(scene, C.cream, dx - .3, .9, dz + .9, 2.0, .1, .85, .055, .08, false);
  for (const z of [-.8, -.1, .6]) soft(scene, C.woodDark, dx - 1.48, .45, dz + z, .07, .8, .07, .03);
  const lampX = dx + .95, lampZ = dz - 1.55;
  rod(scene, C.gold, lampX, 1.42, lampZ, .06, .86, .09);
  rod(scene, C.honey, lampX, 1.9, lampZ, .36, .32, .2);
  ball(scene, 0xfff0bf, lampX, 1.8, lampZ, .14, .18, .14, false);
  soft(scene, 0xfff2d8, dx + .95, .95, dz - .55, 1.05, .06, .78, .04, -.1, false);
  soft(scene, C.plum, dx + .95, .99, dz - .55, .45, .035, .3, .02, -.1, false);
  // Chair matching its real footprint, tucked toward the desk.
  const ch = at(283, 560);
  soft(scene, 0xc58e62, ch.x - .5, .56, ch.z, 1.05, .18, 1.05, .11);
  soft(scene, 0xc58e62, ch.x - .98, 1.02, ch.z, .17, 1.02, 1.05, .08);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(scene, C.trim, ch.x - .5 + sx * .38, .27, ch.z + sz * .38, .055, .54);
  // Shelf along the slanted right edge (footprint x795..940, y285..522).
  shelf(scene, -0.55, -5.85, .47, .84, 2.55, 4.5);
  // Cat bed at real footprint x822..945, y572..630.
  soft(scene, C.lavender, .02, .17, -.68, 2.65, .32, 1.35, .3);
  soft(scene, 0xfff1dc, .02, .31, -.68, 2.05, .15, .92, .25);
  // Muted braided oval rug in the open floor between bed, desk and shelf.
  rug(scene, -8.4, -4.35, 3.5, 2.15, 0xb9cdb4, 0xfff0d5, 0xe9d0ba);
  // Small toys and plants.
  for (const [x, z, col] of [[-7.6, -6.05, C.coral], [-7.0, -6.25, C.gold], [-8.35, -5.95, C.mint]]) soft(scene, col, x, .24, z, .42, .42, .42, .07, .25);
  ball(scene, 0xffcf66, -6.2, .2, -5.4, .2);
  const pot = at(700, 500); rod(scene, C.coral, pot.x, .28, pot.z, .26, .42, .19);
  ball(scene, C.leaf, pot.x, .66, pot.z, .42, .4, .4); ball(scene, C.pink, pot.x + .08, .92, pot.z, .13); ball(scene, C.gold, pot.x - .16, .86, pot.z + .05, .1);
  const glow = new T.PointLight(0xffe6ba, 11, 22, 2); glow.position.set(-8.5, 5.5, -2.5); scene.add(glow);
  const setNpc = placeNpcs(scene, area, {mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8}});
  return {setNpc, update() {}};
}

export function kitchenWorld(scene, _kit, area) {
  roomFloor(scene, area, 'kitchen');
  const wallZ = -8.62;
  backWall(scene, -12.75, 3.5, wallZ);
  soft(scene, 0xc8e5dc, -4.6, 1.35, wallZ + .145, 16.0, 1.75, .06, .025, 0, false);
  for (let i = 0; i < 14; i++) soft(scene, 0xfaf4e2, -11.9 + i * 1.05, 1.22 + (i % 2) * .5, wallZ + .18, .025, .085, .018, .008, 0, false);
  windowArt(scene, -2.2, 2.02, wallZ + .05, 2.45, 1.38, 0xffe2a4);
  stringLights(scene, -12.0, 3.0, wallZ + .03, 3.02);
  // Back-wall run: cabinets, cooktop, shelves, fridge at the real interact point.
  for (let i = 0; i < 4; i++) {
    const cx = -12.05 + i * 1.75;
    soft(scene, C.wood, cx, .52, wallZ + .46, 1.62, 1.02, .95, .09);
    soft(scene, C.cream, cx, 1.07, wallZ + .46, 1.76, .13, 1.05, .075, 0, false);
    soft(scene, C.woodDark, cx, 1.09, wallZ + .94, .95, .055, .05, .028, 0, false);
    soft(scene, C.wood, cx, 2.52, wallZ + .33, 1.62, .86, .62, .09);
    soft(scene, C.woodDark, cx, 2.08, wallZ + .56, .95, .055, .05, .028, 0, false);
  }
  soft(scene, 0x48515e, -8.95, 1.15, wallZ + .5, 2.0, .055, .95, .03, 0, false);
  for (const x of [-9.5, -8.5]) ball(scene, 0xf0a184, x, 1.2, wallZ + .5, .3, .06, .3, false);
  for (let i = 0; i < 7; i++) rod(scene, [0xd47f7e, 0xe7cf7b, C.mint, C.cream, C.lavender][i % 5], -11.5 + i * .25, 1.56, wallZ + 1.02, .095, .34);
  const fr = at(600, 355);
  soft(scene, 0xfff6e8, fr.x, 1.32, wallZ + .75, 1.72, 2.64, 1.25, .13);
  soft(scene, 0xd5e6e0, fr.x, 1.8, wallZ + 1.39, 1.44, 1.32, .055, .05, 0, false);
  soft(scene, 0xd5e6e0, fr.x, .66, wallZ + 1.39, 1.44, .76, .055, .05, 0, false);
  for (const y of [1.17, 2.02]) rod(scene, 0xb9c3bf, fr.x + .53, y, wallZ + 1.45, .032, .36);
  ball(scene, C.pink, fr.x - .32, 2.3, wallZ + 1.44, .09, .09, .025, false);
  // Island inside footprint x422..575, y350..506.
  const is = at(499, 440);
  soft(scene, C.wood, is.x, .48, is.z, 4.0, .96, 3.55, .14);
  soft(scene, C.cream, is.x, 1.05, is.z, 4.28, .18, 3.82, .1);
  soft(scene, 0x72acb1, is.x + .9, 1.16, is.z - .2, 1.35, .075, 1.05, .08, 0, false);
  soft(scene, 0xe3f5f3, is.x + .9, 1.19, is.z - .2, 1.15, .03, .85, .055, 0, false);
  rod(scene, 0xb3bab8, is.x + .85, 1.44, is.z - .68, .045, .7);
  rod(scene, 0xb3bab8, is.x + .85, 1.78, is.z - .58, .04, .26).rotation.x = Math.PI / 2;
  rod(scene, C.teal, is.x - 1.3, 1.22, is.z + .3, .46, .15, .33);
  for (let i = 0; i < 6; i++) ball(scene, [C.coral, 0xf4cd65, 0x9fcb7a, 0xffb16e, 0xf39b8d, 0xffda8c][i],
    is.x - 1.52 + (i % 3) * .22, 1.34 + Math.floor(i / 3) * .12, is.z + .26 + (i % 2) * .12, .14);
  soft(scene, C.pink, is.x + .1, 1.12, is.z + .95, .95, .06, .62, .035, 0, false);
  // Round dining table and four chairs within footprint x675..900, y335..450.
  const dt = at(788, 405);
  rod(scene, C.woodDark, dt.x, .36, dt.z, .27, .72, .44);
  rod(scene, C.woodDark, dt.x, .06, dt.z, .68, .12, .78);
  rod(scene, C.wood, dt.x, .8, dt.z, 1.53, .14, 1.53);
  for (const [ox, oz] of [[0, 1.8], [-2.16, 0], [2.16, 0], [0, -1.76]]) {
    const x = dt.x + ox, z = dt.z + oz, alongX = ox !== 0;
    soft(scene, 0xc58e62, x, .58, z, 1.0, .17, 1.0, .095);
    soft(scene, 0xc58e62, x + (alongX ? Math.sign(ox) * .46 : 0), 1.08, z + (alongX ? 0 : Math.sign(oz) * .46), alongX ? .15 : 1.0, 1.22, alongX ? 1.0 : .15, .075);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(scene, C.trim, x + sx * .34, .27, z + sz * .34, .05, .53);
  }
  const bp = at(785, 448);
  rod(scene, 0xfff8ea, dt.x, .91, dt.z, .48, .055);
  for (let i = 0; i < 4; i++) rod(scene, i % 2 ? 0xefb45e : 0xffd38b, dt.x, .98 + i * .062, dt.z, .27 - i * .012, .06);
  ball(scene, 0xffdf6d, dt.x, 1.26, dt.z, .08, .055, .08);
  for (const [ox, oz] of [[-.2, .07], [.17, -.09], [.1, .18]]) ball(scene, 0x5d6db3, dt.x + ox, 1.24, dt.z + oz, .07);
  rod(scene, 0xffe1b4, bp.x - .5, .94, dt.z - .85, .36, .045);
  // Sofa inside footprint x684..808, y552..666.
  const sf = at(746, 610);
  soft(scene, 0x75a7a1, sf.x, .44, sf.z + .25, 3.15, .82, 1.2, .22);
  soft(scene, 0x88bab2, sf.x, 1.03, sf.z - .42, 3.15, 1.14, .4, .17);
  for (const s of [-1, 1]) soft(scene, 0x63928d, sf.x + s * 1.46, .82, sf.z + .12, .34, 1.12, 1.3, .15);
  for (const s of [-1, 1]) soft(scene, 0xffdda8, sf.x + s * .72, .93, sf.z + .13, 1.05, .23, .92, .105);
  soft(scene, C.pink, sf.x - .85, 1.15, sf.z - .08, .58, .5, .22, .1, .28);
  // Stair newel post and a few rounded treads at the real left doorway.
  const nw = at(384, 705);
  rod(scene, C.woodDark, nw.x, 1.14, nw.z, .24, 2.28, .16); ball(scene, C.honey, nw.x, 2.42, nw.z, .32, .26, .32);
  for (let i = 0; i < 3; i++) soft(scene, i % 2 ? C.wood : C.honey, nw.x - .65 - i * .52, .12 - i * .055, nw.z + .15, .58, .24, 1.5, .08, 0, false);
  rod(scene, C.woodDark, nw.x - .55, .8, nw.z - .76, .07, 1.55, .09);
  // Front door to the plaza on the real east transition.
  const frontTrigger = area.triggers.find(t => t.id === 'front-door');
  if (frontTrigger) {
    const pts = frontTrigger.polygon.map(([x, y]) => at(x, y));
    const fx = pts.reduce((s, p) => s + p.x, 0) / pts.length, fz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
    for (const s of [-1, 1]) soft(scene, C.woodDark, fx, 1.3, fz + s * .82, .17, 2.6, .17, .055, 0, false);
    soft(scene, C.woodDark, fx, 2.56, fz, .17, .17, 1.82, .055, 0, false);
    soft(scene, 0xe6c594, fx + .04, 1.24, fz, .08, 2.34, 1.48, .035, 0, false);
    soft(scene, 0xffe7b4, fx + .08, 1.85, fz, .04, .84, .86, .035, 0, false);
    ball(scene, C.gold, fx + .13, 1.15, fz - .43, .075, .075, .075, false);
    rug(scene, fx - .75, fz, 1.25, 1.35, 0xb7cdb5, 0xffeac4, 0xe8d0ba, .025);
    // A compact sign above the door identifies the exit to the plaza.
    soft(scene, C.cream, fx - .09, 2.86, fz, .1, .34, 1.18, .045, 0, false);
    ball(scene, C.coral, fx - .16, 2.86, fz, .03, .12, .12, false);
  }
  // Layered rugs: a small one by the sofa and a soft mat under the island.
  rug(scene, sf.x + .55, sf.z - 2.7, 3.3, 1.95, 0xa9c9bf, 0xfff0d4, 0xeed7cc);
  rod(scene, 0x8f674e, is.x, 4.3, is.z, .022, 1.7);
  soft(scene, C.honey, is.x, 3.48, is.z, 1.02, .36, 1.02, .23);
  ball(scene, 0xfff1c2, is.x, 3.26, is.z, .18, .23, .18, false);
  const glow = new T.PointLight(0xffe7ba, 17, 25, 2); glow.position.set(-3.5, 5, -3); scene.add(glow);
  const setNpc = placeNpcs(scene, area, {
    mom: {coat: 0xd7817c, hair: 0x865239, apron: 0xffe6b8},
    'milo-hoodie': {coat: 0x816b9d, hair: 0x5e4035},
    oliver: {coat: 0x88a56f, hair: 0x8e6a4b},
  });
  return {setNpc, update() {}};
}
