import * as T from 'three';
import {actor} from './party.js';
import {FACING_YAW, INDOOR, SUPPORTED, buildStage, createCameraRig, fieldAnimal, stagePoint as pointOn, tickWorld} from './stage.js';
import {createArena} from './story-arena.js';
import {createGames} from './story-games.js';
import {awardArenaVictory} from './story-core.js';
import {cloneState, crittersIn, loadStory, moveFrame, npcsIn, snapshot, stepStory} from './story-core.js';
import {FIXED_STEP, arrowAngle, moveInput} from './campaign-math.js';

const $ = id => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el && el.textContent !== value) el.textContent = value; };
const AREA_TITLES = {bedroom: "Fae's bedroom", kitchen: 'Kitchen', plaza: 'Town Plaza'};
const NO_DRAW = new URLSearchParams(location.search).has('no-render');

// Leaves, petals and water carry notes for the watercolour pass in their alpha.
// This page draws without that pass, so its canvas must be opaque or they show as holes.
const canvas = document.createElement('canvas');
const renderer = new T.WebGLRenderer({canvas, context: canvas.getContext('webgl2', {alpha: false, antialias: true})});
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const camera = new T.PerspectiveCamera(49, 1, 0.2, 160);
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
const rig = createCameraRig();
let lastTime = 0, accumulator = 0;
let jumpY = 0, jumpV = 0, grounded = true;
let dialogueKey = '', choicesKey = '', cardKey = '', battleChoice = null;
let arena, fighting=false, primary=false, special=false;
let choices = [];
import {mountPad} from './touch-3d.js';
const keys = new Set();
const pad = mountPad(pressKey, code => keys.delete(code));
let games = null;
let confirmQueued = false;

const stagePoint = (px, py, areaId = state.area) => pointOn(world.areas[areaId], px, py);

function activateStage() {
  if (!stages.has(state.area)) {
    const built = buildStage(world.areas[state.area]);
    stages.set(state.area, {...built, fae: actor(built.scene, 'fae'), cat: actor(built.scene, 'maddie'), animals: new Map()});
  }
  stage = stages.get(state.area);
  activeArea = state.area;
  games.warm(state.area).catch(error => console.error(error));
  const mapped = stagePoint(state.player.x, state.player.y);
  stage.fae.pos.set(mapped.x, 0, mapped.z);
  stage.cat.pos.set(mapped.x - 0.8, 0, mapped.z + 0.25);
  stage.fae.reset(); stage.cat.reset();
  renderer.shadowMap.needsUpdate = true;
}

function reset() {
  state = cloneState(checkpoint);
  rig.reset(); accumulator = 0;
  jumpY = 0; jumpV = 0; grounded = true; confirmQueued = false; keys.clear(); battleChoice = null;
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
  if (state?.arcade) { games.press(code); return; }
  if (code === 'KeyC') rig.high = !rig.high;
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
        arena.start(world.critters[state.battle.critterId], {area: state.area});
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
    if (state.arcade) {
      const {move, confirm, cancel} = games.input(dx, dy);
      confirmQueued = false;
      frame = moveFrame(move, confirm, null, cancel);
    } else if (talking && battleChoice !== null) {
      frame = moveFrame({x: 0, y: 0}, false, battleChoice);
      battleChoice = null;
    } else {
      const move = arriving ? {x: 0, y: 0} : talking ? {x: 0, y: dy} : moveInput(dx, dy, rig.yaw);
      const confirm = arriving ? false : confirmQueued;
      confirmQueued = false;
      frame = moveFrame(move, confirm);
    }
    const playing = state.arcade !== null;
    state = stepStory(world, state, frame).state;
    if (state.arcade && !playing) games.begin();
    if (!state.arcade && playing) keys.clear();
    if (state.battle) {
      arena ??= createArena();
      arena.start(world.critters[state.battle.critterId], {area: state.area});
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
    $('arrow').style.transform = `rotate(${arrowAngle(target.x - from.x, target.z - from.z, rig.yaw)}rad)`;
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
  games.render(state);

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

function animate(now) {
  const dt = Math.min(0.08, Math.max(0, now / 1000 - lastTime));
  lastTime = now / 1000;
  const indoorArea = INDOOR.has(state.area);
  tickWorld(lastTime);
  if (!indoorArea && state.battle === null) rig.yaw += dt * 1.75 * (Number(keys.has('KeyQ')) - Number(keys.has('KeyE')));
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
    if (!NO_DRAW) renderer.render(arena.scene, camera);
    window.__storyStats={...snap,yaw:rig.yaw,high:rig.high,jumpY,grounded,action,frog:action.species==='frog'?action:null};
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
    if (!stage.animals.has(key)) stage.animals.set(key, fieldAnimal(piece.species, stage.scene, indoorArea));
    const model = stage.animals.get(key);
    const {x,z} = stagePoint(piece.px, piece.py);
    model.root.visible = true;
    model.root.position.set(x, 0, z);
    model.update(now / 1000, piece.mood === 'calm', mapped.x - x, mapped.z - z, dt);
    animals[piece.id] = {...piece, x, z, visible: model.root.visible};
  }

  rig.follow(camera, stage, {x: mapped.x, z: mapped.z, y: jumpY, talking: state.dialogue !== null, plaza: state.area === 'plaza', dt});
  if (!NO_DRAW) renderer.render(stage.scene, camera);

  paintHud(snap);
  window.__storyStats = {...snap, yaw: rig.yaw, high: rig.high, jumpY, grounded, animals, frog: animals['fountain-frog'] ?? null};
  requestAnimationFrame(animate);
}

async function main() {
  try {
    checkpointId = new URLSearchParams(location.search).get('checkpoint') ?? 'new-game';
    const loaded = await loadStory(checkpointId);
    world = loaded.world;
    checkpoint = loaded.checkpoint;
    checkpointId = loaded.checkpointId;
    games = createGames(world, keys);
    reset();
    $('returnBtn').addEventListener('click', reset);
    $('loading').hidden = true;
    window.__story = {reset, play: game => { state = games.open(state, game); games.begin(); }, checkpointHash: loaded.checkpointHash, checkpointId, supported: [...SUPPORTED]};
    requestAnimationFrame(animate);
  } catch (error) {
    console.error(error);
    setText('loadText', `Could not load the real game content: ${error instanceof Error ? error.message : String(error)}`);
  }
}
main();
