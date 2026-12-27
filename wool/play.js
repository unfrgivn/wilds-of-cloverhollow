import * as T from 'three';
import {awardArenaVictory, cloneState, crittersIn, loadStory, moveFrame, npcsIn, snapshot, stepStory} from '../story-core.js';
import {FIXED_STEP, arrowAngle, moveInput} from '../campaign-math.js';
import {mountPad} from '../touch-3d.js';
import {FEET, LAMPS, U, threadTextures} from './felt.js';
import {DUSK, INSIDE, MORNING, createLens, setLight} from './lens.js';
import {thin} from './knit.js';
import {CAST, clamp, doll, ease, frog, pet} from './dolls.js';
import {bedroom, kitchen, lie, plaza, spot, title} from './sets.js';
import {createFight} from './fight.js';
import {createSound} from './sound.js';

// The wool playtest. Movement, collision, dialogue, doors and progress all come
// from the shipped rules; this file only decides how they look and sound.
const $ = id => document.getElementById(id), query = new URLSearchParams(location.search), NO_DRAW = query.has('no-render'), HOLD = Number(query.get('quality')) || 0;
const setText = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
const YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2}, BUILD = {bedroom, kitchen, plaza}, KNITTED = new Set(Object.keys(BUILD)), INDOOR = new Set(['bedroom', 'kitchen']);
const canvas = document.createElement('canvas'), renderer = new T.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.info.autoReset = false; document.body.prepend(canvas);
const camera = new T.PerspectiveCamera(36, 1, .12, 170), lens = createLens(renderer), sound = createSound();
let quality = HOLD || 1, pixels = 1, dt60 = 16;
function resize() {
  pixels = Math.min(devicePixelRatio, 1.6) * (quality < .5 ? .72 : quality < .8 ? .86 : 1);
  renderer.setPixelRatio(pixels); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  lens.size(Math.max(4, Math.floor(innerWidth * pixels)), Math.max(4, Math.floor(innerHeight * pixels)));
}
addEventListener('resize', resize);

let world, checkpoint, checkpointId, state, mode = 'title', set = null, titleSet = null, fight = null, clock = 0, last = 0, bank = 0, begun = 0;
let jumpY = 0, jumpV = 0, grounded = true, confirm = false, choice = null, primary = false, special = false, yaw = 0, high = false, morning = query.get('light') === 'morning', pulse = 0, bloomed = 0, spotHops = 0;
let dialogueKey = '', choicesKey = '', choices = [], iris = 1, irisGoal = 1, afterIris = null, frames = 0, heavy = 0, light = 0, drawnHairs = 0, aside = 0, waved = false;
const sets = new Map(), keys = new Set(), lookAt = new T.Vector3(), eye = new T.Vector3(), lastHop = {x: 0, z: 0}, folk = {fae: null, cat: null};
const pad = mountPad(press, code => keys.delete(code));

function openSet(id) {
  if (!sets.has(id)) {
    const made = BUILD[id](); made.fae = doll(made.scene, 'fae'); made.cat = pet(made.scene, 'maddie'); made.people = new Map(); made.animals = new Map(); sets.set(id, made);
  }
  return sets.get(id);
}
function enter(id) {
  set = openSet(id); const at = spot(id, state.player.x, state.player.y);
  set.fae.pos.set(at.x, 0, at.z); set.cat.pos.set(at.x - .8, 0, at.z + .2); set.fae.reset(); set.cat.reset(); set.fae.root.rotation.y = YAW[state.facing];
  yaw = aside = 0; eye.set(0, 0, 0); set.id = id; light = 0; for (const p of U.uPulse.value) p.z = -100; if (!waved) U.uWave.value.z = 1e7;
}
function reset() {
  state = cloneState(checkpoint); keys.clear(); jumpY = jumpV = bank = bloomed = spotHops = 0; grounded = true; confirm = primary = special = high = waved = false; choice = null; dialogueKey = choicesKey = ''; set = null; U.uWave.value.z = 1e7; for (const made of sets.values()) made.flowers?.reset();
}
// Doors draw the picture shut like a bag, do their work, and let it open again.
function through(work) { if (afterIris) return; afterIris = work; irisGoal = 0; }
function ripple(x, z, loud = true) { U.uPulse.value[pulse++ % U.uPulse.value.length].set(x, z, clock); if (loud) sound.land(); }
function bloom(flowers, x, z, reach) { const n = flowers?.wake(x, z, reach, clock) ?? 0; bloomed += n; if (n) sound.bloom(n); return n; }

addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (!e.repeat) press(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); primary = special = confirm = false; });
canvas.addEventListener('pointerdown', () => { if (mode === 'title') begin(); });
$('title').addEventListener('click', () => begin());
$('dialogue').onclick = e => { const li = e.target.closest('#choices li'); if (li) choice = choices.indexOf(li); else confirm = true; };
$('back').onclick = () => backToPlaza();
function press(code) {
  sound.wake(); keys.add(code);
  if (code === 'KeyL') { morning = !morning; light = 0; } if (code === 'KeyM') setText('mute', sound.toggle() ? 'Sound off' : 'Sound'); if (code === 'KeyH') document.body.classList.toggle('hide');
  if (mode === 'title') { if (['Space', 'Enter', 'KeyF'].includes(code)) begin(); return; }
  if (code === 'KeyC') high = !high; if (code === 'KeyR') { reset(); mode = 'field'; } if (code === 'KeyF' || code === 'Enter') { if (!$('card').hidden) backToPlaza(); else confirm = true; }
  if (mode === 'fight') { if (code === 'KeyJ') primary = true; if (code === 'KeyK') special = true; }
  if (code === 'Space' && grounded && !state.dialogue && !state.transition && (mode === 'fight' || KNITTED.has(state.area))) { jumpV = 6.2; grounded = false; sound.hop(); }
}
function begin() { if (!world || afterIris || mode !== 'title') return; sound.wake(); sound.chorus(); through(() => { reset(); mode = 'field'; document.body.classList.remove('at-title'); }); }
function backToPlaza() { // an area nobody has knitted yet: step back out of its door
  if (KNITTED.has(state.area)) return;
  const at = world.areas.plaza.spawns['school-path'], home = {area: 'plaza', spawn: 'school-path'};
  const from = Object.entries(world.areas.plaza.triggers).map(([, t]) => t).find(t => t.target.area === state.area), door = from ? Object.entries(world.areas.plaza.spawns).find(([id]) => id === from.id || id === from.id.replace('house-', '')) : null, to = door?.[1] ?? at;
  state = {...state, area: home.area, player: {...state.player, x: to.x, y: to.y}, facing: to.facing, party: state.party.map((m, i) => ({...m, x: to.x - 40 - i * 20, y: to.y})), trail: []}; set = null;
}
const stick = () => { const s = pad.stickMove(), on = (a, b) => Number(keys.has(a) || keys.has(b)); return {dx: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') || s.x, dy: on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp') || s.y}; };

function startFight() {
  fight ??= createFight({onEvent(e, x, z) {
    if (e.type === 'note') sound.note(e.color); if (e.type === 'special-start') sound.chorus(); if (e.type === 'pulse-hit') sound.hit(); if (e.type === 'pulse-burst') { ripple(x, z, false); sound.pop(); }
    if (e.type === 'impact' || e.type === 'special-hit') { U.uPulse.value[pulse++ % 4].set(0, 0, clock); bloom(fight.set.flowers, 0, 0, 6 + e.calm * .035); }
    if (e.type === 'victory') { sound.win(); U.uWave.value.set(0, 0, clock, 6); }
  }});
  through(() => { mode = 'fight'; fight.start(); fight.set.flowers.reset(); jumpY = jumpV = 0; grounded = true; light = 0; for (const p of U.uPulse.value) p.z = -100; U.uWave.value.z = 1e7; });
}
function endFight() {
  through(() => {
    state = awardArenaVictory(world, state); mode = 'field'; enter('plaza'); jumpY = jumpV = 0; grounded = true;
    const f = spot('plaza', 1000, 820); waved = true; U.uWave.value.set(f.x, f.z, clock + .7, 6.5); for (const q of set.flowers.all) if (!q.open) { q.open = true; q.set(clock + .7 + Math.hypot(q.x - f.x, q.z - f.z) / 6.5); bloomed++; } // calm rolls out across the square
  });
}
function simulate(dt) {
  if (afterIris && mode === 'field') return;
  if (mode === 'field' && !KNITTED.has(state.area) && !state.transition) return;
  bank = Math.min(bank + dt, .12);
  while (bank + 1e-9 >= FIXED_STEP) {
    bank -= FIXED_STEP; const {dx, dy} = stick();
    if (mode === 'fight') { if (afterIris) { primary = special = false; continue; } fight.tick(dx, dy, jumpY, primary || keys.has('KeyJ'), special || keys.has('KeyK')); primary = special = confirm = false; if (fight.over) endFight(); continue; }
    if (state.battle) return;
    let frame;
    if (state.dialogue && choice !== null) { frame = moveFrame({x: 0, y: 0}, false, choice); choice = null; }
    else { const busy = state.transition !== null; frame = moveFrame(busy ? {x: 0, y: 0} : state.dialogue ? {x: 0, y: dy} : moveInput(dx, dy, yaw), !busy && confirm); confirm = false; }
    const spoke = state.dialogue?.text; state = stepStory(world, state, frame).state; if (state.dialogue && state.dialogue.text !== spoke) sound.talk();
    if (state.battle) { startFight(); return; }
  }
}
function fall(dt) {
  if (grounded) return false; jumpV -= 20 * dt; jumpY += jumpV * dt;
  if (jumpY > 0) return false; jumpY = jumpV = 0; grounded = true; return true;
}
function lamps(from) { const tint = from.lampTint ?? [0, 0, 0], dim = morning && !from.indoor ? .3 : 1; for (let i = 0; i < LAMPS; i++) { const l = from.lamps?.[i]; if (l) U.uLamp.value[i].set(...l); else U.uLamp.value[i].set(0, -99, 0, 1); U.uLampTint.value[i].setRGB(...tint).multiplyScalar(l ? dim : 0); } }
function feet(list) { for (let i = 0; i < FEET; i++) { const f = list[i]; if (f) U.uFeet.value[i].set(...f); else U.uFeet.value[i].set(0, -50, 0, .3); } }
function sunOn(stage, x, z, span) {
  const {sun} = stage, d = U.uSunDir.value, s = sun.shadow.camera; sun.target.position.set(x, 0, z); sun.position.set(x + d.x * 40, d.y * 40, z + d.z * 40); sun.target.updateMatrixWorld();
  if (s.right !== span) { s.left = -span; s.right = span; s.top = span; s.bottom = -span; s.near = 1; s.far = 85; s.updateProjectionMatrix(); }
}

function drawTitle(dt) {
  if (!titleSet) { titleSet = title(); titleSet.fae = doll(titleSet.scene, 'fae'); titleSet.cat = pet(titleSet.scene, 'maddie'); titleSet.fae.root.rotation.y = .35; titleSet.cat.root.rotation.y = -.25; begun = clock; }
  const s = titleSet, age = clock - begun, x = 2.9, z = 5.3; U.uWeave.value = NO_DRAW ? 1e3 : age * 3.4;
  s.fae.pos.set(x, s.height(x, z), z); s.fae.draw(0, 0, clock, dt, {faceYaw: .1 + .1 * Math.sin(clock * .4), wave: age > 2.4 && age < 5.4, still: true}); s.cat.pos.set(x - 1.35, s.height(x - 1.35, z + .1), z + .1); s.cat.draw(0, 0, clock, dt, {faceYaw: .5, sit: true});
  if (!s.woke && age > .6) { s.woke = true; s.flowers.wake(0, 2, 30, clock); }
  const tall = Math.max(1, 1.5 / camera.aspect); camera.fov = 34; camera.updateProjectionMatrix(); camera.position.set(.35 * Math.sin(clock * .17), 2.5 + .1 * Math.sin(clock * .23), 13.6 * tall); camera.lookAt(0, 2.55, 0); U.uSight.value.w = 0; U.uWindow.value.z = 0;
  setLight(morning ? MORNING : DUSK, light ? ease(4, dt) : 1); light = 1; lamps(s); feet([[x, s.height(x, z), z, .36], [x - 1.35, s.height(x - 1.35, z), z, .36]]); sunOn(s, 0, 0, 13);
  return {scene: s.scene, focus: 10.5 * tall};
}
function drawFight(dt) {
  if (fall(dt)) { const p = fight.set; ripple(fightAt[0], fightAt[1]); bloom(p.flowers, fightAt[0], fightAt[1], 1.8); }
  camera.fov = 34; camera.updateProjectionMatrix(); const shot = fight.draw(camera, clock, dt, jumpV); fightAt = [shot.view.x, shot.view.z];
  setLight(morning ? MORNING : DUSK, light ? ease(4, dt) : 1); light = 1; U.uWindow.value.z = 0; U.uSight.value.w = 0; U.uWeave.value = 1e3; lamps(fight.set); feet(shot.feet); sunOn(fight.set, shot.centre[0], shot.centre[1], 11); fight.set.update(clock);
  return {scene: fight.scene, focus: shot.focus, action: shot.view};
}
let fightAt = [0, 0];
function drawField(dt) {
  if (set?.id !== state.area && KNITTED.has(state.area)) enter(state.area);
  if (!set) enter('plaza');
  const id = set.id, outside = id === 'plaza', here = state.area === id, at = here ? spot(id, state.player.x, state.player.y) : {x: set.fae.pos.x, z: set.fae.pos.z}, {fae, cat} = set, talking = here && state.dialogue !== null, seen = [];
  const speaker = talking ? state.dialogue.speaker ?? '' : '', member = state.party.find(m => m.id === 'maddie' && Number.isFinite(m.x));
  if (fall(dt)) {
    ripple(at.x, at.z); spotHops = Math.hypot(at.x - lastHop.x, at.z - lastHop.z) < 1.1 ? spotHops + 1 : 0; lastHop.x = at.x; lastHop.z = at.z; bloom(set.flowers, at.x, at.z, 1.7 + Math.min(4, spotHops) * .7);
  }
  const ox = fae.pos.x, oz = fae.pos.z; fae.pos.set(at.x, jumpY, at.z);
  if (fae.draw(at.x - ox, at.z - oz, clock, dt, {grounded, vy: jumpV, faceYaw: YAW[state.facing], talk: speaker === 'Fae'})) sound.foot(); seen.push([at.x, jumpY, at.z, .34]);
  const c = member && here ? spot(id, member.x, member.y) : {x: at.x - .8, z: at.z + .3}, cx = cat.pos.x, cz = cat.pos.z, k = ease(16, dt); cat.pos.set(cx + (c.x - cx) * k, 0, cz + (c.z - cz) * k); cat.draw(cat.pos.x - cx, cat.pos.z - cz, clock, dt, {faceYaw: YAW[member?.facing ?? state.facing]}); seen.push([cat.pos.x, 0, cat.pos.z, .34]);
  for (const one of set.people.values()) one.root.visible = false;
  if (here) for (const npc of npcsIn(world, state)) {
    if (!CAST[npc.id]) continue; if (!set.people.has(npc.id)) { const made = doll(set.scene, npc.id), p = spot(id, npc.px, npc.py); made.pos.set(p.x, 0, p.z); set.people.set(npc.id, made); }
    const one = set.people.get(npc.id), p = spot(id, npc.px, npc.py), px = one.pos.x, pz = one.pos.z, near = Math.hypot(at.x - p.x, at.z - p.z) < 2.6; one.root.visible = true; one.pos.set(p.x, 0, p.z); one.draw(p.x - px, p.z - pz, clock, dt, {faceYaw: near ? Math.atan2(at.x - p.x, at.z - p.z) : YAW[npc.facing], talk: speaker !== '' && speaker !== 'Fae' && near, wave: near && !talking && clock % 9 < 1.3}); seen.push([p.x, 0, p.z, .36]);
  }
  for (const a of set.animals.values()) a.root.visible = false;
  let frogSeen = null;
  if (here) for (const piece of crittersIn(world, state)) {
    const isFrog = piece.species === 'frog'; if (!isFrog && piece.species !== 'raccoon') continue; if (!set.animals.has(piece.id)) { const made = isFrog ? frog(set.scene) : pet(set.scene, 'raccoon'); if (isFrog) made.root.scale.setScalar(1.15); set.animals.set(piece.id, made); }
    const a = set.animals.get(piece.id), p = spot(id, piece.px, piece.py); a.root.visible = true; a.pos.set(p.x, 0, p.z); if (isFrog) a.draw(clock, Number(piece.mood === 'calm'), {x: at.x - p.x, z: Math.max(at.z - p.z, Math.abs(at.x - p.x) * .8), dt}); else a.draw(0, 0, clock, dt, {faceYaw: Math.atan2(at.x - p.x, at.z - p.z), sit: true}); seen.push([p.x, 0, p.z, .55]); if (isFrog) frogSeen = {...piece, visible: true};
  }
  // The lens hangs low behind Fae, near enough to count her stitches.
  const wide = Math.max(1, Math.min(1.75, 1.3 / camera.aspect)), box = set.box, far = (outside ? high ? 17 : 8.8 : high ? 12.5 : 7.3) * wide, pitch = outside ? high ? .72 : .25 : high ? .66 : .27;
  const tx = outside ? at.x : box.center + clamp(at.x - box.center, -Math.max(0, (box.right - box.left) / 2 - 3.4), Math.max(0, (box.right - box.left) / 2 - 3.4)), tz = outside ? at.z : clamp(at.z, box.back + 2.3, box.front - 2.2), up = (outside ? 1.55 : 1.4) + (talking ? -.45 : 0) + jumpY * .25, snap = eye.lengthSq() === 0;
  // In conversation, step to one side so neither face hides the other.
  const other = talking && [...set.people.values()].filter(p => p.root.visible).map(p => [Math.hypot(p.pos.x - at.x, p.pos.z - at.z), p]).sort((a, b) => a[0] - b[0])[0], pair = other && other[0] < 2.6 ? other[1].pos : null, view = yaw + aside;
  aside += ((pair ? (Math.abs(pair.x - at.x) < .8 ? 1.02 : .3) * (pair.x >= at.x ? -1 : 1) : 0) - aside) * ease(3.5, dt);
  // Someone standing right in front of her: rise and look over their head.
  const crowd = !pair && [...set.people.values(), ...set.animals.values()].some(p => { if (!p.root.visible) return false; const x = p.pos.x - at.x, z = p.pos.z - at.z, near = x * Math.sin(yaw) + z * Math.cos(yaw); return near > .1 && near < 3.2 && Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) < .75; });
  const want = new T.Vector3(pair ? (at.x + pair.x) / 2 : tx, up, pair ? (at.z + pair.z) / 2 : tz), g = snap ? 1 : ease(5.5, dt); if (snap) { lookAt.copy(want); eye.set(pitch, far, 1); } else { lookAt.lerp(want, g); eye.x += (pitch + (crowd ? .42 : 0) - eye.x) * ease(4, dt); eye.y += ((talking ? far * .84 : far) - eye.y) * ease(4, dt); }
  const flat = eye.y * Math.cos(eye.x); camera.position.set(lookAt.x + Math.sin(view) * flat, lookAt.y + eye.y * Math.sin(eye.x), lookAt.z + Math.cos(view) * flat); if (outside) camera.position.y = Math.max(camera.position.y, lie(camera.position.x, camera.position.z) + .6); camera.lookAt(lookAt);
  for (const d of set.ducks) {
    const hides = [fae.pos, cat.pos].some(who => { const vx = who.x - camera.position.x, vz = who.z - camera.position.z, l = vx * vx + vz * vz, u = ((d.x - camera.position.x) * vx + (d.z - camera.position.z) * vz) / l; return u > 0 && u < .95 && Math.abs((d.x - camera.position.x) * vz - (d.z - camera.position.z) * vx) / Math.sqrt(l) < d.r + .55 && d.h > camera.position.y * (1 - u); });
    d.up += (Number(!hides) - d.up) * ease(hides ? 9 : 5, dt); d.group.scale.y = Math.max(.03, d.up);
  }
  camera.fov = outside ? 38 : 40; camera.updateProjectionMatrix(); U.uSight.value.set(at.x, .95 + jumpY, at.z, outside ? 1 : .9);
  setLight(set.indoor ? INSIDE[morning ? 'morning' : 'dusk'] : morning ? MORNING : DUSK, light ? ease(4, dt) : 1); light = 1;
  if (set.window) { U.uWindow.value.set(set.window.x, set.window.y, set.window.w, set.window.h); U.uWindowZ.value = set.window.z; } else U.uWindow.value.z = 0;
  U.uWeave.value = 1e3; lamps(set); feet(seen); sunOn(set, lookAt.x, lookAt.z - (outside ? 2.5 : 0), outside ? high ? 19 : 13 : 10); set.update(clock);
  return {scene: set.scene, focus: eye.y, frog: frogSeen};
}

function hud(snap, action) {
  const field = mode === 'field', talk = field ? snap.dialogue : null, open = KNITTED.has(state.area), way = snap.objective.nextPoint, far = way ? Math.hypot(way.x - state.player.x, way.y - state.player.y) : Infinity;
  document.body.classList.toggle('in-battle', mode === 'fight'); setText('areaName', {bedroom: "Fae's bedroom", kitchen: 'Kitchen', plaza: 'Town Plaza'}[snap.area] ?? snap.areaName); setText('objective', snap.objective.label);
  const flowers = set?.flowers; $('blooms').hidden = !field || !flowers || !open; if (flowers) setText('bloomCount', `${flowers.count()} / ${flowers.all.length}`);
  $('arrow').hidden = !(field && open && way && snap.objective.reachable && !snap.objective.complete && !talk && far > 48); if (!$('arrow').hidden) $('arrow').style.transform = `rotate(${arrowAngle(way.x - state.player.x, way.y - state.player.y, yaw)}rad)`;
  const ask = field && open && snap.prompt && !talk && !snap.transition; $('prompt').hidden = !ask; if (ask) setText('action', `${{Look: 'Look at', Talk: 'Talk to'}[snap.prompt.verb] ?? snap.prompt.verb} ${snap.prompt.name}`);
  $('dialogue').hidden = !talk;
  if (talk) {
    const key = `${talk.speaker}|${talk.text}|${talk.ended}`; if (key !== dialogueKey) { dialogueKey = key; setText('speaker', talk.speaker || 'Cloverhollow'); setText('line', talk.text); setText('more', talk.choices.length ? 'Choose' : talk.ended ? 'Close' : 'More'); }
    const all = talk.choices.join('|'); if (all !== choicesKey) { choicesKey = all; choices = talk.choices.map(text => { const li = document.createElement('li'); li.textContent = text; return li; }); $('choices').replaceChildren(...choices); $('choices').hidden = !choices.length; } choices.forEach((li, i) => li.classList.toggle('on', i === talk.selected));
  }
  $('battlePanel').hidden = mode !== 'fight'; if (action) { $('calmFill').style.width = `${action.calm}%`; $('chargeFill').style.width = `${action.charge * 50}%`; setText('battleHelp', fight.done ? 'All that fizz, gone quiet.' : action.pulse?.phase === 'telegraph' ? 'Hop, or step out of the ring!' : document.documentElement.dataset.touch === 'on' ? 'Hold Attack to sing. Special spends one star.' : action.charge >= 1 ? 'Hold J to sing · K for a Star Chorus' : 'Hold J to sing · Space to hop'); $('starA').classList.toggle('on', action.charge >= 1); $('starB').classList.toggle('on', action.charge >= 2); }
  const lost = field && !open && !snap.transition; if ($('card').hidden === lost) { $('card').hidden = !lost; if (lost) { setText('cardTitle', snap.areaName); setText('cardBody', `${snap.objective.label} is the next stop on the real route, but it hasn't been knitted yet. This playtest covers the bedroom, the kitchen, the plaza and the Fountain Frog.`); } }
}
function pace(ms) { // drop fibres first, then pixels, before the frame rate suffers
  if (ms < 60) dt60 += (ms - dt60) * .05; if (HOLD || document.hidden || clock - (pace.at ?? 0) < 1.6) return; pace.at = clock; const was = quality;
  if (dt60 > 19.5) quality = Math.max(.3, quality - .12); else if (dt60 < 17.2 && quality < 1 && (pace.good = (pace.good ?? 0) + 1) > 5) { quality = Math.min(1, quality + .08); pace.good = 0; }
  if ((was < .5) !== (quality < .5) || (was < .8) !== (quality < .8)) resize();
}
function animate(now) {
  const real = now / 1000 - last, dt = clamp(real, 0, .08); last = now / 1000; clock += dt; U.uTime.value = clock; frames++;
  if (mode === 'field' && state.area === 'plaza') yaw += dt * 1.75 * (Number(keys.has('KeyQ')) - Number(keys.has('KeyE')));
  if (mode !== 'title') simulate(dt);
  const fading = mode === 'field' && state.transition ? state.transition.phase === 'out' ? 1 - Math.min(1, state.transition.elapsed / Math.max(1, world.tunables.doorFadeTicks)) : Math.min(1, state.transition.elapsed / Math.max(1, world.tunables.doorFadeTicks)) : 1;
  iris += clamp(irisGoal - iris, -dt * 2.6, dt * 1.9); if (afterIris && iris <= 0) { const work = afterIris; afterIris = null; irisGoal = 1; work(); }
  const shot = mode === 'title' ? drawTitle(dt) : mode === 'fight' ? drawFight(dt) : drawField(dt), film = lens.film; film.uFade.value = clamp(Math.min(iris, fading), 0, 1); film.uSoft.value = quality < .4 ? 0 : 1;
  camera.updateMatrixWorld(); U.uPixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (innerHeight * pixels);
  if (!NO_DRAW) { drawnHairs = thin(shot.scene, camera, quality); renderer.info.reset(); lens.draw(shot.scene, camera, shot.focus); pace(real * 1000); }
  sound.hum(mode === 'fight');
  const snap = snapshot(world, state, checkpointId); hud(snap, shot.action);
  window.__storyStats = {...snap, mode, yaw, high, jumpY, grounded, morning, bloomed, iris, busy: afterIris !== null || iris < 1, battle: mode === 'fight' || snap.battle, action: shot.action ?? null, frog: shot.frog ?? null, flowers: set?.flowers?.count() ?? 0,
    paint: {ms: dt60, quality, hairs: drawnHairs, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frames}};
  requestAnimationFrame(animate);
}

async function main() {
  try {
    const loaded = await loadStory(query.get('checkpoint') ?? 'new-game'); ({world, checkpoint, checkpointId} = loaded); state = cloneState(checkpoint);
    setText('loadText', 'Carding the wool…'); await new Promise(done => setTimeout(done, 30)); threadTextures(); resize();
    if (query.has('skip-title') || checkpointId !== 'new-game') { mode = 'field'; document.body.classList.remove('at-title'); }
    // Knit the next rooms while the title plays, so no door has to wait.
    $('loading').hidden = true; window.__story = {reset, checkpointId, set: () => set, supported: [...KNITTED], quality(n) { quality = n; resize(); }}; requestAnimationFrame(animate);
    const ahead = ['bedroom', 'kitchen', 'plaza']; const knit = () => { const id = ahead.shift(); if (!id) return; openSet(id); if (!NO_DRAW) renderer.compile(sets.get(id).scene, camera); setTimeout(knit, 400); }; setTimeout(knit, 900);
  } catch (error) { console.error(error); setText('loadText', `The wool tangled: ${error instanceof Error ? error.message : String(error)}`); }
}
main();
