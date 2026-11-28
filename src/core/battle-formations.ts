import type {
  Battle,
  BattleFoe,
  Critter,
  FeelingId,
  Grade,
  State,
  World,
} from "./types";
import { badgeModifiers, battleRewardCoins } from "./badges";
import { applyBattleVitals, resolveBattlePartyVitals } from "./battle-vitals";
import { activeBlessingEffects } from "./blessings";
import {
  activeFoeIndices,
  activeTargetIndex,
  allFormations,
  allFoesSoothed,
  applyFluteChorusToFoes,
  applySkillToFoes,
  battleEnergyMax,
  battleFoes,
  BIOME_FORMATIONS,
  buildFormationBattle,
  commandTargetScope,
  cycleTargetIndex,
  foeCalmLimit,
  formationById,
  formationPartnersForArea,
  formationRewards,
  resolveBiomeFormation,
  type BiomeFormation,
  type FormationBattleOptions,
  type FormationRewardSummary,
} from "./battle-formations-data";
import {
  dualComboById,
  dualComboCalm,
  isDualComboCommand,
  popWindUpBubbles,
  type DualComboSpec,
} from "./combos";
import { feelingFromDraw, feelingsOn, openFeelings, pickFeeling, windUpStarts } from "./feelings";
import { battleParty } from "./party";
import { nextRandom } from "./random";
import { isSkillCommand, skillById } from "./skills";
import {
  BATTLE_STATUS_ORDER,
  BATTLE_STATUS_SPECS,
  applyBattleStatus,
  decayBattleStatuses,
  filterStatusesByTarget,
  mergeBattleStatuses,
  statusTurns,
  type BattleStatuses,
} from "./statuses";

export {
  activeFoeIndices,
  activeTargetIndex,
  allFormations,
  allFoesSoothed,
  applyFluteChorusToFoes,
  applySkillToFoes,
  battleEnergyMax,
  battleFoes,
  BIOME_FORMATIONS,
  buildFormationBattle,
  commandTargetScope,
  cycleTargetIndex,
  foeCalmLimit,
  formationById,
  formationPartnersForArea,
  formationRewards,
  resolveBiomeFormation,
  type BiomeFormation,
  type FormationBattleOptions,
  type FormationRewardSummary,
};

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

function drawFoeFeelings(
  world: World,
  state: State,
  critter: Critter,
  count: number,
): [(FeelingId | null)[], State] {
  let rolled = state;
  const drawn: (FeelingId | null)[] = [];
  for (let index = 0; index < count; index += 1) {
    const [value, after] = nextRandom(rolled);
    drawn.push(feelingFromDraw(world, rolled, critter, value));
    rolled = after;
  }
  return [drawn, rolled];
}

function drawFoeWindUp(
  world: World,
  state: State,
  critter: Critter,
  count: number,
): [FeelingId[], State] {
  let open = openFeelings(world, state, critter);
  let rolled = state;
  const drawn: FeelingId[] = [];
  while (drawn.length < count && open.length > 0) {
    const [value, after] = nextRandom(rolled);
    const feeling = pickFeeling(open, value);
    if (feeling === null) break;
    drawn.push(feeling);
    open = open.filter((item) => item !== feeling);
    rolled = after;
  }
  return [drawn, rolled];
}

export function initMultiFoeFeelings(
  world: World,
  state: State,
  battle: Battle,
): [Battle, State] {
  if (battle.foes === undefined) return [battle, state];
  let rolled = state;
  const enabled = feelingsOn(world, state);
  const foes = battle.foes.map((foe): BattleFoe => {
    const entry = world.critters[foe.critterId];
    if (!enabled || entry === undefined || foe.soothed) return { ...foe, feelings: [] };
    const [drawn, after] = drawFoeFeelings(world, rolled, entry, 3);
    rolled = after;
    return { ...foe, feelings: drawn };
  });
  return [syncBattleTarget(battle, foes, activeTargetIndex(battle, foes)), rolled];
}

export function advanceMultiFoeTurn(
  world: World,
  state: State,
  battle: Battle,
  turn: number,
): { battle: Battle; state: State; message: string } {
  const foes = battle.foes ?? [];
  const targetIdx = activeTargetIndex(battle, foes);
  let rolled = state;
  let message = world.critters[foes[targetIdx]?.critterId ?? battle.critterId]?.lines.command ?? "";
  const updatedFoes = foes.map((foe, index): BattleFoe => {
    const { statuses: currentStatuses, ...cleanFoe } = foe;
    if (foe.soothed) return { ...cleanFoe, windUp: null };
    const decayed = decayBattleStatuses(filterStatusesByTarget(currentStatuses, "critter"));
    const withStatuses: BattleFoe =
      decayed === undefined ? cleanFoe : { ...cleanFoe, statuses: decayed };
    const entry = world.critters[foe.critterId];
    if (entry === undefined) return withStatuses;
    if (foe.windUp !== null && foe.windUp.left > 1) {
      if (index === targetIdx) {
        message = entry.windUp?.lines.puffing ?? entry.lines.command;
      }
      return { ...withStatuses, windUp: { ...foe.windUp, left: foe.windUp.left - 1 } };
    }
    if (entry.windUp !== null && windUpStarts(entry.windUp, turn)) {
      const [bubbles, after] = drawFoeWindUp(world, rolled, entry, entry.windUp.bubbles);
      rolled = after;
      if (bubbles.length > 0) {
        if (index === targetIdx) message = entry.windUp.lines.start;
        return {
          ...withStatuses,
          windUp: { feelings: bubbles, popped: bubbles.map(() => false), left: bubbles.length },
        };
      }
    }
    const [drawn, after] = foe.feelings.length === 0
      ? [[], rolled]
      : drawFoeFeelings(world, rolled, entry, 1);
    rolled = after;
    return {
      ...withStatuses,
      windUp: null,
      feelings: [...foe.feelings.slice(1), ...drawn],
    };
  });
  const synced = syncBattleTarget(battle, updatedFoes, targetIdx);
  return { battle: synced, state: rolled, message };
}

export function resolveDualComboCheck(
  world: World,
  state: State,
  nextBase: State,
  ended: Battle,
  critter: Critter,
  combo: DualComboSpec,
  result: Grade,
): State {
  const calmGain = dualComboCalm(world, state, combo, result);
  const popCount = result === "miss" ? 0 : combo.popBubbles;
  const nextSoften = (ended.burstSoften ?? 0) + combo.burstSoften;
  const bonusCoins = result === "great" ? combo.bonusCoinsOnGreat : 0;
  const baseWithCoins = bonusCoins > 0
    ? { ...nextBase, coins: state.coins + bonusCoins }
    : nextBase;
  const healed = combo.energyGain > 0
    ? (() => {
        const vitals = resolveBattlePartyVitals(world, state, ended);
        const patches: Record<string, { life: number }> = {};
        for (const partnerId of combo.partners) {
          const entry = vitals[partnerId];
          if (entry !== undefined) patches[partnerId] = { life: entry.life + combo.energyGain };
        }
        return applyBattleVitals(world, baseWithCoins, ended, patches);
      })()
    : { state: baseWithCoins, battle: ended };
  const afterHealState = healed.state;
  const afterHealBattle = healed.battle;
  const msg = combo.lines[result];
  if (afterHealBattle.foes !== undefined) {
    const targetIdx = activeTargetIndex(afterHealBattle, afterHealBattle.foes);
    const poppedFoes = afterHealBattle.foes.map((foe, idx): BattleFoe => {
      if (popCount <= 0) return foe;
      if (popCount >= 99 || idx === targetIdx) {
        return { ...foe, windUp: popWindUpBubbles(foe.windUp, popCount) };
      }
      return foe;
    });
    const applied = applySkillToFoes(world, poppedFoes, targetIdx, combo.id, calmGain, result);
    const synced = syncBattleTarget(afterHealBattle, applied.foes, targetIdx, false);
    return {
      ...afterHealState,
      battle: {
        ...synced,
        phase: "result",
        message: msg,
        revealed: 0,
        phaseTicks: 0,
        ...(nextSoften > 0 ? { burstSoften: nextSoften } : {}),
        lastGrade: result,
      },
    };
  }
  const limit = critter.talk === null ? critter.calmMax : critter.calmMax - 1;
  const windUp = popCount > 0 ? popWindUpBubbles(afterHealBattle.windUp, popCount)
    : afterHealBattle.windUp;
  return {
    ...afterHealState,
    battle: {
      ...afterHealBattle,
      phase: "result",
      message: msg,
      revealed: 0,
      phaseTicks: 0,
      calm: Math.min(limit, afterHealBattle.calm + calmGain),
      windUp,
      ...(nextSoften > 0 ? { burstSoften: nextSoften } : {}),
      lastGrade: result,
    },
  };
}

export function creditBattlePartyXp(
  world: World,
  state: State,
  command: string | null,
  xp: number,
): State["party"] {
  let recipients: Set<string> | null = null;
  if (command === "together") {
    recipients = new Set(battleParty(world, state.party).map((member) => member.id));
  } else if (isDualComboCommand(command)) {
    const combo = dualComboById(command);
    if (combo !== null) recipients = new Set(combo.partners);
  } else if (isSkillCommand(command)) {
    const actorId = skillById(world, command)?.actorId;
    if (actorId !== undefined && actorId !== "fae") recipients = new Set([actorId]);
  }
  const ownerId = recipients !== null
    ? undefined
    : state.party.find((candidate) => world.party[candidate.id]?.command?.id === command)?.id;
  return state.party.map((member) =>
    (recipients !== null ? recipients.has(member.id) : member.id === ownerId)
      ? { ...member, xp: member.xp + xp }
      : member);
}

export function applyMultiFoeReward(
  world: World,
  state: State,
  nextBase: State,
  battle: Battle,
): State {
  const foes = battleFoes(world, battle);
  const rewards = formationRewards(world, state, foes);
  const den = battle.den;
  const nextCalms = { ...state.calms };
  for (const [species, count] of Object.entries(rewards.calmIncrements)) {
    nextCalms[species] = (nextCalms[species] ?? 0) + count;
  }
  const nextCritters = { ...state.critters };
  if (den === null) {
    for (const foe of foes) {
      if (nextCritters[foe.critterId] !== undefined) nextCritters[foe.critterId] = "calm";
    }
  }
  const stickers = rewards.newStickers.length === 0
    ? state.stickers
    : [...state.stickers, ...rewards.newStickers];
  const coinsReward = battleRewardCoins(world, state, rewards.coins) +
    activeBlessingEffects(world, state).jubileeCoinBonus;
  return {
    ...nextBase,
    ...(den === null
      ? { critters: nextCritters }
      : {
          wild: state.wild.map((item) =>
            item.den === den ? { ...item, mood: "calm" } : item),
        }),
    coins: state.coins + coinsReward,
    xp: state.xp + rewards.xp,
    party: creditBattlePartyXp(world, state, battle.command, rewards.xp),
    calms: nextCalms,
    stickers,
    battle: null,
  };
}
