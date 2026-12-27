import {
  CHUTE_LENGTH, chuteAt, clamp01, mix, PI, SLIDE, smooth, type ChutePoint,
} from "./ride-geometry";
import {
  blendPose, createRiderPose, fromHip, HIP_SIT, HIP_STAND, pathLength, place, stand,
  walkPath, type Path, type RiderPose, type Spot3,
} from "./rider-pose";

const RIGHT = PI / 2, CLIMB_MOVE = 11;
const FOOT_X = -1.52, LAND_X = 1.82;
/** Where she walks to when she is done. */
export const SLIDE_AWAY = { x: 2.05, z: 0.6 } as const;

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
  const climb = CLIMB_MOVE * 6, sit = climb + 26, push = sit + 16, run = push + RUN_TICKS,
    up = run + 24, settle = up + 14, away = settle + 22;
  return { climb, sit, push, run, up, settle, away };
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
  Math.round(Math.max(30, Math.min(100, pathLength(approach(from)) * 24)));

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

/** The side rails of the ladder, running up into the hoop at the top. */
function ladderHand(out: Spot3, y: number, side: number): void {
  const high = Math.max(0.55, Math.min(1.74, y));
  const x = high <= SLIDE.ladderHigh
    ? mix(SLIDE.ladderFoot, SLIDE.ladderTop, high / SLIDE.ladderHigh)
    : mix(SLIDE.ladderTop, -0.6, (high - SLIDE.ladderHigh) / (1.75 - SLIDE.ladderHigh));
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
function chutePose(pose: RiderPose, s: number, arms: number, feet: number): void {
  chuteAt(s, at);
  const nx = -at.dy, ny = at.dx, lift = SLIDE.bed + HIP_SIT;
  place(pose.hip, at.x + nx * lift, at.y + ny * lift, SLIDE.z);
  pose.yaw = RIGHT;
  const slope = Math.max(0, -at.dy);
  pose.pitch = -0.34 + slope * 0.6;
  pose.head = -pose.pitch * 0.4;
  pose.hair = 0.3 * clamp01(slope * 1.4);
  pose.squash = 0; pose.sat = 1;
  chuteAt(s + 0.44, ahead);
  const sole = SLIDE.bed + 0.05 + feet;
  place(pose.footA, ahead.x - ahead.dy * sole, ahead.y + ahead.dx * sole, SLIDE.z - 0.12);
  place(pose.footB, ahead.x - ahead.dy * sole, ahead.y + ahead.dx * sole, SLIDE.z + 0.12);
  chuteAt(s - 0.04, ahead);
  for (const [hand, side] of [[pose.handA, -1], [pose.handB, 1]] as const) {
    place(hand,
      mix(ahead.x, pose.hip.x + 0.34, arms),
      mix(ahead.y + SLIDE.railUp + 0.08, pose.hip.y + 0.6, arms),
      SLIDE.z + side * mix(SLIDE.railZ, 0.56, arms));
  }
}

/** Sat on the deck at the top, holding the hoop. */
function deckPose(pose: RiderPose, lean: number): void {
  chutePose(pose, 0.02, 0, 0);
  pose.pitch += lean;
  for (const [hand, side] of [[pose.handA, -1], [pose.handB, 1]] as const) {
    place(hand, -0.5, 1.72, SLIDE.z + side * SLIDE.ladderZ);
  }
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
    if (t < 8) { stand(a, FOOT_X, SLIDE.z, RIGHT); climbPose(b, t); blendPose(out, a, b, t / 8); }
    return out;
  }
  if (t < SLIDE_AT.sit) {
    climbPose(a, SLIDE_AT.climb); deckPose(b, 0);
    return blendPose(out, a, b, (t - SLIDE_AT.climb) / (SLIDE_AT.sit - SLIDE_AT.climb), 0.08);
  }
  if (t < SLIDE_AT.push) {
    // Rock back, then pull herself over the lip.
    const u = (t - SLIDE_AT.sit) / (SLIDE_AT.push - SLIDE_AT.sit);
    deckPose(a, u < 0.6 ? -0.28 * smooth(u / 0.6) : -0.28 + 0.4 * smooth((u - 0.6) / 0.4));
    chutePose(b, 0.02, 0, 0);
    b.pitch += 0.12;
    return blendPose(out, a, b, clamp01((u - 0.6) / 0.4));
  }
  if (t < SLIDE_AT.run) {
    const gone = t - SLIDE_AT.push, u = gone / RUN_TICKS;
    const arms = reduced ? 0 : smooth((u - 0.12) / 0.25) * smooth((0.9 - u) / 0.22);
    chutePose(out, 0.02 + chuteDistance(gone) * (1 - 0.02 / CHUTE_LENGTH), arms,
      0.05 * arms);
    out.pitch += 0.12 * (1 - smooth(gone / 12));
    return out;
  }
  if (t < SLIDE_AT.up) {
    chutePose(a, CHUTE_LENGTH, 0, 0);
    stand(b, LAND_X, SLIDE.z, RIGHT);
    return blendPose(out, a, b, (t - SLIDE_AT.run) / (SLIDE_AT.up - SLIDE_AT.run), 0.1);
  }
  if (t < SLIDE_AT.settle) {
    const u = (t - SLIDE_AT.up) / (SLIDE_AT.settle - SLIDE_AT.up), give = 4 * u * (1 - u);
    stand(out, LAND_X, SLIDE.z, RIGHT);
    out.hip.y = HIP_STAND - 0.09 * give; out.pitch = 0.22 * give;
    out.squash = -0.06 * give; out.head = 0.12 * give;
    fromHip(out.handA, out, 0.3 + 0.1 * give, 0.06 + 0.14 * give, 0.03);
    fromHip(out.handB, out, -0.3 - 0.1 * give, 0.06 + 0.14 * give, 0.03);
    return out;
  }
  walkPath(out, [{ x: LAND_X, z: SLIDE.z }, SLIDE_AWAY],
    (t - SLIDE_AT.settle) / (SLIDE_AT.away - SLIDE_AT.settle), 0.4, RIGHT);
  return out;
}
