import type { ActionFrame, Battle, Critter, FeelingId, MemberVitals, State, VitalTarget,
  World } from "./types";
import { badgeModifiers } from "./badges";
import { updateTargetFoe } from "./battle-formations";
import { battleMessage, buildVitalRestorePatches, consumeTreat, moveOn, restTurn, rollTreatSaver,
  snackFeelingGain } from "./battle-items-inventory";
import { applyBattleVitals, battleMemberVitals, breatheMessage, recoverAllMessage,
  recoverAllyMessage, recoverMessage, resolveBattlePartyVitals } from "./battle-vitals";
import { activeBattleActor, allyTargetItems, answerFeeling, battleTurnRoster, calmLimit,
  defaultAllyTargetIndex, totalTreatCount, treatTrayItems } from "./battle-view";
import { activeBlessingEffects } from "./blessings";
import { hasEncoreModifier } from "./encore";
import { actorRestKeys } from "./skills";
import {
  PLAIN_SNACK_STAMINA, battleRosterIds, recoverAllHealAmount, recoverAllMagicCost,
  recoverHealAmountForMember, recoverMagicCost, treatMagicValue, treatStaminaValue,
} from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { findSpecialtyTreat } from "./workbench";

export { addTreat, applyItemTags, battleMessage, consumeTreat, moveOn, purchaseSnack,
  purchaseTreat, restTurn } from "./battle-items-inventory";

const closeTreatMenu = (battle: Battle): Battle => {
  const { treatMenu: _menu, treatSelected: _selected, ...rest } = battle; return rest;
};

const closeAllyTarget = (battle: Battle, reopenTreatMenu: boolean): Battle => {
  const { allyTarget: _target, treatMenu: _menu, treatSelected, ...rest } = battle;
  return !reopenTreatMenu ? rest
    : { ...rest, treatMenu: true, ...(treatSelected === undefined ? {} : { treatSelected }) };
};

const verticalDelta = (input: ActionFrame, prev: ActionFrame): -1 | 0 | 1 =>
  input.move.y > 0.5 && prev.move.y <= 0.5 ? 1
    : input.move.y < -0.5 && prev.move.y >= -0.5 ? -1 : 0;

const chosenIndex = (choose: number | undefined, length: number): number | undefined =>
  choose !== undefined && choose >= 0 && choose < length ? choose : undefined;

export function stepRecoverCommand(
  world: World, state: State, nextBase: State, next: Battle,
): State {
  const actor = activeBattleActor(world, { ...state, battle: next });
  const actorVitals = battleMemberVitals(world, state, next, actor.id);
  if (actorVitals.magic >= recoverMagicCost(world)) {
    if (battleRosterIds(world, state).length >= 2) {
      const selected = defaultAllyTargetIndex(world, state, next, false);
      return { ...nextBase, battle: { ...next, allyTarget: { action: "recover", selected } } };
    }
    return applyRecoverAction(world, state, nextBase, next, "fae");
  }
  const nextRest = restTurn(next.rest);
  for (const key of actorRestKeys(world, actor.id)) delete nextRest[key];
  const applied = applyBattleVitals(world, nextBase, next, {
    [actor.id]: { energy: actorVitals.energy + 2, magic: actorVitals.magic + 1 },
  });
  return { ...applied.state, battle: { ...moveOn(applied.battle, breatheMessage(actor), "result"),
    command: "recover", answered: false, rest: nextRest } };
}

export function applyRecoverAction(
  world: World, state: State, nextBase: State, battle: Battle, target: VitalTarget,
): State {
  const actor = activeBattleActor(world, { ...state, battle });
  const nextRest = restTurn(battle.rest);
  for (const key of actorRestKeys(world, actor.id)) delete nextRest[key];
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const actorMp = vitals[actor.id]?.magic ?? 0;
  const bonus = activeBlessingEffects(world, state).snackHealBonus;
  const singleHeal = recoverHealAmountForMember(world, state, actor.id) + bonus;
  const patches: Record<string, Partial<MemberVitals>> = {};
  let line: string;
  if (target === "all") {
    const healEach = recoverAllHealAmount(singleHeal);
    for (const id of battleRosterIds(world, state)) {
      const cur = vitals[id];
      if (cur !== undefined && cur.life > 0) patches[id] = { life: cur.life + healEach };
    }
    const cost = recoverAllMagicCost(world);
    patches[actor.id] = { ...(patches[actor.id] ?? {}), magic: Math.max(0, actorMp - cost) };
    line = recoverAllMessage(actor);
  } else {
    const targetVitals = vitals[target];
    if (targetVitals !== undefined && targetVitals.life > 0)
      patches[target] = { life: targetVitals.life + singleHeal };
    const cost = recoverMagicCost(world);
    patches[actor.id] = { ...(patches[actor.id] ?? {}), magic: Math.max(0, actorMp - cost) };
    const targetName =
      battleTurnRoster(world, state).find((member) => member.id === target)?.name ?? target;
    line = target === actor.id ? recoverMessage(actor) : recoverAllyMessage(actor, targetName);
  }
  const applied = applyBattleVitals(world, nextBase, battle, patches);
  return { ...applied.state, battle: { ...moveOn(applied.battle, line, "result"),
    command: "recover", answered: false, rest: nextRest } };
}

export function applyPlainSnack(
  world: World, state: State, nextBase: State, battle: Battle, critter: Critter,
  answered: boolean, windUp: Battle["windUp"], feelingId: FeelingId | null = null,
  weatherMode: CozyWeatherMode = "clear", target: VitalTarget = "fae",
): State {
  if (hasEncoreModifier(battle, "pure-heart")) return { ...nextBase, battle };
  const mods = badgeModifiers(world, state);
  const saver = rollTreatSaver(nextBase, mods.treatSaverChance);
  const feelingGain = snackFeelingGain(world, state, battle, answered, feelingId, weatherMode);
  const line = saver.saved ? `${critter.lines.snack} (Treat Saver kept it!)` : critter.lines.snack;
  const message = battleMessage(battle, line, "result");
  const calm = Math.min(calmLimit(critter),
    battle.calm + critter.commands.snack.calm + mods.snackExtraCalm + feelingGain);
  const bonus = activeBlessingEffects(world, state).snackHealBonus;
  const lifeGain = critter.commands.snack.energy + bonus + mods.snackExtraEnergy;
  const patches = buildVitalRestorePatches(world, state, battle, target,
    lifeGain, PLAIN_SNACK_STAMINA, world.battle.commands.snack.magic, false);
  const spent = { ...saver.state, snacks: saver.saved ? state.snacks : state.snacks - 1 };
  const applied = applyBattleVitals(world, spent, message, patches);
  const updated = { ...applied.battle, answered, windUp, rest: restTurn(battle.rest), calm };
  return { ...applied.state,
    battle: battle.foes === undefined ? updated : updateTargetFoe(updated, { calm, windUp }) };
}

export function applySpecialtyTreat(
  world: World, state: State, nextBase: State, battle: Battle, critter: Critter,
  treatId: string, answered: boolean, windUp: Battle["windUp"], target: VitalTarget = "fae",
  feelingId: FeelingId | null = null, weatherMode: CozyWeatherMode = "clear",
): State {
  const treat = findSpecialtyTreat(world, treatId);
  if (treat === undefined) return { ...nextBase, battle };
  const mods = badgeModifiers(world, state);
  const saver = rollTreatSaver(nextBase, mods.treatSaverChance);
  const isFav = treat.favourites.includes(critter.species);
  const feelingGain = snackFeelingGain(world, state, battle, answered, feelingId, weatherMode);
  const calmGain = (isFav ? treat.favouriteCalm : treat.calm) + mods.snackExtraCalm + feelingGain;
  const calm = Math.min(calmLimit(critter), battle.calm + calmGain);
  const baseLine = isFav ? treat.favouriteLine : treat.useLine;
  const line = saver.saved ? `${baseLine} (Treat Saver kept it!)` : baseLine;
  const message = battleMessage(battle, line, "result");
  const bonus = activeBlessingEffects(world, state).snackHealBonus;
  const sparkleGain = treat.sparkleBonus ?? 0;
  const nextSparkle = sparkleGain > 0
    ? Math.min(world.battle.together.chargeMax, (battle.sparkle ?? 0) + sparkleGain)
    : battle.sparkle;
  const afterConsume = saver.saved ? saver.state : consumeTreat(saver.state, treat.id);
  const patches = buildVitalRestorePatches(world, state, battle, target,
    treat.energy + bonus + mods.snackExtraEnergy,
    treatStaminaValue(treat), treatMagicValue(treat), treat.revives === true);
  const applied = applyBattleVitals(world, afterConsume, message, patches);
  const updated: Battle = { ...applied.battle, answered, windUp, rest: restTurn(battle.rest), calm,
    ...(nextSparkle !== undefined ? { sparkle: nextSparkle } : {}) };
  return { ...applied.state,
    battle: battle.foes === undefined ? updated : updateTargetFoe(updated, { calm, windUp }) };
}

export function stepAllyTarget(
  world: World, state: State, nextBase: State, next: Battle, critter: Critter,
  input: ActionFrame, confirm: boolean, weatherMode: CozyWeatherMode = "clear",
): State {
  const allyTarget = next.allyTarget;
  if (allyTarget === undefined) return { ...nextBase, battle: next };
  const items = allyTargetItems(world, state, next, critter);
  const selectedIdx = Math.max(0, items.findIndex((item) => item.selected));
  const action = allyTarget.action;
  const reopenTreatMenu =
    typeof action !== "string" || (action === "snack" && totalTreatCount(state.treats) > 0);
  if (input.cancel && !state.previousInput.cancel)
    return { ...nextBase, battle: closeAllyTarget(next, reopenTreatMenu) };
  const delta = verticalDelta(input, state.previousInput);
  if (delta !== 0) {
    let cursor = selectedIdx;
    for (let stepIdx = 0; stepIdx < items.length; stepIdx += 1) {
      cursor = (cursor + delta + items.length) % items.length;
      if (items[cursor]?.disabled !== true) break;
    }
    return { ...nextBase, battle: { ...next, allyTarget: { ...allyTarget, selected: cursor } } };
  }
  const tapped = chosenIndex(input.choose, items.length);
  if (input.choose !== undefined && tapped === undefined) return { ...nextBase, battle: next };
  if (tapped === undefined && !confirm) return { ...nextBase, battle: next };
  const picked = items[tapped ?? selectedIdx];
  if (picked === undefined || picked.disabled) return { ...nextBase, battle: next };
  if (picked.id === "back") return { ...nextBase, battle: closeAllyTarget(next, reopenTreatMenu) };
  const clean = closeAllyTarget(next, false);
  const target: VitalTarget = picked.id === "all" ? "all" : picked.id;
  if (action === "recover") return applyRecoverAction(world, state, nextBase, clean, target);
  const { answered, windUp, feelingId } = answerFeeling(world, clean, "snack");
  if (action === "snack")
    return applyPlainSnack(world, state, nextBase, clean, critter, answered, windUp, feelingId,
      weatherMode, target);
  return applySpecialtyTreat(world, state, nextBase, clean, critter, action.treatId, answered,
    windUp, target, feelingId, weatherMode);
}

export function stepTreatMenu(
  world: World, state: State, nextBase: State, next: Battle, critter: Critter,
  input: ActionFrame, confirm: boolean, weatherMode: CozyWeatherMode = "clear",
): State {
  if (hasEncoreModifier(next, "pure-heart")) return { ...nextBase, battle: closeTreatMenu(next) };
  const items = treatTrayItems(world, state, critter);
  const currentSelected = Math.max(0, Math.min(items.length - 1, next.treatSelected ?? 0));
  if (input.cancel && !state.previousInput.cancel)
    return { ...nextBase, battle: closeTreatMenu(next) };
  const delta = verticalDelta(input, state.previousInput);
  if (delta !== 0) {
    const nextSel = (currentSelected + delta + items.length) % items.length;
    return { ...nextBase, battle: { ...next, treatSelected: nextSel } };
  }
  const tapped = chosenIndex(input.choose, items.length);
  if (tapped === undefined && !confirm) return { ...nextBase, battle: next };
  const picked = items[tapped ?? currentSelected];
  if (picked === undefined || picked.id === "back")
    return { ...nextBase, battle: closeTreatMenu(next) };
  if (battleRosterIds(world, state).length >= 2) {
    const { treatMenu: _menu, ...withoutMenu } = next;
    const action = picked.id === "snack" ? "snack" : { treatId: picked.id };
    const allowRevive = picked.id !== "snack" && picked.revives === true;
    const selected = defaultAllyTargetIndex(world, state, next, allowRevive);
    return { ...nextBase, battle: { ...withoutMenu, treatSelected: tapped ?? currentSelected,
      allyTarget: { action, selected } } };
  }
  const { answered, windUp, feelingId } = answerFeeling(world, next, "snack");
  const closed = closeTreatMenu(next);
  if (picked.id === "snack")
    return applyPlainSnack(world, state, nextBase, closed, critter, answered, windUp, feelingId,
      weatherMode, "fae");
  return applySpecialtyTreat(world, state, nextBase, closed, critter, picked.id, answered, windUp,
    "fae", feelingId, weatherMode);
}
