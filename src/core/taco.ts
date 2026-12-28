import { activeBlessingEffects } from "./blessings";
import { nextRandom } from "./random";
import {
  stageOf, tacoBeltSpeed, tacoDecoys, tacoGrabTarget, tacoLive, tacoSpotless, tacoToppings,
  tacoView,
  type TacoBeat, type TacoGame, type TacoItem, type TacoItemKind, type TacoPhase,
  type TacoSlot, type TacoTicket, type TacoTopping, type TacoView,
} from "./taco-view";
import type { ActionFrame, ArcadeStep, State, TacoContent, TacoStage, World } from "./types";

export {
  tacoBeltSpeed, tacoDecoys, tacoGrabTarget, tacoLive, tacoSpotless, tacoToppings, tacoView,
  type TacoBeat, type TacoGame, type TacoItem, type TacoItemKind, type TacoPhase,
  type TacoSlot, type TacoTicket, type TacoTopping, type TacoView,
};

// Chef Mateo's Taco Truck Kitchen (spec 8.2): food rides a belt past Fae, and
// she grabs what the picked ticket still needs.
//
//   items ──▶ ──▶ [ reach [ zone ▲ ] reach ] ──▶ gone
//                           Confirm: the item in the zone
//                           tap: any item within reach
//
//   ready ──confirm──▶ serving ──all orders done, or too many lost──▶ result
//
// The game draws from its own random state, seeded from the world's as it opens.

const emptySlot = (): TacoSlot => ({ ticket: null, beat: null, beatTicks: 0, wrong: null });

export function newTaco(taco: TacoContent, state: State): [TacoGame, State] {
  const [, drawn] = nextRandom(state);
  return [{
    game: "taco", phase: "ready", phaseTicks: 0, rng: drawn.rng, gentle: false, elapsed: 0,
    items: [], nextItemId: 0, travel: 0,
    wait: { beans: 0, cheese: 0, salsa: 0, avocado: 0, lime: 0 },
    slots: Array.from({ length: Math.max(...taco.orders.map((stage) => stage.open)) }, emptySlot),
    selected: 0, issued: 0, lull: 0, cooldown: 0, placed: 0, served: 0, lost: 0, ruined: 0,
    score: 0, message: "", revealed: 0,
  }, drawn];
}

// Everything random below draws from `game.rng` in place; `game` is a fresh copy.
function roll<T>(game: TacoGame, from: readonly T[]): T {
  const [value, next] = nextRandom({ rng: game.rng });
  game.rng = next.rng;
  const pick = from[Math.min(from.length - 1, Math.floor(value * from.length))];
  if (pick === undefined) throw new Error("the taco truck drew from nothing");
  return pick;
}

function chance(game: TacoGame, odds: number): boolean {
  const [value, next] = nextRandom({ rng: game.rng });
  game.rng = next.rng;
  return value < odds;
}

/** Toppings some open ticket still lacks. */
export function tacoNeeded(game: Pick<TacoGame, "slots">): TacoTopping[] {
  return tacoToppings.filter((topping) => game.slots.some((slot) => tacoLive(slot) &&
    slot.ticket !== null && slot.ticket.need.includes(topping) &&
    !slot.ticket.got.includes(topping)));
}

// The next thing onto the belt. A needed topping that has waited too long is
// forced, so each turns up within `belt.within` items.
function nextKind(taco: TacoContent, game: TacoGame): TacoItemKind {
  const needed = tacoNeeded(game);
  const oldest = needed.reduce<TacoTopping | null>((best, topping) =>
    best === null || game.wait[topping] > game.wait[best] ? topping : best, null);
  if (oldest !== null && game.wait[oldest] >= taco.belt.within - needed.length) return oldest;
  const decoys = stageOf(taco, game).decoys * (game.gentle ? taco.gentle.decoys : 1);
  if (needed.length > 0 && !chance(game, decoys)) return roll(game, needed);
  // Silly food, or a good topping nobody wants just now.
  return roll<TacoItemKind>(game,
    [...tacoDecoys, ...tacoToppings.filter((topping) => !needed.includes(topping))]);
}

function fillBelt(taco: TacoContent, game: TacoGame, first: number): void {
  for (;;) {
    const last = game.items.at(-1);
    const x = last === undefined ? first : last.x - taco.belt.gap;
    if (x < 0 && (last === undefined || last.x < 0)) return;
    const kind = nextKind(taco, game);
    for (const topping of tacoToppings) game.wait[topping] += 1;
    for (const topping of tacoToppings) if (topping === kind) game.wait[topping] = 0;
    game.items.push({ id: game.nextItemId, kind, x });
    game.nextItemId += 1;
  }
}

// A recipe unlike every ticket now hanging.
function newTicket(taco: TacoContent, game: TacoGame, stage: TacoStage): TacoTicket {
  const open = game.slots.flatMap((slot) => slot.ticket === null ? [] : [slot.ticket]);
  const taken = new Set(open.map((ticket) => [...ticket.need].sort().join()));
  let need: TacoTopping[] = [];
  for (let tries = 0; tries < 8; tries += 1) {
    const pool: TacoTopping[] = [...tacoToppings];
    need = [];
    while (need.length < stage.toppings && pool.length > 0) {
      const topping = roll(game, pool);
      pool.splice(pool.indexOf(topping), 1);
      need.push(topping);
    }
    if (!taken.has([...need].sort().join())) break;
  }
  const free = taco.customers.filter((name) => !open.some((ticket) => ticket.customer === name));
  const patience = Math.round(stage.patienceTicks * (game.gentle ? taco.gentle.patience : 1));
  return {
    order: game.issued, customer: roll(game, free.length > 0 ? free : taco.customers),
    need, got: [], patience, patienceMax: patience,
  };
}

// Hangs the next order when there's a place for it: on its time, or after a
// short lull when the rail is bare.
function hangOrders(taco: TacoContent, game: TacoGame): void {
  const stage = taco.orders[game.issued];
  const live = game.slots.filter(tacoLive).length;
  game.lull = live === 0 ? game.lull + 1 : 0;
  if (stage === undefined || live >= stage.open) return;
  if (game.elapsed < stage.atTicks && game.lull < taco.lullTicks) return;
  const index = game.slots.findIndex((slot) => slot.ticket === null);
  if (index < 0) return;
  game.slots[index] = { ...emptySlot(), ticket: newTicket(taco, game, stage) };
  game.issued += 1;
  game.lull = 0;
  if (!tacoLive(game.slots[game.selected])) game.selected = index;
}

/** The next slot from `from` in `direction` that still takes toppings, else `from`. */
function stepSlot(slots: readonly TacoSlot[], from: number, direction: -1 | 1): number {
  for (let step = 1; step <= slots.length; step += 1) {
    const index = (from + direction * step + slots.length * step) % slots.length;
    if (tacoLive(slots[index])) return index;
  }
  return from;
}

function place(taco: TacoContent, game: TacoGame, kind: TacoItemKind): void {
  const slot = game.slots[game.selected];
  const ticket = slot?.ticket;
  if (slot === undefined || ticket === null || ticket === undefined) return;
  const topping = tacoToppings.find((item) => item === kind);
  if (topping === undefined || !ticket.need.includes(topping) || ticket.got.includes(topping)) {
    game.ruined += 1;
    game.slots[game.selected] = {
      ticket: { ...ticket, got: [] }, beat: "ruined", beatTicks: taco.binTicks, wrong: kind,
    };
    return;
  }
  const got = [...ticket.got, topping];
  game.placed += 1;
  if (got.length < ticket.need.length) {
    game.slots[game.selected] = { ...emptySlot(), ticket: { ...ticket, got } };
    return;
  }
  game.served += 1;
  game.score += got.length * taco.points.topping + taco.points.order;
  game.slots[game.selected] = {
    ticket: { ...ticket, got }, beat: "served", beatTicks: taco.beatTicks, wrong: null,
  };
}

function serve(
  taco: TacoContent, game: TacoGame, input: ActionFrame, previous: ActionFrame,
): void {
  game.elapsed += 1;
  game.phaseTicks += 1;
  game.cooldown = Math.max(0, game.cooldown - 1);
  const speed = tacoBeltSpeed(taco, game);
  game.travel += speed;
  game.items = game.items.map((item) => ({ ...item, x: item.x + speed }))
    .filter((item) => item.x <= taco.belt.length);

  game.slots = game.slots.map((slot): TacoSlot => {
    const beatTicks = Math.max(0, slot.beatTicks - 1);
    const over = slot.beat !== null && beatTicks === 0;
    if (slot.beat === "served" || slot.beat === "lost")
      return over ? emptySlot() : { ...slot, beatTicks };
    const after = over ? { ...emptySlot(), ticket: slot.ticket } : { ...slot, beatTicks };
    if (after.ticket === null) return after;
    const patience = after.ticket.patience - 1;
    if (patience > 0) return { ...after, ticket: { ...after.ticket, patience } };
    game.lost += 1;
    return {
      ticket: { ...after.ticket, patience: 0 }, beat: "lost", beatTicks: taco.beatTicks,
      wrong: null,
    };
  });

  if (input.target !== undefined && tacoLive(game.slots[input.target]))
    game.selected = input.target;
  else if (input.move.x < 0 && !(previous.move.x < 0))
    game.selected = stepSlot(game.slots, game.selected, -1);
  else if (input.move.x > 0 && !(previous.move.x > 0))
    game.selected = stepSlot(game.slots, game.selected, 1);
  else if (!tacoLive(game.slots[game.selected]))
    game.selected = stepSlot(game.slots, game.selected, 1);

  // Grabbing thin air fumbles, and flapping on keeps the hands busy: mashing gets nothing.
  const pressed = input.confirm && !previous.confirm;
  if (pressed && game.cooldown > 0) game.cooldown = taco.belt.emptyTicks;
  else if (game.cooldown === 0 && (pressed || input.choose !== undefined) &&
      tacoLive(game.slots[game.selected])) {
    const item = tacoGrabTarget(taco.belt, game.items, input.choose);
    if (item !== undefined) {
      game.items = game.items.filter((other) => other.id !== item.id);
      place(taco, game, item.kind);
    } else if (input.choose === undefined) game.cooldown = taco.belt.emptyTicks;
  }

  hangOrders(taco, game);
  fillBelt(taco, game, 0);
}

function finishShift(world: World, state: State, game: TacoGame): ArcadeStep {
  const taco = world.arcade.taco;
  const spotless = tacoSpotless(game, taco.orders.length);
  const tip = activeBlessingEffects(world, state).tacoTipCoins;
  const coinsEarned = game.served * (taco.coinsPerOrder + tip) +
    (spotless ? taco.spotlessBonus : 0);
  const snacksEarned = spotless ? taco.snacksSpotless
    : game.served >= taco.snacksFrom ? taco.snacks : 0;
  const line = spotless ? taco.lines.spotless
    : snacksEarned > 0 ? taco.lines.great
      : game.served > 0 ? taco.lines.good : taco.lines.none;
  const message = line.replace("{orders}", String(game.served))
    .replace("{coins}", String(coinsEarned)).replace("{snacks}", String(snacksEarned));
  return {
    arcade: {
      ...game, phase: "result", phaseTicks: 0, message, revealed: 0,
      score: game.score + (spotless ? taco.points.spotless : 0),
    },
    prizes: state.prizes,
    tickets: state.tickets,
    snacks: state.snacks + snacksEarned,
    ...(coinsEarned > 0 ? { coins: state.coins + coinsEarned } : {}),
  };
}

export function stepTaco(
  world: World,
  state: State,
  game: TacoGame,
  input: ActionFrame,
  gentleTiming = false,
): ArcadeStep {
  const taco = world.arcade.taco;
  const previous = state.previousInput;
  const pressConfirm = input.confirm && !previous.confirm;
  const pressCancel = input.cancel && !previous.cancel;
  const kept = { prizes: state.prizes, tickets: state.tickets, snacks: state.snacks };

  switch (game.phase) {
    case "ready": {
      if (!pressConfirm)
        return { arcade: { ...game, phaseTicks: game.phaseTicks + 1 }, ...kept };
      const shift: TacoGame = {
        ...game, phase: "serving", phaseTicks: 0, gentle: gentleTiming,
        slots: [...game.slots], wait: { ...game.wait }, items: [],
      };
      hangOrders(taco, shift);
      // The belt starts loaded up to just short of the marker.
      fillBelt(taco, shift, taco.belt.grabAt - taco.belt.gap);
      return { arcade: shift, ...kept };
    }
    case "serving": {
      const shift: TacoGame = { ...game, slots: [...game.slots], wait: { ...game.wait } };
      serve(taco, shift, input, previous);
      const hanging = shift.slots.some((slot) => slot.ticket !== null);
      const closed = !shift.gentle && shift.lost >= taco.lostLimit &&
        !shift.slots.some((slot) => slot.beat === "lost");
      const done = shift.issued >= taco.orders.length && !hanging;
      return closed || done ? finishShift(world, state, shift) : { arcade: shift, ...kept };
    }
    case "result": {
      const dismiss = pressConfirm || pressCancel;
      if (game.revealed < game.message.length) {
        const revealed = dismiss
          ? game.message.length
          : Math.min(game.message.length, game.revealed + world.tunables.interact.revealPerTick);
        return { arcade: { ...game, revealed }, ...kept };
      }
      return { arcade: dismiss ? null : game, ...kept };
    }
  }
}
