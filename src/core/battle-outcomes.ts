import type {
  Battle, CheckSpec, Critter, FeelingId, Grade, State, World,
} from "./types";
import { badgeModifiers, type BadgeModifiers } from "./badges";
import { battleMessage, calmLimit, critterSideCommand } from "./battle-commands";
import {
  activeTargetIndex, applyMultiFoeStatuses, applySkillToFoes, resolveDualComboCheck,
  syncBattleTarget,
} from "./battle-formations";
import { resolveSkillCheck } from "./battle-skills";
import { applyBattleVitals, battleMemberVitals } from "./battle-vitals";
import {
  activeBlessingEffects, applyBlessingCheckSpec, applyCalmSparkleBonus,
} from "./blessings";
import { dualComboById, isDualComboCommand } from "./combos";
import { applyEncoreCheckSpec, encoreFeelingBonus } from "./encore";
import { answers, bubbleAnswered } from "./feelings";
import { calmExperience, levelForXp, statsForCommand } from "./levels";
import { battleParty } from "./party";
import { nextRandom } from "./random";
import { isSkillCommand, skillById } from "./skills";
import {
  DISTRACTED_WINDOW_BONUS, TANGLED_DEFENSE_WINDOW_BONUS, applyBattleStatus,
  hasBattleStatus, removeBattleStatus, widenCheckSpec, type BattleStatuses,
} from "./statuses";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";
import { fluteTierBonuses } from "./workbench";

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

export function battleCalmXp(world: World, critter: Critter): number {
  return calmExperience(
    world.levels, critter.id, critter.windUp !== null, critter.id === "hooded-kid",
  );
}

export function nextSparkle(
  world: World, state: State, battle: Battle, result: Grade, fromTogether: boolean,
): number | undefined {
  const current = battle.sparkle ?? 0;
  if (result !== "great" || fromTogether || battleParty(world, state.party).length < 2)
    return current > 0 ? current : undefined;
  const charged = Math.min(world.battle.together.chargeMax, current + 1);
  return charged > 0 ? charged : undefined;
}

export function widenBattleCheck(
  world: World, state: State, battle: Battle, baseSpec: CheckSpec,
  gentleTiming: boolean, onDefense: boolean,
): CheckSpec {
  const encoreSpec = applyEncoreCheckSpec(baseSpec, battle.encore?.modifiers ?? [], gentleTiming);
  const blessed = applyBlessingCheckSpec(encoreSpec, activeBlessingEffects(world, state));
  const mods = badgeModifiers(world, state);
  const distracted = hasBattleStatus(battle.statuses, "distracted")
    ? DISTRACTED_WINDOW_BONUS : 0;
  const tangled = onDefense && hasBattleStatus(battle.statuses, "tangled")
    ? TANGLED_DEFENSE_WINDOW_BONUS : 0;
  const echoBonus = baseSpec.kind === "echo" ? fluteTierBonuses(state).echoTimingBonus : 0;
  const greatBonus = mods.greatWindowBonus + distracted + tangled + echoBonus;
  const goodBonus = mods.goodWindowBonus + distracted + tangled + echoBonus;
  return greatBonus > 0 || goodBonus > 0
    ? widenCheckSpec(blessed, greatBonus, goodBonus)
    : blessed;
}

export function resolveEncoreSparkle(
  world: World, state: State, battle: Battle, result: Grade, encoreRibbon: boolean,
): { sparkle: number | undefined; greatStreak: number | undefined } {
  let sparkle = nextSparkle(world, state, battle, result, false);
  if (!encoreRibbon) return { sparkle, greatStreak: undefined };
  if (result !== "great") return { sparkle, greatStreak: undefined };
  const streak = (battle.greatStreak ?? 0) + 1;
  if (streak >= 2) {
    if (battleParty(world, state.party).length >= 2) {
      const boosted = Math.min(world.battle.together.chargeMax, (sparkle ?? 0) + 1);
      sparkle = boosted > 0 ? boosted : undefined;
    }
    return { sparkle, greatStreak: undefined };
  }
  return { sparkle, greatStreak: streak };
}

export function applyCritterCommandStatuses(
  commandId: string | null, result: Grade, answered: boolean, mods: BadgeModifiers,
  initial: BattleStatuses | undefined, state: State,
): { statuses: BattleStatuses | undefined; state: State } {
  let statuses = initial;
  let nextState = state;
  if (mods.buddyGreatStatuses && result === "great") {
    if (commandId === "cast") statuses = applyBattleStatus(statuses, "bubbled", 2);
    else if (commandId === "play") statuses = applyBattleStatus(statuses, "giddy", 2);
    else if (commandId === "juggle") statuses = applyBattleStatus(statuses, "distracted", 2);
  }
  if (mods.sueCastBubbles && commandId === "cast" && (result === "great" || result === "good")) {
    statuses = applyBattleStatus(statuses, "bubbled", 2);
  }
  if (mods.friendshipGiddy && answered && result === "great") {
    statuses = applyBattleStatus(statuses, "giddy", 2);
  }
  if (mods.lullabyBell && (commandId === "soothe" || commandId === null)) {
    if (result === "great") {
      statuses = applyBattleStatus(statuses, "sleepy", 2);
    } else if (result === "good") {
      const [roll, rolled] = nextRandom(nextState);
      nextState = rolled;
      if (roll < 0.5) statuses = applyBattleStatus(statuses, "sleepy", 2);
    }
  }
  return { statuses, state: nextState };
}

export function resolveBurstDefense(
  world: World, state: State, battle: Battle, critter: Critter, baseDamage: number, result: Grade,
): {
  damage: number;
  calm: number;
  statuses: BattleStatuses | undefined;
  sparkle: number | undefined;
  greatStreak: number | undefined;
  softened: boolean;
  message: string;
} {
  const soften = battle.burstSoften ?? 0;
  const softened = baseDamage > 0 && soften > 0;
  let damage = softened ? Math.max(0, baseDamage - soften) : baseDamage;
  let statuses = battle.statuses;
  if (damage > 0 && hasBattleStatus(statuses, "sleepy")) {
    damage = Math.max(0, damage - 1);
  }
  if (damage > 0 && hasBattleStatus(statuses, "bubbled")) {
    damage = Math.max(0, damage - 1);
    statuses = removeBattleStatus(statuses, "bubbled");
  }
  const mods = badgeModifiers(world, state);
  const counterCalm = result === "great" && mods.counterBellCalm > 0 ? mods.counterBellCalm : 0;
  const calm = counterCalm > 0
    ? Math.min(calmLimit(critter), battle.calm + counterCalm)
    : battle.calm;
  const message = counterCalm > 0
    ? `${critter.lines.burstResult[result]} Counter Bell chimes for +${counterCalm} Calm!`
    : critter.lines.burstResult[result];
  const { sparkle, greatStreak } = resolveEncoreSparkle(
    world, state, battle, result, mods.encoreRibbon,
  );
  return { damage, calm, statuses, sparkle, greatStreak, softened, message };
}

export function togetherCalm(world: World, state: State, result: Grade): number {
  let teamPower = statsForCommand(
    world.levels, "soothe", levelForXp(world.levels, state.xp),
  ).power;
  for (const member of battleParty(world, state.party)) {
    const commandId = world.party[member.id]?.command?.id;
    if (commandId === undefined) continue;
    teamPower += statsForCommand(
      world.levels, commandId, levelForXp(world.levels, member.xp),
    ).power;
  }
  if (result === "great") return teamPower + encoreFeelingBonus(world, state.battle);
  if (result === "good") return Math.round(teamPower * 0.75);
  return Math.round(teamPower * 0.5);
}

export function answerFeeling(
  world: World, battle: Battle, commandId: string,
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
