import type {
  ActionFrame,
  Battle,
  BattleView,
  CheckSpec,
  CheckState,
  Critter,
  FeelingId,
  Grade,
  State,
  World,
} from "./types";
import { badgeModifiers } from "./badges";
import {
  activeTargetIndex,
  applyMultiFoeStatuses,
  applySkillToFoes,
  foeCalmLimit,
  syncBattleTarget,
  updateTargetFoe,
} from "./battle-formations";
import {
  activeBlessingEffects,
  applyBlessingCheckSpec,
  applyCalmSparkleBonus,
} from "./blessings";
import { checkHint, createCheck } from "./checks";
import { popWindUpBubbles } from "./combos";
import { applyEncoreCheckSpec, encoreFeelingBonus } from "./encore";
import { answers, bubbleAnswered } from "./feelings";
import { statsForCommand } from "./levels";
import { battleParty } from "./party";
import {
  actorBaseCommandId,
  actorLevelInState,
  actorRestKeys,
  learnedSkillsForActor,
  skillById,
  type ActiveSkillView,
  type CharacterSkill,
  type OffensiveCharacterSkill,
  type SkillTrayItem,
  type SkillTrayView,
  type SupportCharacterSkill,
} from "./skills";
import {
  applyBattleVitals,
  battleMemberVitals,
  resolveBattlePartyVitals,
} from "./battle-vitals";
import {
  DISTRACTED_WINDOW_BONUS,
  applyBattleStatus,
  hasBattleStatus,
  widenCheckSpec,
} from "./statuses";
import { battleRosterIds } from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";

function activeActorIdForBattle(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): string {
  const talkActive =
    battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (critter.talk !== null && battle.calm >= critter.talk.talkAt);
  if (talkActive) return "fae";
  const roster = ["fae", ...battleParty(world, state.party).map((member) => member.id)];
  const raw = battle.actorIndex ?? 0;
  const index = ((raw % roster.length) + roster.length) % roster.length;
  return roster[index] ?? "fae";
}

function calmLimitFor(critter: Critter): number {
  return critter.talk === null ? critter.calmMax : critter.calmMax - 1;
}

function tickRest(rest: Battle["rest"]): Battle["rest"] {
  return Object.fromEntries(
    Object.entries(rest).flatMap(([id, turns]) => (turns > 1 ? [[id, turns - 1]] : [])),
  );
}

function closeSkillMenu(battle: Battle): Battle {
  const { skillMenu: _menu, skillSelected: _selected, ...rest } = battle;
  return rest;
}

function skillBattleMessage(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...battle, phase, message: text, revealed: 0, phaseTicks: 0 };
}

function moveOnSkill(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...skillBattleMessage(battle, text, phase), check: null, lastGrade: null };
}

function startSkillCheck(battle: Battle, spec: CheckSpec): Battle {
  return {
    ...battle,
    phase: "check",
    check: createCheck(spec, "critter", false, []),
    phaseTicks: 0,
    lastGrade: null,
    message: "",
    revealed: 0,
  };
}

function answerSkillFeeling(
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

function widenSkillCheck(
  world: World,
  state: State,
  battle: Battle,
  baseSpec: CheckSpec,
  gentleTiming: boolean,
): CheckSpec {
  const encoreSpec = applyEncoreCheckSpec(baseSpec, battle.encore?.modifiers ?? [], gentleTiming);
  const blessed = applyBlessingCheckSpec(encoreSpec, activeBlessingEffects(world, state));
  const mods = badgeModifiers(world, state);
  const distracted = hasBattleStatus(battle.statuses, "distracted")
    ? DISTRACTED_WINDOW_BONUS
    : 0;
  const greatBonus = mods.greatWindowBonus + distracted;
  const goodBonus = mods.goodWindowBonus + distracted;
  return greatBonus > 0 || goodBonus > 0
    ? widenCheckSpec(blessed, greatBonus, goodBonus)
    : blessed;
}

function resolveSkillEncoreSparkle(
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

export function skillTrayItems(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): SkillTrayItem[] {
  const actorId = activeActorIdForBattle(world, state, battle, critter);
  const level = actorLevelInState(world, state, actorId);
  const mp = battleMemberVitals(world, state, battle, actorId).magic;
  const going = battle.windUp;
  const showing = going === null
    ? [battle.feelings[0] ?? null]
    : going.feelings.filter((_, index) => going.popped[index] !== true);
  const items: SkillTrayItem[] = learnedSkillsForActor(world, actorId, level).map((skill) => {
    const restTurns = battle.rest[skill.id] ?? 0;
    const disabled = mp < skill.mpCost || restTurns > 0;
    const disabledReason = restTurns > 0
      ? `Resting (${restTurns}t)`
      : mp < skill.mpCost
        ? `Needs ${skill.mpCost} MP`
        : null;
    const detail = restTurns > 0
      ? `Resting ${restTurns}t`
      : skill.mpCost > 0
        ? `${skill.mpCost} MP`
        : "Free";
    const feeling = !disabled && skill.role === "offense" && skill.answersCommand !== undefined
      ? (showing.find((item) => answers(world, item, skill.id)) ?? null)
      : null;
    return {
      id: skill.id,
      label: skill.label,
      kind: skill.kind,
      role: skill.role,
      mpCost: skill.mpCost,
      restTurns,
      targetScope: skill.targetScope,
      disabled,
      disabledReason,
      detail,
      feeling,
      description: skill.summary,
    };
  });
  items.push({
    id: "back",
    label: "Back",
    kind: null,
    role: null,
    mpCost: 0,
    restTurns: 0,
    targetScope: "single",
    disabled: false,
    disabledReason: null,
    detail: "",
    feeling: null,
    description: "",
  });
  return items;
}

export function firstEnabledSkillIndex(items: readonly SkillTrayItem[]): number {
  const index = items.findIndex((item) => !item.disabled);
  return index >= 0 ? index : 0;
}

export function usableSkillFeeling(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): FeelingId | null {
  return skillTrayItems(world, state, battle, critter)
    .find((item) => !item.disabled && item.feeling !== null)?.feeling ?? null;
}

export function skillsCommandSlot(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
  actorId: string,
): BattleView["commands"] {
  const count = learnedSkillsForActor(world, actorId, actorLevelInState(world, state, actorId))
    .length;
  if (count <= 0) return [];
  return [{
    id: "skills",
    label: "Skills",
    detail: count === 1 ? "1 move" : `${count} moves`,
    disabled: false,
    feeling: usableSkillFeeling(world, state, battle, critter),
    targetScope: "single",
  }];
}

export function skillTrayViewForBattle(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): SkillTrayView | null {
  if (battle.phase !== "command" || battle.skillMenu !== true || battle.allyTarget !== undefined) {
    return null;
  }
  const items = skillTrayItems(world, state, battle, critter);
  return {
    items,
    selected: Math.max(0, Math.min(items.length - 1, battle.skillSelected ?? 0)),
  };
}

export function activeSkillViewForBattle(skillSpec: CharacterSkill | null): ActiveSkillView | null {
  if (skillSpec === null) return null;
  return {
    id: skillSpec.id,
    actorId: skillSpec.actorId,
    kind: skillSpec.kind,
    role: skillSpec.role,
    vfxStyle: skillSpec.vfxStyle,
  };
}

export function skillCheckHint(
  check: CheckState,
  skillSpec: OffensiveCharacterSkill,
  hints: World["battle"]["hints"],
): string | null {
  if (check.kind === "ring") return check.tick < 18 ? skillSpec.hint : null;
  if (check.kind === "chain") {
    return check.tick < (check.spec.arrivals[0] ?? 0) ? skillSpec.hint : null;
  }
  if (check.kind === "charge") return check.held === 0 ? skillSpec.hint : null;
  if (check.kind === "spin-snag") {
    return checkHint(check, hints) !== null ? skillSpec.hint : null;
  }
  return checkHint(check, hints);
}

function applySupportSkill(
  world: World,
  state: State,
  afterMp: State,
  closed: Battle,
  critter: Critter,
  skill: SupportCharacterSkill,
  nextRest: Battle["rest"],
): State {
  const finalRest = { ...nextRest };
  if (skill.clearOwnRest === true) {
    for (const key of actorRestKeys(world, skill.actorId)) {
      if (skill.rest === 0 || key !== skill.id) delete finalRest[key];
    }
  }
  const actorLevel = actorLevelInState(world, state, skill.actorId);
  const actorStats = statsForCommand(
    world.levels,
    actorBaseCommandId(world, skill.actorId),
    actorLevel,
  );
  const blessings = activeBlessingEffects(world, state);
  const healAmount = (skill.healEnergy ?? 0) > 0
    ? (skill.healEnergy ?? 0) + Math.max(0, actorStats.magic - 1) + blessings.snackHealBonus
    : 0;
  const healed = healAmount > 0
    ? (() => {
        const vitals = resolveBattlePartyVitals(world, afterMp, closed);
        const patches: Record<string, { life: number }> = {};
        for (const id of battleRosterIds(world, afterMp)) {
          const cur = vitals[id];
          if (cur !== undefined) patches[id] = { life: cur.life + healAmount };
        }
        return applyBattleVitals(world, afterMp, closed, patches);
      })()
    : { state: afterMp, battle: closed };
  const statuses = skill.partyStatus !== undefined
    ? applyBattleStatus(healed.battle.statuses, skill.partyStatus.id, skill.partyStatus.turns)
    : healed.battle.statuses;
  const nextSoften = (skill.burstSoften ?? 0) > 0
    ? (healed.battle.burstSoften ?? 0) + (skill.burstSoften ?? 0)
    : healed.battle.burstSoften;
  const nextSparkle =
    (skill.sparkleGain ?? 0) > 0 && battleParty(world, state.party).length >= 2
      ? Math.min(
          world.battle.together.chargeMax,
          (healed.battle.sparkle ?? 0) + (skill.sparkleGain ?? 0),
        )
      : healed.battle.sparkle;
  const rawCalm = (skill.calmBase ?? 0) > 0
    ? (skill.calmBase ?? 0) + actorStats.magic * (skill.calmMagicScale ?? 0)
    : 0;
  const calmGain = rawCalm > 0
    ? applyCalmSparkleBonus(rawCalm, blessings.calmSparkleBonus)
    : 0;
  const {
    statuses: _oldStatuses,
    burstSoften: _oldSoften,
    sparkle: _oldSparkle,
    ...cleanClosed
  } = healed.battle;
  const baseBattle: Battle = {
    ...moveOnSkill(cleanClosed, skill.lines.cast, "result"),
    command: skill.id,
    answered: false,
    rest: finalRest,
    ...(statuses === undefined ? {} : { statuses }),
    ...(nextSoften !== undefined && nextSoften > 0 ? { burstSoften: nextSoften } : {}),
    ...(nextSparkle !== undefined && nextSparkle > 0 ? { sparkle: nextSparkle } : {}),
  };
  if (calmGain <= 0) return { ...healed.state, battle: baseBattle };
  if (baseBattle.foes !== undefined) {
    const targetIdx = activeTargetIndex(baseBattle, baseBattle.foes);
    const targetFoe = baseBattle.foes[targetIdx];
    if (targetFoe !== undefined && !targetFoe.soothed) {
      const nextCalm = Math.min(foeCalmLimit(world, targetFoe), targetFoe.calm + calmGain);
      return { ...healed.state, battle: updateTargetFoe(baseBattle, { calm: nextCalm }) };
    }
    return { ...healed.state, battle: baseBattle };
  }
  const nextCalm = Math.min(calmLimitFor(critter), baseBattle.calm + calmGain);
  return { ...healed.state, battle: { ...baseBattle, calm: nextCalm } };
}

export function stepSkillMenu(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  gentleTiming: boolean,
): State {
  const items = skillTrayItems(world, state, next, critter);
  const currentSelected = Math.max(0, Math.min(items.length - 1, next.skillSelected ?? 0));
  const cancelEdge = input.cancel && !state.previousInput.cancel;
  if (cancelEdge) return { ...nextBase, battle: closeSkillMenu(next) };
  const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
  const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
  if (up || down) {
    const nextSel = (currentSelected + (down ? 1 : -1) + items.length) % items.length;
    return { ...nextBase, battle: { ...next, skillSelected: nextSel } };
  }
  const tapped = input.choose !== undefined && input.choose >= 0 && input.choose < items.length
    ? input.choose
    : undefined;
  if (tapped === undefined && !confirm) return { ...nextBase, battle: next };
  const picked = items[tapped ?? currentSelected];
  if (picked === undefined || picked.id === "back") {
    return { ...nextBase, battle: closeSkillMenu(next) };
  }
  if (picked.disabled) return { ...nextBase, battle: next };
  const skill = skillById(world, picked.id);
  if (skill === null) return { ...nextBase, battle: closeSkillMenu(next) };
  const closed = closeSkillMenu(next);
  const actorMp = battleMemberVitals(world, state, closed, skill.actorId).magic;
  const spent = skill.mpCost > 0
    ? applyBattleVitals(world, nextBase, closed, {
        [skill.actorId]: { magic: Math.max(0, actorMp - skill.mpCost) },
      })
    : { state: nextBase, battle: closed };
  const nextRest = tickRest(spent.battle.rest);
  if (skill.rest > 0) nextRest[skill.id] = skill.rest;
  if (skill.role === "support") {
    return applySupportSkill(world, state, spent.state, spent.battle, critter, skill, nextRest);
  }
  const spec = widenSkillCheck(world, state, spent.battle, skill.check, gentleTiming);
  return {
    ...spent.state,
    battle: startSkillCheck(
      { ...spent.battle, command: skill.id, answered: false, rest: nextRest },
      spec,
    ),
  };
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
    sparkle: _oldSparkle,
    statuses: _oldStatuses,
    greatStreak: _oldStreak,
    burstSoften: _oldSoften,
    ...cleanEnded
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
        ...cleanEnded,
        ...baseExtras,
        ...(routed.partyStatuses === undefined ? {} : { statuses: routed.partyStatuses }),
      },
      routed.foes,
      targetIdx,
      false,
    );
    return {
      ...nextBase,
      battle: skillBattleMessage(
        { ...synced, answered: resolved.answered, lastGrade: result },
        skill.lines[result],
        "result",
      ),
    };
  }
  const calm = Math.min(calmLimitFor(critter), next.calm + primaryGain);
  return {
    ...nextBase,
    battle: skillBattleMessage(
      {
        ...cleanEnded,
        ...baseExtras,
        ...(statuses === undefined ? {} : { statuses }),
        answered: resolved.answered,
        windUp,
        calm,
        lastGrade: result,
      },
      skill.lines[result],
      "result",
    ),
  };
}
