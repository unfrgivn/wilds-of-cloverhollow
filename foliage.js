import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clayMaterial, part, press} from './clay.js';
import {random, tuftArt} from './drawn.js';
import {ROUND, TONES, UP, bloom, body, builder, clothe, grow, leafMaterial, plant, solid, toneOf, vec} from './leafy.js';
import {sway} from './wind.js';

// Everything that grows, built from the leaf kit in leafy.js.
const tau = Math.PI * 2;

// kind may be any palette, or 'flower' for a green bush in bloom.
export function paintedBush(scene, x, z, s = 1, kind = 'green', yaw = 0) {
  const variant = Math.abs(Math.round(x * 11 + z * 5)) % 3, flowers = kind === 'flower', leaf = flowers ? 'green' : kind === 'pine' ? 'deep' : kind;
  return plant(scene, grow(`bush${kind}${variant}`, () => {
    const r = random(variant * 17 + 3), lobes = [[0, .62, -.06, .5, .46, .44], [-.52, .4, .04, .42, .38, .4], [.54, .42, 0, .44, .4, .4], [.08, .32, .32, .46, .33, .34], [-.3 + r() * .1, .8, 0, .33, .3, .32], [.3, .78 + r() * .08, -.04, .34, .3, .32]], make = builder();
    clothe(make, lobes, leaf, r, {size: .2});
    if (flowers) for (let i = 0; i < 15; i++) { // set on whichever lobe faces the reader, spread by the golden angle
      const [lx, ly, lz, rx, ry, rz] = lobes[i % lobes.length], q = i * 2.4 + r() * .5, h = .1 + ((i * .37) % 1) * .75, w = Math.sqrt(1 - h * h), d = vec(Math.cos(q) * w * .75, h, Math.abs(Math.sin(q)) * w + .3).normalize(), at = vec(lx + d.x * rx, ly + d.y * ry, lz + d.z * rz);
      if (!lobes.some(([ox, oy, oz, sx, sy, sz], j) => j !== i % lobes.length && ((at.x - ox) / sx) ** 2 + ((at.y - oy) / sy) ** 2 + ((at.z - oz) / sz) ** 2 < .85)) bloom(make, at, d, .1, .19, [0, 2, 0, 2, 5, 2][i % lobes.length], r);
    }
    return mergeGeometries([solid(body(lobes, leaf, .04)), make.done()]);
  }), x, 0, z, s, yaw);
}
// A brimming flower bed: leafy cushions, then flowers at three heights, tall ones at the back.
export function flowerMound(scene, x, y, z, yaw, w, d) {
  return plant(scene, grow(`bed${w.toFixed(1)}${d.toFixed(1)}${yaw.toFixed(1)}`, () => {
    const r = random(Math.round(w * 31 + d * 7)), n = Math.max(3, Math.round(w / .42)), rows = Math.max(2, Math.round(d / .38)), lobes = [], make = builder();
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const u = (i + .5 + (j % 2 ? .22 : -.22)) / n - .5, v = (j + .5) / rows - .5, round = 1 - .45 * (2 * u) ** 2; lobes.push([u * w * .92, .09, v * d * .82, .27 + r() * .07, (.17 + r() * .09) * round + .05, .23 + r() * .06]); }
    clothe(make, lobes, 'green', r, {size: .19, sway: .012});
    const count = Math.round(w * d * 8);
    for (let i = 0; i < count; i++) { const row = i % 3, u = ((i * .618 + r() * .1) % 1 - .5) * .9, v = [-.3, 0, .32][row] + (r() - .5) * .16; bloom(make, vec(u * w, .1, v * d), vec(u * .5 + (r() - .5) * .3, 1, .12 + v * .3).normalize(), [.3, .23, .16][row] * (.85 + r() * .4), .15 + r() * .06, [[0, 2, 5, 0], [3, 1, 3, 2], [2, 4, 0, 1]][row][Math.min(3, Math.floor((u + .46) * 4.35))], r, yaw); }
    return mergeGeometries([solid(body(lobes, 'green', .045)), make.done()]);
  }), x, y, z, 1, yaw);
}

// Flowers on stems with a few leaves at the foot, a handful to a patch, in one draw.
export function sprigs(scene, spots, snow = false) {
  const make = builder(), tones = TONES[snow ? 'snow' : 'green'].map(c => new T.Color(c));
  for (const {x, y, z, s, n} of spots) {
    const r = random(n + 3), foot = vec(x, y - .01, z);
    for (let i = 0; i < 5; i++) { const a = i / 5 * tau + r(), out = vec(Math.cos(a), .75 + r() * .5, Math.sin(a)); make.leaf(foot, out, UP, s * .55, s * .3, tones[1], tones[3], {soft: UP}); }
    for (let i = 0; i < 2; i++) bloom(make, foot.clone().add(vec((i - .5) * s * .4, 0, (r() - .5) * s * .3)), vec((i - .5) * .5 + (r() - .5) * .2, 1, .12).normalize(), s * (i ? .55 : .85), s * (.3 + .08 * r()), snow ? 2 : n, r);
  }
  return plant(scene, make.done(), 0, 0, 0, 1, 0);
}

// Leaves and small flowers wound along a curve, for arches and walls. `face` is its flat side.
export function garland(scene, points, width, face, blooms = true) {
  const curve = new T.CatmullRomCurve3(points), long = curve.getLength(), n = Math.round(long * 72), r = random(Math.round(long * 97)), make = builder(), tones = TONES.green.map(c => new T.Color(c)), a = new T.Color(), b = new T.Color();
  for (let i = 0; i < n; i++) {
    const u = (i + r()) / n, along = curve.getTangentAt(u), side = along.clone().cross(face).normalize(), q = r() * 2 - 1, w = width * .5 * Math.min(1, .25 + Math.sin(u * Math.PI) * 1.5), at = curve.getPointAt(u).addScaledVector(side, q * w).addScaledVector(face, .09 * (1 - q * q) * (r() < .5 ? 1 : -1)), light = .35 + .3 * (1 - Math.abs(q)) + r() * .22;
    toneOf(tones, light, a); toneOf(tones, light + .18, b); make.leaf(at, side.clone().multiplyScalar(q * 1.4).addScaledVector(along, r() - .5).add(vec(0, -.45, 0)), face.clone().add(vec(0, .4, 0)), .15 + r() * .07, .13 + r() * .05, a, b, {soft: face.clone().add(UP).normalize(), sway: .014});
    if (blooms && i % 15 === 7) bloom(make, at, face.clone().add(vec(0, .25, 0)).normalize(), .09, .13 + r() * .04, [0, 2, 5][i % 3], r);
  }
  return plant(scene, make.done(), 0, 0, 0, 1, 0);
}

const bough = (color, from, to, r0, r1) => { const d = to.clone().sub(from), m = new T.Matrix4().compose(from.clone().add(to).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), vec(1, 1, 1)); return {kind: 'post', color, matrix: m, size: [r0, d.length() + r1, r0], top: r1 / r0, blend: .16}; };
// Far trees wear fewer, larger leaves.
const treeGeometry = (kind, variant, far = false) => grow(`tree${kind}${variant}${far}`, () => {
    if (kind === 'pine' || kind === 'snow') return conifer(kind, variant, far);
    const r = random(variant * 31 + kind.length), wood = kind === 'pink' ? '#a5736a' : '#a87b5c', lean = (r() - .5) * .4, fork = vec(lean, 1.5, 0), parts = [], make = builder();
    parts.push(bough(wood, vec(0, -.1, 0), vec(lean * .3, .7, 0), .27, .19), bough(wood, vec(lean * .3, .6, 0), fork, .19, .15));
    for (let i = 0; i < 5; i++) { const q = i * 1.26 + r(); parts.push(bough(wood, vec(Math.cos(q) * .06, .3, Math.sin(q) * .06), vec(Math.cos(q) * .5, -.07, Math.sin(q) * .5), .12, .05)); }
    for (const [u, h, v] of [[-1, 2.6, 0], [-.35, 3, .3], [.45, 2.9, -.25], [1.05, 2.5, .1]]) parts.push(bough(wood, fork, vec(lean + u, h, v), .12, .06));
    const lobes = [[0, 3.6, 0, 1.45, 1.15, 1.3], [-1.75, 3.05, .1, 1.05, .85, 1], [1.8, 3.1, .05, 1.05, .85, 1], [-.75, 2.8, 1.05, 1.05, .78, .95], [.85, 2.8, 1.1, 1.08, .78, .95], [-1.15, 4.1, 0, 1.08, .9, .95], [1.1, 4.2, -.05, 1.08, .9, .95], [0, 4.7, 0, 1.15, .85, .95], [-.6, 3, -1.2, 1.1, .85, 1], [.8, 3.1, -1.15, 1.05, .85, 1], [0, 3.9, 1.05, 1.05, .85, .8], [0, 4, -1, 1.1, .85, .8]].map(([u, h, v, a, b, c]) => [u + lean + (r() - .5) * .25, h + (r() - .5) * .2, v, a, b, c]);
    clothe(make, lobes, kind, r, {size: far ? .7 : .34, floor: 1, sway: .05, light: true});
    if (kind === 'pink' && !far) for (let i = 0; i < 210; i++) {
      const [lx, ly, lz, rx, ry, rz] = lobes[i % lobes.length], h = 1 - 2 * ((i * .618) % 1) * .8, q = i * 2.4, w = Math.sqrt(1 - h * h), d = vec(Math.cos(q) * w, h, Math.sin(q) * w), at = vec(lx + d.x * rx * 1.09, ly + d.y * ry * 1.09, lz + d.z * rz * 1.09); if (lobes.some(([ox, oy, oz, sx, sy, sz], j) => j !== i % lobes.length && ((at.x - ox) / sx) ** 2 + ((at.y - oy) / sy) ** 2 + ((at.z - oz) / sz) ** 2 < 1)) continue;
      const u = d.clone().cross(UP).normalize(), v = u.clone().cross(d), size = .13 + r() * .05; for (let k = 0; k < 5; k++) { const a = k / 5 * tau + q, out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); make.leaf(at, out.clone().addScaledVector(d, .4), d, size, size * .95, new T.Color('#fbc3cc'), new T.Color('#fffdf8'), {shape: ROUND, sway: .05}); }
    }
    return mergeGeometries([solid(press(parts, {cell: far ? .11 : .06})), solid(body(lobes, kind, far ? .26 : .14)), make.done()]);
});

// Tiers of boughs that hang from a leaning pole, each over the one below.
function conifer(kind, variant, far) {
  const r = random(variant * 53 + 7), tall = 4.6 + r() * .9, lean = (r() - .5) * .25, tiers = 5, make = builder(), tones = TONES[kind].map(c => new T.Color(c)), low = new T.Color(), tip = new T.Color(), parts = [bough('#8f6450', vec(0, -.1, 0), vec(lean * .5, tall * .5, 0), .22, .1)];
  for (let t = 0; t < tiers; t++) {
    // Each skirt flares wider than the foot of the one above, so the outline steps.
    const u = t / tiers, step = (tall - .8) / tiers, y = .75 + t * step, wide = (1.5 + r() * .15) * (1 - u) ** .8 + .1, rows = far ? 3 : 5;
    parts.push(part('cone', TONES[kind][kind === 'snow' ? 2 : 1], [lean * u, y + step * .62, 0], [wide * .7, step * 1.5, wide * .7]));
    for (let row = 0; row < rows; row++) {
      const k = row / rows, n = Math.max(6, Math.round((far ? 14 : 27) * wide / 1.5 * (1 - k * .45)));
      for (let i = 0; i < n; i++) {
        const a = (i + row * .5 + r() * .5) / n * tau, out = vec(Math.cos(a), 0, Math.sin(a)), at = vec(lean * u, y + k * step * 1.25 + (r() - .5) * .06, 0).addScaledVector(out, wide * (.68 - k * .56)), light = kind === 'snow' ? (row ? .74 : .06) + r() * .1 : .1 + k * .42 + .2 * u + r() * .1, long = (.24 + .24 * wide) * (.8 + r() * .5);
        toneOf(tones, light, low); toneOf(tones, light + .2, tip); make.leaf(at, out.clone().add(vec((r() - .5) * .3, -.75 - r() * .3, (r() - .5) * .3)), out.clone().multiplyScalar(.8).add(UP), long, long * (far ? .85 : .46), low, tip, {soft: out.clone().multiplyScalar(.8).add(vec(0, .4 + k * .5, 0)).normalize(), sway: .02 + .03 * u, light: true});
      }
    }
  }
  // A last tuft hides the pole.
  const top = .75 + (tiers - 1) * (tall - .8) / tiers + .62 * (tall - .8) / tiers * 2.25; for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) { const a = (i + row * .5) / 8 * tau, out = vec(Math.cos(a), 0, Math.sin(a)); toneOf(tones, .74, low); toneOf(tones, .98, tip); make.leaf(vec(lean * .8, top + .06 - row * .2, 0), out.clone().multiplyScalar(.42 + row * .1).add(vec(0, -1, 0)), out, .42, .22, low, tip, {soft: out.clone().add(UP).normalize(), sway: .045}); }
  return mergeGeometries([solid(press(parts, {cell: far ? .14 : .08})), make.done()]);
}

const VARIANTS = 3;
// Feet at (x, z); s = 1 stands about 5 tall. Kinds: green pink autumn pine snow.
export function paintedTree(scene, x, z, s = 1, kind = 'green', yaw = 0, far = false) {
  const variant = Math.abs(Math.round(x * 13 + z * 7)) % VARIANTS;
  return plant(scene, treeGeometry(kind, variant, far), x, 0, z, s, yaw || variant * 1.7, 3.4);
}
// Far tree belts as a handful of instanced draws. spots: {x, y, z, s, yaw}
export function distantWoods(scene, spots, mix = 'green') {
  const kinds = mix === 'snow' ? ['snow', 'snow'] : mix === 'pine' ? ['pine', 'green'] : ['green', 'green', 'pine', 'green', 'pink'], o = new T.Object3D();
  kinds.forEach((kind, k) => {
    const mine = spots.filter((_, i) => i % kinds.length === k); if (!mine.length) return;
    const mesh = new T.InstancedMesh(treeGeometry(kind, k % VARIANTS, true), leafMaterial(), mine.length);
    mine.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw; o.scale.setScalar(p.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.computeBoundingSphere(); mesh.userData.live = true; scene.add(mesh);
  });
}

function paintGeometry(geometry, color, swayAt = () => 0) {
  const n = geometry.attributes.position.count, rgb = new Float32Array(n * 3), s = new Float32Array(n);
  const c = new T.Color(color);
  for (let i = 0; i < n; i++) { rgb.set([c.r, c.g, c.b], i * 3); s[i] = swayAt(geometry.attributes.position.getY(i)); }
  geometry.setAttribute('color', new T.BufferAttribute(rgb, 3)); geometry.setAttribute('aSway', new T.BufferAttribute(s, 1));
  return geometry;
}
function limb(from, to, r0, r1) {
  const d = to.clone().sub(from), g = new T.CylinderGeometry(r1, r0, d.length(), 7, 1);
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
  return g.translate(from.x, from.y, from.z);
}
let frondMaterial = null;
const palms = new Map();
export function paintedPalm(scene, x, z, s = 1, seed = 0) {
  const variant = Math.abs(seed) % 3;
  if (!palms.has(variant)) {
    const r = random(variant * 97 + 13), tall = 4.7 + r() * .7, bend = .7 + r() * .5, trunk = [], spine = u => vec(bend * u * u, tall * u, 0);
    for (let i = 0; i < 7; i++) trunk.push(paintGeometry(limb(spine(i / 7).add(vec(0, -.06, 0)), spine((i + 1) / 7), .25 - i * .017, .2 - i * .016), i % 2 ? '#b98f69' : '#a67c5a'));
    const top = spine(1), pos = [], nor = [], col = [], swy = [], c = new T.Color(), greens = ['#4f9873', '#6fb06f', '#9cc774'];
    for (let f = 0; f < 11; f++) {
      const a = f / 11 * Math.PI * 2 + r() * .4, long = 2.1 + r() * .5, lift = .55 + r() * .5, dir = vec(Math.cos(a), 0, Math.sin(a)), side = vec(-dir.z, 0, dir.x);
      const at = u => top.clone().addScaledVector(dir, long * u).add(vec(0, lift * Math.sin(u * 2.1) - 1.5 * u * u * u, 0));
      const tri = (p, q, w, tone, u) => { for (const v of [p, q, w]) { pos.push(v.x, v.y, v.z); nor.push(dir.x * .3, .95, dir.z * .3); c.set(greens[tone]); col.push(c.r, c.g, c.b); swy.push(.05 + .1 * u); } };
      for (let k = 0; k < 15; k++) {
        const u = .06 + k / 15 * .94, p = at(u), q = at(Math.min(1, u + .075)), width = .62 * Math.sin(Math.min(1, u * 1.25) * 2.75) + .06;
        for (const h of [-1, 1]) {
          const tip = p.clone().lerp(q, .8).addScaledVector(side, h * width).addScaledVector(dir, .2).add(vec(0, -width * .55 - r() * .08, 0));
          tri(p, q, tip, (k + f + (h > 0 ? 1 : 0)) % 3, u);
        }
      }
    }
    const fronds = new T.BufferGeometry();
    for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aSway', swy, 1]]) fronds.setAttribute(name, new T.Float32BufferAttribute(data, size));
    const nuts = [0, 2.1, 4.2].map(a => paintGeometry(new T.SphereGeometry(.15, 9, 7).toNonIndexed().translate(top.x + Math.cos(a) * .19, top.y - .14, Math.sin(a) * .19), '#8a5b42'));
    palms.set(variant, {fronds, trunk: mergeGeometries(trunk), nuts: mergeGeometries(nuts)});
  }
  frondMaterial ??= sway(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
  const kit = palms.get(variant), group = new T.Group();
  for (const [g, m] of [[kit.fronds, frondMaterial], [kit.trunk, clayMaterial()], [kit.nuts, clayMaterial()]]) {
    const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  group.position.set(x, 0, z); group.rotation.y = seed * 2.1; group.scale.setScalar(s); scene.add(group); return group;
}

// A drawn tuft that always faces the reader, bending from the foot up.
function tuftSway(material) {
  sway(material); const bend = material.onBeforeCompile;
  material.onBeforeCompile = shader => { bend(shader); shader.vertexShader = 'attribute vec2 aCorner;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xy+=aCorner; gl_Position=projectionMatrix*mvPosition;'); };
  material.customProgramCacheKey = () => 'cloverhollow-tuft'; return material;
}
function cardGeometry(cards) {
  const pos = [], nor = [], uv = [], corner = [], col = [], swy = [], idx = [];
  for (const {p, w, h, uv: [u0, v0, u1, v1], sway: give = .03, tint = 1} of cards) {
    const base = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push(p.x, p.y, p.z); nor.push(0, 1, 0); uv.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v); corner.push((u - .5) * w, (v - .5) * h); col.push(tint, tint, tint); swy.push(give * (.25 + v)); }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
  }
  const g = new T.BufferGeometry(); g.setIndex(idx);
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aCorner', corner, 2], ['color', col, 3], ['aSway', swy, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  return g;
}
let tuftMaterial = null;
export function grass(scene, {minX, maxX, minZ, maxZ, count = 2600, accept = () => true, colors = ['#ffffff', '#f4f0d2', '#e9f2cf'], seed = 3}) {
  tuftMaterial ??= tuftSway(new T.MeshLambertMaterial({map: tuftArt(), transparent: true, depthWrite: false, vertexColors: true, blending: T.CustomBlending, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor}));
  const r = random(seed), list = [], c = new T.Color();
  for (let tries = 0; tries < count && list.length < count / 7; tries++) {
    const cx = minX + r() * (maxX - minX), cz = minZ + r() * (maxZ - minZ);
    for (let k = 0; k < 2 + r() * 3; k++) { const x = cx + (r() - .5) * 1.3, z = cz + (r() - .5) * .9; if (!accept(x, z)) continue; const s = .2 + r() * .16, i = Math.floor(r() * 4); list.push({p: vec(x, s * .5, z), w: s * 1.05, h: s, uv: [i / 4, 0, (i + 1) / 4, 1], sway: .03, tint: .92 + .16 * r()}); }
  }
  list.sort((a, b) => a.p.z - b.p.z); const g = cardGeometry(list), col = g.attributes.color;
  for (let i = 0; i < col.count; i++) { c.set(colors[Math.floor(i / 4) % colors.length]).lerp(new T.Color('#ffffff'), .55); col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b); }
  g.computeBoundingSphere(); const mesh = new T.Mesh(g, tuftMaterial); mesh.renderOrder = 1; scene.add(mesh); return mesh;
}
