import { createState, type Battle, type State, type World } from "../../../src/core";
import { loadContent } from "../../../src/content/load";
import { setInkVariables } from "../../../src/core/ink";

/** A fight set up the way the game would hand it to the arena. */
export const content = loadContent();
export const world: World = content.world;

export type Setup = {
  critter?: string; level?: number; party?: string[]; stickers?: boolean;
  snacks?: number; treats?: Record<string, number>; badges?: string[];
  variables?: Record<string, boolean>;
};

export function fightState(setup: Setup = {}): { state: State; battle: Battle } {
  const fixture = content.fixtures["new-game"];
  const critter = world.critters[setup.critter ?? "fountain-frog"];
  if (fixture === undefined || critter === undefined) throw new Error("missing content");
  const base = createState(world, fixture);
  const at = { x: base.player.x, y: base.player.y };
  const battle: Battle = {
    critterId: critter.id, den: null, entry: at, phase: "command",
    message: critter.lines.command, revealed: 0, selected: 0, command: null,
    energy: critter.energyMax, calm: 0, rest: {}, check: null, lastGrade: null,
    feelings: critter.feelings, answered: false, lanternPeek: false, turn: 1, windUp: null,
    rewardSticker: null, phaseTicks: 0,
  };
  const state: State = {
    ...base,
    xp: world.levels.thresholds[(setup.level ?? 1) - 1] ?? 0,
    party: (setup.party ?? ["maddie"]).map((id) => ({
      id, ...at, trail: [at], xp: world.levels.thresholds[(setup.level ?? 1) - 1] ?? 0,
      facing: base.facing, motion: { distance: 0, moving: false }, stillTicks: 0,
    })),
    stickers: setup.stickers === false ? [] : ["frog"],
    snacks: setup.snacks ?? 0,
    treats: setup.treats ?? {},
    ink: setup.variables === undefined ? base.ink : setInkVariables(base.ink, setup.variables),
    ...(setup.badges === undefined
      ? {} : { badges: setup.badges, equippedBadges: setup.badges }),
    battle,
  };
  return { state, battle };
}
