import type { PerspectiveCamera, Scene } from "three";
import { FIXED_STEP } from "../scene/campaign-math.js";
import { createArena, type Arena, type ArenaView } from "../scene/story-arena.js";
import {
  step as coreStep, type ActionFrame, type Battle, type Critter, type SoundCue, type State,
  type World,
} from "../core";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { restingBattle, soothedBattle } from "./arena-outcome";
import { arenaCue, arenaRules } from "./arena-rules";
import { companionsOf } from "./companions";

const CHEER_TICKS = 45;
const JUMP_SPEED = 6.2;
const GRAVITY = 20;

export type ArenaButtons = { attack: () => boolean; special: () => boolean; jump: () => boolean };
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
export function createArenaBridge(buttons: ArenaButtons): ArenaBridge {
  let arena: Arena | null = null;
  let seen: ArenaView | null = null;
  let playing: Battle | null = null; let stagedFor: string | null = null;
  let y = 0; let vy = 0; let cheer = 0;
  let play: (cue: SoundCue, tick: number) => void = () => {};

  const stage = (
    world: World, state: State, battle: Battle, calm: boolean, gentle = false,
  ): Arena => {
    const critter = world.critters[battle.critterId];
    if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
    arena ??= createArena();
    arena.start(critter, {
      friends: friendsOf(world, battle), party: companionsOf(world, state), calm, area: state.area,
      rules: arenaRules(world, state, critter, gentle),
    });
    stagedFor = battle.critterId; y = vy = cheer = 0;
    return arena;
  };

  const press = (state: State, input: ActionFrame): State => ({
    ...state, previousInput: { ...input, confirm: false },
  });

  const step: typeof coreStep = (world, state, input, options) => {
    const battle = state.battle;
    if (battle === null) {
      playing = null; stagedFor = null;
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
      ? arena : stage(world, state, battle, false, options?.gentleTiming);
    playing = battle;
    if (y === 0 && ((input.confirm && !state.previousInput.confirm) || buttons.jump())) {
      vy = JUMP_SPEED;
    }
    if (vy !== 0 || y > 0) {
      vy -= GRAVITY * FIXED_STEP; y += vy * FIXED_STEP;
      if (y <= 0) { y = 0; vy = 0; }
    }
    const attack = input.menu || input.lantern === true || input.lasso === true ||
      input.flute === true || buttons.attack();
    const outcome = fight.tick(
      input.move.x, input.move.y, y, attack, input.cancel || buttons.special(),
    );
    // A volley of rings warns once; a jump that clears two rings still makes one sound.
    const cues = new Set(fight.listen().map(arenaCue));
    for (const cue of cues) if (cue !== null) play(cue, state.tick);
    if (outcome !== null) { playing = null; y = vy = cheer = 0; }
    return {
      state: {
        ...state, tick: state.tick + 1, previousInput: input,
        battle: outcome === "victory" ? soothedBattle(world, battle)
          : outcome === "defeat" ? restingBattle(world, battle) : battle,
      },
      events: [],
    };
  };

  return {
    step, listen: (next) => { play = next; },
    isActive: (state) => state.battle !== null,
    scene: () => arena?.scene ?? null, indoor: () => arena?.indoor ?? false,
    view: () => (playing === null ? null : seen),
    draw: (world, state, camera, seconds, dt) => {
      const battle = state.battle;
      if (battle === null) throw new Error("No battle to draw");
      const live = arena !== null && stagedFor === battle.critterId
        ? arena : stage(world, state, battle, !isArenaFight(battle));
      seen = live.draw(camera, seconds, dt, { still: isReducedMotionActive() });
      return seen;
    },
  };
}
