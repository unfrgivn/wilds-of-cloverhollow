import type { PerspectiveCamera, Scene } from "three";
import { FIXED_STEP } from "../scene/campaign-math.js";
import {
  createArena, type Arena, type ArenaExtra, type ArenaView,
} from "../scene/story-arena.js";
import {
  startBattle, step as coreStep,
  type ActionFrame, type Battle, type Critter, type SoundCue, type State,
  type StepOptions, type World,
} from "../core";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { isOverworldClear } from "../motion/overworld";
import type { DeckAct, DeckPresses, Sight } from "./arena-deck";
import {
  createTurns, planTurn, settleTurn, turnChoices, turnGoal, turnKit,
  type Choice, type ChoiceKind, type Turns, type TurnPlan,
} from "./arena-turns";
import { dealHand, playTurn, type Hand } from "./arena-turn";
import { restingBattle, soothedBattle } from "./arena-outcome";
import { arenaCue, arenaRules } from "./arena-rules";
import { companionsOf } from "./companions";
import { clearScreen } from "./arena-safe";

const CHEER_TICKS = 45;
const JUMP_SPEED = 6.2;
const GRAVITY = 20;

export type ArenaButtons = { attack: () => boolean; special: () => boolean; jump: () => boolean };
export type { Hand };
/** Whose turn it is and what Fae could pick, when a fight is taken in turns. */
export type TurnShow = { turns: Turns; choices: Choice[] };
export type Playtest = {
  /** The row tapped since the last tick. Null plays the live fight. */
  tapped: (() => string | null) | null;
  /** A critter to meet as soon as Fae is free to walk. */
  foe: string | null;
};
export type ArenaBridge = {
  step: typeof coreStep;
  /** Who hears the notes, hits and dodges. */
  listen: (play: (cue: SoundCue, tick: number) => void) => void;
  /** True while a battle owns the screen, from the first note to the reward or the rest. */
  isActive: (state: State) => boolean;
  scene: () => Scene | null;
  indoor: () => boolean;
  /** The last drawn moment of the fight, for the HUD and the checks. */
  view: () => ArenaView | null;
  /** What Fae has to hand in this fight, for the cards and the checks. */
  hand: () => Hand | null;
  turn: () => TurnShow | null;
  draw: (world: World, state: State, camera: PerspectiveCamera, seconds: number, dt: number) =>
    ArenaView;
};

/** True while the player is fighting, before the shipped rules take over for the reward. */
export function isArenaFight(battle: Battle | null): boolean {
  return battle !== null && !["soothed", "reward", "rest"].includes(battle.phase);
}

function friendsOf(world: World, battle: Battle): Critter[] {
  return (battle.foes ?? []).slice(1).flatMap((foe) => world.critters[foe.critterId] ?? []);
}

/**
 * Plays battles in the real-time arena, then hands the result to the shipped rules. The core
 * still runs its own soothed and reward phases, so stickers, coins, levels, story flags,
 * after-calm cutscenes and autosaves all happen exactly where they do in the 2D game.
 */
export function createArenaBridge(
  buttons: ArenaButtons, presses: () => DeckPresses,
  playtest: Playtest = { tapped: null, foe: null },
): ArenaBridge {
  let arena: Arena | null = null;
  let seen: ArenaView | null = null;
  let playing: Battle | null = null; let stagedFor: string | null = null;
  let y = 0; let vy = 0; let cheer = 0;
  let hand: Hand | null = null; let turns: Turns | null = null; let { foe } = playtest;
  // The chosen song is remembered until the page closes, not saved.
  let song: string | null = null;
  let play: (cue: SoundCue, tick: number) => void = () => {};

  const stage = (
    world: World, state: State, battle: Battle, calm: boolean, options?: StepOptions,
  ): Arena => {
    const critter = world.critters[battle.critterId];
    if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
    arena ??= createArena();
    const taken = playtest.tapped !== null;
    const live = arenaRules(world, state, critter, options?.gentleTiming === true);
    arena.start(critter, {
      friends: friendsOf(world, battle), party: companionsOf(world, state), calm, area: state.area,
      rules: taken ? { ...live, goal: turnGoal(live.goal, critter.windUp != null) } : live,
    });
    hand = calm ? null : dealHand(world, state, battle, critter, song, options?.weatherMode);
    if (taken && hand !== null) hand = { ...hand, kit: turnKit(hand.kit) };
    turns = taken && !calm ? createTurns() : null;
    stagedFor = battle.critterId; y = vy = cheer = 0;
    return arena;
  };

  const press = (state: State, input: ActionFrame): State => ({
    ...state, previousInput: { ...input, confirm: false },
  });

  /** Runs the cards for one tick, with the sights and sounds of whatever was played. */
  const playHand = (world: World, before: State, battle: Battle, fight: Arena, held: Hand,
    asked: { dt: number; presses: DeckPresses; sight: Sight }) => {
    const critter = world.critters[battle.critterId];
    if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
    const { sight } = asked;
    const turn = playTurn(world, before, battle, critter, held, asked.dt, asked.presses, sight);
    hand = turn.hand;
    const { tick } = turn.state;
    const show = (act: DeckAct): void => {
      switch (act.type) {
        case "friend": {
          const friend = held.kit.friends[act.index];
          if (friend !== undefined) fight.dash([friend.id], act.move.vfx);
          play("battle-command", tick);
          break;
        }
        case "snack": case "rescue": play("battle-recover", tick); break;
        case "flute":
          fight.dash(companionsOf(world, turn.state)
            .filter((member) => world.party[member.id]?.flute === true)
            .map((member) => member.id), "flute");
          play("flute", tick);
          break;
        case "lasso": fight.lasso(); play("lasso-twirl", tick); break;
        case "song":
          song = held.kit.songs[turn.hand.deck.song]?.id ?? null;
          play("choice-move", tick);
          break;
        case "answered": play("chime-green", tick); break;
      }
    };
    turn.acts.forEach(show);
    if (sight.events.some((event) => event.type === "special-start" && event.id === "together")) {
      fight.dash(held.kit.friends.map((friend) => friend.id), "together");
      play("battle-together", tick);
    }
    return turn;
  };

  /** One tick of a fight taken in turns: what Fae's buttons mean depends on whose turn it is. */
  const takeTurn = (now: Turns, held: Hand, fight: Arena, state: State, input: ActionFrame) => {
    const was = state.previousInput; const cards = presses();
    const pushed = (now: number, before: number): number =>
      Math.abs(now) > 0.5 && Math.abs(before) <= 0.5 ? Math.sign(now) : 0;
    const sing = buttons.attack() || (input.menu && !was.menu);
    const star = buttons.special();
    const shortcut: ChoiceKind | null = sing ? "sing" : star ? "song" : cards.snack ? "snack"
      : cards.flute ? "flute" : cards.lasso ? "lasso" : null;
    return planTurn(now, FIXED_STEP, {
      down: pushed(input.move.y, was.move.y), across: pushed(input.move.x, was.move.x),
      confirm: input.confirm && !was.confirm,
      cancel: input.cancel && !was.cancel,
      tapped: playtest.tapped?.() ?? null, shortcut,
    }, fight.sight(), held, y === 0);
  };

  const step: typeof coreStep = (world, state, input, options) => {
    const battle = state.battle;
    if (battle === null) {
      playing = null; stagedFor = null; hand = null; turns = null;
      const met = foe === null || !isOverworldClear(state) ? undefined : world.critters[foe];
      if (met !== undefined) {
        foe = null;
        return { state: { ...state, battle: startBattle(world, state, met) }, events: [] };
      }
      return coreStep(world, state, input, options);
    }
    if (battle.phase === "soothed") {
      // The song already landed. Let the calm sink in, then turn the page.
      cheer += 1;
      if (cheer < CHEER_TICKS) {
        return { state: { ...state, tick: state.tick + 1, previousInput: input }, events: [] };
      }
      cheer = 0;
      return coreStep(world, press(state, input), { ...input, confirm: true }, options);
    }
    if (!isArenaFight(battle)) return coreStep(world, state, input, options);
    // Fighting never replaces the battle object, so a new one means a new fight.
    const fight = playing === battle && arena !== null
      ? arena : stage(world, state, battle, false, options);
    playing = battle;
    let plan: TurnPlan | null = null; const before = hand;
    const footloose = turns === null || turns.phase === "dodge";
    if (turns !== null && hand !== null) {
      ({ turns, hand, plan } = takeTurn(turns, hand, fight, state, input));
    }
    const hopped = buttons.jump();
    if (footloose && y === 0 && ((input.confirm && !state.previousInput.confirm) || hopped)) {
      vy = JUMP_SPEED;
    }
    if (vy !== 0 || y > 0) {
      vy -= GRAVITY * FIXED_STEP; y += vy * FIXED_STEP;
      if (y <= 0) { y = 0; vy = 0; }
    }
    const played = hand === null ? null : playHand(world, state, battle, fight, hand,
      plan === null ? { dt: FIXED_STEP, presses: presses(), sight: fight.sight() }
        : { dt: plan.deckDt, presses: plan.deck, sight: plan.sight });
    if (plan !== null && turns !== null && before !== null && played !== null)
      ({ turns, hand } = settleTurn(turns, plan, before, played.hand, played.acts));
    const now = played?.state ?? state; const fought = played?.battle ?? battle;
    const outcome = plan === null
      ? fight.tick(input.move.x, input.move.y, y, input.menu || buttons.attack(),
        input.cancel || buttons.special(), played?.extra)
      : fight.tick(footloose ? input.move.x : 0, footloose ? input.move.y : 0, y, plan.primary,
        plan.special, {
          ...played?.extra, hush: plan.hush, volleyIn: plan.volleyIn,
          together: plan.together ? played?.extra.together ?? null : null,
        });
    // A volley of rings warns once; a jump that clears two rings still makes one sound.
    const cues = new Set(fight.listen().map(arenaCue));
    for (const cue of cues) if (cue !== null) play(cue, state.tick);
    playing = fought;
    if (outcome !== null) { playing = null; hand = null; turns = null; y = vy = cheer = 0; }
    return {
      state: {
        ...now, tick: state.tick + 1, previousInput: input,
        battle: outcome === "victory" ? soothedBattle(world, fought)
          : outcome === "defeat" ? restingBattle(world, fought) : fought,
      },
      events: [],
    };
  };

  return {
    step, listen: (next) => { play = next; },
    isActive: (state) => state.battle !== null,
    scene: () => arena?.scene ?? null, indoor: () => arena?.indoor ?? false,
    view: () => (playing === null ? null : seen),
    hand: () => (playing === null ? null : hand),
    turn: () => (playing === null || turns === null || hand === null || arena === null ? null
      : { turns, choices: turnChoices(hand, arena.sight()) }),
    draw: (world, state, camera, seconds, dt) => {
      const battle = state.battle;
      if (battle === null) throw new Error("No battle to draw");
      const live = arena !== null && stagedFor === battle.critterId
        ? arena : stage(world, state, battle, !isArenaFight(battle));
      const still = isReducedMotionActive();
      seen = live.draw(camera, seconds, dt, { still, safe: clearScreen() });
      return seen;
    },
  };
}
