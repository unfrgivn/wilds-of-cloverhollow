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
  oak: 0xc08a5d, oakLight: 0xe0b887, oakDark: 0x8d5d3f, walnut: 0x6f4a38, wood: 0xb17b52, woodLight: 0xe8c59a,
  cream: 0xfff1d9, paper: 0xfff6e4, ink: 0x4c3b32,
  brass: 0xf2c15e, brassDark: 0xbc8a3c, gold: 0xf4c24f, silver: 0xd7dde0,
  mint: 0xa9d6c2, teal: 0x7fb4b8, sky: 0xa6d4e6, blue: 0x86b4d8, lavender: 0xb8a5d6, plum: 0x8f72a8,
  coral: 0xe68f7c, rose: 0xefa8ad, pink: 0xf3bcc7, butter: 0xf6d581, leaf: 0x7ba76a, leafDark: 0x5d8a58,
  metal: 0x8d98a3, slate: 0x596a73, dark: 0x3f464d, red: 0xd97563,
  chalk: 0x3f5a4e, cork: 0xc98f5c, charcoal: 0x33383d, deepSky: 0x6f9fc4,
  creamWarm: 0xffe8c4, tan: 0xd8a76e,
};
const css = value => `#${Number(value).toString(16).padStart(6, '0')}`;
const UP = new T.Vector3(0, 1, 0);

// ---------------------------------------------------------------------------
// Local rig: a positioned/rotated group with rounded, soft storybook
// primitives. Local +X runs along the wall edge, +Z points into the room.
// ---------------------------------------------------------------------------
const geoCache = new Map();
function rboxGeo(w, h, d, r) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r.toFixed(2)}`;
  if (!geoCache.has(key)) {
    geoCache.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.max(.006, Math.min(r, w / 2.05, h / 2.05, d / 2.05))));
  }
  return geoCache.get(key);
}
const ballGeo = new T.SphereGeometry(1, 16, 11);
const cylGeoCache = new Map();
function cylGeo(r, base, h, seg = 14) {
  const key = `${r.toFixed(3)}|${base.toFixed(3)}|${h.toFixed(3)}|${seg}`;
  if (!cylGeoCache.has(key)) cylGeoCache.set(key, new T.CylinderGeometry(r, base, h, seg));
  return cylGeoCache.get(key);
}
function rig(scene, x, z, ry = 0, y = 0) {
  const group = new T.Group();
  group.position.set(x, y, z); group.rotation.y = ry; scene.add(group);
  const add = mesh => { group.add(mesh); return mesh; };
  return {
    group, x, y, z, ry,
    box(color, lx, ly, lz, w, h, d, r = .06, cast = true) {
      const m = new T.Mesh(rboxGeo(w, h, d, r), mat(color));
      m.position.set(lx, ly, lz); m.castShadow = cast; m.receiveShadow = true; return add(m);
    },
    ball(color, lx, ly, lz, w, h = w, d = w, cast = true) {
      const m = new T.Mesh(ballGeo, mat(color));
      m.position.set(lx, ly, lz); m.scale.set(w, h, d); m.castShadow = cast; m.receiveShadow = true; return add(m);
    },
    rod(color, lx, ly, lz, r, h, base = r, cast = true, rot = null) {
      const m = new T.Mesh(cylGeo(r, base, h), mat(color));
      m.position.set(lx, ly, lz);
      if (rot) m.rotation.set(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0, 'YXZ');
      m.castShadow = cast; m.receiveShadow = true; return add(m);
    },
    torus(color, lx, ly, lz, radius, tube, rot = null, cast = true) {
      const m = new T.Mesh(new T.TorusGeometry(radius, tube, 7, 20), mat(color));
      m.position.set(lx, ly, lz);
      if (rot) m.rotation.set(rot.rx ?? 0, rot.ry ?? 0, rot.rz ?? 0, 'YXZ');
      m.castShadow = cast; m.receiveShadow = true; return add(m);
    },
    lathe(color, lx, ly, lz, profile, o = {}) {
      const geo = new T.LatheGeometry(profile.map(([rr, hh]) => new T.Vector2(rr, hh)), o.segments ?? 16);
      const m = new T.Mesh(geo, o.material ?? mat(color));
      m.position.set(lx, ly, lz); m.castShadow = o.cast ?? true; m.receiveShadow = true; return add(m);
    },
    extrude(shape, color, depth, lx, ly, lz, o = {}) {
      const bevel = o.bevel ?? .02;
      const geo = new T.ExtrudeGeometry(shape, {
        depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
        bevelSegments: 2, curveSegments: 12, steps: 1,
      });
      if (o.center) geo.translate(0, 0, -depth / 2);
      const m = new T.Mesh(geo, o.material ?? mat(color));
      m.position.set(lx, ly, lz);
      m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ');
      m.castShadow = o.cast ?? true; m.receiveShadow = true; return add(m);
    },
    panel(texture, lx, ly, lz, w, h, opts = {}) {
      const material = opts.basic
        ? new T.MeshBasicMaterial({map: texture, side: T.DoubleSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, alphaTest: opts.alphaTest ?? 0})
        : new T.MeshLambertMaterial({map: texture, side: T.DoubleSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, alphaTest: opts.alphaTest ?? 0});
      const m = new T.Mesh(new T.PlaneGeometry(w, h), material);
      m.position.set(lx, ly, lz);
      m.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 'YXZ');
      if (opts.renderOrder !== undefined) m.renderOrder = opts.renderOrder;
      m.castShadow = !!opts.cast; m.receiveShadow = true; return add(m);
    },
    glow(color, lx, ly, lz, w, h, opts = {}) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
        color, transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1, side: T.DoubleSide, depthWrite: false,
      }));
      m.position.set(lx, ly, lz); m.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 'YXZ');
      return add(m);
    },
    light(color, lx, ly, lz, intensity = 2, distance = 8) {
      const light = new T.PointLight(color, intensity, distance, 2);
      light.position.set(lx, ly, lz); group.add(light); return light;
    },
    world(lx, lz) {
      const c = Math.cos(ry), s = Math.sin(ry);
      return {x: x + lx * c + lz * s, z: z - lx * s + lz * c};
    },
  };
}

function addMesh(scene, geo, color, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new T.Mesh(geo, mat(color)); m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive; scene.add(m); return m;
}
function latheAt(scene, color, x, y, z, profile, o = {}) {
  const geo = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), o.segments ?? 16);
  const m = new T.Mesh(geo, o.material ?? mat(color));
  m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = true; scene.add(m); return m;
}
function extrudeAt(scene, shape, color, depth, x, y, z, o = {}) {
  const bevel = o.bevel ?? .02;
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 12, steps: 1,
  });
  if (o.center) geo.translate(0, 0, -depth / 2);
  const m = new T.Mesh(geo, o.material ?? mat(color));
  m.position.set(x, y, z); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ');
  m.castShadow = o.cast ?? true; m.receiveShadow = true; scene.add(m); return m;
}
function segment(scene, color, x1, y1, z1, x2, y2, z2, r = .03, base = r, cast = true) {
  const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2);
  const d = b.clone().sub(a), len = d.length();
  if (len < 1e-4) return null;
  const m = new T.Mesh(new T.CylinderGeometry(r, base, len, 10), mat(color));
  m.position.copy(a).addScaledVector(d, .5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
function pointLight(scene, color, x, y, z, intensity = 2, distance = 8) {
  const light = new T.PointLight(color, intensity, distance, 2);
  light.position.set(x, y, z); scene.add(light); return light;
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
function edgeAt(edges, ax, az) {
  const edge = edges.find(e => Math.abs(e.a.x - ax) < .06 && Math.abs(e.a.z - az) < .06);
  if (!edge) throw new Error(`Missing walkable edge at (${ax}, ${az})`);
  return edge;
}
function cutFor(edge, doors, id) {
  return edgeCutData(edge, doors).cuts.find(c => c.id === id) ?? null;
}
function wallRig(scene, edge, t, inset = .06, y = 0) {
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
  return pair ? Math.atan2(-(pair[1].z - pair[0].z), pair[1].x - pair[0].x) : 0;
}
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
function pointInPoly(px, pz, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > pz) !== (b.z > pz) && px < (b.x - a.x) * (pz - a.z) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

// ---------------------------------------------------------------------------
// Shapes and lathed profiles.
// ---------------------------------------------------------------------------
function archShape(width, height, arch, base = 0) {
  const s = new T.Shape(), hw = width / 2, straight = height - arch;
  s.moveTo(-hw, base); s.lineTo(hw, base); s.lineTo(hw, straight);
  s.quadraticCurveTo(hw, height, 0, height);
  s.quadraticCurveTo(-hw, height, -hw, straight);
  s.lineTo(-hw, base); s.closePath();
  return s;
}
function archRingShape(outerW, outerH, arch, innerW, innerBottom, innerH) {
  const innerArch = Math.max(.04, arch * .72);
  const shape = archShape(outerW, outerH, arch);
  const hole = new T.Path(), hw = innerW / 2;
  hole.moveTo(-hw, innerBottom);
  hole.lineTo(-hw, innerBottom + innerH - innerArch);
  hole.quadraticCurveTo(-hw, innerBottom + innerH, 0, innerBottom + innerH);
  hole.quadraticCurveTo(hw, innerBottom + innerH, hw, innerBottom + innerH - innerArch);
  hole.lineTo(hw, innerBottom); hole.closePath();
  shape.holes.push(hole);
  return shape;
}
function roundRectShape(w, h, r) {
  const s = new T.Shape(), hw = w / 2, hh = h / 2, rr = Math.min(r, hw, hh);
  s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr); s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh); s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr); s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh); s.closePath();
  return s;
}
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
const pillowGeoCache = new Map();
function pillowGeometry(w, h, d, segX = 12, segZ = 14) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${segX}|${segZ}`;
  if (pillowGeoCache.has(key)) return pillowGeoCache.get(key);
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
  pillowGeoCache.set(key, geo); return geo;
}
function pillow(scene, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
  const m = new T.Mesh(pillowGeometry(w, h, d), mat(color, {side: T.DoubleSide}));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ');
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
// A pillow in the rig's local space, parented to the rig group (keeps wrap).
function lPillow(r, color, lx, ly, lz, w, h, d, ry = 0, rx = 0, rz = 0) {
  const m = new T.Mesh(pillowGeometry(w, h, d), mat(color, {side: T.DoubleSide}));
  m.position.set(lx, ly, lz); m.rotation.set(rx, ry, rz, 'YXZ');
  m.castShadow = true; m.receiveShadow = true; r.group.add(m); return m;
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
function heartPath(g, cx, cy, s) {
  g.beginPath(); g.moveTo(cx, cy + s * .62);
  g.bezierCurveTo(cx - s * 1.35, cy - s * .15, cx - s * .5, cy - s * .95, cx, cy - s * .28);
  g.bezierCurveTo(cx + s * .5, cy - s * .95, cx + s * 1.35, cy - s * .15, cx, cy + s * .62);
  g.closePath();
}
function cloverPath(g, cx, cy, s) {
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    const x = cx + Math.cos(a) * s * .55, y = cy + Math.sin(a) * s * .55;
    g.moveTo(x, y);
    g.arc(x, y, s * .5, 0, TAU);
  }
  g.moveTo(cx, cy); g.lineTo(cx + s * .1, cy + s * 1.05);
  g.lineTo(cx - s * .1, cy + s * 1.05); g.closePath();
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
      g.fillStyle = '#a48bcf'; g.beginPath(); g.arc(196, 150, 12, 0, TAU); g.fill(); g.beginPath(); g.arc(210, 136, 8, 0, TAU); g.fill();
      g.strokeStyle = '#f0a04e'; g.lineWidth = 5; g.beginPath(); g.moveTo(180, 48); g.quadraticCurveTo(214, 34, 222, 62); g.stroke();
    }
    g.strokeStyle = '#d7c2a4'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  }));
}
function noteTex(seed, bg, accent) {
  return cached(`note-${seed}-${bg}-${accent}`, () => canvas(128, 150, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = accent; g.fillRect(0, 0, W, 24);
    g.strokeStyle = '#6f6157'; g.lineWidth = 4; g.lineCap = 'round';
    const r = rng(seed * 19 + 3);
    for (let y = 44; y < H - 16; y += 20) {
      const w = 46 + r() * 54; g.beginPath(); g.moveTo(14, y); g.lineTo(14 + w, y); g.stroke();
    }
    g.fillStyle = '#e77f73'; g.beginPath(); g.arc(W - 20, 28, 6, 0, TAU); g.fill();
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
    for (let i = 0; i < 110; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(10,25,20,.055)';
      g.beginPath(); g.ellipse(r() * W, r() * H, 40 + r() * 110, 12 + r() * 40, r() * PI, 0, TAU); g.fill();
    }
    // chalk-wood frame hint along edges
    g.strokeStyle = 'rgba(255,244,216,.20)'; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#fff4d8'; g.font = 'italic bold 62px Georgia, serif'; g.textAlign = 'left';
    g.fillText('Our Water Cycle', 64, 104);
    g.strokeStyle = '#fff4d8'; g.lineWidth = 5; g.beginPath(); g.moveTo(62, 124); g.lineTo(514, 124); g.stroke();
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
    // little chalk notes in the corner
    g.fillStyle = '#fff4d8'; g.font = '28px Georgia, serif';
    g.fillText('★', 820, 420); g.fillText('★', 870, 440);
    g.fillStyle = 'rgba(255,244,216,.16)'; g.fillRect(0, H - 16, W, 16);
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
  return cached(`label-${text}-${bg}`, () => canvas(192, 112, (g, W, H) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill();
    g.strokeStyle = '#fff2d8'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#fff7e6'; g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 34; g.font = `bold ${size}px Georgia, serif`;
    while (g.measureText(text).width > W - 28 && size > 14) { size -= 2; g.font = `bold ${size}px Georgia, serif`; }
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
    } else if (kind === 'book') {
      g.fillStyle = '#fff4de'; g.beginPath(); g.moveTo(48, 74); g.quadraticCurveTo(96, 58, 128, 88); g.quadraticCurveTo(160, 58, 208, 74); g.lineTo(208, 178); g.quadraticCurveTo(160, 164, 128, 192); g.quadraticCurveTo(96, 164, 48, 178); g.closePath(); g.fill();
      g.strokeStyle = '#a16d4e'; g.lineWidth = 7; g.stroke();
      g.beginPath(); g.moveTo(128, 88); g.lineTo(128, 190); g.stroke();
    } else if (kind === 'heart') {
      g.fillStyle = '#ea8f9b'; heartPath(g, 128, 124, 62); g.fill(); g.strokeStyle = '#a16d4e'; g.lineWidth = 8; g.stroke();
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
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function posterTex(kind) {
  return cached('poster-' + kind, () => canvas(512, 384, (g, W, H) => {
    g.fillStyle = '#fff7e6'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#d8c3a2'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
    g.textAlign = 'center'; g.lineCap = g.lineJoin = 'round';
    if (kind === 'wash') {
      g.fillStyle = '#cfe9f1'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#4a7f8f'; g.font = 'bold 56px Georgia, serif'; g.fillText('WASH YOUR HANDS', W / 2, 92);
      for (const [x, y, r] of [[120, 180, 54], [236, 160, 70], [360, 196, 58], [176, 268, 42], [306, 288, 48], [408, 286, 28]]) {
        g.fillStyle = 'rgba(255,255,255,.82)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(120,180,200,.7)'; g.lineWidth = 5; g.stroke();
      }
      g.fillStyle = '#f2c15e'; g.beginPath(); g.roundRect(178, 262, 156, 66, 26); g.fill();
      g.fillStyle = '#e6a65c'; g.beginPath(); g.roundRect(200, 240, 112, 44, 28); g.fill();
    } else if (kind === 'kind') {
      g.fillStyle = '#fff1e1'; g.fillRect(18, 18, W - 36, H - 36);
      const cols = ['#e98a83', '#f3b35b', '#f2d36a', '#8fbf82', '#7fb2d8', '#a48ccf'];
      cols.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, 236, 142 - i * 15, PI, 2 * PI); g.stroke(); });
      g.fillStyle = '#e87f82'; heartPath(g, 176, 288, 26); g.fill(); heartPath(g, 336, 288, 26); g.fill();
      g.fillStyle = '#5b4137'; g.font = 'bold 54px Georgia, serif'; g.fillText('BE KIND', W / 2, 96);
      g.font = 'italic 28px Georgia, serif'; g.fillText('every day, every way', W / 2, 342);
    } else if (kind === 'rules') {
      g.fillStyle = '#f8edd8'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#b06a55'; g.font = 'bold 52px Georgia, serif'; g.fillText('CLASS RULES', W / 2, 86);
      g.fillStyle = '#6b5140'; g.font = '26px Georgia, serif'; g.textAlign = 'left';
      const lines = ['1. Be kind and helpful', '2. Listen when others share', '3. Try your very best', '4. Take care of our room'];
      lines.forEach((line, i) => {
        g.fillStyle = ['#e98a83', '#f3b35b', '#8fbf82', '#7fb2d8'][i]; g.beginPath(); g.arc(58, 142 + i * 46, 9, 0, TAU); g.fill();
        g.fillStyle = '#6b5140'; g.fillText(line, 82, 150 + i * 46);
      });
      g.fillStyle = '#f2c15e'; starPath(g, 438, 300, 28, 13); g.fill();
    } else if (kind === 'read') {
      g.fillStyle = '#e4f2ea'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(96, 160); g.quadraticCurveTo(170, 132, 252, 174); g.quadraticCurveTo(334, 132, 412, 160); g.lineTo(412, 312); g.quadraticCurveTo(334, 286, 252, 326); g.quadraticCurveTo(170, 286, 96, 312); g.closePath(); g.fill();
      g.strokeStyle = '#8a6a52'; g.lineWidth = 8; g.stroke();
      g.beginPath(); g.moveTo(252, 174); g.lineTo(252, 324); g.stroke();
      g.strokeStyle = '#b8c6cf'; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(124, 198 + i * 22); g.lineTo(228, 188 + i * 22); g.moveTo(276, 188 + i * 22); g.lineTo(382, 198 + i * 22); g.stroke(); }
      g.fillStyle = '#4f7f6a'; g.font = 'bold 50px Georgia, serif'; g.fillText('READ, DREAM, GROW', W / 2, 92);
    } else if (kind === 'music') {
      g.fillStyle = '#efe4f6'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#6f588f'; g.font = 'bold 50px Georgia, serif'; g.fillText('MAKE A JOYFUL SOUND', W / 2, 86);
      const cols = ['#e98a83', '#f3b35b', '#f2d36a', '#8fbf82', '#7fb2d8', '#a48ccf'];
      for (let row = 0; row < 3; row++) {
        g.strokeStyle = '#bcabc9'; g.lineWidth = 3;
        for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(46, 138 + row * 62 + l * 8); g.lineTo(W - 46, 138 + row * 62 + l * 8); g.stroke(); }
        for (let i = 0; i < 6; i++) {
          const x = 82 + i * 68, y = 144 + row * 62 + ((i * 3 + row) % 4) * 8 + 8;
          g.fillStyle = cols[(i + row) % cols.length];
          g.beginPath(); g.ellipse(x, y, 13, 9, -.3, 0, TAU); g.fill(); g.fillRect(x + 10, y - 34, 4, 34);
          g.beginPath(); g.moveTo(x + 10, y - 34); g.quadraticCurveTo(x + 34, y - 28, x + 30, y - 12); g.lineWidth = 5; g.strokeStyle = cols[(i + row) % cols.length]; g.stroke();
        }
      }
      g.fillStyle = '#e98a83'; heartPath(g, 448, 322, 20); g.fill();
    } else if (kind === 'art') {
      g.fillStyle = '#fff0e6'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#b9694f'; g.font = 'bold 50px Georgia, serif'; g.fillText('EVERY ARTIST WAS', W / 2, 78); g.fillText('ONCE A BEGINNER', W / 2, 134);
      const splats = [[120, 220, 56, '#e87068'], [210, 270, 42, '#f4c655'], [300, 214, 50, '#8bbf7d'], [388, 274, 44, '#7fb0d8'], [262, 326, 34, '#b498d6']];
      for (const [x, y, r, col] of splats) {
        g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * .72, -.2, 0, TAU); g.fill();
        for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + .4; g.beginPath(); g.arc(x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r * .72 + 14), 6, 0, TAU); g.fill(); }
      }
    } else if (kind === 'sport') {
      g.fillStyle = '#e5f1ef'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#3f747c'; g.font = 'bold 54px Georgia, serif'; g.fillText('GOOD SPORT', W / 2, 90);
      g.font = 'italic bold 38px Georgia, serif'; g.fillText('Play fair · Cheer loud', W / 2, 348);
      g.fillStyle = '#f2c15e'; g.beginPath(); g.moveTo(190, 172); g.lineTo(322, 172); g.lineTo(306, 256); g.quadraticCurveTo(256, 286, 206, 256); g.closePath(); g.fill();
      g.strokeStyle = '#b58a3b'; g.lineWidth = 8; g.stroke();
      g.beginPath(); g.arc(190, 190, 32, PI * .5, PI * 1.5); g.stroke(); g.beginPath(); g.arc(322, 190, 32, -PI * .5, PI * .5); g.stroke();
      g.fillStyle = '#e98a83'; g.fillRect(240, 270, 32, 48); g.fillStyle = '#b9694f'; g.beginPath(); g.roundRect(212, 314, 88, 22, 8); g.fill();
      g.fillStyle = '#f2c15e'; starPath(g, 118, 200, 26, 12); g.fill(); starPath(g, 396, 216, 22, 10); g.fill();
    } else if (kind === 'menu') {
      g.fillStyle = '#fffdf5'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#5f8a8c'; g.font = 'bold 50px Georgia, serif'; g.fillText('THIS WEEK FOR LUNCH', W / 2, 78);
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
      g.font = 'bold 24px Georgia, serif';
      days.forEach((d, i) => {
        const x = 40 + i * 90;
        g.fillStyle = ['#e98a83', '#f3b35b', '#8fbf82', '#7fb2d8', '#a48ccf'][i];
        g.beginPath(); g.roundRect(x, 110, 76, 44, 10); g.fill();
        g.fillStyle = '#fff'; g.fillText(d, x + 38, 140);
        g.fillStyle = 'rgba(110,90,70,.5)';
        for (let l = 0; l < 5; l++) g.fillRect(x + 4, 178 + l * 32, 68 - (l % 2) * 14, 8);
      });
    } else {
      g.fillStyle = '#f4ead8'; g.fillRect(18, 18, W - 36, H - 36);
      g.fillStyle = '#6c5a48'; g.font = 'bold 54px Georgia, serif'; g.fillText(kind === 'lost' ? 'LOST & FOUND' : 'STAR BOARD', W / 2, 86);
      g.fillStyle = '#e98a83'; g.beginPath(); g.roundRect(150, 140, 212, 150, 26); g.fill();
      g.fillStyle = '#f2c15e'; g.beginPath(); g.arc(256, 190, 36, 0, TAU); g.fill();
      g.fillStyle = '#7fb0d8'; g.font = 'italic 30px Georgia, serif'; g.fillText(kind === 'lost' ? 'Ask the office' : 'Keep shining!', W / 2, 340);
    }
  }));
}
function crestTex() {
  return cached('crest', () => canvas(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#3f6f6a'; g.beginPath();
    g.moveTo(128, 12); g.quadraticCurveTo(196, 22, 226, 70); g.lineTo(210, 164); g.quadraticCurveTo(186, 214, 128, 246);
    g.quadraticCurveTo(70, 214, 46, 164); g.lineTo(30, 70); g.quadraticCurveTo(60, 22, 128, 12); g.closePath(); g.fill();
    g.strokeStyle = '#f2c15e'; g.lineWidth = 10; g.stroke();
    g.fillStyle = '#8fc08a'; cloverPath(g, 128, 106, 52); g.fill();
    g.fillStyle = '#9bc9c0'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center';
    g.fillText('CLOVERHOLLOW', 128, 204);
  }));
}
function grainTex(base, seed = 3) {
  return cached(`grain-${base}-${seed}`, () => canvas(256, 256, (g, W, H) => {
    g.fillStyle = css(base); g.fillRect(0, 0, W, H);
    const r = rng(seed * 7 + 11);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,240,208,.14)' : 'rgba(92,56,30,.12)';
      g.lineWidth = 1 + r() * 2.2; const y = r() * H;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 24) g.lineTo(x, y + Math.sin(x * .035 + i * 1.7) * 3.5);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = 'rgba(84,52,28,.10)'; g.lineWidth = 1.5;
      const x = 30 + r() * (W - 60); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 16, H); g.stroke();
    }
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(255,246,222,.16)'); grad.addColorStop(1, 'rgba(72,44,24,.10)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  }));
}
function ovalRugTex(palette, style = 'braid') {
  return cached('rug-' + style + '-' + palette.join('-'), () => canvas(512, 512, (g, W, H) => {
    const cols = palette.map(css), n = cols.length;
    g.fillStyle = cols[0]; g.fillRect(0, 0, W, H);
    const rings = n + 1;
    for (let i = 0; i < rings; i++) {
      const f = 1 - i / rings * .9;
      g.fillStyle = cols[i % n];
      g.beginPath(); g.arc(256, 256, 252 * f, 0, TAU); g.fill();
      // braided stitch band
      g.strokeStyle = 'rgba(255,250,236,.34)'; g.lineWidth = 3.5; g.setLineDash([9, 11]);
      g.beginPath(); g.arc(256, 256, 248 * f, 0, TAU); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(80,55,38,.15)'; g.lineWidth = 2;
      g.beginPath(); g.arc(256, 256, 252 * f + 1, 0, TAU); g.stroke();
    }
    const cx = 256, cy = 256, rc = 252 * .16;
    if (style === 'sun') {
      g.fillStyle = cols[(n - 1) % n]; g.beginPath(); g.arc(cx, cy, rc * 1.15, 0, TAU); g.fill();
      g.strokeStyle = cols[1 % n]; g.lineWidth = 4;
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.arc(cx + Math.cos(a) * rc * 1.4, cy + Math.sin(a) * rc * 1.4, rc * .34, 0, TAU); g.stroke(); }
    } else if (style === 'clover') {
      g.fillStyle = cols[1 % n]; cloverPath(g, cx, cy - 8, rc * .76); g.fill();
    } else {
      g.fillStyle = 'rgba(255,247,232,.55)'; starPath(g, cx, cy, rc * .95, rc * .44); g.fill();
      g.fillStyle = cols[0]; g.beginPath(); g.arc(cx, cy, rc * .28, 0, TAU); g.fill();
    }
    // subtle woven scuffs
    const r = rng(19);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,250,235,.10)' : 'rgba(92,62,42,.08)';
      g.beginPath(); g.ellipse(r() * W, r() * H, 8 + r() * 26, 2 + r() * 4, r() * PI, 0, TAU); g.fill();
    }
  }));
}
function runnerTex(palette, style = 'diamond') {
  return cached('runner-' + style + '-' + palette.join('-'), () => canvas(512, 256, (g, W, H) => {
    const cols = palette.map(css), n = cols.length;
    g.fillStyle = cols[0]; g.fillRect(0, 0, W, H);
    g.fillStyle = cols[1]; g.fillRect(14, 14, W - 28, H - 28);
    g.fillStyle = cols[0]; g.fillRect(24, 24, W - 48, H - 48);
    g.fillStyle = cols[1]; g.fillRect(40, 40, W - 80, H - 80);
    if (style === 'stripe') {
      for (let x = 44; x < W - 44; x += 46) {
        g.fillStyle = cols[2 + ((x / 46) | 0) % (n - 2)];
        g.beginPath(); g.moveTo(x, 44); g.lineTo(x + 22, H / 2); g.lineTo(x, H - 44); g.lineTo(x + 38, H - 44); g.lineTo(x + 16, H / 2); g.lineTo(x + 38, 44); g.closePath(); g.fill();
      }
    } else {
      for (let x = 70; x < W - 50; x += 92) {
        g.fillStyle = cols[(2 + (x / 92) | 0) % n];
        g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + 38, 76); g.lineTo(x + 76, H / 2); g.lineTo(x + 38, H - 76); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,248,232,.7)'; g.beginPath(); g.moveTo(x + 38, H / 2 - 26); g.lineTo(x + 56, H / 2); g.lineTo(x + 38, H / 2 + 26); g.lineTo(x + 20, H / 2); g.closePath(); g.fill();
      }
      g.fillStyle = cols[2 % n]; g.fillRect(24, 24, 16, H - 48); g.fillRect(W - 40, 24, 16, H - 48);
    }
    g.strokeStyle = 'rgba(255,248,234,.45)'; g.lineWidth = 3; g.setLineDash([8, 8]);
    g.strokeRect(30, 30, W - 60, H - 60); g.setLineDash([]);
    const r = rng(23);
    for (let i = 0; i < 50; i++) { g.fillStyle = i % 2 ? 'rgba(255,248,232,.10)' : 'rgba(80,55,38,.07)'; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 26, 2 + r() * 3, 0, 0, TAU); g.fill(); }
  }));
}
function corridorTex(tint = '#ffe2b0') {
  return cached('corridor-' + tint, () => canvas(256, 384, (g, W, H) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#fff4d6'); grad.addColorStop(.55, tint); grad.addColorStop(1, '#e8b98a');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // glowing far doorway
    g.fillStyle = 'rgba(255,252,235,.85)'; g.beginPath(); g.moveTo(78, H); g.lineTo(78, 154); g.quadraticCurveTo(128, 84, 178, 154); g.lineTo(178, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(168,118,78,.5)'; g.lineWidth = 8; g.stroke();
    // hallway floor & runner
    g.fillStyle = 'rgba(210,160,112,.8)'; g.fillRect(0, H - 96, W, 96);
    g.fillStyle = 'rgba(236,190,146,.9)'; g.beginPath(); g.moveTo(96, H); g.lineTo(112, H - 96); g.lineTo(144, H - 96); g.lineTo(160, H); g.closePath(); g.fill();
    // side walls wainscot hint
    g.fillStyle = 'rgba(196,144,102,.35)'; g.fillRect(0, 222, 42, H - 222); g.fillRect(W - 42, 222, 42, H - 222);
    g.fillStyle = 'rgba(255,236,190,.55)'; g.beginPath(); g.arc(46, 140, 16, 0, TAU); g.fill(); g.beginPath(); g.arc(W - 46, 140, 16, 0, TAU); g.fill();
  }));
}
function courtTex() {
  return cached('court', () => canvas(768, 1152, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    // soft painted zones
    g.fillStyle = 'rgba(232,143,124,.26)'; g.fillRect(W / 2 - 150, H - 330, 300, 330);
    g.fillStyle = 'rgba(127,180,184,.20)'; g.beginPath(); g.arc(W / 2, H / 2, 120, 0, TAU); g.fill();
    g.fillStyle = 'rgba(246,213,145,.14)'; g.fillRect(30, H / 2 - 8, W - 60, 16);
    const line = (draw, width = 11, alpha = .92) => {
      g.strokeStyle = 'rgba(110,72,46,.28)'; g.lineWidth = width + 4; draw(); g.stroke();
      g.strokeStyle = `rgba(255,248,230,${alpha})`; g.lineWidth = width; draw(); g.stroke();
    };
    line(() => { g.beginPath(); g.roundRect(30, 30, W - 60, H - 60, 22); });
    line(() => { g.beginPath(); g.moveTo(30, H / 2); g.lineTo(W - 30, H / 2); });
    line(() => { g.beginPath(); g.arc(W / 2, H / 2, 112, 0, TAU); });
    line(() => { g.beginPath(); g.roundRect(W / 2 - 148, H - 326, 296, 300, 14); });
    line(() => { g.beginPath(); g.arc(W / 2, H - 326, 122, 0, TAU); });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const y = H - 286 + i * 64; line(() => { g.beginPath(); g.moveTo(W / 2 + s * 148, y); g.lineTo(W / 2 + s * 176, y); }, 8, .82);
    }
    line(() => { g.beginPath(); g.arc(W / 2, H - 66, 392, PI * 1.1, PI * 1.9); }, 10);
    line(() => { g.beginPath(); g.arc(W / 2, H - 140, 46, 0, TAU); }, 8, .82);
    // center clover + wildcat paw motif
    g.save(); g.translate(W / 2, H / 2);
    g.fillStyle = 'rgba(255,246,228,.5)'; cloverPath(g, 0, -6, 40); g.fill();
    g.fillStyle = 'rgba(232,143,124,.75)';
    g.beginPath(); g.ellipse(0, 8, 20, 16, 0, 0, TAU); g.fill();
    for (const [ox, oy] of [[-22, -10], [-8, -22], [8, -22], [22, -10]]) { g.beginPath(); g.ellipse(ox, oy, 8, 10, 0, 0, TAU); g.fill(); }
    g.restore();
    g.fillStyle = 'rgba(255,244,224,.72)'; g.font = 'italic bold 46px Georgia, serif'; g.textAlign = 'center';
    g.save(); g.translate(W / 2, H - 58); g.fillText('CLOVERHOLLOW GYM', 0, 0); g.restore();
    const r = rng(9); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,246,226,.07)'; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 40, 3 + r() * 10, r() * PI, 0, TAU); g.fill(); }
  }));
}
function backboardTex() {
  return cached('backboard', () => canvas(512, 384, (g, W, H) => {
    g.fillStyle = '#fff8ea'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#dd866d'; g.lineWidth = 22; g.strokeRect(16, 16, W - 32, H - 32);
    g.strokeStyle = '#e07e5f'; g.lineWidth = 14; g.strokeRect(W / 2 - 82, H - 182, 164, 150);
    g.fillStyle = '#3f747c'; g.font = 'bold 56px Georgia, serif'; g.textAlign = 'center'; g.fillText('WILDCATS', W / 2, 70);
    g.fillStyle = '#e07e5f'; cloverPath(g, W / 2, 212, 26); g.fill();
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 0; y < H; y += 9) g.fillRect(0, y, W, 2);
  }));
}
function scoreboardTex() {
  return cached('scoreboard', () => canvas(512, 256, (g, W, H) => {
    g.fillStyle = '#2f3440'; g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill();
    g.strokeStyle = '#c79655'; g.lineWidth = 10; g.stroke();
    g.fillStyle = '#ffe58a'; g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center';
    g.fillText('HOME', 132, 56); g.fillText('GUEST', 380, 56);
    g.fillStyle = '#ff9d5c'; g.font = 'bold 108px "Courier New", monospace';
    g.fillText('42', 132, 158); g.fillStyle = '#9fe3fb'; g.fillText('38', 380, 158);
    g.fillStyle = '#ffe58a'; g.font = 'bold 38px Georgia, serif'; g.fillText(':', 256, 138);
    g.fillStyle = '#ffd8a0'; g.font = 'italic 30px Georgia, serif'; g.fillText('CLOVERHOLLOW WILDCATS', 256, 218);
  }));
}
function globeTex() {
  return cached('globe', () => canvas(256, 128, (g, W, H) => {
    g.fillStyle = '#8fc2d8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#9fc47f';
    for (const [x, y, rx, ry] of [[40, 50, 34, 22], [92, 82, 30, 26], [150, 44, 36, 20], [204, 78, 30, 26], [118, 112, 24, 14]]) {
      g.beginPath(); g.ellipse(x, y, rx, ry, .2, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2;
    for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  }));
}
function chalkBoardMini(title, lines, bg = '#3f5a4e') {
  return cached('mini-' + title, () => canvas(384, 256, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff4dc'; g.font = 'italic bold 40px Georgia, serif'; g.textAlign = 'left';
    g.fillText(title, 26, 56);
    g.strokeStyle = '#fff4dc'; g.lineWidth = 3; g.beginPath(); g.moveTo(24, 70); g.lineTo(W - 24, 70); g.stroke();
    g.font = '26px Georgia, serif'; g.fillStyle = '#ffe7b4';
    lines.forEach((line, i) => g.fillText(line, 28, 116 + i * 40));
  }));
}

// ---------------------------------------------------------------------------
// Shared decor builders.
// ---------------------------------------------------------------------------
const SIGN_STYLE = {bg: '#3f5a4e', ink: '#4c3b32', paper: '#fff3d6'};
function mountSign(scene, edge, t, y, text, o = {}) {
  const p = edgePoint(edge, t, o.inset ?? .12);
  return sign(scene, text, p.x, y, p.z, o.ry ?? edge.ry, {
    w: o.w ?? 2.6, h: o.h ?? .46, bg: o.bg ?? SIGN_STYLE.bg, ink: o.ink ?? SIGN_STYLE.ink,
    paper: o.paper ?? SIGN_STYLE.paper, post: false, cast: false,
  });
}
function camFaceYaw(x, z, bounds) {
  return Math.atan2(bounds.cx - x, 12.5);
}
function cutawayDoor(scene, edge, cut, text, o = {}) {
  const width = Math.max(2.0, Math.min(o.maxWidth ?? 3.6, cut.width - (o.trim ?? .4)));
  const outerH = o.height ?? 2.5, arch = o.arch ?? .48;
  const p = edgePoint(edge, cut.center, o.inset ?? .02);
  const r = rig(scene, p.x, p.z, edge.ry, 0);
  const signH = o.signH ?? .46, signW = o.signW ?? Math.min(3.0, Math.max(2.25, text.length * .24));
  // Arch frame, plinth blocks and a lighter inner beading.
  const ring = archRingShape(width + .46, outerH, arch + .12, width, .02, outerH - .08);
  r.extrude(ring, o.color ?? C.oak, .2, 0, 0, -.02, {center: true, bevel: .028, cast: false});
  const beading = archRingShape(width + .16, outerH - .12, arch, width, .03, outerH - .24);
  r.extrude(beading, o.accent ?? C.oakLight, .06, 0, .04, .09, {center: false, bevel: .012, cast: false});
  for (const s of [-1, 1]) {
    r.lathe(C.oakDark, s * (width / 2 + .16), 0, .03, [[0, 0], [.15, 0], [.15, .1], [.12, .14], [.13, .3], [.11, .36], [0, .36]], {segments: 14});
    r.ball(C.brass, s * (width / 2 + .16), .42, .06, .07, .07, .07, false);
  }
  // Keystone with a tiny carved clover.
  r.box(C.oakDark, 0, outerH - .04, .09, .34, .3, .14, .05, false);
  r.ball(C.brass, 0, outerH - .03, .18, .07, .07, .05, false);
  // Bright warm passage beyond so the doorway reads as an exit, never a blank panel.
  r.panel(corridorTex(o.tint ?? '#ffe2b0'), 0, outerH / 2 - .02, -.13, width - .06, outerH - .16, {basic: true});
  // Threshold boards and a soft mat spilling into the room.
  r.box(C.oakDark, 0, .04, -.12, width + .3, .08, .55, .04, false);
  r.box(C.oak, 0, .052, .2, width - .1, .05, .5, .05, false);
  r.box(o.mat ?? C.mint, 0, .085, .52, width - .55, .05, .72, .12, false);
  r.box(C.butter, 0, .098, .52, width - .9, .028, .34, .1, false);
  // Sign mounted over the arch; optional camera-facing board for side exits.
  const signWorld = r.world(0, .16);
  const yaw = o.faceCamera ? camFaceYaw(signWorld.x, signWorld.z, o.bounds) : edge.ry;
  const signY = outerH + .07 + signH / 2;
  // Backing plaque so the sign has thickness from every angle.
  const bgMesh = soft(scene, C.oakDark, signWorld.x, signY, signWorld.z, signW + .16, signH + .16, .11, .06, yaw, false);
  bgMesh.castShadow = false;
  sign(scene, text, signWorld.x + Math.sin(yaw) * .07, signY, signWorld.z + Math.cos(yaw) * .07, yaw, {
    w: signW, h: signH, bg: o.bg ?? SIGN_STYLE.bg, ink: o.ink ?? SIGN_STYLE.ink,
    paper: o.paper ?? SIGN_STYLE.paper, post: false, cast: false,
  });
  // Little brass hangers tying sign to the arch crown.
  const tx = Math.cos(yaw), tz = -Math.sin(yaw);
  for (const s of [-1, 1]) {
    const hx = signWorld.x + tx * s * signW * .3, hz = signWorld.z + tz * s * signW * .3;
    segment(scene, C.brassDark, hx, outerH - .06, hz, hx, signY - signH / 2 - .04, hz, .026, .026, false);
  }
  return {r, width};
}
function bladeSign(scene, x, y, z, yaw, text, o = {}) {
  const w = o.w ?? 2.2, h = o.h ?? .44;
  soft(scene, C.oakDark, x, y, z, w + .14, h + .14, .1, .06, yaw, false);
  sign(scene, text, x + Math.sin(yaw) * .07, y, z + Math.cos(yaw) * .07, yaw, {
    w, h, bg: o.bg ?? SIGN_STYLE.bg, ink: o.ink ?? SIGN_STYLE.ink, paper: o.paper ?? SIGN_STYLE.paper, post: false, cast: false,
  });
}
function frameArt(r, tex, lx, ly, lz, w, h, frameColor = C.oakDark, tilt = 0) {
  r.box(frameColor, lx, ly, lz + .035, w + .14, h + .14, .07, .03, false);
  r.box(C.paper, lx, ly, lz + .075, w + .02, h + .02, .02, .015, false);
  return r.panel(tex, lx, ly, lz + .095, w, h, {rz: tilt, cast: false});
}
function pinPaper(r, tex, lx, ly, lz, w, h, tilt = 0, pinColor = C.red) {
  r.panel(tex, lx, ly, lz, w, h, {rz: tilt, cast: false});
  r.ball(pinColor, lx + Math.sin(tilt) * (h / 2 - .05), ly + h / 2 - .04, lz + .02, .035, .035, .025, false);
}
function corkBoard(scene, edge, t, y, w, h, papers, o = {}) {
  const r = wallRig(scene, edge, t, o.inset ?? .08, 0);
  const frame = o.frame ?? C.oakDark;
  r.box(frame, 0, y, .045, w + .24, h + .24, .1, .055, false);
  r.box(C.oakLight, 0, y, .08, w + .1, h + .1, .05, .035, false);
  r.box(C.cork, 0, y, .105, w, h, .035, .02, false);
  r.panel(corkTex(), 0, y, .13, w - .04, h - .04, {cast: false});
  for (const p of papers ?? []) pinPaper(r, p.tex, p.x, y + p.y, .15 + (p.z ?? 0), p.w, p.h, p.tilt ?? 0, p.pin ?? C.red);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) r.ball(C.brass, sx * (w / 2 - .05), y + sy * (h / 2 - .05), .16, .032, .032, .026, false);
  if (o.title) {
    sign(scene, o.title, ...(() => { const p = r.world(0, .12); return [p.x, y + h / 2 + .34, p.z]; })(), edge.ry, {
      w: Math.min(o.titleW ?? 2.2, w + .4), h: .4, bg: o.bg ?? '#3f5a4e', ink: o.ink ?? '#4c3b32', paper: o.paper ?? '#fff3d6', post: false, cast: false,
    });
  }
  return r;
}
function artClothesline(r, x0, x1, y, kinds, o = {}) {
  const z = o.z ?? .12, sag = o.sag ?? .18, n = Math.max(2, kinds.length);
  const yAt = u => y - Math.sin(Math.max(0, Math.min(1, u)) * PI) * sag;
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs;
    const xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = yAt(u0), yb = yAt(u1);
    const len = Math.hypot(xb - xa, yb - ya);
    const m = r.box(0xa9866d, (xa + xb) / 2, (ya + yb) / 2, z, len, .02, .02, .009, false);
    m.rotation.z = Math.atan2(yb - ya, xb - xa);
  }
  kinds.forEach((kind, i) => {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, yy = yAt(u) - (o.h ?? .33) / 2 - .04;
    pinPaper(r, drawingTex(kind), x, yy, z + .035, o.w ?? .42, o.h ?? .33, ((i % 3) - 1) * .05, i % 2 ? C.brass : C.red);
    r.box(C.oakDark, x, yAt(u) - .035, z + .015, .07, .12, .045, .018, false).rotation.z = ((i % 3) - 1) * .06;
  });
}
function bunting(r, x0, x1, y, colors = [C.mint, C.coral, C.butter, C.plum, C.sky], o = {}) {
  const z = o.z ?? .14, sag = o.sag ?? .26, n = o.count ?? Math.max(4, Math.round(Math.abs(x1 - x0) / .46));
  const yAt = u => y - Math.sin(Math.max(0, Math.min(1, u)) * PI) * sag;
  for (let i = 0; i < 16; i++) {
    const u0 = i / 16, u1 = (i + 1) / 16, xa = x0 + (x1 - x0) * u0, xb = x0 + (x1 - x0) * u1, ya = yAt(u0), yb = yAt(u1);
    const seg = r.box(0xb09078, (xa + xb) / 2, (ya + yb) / 2, z, Math.hypot(xb - xa, yb - ya), .02, .02, .008, false);
    seg.rotation.z = Math.atan2(yb - ya, xb - xa);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, yy = yAt(u) - .16;
    const flag = r.ball(colors[i % colors.length], x, yy, z + .015, .135, .2, .035, false);
    flag.rotation.z = ((i % 3) - 1) * .07;
  }
}
function stringLights(r, x0, x1, y, colors = [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], o = {}) {
  const z = o.z ?? .16, sag = o.sag ?? .22, n = Math.max(4, Math.round(Math.abs(x1 - x0) / .5));
  const yAt = u => y - Math.sin(u * PI) * sag;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u;
    const bulb = r.ball(colors[i % colors.length], x, yAt(u), z, .07, .085, .07, false);
    bulb.material = new T.MeshBasicMaterial({color: colors[i % colors.length]});
    if (i > 0) {
      const u0 = (i - 1) / n, xa = x0 + (x1 - x0) * u0;
      const seg = r.box(0x9b765d, (xa + x) / 2, (yAt(u0) + yAt(u)) / 2 + .03, z - .02, Math.abs(x - xa), .018, .018, .006, false);
      seg.rotation.z = Math.atan2(yAt(u) - yAt(u0), x - xa);
    }
  }
}
function wallClock(r, lx, ly, lz, size = .62) {
  r.torus(C.oakDark, lx, ly, lz, size / 2 + .025, .045, null, false);
  r.ball(C.paper, lx, ly, lz - .02, size / 2, size / 2, .07, false);
  r.panel(clockTex(), lx, ly, lz + .02, size, size, {cast: false});
}
function trophyCup(r, lx, ly, lz, size = 1, metal = C.brass, ribbon = null) {
  const s = size;
  r.lathe(C.walnut, lx, ly, lz, [[0, 0], [.15 * s, 0], [.15 * s, .05 * s], [.1 * s, .09 * s], [.06 * s, .13 * s], [0, .13 * s]], {segments: 14});
  r.lathe(metal, lx, ly + .1 * s, lz, [[.045 * s, 0], [.03 * s, .06 * s], [.06 * s, .22 * s], [.12 * s, .3 * s], [.16 * s, .42 * s], [.155 * s, .44 * s]], {segments: 16});
  r.torus(metal, lx, ly + .54 * s, lz, .155 * s, .022 * s, {rx: PI / 2}, false);
  r.ball(metal, lx, ly + .54 * s, lz, .15 * s, .03 * s, .15 * s, false);
  for (const side of [-1, 1]) {
    const handle = r.torus(metal, lx + side * .185 * s, ly + .47 * s, lz, .085 * s, .022 * s, {ry: side * .18}, false);
    handle.scale.set(1, 1.15, 1);
  }
  if (ribbon !== null) {
    r.box(ribbon, lx + .08 * s, ly + .32 * s, lz + .11 * s, .07 * s, .24 * s, .025 * s, .014, false);
    r.box(ribbon, lx + .17 * s, ly + .45 * s, lz + .11 * s, .17 * s, .065 * s, .02 * s, .012, false).rotation.z = .35;
  }
}
function pottedPlant(scene, x, z, o = {}) {
  const s = o.s ?? 1, pot = o.pot ?? C.coral, baseY = o.y ?? 0;
  const pr = .27 * s, ph = .44 * s;
  latheAt(scene, pot, x, baseY, z, [
    [0, 0], [pr * .72, 0], [pr * .86, ph * .1], [pr * .98, ph * .72], [pr * 1.08, ph * .86],
    [pr * 1.05, ph], [pr * .88, ph * .97], [pr * .8, ph * .86], [0, ph * .84],
  ], {segments: 18});
  const rim = new T.Mesh(new T.TorusGeometry(pr * .97, .035 * s, 6, 20), mat(pot === C.coral ? C.oakDark : C.coral));
  rim.rotation.x = PI / 2; rim.position.set(x, baseY + ph * .95, z); rim.castShadow = true; scene.add(rim);
  ball(scene, 0x6b4a36, x, baseY + ph * .86, z, pr * .78, .035 * s, pr * .78, false);
  const leafCols = [C.leafDark, C.leaf, 0x94bd78, 0x6f9f67];
  const r = rng(Math.round((x + z) * 97) + 5);
  const leaves = o.leaves ?? 7;
  for (let i = 0; i < leaves; i++) {
    const ang = i * 2.35 + r() * .6, rad = (.13 + (i % 3) * .09) * s + r() * .04;
    const bx = x + Math.sin(ang) * rad * .5, bz = z + Math.cos(ang) * rad * .5;
    const ex = x + Math.sin(ang) * rad * 1.6, ez = z + Math.cos(ang) * rad * 1.25;
    const ey = baseY + ph + (.24 + (i % 4) * .15 + r() * .08) * s;
    segment(scene, 0x5f8f4f, bx, baseY + ph * .8, bz, ex, ey, ez, .022 * s, .026 * s, false);
    const leaf = ball(scene, leafCols[i % leafCols.length], ex, ey, ez, .19 * s, .075 * s, .32 * s, false);
    leaf.rotation.set(-.4 - (i % 3) * .12, ang, Math.sin(ang) * .34);
  }
  ball(scene, leafCols[1], x, baseY + ph + .32 * s, z, .2 * s, .26 * s, .2 * s, true);
  if (o.blooms) {
    o.blooms.forEach((col, i) => {
      const ang = i * 1.9 + .4, rad = .2 * s;
      const ex = x + Math.sin(ang) * rad, ez = z + Math.cos(ang) * rad * .8, ey = baseY + ph + (.46 + (i % 3) * .14) * s;
      segment(scene, 0x5f8f4f, x, baseY + ph + .2 * s, z, ex, ey, ez, .016 * s, .02 * s, false);
      ball(scene, col, ex, ey, ez, .085 * s, .075 * s, .085 * s, false);
      ball(scene, 0xfff3c7, ex, ey + .015 * s, ez, .032 * s, .03 * s, .032 * s, false);
    });
  }
  if (o.shadow !== false) shadow(scene, x, z, pr * 3.4, pr * 2.8, .028);
  return {height: ph + .5 * s};
}
function vaseFlowers(scene, x, y, z, s = 1, colors = [C.pink, C.butter, C.lavender]) {
  latheAt(scene, 0xbfe0dc, x, y, z, [[0, 0], [.09 * s, 0], [.13 * s, .08 * s], [.15 * s, .24 * s], [.1 * s, .34 * s], [.12 * s, .4 * s], [0, .4 * s]], {segments: 16});
  colors.forEach((col, i) => {
    const a = i * 2.1 + .5, r = .16 * s;
    const ex = x + Math.sin(a) * r, ez = z + Math.cos(a) * r * .8, ey = y + (.62 + (i % 2) * .1) * s;
    segment(scene, 0x6f9e63, x, y + .36 * s, z, ex, ey, ez, .018 * s, .02 * s, false);
    ball(scene, col, ex, ey, ez, .095 * s, .08 * s, .095 * s, false);
    ball(scene, 0xfff4c9, ex, ey + .01 * s, ez, .035 * s, .03 * s, .035 * s, false);
    ball(scene, 0x7eae72, ex - Math.sin(a) * .06 * s, y + .46 * s, ez - Math.cos(a) * .05 * s, .07 * s, .05 * s, .12 * s, false).rotation.y = a;
  });
}
function ovalRug(scene, x, z, rx, rz, palette, style = 'braid', y = .022) {
  const base = new T.Mesh(new T.CircleGeometry(1, 52), mat(palette[0]));
  base.rotation.x = -PI / 2; base.position.set(x, .006, z); base.scale.set(rx * 1.03, rz * 1.05, 1); base.receiveShadow = true; scene.add(base);
  const top = new T.Mesh(new T.CircleGeometry(1, 56), new T.MeshLambertMaterial({map: ovalRugTex(palette, style)}));
  top.rotation.x = -PI / 2; top.position.set(x, y, z); top.scale.set(rx, rz, 1); top.receiveShadow = true; scene.add(top);
  return top;
}
function runnerRug(scene, cx, cz, w, d, ry, palette, style = 'diamond', y = .022) {
  const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; scene.add(g);
  const base = new T.Mesh(rboxGeo(w + .26, .03, d + .26, .14), mat(palette[0]));
  base.position.y = .014; base.receiveShadow = true; g.add(base);
  const trim = new T.Mesh(rboxGeo(w + .1, .018, d + .1, .12), mat(palette[1])); trim.position.y = .022; g.add(trim);
  const top = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({map: runnerTex(palette, style)}));
  top.rotation.x = -PI / 2; top.position.y = trim.position.y + .011; top.receiveShadow = true; g.add(top);
  return g;
}
function floorDecal(scene, tex, x, z, w, d, ry = 0, y = .017) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({map: tex, transparent: true, depthWrite: false, side: T.DoubleSide}));
  m.position.set(x, y, z); m.rotation.set(-PI / 2, ry, 0, 'YXZ'); // yaw applied in plane
  m.receiveShadow = false; m.renderOrder = 2; scene.add(m); return m;
}
function medallionTex() {
  return cached('medallion', () => canvas(512, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const cx = 256, cy = 256;
    g.fillStyle = 'rgba(63,111,106,.82)'; g.beginPath(); g.arc(cx, cy, 240, 0, TAU); g.fill();
    g.strokeStyle = '#f2d99f'; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, 222, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,246,224,.5)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 188, 0, TAU); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      g.strokeStyle = 'rgba(255,240,205,.55)'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.lineTo(cx + Math.cos(a) * 208, cy + Math.sin(a) * 208); g.stroke();
      g.fillStyle = 'rgba(242,217,159,.85)'; g.beginPath(); g.arc(cx + Math.cos(a + PI / 8) * 150, cy + Math.sin(a + PI / 8) * 150, 10, 0, TAU); g.fill();
    }
    g.fillStyle = '#f3e6c4'; g.beginPath(); g.arc(cx, cy, 90, 0, TAU); g.fill();
    g.fillStyle = '#6fa561'; cloverPath(g, cx, cy - 8, 58); g.fill();
    g.strokeStyle = '#3f6f6a'; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, 90, 0, TAU); g.stroke();
  }));
}
function pendantLamp(scene, x, z, o = {}) {
  const y = o.y ?? 3.08, topY = o.topY ?? 4.9, r = o.r ?? .36, color = o.color ?? C.butter;
  const rodLen = Math.max(.2, topY - (y + r * .9));
  rod(scene, o.cord ?? C.ink, x, topY - rodLen / 2, z, .018, rodLen, .022, false);
  const capY = y + r * .62;
  latheAt(scene, color, x, capY - .14, z, [[0, 0], [r * .18, 0], [r * .32, .06], [r * .6, .16], [r * .88, .3], [r, .38]], {segments: 20, material: mat(color, {side: T.DoubleSide})});
  const rim = new T.Mesh(new T.TorusGeometry(r * .99, .032, 6, 22), mat(o.rim ?? C.brassDark));
  rim.rotation.x = PI / 2; rim.position.set(x, y, z); scene.add(rim);
  ball(scene, C.brassDark, x, topY - .03, z, .05, .06, .05, false);
  const bulb = new T.Mesh(new T.SphereGeometry(.1, 12, 8), new T.MeshBasicMaterial({color: 0xfff3c4}));
  bulb.position.set(x, y + .06, z); scene.add(bulb);
  const halo = new T.Mesh(new T.SphereGeometry(.23, 12, 8), new T.MeshBasicMaterial({color: 0xffe6a8, transparent: true, opacity: .26, depthWrite: false}));
  halo.position.set(x, y + .06, z); scene.add(halo);
  if (o.light) pointLight(scene, 0xffdfa8, x, y - .12, z, o.light, o.distance ?? 12);
}
function wallSconce(r, lx, ly, lz, o = {}) {
  r.box(C.brassDark, lx, ly, lz + .03, .16, .26, .06, .03, false);
  r.rod(C.brassDark, lx, ly - .02, lz + .14, .03, .26, .035, false, {rx: PI / 2});
  latheAt(r.group, o.color ?? C.creamWarm, lx, ly + .04, lz + .26, [[0, 0], [.13 * (o.s ?? 1), 0], [.16 * (o.s ?? 1), .1], [.11 * (o.s ?? 1), .22], [.05 * (o.s ?? 1), .26], [0, .26]], {segments: 16, cast: false, material: mat(o.color ?? C.creamWarm, {side: T.DoubleSide})});
  const bulb = r.ball(0xfff3c4, lx, ly + .12, lz + .26, .085, .1, .085, false);
  bulb.material = new T.MeshBasicMaterial({color: 0xfff3c4});
}
function deskLamp(scene, x, y, z, o = {}) {
  const s = o.s ?? 1, color = o.color ?? C.teal, dir = o.dir ?? 1;
  latheAt(scene, C.brassDark, x, y, z, [[0, 0], [.13 * s, 0], [.14 * s, .045 * s], [.06 * s, .08 * s], [.035 * s, .1 * s], [0, .1 * s]], {segments: 16});
  segment(scene, C.brassDark, x, y + .08 * s, z, x + dir * .04 * s, y + .42 * s, z, .028 * s);
  segment(scene, C.brassDark, x + dir * .04 * s, y + .42 * s, z, x + dir * .26 * s, y + .52 * s, z, .026 * s);
  const sh = new T.Mesh(new T.ConeGeometry(.2 * s, .22 * s, 18, 1, true), mat(color, {side: T.DoubleSide}));
  sh.position.set(x + dir * .28 * s, y + .5 * s, z); sh.rotation.z = dir * .25; sh.castShadow = false; scene.add(sh);
  const bulb = new T.Mesh(new T.SphereGeometry(.065 * s, 10, 7), new T.MeshBasicMaterial({color: 0xfff3c4}));
  bulb.position.set(x + dir * .27 * s, y + .43 * s, z); scene.add(bulb);
  if (o.light) pointLight(scene, 0xffdfa8, x + dir * .2 * s, y + .42 * s, z + .1, o.light, o.distance ?? 4);
}
function bookRow(r, x0, x1, y, z, colors, o = {}) {
  const depth = o.d ?? .3, maxH = o.maxH ?? .34, minH = o.minH ?? .2, seed = o.seed ?? 1;
  let x = x0, i = 0;
  const rnd = rng(seed * 13 + 5);
  while (x < x1 - .07) {
    const bw = Math.min(.11 + (i % 3) * .035, x1 - x);
    const bh = minH + ((i * 5 + seed * 3) % 5) / 4 * (maxH - minH);
    const col = colors[(i * 3 + seed) % colors.length];
    const lean = (i % 7 === 5) ? .16 : 0;
    const m = r.box(col, x + bw / 2, y + bh / 2, z, bw, bh, depth, .025, false);
    if (lean) m.rotation.z = -lean;
    if (i % 3 === 0) r.box(C.paper, x + bw / 2, y + bh * .72, z + depth / 2 + .006, bw * .74, .035, .012, .006, false);
    if (i % 4 === 1) r.box(C.brass, x + bw / 2, y + bh * .3, z + depth / 2 + .006, bw * .74, .02, .012, .006, false);
    x += bw + (lean ? .06 : .022); i++;
    if (i % 9 === 8) x += .12;
  }
}
function bookStack(r, lx, y, lz, count, colors, o = {}) {
  const w = o.w ?? .62, d = o.d ?? .44, thick = o.thick ?? .075;
  for (let i = 0; i < count; i++) {
    const ry = ((i % 3) - 1) * .13 + (o.tilt ?? 0);
    r.box(colors[(i + (o.seed ?? 0)) % colors.length], lx + (i % 2 ? .02 : -.02), y + thick / 2 + i * thick, lz, w - i * .04, thick, d - i * .025, .025, false).rotation.y = ry;
    r.box(C.paper, lx + (i % 2 ? .02 : -.02), y + thick / 2 + i * thick, lz + .01, w - i * .04 - .05, thick * .6, d - i * .025 - .01, .015, false).rotation.y = ry;
  }
}
function bookStackAt(scene, x, y, z, count, colors, o = {}) {
  bookStack(rig(scene, x, z, o.ry ?? 0, 0), 0, y, 0, count, colors, o);
}
function wallShelf(scene, edge, t, y, w, o = {}) {
  const r = wallRig(scene, edge, t, o.inset ?? .1, 0);
  r.box(o.color ?? C.oakDark, 0, y, .2, w, .09, .42, .035, false);
  r.box(o.lip ?? C.oak, 0, y + .055, .38, w, .06, .07, .02, false);
  for (const s of [-1, 1]) r.box(C.brassDark, s * (w / 2 - .14), y - .13, .16, .07, .2, .28, .03, false);
  return r;
}

// ---------------------------------------------------------------------------
// SCHOOL HALLWAY
// ---------------------------------------------------------------------------
function buildSchool(scene, area, ctx) {
  const {doors, props, bounds} = ctx;
  const e0 = edgeAt(ctx.edges, -22.11, 0.61);   // low north-west wall: front doors + hall board
  const e2 = edgeAt(ctx.edges, -7.50, -7.34);   // classroom doorway wall
  const e3 = edgeAt(ctx.edges, -5.13, -8.71);   // tall north wall behind trophy cabinet
  const e6 = edgeAt(ctx.edges, 3.13, -0.76);    // locker notch
  const e10 = edgeAt(ctx.edges, 12.37, -0.34);  // east edge to east-hall
  const anims = [];

  // Three clearly different exits from the real trigger gaps.
  const frontCut = cutFor(e0, doors, 'front-doors');
  if (frontCut) cutawayDoor(scene, e0, frontCut, 'FRONT DOORS', {
    maxWidth: 3.7, bg: '#b0604a', paper: '#fff6e4', ink: '#5c3127', mat: C.coral, tint: '#ffe7bd',
  });
  const classCut = cutFor(e2, doors, 'classroom-door');
  if (classCut) cutawayDoor(scene, e2, classCut, 'CLASSROOM', {
    maxWidth: 3.2, signW: 2.9, bg: '#7c6aa8', paper: '#fff4e4', ink: '#3f3358', mat: C.butter,
  });
  const eastCut = cutFor(e10, doors, 'east-hall');
  if (eastCut) cutawayDoor(scene, e10, eastCut, 'EAST HALL', {
    maxWidth: 3.2, bg: '#4f7f86', paper: '#fff4e2', ink: '#2f4f54', mat: C.mint, faceCamera: true, bounds, trim: .5,
  });

  // Hero landmark: recessed oak trophy cabinet with turned pilasters, a carved
  // pediment crest and lathed brass and silver cups.
  const cabinet = props.get('cabinet');
  if (cabinet) {
    const fit = edgeFit(cabinet.fb, e3);
    const width = 3.76, depth = 1.52;
    const tCenter = Math.max(fit.tMin + width / 2 + .28, Math.min(fit.tMax - width / 2 - .28, 2.0 + width / 2));
    const r = wallRig(scene, e3, tCenter, .05, 0);
    const base = r.world(0, depth / 2);
    shadow(scene, base.x, base.z, width + .6, depth + .6, .027);
    // Back carcass and plinth
    r.box(0x7d5238, 0, 1.56, .2, width - .16, 2.72, .28, .04);
    r.box(C.oakDark, 0, .17, depth / 2, width + .1, .34, depth + .06, .07);
    r.box(C.oak, 0, .36, depth / 2 + .02, width + .16, .1, depth + .14, .05);
    // Sides and pediment
    for (const side of [-1, 1]) {
      r.box(C.oak, side * (width / 2 - .1), 1.7, depth / 2, .18, 2.66, depth, .05);
      r.box(C.oakDark, side * (width / 2 - .1), .46, depth - .02, .24, .2, .2, .05);
      // turned front pilasters
      r.lathe(C.oakLight, side * (width / 2 - .26), .5, depth - .02, turnedProfile(2.42, .075), {segments: 14});
      r.ball(C.brass, side * (width / 2 - .26), 2.98, depth - .02, .09, .09, .09, false);
    }
    r.box(C.oak, 0, 2.96, depth / 2, width, .16, depth + .04, .05);
    r.box(C.oakDark, 0, 3.08, depth / 2 + .03, width + .22, .15, depth + .2, .055);
    // arched carved pediment
    const ped = archShape(width + .2, .52, .42);
    r.extrude(ped, C.oakDark, .2, 0, 3.08, depth - .32, {bevel: .025});
    r.extrude(archShape(width - .34, .34, .28), C.oakLight, .08, 0, 3.12, depth - .16, {bevel: .018});
    // crest image on the pediment
    const crest = r.panel(crestTex(), 0, 3.27, depth - .12, .5, .5, {transparent: true, cast: false});
    crest.renderOrder = 1;
    // glass backing and shelves
    r.box(0x6b4733, 0, 1.72, .24, width - .32, 2.24, .06, .025, false);
    r.box(0x5e3c2b, 0, 1.72, .29, width - .5, 2.08, .025, .02, false);
    for (const y of [.96, 1.62, 2.26]) {
      r.box(C.oakLight, 0, y, depth / 2 + .02, width - .34, .08, depth - .28, .03);
      r.box(0x9b6a4c, 0, y - .065, depth - .17, width - .32, .05, .07, .02, false);
      // tiny shelf-edge lace / trim beads
      for (let k = 0; k < 9; k++) r.ball(C.brass, -width / 2 + .36 + k * (width - .72) / 8, y - .07, depth - .17, .026, .026, .02, false);
    }
    // lower cupboard doors with raised panels and brass knobs
    for (const s of [-1, 1]) {
      r.box(C.oakLight, s * width / 4, .67, depth - .04, width / 2 - .3, .5, .12, .045);
      r.box(C.oak, s * width / 4, .67, depth + .022, width / 2 - .44, .34, .04, .025);
      r.ball(C.brass, s * .12, .67, depth + .07, .08, .08, .05, false);
    }
    // lathed cups and awards
    const rows = [
      {y: 1.0, items: [[-1.38, .8, C.brass, null], [-.68, .92, C.silver, null], [.02, .74, C.brass, C.red], [.72, .86, C.brass, null], [1.36, .78, C.silver, null]]},
      {y: 1.66, items: [[-1.34, .9, C.brass, null], [-.64, .76, C.silver, null], [.04, .96, C.brass, C.plum], [.74, .8, C.brass, null], [1.36, .88, C.brass, null]]},
      {y: 2.3, items: [[-1.24, .84, C.silver, null], [-.55, .92, C.brass, null], [.28, .76, C.brass, null], [1.12, .84, C.brass, null]]},
    ];
    for (const row of rows) for (const [lx, size, metal, ribbon] of row.items) trophyCup(r, lx, row.y, depth * .58, size, metal, ribbon);
    frameArt(r, drawingTex(3), 1.32, 2.6, depth * .56, .46, .36, C.walnut, -.06);
    // a star trophy and a medal plaque on the top shelf
    r.extrude(archShape(.38, .44, .12), C.oakDark, .07, .74, 2.36, depth * .55, {bevel: .015});
    r.ball(C.gold, .74, 2.68, depth * .55 + .06, .08, .08, .04, false);
    r.torus(C.coral, .72, 2.56, depth * .52, .12, .035, {rz: .2}, false);
    r.box(C.coral, .72, 2.36, depth * .53, .06, .23, .025, .012, false).rotation.z = .2;
    r.box(C.butter, .72, 2.36, depth * .535, .08, .06, .03, .012, false).rotation.z = .2;
    r.box(C.brass, 0, 1.22, depth - .13, .86, .1, .035, .025, false);
    r.box(C.brassDark, 0, .92, depth - .12, width - .34, .05, .05, .02, false);
    // warm cabinet picture lights
    for (const sx of [-.9, .9]) {
      r.box(C.brassDark, sx, 2.88, depth - .18, .06, .04, .34, .02, false);
      r.ball(C.brass, sx, 2.88, depth - .32, .075, .075, .085, false);
      const bulb = r.ball(0xfff2c4, sx, 2.82, depth - .32, .055, .045, .055, false);
      bulb.material = new T.MeshBasicMaterial({color: 0xfff2c4});
    }
    const gp = r.world(0, depth * .55);
    pointLight(scene, 0xffdfa6, gp.x, 2.4, gp.z, 1.5, 5.5);
  }

  // North wall dressing around the cabinet.
  const winP = edgePoint(e3, 6.78, .06);
  windowArt(scene, winP.x, 2.02, winP.z, e3.ry, 1.62, 1.16, 0xe8bb79, 0xb7e5f6);
  const boardP = edgePoint(e3, 8.66, .09);
  board(scene, 'Star Students', boardP.x, 2.02, boardP.z, e3.ry, 1.05, .88, 0x7fb4b8);
  wallClock(wallRig(scene, e3, 8.66, .09, 0), 0, 2.86, 0, .46);
  // small sill plant under the wall window
  {
    const sr = wallRig(scene, e3, 6.78, .3, 0);
    const wp = sr.world(0, 0);
    pottedPlant(scene, wp.x, wp.z, {s: .55, pot: C.teal, y: 1.48, leaves: 5, shadow: false});
  }

  // Hall notes bulletin board on the low north-west wall: a freestanding
  // storybook kiosk with a little roof, turnings and real pinned papers.
  const postR = wallRig(scene, e0, 13.03, .72, 0);
  {
    const bw = 3.1, centreY = 1.72, bh = 1.32;
    const wp = postR.world(0, 0);
    shadow(scene, wp.x, wp.z, bw + .7, 1.3, .027);
    for (const s of [-1, 1]) {
      postR.box(C.oakDark, s * (bw / 2 + .06), 1.25, .06, .16, 2.5, .18, .05);
      postR.box(C.oakDark, s * (bw / 2 + .06), .13, .1, .3, .26, .34, .055);
      postR.lathe(C.oakLight, s * (bw / 2 + .06), 2.5, .06, [[0, 0], [.11, 0], [.09, .06], [.14, .12], [.08, .18], [.13, .22], [0, .24]], {segments: 14});
      postR.ball(C.brass, s * (bw / 2 + .06), 2.8, .06, .085, .085, .085, false);
    }
    postR.box(C.oakDark, 0, centreY, .06, bw + .34, bh + .26, .12, .06);
    postR.box(C.oakLight, 0, centreY, .12, bw + .1, bh + .1, .05, .04, false);
    postR.box(C.cork, 0, centreY, .15, bw, bh, .04, .025, false);
    postR.panel(corkTex(), 0, centreY, .178, bw - .05, bh - .05, {cast: false});
    // little pitched roof cap and header
    postR.box(C.oakDark, 0, 3.0, .06, bw + .6, .14, .42, .055);
    postR.box(C.oak, 0, 3.1, .06, bw + .36, .1, .3, .045);
    postR.ball(C.brass, 0, 3.05, .3, .075, .075, .075, false);
    const papers = [
      {tex: paperTex(0), x: -1.04, y: .25, w: .5, h: .58, tilt: -.05, pin: C.red},
      {tex: drawingTex(0), x: -.4, y: .12, w: .62, h: .46, tilt: .04, pin: C.brass},
      {tex: paperTex(2), x: .26, y: .27, w: .46, h: .54, tilt: -.03, pin: C.plum},
      {tex: drawingTex(4), x: .94, y: .12, w: .62, h: .46, tilt: .05, pin: C.red},
      {tex: paperTex(4), x: -.44, y: -.42, w: .5, h: .42, tilt: .02, pin: C.leaf},
      {tex: drawingTex(7), x: .62, y: -.36, w: .56, h: .42, tilt: -.04, pin: C.brass},
    ];
    for (const p of papers) pinPaper(postR, p.tex, p.x, centreY + p.y, .21, p.w, p.h, p.tilt, p.pin);
    // flyer shelf and a tiny plant at the foot of the kiosk
    postR.box(C.oak, 0, .72, .2, bw * .7, .08, .34, .03);
    for (let i = 0; i < 4; i++) postR.box(i % 2 ? C.paper : 0xfff4e4, -.75 + i * .08, .82 + i * .02, .22, .68, .035, .28, .02, false).rotation.y = .1 - i * .05;
    const sgn = postR.world(0, .12);
    sign(scene, 'HALL NOTES', sgn.x, 2.66, sgn.z, e0.ry, {w: 2.5, h: .48, bg: '#4f7f86', ink: '#2f4f54', paper: '#fff5e2', post: false, cast: false});
    postR.box(C.oak, -1.22, .3, .18, .42, .34, .4, .07);
    const pp = postR.world(-1.22, .18);
    pottedPlant(scene, pp.x, pp.z, {s: .72, pot: C.coral, y: .46, leaves: 6, blooms: [C.pink, C.butter]});
  }

  // Pastel locker bank on the real notch footprint, just outside the low trim.
  const lockers = props.get('block-lockers');
  if (lockers) {
    const p = edgePoint(e6, 1.68, -1.0);
    const r = rig(scene, p.x, p.z, e6.ry, 0);
    const front = r.world(0, .86);
    shadow(scene, front.x, front.z, 4.15, 1.4, .027);
    const width = 3.74, depth = 1.7;
    r.box(0x7d6a63, 0, .15, 0, width, .22, depth - .06, .05);
    r.box(0x8a9da6, 0, 1.36, -.02, width, 2.2, depth - .12, .1);
    r.box(0x7f8f96, 0, 2.48, 0, width + .1, .14, depth + .04, .055);
    r.box(C.oakDark, 0, 2.58, 0, width + .2, .1, depth + .1, .045);
    // rounded crown + tiny lockers header plaque
    r.box(C.oakLight, 0, 2.57, depth / 2 + .02, 1.5, .24, .06, .04, false);
    const doorCols = [0x9fc3d9, 0x9fd0b8, 0xafbbe4, 0xf0d6a8, 0xe7b1a0, 0x9fc3d9];
    const n = 6, colW = width / n;
    for (let i = 0; i < n; i++) {
      const lx = -width / 2 + colW * (i + .5), col = doorCols[i % doorCols.length], fz = depth / 2 + .02;
      if (i === 4) {
        // one open locker with shelf, books and a lunch bag
        r.box(0x5f5147, lx, 1.4, depth / 2 - .24, colW - .1, 1.84, .08, .035, false);
        r.box(0x6d5c50, lx, 1.2, depth / 2 - .22, colW - .16, .06, .5, .025, false);
        r.box(C.butter, lx - .1, 1.36, depth / 2 - .08, .22, .08, .3, .025, false).rotation.y = .1;
        r.box(C.coral, lx + .13, 1.42, depth / 2 - .06, .2, .12, .28, .025, false).rotation.y = -.12;
        r.box(C.teal, lx - .04, .9, depth / 2 - .08, .38, .28, .2, .06, false);
        r.box(C.oakDark, lx, 2.28, depth / 2 + .05, colW - .14, .16, .05, .03, false);
        // swung open door
        r.box(col, lx + colW * .36, 1.4, depth / 2 + .36, colW - .2, 1.8, .09, .06).rotation.y = -.7;
      } else {
        r.box(col, lx, 1.38, depth / 2 - .01, colW - .08, 1.84, .12, .075);
        r.box(0xbfd7d9, lx, 2.22, fz + .05, colW - .16, .28, .035, .04);
        for (let k = 0; k < 3; k++) r.box(0x5d6a70, lx, 2.16 + k * .07, fz + .06, colW * .44, .024, .028, .01, false);
        r.ball(C.brass, lx + colW * .18, 1.42, fz + .07, .055, .075, .045, false);
        r.rod(C.brass, lx + colW * .18, 1.34, fz + .09, .025, .12, .025, false, {rx: PI / 2});
        // number plaque
        r.box(C.cream, lx, 1.86, fz + .063, .22, .13, .022, .02, false);
        if (i === 1) r.panel(labelTex(String(2 + i), '#8f6d58'), lx, 1.86, fz + .078, .18, .11, {cast: false});
        for (const s of [-1, 1]) r.box(0x5d6a70, lx + s * colW * .35, .11, depth * .28, .08, .2, .82, .03);
      }
    }
    // taped note, small magnet photos and padlock
    r.panel(paperTex(1), -colW * .02 - .1, 1.62, depth / 2 + .075, .27, .32, {rz: -.08, cast: false});
    r.ball(C.red, -colW * .02 - .1, 1.77, depth / 2 + .095, .04, .035, .025, false);
    r.panel(drawingTex(2), width / 2 - colW * 1.5 + .02, 1.6, depth / 2 + .07, .26, .2, {rz: .05, cast: false});
    r.box(C.brassDark, width / 2 - colW * 1.5 + .02, 1.46, depth / 2 + .08, .09, .1, .04, .03, false);
    // little plant and lost-and-found box on top
    const topP = r.world(-1.1, -.1);
    pottedPlant(scene, topP.x, topP.z, {s: .62, pot: C.teal, y: 2.62, leaves: 5, shadow: false});
    r.box(0xd8b082, 1.0, 2.74, 0, .68, .28, .5, .07);
    r.box(C.paper, 1.0, 2.9, .16, .34, .14, .03, .02, false);
  }

  // Megaphone cart near the real announcement spot.
  const mega = at(450, 750);
  const cart = rig(scene, mega.x - .2, Math.min(3.0, mega.z - .2), -.24, 0);
  shadow(scene, cart.x, cart.z, 1.7, .95, .028);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    cart.rod(C.dark, s * .46, .13, t * .19, .115, .075, .115, false, {rz: PI / 2});
    cart.ball(C.brass, s * .46, .13, t * .36, .05, .05, .05, false);
    cart.rod(C.metal, s * .46, .25, t * .19, .032, .26, .032, false);
  }
  cart.box(C.oak, 0, .67, 0, 1.02, .58, .5, .08);
  cart.box(C.oakLight, 0, .97, 0, 1.12, .08, .58, .05);
  cart.box(C.oakDark, 0, .46, 0, .86, .09, .42, .035);
  for (const s of [-1, 1]) cart.box(C.oakLight, s * .36, .67, .26, .3, .32, .035, .025, false);
  cart.box(C.brass, 0, .67, .285, .46, .07, .025, .02, false);
  // push handle
  for (const s of [-1, 1]) cart.rod(C.metal, .56, .86, s * .16, .028, .4, .028, false, {rz: -.5});
  cart.rod(C.wood, .68, 1.0, 0, .036, .38, .036, false, {rx: PI / 2});
  // megaphone on a little stand
  cart.rod(C.brassDark, -.2, 1.08, 0, .035, .22, .045, false);
  const cone = new T.Mesh(new T.ConeGeometry(.3, .62, 22, 1, true), mat(C.coral, {side: T.DoubleSide}));
  cone.rotation.z = -PI / 2; cone.position.set(.14, 1.28, 0); cone.castShadow = true; cart.group.add(cone);
  cart.torus(C.cream, .44, 1.28, 0, .29, .032, {ry: PI / 2}, false);
  cart.ball(C.dark, .44, 1.28, 0, .24, .24, .025);
  cart.rod(C.cream, -.16, 1.28, 0, .14, .16, .12, false, {rz: PI / 2});
  cart.rod(C.dark, -.24, 1.24, 0, .05, .2, .06, false);
  cart.rod(C.red, -.22, .94, 0, .035, .26, .035, false);
  // morning announcements and a little brass bell
  cart.box(C.teal, .24, 1.02, .02, .34, .06, .3, .03);
  cart.box(C.butter, .24, 1.08, .02, .3, .06, .26, .03);
  cart.box(C.cream, .24, 1.12, .02, .26, .02, .2, .015, false);
  latheAt(cart.group, C.brass, -.36, 1.02, .1, [[0, 0], [.1, 0], [.11, .04], [.09, .12], [.05, .18], [0, .18]], {segments: 14});
  cart.ball(C.brassDark, -.36, 1.2, .1, .035, .05, .035, false);

  // Front-door dressing: umbrella stand and a potted plant beside the trim.
  const plantP = edgePoint(e0, 7.55, .72);
  pottedPlant(scene, plantP.x, plantP.z, {s: .86, pot: C.teal, blooms: [C.butter, C.pink]});
  const umbP = edgePoint(e0, 6.62, .6);
  {
    const ur = rig(scene, umbP.x, umbP.z, e0.ry, 0);
    shadow(scene, umbP.x, umbP.z, .9, .7, .028);
    ur.lathe(C.mint, 0, 0, 0, [[0, 0], [.22, 0], [.24, .1], [.26, .56], [.3, .62], [.28, .68], [.24, .62], [0, .6]], {segments: 18});
    ur.torus(C.brassDark, 0, .46, 0, .255, .025, {rx: PI / 2}, false);
    ur.rod(C.coral, -.06, .78, .02, .032, .9, .028, false, {rz: .1, rx: .08});
    ur.ball(C.coral, -.14, 1.22, .06, .06, .12, .06, false);
    ur.rod(C.butter, .12, .82, -.04, .03, .72, .026, false, {rz: -.12});
    ur.torus(C.brass, .08, 1.19, -.04, .07, .025, {rx: .3}, false);
  }

  // One woven path from the entrance to the school crest.
  const centre = {x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2};
  const medX = -3.9, medZ = .55;
  floorDecal(scene, medallionTex(), medX, medZ, 4.6, 3.3, 0, .017);
  runnerRug(scene, -11, .28, 8.7, 1.55, -.055, [0x7fa9a1, 0xfff0d2, 0xe9b39d, 0xf3d48c, 0x9fc3d9]);

  // Warm hallway pendants.
  pendantLamp(scene, -11.2, -.6, {y: 3.12, color: C.coral, r: .34, rim: C.brassDark, light: 5.6, distance: 8});
  pendantLamp(scene, -2.2, 1.05, {y: 3.25, color: C.butter, r: .38, light: 0});
  pendantLamp(scene, 7.4, 2.35, {y: 3.12, color: C.teal, r: .32, light: 3.2, distance: 11});
  pointLight(scene, 0xffe7c2, centre.x - 4, 4.2, centre.z + 1.2, 5, 20);
  return anims;
}

// ---------------------------------------------------------------------------
// MS. MAPLE'S CLASSROOM
// ---------------------------------------------------------------------------
function classDesk(scene, fb, i, o = {}) {
  const box = fb;
  const w = box.w, d = box.d;
  const r = rig(scene, box.cx, box.cz, 0, 0);
  shadow(scene, box.cx, box.cz, w * .96, d * .92, .025);
  const deskZ = -d * .14, topW = Math.min(1.56, w * .84), topD = Math.min(.8, d * .46), topY = .79;
  const legCols = [0x7fb4b8, 0xe68f7c, 0xf2c15e, 0x9d8fd0, 0x7bbf9a];
  const chairCols = [C.mint, C.coral, C.butter, C.lavender, C.teal];
  const legCol = legCols[i % legCols.length], chairCol = chairCols[i % chairCols.length];
  // pastel tubular legs with cross-braces and rubber feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    r.rod(legCol, sx * topW * .39, .38, deskZ + sz * topD * .36, .04, .74, .048);
    r.ball(C.dark, sx * topW * .39, .04, deskZ + sz * topD * .36, .055, .045, .055, false);
    r.rod(C.metal, sx * topW * .39, .23, deskZ + sz * topD * .36, .048, .05, .048, false);
  }
  for (const sx of [-1, 1]) r.rod(legCol, sx * topW * .39, .3, deskZ, .026, topD * .7, .026, false, {rx: PI / 2});
  // rounded top with wood grain inlay + apron and book cubby
  r.box(C.oakLight, 0, topY, deskZ, topW, .1, topD, .065);
  r.panel(grainTex(C.oakLight, 2 + i), 0, topY + .052, deskZ, topW - .13, topD - .13, {rx: -PI / 2, cast: false});
  r.box(C.oak, 0, topY - .11, deskZ, topW * .9, .13, topD * .84, .04);
  r.box(0x5f8f91, 0, topY - .15, deskZ + topD * .36, topW * .68, .2, .05, .03, false);
  r.box(0x375b5d, 0, topY - .15, deskZ + topD * .385, topW * .56, .12, .02, .015, false);
  r.box(C.brass, 0, topY - .15, deskZ + topD * .4, .16, .04, .03, .018, false);
  // tucked chair with curved backrest
  const cz = d * .21;
  r.box(C.oak, 0, .43, cz, .56, .08, .52, .055);
  r.box(chairCol, 0, .49, cz, .5, .07, .46, .06);
  const back = roundRectShape(.54, .38, .12);
  r.extrude(back, chairCol, .07, 0, .86, cz + .25, {bevel: .02, center: true});
  for (const side of [-1, 1]) r.ball(C.brass, side * .24, .94, cz + .293, .027, .027, .012, false);
  r.box(C.oakLight, 0, .86, cz + .285, .36, .26, .03, .04, false);
  for (const sx of [-1, 1]) {
    r.rod(legCol, sx * .23, .22, cz - .2, .03, .44, .035);
    r.rod(legCol, sx * .23, .22, cz + .21, .03, .44, .035);
    r.rod(legCol, sx * .23, .66, cz + .25, .028, .46, .03);
    r.ball(C.dark, sx * .23, .035, cz - .2, .042, .035, .042, false);
    r.ball(C.dark, sx * .23, .035, cz + .21, .042, .035, .042, false);
  }
  r.rod(legCol, 0, .18, cz + .21, .024, .44, .024, false, {rz: PI / 2});
  // desk clutter: notebook, reader, pencil, eraser, name mark
  const paperX = (i % 2 ? .17 : -.13), rot = ((i % 3) - 1) * .09;
  r.box(C.paper, paperX, topY + .062, deskZ - .02, .48, .022, .35, .02, false).rotation.y = rot;
  r.panel(paperTex(i + 1), paperX, topY + .076, deskZ - .02, .4, .27, {rx: -PI / 2, rz: rot, cast: false});
  const bookCols = [0x7fa9c4, 0xe58d7c, 0x8fbf88, 0xd9a65b, 0xa58dc9];
  r.box(bookCols[i % bookCols.length], paperX + .04, topY + .105, deskZ - .05, .35, .05, .25, .022, false).rotation.y = rot + .13;
  r.box(0xfff0d4, paperX + .04, topY + .134, deskZ - .05, .31, .012, .21, .012, false).rotation.y = rot + .13;
  const pencil = r.rod(C.butter, -topW * .27, topY + .075, deskZ + .12, .018, .3, .018, false, {rx: PI / 2, rz: .32});
  void pencil;
  r.ball(C.pink, -topW * .27 - .05, topY + .075, deskZ + .24, .042, .042, .042, false);
  r.box(C.pink, topW * .28, topY + .065, deskZ + .14, .14, .04, .09, .025, false).rotation.y = .3;
  r.box(C.paper, 0, topY + .05, deskZ + topD / 2 - .06, .34, .035, .12, .02, false).rotation.x = -.3;
  if (i === 1 || i === 3) {
    const pp = r.world(topW * .31, deskZ - .19);
    pottedPlant(scene, pp.x, pp.z, {s: .3, pot: i === 1 ? C.teal : C.coral, y: topY + .05, leaves: 4, shadow: false});
  }
  if (i === 0) {
    // little lunchbox and apple
    r.box(C.coral, .36, topY + .13, deskZ + .05, .37, .16, .28, .055).rotation.y = -.18;
    r.box(C.cream, .36, topY + .215, deskZ + .05, .3, .025, .21, .03, false).rotation.y = -.18;
    r.torus(C.brass, .26, topY + .24, deskZ + .04, .08, .02, {rx: PI / 2}, false);
    r.ball(C.red, -.39, topY + .13, deskZ + .1, .11, .105, .11, false);
    r.rod(C.walnut, -.39, topY + .24, deskZ + .1, .013, .075, .013, false);
    r.ball(C.leafDark, -.33, topY + .265, deskZ + .1, .06, .022, .04, false);
  }
  if (i === 2) {
    // reading book propped open
    r.box(C.sky, -.24, topY + .13, deskZ + .12, .42, .1, .3, .03, false).rotation.y = .25;
    r.box(C.paper, -.24, topY + .185, deskZ + .12, .36, .02, .25, .02, false).rotation.y = .25;
  }
  return r;
}
function buildClassroom(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.63, -2.16);
  const e1 = edgeAt(edges, -7.47, -7.55);
  const anims = [];
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) {
    mountSign(scene, e0, doorCut.center, 2.86, 'ROOM 2', {w: 2.45, h: .48, bg: '#b0745a', paper: '#fff4e4', ink: '#5a3326', inset: .14});
    // little welcome bunting over the doorway
    const dr = wallRig(scene, e0, doorCut.center, .1, 0);
    bunting(dr, -1.75, 1.75, 2.62, [C.mint, C.coral, C.butter, C.lavender], {z: .15, sag: .12, count: 8});
  }

  // Chalkboard with real chalk tray and a line of wet paintings.
  const boardR = wallRig(scene, e0, 9.25, .07, 0);
  const bw = 4.66, bh = 1.72, by = 1.76;
  boardR.box(C.oakDark, 0, by, .045, bw + .24, bh + .24, .1, .055, false);
  boardR.box(C.oak, 0, by, .1, bw, bh, .06, .03, false);
  boardR.box(0x2d4038, 0, by, .135, bw - .14, bh - .14, .03, .02, false);
  boardR.panel(chalkboardTex(), 0, by, .158, bw - .16, bh - .16, {cast: false});
  boardR.box(C.oakDark, 0, by - bh / 2 - .13, .16, bw + .34, .09, .28, .04, false);
  boardR.box(C.oakLight, 0, by - bh / 2 - .08, .2, bw + .28, .04, .2, .02, false);
  boardR.box(0xfff4de, -.8, by - bh / 2 - .045, .19, .27, .036, .05, .016, false);
  boardR.box(C.pink, .9, by - bh / 2 - .045, .19, .21, .036, .05, .016, false);
  boardR.box(C.sky, .2, by - bh / 2 - .045, .21, .2, .036, .05, .016, false);
  boardR.box(C.slate, .34, by - bh / 2 - .01, .22, .24, .075, .12, .03, false);
  boardR.box(C.felt ?? 0xd9c9a8, .34, by - bh / 2 + .035, .22, .22, .022, .1, .02, false);
  boardR.rod(C.oak, -1.95, by - bh / 2 - .02, .19, .022, 1.05, .016, false, {rz: PI / 2, ry: .25});
  artClothesline(boardR, -2.1, 2.1, 3.06, [0, 2, 5, 4, 1], {z: .15, sag: .07, w: .4, h: .3});

  // Little schedule / class rules poster between door and chalkboard.
  {
    const pr = wallRig(scene, e0, 6.2, .1, 0);
    frameArt(pr, posterTex('rules'), 0, 2.08, .08, .88, .7, C.oakLight);
    wallSconce(pr, 0, 2.78, .02, {s: .8});
  }

  // Window and low bookcase on the right wall.
  const shelf = props.get('bookshelf');
  let tShelf = 4.78;
  if (shelf) {
    tShelf = (shelf.fb.cx - e1.a.x) * e1.ux + (shelf.fb.cz - e1.a.z) * e1.uz;
    const sw = 2.9, sd = .5, sh = 1.15;
    const r = wallRig(scene, e1, tShelf, .1, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .55, sd + .7, .027);
    r.box(C.oak, 0, sh / 2, sd * .32, sw, sh, sd, .06);
    r.box(C.oakDark, 0, sh + .02, sd * .32, sw + .18, .12, sd + .14, .05);
    r.box(C.oakLight, 0, sh + .09, sd * .32, sw + .06, .05, sd + .04, .03, false);
    r.box(0x6d4a38, 0, sh / 2, .1, sw - .16, sh - .22, .05, .02, false);
    for (const sx of [-1, 1]) r.box(C.oakDark, sx * (sw / 2 - .06), sh / 2, sd * .32, .1, sh, sd, .03, false);
    for (const y of [.32, .73]) r.box(C.oakLight, 0, y, sd * .42, sw - .18, .06, sd - .14, .025, false);
    const cols = [C.coral, C.butter, C.sky, C.mint, C.lavender, C.pink, C.cream, 0xe6a56f, 0xd98b7a, 0x8fba90];
    bookRow(r, -sw / 2 + .18, sw / 2 - .18, .36, sd * .46, cols, {maxH: .32, minH: .2, d: sd * .62, seed: 2});
    bookRow(r, -sw / 2 + .2, sw / 2 - .22, .76, sd * .46, cols, {maxH: .32, minH: .21, d: sd * .62, seed: 5});
    // plant, little globe and a leaning frame on top
    const pp = r.world(sw / 2 - .32, sd * .42);
    pottedPlant(scene, pp.x, pp.z, {s: .48, pot: C.coral, y: sh + .08, leaves: 5, shadow: false});
    r.lathe(C.brassDark, -sw / 2 + .38, sh + .08, sd * .42, [[0, 0], [.11, 0], [.12, .03], [.05, .07], [.035, .12], [0, .12]], {segments: 12});
    const gl = new T.Mesh(new T.SphereGeometry(.15, 16, 10), new T.MeshLambertMaterial({map: globeTex()}));
    gl.position.set(-sw / 2 + .38, sh + .33, sd * .42); gl.castShadow = true; r.group.add(gl);
    const winP = edgePoint(e1, tShelf, .07);
    windowArt(scene, winP.x, 2.2, winP.z, e1.ry, 2.55, 1.26, 0xd9b8c8, 0xb7e5f6);
  } else {
    const winP = edgePoint(e1, tShelf, .07);
    windowArt(scene, winP.x, 2.2, winP.z, e1.ry, 2.55, 1.26, 0xd9b8c8, 0xb7e5f6);
  }

  // Reading-corner chart and a bunting line on the right wall.
  const cardR = wallRig(scene, e1, 7.75, .08, 0);
  const cardP = cardR.world(0, .1);
  board(scene, 'Star Readers', cardP.x, 2.1, cardP.z, e1.ry, 2.05, .98, 0x7f9fba);
  artClothesline(cardR, -1.55, 1.55, 2.86, [6, 3, 1, 7, 5], {z: .13, sag: .09, w: .34, h: .26});
  // small autumn-ish chalk cards under the board
  for (let i = 0; i < 4; i++) {
    const px = -1.15 + i * .76;
    pinPaper(cardR, paperTex(i + 2), px, 1.28, .115, .44, .52, ((i % 3) - 1) * .05, [C.red, C.butter, C.leaf, C.plum][i]);
  }
  // clock over the teacher's desk corner
  wallClock(wallRig(scene, e1, 12.55, .1, 0), 0, 2.9, 0, .5);

  // Cubbies against the top corner, inside their real footprint.
  const cub = props.get('cubbies');
  if (cub) {
    const w = Math.min(5.3, cub.fb.w - .3), depth = 1.12, h = 1.46;
    const x = cub.fb.cx, z = cub.fb.maxZ - depth / 2 - .03;
    const r = rig(scene, x, z, 0, 0);
    shadow(scene, x, z, w + .66, depth + .55, .027);
    r.box(C.oak, 0, h / 2, -.02, w, h, depth, .07);
    r.box(C.oakDark, 0, h - .02, -.02, w + .2, .13, depth + .14, .055);
    r.box(C.oakLight, 0, h + .08, -.02, w + .06, .07, depth + .08, .04, false);
    // crown arch
    r.extrude(archShape(w * .58, .34, .24), C.oak, .1, 0, h + .1, -depth / 2 + .1, {bevel: .02});
    r.ball(C.brass, 0, h + .52, -depth / 2 + .16, .075, .075, .05, false);
    const cols = 6, rows = 2, innerW = w - .22, innerH = h - .32, cellW = innerW / cols, cellH = innerH / rows;
    const frontZ = depth / 2 - .1;
    for (let c = 0; c <= cols; c++) r.box(C.oakDark, -innerW / 2 + c * cellW, h / 2 - .03, .06, .075, innerH + .04, depth - .3, .025, false);
    for (let rw = 0; rw <= rows; rw++) r.box(C.oakDark, 0, .17 + rw * cellH, .06, innerW, .07, depth - .3, .025, false);
    r.box(0xfff0d8, 0, h / 2 - .02, frontZ - .06, innerW, innerH, .04, .02, false);
    const binCols = [C.sky, C.coral, C.butter, C.mint, C.lavender, C.pink];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const cx = -innerW / 2 + (col + .5) * cellW, cy = .17 + (row + .5) * cellH, idx = row * cols + col, kind = idx % 5;
      r.box(C.cream, cx, h - .14, frontZ + .0, cellW * .5, .085, .03, .02, false);
      r.box(C.oakDark, cx, h - .14, frontZ - .012, cellW * .36, .018, .02, .008, false);
      if (kind === 0 || kind === 3) {
        r.box(binCols[(idx + 1) % 6], cx - .05, cy - .1, .28, cellW * .52, cellH * .56, depth * .46, .055, false);
        r.box(C.paper, cx + .16, cy - .04, .3, cellW * .32, cellH * .44, depth * .34, .035, false).rotation.y = .16;
      } else if (kind === 1) {
        for (let b = 0; b < 3; b++) r.box(binCols[(idx + b) % 6], cx - .12 + b * .08, cy - .15 + b * .035, .34, cellW * .54, .075, depth * .32, .025, false).rotation.y = .1 - b * .08;
        r.ball(C.butter, cx + .12, cy + .02, .28, .1, .1, .1, false);
      } else if (kind === 2) {
        r.lathe(C.butter, cx - .15, cy - .18, .3, [[0, 0], [.09, 0], [.1, .24], [.06, .3], [0, .32]], {segments: 12, cast: false});
        r.lathe(C.coral, cx + .12, cy - .22, .3, [[0, 0], [.085, 0], [.09, .2], [.05, .25], [0, .27]], {segments: 12, cast: false});
      } else if (kind === 4) {
        r.box(C.teal, cx, cy - .06, .3, cellW * .6, cellH * .5, depth * .44, .07, false);
        r.box(C.cream, cx, cy + .12, .3, cellW * .46, .09, depth * .32, .025, false);
        r.box(C.pink, cx, cy + .02, .38, cellW * .3, .02, .12, .01, false);
      }
    }
    // hanging coat and backpack at the right end
    r.rod(C.brass, w / 2 - .22, 1.32, frontZ, .035, .14, .035, false, {rx: PI / 2});
    r.ball(C.brass, w / 2 - .22, 1.4, frontZ + .08, .05, .05, .05, false);
    const coat = lPillow(r, C.blue, w / 2 - .22, 1.05, frontZ + .16, .34, .5, .16, 0, 0, 0);
    coat.rotation.z = .04;
    r.box(C.sky, w / 2 - .22, 1.36, frontZ + .16, .26, .2, .14, .08, false);
    const bp = rig(scene, x + w / 2 - .15, z + frontZ + .08, .12, 0);
    bp.box(C.coral, 0, .78, 0, .34, .44, .2, .09);
    bp.box(C.oakLight, 0, .66, .12, .24, .16, .07, .04, false);
    bp.torus(C.oakLight, 0, 1.02, 0, .12, .03, null, false);
    // top of cubbies: books, a basket and a trailing plant
    bookStack(r, -1.85, h + .12, -.02, 3, [C.coral, C.sky, C.butter], {w: .52, d: .36, thick: .06});
    const bpTop = r.world(1.65, -.05);
    pottedPlant(scene, bpTop.x, bpTop.z, {s: .62, pot: C.teal, y: h + .12, leaves: 5, shadow: false});
    r.box(0xd9b07a, 1.0, h + .22, -.02, .62, .26, .42, .07);
    r.box(C.paper, .95, h + .36, .2, .34, .14, .03, .02, false);
  }

  // Plush beanbags in their real footprints.
  const bean = (info, color, dark, light) => {
    if (!info) return;
    const {fb} = info, x = fb.cx, z = (fb.minZ + fb.maxZ) / 2;
    shadow(scene, x, z, Math.min(2.6, fb.w * .95), Math.min(1.25, fb.d * .95), .027);
    const rx = Math.min(1.22, fb.w * .42), rz = Math.min(.55, fb.d * .42);
    ball(scene, dark, x, .2, z, rx, .3, rz);
    for (const [ox, oz, w, h, d, col] of [
      [-rx * .42, rz * .12, rx * .56, .44, rz * .92, color],
      [rx * .42, rz * .08, rx * .56, .42, rz * .92, color],
      [0, -rz * .24, rx * .66, .52, rz * .8, color],
      [0, rz * .16, rx * .62, .24, rz * .72, light],
      [-rx * .22, rz * .22, rx * .34, .18, rz * .46, light],
    ]) ball(scene, col, x + ox, .36 + (oz < 0 ? .06 : 0), z + oz, w, h, d);
    ball(scene, 0xfff1d4, x + .1, .58, z + .02, .28, .07, .2, false);
    ball(scene, dark, x, .64, z - rz * .34, .1, .05, .1, false);
  };
  bean(props.get('beanbag-green'), 0x90bf80, 0x6fa165, 0xa9d196);
  bean(props.get('beanbag-pink'), 0xeda4b0, 0xd48292, 0xf6c3ca);
  // connecting rug, picture-book stack and a plush bunny between the beanbags.
  ovalRug(scene, -3.35, -6.0, 3.2, 2.35, [0xe8d1b0, 0xc8b3d9, 0xf6e6c9, 0xf0b9bf, 0xa9d3c8, 0xf6d891], 'braid', .022);
  ovlBooks: {
    const bx = -3.68, bz = -5.98;
    for (let i = 0; i < 4; i++) soft(scene, [C.coral, C.sky, C.butter, C.mint][i], bx + i * .03, .1 + i * .055, bz - i * .03, .68, .055, .48, .025, .18 + i * .1, false);
    ball(scene, C.butter, bx + .78, .14, bz + .28, .17, .13, .17);
    ball(scene, C.cream, bx + .78, .2, bz + .36, .12, .09, .1);
    ball(scene, C.pink, bx + .78, .28, bz + .28, .05, .11, .05, false);
  }

  // Five student desks with books, pencils, chairs and little plants.
  const deskIds = ['desk-rear-left', 'desk-center-left', 'desk-rear-center', 'desk-right-center', 'desk-front-center'];
  deskIds.forEach((id, i) => { const info = props.get(id); if (info) classDesk(scene, info.fb, i); });

  // Teacher's desk along the right wall with globe, apple, bell and chair.
  const teacher = props.get('teacher-desk');
  if (teacher) {
    const tT = (teacher.fb.cx - e1.a.x) * e1.ux + (teacher.fb.cz - e1.a.z) * e1.uz;
    const r = wallRig(scene, e1, tT, .04, 0);
    const w = 2.92, d = .84, topY = .93, deskZ = .96;
    const wp = r.world(0, deskZ);
    shadow(scene, wp.x, wp.z, w + .5, d + 1.25, .028);
    // pedestals, kneehole, drawers, top
    for (const s of [-1, 1]) {
      r.box(C.oak, s * (w / 2 - .34), .5, deskZ, .66, .78, d, .055);
      for (let j = 0; j < 2; j++) {
        r.box(C.oakLight, s * (w / 2 - .34), .38 + j * .28, deskZ + d / 2 + .015, .54, .22, .045, .035, false);
        r.box(C.oak, s * (w / 2 - .34), .38 + j * .28, deskZ + d / 2 + .04, .4, .1, .02, .015, false);
        r.ball(C.brass, s * (w / 2 - .34), .38 + j * .28, deskZ + d / 2 + .062, .055, .055, .04, false);
      }
      r.box(C.oakDark, s * (w / 2 - .34), .11, deskZ, .6, .2, d - .06, .04);
      r.lathe(C.oakDark, s * (w / 2 - .34), 0, deskZ + d / 2 - .14, [[0, 0], [.08, 0], [.09, .04], [.06, .1], [0, .1]], {segments: 10, cast: false});
    }
    r.box(C.oak, 0, .75, deskZ, w - 1.28, .2, d - .1, .04);
    r.box(C.oak, 0, .84, deskZ + d / 2 - .06, w - 1.3, .16, .05, .03, false);
    r.box(C.oakLight, 0, topY, deskZ, w, .12, d + .1, .065);
    r.panel(grainTex(C.oakLight, 7), 0, topY + .062, deskZ, w - .16, d - .06, {rx: -PI / 2, cast: false});
    r.box(C.oakLight, 0, topY - .07, deskZ - d / 2 + .04, w * .92, .1, .08, .04, false);
    // teacher's chair behind the desk (north/wall side)
    const chZ = .36;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.lathe(C.walnut, sx * .31, 0, chZ + sz * .27, turnedProfile(.48, .05), {segments: 12});
    r.box(C.oak, 0, .52, chZ, .76, .12, .68, .09);
    lPillow(r, 0x7fb4b8, 0, .61, chZ, .62, .12, .56, 0, 0, 0);
    for (const s of [-1, 1]) r.lathe(C.walnut, s * .32, 0, chZ - .29, turnedProfile(1.32, .05), {segments: 12});
    r.box(C.oak, 0, 1.18, chZ - .29, .68, .44, .09, .07);
    lPillow(r, 0x9bc9c0, 0, 1.2, chZ - .22, .5, .34, .1, 0, 0, 0);
    r.box(C.oakLight, 0, 1.4, chZ - .29, .58, .08, .13, .04);
    // desk clutter
    // globe
    const gx = -1.02, gz = deskZ - .02;
    r.lathe(C.brassDark, gx, topY + .06, gz, [[0, 0], [.15, 0], [.16, .04], [.06, .08], [.035, .13], [0, .13]], {segments: 14});
    const gl = new T.Mesh(new T.SphereGeometry(.3, 20, 14), new T.MeshLambertMaterial({map: globeTex()}));
    gl.position.set(gx, topY + .42, gz); gl.rotation.z = .22; gl.rotation.y = .6; gl.castShadow = true; r.group.add(gl);
    r.torus(C.brassDark, gx, topY + .42, gz, .325, .024, {rz: .22, ry: 0}, false);
    // books, paper stack, mug, apple, bell
    for (let b = 0; b < 3; b++) r.box([C.coral, C.butter, C.sky][b], -.18 + b * .03, topY + .1 + b * .06, deskZ + .16, .6, .06, .44, .025, false).rotation.y = -.1 + b * .1;
    for (let b = 0; b < 3; b++) r.box([C.paper, 0xfff2de][b % 2], .58 + b * .02, topY + .075 + b * .03, deskZ + .08, .76, .03, .55, .02, false).rotation.y = .06 - b * .05;
    r.lathe(C.teal, .94, topY + .06, deskZ - .22, [[0, 0], [.11, 0], [.12, .06], [.13, .22], [.11, .24], [.1, .2], [0, .2]], {segments: 16});
    r.torus(C.teal, .94, topY + .19, deskZ - .22, .105, .024, {rx: PI / 2}, false);
    r.ball(C.red, -.34, topY + .19, deskZ - .22, .135, .125, .135);
    r.rod(C.walnut, -.34, topY + .33, deskZ - .22, .015, .1, .015, false);
    r.ball(C.leafDark, -.26, topY + .36, deskZ - .22, .075, .025, .05, false);
    r.lathe(C.brass, -.62, topY + .06, deskZ - .26, [[0, 0], [.1, 0], [.11, .04], [.09, .12], [.055, .18], [0, .18]], {segments: 14});
    r.ball(C.brassDark, -.62, topY + .25, deskZ - .26, .035, .05, .035, false);
    r.box(C.plum, .26, topY + .09, deskZ - .24, .3, .06, .2, .025, false).rotation.y = .3;
    // nameplate
    r.box(C.oakDark, .06, topY + .1, deskZ + .3, .72, .05, .2, .03);
    r.box(C.oakDark, .06, topY + .16, deskZ + .3, .72, .05, .2, .03).rotation.x = .65;
    r.panel(labelTex('MS. MAPLE', '#8a6a52'), .06, topY + .245, deskZ + .39, .56, .1, {rx: -1.05, cast: false});
    // pen cup and potted desk plant
    r.lathe(C.sky, 1.22, topY + .06, deskZ + .24, [[0, 0], [.085, 0], [.09, .18], [.08, .2], [0, .2]], {segments: 12});
    for (let p = 0; p < 4; p++) r.rod([C.coral, C.butter, C.plum, C.teal][p], 1.19 + p * .03, topY + .32, deskZ + .24, .017, .32, .015, false, {rz: (p - 1.5) * .14});
    const pp = r.world(-.78, deskZ - .27);
    pottedPlant(scene, pp.x, pp.z, {s: .34, pot: C.coral, y: topY + .06, leaves: 5, blooms: [C.pink], shadow: false});
    {
      const lp = r.world(-1.34, deskZ - .28);
      deskLamp(scene, lp.x, topY + .06, lp.z, {s: .9, color: C.teal, dir: 1, light: 1.4, distance: 3.4});
    }
  }

  // Morning-meeting rug and a couple of chalk stars on the floor.
  ovalRug(scene, -12.15, -.15, 3.15, 2.1, [0xf3e2c4, 0x9dc9c0, 0xefc1bc, 0xf5d78f, 0xb9c7e0, 0xf6ead4], 'sun', .022);
  for (const [dx, dz, col] of [[-13.4, .3, C.butter], [-11.2, -.6, C.coral], [-10.4, .6, C.mint], [-12.7, -1.0, C.sky]]) {
    soft(scene, col, dx, .036, dz, .38, .015, .38, .17, .2, false);
  }
  // small reading tent/canopy? keep a plant in the far corner and by the window.
  const plantP = edgePoint(e1, 13.85, .72);
  pottedPlant(scene, plantP.x, plantP.z, {s: .86, pot: C.coral, blooms: [C.butter, C.lavender]});
  const plant2 = edgePoint(e0, 12.9, .55);
  pottedPlant(scene, plant2.x, plant2.z, {s: .7, pot: C.teal});

  // Warm paper pendants and classroom light.
  pendantLamp(scene, -10.85, -2.45, {y: 3.2, color: C.butter, r: .34, light: 4.2, distance: 14});
  pendantLamp(scene, -3.6, -1.1, {y: 3.32, color: C.coral, r: .3, light: 0});
  pendantLamp(scene, -14.6, -5.4, {y: 3.18, color: C.mint, r: .26, light: 2.6, distance: 9});
  const centre = {x: (ctx.bounds.minX + ctx.bounds.maxX) / 2, z: (ctx.bounds.minZ + ctx.bounds.maxZ) / 2};
  pointLight(scene, 0xffe8c4, centre.x, 4.4, centre.z + .8, 5.5, 22);
  return anims;
}

// ---------------------------------------------------------------------------
// EAST HALL
// ---------------------------------------------------------------------------
function hallWindowBench(scene, r, len) {
  const W = len, D = .94, seatY = .54;
  shadow(scene, r.x, r.z, W + .55, D + .7, .028);
  // base and turned feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.lathe(C.walnut, sx * (W / 2 - .17), 0, sz * (D / 2 - .14), turnedProfile(.46, .06), {segments: 12});
  r.box(C.oakDark, 0, .34, 0, W, .3, D, .07);
  r.box(C.oakLight, 0, .48, 0, W + .08, .1, D + .06, .055);
  for (let i = 0; i < 3; i++) {
    const x = -W / 2 + .5 + i * (W - 1) / 2;
    r.box(C.oak, x, .3, D / 2 + .015, .85, .2, .04, .03, false);
    r.ball(C.brass, x, .3, D / 2 + .045, .055, .055, .04, false);
  }
  // soft seat cushions and low back rail against the wall
  const cushCols = [C.mint, C.butter, C.pink];
  const cw = (W - .24) / 3;
  for (let i = 0; i < 3; i++) {
    lPillow(r, cushCols[i], -W / 2 + .12 + cw * (i + .5), seatY + .06, 0, cw - .05, .16, D - .16, 0, 0, 0);
  }
  r.box(C.oakDark, 0, .74, -D / 2 + .08, W + .06, .62, .12, .05);
  r.box(C.oakLight, 0, .98, -D / 2 + .12, W + .1, .09, .2, .04);
  for (let i = 0; i < 4; i++) r.box(0xf3dfc0, -W / 2 + .36 + i * (W - .72) / 3, .74, -D / 2 + .145, .07, .5, .03, .02, false);
  // scatter pillows, throw, books and a satchel
  lPillow(r, C.coral, -W / 2 + .55, seatY + .3, -.08, .48, .42, .2, .26, -.2, 0);
  lPillow(r, C.lavender, W / 2 - .52, seatY + .28, -.06, .44, .4, .2, -.3, -.16, 0);
  lPillow(r, C.cream, W / 2 - .98, seatY + .24, .04, .4, .34, .19, .1, -.25, 0);
  r.box(0xd99a7c, -W / 2 + 1.02, seatY + .22, .08, .7, .06, .72, .03, false).rotation.y = .15;
  r.box(0xf2c48a, -W / 2 + 1.02, seatY + .26, .08, .6, .05, .62, .025, false).rotation.y = .15;
  for (let i = 0; i < 3; i++) r.box([C.sky, C.butter, C.coral][i], W / 2 - 1.5 + i * .03, seatY + .19 + i * .055, .02 - i * .02, .55, .055, .4, .025, false).rotation.y = .22 - i * .1;
  // satchel on the floor at the end
  r.box(C.teal, W / 2 + .22, .2, .12, .42, .36, .22, .09);
  r.box(C.oakLight, W / 2 + .22, .14, .24, .3, .14, .06, .03, false);
  r.torus(C.oakLight, W / 2 + .22, .46, .12, .14, .03, null, false);
  // under-bench wicker basket with blanket
  r.box(0xd7b181, -W / 2 + .78, .15, .02, .62, .26, .5, .07);
  r.box(0xf5e2c4, -W / 2 + .78, .4, .02, .5, .24, .4, .1);
  return r;
}
function buildEastHall(scene, area, ctx) {
  const {edges, doors, props, bounds} = ctx;
  const e0 = edgeAt(edges, -22.92, -0.45);   // west exit to school
  const e1 = edgeAt(edges, -20.66, -1.79);   // gym double doors
  const e2 = edgeAt(edges, -15.39, -4.89);   // north wall with music door
  const e3 = edgeAt(edges, -6.66, -10.05);   // back corner wall
  const e4 = edgeAt(edges, -2.24, -7.45);    // north wall with art-room door
  const e6 = edgeAt(edges, 7.24, -1.95);     // locker bank notch
  const e7 = edgeAt(edges, 13.16, -5.45);    // right wall with basement door
  const anims = [];

  // -- Exits: warm arches for the cutaway doors, readable wall signs for the
  // recessed north doors. --
  const westCut = cutFor(e0, doors, 'west');
  if (westCut) cutawayDoor(scene, e0, westCut, 'SCHOOL', {maxWidth: 2.1, trim: .12, bg: '#4f7f86', ink: '#2f4f54', mat: C.teal, faceCamera: true, bounds, signW: 2.0});
  const gymCut = cutFor(e1, doors, 'gym-doors');
  if (gymCut) cutawayDoor(scene, e1, gymCut, 'GYM', {maxWidth: 3.2, bg: '#b5644f', ink: '#5c3127', mat: C.coral, signW: 2.1, faceCamera: true, bounds});
  const baseCut = cutFor(e7, doors, 'school-basement');
  if (baseCut) cutawayDoor(scene, e7, baseCut, 'BASEMENT', {maxWidth: 2.9, trim: .5, bg: '#55646b', ink: '#2f3a3f', mat: C.slate, faceCamera: true, bounds, signW: 2.45, tint: '#ffe8c0'});
  const musicCut = cutFor(e2, doors, 'music-door');
  if (musicCut) mountSign(scene, e2, musicCut.center, 2.86, 'MUSIC', {w: 2.15, h: .46, bg: '#7c6398', paper: '#fff4e6', ink: '#3f3358', inset: .14});
  const artCut = cutFor(e4, doors, 'art-door');
  if (artCut) mountSign(scene, e4, artCut.center, 2.86, 'ART ROOM', {w: 2.45, h: .46, bg: '#c97759', paper: '#fff4e4', ink: '#5c3526', inset: .14});

  // Music and art door icons beside the doorways.
  const noteIcon = wallRig(scene, e2, 3.08, .1, 0);
  noteIcon.box(C.oakDark, 0, 2.84, .06, .54, .54, .09, .045, false);
  noteIcon.box(C.paper, 0, 2.84, .11, .46, .46, .03, .03, false);
  noteIcon.panel(iconTex('note'), 0, 2.84, .14, .42, .42, {cast: false});
  const palIcon = wallRig(scene, e4, 3.72, .1, 0);
  palIcon.box(C.oakDark, 0, 2.82, .06, .54, .54, .09, .045, false);
  palIcon.box(C.paper, 0, 2.82, .11, .46, .46, .03, .03, false);
  palIcon.panel(iconTex('palette'), 0, 2.82, .14, .42, .42, {cast: false});

  // -- Gallery cork board between the west exit and the music door. --
  corkBoard(scene, e2, 1.64, 1.9, 2.35, 1.28, [
    {tex: drawingTex(0), x: -.92, y: .2, w: .56, h: .42, tilt: -.04, pin: C.red},
    {tex: paperTex(2), x: -.26, y: .26, w: .4, h: .48, tilt: .03, pin: C.brass},
    {tex: drawingTex(4), x: .42, y: .16, w: .54, h: .4, tilt: -.02, pin: C.leaf},
    {tex: paperTex(1), x: .92, y: .2, w: .36, h: .44, tilt: .05, pin: C.plum},
    {tex: drawingTex(6), x: -.4, y: -.36, w: .5, h: .38, tilt: -.03, pin: C.sky},
    {tex: paperTex(4), x: .52, y: -.34, w: .38, h: .42, tilt: .04, pin: C.red},
  ], {inset: .08});
  {
    const p = edgePoint(e2, 1.64, .16);
    sign(scene, 'GALLERY', p.x, 2.82, p.z, e2.ry, {w: 2.15, h: .42, bg: '#4f7f86', ink: '#2f4f54', paper: '#fff5e2', post: false, cast: false});
  }

  // -- Star of the Week chart right of the music door. --
  const starP = edgePoint(e2, 9.02, .09);
  board(scene, 'Star of the Week', starP.x, 1.98, starP.z, e2.ry, 1.52, .98, 0xd9a25e);
  wallSconce(wallRig(scene, e2, 9.75, .1, 0), 0, 2.72, 0, {s: .8});

  // -- Back corner wall: kindness banner, art line, coat hooks and fountain. --
  const cornerR = wallRig(scene, e3, 2.25, .08, 0);
  {
    const cp = cornerR.world(0, .14);
    sign(scene, 'KINDNESS COUNTS', cp.x, 3.02, cp.z, e3.ry, {w: 2.45, h: .36, bg: '#4f7f86', paper: '#fff5e2', ink: '#2f4f54', post: false, cast: false});
  }
  artClothesline(cornerR, -1.95, 1.95, 2.66, [5, 1, 3, 7], {z: .14, sag: .12, w: .56, h: .42});
  cornerR.box(C.oak, 0, 1.5, .09, 2.55, .14, .13, .04, false);
  for (let i = 0; i < 5; i++) {
    const hx = -1.02 + i * .51;
    cornerR.rod(C.brass, hx, 1.57, .17, .035, .14, .035, false, {rx: PI / 2});
    cornerR.ball(C.brass, hx, 1.64, .24, .052, .052, .052, false);
  }
  // hanging jacket, backpack, scarf and raincoat
  cornerR.ball(C.mint, -1.02, 1.16, .21, .27, .48, .16, false);
  cornerR.ball(C.mint, -1.02, 1.38, .21, .2, .2, .15, false);
  cornerR.box(C.mint, -1.02, .9, .21, .24, .12, .14, .05, false);
  cornerR.box(C.coral, -.51, 1.14, .24, .34, .44, .2, .09, false);
  cornerR.box(C.oakLight, -.51, .97, .27, .24, .15, .07, .04, false);
  cornerR.torus(C.oakLight, -.51, 1.4, .22, .12, .03, null, false);
  cornerR.box(C.butter, 0, 1.1, .2, .13, .52, .13, .05, false);
  cornerR.box(C.butter, 0, 1.36, .22, .36, .12, .12, .05, false).rotation.z = .25;
  cornerR.box(C.sky, .51, 1.12, .21, .3, .5, .16, .08, false);
  cornerR.box(C.paper, .51, 1.24, .3, .18, .12, .03, .02, false);
  cornerR.box(C.plum, 1.02, 1.16, .2, .26, .38, .14, .08, false);
  cornerR.rod(C.cream, 1.02, 1.16, .2, .03, .5, .03, false, {rz: .1});
  // drinking fountain with tiled splashback and brass bubbler
  {
    const f = wallRig(scene, e3, 4.05, .08, 0);
    const fw = f.world(0, .26);
    shadow(scene, fw.x, fw.z, .78, .68, .027);
    f.box(0xf6e9d6, 0, 1.06, .08, .66, .64, .1, .05, false);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const tile = [0xbfe0dc, 0xfff2dc, 0xf3d6bd, 0xd4e9e4][(i + j) % 4];
      f.box(tile, -.24 + i * .16, .86 + j * .16, .135, .145, .145, .025, .015, false);
    }
    // porcelain column and basin
    f.lathe(0xfff6ea, 0, .1, .28, [[0, 0], [.17, 0], [.15, .06], [.1, .12], [.09, .62], [.13, .8], [.22, .86], [.26, .9], [.22, .94], [0, .92]], {segments: 16});
    f.torus(C.brass, 0, .98, .28, .25, .028, {rx: PI / 2}, false);
    f.ball(0xd7e9e8, 0, 1.01, .28, .17, .035, .14, false);
    f.rod(C.brass, 0, 1.14, .16, .032, .2, .04, false);
    f.rod(C.brass, 0, 1.24, .23, .028, .16, .028, false, {rx: PI / 2});
    f.ball(C.slate, 0, 1.04, .42, .055, .055, .055, false);
    f.rod(C.metal, 0, 1.15, .14, .025, .18, .025, false, {rz: PI / 2});
    // little paper cup dispenser and a plant on the side
    f.box(C.sky, .33, 1.14, .15, .14, .26, .14, .05, false);
    f.rod(C.paper, .33, 1.05, .15, .03, .1, .03, false);
    f.torus(C.brass, -.4, 1.5, .12, .11, .025, null, false);
    f.box(C.coral, -.4, 1.29, .16, .24, .38, .08, .04, false);
  }

  // -- Locker bank on its real notch footprint, reading as the hall's right wall. --
  const lockers = props.get('lockers');
  if (lockers) {
    const fit = edgeFit(lockers.fb, e6);
    const width = Math.min(5.85, fit.tW - .25), depth = .82;
    const dCenter = fit.dMax - depth / 2 - .01, tCenter = fit.tC + .02;
    const p = edgePoint(e6, tCenter, dCenter);
    const r = rig(scene, p.x, p.z, e6.ry, 0);
    const front = r.world(0, depth / 2);
    shadow(scene, front.x, front.z, width + .5, 1.2, .027);
    r.box(0x9ba8a0, 0, 1.18, -.02, width + .06, 2.3, depth - .08, .09);
    r.box(0x7a858c, 0, .14, 0, width + .1, .28, depth - .02, .06);
    r.box(C.oakDark, 0, 2.38, -.02, width + .24, .16, depth + .05, .055);
    r.box(C.oakLight, 0, 2.47, 0, width + .12, .07, depth + .02, .035);
    const cols = 8, colW = (width - .08) / cols;
    const colors = [0x9fc4dc, 0x9fd3bb, 0xaebce6, 0xf0d48f, 0xeab09f, 0xf0e2c6, 0xb3cfb0, 0x94b7d2];
    for (let i = 0; i < cols; i++) {
      const lx = -width / 2 + .04 + (i + .5) * colW, col = colors[i % colors.length], fz = depth / 2 + .02;
      if (i === 5) {
        r.box(0x5f554d, lx, 1.14, depth / 2 - .25, colW - .08, 1.68, .08, .03, false);
        r.box(0x6d6056, lx, 1.06, depth / 2 - .22, colW - .12, .06, .44, .025, false);
        r.box(C.sky, lx - .04, 1.2, depth / 2 - .06, .24, .14, .26, .03, false);
        r.box(C.coral, lx + .02, .88, depth / 2 - .06, .36, .34, .2, .07, false);
        r.box(col, lx + colW * .34, 1.14, depth / 2 + .34, colW - .18, 1.66, .08, .055).rotation.y = -.72;
      } else {
        r.box(col, lx, 1.12, 0, colW - .08, 1.72, depth - .06, .08);
        r.box(col, lx, 2.06, 0, colW - .08, .44, depth - .06, .19);
        r.box(0x4d5e65, lx, 2.16, fz + .02, colW * .48, .03, .025, .012, false);
        for (let k = 1; k < 3; k++) r.box(0x4d5e65, lx, 2.16 - k * .07, fz + .02, colW * .44, .027, .025, .012, false);
        r.ball(C.brass, lx + colW * .18, 1.26, fz + .06, .055, .075, .045, false);
        r.rod(C.brass, lx + colW * .18, 1.18, fz + .075, .025, .11, .025, false, {rx: PI / 2});
        r.box(C.cream, lx + colW * .04, 1.72, fz + .03, .2, .12, .025, .02, false);
        if (i === 2 || i === 6) r.panel(labelTex(String(10 + i), '#f6e7c8'), lx + colW * .04, 1.72, fz + .046, .16, .09, {cast: false});
        r.box(0xc4d3d4, lx, .36, fz + .02, colW - .14, .08, .03, .015, false);
        if (i === 2 || i === 6) {
          r.panel(paperTex(i), lx - .05, 1.48, fz + .06, .25, .29, {rz: i === 2 ? -.07 : .06, cast: false});
          r.ball(i === 2 ? C.red : C.butter, lx - .05, 1.61, fz + .08, .04, .035, .025, false);
        }
        if (i === 1) r.panel(drawingTex(2), lx + .02, 1.94, fz + .055, .26, .2, {rz: .05, cast: false});
      }
    }
    // header sign over the locker bank, facing into the hall
    const hp = r.world(0, depth / 2 + .04);
    sign(scene, 'LOCKERS', hp.x, 2.68, hp.z, e6.ry, {w: 2.0, h: .4, bg: '#4f7f86', ink: '#2f4f54', paper: '#fff5e2', post: false, cast: false});
    // lost-and-found basket and a trailing plant on top
    const topP = r.world(-width / 2 + .55, -.05);
    pottedPlant(scene, topP.x, topP.z, {s: .58, pot: C.coral, y: 2.52, leaves: 5, blooms: [C.pink], shadow: false});
    r.box(0xd9b07a, width / 2 - .7, 2.72, 0, .74, .26, .48, .07);
    r.box(C.paper, width / 2 - .7, 2.86, .19, .4, .16, .03, .02, false);
  }

  // -- Window seat on the hall-bench footprint, window above it. --
  const hallBench = props.get('hall-bench');
  if (hallBench) {
    const yaw = longestEdgeYaw(hallBench.fb);
    const r = rig(scene, hallBench.fb.cx, hallBench.fb.cz, yaw, 0);
    hallWindowBench(scene, r, 3.5);
  }
  // A compact side bench by the right wall, clamped inside the floor.
  if (props.get('edge-bench-east')) {
    const eb = props.get('edge-bench-east');
    const yaw = longestEdgeYaw(eb.fb);
    const r = rig(scene, 12.05, -1.9, yaw, 0);
    shadow(scene, 12.05, -1.9, 2.9, .95, .027);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.lathe(C.walnut, sx * 1.15, 0, sz * .22, turnedProfile(.44, .055), {segments: 12});
    r.box(C.oak, 0, .44, 0, 2.65, .13, .62, .07);
    r.box(C.oakLight, 0, .52, .02, 2.55, .05, .52, .04, false);
    r.box(C.oak, 0, .88, -.26, 2.65, .52, .1, .06);
    for (let i = 0; i < 3; i++) r.box(C.oakLight, -.8 + i * .8, .88, -.19, .62, .32, .04, .03, false);
    lPillow(r, C.lavender, -.7, .66, .02, .5, .16, .44, .04, 0, 0);
  }

  // -- Window over the hall bench and a second one near the art door wall. --
  const winP = edgePoint(e4, 5.0, .07);
  windowArt(scene, winP.x, 2.13, winP.z, e4.ry, 1.95, 1.16, 0x90bab6, 0xb7e5f6);

  // -- Floor: long woven runner, round rug near lockers, paw-print path. --
  runnerRug(scene, -5.2, .15, 18.0, 3.3, -.11, [0x6f9aa0, 0xf5e6c8, 0xe9b0a1, 0xf2d38b, 0xb6c8de], 'diamond', .022);
  ovalRug(scene, 8.3, .7, 3.2, 2.15, [0xe7cfae, 0xaecfc9, 0xf6ead0, 0xeab4a4, 0xf4d991, 0xb6c7de], 'braid', .022);
  // hop-scotch paw prints leading toward the art room
  const pawMat = mat(0xd9b687, {transparent: true, opacity: .62});
  for (let i = 0; i < 6; i++) {
    const px = -16.2 + i * 3.0, pz = -1.6 + i * 1.05, yaw = .2 + i * .12;
    const pad = soft(scene, 0xd9b687, px, .03, pz, .42, .014, .34, .17, yaw, false); pad.material = pawMat;
    for (let k = 0; k < 3; k++) soft(scene, 0xd9b687, px + (k - 1) * .16, .03, pz + .28, .14, .014, .18, .07, yaw, false).material = pawMat;
  }

  // -- Plants and warm pendants along the corridor. --
  const pf = edgePoint(e3, 4.9, .38);
  pottedPlant(scene, pf.x, pf.z, {s: .78, pot: C.mint, blooms: [C.butter, C.coral]});
  const pw = edgePoint(e4, 5.9, .42);
  pottedPlant(scene, pw.x, pw.z, {s: .7, pot: C.coral});
  pendantLamp(scene, -13.2, .35, {y: 3.15, color: C.teal, r: .32, light: 3.6, distance: 13});
  pendantLamp(scene, -4.9, .2, {y: 3.25, color: C.coral, r: .36, light: 4.8, distance: 15});
  pendantLamp(scene, 3.9, .95, {y: 3.16, color: C.butter, r: .32, light: 3.6, distance: 13});
  pendantLamp(scene, 10.2, -.6, {y: 3.2, color: C.lavender, r: .28, light: 2.2, distance: 10});
  const centre = {x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2};
  pointLight(scene, 0xffe8c4, centre.x, 4.4, centre.z, 5.5, 24);
  return anims;
}

// ---------------------------------------------------------------------------
// SCHOOL GYM
// ---------------------------------------------------------------------------
function ballTex(kind) {
  return cached('ball-' + kind, () => canvas(256, 128, (g, W, H) => {
    if (kind === 'basket') {
      g.fillStyle = '#e98a5c'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#5d3a2b'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
      g.beginPath(); g.arc(W * .25, H / 2, H * .36, 0, TAU); g.stroke();
      g.beginPath(); g.arc(W * .75, H / 2, H * .36, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(W * .25, 0); g.bezierCurveTo(W * .18, H * .3, W * .18, H * .7, W * .25, H); g.stroke();
      g.beginPath(); g.moveTo(W * .75, 0); g.bezierCurveTo(W * .82, H * .3, W * .82, H * .7, W * .75, H); g.stroke();
    } else if (kind === 'sport') {
      g.fillStyle = '#fff8ea'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#7fb4b8'; g.fillRect(0, H * .38, W, H * .24);
      g.fillStyle = '#f2c15e'; for (let i = 0; i < 4; i++) { const x = 32 + i * 64; starPath(g, x, H / 2, 15, 7); g.fill(); }
      g.strokeStyle = '#d9c8a8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H * .18); g.lineTo(W, H * .18); g.moveTo(0, H * .82); g.lineTo(W, H * .82); g.stroke();
    } else {
      g.fillStyle = '#f4a9b6'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#a9d6c2'; g.fillRect(0, 0, W, H / 2);
      g.fillStyle = '#fff3d6'; g.fillRect(0, H * .44, W, H * .12);
      g.fillStyle = '#f6d581'; g.beginPath(); g.arc(W * .25, H * .25, 13, 0, TAU); g.fill(); g.beginPath(); g.arc(W * .75, H * .75, 11, 0, TAU); g.fill();
    }
  }));
}
function ballMesh(scene, kind, x, y, z, r = .2) {
  const geo = new T.SphereGeometry(r, 18, 12);
  const material = new T.MeshLambertMaterial({map: ballTex(kind)});
  const m = new T.Mesh(geo, material); m.position.set(x, y, z);
  m.rotation.set((x * 7) % 1, (z * 5) % 1, (x + z) % 1); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
function gymBench(scene, cx, cz, yaw, i) {
  const r = rig(scene, cx, cz, yaw, 0);
  shadow(scene, cx, cz, 2.1, .85, .027);
  const W = 1.82;
  // cast iron ends
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - .12);
    r.box(C.dark, x, .3, 0, .09, .56, .52, .04);
    r.box(C.dark, x, .62, -.22, .08, .62, .09, .035);
    r.rod(C.metal, x, .06, 0, .045, .72, .045, false, {rz: PI / 2});
    r.ball(C.brass, x, .94, -.22, .045, .045, .045, false);
  }
  // seat slats
  for (let k = 0; k < 3; k++) r.box(k % 2 ? C.oakLight : C.oak, 0, .49, -.18 + k * .18, W, .07, .15, .035);
  // back slats
  for (let k = 0; k < 2; k++) r.box(k ? C.oakLight : C.oak, 0, .76 + k * .18, -.24, W - .06, .13, .065, .03);
  // cushion, bottle, towel and scorebook
  if (i === 1) {
    r.box(C.teal, 0, .56, 0, W - .3, .09, .42, .06);
    r.box(C.cream, -.3, .635, 0, .5, .05, .34, .04, false).rotation.y = .2;
    r.box(C.paper, .32, .62, .02, .42, .03, .32, .03, false).rotation.y = -.12;
    r.box(C.oakDark, .32, .63, .02, .42, .025, .32, .03, false).rotation.y = -.12;
  }
  if (i === 0) {
    r.rod(C.sky, .5, .66, .05, .085, .3, .085);
    r.rod(C.cream, .5, .83, .05, .07, .06, .075, false);
    r.box(C.coral, -.4, .56, .02, .55, .08, .38, .05).rotation.y = .15;
    lPillow(r, C.butter, -.62, .48, .02, .6, .12, .44, .1, 0, 0);
  }
  if (i === 2) {
    r.rod(C.coral, -.4, .66, .05, .08, .28, .08);
    r.box(C.paper, .25, .6, .02, .5, .035, .36, .03, false).rotation.y = .1;
  }
  return r;
}
function buildGym(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -21.66, -0.55);   // left wall with hallway door
  const e1 = edgeAt(edges, -15.66, -2.95);   // tall north wall: hoop + climbing rope
  const e2 = edgeAt(edges, -3.82, -8.61);    // tall north-east wall: field door, windows
  const ip = id => {
    const item = area.interactables.find(i => i.id === id);
    return item ? at(item.point.x, item.point.y) : null;
  };
  const anims = [];

  // Door portal to the hallway and field door sign on the real gaps.
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) cutawayDoor(scene, e0, doorCut, 'HALLWAY', {maxWidth: 3.2, bg: '#4f7f86', ink: '#2f4f54', mat: C.mint, faceCamera: true, bounds: ctx.bounds, signW: 2.3});
  const fieldCut = cutFor(e2, doors, 'back-door');
  if (fieldCut) mountSign(scene, e2, fieldCut.center, 2.86, 'PLAY FIELD', {w: 2.55, h: .46, bg: '#5d8f7c', paper: '#f6fff4', ink: '#2f4d3d', inset: .14});

  // -- Painted basketball court aligned with the hoop wall. --
  const hoopSpot = ip('hoop') ?? {x: -10.6, z: -5.2};
  const tHoop = (hoopSpot.x - e1.a.x) * e1.ux + (hoopSpot.z - e1.a.z) * e1.uz;
  const wallHoop = edgePoint(e1, tHoop, 0);
  const courtC = {x: wallHoop.x + e1.nx * 5.4, z: wallHoop.z + e1.nz * 5.4};
  const court = new T.Group();
  court.position.set(courtC.x, .021, courtC.z);
  court.rotation.y = e1.ry;
  scene.add(court);
  const courtMesh = new T.Mesh(new T.PlaneGeometry(5.9, 9.2), new T.MeshLambertMaterial({map: courtTex(), transparent: true, depthWrite: false, side: T.DoubleSide}));
  courtMesh.rotation.x = PI / 2; courtMesh.renderOrder = 1; court.add(courtMesh);

  // -- Hoop mounted on the north wall at the real look point. --
  const hoop = wallRig(scene, e1, tHoop, .06, 0);
  const hw = hoop.world(0, .9);
  shadow(scene, hw.x, hw.z, 1.35, 1.2, .026);
  hoop.box(C.slate, 0, 2.76, .12, .16, .16, .26, .04, false);
  hoop.box(C.metal, 0, 3.12, .2, .1, .1, .46, .035, false);
  hoop.rod(C.metal, 0, 3.22, .38, .04, .34, .04, false, {rx: -.6, rz: 0});
  // padded backboard frame + textured face
  hoop.box(0xdd866d, 0, 2.7, .3, 1.76, 1.24, .09, .06, false);
  hoop.box(0xfff6e8, 0, 2.7, .352, 1.62, 1.1, .045, .045, false);
  hoop.panel(backboardTex(), 0, 2.7, .38, 1.54, 1.02, {cast: false});
  // rim, bracket and woven net
  hoop.box(0xe07e5f, 0, 2.2, .64, .46, .075, .55, .03, false);
  hoop.torus(0xe07e5f, 0, 2.3, .95, .36, .048, {rx: PI / 2}, true);
  hoop.rod(C.slate, 0, 2.22, .72, .028, .18, .028, false, {rx: .5});
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, rr = .33;
    const x1 = Math.cos(a) * rr, z1 = .95 + Math.sin(a) * rr;
    const x2 = Math.cos(a + .55) * .2, z2 = .95 + Math.sin(a + .55) * .2;
    segment(scene, ...(() => { const p1 = hoop.world(x1, z1), p2 = hoop.world(x2, z2); return [0xfff5e1, p1.x, 2.28, p1.z, p2.x, 1.88, p2.z, .016, .014, false]; })());
    segment(scene, ...(() => { const p1 = hoop.world(x1, z1), p2 = hoop.world(x2, z2); return [0xfff5e1, p1.x, 2.28, p1.z, p2.x, 1.88, p2.z, .016, .014, false]; })());
  }
  hoop.torus(0xfff5e1, 0, 1.88, .95, .2, .024, {rx: PI / 2}, false);
  // wall padding behind the hoop in teal and cream blocks
  {
    const padCols = [0x7fb4b8, 0xfff0d4, 0x7fb4b8, 0xfff0d4];
    for (let row = 0; row < 2; row++) for (let k = 0; k < 8; k++) {
      const t = 3.0 + k * .72 + .36, r = wallRig(scene, e1, t, .07, 0);
      const col = padCols[(k + row) % padCols.length];
      r.box(col, 0, .62 + row * .58, .045, .68, .54, .1, .05, false);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) r.ball(C.brass, sx * .24, .62 + row * .58 + sy * .18, .1, .03, .03, .022, false);
    }
  }

  // -- Climbing rope on a wall bracket at the real look point. --
  const ropeSpot = ip('climbing-rope');
  if (ropeSpot) {
    const tRope = (ropeSpot.x - e1.a.x) * e1.ux + (ropeSpot.z - e1.a.z) * e1.uz;
    const dRope = Math.max(.9, (ropeSpot.x - e1.a.x) * e1.nx + (ropeSpot.z - e1.a.z) * e1.nz - .06);
    const r = wallRig(scene, e1, tRope, .06, 0);
    r.box(C.oakDark, 0, 3.12, dRope / 2, .12, .12, dRope + .24, .045, false);
    r.rod(C.oakDark, 0, 2.86, .2, .045, .66, .05, false, {rx: -.68});
    r.ball(C.metal, 0, 3.12, dRope, .12, .12, .12, false);
    r.rod(0xdcb684, 0, 1.7, dRope, .058, 2.68, .07, true);
    // braided wraps and knots down the rope
    for (let i = 0; i < 7; i++) {
      const ky = .5 + i * .4;
      r.torus(0xc99f68, 0, ky, dRope, .075, .03, {rx: PI / 2}, false);
      r.ball(0xcaa16c, 0, ky + .17, dRope, .085, .09, .085, false);
    }
    r.ball(C.gold, 0, 2.78, dRope, .13, .14, .13, false);
    r.rod(C.brassDark, 0, 2.62, dRope, .04, .1, .04, false);
    // soft landing mat shadow and chalk circle
    const floorPt = r.world(0, dRope);
    shadow(scene, floorPt.x, floorPt.z, .7, .7, .026);
    const ring = new T.Mesh(new T.RingGeometry(.36, .44, 24), new T.MeshBasicMaterial({color: 0xfff1d4, transparent: true, opacity: .5, side: T.DoubleSide}));
    ring.rotation.x = -PI / 2; ring.position.set(floorPt.x, .023, floorPt.z); scene.add(ring);
  }

  // -- Wall dressing: team signs, bunting, scoreboard, poster and high windows. --
  const signL = wallRig(scene, e1, 2.1, .07, 0);
  const slp = signL.world(0, .1);
  sign(scene, 'GO TEAM!', slp.x, 2.2, slp.z, e1.ry, {w: 2.5, h: .66, bg: '#d98b6a', ink: '#5b4034', paper: '#fff3d6', post: false, cast: false});
  bunting(signL, -1.75, 1.75, 3.12, [C.teal, C.coral, C.butter, C.plum], {z: .14, sag: .14, count: 9});
  // scoreboard between hoop and rope
  {
    const sr = wallRig(scene, e1, 7.55, .08, 0);
    sr.box(C.oakDark, 0, 2.62, .05, 2.08, 1.06, .12, .06, false);
    sr.box(0x2f3440, 0, 2.62, .12, 1.9, .9, .06, .04, false);
    sr.panel(scoreboardTex(), 0, 2.62, .155, 1.82, .84, {cast: false});
    for (const sx of [-1, 0, 1]) {
      sr.rod(C.brassDark, sx * .6, 3.22, .2, .02, .2, .02, false);
      sr.lathe(C.brass, sx * .6 + .08, 3.18, .2, [[0, 0], [.09, 0], [.12, .06], [.08, .14], [0, .16]], {segments: 12, cast: false, material: mat(C.brass, {side: T.DoubleSide})});
    }
  }
  const posterR = wallRig(scene, e1, 11.45, .08, 0);
  posterR.box(C.oakDark, 0, 2.04, .06, 1.3, 1.24, .09, .05, false);
  posterR.box(C.paper, 0, 2.04, .11, 1.18, 1.12, .03, .03, false);
  posterR.panel(posterTex('sport'), 0, 2.04, .135, 1.1, 1.02, {cast: false});
  wallClock(wallRig(scene, e1, 12.55, .09, 0), 0, 2.86, 0, .46);

  const cornerSign = wallRig(scene, e2, 2.3, .07, 0);
  const csp = cornerSign.world(0, .1);
  sign(scene, 'WILDCATS', csp.x, 2.16, csp.z, e2.ry, {w: 2.4, h: .62, bg: '#4f8f96', ink: '#2f4f54', paper: '#fff4de', post: false, cast: false});
  bunting(cornerSign, -1.7, 1.7, 3.1, [C.butter, C.coral, C.mint, C.lavender], {z: .14, sag: .15, count: 8});
  for (const t of [9.95, 12.45, 14.95]) {
    const p = edgePoint(e2, t, .07);
    windowArt(scene, p.x, 2.58, p.z, e2.ry, 1.44, .74, 0x7eb9bc, 0xc9ebf5);
  }

  // -- Folded blue mats in the real corner footprint. --
  const mats = props.get('blue-mats');
  if (mats) {
    const yaw = longestEdgeYaw(mats.fb);
    const r = rig(scene, mats.fb.cx, mats.fb.cz, yaw, 0);
    shadow(scene, mats.fb.cx, mats.fb.cz, 3.4, 1.45, .026);
    const mw = 3.3, md = 1.08;
    r.box(0x6d96b1, 0, .11, 0, mw, .22, md, .075);
    r.box(0x85b1c9, 0, .29, -.02, mw - .08, .16, md - .04, .065).rotation.y = .025;
    r.box(0x6d96b1, 0, .44, .02, mw - .14, .15, md - .08, .06, false).rotation.y = -.02;
    r.box(0x9dc4d8, 0, .575, 0, mw - .22, .13, md - .12, .055).rotation.y = .02;
    for (const sx of [-1.02, 1.02]) {
      r.box(C.cream, sx, .36, 0, .1, .62, md + .04, .025, false);
      r.box(C.cream, sx, .05, 0, .1, .09, md + .04, .025, false);
      r.torus(C.brass, sx, .68, .2, .1, .025, null, false);
    }
    // rolled mat with spiral ends, straps and carry handle
    const roll = r.rod(0x6d96b1, .78, .78, -.02, .16, 2.1, .16, true, {rz: PI / 2});
    void roll;
    for (const lx of [.12, 1.44]) r.torus(C.cream, lx, .78, -.02, .165, .03, {ry: PI / 2}, false);
    for (const s of [-1, 1]) {
      const cap = r.rod(0xaecfdf, .78 + s * 1.06, .78, -.02, .14, .02, .14, false, {rz: PI / 2});
      void cap;
    }
    r.torus(C.cream, .78, .95, -.02, .14, .028, {rx: PI / 2}, false);
    r.ball(0x9dc4d8, -1.12, .69, .08, .16, .08, .15, false);
  }

  // -- Bleachers along the north-east wall, crafted wooden tiers and rails. --
  const bleachers = props.get('bleachers');
  if (bleachers) {
    const cx = 7.5, cz = -1.72, yaw = -.02, W = 8.65;
    const r = rig(scene, cx, cz, yaw, 0);
    shadow(scene, cx, cz, W + .5, 4.9, .03);
    const rows = [
      {lz: 1.68, y: .46}, {lz: .86, y: .79}, {lz: .04, y: 1.12}, {lz: -.78, y: 1.45},
    ];
    // steel uprights
    for (const sx of [-W / 2 + .3, -W / 4, 0, W / 4, W / 2 - .3]) {
      r.box(C.metal, sx, .72, -.2, .09, 1.44, .16, .03, false);
      r.rod(C.metal, sx, 1.5, -.78, .04, 1.3, .04, false);
      r.rod(C.metal, sx, 1.5, .04, .04, .5, .04, false);
    }
    for (let i = 0; i < rows.length; i++) {
      const {lz, y} = rows[i];
      const boardCol = i % 2 ? 0xd7aa74 : 0xcaa06c;
      // riser front panel
      const riserCol = [0x7fb4b8, 0xfff0d4, 0xcaa06c, 0x7fb4b8][i];
      r.box(riserCol, 0, (y - .06) / 2, lz + .3, W - .2, Math.max(.2, y - .1), .08, .035, false);
      // seat planks
      r.box(boardCol, 0, y - .05, lz, W, .13, .78, .06);
      for (const dz of [-.24, .24]) r.box(i % 2 ? 0xc39a68 : 0xd2a975, 0, y - .01, lz + dz, W - .02, .03, .16, .02, false);
      r.box(C.oakDark, 0, y - .13, lz + .4, W + .04, .17, .09, .035, false);
      // plank seams
      for (let k = 1; k < 12; k++) r.box(0xa87c52, -W / 2 + k * W / 12, y + .02, lz + .4, .035, .03, .57, .012, false);
      // support brackets
      for (const sx of [-3.8, -2.25, -.7, .85, 2.4, 3.85]) {
        r.box(0x6e7c84, sx, y - .3, lz, .085, .36, .56, .03, false);
      }
    }
    // rear backrest and rail
    r.box(0x6f9a9e, 0, .85, -1.92, W, 1.5, .12, .05, false);
    r.box(C.oakDark, 0, 1.64, -1.88, W + .08, .14, .26, .05);
    // curved end cheeks built from stepped oak boards
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + .02);
      for (let k = 0; k < 4; k++) r.box(C.oakDark, x, .2 + k * .42, 1.68 - k * .82, .13, .46, .86, .045);
      r.box(C.oakDark, x, .5, -1.72, .13, 1.1, .4, .045);
      // newel post + ball cap
      r.lathe(C.oak, x, 0, 2.04, turnedProfile(1.38, .075), {segments: 14});
      r.ball(C.brass, x, 1.44, 2.04, .11, .11, .11, false);
      r.lathe(C.oak, x, 0, -1.74, turnedProfile(1.86, .075), {segments: 14});
      r.ball(C.brass, x, 1.92, -1.74, .11, .11, .11, false);
      // sloping handrail
      const rail = r.rod(C.oak, x, 1.32, .16, .06, 4.1, .07, true, {rx: 1.15});
      void rail;
    }
    // seat life: cushions, cheer blanket, bottles, folded pennant
    lPillow(r, C.coral, -1.2, 1.12, -.66, .62, .14, .52, .08, 0, 0);
    lPillow(r, C.butter, 1.55, .79, .98, .58, .13, .5, -.1, 0, 0);
    lPillow(r, C.lavender, 2.1, .46, 1.62, .56, .13, .48, .06, 0, 0);
    r.box(0xe9b39d, -2.5, 1.5, -.7, 1.02, .07, .62, .04, false).rotation.y = .16;
    r.box(0xfff1d6, -2.5, 1.55, -.7, .88, .05, .5, .035, false).rotation.y = .16;
    for (const [bx, by, bz, col] of [[-.4, 1.52, -.66, C.sky], [.2, 1.2, .1, C.coral], [2.7, .86, .92, C.teal]]) {
      r.rod(col, bx, by + .08, bz, .075, .26, .075, true);
      r.rod(C.cream, bx, by + .22, bz, .065, .05, .07, false);
    }
    r.box(C.purple ?? C.plum, -.9, .58, 1.6, .62, .05, .4, .03, false).rotation.y = .22;
  }

  // -- Front benches: three slatted benches along the real footprint. --
  const benches = props.get('front-benches');
  if (benches) {
    let yaw = longestEdgeYaw(benches.fb);
    if (Math.cos(yaw) < 0) yaw += PI;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [i, off] of [[0, -1.86], [1, 1.86], [2, 0]]) {
      gymBench(scene, benches.fb.cx + off * c, benches.fb.cz - off * s, yaw, i);
    }
  }

  // -- Rolling ball cart at the real ball-bin footprint. --
  const bin = props.get('ball-bin');
  if (bin) {
    const bx = bin.fb.cx, bz = bin.fb.cz - .16;
    const r = rig(scene, bx, bz, .314, 0);
    shadow(scene, bx, bz, 3.5, 1.5, .027);
    for (const sx of [-1.3, 1.3]) for (const sz of [-.4, .4]) {
      r.lathe(C.dark, sx, .02, sz, [[0, 0], [.13, 0], [.14, .05], [.13, .1], [.06, .12], [0, .12]], {segments: 16}).rotation.z = PI / 2;
      r.ball(C.brass, sx + Math.sign(sx) * .085, .13, sz, .05, .05, .05, false);
    }
    // wooden frame and slatted sides
    r.box(C.oak, 0, .52, 0, 2.95, .62, 1.04, .09);
    r.box(C.oakDark, 0, .2, 0, 2.66, .1, .92, .05, false);
    for (let i = 0; i < 9; i++) r.box(i % 2 ? C.oakLight : C.oak, -1.26 + i * .315, .54, .535, .09, .62, .045, .025, false);
    for (const sx of [-1.5, 1.5]) r.box(C.oakDark, sx, .8, 0, .08, .72, 1.06, .04);
    r.box(0xead8b4, 0, .86, 0, 3.08, .1, 1.18, .055);
    r.box(C.metal, 0, .91, .6, 2.55, .055, .04, .02, false);
    for (const sx of [-1.25, 1.25]) r.rod(C.metal, sx, .84, 0, .036, .46, .04, false, {rx: PI / 2});
    // push handle
    r.rod(C.metal, 1.55, .8, 0, .042, .64, .045, false, {rz: -.5});
    r.rod(C.wood, 1.78, 1.07, 0, .036, .55, .036, false, {rx: PI / 2});
    // balls piled inside: basketballs, sport balls and pastel playground balls
    const balls = [
      [-1.02, .96, .12, 'basket'], [-.5, 1.0, -.14, 'sport'], [.02, .96, .14, 'play'], [.55, 1.0, -.14, 'basket'], [1.06, .96, .12, 'sport'],
      [-.78, 1.18, -.12, 'play'], [-.22, 1.2, .16, 'basket'], [.35, 1.18, -.1, 'play'], [.86, 1.16, .14, 'basket'], [-1.24, 1.22, .08, 'sport'], [1.28, 1.2, -.08, 'basket'], [.08, 1.36, .02, 'play'],
    ];
    for (const [lx, ly, lz, kind] of balls) {
      const p = r.world(lx, lz);
      ballMesh(scene, kind, p.x, ly, p.z, .2);
    }
    // towel over the rim and a spare ball on the floor beside the cart
    r.box(C.mint, -.95, .96, .5, .44, .08, .17, .03, false);
    r.box(C.cream, -.95, 1.02, .53, .4, .05, .12, .02, false);
    const spare = r.world(-1.85, .35);
    shadow(scene, spare.x, spare.z, .55, .5, .026);
    ballMesh(scene, 'basket', spare.x, .22, spare.z, .22);
  }

  // Painted dots and a couple of chalk stars on the open floor.
  const dots = [[-7.2, -3.6, C.sky], [-6.2, -2.7, C.coral], [-8.2, -2.4, C.butter], [5.6, -2.4, C.mint], [-2.4, 2.2, C.pink]];
  for (const [x, z, col] of dots) soft(scene, col, x, .027, z, .34, .014, .34, .16, 0, false);
  for (let i = 0; i < 5; i++) soft(scene, [C.butter, C.coral, C.mint, C.sky, C.lavender][i], -12.6 + i * 1.05, .027, 2.2 - i * .12, .5, .014, .5, .16, .15 * i, false);

  // High gym pendants and warm floor fill.
  pendantLamp(scene, -11.0, -2.1, {y: 3.42, color: C.teal, r: .46, topY: 5.3, light: 4.2, distance: 16});
  pendantLamp(scene, -5.6, -1.8, {y: 3.52, color: C.butter, r: .44, topY: 5.3, light: 4.6, distance: 16});
  pendantLamp(scene, 1.4, -.4, {y: 3.46, color: C.coral, r: .42, topY: 5.3, light: 3.0, distance: 14});
  pointLight(scene, 0xffe8c4, -4.4, 4.7, -.4, 6, 24);
  return anims;
}

// ---------------------------------------------------------------------------
// MUSIC ROOM
// ---------------------------------------------------------------------------
function staffTex() {
  return cached('staff', () => canvas(768, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    // five painted staff lines with a gentle wave
    g.strokeStyle = 'rgba(255,246,228,.75)'; g.lineWidth = 7;
    for (let l = 0; l < 5; l++) {
      g.beginPath();
      for (let x = 20; x <= W - 20; x += 24) {
        const y = 82 + l * 22 + Math.sin((x / W) * PI * 2 + l * .15) * 18;
        if (x === 20) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // treble clef abstraction at the left
    g.strokeStyle = 'rgba(255,241,205,.9)'; g.lineWidth = 12;
    g.beginPath(); g.moveTo(64, 200); g.bezierCurveTo(96, 170, 34, 140, 62, 108);
    g.bezierCurveTo(86, 82, 108, 122, 76, 146); g.bezierCurveTo(50, 166, 46, 196, 70, 208); g.stroke();
    g.fillStyle = 'rgba(255,241,205,.9)'; g.beginPath(); g.arc(64, 214, 11, 0, TAU); g.fill();
    // colourful notes marching along the staff
    const cols = [0xe98a83, 0xf3b35b, 0xf2d36a, 0x8fbf82, 0x7fb2d8, 0xa48ccf, 0xf2a0b4];
    for (let i = 0; i < 7; i++) {
      const x = 150 + i * 86, y = 90 + ((i * 3) % 5) * 22 + Math.sin(i * 1.4) * 10;
      g.fillStyle = css(cols[i]);
      g.beginPath(); g.ellipse(x, y, 19, 13, -.35, 0, TAU); g.fill();
      g.fillRect(x + 14, y - 64, 6, 64);
      g.beginPath(); g.moveTo(x + 14, y - 64); g.quadraticCurveTo(x + 46, y - 54, x + 42, y - 28);
      g.lineWidth = 8; g.strokeStyle = css(cols[i]); g.stroke();
    }
    // scattered sparkle dots
    for (const [x, y, r] of [[120, 44, 5], [340, 216, 4], [560, 46, 5], [700, 210, 4], [250, 36, 3], [470, 224, 3]]) {
      g.fillStyle = 'rgba(255,242,205,.75)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  }));
}
function buildMusic(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -22.63, -2.16);
  const e1 = edgeAt(edges, -7.47, -7.82);
  const anims = [];
  const doorCut = cutFor(e0, doors, 'door');
  if (doorCut) mountSign(scene, e0, doorCut.center, 2.86, 'MUSIC ROOM', {w: 2.75, h: .48, bg: '#7c6398', paper: '#fff4e6', ink: '#3f3358', inset: .14});

  // -- Grand upright piano against the north-west wall near the corner. --
  const piano = props.get('piano');
  if (piano) {
    const fit = edgeFit(piano.fb, e0);
    const width = Math.min(3.58, fit.tW - .3);
    const tPiano = fit.tMin + .16 + width / 2;
    const r = wallRig(scene, e0, tPiano, .06, 0);
    const wp = r.world(0, .72);
    shadow(scene, wp.x, wp.z, width + .55, 2.0, .028);
    // lower and upper case
    r.box(0x6d4d47, 0, .76, .44, width - .12, 1.14, .58, .09);
    r.box(0x7c5a52, 0, 1.73, .27, width - .12, .92, .4, .09);
    // curved side cheeks
    for (const s of [-1, 1]) {
      r.box(0x7c5a52, s * (width / 2 - .07), 1.12, .5, .13, 2.1, .82, .06);
      r.box(0x5d413c, s * (width / 2 - .07), .14, .46, .16, .34, .56, .05);
      // turned front legs
      r.lathe(0x5d413c, s * (width / 2 - .22), 0, 1.04, turnedProfile(1.02, .065), {segments: 14});
      r.ball(C.brass, s * (width / 2 - .22), .05, 1.14, .065, .065, .065, false);
      // arm bracket from front leg to key bed
      r.box(0x6d4d47, s * (width / 2 - .22), 1.02, .98, .12, .16, .34, .035);
    }
    // rounded lid with front lip and little curved music-rest shelf
    r.box(0x8b665a, 0, 1.64, .74, width + .1, .13, .12, .05, false);
    r.box(0x8b665a, 0, 2.22, .36, width + .14, .14, .72, .065);
    r.box(C.walnut, 0, 1.98, .68, width + .22, .08, .12, .04, false);
    r.box(0x8b665a, 0, 2.32, .36, width + .2, .06, .56, .035, false);
    r.torus(C.brassDark, 0, 2.33, .64, .09, .025, {rx: PI / 2, ry: 0}, false);
    // keyboard bed, fallboard, individual white and black keys
    r.box(C.oakLight, 0, .93, 1.03, width - .36, .13, .62, .055);
    r.box(0x5a3e3a, 0, 1.15, .87, width - .38, .26, .14, .04);
    r.box(C.brass, 0, 1.27, .945, .52, .06, .025, .02, false);
    r.box(0x352e34, 0, .995, 1.12, width - .74, .03, .36, .02, false);
    const keyCount = 22, kw = (width - .82) / keyCount;
    for (let i = 0; i < keyCount; i++) {
      const kx = -(width - .82) / 2 + (i + .5) * kw;
      r.box(i % 5 === 3 ? 0xfff2de : 0xfffaf0, kx, 1.02, 1.18, kw * .9, .06, .36, .02, false);
      if (i % 7 !== 2 && i % 7 !== 6 && i < keyCount - 1) {
        r.box(0x2f2930, kx + kw * .5, 1.065, 1.09, kw * .52, .085, .21, .018, false);
      }
    }
    // tilted music desk with sheet music
    r.box(0x6a4943, 0, 1.55, .64, 1.52, .07, .4, .035).rotation.x = -.3;
    const sheet = r.panel(musicSheetTex(), 0, 1.62, .72, .84, .62, {rx: -.3, cast: false});
    void sheet;
    r.box(C.brassDark, 0, 1.37, .8, 1.1, .045, .05, .02, false);
    // brass candle sconces
    for (const s of [-1, 1]) {
      r.box(C.brassDark, s * (width / 2 - .68), 1.68, .66, .06, .12, .22, .025, false);
      r.lathe(C.brass, s * (width / 2 - .68), 1.72, .74, [[0, 0], [.075, 0], [.085, .05], [.06, .1], [0, .1]], {segments: 12, cast: false});
      r.rod(0xfff6e6, s * (width / 2 - .68), 1.88, .74, .035, .24, .035, false);
      const flame = r.ball(0xffe6a0, s * (width / 2 - .68), 2.03, .74, .055, .085, .055, false);
      flame.material = new T.MeshBasicMaterial({color: 0xffe6a0});
    }
    // pedals and brass lyre
    for (const s of [-1, 1]) r.box(C.brassDark, s * .2, .24, .88, .05, .48, .1, .025, false);
    r.box(C.brassDark, 0, .48, .88, .56, .07, .12, .025, false);
    for (const s of [-1, 0, 1]) {
      r.box(C.brass, s * .19, .13, 1.12, .12, .045, .34, .022, false);
      r.rod(C.brass, s * .19, .2, .96, .022, .15, .022, false);
    }
    // top decor: animatable metronome, sheet books, flowers and a framed photo
    const mx = width / 2 - .62, my = 2.38, mz = .34;
    const met = new T.Group(); met.position.set(mx, my, mz); r.group.add(met);
    const mBody = new T.Mesh(rboxGeo(.3, .38, .22, .055), mat(C.oak)); mBody.position.y = .19; mBody.castShadow = true; met.add(mBody);
    const mFront = new T.Mesh(rboxGeo(.22, .26, .03, .02), mat(C.oakLight)); mFront.position.set(0, .2, .115); met.add(mFront);
    const mFace = new T.Mesh(new T.PlaneGeometry(.16, .2), new T.MeshLambertMaterial({map: canvas(128, 160, (g, W, H) => {
      g.fillStyle = '#fff4de'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6b5140'; g.lineWidth = 3;
      for (let y = 20; y < H - 10; y += 20) { g.beginPath(); g.moveTo(12, y); g.lineTo(W - 12, y); g.stroke(); }
      g.fillStyle = '#e98a83'; g.beginPath(); g.moveTo(W / 2, 24); g.lineTo(W / 2 - 18, H - 20); g.lineTo(W / 2 + 18, H - 20); g.closePath(); g.fill();
    })}));
    mFace.position.set(0, .2, .135); met.add(mFace);
    const pend = new T.Mesh(new T.BoxGeometry(.022, .26, .012), mat(C.brass)); pend.position.set(0, .21, .145); pend.geometry.translate(0, .06, 0); met.add(pend);
    const mTop = new T.Mesh(new T.ConeGeometry(.13, .12, 4), mat(C.oak)); mTop.position.set(0, .42, 0); mTop.rotation.y = PI / 4; met.add(mTop);
    anims.push(t => { pend.rotation.z = Math.sin(t * 2.7) * .36; });
    bookStack(r, -width / 2 + .9, 2.33, .34, 3, [C.plum, C.pink, C.cream], {w: .55, d: .4, thick: .055});
    const vp = r.world(-width / 2 + 1.42, .38);
    vaseFlowers(scene, vp.x, 2.33, vp.z, .92, [C.pink, C.butter, C.lavender]);
    r.box(C.oakDark, 0, 2.46, .34, .44, .32, .05, .03, false);
    r.box(C.paper, 0, 2.46, .37, .36, .25, .02, .02, false);
    r.panel(drawingTex(1), 0, 2.46, .385, .3, .2, {cast: false});
    // warm piano lamp glow
    r.light(0xffe4b0, 0, 1.72, 1.0, 1.5, 5.2);
  }

  // -- Song-map cork board left of the piano, with bunting and string lights. --
  const songR = corkBoard(scene, e0, 6.78, 1.88, 2.95, 1.42, [
    {tex: paperTex(2), x: -1.12, y: .34, w: .36, h: .42, tilt: -.08, pin: C.brass},
    {tex: paperTex(4), x: 1.12, y: .3, w: .34, h: .4, tilt: .07, pin: C.leaf},
    {tex: songBoardTex(), x: -.02, y: -.04, w: 2.2, h: 1.14, tilt: -.015, pin: C.red},
    {tex: paperTex(0), x: .8, y: -.42, w: .3, h: .3, tilt: .05, pin: C.plum},
  ], {inset: .08});
  bunting(songR, -1.7, 1.7, 3.12, [C.pink, C.butter, C.mint, C.sky, C.lavender], {z: .14, sag: .1, count: 9});
  const sp = songR.world(0, .16);
  sign(scene, 'DO-RE-MI', sp.x, 2.86, sp.z, e0.ry, {w: 2.05, h: .4, bg: '#7c6398', paper: '#fff4e6', ink: '#3f3358', post: false, cast: false});
  // poster, note plaque and small shelf between song board and piano
  {
    const pr = wallRig(scene, e0, 9.45, .1, 0);
    pr.box(C.oakDark, 0, 2.08, .06, 1.28, 1.14, .09, .05, false);
    pr.box(C.paper, 0, 2.08, .11, 1.16, 1.02, .03, .03, false);
    pr.panel(posterTex('music'), 0, 2.08, .135, 1.08, .94, {cast: false});
  }
  const noteR = wallRig(scene, e0, 10.68, .1, 0);
  noteR.box(C.oakDark, 0, 2.2, .06, .68, .68, .09, .045, false);
  noteR.box(C.paper, 0, 2.2, .11, .58, .58, .03, .03, false);
  noteR.panel(iconTex('note'), 0, 2.2, .14, .52, .52, {cast: false});
  {
    const sr = wallShelf(scene, e0, 11.85, 2.16, 1.15);
    for (let i = 0; i < 4; i++) sr.rod([C.coral, C.butter, C.teal, C.plum][i], -.36 + i * .24, 2.38, .2, .05, .3, .045, false);
    sr.ball(C.butter, .0, 2.24, .2, .07, .07, .07, false);
  }
  stringLights(wallRig(scene, e0, 9.3, .12, 0), -3.5, 3.5, 3.12, [0xffd76e, 0xf6aaa2, 0xa5ddcf, 0xfff2ce], {z: .06, sag: .16});

  // -- Window, poster and bunting on the north-east wall. --
  const winP = edgePoint(e1, 6.5, .07);
  windowArt(scene, winP.x, 2.1, winP.z, e1.ry, 2.55, 1.24, 0xd9bfe3, 0xb7e5f6);
  const buntL = wallRig(scene, e1, 2.65, .08, 0);
  bunting(buntL, -2.05, 2.05, 3.06, [C.pink, C.butter, C.mint, C.lavender], {z: .14, sag: .15, count: 10});
  const buntR = wallRig(scene, e1, 11.75, .08, 0);
  bunting(buntR, -3.0, 3.0, 3.08, [C.sky, C.butter, C.coral, C.mint, C.plum], {z: .14, sag: .18, count: 14});
  {
    const pr = wallRig(scene, e1, 9.1, .09, 0);
    pr.box(C.oakDark, 0, 2.04, .06, .98, 1.16, .09, .05, false);
    pr.box(C.paper, 0, 2.04, .11, .86, 1.04, .03, .03, false);
    pr.panel(drawingTex(6), 0, 2.04, .135, .8, .96, {cast: false});
  }

  // -- Instrument cubby shelf along the wall near the corner. --
  const shelf = props.get('instrument-shelf');
  if (shelf) {
    const fit = edgeFit(shelf.fb, e1);
    const sw = Math.min(4.78, fit.tW - .38), sd = Math.min(.92, Math.max(.72, fit.dW - .42)), sh = 1.92;
    const tShelf = fit.tMin + .24 + sw / 2;
    const r = wallRig(scene, e1, tShelf, .08, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .027);
    // carcass
    r.box(C.oak, 0, sh / 2, .1, sw, sh, .12, .05);
    r.box(0xfff0cf, 0, sh / 2 - .02, .17, sw - .24, sh - .3, .03, .02, false);
    for (const sx of [-1, 1]) {
      r.box(C.oak, sx * (sw / 2 - .07), sh / 2, sd * .45, .15, sh, sd * .86, .05);
      r.box(C.oakLight, sx * (sw / 2 - .07), .18, sd * .45, .19, .26, sd * .9, .045);
    }
    r.box(C.oak, 0, .1, sd * .45, sw, .2, sd * .9, .055);
    r.box(C.oakLight, 0, sh - .06, sd * .47, sw + .14, .13, sd + .04, .05);
    r.box(C.oakDark, 0, sh + .05, sd * .47, sw + .26, .12, sd + .12, .055);
    r.box(C.oakLight, 0, sh + .12, sd * .47, sw + .1, .05, sd + .02, .03, false);
    // little arched pediment and central finial
    r.extrude(archShape(sw * .52, .36, .25), C.oak, .1, 0, sh + .1, -.02, {bevel: .02});
    r.ball(C.brass, 0, sh + .55, .02, .075, .075, .06, false);
    const shelfYs = [.8, 1.34];
    for (const y of shelfYs) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .16, .03, false);
    for (const lx of [-.8, .8]) r.box(C.oakDark, lx, 1.04, sd * .5, .07, 1.62, sd - .18, .025, false);
    // bottom-left: lathed drum with rims and zigzag lacing
    const dx = -1.74, dz = .46, dy = .52;
    r.rod(0xfff4e2, dx, dy, dz, .3, .42, .31, true);
    r.rod(C.coral, dx, dy + .04, dz, .32, .2, .32, false);
    r.torus(C.cream, dx, dy + .21, dz, .3, .035, {rx: PI / 2}, false);
    r.torus(C.cream, dx, dy - .21, dz, .31, .035, {rx: PI / 2}, false);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      segment(scene, ...(() => { const p1 = r.world(dx + Math.cos(a) * .31, dz + Math.sin(a) * .31), p2 = r.world(dx + Math.cos(a + .78) * .31, dz + Math.sin(a + .78) * .31); return [C.cream, p1.x, dy + .21, p1.z, p2.x, dy - .21, p2.z, .018, .018, false]; })());
    }
    for (const s of [-1, 1]) {
      const stick = r.rod(C.wood, dx + s * .42, .93, dz + .06, .024, .42, .024, false, {rz: s * .35});
      void stick;
      r.ball(C.butter, dx + s * .34, .8, dz + .06, .03, .04, .03, false);
    }
    // bottom-centre: colourful maracas
    for (const [lx, tilt, col] of [[-.36, -.28, C.coral], [.16, .2, C.teal], [.56, -.14, C.butter]]) {
      r.rod(C.oakLight, lx, .56, .46, .055, .46, .065, false, {rz: tilt});
      r.ball(col, lx - Math.sin(tilt) * .26, .84, .46, .16, .18, .16);
      r.box(C.cream, lx - Math.sin(tilt) * .12, .66, .52, .16, .05, .03, .02, false).rotation.z = tilt;
    }
    // bottom-right: tambourine leaning with jingles
    r.torus(C.oak, 1.76, .52, .48, .3, .062, {rx: -.16}, true);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; r.ball(C.brass, 1.76 + Math.cos(a) * .31, .52 + Math.sin(a) * .31, .55, .048, .048, .035, false); }
    r.ball(C.mint, 1.76, .52, .52, .225, .225, .02, false);
    // top-left: lathed hand bells
    for (let i = 0; i < 3; i++) {
      const lx = -1.86 + i * .42;
      r.rod(C.oakLight, lx, 1.78, .44, .048, .28, .056, false);
      r.lathe(i === 1 ? C.silver : C.brass, lx, 1.4, .44, [[0, 0], [.14, .02], [.17, .1], [.14, .26], [.07, .32], [0, .32]], {segments: 14, cast: false});
      r.ball(C.brassDark, lx, 1.4, .44, .075, .07, .075, false);
    }
    // top-centre: recorder, sheet music stack
    r.rod(C.wood, -.58, 1.58, .46, .055, .94, .042, false, {rz: .18});
    for (let i = 0; i < 4; i++) r.rod(0x4e3b36, -.78 + i * .12, 1.58 + (2 - i) * .1, .46, .024, .024, .024, false, {rz: .18});
    r.box(C.paper, .32, 1.44, .46, .84, .1, .54, .03, false).rotation.y = .1;
    r.box(C.sky, .32, 1.51, .46, .74, .05, .46, .025, false).rotation.y = -.06;
    // top-right: triangle, small cymbal and rainbow boomwhackers
    r.box(C.metal, 1.14, 1.78, .48, .04, .5, .04, .02, false);
    for (const s of [-1, 1]) r.box(C.metal, 1.14 + s * .21, 1.72, .48, .04, .46, .04, .02, false).rotation.z = s * .42;
    r.box(C.metal, 1.14, 1.5, .48, .4, .04, .04, .02, false);
    r.rod(C.silver, 1.7, 1.62, .54, .19, .05, .24, true, {rx: PI / 2});
    r.rod(C.oakLight, 1.7, 1.58, .54, .034, .32, .04, false);
    for (let i = 0; i < 5; i++) r.rod([C.coral, C.butter, C.mint, C.sky, C.lavender][i], 1.94 + i * .085, 1.56, .42, .042, .46 + i * .06, .042, false);
    // sign above
    const sp2 = r.world(0, .14);
    sign(scene, 'INSTRUMENTS', sp2.x, 2.34, sp2.z, e1.ry, {w: 2.35, h: .42, bg: '#7c6398', paper: '#fff4e6', ink: '#3f3358', post: false, cast: false});
  }

  // -- Rainbow floor xylophone on a braided rug, inside its exact footprint. --
  const xy = props.get('xylophone');
  const rugC = xy ? {x: xy.fb.cx, z: xy.fb.cz} : {x: -1.7, z: -2.45};
  if (xy) {
    const yaw = longestEdgeYaw(xy.fb);
    const fit = localFit(xy.fb, yaw);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const px = xy.fb.cx + fit.cx * c + fit.cz * s, pz = xy.fb.cz - fit.cx * s + fit.cz * c;
    const r = rig(scene, px, pz, yaw, 0);
    shadow(scene, px, pz, 3.85, Math.max(1.5, fit.d), .028);
    const barSpan = Math.min(3.12, fit.w - .7), maxLen = Math.min(1.38, fit.d - .3);
    // splayed turned legs and rails
    for (const sx of [-1, 1]) for (const tz of [-1, 1]) {
      r.lathe(C.oakDark, sx * (barSpan / 2 + .12), 0, tz * maxLen * .34, turnedProfile(.68, .065), {segments: 12});
      r.ball(C.brass, sx * (barSpan / 2 + .12), .05, tz * maxLen * .34, .055, .055, .055, false);
    }
    for (const tz of [-1, 1]) {
      r.box(C.oak, 0, .63, tz * maxLen * .34, barSpan + .44, .13, .16, .055);
      r.box(C.brassDark, 0, .7, tz * maxLen * .34, barSpan + .2, .025, .06, .015, false);
    }
    r.box(C.oakDark, 0, .28, 0, barSpan * .86, .085, .11, .035);
    // rainbow bars, longest to shortest
    const barCols = [0xf1827a, 0xf2a35f, 0xf0c950, 0x9bc77e, 0x79bfc1, 0x79a5d1, 0x9a90d2];
    for (let i = 0; i < 7; i++) {
      const len = maxLen - i * (maxLen * .085);
      const lx = -barSpan / 2 + i * barSpan / 6;
      const bar = r.box(barCols[i], lx, .78, -maxLen / 2 + len / 2, barSpan / 6 * .78, .09, len, .045);
      void bar;
      r.rod(C.brassDark, lx, .845, -maxLen / 2 + len * .18, .025, .03, .025, false);
      r.rod(C.brassDark, lx, .845, -maxLen / 2 + len * .82, .025, .03, .025, false);
    }
    // mallets resting on the bars
    r.rod(C.oakLight, .5, .89, .06, .028, .84, .032, true, {rz: .32, ry: .4});
    r.ball(C.butter, .84, .96, .32, .1, .1, .1, false);
    r.rod(C.oakLight, -.46, .89, -.16, .028, .84, .032, true, {rz: -.28, ry: -.5});
    r.ball(C.coral, -.8, .96, -.5, .1, .1, .1, false);
  }
  ovalRug(scene, rugC.x, rugC.z, 3.0, 2.35, [0xd2b3dc, 0xffe6bd, 0xf4b9c0, 0xf8e8c8, 0x9fcfc8, 0xf6d68c], 'sun', .022);

  // -- Painted floor staff in the open floor between piano and xylophone. --
  floorDecal(scene, staffTex(), -8.4, -1.05, 7.3, 2.2, .04, .017);

  // -- Hanging paper notes mobile, plants and warm pendants. --
  {
    const mob = new T.Group(); mob.position.set(-5.2, 0, -4.4); scene.add(mob);
    mob.position.set(-6.6, 0, -4.2);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.4, r = .9 + (i % 2) * .5;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * .55, y = 3.05 + (i % 3) * .22;
      const topY = 4.9;
      const holder = new T.Group(); holder.position.set(x, topY, z); mob.add(holder);
      const cord = new T.Mesh(new T.CylinderGeometry(.012, .012, topY - y, 6), mat(0x9b8a7d));
      cord.position.y = -(topY - y) / 2; holder.add(cord);
      const noteCol = [C.coral, C.butter, C.mint, C.sky, C.lavender][i];
      const head = new T.Mesh(new T.SphereGeometry(1, 10, 7), mat(noteCol)); head.scale.set(.17, .12, .06); head.position.set(-.08, -(topY - y), 0); head.rotation.z = .35; holder.add(head);
      const stem = new T.Mesh(new T.BoxGeometry(.045, .5, .04), mat(noteCol)); stem.position.set(.06, -(topY - y) + .2, 0); holder.add(stem);
      const flag = new T.Mesh(new T.BoxGeometry(.22, .1, .04), mat(noteCol)); flag.position.set(.14, -(topY - y) + .36, 0); flag.rotation.z = -.4; holder.add(flag);
      anims.push(t => { holder.rotation.z = Math.sin(t * .9 + i * 1.3) * .05; holder.rotation.x = Math.cos(t * .7 + i) * .035; });
    }
  }
  const plant1 = edgePoint(e1, 1.2, .55);
  pottedPlant(scene, plant1.x, plant1.z, {s: .86, pot: C.lavender, blooms: [C.pink, C.butter]});
  const plant2 = edgePoint(e1, 9.55, .42);
  pottedPlant(scene, plant2.x, plant2.z, {s: .62, pot: C.mint});
  pendantLamp(scene, -7.9, -4.6, {y: 3.12, color: C.lavender, r: .32, light: 3.6, distance: 12});
  pendantLamp(scene, -3.9, -2.2, {y: 3.26, color: C.butter, r: .36, light: 4.6, distance: 14});
  pendantLamp(scene, -14.0, -4.5, {y: 3.16, color: C.pink, r: .28, light: 2.6, distance: 10});
  const centre = {x: (ctx.bounds.minX + ctx.bounds.maxX) / 2, z: (ctx.bounds.minZ + ctx.bounds.maxZ) / 2};
  pointLight(scene, 0xffe8cf, centre.x, 4.4, centre.z + .6, 5.5, 22);
  return anims;
}

// ---------------------------------------------------------------------------
// ART ROOM
// ---------------------------------------------------------------------------
function paintingTex(kind) {
  return cached('painting-' + kind, () => canvas(384, 480, (g, W, H) => {
    g.fillStyle = '#fff8ea'; g.fillRect(0, 0, W, H);
    if (kind === 0) {
      // flower garden landscape
      const sky = g.createLinearGradient(0, 0, 0, H * .62);
      sky.addColorStop(0, '#a9d8ea'); sky.addColorStop(1, '#ffe9c2'); g.fillStyle = sky; g.fillRect(14, 14, W - 28, H - 28);
      g.fillStyle = '#f7cf5a'; g.beginPath(); g.arc(W * .72, H * .24, 44, 0, TAU); g.fill();
      g.fillStyle = '#b6d39c'; g.beginPath(); g.moveTo(14, H * .55); g.quadraticCurveTo(W * .3, H * .42, W * .55, H * .54); g.quadraticCurveTo(W * .8, H * .64, W - 14, H * .5); g.lineTo(W - 14, H - 14); g.lineTo(14, H - 14); g.closePath(); g.fill();
      g.fillStyle = '#8fbe7e'; g.beginPath(); g.moveTo(14, H * .66); g.quadraticCurveTo(W * .35, H * .58, W * .6, H * .68); g.quadraticCurveTo(W * .82, H * .75, W - 14, H * .64); g.lineTo(W - 14, H - 14); g.lineTo(14, H - 14); g.closePath(); g.fill();
      g.fillStyle = '#7a5c45'; g.fillRect(W * .22, H * .46, 12, 56);
      g.fillStyle = '#78a87c'; for (const [x, y, r] of [[W * .23, H * .42, 38], [W * .17, H * .47, 26], [W * .29, H * .47, 28]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      for (let i = 0; i < 9; i++) {
        const x = 54 + i * 35, y = H * .8 + Math.sin(i * 1.7) * 26;
        g.strokeStyle = '#6fa561'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, H - 30); g.lineTo(x, y); g.stroke();
        g.fillStyle = ['#f18fa0', '#f6cb58', '#c39be0', '#f6a06f'][i % 4]; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill();
        g.fillStyle = '#fff3c7'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
      }
    } else if (kind === 1) {
      // rainbow over a cottage
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#bfe4ef'); sky.addColorStop(1, '#fff2d6'); g.fillStyle = sky; g.fillRect(14, 14, W - 28, H - 28);
      const cols = ['#e98a83', '#f3b35b', '#f2d36a', '#8fbf82', '#7fb2d8', '#a48ccf'];
      cols.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 22; g.beginPath(); g.arc(W / 2, H * .64, 150 - i * 18, PI, 2 * PI); g.stroke(); });
      g.fillStyle = '#fff7ea'; g.beginPath(); g.arc(90, H * .44, 30, 0, TAU); g.arc(120, H * .42, 36, 0, TAU); g.arc(152, H * .45, 26, 0, TAU); g.fill();
      g.fillStyle = '#9acb78'; g.fillRect(14, H * .72, W - 28, H * .26);
      g.fillStyle = '#f4e2c2'; g.fillRect(W * .55, H * .62, 120, 84);
      g.fillStyle = '#de7a66'; g.beginPath(); g.moveTo(W * .5, H * .64); g.lineTo(W * .68, H * .5); g.lineTo(W * .86, H * .64); g.closePath(); g.fill();
      g.fillStyle = '#a9744f'; g.fillRect(W * .67, H * .65, 26, 44);
      g.fillStyle = '#9fd3e8'; g.fillRect(W * .77, H * .66, 24, 24);
      g.fillStyle = '#f6cb58'; g.beginPath(); g.arc(W * .26, H * .3, 34, 0, TAU); g.fill();
      for (let i = 0; i < 6; i++) { g.fillStyle = ['#f18fa0', '#f6cb58', '#fff3df'][i % 3]; g.beginPath(); g.arc(50 + i * 24, H * .84 + Math.sin(i) * 8, 11, 0, TAU); g.fill(); }
    } else if (kind === 2) {
      // abstract colour blocks + paint strokes
      g.fillStyle = '#fff4e2'; g.fillRect(14, 14, W - 28, H - 28);
      const blocks = [[30, 30, 150, 130, '#e98a83'], [200, 40, 150, 110, '#f2d36a'], [40, 180, 120, 150, '#7fb2d8'], [180, 170, 160, 130, '#8fbf82'], [60, 350, 250, 100, '#a48ccf']];
      for (const [x, y, w, h, col] of blocks) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); }
      g.strokeStyle = '#fff8ea'; g.lineWidth = 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(60, 420); g.bezierCurveTo(150, 330, 220, 460, 330, 360); g.stroke();
      g.strokeStyle = '#f2c15e'; g.lineWidth = 8; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(300, 80, 16 + i * 12, i, i + 3); g.stroke(); }
    } else {
      // cat portrait
      g.fillStyle = '#f6d7c4'; g.fillRect(14, 14, W - 28, H - 28);
      g.fillStyle = '#eaa25f'; g.beginPath(); g.moveTo(120, 190); g.lineTo(112, 100); g.lineTo(178, 150); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(264, 190); g.lineTo(272, 100); g.lineTo(206, 150); g.closePath(); g.fill();
      g.beginPath(); g.arc(192, 230, 98, 0, TAU); g.fill();
      g.fillStyle = '#fff5df'; g.beginPath(); g.ellipse(192, 262, 44, 34, 0, 0, TAU); g.fill();
      for (const s of [-1, 1]) {
        g.fillStyle = '#3f3430'; g.beginPath(); g.arc(192 + s * 38, 212, 10, 0, TAU); g.fill();
        g.strokeStyle = '#3f3430'; g.lineWidth = 6; for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(192 + s * 52, 250 + j * 10); g.lineTo(192 + s * 108, 242 + j * 18); g.stroke(); }
      }
      g.fillStyle = '#e37f8c'; g.beginPath(); g.moveTo(192, 240); g.lineTo(176, 254); g.lineTo(208, 254); g.closePath(); g.fill();
      g.fillStyle = '#f6cb58'; g.beginPath(); g.arc(316, 88, 30, 0, TAU); g.fill();
    }
    g.strokeStyle = '#e8d6bb'; g.lineWidth = 8; g.strokeRect(6, 6, W - 12, H - 12);
  }));
}
function dropClothTex() {
  return cached('dropcloth', () => canvas(512, 384, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#f5ecda'; g.beginPath();
    g.moveTo(18, 26); g.quadraticCurveTo(W * .5, 8, W - 16, 30); g.lineTo(W - 6, H - 34);
    g.quadraticCurveTo(W * .6, H - 10, 14, H - 18); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(180,150,110,.45)'; g.lineWidth = 4; g.stroke();
    const r = rng(53);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = ['rgba(232,120,104,.65)', 'rgba(244,198,85,.6)', 'rgba(127,180,216,.6)', 'rgba(139,191,125,.6)', 'rgba(180,148,214,.55)'][i % 5];
      const x = 40 + r() * (W - 80), y = 40 + r() * (H - 80), rr = 9 + r() * 26;
      g.beginPath(); g.ellipse(x, y, rr, rr * .72, r() * PI, 0, TAU); g.fill();
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + r(); g.beginPath(); g.arc(x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * .95, 3 + r() * 4, 0, TAU); g.fill(); }
    }
    g.strokeStyle = 'rgba(170,140,100,.22)'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(50 + i * 86, 36); g.quadraticCurveTo(60 + i * 86, H / 2, 46 + i * 86, H - 34); g.stroke(); }
  }));
}
function paletteShape(w, h) {
  const s = new T.Shape();
  s.moveTo(-w / 2 + .1, 0);
  s.bezierCurveTo(-w / 2 - .06, h * .34, -w * .28, h * .5, 0, h * .5);
  s.bezierCurveTo(w * .32, h * .52, w / 2 + .08, h * .28, w / 2 - .06, 0);
  s.bezierCurveTo(w / 2 - .26, -h * .3, w * .12, -h * .4, -w * .12, -h * .34);
  s.bezierCurveTo(-w * .34, -h * .3, -w / 2 + .16, -h * .16, -w / 2 + .1, 0);
  s.closePath();
  return s;
}
function buildArtRoom(scene, area, ctx) {
  const {edges, doors, props} = ctx;
  const e0 = edgeAt(edges, -7.5, -11.68);   // north-east wall: sink window, supply shelves
  const e3 = edgeAt(edges, -21.92, -2.34);  // north-west wall: door, gallery board, closet
  const anims = [];
  const doorCut = cutFor(e3, doors, 'door');
  if (doorCut) mountSign(scene, e3, doorCut.center, 2.86, 'ART ROOM', {w: 2.6, h: .48, bg: '#c97759', paper: '#fff4e4', ink: '#5c3526', inset: .14});

  // -- Big paint-splattered work table on its exact footprint, over an oval rug. --
  const work = props.get('work-table');
  let tableTopY = 1.0;
  if (work) {
    const {fb} = work;
    const poly = fb.polygons[0];
    ovalRug(scene, fb.cx, fb.cz, 6.7, 3.75, [0x86b7c2, 0xffe9bf, 0x9ecbd0, 0xf7e0a6, 0xfff2db, 0xe8d4b4], 'braid', .022);
    shadow(scene, fb.cx, fb.cz, fb.w * .96, fb.d * .96, .029);
    // apron and rounded table top from the authored diamond footprint
    extrudeFootprint(scene, fb, {scale: .915, thickness: .11, y: .66, color: C.oakDark, bevel: .01});
    extrudeFootprint(scene, fb, {scale: .955, thickness: .13, y: .84, color: C.oakLight, bevel: .04});
    tableTopY = .995;
    const tr = rig(scene, fb.cx, fb.cz, 0, 0);
    const legs = [[-4.12, -.58], [1.28, -1.98], [4.68, -.18], [.38, 2.02], [-2.22, -1.28], [2.68, .92]];
    for (const [lx, lz] of legs) {
      if (!pointInPoly(fb.cx + lx, fb.cz + lz, poly)) continue;
      tr.lathe(C.oakDark, lx, 0, lz, turnedProfile(.72, .075), {segments: 14});
      tr.ball(C.brass, lx, .055, lz, .06, .06, .06, false);
      tr.torus(C.brassDark, lx, .6, lz, .095, .025, {rx: PI / 2}, false);
    }
    // large craft papers and wip paintings
    for (const [lx, lz, rot, col] of [[-2.55, .15, .12, C.paper], [-1.15, -1.05, -.08, 0xfff4e0], [.72, -.48, .06, C.paper], [2.15, -.12, -.11, 0xfff2db], [-1.72, .9, .1, 0xfff7e8]]) {
      tr.box(col, lx, tableTopY + .018, lz, 1.3, .024, .86, .03, false).rotation.set(0, rot, 0);
      for (let s = 0; s < 2; s++) softInRig(tr, [0xe8a36f, 0x7fb4b8][s], lx + (s ? .2 : -.2), tableTopY + .04, lz + (s ? -.18 : .18), .34, .012, .22, .08, rot + s * .2);
    }
    tr.panel(drawingTex(0), -.2, tableTopY + .034, -.95, .72, .54, {rx: -PI / 2, rz: -.08, cast: false});
    tr.panel(drawingTex(4), 1.9, tableTopY + .034, -.34, .66, .5, {rx: -PI / 2, rz: .1, cast: false});
    // paper roll (and a second coloured roll) lying on the table
    tr.rod(C.paper, -2.18, tableTopY + .21, -.62, .18, 1.25, .18, true, {rx: PI / 2});
    tr.torus(C.oakDark, -2.18, tableTopY + .21, .02, .17, .028, {rx: PI / 2}, false);
    tr.ball(0xe6d4b8, -2.18, tableTopY + .21, .03, .14, .14, .05, false);
    tr.rod(0xa9d6c8, -2.52, tableTopY + .15, -.35, .13, 1.0, .13, true, {rx: PI / 2});
    // paint pots with paint surfaces and wooden stir sticks
    for (const [lx, lz, col] of [[-3.0, .55, C.coral], [-.25, .55, C.butter], [1.35, -.85, C.teal], [2.85, .22, C.sky], [-.95, .9, C.lavender]]) {
      tr.lathe(0xfff1dc, lx, tableTopY + .04, lz, [[0, 0], [.105, 0], [.12, .05], [.12, .2], [.108, .22], [.095, .2], [0, .19]], {segments: 16, cast: false});
      tr.ball(col, lx, tableTopY + .225, lz, .098, .04, .098, false);
      tr.torus(C.oakDark, lx, tableTopY + .19, lz, .118, .022, {rx: PI / 2}, false);
      if (col === C.coral || col === C.sky) tr.rod(C.oakLight, lx + .05, tableTopY + .34, lz, .022, .36, .02, false, {rz: -.34, rx: .18});
    }
    // brush cups
    for (const [lx, lz, col] of [[-1.45, .35, C.sky], [.95, .45, C.mint]]) {
      tr.lathe(col, lx, tableTopY + .04, lz, [[0, 0], [.11, 0], [.125, .08], [.12, .26], [.1, .28], [.09, .24], [0, .22]], {segments: 16});
      tr.torus(C.cream, lx, tableTopY + .3, lz, .115, .022, {rx: PI / 2}, false);
      for (let b = 0; b < 4; b++) {
        const a = b * 1.57 + .4;
        const bx = lx + Math.cos(a) * .05, bz = lz + Math.sin(a) * .05;
        tr.rod(C.oakLight, bx, tableTopY + .45, bz, .024, .46, .02, false, {rz: Math.cos(a) * .22, rx: Math.sin(a) * .22});
        tr.rod(C.metal, bx + Math.cos(a) * .07, tableTopY + .6, bz + Math.sin(a) * .07, .03, .08, .028, false, {rz: Math.cos(a) * .22, rx: Math.sin(a) * .22});
        tr.ball([C.coral, C.butter, C.teal, C.plum][b], bx + Math.cos(a) * .12, tableTopY + .67, bz + Math.sin(a) * .12, .04, .085, .04, false);
      }
    }
    // palettes with blobs of paint
    for (const [lx, lz, rot] of [[-.75, -.25, .2], [1.75, .5, -.24]]) {
      tr.extrude(paletteShape(.72, .5), C.oakLight, .05, lx, tableTopY + .07, lz, {rx: -PI / 2, rz: rot, bevel: .02, center: true});
      tr.ball(C.coral, lx - .18, tableTopY + .105, lz, .075, .032, .075, false);
      tr.ball(C.butter, lx - .02, tableTopY + .105, lz + .09, .07, .032, .07, false);
      tr.ball(C.teal, lx + .16, tableTopY + .105, lz + .02, .075, .032, .075, false);
      tr.ball(C.lavender, lx + .08, tableTopY + .105, lz - .12, .06, .032, .06, false);
      tr.ball(C.sky, lx - .14, tableTopY + .105, lz - .1, .055, .03, .055, false);
    }
    // stacked paper sheets and a finished painting
    for (let i = 0; i < 4; i++) tr.box(i % 2 ? C.paper : 0xfff4e2, -3.35 + i * .03, tableTopY + .045 + i * .032, -.35 + i * .02, .88, .03, .64, .025, false).rotation.y = .18 - i * .05;
    tr.panel(drawingTex(7), -3.28, tableTopY + .18, -.34, .66, .48, {rx: -PI / 2, rz: .16, cast: false});
    // marker caddy near the real marker-box interactable (right end)
    const mr = rig(scene, fb.cx + 3.42, fb.cz + .46, .06, tableTopY);
    mr.box(C.oak, 0, .2, 0, .58, .4, .36, .055);
    mr.box(C.oakDark, 0, .42, 0, .64, .08, .42, .04);
    mr.box(C.cream, 0, .22, .19, .34, .16, .025, .02, false);
    mr.ball(C.red, -.05, .26, .2, .025, .06, .025, false);
    const markerCols = [C.coral, C.butter, C.mint, C.teal, C.sky, C.lavender, C.plum, C.pink];
    for (let i = 0; i < 8; i++) {
      const lx = -.22 + i * .063;
      mr.rod(markerCols[i], lx, .64, (i % 2) * .08 - .04, .028, .48, .028, false, {rz: (i - 3.5) * .035});
      mr.ball(markerCols[i], lx, .89, (i % 2) * .08 - .04, .036, .04, .036, false);
    }
    // cardboard craft box, clay bowl and a little plant centrepiece
    tr.box(0xd5b48d, -3.55, tableTopY + .19, .12, .64, .38, .52, .045).rotation.y = -.16;
    tr.box(0xc39c72, -3.55, tableTopY + .39, .12, .54, .04, .1, .02, false).rotation.y = -.16;
    tr.panel(labelTex('CRAFT', '#b7863b'), -3.592, tableTopY + .2, .382, .46, .22, {ry: -.16, cast: false});
    tr.lathe(0xc9b6a2, -.28, tableTopY + .04, -.05, [[0, 0], [.16, 0], [.2, .05], [.22, .16], [.16, .2], [0, .16]], {segments: 16});
    for (const [ox, oz, col] of [[-.07, 0, 0xc9b19c], [.07, .04, 0xb9a692], [0, -.06, 0xd8c2aa]]) tr.ball(col, -.28 + ox, tableTopY + .17, -.05 + oz, .11, .08, .11, false);
    tr.box(C.teal, .5, tableTopY + .08, -.5, .34, .05, .5, .02, false).rotation.y = .25;
    tr.box(C.pink, .6, tableTopY + .11, -.35, .22, .07, .2, .03, false).rotation.y = -.2;
    tr.rod(C.mint, 2.3, tableTopY + .14, -.55, .075, .2, .065, false);
    tr.ball(C.brass, 2.3, tableTopY + .27, -.55, .06, .06, .06, false);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.1, r = .16 + (i % 4) * .42;
      const lx = -3.9 + i * .74, lz = Math.sin(a) * .52;
      if (!pointInPoly(fb.cx + lx, fb.cz + lz, poly)) continue;
      tr.ball([C.coral, C.butter, C.teal, C.sky, C.lavender, C.pink][i % 6], lx, tableTopY + .045, lz, .1 + (i % 3) * .04, .014, .08 + (i % 2) * .05, false);
    }
    // potted plant centrepiece
    const cpp = tr.world(.22, .1);
    pottedPlant(scene, cpp.x, cpp.z, {s: .42, pot: C.butter, y: tableTopY + .04, leaves: 5, blooms: [C.coral, C.pink], shadow: false});
    deskLamp(scene, ...(() => { const p = tr.world(-4.05, .1); return [p.x, tableTopY + .04, p.z]; })(), {s: .85, color: C.coral, dir: 1, light: 1.2, distance: 3.4});
  }

  // -- Paint splatters on the floor and the drop cloth under the easels. --
  const splatCols = [C.coral, C.butter, C.teal, C.pink, C.sky, C.lavender, C.mint];
  for (let i = 0; i < 9; i++) {
    const a = i * 1.9;
    soft(scene, splatCols[i % splatCols.length], -2.6 + Math.cos(a) * 2.3, .026, -1.4 + Math.sin(a) * 1.05, .3 + (i % 3) * .08, .012, .22, .09, a, false);
    for (let k = 0; k < 2; k++) soft(scene, splatCols[(i + k + 2) % splatCols.length], -2.6 + Math.cos(a + k) * 2.9 + k * .2, .025, -1.4 + Math.sin(a + k) * 1.35, .1, .01, .08, .05, a, false);
  }
  floorDecal(scene, dropClothTex(), 1.05, -3.35, 4.9, 3.1, -.1, .017);

  // -- Supplies counter + hutch along the north-east wall between sink and shelf. --
  const counterR = wallRig(scene, e0, 8.18, .07, 0);
  {
    const sw = 5.0, sd = 1.0, cw = counterR.world(0, .55);
    shadow(scene, cw.x, cw.z, sw + .6, 1.5, .029);
    counterR.box(C.oak, 0, .43, .5, sw, .78, sd - .06, .075);
    counterR.box(C.oakLight, 0, .87, .53, sw + .16, .13, sd + .1, .06);
    counterR.box(C.oakDark, 0, .08, .5, sw - .1, .16, sd - .14, .04, false);
    for (let i = 0; i < 3; i++) {
      const lx = -sw / 3 + i * sw / 3;
      counterR.box(C.oakLight, lx, .56, 1.01, sw / 3 - .13, .32, .05, .03, false);
      counterR.box(C.oakLight, lx, .25, 1.01, sw / 3 - .13, .26, .05, .03, false);
      counterR.box(C.oakDark, lx, .56, 1.04, sw / 3 - .28, .08, .02, .015, false);
      counterR.ball(C.brass, lx, .56, 1.06, .055, .055, .04, false);
      counterR.ball(C.brass, lx, .25, 1.06, .055, .055, .04, false);
    }
    // hutch back, sides, shelves, crown
    counterR.box(0xfff0d4, 0, 1.46, .12, sw - .16, 1.14, .06, .03, false);
    for (const s of [-1, 1]) counterR.box(C.oak, s * (sw / 2 - .08), 1.46, .48, .16, 1.14, .84, .045);
    for (const y of [1.34, 1.76]) counterR.box(C.oakLight, 0, y, .5, sw - .2, .07, .84, .035, false);
    counterR.box(C.oak, 0, 2.06, .48, sw + .12, .13, .94, .05);
    counterR.box(C.oakDark, 0, 2.15, .48, sw + .24, .08, 1.02, .04, false);
    counterR.box(C.oakLight, 0, 2.02, .86, sw - .2, .05, .08, .025, false);
    // jars and bins on the counter top
    for (const [lx, col, sz] of [[-1.92, C.coral, 1.0], [-1.32, C.butter, .82], [-.55, C.teal, .9]]) {
      counterR.lathe(0xfff1dc, lx, .95, .62, [[0, 0], [.16 * sz, 0], [.18 * sz, .06], [.17 * sz, .3 * sz], [.13 * sz, .34 * sz], [0, .32 * sz]], {segments: 16});
      counterR.ball(col, lx, 1.27 * Math.max(.85, sz), .62, .145 * sz, .045, .145 * sz, false);
      counterR.torus(C.oakDark, lx, 1.14 * Math.max(.85, sz), .62, .165 * sz, .022, {rx: PI / 2}, false);
    }
    counterR.box(C.sky, .25, 1.11, .6, .68, .32, .52, .07);
    counterR.box(C.paper, .25, 1.295, .6, .56, .05, .42, .025, false);
    for (let i = 0; i < 5; i++) counterR.box(i % 2 ? C.paper : 0xfff4e2, -.06 + i * .03, 1.07 + i * .035, .04, .88, .035, .64, .025, false).rotation.y = .08 * i;
    counterR.lathe(C.mint, 1.62, .95, .58, [[0, 0], [.14, 0], [.17, .07], [.16, .28], [.11, .32], [0, .3]], {segments: 16});
    for (let i = 0; i < 4; i++) counterR.rod(C.oakLight, 1.55 + i * .06, 1.46, .58, .025, .52, .02, false, {rz: (i - 1.5) * .12});
    // labelled bins on the hutch shelves
    const bins = [[-1.75, 1.58, C.mint, 'PAINT', 1.34], [-.55, 1.58, 0xf0c36b, 'CLAY', 1.34], [.7, 1.58, C.sky, '', 1.34], [1.8, 1.58, C.pink, '', 1.34], [-1.65, 1.98, C.butter, '', 1.76], [-.45, 1.98, C.lavender, '', 1.76], [.85, 1.98, C.mint, '', 1.76]];
    for (const [lx, ly, col, label, shelfY] of bins) {
      counterR.box(col, lx, shelfY + .23, .58, .92, .38, .64, .06);
      counterR.box(C.cream, lx, shelfY + .38, .91, .66, .1, .03, .02, false);
      if (label) counterR.panel(labelTex(label, col === C.mint ? '#4f8f86' : '#b7863b'), lx, shelfY + .21, .912, .74, .36, {cast: false});
      else for (let j = 0; j < 2; j++) {
        counterR.lathe(0xfff1dc, lx - .18 + j * .34, shelfY + .12, .68, [[0, 0], [.095, 0], [.1, .05], [.1, .2], [.08, .22], [0, .2]], {segments: 12, cast: false});
        counterR.ball([C.coral, C.teal, C.butter, C.plum][(j + Math.round(Math.abs(lx) * 2)) % 4], lx - .18 + j * .34, shelfY + .34, .68, .085, .04, .085, false);
      }
    }
    const cp = counterR.world(0, .14);
    sign(scene, 'ART SUPPLIES', cp.x, 2.42, cp.z, e0.ry, {w: 2.35, h: .42, bg: '#5f8a8c', paper: '#fff6e8', ink: '#2f4f54', post: false, cast: false});
  }

  // -- Tall supply shelf at the right end of the real supply-shelves footprint. --
  const shelves = props.get('supply-shelves');
  if (shelves) {
    const fit = edgeFit(shelves.fb, e0);
    const sw = Math.min(3.5, fit.tW - .5), sd = Math.min(.96, Math.max(.76, fit.dW - .52)), sh = 1.95;
    const tShelf = Math.min(fit.tMax - sw / 2 - .45, fit.tMin + .5 + sw / 2);
    const r = wallRig(scene, e0, tShelf, .08, 0);
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .029);
    r.box(C.oak, 0, sh / 2, sd * .44, sw, sh, sd, .075);
    r.box(C.oakDark, 0, sh + .05, sd * .44, sw + .2, .14, sd + .14, .055);
    r.box(C.oakLight, 0, sh + .13, sd * .44, sw + .04, .05, sd + .02, .03, false);
    r.extrude(archShape(sw * .56, .32, .22), C.oak, .09, 0, sh + .12, -.02, {bevel: .018});
    r.box(0x6d4c3b, 0, sh / 2, .14, sw - .22, sh - .28, .05, .025, false);
    for (const sx of [-1, 1]) r.box(C.oakLight, sx * (sw / 2 - .06), .18, sd * .46, .19, .26, sd * .9, .045);
    const ys = [.68, 1.28];
    for (const y of ys) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .14, .03, false);
    for (const lx of [-.84, 0, .84]) r.box(C.oakDark, lx, .98, sd * .48, .08, 1.62, sd - .16, .03, false);
    const cellW = (sw - .28) / 4;
    for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) {
      const lx = -(sw - .28) / 2 + (col + .5) * cellW, base = row === 0 ? .22 : (row === 1 ? .72 : 1.32), idx = row * 4 + col, kind = idx % 4;
      if (kind === 0) {
        const colBin = [C.mint, 0xf0c36b, C.sky, C.pink][idx % 4];
        r.box(colBin, lx, base + .24, .5, cellW * .78, .44, .64, .06);
        if (row === 0 || idx === 5) r.panel(labelTex(idx === 5 ? 'CLAY' : idx === 0 ? 'PAINT' : idx === 9 ? 'GLITTER' : 'CRAFT', idx === 5 ? '#b7863b' : '#4f8f86'), lx, base + .24, .83, cellW * .66, .32, {cast: false});
        else { r.ball(C.cream, lx - .12, base + .5, .46, .12, .09, .12, false); r.ball([C.coral, C.teal, C.butter][idx % 3], lx + .14, base + .46, .5, .1, .08, .1, false); }
      } else if (kind === 1) {
        for (let j = 0; j < 3; j++) {
          r.lathe(0xfff1dc, lx - .24 + j * .24, base + .04, .52, [[0, 0], [.09, 0], [.1, .05], [.1, .26], [.08, .3], [0, .28]], {segments: 12, cast: false});
          r.ball([C.coral, C.butter, C.teal, C.sky][(j + col) % 4], lx - .24 + j * .24, base + .34, .52, .085, .04, .085, false);
          r.torus(C.oakDark, lx - .24 + j * .24, base + .26, .52, .094, .02, {rx: PI / 2}, false);
        }
      } else if (kind === 2) {
        for (let j = 0; j < 5; j++) r.box([C.paper, 0xfff2dc][j % 2], lx - .02 + j * .03, base + .085 + j * .045, .44, cellW * .74, .04, .58, .025, false).rotation.y = j * .08 - .1;
        r.lathe(C.coral, lx + .24, base + .1, .7, [[0, 0], [.085, 0], [.09, .05], [.085, .22], [.06, .26], [0, .24]], {segments: 12});
      } else {
        r.lathe(C.mint, lx - .2, base + .06, .5, [[0, 0], [.11, 0], [.14, .06], [.13, .36], [.09, .42], [0, .4]], {segments: 14});
        for (let j = 0; j < 4; j++) r.rod([C.coral, C.butter, C.teal, C.sky][j], lx - .08 + j * .08, base + .66, .5, .026, .52, .022, false, {rz: (j - 1.5) * .14});
        for (let j = 0; j < 2; j++) r.box(C.paper, lx + .12, base + .11 + j * .06, .66, cellW * .5, .05, .24, .025, false);
      }
    }
    const sp = r.world(0, .14);
    sign(scene, 'CLAY & COLOR', sp.x, 2.42, sp.z, e0.ry, {w: 2.3, h: .4, bg: '#5f8a8c', paper: '#fff6e8', ink: '#2f4f54', post: false, cast: false});
  }

  // -- Sink window and porcelain sink in the alcove between the blockers. --
  const sinkWinP = edgePoint(e0, 3.65, .07);
  windowArt(scene, sinkWinP.x, 2.14, sinkWinP.z, e0.ry, 1.95, 1.22, 0xf0c082, 0xb9def0);
  const sinkR = wallRig(scene, e0, 3.65, .07, 0);
  {
    const swp = sinkR.world(0, .34);
    shadow(scene, swp.x, swp.z, 1.85, .9, .026);
    sinkR.box(0xe9f4f1, 0, 1.14, .07, 1.6, .5, .09, .04, false);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const tile = [0xd6ece8, 0xf7efe0, 0xd6ece8, 0xf2dfc3][(i + j) % 4];
      sinkR.box(tile, -.62 + i * .31, .93 + j * .17, .125, .27, .15, .025, .018, false);
    }
    // cabinet and basin
    sinkR.box(C.oak, 0, .46, .34, 1.52, .74, .64, .075);
    sinkR.box(C.oakLight, 0, .86, .34, 1.6, .12, .74, .055);
    for (const s of [-1, 1]) {
      sinkR.box(C.oakLight, s * .36, .48, .675, .62, .48, .04, .035, false);
      sinkR.ball(C.brass, s * .12, .5, .71, .055, .055, .04, false);
    }
    sinkR.box(0xfff5e7, 0, 1.0, .3, 1.54, .22, .64, .13);
    sinkR.box(0xcfe9ed, 0, 1.13, .34, 1.18, .06, .44, .09, false);
    // curved gooseneck faucet
    sinkR.rod(C.metal, 0, 1.3, .12, .048, .34, .055, false);
    const neck = sinkR.torus(C.metal, 0, 1.47, .26, .15, .042, {ry: PI / 2, rx: 0, rz: 0}, false);
    void neck;
    segment(sinkR.group, C.metal, ...(() => { const a = sinkR.world(0, .12), b = sinkR.world(0, .34); return [a.x, 1.47, a.z, b.x, 1.47, b.z]; })(), .042, .042, false);
    sinkR.rod(C.metal, 0, 1.38, .36, .04, .2, .045, false);
    sinkR.ball(C.metal, 0, 1.37, .4, .07, .065, .07, false);
    for (const s of [-1, 1]) sinkR.ball(C.brass, s * .23, 1.25, .16, .065, .07, .065, false);
    sinkR.lathe(C.mint, .58, 1.15, .24, [[0, 0], [.08, 0], [.095, .06], [.09, .22], [.06, .26], [0, .24]], {segments: 14});
    sinkR.ball(C.brass, .58, 1.4, .24, .05, .05, .05, false);
    sinkR.box(C.slate, 0, 1.16, .35, .16, .03, .1, .03, false);
    // drain trap and towel ring
    sinkR.rod(C.metal, 0, .78, .22, .055, .36, .06, false);
    sinkR.torus(C.metal, 0, .68, .22, .15, .045, {ry: PI / 2}, false);
    sinkR.torus(C.brass, .98, 1.24, .1, .12, .028, null, false);
    lPillow(sinkR, C.coral, .98, 1.03, .16, .26, .44, .08, 0, 0, 0);
    sinkR.box(C.pink, .98, 1.17, .17, .28, .07, .085, .03, false);
  }

  // -- Art-wall gallery board on the north-west wall at its real look point. --
  const artBoardR = wallRig(scene, e3, 9.3, .08, 0);
  corkBoard(scene, e3, 9.3, 1.86, 4.3, 1.5, [
    {tex: drawingTex(0), x: -1.62, y: .3, w: .7, h: .52, tilt: -.05, pin: C.red},
    {tex: drawingTex(2), x: -.74, y: .34, w: .62, h: .48, tilt: .04, pin: C.brass},
    {tex: drawingTex(1), x: .08, y: .28, w: .64, h: .52, tilt: -.03, pin: C.leaf},
    {tex: drawingTex(4), x: .86, y: .32, w: .68, h: .5, tilt: .05, pin: C.plum},
    {tex: drawingTex(6), x: 1.64, y: .3, w: .66, h: .5, tilt: -.04, pin: C.sky},
    {tex: paperTex(2), x: -1.28, y: -.38, w: .5, h: .52, tilt: .04, pin: C.butter},
    {tex: drawingTex(7), x: -.42, y: -.4, w: .64, h: .48, tilt: -.03, pin: C.red},
    {tex: drawingTex(3), x: .5, y: -.38, w: .68, h: .48, tilt: .04, pin: C.leaf},
    {tex: paperTex(1), x: 1.42, y: -.38, w: .46, h: .52, tilt: -.05, pin: C.brass},
  ], {inset: .08});
  {
    const bp = artBoardR.world(0, .16);
    sign(scene, 'OUR ART GALLERY', bp.x, 2.83, bp.z, e3.ry, {w: 2.85, h: .42, bg: '#c97759', paper: '#fff4e4', ink: '#5c3526', post: false, cast: false});
  }
  // palette plaque and paint-smock pegs between door and board
  const palR = wallRig(scene, e3, 6.2, .09, 0);
  palR.box(C.oakDark, 0, 2.48, .06, .72, .72, .1, .05, false);
  palR.box(C.paper, 0, 2.48, .115, .62, .62, .03, .035, false);
  palR.panel(iconTex('palette'), 0, 2.48, .145, .54, .54, {cast: false});
  palR.box(C.oak, 0, 1.56, .09, 2.15, .14, .13, .04, false);
  for (let i = 0; i < 4; i++) {
    const hx = -.78 + i * .52;
    palR.rod(C.brass, hx, 1.63, .17, .036, .15, .036, false, {rx: PI / 2});
    palR.ball(C.brass, hx, 1.7, .25, .052, .052, .052, false);
  }
  for (const [hx, col, col2] of [[-.78, C.coral, C.pink], [.26, C.teal, C.mint]]) {
    const sm = lPillow(palR, col, hx, 1.22, .2, .28, .44, .15, 0, 0, 0); sm.rotation.z = .04;
    palR.box(col, hx, 1.38, .21, .2, .2, .15, .08, false);
    palR.box(col2, hx, 1.02, .22, .2, .2, .14, .07, false);
    palR.box(C.cream, hx, 1.22, .29, .22, .11, .03, .02, false);
    palR.ball(C.red, hx + .06, 1.14, .3, .035, .035, .02, false);
  }

  // -- Corner closet and floor art bins filling the real north-west blocker. --
  {
    const r = wallRig(scene, e3, 14.85, .09, 0);
    const sw = 3.35, sd = .95, sh = 2.08;
    const wp = r.world(0, sd / 2);
    shadow(scene, wp.x, wp.z, sw + .6, 1.45, .029);
    r.box(C.oak, 0, sh / 2, sd * .44, sw, sh, sd, .075);
    r.box(C.oakDark, 0, sh + .04, sd * .44, sw + .2, .14, sd + .14, .055);
    r.box(C.oakLight, 0, sh + .12, sd * .44, sw + .04, .05, sd + .02, .03, false);
    r.extrude(archShape(sw * .5, .3, .2), C.oak, .09, 0, sh + .1, -.02, {bevel: .018});
    r.box(0x6d4c3b, 0, sh / 2, .13, sw - .24, sh - .3, .05, .025, false);
    for (const y of [.72, 1.32]) r.box(C.oakLight, 0, y, sd * .5, sw - .2, .07, sd - .14, .03, false);
    for (const lx of [-.56, .56]) r.box(C.oakDark, lx, .98, sd * .48, .08, 1.72, sd - .16, .03, false);
    for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) {
      const lx = -(sw - .28) / 2 + (col + .5) * (sw - .28) / 3, base = row === 0 ? .22 : (row === 1 ? .76 : 1.36);
      const colBin = [C.pink, C.butter, C.sky, C.mint, C.lavender, 0xf0c36b][(row * 3 + col) % 6];
      if ((row + col) % 2 === 0) {
        r.box(colBin, lx, base + .24, .48, .8, .44, .66, .06);
        r.box(C.cream, lx, base + .4, .83, .58, .09, .03, .02, false);
        if (row === 1 && col === 0) r.panel(labelTex('CLAY', '#b7863b'), lx, base + .23, .838, .66, .34, {cast: false});
        if (row === 2 && col === 2) r.panel(labelTex('PAPER', '#4f8f86'), lx, base + .23, .838, .66, .34, {cast: false});
      } else {
        for (let i = 0; i < 3; i++) {
          r.lathe(0xfff1dc, lx - .22 + i * .22, base + .06, .5, [[0, 0], [.085, 0], [.095, .05], [.09, .28], [.07, .32], [0, .3]], {segments: 12, cast: false});
          r.ball([C.coral, C.teal, C.butter][(i + col) % 3], lx - .22 + i * .22, base + .38, .5, .085, .04, .085, false);
          r.torus(C.oakDark, lx - .22 + i * .22, base + .3, .5, .088, .02, {rx: PI / 2}, false);
        }
      }
    }
    const cp = r.world(0, .14);
    sign(scene, 'ART CLOSET', cp.x, 2.5, cp.z, e3.ry, {w: 2.1, h: .38, bg: '#5f8a8c', paper: '#fff6e8', ink: '#2f4f54', post: false, cast: false});
  }
  // barrel of rolled paper and a crate of clay inside the corner blocker
  {
    const p = {x: -8.25, z: -8.35};
    shadow(scene, p.x, p.z, 1.3, 1.15, .027);
    const r = rig(scene, p.x, p.z, 0, 0);
    r.lathe(C.oak, 0, 0, 0, [[0, 0], [.42, 0], [.45, .1], [.48, .42], [.45, .8], [.46, .86], [.4, .86], [.38, .7], [0, .68]], {segments: 18});
    for (const y of [.2, .7]) r.torus(C.brassDark, 0, y, 0, .455, .032, {rx: PI / 2}, false);
    const rolls = [[0, .95, C.paper, .05, .05], [-.2, 1.04, C.pink, -.12, .05], [.22, 1.02, C.teal, .14, -.06], [.08, 1.12, C.butter, -.05, .1], [-.18, .92, C.sky, .1, -.08]];
    for (const [lx, ly, col, rz, rx] of rolls) r.rod(col, lx, ly, -.05, .095, 1.08, .095, true, {rz, rx});
    for (const [lx, ly] of [[0, 1.47], [-.13, 1.53], [.17, 1.55]]) r.torus(C.oakDark, lx, ly, -.05, .07, .022, null, false);
    const cx = -7.05, cz = -8.15;
    const c = rig(scene, cx, cz, .2, 0);
    shadow(scene, cx, cz, 1.3, 1.1, .027);
    c.box(C.oak, 0, .3, 0, .98, .56, .74, .065);
    c.box(C.oakDark, 0, .58, 0, 1.05, .09, .8, .045);
    for (const sx of [-1, 1]) c.box(C.oak, sx * .42, .3, 0, .08, .5, .68, .03, false);
    for (const [lx, lz, col] of [[-.22, .1, 0xc9b19c], [.2, .14, 0xb9a692], [.04, -.18, 0xd8c2aa], [.22, -.08, 0xc4ad98]]) c.ball(col, lx, .72, lz, .2, .15, .18);
    c.box(C.wood, .18, .34, .4, .42, .2, .04, .025, false);
  }

  // -- Drying rack in the narrow blocker between the two easels. --
  {
    const r = rig(scene, .52, -4.42, 0, 0);
    shadow(scene, .52, -4.42, 1.05, 1.6, .026);
    for (const s of [-1, 1]) {
      r.rod(C.oakDark, s * .38, .48, .58, .04, .92, .045, false, {rx: .3});
      r.rod(C.oakDark, s * .38, .48, -.58, .04, .92, .045, false, {rx: -.3});
      r.box(C.oak, s * .38, 1.45, 0, .07, .07, 1.3, .03, false);
      r.ball(C.brass, s * .38, 1.51, .58, .05, .05, .05, false);
    }
    for (let i = 0; i < 4; i++) {
      const y = .5 + i * .32;
      r.box(C.oakLight, 0, y, .04, .78, .05, .76, .025, false);
      if (i % 2 === 0) {
        r.panel(drawingTex(i + 1), -.12, y + .035, .06, .56, .42, {rx: -PI / 2, rz: .08, cast: false});
        r.panel(drawingTex(i + 4), .14, y + .04, -.14, .48, .36, {rx: -PI / 2, rz: -.12, cast: false});
      } else {
        r.panel(drawingTex(i + 2), .08, y + .035, .04, .52, .4, {rx: -PI / 2, rz: -.06, cast: false});
      }
    }
    r.box(C.oak, 0, 1.47, 0, .84, .07, 1.3, .03, false);
  }

  // -- Two wooden A-frame easels with real paintings in their exact footprints. --
  const easels = props.get('easels');
  if (easels) {
    const polyCenters = easels.fb.polygons.map(poly => {
      let x = 0, z = 0;
      for (const p of poly) { x += p.x; z += p.z; }
      return {x: x / poly.length, z: z / poly.length};
    });
    polyCenters.slice(0, 2).forEach((c, i) => {
      const r = rig(scene, c.x, c.z, i === 0 ? .07 : -.06, 0);
      shadow(scene, c.x, c.z, 1.2, 2.05, .026);
      // A-frame legs with brass ferrules and crossbar
      for (const s of [-1, 1]) {
        r.rod(C.oak, s * .41, .93, .3, .045, 1.86, .055, true, {rz: -s * .14, rx: .08});
        r.rod(C.oakDark, s * .49, .04, .32, .02, .2, .022, false);
      }
      r.rod(C.oakDark, 0, .9, -.56, .045, 1.84, .055, true, {rx: -.32});
      r.box(C.oakLight, 0, .8, .43, 1.08, .095, .22, .035);
      r.box(C.oakLight, 0, 1.32, .02, .82, .08, .12, .03, false);
      r.box(C.oakDark, 0, 1.94, .1, .12, .08, .12, .03, false);
      r.rod(C.oak, 0, .52, -.17, .055, .07, .06, false);
      // canvas board with painted scene
      const canvasBoard = r.box(C.oakLight, 0, 1.54, .16, 1.12, 1.16, .075, .04);
      canvasBoard.rotation.x = -.08;
      const artM = r.panel(paintingTex(i), 0, 1.54, .215, .96, 1.0, {cast: false});
      artM.rotation.x = -.08;
      // paint pots, brush, palette resting on the ledge
      for (const [lx, col] of [[-.28, C.coral], [.05, C.teal], [.32, C.butter]]) {
        r.lathe(0xfff1dc, lx, .87, .49, [[0, 0], [.06, 0], [.07, .04], [.07, .15], [.05, .17], [0, .15]], {segments: 12, cast: false});
        r.ball(col, lx, .98, .49, .055, .03, .055, false);
      }
      r.rod(C.oakLight, .48, 1.01, .44, .022, .36, .018, false, {rz: -.4});
      r.ball(C.coral, .56, 1.18, .44, .045, .06, .045, false);
      for (const s of [-1, 1]) r.ball(C.butter, s * .44, .88, .5, .05, .05, .05, false);
    });
  }

  // -- Plants, warm studio pendants and extra light. --
  const plantP = edgePoint(e0, 11.0, .6);
  pottedPlant(scene, plantP.x, plantP.z, {s: .82, pot: C.teal, blooms: [C.coral, C.butter]});
  const plant2 = edgePoint(e3, 12.6, .55);
  pottedPlant(scene, plant2.x, plant2.z, {s: .78, pot: C.coral});
  pendantLamp(scene, -5.9, -2.6, {y: 3.2, color: C.coral, r: .36, light: 4.6, distance: 14});
  pendantLamp(scene, -1.8, -4.4, {y: 3.14, color: C.teal, r: .32, light: 3.6, distance: 12});
  pendantLamp(scene, -13.2, -4.4, {y: 3.16, color: C.butter, r: .3, light: 2.8, distance: 11});
  const centre = {x: (ctx.bounds.minX + ctx.bounds.maxX) / 2, z: (ctx.bounds.minZ + ctx.bounds.maxZ) / 2};
  pointLight(scene, 0xffe8cf, centre.x, 4.4, centre.z + .6, 5.5, 22);
  return anims;
}
// Paint a soft decal blob in rig-local coordinates.
function softInRig(r, color, lx, ly, lz, w, h, d, radius, ry = 0) {
  const p = r.world(lx, lz);
  soft(r.group.parent ?? r.group, color, p.x, (r.y ?? 0) + ly, p.z, w, h, d, radius, (r.ry ?? 0) + ry, false);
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
    hideNpcs: npcs.hideNpcs,
    update(t) { npcs.update(t); for (const fn of anims) fn(t); },
    bounds: room.bounds,
    theme,
  };
}

const NPC_STYLES = {
  teacher: {coat: 0x8b6ab0, hair: 0x7a533f, bun: true, glasses: true, apron: 0xffe4a1, skirt: true, skin: 0xf4c5a3},
  nurse: {coat: 0xf7f0e3, hair: 0xa67652, apron: 0xf7b1b5, skirt: true, cap: true, skin: 0xe9b28f},
  'hooded-kid': {coat: 0x6f7da3, hair: 0x4d3c36, hood: true, skin: 0xf1bd9d},
  leo: {coat: 0xe29870, hair: 0x5b4035, skin: 0xf4c5a3},
  bert: {coat: 0x86a87a, hair: 0x82624c, skin: 0xe9b28f},
  'music-teacher': {coat: 0x75649c, hair: 0x7a533f, ponytail: true, apron: 0xffe4a1, skirt: true, skin: 0xf1bd9d},
  coach: {coat: 0xd77f66, hair: 0x6c4b38, cap: true, capColor: 0x355e70, pocket: true, shorts: true, skin: 0xc18a69},
  maya: {coat: 0x8fb4c9, hair: 0x6b4a3c, apron: 0xffe6b0, skirt: true, skin: 0xf7d1b3},
  theo: {coat: 0x9fbf7f, hair: 0x8a5d3c, skin: 0x9b6b52},
};
