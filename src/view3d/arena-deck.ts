import type { FeelingId } from "../core/types";
import type { ArenaEffect, ArenaEvent, ArenaOrder } from "../scene/story-arena.js";
import type { Move, Song } from "./arena-moves";

/**
 * Everything Fae can reach for in a fight besides her voice: friends, snacks, helpers, and what
 * the critter is feeling. Pure: the same kit, presses and sights always play out the same way.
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
  wait: number; total: number; used: Record<string, number>; offer: string | null;
};
export type Deck = {
  friends: FriendState[]; song: number; snack: string | null; snackWait: number;
  fluteUses: number; fluteWait: number; lassoUsed: boolean; rescued: boolean;
  feeling: Feeling | null; feelingTimer: number; feelingCount: number;
};
export type DeckPresses = {
  friend: number | null; song: boolean; snack: boolean; nextSnack: boolean;
  flute: boolean; lasso: boolean;
};
export const NO_PRESSES: DeckPresses = {
  friend: null, song: false, snack: false, nextSnack: false, flute: false, lasso: false,
};
/** What the deck may look at in the fight itself. `events` are from the last tick. */
export type Sight = {
  hearts: number; heartsMax: number; due: number; bubble: number; events: ArenaEvent[];
};
export type DeckAct =
  | { type: "friend"; index: number; move: Move }
  | { type: "snack" | "rescue"; snack: Snack }
  | { type: "flute" }
  | { type: "lasso"; coins: number }
  | { type: "song" }
  | { type: "answered" };

export const SNACK_WAIT = 6;
const FLUTE_WAIT = 8;
const DELAY = { friend: 0.7, flute: 0.6, lasso: 0.3, snack: 0.15, feeling: 0.3 };
const FIRST_FEELING = 4;
const FEELING_LASTS = 9;

export function createDeck(kit: DeckKit, song: string | null): Deck {
  return {
    // Friends arrive one after another, so the first fight meets them one at a time.
    friends: kit.friends.map((_, index) => ({
      wait: 1.5 + index * 1.5, total: 1.5 + index * 1.5, used: {}, offer: null,
    })),
    song: Math.max(0, kit.songs.findIndex((item) => item.id === song)),
    snack: null, snackWait: 0, fluteUses: 0, fluteWait: 0, lassoUsed: false, rescued: false,
    feeling: null, feelingTimer: FIRST_FEELING, feelingCount: 0,
  };
}

const hurt = (sight: Sight): boolean =>
  sight.hearts < sight.heartsMax && sight.hearts <= Math.max(2, sight.heartsMax - 2);

/**
 * The move a friend's card holds out: a heal when hearts are low, a shield when rings are
 * coming, otherwise whichever has been used least (area moves first against several critters,
 * then the strongest), so every learned skill comes up over a fight.
 */
export function bestMove(
  friend: Friend, used: Record<string, number>, sight: Sight, foes: number,
): Move {
  const uses = (move: Move): number => used[move.id] ?? 0;
  const least = Math.min(...friend.moves.map(uses));
  const order = [...friend.moves].sort((a, b) =>
    uses(a) - uses(b) || (foes > 1 ? Number(b.area) - Number(a.area) : 0) || b.level - a.level);
  const useful = (wanted: (move: Move) => boolean): Move | undefined =>
    order.find((move) => wanted(move) && uses(move) <= least + 1);
  const heal = hurt(sight) ? useful((move) => (move.effect.heal ?? 0) > 0) : undefined;
  const shield = sight.due < 1 && sight.bubble === 0
    ? useful((move) => (move.effect.bubble ?? move.effect.soften ?? 0) > 0) : undefined;
  const move = heal ?? shield ?? order[0];
  if (move === undefined) throw new Error(`${friend.name} knows no moves`);
  return move;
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

  deck.friends.forEach((state, index) => {
    const friend = kit.friends[index];
    if (friend === undefined) return;
    state.wait = Math.max(0, state.wait - dt);
    if (state.wait > 0) return;
    const offered = friend.moves.find((move) => move.id === state.offer);
    const better = bestMove(friend, state.used, sight, kit.foes);
    // The offer holds still under a finger, unless hearts run low and a heal turns up.
    const urgent = hurt(sight) && (better.effect.heal ?? 0) > 0 &&
      (offered?.effect.heal ?? 0) === 0;
    const move = offered === undefined || urgent ? better : offered;
    state.offer = move.id;
    if (presses.friend !== index) return;
    state.used = { ...state.used, [move.id]: (state.used[move.id] ?? 0) + 1 };
    state.wait = state.total = move.recharge; state.offer = null;
    orders.push({ delay: DELAY.friend, tag: move.vfx, effect: move.effect });
    acts.push({ type: "friend", index, move });
    answer(move.answers, DELAY.friend);
  });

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
    orders.push({ delay: DELAY.lasso, tag: "lasso", effect: lasso.effect });
    acts.push({ type: "lasso", coins: lasso.coins });
  }
  return { deck, orders, acts };
}
