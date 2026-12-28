// Scripted players for Chef Mateo's belt (spec 8.2). Each only presses what a player can: Confirm
// and Left / Right.
//
// perfect: reacts on the tick, never misreads, switches tickets as early as it can.
// kid: decides about an item when it's 1.2 items short of the marker; 6% of decisions are wrong
//   (passes a wanted one, or grabs a silly one); presses with a 10 tick (1/6 s) timing wobble;
//   needs 30 ticks (0.5 s) after switching tickets or after any order is served, lost or binned;
//   and 1 time in 10 that a grab needs another ticket, forgets to switch first.
// weak: the kid, but 45 ticks to react and 10% of decisions wrong. Reported, not held.
// masher: taps Confirm every other tick and never looks.
// idle: starts the shift and puts the controller down.
import {
  blankInput, createState, openArcade, step, tacoBeltSpeed, tacoGrabTarget, tacoLive,
  type ActionFrame, type State, type TacoGame, type TacoItem, type World,
} from "../../src/core";

export type TacoBot = "perfect" | "kid" | "weak" | "masher" | "idle";
export type TacoShift = {
  served: number; lost: number; ruined: number; spotless: boolean; closed: boolean;
  seconds: number; score: number; coins: number;
  /** Whether the first, teaching order was served. */
  first: boolean;
};

const KID = { reaction: 30, mistakes: 0.06, forgets: 0.1, wobble: 10, lookAhead: 1.2 };
const WEAK = { ...KID, reaction: 45, mistakes: 0.1 };
const confirm = (): ActionFrame => ({ ...blankInput(), confirm: true });
const sideways = (x: -1 | 1): ActionFrame => ({ ...blankInput(), move: { x, y: 0 } });

/** The live ticket with the least patience that still lacks `kind`. */
function wanting(game: TacoGame, kind: string): number | undefined {
  let best: number | undefined;
  game.slots.forEach((slot, index) => {
    const ticket = slot.ticket;
    if (!tacoLive(slot) || ticket === null) return;
    if (!ticket.need.some((item) => item === kind && !ticket.got.includes(item))) return;
    const held = best === undefined ? undefined : game.slots[best]?.ticket;
    if (held === null || held === undefined || ticket.patience < held.patience) best = index;
  });
  return best;
}

const toward = (game: TacoGame, slot: number): ActionFrame =>
  sideways(slot > game.selected ? 1 : -1);

function perfect(world: World, game: TacoGame): ActionFrame {
  const belt = world.arcade.taco.belt;
  const next = game.items.filter((item) => item.x <= belt.grabAt + belt.zone)
    .find((item) => wanting(game, item.kind) !== undefined);
  if (next === undefined) return blankInput();
  const slot = wanting(game, next.kind) ?? game.selected;
  if (slot !== game.selected) return toward(game, slot);
  return tacoGrabTarget(belt, game.items, undefined)?.id === next.id ? confirm() : blankInput();
}

function kidPlayer(
  world: World, seed: number, kid: typeof KID,
): (game: TacoGame) => ActionFrame {
  let roll = (seed * 7919 + 17) >>> 0;
  const random = (): number => {
    roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0;
    return roll / 4294967296;
  };
  const bell = (): number => Math.sqrt(-2 * Math.log(1 - random())) *
    Math.cos(2 * Math.PI * random());
  const belt = world.arcade.taco.belt;
  type Plan = { take: boolean; blunder: boolean; forgot: boolean; aim: number };
  const seen = new Map<number, Plan>();
  let wait = 0, events = 0;
  return (game) => {
    const happened = game.served + game.lost + game.ruined;
    if (happened !== events) { events = happened; wait = kid.reaction; }
    if (wait > 0) { wait -= 1; return blankInput(); }
    const think = (item: TacoItem): void => {
      if (seen.has(item.id) || item.x < belt.grabAt - kid.lookAhead * belt.gap) return;
      const wanted = wanting(game, item.kind) !== undefined;
      const blunder = random() < kid.mistakes;
      seen.set(item.id, {
        take: wanted !== blunder, blunder, forgot: random() < kid.forgets,
        aim: belt.grabAt + bell() * kid.wobble * tacoBeltSpeed(world.arcade.taco, game),
      });
    };
    game.items.forEach(think);
    const next = game.items.find((item) => {
      const plan = seen.get(item.id);
      return plan !== undefined && plan.take && item.x <= belt.grabAt + belt.zone;
    });
    const plan = next === undefined ? undefined : seen.get(next.id);
    if (next === undefined || plan === undefined) return blankInput();
    // A second look before reaching: the ticket may have it by now.
    const right = plan.blunder ? game.selected : wanting(game, next.kind);
    const slot = plan.forgot && right !== undefined ? game.selected : right;
    if (slot === undefined) { seen.set(next.id, { ...plan, take: false }); return blankInput(); }
    if (slot !== game.selected) { wait = kid.reaction; return toward(game, slot); }
    if (next.x < plan.aim) return blankInput();
    seen.set(next.id, { ...plan, take: false });
    return confirm();
  };
}

/** Plays one whole shift from the world seed `seed`. */
export function playTaco(
  world: World, bot: TacoBot, seed: number, gentle = false, start?: State,
): TacoShift {
  const options = { gentleTiming: gentle };
  let state = openArcade(world,
    start ?? createState(world, { area: "hills", spawn: "park", seed }), "taco", 0);
  const coins = state.coins;
  const kid = bot === "kid" || bot === "weak"
    ? kidPlayer(world, seed, bot === "kid" ? KID : WEAK) : null;
  let first = false;
  state = step(world, state, confirm(), options).state;
  for (let tick = 0; tick < 60 * 600; tick += 1) {
    const game = state.arcade;
    if (game?.game !== "taco") throw new Error("the taco truck shut");
    if (game.phase === "result") {
      return {
        served: game.served, lost: game.lost, ruined: game.ruined,
        spotless: game.served === world.arcade.taco.orders.length && game.ruined === 0 &&
          game.lost === 0,
        closed: !gentle && game.lost >= world.arcade.taco.lostLimit,
        seconds: game.elapsed / 60, score: game.score, coins: state.coins - coins, first,
      };
    }
    first ||= game.slots.some((slot) => slot.beat === "served" && slot.ticket?.order === 0);
    let input = kid !== null ? kid(game)
      : bot === "perfect" ? perfect(world, game)
        : bot === "masher" && tick % 2 === 0 ? confirm() : blankInput();
    // A held button does nothing: let go for a tick before pressing it again.
    const held = state.previousInput;
    if ((input.confirm && held.confirm) || (input.move.x !== 0 && held.move.x === input.move.x))
      input = blankInput();
    state = step(world, state, input, options).state;
  }
  throw new Error(`${bot} seed ${seed}: the shift never ended`);
}
