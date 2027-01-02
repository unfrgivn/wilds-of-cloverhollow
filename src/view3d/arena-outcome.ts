import {
  applyBattleVitals, battleMemberVitals, type Battle, type State, type World,
} from "../core";
import { moveOn } from "../core/battle-assists";

/** The hearts Fae walks in with: what the last fight and her snacks since have left her. */
export const heartsLeft = (world: World, state: State, battle: Battle): number =>
  Math.max(1, battleMemberVitals(world, state, battle, "fae").life);

/** The battle once Fae runs out of hearts. The shipped rest screen takes over from here. */
export function restingBattle(world: World, battle: Battle): Battle {
  const critter = world.critters[battle.critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
  return { ...moveOn(battle, critter.lines.rest, "rest"), windUp: null, talkMode: false };
}

/**
 * The fight as the shipped rules know it right after every fizzer has settled down. Fae keeps
 * the hearts she has left, which the reward then writes to the save.
 */
export function soothed(
  world: World, state: State, battle: Battle, hearts: number,
): { state: State; battle: Battle } {
  const critter = world.critters[battle.critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
  return applyBattleVitals(world, state, {
    ...moveOn({ ...battle, calm: critter.calmMax }, critter.lines.soothed, "soothed"),
    windUp: null, talkMode: false,
    ...(battle.foes === undefined ? {} : {
      foes: battle.foes.map((foe) => ({ ...foe, calm: foe.calmMax, soothed: true })),
    }),
  }, { fae: { life: hearts } });
}
