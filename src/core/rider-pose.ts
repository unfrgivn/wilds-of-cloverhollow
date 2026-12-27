import { cosine, mix, PI, sine, smooth } from "./ride-geometry";

export type Spot3 = { x: number; y: number; z: number };

/**
 * Where a rider's body goes, in metres from the ride. `hip` is the joint the legs hang
 * from, `pitch` leans the body forward, and feet and hands are places to reach.
 */
export type RiderPose = {
  hip: Spot3; yaw: number; pitch: number;
  footA: Spot3; footB: Spot3; handA: Spot3; handB: Spot3;
  /** Nod, how far the hair trails behind, and a settle that squashes her a little. */
  head: number; hair: number; squash: number;
  /** 0 on her own feet, 1 sat on the ride. */
  sat: number;
};

/** A standing doll's hip joint, and how far the joint sits above what she sits on. */
export const HIP_STAND = 0.47;
export const HIP_SIT = 0.1;

const spot = (): Spot3 => ({ x: 0, y: 0, z: 0 });
export function createRiderPose(): RiderPose {
  return {
    hip: spot(), yaw: 0, pitch: 0, footA: spot(), footB: spot(), handA: spot(), handB: spot(),
    head: 0, hair: 0, squash: 0, sat: 0,
  };
}

export function place(out: Spot3, x: number, y: number, z: number): void {
  out.x = x; out.y = y; out.z = z;
}

/** A spot measured from the hip: to her side, up, and ahead of the way she faces. */
export function fromHip(
  out: Spot3, pose: RiderPose, side: number, up: number, ahead: number,
): void {
  const s = sine(pose.yaw), c = cosine(pose.yaw);
  out.x = pose.hip.x + side * c + ahead * s;
  out.y = pose.hip.y + up;
  out.z = pose.hip.z - side * s + ahead * c;
}

/** Standing or, with a `stride` phase, taking a step. */
export function stand(
  pose: RiderPose, x: number, z: number, yaw: number, stride = 0, gait = 0,
): void {
  const s = sine(stride), c = cosine(stride);
  place(pose.hip, x, HIP_STAND + 0.025 * gait * c * c, z);
  pose.yaw = yaw; pose.pitch = 0.08 * gait;
  pose.head = 0; pose.hair = 0; pose.squash = 0; pose.sat = 0;
  fromHip(pose.footA, pose, 0.115, -pose.hip.y + 0.09 * gait * Math.max(0, c), 0.2 * gait * s);
  fromHip(pose.footB, pose, -0.115, -pose.hip.y + 0.09 * gait * Math.max(0, -c), -0.2 * gait * s);
  fromHip(pose.handA, pose, 0.3, 0.06, 0.03 - 0.17 * gait * s);
  fromHip(pose.handB, pose, -0.3, 0.06, 0.03 + 0.17 * gait * s);
}

function between(out: Spot3, a: Spot3, b: Spot3, flat: number, high: number): void {
  out.x = mix(a.x, b.x, flat); out.y = mix(a.y, b.y, high); out.z = mix(a.z, b.z, flat);
}
export function turnBetween(a: number, b: number, u: number): number {
  const d = b - a - Math.floor((b - a + PI) / (2 * PI)) * 2 * PI;
  return a + d * u;
}

/**
 * Eases one pose into another. `arc` makes it a hop: positive getting on (up before over),
 * negative getting off (over before down), so she clears what she is climbing on.
 */
export function blendPose(
  out: RiderPose, a: RiderPose, b: RiderPose, u: number, arc = 0,
): RiderPose {
  const k = smooth(u), lift = Math.abs(arc) * 4 * k * (1 - k);
  const flat = arc > 0 ? smooth((u - 0.15) / 0.85) : k;
  const high = arc > 0 ? smooth(u / 0.75) : arc < 0 ? smooth((u - 0.3) / 0.7) : k;
  for (const key of ["hip", "footA", "footB", "handA", "handB"] as const) {
    between(out[key], a[key], b[key], flat, high);
    out[key].y += lift;
  }
  out.yaw = turnBetween(a.yaw, b.yaw, k);
  out.pitch = mix(a.pitch, b.pitch, k); out.head = mix(a.head, b.head, k);
  out.hair = mix(a.hair, b.hair, k); out.squash = mix(a.squash, b.squash, k);
  out.sat = mix(a.sat, b.sat, k);
  return out;
}

export function copyPose(out: RiderPose, from: RiderPose): RiderPose {
  return blendPose(out, from, from, 0);
}

type Flat = { x: number; z: number };
export type Path = readonly Flat[];
const length = (a: Flat, b: Flat): number => {
  const x = b.x - a.x, z = b.z - a.z;
  return Math.sqrt(x * x + z * z);
};
export const pathLength = (path: Path): number =>
  path.reduce((sum, p, i) => sum + (i === 0 ? 0 : length(path[i - 1] ?? p, p)), 0);

function pointAlong(path: Path, gone: number): Flat {
  let done = 0, i = 1;
  const start = path[0] ?? { x: 0, z: 0 };
  while (i < path.length - 1) {
    const leg = length(path[i - 1] ?? start, path[i] ?? start);
    if (done + leg >= gone) break;
    done += leg; i += 1;
  }
  const a = path[i - 1] ?? start, b = path[i] ?? a;
  const k = Math.max(0, Math.min(1, (gone - done) / (length(a, b) || 1)));
  return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k) };
}

/** Walking a few corners, turning to face the way she goes and `endYaw` as she arrives. */
export function walkPath(
  pose: RiderPose, path: Path, u: number, endYaw: number, startYaw?: number,
): void {
  const total = pathLength(path), gone = total * smooth(u);
  const here = pointAlong(path, gone);
  // Looking a step either side rounds the corners.
  const reach = 0.35;
  const near = Math.max(0, Math.min(gone - reach, total - reach * 2));
  const from = pointAlong(path, near), to = pointAlong(path, near + reach * 2);
  const heading = total < 0.05 ? endYaw : headingOf(to.x - from.x, to.z - from.z);
  const gait = Math.min(1, total * 3) * smooth(u * 6) * smooth((1 - u) * 6);
  const going = startYaw === undefined ? heading : turnBetween(startYaw, heading, smooth(u / 0.3));
  stand(pose, here.x, here.z,
    turnBetween(going, endYaw, smooth((u - 0.55) / 0.45)), gone * 5.6, gait);
}

/** Deterministic heading for a step along (x, z); 0 faces the front. */
export function headingOf(x: number, z: number): number {
  const ax = Math.abs(x), az = Math.abs(z), big = Math.max(ax, az);
  if (big === 0) return 0;
  const r = Math.min(ax, az) / big;
  let a = r * (PI / 4) + 0.273 * r * (1 - r);
  if (ax > az) a = PI / 2 - a;
  if (z < 0) a = PI - a;
  return x < 0 ? -a : a;
}
