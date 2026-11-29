import type {
  Battle,
  BattleFoe,
  Critter,
  FeelingId,
  Grade,
  State,
  World,
} from "./types";
import { battleRewardCoins } from "./badges";
import { applyBattleVitals, resolveBattlePartyVitals } from "./battle-vitals";
import { activeBlessingEffects } from "./blessings";
import {
  activeTargetIndex,
  applySkillToFoes,
  battleFoes,
  formationRewards,
} from "./battle-formations-data";
import {
  applyFormationStartBadges,
  applyMultiFoeStatuses,
  syncBattleTarget,
  updateTargetFoe,
} from "./battle-formations-rules";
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
import { decayBattleStatuses, filterStatusesByTarget } from "./statuses";

export * from "./battle-formations-data";
export {
  applyFormationStartBadges,
  applyMultiFoeStatuses,
  syncBattleTarget,
  updateTargetFoe,
};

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
