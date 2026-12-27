import * as T from 'three';
import {fuseStatic} from './clay.js';
import {unmapPoint} from './campaign-math.js';
import {flowerMound} from './foliage.js';
import {fountain} from './fountain.js';
import {paintedLand} from './land.js';
import {workshop} from './village.js';
import {buildRoom, bush, flowerPatch, rock, themeFor, tree} from './scene-kit.js';
import {bunting, lampPost, makeGround} from './story-world.js';
import {building} from './town.js';
import {paperLight} from './watercolor.js';

// Where a fight takes place: a clearing dressed like the area it broke out in.
// Everything tall stands behind the ring, so nothing hides the singer.
const SKY = '#d9eeea', CAVES = /cave|cavern|grotto|crystal|geode|nexus/;
const ROOMS = new Set(['arcade', 'east-hall', 'gym', 'music', 'art-room', 'school', 'classroom', 'school-basement', 'mill-loft', 'mill-gearhouse']);
const tau = Math.PI * 2;

function square(scene, kit, x, z, moving) {
  const pts = Array.from({length: 24}, (_, i) => ({x: x + Math.cos(i / 24 * tau) * 13, z: z + Math.sin(i / 24 * tau) * 11}));
  const land = paintedLand(scene, pts, box(x, z, 26, 22), {palette: ['#bfcb82', '#cbd68e', '#d9dfa0', '#9fb86f']});
  land.setPaths([{pts: [[x - 30, z + 1], [x + 30, z + 1]], width: 4.4}], {fill: '#eed3ae', light: '#f6e4c6', edge: '#c39b86', kind: 'cobble'});
  const circle = makeGround(); circle.position.x += x; circle.position.z += z; scene.add(circle);
  for (const [kind, dx, w] of [['market', -14.6, 6.6], ['cafe', -6.6, 6.8], ['parlor', 6.8, 6.8], ['arcade', 14.8, 6.8]]) { const shop = building(scene, kind, {x: x + dx, z: z - 14.4 - Math.abs(dx) * .06, w, d: 4.6}); moving.push(t => shop.update(t, {x, z: z + 40})); }
  const pool = new T.Group(), tools = workshop(pool); pool.position.set(x, 0, z - 12.6); scene.add(pool);
  const splash = fountain(pool, tools); tools.finish(); moving.push(t => splash(t));
  for (const s of [-1, 1]) {
    lampPost(scene, kit, x + s * 9.4, z - 7.2, 1.1); flowerMound(scene, x + s * 4.1, 0, z - 10.9, 0, 1.9, .8); bush(scene, x + s * 10.7, z - 9.6, 1.1, s > 0);
    tree(scene, x + s * 18.5, z - 10, 1.25, s > 0, s); tree(scene, x + s * 21, z - 3.5, 1.1, s < 0, s * 2);
    moving.push(bunting(scene, [x + s * 9.4, 3.3, z - 7.2], [x + s * 3.3, 3.6, z - 12], .5, 11));
  }
}

function clearing(scene, areaId, x, z) {
  const theme = themeFor(areaId), [a, b, c] = theme.palette, snow = theme.snow === true, sandy = theme.floor === 'sand';
  const pts = Array.from({length: 28}, (_, i) => { const q = i / 28 * tau, r = 1 + .07 * Math.sin(q * 3 + 1); return {x: x + Math.cos(q) * 12 * r, z: z + Math.sin(q) * 10.5 * r}; });
  const sea = sandy ? [{x: x - 90, z: z - 13}, {x: x + 90, z: z - 13}, {x: x + 90, z: z - 90}, {x: x - 90, z: z - 90}] : null;
  const land = paintedLand(scene, pts, box(x, z, 24, 21), {palette: [a, b, c, theme.wild ?? theme.baseColor], sea, snow, woods: snow ? 'snow' : 'green', tufts: !snow && !sandy});
  if (!snow && !sandy) land.setPaths([{pts: [[x - 1.2, z + .4], [x + 1.4, z]], width: 11}, {pts: [[x + 3, z - 2], [x + 9, z - 9], [x + 10, z - 22]], width: 2.6}, {pts: [[x - 3, z + 3], [x - 9, z + 11], [x - 12, z + 24]], width: 2.8}], {fill: '#ecd9a6', light: '#f4e8c2', edge: '#c9b27c'});
  const r = random(areaId.length * 31 + 5);
  for (let i = 0; i < 15; i++) {
    const q = Math.PI * (1.02 + .96 * i / 14), out = 10.7 + r() * 1.6, px = x + Math.cos(q) * out * 1.12, pz = z + Math.sin(q) * out;
    if (!sandy) (i % 3 ? bush(scene, px, pz, .8 + r() * .5, i % 4 === 1) : tree(scene, px * 1 + Math.cos(q) * 2.4, pz - 2, 1.05 + r() * .45, i % 6 === 3 && !snow, q));
    if (i % 2) rock(scene, x + Math.cos(q) * 9.9, z + Math.sin(q) * 9.7, .45 + r() * .4);
    if (!snow && !sandy) flowerPatch(scene, x + Math.cos(q) * 9.6, z + Math.sin(q) * 9.5, .7, 7, i + 3);
  }
}

function cave(scene, x, z) {
  paintedLand(scene, [{x: x - 13, z: z - 11}, {x: x + 13, z: z - 11}, {x: x + 13, z: z + 11}, {x: x - 13, z: z + 11}], box(x, z, 26, 22), {palette: ['#8f8bb0', '#827ea6', '#a29cc0', '#5d5984'], woods: null, tufts: false});
  const r = random(9); for (let i = 0; i < 26; i++) { const q = Math.PI * (1 + i / 25), out = 11 + r() * 3; rock(scene, x + Math.cos(q) * out, z + Math.sin(q) * out, 1.4 + r() * 1.9, [0x7d78a4, 0x6a6693, 0x938dba][i % 3]); }
}

function room(scene, areaId, x, z) {
  const corner = (dx, dz) => { const p = unmapPoint(x + dx, z + dz); return [p.x, p.y]; };
  buildRoom(scene, {id: areaId, walkable: [corner(-12, -9.8), corner(12, -9.8), corner(12, 10), corner(-12, 10)], blockers: [], triggers: [], props: [], npcs: []});
}

const box = (cx, cz, w, d) => ({cx, cz, w, d, minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2});
const random = seed => { let s = seed * 7919 + 17; return () => (s = s * 16807 % 2147483647) / 2147483647; };

export function arenaStage(areaId, {x, z}) {
  const indoor = ROOMS.has(areaId), dark = CAVES.test(areaId), scene = new T.Scene(), kit = workshop(scene), moving = [];
  scene.background = new T.Color(indoor ? '#fdfaf3' : dark ? '#4a4670' : SKY);
  scene.fog = indoor ? new T.Fog('#f6e5c8', 26, 68) : new T.Fog(dark ? '#4a4670' : SKY, dark ? 16 : 28, dark ? 40 : 105);
  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight();
  sun.position.set(x - (indoor ? 8 : 24), indoor ? 20 : 42, z + (indoor ? 8 : 14)); sun.target.position.set(x, 0, z); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -22, right: 22, top: 22, bottom: -22, far: 120}); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 3; sun.shadow.intensity = .82;
  paperLight(sun, hemi, {indoor}); scene.add(sun, sun.target, hemi);
  if (indoor) room(scene, areaId, x, z); else if (dark) cave(scene, x, z); else if (areaId === 'plaza') square(scene, kit, x, z, moving); else clearing(scene, areaId, x, z);
  kit.finish();
  const update = t => { for (const move of moving) move(t); };
  fuseStatic(scene, update);
  return {scene, indoor, update};
}
