import {
  CHUTE_LENGTH, chuteAt, clamp01, mix, PI, SLIDE, smooth, type ChutePoint,
} from "./ride-geometry";
import {
  blendPose, createRiderPose, fromHip, HIP_SIT, pathLength, place, stand,
  walkPath, type Path, type RiderPose, type Spot3,
} from "./rider-pose";

const RIGHT = PI / 2, CLIMB_MOVE = 6;
const FOOT_X = -1.52, LAND_X = 1.84;
/** Where she walks to when she is done. */
export const SLIDE_AWAY = { x: 2.1, z: 0.6 } as const;

// How fast she goes at each spot: gravity down the drop, then the flat end drags her in.
const chutePoint = (): ChutePoint => ({ x: 0, y: 0, dx: 1, dy: 0 });
const STEPS = 48;
const TIMES: readonly number[] = (() => {
  const at = chutePoint(), out = [0], top = chuteAt(0, chutePoint()).y;
  let time = 0;
  for (let i = 0; i < STEPS; i += 1) {
    const s = ((i + 0.5) / STEPS) * CHUTE_LENGTH;
    chuteAt(s, at);
    const fall = Math.sqrt(0.5 * 0.5 + 9 * Math.max(0, top - at.y));
    const drag = mix(1, 0.3, smooth((s / CHUTE_LENGTH - 0.68) / 0.32));
    time += (CHUTE_LENGTH / STEPS / (fall * drag)) * 60;
    out.push(time);
  }
  return out;
})();
const RUN_TICKS = Math.round(TIMES[STEPS] ?? 60);

/** How far down the chute she is, `ticks` after pushing off. */
export function chuteDistance(ticks: number): number {
  const t = (ticks / RUN_TICKS) * (TIMES[STEPS] ?? 1);
  let i = 1;
  while (i < STEPS && (TIMES[i] ?? 0) < t) i += 1;
  const a = TIMES[i - 1] ?? 0, b = TIMES[i] ?? 1;
  return ((i - 1 + clamp01((t - a) / (b - a))) / STEPS) * CHUTE_LENGTH;
}

/** Ticks, counted from reaching the ladder, at which each part of the ride ends. */
export const SLIDE_AT = (() => {
  const climb = CLIMB_MOVE * 6, deck = climb + 8, sit = deck + 17, push = sit + 14,
    run = push + RUN_TICKS, feet = run + 9, up = feet + 12, away = up + 12;
  return { climb, deck, sit, push, run, feet, up, away };
})();
export const SLIDE_DURATION = SLIDE_AT.away;

function approach(from: { x: number; z: number }): Path {
  const foot = { x: FOOT_X, z: SLIDE.z };
  if (from.x < -0.9) return [from, foot];
  const front = from.z < SLIDE.z - 0.3 ? -0.75 : 1.05;
  const beside = Math.max(-1.6, Math.min(1.6, from.x));
  return [from, { x: beside, z: front }, { x: -1.6, z: front }, foot];
}
/** Longer from farther off, so she never sprints to the ladder. */
export const slideWalkTicks = (from: { x: number; z: number }): number =>
  Math.round(Math.max(18, Math.min(56, pathLength(approach(from)) * 13)));

// Each foot's holds on the way up: the ground, two rungs, the deck.
const DECK_TOP = SLIDE.deck.y + SLIDE.deck.thick / 2;
const rungTop = (i: number): { x: number; y: number } => {
  const rung = SLIDE.rungs[i] ?? { x: 0, y: 0 };
  return { x: rung.x - 0.04, y: rung.y + SLIDE.rungThick / 2 };
};
const HOLDS = [
  [{ x: -1.42, y: 0 }, rungTop(0), rungTop(2), { x: -0.7, y: DECK_TOP }],
  [{ x: -1.42, y: 0 }, rungTop(1), rungTop(3), { x: -0.62, y: DECK_TOP }],
] as const;

function climbFoot(out: Spot3, side: 0 | 1, t: number): void {
  const moves = t / CLIMB_MOVE - side;
  // Side 0 takes the even moves and side 1 the odd ones: three holds each.
  const step = Math.max(0, Math.min(2, Math.floor(moves / 2)));
  const u = clamp01(moves - step * 2);
  const holds = HOLDS[side];
  const a = holds[step] ?? holds[0], b = holds[step + 1] ?? holds[3];
  const k = smooth(u);
  place(out, mix(a.x, b.x, k) - 0.06 * 4 * k * (1 - k),
    mix(a.y, b.y, k) + 0.07 * 4 * k * (1 - k), SLIDE.z + (side === 0 ? -0.13 : 0.13));
}

/** The side rails of the ladder, running up into the grab hoop at the top. */
function ladderHand(out: Spot3, y: number, side: number): void {
  const high = Math.max(0.55, Math.min(1.68, y));
  const x = high <= SLIDE.ladderHigh
    ? mix(SLIDE.ladderFoot, SLIDE.ladderTop, high / SLIDE.ladderHigh) : SLIDE.ladderTop - 0.02;
  place(out, x, high, SLIDE.z + side * SLIDE.ladderZ);
}

const a = createRiderPose(), b = createRiderPose();

function climbPose(pose: RiderPose, t: number): void {
  pose.yaw = RIGHT; pose.hair = 0; pose.squash = 0; pose.sat = 0;
  climbFoot(pose.footA, 0, t); climbFoot(pose.footB, 1, t);
  const low = Math.min(pose.footA.y, pose.footB.y);
  const y = Math.min((pose.footA.y + pose.footB.y) / 2 + 0.4, low + 0.47);
  place(pose.hip, (pose.footA.x + pose.footB.x) / 2 - 0.16, y, SLIDE.z);
  pose.pitch = 0.3; pose.head = -0.15;
  // Each hand reaches up with the opposite foot.
  ladderHand(pose.handA, pose.footB.y + 0.82, -1);
  ladderHand(pose.handB, pose.footA.y + 0.82, 1);
}

const at = chutePoint(), ahead = chutePoint();

/** Sitting `s` metres down the chute. `arms` raises them off the rails. */
function chutePose(pose: RiderPose, s: number, arms: number): void {
  chuteAt(s, at);
  const nx = -at.dy, ny = at.dx, lift = SLIDE.bed + HIP_SIT;
  place(pose.hip, at.x + nx * lift, at.y + ny * lift, SLIDE.z);
  pose.yaw = RIGHT;
  // She lies back into the drop and sits up again on the flat.
  const slope = clamp01(-at.dy * 1.25);
  pose.pitch = -0.08 - 0.48 * slope;
  // Her head is half of her: keep it with the lean or the lean disappears.
  pose.head = -pose.pitch * 0.2;
  pose.hair = 0.3 * slope;
  pose.squash = 0; pose.sat = 1;
  chuteAt(s + 0.45, ahead);
  const sole = SLIDE.bed + 0.05 + 0.05 * arms;
  // Past the lip her legs drop toward the grass.
  const off = clamp01((s + 0.45 - CHUTE_LENGTH) / 0.45);
  const x = ahead.x - ahead.dy * sole, y = mix(ahead.y + ahead.dx * sole, 0.02, off);
  place(pose.footA, x - 0.12 * off, y, SLIDE.z - 0.13);
  place(pose.footB, x - 0.12 * off, y, SLIDE.z + 0.13);
  chuteAt(s - 0.1, ahead);
  for (const [hand, side] of [[pose.handA, -1], [pose.handB, 1]] as const) {
    place(hand,
      mix(ahead.x, pose.hip.x + 0.3, arms),
      mix(ahead.y + SLIDE.railUp + 0.08, pose.hip.y + 0.6, arms),
      SLIDE.z + side * mix(SLIDE.railZ, 0.56, arms));
  }
}

/** On her feet on the deck, a hand on each side of the hoop. */
function deckPose(pose: RiderPose): void {
  stand(pose, SLIDE.deck.x - 0.04, SLIDE.z, RIGHT);
  const up = DECK_TOP;
  pose.hip.y += up; pose.footA.y += up; pose.footB.y += up;
  ladderHand(pose.handA, 1.68, -1); ladderHand(pose.handB, 1.68, 1);
}

/** Sat at the lip, `lean` forward or back, hands planted on the rails beside her. */
function lipPose(pose: RiderPose, s: number, lean: number): void {
  chutePose(pose, s, 0);
  pose.pitch += lean;
  chuteAt(0.02, at);
  for (const [hand, side] of [[pose.handA, -1], [pose.handB, 1]] as const) {
    place(hand, at.x - 0.02, at.y + SLIDE.railUp + 0.08, SLIDE.z + side * SLIDE.railZ);
  }
}

/** Bent over her feet, arms forward, about to stand. */
function crouchPose(pose: RiderPose): void {
  stand(pose, LAND_X - 0.06, SLIDE.z, RIGHT);
  place(pose.hip, LAND_X - 0.1, 0.36, SLIDE.z);
  pose.pitch = 0.6; pose.head = -0.25;
  fromHip(pose.handA, pose, 0.32, 0.16, 0.34);
  fromHip(pose.handB, pose, -0.32, 0.16, 0.34);
}

export type SlidePhase = "climb" | "crest" | "swoosh" | "land";
export const slidePhase = (tick: number, walk: number): SlidePhase => {
  const t = tick - walk;
  return t < SLIDE_AT.climb ? "climb" : t < SLIDE_AT.push ? "crest"
    : t < SLIDE_AT.run ? "swoosh" : "land";
};

/** Fae's whole turn on the slide. `from` is in slide metres. */
export function slidePose(
  out: RiderPose, from: { x: number; z: number }, clock: number, walk: number,
  reduced = false,
): RiderPose {
  const t = clock - walk;
  if (t < 0) { walkPath(out, approach(from), clock / walk, RIGHT); return out; }
  if (t < SLIDE_AT.climb) {
    climbPose(out, t);
    if (t < 14) { stand(a, FOOT_X, SLIDE.z, RIGHT); climbPose(b, t); blendPose(out, a, b, t / 14); }
    return out;
  }
  if (t < SLIDE_AT.deck) {
    climbPose(a, SLIDE_AT.climb); deckPose(b);
    return blendPose(out, a, b, (t - SLIDE_AT.climb) / (SLIDE_AT.deck - SLIDE_AT.climb), 0.08);
  }
  if (t < SLIDE_AT.sit) {
    deckPose(a); lipPose(b, 0.02, 0.12);
    // A beat on her feet at the top before she sits.
    return blendPose(out, a, b, (t - SLIDE_AT.deck - 5) / (SLIDE_AT.sit - SLIDE_AT.deck - 5));
  }
  if (t < SLIDE_AT.push) {
    // Rock back, then pull herself off.
    const u = (t - SLIDE_AT.sit) / (SLIDE_AT.push - SLIDE_AT.sit);
    lipPose(out, 0.02,
      u < 0.55 ? mix(0.12, -0.5, smooth(u / 0.55)) : mix(-0.5, 0.65, smooth((u - 0.55) / 0.45)));
    return out;
  }
  if (t < SLIDE_AT.run) {
    const gone = t - SLIDE_AT.push, u = gone / RUN_TICKS;
    const arms = reduced ? 0 : smooth((u - 0.12) / 0.22) * smooth((0.88 - u) / 0.2);
    chutePose(out, 0.02 + chuteDistance(gone) * (1 - 0.02 / CHUTE_LENGTH), arms);
    // Her hands let go of the lip as she leaves it.
    lipPose(a, 0.02, 0.65);
    const free = smooth(gone / 14);
    out.pitch = mix(a.pitch, out.pitch, free);
    for (const key of ["handA", "handB"] as const) {
      out[key].x = mix(a[key].x, out[key].x, free); out[key].y = mix(a[key].y, out[key].y, free);
    }
    return out;
  }
  if (t < SLIDE_AT.feet) {
    // Feet find the grass and she tips her weight over them.
    chutePose(a, CHUTE_LENGTH, 0); crouchPose(b);
    return blendPose(out, a, b, (t - SLIDE_AT.run) / (SLIDE_AT.feet - SLIDE_AT.run));
  }
  if (t < SLIDE_AT.up) {
    crouchPose(a); stand(b, LAND_X, SLIDE.z, RIGHT);
    return blendPose(out, a, b, (t - SLIDE_AT.feet) / (SLIDE_AT.up - SLIDE_AT.feet));
    return out;
  }
  walkPath(out, [{ x: LAND_X, z: SLIDE.z }, SLIDE_AWAY],
    (t - SLIDE_AT.up) / (SLIDE_AT.away - SLIDE_AT.up), 0.4, RIGHT);
  return out;
}
