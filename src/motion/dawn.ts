/** The dream's gold light: it gathers as the last line is read, and thins once she is home. */
const GATHER = 2.6; const THIN = 1.9;
/** The tree can still just be made out through it until she goes. */
const NEARLY = 0.88;

/** Where the Ancient Tree stands in its clearing, in area pixels. */
const TREE = { x: 980, y: 620 }; const BESIDE = 200;
/** Everybody is turned to the tree, rather than to an owl across the clearing. */
export const calledBy = (look: { x: number; y: number } | undefined): boolean =>
  look !== undefined && Math.hypot(look.x - TREE.x, look.y - TREE.y) < BESIDE;

export function goldLight(
  now: number, dt: number, { ending, away }: { ending: boolean; away: boolean },
): number {
  if (away && now > 0) return 1;
  return ending ? Math.min(NEARLY, now + (dt * NEARLY) / GATHER) : Math.max(0, now - dt / THIN);
}
