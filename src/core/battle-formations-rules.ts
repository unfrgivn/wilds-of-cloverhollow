import type { Battle, BattleFoe, State, World } from "./types";
import { badgeModifiers } from "./badges";
import { activeTargetIndex } from "./battle-formations-data";
import {
  BATTLE_STATUS_ORDER,
  BATTLE_STATUS_SPECS,
  applyBattleStatus,
  filterStatusesByTarget,
  mergeBattleStatuses,
  statusTurns,
  type BattleStatuses,
} from "./statuses";

export function syncBattleTarget(
  battle: Battle,
  foes: BattleFoe[],
  targetIndex: number,
  preferActive = true,
): Battle {
  const index = preferActive
    ? activeTargetIndex({ ...battle, targetIndex }, foes)
    : Math.max(0, Math.min(foes.length - 1, targetIndex));
  const target = foes[index];
  const { statuses: currentStatuses, ...cleanBattle } = battle;
  const partyStatuses = filterStatusesByTarget(currentStatuses, "party");
  if (target === undefined) {
    return {
      ...cleanBattle,
      ...(partyStatuses === undefined ? {} : { statuses: partyStatuses }),
      foes,
      targetIndex: index,
    };
  }
  const merged = mergeBattleStatuses(
    partyStatuses,
    target.soothed ? undefined : filterStatusesByTarget(target.statuses, "critter"),
  );
  return {
    ...cleanBattle,
    ...(merged === undefined ? {} : { statuses: merged }),
    critterId: target.critterId,
    calm: target.calm,
    feelings: target.feelings,
    windUp: target.windUp,
    foes,
    targetIndex: index,
  };
}

export function updateTargetFoe(
  battle: Battle,
  patch: Partial<Pick<BattleFoe, "calm" | "feelings" | "windUp">> & {
    statuses?: BattleStatuses | undefined;
  },
): Battle {
  if (battle.foes === undefined) return battle;
  const index = activeTargetIndex(battle, battle.foes);
  const foes = battle.foes.map((foe, idx): BattleFoe => {
    if (idx !== index) return foe;
    const calm = patch.calm ?? foe.calm;
    const soothed = calm >= foe.calmMax;
    const nextStatuses = soothed
      ? undefined
      : "statuses" in patch
        ? filterStatusesByTarget(patch.statuses, "critter")
        : filterStatusesByTarget(foe.statuses, "critter");
    const { statuses: _oldStatuses, ...cleanFoe } = foe;
    return {
      ...cleanFoe,
      calm,
      soothed,
      feelings: patch.feelings ?? foe.feelings,
      windUp: patch.windUp !== undefined ? patch.windUp : foe.windUp,
      ...(nextStatuses === undefined ? {} : { statuses: nextStatuses }),
    };
  });
  return syncBattleTarget(battle, foes, index, false);
}

/**
 * Routes newly-applied command statuses across multi-foe formations:
 * party statuses stay on `battle.statuses`, `"distracted"` spreads to every
 * unsoothed foe hit by the skill (`deltas[idx] > 0`), and other critter
 * statuses apply to `foes[targetIndex]`. Soothed foes drop critter statuses.
 */
export function applyMultiFoeStatuses(
  foes: readonly BattleFoe[],
  targetIndex: number,
  deltas: readonly number[],
  existingStatuses: BattleStatuses | undefined,
  commandStatuses: BattleStatuses | undefined,
): { foes: BattleFoe[]; partyStatuses: BattleStatuses | undefined } {
  let partyStatuses = filterStatusesByTarget(existingStatuses, "party");
  const addedParty = filterStatusesByTarget(commandStatuses, "party");
  if (addedParty !== undefined) {
    for (const id of BATTLE_STATUS_ORDER) {
      const turns = statusTurns(addedParty, id);
      if (turns > 0) partyStatuses = applyBattleStatus(partyStatuses, id, turns);
    }
  }
  const addedCritter = filterStatusesByTarget(commandStatuses, "critter");
  const updatedFoes = foes.map((foe, idx): BattleFoe => {
    const { statuses: currentStatuses, ...cleanFoe } = foe;
    if (foe.soothed) return cleanFoe;
    let foeStatuses = filterStatusesByTarget(currentStatuses, "critter");
    if (addedCritter !== undefined) {
      const distractedTurns = statusTurns(addedCritter, "distracted");
      if (distractedTurns > 0 && (deltas[idx] ?? 0) > 0) {
        foeStatuses = applyBattleStatus(foeStatuses, "distracted", distractedTurns);
      }
      if (idx === targetIndex) {
        for (const id of BATTLE_STATUS_ORDER) {
          if (id === "distracted" || BATTLE_STATUS_SPECS[id].target !== "critter") continue;
          const turns = statusTurns(addedCritter, id);
          if (turns > 0) foeStatuses = applyBattleStatus(foeStatuses, id, turns);
        }
      }
    }
    return foeStatuses === undefined ? cleanFoe : { ...cleanFoe, statuses: foeStatuses };
  });
  return { foes: updatedFoes, partyStatuses };
}

/**
 * Applies battle-opening Charm Pin effects (`startBubbled`, `autoPeekTurn1`,
 * `startDistracted`) to a newly constructed formation battle. No-op when no
 * opening badges are equipped.
 */
export function applyFormationStartBadges(
  world: World,
  state: State,
  built: Battle,
): Battle {
  const mods = badgeModifiers(world, state);
  if (!mods.startBubbled && !mods.autoPeekTurn1 && !mods.startDistracted) return built;
  let partyStatuses = filterStatusesByTarget(built.statuses, "party");
  if (mods.startBubbled) partyStatuses = applyBattleStatus(partyStatuses, "bubbled", 2);
  const foes = built.foes?.map((foe): BattleFoe => {
    if (!mods.startDistracted || foe.soothed) return foe;
    const nextStatuses = applyBattleStatus(foe.statuses, "distracted", 1);
    return nextStatuses === undefined ? foe : { ...foe, statuses: nextStatuses };
  });
  const { statuses: _oldStatuses, ...cleanBuilt } = built;
  const withParty: Battle = {
    ...cleanBuilt,
    lanternPeek: built.lanternPeek || mods.autoPeekTurn1,
    ...(partyStatuses === undefined ? {} : { statuses: partyStatuses }),
  };
  if (foes === undefined) return withParty;
  return syncBattleTarget(withParty, foes, activeTargetIndex(withParty, foes));
}
