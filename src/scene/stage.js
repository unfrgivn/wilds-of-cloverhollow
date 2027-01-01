import * as T from 'three';
import {workshop} from './village.js';
import {schoolWorld} from './school-world.js';
import {townIndoorWorld} from './town-indoor.js';
import {natureWorld} from './nature-world.js';
import {areaBounds, placeNpcs} from './scene-kit.js';
import {mapPoint, unmapPoint} from './campaign-math.js';
import {paintedBush, paintedPalm, paintedTree} from './foliage.js';
import {fuseStatic} from './clay.js';
import {dress, gatherLamps} from '../wool/frame.js';
import {finishWool, underlay} from '../wool/fleece.js';
import {findView} from '../wool/sight.js';
import {collectMarks} from './marks.js';
import {placeFinds} from '../wool/finds.js';
import {dressGaps} from '../wool/gaps.js';
import {doorsOf} from '../wool/leaf.js';
import {dressCreek} from '../wool/creek.js';
import {dressExits, exitWays, trailsAcross} from '../wool/exits.js';
import {ROOMS} from '../wool/exit-plan.js';
import {bedroom, kitchen, lie, plaza} from '../wool/sets.js';

// The stage every campaign page shares: which areas have a hand-built scene,
// how authored pixels land on it, and the camera that follows the party.
export const SCHOOL_SCENES = new Set(['school', 'classroom', 'east-hall', 'gym', 'music', 'art-room']);
const TOWN_INDOORS = new Set(['arcade', 'clubhouse', 'cafe', 'market', 'parlor', 'milo-house', 'rosie-cottage', 'sue-cottage', 'jordan-cabin', 'lodge']);
const NATURE_SCENES = new Set(['park', 'lane', 'crossing', 'playground', 'field', 'hills', 'bay', 'pass', 'trail', 'woods', 'greenhouse', 'sanctuary']);
export const SUPPORTED = new Set(['bedroom', 'kitchen', 'plaza', ...SCHOOL_SCENES, ...TOWN_INDOORS, ...NATURE_SCENES]);
export const INDOOR = ROOMS;
export const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const UP = new T.Vector3(0, 1, 0);

// Fit authored interior plans to the same stage footprint without shrinking
// the party or vertical dimensions. Movement, camera tracking and room
// geometry share this projection, so collision and visible objects stay aligned.
const INDOOR_PLAN = {w: 19, d: 9.5, bedroom: .716};
export function planFor(area) {
  if (!INDOOR.has(area.id)) return {x: 1, z: 1};
  if (SCHOOL_SCENES.has(area.id)) return {x: .74, z: .74};
  // One scale both ways: squeezing width and depth by different amounts would
  // skew whatever stands at an angle, and turn round tables oval.
  // The page is about 19 wide, so a room may only outgrow it by a little.
  if (area.id === 'bedroom') return {x: INDOOR_PLAN.bedroom, z: INDOOR_PLAN.bedroom};
  const box = areaBounds(area), x = Math.min(1, INDOOR_PLAN.w / box.w), z = Math.min(1, INDOOR_PLAN.d / box.d), even = Math.min(Math.sqrt(x * z), 1.08 * Math.min(x, z));
  return {x: even, z: even};
}
export function stagePoint(area, px, py) {
  const p = mapPoint(px, py), plan = planFor(area);
  p.x *= plan.x; p.z *= plan.z;
  return p;
}
export function areaPoint(area, x, z) {
  const plan = planFor(area);
  return unmapPoint(x / plan.x, z / plan.z);
}

// Areas sewn piece by piece. Everything else is felted from its older model.
const KNITTED = {bedroom, kitchen, plaza};
function knit(area) {
  const set = KNITTED[area.id](), {scene} = set, plan = planFor(area), cast = new T.Group(); cast.scale.set(plan.x, 1, plan.z); scene.add(cast);
  const people = placeNpcs(cast, area); return {scene, place: {...people, update(t, fae) { set.update(t); people.update(t, fae); }}};
}
// `build(target, kit, area)` draws an area that has no scene of its own.
function felted(area, build) {
  const areaId = area.id, indoor = INDOOR.has(areaId), box = areaBounds(area), scene = new T.Scene(), plan = planFor(area), room = new T.Group();
  dress(scene, {indoor}); if (indoor) { room.scale.set(plan.x, 1, plan.z); scene.add(room); }
  const kit = workshop(scene), target = indoor ? room : scene;
  const place = build ? build(target, kit, area)
    : SCHOOL_SCENES.has(areaId) ? schoolWorld(target, kit, area, areaId)
    : TOWN_INDOORS.has(areaId) ? townIndoorWorld(target, kit, area, areaId)
    : natureWorld(target, kit, area, areaId);
  const marks = collectMarks(scene); kit.finish(); fuseStatic(scene, t => place.update?.(t, {x: box.cx * plan.x, y: 0, z: box.cz * plan.z + 40}));
  if (indoor) underlay(scene, box.cx * plan.x, box.cz * plan.z);
  if (scene.userData.deck !== true) { const ways = exitWays(area, stagePoint); scene.traverse(o => o.userData.land?.addWays(ways, () => trailsAcross(area, stagePoint))); }
  finishWool(scene); return {scene, place, marks};
}
// `nameOf` gives the signs their destinations.
export function buildStage(area, build, nameOf = id => id) {
  const {scene, place, marks = collectMarks(scene)} = KNITTED[area.id] ? knit(area) : felted(area, build), plan = planFor(area), box = areaBounds(area);
  const loose = placeFinds(scene, area, stagePoint, marks);
  const turning = area.id === 'field' ? dressCreek(scene, area, stagePoint, marks) : [];
  if (!KNITTED[area.id]) turning.push(...dressGaps(scene, area, stagePoint, marks));
  scene.traverse(o => { if (o.userData.waits) turning.push(o.userData.waits); });
  dressExits(scene, area, stagePoint, nameOf, marks);
  for (const [id, spot] of collectMarks(scene)) if (id.startsWith('exit:')) marks.set(id, spot);
  gatherLamps(scene);
  const stage = {scene, place, marks, loose, turning, doors: doorsOf(scene, area, stagePoint), indoor: INDOOR.has(area.id), school: SCHOOL_SCENES.has(area.id), box: {left: box.minX * plan.x, right: box.maxX * plan.x, back: box.minZ * plan.z, front: box.maxZ * plan.z}, floor: area.id === 'plaza' ? lie : scene.userData.land?.height};
  claim(stage); return stage;
}

// Foliage, boxes and plain colours come from caches every scene shares, so a
// closing stage may only free what it alone uses.
// An owner is a number, not the stage: a shared part lives for ever, and would keep
// its first stage, and everything in it, alive for just as long.
const owners = new WeakMap(), marks = new WeakMap(), shared = new WeakSet();
let claims = 0;
let cachesMarked = false;
function markCaches() {
  if (cachesMarked) return;
  cachesMarked = true;
  const shelf = new T.Scene();
  for (let i = 0; i < 4; i++) for (const kind of ['green', 'pink', 'autumn', 'pine', 'snow']) paintedTree(shelf, i, 0, 1, kind);
  for (let i = 0; i < 3; i++) { paintedPalm(shelf, 0, 0, 1, i); for (const kind of ['green', 'pink']) paintedBush(shelf, i, 0, 1, kind); }
  shelf.traverse(o => { if (o.geometry) shared.add(o.geometry); });
}
function claim(stage) {
  const mark = ++claims; marks.set(stage, mark);
  stage.scene.traverse(o => {
    for (const part of [o.geometry, o.material?.map]) {
      if (!part) continue;
      const owner = owners.get(part);
      if (owner === undefined) owners.set(part, mark);
      else if (owner !== mark) shared.add(part);
    }
  });
}
export function disposeStage(stage) {
  markCaches();
  const mark = marks.get(stage);
  // Actors, puzzles and props join after the stage is claimed, and nobody else owns
  // them. Left alone they stay in the renderer for good, and the phone runs out.
  const mine = part => part && (owners.get(part) ?? mark) === mark && !shared.has(part) && !part.userData?.shared && part.type !== 'RoundedBoxGeometry';
  stage.scene.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (mine(o.geometry)) o.geometry.dispose();
    if (mine(o.material?.map)) o.material.map.dispose();
  });
}

// The party camera hangs low behind Fae, near enough to count her stitches.
// Nothing between them is ever hidden or cut away: when somebody stands in front
// of her the lens rises and looks over their head. `yaw` orbits outdoors, and
// `zoom` runs from CLOSEST through 0, the usual view, to 1, the high plan view.
const CLOSEST = -.6, EASE = 4, PINCH_EASE = 16;
const VIEW = {out: {fov: 38, near: [.25, 8.8], high: [.72, 17]}, room: {fov: 40, near: [.29, 7.5], high: [.66, 12.5]}, school: {fov: 40, near: [.32, 8.3], high: [.68, 14.5]}};
// Somebody facing us keeps their face to us: turn only until the heads are SHOULDER metres apart.
const SHOULDER = .92;
// In a room the lens may only swing until a side wall would come between, or fill the frame.
const OFF_WALL = 1.9;
function withinWalls(turn, aim, {left, right, front}, flat) {
  const deep = Math.max(.5, Math.min(front - aim.z, flat));
  return Math.max(-Math.atan(Math.max(0, aim.x - left - OFF_WALL) / deep), Math.min(Math.atan(Math.max(0, right - OFF_WALL - aim.x) / deep), turn));
}
function chatTurn(across, deep) {
  if (deep > 0) return Math.abs(across) < .8 ? 1.02 : .3;
  const gap = Math.hypot(across, deep) || 1, needed = Math.asin(Math.min(1, SHOULDER / gap)) - Math.atan2(Math.abs(across), -deep);
  return Math.max(.3, Math.min(1.02, needed / .7));
}
export function createCameraRig() {
  const rig = {yaw: 0, zoom: 0, reset, pinch, follow}, aim = new T.Vector3(), want = new T.Vector3(); let pitch = 0, far = 0, tip = 0, side = 0, over = 0, seen = null, way = null, grip = EASE;
  const viewOf = stage => VIEW[stage?.indoor ? stage.school ? 'school' : 'room' : 'out'];
  // The distance follows the fingers' ratio; `grip` keeps it close under them, then relaxes.
  function pinch(ratio) { const {near, high} = viewOf(seen); rig.zoom = Math.max(CLOSEST, Math.min(1, rig.zoom - Math.log(ratio) / Math.log(high[1] / near[1]))); grip = PINCH_EASE; }
  function reset() { rig.yaw = 0; rig.zoom = 0; tip = 0; grip = EASE; side = over = 0; seen = way = null; }
  function follow(camera, stage, {x, z, y = 0, talking = false, crowd = null, up = false, rise = 0, dt}) {
    const view = viewOf(stage), fresh = seen !== stage, ease = rate => fresh ? 1 : 1 - Math.exp(-rate * dt), {near, high} = view, tilt = near[0] + (high[0] - near[0]) * Math.max(0, rig.zoom), reach = near[1] * (high[1] / near[1]) ** rig.zoom; seen = stage; grip += (EASE - grip) * ease(1.5);
    const dx = crowd ? crowd.x - x : 0, dz = crowd ? crowd.z - z : 0, gap = Math.hypot(dx, dz), deep = dx * Math.sin(rig.yaw) + dz * Math.cos(rig.yaw), across = dx * Math.cos(rig.yaw) - dz * Math.sin(rig.yaw), pair = talking && !up && gap > .1 && gap < 2.6;
    const wide = Math.max(1, Math.min(1.75, 1.3 / camera.aspect)), {box} = stage, pad = 3.4 * Math.min(1, camera.aspect), hold = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));
    want.set(pair ? x + dx / 2 : x, (stage.indoor ? 1.4 : 1.55) - (talking ? .45 : 0) + y * .25 + tip * 3.3 + rise, pair ? z + dz / 2 : z); if (stage.indoor) { want.x = hold(want.x, box.left + pad, box.right - pad); want.z = hold(want.z, box.back + 2.3, box.front - 2.2); }
    tip += (Number(up) - tip) * ease(2); way = stage.solid && !pair && !up ? findView(stage.solid, {x, z}, want, rig.yaw, tilt, reach * wide, way) : null;
    // In conversation, step to the side that slides the two heads apart, never together.
    let swing = pair ? chatTurn(across, deep) * (across * deep > 0 ? -1 : 1) * (stage.indoor ? .7 : 1) : way?.turn ?? 0;
    if (pair && stage.indoor) {
      // With a wall on that side, whichever way leaves the two heads farther apart.
      const apart = t => Math.abs(across * Math.cos(t) - deep * Math.sin(t)), flat = reach * wide * .84, [one, other] = [swing, -swing].map(t => withinWalls(t, want, box, flat));
      swing = one === swing || apart(one) >= apart(other) ? one : other;
    }
    side += (swing - side) * ease(pair ? 3.5 : 2.6);
    over += (Number(!pair && deep > .1 && deep < 3.2 && Math.abs(across) < .75) - over) * ease(4);
    if (fresh) aim.copy(want); else aim.lerp(want, ease(5.5)); pitch += ((way?.tilt ?? tilt) - pitch) * ease(grip); far += (reach * wide * (talking ? .84 : 1) * (way?.near ?? 1) * (1 + .95 * tip) - far) * ease(grip);
    if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    const lean = Math.min(1.25, pitch + over * .42) * (1 - .8 * tip), turn = rig.yaw + side, flat = far * Math.cos(lean); camera.position.set(aim.x + Math.sin(turn) * flat, aim.y + far * Math.sin(lean), aim.z + Math.cos(turn) * flat);
    if (stage.floor) camera.position.y = Math.max(camera.position.y, stage.floor(camera.position.x, camera.position.z) + .6); camera.lookAt(aim); return far;
  }
  return rig;
}
