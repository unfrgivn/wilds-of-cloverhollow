import * as T from 'three';
import {ARENA_RADIUS, RACCOON} from './combat.js';
import {brushRingArt, bubbleArt, cutout, fleckArt, glaze, noteArt, splashArt, starArt, staveArt, TUNES, washArt} from './song-art.js';

const tau = Math.PI * 2, clamp = T.MathUtils.clamp, ease = k => 1 - (1 - k) ** 3;
const GOLD = 0xf7c75a, CORAL = 0xee6f5b, MINT = 0x6fc79f, ROSE = 0xee8aa6, SKY = 0x83bbe6;
const PETALS = [0xf7c75a, 0xf59ab2, 0x9bdcbc, 0x98c8f0, 0xc6aaf0, 0xfff4dc];

// The look of a sung battle. Purely presentational: it reads combat events and
// state and never changes gameplay. Everything is pooled.
export function combatFx(scene) {
  let seed = 20261222, singing = 0, drip = 0, head = 0, fade = 0, chorus = 0, cheer = 0, cheerGap = 0;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const group = new T.Group(); group.name = 'lullaby-fx'; group.userData.live = true; scene.add(group);
  const card = new T.PlaneGeometry(1, 1), flat = new T.PlaneGeometry(2, 2).rotateX(-tau / 4), facing = new T.Quaternion();
  const put = (geometry, material, order = 0) => { const mesh = new T.Mesh(geometry, material); mesh.visible = false; mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); return mesh; };

  // The edge of the clearing only shows itself when Fae nears it.
  const edge = put(flat, glaze(brushRingArt(), GOLD, 0), 2); edge.position.set(RACCOON.x, .045, RACCOON.z); edge.scale.setScalar(ARENA_RADIUS * 1.06);

  // A pulse: the fizzer lobs a soda bubble, its puddle fills, and it pops.
  const pulses = Array.from({length: 6}, (_, i) => ({puddle: put(flat, glaze(washArt(), CORAL, .6), 3), fill: put(flat, glaze(washArt(), CORAL, .8), 4), rim: put(flat, glaze(brushRingArt(), CORAL, 1), 5), splash: put(flat, glaze(splashArt(), CORAL, 1), 6), bubble: put(card, cutout(bubbleArt())), turn: i * 1.9}));
  const hidePulse = set => { for (const key of ['puddle', 'fill', 'rim', 'splash', 'bubble']) set[key].visible = false; };
  function drawPulse(set, pulse, i, t) {
    const R = pulse.radius, warn = pulse.phase === 'telegraph', y = .05 + i * .006, {puddle, fill, rim, splash, bubble} = set;
    puddle.visible = fill.visible = bubble.visible = warn; rim.visible = true; splash.visible = !warn;
    for (const m of [puddle, fill, rim, splash]) { m.position.set(pulse.x, y, pulse.z); m.rotation.y = set.turn; }
    if (warn) {
      const k = clamp(pulse.progress, 0, 1), beat = .5 + .5 * Math.sin(k * k * 34), grow = ease(clamp(k * 6, 0, 1));
      puddle.scale.setScalar(R * 1.09 * grow); puddle.material.opacity = .5; fill.scale.setScalar(Math.max(.05, R * 1.06 * k)); fill.material.opacity = .45 + .4 * k;
      rim.scale.setScalar(R * 1.07 * grow * (1 + .025 * beat * k)); rim.rotation.y = set.turn + t * .5; rim.material.opacity = 1; rim.material.color.setHex(k > .72 && beat > .5 ? 0xd9403f : CORAL);
      // From the corner of the mouth, so the face stays clear, over in a high arc, down on the middle of the puddle as it pops.
      const size = .2 + .64 * ease(k), wob = .07 * Math.sin(t * 19);
      bubble.position.set(T.MathUtils.lerp(RACCOON.x + side0.x, pulse.x, k), .85 + 2.5 * 4 * k * (1 - k) * .62 - .55 * k * k, T.MathUtils.lerp(RACCOON.z + side0.z, pulse.z, k)); bubble.scale.set(size * (1 + wob), size * (1 - wob), 1); bubble.quaternion.copy(facing);
      if (k > .06 && rnd() < .35) fleck(bubble.position.x, bubble.position.y - size * .4, bubble.position.z, (rnd() - .5) * .5, .3, (rnd() - .5) * .5, 0xd9c2f0, .13 + rnd() * .1, .45, {gravity: 1});
    } else {
      const k = clamp((pulse.age - pulse.telegraph) / pulse.burst, 0, 1), color = pulse.hit ? CORAL : MINT;
      rim.scale.setScalar(R * (1.05 + .3 * ease(k))); splash.scale.setScalar(R * (.95 + .75 * ease(k))); for (const m of [rim, splash]) { m.material.color.setHex(color); m.material.opacity = (1 - k) ** .8; }
    }
  }

  const rings = Array.from({length: 10}, (_, i) => ({mesh: put(flat, glaze(i % 2 ? brushRingArt() : washArt(), 0xffffff, 0), 4), active: false}));
  function ring(x, z, color, {from = .3, to = 2, life = .5, opacity = .8, delay = 0, wash = false} = {}) {
    const pool = rings.filter((_, i) => (i % 2 === 0) === wash), slot = pool.find(r => !r.active) ?? pool[0];
    Object.assign(slot, {active: true, age: -delay, life, from, to, opacity}); slot.mesh.material.color.setHex(color); slot.mesh.position.set(x, .08 + rnd() * .02, z); slot.mesh.rotation.y = rnd() * tau; slot.mesh.visible = false;
  }

  const flecks = Array.from({length: 60}, (_, i) => { const m = i < 48 ? cutout(fleckArt(i)) : cutout(starArt(i)); return {mesh: put(card, m), star: i >= 48, active: false}; });
  function fleck(x, y, z, vx, vy, vz, color, size, life, {gravity = 5, spin = 3, drag = .8, star = false} = {}) {
    const pool = flecks.filter(f => f.star === star), slot = pool.find(f => !f.active) ?? pool.reduce((a, b) => a.age / a.life > b.age / b.life ? a : b);
    Object.assign(slot, {active: true, age: 0, life, vx, vy, vz, gravity, spin, size, drag, turn: rnd() * tau}); slot.mesh.position.set(x, y, z); if (!star) slot.mesh.material.color.setHex(color);
  }
  function burst(x, y, z, {count = 6, colors = PETALS, speed = 2.2, up = 2.4, gravity = 5, size = .2, life = .6, drag = .8, star = 0} = {}) {
    for (let i = 0; i < count; i++) { const a = (i + rnd() * .7) / count * tau, s = speed * (.5 + .5 * rnd()); fleck(x + Math.cos(a) * .2, y + (rnd() - .5) * .3, z + Math.sin(a) * .2, Math.cos(a) * s, up * (.4 + .8 * rnd()), Math.sin(a) * s, colors[Math.floor(rnd() * colors.length)], size * (.7 + .6 * rnd()), life * (.7 + .45 * rnd()), {gravity, drag, spin: (rnd() - .5) * 9, star: i < star}); }
  }

  // The song: a stave of wet colour from Fae's mouth to the fizzer's crown.
  const STEPS = 72, at = new Float32Array((STEPS + 1) * 6), uv = new Float32Array((STEPS + 1) * 4), index = [], wet = new T.BufferGeometry();
  for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  wet.setIndex(index); wet.setAttribute('position', new T.BufferAttribute(at, 3)); wet.setAttribute('uv', new T.BufferAttribute(uv, 2));
  const stave = put(wet, glaze(staveArt(), 0xffffff, .95), 7), mouth = new T.Vector3(), here = new T.Vector3(), next = new T.Vector3(), side = new T.Vector3(), eye = new T.Vector3(), side0 = new T.Vector3(), far = new T.Vector3(); // far: level, toward the reader
  // Up from her mouth on her own side, then over and down onto the crown of the
  // fizzer's head. It keeps to the far side, so it never crosses a face.
  function along(u, t, out) {
    const j = 1 - u, ex = RACCOON.x, ez = RACCOON.z, back = 1.1, sway = Math.sin(Math.PI * u) * .13 * Math.sin(u * 9 - t * 5), away = Math.min(1, Math.hypot(mouth.x - ex, mouth.z - ez) / 5);
    const ax = mouth.x + (ex - mouth.x) * .16 - far.x * back * away, az = mouth.z + (ez - mouth.z) * .16 - far.z * back * away, bx = mouth.x + (ex - mouth.x) * .72 - far.x * back, bz = mouth.z + (ez - mouth.z) * .72 - far.z * back;
    const c0 = j * j * j, c1 = 3 * j * j * u, c2 = 3 * j * u * u, c3 = u * u * u;
    return out.set(c0 * mouth.x + c1 * ax + c2 * bx + c3 * ex, c0 * mouth.y + c1 * 2.5 + c2 * 3.7 + c3 * 1.62 + sway, c0 * mouth.z + c1 * az + c2 * bz + c3 * ez);
  }
  function drawStave(dt, t, p, camera) {
    const on = singing > 0; singing -= dt; head = on ? Math.min(1, head + dt * 6) : head; fade = on ? 1 : fade - dt * 5;
    if (fade <= 0) { stave.visible = false; if (!on) head = 0; return; }
    stave.visible = true; const wide = (.27 + .2 * chorus) * fade; // it thins out all at once, never cut from her
    for (let i = 0; i <= STEPS; i++) {
      const u = head * i / STEPS; along(u, t, here); along(u + .004, t, next); eye.copy(camera.position).sub(here); side.copy(next).sub(here).cross(eye).normalize();
      const w = wide * Math.min(1, u * 5 + .1) * Math.min(1, (head - u) * 9 + .3);
      at.set([here.x + side.x * w, here.y + side.y * w, here.z + side.z * w, here.x - side.x * w, here.y - side.y * w, here.z - side.z * w], i * 6); uv.set([u * 3.2 - t * 1.4, 1, u * 3.2 - t * 1.4, 0], i * 4);
    }
    // Where it lands it keeps splashing, so the reader sees it reach the fizzer.
    drip += on && head >= 1 ? dt : 0; if (drip > .045) { drip = 0; along(1, t, here); const a = rnd() * tau; fleck(here.x + far.x * .3, here.y, here.z + far.z * .3, Math.cos(a) * 1.9, 1.2 + rnd() * 1.6, Math.sin(a) * 1.9, new T.Color(TUNES[Math.floor(rnd() * 6)]).getHex(), .26 + rnd() * .2, .55, {gravity: 5}); }
    wet.attributes.position.needsUpdate = wet.attributes.uv.needsUpdate = true;
  }
  const notes = Array.from({length: 12}, (_, i) => ({mesh: put(card, cutout(noteArt(i))), kind: i % 6, active: false}));
  function drawNotes(dt, t) {
    for (const n of notes) {
      if (!n.active) continue; n.age += dt; const k = n.age / n.life; if (k >= 1) { n.active = false; n.mesh.visible = false; continue; }
      along(k, t, here); const size = .78 * Math.min(1, .35 + k * 4); n.mesh.position.copy(here); n.mesh.position.y += .16; n.mesh.scale.setScalar(size * (1 + .1 * Math.sin(t * 24 + n.kind))); n.mesh.quaternion.copy(facing); n.mesh.rotateZ(.28 * Math.sin(t * 9 + n.kind * 2)); n.mesh.visible = true;
    }
  }

  function bloom(x, z, p) {
    chorus = 1; ring(x, z, GOLD, {from: .6, to: 5.6, life: .8, opacity: .75, wash: true}); ring(x, z, ROSE, {from: .4, to: 4.4, life: .9, delay: .08, opacity: .95}); ring(x, z, SKY, {from: .3, to: 3.2, life: 1, delay: .17, opacity: .95}); ring(x, z, GOLD, {from: .3, to: 6.4, life: .75, opacity: 1});
    burst(x, 1.1, z, {count: 22, speed: 4.8, up: 5, gravity: 4, size: .34, life: 1.15, drag: .7, star: 9}); if (p) ring(p.x, p.z, GOLD, {from: .3, to: 1.6, life: .5});
  }
  const HEARD = {
    note(e) { singing = .5; const n = notes.find(m => !m.active && m.kind === e.color % 6) ?? notes.find(m => !m.active); if (n) Object.assign(n, {active: true, age: 0, life: e.life}); },
    impact(e) { const color = new T.Color(TUNES[(e.color ?? 0) % 6]).getHex(), x = e.x ?? RACCOON.x, z = e.z ?? RACCOON.z, a = Math.atan2(mouth.z - z, mouth.x - x); ring(x, z, color, {from: .6, to: 2.1, life: .42, opacity: .95}); burst(x + Math.cos(a) * .3, 2, z + Math.sin(a) * .3, {count: 9, colors: [color, 0xfff4dc, color, GOLD], speed: 2.5, up: 2.8, gravity: 5, size: .32, life: .65, drag: 1, star: 1}); },
    'special-start'(e, p) { singing = .7; chorus = 1; ring(p.x, p.z, GOLD, {from: .3, to: 1.7, life: .42, wash: true}); ring(p.x, p.z, ROSE, {from: .2, to: 1.3, life: .36, delay: .05}); burst(p.x, .6, p.z, {count: 7, speed: .9, up: 3, gravity: 1, size: .26, life: .7, star: 4}); },
    'special-hit'(e, p) { bloom(e.x ?? RACCOON.x, e.z ?? RACCOON.z, p); },
    'pulse-dodge'(e, p) { ring(p.x, p.z, MINT, {from: .3, to: 1.25, life: .34, opacity: .9}); burst(p.x, .5, p.z, {count: 6, colors: [MINT, GOLD, 0xfff4dc], speed: 1.4, up: e.jump ? 3.4 : 2.2, gravity: 4, size: .18, life: .55}); },
    'pulse-hit'(e, p) { ring(p.x, p.z, CORAL, {from: .4, to: 1.7, life: .42, wash: true}); burst(p.x, .8, p.z, {count: 6, colors: [CORAL, 0xf7b08e, 0xfff4dc], speed: 3.2, up: 1.6, gravity: 7, size: .2, life: .45}); },
    'pulse-burst'(e) { burst(e.x, .25, e.z, {count: 7, colors: [0xc6aaf0, 0xe3c8ff, e.hit ? CORAL : MINT], speed: 2.6, up: 3.2, gravity: 8, size: .2, life: .5}); },
    'second-wind'(e) { for (const [to, delay] of [[3.4, 0], [4.8, .12], [6.2, .24]]) ring(e.x, e.z, CORAL, {from: .5, to, life: .75, opacity: .95, delay}); burst(e.x, 1.2, e.z, {count: 12, colors: [CORAL, 0xb48ae8, GOLD], speed: 3.4, up: 4, size: .26, life: .8}); },
    victory(e, p) { cheer = 1.8; cheerGap = 0; bloom(RACCOON.x, RACCOON.z, p); },
    withdraw: clear, defeat: clear,
  };
  function clear() {
    singing = head = chorus = cheer = fade = 0; stave.visible = false; pulses.forEach(hidePulse);
    for (const o of [...notes, ...rings, ...flecks]) { o.active = false; o.mesh.visible = false; }
  }

  function update(dt, t, state, p, camera) {
    dt = clamp(Number(dt) || 0, 0, .1); facing.copy(camera.quaternion); const dx = RACCOON.x - p.x, dz = RACCOON.z - p.z, gap = Math.hypot(dx, dz) || 1; far.set(camera.matrixWorld.elements[8], 0, camera.matrixWorld.elements[10]).normalize(); mouth.set(p.x + dx / gap * .15 + far.x * .22, (p.y || 0) + 1.15, p.z + dz / gap * .15 + far.z * .22);
    { const s = Math.sign(dx * far.z - dz * far.x) || 1; side0.set(-far.z * s, 0, far.x * s).multiplyScalar(.95).addScaledVector(far, .4); } // the side of the fizzer Fae stands on
    chorus = Math.max(0, chorus - dt * 1.3); for (const e of state.events ?? []) HEARD[e.type]?.(e, p);
    const live = state.phase === 'calm', near = live ? clamp((gap - (ARENA_RADIUS - 2.4)) / 2, 0, 1) : 0; edge.visible = near > 0; edge.material.opacity = near * .5;
    const list = live ? state.pulses ?? [] : []; pulses.forEach((set, i) => { if (list[i]) drawPulse(set, list[i], i, t); else hidePulse(set); });
    drawStave(dt, t, p, camera); drawNotes(dt, t);
    for (const r of rings) {
      if (!r.active) continue; r.age += dt; if (r.age < 0) continue; const k = r.age / r.life; if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.visible = true; r.mesh.scale.setScalar(r.from + (r.to - r.from) * ease(k)); r.mesh.material.opacity = r.opacity * (1 - k) ** .9;
    }
    for (const f of flecks) {
      if (!f.active) continue; f.age += dt; const k = f.age / f.life; if (k >= 1) { f.active = false; f.mesh.visible = false; continue; }
      const damp = Math.exp(-f.drag * dt), m = f.mesh; f.vy -= f.gravity * dt; f.vx *= damp; f.vz *= damp; m.position.x += f.vx * dt; m.position.y += f.vy * dt; m.position.z += f.vz * dt; if (m.position.y < .1 && f.vy < 0) { m.position.y = .1; f.vy *= -.3; f.vx *= .6; f.vz *= .6; }
      // Paper does not fade; it gets smaller and is gone.
      m.visible = true; m.scale.setScalar(f.size * Math.min(1, .4 + f.age * 9) * Math.min(1, (1 - k) * 2.6)); m.quaternion.copy(facing); m.rotateZ(f.turn + f.spin * f.age);
    }
    if (cheer > 0) { cheer -= dt; cheerGap -= dt; if (cheerGap <= 0) { cheerGap = .15; const near = rnd() > .5; burst(near ? p.x : RACCOON.x, 1.3 + rnd() * .8, near ? p.z : RACCOON.z, {count: 4, speed: 2.4, up: 3, gravity: 2.4, size: .26, life: .9, star: 1}); } }
  }
  return {update, clear};
}
