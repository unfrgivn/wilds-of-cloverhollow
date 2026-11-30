import type { Battle, Critter, Grade, State, World } from "./types";
import { badgeModifiers } from "./badges";
import { battleMessage, calmLimit, critterSideCommand } from "./battle-commands";
import {
  activeTargetIndex, applyMultiFoeStatuses, applySkillToFoes, resolveDualComboCheck,
  syncBattleTarget,
} from "./battle-formations";
import {
  answerFeeling, applyCritterCommandStatuses, battleCalmXp, nextSparkle, resolveBurstDefense,
  resolveEncoreSparkle, togetherCalm, widenBattleCheck,
} from "./battle-outcomes-defense";
import { resolveSkillCheck } from "./battle-skills";
import { applyBattleVitals, battleMemberVitals } from "./battle-vitals";
import { activeBlessingEffects, applyCalmSparkleBonus } from "./blessings";
import { dualComboById, isDualComboCommand } from "./combos";
import { encoreFeelingBonus } from "./encore";
import { levelForXp, statsForCommand } from "./levels";
import { isSkillCommand, skillById } from "./skills";
import { applyBattleStatus, hasBattleStatus } from "./statuses";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";

export {
  answerFeeling, applyCritterCommandStatuses, battleCalmXp, nextSparkle, resolveBurstDefense,
  resolveEncoreSparkle, togetherCalm, widenBattleCheck,
};

export function resolveCritterCheck(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  ended: Battle,
  critter: Critter,
  result: Grade,
  weatherMode: CozyWeatherMode = "clear",
): State {
  const mods = badgeModifiers(world, state);
  const sparkleBonus = activeBlessingEffects(world, state).calmSparkleBonus;
  if (isDualComboCommand(next.command)) {
    const combo = dualComboById(next.command);
    if (combo !== null) {
      return resolveDualComboCheck(world, state, nextBase, ended, critter, combo, result);
    }
  }
  if (isSkillCommand(next.command)) {
    const skill = skillById(world, next.command);
    if (skill !== null && skill.role === "offense") {
      return resolveSkillCheck(
        world, state, nextBase, next, ended, critter, skill, result, weatherMode,
      );
    }
  }
  if (next.command === "together") {
    const rawCalm = applyCalmSparkleBonus(togetherCalm(world, state, result), sparkleBonus);
    const boosted = mods.togetherCalmMultiplier !== 1
      ? Math.round(rawCalm * mods.togetherCalmMultiplier)
      : rawCalm;
    const statuses = mods.friendshipGiddy
      ? applyBattleStatus(next.statuses, "giddy", 2)
      : next.statuses;
    const { statuses: _oldStatuses, ...cleanEnded } = ended;
    if (cleanEnded.foes !== undefined) {
      const targetIdx = activeTargetIndex(cleanEnded, cleanEnded.foes);
      const applied = applySkillToFoes(
        world, cleanEnded.foes, targetIdx, "together", boosted, result,
      );
      const synced = syncBattleTarget(
        { ...cleanEnded, ...(statuses === undefined ? {} : { statuses }) },
        applied.foes,
        targetIdx,
        false,
      );
      return {
        ...nextBase,
        battle: battleMessage(
          { ...synced, lastGrade: result },
          world.battle.together.lines[result],
          "result",
        ),
      };
    }
    const calm = Math.min(calmLimit(critter), next.calm + boosted);
    return {
      ...nextBase,
      battle: battleMessage(
        {
          ...cleanEnded,
          ...(statuses === undefined ? {} : { statuses }),
          calm,
          lastGrade: result,
        },
        world.battle.together.lines[result],
        "result",
      ),
    };
  }
  const command = critterSideCommand(critter, next.command);
  const owner = next.command === null ? undefined : state.party.find((member) =>
    world.party[member.id]?.command?.id === next.command);
  const actorId = owner?.id ?? "fae";
  const actorVitals = battleMemberVitals(world, state, next, actorId);
  const exhausted = actorVitals.energy <= 0;
  const actorStats = statsForCommand(
    world.levels,
    next.command ?? "soothe",
    levelForXp(world.levels, owner?.xp ?? state.xp),
  );
  const bonus = result === "great"
    ? command.numbers.great
    : result === "good"
      ? command.numbers.good
      : 0;
  const resolved = result === "miss"
    ? { answered: false, windUp: next.windUp, feelingId: null }
    : answerFeeling(world, next, next.command ?? "soothe");
  const baseFeeling = encoreFeelingBonus(world, next);
  const weatherBonus = resolved.answered
    ? battleWeatherResonance(state.area, state.tick, weatherMode, resolved.feelingId).feelingBonus
    : 0;
  const feelingGain = resolved.answered
    ? (hasBattleStatus(next.statuses, "giddy") ? baseFeeling * 2 : baseFeeling) + weatherBonus
    : 0;
  const isFriend = next.command !== null && next.command !== "soothe";
  const buddyBonus = isFriend && result !== "miss" ? mods.buddyExtraCalm : 0;
  const rawCalmGain = (next.command === "soothe" || next.command === null
    ? actorStats.power : command.numbers.calm) +
    (bonus > 0 ? actorStats.magic : 0) +
    feelingGain + buddyBonus;
  const fullGain = result === "miss"
    ? 0
    : applyCalmSparkleBonus(rawCalmGain, sparkleBonus);
  const primaryGain = exhausted ? Math.round(fullGain * 0.75) : fullGain;
  const energyCost = result === "great" ? 0 : 1;
  const { statuses, state: afterStatus } = applyCritterCommandStatuses(
    next.command,
    result,
    resolved.answered,
    mods,
    ended.foes === undefined ? next.statuses : undefined,
    nextBase,
  );
  const { sparkle, greatStreak } = resolveEncoreSparkle(
    world, state, next, result, mods.encoreRibbon,
  );
  const {
    sparkle: _oldSparkle, statuses: _oldStatuses, greatStreak: _oldStreak, ...cleanEndedBase
  } = ended;
  const energyApplied = energyCost > 0
    ? applyBattleVitals(world, afterStatus, cleanEndedBase, {
        [actorId]: { energy: Math.max(0, actorVitals.energy - energyCost) },
      })
    : { state: afterStatus, battle: cleanEndedBase };
  const cleanEnded = energyApplied.battle;
  const finalState = energyApplied.state;
  const baseExtras = {
    ...(sparkle === undefined ? {} : { sparkle }),
    ...(greatStreak === undefined ? {} : { greatStreak }),
  };
  if (cleanEnded.foes !== undefined) {
    const targetIdx = activeTargetIndex(cleanEnded, cleanEnded.foes);
    const withWindUp = cleanEnded.foes.map((foe, idx) =>
      idx === targetIdx ? { ...foe, windUp: resolved.windUp } : foe);
    const applied = applySkillToFoes(
      world, withWindUp, targetIdx, next.command ?? "soothe", primaryGain, result,
    );
    const routed = applyMultiFoeStatuses(
      applied.foes, targetIdx, applied.deltas, next.statuses, statuses,
    );
    const synced = syncBattleTarget(
      {
        ...cleanEnded,
        ...baseExtras,
        ...(routed.partyStatuses === undefined ? {} : { statuses: routed.partyStatuses }),
      },
      routed.foes,
      targetIdx,
      false,
    );
    return {
      ...finalState,
      battle: battleMessage(
        { ...synced, answered: resolved.answered, lastGrade: result },
        command.lines[result],
        "result",
      ),
    };
  }
  const calm = result === "miss"
    ? next.calm
    : Math.min(calmLimit(critter), next.calm + primaryGain);
  return {
    ...finalState,
    battle: battleMessage(
      {
        ...cleanEnded,
        ...baseExtras,
        ...(statuses === undefined ? {} : { statuses }),
        answered: resolved.answered,
        windUp: resolved.windUp,
        calm,
        lastGrade: result,
      },
      command.lines[result],
      "result",
    ),
  };
}
