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

const phaseAt = (clock: number): number => ((clock - SWING_MOUNT_TICKS) / SWING_PERIOD) * 2 * PI;

/** The seat's angle from hanging straight, forward positive. */
export function swingAngle(clock: number, swing: number, reduced = false): number {
  if (clock <= SWING_MOUNT_TICKS) return 0;
  return clamp01(swing) * SWING.maxAngle * (reduced ? 0.35 : 1) * sine(phaseAt(clock));
}

/** A spot `radius` down the ropes and `side` across, at seat angle `angle`. */
export function onRope(out: Spot3, angle: number, radius: number, side: number): void {
  place(out, side, SWING.pivot - radius * cosine(angle), radius * sine(angle));
}

const seated = createRiderPose(), standing = createRiderPose();

function sitPose(pose: RiderPose, clock: number, swing: number, reduced: boolean): void {
  const angle = swingAngle(clock, swing, reduced), big = clamp01(swing) * (reduced ? 0.35 : 1);
  // +1 sweeping forward, -1 coming back: she leans out and in with it.
  const drive = clock <= SWING_MOUNT_TICKS ? 0 : cosine(phaseAt(clock));
  const energy = clamp01(big * 1.5);
  onRope(pose.hip, angle, SWING_HIP_RADIUS, 0);
  pose.yaw = 0;
  pose.pitch = -angle * 0.55 - 0.42 * drive * energy;
  pose.head = 0.2 * drive * energy + angle * 0.15;
  pose.hair = 0.45 * drive * energy;
  pose.squash = 0; pose.sat = 1;
  const out = clamp01(0.5 + 0.5 * drive * 1.6);
  const ahead = mix(0.24, mix(0.17, 0.47, smooth(out)), energy);
  const down = mix(0.38, mix(0.37, 0.02, smooth(out)), energy);
  const s = sine(angle), c = cosine(angle);
  // Legs are placed from the ropes' own frame, so they swing round with the seat.
  const up = -down * c + ahead * s, forward = down * s + ahead * c;
  fromHip(pose.footA, pose, 0.13, up, forward);
  fromHip(pose.footB, pose, -0.13, up, forward);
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
