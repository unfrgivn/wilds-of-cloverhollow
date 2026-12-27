// The measurements of the playground rides, in metres from each prop's spot: x right,
// y up, z toward the front. src/scene/rides.js builds the rides from these and the rider
// poses sit on them, so nobody can drift through or float off.
import type { Point } from "./types";

export const PI = 3.141592653589793;
const PX_PER_METRE = 38; // PLAZA_SCALE in src/scene/campaign-math.js

/** Deterministic sine: Math.sin may differ between engines. */
export function sine(angle: number): number {
  let x = angle - Math.floor((angle + PI) / (2 * PI)) * 2 * PI;
  if (x > PI / 2) x = PI - x;
  else if (x < -PI / 2) x = -PI - x;
  const s = x * x;
  return x * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - s / 72))));
}
export const cosine = (angle: number): number => sine(angle + PI / 2);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (v: number): number => { const u = clamp01(v); return u * u * (3 - 2 * u); };
export const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

/** The swing frame is turned, so the arc reads from the usual camera. */
export const SWING = {
  yaw: 0.72, pivot: 2.4, rope: 2.02, seatThick: 0.08, seatWide: 1.04, seatDeep: 0.24,
  ropeX: 0.46, maxAngle: 0.9,
  // A long bar on narrow A-frames, so no post stands between her and the camera.
  end: 2.3, spread: 0.5,
} as const;

export const SLIDE = {
  // Turned a little, so she climbs on the camera's side of the ladder.
  yaw: 0.5, z: 0.1, bed: 0.11, railZ: 0.36, railUp: 0.1, ladderZ: 0.38,
  ladderFoot: -1.3, ladderTop: -0.74, ladderHigh: 1.3,
  rungs: [0, 1, 2, 3].map((i) => ({ x: -1.18 + i * 0.13, y: 0.22 + i * 0.3 })),
  rungThick: 0.07, deck: { x: -0.58, y: 1.3, wide: 0.36, thick: 0.1 },
} as const;

export const SEESAW = {
  pivot: 0.52, half: 1.7, seatX: 1.42, seatTop: 0.17, handleX: 1.05, handleTop: 0.4,
  handleZ: 0.17, width: 0.44, tilt: 0.34,
} as const;

/** Where a spot on a turned ride lands on the 2D map. */
export function rideToMap(prop: Point, x: number, z: number, yaw = 0): Point {
  return {
    x: prop.x + (x * cosine(yaw) + z * sine(yaw)) * PX_PER_METRE,
    y: prop.y + (z * cosine(yaw) - x * sine(yaw)) * PX_PER_METRE,
  };
}
/** The reverse: a map spot in a turned ride's own metres. */
export function mapToRide(prop: Point, at: Point, yaw = 0): { x: number; z: number } {
  const x = (at.x - prop.x) / PX_PER_METRE, z = (at.y - prop.y) / PX_PER_METRE;
  return { x: x * cosine(yaw) - z * sine(yaw), z: x * sine(yaw) + z * cosine(yaw) };
}

const BENDS: readonly (readonly [number, number])[] = [
  [-0.46, 1.24], [-0.24, 1.21], [0, 0.98], [0.45, 0.56], [0.9, 0.27], [1.3, 0.2], [1.5, 0.2],
];

/** The chute's centre line, smoothed once. The clay and the rider both follow it. */
export const CHUTE: readonly { x: number; y: number; s: number }[] = (() => {
  const out: { x: number; y: number; s: number }[] = [];
  const at = (i: number): readonly [number, number] =>
    BENDS[Math.max(0, Math.min(BENDS.length - 1, i))] ?? [0, 0];
  const spline = (a: number, b: number, c: number, d: number, t: number): number =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < BENDS.length - 1; i += 1) {
    for (let k = i === 0 ? 0 : 1; k <= 5; k += 1) {
      const t = k / 5;
      const x = spline(at(i - 1)[0], at(i)[0], at(i + 1)[0], at(i + 2)[0], t);
      const y = spline(at(i - 1)[1], at(i)[1], at(i + 1)[1], at(i + 2)[1], t);
      const last = out[out.length - 1];
      const dx = x - (last?.x ?? x), dy = y - (last?.y ?? y), run = dx * dx + dy * dy;
      out.push({ x, y, s: (last?.s ?? 0) + Math.sqrt(run) });
    }
  }
  return out;
})();
export const CHUTE_LENGTH = CHUTE[CHUTE.length - 1]?.s ?? 1;

// The slope at each point, taken across its neighbours, so a rider's tilt never steps.
const SLOPES = CHUTE.map((point, i) => {
  const a = CHUTE[i - 1] ?? point, b = CHUTE[i + 1] ?? point;
  const dx = b.x - a.x, dy = b.y - a.y, long = Math.sqrt(dx * dx + dy * dy) || 1;
  return { dx: dx / long, dy: dy / long };
});

export type ChutePoint = { x: number; y: number; dx: number; dy: number };
/** The centre line `s` metres down the chute and its unit direction; flat past the end. */
export function chuteAt(s: number, out: ChutePoint): ChutePoint {
  let i = 1;
  while (i < CHUTE.length - 1 && (CHUTE[i]?.s ?? 0) < s) i += 1;
  const a = CHUTE[i - 1], b = CHUTE[i], from = SLOPES[i - 1], to = SLOPES[i];
  if (a === undefined || b === undefined || from === undefined || to === undefined) return out;
  const u = (s - a.s) / (b.s - a.s || 1), k = clamp01(u);
  out.x = mix(a.x, b.x, u); out.y = mix(a.y, b.y, u);
  out.dx = mix(from.dx, to.dx, k); out.dy = mix(from.dy, to.dy, k);
  return out;
}
