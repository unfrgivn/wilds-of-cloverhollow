import type { ActionFrame, TacoContent, World } from "./types";

// Chef Mateo's Taco Truck Kitchen (spec 8.2): shared data shapes, Gentle Timing
// calibration constants, directional topping edge mapping, and UI view projection.
export const tacoToppings = ["beans", "cheese", "salsa", "avocado"] as const;
export type TacoTopping = (typeof tacoToppings)[number];
export type TacoPhase = "ready" | "serving" | "order-clear" | "result";

export type TacoOrder = { customer: string; recipe: TacoTopping[] };

export type TacoGame = {
  game: "taco"; phase: TacoPhase; phaseTicks: number; timeLeft: number;
  orders: TacoOrder[]; orderIndex: number; stepIndex: number; served: number;
  mistakes: number; oopsTicks: number; lastTopping: TacoTopping | null;
  score: number; message: string; revealed: number;
};

export type TacoView = {
  game: "taco"; phase: TacoPhase; phaseTicks: number; timeLeft: number; timeMax: number;
  orders: TacoOrder[]; orderIndex: number; currentOrder: TacoOrder | null; stepIndex: number;
  served: number; totalOrders: number; mistakes: number; oopsTicks: number;
  lastTopping: TacoTopping | null; score: number; toppings: Record<TacoTopping, string>;
  hint: string; canCancel: boolean; message: string; revealed: number;
};

export const GENTLE_TACO_TIME_SCALE = 1.5;
export const GENTLE_TACO_MAX_SIZE = 4;

export function tacoShiftTicks(taco: TacoContent, gentleTiming = false): number {
  return gentleTiming ? Math.round(taco.shiftTicks * GENTLE_TACO_TIME_SCALE) : taco.shiftTicks;
}

export function tacoOrderSize(taco: TacoContent, index: number, gentleTiming = false): number {
  const base = taco.orderSizes[index] ?? taco.orderSizes.at(-1) ?? 3;
  return gentleTiming ? Math.min(GENTLE_TACO_MAX_SIZE, base) : base;
}

// Fresh directional edges map directly to painted topping bowls (holding a key never double-fires).
export function tacoDirectionTopping(input: ActionFrame, prev: ActionFrame): TacoTopping | null {
  if (input.move.y < 0 && !(prev.move.y < 0)) return "beans";
  if (input.move.x > 0 && !(prev.move.x > 0)) return "cheese";
  if (input.move.y > 0 && !(prev.move.y > 0)) return "salsa";
  if (input.move.x < 0 && !(prev.move.x < 0)) return "avocado";
  return null;
}

export function tacoView(
  world: World,
  game: TacoGame,
  gentleTiming = false,
): TacoView {
  const taco = world.arcade.taco;
  const currentOrder = game.orders[game.orderIndex] ?? null;
  const customer = currentOrder?.customer ?? "";
  const hint = game.phase === "ready"
    ? taco.lines.ready
    : game.phase === "serving"
      ? (game.oopsTicks > 0 ? taco.lines.oops : taco.lines.serving)
      : game.phase === "order-clear"
        ? taco.lines.orderUp.replace("{customer}", customer)
        : "";
  return {
    game: "taco", phase: game.phase, phaseTicks: game.phaseTicks, timeLeft: game.timeLeft,
    timeMax: Math.max(game.timeLeft, tacoShiftTicks(taco, gentleTiming)),
    orders: game.orders, orderIndex: game.orderIndex, currentOrder, stepIndex: game.stepIndex,
    served: game.served, totalOrders: game.orders.length, mistakes: game.mistakes,
    oopsTicks: game.oopsTicks, lastTopping: game.lastTopping, score: game.score,
    toppings: taco.toppings, hint, canCancel: game.phase === "ready",
    message: game.message, revealed: game.revealed,
  };
}
