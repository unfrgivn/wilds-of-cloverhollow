import * as T from 'three';
import {Batch, ball, between, blend, dye, leaf, pick, reseed, rnd, yarn} from '../wool/knit.js';
import {felt} from '../wool/felt.js';
import {bush, tree} from '../wool/sets.js';

// Everything that grows is yarn, felt and pompoms. Each kind is made once and
// stood wherever it is wanted.
const LEAVES = {green: [0x5f8f4e, 0x86a552, 0x3f7250], deep: [0x4f8a5a, 0x6fa86a, 0x356a4a], pink: [0xe0808f, 0xf2a9a8, 0xb85a78], autumn: [0xe08a4a, 0xf0b050, 0xb85a3a], pine: [0x4f8a7a, 0x6fa88a, 0x2f6058], snow: [0xdfe9f2, 0xf6f9fb, 0x7fa3ad]};
const grown = new Map();
function grow(key, make) {
  if (!grown.has(key)) { const b = new Batch(), at = new T.Group(); reseed(17 + [...key].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % 9973); make(b); b.mesh(at); at.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; }); grown.set(key, at.children[0]); }
  return grown.get(key).clone();
}
function stand(scene, model, x, y, z, s, yaw) { model.position.set(x, y, z); model.scale.setScalar(s); model.rotation.y = yaw; scene.add(model); return model; }

// Tiers of knitted skirts on a twisted pole.
function conifer(b, kind) {
  const [mid, light, dark] = LEAVES[kind], tall = 4.9; b.add(yarn([[0, -.1, 0], [.03, tall * .5, 0]], .19, {ply: 4}), {color: 0x7a4630, kind: 'yarn', hair: 400});
  for (let t = 0; t < 5; t++) { const wide = (1.5 - t * .27), y = .75 + t * .82; b.add(yarnCone(wide, 1.25, 9 + t % 2), {color: (_, py) => blend(dark, t % 2 ? light : mid, Math.min(1, .25 + py)), kind: 'knit', uv: .55, at: [0, y, 0], turn: [0, t * .8, 0], sway: .01 + t * .006, hair: 230, len: .13, wide: .008}); if (kind === 'snow') b.add(ball(wide * .5, .13, wide * .5, 14), {color: 0xfbfdff, at: [0, y + .78, 0], hair: 500, len: .07}); }
  b.add(ball(.13), {color: kind === 'snow' ? 0xf4f8fb : 0xf4b81e, at: [0, .75 + 5 * .82 + .25, 0], hair: 1500, len: .07});
}
const yarnCone = (wide, tall, lobes) => new T.ConeGeometry(wide, tall, lobes * 4, 6, true).translate(0, tall / 2, 0);

// Feet at (x, z); s = 1 stands about 5 tall. Kinds: green pink autumn pine snow.
export function paintedTree(scene, x, z, s = 1, kind = 'green', yaw = 0) {
  const variant = Math.abs(Math.round(x * 13 + z * 7)) % 3;
  return stand(scene, grow(`tree${kind}${variant}`, b => { if (kind === 'pine' || kind === 'snow') conifer(b, kind); else tree(b, 0, 0, 4.9, LEAVES[kind] ?? LEAVES.green); }), x, 0, z, s, yaw || variant * 1.7);
}
export function paintedBush(scene, x, z, s = 1, kind = 'green', yaw = 0) {
  const [mid, light, dark] = LEAVES[kind === 'pine' ? 'deep' : kind] ?? LEAVES.green, variant = Math.abs(Math.round(x * 11 + z * 5)) % 3;
  return stand(scene, grow(`bush${kind}${variant}`, b => bush(b, 0, 0, .86, 0, [dark, variant ? light : mid])), x, 0, z, s, yaw);
}
// Far woods: soft round trees, light enough to stand in hundreds.
export function distantWoods(scene, spots, mix = 'green') {
  const kinds = mix === 'snow' ? ['snow', 'pine'] : mix === 'pine' ? ['pine', 'green'] : ['green', 'deep', 'pine', 'autumn', 'green'], o = new T.Object3D();
  kinds.forEach((kind, k) => {
    const mine = spots.filter((_, i) => i % kinds.length === k); if (!mine.length) return;
    const key = `far${kind}`; if (!grown.has(key)) { const b = new Batch(), [mid, light, dark] = LEAVES[kind]; b.add(ball(.22, 1.3, .22, 7), {color: 0x6a4034, at: [0, 1, 0]}); if (kind === 'pine' || kind === 'snow') for (let t = 0; t < 3; t++) b.add(yarnCone(1.5 - t * .4, 1.9, 3), {color: (_, y) => blend(dark, t % 2 ? light : mid, Math.min(1, y * .7)), at: [0, .9 + t * 1.25, 0]}); else for (const [x, y, z, r] of [[0, 3.6, 0, 1.4], [-1.1, 2.9, .2, 1.05], [1.1, 3, -.1, 1.05], [.2, 2.7, 1, .95]]) b.add(ball(r, r * .86, r, 11), {color: (_, py) => blend(dark, light, .5 + py / r * .45), at: [x, y, z]}); const g = b.geometry(); g.userData.shared = true; grown.set(key, g); }
    const mesh = new T.InstancedMesh(grown.get(key), felt(), mine.length); mine.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw; o.scale.setScalar(p.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.computeBoundingSphere(); mesh.userData.live = true; scene.add(mesh);
  });
}

// Flowers are collected while a scene is built and planted together at the end,
// so a hop can wake the ones still asleep.
function bed(scene) { let top = scene; while (top.parent) top = top.parent; return top.userData.beds ??= []; }
const spotIn = (scene, x, y, z) => { scene.updateWorldMatrix(true, false); return new T.Vector3(x, y, z).applyMatrix4(scene.matrixWorld); };
export function sprigs(scene, spots) { for (const {x, y, z, s, n} of spots) { const p = spotIn(scene, x, y, z); bed(scene).push({x: p.x, y: p.y, z: p.z, size: s * 2, open: n % 5 < 2}); } }
// Leaves and pompoms wound along a yarn, for arches and walls.
export function garland(scene, points, width, face, blooms = true) {
  const b = new Batch(), curve = new T.CatmullRomCurve3(points), long = curve.getLength(); reseed(Math.round(long * 97) + 5);
  b.add(yarn(points, .06, {ply: 3}), {color: 0x4f7a4c, kind: 'yarn', hair: 500});
  for (let i = 0, n = Math.round(long * 13); i < n; i++) { const p = curve.getPointAt((i + rnd()) / n), q = between(-.5, .5) * width, flower = blooms && i % 4 === 1; p.addScaledVector(face, between(0, .1)); p.y += q * .5; b.add(flower ? ball(between(.07, .12), undefined, undefined, 9) : leaf(.24, .09, {rows: 4, cols: 2}), {color: flower ? pick([0xe95c64, 0xfff1c9, 0xf8aa27, 0x9481bf, 0xff9770]) : pick([0x5d8c54, 0x73994e, 0x3f7250]), at: [p.x, p.y, p.z], turn: [between(-1.2, .4), rnd() * 6.28, 0], kind: flower ? 'felt' : 'petal', hair: flower ? 900 : 0, len: .06, sway: .01}); }
  return b.mesh(scene);
}
export function paintedPalm(scene, x, z, s = 1, seed = 0) {
  const variant = Math.abs(seed) % 3;
  return stand(scene, grow(`palm${variant}`, b => {
    const tall = 4.8 + variant * .3, bend = .8 + variant * .2; b.add(yarn([[0, -.1, 0], [bend * .12, tall * .35, 0], [bend * .45, tall * .7, 0], [bend, tall, 0]], .23, {ply: 4, taper: .3}), {color: (_, y) => blend(0x8a5a3a, 0xb98a5a, .5 + .5 * Math.sin(y * 9)), kind: 'yarn', hair: 350});
    for (let f = 0; f < 11; f++) { const a = f / 11 * Math.PI * 2 + rnd() * .3; b.add(leaf(between(2.1, 2.7), .34, {curl: -.42, cup: .5, rows: 10, cols: 4, blunt: .7}), {color: (_, __, z) => blend(0x3f7f5a, 0x9cbf62, Math.min(1, z / 2.4)), at: [bend, tall, 0], turn: [-.42 - rnd() * .3, a, 0], kind: 'knit', uv: .6, sway: .05, hair: 260, len: .08}); }
    for (const a of [0, 2.1, 4.2]) b.add(ball(.17), {color: 0x7a4a30, at: [bend + Math.cos(a) * .2, tall - .16, Math.sin(a) * .2], hair: 1200});
  }), x, 0, z, s, seed * 2.1);
}
export {LEAVES, dye};
