import * as T from 'three';
import {actor} from './party.js';
import {workshop} from './village.js';
import {storyWorld} from './story-world.js';
import {bedroomWorld, kitchenWorld} from './house-world.js';
import {schoolWorld} from './school-world.js';
import {townIndoorWorld} from './town-indoor.js';
import {natureWorld} from './nature-world.js';
import {areaBounds, themeFor} from './scene-kit.js';
import {createCritterModel} from './critter-models.js';
import {mapPoint, unmapPoint} from './campaign-math.js';
import {paintedBush, paintedPalm, paintedTree} from './foliage.js';
import {updateWind} from './wind.js';
import {updateLand} from './land.js';
import {fuseStatic} from './clay.js';
import {paperLight} from './watercolor.js';

// The stage every campaign page shares: which areas have a hand-built scene,
// how authored pixels land on it, and the camera that follows the party.
export const SCHOOL_SCENES = new Set(['school', 'classroom', 'east-hall', 'gym', 'music', 'art-room']);
const TOWN_INDOORS = new Set(['arcade', 'clubhouse', 'cafe', 'market', 'parlor', 'milo-house', 'rosie-cottage', 'sue-cottage', 'jordan-cabin', 'lodge']);
const NATURE_SCENES = new Set(['park', 'lane', 'crossing', 'playground', 'field', 'hills', 'bay', 'pass', 'trail', 'woods', 'greenhouse', 'sanctuary']);
export const SUPPORTED = new Set(['bedroom', 'kitchen', 'plaza', ...SCHOOL_SCENES, ...TOWN_INDOORS, ...NATURE_SCENES]);
export const INDOOR = new Set(['bedroom', 'kitchen', 'greenhouse', 'mill-gearhouse', 'mill-loft', 'school-basement',
  ...SCHOOL_SCENES, ...TOWN_INDOORS]);
export const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const UP = new T.Vector3(0, 1, 0);
export const SKY_LOW = '#d9eeea';

// Wind in the leaves and waves on the shore share one clock, in seconds.
export function tickWorld(seconds) { updateWind(seconds); updateLand(seconds); }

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

// `build(target, kit, area)` draws an area that has no scene of its own.
export function buildStage(area, build) {
  const areaId = area.id;
  const indoor = INDOOR.has(areaId);
  const areaTheme = themeFor(areaId);
  const areaBox = areaBounds(area);
  const scene = new T.Scene();
  // Outdoors the land melts into the low band of the painted sky.
  const sky = indoor ? areaTheme.fog ?? '#f6e5c8' : SKY_LOW;
  scene.background = new T.Color(indoor ? '#fdfaf3' : sky); // indoors the room is painted on bare page
  scene.fog = indoor ? new T.Fog(sky, 26, 68) : new T.Fog(sky, 28, 105);
  const center = indoor ? {x: areaBox.cx, z: areaBox.cz} : {x: 0, z: 0};
  const plan = planFor(area);
  const room = new T.Group();
  if (indoor) {
    room.scale.set(plan.x, 1, plan.z);
    center.x *= plan.x; center.z *= plan.z;
    scene.add(room);
  }
  const sun = new T.DirectionalLight();
  sun.position.set(center.x - (indoor ? 8 : 24), indoor ? 20 : 42, center.z + (indoor ? 8 : 12));
  sun.target.position.set(center.x, 0, center.z);
  sun.castShadow = true;
  const bounds = indoor ? 20 : Math.max(24, Math.min(38, Math.max(areaBox.w, areaBox.d) * .58));
  Object.assign(sun.shadow.camera, {left: -bounds, right: bounds, top: bounds, bottom: -bounds, far: 120});
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3; sun.shadow.intensity = .82;
  sun.shadow.camera.updateProjectionMatrix();
  const hemi = new T.HemisphereLight();
  paperLight(sun, hemi, {indoor}); if (areaId === 'arcade') hemi.color.set('#cdbbff');
  scene.add(sun, sun.target, hemi);
  const kit = workshop(scene);
  const target = indoor ? room : scene;
  const place = build ? build(target, kit, area)
    : SCHOOL_SCENES.has(areaId) ? schoolWorld(target, kit, area, areaId)
    : TOWN_INDOORS.has(areaId) ? townIndoorWorld(target, kit, area, areaId)
    : NATURE_SCENES.has(areaId) ? natureWorld(target, kit, area, areaId)
    : areaId === 'plaza' ? storyWorld(target, kit, area)
    : areaId === 'bedroom' ? bedroomWorld(target, kit, area)
    : kitchenWorld(target, kit, area);
  kit.finish();
  fuseStatic(scene, t => place.update?.(t, {x: center.x, y: 0, z: center.z + 40}));
  const stage = {scene, place, sky, sun: sun.position, indoor, school: SCHOOL_SCENES.has(areaId),
    center: {x: areaBox.cx * plan.x, z: areaBox.cz * plan.z}};
  claim(stage);
  return stage;
}

// Foliage, boxes and plain colours come from caches every scene shares, so a
// closing stage may only free what it alone uses.
const owners = new WeakMap(), shared = new WeakSet();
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
  stage.scene.traverse(o => {
    for (const part of [o.geometry, o.material?.map]) {
      if (!part) continue;
      const owner = owners.get(part);
      if (owner === undefined) owners.set(part, stage);
      else if (owner !== stage) shared.add(part);
    }
  });
}
export function disposeStage(stage) {
  markCaches();
  const mine = part => part && owners.get(part) === stage && !shared.has(part) && !part.userData?.shared && part.type !== 'RoundedBoxGeometry';
  stage.scene.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    o.userData.land?.mesh.material.dispose();
    if (mine(o.geometry)) o.geometry.dispose();
    if (mine(o.material?.map)) o.material.map.dispose();
  });
}

export function fieldAnimal(species, scene, indoor) {
  const model = createCritterModel(species, scene);
  const root = model.root;
  // People keep their full height next to the party; the small animals sit
  // inside the compressed interior plans at the original reduced scale.
  if (model.kind !== 'person') root.scale.setScalar(indoor ? .68 : .85);
  root.traverse(part => { part.castShadow = false; });
  return {root, kind: model.kind, update(t, calm, dx, dz, dt) {
    model.draw(t, calm ? 1 : 0, {x: dx, z: dz, dt});
  }};
}

// The party camera. Outdoors it looks down on the page like the paintings do: a
// long lens, tilted so the ground becomes the picture. `yaw` orbits outdoors,
// `high` pulls back for the plan view.
const OUT = {near: {tilt: 28, far: 11}, high: {tilt: 56, far: 17}, talk: {tilt: 21, far: 8.6}, fov: 33}, INDOOR_FOV = 31;
export function createCameraRig() {
  const rig = {yaw: 0, high: false, reset, follow};
  let blend = 0, talkLift = 0;
  function reset() { rig.yaw = 0; rig.high = false; blend = talkLift = 0; }
  function lensTo(camera, fov) { if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }
  function follow(camera, stage, {x, z, y = 0, talking = false, dt}) {
    blend += (Number(rig.high) - blend) * (1 - Math.exp(-dt * 8));
    talkLift += (Number(talking) - talkLift) * (1 - Math.exp(-dt * 5));
    (stage.indoor ? inside : outside)(camera, stage, x, z, y);
  }
  function outside(camera, stage, x, z, y) {
    const mix = key => { const calm = OUT.near[key] + (OUT.talk[key] - OUT.near[key]) * talkLift; return calm + (OUT.high[key] - calm) * blend; };
    // Tall phone screens step back so the plaza still fits across.
    const tilt = mix('tilt') * Math.PI / 180, far = mix('far') * Math.max(1, Math.min(1.7, 1.25 / camera.aspect)), eye = 1 + y * .2;
    lensTo(camera, OUT.fov);
    stage.scene.userData.lens = far;
    camera.position.set(0, eye + far * Math.sin(tilt), far * Math.cos(tilt)).applyAxisAngle(UP, rig.yaw);
    camera.position.x += x; camera.position.z += z;
    camera.lookAt(x, eye, z);
  }
  // Interior close view keeps the party readable; C pulls back to the full
  // floor plan. Dialogue eases back slightly to leave room for the panel.
  function inside(camera, stage, x, z, y) {
    lensTo(camera, INDOOR_FOV);
    const talk = (1 - blend) * .45 * talkLift, pull = Math.min(1, camera.aspect * (stage.school ? .34 + .1 * blend : .5 + .16 * blend));
    const toward = (from, to, most) => from + Math.max(-most, Math.min(most, (to - from) * pull)), fx = toward(x, stage.center.x, 2.7 + 9 * blend), fz = toward(z, stage.center.z, 1.3 + 4 * blend) - .5;
    const back = 1.66 + .29 * blend; camera.position.set(0, 1.3 + back * (3.8 + 5.5 * blend + 2.6 * talk), back * (5.9 - blend + 1.2 * talk)).applyAxisAngle(UP, rig.yaw);
    camera.position.x += fx; camera.position.z += fz;
    camera.lookAt(fx, 1.28 + .4 * blend - .18 * talkLift + y * .2, fz);
  }
  return rig;
}

// A clear line from the camera to Fae. Scenery that comes between them opens a
// brushed window instead of hiding her; no pen line is drawn round its edge. It works per pixel, so it also cuts
// through merged and instanced scenery that could never fade piece by piece.
const sight = {seeInv: {value: new T.Matrix4()}, seeSize: {value: new T.Vector2(1, 1)}, seeCam: {value: new T.Vector3()},
  seeFae: {value: new T.Vector3()}, seeOpen: {value: 0}};
const SEE_HEAD = `uniform mat4 seeInv; uniform vec2 seeSize; uniform vec3 seeCam; uniform vec3 seeFae; uniform float seeOpen;
float seeHole() {
  vec4 at = seeInv * vec4(gl_FragCoord.xy / seeSize * 2. - 1., gl_FragCoord.z * 2. - 1., 1.);
  vec3 ray = seeFae - seeCam, from = at.xyz / at.w - seeCam;
  float along = dot(from, ray) / dot(ray, ray);
  if (along <= 0. || along > .93) return 0.;
  vec3 side = from - ray * along; float turn = atan(side.y, side.x);
  float off = length(side) / (.2 + .56 * along) * (1. + .05 * sin(turn * 5. + 1.) + .03 * sin(turn * 11.));
  return (1. - smoothstep(.62, 1.05, off)) * (1. - smoothstep(.86, .93, along));
}
`;
const seen = new WeakSet();
export function openSight(root) {
  root.traverse(o => {
    for (const m of [o.material].flat()) {
      if (!m || seen.has(m) || m.isShaderMaterial || !o.isMesh || m.defines?.MOVING !== undefined) continue; // people are never cut
      seen.add(m);
      const inner = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m)();
      m.onBeforeCompile = function (shader, renderer) {
        inner.call(this, shader, renderer);
        Object.assign(shader.uniforms, sight);
        shader.fragmentShader = SEE_HEAD + shader.fragmentShader.replace('void main() {', `void main() {
  float seeNow = seeOpen > 0. ? seeHole() * seeOpen : 0.; if (seeNow > .5) discard;`)
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (seeNow > .12) gl_FragColor.a = .1;');
      };
      m.customProgramCacheKey = () => `${key}|sight`;
      m.needsUpdate = true;
    }
  });
}
// Aim at her chest, so knee-high scenery stays whole. `open` from 0 to 1.
export function aimSight(camera, renderer, {x, y = 0, z}, open = 1) {
  camera.updateMatrixWorld();
  sight.seeInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  renderer.getDrawingBufferSize(sight.seeSize.value);
  sight.seeCam.value.setFromMatrixPosition(camera.matrixWorld);
  sight.seeFae.value.set(x, y + 1.05, z); sight.seeOpen.value = open;
}
