import { badgeModifiers } from "./badges";
import { activeBlessingEffects } from "./blessings";
import { hasEncoreModifier } from "./encore";
import { nextRandom } from "./random";
import { hasBattleStatus } from "./statuses";
import type { Battle, Critter, Grade, State, World } from "./types";

export type GradeOdds = { great: number; good: number; miss: number };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function attackGradeOdds(
  world: World,
  state: State,
  battle: Battle,
  gentleTiming: boolean,
): GradeOdds {
  const rng = world.battle.rng;
  let great = rng.attack.great;
  let miss = rng.attack.miss;

  const brisk = hasEncoreModifier(battle, "brisk-breeze");
  if (brisk && gentleTiming) {
    great += rng.gentleBonus.great * 0.5;
    miss -= rng.gentleBonus.missReduction * 0.5;
  } else if (gentleTiming) {
    great += rng.gentleBonus.great;
    miss -= rng.gentleBonus.missReduction;
  } else if (brisk) {
    great -= rng.encoreBriskPenalty.greatReduction;
    miss += rng.encoreBriskPenalty.missIncrease;
  }

  const mods = badgeModifiers(world, state);
  great += mods.greatWindowBonus * 0.4;
  miss -= mods.goodWindowBonus * 0.1;

  const harmony = activeBlessingEffects(world, state).harmonyTimingBonus;
  great += harmony * 0.04;
  miss -= harmony * 0.01;

  if (hasBattleStatus(battle.statuses, "distracted")) {
    great += rng.distractedBonus.great;
    miss -= rng.distractedBonus.missReduction;
  }

  const clampedGreat = clamp(great, 0.02, 0.85);
  const clampedMiss = clamp(miss, 0, Math.min(0.5, 1 - clampedGreat));
  const good = Math.max(0, 1 - clampedGreat - clampedMiss);
  return { great: clampedGreat, good, miss: clampedMiss };
}

export function burstDefenseOdds(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
  gentleTiming: boolean,
): GradeOdds {
  const rng = world.battle.rng;
  const level = Math.max(1, critter.level);
  let enemyMiss = clamp(
    rng.burst.baseMiss - (level - 1) * rng.burst.missPerLevel,
    rng.burst.minMiss,
    0.75,
  );
  let enemyGreat = clamp(
    rng.burst.baseGreat + (level - 1) * rng.burst.greatPerLevel,
    0.01,
    rng.burst.maxGreat,
  );

  const brisk = hasEncoreModifier(battle, "brisk-breeze");
  if (brisk && gentleTiming) {
    enemyMiss += rng.gentleBonus.great * 0.5;
    enemyGreat -= rng.gentleBonus.missReduction * 0.5;
  } else if (gentleTiming) {
    enemyMiss += rng.gentleBonus.great;
    enemyGreat -= rng.gentleBonus.missReduction;
  } else if (brisk) {
    enemyMiss -= rng.encoreBriskPenalty.greatReduction;
    enemyGreat += rng.encoreBriskPenalty.missIncrease;
  }

  const mods = badgeModifiers(world, state);
  enemyMiss += mods.greatWindowBonus * 0.4;
  enemyGreat -= mods.goodWindowBonus * 0.1;

  const harmony = activeBlessingEffects(world, state).harmonyTimingBonus;
  enemyMiss += harmony * 0.04;
  enemyGreat -= harmony * 0.01;

  if (hasBattleStatus(battle.statuses, "distracted")) {
    enemyMiss += rng.distractedBonus.great;
    enemyGreat -= rng.distractedBonus.missReduction;
  }

  if (hasBattleStatus(battle.statuses, "tangled")) {
    enemyMiss += rng.tangledBonus.enemyMissBonus;
    enemyGreat -= rng.tangledBonus.enemyGreatReduction;
  }

  const great = clamp(enemyMiss, 0.05, 0.85);
  const miss = clamp(enemyGreat, 0, Math.min(0.5, 1 - great));
  const good = Math.max(0, 1 - great - miss);
  return { great, good, miss };
}

export function rollGradeFromDraw(draw: number, odds: GradeOdds): Grade {
  if (draw < odds.great) return "great";
  if (draw < odds.great + odds.miss) return "miss";
  return "good";
}

export function rollAttackGrade(
  world: World,
  state: State,
  battle: Battle,
  gentleTiming: boolean,
): [Grade, State] {
  const [draw, rolled] = nextRandom(state);
  return [rollGradeFromDraw(draw, attackGradeOdds(world, state, battle, gentleTiming)), rolled];
}

export function rollBurstDefenseGrade(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
  gentleTiming: boolean,
): [Grade, State] {
  const [draw, rolled] = nextRandom(state);
  return [
    rollGradeFromDraw(draw, burstDefenseOdds(world, state, battle, critter, gentleTiming)),
    rolled,
  ];
}
