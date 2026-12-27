import * as T from 'three';
import {RACCOON} from '../scene/combat.js';
import {ball, yarn} from './knit.js';
import {FUZZ, clamp, part, ringPoints} from './dolls.js';

// What a lullaby looks like in wool: yarn notes, a rainbow scarf of song, and
// red yarn rings laid on the grass before a pulse. It reads the fight's events
// and never changes it.
const NOTES = [0xe95c64, 0xf8aa27, 0x8fcf7a, 0x64b4d8, 0xb79ade, 0xff9ab0], AWAY = -9;
export function songFx(cast) {
  const scene = new T.Group(); scene.name = 'song'; scene.userData.live = true; cast.add(scene); const {x: X, z: Z} = RACCOON;
  const notes = Array.from({length: 12}, (_, i) => ({age: 1, life: 0, mesh: part(scene, [0, AWAY, 0], b => { b.add(ball(.13, .1, .1, 12), {color: NOTES[i % 6], turn: [0, 0, .4], ...FUZZ}); b.add(yarn([[.11, .02, 0], [.12, .42, 0], [.26, .3, 0]], .028, {ply: 2}), {color: NOTES[i % 6], kind: 'yarn'}); })}));
  const rings = Array.from({length: 6}, () => {
    const g = new T.Group(); scene.add(g); g.visible = false;
    return {g, edge: part(g, [0, 0, 0], b => b.add(yarn(ringPoints(1, [0, .06, 0], 30), .055, {closed: true, step: .09}), {color: 0xff5a4a, kind: 'yarn', hair: 700, len: .07, wide: .005})), inner: part(g, [0, 0, 0], b => b.add(yarn(ringPoints(1, [0, .07, 0], 30), .035, {closed: true, step: .09}), {color: 0xffd070, kind: 'glow'}))};
  });
  const puffs = Array.from({length: 30}, (_, i) => ({life: 0, v: new T.Vector3(), mesh: part(scene, [0, AWAY, 0], b => b.add(ball(.09, undefined, undefined, 8), {color: NOTES[i % 6], hair: 1500, len: .06}))}));
  const arc = part(scene, [0, 0, 0], b => { [0xe95c64, 0xf8aa27, 0xf7e08a, 0x8fcf7a, 0x64b4d8, 0xb79ade].forEach((c, i) => b.add(yarn(Array.from({length: 13}, (_, k) => [(i - 2.5) * .085, Math.sin(k / 12 * Math.PI) * (1.7 - i * .1) + k / 12 * 1.15 - i * .05, k / 12]), .05, {ply: 3, step: .03}), {color: c, kind: 'yarn', hair: 200, len: .06})); }); arc.visible = false; arc.rotation.order = 'YXZ'; arc.rotation.z = .55; // leans over, so it is a ribbon and not a pole from behind her
  let next = 0, puff = 0, sung = 0, cheer = 0, gap = 0;
  const burst = (x, y, z, n, force) => { for (let i = 0; i < n; i++) { const q = puffs[puff++ % puffs.length], a = i / n * 6.283 + x + puff; q.life = 1; q.mesh.position.set(x, y, z); q.v.set(Math.sin(a) * force, 2.4 + i % 3, Math.cos(a) * force); } };
  function clear() { sung = cheer = 0; arc.visible = false; for (const r of rings) r.g.visible = false; for (const n of notes) { n.life = 0; n.mesh.position.y = AWAY; } for (const q of puffs) { q.life = 0; q.mesh.position.y = AWAY; } }
  function hear(e, p) {
    if (e.type === 'note') { const n = notes[next++ % notes.length]; n.age = 0; n.life = e.life ?? .5; n.x = p.x; n.z = p.z; }
    else if (e.type === 'impact') burst(X, 1.5, Z, 2, 1.4);
    else if (e.type === 'special-start') sung = ['chorus', 'star-chorus', 'together'].includes(e.tag) ? 1 : sung;
    else if (e.type === 'special-hit') burst(X, 2.4, Z, 9, 3);
    else if (e.type === 'pulse-dodge') burst(p.x, .4, p.z, 4, 1.3);
    else if (e.type === 'pulse-hit') burst(p.x, .8, p.z, 6, 2.6);
    else if (e.type === 'pulse-burst') burst(e.x, .2, e.z, 7, 2.2);
    else if (e.type === 'second-wind') burst(X, 1.2, Z, 14, 3.4);
    else if (e.type === 'victory') { cheer = 1.8; burst(X, 1.5, Z, 20, 3.4); }
    else if (e.type === 'defeat' || e.type === 'withdraw') clear();
  }
  function update(dt, t, state, p, camera) {
    sung = Math.max(0, sung - dt * 1.15); for (const e of state.events ?? []) hear(e, p);
    const live = state.phase === 'calm', list = live ? state.pulses ?? [] : [], far = Math.hypot(p.x - X, p.z - Z) || 1, facing = Math.atan2(camera.position.x - X, camera.position.z - Z);
    notes.forEach((n, i) => { if (!n.life) return; n.age += dt; const u = n.age / n.life; if (u >= 1 || sung > .2) { n.life = 0; n.mesh.position.y = AWAY; return; } n.mesh.position.set(n.x + (X - n.x) * u, 1.25 + 1.2 * Math.sin(Math.PI * u) + u * .2, n.z + (Z - n.z) * u); n.mesh.rotation.set(0, facing, Math.sin(t * 14 + i) * .5); n.mesh.scale.setScalar(1.5 * Math.min(1, u * 5 + .3)); });
    rings.forEach((r, i) => { const q = list[i]; r.g.visible = Boolean(q); if (!q) return; r.g.position.set(q.x, 0, q.z); const s = q.phase === 'burst' ? q.radius * (1 + (q.age - q.telegraph) * 1.2) : q.radius, w = Math.max(.05, q.radius * q.progress); r.edge.scale.set(s, 1 + .5 * Math.sin(t * 20) * q.progress, s); r.inner.scale.set(w, 1, w); r.g.rotation.y = t * .7; });
    arc.visible = sung > .02; if (arc.visible) { const grow = Math.min(1, (1 - sung) * 3.6); arc.position.set(p.x + (X - p.x) * .55 / far, 1.3, p.z + (Z - p.z) * .55 / far); arc.rotation.y = Math.atan2(X - p.x, Z - p.z); arc.scale.set(1, Math.max(.01, Math.min(1, sung * 4) * grow), Math.max(.01, (far - .7) * grow)); }
    for (const q of puffs) if (q.life > 0) { q.life -= dt * 1.1; q.v.y -= 7 * dt; q.mesh.position.addScaledVector(q.v, dt); if (q.mesh.position.y < .08) { q.mesh.position.y = .08; q.v.y *= -.4; } q.mesh.scale.setScalar(clamp(q.life * 2.4, .001, 1)); if (q.life <= 0) q.mesh.position.y = AWAY; }
    if (cheer > 0) { cheer -= dt; gap -= dt; if (gap <= 0) { gap = .2; burst(X, 1.6, Z, 4, 2.4); burst(p.x, 1.6, p.z, 3, 2); } }
  }
  return {update, clear};
}
