/** A big bird coming down out of the trees to its spot on the ground. */
export const SWOOP_SECONDS = 2.4;

/** Metres off the landing spot, how far the wings are out, and the lean into the glide. */
export type SwoopPose = { x: number; y: number; z: number; wings: number; lean: number };

const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
const smooth = (u: number): number => u * u * (3 - 2 * u);

/** Down in a long curve, a little up again to brake, then feet first. */
export function swoopPose(t: number): SwoopPose {
  const u = clamp01(t / SWOOP_SECONDS); const left = 1 - smooth(clamp01(u / 0.85));
  const brake = Math.sin(clamp01((u - 0.6) / 0.4) * Math.PI);
  return {
    x: 3 * left, z: -3 * left * left, y: 4.2 * left ** 1.5 + 0.25 * brake,
    wings: 1 - smooth(clamp01((u - 0.88) / 0.12)),
    lean: 0.22 * smooth(clamp01(left * 2)) - 0.25 * brake,
  };
}
