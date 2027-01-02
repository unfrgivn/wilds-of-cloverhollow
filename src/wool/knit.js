import * as T from 'three';
import {KIND, felt, fuzz, garden} from './felt.js';

// The sewing box: shapes measured in metres, stitched together into a few big
// meshes, with loose fibres sown over whatever asked for them.
export const TILE = .5;
let seed = 7;
export const reseed = n => { seed = n; };
export const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
export const between = (a, b) => a + (b - a) * rnd();
export const pick = list => list[Math.floor(rnd() * list.length)];
const paints = new Map();
export function dye(value) {
  if (value instanceof T.Color) return value;
  if (!paints.has(value)) paints.set(value, new T.Color(value));
  return paints.get(value);
}
export const blend = (a, b, k) => dye(a).clone().lerp(dye(b), k);

// ---------- shapes ----------
function surface(cols, rows, point, uv, {closed = false, flip = false} = {}) {
  const pos = [], uvs = [], idx = [], p = new T.Vector3();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    point(i / cols, j / rows, p); pos.push(p.x, p.y, p.z);
    uvs.push(...uv(i / cols, j / rows, p));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  if (closed) { // one normal along the seam, so a tube never shows a crease
    const n = geo.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
    for (let j = 0; j <= rows; j++) {
      const a = j * (cols + 1), b = a + cols;
      v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return geo;
}
export {surface};
const laps = r => Math.max(1, Math.round(2 * Math.PI * r / TILE));

export function ball(rx, ry = rx, rz = rx, detail = 20) {
  const geo = new T.SphereGeometry(1, detail, Math.max(6, Math.round(detail * .7))), uv = geo.attributes.uv, n = geo.attributes.normal, p = geo.attributes.position;
  const u = laps((rx + rz) / 2), v = Math.PI * ry / TILE;
  for (let i = 0; i < uv.count; i++) {
    const m = Math.hypot(n.getX(i) / rx, n.getY(i) / ry, n.getZ(i) / rz);
    n.setXYZ(i, n.getX(i) / rx / m, n.getY(i) / ry / m, n.getZ(i) / rz / m);
    p.setXYZ(i, p.getX(i) * rx, p.getY(i) * ry, p.getZ(i) * rz);
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  return geo;
}

// Spin a profile of [radius, height] pairs, bottom to top.
export function spin(profile, {detail = 24, oval = 1, smooth = 4, lobes = 0, depth = .06} = {}) {
  const curve = new T.CatmullRomCurve3(profile.map(([r, y]) => new T.Vector3(r, y, 0)), false, 'centripetal');
  const rows = (profile.length - 1) * smooth, pts = Array.from({length: rows + 1}, (_, i) => curve.getPoint(i / rows));
  let far = 0; const run = pts.map((p, i) => far += i ? p.distanceTo(pts[i - 1]) : 0), u = laps(Math.max(...profile.map(p => p[0])));
  return surface(detail, rows, (a, b, out) => {
    const p = pts[Math.round(b * rows)], turn = a * Math.PI * 2, r = Math.max(0, p.x) * (1 + depth * (lobes ? Math.abs(Math.cos(turn * lobes / 2)) - .6 : 0));
    out.set(Math.sin(turn) * r, p.y, Math.cos(turn) * r * oval);
  }, (a, b) => [a * u, run[Math.round(b * rows)] / TILE], {closed: true});
}

// A stuffed cushion of a box: round corners and swollen faces.
export function pillow(w, h, d, round = .12, puff = 0, fine = .6, C = 3) {
  const half = [w / 2, h / 2, d / 2], r = Math.min(round, ...half);
  const mids = [w, h, d].map(s => Math.max(1, Math.min(24, Math.round((s - 2 * r) / fine))));
  const spots = half.map((s, k) => {
    const list = [];
    for (let i = 0; i <= C; i++) list.push(-s + r * (1 - Math.cos(i / C * Math.PI / 2)));
    for (let i = 1; i <= mids[k]; i++) list.push(-s + r + (2 * s - 2 * r) * i / mids[k]);
    for (let i = 1; i <= C; i++) list.push(s - r + r * Math.sin(i / C * Math.PI / 2));
    return list;
  });
  const geo = new T.BoxGeometry(2, 2, 2, ...mids.map(m => m + 2 * C)), p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  const v = new T.Vector3(), inner = new T.Vector3(), dir = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const face = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))].findIndex(k => k > .5), sign = Math.sign([n.getX(i), n.getY(i), n.getZ(i)][face]);
    const raw = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => spots[k][Math.round((c + 1) / 2 * (mids[k] + 2 * C))]);
    v.set(...raw);
    inner.set(...raw.map((c, k) => Math.max(-half[k] + r, Math.min(half[k] - r, c))));
    dir.copy(v).sub(inner);
    if (dir.lengthSq() < 1e-10) dir.setComponent(face, sign);
    dir.normalize();
    const swell = puff * raw.reduce((m, c, k) => k === face ? m : m * (1 - (c / half[k]) ** 2), 1);
    v.copy(inner).addScaledVector(dir, r); v.setComponent(face, v.getComponent(face) + sign * swell);
    p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, dir.x, dir.y, dir.z);
    if (face === 0) uv.setXY(i, raw[2] / TILE, raw[1] / TILE);
    else if (face === 1) uv.setXY(i, raw[0] / TILE, raw[2] / TILE);
    else uv.setXY(i, raw[0] / TILE, raw[1] / TILE);
  }
  if (puff) { // tilt the normals the way the stuffing pushes them
    for (let i = 0; i < p.count; i++) {
      dir.set(n.getX(i), n.getY(i), n.getZ(i));
      const flat = [0, 1, 2].find(k => Math.abs(dir.getComponent(k)) > .999);
      if (flat === undefined) continue;
      for (const k of [0, 1, 2]) if (k !== flat) dir.setComponent(k, 1.8 * puff * [p.getX(i), p.getY(i), p.getZ(i)][k] / half[k] ** 2);
      dir.normalize(); n.setXYZ(i, dir.x, dir.y, dir.z);
    }
  }
  return geo;
}

// Yarn: `ply` strands laid together and twisted along a wandering line.
export function yarn(points, r, {ply = 3, twist = 1.1, closed = false, around = ply ? 16 : 9, step = r * 1.5, taper = 0, tension = .5} = {}) {
  const curve = new T.CatmullRomCurve3(points.map(p => p instanceof T.Vector3 ? p : new T.Vector3(...p)), closed, 'catmullrom', tension);
  const long = curve.getLength(), rows = Math.max(3, Math.min(900, Math.ceil(long / step))), frames = curve.computeFrenetFrames(rows, closed);
  const pts = Array.from({length: rows + 1}, (_, i) => curve.getPointAt(i / rows)), turns = ply ? twist * long / (r * 9) : 0, wrap = Math.max(1, Math.round(laps(r) * .8));
  const groove = []; // how deep between the strands each point lies
  const geo = surface(around, rows, (a, b, out) => {
    const i = Math.round(b * rows), th = a * Math.PI * 2, spun = th - b * turns * Math.PI * 2;
    const end = Math.min(1, Math.sqrt(Math.max(.0001, Math.min(b, 1 - b) * long / r * 1.2)));
    let R = r * (closed ? 1 : end) * (1 - taper * b);
    const crest = ply ? Math.sqrt(Math.abs(Math.cos(spun * ply / 2))) : 1;
    if (ply) R *= .68 + .44 * crest;
    groove.push(.22 + .78 * crest);
    out.copy(pts[i]).addScaledVector(frames.normals[i], Math.cos(th) * R).addScaledVector(frames.binormals[i], Math.sin(th) * R);
  }, (a, b) => [(a - b * turns) * wrap, b * long / TILE], {closed: true});
  geo.setAttribute('groove', new T.Float32BufferAttribute(groove, 1));
  return geo;
}

// A leaf or petal lying along +z, cupped and curling at the tip.
export function leaf(long, wide, {cup = .25, curl = .3, blunt = .5, rows = 7, cols = 4} = {}) {
  return surface(cols, rows, (a, b, out) => {
    const x = (a * 2 - 1), w = wide * Math.sin(Math.PI * Math.min(1, .06 + .94 * b ** blunt)) ** .75;
    out.set(x * w, cup * wide * x * x + curl * long * b * b, b * long);
  }, (a, b) => [a * wide * 2 / TILE, b * long / TILE]);
}

// ---------- stitching ----------
const _m = new T.Matrix4(), _n = new T.Matrix3(), _p = new T.Vector3(), _q = new T.Vector3(), _c = new T.Color();
function pose({at = [0, 0, 0], turn = [0, 0, 0], size = 1}) {
  const s = Array.isArray(size) ? size : [size, size, size];
  return new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')), new T.Vector3(...s));
}
const strand = new T.BufferGeometry(), CURL = [0, 18], PLAIN = [18, 6];
{
  const pos = [], idx = [], N = 3;
  for (let i = 0; i <= N; i++) pos.push(-1, i / N, 0, 1, i / N, 0);
  for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  // After the curl, a plain one for far off: root to the top of the bend. The tip turns back
  // down, so a line to that would lie under the cloth.
  const top = pos.length / 3; pos.push(-1, .6, 0, 1, .6, 0); idx.push(0, 1, top, 1, top + 1, top);
  strand.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); strand.setIndex(idx);
}

// Loose fibres, gathered as plain numbers and packed to 32 bytes each.
const ROW = 21;
export class Fleece {
  constructor() { this.data = new Float32Array(ROW * 256); this.n = 0; }
  get length() { return this.n; }
  // Every strand of every room passes through here, so nothing is allocated on
  // the way: the numbers go straight into the one growing array.
  claim() { if ((this.n + 1) * ROW > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; } return this.n++ * ROW; }
  push(a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s, t, u) {
    const at = this.claim(), w = this.data;
    w[at] = a; w[at + 1] = b; w[at + 2] = c; w[at + 3] = d; w[at + 4] = e; w[at + 5] = f; w[at + 6] = g; w[at + 7] = h; w[at + 8] = i; w[at + 9] = j; w[at + 10] = k; w[at + 11] = l; w[at + 12] = m; w[at + 13] = n; w[at + 14] = o; w[at + 15] = p; w[at + 16] = q; w[at + 17] = r; w[at + 18] = s; w[at + 19] = t; w[at + 20] = u;
  }
  row(i) { return this.data.subarray(i * ROW, (i + 1) * ROW); }
  /** Copies one strand across from another fleece. */
  take(from, i) { const at = this.claim(), w = this.data, r = from.data, o = i * ROW; for (let q = 0; q < ROW; q++) w[at + q] = r[o + q]; }
  brush(group, sphere, trueLength = false) {
    const n = this.n, order = Uint32Array.from({length: n}, (_, i) => i), geo = new T.InstancedBufferGeometry(); geo.setIndex(strand.index); geo.setAttribute('position', strand.attributes.position);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), k = order[i]; order[i] = order[j]; order[j] = k; } // so any count of them looks even
    const d = this.data, at = new Float32Array(n * 3), lean = new Int8Array(n * 4), [tint, dice, size, feel] = Array.from({length: 4}, () => new Uint8Array(n * 4)), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let i = 0; i < n; i++) {
      const r = order[i] * ROW, o = i * 4; at[i * 3] = d[r]; at[i * 3 + 1] = d[r + 1]; at[i * 3 + 2] = d[r + 2];
      for (let k = 0; k < 3; k++) { lean[o + k] = Math.round(d[r + 3 + k] * 127); tint[o + k] = byte(Math.sqrt(Math.max(0, d[r + 6 + k]))); }
      for (let k = 0; k < 4; k++) dice[o + k] = byte(d[r + 9 + k]);
      size[o] = byte(d[r + 13] / .5); size[o + 1] = byte(d[r + 14] / .04); size[o + 2] = byte(d[r + 15] / 2); feel[o] = d[r + 17]; feel[o + 1] = byte(d[r + 18]); feel[o + 2] = byte(d[r + 19] / .5); feel[o + 3] = byte(d[r + 20] / 25);
    }
    geo.setAttribute('iP', new T.InstancedBufferAttribute(at, 3)); for (const [key, list] of [['iN', lean], ['iC', tint], ['iR', dice], ['iS', size], ['iF', feel]]) geo.setAttribute(key, new T.InstancedBufferAttribute(list, 4, true));
    geo.setDrawRange(...CURL); geo.instanceCount = n; geo.boundingSphere = sphere.clone(); geo.boundingSphere.radius += .3;
    const mesh = new T.Mesh(geo, fuzz(trueLength)); mesh.userData.hairs = n; mesh.name = 'fibres'; group.add(mesh); return mesh;
  }
}

export class Batch {
  // `coat` may rewrite how each piece is finished before it is sewn.
  constructor(coat = null) { this.p = []; this.n = []; this.u = []; this.c = []; this.f = []; this.i = []; this.h = new Fleece(); this.stack = [new T.Matrix4()]; this.coat = coat; this.sewn = false; }
  // Signs and special things are sewn just as they are written, whatever the coat.
  asWritten(work) { const coat = this.coat; this.coat = null; work(this); this.coat = coat; return this; }
  // Work inside a turned or moved frame.
  within(place, work) {
    this.stack.push(this.stack.at(-1).clone().multiply(pose(place))); work(this); this.stack.pop(); return this;
  }
  add(geo, o = {}) {
    const {color = 0xffffff, kind = 'felt', uv = 1, open = 1, sway = 0, weave = 0, hair = 0, len = .05, wide = .0036, lift = 1, tint, allRound = false} = this.coat ? this.coat(o) : o;
    if (weave) this.sewn = true;
    const m = _m.copy(this.stack.at(-1)).multiply(pose(o)), nm = _n.getNormalMatrix(m), k = KIND[kind], base = this.p.length / 3;
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, deep = geo.attributes.groove, flat = typeof color === 'function' ? null : dye(color);
    for (let i = 0; i < P.count; i++) {
      _p.fromBufferAttribute(P, i); _q.fromBufferAttribute(N, i);
      const c = flat ?? dye(color(_p.x, _p.y, _p.z, _q, UV.getX(i), UV.getY(i)));
      const o1 = typeof open === 'function' ? open(_p.x, _p.y, _p.z, _q) : open, s1 = typeof sway === 'function' ? sway(_p.x, _p.y, _p.z) : sway;
      const w1 = typeof weave === 'function' ? weave(UV.getY(i) * TILE) : weave;
      _p.applyMatrix4(m); _q.applyMatrix3(nm).normalize();
      this.p.push(_p.x, _p.y, _p.z); this.n.push(_q.x, _q.y, _q.z); this.u.push(UV.getX(i) * uv, UV.getY(i) * uv);
      const g1 = deep ? deep.getX(i) : 1, c1 = .35 + .65 * g1;
      this.c.push(c.r * c1, c.g * c1, c.b * c1); this.f.push(k, o1 * g1, s1, w1);
    }
    const I = geo.index, from = this.i.length;
    for (let i = 0; i < I.count; i++) this.i.push(base + I.getX(i));
    if (hair) this.sow(from, this.i.length, {hair, len, wide, lift, tint: tint === undefined ? null : dye(tint), plush: kind === 'plush', allRound});
    geo.dispose();
    return this;
  }
  // Plush is for furniture seen at play distance: its fibres are plainly lighter or
  // darker than the cloth, or a face seen head on shows none, and (unless it is seen
  // `allRound`) it wastes none underneath or on the side turned from the camera.
  sow(from, to, {hair, len, wide, lift, tint, plush, allRound}) {
    const {p, n, c, f, i: I, h} = this, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let t = from; t < to; t += 3) {
      const a = I[t], b = I[t + 1], d = I[t + 2];
      if (plush && !allRound && (n[a * 3 + 1] + n[b * 3 + 1] + n[d * 3 + 1] < -1.8 || n[a * 3 + 2] + n[b * 3 + 2] + n[d * 3 + 2] < -2.1)) continue;
      A.fromArray(p, a * 3); B.fromArray(p, b * 3).sub(A); C.fromArray(p, d * 3).sub(A);
      const want = _p.crossVectors(B, C).length() / 2 * hair; let count = Math.floor(want) + Number(rnd() < want % 1);
      const a3 = a * 3, b3 = b * 3, d3 = d * 3, a4 = a * 4, b4 = b * 4, d4 = d * 4;
      while (count-- > 0) {
        let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const w = 1 - u - v, at = h.claim(), out = h.data;
        for (let q = 0; q < 3; q++) { out[at + q] = p[a3 + q] * w + p[b3 + q] * u + p[d3 + q] * v; out[at + 3 + q] = n[a3 + q] * w + n[b3 + q] * u + n[d3 + q] * v; }
        _c.setRGB(c[a3] * w + c[b3] * u + c[d3] * v, c[a3 + 1] * w + c[b3 + 1] * u + c[d3 + 1] * v, c[a3 + 2] * w + c[b3 + 2] * u + c[d3 + 2] * v); if (tint) _c.lerp(tint, .4 * rnd());
        const shade = plush ? .66 + .7 * rnd() : .82 + .42 * rnd();
        out[at + 6] = _c.r * shade; out[at + 7] = _c.g * shade; out[at + 8] = _c.b * shade; out[at + 9] = rnd(); out[at + 10] = rnd(); out[at + 11] = rnd(); out[at + 12] = rnd();
        out[at + 13] = len; out[at + 14] = wide; out[at + 15] = lift; out[at + 16] = 1; out[at + 17] = f[a4];
        out[at + 18] = f[a4 + 1] * w + f[b4 + 1] * u + f[d4 + 1] * v; out[at + 19] = f[a4 + 2] * w + f[b4 + 2] * u + f[d4 + 2] * v; out[at + 20] = f[a4 + 3];
      }
    }
  }
  geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    geo.setAttribute('aFelt', new T.Float32BufferAttribute(this.f, 4)); geo.setIndex(this.i); geo.computeBoundingSphere(); return geo;
  }
  mesh(parent, {cast = true, name = ''} = {}) {
    const group = new T.Group(); group.name = name; parent.add(group);
    if (this.i.length) {
      const mesh = new T.Mesh(this.geometry(), felt(this.sewn)); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh);
      if (this.h.length) this.h.brush(group, mesh.geometry.boundingSphere);
    }
    this.p = this.n = this.u = this.c = this.f = this.i = this.h = null;
    return group;
  }
}

// Fibres thin out with distance; they were shuffled, so any count looks even. Scenery further
// off than `plainPast` loses its curl as well; `groomed` characters never do.
const _far = new T.Vector3();
export function thin(scene, camera, share, plainPast = Infinity) {
  let drawn = 0;
  scene.traverseVisible(mesh => {
    const all = mesh.userData.hairs; if (!all) return;
    const s = mesh.geometry.boundingSphere, far = Math.max(0, _far.copy(s.center).applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) - s.radius);
    mesh.geometry.instanceCount = Math.floor(all * share * Math.max(.06, Math.min(1, 1.25 - far / 26)));
    mesh.geometry.setDrawRange(...(far > plainPast && !mesh.userData.groomed ? PLAIN : CURL));
    drawn += mesh.geometry.instanceCount;
  });
  return drawn;
}

// ---------- flowers that wait in the ground ----------
export const PETALS = [0xfff1c9, 0xe95c64, 0xf8aa27, 0x9481bf, 0xe56627, 0xff9770, 0x65b9c5, 0xab4c72, 0xfff4d8];
const tipped = (color, long) => { const c = dye(color), deep = blend(color, 0x8a2f30, .45); return (x, y, z) => deep.clone().lerp(c, Math.min(1, .15 + z / long * 1.3)); };
function flower(style, color) {
  const b = new Batch(), h = .52, green = 0x4f7a4c;
  b.add(yarn([[0, -.03, 0], [.015, h * .5, 0], [0, h, .01]], .024, {ply: 2, around: 7, step: .07}), {color: green, kind: 'yarn'});
  for (const side of [-1, 1]) b.add(leaf(.24, .055, {curl: .5, rows: 4, cols: 2}), {color: 0x5d8c54, at: [0, h * (.22 + .1 * side), 0], turn: [-.55, side * 1.3 + .4, 0], kind: 'petal'});
  const heart = style === 'daisy' ? 0xf4b81e : style === 'tulip' ? 0xffe6a8 : 0xfff0c8;
  if (style === 'daisy') for (let i = 0; i < 11; i++) b.add(leaf(.17, .042, {curl: .12, rows: 3, cols: 2, blunt: .75}), {at: [0, h, 0], turn: [-.12 - .16 * (i % 2), i / 11 * 6.283, 0], kind: 'petal', color: tipped(blend(color, 0xffffff, i % 2 * .1), .17)});
  if (style === 'rose') for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 6 - ring; i++) b.add(leaf(.15 - ring * .03, .075 - ring * .013, {curl: .55, cup: .5, rows: 3, cols: 2, blunt: .6}), {color: tipped(blend(color, 0x7a2438, ring * .12), .14), at: [0, h + ring * .02, 0], turn: [-.15 - ring * .45, i / (6 - ring) * 6.283 + ring, 0], kind: 'petal'});
  if (style === 'tulip') for (let i = 0; i < 6; i++) b.add(leaf(.2, .075, {curl: -.12, cup: .6, rows: 4, cols: 2, blunt: .62}), {color: tipped(blend(color, 0xffe2a0, i % 2 * .22), .19), at: [0, h - .02, 0], turn: [-1.12 + .2 * (i % 2), i / 6 * 6.283, 0], kind: 'petal'});
  if (style === 'pom') for (let i = 0; i < 17; i++) { const y = 1 - 1.5 * i / 16, r = Math.sqrt(1 - y * y) * .085; b.add(ball(.042, undefined, undefined, 6), {color: blend(color, i % 2 ? 0xffffff : 0x6a2438, .14), at: [Math.sin(i * 2.4) * r, h + .04 + y * .085, Math.cos(i * 2.4) * r]}); }
  else b.add(ball(.05, .036, .05, 8), {color: heart, at: [0, h + .018, 0], kind: 'petal'});
  return b.mesh(new T.Group()).children[0].geometry;
}
// Spots are {x, z, y, size, open}: `open` flowers are already out.
export function plant(parent, spots, petals = PETALS) {
  const kinds = [];
  for (const style of ['daisy', 'rose', 'tulip', 'pom']) for (let i = 0; i < 3; i++) kinds.push([style, petals[(petals === PETALS ? kinds.length * 2 + i : kinds.length) % petals.length]]);
  const beds = kinds.map(() => []);
  for (const spot of spots) beds[Math.floor(rnd() * kinds.length)].push(spot);
  const all = [], m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  beds.forEach((bed, k) => {
    if (!bed.length) return;
    const geo = flower(...kinds[k]), mesh = new T.InstancedMesh(geo, garden(), bed.length), times = new Float32Array(bed.length * 4);
    bed.forEach((s, i) => {
      const size = s.size ?? between(.75, 1.35);
      m.compose(new T.Vector3(s.x, s.y ?? 0, s.z), q.setFromAxisAngle(up, rnd() * 6.283), new T.Vector3(size, size * between(.8, 1.15), size));
      mesh.setMatrixAt(i, m); times.set([s.open ? -50 : 1e6, rnd(), rnd(), between(-.5, .5)], i * 4);
      all.push({x: s.x, z: s.z, open: !!s.open, first: !!s.open, set(when) { times[i * 4] = when; seeds.needsUpdate = true; }});
    });
    const seeds = new T.InstancedBufferAttribute(times, 4); geo.setAttribute('iSeed', seeds);
    mesh.frustumCulled = false; mesh.receiveShadow = true; parent.add(mesh);
  });
  return {
    all, count: () => all.reduce((n, f) => n + Number(f.open), 0),
    reset() { for (const f of all) if (f.open !== f.first) { f.open = f.first; f.set(1e6); } },
    // Wake everything within reach, nearest first. Returns how many opened.
    wake(x, z, reach, now) {
      let n = 0;
      for (const f of all) { const far = Math.hypot(f.x - x, f.z - z); if (!f.open && far < reach) { f.open = true; f.set(now + far / 3.1 + rnd() * .08); n++; } }
      return n;
    },
  };
}
