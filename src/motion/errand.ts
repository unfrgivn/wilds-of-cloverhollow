/** An animal friend's trip: over there, in or up or behind, and back with something. Seconds. */
export type ErrandWay = "dive" | "burrow" | "climb" | "behind";

/** Where the animal is on its way from its friends (0) to the foot of the thing (1), and beyond. */
export type ErrandPose = {
  along: number;
  /** From the foot (0) to the very spot (1): the middle of the pool, the hole, behind the box. */
  into: number;
  /** Metres off the ground. */
  lift: number;
  /** Nose up a trunk or down into the water, in radians. */
  pitch: number;
  size: number; hidden: boolean;
};

const SPEED = 4.4;
/** Seconds between the foot of the thing and out of sight, going and coming. */
const ACT: Readonly<Record<ErrandWay, number>> = {
  dive: 0.75, burrow: 0.5, climb: 1.15, behind: 0.45,
};
const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
const smooth = (u: number): number => u * u * (3 - 2 * u);
/** Up the bark on all fours. */
const STEEP = 1.35;

export const runSeconds = (metres: number): number =>
  Math.max(0.35, Math.min(1.8, metres / SPEED));
export const errandSeconds = (way: ErrandWay, metres: number): number =>
  runSeconds(metres) + ACT[way];

/** `t` counts from the start going, and down to nothing coming home, so both share one path. */
export function errandPose(
  way: ErrandWay, t: number, metres: number, height: number,
): ErrandPose {
  const run = runSeconds(metres); const along = smooth(clamp01(t / run));
  const u = clamp01((t - run) / ACT[way]); const stand = { along, into: 0, lift: 0, pitch: 0,
    size: 1, hidden: false };
  if (u === 0) return stand;
  const hidden = u > 0.999;
  if (way === "dive") {
    // A leap off the bank, nose down, and under.
    const air = clamp01(u / 0.8);
    return {
      ...stand, into: air, lift: Math.sin(air * Math.PI) * 0.55 - clamp01((u - 0.7) / 0.3) * 0.6,
      pitch: -0.5 + air * 1.5, hidden,
    };
  }
  if (way === "burrow") {
    return { ...stand, into: u, lift: Math.sin(u * Math.PI) * 0.35 + height * u,
      size: 1 - 0.75 * smooth(clamp01((u - 0.5) * 2)), hidden };
  }
  if (way === "climb") {
    const up = clamp01(u / 0.8); const inside = clamp01((u - 0.8) / 0.2);
    return { ...stand, into: Math.min(1, u * 6) * 0.6 + inside * 0.4, lift: height * up,
      pitch: STEEP * Math.min(1, u * 8) * (1 - inside), size: 1 - 0.8 * inside, hidden };
  }
  return { ...stand, into: u, lift: Math.abs(Math.sin(u * Math.PI * 2)) * 0.15, hidden };
}
