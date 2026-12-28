import { spawnParty, SWING_TICKS, type Point, type State, type World } from "../core";

/** Somebody in the air: authored pixels along the ground, metres up, and how far they lean. */
export type SwingSpot = Point & { lift: number; lean: number };
export type BranchSwing = { fae: SwingSpot; party: ReadonlyMap<string, SwingSpot> };

/** Height over one crossing: up off the bank, low over the water, up again, and down. */
const ARC: readonly (readonly [number, number])[] = [
  [0, 0], [0.16, 0.95], [0.5, 0.5], [0.84, 1.55], [1, 0],
];
/** Friends push off one after another, and all land by the end. */
const STAGGER = 0.07;
const smooth = (u: number): number => u * u * (3 - 2 * u);
const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));

export function swingLift(u: number): number {
  for (let i = 1; i < ARC.length; i += 1) {
    const [a = 0, low = 0] = ARC[i - 1] ?? []; const [b = 1, high = 0] = ARC[i] ?? [];
    if (u <= b) return low + (high - low) * smooth(clamp01((u - a) / (b - a)));
  }
  return 0;
}

export function swingSpot(from: Point, to: Point, u: number, reducedMotion: boolean): SwingSpot {
  const along = u * 0.4 + smooth(u) * 0.6; const lift = swingLift(u);
  return {
    x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along,
    lift: reducedMotion ? lift * 0.3 : lift,
    // Hanging from the rope, heads point at the branch and feet trail behind.
    lean: reducedMotion ? 0
      : Math.sign(to.x - from.x) * (along - 0.5) * 1.1 * Math.min(1, lift / 0.4),
  };
}

/** Where everybody is on the way over, or null when nobody is swinging. */
export function branchSwing(
  world: World, state: State, alpha: number, reducedMotion: boolean,
): BranchSwing | null {
  const { transition } = state;
  if (transition?.by !== "swing") return null;
  const area = world.areas[transition.target.area];
  const land = area?.spawns[transition.target.spawn];
  if (area === undefined || land === undefined) return null;
  const u = clamp01((transition.elapsed - 1 + alpha) / SWING_TICKS);
  const span = 1 - STAGGER * state.party.length;
  const at = (from: Point, to: Point, turn: number): SwingSpot =>
    swingSpot(from, to, clamp01((u - turn * STAGGER) / span), reducedMotion);
  const slots = spawnParty(world, state.ink, area, land, state.party.map(({ id }) => id));
  return {
    fae: at(state.player, land, 0),
    party: new Map(state.party.map((member, index) => [member.id,
      at(member, slots.find(({ id }) => id === member.id) ?? land, index + 1)])),
  };
}
