import type { Battle, Critter, State, World } from "../core/types";
import type { CozyWeatherMode } from "../core/weather";
import type { ArenaExtra } from "../scene/story-arena.js";
import {
  createDeck, rescueSnack, stepDeck, type Deck, type DeckAct, type DeckKit, type DeckPresses,
  type Sight, type Snack,
} from "./arena-deck";
import { arenaKit, arenaSnacks, eatSnack } from "./arena-kit";

/** One fight's cards, and what one tick of them does to the save and to the arena. Pure. */
export type Hand = { kit: DeckKit; deck: Deck; snacks: Snack[] };
export type Turn = {
  state: State; battle: Battle; hand: Hand; extra: ArenaExtra; acts: DeckAct[];
};

export function dealHand(
  world: World, state: State, battle: Battle, critter: Critter, song: string | null,
  weather?: CozyWeatherMode,
): Hand {
  const kit = arenaKit(world, state, battle, critter, weather);
  return { kit, deck: createDeck(kit, song), snacks: arenaSnacks(world, state, battle, critter) };
}

export function playTurn(
  world: World, before: State, battle: Battle, critter: Critter, hand: Hand,
  dt: number, presses: DeckPresses, sight: Sight,
): Turn {
  const step = stepDeck(hand.kit, hand.deck, dt, presses, sight, hand.snacks);
  let state = before; let next = battle; let snacks = hand.snacks;
  for (const act of step.acts) {
    if (act.type === "lasso") state = { ...state, coins: state.coins + act.coins };
    if (act.type !== "snack" && act.type !== "rescue") continue;
    state = eatSnack(world, state, next, critter, act.snack.id);
    next = state.battle ?? next;
    snacks = arenaSnacks(world, state, next, critter);
  }
  const sung = hand.kit.songs[step.deck.song];
  const extra: ArenaExtra = {
    orders: step.orders, together: hand.kit.together,
    rescue: rescueSnack(step.deck, snacks)?.effect.heal ?? 0,
    ...(sung === undefined ? {} : { song: sung }),
  };
  return {
    state, battle: next, hand: { kit: hand.kit, deck: step.deck, snacks }, extra,
    acts: step.acts,
  };
}
