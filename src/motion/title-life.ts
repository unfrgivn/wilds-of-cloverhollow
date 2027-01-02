/** Things that simply happen on the title while nobody is doing anything. */
export type ActName =
  | "kid-left" | "kid-right" | "star" | "squirrel" | "owl" | "bunny" | "yarn" | "windows";
/** Seconds the kid in the hood is out for; what is left of his turn is Fae's. */
export const PEEP = 4.6;
export type Act = { name: ActName; /** Seconds since it began. */ since: number; long: number };

/** When each begins, in seconds after the title first shows, and how long it takes. */
const PLAN: readonly (readonly [ActName, number, number])[] = [
  ["kid-left", 7, 7], ["star", 14.2, 1.3], ["yarn", 16, 7], ["squirrel", 26, 8],
  ["windows", 35, 8], ["kid-right", 44, 7], ["owl", 52, 8], ["bunny", 61, 6], ["star", 69, 1.3],
];
/** It all comes round again after this long. */
export const ROUND = 73;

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

/** When Maddie's paw lands on the ball of yarn, in seconds after she sets off. */
const SWATS = [2.2, 3, 4.1] as const;
/**
 * Maddie off to bat the yarn: `along` is how far she is from her place (0) to the ball (1),
 * `paw` how far the arm is out (0.8 rests on top of the ball, more is above it), and `tug`
 * how long ago the thread was last pulled.
 */
export function batting(since: number): { along: number; paw: number; tug: number | null } {
  const last = SWATS.filter((at) => since >= at).at(-1);
  const reach = smooth((since - 1.5) / 0.35) * (1 - smooth((since - 4.3) / 0.4));
  const lift = Math.max(0, ...SWATS.map((at) => 1 - Math.abs(since - at + 0.25) / 0.25));
  return {
    along: smooth((since - 0.2) / 1.1) * (1 - smooth((since - 5.1) / 1.1)),
    paw: reach * (0.8 + 0.3 * lift),
    tug: last === undefined ? null : since - last,
  };
}

/** One cottage goes dark for a while; in another, somebody small crosses both windows. */
export const isDark = (since: number): boolean => since > 0.4 && since < 7.4;
/** Which window the shadow is in, and how far across it, -1 to 1. It stops to look out. */
export function shadowAt(since: number): { window: 0 | 1; across: number } | null {
  if (since > 1.4 && since < 3) return { window: 0, across: (since - 2.2) / 0.8 };
  if (since <= 3.6 || since >= 6.6) return null;
  const across = since < 4.4 ? (since - 4.4) / 0.8 : since > 5.8 ? (since - 5.8) / 0.8 : 0;
  return { window: 1, across };
}

/** The letter whose star the squirrel takes, and how many hops its whole run is. */
export const STAR_OVER = 10;
export const HOPS = 13;
const THIEF = PLAN.find(([name]) => name === "squirrel");
/** How much of the low star is in the sky: none once it is stolen, until the next round. */
export function lowStar(age: number, still: boolean): number {
  if (still) return 1;
  const now = Math.max(0, age) % ROUND;
  if (THIEF === undefined) return 1;
  const [, from, long] = THIEF;
  return now >= from + long * (STAR_OVER + 0.92) / HOPS ? 0 : smooth((now - 1) / 1.2);
}
