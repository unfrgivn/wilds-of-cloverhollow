// Authored 3D rooms for Cloverhollow's school wing: hallway, classroom,
// east hall, gym, music room and art room. Every floor, wall, door gap, prop
// footprint and NPC point comes from the shipped area data via scene-kit, so
// the soft diorama lines up with the real core collision and walkable paths.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  buildRoom, themeFor, at, soft, ball, rod, shadow, rug, windowArt, sign, board,
  footprintBounds, triggerWorld, placeNpcs, bench, canvas, mat,
} from './scene-kit.js';

const PI = Math.PI, TAU = PI * 2;
const C = {
  oak: 0xc18a58, oakLight: 0xdcb07c, oakDark: 0x8d5d3f, walnut: 0x6f4a38, wood: 0xb17b52,
  cream: 0xfff1d9, paper: 0xfff6e4, ink: 0x4c3b32,
  brass: 0xf2c15e, brassDark: 0xbc8a3c, gold: 0xf4c24f, silver: 0xd7dde0,
  mint: 0xa9d6c2, teal: 0x7fb4b8, sky: 0xa6d4e6, blue: 0x86b4d8, lavender: 0xb8a5d6, plum: 0x8f72a8,
  coral: 0xe68f7c, rose: 0xefa8ad, pink: 0xf3bcc7, butter: 0xf6d581, leaf: 0x7ba76a, leafDark: 0x5d8a58,
  metal: 0x8d98a3, slate: 0x596a73, dark: 0x3f464d, red: 0xd97563,
  chalk: 0x3f5a4e, cork: 0xc98f5c,
};

// ---------------------------------------------------------------------------
// Local rig: a positioned/rotated group with rounded, soft storybook primitives.
// Local +X runs along the wall edge, +Z points into the room (or prop front).
// ---------------------------------------------------------------------------
const geoCache = new Map();
function rboxGeo(w, h, d, r) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r.toFixed(2)}`;
  if (!geoCache.has(key)) {
    geoCache.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.max(.006, Math.min(r, w / 2.05, h / 2.05, d / 2.05))));
  }
  return geoCache.get(key);
}
const ballGeo = new T.SphereGeometry(1, 14, 10);
const cylGeoCache = new Map();
function cylGeo(r, base, h) {
  const key = `${r.toFixed(2)}|${base.toFixed(2)}|${h.toFixed(2)}`;
  if (!cylGeoCache.has(key)) cylGeoCache.set(key, new T.CylinderGeometry(r, base, h, 14));
  return cylGeoCache.get(key);
}
function rig(scene, x, z, ry = 0, y = 0) {
  const group = new T.Group();
  group.position.set(x, y, z); group.rotation.y = ry; scene.add(group);
  return {
    group, x, y, z, ry,
    box(color, lx, ly, lz, w, h, d, r = .06, cast = true) {
      const m = new T.Mesh(rboxGeo(w, h, d, r), mat(color));
      m.position.set(lx, ly, lz); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
    },
    ball(color, lx, ly, lz, w, h = w, d = w, cast = true) {
      const m = new T.Mesh(ballGeo, mat(color));
      m.position.set(lx, ly, lz); m.scale.set(w, h, d); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
    },
    rod(color, lx, ly, lz, r, h, base = r, cast = true, rot = null) {
      const m = new T.Mesh(cylGeo(r, base, h), mat(color));
      m.position.set(lx, ly, lz);
      if (rot) m.rotation.set(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0, 'YXZ');
      m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
    },
    torus(color, lx, ly, lz, radius, tube, rot = null, cast = true) {
      const m = new T.Mesh(new T.TorusGeometry(radius, tube, 7, 20), mat(color));
      m.position.set(lx, ly, lz);
      if (rot) m.rotation.set(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0, 'YXZ');
      m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
    },
    panel(texture, lx, ly, lz, w, h, opts = {}) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({
        map: texture, side: T.DoubleSide, transparent: !!opts.transparent, alphaTest: opts.alphaTest ?? 0,
      }));
      m.position.set(lx, ly, lz);
      m.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 'YXZ');
      if (opts.renderOrder !== undefined) m.renderOrder = opts.renderOrder;
      m.castShadow = !!opts.cast; m.receiveShadow = true; group.add(m); return m;
    },
    world(lx, lz) {
      const c = Math.cos(ry), s = Math.sin(ry);
      return {x: x + lx * c + lz * s, z: z - lx * s + lz * c};
    },
  };
}

// ---------------------------------------------------------------------------
// Walkable edge frames, wall spans and footprint helpers.
// The authored polygons run with interior on the left, so inward = (-uz, ux).
// ---------------------------------------------------------------------------
function edgeFrames(bounds) {
  const pts = bounds.pts, out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .08) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    out.push({a, b, len, ux, uz, nx, nz, ry: Math.atan2(nx, nz), idx: i});
  }
  return out;
}
function edgeCutData(edge, doors) {
  const cuts = [];
  for (const door of doors) {
    const s = (door.cx - edge.a.x) * edge.ux + (door.cz - edge.a.z) * edge.uz;
    const px = edge.a.x + edge.ux * s, pz = edge.a.z + edge.uz * s;
    if (Math.hypot(door.cx - px, door.cz - pz) > 2.0) continue;
    const half = Math.max(1.15, Math.min(2.5, Math.max(door.w, door.d) * .58 + .5));
    const lo = Math.max(0, s - half), hi = Math.min(edge.len, s + half);
    if (hi > lo + .1) cuts.push({id: door.id, lo, hi, center: (lo + hi) / 2, width: hi - lo});
  }
  cuts.sort((p, q) => p.lo - q.lo);
  let spans = [[0, edge.len]];
  for (const cut of cuts) spans = spans.flatMap(([lo, hi]) => {
    if (cut.hi <= lo || cut.lo >= hi) return [[lo, hi]];
    const out = [];
    if (cut.lo > lo + .04) out.push([lo, cut.lo]);
    if (cut.hi < hi - .04) out.push([cut.hi, hi]);
    return out;
  });
  return {cuts, spans};
}
function edgePoint(edge, t, inset = 0) {
  return {x: edge.a.x + edge.ux * t + edge.nx * inset, z: edge.a.z + edge.uz * t + edge.nz * inset};
}
function wallRig(scene, edge, t, inset = .04, y = 0) {
  const p = edgePoint(edge, t, inset);
  return rig(scene, p.x, p.z, edge.ry, y);
}
function propTable(area) {
  const table = new Map();
  for (const prop of area.props ?? []) {
    const fb = footprintBounds(prop);
    if (fb && fb.polygons.length > 0) table.set(prop.id, {prop, fb});
  }
  return table;
}
// Extent of a footprint inside a rig's local frame, relative to its centre.
function localFit(fb, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const poly of fb.polygons) for (const p of poly) {
    const dx = p.x - fb.cx, dz = p.z - fb.cz;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (lx < minX) minX = lx; if (lx > maxX) maxX = lx;
    if (lz < minZ) minZ = lz; if (lz > maxZ) maxZ = lz;
  }
  return {minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ};
}
function longestEdgeYaw(fb) {
  let best = 0, pair = null;
  for (const poly of fb.polygons) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > best) { best = len; pair = [a, b]; }
  }
  // rig yaw so local +X runs along the longest footprint edge.
  return pair ? Math.atan2(-(pair[1].z - pair[0].z), pair[1].x - pair[0].x) : 0;
}
function extrudeFootprint(scene, fb, opts = {}) {
  const poly = fb.polygons[opts.polygon ?? 0];
  if (!poly || poly.length < 3) return null;
  const scale = opts.scale ?? .96, thickness = opts.thickness ?? .12, y = opts.y ?? .84;
  const bevel = opts.bevel ?? .03, color = opts.color ?? C.oak;
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p.x; cz += p.z; }
  cx /= poly.length; cz /= poly.length;
  const shape = new T.Shape();
  poly.forEach((p, i) => {
    const x = cx + (p.x - cx) * scale, z = cz + (p.z - cz) * scale;
    if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: thickness, steps: 1, bevelEnabled: bevel > 0,
    bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5,
  });
  const mesh = new T.Mesh(geo, mat(color));
  mesh.rotation.x = -PI / 2; mesh.position.y = y;
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Small painted textures (cached across rooms).
// ---------------------------------------------------------------------------
const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}
function rng(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
function starPath(g, cx, cy, outer, inner, points = 5) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -PI / 2 + i * PI / points, r = i % 2 ? inner : outer;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}
function drawingTex(kind) {
  const k = ((kind % 8) + 8) % 8;
  return cached(`draw-${k}`, () => canvas(256, 192, (g, W, H) => {
    g.fillStyle = ['#fff9ec', '#fef4df', '#fff6e8'][k % 3]; g.fillRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    if (k === 0) {
      const cols = ['#e86f63', '#f2a04e', '#f5cd5d', '#8fbf6f', '#69a7d6', '#9d82c8'];
      cols.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.arc(128, 152, 96 - i * 12, PI, 2 * PI); g.stroke(); });
      for (const [cx, cy] of [[34, 148], [222, 148]]) for (const [ox, oy, r] of [[0, 0, 22], [-16, 6, 15], [16, 6, 15]]) {
        g.fillStyle = '#fffdf8'; g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, TAU); g.fill();
      }
    } else if (k === 1) {
      g.strokeStyle = '#6fa25e'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 174); g.lineTo(128, 106); g.stroke();
      g.fillStyle = '#8dbb74'; g.beginPath(); g.ellipse(104, 142, 22, 10, -.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(152, 132, 22, 10, .5, 0, TAU); g.fill();
      for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * TAU / 5; g.fillStyle = '#f495a8'; g.beginPath(); g.arc(128 + Math.cos(a) * 30, 82 + Math.sin(a) * 30, 20, 0, TAU); g.fill(); }
      g.fillStyle = '#f7cf5a'; g.beginPath(); g.arc(128, 82, 17, 0, TAU); g.fill();
    } else if (k === 2) {
      g.fillStyle = '#eaa25f'; g.beginPath(); g.moveTo(92, 78); g.lineTo(86, 32); g.lineTo(122, 62); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(164, 78); g.lineTo(170, 32); g.lineTo(134, 62); g.closePath(); g.fill();
      g.beginPath(); g.arc(128, 102, 48, 0, TAU); g.fill();
      g.fillStyle = '#fff5df'; g.beginPath(); g.ellipse(128, 118, 24, 18, 0, 0, TAU); g.fill();
      for (const s of [-1, 1]) {
        g.fillStyle = '#3f3430'; g.beginPath(); g.arc(128 + s * 18, 94, 5, 0, TAU); g.fill();
        g.strokeStyle = '#3f3430'; g.lineWidth = 3; for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(128 + s * 24, 112 + j * 5); g.lineTo(128 + s * 52, 108 + j * 10); g.stroke(); }
      }
      g.fillStyle = '#e37f8c'; g.beginPath(); g.moveTo(128, 110); g.lineTo(120, 118); g.lineTo(136, 118); g.closePath(); g.fill();
    } else if (k === 3) {
      g.fillStyle = '#f6cb58'; g.beginPath(); g.arc(92, 72, 30, 0, TAU); g.fill();
      g.strokeStyle = '#f0aa42'; g.lineWidth = 6;
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.beginPath(); g.moveTo(92 + Math.cos(a) * 39, 72 + Math.sin(a) * 39); g.lineTo(92 + Math.cos(a) * 54, 72 + Math.sin(a) * 54); g.stroke(); }
      g.fillStyle = '#a9d8ea'; g.beginPath(); g.ellipse(170, 74, 34, 20, 0, 0, TAU); g.fill();
      g.fillStyle = '#9acb78'; g.fillRect(30, 150, 196, 22);
      g.strokeStyle = '#6a9d5a'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 150); g.lineTo(128, 118); g.stroke();
      g.fillStyle = '#f08d95'; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.beginPath(); g.arc(128 + Math.cos(a) * 11, 112 + Math.sin(a) * 11, 7, 0, TAU); g.fill(); }
    } else if (k === 4) {
      g.fillStyle = '#f6e3bb'; g.fillRect(74, 96, 108, 70);
      g.fillStyle = '#de7a66'; g.beginPath(); g.moveTo(60, 100); g.lineTo(128, 48); g.lineTo(196, 100); g.closePath(); g.fill();
      g.fillStyle = '#8f654e'; g.fillRect(164, 54, 14, 36);
      g.fillStyle = '#a9744f'; g.fillRect(118, 122, 24, 44);
      g.fillStyle = '#9fd3e8'; g.fillRect(88, 116, 22, 22); g.fillRect(148, 116, 22, 22);
      g.fillStyle = '#f7cf5a'; g.beginPath(); g.arc(206, 50, 18, 0, TAU); g.fill();
    } else if (k === 5) {
      g.fillStyle = '#e9eef2'; g.beginPath(); g.ellipse(128, 86, 28, 48, 0, 0, TAU); g.fill();
      g.fillStyle = '#de7066'; g.beginPath(); g.moveTo(102, 58); g.quadraticCurveTo(128, 8, 154, 58); g.closePath(); g.fill();
      g.fillStyle = '#7fa9d3'; g.beginPath(); g.moveTo(102, 112); g.lineTo(72, 148); g.lineTo(106, 136); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(154, 112); g.lineTo(184, 148); g.lineTo(150, 136); g.closePath(); g.fill();
      g.fillStyle = '#f7c94f'; g.beginPath(); g.moveTo(112, 134); g.lineTo(128, 176); g.lineTo(144, 134); g.closePath(); g.fill();
      g.fillStyle = '#e87259'; g.beginPath(); g.arc(128, 86, 12, 0, TAU); g.fill();
      g.fillStyle = '#f5d56a'; for (const [sx, sy] of [[48, 44], [208, 78], [190, 156], [54, 142]]) { starPath(g, sx, sy, 10, 4); g.fill(); }
    } else if (k === 6) {
      g.fillStyle = '#78b4d8'; g.beginPath(); g.ellipse(120, 98, 56, 32, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(164, 98); g.lineTo(214, 66); g.lineTo(214, 130); g.closePath(); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(92, 88, 8, 0, TAU); g.fill();
      g.fillStyle = '#39434b'; g.beginPath(); g.arc(94, 89, 4, 0, TAU); g.fill();
      g.strokeStyle = '#9fd2ea'; g.lineWidth = 4; for (const [bx, by, r] of [[188, 44, 7], [204, 28, 5], [58, 58, 6]]) { g.beginPath(); g.arc(bx, by, r, 0, TAU); g.stroke(); }
      g.strokeStyle = '#78b4d8'; g.lineWidth = 5; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(30, 156 + i * 14); g.quadraticCurveTo(88, 142 + i * 14, 128, 156 + i * 14); g.quadraticCurveTo(172, 170 + i * 14, 226, 154 + i * 14); g.stroke(); }
    } else {
      g.fillStyle = '#f6cd58'; starPath(g, 128, 92, 52, 23); g.fill();
      g.fillStyle = '#f18fa0'; g.beginPath(); g.arc(62, 150, 10, 0, TAU); g.fill(); g.beginPath(); g.arc(100, 162, 8, 0, TAU); g.fill();
      g.fillStyle = '#a48bcf'; g.beginPath(); g.arc(196, 150, 12, 0, TAU); g.beginPath(); g.arc(210, 136, 8, 0, TAU); g.arc(196, 150, 12, 0, TAU); g.fill();
      g.strokeStyle = '#f0a04e'; g.lineWidth = 5; g.beginPath(); g.moveTo(180, 48); g.quadraticCurveTo(214, 34, 222, 62); g.stroke();
    }
    g.strokeStyle = '#d7c2a4'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  }));
}
function noteTex(seed, bg, accent) {
  return cached(`note-${seed}-${bg}-${accent}`, () => canvas(128, 150, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = accent; g.fillRect(0, 0, W, 26);
    g.strokeStyle = '#6f6157'; g.lineWidth = 4; g.lineCap = 'round';
    const r = rng(seed * 19 + 3);
    for (let y = 46; y < H - 18; y += 20) {
      const w = 50 + r() * 48; g.beginPath(); g.moveTo(16, y); g.lineTo(16 + w, y); g.stroke();
    }
    g.fillStyle = '#e77f73'; g.beginPath(); g.arc(W - 22, 30, 6, 0, TAU); g.fill();
  }));
}
const NOTE_STYLES = [
  ['#fff6e3', '#f3c360'], ['#fde7ea', '#e88e98'], ['#e6f3ee', '#7fb4a4'], ['#e9f1fb', '#7fa7d3'], ['#fff1cf', '#e99c58'], ['#f2ecfa', '#a48bcf'],
];
function paperTex(seed) {
  const [bg, accent] = NOTE_STYLES[((seed % NOTE_STYLES.length) + NOTE_STYLES.length) % NOTE_STYLES.length];
  return noteTex(seed, bg, accent);
}
function corkTex() {
  return cached('cork', () => canvas(512, 256, (g, W, H) => {
    g.fillStyle = '#c98f5c'; g.fillRect(0, 0, W, H);
    const r = rng(77);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 3 ? 'rgba(120,78,44,.12)' : 'rgba(255,224,178,.12)';
      g.beginPath(); g.ellipse(r() * W, r() * H, 2 + r() * 8, 1 + r() * 3, r() * PI, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(104,68,42,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  }));
}
function chalkboardTex() {
  return cached('chalk', () => canvas(1024, 512, (g, W, H) => {
    g.fillStyle = '#3d594d'; g.fillRect(0, 0, W, H);
    const r = rng(41);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(10,25,20,.05)';
      g.beginPath(); g.ellipse(r() * W, r() * H, 40 + r() * 110, 12 + r() * 40, r() * PI, 0, TAU); g.fill();
    }
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#fff4d8'; g.font = 'italic bold 62px Georgia, serif'; g.textAlign = 'left';
    g.fillText('Our Water Cycle', 64, 104);
    g.strokeStyle = '#fff4d8'; g.lineWidth = 5; g.beginPath(); g.moveTo(62, 124); g.lineTo(510, 124); g.stroke();
    g.font = '34px Georgia, serif'; g.fillStyle = '#ffe1a8'; g.fillText('Sun  →  Cloud  →  Rain', 66, 176);
    g.fillStyle = '#f7d06a'; g.beginPath(); g.arc(790, 118, 48, 0, TAU); g.fill();
    g.strokeStyle = '#f7d06a'; g.lineWidth = 7;
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10; g.beginPath(); g.moveTo(790 + Math.cos(a) * 62, 118 + Math.sin(a) * 62); g.lineTo(790 + Math.cos(a) * 84, 118 + Math.sin(a) * 84); g.stroke(); }
    g.fillStyle = '#e8f3f1';
    for (const [cx, cy, rr] of [[640, 190, 42], [690, 170, 52], [746, 190, 40], [694, 206, 46]]) { g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill(); }
    g.strokeStyle = '#9fd4e8'; g.lineWidth = 8;
    for (const [x0, y0] of [[640, 250], [688, 258], [736, 250], [780, 266]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - 14, y0 + 56); g.stroke(); }
    g.strokeStyle = '#b7e0d0'; g.lineWidth = 7;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(86, 280 + i * 34); g.quadraticCurveTo(190, 256 + i * 34, 280, 280 + i * 34); g.quadraticCurveTo(360, 304 + i * 34, 440, 280 + i * 34); g.stroke(); }
    g.strokeStyle = '#f7b18d'; g.lineWidth = 7; g.beginPath(); g.arc(135, 398, 34, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(118, 378); g.lineTo(112, 354); g.lineTo(132, 368); g.moveTo(152, 378); g.lineTo(160, 354); g.lineTo(138, 368); g.stroke();
    g.fillStyle = '#f7e0a0'; starPath(g, 320, 408, 30, 13); g.fill();
    g.fillStyle = '#f1a6b4'; g.beginPath(); g.arc(470, 404, 20, 0, TAU); g.fill(); g.beginPath(); g.arc(500, 414, 14, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,244,216,.16)'; g.fillRect(0, H - 18, W, 18);
  }));
}
function songBoardTex() {
  return cached('song', () => canvas(512, 320, (g, W, H) => {
    g.fillStyle = '#fff6e4'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e4d2b7'; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#5a4137'; g.font = 'italic bold 40px Georgia, serif'; g.textAlign = 'center';
    g.fillText('Do-Re-Mi Song Map', W / 2, 54);
    const notes = ['#e78d7a', '#f2b25b', '#f3d266', '#93c37c', '#78b1d8', '#a48bcf'];
    for (let row = 0; row < 3; row++) {
      const top = 92 + row * 70;
      g.strokeStyle = '#b9a58f'; g.lineWidth = 2;
      for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(36, top + l * 9); g.lineTo(W - 36, top + l * 9); g.stroke(); }
      for (let i = 0; i < 6; i++) {
        const x = 62 + i * 74, y = top + (i % 5) * 8 + ((row + i) % 2) * 6;
        g.fillStyle = notes[(i + row) % notes.length];
        g.beginPath(); g.ellipse(x, y, 13, 9, -.35, 0, TAU); g.fill();
        g.fillRect(x + 10, y - 38, 4, 38);
      }
    }
    g.fillStyle = '#e77f73'; for (const [x, y] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]]) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); }
  }));
}
function musicSheetTex() {
  return cached('sheet', () => canvas(256, 192, (g, W, H) => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#d8c9b2'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10);
    g.fillStyle = '#5a4137'; g.font = 'italic bold 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Twinkle', W / 2, 34);
    for (let row = 0; row < 3; row++) {
      const top = 58 + row * 42; g.strokeStyle = '#b8a692'; g.lineWidth = 1.5;
      for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(22, top + l * 6); g.lineTo(W - 22, top + l * 6); g.stroke(); }
      for (let i = 0; i < 5; i++) {
        const x = 48 + i * 40, y = top + (i % 4) * 6 + 4;
        g.fillStyle = '#5a4137'; g.beginPath(); g.ellipse(x, y, 6, 4.5, -.3, 0, TAU); g.fill(); g.fillRect(x + 4.5, y - 18, 2, 18);
      }
    }
  }));
}
function labelTex(text, bg) {
  return cached(`label-${text}-${bg}`, () => canvas(160, 96, (g, W, H) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill();
    g.strokeStyle = '#fff2d8'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#fff7e6'; g.font = 'bold 36px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, W / 2, H / 2 + 2);
  }));
}
function iconTex(kind, bg = '#f6e7c8') {
  return cached(`icon-${kind}-${bg}`, () => canvas(256, 256, (g, W, H) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 42); g.fill();
    g.strokeStyle = '#a16d4e'; g.lineWidth = 10; g.stroke();
    if (kind === 'ball') {
      g.fillStyle = '#e88f5a'; g.beginPath(); g.arc(128, 128, 72, 0, TAU); g.fill();
      g.strokeStyle = '#6b4638'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 72, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(56, 128); g.lineTo(200, 128); g.moveTo(128, 56); g.lineTo(128, 200); g.stroke();
      g.beginPath(); g.arc(66, 88, 60, .2, 1.4); g.stroke(); g.beginPath(); g.arc(190, 168, 60, PI + .2, PI + 1.4); g.stroke();
    } else if (kind === 'note') {
      g.fillStyle = '#7c6398';
      for (const [x, y] of [[88, 170], [164, 150]]) { g.beginPath(); g.ellipse(x, y, 25, 18, -.3, 0, TAU); g.fill(); g.fillRect(x + 19, y - 84, 9, 84); }
      g.beginPath(); g.moveTo(97, 86); g.lineTo(192, 66); g.lineTo(192, 94); g.lineTo(97, 114); g.closePath(); g.fill();
    } else if (kind === 'palette') {
      g.fillStyle = '#e6b67e'; g.beginPath(); g.ellipse(128, 132, 82, 62, -.1, 0, TAU); g.fill();
      g.fillStyle = bg; g.beginPath(); g.arc(172, 154, 21, 0, TAU); g.fill();
      for (const [x, y, c] of [[86, 112, '#e87068'], [122, 90, '#f4c655'], [158, 100, '#8bbf7d'], [86, 152, '#7fb0d8'], [116, 166, '#b498d6']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); }
    } else if (kind === 'cross') {
      g.fillStyle = '#fff6e6'; g.beginPath(); g.roundRect(56, 56, 144, 144, 30); g.fill();
      g.fillStyle = '#dc7369'; g.beginPath(); g.roundRect(110, 78, 36, 100, 8); g.fill(); g.beginPath(); g.roundRect(78, 110, 100, 36, 8); g.fill();
    } else if (kind === 'star') {
      g.fillStyle = '#f4c655'; starPath(g, 128, 132, 72, 32); g.fill(); g.strokeStyle = '#a16d4e'; g.lineWidth = 6; g.stroke();
    } else if (kind === 'arrow') {
      g.fillStyle = '#6f9a90'; g.beginPath(); g.moveTo(64, 138); g.lineTo(140, 138); g.lineTo(140, 106); g.lineTo(200, 148); g.lineTo(140, 190); g.lineTo(140, 158); g.lineTo(64, 158); g.closePath(); g.fill();
    }
  }));
}
function clockTex() {
  return cached('clock', () => canvas(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff7e4'; g.beginPath(); g.arc(128, 128, 106, 0, TAU); g.fill();
    g.strokeStyle = '#8d5d3f'; g.lineWidth = 16; g.stroke();
    g.strokeStyle = '#6a4a3a'; g.lineWidth = 5;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); g.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 68); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(170, 146); g.stroke();
    g.fillStyle = '#f2c15e'; g.beginPath(); g.arc(128, 128, 11, 0, TAU); g.fill();
  }));
}
function courtTex() {
  return cached('court', () => canvas(640, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = 'rgba(196,122,92,.24)'; g.fillRect(W / 2 - 132, H - 300, 264, 300);
    g.fillStyle = 'rgba(246,213,145,.14)'; g.beginPath(); g.arc(W / 2, H / 2, 104, 0, TAU); g.fill();
    const line = (draw, width = 9, alpha = .88) => {
      g.strokeStyle = `rgba(130,86,58,.18)`; g.lineWidth = width + 3; draw(); g.stroke();
      g.strokeStyle = `rgba(255,246,226,${alpha})`; g.lineWidth = width; draw(); g.stroke();
    };
    line(() => { g.beginPath(); g.roundRect(26, 26, W - 52, H - 52, 20); });
    line(() => { g.beginPath(); g.moveTo(26, H / 2); g.lineTo(W - 26, H / 2); });
    line(() => { g.beginPath(); g.arc(W / 2, H / 2, 98, 0, TAU); });
    line(() => { g.beginPath(); g.roundRect(W / 2 - 128, H - 300, 256, 277, 12); });
    line(() => { g.beginPath(); g.arc(W / 2, H - 300, 108, 0, TAU); });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const y = H - 260 + i * 58; line(() => { g.beginPath(); g.moveTo(W / 2 + s * 128, y); g.lineTo(W / 2 + s * 152, y); }, 7, .8);
    }
    line(() => { g.beginPath(); g.arc(W / 2, H - 64, 330, PI * 1.11, PI * 1.89); }, 9);
    line(() => { g.beginPath(); g.arc(W / 2, H - 128, 42, 0, TAU); }, 7, .8);
    g.save(); g.translate(W / 2, H / 2); g.fillStyle = 'rgba(255,245,224,.42)'; starPath(g, 0, 0, 42, 18); g.fill(); g.restore();
    const r = rng(9); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,246,226,.08)'; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 40, 3 + r() * 10, r() * PI, 0, TAU); g.fill(); }
  }));
}

// ---------------------------------------------------------------------------
// Shared builders for wall decor, signs, drawings, plants and props.
// ---------------------------------------------------------------------------
function mountSign(scene, edge, t, y, text, o = {}) {
  const p = edgePoint(edge, t, o.inset ?? .08);
  return sign(scene, text, p.x, y, p.z, edge.ry, {
    w: o.w ?? 1.8, h: o.h ?? .42, bg: o.bg ?? '#3f5a4e', ink: o.ink ?? '#4c3b32',
    paper: o.paper ?? '#fff3d6', post: false, cast: false,
  });
}
function portal(scene, edge, tCenter, width, text, o = {}) {
  const p = edgePoint(edge, tCenter, o.inset ?? 0);
  const r = rig(scene, p.x, p.z, edge.ry, 0);
  const w = Math.min(width, o.maxWidth ?? 5.4), half = w / 2;
  const postH = o.height ?? 2.56, color = o.color ?? C.oak;
  for (const s of [-1, 1]) {
    r.box(color, s * half, postH / 2, 0, .18, postH, .24, .045, false);
    r.box(C.oakDark, s * half, .17, 0, .28, .34, .34, .055, false);
    r.box(C.oakDark, s * half, postH - .03, 0, .26, .16, .32, .05, false);
    r.ball(C.brass, s * half, postH + .08, 0, .07, .07, .07, false);
  }
  r.box(C.oakDark, 0, postH + .06, 0, w + .26, .3, .3, .06, false);
  r.box(color, 0, postH + .26, 0, w + .44, .12, .38, .05, false);
  const n = Math.max(3, Math.round(w / .58));
  for (let i = 0; i < n; i++) {
    const lx = -half + (i + .5) * w / n;
    r.ball(o.accent ?? C.butter, lx, postH - .13, .14, w / n * .44, .14, .07, false);
  }
  const worldPoint = r.world(0, .17);
  sign(scene, text, worldPoint.x, postH + .07, worldPoint.z, edge.ry, {
    w: Math.min(o.signW ?? 2.2, w - .5), h: o.signH ?? .42,
    bg: o.bg ?? '#3f5a4e', ink: o.ink ?? '#4c3b32', paper: o.paper ?? '#fff3d6', post: false, cast: false,
  });
  return r;
}
function frameArt(r, tex, lx, ly, lz, w, h, frameColor = C.oakDark, tilt = 0) {
  r.box(frameColor, lx, ly, lz + .035, w + .14, h + .14, .07, .03, false);
  r.box(C.paper, lx, ly, lz + .075, w + .02, h + .02, .02, .015, false);
  return r.panel(tex, lx, ly, lz + .095, w, h, {rz: tilt, cast: false});
}
function pinPaper(r, tex, lx, ly, lz, w, h, tilt = 0, pinColor = C.red) {
  r.panel(tex, lx, ly, lz, w, h, {rz: tilt, cast: false});
  r.ball(pinColor, lx, ly + h / 2 - .04, lz + .02, .035, .035, .025, false);
}
function corkBoard(scene, edge, t, y, w, h, papers, o = {}) {
  const r = wallRig(scene, edge, t, o.inset ?? .06, 0);
  const frame = o.frame ?? C.oakDark;
  r.box(frame, 0, y, .045, w + .22, h + .22, .09, .045, false);
  r.box(C.cork, 0, y, .095, w, h, .035, .02, false);
  r.panel(corkTex(), 0, y, .118, w - .04, h - .04, {cast: false});
  for (const p of papers ?? []) pinPaper(r, p.tex, p.x, y + p.y, .14 + (p.z ?? 0), p.w, p.h, p.tilt ?? 0, p.pin ?? C.red);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) r.ball(C.brass, sx * (w / 2 - .06), y + sy * (h / 2 - .06), .14, .03, .03, .025, false);
  return r;
}
function artClothesline(r, x0, x1, y, kinds, o = {}) {
  const z = o.z ?? .1, sag = o.sag ?? .18, n = Math.max(2, kinds.length);
  const yAt = u => y - Math.sin(Math.max(0, Math.min(1, u)) * PI) * sag;
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs;
    const xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = yAt(u0), yb = yAt(u1);
    const len = Math.hypot(xb - xa, yb - ya);
    const m = r.box(0xa9866d, (xa + xb) / 2, (ya + yb) / 2, z, len, .018, .018, .008, false);
    m.rotation.z = Math.atan2(yb - ya, xb - xa);
  }
  kinds.forEach((kind, i) => {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, yy = yAt(u) - .24;
    pinPaper(r, drawingTex(kind), x, yy, z + .035, o.w ?? .42, o.h ?? .33, ((i % 3) - 1) * .05, i % 2 ? C.brass : C.red);
    r.box(C.oakDark, x, yy + (o.h ?? .33) / 2 + .02, z + .01, .06, .11, .04, .015, false);
  });
}
function trophyCup(r, lx, ly, lz, size = 1, metal = C.brass, ribbon = null) {
  r.rod(C.walnut, lx, ly + .05 * size, lz, .11 * size, .1 * size, .12 * size, false);
  r.rod(metal, lx, ly + .15 * size, lz, .035 * size, .18 * size, .06 * size, false);
  r.rod(metal, lx, ly + .36 * size, lz, .14 * size, .26 * size, .05 * size, false);
  r.ball(metal, lx, ly + .5 * size, lz, .13 * size, .06 * size, .13 * size, false);
  for (const s of [-1, 1]) r.torus(metal, lx + s * .15 * size, ly + .39 * size, lz, .075 * size, .022 * size, {rz: s * .25}, false);
  if (ribbon !== null) {
    r.box(ribbon, lx + .07 * size, ly + .24 * size, lz + .08 * size, .07 * size, .22 * size, .025 * size, .015, false);
    r.box(ribbon, lx + .16 * size, ly + .36 * size, lz + .08 * size, .16 * size, .06 * size, .02 * size, .012, false).rotation.z = .35;
  }
}
function pottedPlant(scene, x, z, size = 1, pot = C.coral) {
  rod(scene, pot, x, .3 * size, z, .3 * size, .52 * size, .22 * size);
  rod(scene, C.oakDark, x, .57 * size, z, .31 * size, .08 * size, .31 * size);
  const cols = [C.leafDark, C.leaf, 0x94bd78];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = (.14 + (i % 3) * .09) * size;
    ball(scene, cols[i % 3], x + Math.sin(a) * r, (0.85 + (i % 4) * .17) * size, z + Math.cos(a) * r * .7, .25 * size, .42 * size, .2 * size);
  }
  ball(scene, cols[1], x, 1.12 * size, z, .24 * size, .38 * size, .24 * size);
  shadow(scene, x, z, 1.25 * size, 1.0 * size, .027);
}
function roundRug(scene, x, z, rx, rz, colors, y = .013) {
  colors.forEach((color, i) => {
    const f = 1 - i * .17;
    const m = rod(scene, color, x, y + i * .012, z, 1, .018, 1, false);
    m.scale.set(rx * f, 1, rz * f);
  });
}
function wallClock(r, lx, ly, lz, size = .62) {
  r.torus(C.oakDark, lx, ly, lz, size / 2 + .025, .04, null, false);
  r.panel(clockTex(), lx, ly, lz, size, size, {cast: false});
}
function bunting(r, x0, x1, y, colors = [C.mint, C.coral, C.butter, C.plum, C.sky], o = {}) {
  const z = o.z ?? .12, sag = o.sag ?? .28, n = o.count ?? Math.max(4, Math.round(Math.abs(x1 - x0) / .46));
  const yAt = u => y - Math.sin(Math.max(0, Math.min(1, u)) * PI) * sag;
  for (let i = 0; i < 14; i++) {
    const u0 = i / 14, u1 = (i + 1) / 14, xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = yAt(u0), yb = yAt(u1);
    const seg = r.box(0xb09078, (xa + xb) / 2, (ya + yb) / 2, z, Math.hypot(xb - xa, yb - ya), .018, .018, .008, false);
    seg.rotation.z = Math.atan2(yb - ya, xb - xa);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, yy = yAt(u) - .17;
    const flag = r.ball(colors[i % colors.length], x, yy, z + .01, .13, .19, .035, false);
    flag.rotation.z = ((i % 3) - 1) * .06;
  }
}
function edgeAt(edges, ax, az) {
  const edge = edges.find(e => Math.abs(e.a.x - ax) < .06 && Math.abs(e.a.z - az) < .06);
  if (!edge) throw new Error(`Missing walkable edge at (${ax}, ${az})`);
  return edge;
}
function cutFor(edge, doors, id) {
  return edgeCutData(edge, doors).cuts.find(c => c.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// SCHOOL HALLWAY
// ---------------------------------------------------------------------------
function buildSchool(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.11, 0.61);   // low north-west wall: front doors + hall board
  const e3 = edgeAt(edges, -5.13, -8.71);   // tall north wall behind trophy cabinet
  const e6 = edgeAt(edges, 3.13, -0.76);    // locker notch (low trim, lockers sit outside it)
  const e10 = edgeAt(edges, 12.37, -0.34);  // east edge to east-hall

  // Three clearly different exits from the real trigger gaps.
  const frontDoor = cutFor(e0, doors, 'front-doors');
  if (frontDoor) portal(scene, e0, frontDoor.center, frontDoor.width - .28, 'FRONT DOORS', {
    bg: '#b0604a', accent: C.butter, signW: 2.5, height: 2.58,
  });
  if (doors.some(d => d.id === 'classroom-door')) {
    // The classroom gap wraps the top corner (edges 1-3); bridge it with a
    // dedicated portal along the chord between the real gap ends.
    const chord = {a: {x: -8.49, z: -7.46}, ux: .996, uz: -.093, nx: .093, nz: .996, ry: Math.atan2(.093, .996)};
    portal(scene, chord, 2.34, 4.68, 'CLASSROOM', {
      bg: '#7c6aa8', accent: C.pink, signW: 2.7, height: 2.58,
    });
  }
  const eastDoor = cutFor(e10, doors, 'east-hall');
  if (eastDoor) portal(scene, e10, eastDoor.center, eastDoor.width - .2, 'EAST HALL', {
    bg: '#4f7f86', accent: C.butter, signW: 2.3, height: 2.55,
  });

  // Hero landmark: recessed oak trophy cabinet with brass cups.
  const cabinet = props.get('cabinet');
  if (cabinet) {
    const fit = edgeFit(cabinet.fb, e3);
    const width = 3.72, depth = 1.68;
    const tCenter = Math.max(fit.tMin + width / 2 + .25, Math.min(fit.tMax - width / 2 - .25, 1.98 + width / 2));
    const r = wallRig(scene, e3, tCenter, .06, 0);
    const base = r.world(0, depth / 2);
    shadow(scene, base.x, base.z, width + .55, depth + .5, .027);
    r.box(C.oakDark, 0, .16, depth / 2, width + .12, .3, depth + .06, .06);
    r.box(C.oak, -width / 2 + .09, 1.62, depth / 2, .18, 2.58, depth, .05);
    r.box(C.oak, width / 2 - .09, 1.62, depth / 2, .18, 2.58, depth, .05);
    r.box(C.oak, 0, 2.93, depth / 2, width, .18, depth + .04, .05);
    r.box(C.oakDark, 0, 3.075, depth / 2 + .04, width + .26, .15, depth + .2, .055);
    r.box(C.oakLight, 0, 3.17, depth / 2 + .04, width + .12, .07, depth + .1, .035);
    r.box(0x6f4531, 0, 1.75, .17, width - .34, 2.24, .06, .025);
    for (const y of [1.02, 1.68, 2.32]) {
      r.box(C.oakLight, 0, y, depth / 2 + .02, width - .34, .075, depth - .28, .03);
      r.box(0x9b6a4c, 0, y - .06, depth - .16, width - .32, .045, .06, .02);
    }
    for (const s of [-1, 1]) {
      r.box(C.oakLight, s * width / 4, .67, depth - .04, width / 2 - .28, .5, .12, .045);
      r.box(C.oak, s * width / 4, .67, depth + .025, width / 2 - .42, .34, .04, .025);
      r.ball(C.brass, s * width / 4, .67, depth + .075, .08, .08, .05, false);
    }
    const rows = [
      {y: 1.06, items: [[-1.38, .86, C.brass, null], [-.68, 1.02, C.silver, null], [.02, .78, C.brass, C.red], [.72, .95, C.brass, null], [1.36, .82, C.silver, null]]},
      {y: 1.72, items: [[-1.34, 1.0, C.brass, null], [-.64, .82, C.silver, null], [.04, 1.08, C.brass, C.plum], [.74, .88, C.brass, null], [1.36, .96, C.brass, null]]},
      {y: 2.36, items: [[-1.24, .92, C.silver, null], [-.55, 1.02, C.brass, null], [.28, .82, C.brass, null], [1.12, .9, C.brass, null]]},
    ];
    for (const row of rows) for (const [lx, size, metal, ribbon] of row.items) trophyCup(r, lx, row.y, depth * .56, size, metal, ribbon);
    frameArt(r, drawingTex(3), 1.3, 2.62, depth * .55, .5, .38, C.walnut, -.06);
    r.torus(C.coral, .72, 2.56, depth * .56 + .02, .12, .035, {rz: .2}, false);
    r.box(C.coral, .72, 2.38, depth * .56 + .03, .06, .23, .025, .012, false).rotation.z = .2;
    r.box(C.butter, .72, 2.38, depth * .56 + .035, .08, .06, .03, .012, false).rotation.z = .2;
    r.box(C.brass, 0, 1.24, depth - .12, .86, .1, .035, .025, false);
    r.box(C.brassDark, 0, .95, depth - .11, width - .34, .05, .05, .02, false);
  }

  // North wall dressing around the cabinet.
  const winP = edgePoint(e3, 6.85, .06);
  windowArt(scene, winP.x, 1.98, winP.z, e3.ry, 1.58, 1.18, 0xe8bb79, 0xb7e5f6);
  const boardP = edgePoint(e3, 8.63, .09);
  board(scene, 'Star Students', boardP.x, 2.0, boardP.z, e3.ry, 1.0, .86, 0x7fb4b8);
  wallClock(wallRig(scene, e3, 8.63, .09, 0), 0, 2.88, 0, .5);

  // Hall notes bulletin board on the low north-west wall.
  const postR = wallRig(scene, e0, 13.0, .12, 0);
  for (const s of [-1, 1]) {
    postR.box(C.oakDark, s * 1.26, 1.28, -.015, .13, 2.56, .16, .04, false);
    postR.box(C.oakDark, s * 1.26, .12, .04, .24, .24, .3, .05, false);
    postR.ball(C.brass, s * 1.26, 2.62, 0, .08, .08, .08, false);
  }
  corkBoard(scene, e0, 13.0, 1.86, 2.78, 1.36, [
    {tex: paperTex(0), x: -1.0, y: .24, w: .48, h: .58, tilt: -.05, pin: C.red},
    {tex: drawingTex(0), x: -.38, y: .12, w: .62, h: .46, tilt: .04, pin: C.brass},
    {tex: paperTex(2), x: .28, y: .26, w: .46, h: .54, tilt: -.03, pin: C.plum},
    {tex: drawingTex(4), x: .94, y: .12, w: .6, h: .46, tilt: .05, pin: C.red},
    {tex: paperTex(4), x: -.42, y: -.42, w: .5, h: .44, tilt: .02, pin: C.leaf},
    {tex: drawingTex(7), x: .62, y: -.36, w: .54, h: .42, tilt: -.04, pin: C.brass},
  ], {inset: .12});
  mountSign(scene, e0, 13.0, 2.78, 'HALL NOTES', {w: 1.5, h: .38, bg: '#4f7f86', inset: .16});

  // Pastel locker bank on the real notch footprint, just outside the low trim.
  const lockers = props.get('block-lockers');
  if (lockers) {
    const p = edgePoint(e6, 1.68, -1.0);
    const r = rig(scene, p.x, p.z, e6.ry, 0);
    const front = r.world(0, .86);
    shadow(scene, front.x, front.z, 4.05, 1.35, .027);
    const width = 3.74, depth = 1.72;
    r.box(0x7d6a63, 0, .16, 0, width, .22, depth - .06, .05);
    r.box(0x8a9da6, 0, 1.34, -.02, width, 2.18, depth - .12, .09);
    r.box(C.oakDark, 0, 2.47, 0, width + .08, .16, depth + .04, .055);
    const doorCols = [0x9fc3d9, 0x9fd0b8, 0xafbbe4, 0xf0d6a8, 0xe7b1a0, 0x9fc3d9];
    const n = 6, colW = width / n;
    for (let i = 0; i < n; i++) {
      const lx = -width / 2 + colW * (i + .5), col = doorCols[i % doorCols.length];
      r.box(col, lx, 1.4, depth / 2 - .01, colW - .07, 1.86, .11, .07);
      r.box(0xbfd7d9, lx, 2.24, depth / 2 + .056, colW - .13, .3, .03, .04);
      for (let k = 0; k < 3; k++) r.box(0x5d6a70, lx, 2.18 + k * .07, depth / 2 + .055, colW * .46, .022, .025, .01, false);
      r.ball(C.brass, lx + colW * .18, 1.4, depth / 2 + .08, .055, .075, .045, false);
      r.rod(C.brass, lx + colW * .18, 1.33, depth / 2 + .095, .025, .11, .025, false, {rx: PI / 2});
      r.box(C.cream, lx, 1.82, depth / 2 + .062, .2, .12, .02, .02, false);
      for (const s of [-1, 1]) r.box(0x5d6a70, lx + s * colW * .35, .11, depth * .28, .08, .2, .8, .03);
    }
    r.panel(paperTex(1), -colW * .02, 1.64, depth / 2 + .075, .26, .3, {rz: -.08, cast: false});
    r.ball(C.red, -colW * .02, 1.78, depth / 2 + .095, .04, .035, .025, false);
  }

  // Megaphone cart hugging the south edge by the real look point.
  const mega = at(450, 750);
  const cart = rig(scene, mega.x, 3.95, 0, 0);
  shadow(scene, mega.x, 3.95, 1.5, .8, .027);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    cart.rod(C.dark, s * .46, .12, t * .19, .11, .07, .11, false, {rz: PI / 2});
    cart.rod(C.metal, s * .46, .24, t * .19, .035, .24, .035, false);
  }
  cart.box(C.oak, 0, .68, 0, 1.05, .6, .48, .07);
  cart.box(C.oakLight, 0, 1.0, 0, 1.14, .08, .56, .05);
  cart.box(C.oakDark, 0, .47, 0, .9, .08, .42, .035);
  cart.box(C.brass, 0, .68, .25, .5, .08, .025, .02, false);
  for (const s of [-1, 1]) cart.rod(C.metal, .56, .92, s * .15, .03, .38, .03, false, {rz: -.55});
  cart.rod(C.wood, .7, 1.06, 0, .035, .38, .035, false, {rx: PI / 2});
  cart.box(C.coral, -.16, 1.12, 0, .34, .2, .24, .06);
  cart.box(C.cream, -.16, 1.1, .13, .22, .12, .03, .03, false);
  cart.rod(C.coral, .1, 1.2, 0, .25, .56, .075, true, {rz: -PI / 2});
  cart.torus(C.cream, .39, 1.2, 0, .245, .028, {ry: PI / 2}, false);
  cart.ball(C.dark, .39, 1.2, 0, .18, .18, .06);
  cart.rod(C.cream, -.02, 1.06, 0, .04, .18, .05, false);
  cart.box(C.ink, -.17, 1.24, 0, .12, .05, .12, .025, false);
  cart.box(C.teal, .28, 1.08, -.05, .3, .08, .26, .03);
  cart.box(C.butter, .28, 1.15, -.03, .26, .07, .22, .03);

  // Plant by the front-door trim and a runner rug in the lower hall.
  const plantP = edgePoint(e0, 7.65, .62);
  pottedPlant(scene, plantP.x, plantP.z, .82, C.teal);
  rug(scene, -11.1, 1.85, 4.7, 1.4, 0x8fb9b5, 0xffefd0, 0xefc9c0);
  return [];
}

// ---------------------------------------------------------------------------
// MS. MAPLE'S CLASSROOM
// ---------------------------------------------------------------------------
function buildClassroom(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.63, -2.16);
  const e1 = edgeAt(edges, -7.47, -7.55);
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) mountSign(scene, e0, doorCut.center, 2.54, 'ROOM 2', {w: 1.55, h: .44, bg: '#b0745a', inset: .1});

  // Chalkboard on the left wall at the real art-wall look point.
  const boardR = wallRig(scene, e0, 9.4, .05, 0);
  const bw = 4.25, bh = 1.55, by = 1.73;
  boardR.box(C.oakDark, 0, by, .045, bw + .2, bh + .2, .09, .045, false);
  boardR.box(C.oak, 0, by, .1, bw, bh, .05, .025, false);
  boardR.panel(chalkboardTex(), 0, by, .132, bw - .12, bh - .12, {cast: false});
  boardR.box(C.oakDark, 0, by - bh / 2 - .11, .15, bw + .26, .09, .24, .035, false);
  boardR.box(0xfff1d4, -.8, by - bh / 2 - .05, .16, .26, .035, .045, .015, false);
  boardR.box(C.pink, .9, by - bh / 2 - .05, .16, .2, .035, .045, .015, false);
  boardR.box(C.slate, .3, by - bh / 2 - .02, .18, .24, .07, .11, .03, false);
  artClothesline(boardR, -2.05, 2.05, 3.08, [0, 2, 5, 4, 1], {z: .12, sag: .08, w: .42, h: .32});

  // Reading-corner chart and clothesline on the right wall.
  const cardR = wallRig(scene, e1, 8.5, .06, 0);
  const cardP = cardR.world(0, .1);
  board(scene, 'Star Readers', cardP.x, 2.03, cardP.z, e1.ry, 1.78, 1.05, 0x7f9fba);
  artClothesline(cardR, -2.8, 2.8, 3.12, [6, 3, 1, 7, 5], {z: .12, sag: .07, w: .4, h: .3});

  // Cubbies against the top corner, inset from the real footprint.
  const cub = props.get('cubbies');
  if (cub) {
    const w = Math.min(5.2, cub.fb.w - .3), depth = 1.12, h = 1.42;
    const x = cub.fb.cx, z = cub.fb.maxZ - depth / 2 - .04;
    const r = rig(scene, x, z, 0, 0);
    shadow(scene, x, z, w + .7, depth + .5, .027);
    r.box(C.oak, 0, h / 2, 0, w, h, depth, .07);
    r.box(C.oakDark, 0, h - .03, 0, w + .2, .13, depth + .14, .055);
    r.box(0xf1d3a6, 0, h + .08, 0, w + .06, .07, depth + .06, .04, false);
    // cubby compartments
    const cols = 6, rows = 2, innerW = w - .22, innerH = h - .3, cellW = innerW / cols, cellH = innerH / rows;
    const frontZ = depth / 2 + .01;
    for (let c = 0; c <= cols; c++) r.box(C.oakDark, -innerW / 2 + c * cellW, h / 2 - .02, .1, .075, innerH + .02, depth - .18, .025, false);
    for (let rw = 0; rw <= rows; rw++) r.box(C.oakDark, 0, .2 + rw * cellH, .1, innerW, .07, depth - .18, .025, false);
    const binCols = [C.sky, C.coral, C.butter, C.mint, C.lavender, C.pink];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const cx = -innerW / 2 + (col + .5) * cellW, cy = .2 + (row + .5) * cellH, idx = row * cols + col;
      const kind = idx % 5;
      if (kind === 0 || kind === 3) {
        r.box(binCols[(idx + 1) % 6], cx - .06, cy - .09, .3, cellW * .52, cellH * .56, depth * .48, .05, false);
        r.box(C.paper, cx + .16, cy - .03, .34, cellW * .32, cellH * .44, depth * .36, .035, false);
      } else if (kind === 1) {
        for (let b = 0; b < 3; b++) r.box(binCols[(idx + b) % 6], cx - .12 + b * .08, cy - .14 + b * .03, .38, cellW * .56, .08, depth * .34, .025, false);
      } else if (kind === 2) {
        r.rod(C.butter, cx - .18, cy - .02, .36, .09, cellH * .62, .09, false);
        r.rod(C.coral, cx + .1, cy - .05, .36, .085, cellH * .5, .085, false);
      } else if (kind === 4) {
        r.box(C.teal, cx, cy - .08, .34, cellW * .62, cellH * .5, depth * .46, .07, false);
        r.box(C.cream, cx, cy + .1, .34, cellW * .46, .09, depth * .32, .025, false);
      }
      r.box(C.cream, cx, h - .2, frontZ, cellW * .46, .09, .025, .02, false);
    }
    // hanging blue coat and a pair of little boots on the right side
    r.ball(C.blue, w / 2 - .02, 1.02, depth * .48, .24, .46, .12, false);
    r.ball(C.sky, w / 2 - .02, 1.25, depth * .48, .2, .26, .11, false);
    r.rod(C.brass, w / 2 - .02, 1.42, depth * .48, .04, .12, .04, false);
  }

  // Low bookshelf under the window on the right wall (inside the wall face).
  const shelf = props.get('bookshelf');
  if (shelf) {
    const tShelf = (shelf.fb.cx - e1.a.x) * e1.ux + (shelf.fb.cz - e1.a.z) * e1.uz;
    const sw = 2.85, sd = .5, sh = 1.14;
    const r = wallRig(scene, e1, tShelf, .1, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .5, sd + .6, .027);
    r.box(C.oak, 0, sh / 2, sd * .35, sw, sh, sd, .055);
    r.box(C.oakDark, 0, sh + .02, sd * .35, sw + .16, .11, sd + .12, .045);
    r.box(0x6d4a38, 0, sh / 2, .13, sw - .18, sh - .2, .05, .02, false);
    for (const y of [.32, .72]) r.box(C.oakLight, 0, y, sd * .55, sw - .18, .055, sd - .1, .025, false);
    const cols = [C.coral, C.butter, C.sky, C.mint, C.lavender, C.pink, C.cream, 0xe6a56f];
    for (let row = 0; row < 2; row++) {
      const baseY = row === 0 ? .35 : .75, count = 10;
      for (let b = 0; b < count; b++) {
        const bx = -sw / 2 + .22 + b * (sw - .44) / (count - 1);
        const bh = .22 + ((b + row) % 3) * .05;
        r.box(cols[(b + row * 3) % cols.length], bx, baseY + bh / 2, sd * .66, (sw - .46) / count * .72, bh, .3, .025, false);
      }
    }
    // a tiny plant and leaning book on top
    r.rod(C.coral, sw / 2 - .28, sh + .19, sd * .42, .12, .17, .09, false);
    r.ball(C.leaf, sw / 2 - .28, sh + .36, sd * .42, .18, .16, .16, false);
    // window right above the low shelf
    const winP = edgePoint(e1, tShelf, .07);
    windowArt(scene, winP.x, 2.15, winP.z, e1.ry, 2.55, 1.22, 0xe8bb79, 0xb7e5f6);
  }

  // Squashy beanbags tucked against the wall inside their footprints.
  const bean = (fb, color, dark, zShift = 0) => {
    if (!fb) return;
    const x = fb.cx, z = (fb.minZ + fb.maxZ) / 2 + zShift;
    shadow(scene, x, z, Math.min(2.5, fb.w * .95), Math.min(1.2, fb.d * .95), .027);
    ball(scene, dark, x, .22, z, Math.min(1.28, fb.w * .43), .32, Math.min(.72, fb.d * .62));
    for (const [ox, oz, w, h, d] of [[-.5, .04, .58, .46, .52], [.5, .02, .58, .44, .52], [0, -.22, .7, .6, .5], [0, .1, .7, .25, .5]]) {
      ball(scene, color, x + ox * Math.min(1, fb.w / 2.5), .38, z + oz * Math.min(1, fb.d / 1.1), w, h, d);
    }
    ball(scene, 0xfff1d4, x + .1, .58, z + .02, .3, .08, .24, false);
    ball(scene, dark, x, .65, z - .13, .11, .05, .11, false);
  };
  bean(props.get('beanbag-green')?.fb, 0x90bf80, 0x6fa165, -.04);
  bean(props.get('beanbag-pink')?.fb, 0xeda4b0, 0xd48292, .03);

  // Braided reading rug and picture-book stack between the beanbags.
  roundRug(scene, -3.35, -5.0, 1.72, 1.48, [0xcbb2dc, 0xffe8bd, 0xf3bfc8, 0xfbeed0, 0x9ecac5, 0xf7dcc0]);
  for (let i = 0; i < 4; i++) soft(scene, [C.coral, C.sky, C.butter, C.mint][i], -3.82 + i * .04, .092 + i * .055, -4.62 + i * .03, .64, .055, .46, .025, .16 + i * .12, false);
  ball(scene, C.butter, -2.86, .13, -4.44, .16, .12, .16);

  // Five student desks with books, pencils and tucked chairs.
  const deskIds = ['desk-rear-left', 'desk-center-left', 'desk-rear-center', 'desk-right-center', 'desk-front-center'];
  const chairCols = [C.mint, C.coral, C.butter, C.lavender, C.teal];
  const bookCols = [0x7fa9c4, 0xe58d7c, 0x8fbf88, 0xd9a65b, 0xa58dc9];
  deskIds.forEach((id, i) => {
    const info = props.get(id); if (!info) return;
    const {fb} = info, w = fb.w, d = fb.d;
    const r = rig(scene, fb.cx, fb.cz, 0, 0);
    shadow(scene, fb.cx, fb.cz, w * 1.02, d * .98, .025);
    const deskZ = -d * .16, topW = w * .82, topD = Math.min(.78, d * .45), topY = .8;
    // metal legs + wooden top + book box
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.rod(0x8195a1, sx * topW * .38, .39, deskZ + sz * topD * .36, .04, .76, .05);
    r.box(C.oakLight, 0, topY, deskZ, topW, .1, topD, .055);
    r.box(C.oak, 0, topY - .16, deskZ, topW * .8, .24, topD * .72, .045);
    r.box(0x6e8e98, 0, topY - .16, deskZ + topD * .36, topW * .68, .18, .04, .025, false);
    r.box(C.brass, 0, topY - .16, deskZ + topD * .38, .16, .04, .035, .02, false);
    // chair tucked on the south side, facing the desk
    const cz = d * .21;
    r.box(chairCols[i % chairCols.length], 0, .46, cz, w * .34, .09, .58, .07);
    r.box(chairCols[i % chairCols.length], 0, .84, cz + .26, w * .34, .58, .09, .06).rotation.x = -.08;
    for (const sx of [-1, 1]) {
      r.rod(0x8195a1, sx * w * .14, .22, cz + .21, .032, .44, .04);
      r.rod(0x8195a1, sx * w * .14, .22, cz - .21, .032, .44, .04);
      r.rod(0x8195a1, sx * w * .14, .68, cz + .26, .028, .5, .032);
    }
    // desk clutter: notebook, book, pencil, and a tiny pot on two desks
    const paperX = ((i % 2) ? .16 : -.12), rot = ((i % 3) - 1) * .08;
    r.box(C.paper, paperX, topY + .062, deskZ - .02, .46, .022, .34, .02, false).rotation.y = rot;
    r.box(bookCols[i % bookCols.length], paperX + .04, topY + .105, deskZ - .04, .34, .05, .24, .022, false).rotation.y = rot + .12;
    r.box(0xfff0d4, paperX + .04, topY + .135, deskZ - .04, .3, .012, .2, .012, false).rotation.y = rot + .12;
    r.rod(C.butter, -topW * .27, topY + .075, deskZ + .1, .018, .28, .018, false, {rx: PI / 2, rz: .3});
    r.ball(C.pink, -topW * .27 - .05, topY + .075, deskZ + .21, .04, .04, .04, false);
    if (i === 1 || i === 3) {
      r.rod(C.teal, topW * .32, topY + .13, deskZ - .16, .06, .14, .05, false);
      r.ball(C.leaf, topW * .32, topY + .26, deskZ - .16, .11, .13, .11, false);
    }
    if (i === 0) {
      r.box(C.cream, .15, topY + .02, deskZ - topD * .18, .36, .025, .14, .015, false);
      r.panel(paperTex(1), .15, topY + .04, deskZ - topD * .18, .3, .11, {rx: -PI / 2, cast: false});
    }
  });

  // Teacher's desk with drawers, apple, books, mug and a chair behind.
  const teacher = props.get('teacher-desk');
  if (teacher) {
    const {fb} = teacher, w = Math.min(2.85, fb.w - .34), d = Math.min(.9, fb.d * .55);
    const r = rig(scene, fb.cx, fb.cz, 0, 0);
    shadow(scene, fb.cx, fb.cz, w + .6, fb.d * .95, .026);
    const topZ = .22, topY = .93;
    // pedestals and kneehole
    for (const s of [-1, 1]) {
      r.box(C.oak, s * (w / 2 - .38), .55, topZ, .76, .66, d, .055);
      for (let j = 0; j < 2; j++) {
        r.box(C.oakLight, s * (w / 2 - .38), .42 + j * .29, topZ + d / 2 + .02, .62, .23, .045, .03, false);
        r.ball(C.brass, s * (w / 2 - .38), .42 + j * .29, topZ + d / 2 + .06, .06, .06, .04, false);
      }
      r.box(C.oakDark, s * (w / 2 - .38), .12, topZ, .68, .22, d - .06, .04);
    }
    r.box(C.oak, 0, .8, topZ, w - 1.2, .18, d - .08, .04);
    r.box(C.oakLight, 0, topY, topZ, w, .12, d + .08, .06);
    r.box(C.oakLight, 0, topY - .08, topZ - d / 2, w * .9, .1, .08, .04, false);
    // chair behind the desk (north side)
    r.box(C.teal, 0, .5, -.4, .74, .1, .62, .08);
    r.box(C.teal, 0, .96, -.69, .74, .68, .11, .07);
    for (const sx of [-1, 1]) {
      r.rod(C.oakDark, sx * .28, .24, -.4 + .22, .04, .48, .05);
      r.rod(C.oakDark, sx * .28, .24, -.4 - .22, .04, .48, .05);
      r.rod(C.oakDark, sx * .28, .7, -.69, .035, .66, .04);
    }
    // clutter on top
    r.rod(C.mint, -.82, topY + .16, topZ + .04, .11, .2, .085, false);
    r.ball(C.leaf, -.82, topY + .34, topZ + .04, .17, .18, .17, false);
    for (let b = 0; b < 3; b++) r.box([C.coral, C.butter, C.sky][b], .42 + b * .03, topY + .08 + b * .055, topZ - .08, .58, .055, .44, .025, false).rotation.y = -.08 + b * .09;
    r.rod(C.sky, .86, topY + .16, topZ + .08, .1, .22, .085, false);
    for (let p = 0; p < 3; p++) r.rod([C.butter, C.coral, C.plum][p], .84 + p * .05, topY + .38, topZ + .08, .02, .24, .018, false, {rz: (p - 1) * .16});
    // apple with leaf and stem
    r.ball(C.red, -.34, topY + .14, topZ + .18, .13, .12, .13);
    r.rod(C.walnut, -.34, topY + .27, topZ + .18, .015, .09, .015, false);
    r.ball(C.leafDark, -.27, topY + .3, topZ + .18, .07, .025, .045, false);
    // name plate
    r.box(C.brass, -.24, topY + .07, topZ + d / 2 - .1, .52, .08, .04, .02, false).rotation.x = -.25;
    r.box(C.cream, -.24, topY + .11, topZ + d / 2 - .1, .46, .035, .015, .012, false).rotation.x = -.25;
  }

  // A small plant in the far right corner, well clear of the door and desks.
  const plantP = edgePoint(e1, 14.0, .55);
  pottedPlant(scene, plantP.x, plantP.z, .72, C.coral);
  return [];
}

// ---------------------------------------------------------------------------
// EAST HALL
// ---------------------------------------------------------------------------
function edgeFit(fb, edge) {
  let tMin = Infinity, tMax = -Infinity, dMin = Infinity, dMax = -Infinity;
  for (const poly of fb.polygons) for (const p of poly) {
    const dx = p.x - edge.a.x, dz = p.z - edge.a.z;
    const t = dx * edge.ux + dz * edge.uz, d = dx * edge.nx + dz * edge.nz;
    if (t < tMin) tMin = t; if (t > tMax) tMax = t;
    if (d < dMin) dMin = d; if (d > dMax) dMax = d;
  }
  return {tMin, tMax, dMin, dMax, tC: (tMin + tMax) / 2, dC: (dMin + dMax) / 2, tW: tMax - tMin, dW: dMax - dMin};
}
function buildEastHall(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.92, -0.45);   // west exit to school
  const e1 = edgeAt(edges, -20.66, -1.79);   // gym double doors
  const e2 = edgeAt(edges, -15.39, -4.89);   // north wall with music door
  const e3 = edgeAt(edges, -6.66, -10.05);   // back corner wall
  const e4 = edgeAt(edges, -2.24, -7.45);    // north wall with art-room door
  const e6 = edgeAt(edges, 7.24, -1.95);     // locker bank notch
  const e7 = edgeAt(edges, 13.16, -5.45);    // right wall with basement door

  // -- Exit portals and door lintel signs. --
  const westCut = cutFor(e0, doors, 'west');
  if (westCut) portal(scene, e0, westCut.center, westCut.width - .18, 'SCHOOL', {bg: '#4f7f86', accent: C.butter, signW: 1.8, height: 2.5});
  const gymCut = cutFor(e1, doors, 'gym-doors');
  if (gymCut) portal(scene, e1, gymCut.center, gymCut.width - .22, 'GYM', {bg: '#b5644f', accent: C.butter, signW: 1.65, height: 2.56});
  const baseCut = cutFor(e7, doors, 'school-basement');
  if (baseCut) portal(scene, e7, baseCut.center, baseCut.width - .16, 'BASEMENT', {bg: '#5a666c', accent: C.rose, signW: 2.0, height: 2.45});
  const musicCut = cutFor(e2, doors, 'music-door');
  if (musicCut) mountSign(scene, e2, musicCut.center, 2.88, 'MUSIC', {w: 1.7, h: .44, bg: '#7c6398', inset: .1});
  const artCut = cutFor(e4, doors, 'art-door');
  if (artCut) mountSign(scene, e4, artCut.center, 2.88, 'ART ROOM', {w: 1.9, h: .44, bg: '#c97759', inset: .1});

  // Music-note icon plaque beside the music door, palette beside the art door.
  const noteIcon = wallRig(scene, e2, 3.04, .07, 0);
  noteIcon.panel(iconTex('note'), 0, 2.87, .1, .44, .44, {cast: false});
  const palIcon = wallRig(scene, e4, 3.82, .07, 0);
  palIcon.panel(iconTex('palette'), 0, 2.82, .1, .44, .44, {cast: false});

  // -- Gallery cork board between the west and gym exits (on the music wall). --
  corkBoard(scene, e2, 1.72, 1.86, 2.7, 1.3, [
    {tex: drawingTex(0), x: -1.0, y: .2, w: .62, h: .46, tilt: -.04, pin: C.red},
    {tex: paperTex(2), x: -.3, y: .26, w: .44, h: .52, tilt: .03, pin: C.brass},
    {tex: drawingTex(4), x: .44, y: .16, w: .58, h: .44, tilt: -.02, pin: C.leaf},
    {tex: paperTex(1), x: .98, y: .2, w: .4, h: .48, tilt: .05, pin: C.plum},
    {tex: drawingTex(6), x: -.44, y: -.4, w: .55, h: .42, tilt: -.03, pin: C.sky},
    {tex: paperTex(4), x: .55, y: -.38, w: .42, h: .46, tilt: .04, pin: C.red},
  ], {inset: .07});

  // Wall span right of the music door: Star of the Week chart.
  const starP = edgePoint(e2, 9.03, .09);
  board(scene, 'Star of the Week', starP.x, 2.0, starP.z, e2.ry, 1.5, .98, 0xd9a25e);

  // Back corner wall: student art line, coat hooks and a porcelain fountain.
  const cornerR = wallRig(scene, e3, 2.3, .07, 0);
  artClothesline(cornerR, -1.95, 1.95, 2.62, [5, 1, 3, 7], {z: .1, sag: .17, w: .58, h: .44});
  cornerR.box(C.oak, 0, 1.55, .08, 2.6, .13, .12, .04, false);
  for (let i = 0; i < 5; i++) {
    const hx = -1.05 + i * .52;
    cornerR.rod(C.brass, hx, 1.62, .16, .035, .14, .035, false, {rx: PI / 2});
    cornerR.ball(C.brass, hx, 1.69, .23, .05, .05, .05, false);
  }
  // a mint jacket and a coral backpack hanging from two hooks
  cornerR.ball(C.mint, -.53, 1.2, .2, .27, .48, .16, false);
  cornerR.ball(C.mint, -.53, 1.42, .2, .2, .2, .15, false);
  cornerR.box(C.coral, .51, 1.18, .22, .32, .42, .18, .09, false);
  cornerR.box(C.oakLight, .51, 1.0, .25, .22, .13, .06, .035, false);
  cornerR.torus(C.oakLight, .51, 1.44, .2, .12, .03, null, false);
  // drinking fountain tucked at the corner end of the wall
  const f = wallRig(scene, e3, 4.22, .07, 0);
  const fw = f.world(0, .15);
  shadow(scene, fw.x, fw.z, .7, .55, .027);
  f.box(0xfff3e0, 0, 1.02, .18, .56, .16, .36, .07, false);
  f.box(0xf5e2c8, 0, 1.18, .07, .6, .48, .12, .06, false);
  f.ball(0xd7e9e8, 0, 1.1, .24, .18, .045, .14, false);
  f.rod(C.brass, 0, 1.26, .22, .035, .18, .04, false);
  f.rod(C.brass, 0, 1.36, .28, .03, .12, .03, false, {rx: PI / 2});
  f.ball(C.slate, 0, 1.03, .38, .07, .07, .07, false);

  // -- Locker bank on the real notch footprint, standing as the right wall. --
  const lockers = props.get('lockers');
  if (lockers) {
    const fit = edgeFit(lockers.fb, e6);
    const width = Math.min(5.96, fit.tW - .24), depth = .8;
    const dCenter = fit.dMax - depth / 2 - .01, tCenter = fit.tC + .02;
    const p = edgePoint(e6, tCenter, dCenter);
    const r = rig(scene, p.x, p.z, e6.ry, 0);
    const front = r.world(0, depth / 2);
    shadow(scene, front.x, front.z, width + .5, 1.15, .027);
    r.box(0x9ba8a0, 0, 1.16, -.02, width + .06, 2.28, depth - .08, .08);
    r.box(0x7a858c, 0, .14, 0, width + .1, .28, depth - .02, .06);
    const cols = 8, colW = (width - .08) / cols;
    const colors = [0x9fc4dc, 0x9fd3bb, 0xaebce6, 0xf0d48f, 0xeab09f, 0xf0e2c6, 0xb3cfb0, 0x94b7d2];
    for (let i = 0; i < cols; i++) {
      const lx = -width / 2 + .04 + (i + .5) * colW, col = colors[i % colors.length], fz = depth / 2 + .025;
      r.box(col, lx, 1.12, 0, colW - .08, 1.74, depth - .06, .09);
      r.box(col, lx, 2.08, 0, colW - .08, .44, depth - .06, .2);
      r.box(0x4d5e65, lx, 2.15, fz + .02, colW * .48, .028, .025, .012, false);
      for (let k = 1; k < 3; k++) r.box(0x4d5e65, lx, 2.15 - k * .07, fz + .02, colW * .44, .025, .025, .012, false);
      r.ball(C.brass, lx + colW * .18, 1.26, fz + .06, .055, .075, .045, false);
      r.rod(C.brass, lx + colW * .18, 1.18, fz + .075, .025, .11, .025, false, {rx: PI / 2});
      r.box(C.cream, lx + colW * .05, 1.72, fz + .03, .2, .12, .025, .02, false);
      r.box(0xc4d3d4, lx, .36, fz + .02, colW - .14, .08, .03, .015, false);
      if (i === 2 || i === 6) {
        r.panel(paperTex(i), lx - .05, 1.5, fz + .06, .25, .29, {rz: i === 2 ? -.07 : .06, cast: false});
        r.ball(i === 2 ? C.red : C.butter, lx - .05, 1.63, fz + .08, .04, .035, .025, false);
      }
    }
    r.box(C.oakDark, 0, 2.36, -.02, width + .25, .15, depth + .06, .055);
    r.box(0xf6e8cb, 0, 2.45, 0, width + .1, .06, depth + .02, .03);
  }

  // -- Two benches along the art wall, using the exact hall-bench footprint. --
  const hallBench = props.get('hall-bench');
  if (hallBench) {
    const ry = e4.ry, c = Math.cos(ry), s = Math.sin(ry);
    for (const off of [-.86, .86]) {
      bench(scene, hallBench.fb.cx + off * c, hallBench.fb.cz - off * s, ry, 0xc58c5c);
    }
  }
  // Edge bench clamped inside the floor at the far right strip of its footprint.
  if (props.get('edge-bench-east')) bench(scene, 12.28, -1.94, -.507, 0xc58c5c);

  // Window over the hall bench.
  const winP = edgePoint(e4, 5.05, .07);
  windowArt(scene, winP.x, 2.1, winP.z, e4.ry, 1.55, 1.04, 0x90bab6, 0xb7e5f6);
  return [];
}

// ---------------------------------------------------------------------------
// SCHOOL GYM
// ---------------------------------------------------------------------------
function buildGym(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -21.66, -0.55);   // left wall with hallway door
  const e1 = edgeAt(edges, -15.66, -2.95);   // tall north wall: hoop + climbing rope
  const e2 = edgeAt(edges, -3.82, -8.61);    // tall north-east wall: field door, windows
  const ip = id => {
    const item = area.interactables.find(i => i.id === id);
    return item ? at(item.point.x, item.point.y) : null;
  };

  // Door portal to the hallway and field door sign on the real gaps.
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) portal(scene, e0, doorCut.center, doorCut.width - .22, 'HALLWAY', {
    bg: '#4f7f86', accent: C.butter, signW: 2.2, height: 2.56,
  });
  const fieldCut = cutFor(e2, doors, 'back-door');
  if (fieldCut) mountSign(scene, e2, fieldCut.center, 2.5, 'PLAY FIELD', {w: 1.85, h: .44, bg: '#5d8f7c', inset: .1});

  // -- Painted basketball court aligned with the hoop wall. --
  const hoopSpot = ip('hoop') ?? {x: -10.6, z: -5.2};
  const tHoop = (hoopSpot.x - e1.a.x) * e1.ux + (hoopSpot.z - e1.a.z) * e1.uz;
  const wallHoop = edgePoint(e1, tHoop, 0);
  const courtC = {x: wallHoop.x + e1.nx * 5.6, z: wallHoop.z + e1.nz * 5.6};
  const court = new T.Group();
  court.position.set(courtC.x, .015, courtC.z);
  court.rotation.y = Math.atan2(e1.nx, e1.nz);
  scene.add(court);
  const courtMat = new T.MeshBasicMaterial({map: courtTex(), transparent: true, depthWrite: false, side: T.DoubleSide});
  const courtMesh = new T.Mesh(new T.PlaneGeometry(5.2, 8.2), courtMat);
  courtMesh.rotation.x = PI / 2; courtMesh.renderOrder = 1; court.add(courtMesh);

  // -- Hoop mounted on the north wall at the real look point. --
  const hoop = wallRig(scene, e1, tHoop, .06, 0);
  const hw = hoop.world(0, .9);
  shadow(scene, hw.x, hw.z, 1.2, 1.1, .026);
  hoop.box(C.metal, 0, 2.76, .13, .14, .14, .26, .04, false);
  hoop.box(0xdd866d, 0, 2.68, .32, 1.62, 1.1, .09, .05, false);
  hoop.box(0xfff4de, 0, 2.68, .375, 1.42, .9, .05, .035, false);
  hoop.box(0xe07e5f, 0, 2.66, .405, .5, .4, .025, .02, false);
  hoop.box(0xfff4de, 0, 2.66, .42, .38, .28, .025, .02, false);
  hoop.box(0xdd866d, 0, 2.2, .66, .5, .08, .55, .03, false);
  const rim = hoop.torus(0xe07e5f, 0, 2.28, .94, .35, .045, {rx: PI / 2}, true);
  rim.castShadow = true;
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10, rr = .31, low = .17;
    hoop.rod(0xfff5e1, Math.cos(a) * rr, 2.07, .94 + Math.sin(a) * rr, .018, .42, .014, false);
    hoop.ball(0xfff5e1, Math.cos(a + .3) * low, 1.86, .94 + Math.sin(a + .3) * low, .03, .03, .03, false);
  }
  hoop.torus(0xfff5e1, 0, 1.86, .94, .18, .025, {rx: PI / 2}, false);

  // -- Climbing rope on a wall bracket at the real look point. --
  const ropeSpot = ip('climbing-rope');
  if (ropeSpot) {
    const tRope = (ropeSpot.x - e1.a.x) * e1.ux + (ropeSpot.z - e1.a.z) * e1.uz;
    const dRope = Math.max(.9, (ropeSpot.x - e1.a.x) * e1.nx + (ropeSpot.z - e1.a.z) * e1.nz - .06);
    const r = wallRig(scene, e1, tRope, .06, 0);
    r.box(C.oakDark, 0, 3.1, dRope / 2, .1, .1, dRope + .2, .04, false);
    r.rod(C.oakDark, 0, 2.78, .18, .045, .72, .05, false, {rx: -.72});
    r.ball(C.metal, 0, 3.1, dRope, .12, .12, .12, false);
    r.rod(0xdcb684, 0, 1.72, dRope, .055, 2.62, .065, true);
    for (let i = 0; i < 6; i++) r.ball(0xcaa16c, 0, .58 + i * .44, dRope, .075, .08, .075, false);
    r.ball(C.gold, 0, 2.72, dRope, .13, .14, .13, false);
    r.rod(C.brassDark, 0, 2.58, dRope, .04, .1, .04, false);
    const floorPt = r.world(0, dRope);
    shadow(scene, floorPt.x, floorPt.z, .55, .55, .026);
  }

  // -- Wall dressing: team sign, bunting, windows and corner banner. --
  const signL = wallRig(scene, e1, 2.15, .07, 0);
  const slp = signL.world(0, .1);
  sign(scene, 'GO TEAM!', slp.x, 2.16, slp.z, e1.ry, {w: 2.55, h: .66, bg: '#d98b6a', ink: '#5b4034', paper: '#fff3d6', post: false, cast: false});
  bunting(signL, -1.85, 1.85, 3.12, [C.teal, C.coral, C.butter, C.plum], {z: .13, sag: .14, count: 9});
  const cornerSign = wallRig(scene, e2, 2.3, .07, 0);
  const csp = cornerSign.world(0, .1);
  sign(scene, 'WILDCATS', csp.x, 2.12, csp.z, e2.ry, {w: 2.35, h: .6, bg: '#4f8f96', ink: '#4c3b32', paper: '#fff4de', post: false, cast: false});
  bunting(cornerSign, -1.65, 1.65, 3.08, [C.butter, C.coral, C.mint, C.lavender], {z: .13, sag: .15, count: 8});
  for (const t of [9.95, 12.45, 14.95]) {
    const p = edgePoint(e2, t, .07);
    windowArt(scene, p.x, 2.5, p.z, e2.ry, 1.35, .68, 0x7eb9bc, 0xc9ebf5);
  }

  // -- Folded blue mats in the corner footprint. --
  const mats = props.get('blue-mats');
  if (mats) {
    const r = rig(scene, mats.fb.cx, mats.fb.cz, e2.ry, 0);
    const mw = 3.45, md = 1.05;
    shadow(scene, mats.fb.cx, mats.fb.cz, mw + .5, md + .55, .026);
    r.box(0x6d96b1, 0, .11, .02, mw, .22, md, .075);
    r.box(0x85b1c9, 0, .29, -.02, mw - .1, .16, md - .04, .065).rotation.y = .03;
    r.box(0x6d96b1, 0, .44, .02, mw - .16, .15, md - .08, .06, false).rotation.y = -.02;
    r.box(0x9dc4d8, 0, .575, 0, mw - .24, .13, md - .12, .055).rotation.y = .025;
    for (const sx of [-1.1, 1.1]) r.box(0xd7e9ee, sx, .3, .02, .14, .4, md + .02, .03, false);
    // a rolled-up mat and its straps resting on top
    r.rod(0x6d96b1, .9, .77, -.02, .16, 2.05, .16, true, {rz: PI / 2});
    for (const lx of [.2, 1.6]) r.torus(0xd7e9ee, lx, .77, -.02, .17, .028, {ry: PI / 2}, false);
    r.ball(0x9dc4d8, -1.2, .68, .1, .17, .08, .16, false);
  }

  // -- Bleachers along the north-east wall (inside the real footprint). --
  const bleachers = props.get('bleachers');
  if (bleachers) {
    const p = edgePoint(e2, 13.0, 1.15);
    const r = rig(scene, p.x, p.z, e2.ry, 0);
    const bw = 8.4;
    const wp = r.world(0, 0);
    shadow(scene, wp.x, wp.z, bw + .5, 2.75, .03);
    // three stepped rows, tallest at the wall
    const tiers = [[.66, .32], [0, .66], [-.66, 1.0]];
    for (let i = 0; i < tiers.length; i++) {
      const [lz, lift] = tiers[i], seatY = .36 + i * .4;
      r.box(i % 2 ? 0xd2a270 : 0xdbb07c, 0, seatY, lz, bw, .14, .7, .06);
      r.box(0xc08a5a, 0, seatY - .05, lz + .33, bw + .04, .22, .09, .035, false);
      // riser face below the front lip
      r.box(i === 0 ? 0x7fb4b8 : C.oak, 0, seatY - .26 - (lift - .32) * .1, lz + .34, bw - .08, .3, .08, .035, false);
      // metal supports
      for (const sx of [-3.8, -2.25, -.72, .8, 2.35, 3.82]) {
        r.box(0x6e7c84, sx, seatY - .36, lz, .1, .34, .54, .035, false);
        if (i === 0) r.rod(0x6e7c84, sx, .2, lz, .04, .4, .05, false);
      }
    }
    // end cheeks / railings and front step
    for (const s of [-1, 1]) {
      r.box(0xc08a5a, s * (bw / 2 - .02), .98, -.02, .12, 1.25, 2.05, .045, false);
      r.box(0x6e7c84, s * (bw / 2 - .02), 1.38, -.85, .1, 1.35, .1, .04, false);
    }
    r.box(0x6d7d86, 0, .18, .98, bw - .4, .12, .34, .04, false);
    r.box(C.oakLight, 0, .27, .98, bw - .4, .07, .36, .035, false);
  }

  // -- Front benches: three shared bench helpers along the real footprint. --
  const benches = props.get('front-benches');
  if (benches) {
    let yaw = longestEdgeYaw(benches.fb);
    if (Math.cos(yaw) < 0) yaw += PI;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const off of [-1.82, 0, 1.82]) {
      bench(scene, benches.fb.cx + off * c, benches.fb.cz - off * s, yaw, 0xc58c5c);
    }
  }

  // -- Rolling ball cart at the real ball-bin footprint. --
  const bin = props.get('ball-bin');
  if (bin) {
    const r = rig(scene, bin.fb.cx, bin.fb.cz, .314, 0);
    shadow(scene, bin.fb.cx, bin.fb.cz, 3.3, 1.5, .027);
    for (const sx of [-1.25, 1.25]) for (const sz of [-.4, .4]) r.rod(C.dark, sx, .13, sz, .13, .09, .13, false, {rz: PI / 2});
    r.box(C.oak, 0, .52, 0, 2.9, .62, 1.04, .09);
    r.box(C.oakDark, 0, .22, 0, 2.6, .12, .92, .05, false);
    for (let i = 0; i < 5; i++) r.box(C.oakLight, -1.16 + i * .58, .52, .53, .08, .6, .045, .025, false);
    r.box(0xead8b4, 0, .86, 0, 2.99, .1, 1.13, .055);
    r.box(C.metal, 0, .91, .56, 2.5, .06, .04, .02, false);
    r.rod(C.metal, 1.52, .8, 0, .04, .62, .045, false, {rz: -.5});
    r.rod(C.wood, 1.74, 1.07, 0, .035, .5, .035, false, {rx: PI / 2});
    const balls = [
      [-1.0, .98, .12, 0xe98a6d], [-.5, 1.02, -.16, 0xf2c55d], [.02, .98, .14, 0x8bb8c8], [.55, 1.02, -.14, 0x9cc18a],
      [1.05, .98, .12, 0xf2a2ad], [-.78, 1.2, -.12, 0x8bb8c8], [-.22, 1.22, .16, 0xe98a6d], [.35, 1.2, -.1, 0xf2c55d],
      [.86, 1.18, .14, 0x9cc18a], [-1.25, 1.22, .08, 0xf2a2ad], [1.28, 1.22, -.08, 0xe98a6d], [.08, 1.38, .02, 0xf2c55d],
    ];
    for (const [lx, ly, lz, col] of balls) r.ball(col, lx, ly, lz, .2, .2, .2);
    // a folded towel and water bottle hooked on the rim
    r.box(C.mint, -.95, .96, .5, .42, .08, .16, .03, false);
  }
  // Painted dots on the floor near the mats, a small gym touch.
  const dots = [[-7.2, -3.6, C.sky], [-6.2, -2.7, C.coral], [-8.2, -2.4, C.butter], [5.6, -2.4, C.mint]];
  for (const [x, z, col] of dots) soft(scene, col, x, .012, z, .34, .012, .34, .16, 0, false);
  return [];
}

// ---------------------------------------------------------------------------
// MUSIC ROOM
// ---------------------------------------------------------------------------
function buildMusic(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.63, -2.16);
  const e1 = edgeAt(edges, -7.47, -7.82);
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) mountSign(scene, e0, doorCut.center, 2.88, 'MUSIC ROOM', {w: 1.95, h: .44, bg: '#7c6398', inset: .1});

  // -- Upright piano against the north-west wall near the corner. --
  const piano = props.get('piano');
  if (piano) {
    const fit = edgeFit(piano.fb, e0);
    const width = Math.min(3.45, fit.tW - .3);
    const tPiano = fit.tMin + .12 + width / 2;
    const r = wallRig(scene, e0, tPiano, .06, 0);
    const wp = r.world(0, .65);
    shadow(scene, wp.x, wp.z, width + .5, 1.8, .028);
    // lower case, top case, lid and legs
    r.box(0x6d4d47, 0, .78, .48, width - .14, 1.16, .6, .09);
    r.box(0x7c5a52, 0, 1.72, .28, width - .14, .9, .42, .09);
    r.box(0x8b665a, 0, 2.22, .38, width + .14, .14, .72, .07);
    r.box(C.walnut, 0, 2.31, .38, width + .24, .07, .8, .05);
    for (const s of [-1, 1]) {
      r.box(0x5d413c, s * (width / 2 - .14), .2, .1, .17, .4, .18, .045);
      r.box(0x5d413c, s * (width / 2 - .24), 1.06, .82, .18, 1.94, .18, .05);
    }
    // keyboard shelf, white keys, black keys, fallboard
    r.box(C.oakLight, 0, .93, 1.08, width - .4, .14, .58, .055);
    r.box(0xfff8ea, 0, 1.02, 1.17, width - .72, .06, .34, .025, false);
    for (let i = 0; i < 21; i++) {
      const lx = -(width - .84) / 2 + i * (width - .84) / 20;
      if (i % 7 === 2 || i % 7 === 6) continue;
      r.box(0x352e34, lx, 1.08, 1.09, .055, .075, .19, .018, false);
    }
    r.box(0x5a3e3a, 0, 1.2, .93, width - .44, .24, .16, .04);
    r.box(C.brass, 0, 1.24, 1.02, .52, .07, .025, .02, false);
    r.box(0x6a4943, 0, 1.48, .64, 1.5, .07, .38, .035).rotation.x = -.24;
    frameArt(r, musicSheetTex(), -.1, 1.68, .62, .82, .62, C.walnut, 0);
    // pedals
    for (const s of [-1, 0, 1]) r.box(C.brass, s * .19, .14, 1.12, .12, .045, .32, .02, false);
    r.box(C.brassDark, 0, .24, .86, .9, .07, .12, .025, false);
    // metronome and a small stack of sheet books on the lid
    r.box(C.oak, 1.1, 2.45, .36, .3, .38, .22, .055);
    r.box(C.oakLight, 1.1, 2.47, .49, .2, .28, .035, .02, false);
    r.rod(0x4c3b44, 1.1, 2.52, .52, .015, .26, .015, false, {rz: .32});
    r.ball(C.butter, .92, 2.34, .42, .13, .08, .16);
    r.box(C.plum, -.92, 2.34, .38, .6, .09, .42, .035);
    r.box(C.pink, -.92, 2.41, .38, .52, .07, .36, .03);
  }

  // -- Song-map bulletin board on the wall left of the piano. --
  corkBoard(scene, e0, 6.7, 1.88, 2.95, 1.45, [
    {tex: paperTex(2), x: -1.16, y: .35, w: .36, h: .43, tilt: -.08, pin: C.brass},
    {tex: paperTex(4), x: 1.14, y: .3, w: .34, h: .41, tilt: .07, pin: C.leaf},
    {tex: songBoardTex(), x: -.06, y: -.04, w: 2.24, h: 1.18, tilt: -.015, pin: C.red},
  ], {inset: .07});
  const songLine = wallRig(scene, e0, 6.7, .07, 0);
  bunting(songLine, -1.7, 1.7, 3.14, [C.pink, C.butter, C.mint, C.sky, C.lavender], {z: .12, sag: .1, count: 9});
  // framed music-note icon between the board and the piano
  const noteR = wallRig(scene, e0, 10.6, .07, 0);
  noteR.box(C.oakDark, 0, 2.27, .07, .68, .68, .09, .045, false);
  noteR.box(C.paper, 0, 2.27, .12, .58, .58, .03, .03, false);
  noteR.panel(iconTex('note'), 0, 2.27, .15, .52, .52, {cast: false});

  // -- Casement window and bunting on the north-east wall. --
  const winP = edgePoint(e1, 6.5, .07);
  windowArt(scene, winP.x, 2.08, winP.z, e1.ry, 2.55, 1.24, 0xd9bfe3, 0xb7e5f6);
  const buntL = wallRig(scene, e1, 2.65, .06, 0);
  bunting(buntL, -2.05, 2.05, 3.03, [C.pink, C.butter, C.mint, C.lavender], {z: .12, sag: .15, count: 10});
  const buntR = wallRig(scene, e1, 11.7, .06, 0);
  bunting(buntR, -3.0, 3.0, 3.06, [C.sky, C.butter, C.coral, C.mint, C.plum], {z: .12, sag: .18, count: 14});

  // -- Instrument cubby shelf along the wall near the corner. --
  const shelf = props.get('instrument-shelf');
  if (shelf) {
    const fit = edgeFit(shelf.fb, e1);
    const sw = Math.min(4.75, fit.tW - .35), sd = Math.min(.9, Math.max(.7, fit.dW - .4)), sh = 1.92;
    const tShelf = fit.tMin + .25 + sw / 2;
    const r = wallRig(scene, e1, tShelf, .07, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .027);
    r.box(C.oak, 0, sh / 2, .06, sw, sh, .12, .05);
    for (const sx of [-1, 1]) r.box(C.oak, sx * (sw / 2 - .07), sh / 2, sd * .45, .15, sh, sd * .86, .05);
    r.box(C.oak, 0, .09, sd * .45, sw, .18, sd * .9, .055);
    r.box(C.oakLight, 0, sh - .06, sd * .47, sw + .14, .13, sd + .04, .05);
    r.box(C.oakDark, 0, sh + .05, sd * .47, sw + .24, .12, sd + .12, .055);
    r.box(0xfff0cf, 0, sh / 2 - .02, .13, sw - .2, sh - .26, .03, .02, false);
    const shelfYs = [.8, 1.34];
    for (const y of shelfYs) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .14, .03, false);
    for (const lx of [-.8, .8]) r.box(C.oakDark, lx, .98, sd * .5, .07, 1.62, sd - .18, .025, false);
    // drum (bottom-left)
    r.rod(0xfff1dc, -1.78, .52, .46, .32, .42, .34, true);
    r.rod(C.coral, -1.78, .56, .46, .33, .22, .33, false);
    r.torus(C.cream, -1.78, .74, .46, .3, .03, {rx: PI / 2}, false);
    for (const s of [-1, 1]) r.rod(C.wood, -1.78 + s * .42, .95, .49, .025, .4, .025, false, {rz: s * .35});
    // maracas (bottom-centre)
    for (const [lx, tilt, col] of [[-.42, -.28, C.coral], [.18, .22, C.teal], [.58, -.14, C.butter]]) {
      r.rod(C.oakLight, lx, .58, .48, .055, .46, .065, false, {rz: tilt});
      r.ball(col, lx - Math.sin(tilt) * .26, .86, .48, .16, .18, .16);
      r.box(C.cream, lx - Math.sin(tilt) * .12, .68, .53, .16, .05, .03, .02, false).rotation.z = tilt;
    }
    // tambourine leaning in bottom-right
    r.torus(C.oak, 1.82, .55, .48, .3, .06, {rx: -.16}, true);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; r.ball(C.brass, 1.82 + Math.cos(a) * .31, .55 + Math.sin(a) * .31, .54, .045, .045, .035, false); }
    r.ball(C.mint, 1.82, .55, .52, .22, .22, .02, false);
    // hand bells (top-left)
    for (let i = 0; i < 3; i++) {
      const lx = -1.9 + i * .42;
      r.rod(C.oakLight, lx, 1.76, .46, .045, .26, .055, false);
      r.rod(i === 1 ? C.silver : C.brass, lx, 1.48, .46, .15, .26, .19, false);
      r.ball(C.brassDark, lx, 1.32, .46, .075, .065, .075, false);
    }
    // recorder + sheet music stack (top-centre)
    r.rod(C.wood, -.55, 1.6, .5, .055, .92, .045, false, {rz: .18});
    for (let i = 0; i < 4; i++) r.rod(0x4e3b36, -.78 + i * .12, 1.6 + (2 - i) * .1, .5, .024, .024, .024, false, {rz: .18});
    r.box(C.paper, .35, 1.42, .46, .85, .1, .52, .03, false).rotation.y = .1;
    r.box(C.sky, .35, 1.49, .46, .74, .05, .44, .025, false).rotation.y = -.06;
    // triangle and small cymbal (top-right)
    r.box(C.metal, 1.25, 1.78, .5, .04, .5, .04, .02, false);
    for (const s of [-1, 1]) r.box(C.metal, 1.25 + s * .21, 1.72, .5, .04, .48, .04, .02, false).rotation.z = s * .42;
    r.box(C.metal, 1.25, 1.5, .5, .4, .04, .04, .02, false);
    r.rod(C.silver, 1.72, 1.6, .54, .2, .05, .25, true, {rx: PI / 2});
    r.rod(C.oakLight, 1.72, 1.57, .54, .035, .34, .04, false);
    mountSign(scene, e1, tShelf, 2.27, 'INSTRUMENTS', {w: 1.85, h: .38, bg: '#7c6398', inset: .1});
  }

  // -- Rainbow floor xylophone on a round braided rug. --
  const xy = props.get('xylophone');
  if (xy) {
    const yaw = longestEdgeYaw(xy.fb);
    const fit = localFit(xy.fb, yaw);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const px = xy.fb.cx + fit.cx * c + fit.cz * s, pz = xy.fb.cz - fit.cx * s + fit.cz * c;
    const r = rig(scene, px, pz, yaw, 0);
    shadow(scene, px, pz, 3.9, Math.max(1.4, fit.d), .028);
    // splayed timber stand
    for (const sx of [-1, 1]) for (const tz of [-1, 1]) r.rod(C.oakDark, sx * 1.34, .31, tz * .36, .06, .58, .08, true, {rz: -sx * .15, rx: tz * .12});
    for (const tz of [-.38, .38]) r.box(C.oak, 0, .63, tz, 3.35, .14, .17, .055);
    r.box(C.oakDark, 0, .25, 0, 2.9, .09, .12, .035);
    const barCols = [0xf1827a, 0xf2a35f, 0xf0c950, 0x9bc77e, 0x79bfc1, 0x79a5d1, 0x9a90d2];
    const maxLen = Math.min(1.42, Math.max(.9, fit.d - .16));
    for (let i = 0; i < 7; i++) {
      const len = maxLen - i * (maxLen * .085);
      r.box(barCols[i], -1.38 + i * .46, .77, -maxLen / 2 + len / 2, .36, .1, len, .045);
      r.ball(C.cream, -1.38 + i * .46, .825, -maxLen / 2 + len / 2 + .1, .035, .018, .035, false);
    }
    // two mallets resting on the bars
    r.rod(C.oakLight, .55, .87, .1, .028, .82, .032, true, {rz: .34, ry: .4});
    r.ball(C.butter, .88, .95, .35, .1, .1, .1, false);
    r.rod(C.oakLight, -.5, .87, -.18, .028, .82, .032, true, {rz: -.3, ry: -.5});
    r.ball(C.coral, -.84, .95, -.55, .1, .1, .1, false);
  }
  roundRug(scene, xy ? xy.fb.cx : -1.7, xy ? xy.fb.cz : -2.45, 2.35, 2.1, [0xd2b3dc, 0xffe6bd, 0xf4b9c0, 0xf8e8c8, 0x9fcfc8, 0xf6d68c]);
  return [];
}

// ---------------------------------------------------------------------------
// ART ROOM
// ---------------------------------------------------------------------------
function buildArtRoom(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -7.5, -11.68);   // north-east wall: sink window, supply shelves
  const e3 = edgeAt(edges, -21.92, -2.34);  // north-west wall: door, gallery board, closet
  const doorCut = cutFor(e3, doors, 'door');
  if (doorCut) mountSign(scene, e3, doorCut.center, 2.88, 'ART ROOM', {w: 1.85, h: .44, bg: '#c97759', inset: .1});

  // -- Big paint-splattered work table on its exact footprint, on an oval rug. --
  const work = props.get('work-table');
  let tableTopY = .99;
  if (work) {
    const {fb} = work;
    roundRug(scene, fb.cx, fb.cz, 6.0, 3.08, [0x86b7c2, 0xffe9bf, 0x9ecbd0, 0xf7e0a6, 0xfff2db, 0xe8d4b4], .012);
    shadow(scene, fb.cx, fb.cz, fb.w * .96, fb.d * .98, .03);
    extrudeFootprint(scene, fb, {scale: .935, thickness: .1, y: .705, color: C.oakDark, bevel: 0});
    extrudeFootprint(scene, fb, {scale: .965, thickness: .12, y: .845, color: C.oakLight, bevel: .035});
    tableTopY = 1.0;
    const tr = rig(scene, fb.cx, fb.cz, 0, 0);
    const legs = [[-4.12, -.58], [1.28, -1.98], [4.68, -.18], [.38, 2.02], [-2.22, -1.28], [2.68, .92]];
    for (const [lx, lz] of legs) {
      tr.box(C.oakDark, lx, .37, lz, .17, .72, .17, .045);
      tr.box(C.oak, lx, .04, lz, .24, .09, .24, .035, false);
      tr.ball(C.brass, lx, .76, lz, .07, .07, .07, false);
    }
    // large craft paper sheets
    for (const [lx, lz, rot, col] of [[-2.55, .15, .12, C.paper], [-1.15, -1.05, -.08, 0xfff4e0], [.72, -.48, .06, C.paper], [2.15, -.12, -.11, 0xfff2db], [-1.72, .9, .1, 0xfff7e8]]) {
      tr.box(col, lx, tableTopY + .02, lz, 1.3, .025, .86, .03, false).rotation.y = rot;
    }
    // craft paper roll, paint pots, brush cups, palettes, paper stack
    tr.rod(C.paper, -2.2, tableTopY + .21, -.62, .18, 1.25, .18, true, {rx: PI / 2});
    tr.torus(C.oakDark, -2.2, tableTopY + .21, 0, .18, .028, {rx: 0}, false);
    for (const [lx, lz, col] of [[-3.0, .55, C.coral], [-.25, .55, C.butter], [1.35, -.85, C.teal], [2.85, .22, C.sky], [-.95, .9, C.lavender]]) {
      tr.rod(0xfff1dc, lx, tableTopY + .11, lz, .12, .22, .1, false);
      tr.ball(col, lx, tableTopY + .225, lz, .1, .045, .1, false);
      tr.torus(C.oakDark, lx, tableTopY + .155, lz, .12, .022, null, false);
    }
    for (const [lx, lz, col] of [[-1.45, .35, C.sky], [.95, .45, C.mint]]) {
      tr.rod(col, lx, tableTopY + .13, lz, .12, .26, .1, false);
      for (let b = 0; b < 4; b++) {
        const a = b * 1.57 + .4;
        tr.rod(C.oakLight, lx + Math.cos(a) * .05, tableTopY + .42, lz + Math.sin(a) * .05, .025, .42, .018, false, {rz: Math.cos(a) * .22, rx: Math.sin(a) * .22});
        tr.ball([C.coral, C.butter, C.teal, C.plum][b], lx + Math.cos(a) * .1, tableTopY + .62, lz + Math.sin(a) * .1, .04, .065, .04, false);
      }
    }
    for (const [lx, lz, rot] of [[-.75, -.25, .2], [1.75, .5, -.24]]) {
      tr.box(C.oakLight, lx, tableTopY + .035, lz, .62, .045, .42, .06, false).rotation.y = rot;
      tr.ball(C.coral, lx - .16, tableTopY + .07, lz, .075, .03, .075, false);
      tr.ball(C.butter, lx, tableTopY + .07, lz + .08, .07, .03, .07, false);
      tr.ball(C.teal, lx + .15, tableTopY + .07, lz - .06, .075, .03, .075, false);
      tr.ball(C.lavender, lx + .04, tableTopY + .07, lz - .1, .06, .03, .06, false);
    }
    for (let i = 0; i < 4; i++) tr.box(i % 2 ? C.paper : 0xfff4e2, -3.35 + i * .03, tableTopY + .05 + i * .03, -.35 + i * .02, .86, .03, .64, .025, false).rotation.y = .18 - i * .05;
    // marker caddy near the real marker-box interactable point (right end)
    const mr = rig(scene, fb.cx + 3.45, fb.cz + .5, .06, tableTopY);
    mr.box(C.oak, 0, .2, 0, .58, .4, .36, .055);
    mr.box(C.oakDark, 0, .42, 0, .64, .08, .42, .04);
    mr.box(C.cream, 0, .22, .19, .34, .16, .025, .02, false);
    mr.rod(C.red, -.05, .26, .2, .025, .08, .025, false);
    const markerCols = [C.coral, C.butter, C.mint, C.teal, C.sky, C.lavender, C.plum, C.pink];
    for (let i = 0; i < 8; i++) {
      const lx = -.22 + i * .063;
      mr.rod(markerCols[i], lx, .64, (i % 2) * .08 - .04, .028, .48, .028, false, {rz: (i - 3.5) * .035});
      mr.ball(markerCols[i], lx, .9, (i % 2) * .08 - .04, .036, .04, .036, false);
    }
    // cardboard box on the far left
    tr.box(0xd5b48d, -3.25, tableTopY + .19, .95, .62, .38, .5, .04).rotation.y = -.16;
    tr.box(0xc39c72, -3.25, tableTopY + .39, .95, .52, .04, .08, .02, false).rotation.y = -.16;
  }
  // paint splatters on the floor inside the easel zone and near the table
  for (let i = 0; i < 7; i++) {
    const a = i * 1.9;
    soft(scene, [C.coral, C.butter, C.teal, C.pink, C.sky, C.lavender, C.mint][i], -1.1 + Math.cos(a) * 1.7, .022, -2.0 + Math.sin(a) * .75, .26 + (i % 3) * .08, .012, .2, .09, a, false);
  }

  // -- Supplies counter along the north-east wall between sink and tall shelf. --
  const counterR = wallRig(scene, e0, 8.05, .07, 0);
  {
    const sw = 5.15, sd = 1.02, cw = counterR.world(0, .55);
    shadow(scene, cw.x, cw.z, sw + .6, 1.45, .029);
    // base cabinet + counter top
    counterR.box(C.oak, 0, .44, .52, sw, .8, sd - .06, .075);
    counterR.box(C.oakLight, 0, .89, .55, sw + .16, .12, sd + .1, .06);
    for (let i = 0; i < 3; i++) {
      const lx = -sw / 3 + i * sw / 3;
      counterR.box(C.oakLight, lx, .57, 1.02, sw / 3 - .12, .32, .05, .03, false);
      counterR.box(C.oakLight, lx, .25, 1.02, sw / 3 - .12, .26, .05, .03, false);
      counterR.ball(C.brass, lx, .57, 1.06, .055, .055, .04, false);
      counterR.ball(C.brass, lx, .25, 1.06, .055, .055, .04, false);
    }
    // hutch back, sides, shelves
    counterR.box(C.oakDark, 0, 1.45, .11, sw, 1.14, .08, .035, false);
    for (const s of [-1, 1]) counterR.box(C.oak, s * (sw / 2 - .08), 1.45, .48, .16, 1.14, .82, .045);
    for (const y of [1.36, 1.76]) counterR.box(C.oakLight, 0, y, .5, sw - .2, .07, .82, .035, false);
    counterR.box(C.oak, 0, 2.06, .5, sw + .12, .12, .92, .05);
    // jars and bins on the counter top
    for (const [lx, col, sz] of [[-1.95, C.coral, 1.0], [-1.35, C.butter, .8], [-.55, C.teal, .9]]) {
      counterR.rod(0xfff1dc, lx, 1.12, .66, .18 * sz, .34 * sz, .16 * sz, false);
      counterR.ball(col, lx, 1.29, .66, .15 * sz, .055, .15 * sz, false);
    }
    counterR.box(C.sky, .25, 1.12, .62, .66, .32, .5, .07);
    counterR.box(C.paper, .25, 1.3, .62, .54, .05, .4, .025, false);
    for (let i = 0; i < 5; i++) counterR.box([C.paper, 0xfff4e2][i % 2], -.02 + i * .04, 1.08 + i * .035, .05, .86, .035, .62, .025, false).rotation.y = .08 * i;
    counterR.rod(C.mint, 1.6, 1.16, .58, .17, .26, .13, false);
    for (let i = 0; i < 4; i++) counterR.rod(C.oakLight, 1.52 + i * .06, 1.46, .58, .025, .5, .02, false, {rz: (i - 1.5) * .12});
    // bins with PAINT / CLAY labels on the hutch shelves
    const bins = [[-1.75, 1.58, C.mint, 'PAINT', 1.36], [-.55, 1.58, 0xf0c36b, 'CLAY', 1.36], [.7, 1.58, C.sky, '', 1.36], [1.8, 1.58, C.pink, '', 1.36], [-1.65, 1.98, C.butter, '', 1.76], [-.45, 1.98, C.lavender, '', 1.76], [.85, 1.98, C.mint, '', 1.76]];
    for (const [lx, ly, col, label, shelfY] of bins) {
      counterR.box(col, lx, shelfY + .23, .62, .92, .38, .62, .06);
      counterR.box(C.cream, lx, shelfY + .38, .94, .64, .09, .03, .02, false);
      if (label) counterR.panel(labelTex(label, col === C.mint ? '#4f8f86' : '#b7863b'), lx, shelfY + .22, .945, .74, .38, {cast: false});
      else for (let j = 0; j < 2; j++) {
        counterR.rod(0xfff1dc, lx - .18 + j * .34, shelfY + .28, .72, .1, .22, .08, false);
        counterR.ball([C.coral, C.teal, C.butter, C.plum][(j + Math.round(Math.abs(lx) * 2)) % 4], lx - .18 + j * .34, shelfY + .4, .72, .085, .04, .085, false);
      }
    }
  }
  mountSign(scene, e0, 8.05, 2.44, 'ART SUPPLIES', {w: 2.1, h: .4, bg: '#5f8a8c', inset: .1});

  // -- Tall supply shelf at the far right end of the real supply-shelves footprint. --
  const shelves = props.get('supply-shelves');
  if (shelves) {
    const fit = edgeFit(shelves.fb, e0);
    const sw = Math.min(3.3, fit.tW - .45), sd = Math.min(.96, Math.max(.75, fit.dW - .5)), sh = 1.95;
    const tShelf = fit.tMin + .25 + sw / 2;
    const r = wallRig(scene, e0, tShelf, .07, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .029);
    r.box(C.oak, 0, sh / 2, sd * .46, sw, sh, sd, .075);
    r.box(C.oakDark, 0, sh + .05, sd * .46, sw + .2, .14, sd + .14, .055);
    r.box(0x6d4c3b, 0, sh / 2, .12, sw - .22, sh - .26, .05, .025, false);
    const ys = [.7, 1.28];
    for (const y of ys) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .14, .03, false);
    for (const lx of [-.82, 0, .82]) r.box(C.oakDark, lx, .98, sd * .48, .08, 1.62, sd - .16, .03, false);
    const cellW = (sw - .28) / 4;
    for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) {
      const lx = -(sw - .28) / 2 + (col + .5) * cellW, base = row === 0 ? .24 : (row === 1 ? .74 : 1.32), idx = row * 4 + col, kind = idx % 4;
      if (kind === 0) {
        const colBin = [C.mint, 0xf0c36b, C.sky, C.pink][idx % 4];
        r.box(colBin, lx, base + .24, .5, cellW * .78, .44, .62, .06);
        if (idx === 0 || idx === 5) r.panel(labelTex(idx === 0 ? 'PAINT' : 'CLAY', idx === 0 ? '#4f8f86' : '#b7863b'), lx, base + .24, .82, cellW * .66, .34, {cast: false});
        else { r.ball(C.cream, lx - .12, base + .5, .45, .12, .09, .12, false); r.ball([C.coral, C.teal, C.butter][idx % 3], lx + .14, base + .46, .48, .1, .08, .1, false); }
      } else if (kind === 1) {
        for (let j = 0; j < 3; j++) {
          r.rod(0xfff1dc, lx - .24 + j * .24, base + .2, .52, .1, .32, .085, false);
          r.ball([C.coral, C.butter, C.teal, C.sky][(j + col) % 4], lx - .24 + j * .24, base + .37, .52, .085, .04, .085, false);
        }
      } else if (kind === 2) {
        for (let j = 0; j < 5; j++) r.box([C.paper, 0xfff2dc][j % 2], lx - .02 + j * .03, base + .09 + j * .045, .44, cellW * .74, .04, .56, .025, false).rotation.y = j * .08 - .1;
        r.rod(C.coral, lx + .24, base + .32, .7, .09, .22, .06, false);
      } else {
        r.rod(C.mint, lx - .2, base + .33, .5, .12, .42, .15, false);
        for (let j = 0; j < 4; j++) r.rod([C.coral, C.butter, C.teal, C.sky][j], lx - .06 + j * .08, base + .62, .5, .026, .5, .022, false, {rz: (j - 1.5) * .14});
        for (let j = 0; j < 2; j++) r.box(C.paper, lx + .12, base + .12 + j * .06, .66, cellW * .5, .05, .24, .025, false);
      }
    }
    mountSign(scene, e0, tShelf, 2.42, 'CLAY & COLOR', {w: 1.9, h: .38, bg: '#5f8a8c', inset: .1});
  }

  // -- Sink window and porcelain sink in the alcove between the blockers. --
  const sinkWinP = edgePoint(e0, 3.65, .07);
  windowArt(scene, sinkWinP.x, 2.14, sinkWinP.z, e0.ry, 1.95, 1.22, 0xf0c082, 0xb9def0);
  const sinkR = wallRig(scene, e0, 3.65, .07, 0);
  {
    const swp = sinkR.world(0, .3);
    shadow(scene, swp.x, swp.z, 1.7, .8, .026);
    sinkR.box(0xe9f4f1, 0, 1.12, .06, 1.52, .46, .08, .035, false);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const tile = [0xd6ece8, 0xf7efe0, 0xd6ece8, 0xf2dfc3][(i + j) % 4];
      sinkR.box(tile, -.54 + i * .36, 1.01 + j * .18, .11, .3, .16, .025, .02, false);
    }
    sinkR.box(0xfff5e7, 0, 1.02, .3, 1.5, .2, .62, .12);
    sinkR.box(0xcfe9ed, 0, 1.13, .34, 1.16, .06, .42, .08, false);
    sinkR.rod(C.metal, 0, 1.3, .12, .045, .3, .05, false);
    sinkR.rod(C.metal, 0, 1.46, .27, .04, .3, .04, false, {rx: PI / 2});
    sinkR.ball(C.metal, 0, 1.45, .42, .07, .07, .07, false);
    for (const s of [-1, 1]) sinkR.ball(C.brass, s * .22, 1.24, .17, .065, .06, .07, false);
    sinkR.rod(C.mint, .58, 1.18, .24, .09, .24, .07, false);
    sinkR.ball(C.brass, .58, 1.33, .24, .05, .05, .05, false);
    sinkR.ball(C.slate, 0, 1.16, .35, .08, .03, .08, false);
    sinkR.rod(C.metal, 0, .79, .2, .055, .3, .06, false);
    sinkR.torus(C.metal, 0, .68, .2, .15, .045, {ry: PI / 2}, false);
    // towel ring and coral hand towel on the right side
    sinkR.torus(C.brass, .98, 1.22, .1, .12, .028, null, false);
    sinkR.box(C.coral, .98, 1.04, .15, .26, .44, .08, .04, false);
    sinkR.box(C.pink, .98, 1.17, .16, .28, .07, .09, .03, false);
  }

  // -- Art-wall gallery board on the north-west wall at its real look point. --
  const artBoardR = wallRig(scene, e3, 9.4, .07, 0);
  corkBoard(scene, e3, 9.4, 1.86, 4.3, 1.52, [
    {tex: drawingTex(0), x: -1.62, y: .3, w: .7, h: .52, tilt: -.05, pin: C.red},
    {tex: drawingTex(2), x: -.74, y: .34, w: .62, h: .48, tilt: .04, pin: C.brass},
    {tex: drawingTex(1), x: .08, y: .28, w: .64, h: .52, tilt: -.03, pin: C.leaf},
    {tex: drawingTex(4), x: .86, y: .32, w: .68, h: .5, tilt: .05, pin: C.plum},
    {tex: drawingTex(6), x: 1.64, y: .3, w: .66, h: .5, tilt: -.04, pin: C.sky},
    {tex: paperTex(2), x: -1.28, y: -.38, w: .5, h: .52, tilt: .04, pin: C.butter},
    {tex: drawingTex(7), x: -.42, y: -.4, w: .64, h: .48, tilt: -.03, pin: C.red},
    {tex: drawingTex(3), x: .5, y: -.38, w: .68, h: .48, tilt: .04, pin: C.leaf},
    {tex: paperTex(1), x: 1.42, y: -.38, w: .46, h: .52, tilt: -.05, pin: C.brass},
  ], {inset: .07});
  // narrow display shelf with books and paper stacks above the board
  {
    const sr = wallRig(scene, e3, 9.4, .07, 0);
    sr.box(C.oakDark, 0, 2.8, .16, 4.25, .1, .32, .035, false);
    for (const s of [-1, 1]) sr.box(C.oak, s * 1.95, 2.73, .12, .1, .24, .22, .03, false);
    for (let i = 0; i < 12; i++) {
      const lx = -1.88 + i * .19;
      if (i % 4 === 3) {
        sr.box(i % 8 === 3 ? C.paper : 0xfff2dd, lx, 2.99, .16, .24, .22, .2, .03, false).rotation.z = .16;
      } else {
        sr.box([C.coral, C.butter, C.teal, C.mint, C.lavender, C.sky, C.pink][i % 7], lx, 3.0, .16, .13, .28 + (i % 3) * .04, .22, .025, false);
      }
    }
    sr.rod(C.sky, 1.82, 3.04, .16, .08, .3, .06, false);
    for (let p = 0; p < 3; p++) sr.rod([C.coral, C.butter, C.teal][p], 1.78 + p * .04, 3.28, .16, .018, .22, .018, false, {rz: (p - 1) * .18});
  }
  // Palette plaque and paint-smock pegs between door and board.
  const palR = wallRig(scene, e3, 6.1, .07, 0);
  palR.box(C.oakDark, 0, 2.5, .07, .68, .68, .09, .045, false);
  palR.box(C.paper, 0, 2.5, .12, .58, .58, .03, .03, false);
  palR.panel(iconTex('palette'), 0, 2.5, .15, .52, .52, {cast: false});
  palR.box(C.oak, 0, 1.52, .08, 2.05, .13, .12, .04, false);
  for (let i = 0; i < 4; i++) {
    const hx = -.75 + i * .5;
    palR.rod(C.brass, hx, 1.59, .16, .035, .14, .035, false, {rx: PI / 2});
    palR.ball(C.brass, hx, 1.66, .23, .05, .05, .05, false);
  }
  for (const [hx, col] of [[-.75, C.coral], [.25, C.teal]]) {
    palR.ball(col, hx, 1.22, .19, .25, .44, .14, false);
    palR.ball(col, hx, 1.4, .19, .19, .18, .13, false);
    palR.box(C.cream, hx, 1.22, .26, .22, .1, .03, .02, false);
  }

  // -- Corner closet and floor art bins filling the real north-west blocker. --
  {
    const r = wallRig(scene, e3, 15.2, .07, 0);
    const sw = 3.35, sd = .95, sh = 2.05;
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .029);
    r.box(C.oak, 0, sh / 2, sd * .46, sw, sh, sd, .075);
    r.box(C.oakDark, 0, sh + .05, sd * .46, sw + .2, .14, sd + .14, .055);
    r.box(0x6d4c3b, 0, sh / 2, .12, sw - .22, sh - .26, .05, .025, false);
    for (const y of [.72, 1.32]) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .14, .03, false);
    for (const lx of [-.56, .56]) r.box(C.oakDark, lx, .98, sd * .48, .08, 1.72, sd - .16, .03, false);
    // bins in six compartments
    for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) {
      const lx = -(sw - .28) / 2 + (col + .5) * (sw - .28) / 3, base = row === 0 ? .24 : (row === 1 ? .76 : 1.36);
      const colBin = [C.pink, C.butter, C.sky, C.mint, C.lavender, 0xf0c36b][(row * 3 + col) % 6];
      if ((row + col) % 2 === 0) {
        r.box(colBin, lx, base + .24, .48, .8, .44, .64, .06);
        r.box(C.cream, lx, base + .4, .82, .58, .09, .03, .02, false);
        if (row === 1 && col === 0) r.panel(labelTex('CLAY', '#b7863b'), lx, base + .24, .825, .66, .34, {cast: false});
      } else {
        for (let i = 0; i < 3; i++) {
          r.rod(0xfff1dc, lx - .22 + i * .22, base + .22, .5, .1, .36, .085, false);
          r.ball([C.coral, C.teal, C.butter][(i + col) % 3], lx - .22 + i * .22, base + .42, .5, .088, .04, .088, false);
        }
      }
    }
  }
  // barrel of rolled paper and a crate of clay inside the corner blocker
  {
    const p = {x: -8.25, z: -8.35};
    shadow(scene, p.x, p.z, 1.25, 1.1, .027);
    const r = rig(scene, p.x, p.z, 0, 0);
    r.rod(C.oak, 0, .48, 0, .48, .86, .42, true);
    for (const y of [.22, .72]) r.torus(C.brassDark, 0, y, 0, .47, .03, {rx: PI / 2}, false);
    const rolls = [[0, .95, C.paper, .05, .05], [-.2, 1.04, C.pink, -.12, .05], [.22, 1.02, C.teal, .14, -.06], [.08, 1.12, C.butter, -.05, .1], [-.18, .92, C.sky, .1, -.08]];
    for (const [lx, ly, col, rz, rx] of rolls) r.rod(col, lx, ly, -.05, .095, 1.05, .095, true, {rz, rx});
    const c = rig(scene, -7.05, -8.15, .2, 0);
    shadow(scene, -7.05, -8.15, 1.25, 1.05, .027);
    c.box(C.oak, 0, .3, 0, .95, .56, .72, .065);
    c.box(C.oakDark, 0, .58, 0, 1.02, .09, .79, .045);
    for (const [lx, lz, col] of [[-.22, .1, 0xc9b19c], [.2, .14, 0xb9a692], [.04, -.18, 0xd8c2aa]]) c.ball(col, lx, .74, lz, .22, .17, .2);
    c.box(C.wood, .18, .34, .4, .42, .2, .04, .025, false);
  }

  // -- Drying rack in the narrow blocker between the two easels. --
  {
    const r = rig(scene, .52, -4.42, 0, 0);
    shadow(scene, .52, -4.42, 1.05, 1.55, .026);
    for (const s of [-1, 1]) {
      r.rod(C.oakDark, s * .38, .48, .58, .04, .92, .045, false, {rx: .3});
      r.rod(C.oakDark, s * .38, .48, -.58, .04, .92, .045, false, {rx: -.3});
      r.box(C.oak, s * .38, 1.45, 0, .07, .07, 1.3, .03, false);
    }
    for (let i = 0; i < 4; i++) {
      const y = .5 + i * .32;
      r.box(C.oakLight, 0, y, .04, .78, .05, .74, .025, false);
      if (i % 2 === 0) {
        r.panel(drawingTex(i + 1), -.12, y + .035, .06, .56, .42, {rx: -PI / 2, rz: .08, cast: false});
        r.panel(drawingTex(i + 4), .14, y + .04, -.14, .48, .36, {rx: -PI / 2, rz: -.12, cast: false});
      } else {
        r.panel(drawingTex(i + 2), .08, y + .035, .04, .52, .4, {rx: -PI / 2, rz: -.06, cast: false});
      }
    }
    r.box(C.oak, 0, 1.48, 0, .84, .07, 1.3, .03, false);
  }

  // -- Two wooden A-frame easels with paintings in their exact footprints. --
  const easels = props.get('easels');
  if (easels) {
    const polyCenters = easels.fb.polygons.map(poly => {
      let x = 0, z = 0;
      for (const p of poly) { x += p.x; z += p.z; }
      return {x: x / poly.length, z: z / poly.length};
    });
    const kinds = [2, 1];
    polyCenters.slice(0, 2).forEach((c, i) => {
      const r = rig(scene, c.x, c.z, i === 0 ? .07 : -.06, 0);
      shadow(scene, c.x, c.z, 1.2, 2.05, .026);
      // front pair of legs and rear brace fill the real easel footprint
      for (const s of [-1, 1]) r.rod(C.oak, s * .41, .93, .3, .045, 1.84, .055, true, {rz: -s * .14, rx: .08});
      r.rod(C.oakDark, 0, .9, -.56, .045, 1.82, .055, true, {rx: -.32});
      r.box(C.oakLight, 0, .8, .43, 1.06, .095, .22, .035);
      r.box(C.oakLight, 0, 1.32, .02, .82, .08, .12, .03, false);
      r.box(C.oakDark, 0, 1.94, .1, .12, .08, .12, .03, false);
      r.rod(C.oak, 0, .52, -.17, .055, .07, .06, false);
      // paper and canvas board leaning on the ledge
      const paperM = r.box(C.paper, 0, 1.54, .17, 1.06, 1.1, .07, .035);
      paperM.rotation.x = -.08;
      const artM = r.panel(drawingTex(kinds[i]), 0, 1.54, .22, .88, .92, {cast: false});
      artM.rotation.x = -.08;
      // pegs on the ledge, paint pots and a brush
      for (const s of [-1, 1]) r.ball(C.butter, s * .44, .88, .5, .05, .05, .05, false);
      for (const [lx, col] of [[-.28, C.coral], [.05, C.teal], [.32, C.butter]]) {
        r.rod(0xfff1dc, lx, .94, .49, .065, .16, .055, false);
        r.ball(col, lx, 1.04, .49, .055, .03, .055, false);
      }
      r.rod(C.oakLight, .48, 1.01, .44, .02, .34, .018, false, {rz: -.4});
      r.ball(C.coral, .55, 1.17, .44, .045, .06, .045, false);
    });
  }

  // A small stool of rolled paper and a plant by the far corner (clear of paths).
  const plantP = edgePoint(e0, 10.9, .62);
  pottedPlant(scene, plantP.x, plantP.z, .8, C.teal);
  return [];
}

// ---------------------------------------------------------------------------
// Export: buildRoom owns floor, walls, door gaps and low trim; each builder
// dresses its area from the same real area data; placeNpcs owns live NPCs.
// ---------------------------------------------------------------------------
export function schoolWorld(scene, _kit, area, areaId) {
  const theme = areaId === 'east-hall' ? themeFor('school') : themeFor(areaId);
  const room = buildRoom(scene, area, {theme});
  const builders = {
    school: buildSchool, classroom: buildClassroom, 'east-hall': buildEastHall,
    gym: buildGym, music: buildMusic, 'art-room': buildArtRoom,
  };
  const builder = builders[areaId];
  if (!builder) throw new Error(`No school scene builder for ${areaId}`);
  const ctx = {
    bounds: room.bounds, theme, room, edges: edgeFrames(room.bounds),
    doors: triggerWorld(area), props: propTable(area),
  };
  const anims = builder(scene, area, ctx) ?? [];
  const npcs = placeNpcs(scene, area, NPC_STYLES);
  return {
    setNpc: npcs.setNpc,
    update(t) { npcs.update(t); for (const fn of anims) fn(t); },
    bounds: room.bounds,
    theme,
  };
}

const NPC_STYLES = {
  teacher: {coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true, skin: 0xf4c5a3},
  nurse: {coat: 0xf7f0e3, hair: 0xa67652, apron: 0xf7b1b5, skirt: true, cap: true, skin: 0xe9b28f},
  'hooded-kid': {coat: 0x6f7da3, hair: 0x4d3c36, hood: true, skin: 0xf1bd9d},
  leo: {coat: 0xe29870, hair: 0x5b4035, skin: 0xf4c5a3},
  bert: {coat: 0x86a87a, hair: 0x82624c, skin: 0xe9b28f},
  'music-teacher': {coat: 0x8b6ab0, hair: 0x7a533f, apron: 0xffe4a1, skirt: true, skin: 0xf1bd9d},
  coach: {coat: 0xd77f66, hair: 0x6c4b38, cap: true, shorts: true, skin: 0xc18a69},
  maya: {coat: 0x8fb4c9, hair: 0x6b4a3c, apron: 0xffe6b0, skirt: true, skin: 0xf7d1b3},
  theo: {coat: 0x9fbf7f, hair: 0x8a5d3c, skin: 0x9b6b52},
  milo: {coat: 0x7c6aa4, hair: 0x594135, skin: 0xf4c5a3},
  rosie: {coat: 0xe9919e, hair: 0xc08143, skirt: true, skin: 0xe9b28f},
};
