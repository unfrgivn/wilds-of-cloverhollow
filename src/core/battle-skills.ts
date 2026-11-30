import type { ActionFrame, Battle, Critter, State, World } from "./types";
import { activeTargetIndex, foeCalmLimit, updateTargetFoe } from "./battle-formations";
import { rollAttackGrade } from "./battle-rng";
import { activeBlessingEffects, applyCalmSparkleBonus } from "./blessings";
import { statsForCommand } from "./levels";
import { battleParty } from "./party";
import {
  actorBaseCommandId,
  actorLevelInState,
  actorRestKeys,
  skillById,
  type SupportCharacterSkill,
} from "./skills";
import {
  applyBattleVitals,
  battleMemberVitals,
  resolveBattlePartyVitals,
} from "./battle-vitals";
import {
  calmLimitFor,
  moveOnSkill,
  resolveSkillCheck,
} from "./battle-skills-catalog";
import { skillTrayItems } from "./battle-skills-view";
import { applyBattleStatus } from "./statuses";
import { battleRosterIds } from "./vitals";
import type { CozyWeatherMode } from "./weather";

export {
  answerSkillFeeling,
  calmLimitFor,
  moveOnSkill,
  resolveSkillCheck,
  resolveSkillEncoreSparkle,
  skillBattleMessage,
} from "./battle-skills-catalog";
export {
  activeSkillViewForBattle,
  firstEnabledSkillIndex,
  skillCheckHint,
  skillsCommandSlot,
  skillTrayItems,
  skillTrayViewForBattle,
  usableSkillFeeling,
} from "./battle-skills-view";

function tickRest(rest: Battle["rest"]): Battle["rest"] {
  return Object.fromEntries(
    Object.entries(rest).flatMap(([id, turns]) => (turns > 1 ? [[id, turns - 1]] : [])),
  );
}

function closeSkillMenu(battle: Battle): Battle {
  const { skillMenu: _menu, skillSelected: _selected, ...rest } = battle;
  return rest;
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
          if (cur !== undefined && cur.life > 0) patches[id] = { life: cur.life + healAmount };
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
  weatherMode: CozyWeatherMode = "clear",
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
  const preparedBattle: Battle = {
    ...spent.battle,
    command: skill.id,
    answered: false,
    rest: nextRest,
  };
  const [grade, rolled] = rollAttackGrade(world, spent.state, preparedBattle, gentleTiming);
  return resolveSkillCheck(
    world,
    state,
    rolled,
    preparedBattle,
    { ...preparedBattle, check: null },
    critter,
    skill,
    grade,
    weatherMode,
  );
}
