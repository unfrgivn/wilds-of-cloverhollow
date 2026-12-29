/** Digging something up. Seconds since the spade went in, and since the thing was found. */
export const SCOOP_SECONDS = 0.6;
/** How long the hole takes to get as deep as the thing is. */
const DOWN = 1.8;
export const RISE_SECONDS = 1.1;

const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** 0 with the spade in the sand, 1 with the sand thrown over her shoulder. */
export const scoop = (t: number): number => (1 - Math.cos((t / SCOOP_SECONDS) * Math.PI * 2)) / 2;
export const holeDepth = (t: number): number => smooth(clamp01(t / DOWN));

/** The chest comes up out of the hole with a little hop, and then its lid opens. */
export function chestPose(t: number): { up: number; lid: number } {
  const u = clamp01(t / 0.55);
  return { up: smooth(u) + 0.25 * Math.sin(u * Math.PI), lid: smooth(clamp01((t - 0.6) / 0.5)) };
}
