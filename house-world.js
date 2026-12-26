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
// Clip the north perimeter trim around the real doorway so the exit stays clear.
function doorwaySpans(a, b, gap) {
  const dx = b.x - a.x;
  if (Math.abs(dx) < 1e-6) return [[a, b]];
  const t = x => (x - a.x) / dx;
  const t0 = Math.min(t(gap[0]), t(gap[1])), t1 = Math.max(t(gap[0]), t(gap[1]));
  if (t1 <= 0 || t0 >= 1) return [[a, b]];
  const point = u => ({x: a.x + dx * u, z: a.z + (b.z - a.z) * u});
  const spans = [];
  if (t0 > 0) spans.push([a, point(Math.min(t0, 1))]);
  if (t1 < 1) spans.push([point(Math.max(t1, 0)), b]);
  return spans;
}
function edgeDoorSpans(a, b, triggers) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  if (len < .1) return [[0, len]];
  const ux = dx / len, uz = dz / len, cuts = [];
  for (const trigger of triggers ?? []) {
    if (!Array.isArray(trigger.polygon)) continue;
    const pts = trigger.polygon.map(([x, y]) => mapPoint(x, y));
    let lo = Infinity, hi = -Infinity, near = false;
    for (const p of pts) {
      const rx = p.x - a.x, rz = p.z - a.z;
      const along = rx * ux + rz * uz, across = Math.abs(rx * -uz + rz * ux);
      if (across < 1.35) near = true;
      lo = Math.min(lo, along); hi = Math.max(hi, along);
    }
    if (!near || hi <= 0 || lo >= len) continue;
    cuts.push([Math.max(0, lo - .16), Math.min(len, hi + .16)]);
  }
  let spans = [[0, len]];
  for (const [lo, hi] of cuts) spans = spans.flatMap(([x, y]) => {
    if (hi <= x || lo >= y) return [[x, y]];
    const out = [];
    if (lo > x + .04) out.push([x, lo]);
    if (hi < y - .04) out.push([hi, y]);
    return out;
  });
  return spans.map(([lo, hi]) => [
    {x: a.x + ux * lo, z: a.z + uz * lo},
    {x: a.x + ux * hi, z: a.z + uz * hi},
  ]);
}
function roomFloor(scene, area, kind, doorGap = null) {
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
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const spans = i === 0 && doorGap !== null ? doorwaySpans(a, b, doorGap) : edgeDoorSpans(a, b, area.triggers);
    for (const [p, q] of spans) {
      const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz);
      if (len < .04) continue;
      soft(scene, C.trim, (p.x + q.x) / 2, .13, (p.z + q.z) / 2, .16, .26, len, .055, Math.atan2(dx, dz), false);
      if (i !== 0) soft(scene, 0xfff0d5, (p.x + q.x) / 2, .29, (p.z + q.z) / 2, .24, .07, len, .03, Math.atan2(dx, dz), false);
    }
  }
  return pts;
}
function backWall(scene, x0, x1, z, gap = null) {
  const h = 3.25, cy = h / 2;
  const panel = (ax, bx, y, hh) => soft(scene, C.wall, (ax + bx) / 2, y, z, bx - ax, hh, .2, .035, 0, false);
  if (gap === null) panel(x0, x1, cy, h);
  else {
    const cx = (gap[0] + gap[1]) / 2, hw = gap[1] - gap[0], depth = 1.6, hz = z - depth;
    panel(x0, gap[0], cy, h); panel(gap[1], x1, cy, h); panel(gap[0], gap[1], 2.9, .7);
    // Recessed hallway past the opening: real floor, walls and picture plus a
    // saddle threshold and sconce so the exit reads as a place, not a blank panel.
    soft(scene, 0xe4c08c, cx, .005, z - depth / 2, hw - .18, .04, depth + .2, .02, 0, false);
    for (const off of [-.85, 0, .85]) soft(scene, 0xc99a67, cx + off, .029, z - depth / 2, .028, .012, depth - .14, .01, 0, false);
    rug(scene, cx, z - depth * .57, hw * .4, .62, 0xd6b2c0, 0xffe9c4, 0xe9cdb0);
    soft(scene, C.wood, cx, .028, z + .04, hw - .05, .06, .38, .035, 0, false);
    for (const gx of gap) soft(scene, C.wallShade, gx, cy, z - depth / 2, .2, h, depth + .04, .035, 0, false);
    soft(scene, C.wall, cx, cy, hz, hw + .4, h, .2, .035, 0, false);
    soft(scene, C.wallShade, cx, .74, hz + .12, hw + .1, 1.16, .05, .025, 0, false);
    soft(scene, C.trim, cx, 1.36, hz + .145, hw + .1, .11, .08, .035, 0, false);
    soft(scene, C.woodDark, cx, .1, hz + .1, hw + .1, .2, .1, .04, 0, false);
    soft(scene, C.trim, cx, 3.2, hz + .02, hw + .2, .16, .28, .06, 0, false);
    soft(scene, C.woodDark, cx - .45, 2.04, hz + .12, .82, .62, .08, .04, 0, false);
    soft(scene, 0xffe6b8, cx - .45, 2.04, hz + .17, .64, .44, .035, .028, 0, false);
    soft(scene, C.leaf, cx - .45, 1.96, hz + .195, .5, .18, .02, .02, 0, false);
    ball(scene, C.gold, cx - .3, 2.15, hz + .2, .07, .07, .02, false);
    soft(scene, C.gold, cx + .55, 1.98, hz + .12, .16, .28, .06, .03, 0, false);
    soft(scene, C.gold, cx + .55, 2.06, hz + .22, .055, .055, .24, .025, 0, false);
    ball(scene, C.honey, cx + .55, 2.05, hz + .35, .17, .07, .17, false);
    ball(scene, 0xfff0c4, cx + .55, 2.14, hz + .35, .13, .16, .13, false);
    const hallGlow = new T.PointLight(0xffd9a0, 4, 6, 2);
    hallGlow.position.set(cx + .55, 2.1, hz + .55); scene.add(hallGlow);
    for (const gx of gap) soft(scene, C.trim, gx, 1.22, z + .02, .19, 2.44, .28, .06, 0, false);
    soft(scene, C.trim, cx, 2.5, z + .02, hw + .22, .17, .28, .06, 0, false);
    ball(scene, 0xffe5a6, cx, 2.86, z + .17, .15, .15, .1, false);
  }
  const spans = gap === null ? [[x0, x1]] : [[x0, gap[0]], [gap[1], x1]].filter(([a, b]) => b - a > .02);
  for (const [a, b] of spans) {
    const mid = (a + b) / 2, w = b - a;
    soft(scene, C.wallShade, mid, .74, z + .12, w, 1.16, .05, .025, 0, false);
    soft(scene, C.trim, mid, 1.36, z + .145, w, .11, .08, .035, 0, false);
    soft(scene, C.trim, mid, 3.2, z + .02, w + .14, .16, .28, .06, 0, false);
    soft(scene, C.woodDark, mid, .1, z + .1, w, .2, .1, .04, 0, false);
  }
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
// --- House NPC figures ----------------------------------------------------
// NPCs live inside the room group, which story.js compresses on x/z to fit the
// stage. Counter-scale the root so bodies keep their authored proportions at
// the same mapped positions; rotate the body inside the root so the non-uniform
// counter-scale never shears a left- or right-facing figure.
const NPC_SPHERE = new T.SphereGeometry(1, 16, 10);
const NPC_MATS = new Map();
function npcMat(color) {
  let material = NPC_MATS.get(color);
  if (material === undefined) { material = new T.MeshLambertMaterial({color}); NPC_MATS.set(color, material); }
  return material;
}
function npcMesh(parent, geo, color, x, y, z, opts = {}) {
  const mesh = new T.Mesh(geo, npcMat(color));
  mesh.position.set(x, y, z);
  if (opts.scale) mesh.scale.set(...opts.scale);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function npcOval(parent, color, x, y, z, w, h = w, d = w, rot = null) {
  return npcMesh(parent, NPC_SPHERE, color, x, y, z, {scale: [w, h, d], rot});
}
function npcCyl(parent, color, rTop, rBot, h, x, y, z, opts = {}) {
  const geo = new T.CylinderGeometry(rTop, rBot, h, opts.segments ?? 14);
  return npcMesh(parent, geo, color, x, y, z, opts);
}
function npcBox(parent, color, x, y, z, w, h, d, radius = .03, rot = null) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.05, h / 2.05, d / 2.05));
  return npcMesh(parent, geo, color, x, y, z, {rot});
}
function npcShadow(parent, width, depth, y = .028) {
  const shadow = new T.Mesh(new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({map: shade, transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = y; parent.add(shadow);
  return shadow;
}
function npcSmile(parent, color, x, y, z, radius, tube) {
  const geo = new T.TorusGeometry(radius, tube, 6, 14, Math.PI);
  return npcMesh(parent, geo, color, x, y, z, {rot: [0, 0, Math.PI], cast: false});
}
function blink(t, period = 3.8, phase = 0) {
  const cycle = (t + phase) % period;
  const distance = Math.abs(cycle - period * .58);
  return distance < .085 ? .12 + .88 * (distance / .085) : 1;
}
const MOM = {
  cardigan: 0xd88d5c, rib: 0xb96a3f, dress: 0x8c9c74, apron: 0xf7dabc,
  trim: 0xd9a27f, terracotta: 0xb9795f, hair: 0x936046, hairLight: 0xb88061,
  skin: 0xfbd6bc, cheek: 0xf2a595, shoes: 0x9a5f43, eye: 0x5b3530, mouth: 0x8a4a3d,
};
const OLIVER = {
  onesie: 0xbcd9ee, onesieLight: 0xd3e8f6, trim: 0xfff3e2, skin: 0xfad9c2,
  cheek: 0xf0ad9d, hair: 0x8d685e, hairLight: 0xb98f7c, eye: 0x4f3430,
  mouth: 0x8a4a3d, wood: 0xc1917d, woodPeach: 0xd8a080, woodCream: 0xf8d8c0,
};
function buildMom(body, style = {}) {
  const colors = {...MOM};
  if (style.hair !== undefined) colors.hair = style.hair;
  body.scale.setScalar(1.08);
  npcShadow(body, .98, .72);
  for (const s of [-1, 1]) {
    npcOval(body, colors.shoes, s * .125, .066, .04, .1, .065, .155);
    npcOval(body, colors.skin, s * .115, .215, 0, .063, .14, .058);
  }
  // Sage dress, open amber cardigan and the cream apron with tan trim.
  npcCyl(body, colors.dress, .225, .35, .42, 0, .4, 0, {segments: 20});
  npcBox(body, colors.apron, 0, .385, .255, .41, .41, .055, .04, [-.06, 0, 0]);
  npcBox(body, colors.trim, 0, .54, .285, .385, .035, .022, .01);
  npcBox(body, colors.terracotta, 0, .505, .286, .385, .015, .02, .008);
  npcBox(body, colors.trim, 0, .215, .305, .42, .045, .024, .012, [-.06, 0, 0]);
  npcBox(body, colors.terracotta, 0, .255, .303, .39, .016, .02, .008, [-.06, 0, 0]);
  npcCyl(body, colors.cardigan, .215, .275, .48, 0, .77, 0, {segments: 18});
  for (const s of [-1, 1]) npcOval(body, colors.cardigan, s * .2, .94, 0, .125, .115, .13);
  for (const s of [-1, 1]) npcBox(body, colors.rib, s * .118, .77, .215, .05, .37, .035, .02);
  npcBox(body, colors.apron, 0, .77, .228, .17, .31, .04, .03);
  npcBox(body, colors.trim, 0, .895, .25, .17, .032, .016, .008);
  npcBox(body, colors.trim, 0, .79, .251, .17, .016, .016, .008);
  npcBox(body, colors.terracotta, 0, .755, .251, .17, .014, .015, .008);
  npcBox(body, colors.trim, 0, .635, .25, .43, .045, .028, .012);
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group(); arm.position.set(s * .235, .93, 0); body.add(arm); arms.push({arm, s});
    npcOval(arm, colors.cardigan, s * .01, 0, 0, .108, .105, .115);
    npcCyl(arm, colors.cardigan, .086, .076, .4, s * .065, -.2, 0, {rot: [0, 0, s * .16]});
    npcCyl(arm, colors.rib, .078, .072, .065, s * .105, -.385, 0, {rot: [0, 0, s * .16]});
    npcOval(arm, colors.skin, s * .115, -.435, 0, .072, .08, .068);
  }
  const head = new T.Group(); head.position.set(0, .99, 0); body.add(head);
  npcOval(head, colors.skin, 0, .14, 0, .258, .248, .248);
  for (const s of [-1, 1]) npcOval(head, colors.skin, s * .25, .12, 0, .05, .07, .045);
  // Chestnut cap and side-swept fringe.
  npcOval(head, colors.hair, 0, .19, -.055, .278, .228, .258);
  npcOval(head, colors.hair, -.14, .27, .135, .125, .078, .1);
  npcOval(head, colors.hair, .14, .27, .135, .125, .078, .1);
  npcOval(head, colors.hair, 0, .285, .16, .135, .075, .085);
  npcOval(head, colors.hairLight, .06, .28, .2, .07, .05, .04);
  for (const s of [-1, 1]) npcOval(head, colors.hair, s * .23, .105, .055, .06, .145, .085);
  // High side ponytail, animated around its tie pivot.
  const tail = new T.Group(); tail.position.set(-.22, .24, -.03); head.add(tail);
  npcOval(tail, colors.hair, -.075, .01, -.01, .105, .12, .11);
  npcOval(tail, colors.hair, -.155, -.135, -.02, .118, .18, .12);
  npcOval(tail, colors.hair, -.195, -.31, 0, .09, .145, .095);
  npcOval(tail, colors.hair, -.245, -.44, .03, .065, .095, .07);
  npcOval(tail, colors.hairLight, -.17, -.14, .065, .065, .105, .045);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * .095, .145, .232); head.add(eye); eyes.push(eye);
    npcOval(eye, colors.eye, 0, 0, 0, .041, .048, .024);
    npcOval(eye, 0xffffff, s * .012, .017, .019, .013, .014, .008);
    npcOval(head, colors.cheek, s * .158, .072, .202, .072, .038, .022);
  }
  npcOval(head, 0xe8ae95, 0, .098, .247, .029, .023, .026);
  npcSmile(head, colors.mouth, 0, .06, .238, .043, .011);
  return t => {
    const time = Number.isFinite(t) ? t : 0;
    head.position.y = .99 + .006 * Math.sin(time * 1.7);
    head.rotation.y = .055 * Math.sin(time * .63);
    head.rotation.z = .022 * Math.sin(time * 1.05 + .4);
    tail.rotation.z = .055 * Math.sin(time * 1.5) + .025 * Math.sin(time * 2.3);
    tail.rotation.x = .035 * Math.sin(time * 1.2 + .7);
    for (const eye of eyes) eye.scale.y = blink(time, 3.9, .3);
    for (const {arm, s} of arms) arm.rotation.x = .045 * Math.sin(time * 1.1 + s * .6);
  };
}
function buildOliver(body, style = {}) {
  const colors = {...OLIVER};
  if (style.hair !== undefined) colors.hair = style.hair;
  npcShadow(body, .78, .64, .026);
  // Seated baby with footed legs stretched forward.
  for (const s of [-1, 1]) {
    npcCyl(body, colors.onesie, .082, .076, .29, s * .115, .085, .265, {rot: [Math.PI / 2, 0, s * .08]});
    npcCyl(body, colors.trim, .085, .085, .035, s * .115, .085, .385, {rot: [Math.PI / 2, 0, 0]});
    npcOval(body, colors.onesieLight, s * .12, .085, .425, .085, .075, .095);
  }
  npcOval(body, colors.onesie, 0, .22, 0, .215, .215, .19);
  npcOval(body, colors.onesie, 0, .17, .035, .2, .155, .17);
  npcBox(body, colors.trim, 0, .225, .175, .03, .19, .022, .01);
  for (const [y, z] of [[.28, .182], [.22, .196], [.16, .198]]) npcOval(body, colors.trim, 0, y, z, .022, .02, .012);
  const rest = new T.Group(); rest.position.set(-.185, .31, .02); body.add(rest);
  rest.rotation.set(-.32, 0, -.42);
  npcOval(rest, colors.onesie, 0, 0, 0, .09, .09, .095);
  npcCyl(rest, colors.onesie, .07, .062, .19, 0, -.105, 0);
  npcCyl(rest, colors.trim, .063, .063, .03, 0, -.2, 0);
  npcOval(rest, colors.skin, 0, -.235, 0, .055);
  const arm = new T.Group(); arm.position.set(.185, .31, 0); body.add(arm);
  npcOval(arm, colors.onesie, 0, 0, 0, .09, .09, .095);
  npcCyl(arm, colors.onesie, .07, .062, .19, 0, -.105, 0);
  npcCyl(arm, colors.trim, .063, .063, .03, 0, -.2, 0);
  npcOval(arm, colors.skin, 0, -.235, 0, .056);
  const rattle = new T.Group(); rattle.position.set(0, -.235, 0); arm.add(rattle);
  npcCyl(rattle, colors.wood, .018, .022, .14, 0, -.075, 0, {segments: 8});
  npcOval(rattle, colors.wood, 0, -.165, 0, .078);
  npcMesh(rattle, new T.TorusGeometry(.079, .014, 6, 20), colors.woodCream, 0, -.145, 0, {rot: [Math.PI / 2, 0, 0], cast: false});
  npcMesh(rattle, new T.TorusGeometry(.079, .014, 6, 20), colors.woodPeach, 0, -.185, 0, {rot: [Math.PI / 2, 0, 0], cast: false});
  npcOval(rattle, colors.woodCream, 0, -.248, 0, .026);
  const head = new T.Group(); head.position.set(0, .38, 0); body.add(head);
  // Pale blue hood framing a round face, cream trim and a brown tuft.
  npcOval(head, colors.onesie, 0, .095, -.045, .228, .22, .215);
  npcOval(head, colors.skin, 0, .09, .035, .2, .195, .19);
  npcMesh(head, new T.TorusGeometry(.158, .03, 8, 22), colors.trim, 0, .09, .143, {cast: false});
  npcOval(head, colors.hair, 0, .195, .175, .07, .04, .035);
  npcOval(head, colors.hair, -.05, .19, .16, .045, .035, .038);
  npcOval(head, colors.hair, .048, .192, .162, .042, .032, .036);
  npcOval(head, colors.hairLight, .018, .205, .196, .028, .022, .024);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * .073, .085, .213); head.add(eye); eyes.push(eye);
    npcOval(eye, colors.eye, 0, 0, 0, .032, .04, .018);
    npcOval(eye, 0xffffff, s * .01, .014, .014, .011, .012, .007);
    npcOval(head, colors.cheek, s * .128, .045, .168, .052, .03, .018);
  }
  npcOval(head, 0xeab9a2, 0, .055, .222, .019, .015, .017);
  npcSmile(head, colors.mouth, 0, .022, .216, .028, .008);
  const update = t => {
    const time = Number.isFinite(t) ? t : 0;
    const lift = .5 + .5 * Math.sin(time * .82 - .55);
    arm.rotation.z = .52 + 1.62 * lift;
    arm.rotation.x = -.55 * (1 - lift);
    rattle.rotation.z = 2.88 - 1.98 * lift;
    rattle.rotation.x = .08 * Math.sin(time * 2.2) + .35 * (1 - lift);
    rest.rotation.x = -.32 + .05 * Math.sin(time * 1.1 + .8);
    head.position.y = .38 + .009 * Math.sin(time * 2);
    head.rotation.z = .035 * Math.sin(time * 1.25);
    head.rotation.x = .025 * Math.sin(time * .95 + .5);
    for (const eye of eyes) eye.scale.y = blink(time, 3.1, .9);
  };
  update(0);
  return update;
}
function buildPerson(body, style = {}) {
  const coat = style.coat ?? 0xb18db9, hair = style.hair ?? 0x6a4432;
  const skin = style.skin ?? 0xf6c6a4, apron = style.apron ?? null;
  const pants = 0x56607a, shoes = 0x66463d;
  body.scale.setScalar(1.05);
  npcShadow(body, .92, .68);
  for (const s of [-1, 1]) {
    npcOval(body, shoes, s * .115, .062, .04, .095, .06, .15);
    npcOval(body, pants, s * .11, .3, 0, .075, .26, .07);
  }
  npcCyl(body, coat, .21, .28, .5, 0, .79, 0, {segments: 18});
  if (style.hood) {
    npcOval(body, coat, 0, 1.0, -.1, .27, .17, .16);
    npcBox(body, 0x6d5a88, 0, .68, .225, .27, .13, .045, .04);
    for (const s of [-1, 1]) npcCyl(body, 0xfff2d8, .012, .012, .16, s * .055, .91, .218, {segments: 6});
  }
  if (apron !== null) {
    npcBox(body, apron, 0, .74, .24, .2, .34, .04, .03);
    npcBox(body, apron, 0, .5, .265, .34, .3, .045, .03, [-.05, 0, 0]);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group(); arm.position.set(s * .235, .96, 0); body.add(arm); arms.push({arm, s});
    npcOval(arm, coat, s * .01, 0, 0, .105, .1, .11);
    npcCyl(arm, coat, .082, .072, .4, s * .07, -.2, 0, {rot: [0, 0, s * .18]});
    npcOval(arm, skin, s * .12, -.425, 0, .07, .075, .065);
  }
  const head = new T.Group(); head.position.set(0, 1.14, 0); body.add(head);
  npcOval(head, skin, 0, 0, 0, .255, .245, .245);
  for (const s of [-1, 1]) npcOval(head, skin, s * .245, -.015, 0, .048, .065, .044);
  npcOval(head, hair, 0, .07, -.05, .274, .216, .255);
  npcOval(head, hair, -.13, .14, .14, .12, .075, .095);
  npcOval(head, hair, .13, .14, .14, .12, .075, .095);
  npcOval(head, hair, 0, .158, .158, .135, .07, .08);
  for (const s of [-1, 1]) npcOval(head, hair, s * .225, -.01, .05, .055, .135, .08);
  if (style.hood) {
    npcOval(head, coat, 0, .055, -.1, .285, .22, .2);
    npcMesh(head, new T.TorusGeometry(.235, .022, 6, 20), 0x9a84b5, 0, .04, .085, {rot: [.18, 0, 0], cast: false});
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * .092, .008, .228); head.add(eye); eyes.push(eye);
    npcOval(eye, 0x452c2a, 0, 0, 0, .038, .046, .022);
    npcOval(eye, 0xffffff, s * .011, .016, .018, .012, .013, .007);
    npcOval(head, 0xf39a8c, s * .15, -.06, .2, .068, .036, .02);
  }
  npcOval(head, 0xd9a088, 0, -.035, .243, .027, .021, .024);
  npcSmile(head, 0x8a4a3d, 0, -.075, .234, .04, .01);
  return t => {
    const time = Number.isFinite(t) ? t : 0;
    head.position.y = 1.14 + .006 * Math.sin(time * 1.6 + .8);
    head.rotation.y = .05 * Math.sin(time * .58 + .6);
    head.rotation.z = .02 * Math.sin(time * 1.0 + .9);
    for (const eye of eyes) eye.scale.y = blink(time, 3.6, 1.1);
    for (const {arm, s} of arms) arm.rotation.x = .035 * Math.sin(time * 1.05 + s * .7);
  };
}
function placeNpcs(scene, area, styles = {}) {
  // Hidden NPCs must not render before the core reports them visible.
  const sx = scene.scale?.x ?? 1, sz = scene.scale?.z ?? 1;
  const inverse = {x: sx ? 1 / sx : 1, z: sz ? 1 / sz : 1};
  const groups = {};
  for (const npc of area.npcs) {
    const style = styles[npc.id] ?? {};
    const root = new T.Group();
    root.userData.npcId = npc.id;
    root.visible = false;
    root.scale.set(inverse.x, 1, inverse.z);
    const body = new T.Group();
    root.add(body);
    scene.add(root);
    const update = npc.id === 'mom' ? buildMom(body, style)
      : npc.id === 'oliver' ? buildOliver(body, style)
      : buildPerson(body, style);
    groups[npc.id] = {root, body, update};
  }
  const setNpc = (id, px, py, facing = 'down') => {
    const rig = groups[id]; if (!rig) return; const p = at(px, py);
    rig.root.position.set(p.x, 0, p.z);
    rig.body.rotation.y = FACING_YAW[facing] ?? 0;
    rig.root.visible = true;
  };
  const hideNpcs = () => {
    for (const rig of Object.values(groups)) rig.root.visible = false;
  };
  const update = (now = 0) => {
    for (const rig of Object.values(groups)) if (rig.root.visible) rig.update(now);
  };
  return {setNpc, hideNpcs, update};
}
function shelf(scene, x, z, ry, width, height, length) {
  const group = new T.Group(); group.position.set(x, 0, z); group.rotation.y = ry; scene.add(group);
  const add = (color, px, py, pz, w, h, d, r = .06) => {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), mat(color));
    m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  add(C.wood, 0, height / 2, 0, width, height, length, .085);
  add(C.woodDark, 0, height + .035, 0, width + .14, .09, length + .14, .045);
  add(C.woodDark, 0, .08, 0, width + .1, .16, length + .1, .045);
  add(C.woodDark, -width / 2 - .015, height / 2 + .02, 0, .055, height * .9, length * .9, .028);
  const bookColors = [0xef8e8d, 0xf3c964, C.mint, C.lavender, 0xfff0cf, C.teal, 0xe8b07a, 0xc7b6dd];
  const rows = 4, rowStep = (height - .62) / rows;
  for (let row = 0; row < rows; row++) {
    const baseY = .36 + row * rowStep;
    add(C.woodDark, -width / 2 - .04, baseY - .03, 0, .075, .06, length * .88, .022);
    let p = -length * .41, i = 0;
    while (p < length * .36) {
      const bw = .13 + ((i * 7 + row * 3) % 4) * .035;
      if (p + bw > length * .4) break;
      const bh = .27 + ((i * 5 + row * 2) % 5) * .045;
      const book = add(bookColors[(i * 3 + row * 2) % bookColors.length],
        -width / 2 - .075, baseY + bh / 2, p + bw / 2, .13, bh, bw, .028);
      book.rotation.x = (i + row) % 7 === 3 ? .1 : 0;
      p += bw + .018; i++;
      if (i > 4 && (i + row) % 5 === 0) p += .12;
    }
  }
  return group;
}

function addMesh(scene, geo, material, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
  scene.add(m); return m;
}
function lathe(scene, profile, color, x, y, z, segments = 18, material = null, cast = true) {
  const geo = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), segments);
  return addMesh(scene, geo, material ?? mat(color), x, y, z, cast);
}
// Turned posts and legs share one lathe profile; h scales the whole silhouette.
function turnedProfile(h, r) {
  const k = h / 1.9;
  return [
    [0, 0], [r * 1.55, 0], [r * 1.62, .045 * k], [r * 1.38, .09 * k], [r * 1.48, .14 * k],
    [r * .98, .22 * k], [r * .72, .35 * k], [r * .88, .46 * k], [r * 1.14, .55 * k],
    [r * .7, .66 * k], [r * .62, .86 * k], [r * .76, 1.1 * k], [r * .62, 1.38 * k],
    [r * .58, h - .3 * k], [r * .82, h - .22 * k], [r * 1.08, h - .16 * k],
    [r * .72, h - .1 * k], [r * .9, h - .05 * k], [r * .55, h - .015 * k], [0, h],
  ];
}
function extrudeMesh(scene, shape, color, depth, x, y, z, opts = {}) {
  const bevel = opts.bevel ?? .02;
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments: 18, steps: 1,
  });
  if (opts.center) geo.translate(0, 0, -depth / 2);
  const m = addMesh(scene, geo, opts.material ?? mat(color), x, y, z, opts.cast ?? true, opts.receive ?? true);
  if (opts.rotY) m.rotation.y = opts.rotY;
  return m;
}
function archShape(width, height, arch) {
  const s = new T.Shape(), hw = width / 2, hs = height - arch;
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, hs);
  s.quadraticCurveTo(hw, height, 0, height);
  s.quadraticCurveTo(-hw, height, -hw, hs);
  s.lineTo(-hw, 0); s.closePath();
  return s;
}
function archRingShape(outerW, outerH, arch, innerW, innerBottom, innerH) {
  const shape = archShape(outerW, outerH, arch);
  const hole = new T.Path(), iw = innerW / 2, top = innerBottom + innerH;
  hole.moveTo(-iw, innerBottom); hole.lineTo(-iw, top); hole.lineTo(iw, top);
  hole.lineTo(iw, innerBottom); hole.lineTo(-iw, innerBottom); hole.closePath();
  shape.holes.push(hole);
  return shape;
}
function pillowGeometry(w, h, d, segX = 14, segZ = 16) {
  const pos = [], uvs = [], idx = [];
  const grid = sign => {
    const base = pos.length / 3;
    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ * 2 - 1;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX * 2 - 1;
        const edge = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.8)), .5) *
          Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 2.8)), .5);
        const crown = edge * (.86 + .14 * (1 - u * u) * (1 - v * v));
        const corner = 1 - .17 * Math.pow(Math.abs(u) * Math.abs(v), 2.4);
        pos.push(u * w / 2 * corner, sign * h / 2 * crown, v * d / 2 * corner);
        uvs.push(ix / segX, iz / segZ);
      }
    }
    for (let iz = 0; iz < segZ; iz++) for (let ix = 0; ix < segX; ix++) {
      const a = base + iz * (segX + 1) + ix, b = a + 1, c = a + segX + 1, dd = c + 1;
      if (sign > 0) idx.push(a, c, b, b, c, dd);
      else idx.push(a, b, c, b, dd, c);
    }
  };
  grid(1); grid(-1);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
function pillow(scene, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
  const m = addMesh(scene, pillowGeometry(w, h, d), mat(color, {side: T.DoubleSide}), x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}
function ovalRug(scene, x, z, rx, rz, rings, baseY = .018) {
  rings.forEach((color, i) => {
    const m = addMesh(scene, new T.CircleGeometry(1, 52), mat(color), x, baseY + i * .012, z, false, true);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx * (1 - i * .145), rz * (1 - i * .16), 1);
  });
}
function quiltTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff2dd'; g.fillRect(0, 0, 512, 512);
  const palette = [0xd9c2e8, 0xf4c2cb, 0xfae0a4, 0xbfe3d8, 0xbcd9ee, 0xf6cfdf, 0xe7d2b4, 0xcbb9de];
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  for (let gy = -12; gy <= 20; gy++) {
    for (let gx = -12; gx <= 20; gx++) {
      if (((gx + gy) & 1) !== 0) continue;
      const cx = gx * 64, cy = gy * 64;
      const i = ((gx % 8) + 8) % 8, j = ((gy % 8) + 8) % 8;
      g.fillStyle = hex(palette[(i * 3 + j * 5) % palette.length]);
      const r = 57;
      g.beginPath();
      g.moveTo(cx, cy - r);
      g.quadraticCurveTo(cx + 8, cy - 8, cx + r, cy);
      g.quadraticCurveTo(cx + 8, cy + 8, cx, cy + r);
      g.quadraticCurveTo(cx - 8, cy + 8, cx - r, cy);
      g.quadraticCurveTo(cx - 8, cy - 8, cx, cy - r);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,248,234,.55)'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(cx, cy, 20, .2, Math.PI * 1.2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 12, Math.PI + .2, Math.PI * 2.2); g.stroke();
      g.fillStyle = 'rgba(255,248,234,.82)';
      g.beginPath(); g.arc(cx, cy, 3.2, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
function wallpaperTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f8e8cc'; g.fillRect(0, 0, 256, 256);
  const sprig = (x, y, s = 1) => {
    g.save(); g.translate(x, y); g.scale(s * 1.25, s);
    g.strokeStyle = 'rgba(214,188,158,.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(3, -4, 0, -12); g.stroke();
    g.fillStyle = 'rgba(232,205,177,.7)';
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 5, -2 + sx, 5, 2.4, sx * .6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(242,206,200,.78)';
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2 - Math.PI / 2;
      g.beginPath(); g.ellipse(Math.cos(a) * 4.2, -13 + Math.sin(a) * 4.2, 2.6, 3.6, a, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(244,222,170,.9)'; g.beginPath(); g.arc(0, -13, 1.8, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  sprig(52, 58, 2.2); sprig(168, 48, 1.7); sprig(112, 134, 2.4);
  sprig(224, 132, 1.8); sprig(54, 216, 1.8); sprig(172, 214, 2.2);
  g.fillStyle = 'rgba(230,202,174,.5)';
  for (const [x, y] of [[22, 132], [142, 96], [238, 226], [92, 236], [128, 16], [8, 24], [196, 164]]) {
    g.beginPath(); g.ellipse(x, y, 2.6, 2, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}
function linearFill(g, x0, y0, x1, y1, stops) {
  const gradient = g.createLinearGradient?.(x0, y0, x1, y1);
  if (!gradient || typeof gradient.addColorStop !== 'function') return stops[0][1];
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}
function windowViewTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 368;
  const g = c.getContext('2d');
  g.fillStyle = linearFill(g, 0, 0, 0, 368, [[0, '#9fd7ea'], [.55, '#cfeaf0'], [1, '#fff0cf']]);
  g.fillRect(0, 0, 512, 368);
  const sun = g.createRadialGradient(392, 86, 6, 392, 86, 110);
  sun.addColorStop(0, 'rgba(255,246,206,.95)'); sun.addColorStop(.35, 'rgba(255,232,168,.55)');
  sun.addColorStop(1, 'rgba(255,232,168,0)');
  g.fillStyle = sun; g.fillRect(0, 0, 512, 368);
  g.fillStyle = 'rgba(255,252,240,.8)';
  for (const [cx, cy, s] of [[96, 92, 1], [270, 70, .75], [440, 140, .6]]) {
    for (const [dx, dy, rx, ry] of [[-28, 4, 34, 13], [0, -4, 40, 18], [30, 5, 30, 12]]) {
      g.beginPath(); g.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2); g.fill();
    }
  }
  g.fillStyle = '#b7d3c0'; g.beginPath(); g.moveTo(0, 250);
  g.bezierCurveTo(110, 190, 220, 230, 330, 220); g.bezierCurveTo(410, 214, 470, 230, 512, 208);
  g.lineTo(512, 368); g.lineTo(0, 368); g.closePath(); g.fill();
  g.fillStyle = '#8fb995'; g.beginPath(); g.moveTo(0, 292);
  g.bezierCurveTo(90, 258, 180, 286, 280, 276); g.bezierCurveTo(380, 266, 450, 286, 512, 260);
  g.lineTo(512, 368); g.lineTo(0, 368); g.closePath(); g.fill();
  g.fillStyle = '#6f9f7a'; g.beginPath(); g.moveTo(0, 334);
  g.bezierCurveTo(80, 310, 200, 338, 310, 324); g.bezierCurveTo(410, 312, 470, 330, 512, 314);
  g.lineTo(512, 368); g.lineTo(0, 368); g.closePath(); g.fill();
  g.fillStyle = '#7a5c45'; g.fillRect(126, 262, 10, 46);
  g.fillStyle = '#78a87c';
  for (const [x, y, r] of [[131, 242, 34], [108, 258, 24], [156, 256, 26], [132, 272, 22]]) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#d9a08a'; g.beginPath(); g.moveTo(348, 290); g.lineTo(394, 256); g.lineTo(440, 290); g.closePath(); g.fill();
  g.fillStyle = '#f5e6cb'; g.fillRect(362, 290, 64, 42);
  g.fillStyle = '#9ec9d1'; g.fillRect(386, 300, 16, 20);
  g.strokeStyle = 'rgba(92,112,120,.65)'; g.lineWidth = 3; g.lineCap = 'round';
  for (const [bx, by, s] of [[226, 132, 1], [252, 118, .8]]) {
    g.beginPath(); g.moveTo(bx - 10 * s, by); g.quadraticCurveTo(bx - 3 * s, by - 7 * s, bx, by);
    g.quadraticCurveTo(bx + 3 * s, by - 7 * s, bx + 10 * s, by); g.stroke();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function artTexture(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  if (kind === 'hills') {
    g.fillStyle = linearFill(g, 0, 0, 0, 160, [[0, '#a9dcec'], [.6, '#fff1d4'], [1, '#f7d9c7']]);
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(92, 46, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#a9cdb8'; g.beginPath(); g.moveTo(0, 100);
    g.bezierCurveTo(30, 70, 60, 104, 128, 86); g.lineTo(128, 160); g.lineTo(0, 160); g.fill();
    g.fillStyle = '#7fae8a'; g.beginPath(); g.moveTo(0, 124);
    g.bezierCurveTo(40, 104, 84, 128, 128, 112); g.lineTo(128, 160); g.lineTo(0, 160); g.fill();
    g.fillStyle = '#f4c2cb'; g.beginPath(); g.arc(42, 138, 5, 0, Math.PI * 2); g.fill();
  } else if (kind === 'flower') {
    g.fillStyle = '#fbeee0'; g.fillRect(0, 0, 128, 160);
    g.strokeStyle = '#88a87e'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(64, 144); g.quadraticCurveTo(56, 104, 66, 74); g.stroke();
    g.fillStyle = '#9bbd8d'; g.beginPath(); g.ellipse(46, 112, 16, 7, -.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(84, 118, 16, 7, .5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2b7c2';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      g.beginPath(); g.ellipse(66 + Math.cos(a) * 14, 66 + Math.sin(a) * 14, 9, 15, a, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#f3c965'; g.beginPath(); g.arc(66, 66, 8, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = '#d8eef0'; g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#f4b7c0'; g.beginPath(); g.moveTo(22, 120);
    g.bezierCurveTo(50, 60, 74, 60, 104, 120); g.closePath(); g.fill();
    g.fillStyle = '#c9b4de'; g.beginPath(); g.arc(64, 54, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff4e0'; g.beginPath(); g.ellipse(64, 130, 36, 12, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function framedArt(scene, x, y, faceZ, w, h, kind, frame = C.woodDark) {
  soft(scene, frame, x, y, faceZ + .04, w + .16, h + .16, .07, .04, 0, false);
  soft(scene, 0xfff6e6, x, y, faceZ + .085, w + .05, h + .05, .025, .02, 0, false);
  addMesh(scene, new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({map: artTexture(kind)}),
    x, y, faceZ + .1, false, false);
  ball(scene, C.gold, x, y + h / 2 + .1, faceZ + .035, .035, .035, .025, false);
}
function ovalMirror(scene, x, y, faceZ, rx, ry) {
  const back = addMesh(scene, new T.CircleGeometry(1, 36), mat(0xfff2dc), x, y, faceZ + .012, false, false);
  back.scale.set(rx + .02, ry + .02, 1);
  const ring = addMesh(scene, new T.TorusGeometry(1, .075, 10, 40), mat(C.woodDark), x, y, faceZ + .04, false, false);
  ring.scale.set(rx, ry, 1);
  const glass = addMesh(scene, new T.CircleGeometry(1, 40), mat(0xd3e8ee), x, y, faceZ + .042, false, false);
  glass.scale.set(rx - .03, ry - .03, 1);
  const shine = addMesh(scene, new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .28}), x - rx * .22, y + ry * .25, faceZ + .046, false, false);
  shine.scale.set(rx * .26, ry * .4, 1); shine.rotation.z = -.5;
  ball(scene, C.gold, x, y + ry + .035, faceZ + .035, .035, .045, .04, false);
}
function wallSconce(scene, x, y, faceZ) {
  soft(scene, C.gold, x, y, faceZ + .022, .16, .28, .045, .025, 0, false);
  const arm = addMesh(scene, new T.CylinderGeometry(.024, .024, .22, 8), mat(C.gold), x, y + .02, faceZ + .11, false, false);
  arm.rotation.x = Math.PI / 2;
  const cupProfile = [[.05, 0], [.1, .02], [.17, .12], [.185, .15]];
  const cupGeo = new T.LatheGeometry(cupProfile.map(([r, h]) => new T.Vector2(r, h)), 18);
  const cupMat = new T.MeshLambertMaterial({color: 0xffe2ad, emissive: 0x7c4b18, side: T.DoubleSide});
  addMesh(scene, cupGeo, cupMat, x, y + .01, faceZ + .21, false, false);
  ball(scene, 0xfff3cc, x, y + .13, faceZ + .21, .075, .085, .075, false);
  soft(scene, C.gold, x, y - .11, faceZ + .07, .035, .16, .035, .015, 0, false);
}
function shadeLamp(scene, x, baseY, z, scale = 1, light = null) {
  const s = scale;
  const baseProfile = [
    [0, 0], [.16 * s, 0], [.17 * s, .022 * s], [.145 * s, .048 * s], [.11 * s, .07 * s],
    [.055 * s, .105 * s], [.042 * s, .16 * s], [.075 * s, .215 * s], [.05 * s, .265 * s],
    [.032 * s, .33 * s], [.038 * s, .48 * s], [.03 * s, .58 * s], [0, .58 * s],
  ];
  lathe(scene, baseProfile, C.gold, x, baseY, z, 18);
  const stemY = baseY + .58 * s;
  const shadeY = stemY - .07 * s;
  const shadeProfile = [
    [.31 * s, 0], [.33 * s, .025 * s], [.3 * s, .09 * s], [.24 * s, .18 * s],
    [.18 * s, .26 * s], [.15 * s, .31 * s], [.145 * s, .33 * s],
  ];
  const shadeGeo = new T.LatheGeometry(shadeProfile.map(([r, h]) => new T.Vector2(r, h)), 24);
  const shadeMat = new T.MeshBasicMaterial({color: 0xffdca0, side: T.DoubleSide});
  addMesh(scene, shadeGeo, shadeMat, x, shadeY, z, false, false);
  const trim = addMesh(scene, new T.TorusGeometry(.315 * s, .012 * s, 6, 24), mat(C.gold), x, shadeY + .012 * s, z, false, false);
  trim.rotation.x = Math.PI / 2;
  addMesh(scene, new T.SphereGeometry(.09 * s, 14, 10), new T.MeshBasicMaterial({color: 0xffe9b6}),
    x, baseY + .68 * s, z, false, false);
  if (light) {
    const p = new T.PointLight(light.color ?? 0xffd79a, light.intensity ?? 1.6, light.distance ?? 4, 2);
    p.position.set(x, baseY + .76 * s, z); scene.add(p);
  }
}
function bedsideCabinet(scene, x, z) {
  const w = 1.5, d = .96, legH = .34, bodyH = .61, topY = legH + bodyH + .09;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(legH, .055), C.woodDark, x + sx * (w / 2 - .14), 0, z + sz * (d / 2 - .11), 14);
  }
  soft(scene, C.wood, x, .13, z, w - .34, .05, d - .28, .02, 0, false);
  soft(scene, 0xd8b894, x - .12, .205, z + .02, .62, .09, .44, .025, .12, false);
  soft(scene, C.lavender, x - .1, .275, z + .01, .54, .07, .38, .02, -.08, false);
  soft(scene, 0xf7e6cf, x, legH + bodyH / 2, z, w - .04, bodyH, d - .04, .11);
  soft(scene, 0xf2dcc0, x, legH + bodyH * .62, z + d / 2 - .005, w - .3, bodyH * .46, .055, .04, 0, false);
  ball(scene, C.gold, x, legH + bodyH * .62, z + d / 2 + .035, .058, .058, .04, false);
  soft(scene, 0xf7e6cf, x, legH - .015, z + d / 2 - .12, w - .12, .1, .08, .03, 0, false);
  soft(scene, C.wood, x, legH + bodyH + .045, z, w + .08, .09, d + .08, .06);
  shadeLamp(scene, x, topY, z - .04, 1.0, {intensity: .34, distance: 2.4});
  return topY;
}
function drapedQuilt(scene, cz, x0, x1, halfD, topY, dropY) {
  const segX = 44, segZ = 26, pos = [], uv = [], idx = [];
  const edgeStart = .88, footStart = x1 - .21;
  const tex = quiltTexture();
  tex.repeat.set((x1 - x0) / 1.85, halfD * 2 / 1.85);
  for (let ix = 0; ix <= segX; ix++) {
    const s = ix / segX, xb = x0 + (x1 - x0) * s;
    for (let iz = 0; iz <= segZ; iz++) {
      const t = iz / segZ * 2 - 1, zb = t * halfD;
      const ex = Math.min(1, Math.max(0, xb - footStart) / Math.max(.001, x1 - footStart));
      const ez = Math.min(1, Math.max(0, Math.abs(zb) - edgeStart) / Math.max(.001, halfD - edgeStart));
      const e = 1 - (1 - ex) * (1 - ez);
      const drop = e * e * (3 - 2 * e);
      let y = topY - (topY - dropY) * drop;
      y += (1 - drop) * .012 * Math.sin(s * Math.PI * 5.5) * Math.sin((t * .5 + .5) * Math.PI * 4.2);
      y += drop * .032 * Math.sin((t + 1) * Math.PI * 3.5 + s * 1.7);
      const px = xb + ex * .014 * Math.sin(t * 6.2);
      const pz = zb + ez * .012 * Math.sin(s * 8.5 + 1.1) * Math.sign(t || 1);
      pos.push(px, y, pz + cz);
      uv.push(s + ex * drop * .16, t * .5 + .5 + ez * Math.sign(t || 1) * drop * .22);
    }
  }
  for (let ix = 0; ix < segX; ix++) for (let iz = 0; iz < segZ; iz++) {
    const a = ix * (segZ + 1) + iz, b = a + 1, c = a + segZ + 1, dd = c + 1;
    idx.push(a, b, c, b, dd, c);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  addMesh(scene, geo, new T.MeshLambertMaterial({map: tex, side: T.DoubleSide}), 0, 0, 0, true, true);
}
function bedroomBed(scene, cx, cz) {
  const headX = cx - 2.15, footX = cx + 2.15;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.34, .075), C.woodDark, cx + sx * 1.84, 0, cz + sz * .89, 14);
  }
  soft(scene, C.woodDark, cx, .40, cz - .925, 4.02, .2, .091, .045);
  soft(scene, C.woodDark, cx, .40, cz + .925, 4.02, .2, .091, .045);
  soft(scene, C.woodDark, footX - .04, .40, cz, .13, .22, 1.86, .05);
  soft(scene, C.woodDark, headX + .1, .40, cz, .13, .22, 1.86, .05);
  soft(scene, 0xfff8ea, cx, .62, cz, 3.86, .36, 1.82, .175);
  const hb = new T.Shape();
  hb.moveTo(-1.05, .38); hb.lineTo(1.05, .38); hb.lineTo(1.05, 1.06);
  hb.bezierCurveTo(1.08, 1.28, .98, 1.42, .8, 1.45);
  hb.bezierCurveTo(.7, 1.57, .46, 1.64, .28, 1.56);
  hb.quadraticCurveTo(.14, 1.65, 0, 1.67);
  hb.quadraticCurveTo(-.14, 1.65, -.28, 1.56);
  hb.bezierCurveTo(-.46, 1.64, -.7, 1.57, -.8, 1.45);
  hb.bezierCurveTo(-.98, 1.42, -1.08, 1.28, -1.05, 1.06);
  hb.closePath();
  extrudeMesh(scene, hb, C.wood, .13, headX + .10, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .022});
  const pad = new T.Shape();
  pad.moveTo(-.76, .64); pad.lineTo(.76, .64); pad.lineTo(.76, 1.02);
  pad.bezierCurveTo(.78, 1.2, .68, 1.32, .5, 1.33);
  pad.quadraticCurveTo(.24, 1.46, 0, 1.46);
  pad.quadraticCurveTo(-.24, 1.46, -.5, 1.33);
  pad.bezierCurveTo(-.68, 1.32, -.78, 1.2, -.76, 1.02);
  pad.closePath();
  extrudeMesh(scene, pad, 0xf1ced7, .04, headX + .185, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .015});
  for (const sy of [.88, 1.14]) for (const sz of [-.3, .3]) {
    ball(scene, 0xdfb2bd, headX + .215, sy, cz + sz, .025, .035, .035, false);
  }
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.88, .085), C.woodDark, headX + .10, 0, cz + s * 1.025, 16);
  const fb = new T.Shape();
  fb.moveTo(-1.02, .34); fb.lineTo(1.02, .34); fb.lineTo(1.02, .58);
  fb.bezierCurveTo(1.03, .76, .9, .84, .72, .84);
  fb.quadraticCurveTo(.36, .94, 0, .94);
  fb.quadraticCurveTo(-.36, .94, -.72, .84);
  fb.bezierCurveTo(-.9, .84, -1.03, .76, -1.02, .58);
  fb.closePath();
  extrudeMesh(scene, fb, C.wood, .12, footX - .05, 0, cz, {rotY: Math.PI / 2, center: true, bevel: .02});
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.12, .07), C.woodDark, footX - .05, 0, cz + s * 1.025, 16);
  pillow(scene, 0xfffaf0, cx - 1.57, .865, cz - .44, .62, .27, .8, .05, -.05, 0);
  pillow(scene, 0xfffaf0, cx - 1.57, .865, cz + .44, .62, .27, .8, -.05, -.05, 0);
  pillow(scene, C.lavender, cx - 1.32, .87, cz - .04, .34, .17, .56, .16, -.08, 0);
  drapedQuilt(scene, cz, cx - 1.1, cx + 1.96, 1.045, .825, .30);
  soft(scene, 0xf5e1ea, cx - 1.10, .845, cz, .115, .115, 1.9, .055);
}
function curtainMesh(scene, x, topY, bottomY, width, z, color, folds = 3.5, wave = .055) {
  const nx = 18, ny = 8, pos = [], uv = [], idx = [];
  for (let iy = 0; iy <= ny; iy++) {
    const v = iy / ny;
    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx * 2 - 1;
      const xOff = u * width / 2 * (.9 + .1 * (1 - v));
      const zOff = Math.sin((u + 1) * Math.PI * folds) * wave * (.55 + .45 * v);
      const hem = Math.sin((u + 1) * Math.PI * folds) * .022 * v;
      pos.push(x + xOff, topY - (topY - bottomY) * v + hem, z + zOff);
      uv.push(ix / nx, 1 - v);
    }
  }
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const a = iy * (nx + 1) + ix, b = a + 1, c = a + nx + 1, dd = c + 1;
    idx.push(a, b, c, b, dd, c);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return addMesh(scene, geo, mat(color, {side: T.DoubleSide}), 0, 0, 0, true, true);
}
function bedroomWindow(scene, wx, wy, w, h, wallZ) {
  const faceZ = wallZ + .1;
  const glassBottom = wy - h / 2;
  const baseY = glassBottom - .16;
  extrudeMesh(scene, archRingShape(w + .36, h + .40, .2, w, .16, h), 0xfff2dc, .13, wx, baseY, faceZ + .02,
    {cast: false, bevel: .022});
  addMesh(scene, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: windowViewTexture()}),
    wx, glassBottom + h / 2, faceZ + .1, false, false);
  soft(scene, C.cream, wx, glassBottom + h / 2, faceZ + .125, .055, h + .02, .04, .018, 0, false);
  soft(scene, C.cream, wx, glassBottom + h * .48, faceZ + .125, w + .02, .055, .04, .018, 0, false);
  soft(scene, C.wood, wx, glassBottom - .17, faceZ + .19, w + .56, .11, .44, .055);
  for (const s of [-1, 1]) {
    soft(scene, C.woodDark, wx + s * (w / 2 - .02), glassBottom - .26, faceZ + .12, .12, .16, .18, .04, 0, false);
  }
  const rodY = glassBottom + h + .35, rodZ = faceZ + .38, rodLen = w + 1.2;
  const rod = addMesh(scene, new T.CylinderGeometry(.032, .032, rodLen, 12), mat(C.gold), wx, rodY, rodZ, false, false);
  rod.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) ball(scene, C.gold, wx + s * (rodLen / 2 + .015), rodY, rodZ, .07, .07, .06, false);
  for (const s of [-1, 1]) {
    const bx = wx + s * (rodLen / 2 - .08);
    soft(scene, C.gold, bx, rodY, faceZ + .02, .09, .18, .035, .02, 0, false);
    const arm = addMesh(scene, new T.CylinderGeometry(.024, .024, .38, 8), mat(C.gold), bx, rodY, faceZ + .19, false, false);
    arm.rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) {
    const cx = wx + s * (w / 2 + .27);
    curtainMesh(scene, cx, rodY - .02, glassBottom - .26, .46, rodZ, 0xecc07c, 3.4, .06);
    for (let k = -2; k <= 2; k++) {
      const ring = addMesh(scene, new T.TorusGeometry(.055, .012, 6, 14), mat(C.gold),
        cx + k * .095, rodY - .005, rodZ, false, false);
      ring.rotation.y = Math.PI / 2;
    }
  }
}
function bedroomWalls(scene, x0, x1, wallZ, gap, openH) {
  const top = 3.25, cy = top / 2, faceZ = wallZ + .1;
  const cx = (gap[0] + gap[1]) / 2, gw = gap[1] - gap[0];
  soft(scene, C.wall, (x0 + gap[0]) / 2, cy, wallZ, gap[0] - x0, top, .2, .035, 0, false);
  soft(scene, C.wall, (gap[1] + x1) / 2, cy, wallZ, x1 - gap[1], top, .2, .035, 0, false);
  soft(scene, C.wall, cx, (openH + top) / 2, wallZ, gw, top - openH, .2, .035, 0, false);
  for (const ex of [x0, x1]) soft(scene, C.trim, ex, cy, wallZ + .02, .14, top, .26, .045, 0, false);
  const wptex = wallpaperTexture();
  const spans = [[x0, gap[0]], [gap[1], x1]];
  for (const [a, b] of spans) {
    const mid = (a + b) / 2, w = b - a;
    const tex = wptex.clone(); tex.needsUpdate = true;
    tex.repeat.set(w / 2.0, 1.72 / 2.0); tex.wrapS = tex.wrapT = T.RepeatWrapping;
    addMesh(scene, new T.PlaneGeometry(w, 1.72), new T.MeshLambertMaterial({map: tex}),
      mid, 2.25, faceZ + .012, false, true);
    soft(scene, C.wallShade, mid, .74, wallZ + .12, w, 1.16, .05, .025, 0, false);
    const battens = Math.max(1, Math.round(w / .34));
    for (let i = 1; i < battens; i++) {
      soft(scene, 0xf6e5ca, a + w * i / battens, .76, wallZ + .152, .032, 1.02, .028, .012, 0, false);
    }
    soft(scene, C.trim, mid, 1.36, wallZ + .145, w, .11, .08, .035, 0, false);
    soft(scene, 0xfff0d8, mid, 1.43, wallZ + .165, w, .045, .065, .02, 0, false);
    soft(scene, C.woodDark, mid, .1, wallZ + .112, w, .2, .1, .04, 0, false);
  }
  {
    const tex = wptex.clone(); tex.needsUpdate = true;
    tex.repeat.set(gw / 2.0, .68 / 2.0); tex.wrapS = tex.wrapT = T.RepeatWrapping;
    addMesh(scene, new T.PlaneGeometry(gw, .68), new T.MeshLambertMaterial({map: tex}),
      cx, (openH + .02 + 3.1) / 2, faceZ + .012, false, true);
  }
  soft(scene, C.trim, (x0 + x1) / 2, 3.2, wallZ + .02, x1 - x0 + .02, .16, .28, .06, 0, false);
  soft(scene, 0xead1ad, (x0 + x1) / 2, 3.075, wallZ + .12, x1 - x0, .06, .14, .025, 0, false);
  extrudeMesh(scene, archRingShape(gw + .42, openH + .30, .16, gw, .03, openH - .03), 0xd2a06d, .17,
    cx, 0, faceZ + .01, {cast: false, bevel: .022});
  soft(scene, C.wood, cx, .026, wallZ + .05, gw + .06, .05, .36, .035, 0, false);
  soft(scene, C.woodDark, cx, .012, wallZ + .13, gw + .1, .024, .12, .015, 0, false);
  for (const gx of gap) soft(scene, 0xc08d5f, gx + (gx < cx ? -.115 : .115), .16, faceZ + .02, .22, .32, .25, .045, 0, false);

  // Warm hallway behind the opening: real plank floor, runner, wainscoting,
  // an attached sconce, a small picture and a sunlit arched window at the end.
  // It stays short and low so the high view keeps a clean crown silhouette.
  const corrH = 2.2, cCy = corrH / 2, corrTop = corrH - .06;
  const corrD = 1.3, hz = wallZ - corrD, midZ = (wallZ + hz) / 2;
  const floorZ0 = wallZ - .1, floorZ1 = hz, floorLen = floorZ0 - floorZ1, floorMid = (floorZ0 + floorZ1) / 2;
  const corrLen = wallZ - hz + .1;
  for (const s of [-1, 1]) {
    const sx = s < 0 ? gap[0] - .1 : gap[1] + .1;
    soft(scene, C.wall, sx, cCy, midZ - .02, .2, corrH, corrLen + .04, .035, 0, false);
    const ix = s < 0 ? gap[0] + .018 : gap[1] - .018;
    soft(scene, C.wallShade, ix, .74, midZ - .04, .035, 1.16, corrLen - .22, .02, 0, false);
    soft(scene, C.trim, ix + (s < 0 ? .022 : -.022), 1.36, midZ - .04, .07, .11, corrLen - .22, .03, 0, false);
    soft(scene, C.woodDark, ix + (s < 0 ? .018 : -.018), .1, midZ - .04, .08, .2, corrLen - .22, .03, 0, false);
    soft(scene, C.trim, sx, corrTop, midZ, .24, .1, corrLen + .04, .04, 0, false);
  }
  const ceilZ0 = wallZ + .05, ceilZ1 = hz + .08, ceilZc = (ceilZ0 + ceilZ1) / 2, ceilD = ceilZ0 - ceilZ1;
  soft(scene, 0xf1ddbe, cx, corrH + .03, ceilZc, gw + .5, .06, ceilD, .02, 0, false);
  soft(scene, C.trim, cx, corrH + .072, ceilZc, gw + .52, .035, ceilD, .015, 0, false);
  const planks = 5, plankW = gw / planks;
  for (let i = 0; i < planks; i++) {
    soft(scene, Math.abs(i - (planks - 1) / 2) % 2 ? 0xe2bb85 : 0xdab07a,
      gap[0] + plankW * (i + .5), .004, floorMid, plankW - .012, .022, floorLen + .02, .006, 0, false);
  }
  ovalRug(scene, cx, floorMid + .02, .72, .47, [0xf2dcc2, 0xd9b6b0, 0xf5e9d5, 0xcbb9d0], .02);

  const backT = .16, backFront = hz + backT / 2;
  soft(scene, C.wall, cx, cCy, hz, gw + .2, corrH, backT, .03, 0, false);
  soft(scene, C.wallShade, cx, .74, backFront + .015, gw, 1.16, .04, .02, 0, false);
  soft(scene, C.trim, cx, 1.36, backFront + .04, gw, .11, .07, .03, 0, false);
  soft(scene, C.woodDark, cx, .1, backFront + .02, gw, .2, .09, .035, 0, false);
  {
    const tex = wptex.clone(); tex.needsUpdate = true;
    tex.repeat.set(gw / 2.0, .74 / 2.0); tex.wrapS = tex.wrapT = T.RepeatWrapping;
    addMesh(scene, new T.PlaneGeometry(gw, .74), new T.MeshLambertMaterial({map: tex}),
      cx, 1.755, backFront + .012, false, true);
  }
  soft(scene, C.trim, cx, corrTop, backFront + .01, gw + .1, .1, .24, .04, 0, false);
  const farW = .84, farH = .80, farGlassY = 1.52;
  extrudeMesh(scene, archRingShape(farW + .26, farH + .28, .14, farW, .12, farH), C.cream, .12,
    cx, farGlassY - farH / 2 - .12, backFront + .055, {cast: false, bevel: .015});
  addMesh(scene, new T.PlaneGeometry(farW, farH), new T.MeshBasicMaterial({map: windowViewTexture()}),
    cx, farGlassY, backFront + .125, false, false);
  soft(scene, C.cream, cx, farGlassY, backFront + .145, .04, farH, .028, .014, 0, false);
  soft(scene, C.cream, cx, farGlassY + .02, backFront + .145, farW, .04, .028, .014, 0, false);
  soft(scene, C.wood, cx, farGlassY - farH / 2 - .11, backFront + .19, farW + .4, .075, .3, .03, 0, false);
  wallSconce(scene, cx - .95, 1.62, backFront);
  framedArt(scene, cx + .98, 1.62, backFront, .34, .42, 'flower');
}

export function bedroomWorld(scene, _kit, area) {
  // The real hall doorway trigger marks the exit; the visual opening matches
  // the compressed story.js scale (1.85 wide after x .65), while the trigger
  // and walkable floor stay exactly as authored.
  const hall = area.triggers.find(t => t.id === 'hall-door');
  const triggerXs = hall ? hall.polygon.map(([x]) => at(x, 0).x) : [-11.05, -7.88];
  const doorCx = (Math.min(...triggerXs) + Math.max(...triggerXs)) / 2;
  const doorW = 1.85 / .65;
  const gap = [doorCx - doorW / 2, doorCx + doorW / 2];
  roomFloor(scene, area, 'bedroom', gap);
  // North wall, warm doorway and deep hall, window, wallpaper and trim.
  const wallZ = -9.0, wallX0 = -18.0, wallX1 = -3.02, doorH = 2.40;
  const faceZ = wallZ + .1;
  bedroomWalls(scene, wallX0, wallX1, wallZ, gap, doorH);
  bedroomWindow(scene, -6.25, 1.97, 1.86, 1.34, wallZ);
  framedArt(scene, -16.15, 2.18, faceZ, .78, .62, 'hills', C.woodDark);
  framedArt(scene, -14.62, 2.2, faceZ, .68, .56, 'flower', C.wood);
  ovalMirror(scene, -3.95, 2.12, faceZ, .27, .34);
  // Bed inside its real footprint: 4.3 long by 2.1 deep (final 2.8 x 1.66),
  // with the small turned-leg bedside cabinet in the remaining footprint.
  bedroomBed(scene, -15.72, -7.66);
  bedsideCabinet(scene, -12.35, -8.34);
  // Cushion and journal at the real reading point.
  const j = at(420, 405);
  pillow(scene, C.lavender, j.x, .2, j.z, 1.3, .34, 1.06, .1, 0, 0);
  const journal = addMesh(scene, new RoundedBoxGeometry(.62, .11, .78, 3, .04), mat(0x8e5c45), j.x, .4, j.z);
  journal.rotation.y = .18;
  const pages = addMesh(scene, new RoundedBoxGeometry(.53, .075, .67, 3, .025), mat(0xf0d7a4), j.x + .01, .43, j.z);
  pages.rotation.y = .18;
  soft(scene, C.coral, j.x + .1, .468, j.z + .2, .08, .015, .34, .006, .18, false);
  // Desk along the left wall, inside footprint x95..285, y400..625.
  const dx = -17.55, dz = -3.0, deskTopY = .93;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.84, .08), C.woodDark, dx + sx * 1.25, 0, dz + sz * 2.05, 14);
  }
  soft(scene, C.wood, dx, .86, dz, 3.02, .14, 4.62, .085);
  soft(scene, C.wood, dx, .78, dz, 2.5, .12, 4.3, .045);
  soft(scene, C.woodDark, dx + 1.3, .76, dz, .18, .28, 4.1, .04);
  for (const z of [-1.0, 1.0]) {
    soft(scene, 0xf2dcc0, dx + 1.405, .76, dz + z, .035, .2, 1.35, .025, 0, false);
    ball(scene, C.gold, dx + 1.435, .76, dz + z, .055, .055, .045, false);
  }
  shadeLamp(scene, dx + .86, deskTopY, dz - 1.66, .95, {intensity: .16, distance: 2.0});
  soft(scene, 0xf4e2c4, dx + .92, deskTopY + .018, dz - .55, 1.05, .03, .78, .02, -.1, false);
  soft(scene, C.plum, dx + .92, deskTopY + .038, dz - .55, .45, .018, .3, .012, -.1, false);
  soft(scene, C.mint, dx + .55, deskTopY + .07, dz + 1.55, .6, .11, .78, .035, -.16);
  soft(scene, C.lavender, dx + .5, deskTopY + .165, dz + 1.56, .52, .08, .68, .03, .08);
  soft(scene, C.coral, dx + 1.02, deskTopY + .14, dz + .82, .32, .28, .28, .07, .2);
  for (const [ox, oz, col] of [[0, 0, 0xf3c965], [.07, .05, C.mint], [-.06, .06, C.sky]]) {
    const pencil = addMesh(scene, new T.CylinderGeometry(.022, .022, .62, 8), mat(col),
      dx + 1.02 + ox, deskTopY + .36, dz + .82 + oz, false, false);
    pencil.rotation.z = .12 + ox; pencil.rotation.x = -.08;
  }
  // Chair matching its real footprint, tucked toward the desk.
  const ch = at(283, 560);
  const seatX = ch.x + .26, seatZ = ch.z - .08;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(scene, turnedProfile(.46, .052), C.woodDark, seatX + sx * .36, 0, seatZ + sz * .36, 12);
  }
  for (const sz of [-1, 1]) {
    const stretcher = rod(scene, C.trim, seatX, .16, seatZ + sz * .36, .03, .78);
    stretcher.rotation.z = Math.PI / 2;
  }
  soft(scene, 0xc58e62, seatX, .56, seatZ, 1.0, .17, 1.0, .12);
  soft(scene, 0xfff1dc, seatX, .665, seatZ, .86, .085, .86, .11);
  for (const s of [-1, 1]) lathe(scene, turnedProfile(1.16, .05), C.woodDark, seatX + .43, 0, seatZ + s * .4, 12);
  const backShape = new T.Shape();
  backShape.moveTo(-.4, .68); backShape.lineTo(.4, .68); backShape.lineTo(.4, .98);
  backShape.quadraticCurveTo(.38, 1.16, 0, 1.18);
  backShape.quadraticCurveTo(-.38, 1.16, -.4, .98);
  backShape.closePath();
  extrudeMesh(scene, backShape, 0xc58e62, .1, seatX + .43, 0, seatZ, {rotY: Math.PI / 2, center: true, bevel: .02});
  // Shelf along the slanted right edge (footprint x795..940, y285..522).
  shelf(scene, -0.55, -5.85, .47, .84, 2.55, 4.5);
  // Cat bed at real footprint x822..945, y572..630.
  const catRim = addMesh(scene, new T.TorusGeometry(1, .16, 10, 36), mat(C.lavender), .02, .2, -.68, true, true);
  catRim.rotation.x = Math.PI / 2; catRim.scale.set(1.22, .6, .75);
  soft(scene, C.lavender, .02, .14, -.68, 2.55, .26, 1.3, .28);
  soft(scene, 0xfff1dc, .02, .26, -.68, 1.95, .16, .84, .24);
  // Muted braided oval rug in the open floor between bed, desk and shelf.
  ovalRug(scene, -8.4, -4.35, 1.95, 1.22, [0xf3e0c6, 0xb9cdb4, 0xdfc8b6, 0xf5e8d4, 0xcab9d0]);
  // A single small ball tucked beside the rug, never in the walking lane.
  ball(scene, 0xffcf66, -6.45, .2, -5.55, .2);
  const glow = new T.PointLight(0xffe6ba, 8.5, 22, 2); glow.position.set(-8.5, 5.5, -2.5); scene.add(glow);
  return placeNpcs(scene, area, {mom: {hair: 0x936046}});
}

function kitchenChair(parent, x, z, ry, color = 0xb98560, cushion = 0xffe3b5) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(g, turnedProfile(.48, .05), C.woodDark, sx * .28, 0, sz * .27, 12);
  }
  soft(g, color, 0, .5, 0, .72, .1, .68, .08);
  pillow(g, cushion, 0, .585, 0, .59, .13, .55, 0, 0, 0);
  for (const sx of [-1, 1]) lathe(g, turnedProfile(1.04, .045), C.woodDark, sx * .29, 0, -.27, 12);
  soft(g, color, 0, 1.02, -.27, .6, .22, .085, .065);
  soft(g, color, 0, .83, -.27, .5, .085, .06, .035);
  return g;
}
function kitchenPendant(scene, x, z, topY = 4.35, shadeY = 2.95, scale = 1, intensity = 0) {
  rod(scene, C.woodDark, x, (topY + shadeY + .15 * scale) / 2, z, .018, topY - shadeY - .15 * scale);
  const shade = new T.Mesh(new T.ConeGeometry(.34 * scale, .36 * scale, 24, 1, true),
    mat(C.honey, {side: T.DoubleSide}));
  shade.position.set(x, shadeY, z); shade.castShadow = true; scene.add(shade);
  const rim = new T.Mesh(new T.TorusGeometry(.32 * scale, .024, 6, 24), mat(C.gold));
  rim.rotation.x = Math.PI / 2; rim.position.set(x, shadeY - .17 * scale, z); scene.add(rim);
  ball(scene, 0xfff1c8, x, shadeY - .12 * scale, z, .12 * scale, .14 * scale, .12 * scale, false);
  if (intensity > 0) {
    const light = new T.PointLight(0xffdfaa, intensity, 9, 2);
    light.position.set(x, shadeY - .28, z); scene.add(light);
  }
}

export function kitchenWorld(scene, _kit, area) {
  roomFloor(scene, area, 'kitchen');
  // The north wall follows the real sloped walkable edge. Wall cabinets and
  // fridge sit in a shallow alcove behind that edge so the core boundary keeps
  // Fae out of them and nothing overlaps the walkable floor.
  const edgeA = at(405, 332), edgeB = at(860, 300);
  const edx = edgeB.x - edgeA.x, edz = edgeB.z - edgeA.z, elen = Math.hypot(edx, edz);
  const enx = -edz / elen, enz = edx / elen, erot = Math.atan2(enx, enz);
  const wall = new T.Group();
  wall.position.set((edgeA.x + edgeB.x) / 2, 0, (edgeA.z + edgeB.z) / 2);
  wall.rotation.y = erot; scene.add(wall);
  const localOf = (px, py) => {
    const w = at(px, py), u = w.x - wall.position.x, v = w.z - wall.position.z;
    return {x: u * Math.cos(erot) - v * Math.sin(erot), z: u * Math.sin(erot) + v * Math.cos(erot)};
  };
  const wallPanelZ = -1.08, faceZ = wallPanelZ + .1, top = 3.25;
  // Extended tile platform under the counter alcove.
  const tile = floorTexture('kitchen').clone(); tile.needsUpdate = true;
  tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(elen / 2.4, .42);
  const alcove = addMesh(wall, new T.PlaneGeometry(elen - .04, .96),
    new T.MeshLambertMaterial({map: tile}), 0, .006, -.52, false, true);
  alcove.rotation.x = -Math.PI / 2;
  soft(wall, C.wall, 0, top / 2, wallPanelZ, elen, top, .2, .035, 0, false);
  const wptex = wallpaperTexture();
  const paper = wptex.clone(); paper.needsUpdate = true;
  paper.wrapS = paper.wrapT = T.RepeatWrapping; paper.repeat.set(elen / 2.15, .86);
  addMesh(wall, new T.PlaneGeometry(elen, 1.72), new T.MeshLambertMaterial({map: paper}),
    0, 2.25, faceZ + .012, false, true);
  soft(wall, C.wallShade, 0, .74, faceZ + .025, elen, 1.16, .05, .025, 0, false);
  const battens = Math.round(elen / .34);
  for (let i = 1; i < battens; i++) soft(wall, 0xf6e5ca, -elen / 2 + elen * i / battens, .76, faceZ + .058, .032, 1.02, .028, .012, 0, false);
  soft(wall, C.trim, 0, 1.36, faceZ + .05, elen, .11, .08, .035, 0, false);
  soft(wall, 0xfff0d8, 0, 1.43, faceZ + .068, elen, .045, .065, .02, 0, false);
  soft(wall, C.woodDark, 0, .1, faceZ + .015, elen, .2, .1, .04, 0, false);
  soft(wall, C.trim, 0, 3.2, wallPanelZ + .03, elen + .04, .16, .28, .06, 0, false);
  soft(wall, 0xead1ad, 0, 3.075, faceZ + .02, elen, .06, .14, .025, 0, false);
  for (const sx of [-1, 1]) soft(wall, C.trim, sx * (elen / 2 + .01), top / 2, wallPanelZ + .02, .14, top, .3, .045, 0, false);

  // Window above the sink, with linen curtains and a garden view.
  bedroomWindow(wall, -3.7, 2.04, 1.82, 1.24, wallPanelZ - .08);
  framedArt(wall, -5.52, 2.03, faceZ, .42, .56, 'flower');
  framedArt(wall, 2.72, 2.74, faceZ + .02, .5, .38, 'hills');

  // Painted base cabinet run, stone counter, sink, cooktop and open shelves.
  const runX0 = -5.94, runX1 = -1.78, runW = runX1 - runX0, runCx = (runX0 + runX1) / 2;
  soft(wall, 0x93b3a5, runCx, .49, -.53, runW, .9, .87, .1);
  soft(wall, 0xe6d1b4, runCx, 1.04, -.53, runW + .14, .16, 1.0, .08);
  soft(wall, 0xfbf3e3, runCx, 1.135, -.55, runW + .04, .035, .93, .025, 0, false);
  soft(wall, 0x695347, runCx, .07, -.65, runW - .06, .13, .72, .035, 0, false);
  const doorCount = 4, doorW = runW / doorCount;
  for (let i = 0; i < doorCount; i++) {
    const x = runX0 + doorW * (i + .5);
    soft(wall, 0xa3c0b2, x, .52, -.085, doorW - .1, .7, .045, .045, 0, false);
    soft(wall, 0xe9d8ba, x, .52, -.06, doorW - .23, .52, .035, .04, 0, false);
    ball(wall, C.gold, x + (i % 2 ? -.22 : .22), .72, .005, .052, .052, .05, false);
  }
  // Farmhouse sink in the counter below the window, with a curved brass tap.
  soft(wall, 0xfffaf0, -3.7, 1.15, -.53, 1.05, .045, .68, .1, 0, false);
  soft(wall, 0xa9c9c5, -3.7, 1.155, -.53, .84, .03, .5, .08, 0, false);
  rod(wall, C.gold, -3.7, 1.35, -.84, .04, .48, .045);
  const spout = new T.Mesh(new T.TorusGeometry(.22, .04, 8, 18, Math.PI), mat(C.gold));
  spout.position.set(-3.7, 1.57, -.72); spout.rotation.y = Math.PI / 2; wall.add(spout);
  rod(wall, C.gold, -3.7, 1.62, -.52, .038, .2, .03).rotation.x = Math.PI / 2;
  soft(wall, 0xfff5e8, -3.7, 1.185, -.45, .46, .03, .16, .02, 0, false);
  // Inset cooktop and copper kettle.
  soft(wall, 0x4c535c, -2.3, 1.155, -.53, 1.1, .045, .68, .06, 0, false);
  for (const [bx, bz] of [[-.3, -.16], [.3, -.16], [-.3, .16], [.3, .16]]) {
    const ring = addMesh(wall, new T.TorusGeometry(.16, .025, 6, 18), mat(0x2f343b), -2.3 + bx, 1.187, -.53 + bz, false, false);
    ring.rotation.x = Math.PI / 2;
  }
  const kettle = lathe(wall, [[.16,0],[.25,.12],[.18,.3],[.09,.36]], 0xc97858, -2.42, 1.19, -.5, 18);
  ball(wall, C.woodDark, -2.42, 1.58, -.5, .07, .05, .07);
  const handleK = new T.Mesh(new T.TorusGeometry(.19, .028, 6, 18, Math.PI), mat(C.woodDark));
  handleK.position.set(-2.42, 1.42, -.5); handleK.rotation.x = Math.PI / 2; wall.add(handleK);
  // Small jars and a potted herb on the counter.
  for (let i = 0; i < 3; i++) {
    rod(wall, [0xf0c36e, 0xd99a78, 0x9ebc8a][i], -5.45 + i * .25, 1.3, -.72, .105, .26, .11);
    ball(wall, C.woodDark, -5.45 + i * .25, 1.45, -.72, .115, .05, .115, false);
  }
  rod(wall, 0xd48766, -1.98, 1.28, -.74, .15, .28, .11);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.3;
    ball(wall, 0x6fa561, -1.98 + Math.sin(a) * .1, 1.55 + (i % 2) * .1, -.74 + Math.cos(a) * .08, .13, .12, .13, false);
  }
  // Backsplash tiles: cream field with a few mint and butter accents.
  soft(wall, 0xf4ead9, runCx, 1.44, -.99, runW - .12, .46, .045, .018, 0, false);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) {
    const x = runX0 + .22 + c * .34, y = 1.25 + r * .115;
    if (x > runX1 - .1) continue;
    soft(wall, [0xfbf5e8, 0xd5e8df, 0xf8e7bd, 0xf4d7cc][(c * 2 + r * 3) % 4], x, y, -.955, .29, .085, .025, .012, 0, false);
  }
  // Open shelves between window and fridge, plus upper cabinet at the far left.
  soft(wall, 0xc7986d, -5.3, 2.82, -.72, .72, .72, .52, .08);
  soft(wall, 0xe3c49e, -5.3, 2.82, -.44, .56, .52, .035, .04, 0, false);
  ball(wall, C.gold, -5.1, 2.82, -.41, .045, .045, .04, false);
  for (const y of [1.96, 2.34]) {
    soft(wall, 0xc7986d, -.98, y, -.68, 1.45, .09, .54, .035);
    soft(wall, 0xe6c69f, -.98, y - .015, -.45, 1.36, .06, .035, .025, 0, false);
  }
  for (let i = 0; i < 5; i++) {
    rod(wall, [0xe6c67d, 0xd79376, 0x9fbfa8, 0xf0dfc0, 0xcdb0d6][i], -1.44 + i * .26, 2.12, -.67, .095, .23, .1);
    ball(wall, 0x94735c, -1.44 + i * .26, 2.24, -.67, .1, .045, .1, false);
  }
  for (let i = 0; i < 4; i++) {
    const cup = addMesh(wall, new T.CylinderGeometry(.105, .085, .18, 18), mat([0xfff2dd, 0xbfd9d0, 0xf2c5b9, 0xf4d98c][i]), -1.48 + i * .29, 2.52, -.62, true, true);
  }
  soft(wall, 0xf7ead3, -.55, 2.56, -.67, .5, .14, .38, .07);

  // Retro fridge at the real fridge interaction point; front aligns with the
  // walkable boundary, notes and magnets live on the doors.
  const frx = localOf(600, 335).x;
  soft(wall, 0xf3e8d5, frx, 1.28, -.57, 1.56, 2.5, .86, .17);
  soft(wall, 0xd5e8e2, frx, 1.77, -.13, 1.34, .92, .055, .08, 0, false);
  soft(wall, 0xd5e8e2, frx, .77, -.13, 1.34, .86, .055, .08, 0, false);
  soft(wall, 0xfaf2e4, frx, .14, -.42, 1.45, .2, .7, .035, 0, false);
  for (const hy of [1.29, 1.61]) {
    const handle = addMesh(wall, new T.CylinderGeometry(.035, .035, .44, 12), mat(C.gold), frx + .5, hy, -.085, true, true);
    for (const sy of [-1, 1]) ball(wall, C.gold, frx + .5, hy + sy * .24, -.12, .055, .055, .05, false);
  }
  ball(wall, C.gold, frx - .52, 2.22, -.1, .08, .08, .05, false);
  ball(wall, 0xd8a69d, frx + .25, 2.27, -.1, .075, .075, .045, false);
  soft(wall, 0xfff3c4, frx - .15, 2.03, -.092, .36, .32, .02, .02, .08, false);
  soft(wall, 0xfff3c4, frx + .14, 1.49, -.092, .3, .36, .02, .02, -.08, false);
  soft(wall, 0xc97868, frx - .15, 2.02, -.08, .17, .035, .01, .01, .08, false);

  // Narrow prep counter between fridge and hutch with a fruit bowl.
  const nx0 = .08, nx1 = 1.44, nCx = (nx0 + nx1) / 2;
  soft(wall, 0x93b3a5, nCx, .49, -.53, nx1 - nx0, .9, .87, .1);
  soft(wall, 0xe6d1b4, nCx, 1.04, -.53, nx1 - nx0 + .06, .16, 1.0, .07);
  soft(wall, 0xa3c0b2, nCx, .52, -.085, nx1 - nx0 - .12, .7, .045, .045, 0, false);
  soft(wall, 0xe9d8ba, nCx, .52, -.06, nx1 - nx0 - .24, .52, .035, .04, 0, false);
  ball(wall, C.gold, nCx + .28, .71, .005, .05, .05, .045, false);
  rod(wall, 0xd7a47d, .78, 1.2, -.6, .25, .14, .17);
  for (const [ox, oz, col] of [[-.09, 0, 0xf0a56c], [.09, .02, 0xe79273], [0, .1, 0xf4cf6c]]) {
    ball(wall, col, .78 + ox, 1.33, -.6 + oz, .13, .12, .13, false);
  }
  soft(wall, 0x7d9f8d, .78, 1.57, -.62, .12, .08, .07, .04, 0, false);

  // Built-in hutch fills the real northeast blocker so no invisible collision
  // remains and the kitchen gains a crafted landmark.
  const hp = localOf(835, 322.5);
  const hx = hp.x, hz = hp.z, hw = 3.48, hd = 1.35;
  soft(wall, 0xbf946d, hx, .47, hz, hw, .94, hd, .08);
  soft(wall, 0xd4aa7f, hx, .97, hz, hw + .12, .11, hd + .1, .06);
  soft(wall, 0xc99c72, hx, 1.1, hz - .22, hw - .16, 2.32, .5, .08);
  soft(wall, 0x835e47, hx, 1.56, hz + .035, hw - .3, 1.72, .07, .04, 0, false);
  soft(wall, 0xd4aa7f, hx, 2.27, hz - .22, hw + .08, .12, .62, .06);
  soft(wall, 0xc99c72, hx, 2.72, hz - .16, hw - .08, .18, .66, .08);
  for (const y of [.46, 1.15, 1.5, 1.86, 2.2]) {
    soft(wall, 0x9f7555, hx, y, hz - .02, hw - .22, .07, .62, .03, 0, false);
  }
  const doorW2 = hw / 4;
  for (let i = 0; i < 4; i++) {
    const x = hx - hw / 2 + doorW2 * (i + .5);
    soft(wall, 0xb1825e, x, .52, hz + hd / 2 - .04, doorW2 - .1, .7, .045, .045, 0, false);
    soft(wall, 0xd7b18a, x, .52, hz + hd / 2 - .012, doorW2 - .22, .54, .035, .04, 0, false);
    ball(wall, C.gold, x + (i % 2 ? -.2 : .2), .73, hz + hd / 2 + .025, .05, .05, .045, false);
  }
  // Crockery and glassware on the hutch shelves.
  const plateCols = [0xf9edd8, 0x9dc8c0, 0xf2c1bd, 0xf5d98b, 0xfff5e5];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const px = hx - 1.28 + i * .42, py = 1.36 + row * .35;
    if ((i + row) % 3 === 0) {
      const jug = lathe(wall, [[.1,0],[.14,.12],[.1,.25],[.07,.3]],
        plateCols[(i + row) % plateCols.length], px, py, hz + .06, 16);
    } else {
      const plate = addMesh(wall, new T.CylinderGeometry(.15, .15, .035, 20), mat(plateCols[(i + row * 2) % plateCols.length]), px, py + .11, hz + .04, true, true);
      plate.rotation.x = Math.PI / 2;
    }
  }
  // A trailing herb pot on top of the hutch.
  rod(wall, 0xcf896a, hx + 1.1, 2.93, hz - .2, .18, .25, .14);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.8;
    ball(wall, i % 2 ? 0x70a668 : 0x8dbe78, hx + 1.1 + Math.sin(a) * .2, 3.12 + (i % 3) * .12, hz - .2 + Math.cos(a) * .16, .15, .11, .15, false);
  }

  // Island follows its footprint centre. Curved wood panels, stone top, sink-
  // style prep basin, cutting board, fruit and a pendant light.
  const is = at(498.5, 428);
  const iw = 4.0, id = 4.04;
  soft(scene, 0xaf825f, is.x, .44, is.z, iw - .28, .86, id - .32, .16);
  soft(scene, 0xf6e9d3, is.x, 1.0, is.z, iw, .15, id, .14);
  soft(scene, 0xfbf4e5, is.x, 1.085, is.z, iw - .08, .035, id - .08, .035, 0, false);
  soft(scene, 0x7c9d92, is.x, .09, is.z, iw - .5, .16, id - .5, .1, 0, false);
  // South-facing door panels and drawers.
  const izFront = is.z + id / 2 - .155;
  for (let i = 0; i < 4; i++) {
    const x = is.x - iw / 2 + .38 + i * .88;
    soft(scene, 0xc69a73, x, .45, izFront + .01, .7, .66, .045, .045, 0, false);
    soft(scene, 0xe0bea0, x, .45, izFront + .04, .56, .52, .032, .04, 0, false);
    ball(scene, C.gold, x + (i % 2 ? -.2 : .2), .67, izFront + .075, .05, .05, .045, false);
  }
  // Recessed prep basin and wooden board on the top.
  soft(scene, 0x96c1bd, is.x + .8, 1.105, is.z - .68, 1.12, .035, .9, .09, 0, false);
  soft(scene, 0xd9f0ec, is.x + .8, 1.12, is.z - .68, .99, .02, .77, .07, 0, false);
  rod(scene, C.gold, is.x + 1.22, 1.4, is.z - 1.02, .035, .56, .04);
  const spout2 = new T.Mesh(new T.TorusGeometry(.19, .034, 8, 18, Math.PI), mat(C.gold));
  spout2.position.set(is.x + 1.22, 1.63, is.z - .89); spout2.rotation.y = Math.PI / 2; scene.add(spout2);
  rod(scene, C.gold, is.x + 1.22, 1.67, is.z - .74, .034, .18, .028).rotation.x = Math.PI / 2;
  soft(scene, 0xa6704e, is.x - .78, 1.11, is.z + .45, 1.35, .045, .88, .06, .06);
  soft(scene, 0xb9805a, is.x - .78, 1.14, is.z + .45, 1.14, .035, .68, .045, .06, false);
  // Bread loaf, knife and crumbs.
  const loaf = ball(scene, 0xe0a965, is.x - .94, 1.28, is.z + .42, .42, .19, .25, true);
  loaf.rotation.y = -.15;
  for (let i = 0; i < 3; i++) soft(scene, 0xbf824a, is.x - 1.12 + i * .16, 1.43 + (i === 1 ? .012 : 0), is.z + .4, .035, .045, .2, .014, .3, false);
  // Fruit bowl, tea towel and a small bunch of garden flowers.
  rod(scene, 0xefe2c8, is.x + .28, 1.23, is.z + 1.28, .34, .14, .25);
  for (const [ox, oz, col] of [[-.14, 0, 0xf2a56b], [.14, -.02, 0xe88775], [0, .13, 0xf2ce69], [-.02, .02, 0xd97c72]]) {
    ball(scene, col, is.x + .28 + ox, 1.39, is.z + 1.28 + oz, .14, .13, .14, false);
  }
  const leaf = ball(scene, 0x7aad6c, is.x + .28, 1.5, is.z + 1.28, .12, .07, .12, false);
  pillow(scene, 0xf1b6ad, is.x - 1.32, 1.125, is.z - 1.25, .55, .08, .68, .2, 0, 0);
  rod(scene, 0x9ebdb2, is.x + 1.35, 1.25, is.z + 1.05, .13, .32, .1);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.65;
    const stem = rod(scene, 0x6d9e63, is.x + 1.35 + Math.sin(a) * .08, 1.53 + (i % 3) * .04, is.z + 1.05 + Math.cos(a) * .08, .014, .36, .015, false);
    stem.rotation.z = .18 * Math.sin(a); stem.rotation.x = .16 * Math.cos(a);
    ball(scene, [0xffd46f, 0xf4a4b6, 0xfff3df][i % 3], is.x + 1.35 + Math.sin(a) * .15, 1.73 + (i % 3) * .04, is.z + 1.05 + Math.cos(a) * .15, .085, .075, .085, false);
  }
  kitchenPendant(scene, is.x, is.z, 4.3, 3.12, 1.08, 3.4);

  // Dining set fits the authored footprint: oval-ish table, six tucked chairs,
  // breakfast plates and a south-facing pancake stack.
  const dt = at(787.5, 392.5);
  soft(scene, 0xd7aa7e, dt.x, .85, dt.z, 3.95, .15, 1.55, .13);
  soft(scene, 0xe8c49a, dt.x, .79, dt.z, 3.45, .11, 1.15, .06, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe(scene, turnedProfile(.82, .09), C.woodDark, dt.x + sx * 1.5, 0, dt.z + sz * .52, 14);
  for (const [ox, oz, ry] of [[-2.28, 0, -Math.PI / 2], [2.28, 0, Math.PI / 2], [-.82, -.97, 0], [.82, -.97, 0], [-.82, .97, Math.PI], [.82, .97, Math.PI]]) {
    kitchenChair(scene, dt.x + ox, dt.z + oz, ry, [0xb98560, 0xbd8d65, 0xb07c59][Math.abs(Math.round(ox)) % 3], [0xffe3b5, 0xf7d5cb, 0xe4ead0][Math.abs(Math.round(ox * 2)) % 3]);
  }
  // Table runner, place settings and breakfast spread.
  soft(scene, 0xeeb9ad, dt.x, .932, dt.z, 3.35, .025, .5, .12, 0, false);
  soft(scene, 0xfff4df, dt.x, .947, dt.z, 3.2, .018, .36, .1, 0, false);
  const settings = [[-1.55, 0], [1.55, 0], [-1.12, -.54], [1.12, -.54], [-1.12, .54], [1.12, .54]];
  for (const [sx, sz] of settings) {
    rod(scene, 0xfffaf0, dt.x + sx, .955, dt.z + sz, .22, .035, .2);
    rod(scene, 0x9ec7c3, dt.x + sx, .98, dt.z + sz, .165, .02, .15).position.y = .97;
  }
  // Pancake stack at the south-facing breakfast spot.
  const bk = {x: dt.x + .1, z: dt.z + .45};
  rod(scene, 0xfffaf0, bk.x, .965, bk.z, .28, .04, .25);
  for (let i = 0; i < 4; i++) rod(scene, i % 2 ? 0xf0ba6e : 0xf7cb86, bk.x, .99 + i * .045, bk.z, .2 - i * .012, .06, .18 - i * .012);
  ball(scene, 0xffe06e, bk.x, 1.2, bk.z, .075, .055, .075, false);
  for (const [ox, oz] of [[-.16, .03], [.15, -.04], [.02, .14], [.06, -.13]]) ball(scene, 0x646fb8, bk.x + ox, 1.2, bk.z + oz, .045, .045, .045, false);
  rod(scene, 0xe8b172, bk.x + .56, .98, bk.z - .08, .16, .24, .12);
  ball(scene, 0xffd87a, bk.x + .56, 1.16, bk.z - .08, .15, .09, .15, false);
  rod(scene, 0xbfd9d2, bk.x - .58, 1.04, bk.z - .22, .105, .18, .08);
  ball(scene, 0x8e623f, bk.x - .58, 1.06, bk.z - .24, .02, .13, .12, false);
  rod(scene, 0x6f9d63, dt.x, 1.18, dt.z, .07, .44, .055);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    ball(scene, [0xffd271, 0xf4b0be, 0xfff2da][i % 3], dt.x + Math.cos(a) * .16, 1.42 + (i % 2) * .05, dt.z + Math.sin(a) * .12, .095, .08, .095, false);
  }
  kitchenPendant(scene, dt.x, dt.z, 4.35, 3.18, .92, 0);

  // Sofa in its real footprint; channel back, soft cushions, throw and feet.
  const sf = at(746, 609);
  soft(scene, 0x74aaa1, sf.x, .47, sf.z + .34, 3.0, .66, 2.25, .22);
  soft(scene, 0x86baaf, sf.x, 1.02, sf.z - .62, 3.06, .98, .48, .2);
  for (const s of [-1, 1]) {
    soft(scene, 0x669c94, sf.x + s * 1.36, .77, sf.z + .12, .34, .92, 2.2, .17);
    for (const sz of [-1, 1]) lathe(scene, turnedProfile(.22, .05), C.woodDark, sf.x + s * 1.2, 0, sf.z + .12 + sz * .82, 10);
  }
  for (let i = 0; i < 3; i++) {
    const sx = sf.x - .9 + i * .9;
    soft(scene, 0x95c7bc, sx, .86, sf.z + .18, .84, .2, 1.85, .12);
    soft(scene, 0x8dbfb4, sx, 1.25, sf.z - .48, .82, .56, .22, .1);
  }
  pillow(scene, 0xffdca9, sf.x - .86, 1.04, sf.z + .08, .58, .44, .24, .3);
  pillow(scene, 0xf1b3bd, sf.x + .82, 1.02, sf.z + .04, .54, .42, .24, -.24);
  soft(scene, 0xfff0d7, sf.x + .9, .98, sf.z + .25, .74, .06, 1.15, .04, .18, false);
  ovalRug(scene, sf.x, sf.z + 1.58, 1.72, .56, [0xd8c9b9, 0xaec9c0, 0xead8c1, 0xf5ead8, 0xd8bfcd], .018);

  // Stairs up at the real west trigger: a newel, rising treads and a rail.
  const nw = at(383.5, 671.5);
  rod(scene, C.woodDark, nw.x, 1.12, nw.z, .23, 2.18, .16);
  ball(scene, C.honey, nw.x, 2.32, nw.z, .32, .25, .32);
  const stair = at(422.5, 645);
  for (let i = 0; i < 5; i++) {
    const stepX = edgeA.x - .3 - i * .49;
    soft(scene, i % 2 ? C.honey : C.wood, stepX, .12 + i * .17, stair.z, .58, .22, 1.62, .075, 0, false);
  }
  for (const sz of [-.84, .84]) {
    rod(scene, C.woodDark, -12.85, .92, stair.z + sz, .055, 1.86, .075);
    const rail = rod(scene, C.honey, -14.25, 1.75, stair.z + sz, .065, 2.95, .07);
    rail.rotation.z = Math.PI / 2 - .33;
  }
  soft(scene, 0xfff1d4, -14.82, 1.62, stair.z, 4.2, 3.24, .22, .04, 0, false);

  // Front door on the real east transition, framed wide enough to read as the
  // open threshold into Town Plaza.
  const front = area.triggers.find(t => t.id === 'front-door');
  if (front) {
    const fpts = front.polygon.map(([x, y]) => at(x, y));
    const fz0 = Math.min(...fpts.map(p => p.z)), fz1 = Math.max(...fpts.map(p => p.z));
    const fzc = (fz0 + fz1) / 2, fx = Math.max(...fpts.map(p => p.x)) - .18, fw = fz1 - fz0;
    for (const sz of [fz0 + .08, fz1 - .08]) {
      soft(scene, C.woodDark, fx, 1.28, sz, .18, 2.56, .2, .055);
      soft(scene, 0xe0b88e, fx - .1, 1.28, sz + (sz < fzc ? .11 : -.11), .06, 2.4, .055, .02, 0, false);
    }
    soft(scene, C.woodDark, fx, 2.53, fzc, .18, .19, fw, .055);
    soft(scene, 0xffe4b0, fx + .04, 2.9, fzc, .1, .42, fw * .88, .04, 0, false);
    const outside = addMesh(scene, new T.PlaneGeometry(fw - .25, 2.36), new T.MeshBasicMaterial({color: 0xffe4a8}), fx + .18, 1.25, fzc, false, false);
    outside.rotation.y = Math.PI / 2;
    soft(scene, 0xf5d6ae, fx - .5, .035, fzc, 1.0, .045, fw * .78, .12, 0, false);
    soft(scene, 0xd7aa7c, fx - 1.05, .028, fzc, 1.2, .04, fw * .65, .12, 0, false);
    // Coat pegs beside the door.
    for (const sz of [fz0 + .34, fz0 + .72]) {
      ball(scene, C.gold, fx - .11, 1.62, sz, .055, .055, .06, false);
      soft(scene, [0xf0b2a3, 0x9fc2bc][Math.round((sz - fz0) * 3) % 2], fx - .11, 1.36, sz, .22, .5, .22, .09, 0, false);
    }
  }

  // Extra landing boards under the stair run keep the exit grounded.
  soft(scene, C.wood, edgeA.x - 1.45, .015, stair.z, 2.6, .07, 1.9, .08, 0, false);
  const glow = new T.PointLight(0xffe7ba, 9, 19, 2); glow.position.set(-7.4, 4.9, -.9); scene.add(glow);
  return placeNpcs(scene, area, {
    mom: {hair: 0x936046},
    'milo-hoodie': {coat: 0x816b9d, hair: 0x5e4035, hood: true},
    oliver: {hair: 0x8d685e},
  });
}
