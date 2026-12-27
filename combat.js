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
  travel: 0.45,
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

// How each kind of fizzer throws its pulses. A volley is a list of rings; every
// ring warns for a full telegraph before it pops. Rings under her are either close
// enough for one hop or a full hop (.62 s) apart, so all of them can be cleared.
//   fae     under her feet          lead    where she is running to
//   side    left or right of her    line    marching out from the fizzer (at: share of the way)
//   around  the same distance out, turned about the fizzer (at: radians)
const ring = (wait, aim, radius, at = 0) => Object.freeze({ wait, aim, radius, at });
export const VOLLEYS = Object.freeze({
  single: [ring(0, 'fae', PULSE.radius)],
  chain: [ring(0, 'fae', 1.7), ring(.75, 'fae', 1.7), ring(1.5, 'fae', 1.7)],
  catch: [ring(0, 'fae', 1.8), ring(.4, 'lead', 1.8)],
  lean: [ring(0, 'side', 1.9, -2.3), ring(0, 'side', 1.9, 2.3), ring(.75, 'fae', 1.9)],
  trace: [ring(0, 'line', 1.3, .4), ring(.2, 'line', 1.4, .7), ring(.4, 'line', 1.6, 1), ring(.6, 'line', 1.6, 1.35)],
  'spin-snag': [ring(0, 'around', 1.6, 0), ring(.2, 'around', 1.6, .8), ring(.4, 'around', 1.6, 1.6), ring(.6, 'around', 1.6, -.8)],
});
const PLAIN = Object.freeze({
  // Calm needed to win, hearts to lose (none means Fae cannot tire), and the attack.
  goal: CALM_MAX, hearts: Infinity, volley: 'single', gap: PULSE.gap, telegraph: PULSE.telegraph,
  // A boss gets a second wind at half calm: shorter breaths and one more ring.
  secondWind: false, mercy: 0,
  // Hearts a landed Star Chorus gives back.
  comfort: 0,
});

export function createCombat(rules = {}) {
  const set = { ...PLAIN, ...rules };
  return {
    rules: set,
    hearts: set.hearts,
    mercy: 0,
    windy: false,
    pulses: [],
    waiting: [],
    volleys: 0,
    lastX: null,
    lastZ: null,
    vx: 0,
    vz: 0,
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
    return { attackPose: 0, specialPose: 0, charge: 0, calm: 0, shots: 0, specials: 0, hitsTaken: 0, dodges: 0, pulse: null, pulses: [], hearts: Infinity, heartsMax: Infinity, windy: false };
  }
  const pulses = s.pulses.map(p => ({
    id: p.id,
    x: p.x,
    z: p.z,
    radius: p.radius,
    age: p.age,
    telegraph: s.rules.telegraph,
    burst: PULSE.burst,
    phase: p.age < s.rules.telegraph ? 'telegraph' : 'burst',
    progress: Math.min(1, p.age / s.rules.telegraph),
    hit: p.hit,
    resolved: p.resolved,
  }));
  return {
    attackPose: s.attackPose,
    specialPose: s.specialPose,
    charge: s.charge,
    calm: s.calm * CALM_MAX / s.rules.goal,
    shots: s.shots,
    specials: s.specials,
    hitsTaken: s.hitsTaken,
    dodges: s.dodges,
    hearts: s.hearts,
    heartsMax: s.rules.hearts,
    windy: s.windy,
    // The ring that will pop next, for anything that only watches one.
    pulse: pulses.find(p => p.phase === 'telegraph') ?? pulses[0] ?? null,
    pulses,
  };
}

// Advance one tick. `player` is {x, y, z}; `input` is {primary, special} where
// primary is J held and special is K held or edge-pressed (edges are tracked
// here, so either style works). Returns fresh state, FX events and an outcome.
export function stepCombat(state, dt, player, input = {}) {
  const s = {
    ...state,
    notes: state.notes.map(n => ({ ...n })),
    pulses: state.pulses.map(p => ({ ...p })),
    waiting: state.waiting.map(w => ({ ...w })),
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
    s.pulses = []; s.waiting = [];
    s.castTimer = 0;
    s.attackPose = 0;
    s.specialPose = 0;
    events.push({ type: 'withdraw' });
    return { state: s, events, outcome: 'withdraw' };
  }

  s.time += step;
  s.mercy = Math.max(0, s.mercy - step);
  // Fae's pace, for rings that land where she is heading.
  if (s.lastX !== null && step > 0) { s.vx = (px - s.lastX) / step; s.vz = (pz - s.lastZ) / step; }
  s.lastX = px; s.lastZ = pz;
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
    s.calm = Math.min(s.rules.goal, s.calm + SPECIAL.calm);
    s.charge = Math.min(MAX_CHARGE, s.charge + SPECIAL.charge);
    s.hearts = Math.min(s.rules.hearts, s.hearts + s.rules.comfort);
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
      s.calm = Math.min(s.rules.goal, s.calm + PRIMARY.calm);
      s.charge = Math.min(MAX_CHARGE, s.charge + PRIMARY.charge);
      events.push({ type: 'impact', id: n.id, color: n.color, x: RACCOON.x, z: RACCOON.z, amount: PRIMARY.calm, calm: s.calm });
    } else flying.push(n);
  }
  s.notes = flying;

  if (s.calm >= s.rules.goal) {
    s.calm = s.rules.goal;
    s.active = false;
    s.outcome = 'victory';
    s.notes = [];
    s.pulses = []; s.waiting = [];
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

  if (s.rules.secondWind && !s.windy && s.calm >= s.rules.goal / 2) {
    s.windy = true;
    events.push({ type: 'second-wind', x: RACCOON.x, z: RACCOON.z });
  }
  if (!s.pulses.length && !s.waiting.length) {
    s.nextPulse -= step;
    if (s.nextPulse <= 0) {
      s.volleys += 1;
      const volley = VOLLEYS[s.rules.volley] ?? VOLLEYS.single;
      // The opening volley shows one ring on its own, so the rule is clear before the pattern.
      const rings = s.volleys === 1 ? [VOLLEYS.single[0]] : [...volley];
      if (s.windy) rings.push({ ...VOLLEYS.single[0], wait: rings.at(-1).wait + .75 });
      s.waiting = rings.map(r => ({ ...r }));
    }
  }
  for (const next of s.waiting) next.wait -= step;
  for (const next of s.waiting.filter(w => w.wait <= 0)) {
    const at = aimAt(next, px, pz, s);
    s.pulseCount += 1;
    s.pulses.push({ id: s.pulseCount, ...at, radius: next.radius, age: -step, hit: false, resolved: false });
    events.push({ type: 'pulse-start', id: s.pulseCount, ...at, radius: next.radius, telegraph: s.rules.telegraph });
  }
  s.waiting = s.waiting.filter(w => w.wait > 0);
  for (const pulse of s.pulses) {
    pulse.age += step;
    if (pulse.resolved || pulse.age + 1e-9 < s.rules.telegraph) continue;
    pulse.resolved = true;
    const dx = px - pulse.x, dz = pz - pulse.z;
    const inside = Math.hypot(dx, dz) < pulse.radius, airborne = py > PULSE.jumpClear;
    if (!inside || airborne) {
      s.dodges += 1;
      s.charge = Math.min(MAX_CHARGE, s.charge + PULSE.dodgeCharge);
      events.push({ type: 'pulse-dodge', id: pulse.id, jump: inside && airborne, x: pulse.x, z: pulse.z });
    } else if (s.mercy <= 0) {
      s.hitsTaken += 1;
      s.hearts -= 1;
      s.mercy = s.rules.mercy;
      s.calm = Math.max(0, s.calm - PULSE.penalty);
      pulse.hit = true;
      events.push({ type: 'pulse-hit', id: pulse.id, x: pulse.x, z: pulse.z, amount: PULSE.penalty, calm: s.calm,
        hearts: s.hearts, ...shove(px, pz, dx, dz) });
    }
    events.push({ type: 'pulse-burst', id: pulse.id, x: pulse.x, z: pulse.z, radius: pulse.radius, hit: pulse.hit });
  }
  const live = s.pulses.length;
  s.pulses = s.pulses.filter(p => p.age + 1e-9 < s.rules.telegraph + PULSE.burst);
  if (live && !s.pulses.length && !s.waiting.length) s.nextPulse = s.rules.gap * (s.windy ? .7 : 1);

  if (s.hearts <= 0) {
    s.active = false;
    s.outcome = 'defeat';
    s.notes = [];
    s.pulses = []; s.waiting = [];
    s.castTimer = 0;
    s.attackPose = 0;
    s.specialPose = 0;
    events.push({ type: 'defeat', calm: s.calm, time: s.time });
    return { state: s, events, outcome: 'defeat' };
  }

  return { state: s, events, outcome: null };
}

function clampToRing(x, z, limit = ARENA_RADIUS - 0.5) {
  const dx = x - RACCOON.x, dz = z - RACCOON.z, d = Math.hypot(dx, dz);
  return d > limit ? { x: RACCOON.x + (dx / d) * limit, z: RACCOON.z + (dz / d) * limit } : { x, z };
}

function aimAt(next, px, pz, s) {
  const dx = px - RACCOON.x, dz = pz - RACCOON.z, d = Math.hypot(dx, dz) || 1;
  if (next.aim === 'lead') return clampToRing(px + s.vx * .7, pz + s.vz * .7);
  if (next.aim === 'side') return { x: px - (dz / d) * next.at, z: pz + (dx / d) * next.at };
  if (next.aim === 'line') return clampToRing(RACCOON.x + dx * next.at, RACCOON.z + dz * next.at);
  if (next.aim === 'around') {
    const c = Math.cos(next.at), n = Math.sin(next.at);
    return { x: RACCOON.x + dx * c - dz * n, z: RACCOON.z + dx * n + dz * c };
  }
  return { x: px, z: pz };
}

// A gentle shove away from the pulse, kept inside the ring so it never causes a withdraw.
function shove(px, pz, dx, dz) {
  let nx = dx, nz = dz, len = Math.hypot(nx, nz);
  if (len < 1e-4) { nx = px - RACCOON.x; nz = pz - RACCOON.z; len = Math.hypot(nx, nz); }
  if (len < 1e-4) { nx = 0; nz = 1; len = 1; }
  const to = clampToRing(px + (nx / len) * PULSE.push, pz + (nz / len) * PULSE.push);
  return { toX: to.x, toZ: to.z };
}
