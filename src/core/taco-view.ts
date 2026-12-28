import type { TacoContent, TacoStage, World } from "./types";

// Chef Mateo's Taco Truck Kitchen (spec 8.2): the shift's data shapes and what
// the close-up is shown of them.
export const tacoToppings = ["beans", "cheese", "salsa", "avocado", "lime"] as const;
export const tacoDecoys = ["burnt", "seashell", "fish", "jelly", "nuggets", "mac"] as const;
export type TacoTopping = (typeof tacoToppings)[number];
export type TacoItemKind = TacoTopping | (typeof tacoDecoys)[number];
export type TacoPhase = "ready" | "serving" | "result";
export type TacoBeat = "served" | "lost" | "ruined";

/** One thing riding the belt: `x` runs from 0 (where it appears) to the belt's length. */
export type TacoItem = { id: number; kind: TacoItemKind; x: number };

export type TacoTicket = {
  order: number; customer: string; need: TacoTopping[]; got: TacoTopping[];
  patience: number; patienceMax: number;
};

/** A place on the rail. A served or lost ticket hangs there until its beat ends. */
export type TacoSlot = {
  ticket: TacoTicket | null; beat: TacoBeat | null; beatTicks: number;
  /** What went in the bin, while the `ruined` beat runs. */
  wrong: TacoItemKind | null;
};

export type TacoGame = {
  game: "taco"; phase: TacoPhase; phaseTicks: number; rng: number; gentle: boolean;
  /** Ticks of the shift so far. */
  elapsed: number; items: TacoItem[]; nextItemId: number;
  /** Total belt movement, for drawing its slats. */
  travel: number;
  /** For each topping, how many items have appeared since it last did. */
  wait: Record<TacoTopping, number>;
  slots: TacoSlot[]; selected: number; issued: number; lull: number; cooldown: number;
  placed: number; served: number; lost: number; ruined: number;
  score: number; message: string; revealed: number;
};

export type TacoView = {
  game: "taco"; phase: TacoPhase; phaseTicks: number; elapsed: number; travel: number;
  items: TacoItem[]; belt: TacoContent["belt"]; slots: TacoSlot[]; selected: number;
  /** The item Confirm would take now, and whether her hands are still busy. */
  target: number | null; locked: boolean;
  names: TacoContent["items"]; served: number; lost: number; ruined: number;
  /** Lost orders that end the shift, or null when nothing does (Gentle Timing). */
  lostLimit: number | null;
  totalOrders: number; score: number; hint: string; touchHint: string; canCancel: boolean;
  message: string; revealed: number;
};

export const tacoSpotless = (
  game: Pick<TacoGame, "served" | "ruined" | "lost">, orders: number,
): boolean => game.served >= orders && game.ruined === 0 && game.lost === 0;

/** A slot whose ticket still takes toppings. */
export const tacoLive = (slot: TacoSlot | undefined): boolean =>
  slot !== undefined && slot.ticket !== null && slot.beat !== "served" && slot.beat !== "lost";

/** The pace now: that of the latest order to come in. */
export function stageOf(taco: TacoContent, game: TacoGame): TacoStage {
  const stage = taco.orders[Math.max(0, game.issued - 1)] ?? taco.orders[0];
  if (stage === undefined) throw new Error("the taco truck has no orders");
  return stage;
}

export const tacoBeltSpeed = (taco: TacoContent, game: TacoGame): number =>
  stageOf(taco, game).speed * (game.gentle ? taco.gentle.speed : 1);

// The belt item a press grabs: the tapped one within reach, or on Confirm the
// one nearest the marker inside the zone. Undefined is an empty grab.
export function tacoGrabTarget(
  belt: TacoContent["belt"], items: readonly TacoItem[], tapped: number | undefined,
): TacoItem | undefined {
  const off = (item: TacoItem): number => Math.abs(item.x - belt.grabAt);
  if (tapped !== undefined)
    return items.find((item) => item.id === tapped && off(item) <= belt.reach);
  return items.filter((item) => off(item) <= belt.zone).sort((a, b) => off(a) - off(b))[0];
}

/** What Confirm would take if pressed now, matching the step that follows. */
function aimed(taco: TacoContent, game: TacoGame): number | null {
  if (game.phase !== "serving" || game.cooldown > 1 || !tacoLive(game.slots[game.selected]))
    return null;
  const speed = tacoBeltSpeed(taco, game);
  const moved = game.items.map((item) => ({ ...item, x: item.x + speed }));
  return tacoGrabTarget(taco.belt, moved, undefined)?.id ?? null;
}

export function tacoView(world: World, game: TacoGame): TacoView {
  const taco = world.arcade.taco;
  const { lines } = taco;
  const beat = game.slots.find((slot) => slot.beat === "lost") ??
    game.slots.find((slot) => slot.beat === "ruined") ??
    game.slots.find((slot) => slot.beat === "served");
  const customer = beat?.ticket?.customer ?? "";
  const said = game.phase !== "serving" || beat === undefined ? null
    : beat.beat === "lost" ? lines.lost.replace("{customer}", customer)
      : beat.beat === "served" ? lines.orderUp.replace("{customer}", customer)
        : lines.oops.replace("{item}", beat.wrong === null ? "" : taco.items[beat.wrong]);
  const hint = game.phase === "ready" ? lines.ready
    : game.phase === "serving" ? said ?? lines.serving : "";
  const touchHint = game.phase === "ready" ? lines.readyTouch
    : game.phase === "serving" ? said ?? lines.servingTouch : "";
  return {
    game: "taco", phase: game.phase, phaseTicks: game.phaseTicks, elapsed: game.elapsed,
    travel: game.travel, items: game.items, belt: taco.belt, slots: game.slots,
    selected: game.selected, target: aimed(taco, game), locked: game.cooldown > 1,
    names: taco.items, served: game.served, lost: game.lost,
    ruined: game.ruined, lostLimit: game.gentle ? null : taco.lostLimit,
    totalOrders: taco.orders.length, score: game.score, hint, touchHint,
    canCancel: game.phase === "ready", message: game.message, revealed: game.revealed,
  };
}
