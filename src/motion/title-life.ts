/** Things that simply happen on the title while nobody is doing anything. */
export type ActName = "kid-left" | "kid-right" | "star" | "squirrel" | "owl" | "bunny";
/** Seconds the kid in the hood is out for; what is left of his turn is Fae's. */
export const PEEP = 4.6;
export type Act = { name: ActName; /** Seconds since it began. */ since: number; long: number };

/** When each begins, in seconds after the title first shows, and how long it takes. */
const PLAN: readonly (readonly [ActName, number, number])[] = [
  ["kid-left", 7, 7], ["star", 14.2, 1.3], ["squirrel", 16, 8], ["kid-right", 27, 7],
  ["owl", 34, 8], ["bunny", 44, 6], ["star", 52, 1.3],
];
/** It all comes round again after this long. */
export const ROUND = 56;

export function actsAt(age: number, still: boolean): Act[] {
  if (still || age < 0) return [];
  const now = age % ROUND;
  return PLAN.filter(([, from, long]) => now >= from && now < from + long)
    .map(([name, from, long]) => ({ name, since: now - from, long }));
}

const smooth = (u: number): number => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};

/**
 * Somebody in a hood peeping round a tree: `up` is how far out he is, `look` where his face
 * turns. He creeps out, looks one way and the other, sees he is seen, and is gone in a blink.
 * `spotted` is how many seconds ago he was poked, if he was.
 */
export function peep(
  since: number, spotted: number | null,
): { up: number; look: number; gasp: number } {
  // Poked, he goes at once.
  const gone = spotted === null ? PEEP - 0.35 : since - spotted + 0.25;
  return {
    up: smooth(since / 0.9) * (1 - smooth((since - gone) / 0.22)),
    look: 0.7 * Math.sin(Math.max(0, since - 1) * 2.4) * (1 - smooth((since - gone + 0.9) / 0.2)),
    gasp: smooth((since - gone + 0.6) / 0.12) * (1 - smooth((since - gone) / 0.1)),
  };
}
/** Fae has a feeling somebody was there, always a moment too late: 0 to 1. */
export const glance = (since: number): number =>
  smooth((since - PEEP + 0.25) / 0.4) * (1 - smooth((since - PEEP - 1.3) / 0.6));
