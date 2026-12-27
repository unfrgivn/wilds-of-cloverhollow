import * as T from 'three';
import {RACCOON, combatView, createCombat, stepCombat} from '../combat.js';
import {FIXED_STEP, moveInput} from '../campaign-math.js';
import {Batch, ball, yarn} from './knit.js';
import {FUZZ, clamp, doll, ease, frog, part, pet, ringPoints} from './dolls.js';
import {meadow} from './sets.js';

// The same calming rules as the campaign, sung in the hoop meadow. The rules
// keep their own origin; here the frog sits at zero.
const REACH = 8.4, NOTES = [0xe95c64, 0xf8aa27, 0x8fcf7a, 0x64b4d8, 0xb79ade, 0xff9ab0];
export function createFight({onEvent}) {
  const set = meadow(), {scene} = set, fae = doll(scene, 'fae'), cat = pet(scene, 'maddie'), foe = frog(scene), p = fae.pos; foe.root.scale.setScalar(1.7);
  const notes = Array.from({length: 10}, (_, i) => { const g = part(scene, [0, -9, 0], b => { b.add(ball(.13, .1, .1, 12), {color: NOTES[i % 6], turn: [0, 0, .4], ...FUZZ}); b.add(yarn([[.11, .02, 0], [.12, .42, 0], [.26, .3, 0]], .028, {ply: 2}), {color: NOTES[i % 6], kind: 'yarn'}); }); return g; });
  const rings = Array.from({length: 4}, () => { const g = new T.Group(); scene.add(g); g.visible = false; const edge = part(g, [0, 0, 0], b => b.add(yarn(ringPoints(1, [0, .06, 0], 30), .055, {closed: true, step: .09}), {color: 0xff5a4a, kind: 'yarn', hair: 700, len: .07, wide: .005})); const inner = part(g, [0, 0, 0], b => b.add(yarn(ringPoints(1, [0, .07, 0], 30), .035, {closed: true, step: .09}), {color: 0xffd070, kind: 'glow'})); return {g, edge, inner}; });
  const puffs = Array.from({length: 26}, (_, i) => ({life: 0, v: new T.Vector3(), mesh: part(scene, [0, -9, 0], b => b.add(ball(.09, undefined, undefined, 8), {color: NOTES[i % 6], hair: 1500, len: .06}))}));
  const arc = part(scene, [0, -20, 0], b => { [0xe95c64, 0xf8aa27, 0xf7e08a, 0x8fcf7a, 0x64b4d8, 0xb79ade].forEach((c, i) => b.add(yarn(Array.from({length: 13}, (_, k) => [(i - 2.5) * .02, Math.sin(k / 12 * Math.PI) * (1.7 - i * .1) + k / 12 * 1.15 - i * .05, k / 12]), .05, {ply: 3, step: .03}), {color: c, kind: 'yarn', hair: 200, len: .06})); });
  let combat = createCombat(), vx = 0, vz = 0, oldX = 0, oldZ = 0, swing = 0, lean = 1, flinch = 0, hurt = 0, pop = 0, sung = 0, won = 0, puff = 0;
  const burst = (x, y, z, n, force) => { for (let i = 0; i < n; i++) { const q = puffs[puff++ % puffs.length], a = i / n * 6.283 + x; q.life = 1; q.mesh.position.set(x, y, z); q.v.set(Math.sin(a) * force, 2.4 + i % 3, Math.cos(a) * force); } };
  function hold() { const far = Math.hypot(p.x, p.z) || 1, r = clamp(far, 1.9, REACH); p.x *= r / far; p.z *= r / far; }
  return {
    set, scene, get over() { return won > 2.6; }, get done() { return won > 0; },
    start(rules) { combat = createCombat(rules); p.set(-3.1, 0, 2.6); oldX = p.x; oldZ = p.z; cat.pos.set(-4.4, 0, 3); fae.reset(); cat.reset(); foe.reset(); foe.pos.set(0, 0, 0); vx = vz = swing = flinch = hurt = pop = sung = won = 0; for (const n of notes) n.position.y = -9; for (const q of puffs) { q.life = 0; q.mesh.position.y = -9; } },
    tick(dx, dy, y, primary, special) {
      if (won) { p.y = y; return null; }
      const c = Math.cos(swing), n = Math.sin(swing), move = moveInput(dx * c + dy * n, dy * c - dx * n), grip = 1 - Math.exp(-FIXED_STEP * (move.x || move.y ? 20 : 26));
      vx += (move.x * 5 - vx) * grip; vz += (move.y * 5 - vz) * grip; p.x += vx * FIXED_STEP; p.z += vz * FIXED_STEP; p.y = y; hold();
      const result = stepCombat(combat, FIXED_STEP, {x: p.x + RACCOON.x, y, z: p.z + RACCOON.z}, {primary, special}); combat = result.state;
      for (const e of result.events) {
        if (e.type === 'pulse-hit') { p.x = e.toX - RACCOON.x; p.z = e.toZ - RACCOON.z; vx = vz = 0; hurt = 1; hold(); }
        else if (e.type === 'impact') { flinch = Math.max(flinch, .5); foe.kick(-1.2); burst(0, 1.5, 0, 2, 1.4); }
        else if (e.type === 'special-hit') { flinch = 1; foe.kick(-3); burst(0, 2.4, 0, 9, 3); }
        else if (e.type === 'special-start') sung = 1;
        else if (e.type === 'pulse-burst') { pop = 1; burst(e.x - RACCOON.x, .2, e.z - RACCOON.z, 7, 2.2); }
        else if (e.type === 'victory') { won = .001; burst(0, 1.5, 0, 20, 3.4); }
        onEvent(e, e.x === undefined ? 0 : e.x - RACCOON.x, e.z === undefined ? 0 : e.z - RACCOON.z);
      }
      return result.outcome;
    },
    draw(camera, t, dt, vy) {
      flinch = Math.max(0, flinch - dt * 3); hurt = Math.max(0, hurt - dt * 1.6); pop = Math.max(0, pop - dt * 2.6); sung = Math.max(0, sung - dt * 1.15); if (won) won += dt;
      const v = combatView(combat), toward = (x, z) => { const yaw = Math.atan2(-x, -z), turn = Math.atan2(Math.sin(swing - yaw), Math.cos(swing - yaw)); return yaw + Math.sign(turn) * Math.min(1.1, Math.max(0, Math.abs(turn) - .55)); };
      fae.draw(p.x - oldX, p.z - oldZ, t, dt, {grounded: p.y === 0, vy, attackPose: v.attackPose, specialPose: Math.max(v.specialPose, won ? .6 : 0), faceYaw: toward(p.x, p.z), happy: won > 0, still: v.attackPose > .2}); fae.root.rotation.z = Math.sin(t * 26) * .2 * hurt; oldX = p.x; oldZ = p.z;
      const far = Math.hypot(p.x, p.z) || 1, hx = p.x + p.x / far * 1.15 + p.z / far * .7, hz = p.z + p.z / far * 1.15 - p.x / far * .7, k = ease(6, dt), cx = cat.pos.x, cz = cat.pos.z; cat.pos.x += (hx - cx) * k; cat.pos.z += (hz - cz) * k; cat.draw(cat.pos.x - cx, cat.pos.z - cz, t, dt, {faceYaw: toward(cat.pos.x, cat.pos.z), happy: won > 0});
      foe.draw(t, won ? 1 : v.calm / 100, {x: p.x, z: p.z, charge: v.pulse?.phase === 'telegraph' ? v.pulse.progress : 0, pop, flinch, dt});
      notes.forEach((g, i) => { const n = combat.notes.find(q => q.id % notes.length === i); if (!n || won || sung > .2) { g.position.y = -9; return; } const u = n.age / n.life, x = n.fromX - RACCOON.x, z = n.fromZ - RACCOON.z; g.position.set(x * (1 - u), 1.25 + 1.5 * Math.sin(Math.PI * u) * .8 + u * .2, z * (1 - u)); g.rotation.set(0, swing, Math.sin(t * 14 + i) * .5); g.scale.setScalar(1.5 * Math.min(1, u * 5 + .3)); });
      rings.forEach((r, i) => { const q = won ? undefined : v.pulses[i]; r.g.visible = !!q; if (!q) return; r.g.position.set(q.x - RACCOON.x, 0, q.z - RACCOON.z); const s = q.phase === 'burst' ? q.radius * (1 + (q.age - q.telegraph) * 1.2) : q.radius; r.edge.scale.set(s, 1 + .5 * Math.sin(t * 20) * q.progress, s); const w = Math.max(.05, q.radius * q.progress); r.inner.scale.set(w, 1, w); r.g.rotation.y = t * .7; });
      arc.visible = sung > .02; if (arc.visible) { const grow = Math.min(1, (1 - sung) * 3.6), fade = Math.min(1, sung * 4); arc.position.set(p.x * (1 - .55 / far), 1.3, p.z * (1 - .55 / far)); arc.rotation.y = Math.atan2(-p.x, -p.z); arc.scale.set(1, fade, Math.max(.01, (far - .7) * grow)); }
      for (const q of puffs) if (q.life > 0) { q.life -= dt * 1.1; q.v.y -= 7 * dt; q.mesh.position.addScaledVector(q.v, dt); if (q.mesh.position.y < .08) { q.mesh.position.y = .08; q.v.y *= -.4; } q.mesh.scale.setScalar(Math.max(.001, Math.min(1, q.life * 2.4))); if (q.life <= 0) q.mesh.position.y = -9; }
      const across = -p.x * Math.cos(swing) + p.z * Math.sin(swing), mx = p.x / 2, mz = p.z / 2, reach = Math.max(9.4 + Math.abs(p.z) * .55, (Math.abs(across) + 4.8) * 1.5 / camera.aspect);
      if (Math.abs(across) > 1.2) lean = Math.sign(across);
      const want = clamp(1 - Math.asin(Math.min(1, Math.abs(p.x) / far)), 0, 1) * lean * (p.z > 0 ? 1 : -1); swing += (want - swing) * ease(2.2, dt);
      const pitch = .27, flat = reach * Math.cos(pitch); camera.position.set(mx + Math.sin(swing) * flat, 1.2 + reach * Math.sin(pitch), mz + Math.cos(swing) * flat); camera.lookAt(mx, 1.55, mz);
      if (hurt > .55) { camera.position.x += Math.sin(t * 61) * .14 * (hurt - .55); camera.position.y += Math.cos(t * 53) * .1 * (hurt - .55); }
      return {view: {...v, id: 'fountain-frog', x: p.x, z: p.z}, focus: reach, feet: [[p.x, p.y, p.z, .34], [cat.pos.x, 0, cat.pos.z, .34], [0, 0, 0, .85]], centre: [mx, mz]};
    },
  };
}
