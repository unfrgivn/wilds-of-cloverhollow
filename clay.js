import * as T from 'three';

// Clay: parts pressed together until they share one skin. Each part is a
// distance field, neighbours melt into each other over `blend` metres, and the
// result is wrapped in a single smooth mesh. Nothing here ever intersects.
//
// part: {kind, color, matrix, size, blend, round, carve}; `bow` and `lift` bend a
// box along its length, back and up at the ends
//   box   size = full extents        ball  size = radii
//   post  size = radius, height, radius (top = radius factor at the top)
//   cone  size = radius, height, radius
//   tube  size = its bounding radii; points [[x, y, z, radius], ...]
//   ring  size = radii of the loop, thickness in `tube` (fraction of radius)
const inverse = new T.Matrix4(), color = new T.Color(), point = new T.Vector3();

function field(part) {
  const [w, h, d] = part.size, thin = Math.min(w, h, d);
  if (part.kind === 'profile') {
    // Rings from top to bottom: [y, half-width, half-depth, x, z]. Built for heads,
    // coats and sleeves; the distance is near enough within a few blends.
    const rows = part.rows, top = rows[0][0], low = rows[rows.length - 1][0], mid = part.middle, fine = part.fine ?? .35;
    return (x, y, z) => {
      y += mid[1]; x += mid[0]; z += mid[2]; const v = Math.max(low, Math.min(top, y)); let i = 1; while (i < rows.length - 1 && v < rows[i][0]) i++;
      const a = rows[i - 1], b = rows[i], u = a[0] === b[0] ? 1 : (a[0] - v) / (a[0] - b[0]), W = Math.max(fine, a[1] + (b[1] - a[1]) * u), D = Math.max(fine, a[2] + (b[2] - a[2]) * u), dx = x - (a[3] ?? 0) - ((b[3] ?? 0) - (a[3] ?? 0)) * u, dz = z - (a[4] ?? 0) - ((b[4] ?? 0) - (a[4] ?? 0)) * u;
      const e = dx / W, f = dz / D, k = Math.sqrt(e * e + f * f), g = Math.hypot(e / W, f / D), grow = Math.abs(b[1] - a[1]) / Math.max(fine, a[0] - b[0]), side = (g < 1e-6 ? -Math.min(W, D) : k * (k - 1) / g) / Math.sqrt(1 + Math.min(9, grow * grow)), over = Math.abs(y - v);
      return over > 0 ? Math.hypot(Math.max(side, 0), over) : side;
    };
  }
  if (part.kind === 'tube') {
    const p = part.points;
    return (x, y, z) => {
      let best = 1e3;
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, ay, az, ar] = p[i], [bx, by, bz, br] = p[i + 1], dx = bx - ax, dy = by - ay, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
        best = Math.min(best, Math.hypot(x - ax - dx * u, y - ay - dy * u, z - az - dz * u) - ar - (br - ar) * u);
      }
      return best;
    };
  }
  if (part.kind === 'box') {
    const bow = part.bow ?? 0, lift = part.lift ?? 0, r = part.round ?? Math.min(.07, thin * .34), hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    return (x, y, z) => {
      if (bow || lift) { const u = Math.min(1.2, 4 * x * x / (w * w)); z -= bow * u; y -= lift * u; }
      const a = Math.abs(x) - hw, b = Math.abs(y) - hh, c = Math.abs(z) - hd, A = Math.max(a, 0), B = Math.max(b, 0), C = Math.max(c, 0);
      return Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - r;
    };
  }
  if (part.kind === 'ball') return (x, y, z) => {
    const a = x / w, b = y / h, c = z / d, k = Math.sqrt(a * a + b * b + c * c), e = x / (w * w), f = y / (h * h), g = z / (d * d), m = Math.sqrt(e * e + f * f + g * g);
    return m < 1e-6 ? -thin : k * (k - 1) / m;
  };
  if (part.kind === 'ring') {
    const t = (part.tube ?? .09) * thin; // the loop lies in the part's xy plane
    return (x, y, z) => { const k = Math.hypot(x / w, y / h) || 1e-6, dx = x - x / k, dy = y - y / k; return Math.sqrt(dx * dx + dy * dy + z * z) - t; };
  }
  // Posts and cones: a rounded trapezoid spun round y.
  const top = part.kind === 'cone' ? .03 : part.top ?? 1, r = part.round ?? Math.min(.05, Math.min(w, h / 2) * .4), squash = w / d, half = h / 2 - r;
  const slope = (w - w * top) / h, lean = 1 / Math.sqrt(1 + slope * slope);
  return (x, y, z) => {
    const q = Math.sqrt(x * x + z * z * squash * squash), side = (q - Math.max(.002, w * (1 + top) / 2 - slope * y - r)) * lean, cap = Math.abs(y) - half, A = Math.max(side, 0), B = Math.max(cap, 0);
    return Math.sqrt(A * A + B * B) + Math.min(Math.max(side, cap), 0) - r;
  };
}
function reach(part) {
  const [w, h, d] = part.size;
  if (part.kind === 'box') return [w / 2, h / 2 + Math.abs(part.lift ?? 0), d / 2 + Math.abs(part.bow ?? 0)];
  if (part.kind === 'ball' || part.kind === 'tube' || part.kind === 'profile') return [w, h, d];
  if (part.kind === 'ring') { const t = 1 + (part.tube ?? .09); return [w * t, h * t, Math.min(w, h, d) * (part.tube ?? .09)]; }
  const r = Math.max(1, part.top ?? 1); return [w * r, h / 2, d * r];
}

// World bounds of a part, for clustering and for limiting the work.
export function boundsOf(part, pad = 0) {
  const e = part.matrix.elements, [a, b, c] = reach(part);
  return [0, 1, 2].map(i => { const s = Math.abs(e[i]) * a + Math.abs(e[4 + i]) * b + Math.abs(e[8 + i]) * c + pad; return [e[12 + i] - s, e[12 + i] + s]; });
}

const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// parts' matrices must be rigid (rotation and translation; size holds scale).
export function press(parts, {cell, blend = .035, max = 2.4e6} = {}) {
  const box = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
  for (const p of parts) if (!p.carve) boundsOf(p).forEach(([lo, hi], i) => { box[i][0] = Math.min(box[i][0], lo); box[i][1] = Math.max(box[i][1], hi); });
  const span = box.map(([lo, hi]) => hi - lo); let c = cell ?? T.MathUtils.clamp(Math.hypot(...span) / 85, .016, .042);
  while (span.reduce((n, s) => n * (s / c + 6), 1) > max) c *= 1.15;
  const [nx, ny, nz] = span.map(s => Math.ceil(s / c) + 6), ox = box[0][0] - 2.6 * c, oy = box[1][0] - 2.6 * c, oz = box[2][0] - 2.6 * c, row = nx, slab = nx * ny;
  const f = new Float32Array(nx * ny * nz).fill(1e3), near = new Float32Array(nx * ny * nz).fill(1e3), who = new Uint16Array(nx * ny * nz);
  const solved = parts.map(p => ({p, sdf: field(p), inv: inverse.copy(p.matrix).invert().elements.slice(), k: Math.max(p.blend ?? Math.min(blend, Math.min(...p.size) * .6), 1e-4)}));
  const at = (s, x, y, z) => { const m = s.inv; return s.sdf(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); };
  solved.forEach((s, id) => {
    const b = boundsOf(s.p, s.k + 2.2 * c), lo = [ox, oy, oz], n = [nx, ny, nz], r = b.map(([l, h], i) => [Math.max(0, Math.floor((l - lo[i]) / c)), Math.min(n[i] - 1, Math.ceil((h - lo[i]) / c))]);
    // Look at a coarse block first: most hold no surface, and are passed over
    // whole (outside) or filled in one go (deep inside).
    const B = 6, half = c * B * .5, safe = half * 2.4 + s.k + c * 2;
    for (let K = r[2][0]; K <= r[2][1]; K += B) for (let J = r[1][0]; J <= r[1][1]; J += B) for (let I = r[0][0]; I <= r[0][1]; I += B) {
      const middle = at(s, ox + I * c + half, oy + J * c + half, oz + K * c + half); if (middle > safe) continue;
      const deep = middle < -safe, k1 = Math.min(K + B - 1, r[2][1]), j1 = Math.min(J + B - 1, r[1][1]), i1 = Math.min(I + B - 1, r[0][1]);
      for (let k = K; k <= k1; k++) for (let j = J; j <= j1; j++) for (let i = I, q = k * slab + j * row + I; i <= i1; i++, q++) {
        const v = deep ? middle * .5 : at(s, ox + i * c, oy + j * c, oz + k * c), old = f[q];
        if (s.p.carve) { const h = Math.max(s.k - Math.abs(old + v), 0) / s.k; f[q] = Math.max(old, -v) + h * h * s.k * .25; if (-v > old) who[q] = id; continue; }
        const h = Math.max(s.k - Math.abs(old - v), 0) / s.k; f[q] = Math.min(old, v) - h * h * s.k * .25;
        if (v < near[q]) { near[q] = v; who[q] = id; }
      }
    }
  });
  // One vertex per crossed cell, set where the surface really passes.
  const active = [], index = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], gra = [], idx = [], v = new Float32Array(8), tint = parts.map(p => color.set(p.color).toArray()), stain = (id, X, Y, Z) => { const {p, inv: m} = solved[id]; return p.stain ? p.stain(m[1] * X + m[5] * Y + m[9] * Z + m[13]) : tint[id]; };
  const order = parts.map(p => { const s = p.kind !== 'post' && p.kind !== 'cone' ? p.size : [p.size[0] * 2, p.size[1], p.size[2] * 2]; return s[1] > Math.max(s[0], s[2]) ? [1, 0, 2] : s[2] > s[0] ? [2, 0, 1] : [0, 1, 2]; });
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = k * slab + j * row + i, here = f[q]; if (here > c * 5 || here < -c * 5) continue; let inside = 0; // too far from the skin to cross it
    for (let n = 0; n < 8; n++) { const o = CORNERS[n]; v[n] = f[q + o[0] + o[1] * row + o[2] * slab]; if (v[n] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, hits = 0;
    for (const [a, b] of EDGES) if (v[a] < 0 !== v[b] < 0) { const u = v[a] / (v[a] - v[b]), A = CORNERS[a], B = CORNERS[b]; x += A[0] + (B[0] - A[0]) * u; y += A[1] + (B[1] - A[1]) * u; z += A[2] + (B[2] - A[2]) * u; hits++; }
    x /= hits; y /= hits; z /= hits; index[q] = pos.length / 3; active.push(q);
    const X = ox + (i + x) * c, Y = oy + (j + y) * c, Z = oz + (k + z) * c; pos.push(X, Y, Z);
    const mix = (a, b, u) => a + (b - a) * u, gx = mix(mix(v[1] - v[0], v[3] - v[2], y), mix(v[5] - v[4], v[7] - v[6], y), z), gy = mix(mix(v[2] - v[0], v[3] - v[1], x), mix(v[6] - v[4], v[7] - v[5], x), z), gz = mix(mix(v[4] - v[0], v[5] - v[1], x), mix(v[6] - v[2], v[7] - v[3], x), y), g = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / g, gy / g, gz / g);
    // Paint: whichever part is nearest, wet-blended over half a cell.
    let best = -1, low = 1e3, r = 0, gr = 0, bl = 0, sum = 0; const seen = [];
    for (const o of CORNERS) { const id = who[q + o[0] + o[1] * row + o[2] * slab]; if (seen.some(e => e[0] === id)) continue; const e = Math.abs(at(solved[id], X, Y, Z)); seen.push([id, e]); if (e < low) { low = e; best = id; } }
    for (const [id, e] of seen) { const w = Math.exp((low - e) / (c * .55)); const s = stain(id, X, Y, Z); r += s[0] * w; gr += s[1] * w; bl += s[2] * w; sum += w; }
    col.push(r / sum, gr / sum, bl / sum);
    const m = solved[best].inv, l = [m[0] * X + m[4] * Y + m[8] * Z + m[12], m[1] * X + m[5] * Y + m[9] * Z + m[13], m[2] * X + m[6] * Y + m[10] * Z + m[14]], o = order[best]; gra.push(l[o[0]] + best * 1.7, l[o[1]], l[o[2]]);
  }
  for (const q of active) {
    const a = f[q] < 0;
    for (const [step, s, t] of [[1, row, slab], [row, slab, 1], [slab, 1, row]]) {
      if (a === f[q + step] < 0) continue;
      const A = index[q], B = index[q - s], C = index[q - s - t], D = index[q - t];
      if (A < 0 || B < 0 || C < 0 || D < 0) continue;
      if (a) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C);
    }
  }
  // Thumb it over: neighbours pull each other level, so no facet survives.
  const n = pos.length, sum = new Float32Array(n), count = new Uint16Array(n / 3);
  const relax = (data, amount) => {
    sum.fill(0); count.fill(0);
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3]; for (let d = 0; d < 3; d++) sum[a * 3 + d] += data[b * 3 + d]; count[a]++; }
    for (let i = 0; i < n; i++) data[i] += (sum[i] / Math.max(1, count[i / 3 | 0]) - data[i]) * amount;
  };
  relax(pos, .45); relax(nor, .85); relax(col, .3);
  const g = new T.BufferGeometry(); g.setIndex(idx);
  for (const [name, data] of [['position', pos], ['normal', nor], ['color', col], ['aGrain', gra]]) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  return g;
}

let material = null;
export const clayMaterial = () => material ??= new T.MeshLambertMaterial({vertexColors: true});

// Splits a pile of parts into the things that touch, so each prop is pressed alone.
export function clusters(parts, gap = .02) {
  const b = parts.map(p => boundsOf(p, gap / 2)), root = parts.map((_, i) => i), find = i => root[i] === i ? i : root[i] = find(root[i]);
  const order = parts.map((_, i) => i).sort((p, q) => b[p][0][0] - b[q][0][0]);
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length && b[order[j]][0][0] <= b[order[i]][0][1]; j++) {
    const p = b[order[i]], q = b[order[j]]; if (p[1][0] <= q[1][1] && q[1][0] <= p[1][1] && p[2][0] <= q[2][1] && q[2][0] <= p[2][1]) root[find(order[i])] = find(order[j]);
  }
  const sets = new Map(); parts.forEach((p, i) => { const r = find(i); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(p); }); return [...sets.values()];
}

// Props of the same make share one geometry wherever they stand.
const kiln = new Map();
export function fuse(parts, origin) {
  const back = inverse.copy(origin).invert().clone(), local = parts.map(p => ({...p, matrix: back.clone().multiply(p.matrix)}));
  const key = local.map(p => `${p.kind}${p.color}|${p.size.map(n => n.toFixed(3))}|${p.matrix.elements.map(n => n.toFixed(2))}`).join(';');
  if (!kiln.has(key)) kiln.set(key, press(local));
  return kiln.get(key);
}

// Reads a scaled matrix into a rigid one and a size.
export function rigid(matrix) {
  const position = new T.Vector3(), turn = new T.Quaternion(), scale = new T.Vector3(); matrix.decompose(position, turn, scale);
  return {matrix: new T.Matrix4().compose(position, turn, point.set(1, 1, 1)), scale: scale.toArray().map(Math.abs)};
}

// Writes parts by hand: at, turn (radians) and size, or points for a tube.
export const part = (kind, tint, at, size, {turn = [0, 0, 0], ...more} = {}) => ({kind, color: tint, size, matrix: new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')), new T.Vector3(1, 1, 1)), ...more});
export function tube(tint, points, more = {}) {
  const size = [0, 1, 2].map(i => Math.max(...points.map(p => Math.abs(p[i]) + p[3])));
  return {kind: 'tube', color: tint, size, points, matrix: new T.Matrix4(), blend: .03, ...more};
}
// A named model, pressed once and stood wherever it is wanted.
const models = new Map();
export function stand(scene, name, make, {x = 0, y = 0, z = 0, yaw = 0, s = 1, ...options} = {}) {
  if (!models.has(name)) models.set(name, press(make(), options));
  const mesh = new T.Mesh(models.get(name), clayMaterial()); mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.scale.setScalar(s); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

// What a plain mesh was modelled from, as a part in world space, or null.
function readPart(mesh) {
  const g = mesh.geometry, m = mesh.material, q = g.parameters ?? {};
  if (Array.isArray(m) || m.type !== 'MeshLambertMaterial' || m.map || m.transparent || m.opacity < 1 || m.emissive.getHex() || m.side !== T.FrontSide || m.vertexColors || m.onBeforeCompile !== T.Material.prototype.onBeforeCompile) return null;
  const {matrix, scale} = rigid(mesh.matrixWorld), again = matrix.clone().scale(new T.Vector3(...scale)), skew = again.elements.some((v, i) => Math.abs(v - mesh.matrixWorld.elements[i]) > .02); if (skew) return null;
  const out = (kind, size, more = {}) => ({kind, color: m.color, matrix, size: size.map((v, i) => v * scale[i]), blend: .02, ...more});
  if (g.type === 'RoundedBoxGeometry' || g.constructor.name === 'RoundedBoxGeometry') { g.computeBoundingBox(); return out('box', g.boundingBox.getSize(new T.Vector3()).toArray()); }
  if (g.type === 'SphereGeometry' && q.thetaLength > 3.1 && q.phiLength > 6.2) return out('ball', [q.radius, q.radius, q.radius]);
  if (g.type === 'CylinderGeometry' && !q.openEnded && q.radiusBottom > 0) return out('post', [q.radiusBottom, q.height, q.radiusBottom], {top: q.radiusTop / q.radiusBottom});
  if (g.type === 'ConeGeometry' && !q.openEnded) return out('cone', [q.radius, q.height, q.radius]);
  if (g.type === 'TorusGeometry' && q.arc > 6.2) return out('ring', [q.radius, q.radius, q.radius], {tube: q.tube / q.radius * scale[2]});
  if (g.type === 'LatheGeometry' && q.phiLength > 6.2) {
    const rows = q.points.map(p => [p.y * scale[1], Math.max(.004, p.x * scale[0]), Math.max(.004, p.x * scale[2]), 0, 0]).sort((a, b) => b[0] - a[0]);
    if (q.points.some((p, i) => i && p.y < q.points[i - 1].y - .001 && i < q.points.length - 1)) return null; // it folds back on itself
    const top = rows[0][0], low = rows[rows.length - 1][0], w = Math.max(...rows.map(r => r[1])), d = Math.max(...rows.map(r => r[2])), middle = [0, (top + low) / 2, 0];
    return {kind: 'profile', color: m.color, matrix: matrix.clone().multiply(new T.Matrix4().makeTranslation(...middle)), size: [w, (top - low) / 2, d], rows, middle, fine: .012, blend: .02};
  }
  return null;
}
// Presses every piece of furniture in a finished scene into single skins. Things
// that move are found by running the scene's own clock and are left alone, and so
// are walls, glass, paintings and anything too fine to hold.
export function fuseStatic(root, tick = () => {}) {
  const before = new Map(), moving = new Set(), note = () => { root.updateMatrixWorld(true); root.traverseVisible(o => { if (!o.isMesh || o.isInstancedMesh) return; const was = before.get(o); if (!was) before.set(o, o.matrixWorld.clone()); else if (!was.equals(o.matrixWorld)) moving.add(o); }); };
  note(); for (const t of [.4, 1.1, 2.3, 5.2]) { tick(t); note(); }
  const parts = [];
  for (const mesh of before.keys()) {
    if (moving.has(mesh)) continue; let held = false; for (let p = mesh; p && p !== root; p = p.parent) if (p.userData.animate || p.userData.live || p.name) held = true; if (held) continue;
    const part = readPart(mesh); if (!part) continue;
    const s = part.size.map((v, i) => part.kind === 'box' || (i === 1 && (part.kind === 'post' || part.kind === 'cone')) ? v : v * 2);
    // A cell is about .03, so anything finer than two of them would crumble.
    const fine = part.kind === 'ring' ? 2 * part.tube * Math.min(...part.size) : part.rows ? 2 * Math.min(...part.rows.slice(1, -1).map(r => Math.min(r[1], r[2]))) : Math.min(...s);
    if (fine < .06 || Math.max(...s) > 4.7 || Math.max(...s) < .1) continue;
    if (part.kind === 'box' && s[1] > 1.9 && Math.min(s[0], s[2]) < .4) continue; // a wall
    if (part.kind === 'box' && [...s].sort((a, b) => a - b)[1] > .4 && fine < .14) continue; // a board something may be painted on
    parts.push({...part, from: mesh});
  }
  for (const set of clusters(parts, .004)) {
    if (set.length < 2) continue;
    const span = [0, 1, 2].map(i => Math.max(...set.map(p => boundsOf(p)[i][1])) - Math.min(...set.map(p => boundsOf(p)[i][0]))); if (Math.max(...span) > 8) continue;
    const origin = new T.Matrix4().setPosition(...set[0].matrix.elements.slice(12, 15)), g = fuse(set, origin), mesh = new T.Mesh(g, clayMaterial());
    mesh.applyMatrix4(origin); mesh.castShadow = set.some(p => p.from.castShadow); mesh.receiveShadow = true; root.add(mesh); for (const p of set) p.from.removeFromParent();
  }
}
