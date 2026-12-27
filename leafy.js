import * as T from 'three';
import {part, press} from './clay.js';
import {random} from './drawn.js';
import {leafSway} from './wind.js';

// Plants with real leaves: a dark sculpted body gives them weight, and folded
// leaves laid over it like shingles give the outline. No pictures on cards, so
// there are no cut-out edges to show.
const tau = Math.PI * 2;
export const UP = new T.Vector3(0, 1, 0), vec = (x, y, z) => new T.Vector3(x, y, z);
// Deep in the shade, shade, middle, sun, tip.
export const TONES = {
  green: ['#4f8c74', '#64a068', '#82b35c', '#a8c761', '#d6de84'],
  deep: ['#4f8a78', '#649a6e', '#82ae6a', '#a6c474', '#cfdb92'],
  pink: ['#cf95a9', '#e3a5b3', '#f5b7c0', '#fcd3d2', '#fff0ea'],
  pine: ['#3d7a6e', '#4f8f76', '#6aa67c', '#8dbd86', '#b9d79b'],
  snow: ['#4f8782', '#76a59f', '#cfe0e8', '#f1f5f8', '#ffffff'],
  autumn: ['#9a5a3c', '#c97942', '#e79d52', '#f4bf6c', '#fbe09a'],
};

// One folded leaf, stem at the origin, tip along +y, face toward +z.
const LEAF = [[0, 0], [.32, .16], [.47, .44], [.34, .78], [0, 1], [-.34, .78], [-.47, .44], [-.32, .16]], RIB = [[0, .22, .05], [0, .5, .1], [0, .78, .05]];
export const ROUND = [[0, 0], [.34, .16], [.5, .5], [.32, .84], [0, .93], [-.32, .84], [-.5, .5], [-.34, .16]];
export function builder() {
  const pos = [], nor = [], col = [], swy = [], idx = [], p = vec(), n = vec(), c = new T.Color();
  return {
    // at: stem; aim: where the tip points; face: where the leaf looks; soft: normal of the whole bush here.
    leaf(at, aim, face, long, wide, base, tip, {soft = face, sway = .02, shape = LEAF, cup = 1, light = false} = {}) {
      const y = aim.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = y.clone().cross(z), start = pos.length / 3;
      const push = (u, v, w, tone) => { p.copy(at).addScaledVector(x, u * wide).addScaledVector(y, v * long).addScaledVector(z, w * long); pos.push(p.x, p.y, p.z); n.copy(soft).addScaledVector(x, u * .9).normalize(); nor.push(n.x, n.y, n.z); c.copy(base).lerp(tip, tone); col.push(c.r, c.g, c.b); swy.push(sway * (.3 + v)); };
      if (light) { // half the triangles, for crowns seen from a few steps away
        push(0, 0, 0, .12); push(.45, .4, -.02, .42); push(0, 1, -.09, .87); push(-.45, .4, -.02, .42); push(.3, .78, -.05, .7); push(-.3, .78, -.05, .7); push(0, .5, .1, .15);
        const o = start; idx.push(o, o + 1, o + 6, o + 1, o + 4, o + 6, o + 4, o + 2, o + 6, o + 2, o + 5, o + 6, o + 5, o + 3, o + 6, o + 3, o, o + 6); return;
      }
      shape.forEach(([u, v]) => push(u, v, -.09 * cup * v * v, .12 + .75 * v)); RIB.forEach(([u, v, w]) => push(u, v, w * cup, -.12 + .55 * v));
      const [a, b, d] = [start + 8, start + 9, start + 10], o = i => start + i;
      idx.push(o(0), o(1), a, a, o(1), o(2), a, o(2), b, b, o(2), o(3), b, o(3), d, d, o(3), o(4), o(0), a, o(7), a, o(6), o(7), a, b, o(6), b, o(5), o(6), b, d, o(5), d, o(4), o(5));
    },
    done() { const g = new T.BufferGeometry(); g.setIndex(idx); for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aSway', swy, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(data, size)); return g; },
  };
}
export const toneOf = (tones, u, out) => { const k = T.MathUtils.clamp(u, 0, .999) * (tones.length - 1); return out.copy(tones[Math.floor(k)]).lerp(tones[Math.floor(k) + 1], k % 1); };

const reach = lobes => [Math.min(...lobes.map(l => l[1] - l[4])), Math.max(...lobes.map(l => l[1] + l[4]))];
// Painted light: from above and a little from the left, like the sun.
const lightAt = (y, nx, ny, low, high) => .44 * (y - low) / (high - low) + .34 * (.5 + .5 * ny) + .14 * (.5 - .5 * nx);
// lobes: [x, y, z, rx, ry, rz]. Leaves cover the outside only, never a lobe's inside.
export function clothe(make, lobes, kind, r, {size = .2, every = 1, floor = -.02, sway = .02, light: simple = false} = {}) {
  const tones = TONES[kind].map(c => new T.Color(c)), [low, high] = reach(lobes), a = new T.Color(), b = new T.Color();
  const middle = lobes.reduce((s, l) => s.add(vec(l[0], l[1], l[2])), vec()).divideScalar(lobes.length);
  for (const [lx, ly, lz, rx, ry, rz] of lobes) {
    const count = Math.round(every * 2.5 * (rx * ry + ry * rz + rx * rz) / 3 * 4 * Math.PI / (size * size * .8)), gold = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const h = 1 - 2 * (i + .5) / count, q = i * gold + r() * .5, w = Math.sqrt(1 - h * h), d = vec(Math.cos(q) * w, h, Math.sin(q) * w), p = vec(lx + d.x * rx * .96, ly + d.y * ry * .96, lz + d.z * rz * .96);
      if (p.y < floor || lobes.some(([ox, oy, oz, sx, sy, sz]) => ox !== lx | oy !== ly | oz !== lz && ((p.x - ox) / sx) ** 2 + ((p.y - oy) / sy) ** 2 + ((p.z - oz) / sz) ** 2 < .8)) continue;
      const out = vec(d.x / rx, d.y / ry, d.z / rz).normalize(), whole = p.clone().sub(middle).normalize(), soft = out.clone().multiplyScalar(.55).addScaledVector(whole, .45).normalize();
      // Tips hang outward and down, like shingles, with a few that never learned to.
      const fall = vec(0, -.55, 0).addScaledVector(out, .5 + r() * .45).add(vec(r() - .5, r() - .5, r() - .5).multiplyScalar(1.5)), face = out.clone().add(vec(0, .35, 0)).add(vec(r() - .5, r() - .5, r() - .5).multiplyScalar(.5));
      const light = lightAt(p.y, out.x, out.y, low, high) + (r() - .5) * .1, long = size * (r() < .25 ? .62 : .85 + r() * .4);
      toneOf(tones, light, a); toneOf(tones, light + .15, b); make.leaf(p.addScaledVector(out, size * .04), fall, face, long, long * .8, a, b, {soft, sway, light: simple});
    }
  }
}
// The body wears the shade of the leaves over it, so a gap reads as depth, not as a ball.
export function body(lobes, kind, cell) {
  const g = press(lobes.map(([x, y, z, a, b, c]) => part('ball', TONES[kind][1], [x, y, z], [a * .9, b * .9, c * .9])), {cell, blend: .05}), p = g.attributes.position, n = g.attributes.normal, rgb = new Float32Array(p.count * 3), tones = TONES[kind].map(c => new T.Color(c)), c = new T.Color(), [low, high] = reach(lobes);
  for (let i = 0; i < p.count; i++) { toneOf(tones, lightAt(p.getY(i), n.getX(i), n.getY(i), low, high) - .1, c); rgb.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(rgb, 3)); return g;
}
// Clay joined to leaves: it does not sway.
export const solid = g => { const o = new T.BufferGeometry(), p = g.attributes.position; o.setIndex(g.index ?? [...Array(p.count).keys()]); for (const n of ['position', 'normal', 'color']) o.setAttribute(n, g.attributes[n]); o.setAttribute('aSway', new T.BufferAttribute(new Float32Array(p.count), 1)); return o; };

let paint = null;
export const leafMaterial = () => paint ??= leafSway(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
export function plant(scene, g, x, y, z, s, yaw, crown = 0) {
  if (!g.attributes.aCrown) g.setAttribute('aCrown', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(crown), 1));
  const mesh = new T.Mesh(g, leafMaterial()); mesh.position.set(x, y, z); mesh.scale.setScalar(s); mesh.rotation.y = yaw; mesh.castShadow = true; // its own shade is painted in; a second one would only blacken it
  mesh.userData.live = true; scene.add(mesh); return mesh; }
const grown = new Map();
export const grow = (key, make) => { if (!grown.has(key)) grown.set(key, make()); return grown.get(key); };

// Flowers are made the same way: petals are leaves around a button.
const BLOOMS = [['#f48aa6', '#ffd9df'], ['#ffe07a', '#fff6cc'], ['#fff1d8', '#ffffff'], ['#93b0ea', '#d5e2ff'], ['#ff8d6e', '#ffd0b4'], ['#b594dc', '#e6d5fa']];
// `yaw` is how far the whole plant will be turned, so the flower can still look at the reader.
export function bloom(make, foot, lean, tall, size, kind, r, yaw = 0) {
  const n = Math.abs(Math.round(kind));
  const head = foot.clone().addScaledVector(lean, tall), [a, b] = BLOOMS[n % BLOOMS.length].map(c => new T.Color(c)), stalk = new T.Color('#5b8f5c'), light = new T.Color('#9dbb62'), side = lean.clone().cross(vec(0, 0, 1)).normalize(), front = side.clone().cross(lean).normalize();
  for (const w of [front, side]) make.leaf(foot, lean, w, tall, .05, stalk, light, {cup: 0, sway: .03});
  make.leaf(foot.clone().addScaledVector(lean, tall * .3), side.clone().add(lean), UP, size * .8, size * .5, stalk, light); make.leaf(foot.clone().addScaledVector(lean, tall * .42), side.clone().negate().add(lean), UP, size * .7, size * .45, stalk, light);
  const look = lean.clone().multiplyScalar(.6).add(vec(-Math.sin(yaw), .15, Math.cos(yaw))).normalize(), u = look.clone().cross(UP).normalize(), v = u.clone().cross(look), tulip = n % 3 === 1, petals = tulip ? 5 : 6, turn = r() * tau;
  for (let i = 0; i < petals; i++) { const q = turn + i / petals * tau, out = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)); if (tulip) make.leaf(head.clone().addScaledVector(out, size * .1), lean.clone().addScaledVector(out, .32), out, size * 1.05, size * .85, a, b, {shape: ROUND, sway: .035}); else make.leaf(head, out.clone().addScaledVector(look, .34), look, size * .72, size * .66, a, b, {shape: ROUND, sway: .035, cup: .6}); }
  if (!tulip) for (let i = 0; i < 6; i++) { const q = i / 6 * tau, out = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)); make.leaf(head.clone().addScaledVector(look, size * .1), out.addScaledVector(look, .35), look, size * .24, size * .3, new T.Color('#d9892f'), new T.Color('#ffd268'), {shape: ROUND, sway: .035, cup: 1.5}); }
}

