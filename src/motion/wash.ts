/** Something the story clears away or brings in, spreading out from where it happened. */
const REACH = 420; const LONG = 1.1;

/** Seconds before the change arrives this many authored pixels away. */
export const washDelay = (distance: number): number => Math.min(2.2, distance / REACH);

/** How much yarn is still on, `t` seconds after it began to come or go. */
export function washLeft(t: number, distance: number, coming: boolean): number {
  const u = Math.min(1, Math.max(0, (t - washDelay(distance)) / LONG));
  return coming ? u : 1 - u;
}

/** How much of a thing is there, `t` seconds after it began to come or go. */
export function washSize(t: number, distance: number, coming: boolean): number {
  const u = Math.min(1, Math.max(0, (t - washDelay(distance)) / LONG));
  // It swells a little before it goes, and lands a little big when it comes.
  const back = (v: number): number => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
  return Math.max(0, back(coming ? u : 1 - u));
}

export const washOver = (t: number, distance: number): boolean =>
  t >= washDelay(distance) + LONG;
