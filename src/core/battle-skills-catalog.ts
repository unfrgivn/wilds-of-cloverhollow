import type { Battle, Critter, FeelingId, Grade, State, World } from "./types";
import { badgeModifiers } from "./badges";
import {
  activeTargetIndex, applyMultiFoeStatuses, applySkillToFoes, syncBattleTarget,
} from "./battle-formations";
import { activeBlessingEffects, applyCalmSparkleBonus } from "./blessings";
import { popWindUpBubbles } from "./combos";
import { encoreFeelingBonus } from "./encore";
import { answers, bubbleAnswered } from "./feelings";
import { statsForCommand } from "./levels";
import { battleParty } from "./party";
import {
  actorBaseCommandId, actorLevelInState, type OffensiveCharacterSkill,
} from "./skills";
import { applyBattleVitals, battleMemberVitals } from "./battle-vitals";
import { applyBattleStatus, hasBattleStatus } from "./statuses";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";

export function calmLimitFor(critter: Critter): number {
  return critter.talk === null ? critter.calmMax : critter.calmMax - 1;
}

export function skillBattleMessage(
  battle: Battle,
  text: string,
  phase: Battle["phase"],
): Battle {
  return { ...battle, phase, message: text, revealed: 0, phaseTicks: 0 };
}

export function moveOnSkill(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...skillBattleMessage(battle, text, phase), check: null, lastGrade: null };
}

export function answerSkillFeeling(
  world: World,
  battle: Battle,
  commandId: string,
): { answered: boolean; windUp: Battle["windUp"]; feelingId: FeelingId | null } {
  const going = battle.windUp;
  const pop = going === null ? -1 : bubbleAnswered(world, going, commandId);
  const answered = going === null ? answers(world, battle.feelings[0], commandId) : pop >= 0;
  const feelingId: FeelingId | null = !answered
    ? null
    : going === null
      ? (battle.feelings[0] ?? null)
      : (going.feelings[pop] ?? null);
  const windUp = going === null || pop < 0
    ? going
    : { ...going, popped: going.popped.map((popped, index) => popped || index === pop) };
  return { answered, windUp, feelingId };
}

export function resolveSkillEncoreSparkle(
  world: World,
  state: State,
  battle: Battle,
  result: Grade,
  encoreRibbon: boolean,
): { sparkle: number | undefined; greatStreak: number | undefined } {
  const current = battle.sparkle ?? 0;
  const hasParty = battleParty(world, state.party).length >= 2;
  let sparkle = result === "great" && hasParty
    ? Math.min(world.battle.together.chargeMax, current + 1)
    : current > 0
      ? current
      : undefined;
  if (sparkle !== undefined && sparkle <= 0) sparkle = undefined;
  if (!encoreRibbon || result !== "great") return { sparkle, greatStreak: undefined };
  const streak = (battle.greatStreak ?? 0) + 1;
  if (streak >= 2) {
    if (hasParty) {
      const boosted = Math.min(world.battle.together.chargeMax, (sparkle ?? 0) + 1);
      sparkle = boosted > 0 ? boosted : undefined;
    }
    return { sparkle, greatStreak: undefined };
  }
  return { sparkle, greatStreak: streak };
}

export function resolveSkillCheck(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  ended: Battle,
  critter: Critter,
  skill: OffensiveCharacterSkill,
  result: Grade,
  weatherMode: CozyWeatherMode = "clear",
): State {
  const mods = badgeModifiers(world, state);
  const actorStats = statsForCommand(
    world.levels,
    actorBaseCommandId(world, skill.actorId),
    actorLevelInState(world, state, skill.actorId),
  );
  if (result === "miss") {
    const refund = skill.kind === "spell" && skill.mpCost > 0 ? Math.floor(skill.mpCost / 2) : 0;
    const { sparkle, greatStreak } = resolveSkillEncoreSparkle(
      world, state, next, result, mods.encoreRibbon,
    );
    const { sparkle: _oldSparkle, greatStreak: _oldStreak, ...cleanEnded } = ended;
    const refunded = refund > 0
      ? applyBattleVitals(world, nextBase, cleanEnded, {
          [skill.actorId]: {
            magic: battleMemberVitals(world, state, cleanEnded, skill.actorId).magic + refund,
          },
        })
      : { state: nextBase, battle: cleanEnded };
    return {
      ...refunded.state,
      battle: skillBattleMessage(
        {
          ...refunded.battle,
          ...(sparkle === undefined ? {} : { sparkle }),
          ...(greatStreak === undefined ? {} : { greatStreak }),
          answered: false,
          lastGrade: "miss",
        },
        skill.lines.miss,
        "result",
      ),
    };
  }
  const sparkleBonus = activeBlessingEffects(world, state).calmSparkleBonus;
  const resolved = skill.answersCommand !== undefined
    ? answerSkillFeeling(world, next, skill.id)
    : { answered: false, windUp: next.windUp, feelingId: null };
  const popExtra = (skill.popBubbles ?? 0) > 0 &&
    (result === "great" || skill.popBubblesOnGreatOnly !== true)
    ? (skill.popBubbles ?? 0)
    : 0;
  const windUp = popExtra > 0 ? popWindUpBubbles(resolved.windUp, popExtra) : resolved.windUp;
  const baseFeeling = encoreFeelingBonus(world, next);
  const weatherBonus = resolved.answered
    ? battleWeatherResonance(state.area, state.tick, weatherMode, resolved.feelingId).feelingBonus
    : 0;
  const feelingGain = resolved.answered
    ? (hasBattleStatus(next.statuses, "giddy") ? baseFeeling * 2 : baseFeeling) + weatherBonus
    : 0;
  const buddyBonus = skill.actorId !== "fae" ? mods.buddyExtraCalm : 0;
  const scaledBase =
    Math.round(actorStats.power * skill.powerScale) + actorStats.magic * skill.magicScale;
  const gradeScaled = result === "great" ? scaledBase : Math.max(1, Math.round(scaledBase * 0.78));
  const primaryGain = applyCalmSparkleBonus(gradeScaled + feelingGain + buddyBonus, sparkleBonus);
  let statuses = ended.foes === undefined ? next.statuses : undefined;
  if (
    skill.status !== undefined &&
    (skill.status.on === "hit" || (skill.status.on === "great" && result === "great"))
  ) {
    statuses = applyBattleStatus(statuses, skill.status.id, skill.status.turns);
  } else if (result === "good" && skill.goodStatus !== undefined) {
    statuses = applyBattleStatus(statuses, skill.goodStatus.id, skill.goodStatus.turns);
  }
  if (mods.friendshipGiddy && resolved.answered && result === "great") {
    statuses = applyBattleStatus(statuses, "giddy", 2);
  }
  const nextSoften = (skill.burstSoften ?? 0) > 0
    ? (next.burstSoften ?? 0) + (skill.burstSoften ?? 0)
    : next.burstSoften;
  const encoreSparkle = resolveSkillEncoreSparkle(world, state, next, result, mods.encoreRibbon);
  let sparkle = encoreSparkle.sparkle;
  if (
    result === "great" &&
    (skill.sparkleOnGreat ?? 0) > 0 &&
    battleParty(world, state.party).length >= 2
  ) {
    const boosted = Math.min(
      world.battle.together.chargeMax,
      (sparkle ?? 0) + (skill.sparkleOnGreat ?? 0),
    );
    sparkle = boosted > 0 ? boosted : undefined;
  }
  const {
    sparkle: _oldSparkle, statuses: _oldStatuses, greatStreak: _oldStreak,
    burstSoften: _oldSoften, ...cleanEnded
  } = ended;
  const baseExtras = {
    ...(sparkle === undefined ? {} : { sparkle }),
    ...(encoreSparkle.greatStreak === undefined ? {} : { greatStreak: encoreSparkle.greatStreak }),
    ...(nextSoften !== undefined && nextSoften > 0 ? { burstSoften: nextSoften } : {}),
  };
  if (cleanEnded.foes !== undefined) {
    const targetIdx = activeTargetIndex(cleanEnded, cleanEnded.foes);
    const withWindUp = cleanEnded.foes.map((foe, idx) =>
      idx === targetIdx ? { ...foe, windUp } : foe);
    const applied = applySkillToFoes(world, withWindUp, targetIdx, skill.id, primaryGain, result);
    const routed = applyMultiFoeStatuses(
      applied.foes, targetIdx, applied.deltas, next.statuses, statuses,
    );
    const synced = syncBattleTarget(
      {
        ...cleanEnded, ...baseExtras,
        ...(routed.partyStatuses === undefined ? {} : { statuses: routed.partyStatuses }),
      },
      routed.foes, targetIdx, false,
    );
    return {
      ...nextBase,
      battle: skillBattleMessage(
        { ...synced, answered: resolved.answered, lastGrade: result },
        skill.lines[result], "result",
      ),
    };
  }
  const calm = Math.min(calmLimitFor(critter), next.calm + primaryGain);
  return {
    ...nextBase,
    battle: skillBattleMessage(
      {
        ...cleanEnded, ...baseExtras, ...(statuses === undefined ? {} : { statuses }),
        answered: resolved.answered, windUp, calm, lastGrade: result,
      },
      skill.lines[result], "result",
    ),
  };
}
