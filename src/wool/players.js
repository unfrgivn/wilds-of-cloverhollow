import * as T from 'three';
import {CAST} from './cast.js';
import {doll, frog, pet} from './dolls.js';
import {createSmallCritter} from '../scene/small-critters.js';
import {fleece} from './fleece.js';

// One place that decides what anybody looks like, in the field and in a fight.
const HOOD_UP = {back: 0, reach: 0, wipe: 0, don: 0, glasses: 0};
const FUR = {hair: 1500, len: .045, wide: .0042}, unit = v => Math.max(0, Math.min(1, v ?? 0));
export function critterKind(species) { return species === 'frog' ? 'frog' : species === 'raccoon' || species === 'cat' ? 'pet' : CAST[species] ? 'person' : 'small'; }
export function createCritterModel(species, scene) {
  const kind = critterKind(species), wild = calm => 1 - unit(calm);
  if (kind === 'frog') { const f = frog(scene); f.root.scale.setScalar(1.15); return {root: f.root, kind, draw(t, calm, o = {}) { const p = o.pulse; f.draw(t, unit(calm), {x: o.x ?? 0, z: o.z ?? 1, dt: o.dt, charge: p?.phase === 'telegraph' ? p.progress : 0, pop: p?.phase === 'burst' ? o.gulp ?? 0 : 0, flinch: o.swoon ?? 0}); }}; }
  if (kind === 'small') { const model = createSmallCritter(species, scene); model.root.traverse(o => { if (o.isMesh) o.castShadow = !o.material.transparent; }); fleece(model.root, 15000, FUR); model.root.traverse(o => { o.userData.groomed = true; }); return model; }
  const model = kind === 'pet' ? pet(scene, species) : doll(scene, species);
  return {root: model.root, kind, draw(t, calm, {x = 0, z = 1, dt = 1 / 60, specialPose = 0, gulp = 0, hood = HOOD_UP} = {}) { model.draw(0, 0, t, dt, {faceYaw: Math.atan2(x, z), wild: wild(calm), sit: kind === 'pet' && unit(calm) > .99, sing: gulp * .8, specialPose: specialPose * .4, hood, happy: unit(calm) > .99 && Math.sin(t * .8) > .6}); }};
}

// Fae, and whoever walks with her.
export const actor = (scene, id) => id === 'maddie' ? pet(scene, id) : doll(scene, id);
export function companion(scene, {id, species}) {
  if (!species) return actor(scene, id);
  const root = new T.Group(); scene.add(root); const model = createCritterModel(species, root), size = model.root.scale.x * .72; model.root.scale.setScalar(size);
  return {root, pos: root.position, reset() {}, draw(dx, dz, t, dt = 1 / 60) { const moving = Math.hypot(dx, dz) > 1e-4; model.root.position.y = moving ? Math.abs(Math.sin(t * 9)) * .09 : 0; model.draw(t, 1, {x: moving ? dx : 0, z: moving ? dz : 1, dt}); }};
}
export function fieldAnimal(species, scene, indoor) {
  const model = createCritterModel(species, scene), {root} = model; if (model.kind !== 'person') root.scale.multiplyScalar(indoor ? .8 : 1);
  return {root, kind: model.kind, update(t, calm, x, z, dt, hood, fly = 0) { model.draw(t, calm ? 1 : 0, {x, z, dt, hood, fly}); }};
}

const YAW = {down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2};
// The people of an area, moved by the game's own rules. `toWorld` lands authored
// pixels inside `scene`, which may be a room drawn at its own scale.
export function createCrowd(scene, area, toWorld, styles = {}, nudge = {}) {
  const groups = new Map(), sx = scene.scale.x, sz = scene.scale.z; let last = 0;
  for (const npc of area.npcs ?? []) {
    if (npc.id === 'bus-stop') continue; // a place to look at, not a person
    const animal = npc.id.startsWith('sanctuary-') ? npc.id.slice(10) : null, g = new T.Group(); g.scale.set(1 / sx, 1, 1 / sz); g.visible = false; scene.add(g);
    const model = animal ? createCritterModel(animal === 'pup' ? 'pup' : animal, g) : doll(g, npc.id, styles[npc.id]), [ox, oz] = nudge[npc.id] ?? [0, 0], p = toWorld(npc.point.x, npc.point.y);
    g.position.set(p.x + ox, 0, p.z + oz); g.userData.npcId = npc.id; groups.set(npc.id, {g, body: model.root, model, animal, ox, oz, tx: p.x + ox, tz: p.z + oz, yaw: YAW[npc.facing] ?? 0, fresh: true, phase: groups.size * 1.4});
  }
  return {
    groups,
    setNpc(id, px, py, facing) { const n = groups.get(id); if (!n) return; const p = toWorld(px, py); n.tx = p.x + n.ox; n.tz = p.z + n.oz; if (YAW[facing] !== undefined) n.yaw = YAW[facing]; n.g.visible = true; },
    hideNpcs() { for (const n of groups.values()) n.g.visible = false; },
    // Whoever Fae walks up to looks round and waves now and then.
    update(t, fae) {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t;
      for (const n of groups.values()) {
        if (!n.g.visible) { n.fresh = true; continue; }
        const k = n.fresh ? 1 : 1 - Math.exp(-dt * 9), at = n.g.position, x = at.x, z = at.z; at.x += (n.tx - x) * k; at.z += (n.tz - z) * k; const dx = n.fresh ? 0 : (at.x - x) * sx, dz = n.fresh ? 0 : (at.z - z) * sz; n.fresh = false;
        const fx = fae ? fae.x - at.x * sx : 9, fz = fae ? fae.z - at.z * sz : 9, near = Math.hypot(fx, fz) < 2.6, still = Math.hypot(dx, dz) < 1e-4;
        if (n.animal) n.model.draw(t + n.phase, 1, {x: near ? fx : Math.sin(n.yaw), z: near ? fz : Math.cos(n.yaw), dt}); else n.model.draw(dx, dz, t, dt, {faceYaw: near && still ? Math.atan2(fx, fz) : n.yaw, wave: near && still && (t + n.phase) % 9 < 1.3});
      }
    },
  };
}
