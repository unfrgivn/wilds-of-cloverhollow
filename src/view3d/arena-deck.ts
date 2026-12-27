import type { FeelingId } from "../core/types";
import { LASSO } from "../scene/combat.js";
import type { ArenaEffect, ArenaEvent, ArenaOrder } from "../scene/story-arena.js";
import type { Move, Song } from "./arena-moves";

/**
 * Everything in a fight besides Fae's voice: friends who take their own turns, the snacks and
 * helpers she reaches for, and what the critter is feeling. Pure: the same kit, presses and
 * sights always play out the same way.
 */
export type Friend = { id: string; name: string; moves: Move[] };
export type Snack = {
  id: string; name: string; count: number; favourite: boolean; revives: boolean;
  effect: ArenaEffect;
};
export type Feeling = { id: FeelingId; label: string; answer: string };
export type DeckKit = {
  friends: Friend[]; songs: Song[];
  flute: { label: string; uses: number; effect: ArenaEffect } | null;
  lasso: { coins: number; effect: ArenaEffect } | null;
  feelings: Feeling[]; feelingEffect: ArenaEffect; together: ArenaEffect | null;
  seed: number; foes: number;
};
export type FriendState = {
  wait: number; total: number; used: Record<string, number>;
  /** The move they will make next, and the one they made last. */
  offer: string | null; last: string | null;
  /** Seconds they have been ready and waiting for their turn. */
  idle: number;
};
export type Deck = {
  friends: FriendState[]; turnWait: number; song: number; snack: string | null; snackWait: number;
  fluteUses: number; fluteWait: number; lassoUsed: boolean; rescued: boolean;
  feeling: Feeling | null; feelingTimer: number; feelingCount: number;
};
export type DeckPresses = {
  song: boolean; snack: boolean; nextSnack: boolean;
  flute: boolean; lasso: boolean;
};
export const NO_PRESSES: DeckPresses = {
  song: false, snack: false, nextSnack: false, flute: false, lasso: false,
};
/** What the deck may look at in the fight itself. `events` are from the last tick. */
export type Sight = {
  hearts: number; heartsMax: number; due: number; bubble: number; over: boolean;
  events: ArenaEvent[];
};
export type DeckAct =
  | { type: "friend"; index: number; move: Move }
  | { type: "snack" | "rescue"; snack: Snack }
  | { type: "flute" }
  | { type: "lasso"; coins: number }
  | { type: "song" }
  | { type: "answered" };

export const SNACK_WAIT = 6;
/** The first friend waits this long, so Fae's critter is seen before anyone helps. */
const FIRST_HELP = 2.4;
const HELP_STAGGER = 1.2;
/** One friend at a time: the next holds back until this one is nearly home. */
export const TURN_GAP = 1.3;
/** Everyone runs out for Together!, and nobody crosses the lasso: no new turns meanwhile. */
const TOGETHER_PAUSE = 2;
const LASSO_PAUSE = 2.2;
const FLUTE_WAIT = 8;
const DELAY = { friend: 0.7, flute: 0.6, snack: 0.15, feeling: 0.3 };
const FIRST_FEELING = 4;
const FEELING_LASTS = 9;

export function createDeck(kit: DeckKit, song: string | null): Deck {
  return {
    friends: kit.friends.map((_, index) => {
      const wait = FIRST_HELP + index * HELP_STAGGER;
      return { wait, total: wait, used: {}, offer: null, last: null, idle: 0 };
    }),
    turnWait: 0,
    song: Math.max(0, kit.songs.findIndex((item) => item.id === song)),
    snack: null, snackWait: 0, fluteUses: 0, fluteWait: 0, lassoUsed: false, rescued: false,
    feeling: null, feelingTimer: FIRST_FEELING, feelingCount: 0,
  };
}

const hurt = (sight: Sight): boolean => sight.hearts < sight.heartsMax;
const heals = (move: Move): boolean => (move.effect.heal ?? 0) > 0;
const shields = (move: Move): boolean => (move.effect.bubble ?? 0) > 0;
/** A heal or a shield that would do Fae no good right now. */
const wasted = (move: Move, sight: Sight): boolean => (heals(move) || shields(move)) &&
  !(heals(move) && hurt(sight)) && !(shields(move) && sight.bubble === 0);

/**
 * The move a friend will make: one that suits how the critter feels, else a heal if Fae has lost
 * a heart, else a bubble if rings are coming, otherwise calming, whichever has been used least
 * (area moves first against several critters, then the strongest), so every learned skill comes
 * up over a fight.
 */
export function bestMove(
  friend: Friend, used: Record<string, number>, sight: Sight, foes: number,
  answer: string | null = null,
): Move {
  const uses = (move: Move): number => used[move.id] ?? 0;
  const order = [...friend.moves].sort((a, b) =>
    uses(a) - uses(b) || (foes > 1 ? Number(b.area) - Number(a.area) : 0) || b.level - a.level);
  const move = order.find((item) => item.answers === answer && answer !== null) ??
    (hurt(sight) ? order.find(heals) : undefined) ??
    (sight.due < 1 && sight.bubble === 0 ? order.find(shields) : undefined) ??
    order.find((item) => !heals(item) && !shields(item)) ?? order[0];
  if (move === undefined) throw new Error(`${friend.name} knows no moves`);
  return move;
}

/** Holds to the move they showed, unless it would be wasted now or a better need turns up. */
function nextMove(
  friend: Friend, state: FriendState, sight: Sight, foes: number, answer: string | null,
): Move {
  const better = bestMove(friend, state.used, sight, foes, answer);
  const offered = friend.moves.find((move) => move.id === state.offer);
  if (offered === undefined || wasted(offered, sight)) return better;
  if (answer !== null && offered.answers === answer) return offered;
  const needed = (answer !== null && better.answers === answer) ||
    (hurt(sight) && heals(better) && !heals(offered)) ||
    (sight.due < 1 && sight.bubble === 0 && shields(better) && !shields(offered));
  return needed ? better : offered;
}

/** The chosen snack while she still has it, else the critter's favourite, else the best heal. */
export function pickSnack(snacks: Snack[], chosen: string | null): Snack | null {
  const held = snacks.find((snack) => snack.id === chosen);
  if (held !== undefined) return held;
  const best = [...snacks].sort((a, b) => Number(b.favourite) - Number(a.favourite) ||
    (b.effect.heal ?? 0) - (a.effect.heal ?? 0) || (b.effect.calm ?? 0) - (a.effect.calm ?? 0));
  return best[0] ?? null;
}

/** A tea in the basket saves Fae from resting once a fight. */
export function rescueSnack(deck: Deck, snacks: Snack[]): Snack | null {
  return deck.rescued ? null : snacks.find((snack) => snack.revives) ?? null;
}

export function stepDeck(
  kit: DeckKit, before: Deck, dt: number, presses: DeckPresses, sight: Sight, snacks: Snack[],
): { deck: Deck; orders: ArenaOrder[]; acts: DeckAct[] } {
  const deck: Deck = {
    ...before, friends: before.friends.map((friend) => ({ ...friend })),
    snackWait: Math.max(0, before.snackWait - dt), fluteWait: Math.max(0, before.fluteWait - dt),
    turnWait: Math.max(0, before.turnWait - dt),
  };
  const orders: ArenaOrder[] = []; const acts: DeckAct[] = [];
  const answer = (command: string | null, delay: number): void => {
    if (deck.feeling === null || command !== deck.feeling.answer) return;
    deck.feeling = null; deck.feelingTimer = FIRST_FEELING;
    orders.push({ delay: delay + DELAY.feeling, tag: "feeling", effect: kit.feelingEffect });
    acts.push({ type: "answered" });
  };

  for (const event of sight.events) {
    if (event.type === "special-start") {
      answer(kit.songs.find((song) => song.id === event.id)?.answers ?? null, 0);
    } else if (event.type === "rescue") {
      const tea = rescueSnack(deck, snacks);
      deck.rescued = true;
      if (tea !== null) acts.push({ type: "rescue", snack: tea });
    }
  }

  deck.feelingTimer -= dt;
  if (deck.feelingTimer <= 0) {
    const open = kit.feelings.filter((feeling) => feeling.answer !== "snack" || snacks.length > 0);
    deck.feeling = open[(kit.seed + deck.feelingCount) % Math.max(1, open.length)] ?? null;
    deck.feelingCount += 1; deck.feelingTimer = FEELING_LASTS;
  }

  if (sight.events.some((event) => event.type === "special-start" && event.id === "together")) {
    deck.turnWait = TOGETHER_PAUSE;
  }
  const moves = deck.friends.map((state, index) => {
    const friend = kit.friends[index];
    if (friend === undefined) return null;
    state.wait = Math.max(0, state.wait - dt);
    state.idle = state.wait > 0 ? 0 : state.idle + dt;
    const move = nextMove(friend, state, sight, kit.foes, deck.feeling?.answer ?? null);
    state.offer = move.id;
    return move;
  });
  // Turns: whoever suits the feeling goes first, else whoever has waited longest.
  const suits = (index: number): number =>
    Number(deck.feeling !== null && moves[index]?.answers === deck.feeling.answer);
  const next = deck.friends.map((_, index) => index)
    .filter((index) => deck.friends[index]?.wait === 0)
    .sort((a, b) =>
      suits(b) - suits(a) || (deck.friends[b]?.idle ?? 0) - (deck.friends[a]?.idle ?? 0))[0];
  const state = next === undefined ? undefined : deck.friends[next];
  const move = next === undefined ? null : moves[next];
  if (deck.turnWait === 0 && !sight.over && next !== undefined && state !== undefined &&
      move !== null && move !== undefined) {
    state.used = { ...state.used, [move.id]: (state.used[move.id] ?? 0) + 1 };
    state.wait = state.total = move.recharge; state.offer = null; state.last = move.id;
    state.idle = 0; deck.turnWait = TURN_GAP;
    orders.push({ delay: DELAY.friend, tag: move.vfx, effect: move.effect });
    acts.push({ type: "friend", index: next, move });
    answer(move.answers, DELAY.friend);
  }

  if (presses.song && kit.songs.length > 1) {
    deck.song = (deck.song + 1) % kit.songs.length;
    acts.push({ type: "song" });
  }

  const current = pickSnack(snacks, deck.snack);
  if (presses.nextSnack && current !== null) {
    const next = snacks[(snacks.indexOf(current) + 1) % snacks.length];
    deck.snack = next?.id ?? null;
  }
  const eaten = pickSnack(snacks, deck.snack);
  if (presses.snack && eaten !== null && deck.snackWait === 0) {
    deck.snackWait = SNACK_WAIT;
    orders.push({ delay: DELAY.snack, tag: "snack", effect: eaten.effect });
    acts.push({ type: "snack", snack: eaten });
    if (eaten.revives) for (const friend of deck.friends) friend.wait = 0;
    answer("snack", DELAY.snack);
  }

  const { flute, lasso } = kit;
  if (presses.flute && flute !== null && deck.fluteUses < flute.uses && deck.fluteWait === 0) {
    deck.fluteUses += 1; deck.fluteWait = FLUTE_WAIT;
    orders.push({ delay: DELAY.flute, tag: "flute", effect: flute.effect });
    acts.push({ type: "flute" });
  }
  if (presses.lasso && lasso !== null && !deck.lassoUsed) {
    deck.lassoUsed = true;
    deck.turnWait = Math.max(deck.turnWait, LASSO_PAUSE);
    // The ring it is after waits for the loop; everything else lands as the rope pulls tight.
    orders.push({ delay: 0, tag: "snare", effect: { snare: 1 } });
    orders.push({ delay: LASSO.cinch, tag: "lasso", effect: lasso.effect });
    acts.push({ type: "lasso", coins: lasso.coins });
  }
  return { deck, orders, acts };
}
