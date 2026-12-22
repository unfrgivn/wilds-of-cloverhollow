// Pure rules for the live raccoon lullaby battle. No DOM, Three.js, timers,
// random numbers or dates: every tick is decided by the inputs it is handed.

export const RACCOON = Object.freeze({ x: 2, z: -44, r: 2.7 });
export const CALM_MAX = 100;
export const MAX_CHARGE = 2;
export const ARENA_RADIUS = 9;
export const NOTE_COLORS = 6;

// Hold J: a steady stream of lullaby notes that arc to Raccoon.
export const PRIMARY = Object.freeze({
  interval: 0.3,
  travel: 0.22,
  calm: 1.8,
  charge: 0.04,
});

// K: spend one full charge segment to sing a Star Chorus.
export const SPECIAL = Object.freeze({
  cast: 0.26,
  calm: 12,
  charge: 0.08,
  poseDecay: 2.8,
});

// Raccoon's repeating ground pulse: telegraph, burst, breathe, repeat.
export const PULSE = Object.freeze({
  first: 1.6,
  gap: 1.7,
  telegraph: 1,
  burst: 0.34,
  radius: 2,
  jumpClear: 0.28,
  penalty: 5,
  push: 1,
  dodgeCharge: 0.12,
});

export const CHARGE = Object.freeze({ passive: 0.085, poseDecay: 5 });

export function createCombat() {
  return {
    active: true,
    outcome: null,
    calm: 0,
    charge: 0,
    shots: 0,
    specials: 0,
    hitsTaken: 0,
    dodges: 0,
    time: 0,
    fireTimer: 0,
    castTimer: 0,
    specialHeld: false,
    attackPose: 0,
    specialPose: 0,
    pulse: null,
    nextPulse: PULSE.first,
    pulseCount: 0,
    notes: [],
    nextNote: 1,
    noteColor: 0,
  };
}

export function distanceToRaccoon(x, z) {
  return Math.hypot(x - RACCOON.x, z - RACCOON.z);
}

// Flat, JSON-safe view used by the HUD, the FX layer and window.roamStats.
export function combatView(s) {
  if (!s) {
    return { attackPose: 0, specialPose: 0, charge: 0, calm: 0, shots: 0, specials: 0, hitsTaken: 0, dodges: 0, pulse: null };
  }
  const p = s.pulse;
  const pulse = p ? {
    id: p.id,
    x: p.x,
    z: p.z,
    radius: PULSE.radius,
    age: p.age,
    telegraph: PULSE.telegraph,
    burst: PULSE.burst,
    phase: p.age < PULSE.telegraph ? 'telegraph' : 'burst',
    progress: Math.min(1, p.age / PULSE.telegraph),
    hit: p.hit,
    resolved: p.resolved,
  } : null;
  return {
    attackPose: s.attackPose,
    specialPose: s.specialPose,
    charge: s.charge,
    calm: s.calm,
    shots: s.shots,
    specials: s.specials,
    hitsTaken: s.hitsTaken,
    dodges: s.dodges,
    pulse,
  };
}

// Advance one tick. `player` is {x, y, z}; `input` is {primary, special} where
// primary is J held and special is K held or edge-pressed (edges are tracked
// here, so either style works). Returns fresh state, FX events and an outcome.
export function stepCombat(state, dt, player, input = {}) {
  const s = {
    ...state,
    notes: state.notes.map(n => ({ ...n })),
    pulse: state.pulse ? { ...state.pulse } : null,
  };
  const events = [];
  if (!s.active) return { state: s, events, outcome: s.outcome };

  const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
  const px = Number(player?.x) || 0;
  const pz = Number(player?.z) || 0;
  const py = Number(player?.y) || 0;

  // Drifting past the golden ring ends the song safely; nothing is lost.
  if (distanceToRaccoon(px, pz) > ARENA_RADIUS) {
    s.active = false;
    s.outcome = 'withdraw';
    s.notes = [];
    s.pulse = null;
    s.castTimer = 0;
    s.attackPose = 0;
    s.specialPose = 0;
    events.push({ type: 'withdraw' });
    return { state: s, events, outcome: 'withdraw' };
  }

  s.time += step;
  s.charge = Math.min(MAX_CHARGE, s.charge + CHARGE.passive * step);
  s.attackPose = Math.max(0, s.attackPose - CHARGE.poseDecay * step);
  s.fireTimer = Math.max(0, s.fireTimer - step);

  const specialDown = !!input.special;
  const specialPressed = specialDown && !s.specialHeld;
  s.specialHeld = specialDown;

  let castHit = false;
  if (s.castTimer > 0) {
    s.castTimer -= step;
    s.specialPose = 1;
    if (s.castTimer <= 0) {
      s.castTimer = 0;
      castHit = true;
    }
  } else {
    s.specialPose = Math.max(0, s.specialPose - SPECIAL.poseDecay * step);
  }
  if (castHit) {
    s.calm = Math.min(CALM_MAX, s.calm + SPECIAL.calm);
    s.charge = Math.min(MAX_CHARGE, s.charge + SPECIAL.charge);
    events.push({ type: 'special-hit', x: RACCOON.x, z: RACCOON.z, amount: SPECIAL.calm, calm: s.calm });
  }
  if (specialPressed && !castHit) {
    if (s.castTimer > 0) events.push({ type: 'denied', reason: 'busy' });
    else if (s.charge < 1) events.push({ type: 'denied', reason: 'charge' });
    else {
      s.charge -= 1;
      s.specials += 1;
      s.castTimer = SPECIAL.cast;
      s.specialPose = 1;
      events.push({ type: 'special-start', x: px, z: pz });
    }
  }

  if (input.primary && s.fireTimer <= 0 && s.castTimer <= 0) {
    const note = {
      id: s.nextNote++,
      age: 0,
      life: PRIMARY.travel,
      fromX: px,
      fromZ: pz,
      color: s.noteColor++ % NOTE_COLORS,
    };
    s.notes.push(note);
    s.shots += 1;
    s.attackPose = 1;
    s.fireTimer = PRIMARY.interval;
    events.push({ type: 'note', id: note.id, fromX: px, fromZ: pz, x: RACCOON.x, z: RACCOON.z, life: note.life, color: note.color });
  }

  const flying = [];
  for (const n of s.notes) {
    n.age += step;
    if (n.age + 1e-9 >= n.life) {
      s.calm = Math.min(CALM_MAX, s.calm + PRIMARY.calm);
      s.charge = Math.min(MAX_CHARGE, s.charge + PRIMARY.charge);
      events.push({ type: 'impact', id: n.id, color: n.color, x: RACCOON.x, z: RACCOON.z, amount: PRIMARY.calm, calm: s.calm });
    } else flying.push(n);
  }
  s.notes = flying;

  if (s.calm >= CALM_MAX) {
    s.calm = CALM_MAX;
    s.active = false;
    s.outcome = 'victory';
    s.notes = [];
    s.pulse = null;
    s.castTimer = 0;
    s.attackPose = 0;
    s.specialPose = 0;
    events.push({
      type: 'victory',
      calm: s.calm,
      shots: s.shots,
      specials: s.specials,
      hitsTaken: s.hitsTaken,
      dodges: s.dodges,
      time: s.time,
    });
    return { state: s, events, outcome: 'victory' };
  }

  if (!s.pulse) {
    s.nextPulse -= step;
    if (s.nextPulse <= 0) {
      s.pulseCount += 1;
      s.pulse = { id: s.pulseCount, x: px, z: pz, age: 0, hit: false, resolved: false };
      events.push({ type: 'pulse-start', id: s.pulse.id, x: px, z: pz, radius: PULSE.radius, telegraph: PULSE.telegraph });
    }
  } else {
    const pulse = s.pulse;
    pulse.age += step;
    if (!pulse.resolved && pulse.age + 1e-9 >= PULSE.telegraph) {
      pulse.resolved = true;
      const dx = px - pulse.x;
      const dz = pz - pulse.z;
      const inside = Math.hypot(dx, dz) < PULSE.radius;
      const airborne = py > PULSE.jumpClear;
      if (!inside || airborne) {
        s.dodges += 1;
        s.charge = Math.min(MAX_CHARGE, s.charge + PULSE.dodgeCharge);
        events.push({ type: 'pulse-dodge', id: pulse.id, jump: inside && airborne, x: pulse.x, z: pulse.z });
      } else {
        s.hitsTaken += 1;
        s.calm = Math.max(0, s.calm - PULSE.penalty);
        let nx = dx, nz = dz, len = Math.hypot(nx, nz);
        if (len < 1e-4) {
          nx = px - RACCOON.x;
          nz = pz - RACCOON.z;
          len = Math.hypot(nx, nz);
        }
        if (len < 1e-4) { nx = 0; nz = 1; len = 1; }
        let toX = px + (nx / len) * PULSE.push;
        let toZ = pz + (nz / len) * PULSE.push;
        // Keep the gentle shove inside the ring so it never causes a withdraw.
        const rx = toX - RACCOON.x, rz = toZ - RACCOON.z, rd = Math.hypot(rx, rz);
        const limit = ARENA_RADIUS - 0.5;
        if (rd > limit) {
          toX = RACCOON.x + (rx / rd) * limit;
          toZ = RACCOON.z + (rz / rd) * limit;
        }
        pulse.hit = true;
        events.push({ type: 'pulse-hit', id: pulse.id, x: pulse.x, z: pulse.z, amount: PULSE.penalty, calm: s.calm, toX, toZ });
      }
      events.push({ type: 'pulse-burst', id: pulse.id, x: pulse.x, z: pulse.z, radius: PULSE.radius, hit: pulse.hit });
    }
    if (pulse.age + 1e-9 >= PULSE.telegraph + PULSE.burst) {
      s.pulse = null;
      s.nextPulse = PULSE.gap;
    }
  }

  return { state: s, events, outcome: null };
}
