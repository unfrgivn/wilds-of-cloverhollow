import * as T from 'three';
import {actor} from './party.js';
import {workshop} from './village.js';
import {storyWorld} from './story-world.js';
import {bedroomWorld, kitchenWorld} from './house-world.js';
import {cloneState, loadStory, moveFrame, npcsIn, snapshot, stepStory} from './story-core.js';
import {FIXED_STEP, arrowAngle, mapPoint, moveInput} from './campaign-math.js';

const $ = id => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el && el.textContent !== value) el.textContent = value; };
const FACING_YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
const SUPPORTED = new Set(['bedroom', 'kitchen', 'plaza']);
const AREA_TITLES = {bedroom: "Fae's bedroom", kitchen: 'Kitchen', plaza: 'Town Plaza'};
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
let jumpY = 0, jumpV = 0, grounded = true;
let dialogueKey = '', choicesKey = '', cardKey = '';
let choices = [];
const keys = new Set();
let confirmQueued = false;

function buildStage(areaId) {
  const area = world.areas[areaId];
  if (area === undefined) throw new Error(`Unknown real area: ${areaId}`);
  const indoor = areaId === 'bedroom' || areaId === 'kitchen';
  const scene = new T.Scene();
  const sky = areaId === 'plaza' ? '#b5e7f7' : areaId === 'bedroom' ? '#ead6bb' : '#f6e5c8';
  scene.background = new T.Color(sky);
  scene.fog = indoor ? new T.Fog(sky, 26, 68) : new T.Fog('#ffefdb', 24, 62);
  const center = indoor ? mapPoint(areaId === 'bedroom' ? 520 : 760, areaId === 'bedroom' ? 450 : 500) : {x: 0, z: 0};
  const sun = new T.DirectionalLight('#fff1cd', indoor ? 1.55 : 1.95);
  sun.position.set(center.x - (indoor ? 8 : 24), indoor ? 20 : 42, center.z + (indoor ? 8 : 12));
  sun.target.position.set(center.x, 0, center.z);
  sun.castShadow = true;
  const bounds = indoor ? 16 : 34;
  Object.assign(sun.shadow.camera, {left: -bounds, right: bounds, top: bounds, bottom: -bounds, far: 110});
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  sun.shadow.camera.updateProjectionMatrix();
  const hemi = new T.HemisphereLight('#fff7fe', indoor ? '#dcb891' : '#ffd6db', indoor ? 1.9 : 1.68);
  scene.add(sun, sun.target, hemi);
  const kit = workshop(scene);
  const place = areaId === 'plaza' ? storyWorld(scene, kit, area)
    : areaId === 'bedroom' ? bedroomWorld(scene, kit, area)
    : kitchenWorld(scene, kit, area);
  kit.finish();
  return {scene, place, fae: actor(scene, 'fae'), cat: actor(scene, 'maddie')};
}

function activateStage() {
  if (!stages.has(state.area)) stages.set(state.area, buildStage(state.area));
  stage = stages.get(state.area);
  activeArea = state.area;
  const mapped = mapPoint(state.player.x, state.player.y);
  stage.fae.pos.set(mapped.x, 0, mapped.z);
  stage.cat.pos.set(mapped.x - 0.8, 0, mapped.z + 0.25);
  stage.fae.reset(); stage.cat.reset();
  renderer.shadowMap.needsUpdate = true;
}

function reset() {
  state = cloneState(checkpoint);
  yaw = 0; high = false; blend = 0; talkLift = 0; accumulator = 0;
  jumpY = 0; jumpV = 0; grounded = true; confirmQueued = false; keys.clear();
  dialogueKey = choicesKey = cardKey = '';
  activeArea = null;
}

function frameKeys() {
  const dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  return {dx, dy};
}

window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code === 'KeyC') high = !high;
  if (event.code === 'KeyR') reset();
  if (event.code === 'KeyH') document.body.classList.toggle('hide');
  if (event.code === 'KeyF') confirmQueued = true;
  if (event.code === 'Space' && grounded && !state?.dialogue && !state?.transition && !state?.battle && SUPPORTED.has(state?.area)) {
    jumpV = 6.2; grounded = false;
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); confirmQueued = false; });

// The shipped core advances exactly once per 60 Hz step. Input intents are
// camera-relative on the way in; collision and story rules stay in src/core.
function simulate(dt) {
  if (state.battle !== null || (!SUPPORTED.has(state.area) && state.transition === null)) return;
  accumulator = Math.min(accumulator + dt, 0.12);
  let steps = 0;
  while (accumulator + 1e-9 >= FIXED_STEP && steps < 7) {
    const {dx, dy} = frameKeys();
    const arriving = state.transition !== null || !SUPPORTED.has(state.area);
    const talking = state.dialogue !== null;
    const move = arriving ? {x: 0, y: 0} : talking ? {x: 0, y: dy} : moveInput(dx, dy, yaw);
    const confirm = arriving ? false : confirmQueued;
    confirmQueued = false;
    state = stepStory(world, state, moveFrame(move, confirm)).state;
    accumulator -= FIXED_STEP;
    steps += 1;
  }
  if (steps === 7) accumulator = 0;
}

function paintHud(snap) {
  const dialogue = snap.dialogue;
  setText('areaName', AREA_TITLES[snap.area] ?? snap.areaName);
  setText('areaSub', checkpointId === 'new-game' ? "New game · Fae's house" : 'Campaign slice · Fountain Frog checkpoint');
  const waypoint = snap.objective.nextPoint;
  const waypointDistance = waypoint ? Math.hypot(waypoint.x - state.player.x, waypoint.y - state.player.y) : Infinity;
  $('arrow').hidden = !(SUPPORTED.has(state.area) && snap.objective.reachable && !snap.objective.complete &&
    !dialogue && !snap.transition && !snap.battle && waypoint && waypointDistance > 48);
  if (!$('arrow').hidden) {
    $('arrow').style.transform = `rotate(${arrowAngle(waypoint.x - state.player.x, waypoint.y - state.player.y, yaw)}rad)`;
  }
  setText('objective', snap.objective.label);

  const prompt = $('prompt');
  const showPrompt = !!snap.prompt && !dialogue && !snap.transition && !snap.battle && SUPPORTED.has(state.area);
  prompt.hidden = !showPrompt;
  if (showPrompt) {
    const verb = snap.prompt.verb === 'Look' ? 'Look at' : snap.prompt.verb === 'Talk' ? 'Talk to' : snap.prompt.verb;
    setText('action', `${verb} ${snap.prompt.name}`);
  }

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
  const showCard = snap.battle || (!SUPPORTED.has(snap.area) && transition === null);
  $('card').hidden = !showCard;
  if (showCard) {
    const key = `${snap.battle ? 'battle' : snap.area}|${snap.objective.label}|${snap.hash}`;
    if (key !== cardKey) {
      cardKey = key;
      setText('cardTitle', snap.battle ? 'An encounter begins' : snap.areaName);
      setText('cardBody', snap.battle
        ? 'The real game core has started an encounter. The live 3D battle bridge for campaign fights is next.'
        : 'The real Cloverhollow rules moved Fae through the exit. This area is next on the 3D scene list.');
      setText('cardMeta', `Real objective: ${snap.objective.label}`);
      setText('cardHash', `Checkpoint ${snap.checkpoint} · tick ${snap.tick} · ${snap.hash}`);
    }
  }
}

function animate(now) {
  const dt = Math.min(0.08, Math.max(0, now / 1000 - lastTime));
  lastTime = now / 1000;
  const indoorArea = state.area === 'bedroom' || state.area === 'kitchen';
  if (!indoorArea) yaw += dt * 1.75 * (Number(keys.has('KeyQ')) - Number(keys.has('KeyE')));
  simulate(dt);
  if (state.area !== activeArea && SUPPORTED.has(state.area)) activateStage();

  const mapped = mapPoint(state.player.x, state.player.y);
  const previous = stage.fae.pos.clone();
  if (!grounded) {
    jumpV -= 20 * dt; jumpY += jumpV * dt;
    if (jumpY <= 0) { jumpY = 0; jumpV = 0; grounded = true; }
  }
  stage.fae.pos.set(mapped.x, jumpY, mapped.z);
  stage.fae.draw(stage.fae.pos.x - previous.x, stage.fae.pos.z - previous.z, now / 1000, dt, {
    grounded, vy: jumpV, attackPose: 0, specialPose: 0, faceYaw: FACING_YAW[state.facing],
  });

  const previousCat = stage.cat.pos.clone();
  const member = state.party.find(m => m.id === 'maddie' && Number.isFinite(m.x) && Number.isFinite(m.y));
  const catMapped = member ? mapPoint(member.x, member.y) : {x: mapped.x - 0.8, z: mapped.z + 0.25};
  stage.cat.pos.set(catMapped.x, 0, catMapped.z);
  stage.cat.draw(stage.cat.pos.x - previousCat.x, stage.cat.pos.z - previousCat.z, now / 1000, dt, {
    grounded: true, attackPose: 0, specialPose: 0, faceYaw: FACING_YAW[member?.facing ?? state.facing],
  });

  for (const npc of npcsIn(world, state)) stage.place.setNpc(npc.id, npc.px, npc.py, npc.facing);
  stage.place.update(now / 1000, stage.fae.pos);

  const local = new T.Vector3(mapped.x, 0, mapped.z).applyAxisAngle(axis, -yaw);
  const obstruction = state.area === 'plaza' ? T.MathUtils.smoothstep(-local.z, 0, 2.3) *
    (1 - T.MathUtils.smoothstep(Math.abs(local.x), 1.2, 3.6)) *
    (1 - T.MathUtils.smoothstep(-local.z, 5, 8)) : 0;
  blend += (Number(high || obstruction) - blend) * (1 - Math.exp(-dt * 8));
  talkLift += (Number(state.dialogue !== null) - talkLift) * (1 - Math.exp(-dt * 7));
  const indoor = indoorArea;
  const restY = indoor ? 9.5 : 3.35, restZ = indoor ? 7.8 : 5.75;
  const highY = restY + (indoor ? 4.2 : 7.8), highZ = restZ + (indoor ? .3 : 0.7);
  camera.position.set(0, restY + (highY - restY) * blend, restZ + (highZ - restZ) * blend).applyAxisAngle(axis, yaw);
  camera.position.x += mapped.x;
  camera.position.z += mapped.z;
  camera.lookAt(mapped.x, (indoor ? 1.68 : 1.58 - 0.55 * blend) - 0.24 * talkLift + jumpY * 0.2, mapped.z);
  renderer.render(stage.scene, camera);

  const snap = snapshot(world, state, checkpointId);
  paintHud(snap);
  window.__storyStats = {...snap, yaw, high, jumpY, grounded};
  requestAnimationFrame(animate);
}

async function main() {
  try {
    checkpointId = new URLSearchParams(location.search).get('checkpoint') === 'fountain-frog' ? 'fountain-frog' : 'new-game';
    const loaded = await loadStory(checkpointId);
    world = loaded.world;
    checkpoint = loaded.checkpoint;
    checkpointId = loaded.checkpointId;
    reset();
    $('returnBtn').addEventListener('click', reset);
    $('loading').hidden = true;
    window.__story = {reset, checkpointHash: loaded.checkpointHash, checkpointId};
    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    setText('loadText', `Could not load the real game content: ${error instanceof Error ? error.message : String(error)}`);
  }
}
main();
