import {
  HOP_TICKS, spawnParty, SWING_TICKS, type Direction, type Point, type State, type World,
} from "../core";

/** Somebody in the air: authored pixels along the ground, metres up, and how far they lean. */
export type SwingSpot = Point & { lift: number; lean: number };
export type BranchSwing = {
  fae: SwingSpot; party: ReadonlyMap<string, SwingSpot>;
  /** In a seat or on a stone, facing this way, instead of hanging from the rope. */
  seated?: Direction;
};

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

/** One skip after another: every stone, then the far bank, then a last one to spare. */
export function hopSpot(
  from: Point, to: Point, stones: readonly Point[], u: number, reducedMotion: boolean,
): SwingSpot {
  const ahead = [...stones].sort((a, b) => (a.x - b.x) * Math.sign(to.x - from.x));
  const last = ahead.at(-1) ?? from; const mid = (k: number): Point =>
    ({ x: last.x + (to.x - last.x) * k, y: last.y + (to.y - last.y) * k });
  const way = [from, ...ahead, mid(0.33), mid(0.67), to];
  const along = Math.min(way.length - 1.001, clamp01(u) * (way.length - 1));
  const a = way[Math.floor(along)] ?? from; const b = way[Math.floor(along) + 1] ?? to;
  const k = u >= 1 ? 1 : along % 1;
  return {
    x: a.x + (b.x - a.x) * smooth(k), y: a.y + (b.y - a.y) * smooth(k),
    lift: Math.sin(k * Math.PI) * (reducedMotion ? 0.12 : 0.5), lean: 0,
  };
}

/** Where everybody is on the way over, or null when nobody is swinging or hopping. */
export function branchSwing(
  world: World, state: State, alpha: number, reducedMotion: boolean,
): BranchSwing | null {
  const { transition } = state;
  if (transition?.by !== "swing" && transition?.by !== "hop") return null;
  const hopping = transition.by === "hop";
  const area = world.areas[transition.target.area];
  const land = area?.spawns[transition.target.spawn];
  if (area === undefined || land === undefined) return null;
  const u = clamp01((transition.elapsed - 1 + alpha) / (hopping ? HOP_TICKS : SWING_TICKS));
  const stones = area.puzzles?.steppingStones?.flatMap((row) => row.stones) ?? [];
  const span = 1 - STAGGER * state.party.length;
  const at = (from: Point, to: Point, turn: number): SwingSpot =>
    hopping ? hopSpot(from, to, stones, clamp01((u - turn * STAGGER) / span), reducedMotion)
      : swingSpot(from, to, clamp01((u - turn * STAGGER) / span), reducedMotion);
  const slots = spawnParty(world, state.ink, area, land, state.party.map(({ id }) => id));
  return {
    fae: at(state.player, land, 0),
    ...(hopping ? { seated: land.x < state.player.x ? "left" : "right" } : {}),
    party: new Map(state.party.map((member, index) => [member.id,
      at(member, slots.find(({ id }) => id === member.id) ?? land, index + 1)])),
  };
}
