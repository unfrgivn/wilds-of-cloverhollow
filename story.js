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
import {createArena} from './story-arena.js';
import {awardArenaVictory} from './story-core.js';
import {cloneState, crittersIn, loadStory, moveFrame, npcsIn, snapshot, stepStory} from './story-core.js';
import {FIXED_STEP, arrowAngle, mapPoint, moveInput} from './campaign-math.js';

const $ = id => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el && el.textContent !== value) el.textContent = value; };
const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const SCHOOL_SCENES = new Set(['school', 'classroom', 'east-hall', 'gym', 'music', 'art-room']);
const TOWN_INDOORS = new Set(['arcade', 'clubhouse', 'cafe', 'market', 'parlor', 'milo-house', 'rosie-cottage', 'sue-cottage', 'jordan-cabin', 'lodge']);
const NATURE_SCENES = new Set(['park', 'lane', 'crossing', 'playground', 'field', 'hills', 'bay', 'pass', 'trail', 'woods', 'greenhouse', 'sanctuary']);
const INDOOR = new Set(['bedroom', 'kitchen', 'greenhouse', ...SCHOOL_SCENES, ...TOWN_INDOORS]);
const SUPPORTED = new Set(['bedroom', 'kitchen', 'plaza', ...SCHOOL_SCENES, ...TOWN_INDOORS, ...NATURE_SCENES]);
const AREA_TITLES = {bedroom: "Fae's bedroom", kitchen: 'Kitchen', plaza: 'Town Plaza'};
const NO_DRAW = new URLSearchParams(location.search).has('no-render');
const axis = new T.Vector3(0, 1, 0);

const renderer = new T.WebGLRenderer({antialias: true});
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const camera = new T.PerspectiveCamera(49, 1, 0.2, 120);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

let world, checkpoint, checkpointId, state;
let stages = new Map(), stage = null, activeArea = null;
let yaw = 0, high = false, blend = 0, talkLift = 0, lastTime = 0, accumulator = 0;
let jumpY = 0, jumpV = 0, grounded = true, camLift = 0;
let dialogueKey = '', choicesKey = '', cardKey = '', battleChoice = null;
let arena, fighting=false, primary=false, special=false;
let choices = [];
import {mountPad} from './touch-3d.js';
const keys = new Set();
const pad = mountPad(pressKey, code => keys.delete(code));
let confirmQueued = false;

// Fit authored interior plans to the same stage footprint without shrinking
// the party or vertical dimensions. Movement, camera tracking and room
// geometry share this projection, so collision and visible objects stay aligned.
const INDOOR_PLAN = {w: 11.4, d: 6.4, bedroom: {x: .65, z: .79}};
function planFor(areaId) {
  if (!INDOOR.has(areaId)) return {x: 1, z: 1};
  if (areaId === 'bedroom') return INDOOR_PLAN.bedroom;
  if (SCHOOL_SCENES.has(areaId)) return {x: .56, z: .56};
  const box = areaBounds(world.areas[areaId]);
  return {x: Math.min(1, INDOOR_PLAN.w / box.w), z: Math.min(1, INDOOR_PLAN.d / box.d)};
}
function stagePoint(px, py, areaId = state.area) {
  const p = mapPoint(px, py), plan = planFor(areaId);
  p.x *= plan.x; p.z *= plan.z;
  return p;
}


function collectOccluders(scene, indoor) {
  if (indoor) return [];
  scene.updateMatrixWorld(true);
  const out = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    let p = o, visible = true;
    while (p) { if (!p.visible) { visible = false; break; } p = p.parent; }
    if (!visible) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some(m => !m || (m.transparent && (m.opacity ?? 1) < .5))) return;
    const geo = o.geometry; if (!geo) return;
    geo.computeBoundingBox(); if (!geo.boundingBox) return;
    const box = new T.Box3();
    if (o.isInstancedMesh) {
      if (!o.userData.cameraOccluder) return;
      const m = new T.Matrix4();
      for (let i = 0; i < Math.min(o.count, 32); i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
        box.union(new T.Box3().copy(geo.boundingBox).applyMatrix4(m));
      }
    } else {
      const wb = new T.Box3().copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
      const sx = wb.max.x - wb.min.x, sz = wb.max.z - wb.min.z;
      const auto = wb.min.y < 1.6 && wb.max.y > 2.25 && Math.min(sx, sz) < 2.2 && Math.max(sx, sz) < 4.6;
      if (!o.userData.cameraOccluder && !auto) return;
      box.copy(wb);
    }
    const sx = box.max.x - box.min.x, sy = box.max.y - box.min.y, sz = box.max.z - box.min.z;
    if (box.isEmpty() || sy < .9 || sx > 9 || sz > 9 || box.max.y < 1.9) return;
    if (out.length < 160) out.push(box);
  });
  return out;
}
function segmentBlocked(from, to, boxes) {
  const dir = to.clone().sub(from), len = dir.length();
  if (len < 1e-4) return false;
  dir.divideScalar(len);
  const inv = {x: 1 / dir.x, y: 1 / dir.y, z: 1 / dir.z};
  for (const b of boxes) {
    if (b.containsPoint(from)) continue;
    let tmin = 0, tmax = len - .35, miss = false;
    for (const axis of ['x', 'y', 'z']) {
      let t1 = (b.min[axis] - from[axis]) * inv[axis];
      let t2 = (b.max[axis] - from[axis]) * inv[axis];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) { miss = true; break; }
    }
    if (!miss && tmax > .25 && tmin < len - .35) return true;
  }
  return false;
}

function buildStage(areaId) {
  const area = world.areas[areaId];
  if (area === undefined) throw new Error(`Unknown real area: ${areaId}`);
  const indoor = INDOOR.has(areaId);
  const areaTheme = themeFor(areaId);
  const areaBox = areaBounds(area);
  const scene = new T.Scene();
  const sky = areaId === 'plaza' ? '#b5e7f7' : areaTheme.fog ?? '#f6e5c8';
  scene.background = new T.Color(sky);
  scene.fog = indoor ? new T.Fog(sky, 26, 68) : new T.Fog(sky, 26, 80);
  const center = indoor ? {x: areaBox.cx, z: areaBox.cz} : {x: 0, z: 0};
  const plan = planFor(areaId);
  const room = new T.Group();
  if (indoor) {
    room.scale.set(plan.x, 1, plan.z);
    center.x *= plan.x; center.z *= plan.z;
    scene.add(room);
  }
  const sun = new T.DirectionalLight('#fff1cd', indoor ? 1.55 : 2.0);
  sun.position.set(center.x - (indoor ? 8 : 24), indoor ? 20 : 42, center.z + (indoor ? 8 : 12));
  sun.target.position.set(center.x, 0, center.z);
  sun.castShadow = true;
  const bounds = indoor ? 16 : Math.max(24, Math.min(38, Math.max(areaBox.w, areaBox.d) * .58));
  Object.assign(sun.shadow.camera, {left: -bounds, right: bounds, top: bounds, bottom: -bounds, far: 120});
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  sun.shadow.camera.updateProjectionMatrix();
  const hemi = new T.HemisphereLight(areaId === 'arcade' ? '#cdbbff' : '#fff7fe', indoor ? '#dcb891' : '#ffd6db', indoor ? 1.9 : 1.72);
  scene.add(sun, sun.target, hemi);
  const kit = workshop(scene);
  const target = indoor ? room : scene;
  const place = SCHOOL_SCENES.has(areaId) ? schoolWorld(target, kit, area, areaId)
    : TOWN_INDOORS.has(areaId) ? townIndoorWorld(target, kit, area, areaId)
    : NATURE_SCENES.has(areaId) ? natureWorld(target, kit, area, areaId)
    : areaId === 'plaza' ? storyWorld(target, kit, area)
    : areaId === 'bedroom' ? bedroomWorld(target, kit, area)
    : kitchenWorld(target, kit, area);
  kit.finish();
  const occluders = collectOccluders(scene, indoor);
  return {scene, place, fae: actor(scene, 'fae'), cat: actor(scene, 'maddie'), animals: new Map(), occluders,
    center: {x: areaBox.cx * plan.x, z: areaBox.cz * plan.z}};
}

function activateStage() {
  if (!stages.has(state.area)) stages.set(state.area, buildStage(state.area));
  stage = stages.get(state.area);
  activeArea = state.area;
  const mapped = stagePoint(state.player.x, state.player.y);
  stage.fae.pos.set(mapped.x, 0, mapped.z);
  stage.cat.pos.set(mapped.x - 0.8, 0, mapped.z + 0.25);
  stage.fae.reset(); stage.cat.reset();
  renderer.shadowMap.needsUpdate = true;
}

function reset() {
  state = cloneState(checkpoint);
  yaw = 0; high = false; blend = 0; talkLift = 0; accumulator = 0;
  jumpY = 0; jumpV = 0; grounded = true; camLift = 0; confirmQueued = false; keys.clear(); battleChoice = null;
  dialogueKey = choicesKey = cardKey = '';
  fighting=primary=special=false;
  activeArea = null;
}

function frameKeys() {
  const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  const {x, y} = pad.stickMove();
  return {dx: dx || x, dy: dy || y};
}

window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (!event.repeat) pressKey(event.code);
});
function pressKey(code) {
  keys.add(code);
  if (code === 'KeyC') high = !high;
  if (code === 'KeyR') reset();
  if (code === 'KeyH') document.body.classList.toggle('hide');
  if (code === 'KeyF') confirmQueued = true;
  if (state?.battle && code === 'KeyJ') primary=true;
  if (state?.battle && code === 'KeyK') special=true;
  if (code === 'Space' && grounded && !state?.dialogue && !state?.transition && SUPPORTED.has(state?.area)) {
    jumpV = 6.2; grounded = false;
  }
}
$('dialogue').onclick = event => {
  const choice = event.target.closest('#choices li');
  if (choice) battleChoice = choices.indexOf(choice);
  else confirmQueued = true;
};
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); primary=special=confirmQueued=false; });

// The shipped core advances exactly once per 60 Hz step. Input intents are
// camera-relative on the way in; collision and story rules stay in src/core.
function simulate(dt) {
  if ((!SUPPORTED.has(state.area) && state.transition === null)) return;
  accumulator = Math.min(accumulator + dt, 0.12);
  let steps = 0;
  while (accumulator + 1e-9 >= FIXED_STEP && steps < 7) {
    const {dx, dy} = frameKeys();
    const arriving = state.transition !== null || !SUPPORTED.has(state.area);
    const talking = state.dialogue !== null;
    if (state.battle) {
      if (!fighting) {
        arena ??= createArena();
        arena.start(world.critters[state.battle.critterId]);
        fighting=true;
      }
      const outcome=arena.tick(dx,dy,jumpY,primary || keys.has('KeyJ'),special || keys.has('KeyK'));
      primary=special=confirmQueued=false;
      if (outcome==='victory') {
        state=awardArenaVictory(world,state);
        fighting=false; grounded=true; jumpY=jumpV=0;
        renderer.shadowMap.needsUpdate=true;
      }
      accumulator-=FIXED_STEP; steps++;
      continue;
    }
    let frame;
    if (talking && battleChoice !== null) {
      frame = moveFrame({x: 0, y: 0}, false, battleChoice);
      battleChoice = null;
    } else {
      const move = arriving ? {x: 0, y: 0} : talking ? {x: 0, y: dy} : moveInput(dx, dy, yaw);
      const confirm = arriving ? false : confirmQueued;
      confirmQueued = false;
      frame = moveFrame(move, confirm);
    }
    state = stepStory(world, state, frame).state;
    if (state.battle) {
      arena ??= createArena();
      arena.start(world.critters[state.battle.critterId]);
      fighting=true;
    }
    accumulator -= FIXED_STEP;
    steps += 1;
  }
  if (steps === 7) accumulator = 0;
}

function paintBattle(view) {
  const panel = $('battlePanel');
  panel.hidden = !view;
  document.body.classList.toggle('in-battle', !!view);
  if (!view) return;
  const ratio = view.calmMax > 0 ? Math.max(0, Math.min(1, view.calm / view.calmMax)) : 0;
  setText('battleName', view.critterName);
  setText('battleCalm', `${view.calm} / ${view.calmMax} calm`);
  $('calmFill').style.width = `${Math.round(ratio * 100)}%`;
  $('atbFill').style.width = `${view.charge * 50}%`;
  setText('atbCount', `${Math.floor(view.charge)}/2`);
  setText('battleHelp', view.pulse?.phase==='telegraph' ? 'Jump or move out of the ring!' :
    document.documentElement.dataset.touch==='on' ? 'Hold Attack · Special costs 1 ATB' : 'Hold J to attack · K special · Space jump');
}

function paintHud(snap) {
  const dialogue = snap.dialogue;
  setText('areaName', AREA_TITLES[snap.area] ?? snap.areaName);
  setText('areaSub', checkpointId === 'new-game' ? "New game · Fae's house" : `Read-only QA checkpoint · ${snap.areaName}`);
  const waypoint = snap.objective.nextPoint;
  const waypointDistance = waypoint ? Math.hypot(waypoint.x - state.player.x, waypoint.y - state.player.y) : Infinity;
  $('arrow').hidden = !(SUPPORTED.has(state.area) && snap.objective.reachable && !snap.objective.complete &&
    !dialogue && !snap.transition && !snap.battle && waypoint && waypointDistance > 48);
  if (!$('arrow').hidden) {
    const target = stagePoint(waypoint.x, waypoint.y), from = stagePoint(state.player.x, state.player.y);
    $('arrow').style.transform = `rotate(${arrowAngle(target.x - from.x, target.z - from.z, yaw)}rad)`;
  }
  setText('objective', snap.objective.label);

  const prompt = $('prompt');
  const showPrompt = !!snap.prompt && !dialogue && !snap.transition && !snap.battle && SUPPORTED.has(state.area);
  prompt.hidden = !showPrompt;
  if (showPrompt) {
    const verb = snap.prompt.verb === 'Look' ? 'Look at' : snap.prompt.verb === 'Talk' ? 'Talk to' : snap.prompt.verb;
    setText('action', `${verb} ${snap.prompt.name}`);
  }

  paintBattle(snap.battleView);

  $('dialogue').hidden = !dialogue;
  if (dialogue) {
    const key = `${dialogue.speaker}\u0000${dialogue.text}\u0000${dialogue.ended}`;
    if (key !== dialogueKey) {
      dialogueKey = key;
      setText('speaker', dialogue.speaker || 'Cloverhollow');
      setText('line', dialogue.text);
      $('continue').innerHTML = `<kbd>F</kbd> ${dialogue.choices.length ? 'Choose' : dialogue.ended ? 'Close' : 'Continue'}`;
    }
    const nextChoices = dialogue.choices.join('\u0000');
    if (nextChoices !== choicesKey) {
      choicesKey = nextChoices;
      const list = $('choices'); list.replaceChildren();
      choices = dialogue.choices.map(text => { const item = document.createElement('li'); item.textContent = text; list.append(item); return item; });
      list.hidden = choices.length === 0;
    }
    choices.forEach((item, i) => item.classList.toggle('on', i === dialogue.selected));
  }

  const transition = snap.transition;
  if (transition === null) $('veil').style.opacity = '0';
  else {
    const ratio = Math.min(1, transition.elapsed / Math.max(1, world.tunables.doorFadeTicks));
    $('veil').style.opacity = String(transition.phase === 'out' ? ratio : 1 - ratio);
  }
  const showCard = !SUPPORTED.has(snap.area) && transition === null;
  $('card').hidden = !showCard;
  if (showCard) {
    const key = `${snap.area}|${snap.objective.label}|${snap.hash}`;
    if (key !== cardKey) {
      cardKey = key;
      setText('cardTitle', snap.areaName);
      setText('cardBody', 'The real Cloverhollow rules moved Fae through the exit. This area is next on the 3D scene list.');
      setText('cardMeta', `Real objective: ${snap.objective.label}`);
      setText('cardHash', `Checkpoint ${snap.checkpoint} · tick ${snap.tick} · ${snap.hash}`);
    }
  }
}

function fieldAnimal(species) {
  const model = createCritterModel(species, stage.scene);
  const root = model.root;
  // People keep their full height next to the party; the small animals sit
  // inside the compressed interior plans at the original reduced scale.
  if (model.kind !== 'person') root.scale.setScalar(INDOOR.has(state.area) ? .68 : .85);
  root.traverse(part => { part.castShadow = false; });
  return {root, kind: model.kind, update(t, calm, dx, dz, dt) {
    model.draw(t, calm ? 1 : 0, {x: dx, z: dz, dt});
  }};
}

function animate(now) {
  const dt = Math.min(0.08, Math.max(0, now / 1000 - lastTime));
  lastTime = now / 1000;
  const indoorArea = INDOOR.has(state.area);
  if (!indoorArea && state.battle === null) yaw += dt * 1.75 * (Number(keys.has('KeyQ')) - Number(keys.has('KeyE')));
  simulate(dt);
  if (state.area !== activeArea && SUPPORTED.has(state.area)) activateStage();

  const mapped = stagePoint(state.player.x, state.player.y);
  const previous = stage.fae.pos.clone();
  if (!grounded) {
    jumpV -= 20 * dt; jumpY += jumpV * dt;
    if (jumpY <= 0) { jumpY = 0; jumpV = 0; grounded = true; }
  }
  if (fighting) {
    const action=arena.draw(camera,now/1000,dt);
    const snap=snapshot(world,state,checkpointId);
    snap.battleView={...action,critterName:world.critters[action.id].name,critterId:action.id,
      phase:'action',calm:Math.floor(action.calm),calmMax:100};
    paintHud(snap);
    if (!NO_DRAW) renderer.render(arena.scene,camera);
    window.__storyStats={...snap,yaw,high,jumpY,grounded,action,frog:action.species==='frog'?action:null};
    requestAnimationFrame(animate);
    return;
  }
  stage.fae.pos.set(mapped.x, jumpY, mapped.z);
  stage.fae.draw(stage.fae.pos.x - previous.x, stage.fae.pos.z - previous.z, now / 1000, dt, {
    grounded, vy: jumpV, attackPose: 0, specialPose: 0, faceYaw: FACING_YAW[state.facing],
  });

  const previousCat = stage.cat.pos.clone();
  const member = state.party.find(m => m.id === 'maddie' && Number.isFinite(m.x) && Number.isFinite(m.y));
  const catMapped = member ? stagePoint(member.x, member.y) : {x: mapped.x - 0.8, z: mapped.z + 0.25};
  stage.cat.pos.set(catMapped.x, 0, catMapped.z);
  stage.cat.draw(stage.cat.pos.x - previousCat.x, stage.cat.pos.z - previousCat.z, now / 1000, dt, {
    grounded: true, attackPose: 0, specialPose: 0, faceYaw: FACING_YAW[member?.facing ?? state.facing],
  });

  stage.place.hideNpcs?.();
  for (const npc of npcsIn(world, state)) stage.place.setNpc(npc.id, npc.px, npc.py, npc.facing);
  stage.place.update(now / 1000, stage.fae.pos);

  const snap = snapshot(world, state, checkpointId);
  const animals = {};
  for (const model of stage.animals.values()) model.root.visible = false;
  for (const piece of crittersIn(world, state)) {
    // A recurring den can host a different species on the next visit.
    const key = `${piece.id}:${piece.species}`;
    if (!stage.animals.has(key)) stage.animals.set(key, fieldAnimal(piece.species));
    const model = stage.animals.get(key);
    const {x,z} = stagePoint(piece.px, piece.py);
    model.root.visible = true;
    model.root.position.set(x, 0, z);
    model.update(now / 1000, piece.mood === 'calm', mapped.x - x, mapped.z - z, dt);
    animals[piece.id] = {...piece, x, z, visible: model.root.visible};
  }

  const local = new T.Vector3(mapped.x, 0, mapped.z).applyAxisAngle(axis, -yaw);
  const obstruction = state.area === 'plaza' ? T.MathUtils.smoothstep(-local.z, 0, 2.3) *
    (1 - T.MathUtils.smoothstep(Math.abs(local.x), 1.2, 3.6)) *
    (1 - T.MathUtils.smoothstep(-local.z, 5, 8)) : 0;
  blend += (Number(high || obstruction) - blend) * (1 - Math.exp(-dt * 8));
  talkLift += (Number(state.dialogue !== null) - talkLift) * (1 - Math.exp(-dt * 7));
  const indoor = indoorArea;
  const restY = indoor ? 5.1 : 3.12;
  const restZ = indoor ? 5.9 : 5.35;
  const highY = indoor ? 10.6 : restY + 7.8;
  const highZ = indoor ? 4.9 : restZ + 0.7;
  // Interior close view keeps the party readable; C pulls back to the full
  // floor plan. Dialogue eases back slightly to leave room for the panel.
  const talk = indoor ? (1 - blend) * .45 * talkLift : 0;
  const school = SCHOOL_SCENES.has(state.area);
  const follow = Math.min(1, camera.aspect * (school ? .14 + .20 * blend : .28 + .32 * blend));
  const focus = indoor ? stage.center : mapped;
  const focusX = mapped.x + (focus.x - mapped.x) * follow;
  const focusZ = mapped.z + (focus.z - mapped.z) * follow;
  const camPos = new T.Vector3(0, restY + (highY - restY) * blend + 3.9 * talk,
    restZ + (highZ - restZ) * blend + 1.5 * talk).applyAxisAngle(axis, yaw);
  camPos.x += focusX; camPos.z += focusZ;
  const lookY = (indoor ? 1.28 + .4 * blend - .18 * talkLift : 1.58 - .55 * blend) + jumpY * 0.2;
  let wantedLift = 0;
  if (!indoor && stage.occluders?.length) {
    const eye = new T.Vector3(focusX, lookY, focusZ);
    for (const lift of [0, 1.5, 3, 4.5, 6, 7.5]) {
      const test = camPos.clone(); test.y += lift;
      if (!segmentBlocked(eye, test, stage.occluders)) { wantedLift = lift; break; }
      if (lift === 7.5) wantedLift = 7.5;
    }
  }
  camLift += (wantedLift - camLift) * (1 - Math.exp(-dt * 6));
  camPos.y += camLift;
  camera.position.copy(camPos);
  camera.lookAt(focusX, lookY, focusZ);
  if (!NO_DRAW) renderer.render(stage.scene, camera);

  paintHud(snap);
  window.__storyStats = {...snap, yaw, high, jumpY, grounded, camLift, animals, frog: animals['fountain-frog'] ?? null};
  requestAnimationFrame(animate);
}

async function main() {
  try {
    checkpointId = new URLSearchParams(location.search).get('checkpoint') ?? 'new-game';
    const loaded = await loadStory(checkpointId);
    world = loaded.world;
    checkpoint = loaded.checkpoint;
    checkpointId = loaded.checkpointId;
    reset();
    $('returnBtn').addEventListener('click', reset);
    $('loading').hidden = true;
    window.__story = {reset, checkpointHash: loaded.checkpointHash, checkpointId, supported: [...SUPPORTED]};
    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    setText('loadText', `Could not load the real game content: ${error instanceof Error ? error.message : String(error)}`);
  }
}
main();
