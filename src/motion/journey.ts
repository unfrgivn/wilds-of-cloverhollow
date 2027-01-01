/** Timing for a ride somewhere: hop aboard, pull away, glide in, hop off. Seconds and metres. */
const HOP = 0.42; const STAGGER = 0.1; const PULL = 5; const TOP = 8; const GLIDE = 1.35;
/** How far off a ride is first seen on its way in. */
export const FAR = 11;

const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** Everybody has a seat this long after the first one jumps. */
export const boarded = (riders: number): number => HOP + STAGGER * (riders - 1) + 0.08;

/** One rider's hop between the ground (0) and a seat (1), and how high it carries them. */
export function hopAboard(t: number, turn: number): { on: number; lift: number } {
  const u = clamp01((t - turn * STAGGER) / HOP);
  return { on: smooth(u), lift: Math.sin(u * Math.PI) * 0.75 };
}

/** How far a ride has gone `t` seconds after it lets go: gently at first, then steadily. */
export function pulledAway(t: number): number {
  if (t <= 0) return 0;
  const ramp = TOP / PULL;
  return t < ramp ? PULL * t * t / 2 : TOP * ramp / 2 + TOP * (t - ramp);
}

/** The same for a boat rowed out to the cove, where it drifts. */
export function rowedOut(t: number): number {
  return t <= 0 ? 0 : 13 * (1 - Math.exp(-((t / 3.4) ** 1.7))) + 0.35 * Math.sin(t * 0.5);
}

/** How far off a ride still is `t` seconds after it comes into sight. */
export const stillOff = (t: number): number => FAR * (1 - clamp01(t / GLIDE)) ** 2;

export type Arrival = { off: number; ashore: number; done: boolean };
/** A ride coming in with `riders` aboard. `ashore` is the hop clock, negative while they sit. */
export function arriving(t: number, riders: number): Arrival {
  const ashore = t - GLIDE - 0.05;
  return { off: stillOff(t), ashore, done: ashore >= boarded(riders) };
}
