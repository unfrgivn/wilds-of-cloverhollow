import * as T from 'three';
import {fuseStatic} from './clay.js';
import {unmapPoint} from './campaign-math.js';
import {ovalRugArt} from './drawn.js';
import {paintedLand} from './land.js';
import {buildRoom, bush, flowerPatch, rock, themeFor, tree} from './scene-kit.js';
import {dress, gatherLamps} from '../wool/frame.js';
import {finishWool, underlay} from '../wool/fleece.js';
import {meadow} from '../wool/sets.js';

// Where a fight takes place: a clearing dressed like the area it broke out in.
// Everything tall stands behind the ring, so nothing hides the singer.
const CAVES = /cave|cavern|grotto|crystal|geode|nexus/;
const ROOMS = new Set(['arcade', 'east-hall', 'gym', 'music', 'art-room', 'school', 'classroom', 'school-basement', 'mill-loft', 'mill-gearhouse']);
const GRASSY = new Set(['plaza', 'park', 'lane', 'playground', 'field', 'crossing', 'hills', 'sanctuary', 'clubhouse']);
const tau = Math.PI * 2, box = (cx, cz, w, d) => ({cx, cz, w, d, minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2});
const random = seed => { let s = seed * 7919 + 17; return () => (s = s * 16807 % 2147483647) / 2147483647; };

function clearing(scene, areaId, x, z) {
  const theme = themeFor(areaId), [a, b, c] = theme.palette, snow = theme.snow === true, sandy = theme.floor === 'sand';
  const pts = Array.from({length: 28}, (_, i) => { const q = i / 28 * tau, r = 1 + .07 * Math.sin(q * 3 + 1); return {x: x + Math.cos(q) * 12 * r, z: z + Math.sin(q) * 10.5 * r}; });
  const sea = sandy ? [{x: x - 90, z: z - 13}, {x: x + 90, z: z - 13}, {x: x + 90, z: z - 90}, {x: x - 90, z: z - 90}] : null;
  paintedLand(scene, pts, box(x, z, 24, 21), {palette: [a, b, c, theme.wild ?? theme.baseColor], sea, snow, woods: snow ? 'snow' : 'green', tufts: !snow && !sandy});
  const r = random(areaId.length * 31 + 5);
  for (let i = 0; i < 15; i++) {
    const q = Math.PI * (1.02 + .96 * i / 14), out = 10.7 + r() * 1.6, px = x + Math.cos(q) * out * 1.12, pz = z + Math.sin(q) * out;
    if (!sandy) (i % 3 ? bush(scene, px, pz, .8 + r() * .5, i % 4 === 1) : tree(scene, px + Math.cos(q) * 2.4, pz - 2, 1.05 + r() * .45, i % 6 === 3 && !snow, q));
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
  // One quiet colour, so the red warning rings always read against it.
  const mat = ovalRugArt(8.6, 7.4, ['#5c8a93', '#5c8a93', '#648f98', '#5c8a93']); mat.position.x += x; mat.position.z += z + .6; scene.add(mat); underlay(scene, x, z);
}

/** Areas that share a name here are fought over on the same ground. */
export const groundOf = areaId => GRASSY.has(areaId) ? 'meadow' : areaId;

export function arenaStage(areaId, {x, z}) {
  if (GRASSY.has(areaId)) { // the hoop meadow, slid under the fight
    const set = meadow(), {scene} = set, {wool} = scene.userData, ground = new T.Group(); ground.position.set(x, 0, z); ground.add(...scene.children.filter(o => o !== wool.sun && o !== wool.sun.target && !o.userData.sky)); scene.add(ground);
    wool.lamps = wool.lamps.map(([lx, y, lz, reach]) => [lx + x, y, lz + z, reach]); return {scene, indoor: false, update: t => set.update(t), wake: (wx, wz, reach, t) => set.flowers.wake(wx - x, wz - z, reach, t), reset: () => set.flowers.reset()};
  }
  const indoor = ROOMS.has(areaId), dark = CAVES.test(areaId), scene = new T.Scene(); dress(scene, {indoor, dark});
  if (indoor) room(scene, areaId, x, z); else if (dark) cave(scene, x, z); else clearing(scene, areaId, x, z);
  fuseStatic(scene); finishWool(scene); gatherLamps(scene); const {flowers} = scene.userData;
  return {scene, indoor, update() {}, wake: (wx, wz, reach, t) => flowers?.wake(wx, wz, reach, t) ?? 0, reset: () => flowers?.reset()};
}
