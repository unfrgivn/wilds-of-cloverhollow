import type { Battle, World } from "../core";
import { moveOn } from "../core/battle-assists";

/** The battle once Fae runs out of hearts. The shipped rest screen takes over from here. */
export function restingBattle(world: World, battle: Battle): Battle {
  const critter = world.critters[battle.critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
  return { ...moveOn(battle, critter.lines.rest, "rest"), windUp: null, talkMode: false };
}

/** The battle as the shipped rules know it right after every fizzer has settled down. */
export function soothedBattle(world: World, battle: Battle): Battle {
  const critter = world.critters[battle.critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${battle.critterId}`);
  return {
    ...moveOn({ ...battle, calm: critter.calmMax }, critter.lines.soothed, "soothed"),
    windUp: null, talkMode: false,
    ...(battle.foes === undefined ? {} : {
      foes: battle.foes.map((foe) => ({ ...foe, calm: foe.calmMax, soothed: true })),
    }),
  };
}
