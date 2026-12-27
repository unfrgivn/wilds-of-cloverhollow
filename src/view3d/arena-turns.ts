import type { ArenaEvent } from "../scene/story-arena.js";
import {
  NO_PRESSES, type DeckAct, type DeckKit, type DeckPresses, type Sight,
} from "./arena-deck";
import { effectLine } from "./arena-moves";
import type { Hand } from "./arena-turn";

/**
 * Playtest: the arena fight taken in turns. Fae picks one thing with no clock running, a friend
 * chips in, then the critter throws one volley and she only has to walk and jump. Pure: this
 * decides what each tick may do, and the live rules in combat.js still do it.
 */
export type ChoiceKind = "sing" | "list" | "song" | "together" | "snack" | "flute" | "lasso";
export type Choice = {
  id: string; kind: ChoiceKind; label: string; detail: string;
  /** How many she has left, where that matters. */
  count: number | null;
  /** What it costs in stars, and which of her songs it is. */
  stars: number; song: number; ready: boolean;
  /** It answers how the critter feels. */
  suits: boolean;
  /** A row that opens a second list beside the first. */
  items: Choice[];
};
export type TurnPhase = "choose" | "act" | "dodge";
export type Turns = {
  phase: TurnPhase; round: number; clock: number; selected: number; choice: Choice | null;
  /** The row picked in the second list; null while it is shut. */
  inner: number | null;
  /** Seconds since a friend set off this round; null until one does. */
  helped: number | null;
  /** The volley has been seen, and how long it has been over. */
  rang: boolean; quiet: number;
};
export type TurnPress = {
  /** -1 or 1 on the tick the stick or an arrow is first pushed: down a list, and into one. */
  down: number; across: number; confirm: boolean; cancel: boolean;
  /** The id of a row that was tapped. */
  tapped: string | null;
  shortcut: ChoiceKind | null;
};
export type TurnSight = Sight & {
  charge: number; sparkle: number; busy: boolean; ringing: boolean;
};
export type TurnPlan = {
  deck: DeckPresses; deckDt: number; sight: Sight;
  hush: boolean; volleyIn: number | null; primary: boolean; special: boolean; together: boolean;
};

/** A thumb still jumping when her turn comes round must not choose for her. */
const SETTLE = 0.35;
const SING_FOR = 1.4;
const LEAD_IN = 0.8;
const AFTER_VOLLEY = 0.4;
const FRIEND_OUT = 1.6;
/** What a round is worth to everything that refills by the second. */
const ROUND_SECONDS = 8;
/** A song spends a whole turn as well as its stars, so it lands harder than in the live fight. */
const SONG_POWER = 1.7;
/** Share of the live fight's calm to ask for: a few rounds for a critter, about seven a boss. */
const GOAL = { plain: 0.8, boss: 0.48 };
const FAE_TAKES: Record<ChoiceKind, number> = {
  sing: 1.9, list: 0, song: 1.2, together: 2.2, snack: 0.9, flute: 1.4, lasso: 2.4,
};

export const turnGoal = (goal: number, boss: boolean): number =>
  goal * (boss ? GOAL.boss : GOAL.plain);

export function turnKit(kit: DeckKit): DeckKit {
  return {
    ...kit,
    songs: kit.songs.map((song) => ({
      ...song,
      effect: { ...song.effect, calm: Math.round((song.effect.calm ?? 0) * SONG_POWER) },
    })),
  };
}

export function createTurns(): Turns {
  return {
    phase: "choose", round: 1, clock: 0, selected: 0, choice: null, inner: null, helped: null,
    rang: false, quiet: 0,
  };
}

/** Everything Fae could do this turn, in the order it is listed. */
export function turnChoices(
  { kit, deck, snacks }: Hand, sight: Pick<TurnSight, "charge" | "sparkle">,
): Choice[] {
  const wants = deck.feeling?.answer ?? null;
  const plain = { count: null, stars: 0, song: 0, ready: true, suits: false, items: [] };
  const { flute, lasso, together } = kit;
  // One of a kind needs no list of its own.
  const list = (id: string, label: string, detail: string, items: Choice[]): Choice[] =>
    items.length < 2 ? items : [{
      ...plain, id, kind: "list", label, detail, items,
      ready: items.some((one) => one.ready), suits: items.some((one) => one.ready && one.suits),
    }];
  const songs = kit.songs.map((song, index): Choice => ({
    ...plain, id: song.id, kind: "song", label: song.label, detail: song.line,
    stars: song.cost, song: index, ready: sight.charge >= song.cost,
    suits: wants !== null && song.answers === wants,
  }));
  const treats = snacks.map((snack): Choice => ({
    ...plain, id: snack.id, kind: "snack", label: snack.name, count: snack.count,
    detail: snack.favourite ? "its favourite!" : effectLine(snack.effect),
    suits: wants === "snack",
  }));
  const extras: (Choice | null)[] = [
    flute === null ? null : {
      ...plain, id: "flute", kind: "flute", label: "Flute", detail: `call ${flute.label}`,
      count: flute.uses - deck.fluteUses,
      ready: deck.fluteUses < flute.uses && deck.fluteWait === 0,
    },
    lasso === null ? null : {
      ...plain, id: "lasso", kind: "lasso", label: "Lasso", detail: "hold it still, go again",
      count: deck.lassoUsed ? 0 : 1, ready: !deck.lassoUsed,
    },
  ];
  return [
    { ...plain, id: "sing", kind: "sing", label: "Sing", detail: "a gentle tune, always ready" },
    ...(together === null || sight.sparkle < 3 ? [] : [{
      ...plain, id: "together", kind: "together" as const, label: "Together!",
      detail: "everyone sings",
    }]),
    ...list("songs", "Star songs", "songs that spend stars", songs),
    ...list("snacks", "Snacks", "something from the basket", treats),
    ...extras.flatMap((one) => one ?? []),
  ];
}

/** The row the pointer is on, in whichever list has it. */
export function pointedAt(turns: Turns, choices: Choice[]): Choice | undefined {
  const row = choices[turns.selected];
  return turns.inner === null ? row : row?.items[turns.inner];
}

const rest = (sight: Sight): TurnPlan => ({
  deck: NO_PRESSES, deckDt: 0, sight: { ...sight, over: true },
  hush: true, volleyIn: null, primary: false, special: false, together: false,
});

function choose(
  turns: Turns, dt: number, press: TurnPress, sight: TurnSight, choices: Choice[],
): { turns: Turns; plan: TurnPlan } {
  const plan = rest(sight);
  if (turns.clock === 0 && turns.round > 1) plan.deckDt = ROUND_SECONDS;
  const clock = turns.clock + dt;
  if (clock < SETTLE) return { turns: { ...turns, clock }, plan };
  const opened = turns.inner === null ? null : choices[turns.selected]?.items ?? null;
  const rows = opened ?? choices;
  const from = Math.min(turns.inner ?? turns.selected, rows.length - 1);
  const at = (from + press.down + rows.length) % rows.length;
  let next: Turns = { ...turns, clock, ...(opened === null ? { selected: at } : { inner: at }) };
  if (opened !== null && (press.cancel || press.across < 0))
    return { turns: { ...next, inner: null }, plan };

  let choice = press.confirm ? rows[at] : undefined;
  if (press.across > 0 && rows[at]?.kind === "list") choice = rows[at];
  if (press.shortcut !== null) {
    const id = press.shortcut === "song" ? "songs" : press.shortcut === "snack" ? "snacks" : null;
    choice = choices.find((one) => one.id === id || one.kind === press.shortcut);
  }
  if (press.tapped !== null) {
    choice = [...choices, ...(opened ?? [])].find((one) => one.id === press.tapped);
  }
  if (choice === undefined) return { turns: next, plan };
  // Point at whatever was named, wherever the pointer had been.
  const outer = choices.indexOf(choice); const inner = opened?.indexOf(choice) ?? -1;
  next = outer >= 0 ? { ...next, selected: outer, inner: null } : { ...next, inner };
  if (choice.kind === "list") {
    // Tapping an open list shuts it. The songs can be read before there is a star to spend.
    const shut = opened !== null && outer === turns.selected;
    return { turns: { ...next, inner: shut ? null : 0 }, plan };
  }
  if (!choice.ready) return { turns: next, plan };
  return { turns: { ...next, phase: "act", clock: 0, choice, helped: null }, plan };
}

function act(
  turns: Turns, dt: number, sight: TurnSight, hand: Hand,
): { turns: Turns; plan: TurnPlan } {
  const { choice } = turns;
  if (choice === null) throw new Error("Nothing was chosen this turn");
  const first = turns.clock === 0; const clock = turns.clock + dt; const { kind } = choice;
  const helped = turns.helped === null ? null : turns.helped + dt;
  const next: Turns = { ...turns, clock, helped };
  const done = clock >= FAE_TAKES[kind];
  // Everyone already sang in Together!, so nobody goes twice.
  const waiting = kind !== "together" && helped === null &&
    hand.deck.friends.some((friend) => friend.wait === 0);
  const plan: TurnPlan = {
    ...rest(sight), deckDt: dt,
    // Friends blow Fae a bubble every third round, when they know how.
    sight: { ...sight, over: !(done && waiting), due: turns.round % 3 === 0 ? 0 : 2 },
    deck: {
      ...NO_PRESSES, snack: first && kind === "snack", flute: first && kind === "flute",
      lasso: first && kind === "lasso",
    },
    primary: kind === "sing" && clock <= SING_FOR,
    special: first && (kind === "song" || kind === "together"), together: kind === "together",
  };
  if (!done || waiting || sight.busy || (helped !== null && helped < FRIEND_OUT))
    return { turns: next, plan };
  // A critter in the lasso misses its turn.
  if (kind === "lasso") return { turns: newRound(next), plan };
  return {
    turns: { ...next, phase: "dodge", clock: 0, rang: false, quiet: 0 },
    plan: { ...plan, volleyIn: LEAD_IN },
  };
}

function dodge(
  turns: Turns, dt: number, sight: TurnSight, grounded: boolean,
): { turns: Turns; plan: TurnPlan } {
  const skipped = sight.events.some((event: ArenaEvent) => event.type === "volley-skip");
  const rang = turns.rang || sight.ringing || skipped;
  const over = rang && !sight.ringing;
  const quiet = over ? turns.quiet + dt : 0;
  const next = { ...turns, clock: turns.clock + dt, rang, quiet };
  return {
    turns: quiet >= AFTER_VOLLEY && grounded ? newRound(next) : next,
    // One volley a turn: once it has rung, the next one has to wait.
    plan: { ...rest(sight), hush: rang },
  };
}

const newRound = (turns: Turns): Turns => ({
  ...turns, phase: "choose", round: turns.round + 1, clock: 0, selected: 0, choice: null,
  inner: null, helped: null,
});

/** One tick: whose turn it is now, and what everyone may do with it. */
export function planTurn(
  turns: Turns, dt: number, press: TurnPress, sight: TurnSight, hand: Hand, grounded: boolean,
): { turns: Turns; hand: Hand; plan: TurnPlan } {
  const { turns: next, plan } = turns.phase === "choose"
    ? choose(turns, dt, press, sight, turnChoices(hand, sight))
    : turns.phase === "act" ? act(turns, dt, sight, hand) : dodge(turns, dt, sight, grounded);
  const sung = next.choice?.kind === "song" ? next.choice.song : hand.deck.song;
  const snack = next.choice?.kind === "snack" ? next.choice.id : hand.deck.snack;
  return { turns: next, plan, hand: { ...hand, deck: { ...hand.deck, song: sung, snack } } };
}

/** What the cards did with the tick: a friend setting off, and a mood that waits its turn. */
export function settleTurn(
  turns: Turns, plan: TurnPlan, before: Hand, after: Hand, acts: readonly DeckAct[],
): { turns: Turns; hand: Hand } {
  const held = plan.deckDt < ROUND_SECONDS && before.deck.feeling === after.deck.feeling;
  return {
    turns: acts.some((one) => one.type === "friend") ? { ...turns, helped: 0 } : turns,
    hand: held
      ? { ...after, deck: { ...after.deck, feelingTimer: before.deck.feelingTimer } } : after,
  };
}
