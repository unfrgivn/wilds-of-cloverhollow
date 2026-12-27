import { clamp01, cosine, mix, PI, SEESAW, sine, smooth } from "./ride-geometry";
import {
  blendPose, createRiderPose, fromHip, HIP_SIT, place, stand, walkPath,
  type RiderPose, type Spot3,
} from "./rider-pose";

/** One end up and back, in ticks, and how long it takes both to get on. */
export const SEESAW_PERIOD = 132;
export const SEESAW_BOARD_TICKS = 58;
export const SEESAW_REST_TILT = -0.3;
const LAND = 0.26;

// Every push reaches the ground; a harder one only goes a touch further.
const reach = (swing: number): number =>
  swing <= 0 ? 0 : clamp01(swing) < 0.5 ? clamp01(swing) * 1.3 : 0.86 + 0.14 * clamp01(swing);

/**
 * How high Fae's end is, -1 to 1. Each half: the low end lands, gives one soft bump, then its
 * rider pushes off, rises and slows. The other half is the same for her friend.
 */
export function seesawHeight(clock: number, swing: number): number {
  // Riding starts on the ground, legs bent, just before the first push.
  const t = (clock - SEESAW_BOARD_TICKS) / SEESAW_PERIOD + LAND / 2;
  const half = Math.floor(t * 2), u = t * 2 - half;
  const low = half % 2 === 0 ? -1 : 1;
  const v = (u - LAND) / (1 - LAND);
  const bump = u < LAND ? 0.09 * sine((u / LAND) * PI) : 0;
  const rise = v <= 0 ? 0 : v * v * (2 - v);
  return low * (1 - 2 * rise - bump) * reach(swing);
}

/** The plank's turn about its pivot: positive lifts the right-hand end. */
export const plankAngle = (tilt: number): number => -tilt * SEESAW.tilt;

/** The plank's turn at any moment of a ride, including while they are getting on. */
export function seesawPlank(clock: number, faeSign: number, swing: number): number {
  const riding = -faeSign * seesawHeight(clock, swing);
  if (clock >= SEESAW_BOARD_TICKS) return plankAngle(riding);
  // It sinks as Fae sits, then gives under her friend.
  const sunk = faeSign * reach(swing);
  const sit = smooth((clock - 20) / 16);
  const give = 4 * clamp01((clock - 50) / 8) * clamp01((58 - clock) / 8);
  return plankAngle(mix(SEESAW_REST_TILT, sunk, sit) - faeSign * 0.12 * give);
}

/** A spot `x` along and `y` above the plank, turned by `angle`. */
export function onPlank(out: Spot3, angle: number, x: number, y: number, z: number): void {
  const s = sine(angle), c = cosine(angle);
  place(out, x * c - y * s, SEESAW.pivot + x * s + y * c, z);
}

function ridePose(
  pose: RiderPose, side: number, angle: number, height: number, lift: number,
): void {
  const yaw = -side * (PI / 2);
  onPlank(pose.hip, angle, side * (SEESAW.seatX - 0.05), SEESAW.seatTop + HIP_SIT, 0);
  pose.hip.y += lift;
  pose.yaw = yaw;
  // Mostly upright: she leans against the tilt, and into the push at the bottom.
  const down = clamp01(-height), up = clamp01(height);
  pose.pitch = -angle * side * 0.3 - 0.1 + 0.24 * down - 0.08 * up;
  pose.head = -pose.pitch * 0.5;
  pose.hair = 0.14 * height;
  pose.squash = 0; pose.sat = 1;
  // Astride: thighs out over the plank's edges, shins down, soles on the grass at the bottom.
  const floor = Math.max(0, pose.hip.y - 0.34);
  for (const [foot, z] of [[pose.footA, 1], [pose.footB, -1]] as const) {
    fromHip(foot, pose, 0.33 * z, floor - pose.hip.y, 0.2);
  }
  for (const [hand, z] of [[pose.handA, 1], [pose.handB, -1]] as const) {
    onPlank(hand, angle, side * SEESAW.handleX, SEESAW.handleTop,
      z * side * SEESAW.handleZ);
  }
}

const a = createRiderPose(), b = createRiderPose();

/**
 * One rider. `side` is -1 on the left end and 1 on the right, `from` is where they set off in
 * seesaw metres, and `turn` is 0 for Fae (first on) or 1 for her friend.
 */
export function seesawRiderPose(
  out: RiderPose, side: number, faeSign: number, turn: 0 | 1,
  from: { x: number; z: number }, clock: number, swing: number, reduced = false,
): RiderPose {
  const big = reduced ? Math.min(0.4, swing) : swing;
  const start = turn === 0 ? 18 : 38, end = turn === 0 ? 36 : 56;
  const angle = seesawPlank(clock, faeSign, big);
  const height = clock < SEESAW_BOARD_TICKS
    ? angle / SEESAW.tilt * side : seesawHeight(clock, big) * (side === faeSign ? 1 : -1);
  // A tiny float off the seat just after the far end lands.
  const t = (clock - SEESAW_BOARD_TICKS) / SEESAW_PERIOD + LAND / 2;
  const u = t * 2 - Math.floor(t * 2);
  const float = clock >= SEESAW_BOARD_TICKS && height > 0 && u < LAND && !reduced
    ? 0.07 * sine((u / LAND) * PI) * clamp01(swing) : 0;
  if (clock >= end) { ridePose(out, side, angle, height, float); return out; }
  const near = from.z < -0.2 ? -1 : 1;
  const mark = { x: side * SEESAW.seatX, z: near * 0.72 };
  if (clock < start) {
    // Out from the plank first, then along beside it.
    const wide = near * Math.max(0.85, near * from.z);
    walkPath(out, [from, { x: from.x, z: wide }, { x: mark.x, z: wide }, mark], clock / start,
      -side * (PI / 2));
    return out;
  }
  stand(a, mark.x, mark.z, -side * (PI / 2));
  ridePose(b, side, angle, height, 0);
  return blendPose(out, a, b, (clock - start) / (end - start), 0.34);
}
