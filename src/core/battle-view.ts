import type {
  Battle, BattleFoeView, BattleView, CheckSpec, Critter, FeelingId, Grade, State, World,
} from "./types";
import { badgeModifiers, equippedBadgeIds, type BadgeModifiers } from "./badges";
import {
  activeBattleActor, battleCommands, battleMessage, calmLimit, critterSideCommand,
  fluteAssistView, inTalkMode, lassoAssistView, treatTrayItems,
} from "./battle-commands";
import {
  activeTargetIndex, applyMultiFoeStatuses, applySkillToFoes, battleFoes,
  resolveDualComboCheck, syncBattleTarget,
} from "./battle-formations";
import {
  activeSkillViewForBattle, resolveSkillCheck, skillCheckHint, skillTrayViewForBattle,
} from "./battle-skills";
import {
  allyTargetItems, applyBattleVitals, battleMemberVitals, battlePartyVitalsView,
  defaultAllyTargetIndex,
} from "./battle-vitals";
import {
  activeBlessingEffects, applyBlessingCheckSpec, applyCalmSparkleBonus,
} from "./blessings";
import { bossPhase2View, resolveEnemyIntent } from "./boss-ai";
import { checkHint, viewCheck } from "./checks";
import { dualComboById, isDualComboCommand } from "./combos";
import { applyEncoreCheckSpec, encoreFeelingBonus } from "./encore";
import { answers, bubbleAnswered } from "./feelings";
import { calmExperience, levelForXp, statsForCommand } from "./levels";
import { battleParty } from "./party";
import { nextRandom } from "./random";
import { isSkillCommand, skillById } from "./skills";
import {
  DISTRACTED_WINDOW_BONUS, TANGLED_DEFENSE_WINDOW_BONUS, activeBattleStatuses,
  applyBattleStatus, hasBattleStatus, removeBattleStatus, widenCheckSpec, type BattleStatuses,
} from "./statuses";
import { currentMagic, maxLife, maxMagic } from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";
import { fluteTierBonuses } from "./workbench";

export {
  activeBattleActor, addTreat, battleCommands, battleMessage, battleTurnRoster, breatheMessage,
  calmLimit, consumeTreat, critterSideCommand, fluteAssistFriends, fluteAssistKind,
  fluteAssistView, inTalkMode, lassoAssistView, nextCommand, purchaseTreat, recoverMessage,
  restTurn, revealCharacters, taggedGrade, talkContent, talkLine, totalTreatCount, treatTrayItems,
  type FluteAssistFriends, type TextSpeed,
} from "./battle-commands";
export { allyTargetItems, defaultAllyTargetIndex };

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
      world,
      withWindUp,
      targetIdx,
      next.command ?? "soothe",
      primaryGain,
      result,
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
    world.levels,
    critter.id,
    critter.windUp !== null,
    critter.id === "hooded-kid",
  );
}

export function nextSparkle(
  world: World,
  state: State,
  battle: Battle,
  result: Grade,
  fromTogether: boolean,
): number | undefined {
  const current = battle.sparkle ?? 0;
  if (result !== "great" || fromTogether || battleParty(world, state.party).length < 2)
    return current > 0 ? current : undefined;
  const charged = Math.min(world.battle.together.chargeMax, current + 1);
  return charged > 0 ? charged : undefined;
}

export function widenBattleCheck(
  world: World,
  state: State,
  battle: Battle,
  baseSpec: CheckSpec,
  gentleTiming: boolean,
  onDefense: boolean,
): CheckSpec {
  const encoreSpec = applyEncoreCheckSpec(baseSpec, battle.encore?.modifiers ?? [], gentleTiming);
  const blessed = applyBlessingCheckSpec(encoreSpec, activeBlessingEffects(world, state));
  const mods = badgeModifiers(world, state);
  const distracted = hasBattleStatus(battle.statuses, "distracted")
    ? DISTRACTED_WINDOW_BONUS
    : 0;
  const tangled = onDefense && hasBattleStatus(battle.statuses, "tangled")
    ? TANGLED_DEFENSE_WINDOW_BONUS
    : 0;
  const echoBonus = baseSpec.kind === "echo" ? fluteTierBonuses(state).echoTimingBonus : 0;
  const greatBonus = mods.greatWindowBonus + distracted + tangled + echoBonus;
  const goodBonus = mods.goodWindowBonus + distracted + tangled + echoBonus;
  return greatBonus > 0 || goodBonus > 0
    ? widenCheckSpec(blessed, greatBonus, goodBonus)
    : blessed;
}

export function resolveEncoreSparkle(
  world: World,
  state: State,
  battle: Battle,
  result: Grade,
  encoreRibbon: boolean,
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
  commandId: string | null,
  result: Grade,
  answered: boolean,
  mods: BadgeModifiers,
  initial: BattleStatuses | undefined,
  state: State,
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
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
  baseDamage: number,
  result: Grade,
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
    world,
    state,
    battle,
    result,
    mods.encoreRibbon,
  );
  return { damage, calm, statuses, sparkle, greatStreak, softened, message };
}

export function togetherCalm(world: World, state: State, result: Grade): number {
  let teamPower = statsForCommand(
    world.levels,
    "soothe",
    levelForXp(world.levels, state.xp),
  ).power;
  for (const member of battleParty(world, state.party)) {
    const commandId = world.party[member.id]?.command?.id;
    if (commandId === undefined) continue;
    teamPower += statsForCommand(
      world.levels,
      commandId,
      levelForXp(world.levels, member.xp),
    ).power;
  }
  if (result === "great") return teamPower + encoreFeelingBonus(world, state.battle);
  if (result === "good") return Math.round(teamPower * 0.75);
  return Math.round(teamPower * 0.5);
}

export function answerFeeling(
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

export function battleView(world: World, state: State): BattleView | null {
  const battle = state.battle;
  if (battle === null) return null;
  const critter = world.critters[battle.critterId];
  if (critter === undefined) return null;
  const check = battle.check;
  const skillSpec = isSkillCommand(battle.command) ? skillById(world, battle.command) : null;
  // The friend acting in a Fae-side check (null for Soothe, Together!, and bursts).
  const acting =
    check?.side === "critter"
      ? skillSpec !== null
        ? battleParty(world, state.party).findIndex((member) => member.id === skillSpec.actorId)
        : battleParty(world, state.party).findIndex(
            (member) => world.party[member.id]?.command?.id === battle.command,
          )
      : -1;
  const actor = acting >= 0 ? acting : null;
  const checkView = check === null ? null : viewCheck(check, actor);
  const comboSpec = isDualComboCommand(battle.command) ? dualComboById(battle.command) : null;
  const hint = check === null
    ? null
    : battle.command === "together" && check.kind === "chain"
      ? (check.tick < (check.spec.arrivals[0] ?? 0) ? world.battle.together.hint : null)
      : comboSpec !== null && check.kind === "chain"
        ? (check.tick < (check.spec.arrivals[0] ?? 0) ? comboSpec.hint : null)
        : comboSpec !== null && check.kind === "ring"
          ? (check.tick < 18 ? comboSpec.hint : null)
          : skillSpec !== null && skillSpec.role === "offense"
            ? skillCheckHint(check, skillSpec, world.battle.hints)
            : checkHint(check, world.battle.hints);
  // The bubble shows in the menu, and over the result (with its heart, if
  // the choice answered it); never over a check, which needs the room. A
  // wind-up's bubbles take its place.
  const [now = null, coming = null, after = null] = battle.feelings;
  const shown = battle.phase === "command" || battle.phase === "result";
  const going = battle.windUp;
  const windUp = going !== null && shown
    ? {
        bubbles: going.feelings.map((id, index) => ({
          id,
          label: world.battle.feelings[id].label,
          popped: going.popped[index] === true,
        })),
      }
    : null;
  const feelings = going === null && battle.feelings.length > 0 && shown
    ? {
        now: now === null ? null : { id: now, label: world.battle.feelings[now].label },
        next: coming,
        later: battle.lanternPeek ? after : null,
        answered: battle.answered,
      }
    : null;
  const talkActive = inTalkMode(battle, critter);
  const sparkleCount = battle.sparkle ?? 0;
  const sparkleMax = world.battle.together.chargeMax;
  const sparkle = battleParty(world, state.party).length < 2 || talkActive
    ? null
    : {
        count: sparkleCount,
        max: sparkleMax,
        ready: sparkleCount >= sparkleMax && battle.phase === "command",
      };
  const trayItems =
    battle.phase === "command" && battle.treatMenu === true && battle.allyTarget === undefined
      ? treatTrayItems(world, state, critter)
      : null;
  const treatTray = trayItems === null
    ? null
    : {
        items: trayItems,
        selected: Math.max(0, Math.min(trayItems.length - 1, battle.treatSelected ?? 0)),
      };
  const skillTray = skillTrayViewForBattle(world, state, battle, critter);
  const activeSkill = activeSkillViewForBattle(skillSpec);
  const allyTargetTray = battle.phase === "command" && battle.allyTarget !== undefined
    ? allyTargetItems(world, state, battle, critter) : null;
  const turnActor = activeBattleActor(world, state);
  const partyVitals = battlePartyVitalsView(world, state, battle, turnActor.id);
  const activeVitals = partyVitals.find((entry) => entry.id === turnActor.id) ?? partyVitals[0];
  const foes = battleFoes(world, battle);
  const targetIndex = activeTargetIndex(battle, foes);
  const foeViews: BattleFoeView[] = foes.map((foe, index) => {
    const entry = world.critters[foe.critterId] ?? critter;
    const foeNow = foe.feelings[0] ?? null;
    const foeFeeling = foe.windUp === null && foeNow !== null && shown
      ? { id: foeNow, label: world.battle.feelings[foeNow].label } : null;
    const foeWindUp = foe.windUp !== null && shown
      ? {
          bubbles: foe.windUp.feelings.map((id, bubbleIndex) => ({
            id, label: world.battle.feelings[id].label,
            popped: foe.windUp?.popped[bubbleIndex] === true,
          })),
        }
      : null;
    return {
      index, critterId: entry.id, name: entry.name, calm: foe.calm, calmMax: foe.calmMax,
      soothed: foe.soothed, targeted: index === targetIndex, battleHeight: entry.battleHeight,
      auraCentre: entry.auraCentre, bodyCentre: entry.bodyCentre, feeling: foeFeeling,
      windUp: foeWindUp, intent: resolveEnemyIntent(world, battle, entry, foe, index, foes.length),
    };
  });
  const intent = foeViews[targetIndex]?.intent ?? null;
  const phase2TalkActive = battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (talkActive && battle.phase !== "burst" && battle.phase !== "check" &&
      battle.phase !== "burstResult");
  const bossPhase2 = bossPhase2View(battle, critter, phase2TalkActive);
  return {
    critterId: critter.id, critterName: critter.name, battleHeight: critter.battleHeight,
    auraCentre: critter.auraCentre, bodyCentre: critter.bodyCentre, phase: battle.phase,
    activeActor: { id: turnActor.id, name: turnActor.name }, message: battle.message,
    revealed: battle.revealed, commands: battleCommands(world, state), selected: battle.selected,
    energy: activeVitals?.life ?? battle.energy,
    energyMax: activeVitals?.lifeMax ?? maxLife(world, state),
    magic: activeVitals?.magic ?? currentMagic(world, state),
    magicMax: activeVitals?.magicMax ?? maxMagic(world, state),
    calm: battle.calm, calmMax: critter.calmMax, check: checkView, hint, feelings, windUp,
    puff: going === null ? 0 : going.feelings.length - going.left + 1,
    lastGrade: battle.lastGrade, rewardSticker: battle.rewardSticker, talk: battle.talk ?? null,
    sparkle, fluteAssist: fluteAssistView(world, state, battle, critter),
    burstSoften: battle.burstSoften ?? 0,
    lassoAssist: lassoAssistView(world, state, battle, critter),
    lassoSteady: battle.lassoSteady === true, treatTray, skillTray, activeSkill, partyVitals,
    allyTargetTray,
    ...(battle.encore === undefined
      ? {} : { encore: { bossId: battle.encore.bossId, modifiers: battle.encore.modifiers } }),
    foes: foeViews, targetIndex, formationId: battle.formationId ?? null, intent, bossPhase2,
    firstStrike: battle.firstStrike ?? null, ambush: battle.ambush ?? null,
    statuses: activeBattleStatuses(battle.statuses),
    activeBadges: equippedBadgeIds(world, state),
  };
}
