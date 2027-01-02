import type { PerspectiveCamera, Scene } from "three";
import { FIXED_STEP } from "../scene/campaign-math.js";
import {
  createArena, type Arena, type ArenaExtra, type ArenaView,
} from "../scene/story-arena.js";
import {
  presentCritters, startBattle, step as coreStep,
  type ActionFrame, type Battle, type Critter, type SoundCue, type State,
  type StepOptions, type World,
} from "../core";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { faintAt } from "../motion/faint";
import { isOverworldClear } from "../motion/overworld";
import type { DeckAct } from "./arena-deck";
import {
  createTurns, planTurn, settleTurn, turnChoices, type Choice, type TurnPlan, type Turns,
} from "./arena-turns";
import { dealHand, playTurn, type Hand } from "./arena-turn";
import { heartsLeft, restingBattle, soothed } from "./arena-outcome";
import { arenaCue, arenaRules } from "./arena-rules";
import { companionsOf } from "./companions";
import { clearScreen } from "./arena-safe";

const CHEER_TICKS = 45;
const JUMP_SPEED = 6.2;
const GRAVITY = 20;

export type ArenaButtons = {
  jump: () => boolean;
  /** The row of the menu tapped since the last tick. */
  tapped: () => string | null;
};
export type { Hand };
/** Whose turn it is and what Fae could pick. */
export type TurnShow = { turns: Turns; choices: Choice[] };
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
  /** What Fae has to hand in this fight, for the badges and the checks. */
  hand: () => Hand | null;
  turn: () => TurnShow | null;
  draw: (world: World, state: State, camera: PerspectiveCamera, seconds: number, dt: number) =>
    ArenaView;
  /**
   * Stages a fight with everyone still upset in this area, ready to be drawn once out of sight,
   * so the real one starts without a stall. Null when there is nobody left to calm.
   */
  rehearse: (world: World, state: State, camera: PerspectiveCamera) => Scene | null;
};

/** True while the player is fighting, before the shipped rules take over for the reward. */
export function isArenaFight(battle: Battle | null): boolean {
  return battle !== null && !["soothed", "reward", "rest"].includes(battle.phase);
}

function friendsOf(world: World, battle: Battle): Critter[] {
  return (battle.foes ?? []).slice(1).flatMap((foe) => world.critters[foe.critterId] ?? []);
}

/**
 * Plays battles in the arena, a turn at a time, then hands the result to the shipped rules. The
 * core still runs its own soothed and reward phases, so stickers, coins, levels, story flags,
 * after-calm cutscenes and autosaves all happen exactly where they do in the 2D game.
 */
export function createArenaBridge(
  buttons: ArenaButtons, meet: string | null = null,
): ArenaBridge {
  let arena: Arena | null = null;
  let seen: ArenaView | null = null;
  let playing: Battle | null = null; let stagedFor: string | null = null;
  let y = 0; let vy = 0; let cheer = 0;
  let hand: Hand | null = null; let turns: Turns | null = null;
  // For checks: a critter to meet as soon as Fae is free to walk.
  let foe = meet;
  let play: (cue: SoundCue, tick: number) => void = () => {};

  const stage = (
    world: World, state: State, battle: Battle, calm: boolean, options?: StepOptions,
  ): Arena => {
    const critter = world.critters[battle.critterId];
    if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
    arena ??= createArena();
    arena.start(critter, {
      friends: friendsOf(world, battle), party: companionsOf(world, state), calm, area: state.area,
      rules: {
        ...arenaRules(world, state, critter, options?.gentleTiming === true),
        life: heartsLeft(world, state, battle),
      },
    });
    hand = calm ? null : dealHand(world, state, battle, critter, options?.weatherMode);
    turns = calm ? null : createTurns();
    stagedFor = battle.critterId; y = vy = cheer = 0;
    return arena;
  };

  const press = (state: State, input: ActionFrame): State => ({
    ...state, previousInput: { ...input, confirm: false },
  });

  /** Plays out what was planned for one tick, with the sights and sounds of it. */
  const playHand = (world: World, before: State, battle: Battle, fight: Arena, held: Hand,
    plan: TurnPlan) => {
    const critter = world.critters[battle.critterId];
    if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
    const { sight } = plan;
    const turn = playTurn(world, before, battle, critter, held, plan.deckDt, plan.deck, sight);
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
    const was = state.previousInput;
    const pushed = (now: number, before: number): number =>
      Math.abs(now) > 0.5 && Math.abs(before) <= 0.5 ? Math.sign(now) : 0;
    return planTurn(now, FIXED_STEP, {
      down: pushed(input.move.y, was.move.y), across: pushed(input.move.x, was.move.x),
      confirm: input.confirm && !was.confirm,
      cancel: input.cancel && !was.cancel,
      // J has always sung.
      tapped: buttons.tapped() ?? (input.menu && !was.menu ? "sing" : null),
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
    if (hand === null || turns === null) throw new Error("A fight began without a turn to take");
    const footloose = turns.phase === "dodge"; const before = hand;
    const { turns: next, hand: held, plan } = takeTurn(turns, hand, fight, state, input);
    const hopped = buttons.jump();
    if (footloose && y === 0 && ((input.confirm && !state.previousInput.confirm) || hopped)) {
      vy = JUMP_SPEED;
    }
    if (vy !== 0 || y > 0) {
      vy -= GRAVITY * FIXED_STEP; y += vy * FIXED_STEP;
      if (y <= 0) { y = 0; vy = 0; }
    }
    const { state: now, battle: fought, hand: after, acts, extra } =
      playHand(world, state, battle, fight, held, plan);
    ({ turns, hand } = settleTurn(next, plan, before, after, acts));
    const outcome = fight.tick(
      footloose ? input.move.x : 0, footloose ? input.move.y : 0, y, plan.primary, plan.special, {
        ...extra, hush: plan.hush, volleyIn: plan.volleyIn,
        together: plan.together ? extra.together ?? null : null,
      });
    // A volley of rings warns once; a jump that clears two rings still makes one sound.
    const cues = new Set(fight.listen().map(arenaCue));
    for (const cue of cues) if (cue !== null) play(cue, state.tick);
    playing = fought;
    if (outcome !== null) { playing = null; hand = null; turns = null; y = vy = cheer = 0; }
    const ended = outcome === "victory" ? soothed(world, now, fought, fight.sight().hearts)
      : { state: now, battle: outcome === "defeat" ? restingBattle(world, fought) : fought };
    return {
      state: {
        ...ended.state, tick: state.tick + 1, previousInput: input, battle: ended.battle,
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
      seen = live.draw(camera, seconds, dt, {
        still, safe: clearScreen(),
        faint: battle.phase === "rest" ? faintAt(battle.phaseTicks, still) : null,
      });
      return seen;
    },
    rehearse: (world, state, camera) => {
      const upset = new Set(presentCritters(world, state)
        .flatMap(({ kind, mood }) => mood === "chaos" ? [kind] : []));
      if (upset.size === 0) return null;
      arena ??= createArena();
      const party = companionsOf(world, state);
      for (const critter of upset) arena.start(critter, { party, area: state.area });
      arena.draw(camera, 0, 0); stagedFor = null;
      return arena.scene;
    },
  };
}
