import { clamp01, cosine, mix, PI, sine, smooth, SWING } from "./ride-geometry";
import {
  blendPose, createRiderPose, fromHip, HIP_SIT, place, stand, walkPath,
  type RiderPose, type Spot3,
} from "./rider-pose";

/** One to and fro, in ticks, and how long she takes to get on. */
export const SWING_PERIOD = 144;
export const SWING_MOUNT_TICKS = 44;
/** From the top bar down to the hip of whoever sits. */
export const SWING_HIP_RADIUS = SWING.rope - SWING.seatThick / 2 - HIP_SIT;
const GRIP_RADIUS = SWING_HIP_RADIUS - 0.45;
/** She perches toward the front of the seat, so her legs can tuck back under it. */
export const SWING_PERCH = 0.07;

const phaseAt = (clock: number): number => ((clock - SWING_MOUNT_TICKS) / SWING_PERIOD) * 2 * PI;

/** The seat's angle from hanging straight, forward positive. */
export function swingAngle(clock: number, swing: number, reduced = false): number {
  if (clock <= SWING_MOUNT_TICKS) return 0;
  return clamp01(swing) * SWING.maxAngle * (reduced ? 0.35 : 1) * sine(phaseAt(clock));
}

/** A spot `radius` down the ropes, `side` across and `ahead` of them, at seat angle `angle`. */
export function onRope(
  out: Spot3, angle: number, radius: number, side: number, ahead = 0,
): void {
  const s = sine(angle), c = cosine(angle);
  place(out, side, SWING.pivot - radius * c + ahead * s, radius * s + ahead * c);
}

const seated = createRiderPose(), standing = createRiderPose();

/**
 * +1 laid back with legs out, -1 curled in with legs tucked. It leads the seat a little, so
 * she is fully stretched from the bottom through the front and tucked through the back.
 */
function kick(clock: number): number {
  if (clock <= SWING_MOUNT_TICKS) return 0;
  const u = Math.max(-1, Math.min(1, 1.6 * sine(phaseAt(clock) + 0.7)));
  return u * (1.5 - 0.5 * u * u);
}

function sitPose(pose: RiderPose, clock: number, swing: number, reduced: boolean): void {
  const angle = swingAngle(clock, swing, reduced);
  const energy = clamp01(clamp01(swing) * 1.5) * (reduced ? 0.35 : 1);
  const drive = kick(clock) * energy;
  onRope(pose.hip, angle, SWING_HIP_RADIUS, 0, SWING_PERCH);
  pose.yaw = 0;
  pose.pitch = -angle * 0.25 - (drive > 0 ? 0.72 : 0.5) * drive;
  pose.head = (drive > 0 ? 0.1 : 0.35) * drive;
  pose.hair = 0.5 * drive;
  pose.squash = 0; pose.sat = 1;
  const out = 0.5 + 0.5 * drive, rest = 1 - Math.abs(drive);
  // Dangling at rest; straight out in front, or folded back under the seat.
  const ahead = mix(mix(-0.34, 0.47, out), 0.22, rest * rest);
  const down = mix(mix(0.24, -0.08, out), 0.37, rest * rest);
  const s = sine(angle), c = cosine(angle);
  // Legs are placed from the ropes' own frame, so they swing round with the seat.
  const up = -down * c + ahead * s, forward = down * s + ahead * c;
  fromHip(pose.footA, pose, 0.14, up, forward);
  fromHip(pose.footB, pose, -0.14, up, forward);
  onRope(pose.handA, angle, GRIP_RADIUS, SWING.ropeX);
  onRope(pose.handB, angle, GRIP_RADIUS, -SWING.ropeX);
}

/** Fae on the swing: walking up, turning, sitting back, then riding. `from` is in swing metres. */
export function swingPose(
  out: RiderPose, from: { x: number; z: number }, clock: number, swing: number,
  reduced = false,
): RiderPose {
  if (clock >= SWING_MOUNT_TICKS) { sitPose(out, clock, swing, reduced); return out; }
  const side = from.z < -0.15 ? -1 : 1;
  const mark = { x: 0, z: 0.4 * side };
  const walk = SWING_MOUNT_TICKS * 0.55;
  if (clock < walk) {
    walkPath(out, [from, mark], clock / walk, 0);
    return out;
  }
  stand(standing, mark.x, mark.z, 0);
  sitPose(seated, SWING_MOUNT_TICKS, 0, reduced);
  return blendPose(out, standing, seated, (clock - walk) / (SWING_MOUNT_TICKS - walk), 0.1);
}
