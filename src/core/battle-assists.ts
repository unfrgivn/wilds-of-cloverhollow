import type {
  ActionFrame, Battle, Critter, FeelingId, MemberVitals, State, VitalTarget, World,
} from "./types";
import { badgeModifiers, grantBadge, purchaseBadge } from "./badges";
import {
  activeTargetIndex,
  allFoesSoothed,
  applyFluteChorusToFoes,
  syncBattleTarget,
  updateTargetFoe,
} from "./battle-formations";
import {
  applyBattleVitals,
  battleMemberVitals,
  breatheMessage,
  recoverAllMessage,
  recoverAllyMessage,
  recoverMessage,
  resolveBattlePartyVitals,
} from "./battle-vitals";
import {
  activeBattleActor,
  allyTargetItems,
  answerFeeling,
  battleTurnRoster,
  calmLimit,
  defaultAllyTargetIndex,
  fluteAssistFriends,
  revealCharacters,
  taggedGrade,
  talkContent,
  talkLine,
  totalTreatCount,
  treatTrayItems,
  type TextSpeed,
} from "./battle-view";
import { activeBlessingEffects } from "./blessings";
import { applyEconomyItemTag } from "./decor";
import { encoreFeelingBonus, hasEncoreModifier, withEncoreTalkInk } from "./encore";
import { runInk } from "./ink";
import { battleParty } from "./party";
import { nextRandom } from "./random";
import { inkFacts } from "./roam";
import { addSeed, isSeedId, purchaseSeed } from "./garden";
import { actorRestKeys } from "./skills";
import { applyBattleStatus, hasBattleStatus } from "./statuses";
import {
  PLAIN_SNACK_STAMINA,
  battleRosterIds,
  recoverAllHealAmount,
  recoverAllMagicCost,
  recoverHealAmountForMember,
  recoverMagicCost,
  restoreFullVitals,
  shareAllAmount,
  treatMagicValue,
  treatStaminaValue,
} from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";
import { findSpecialtyTreat, fluteTierBonuses, lassoTierBonuses } from "./workbench";

export function addTreat(state: State, id: string, delta = 1): State {
  if (delta <= 0) return state;
  const current = state.treats?.[id] ?? 0;
  const nextCount = Math.min(99, current + delta);
  return { ...state, treats: { ...(state.treats ?? {}), [id]: nextCount } };
}

export function consumeTreat(state: State, id: string): State {
  const current = state.treats?.[id] ?? 0;
  if (current <= 0) return state;
  const remaining: Record<string, number> = {};
  for (const [key, count] of Object.entries(state.treats ?? {})) {
    const updated = key === id ? count - 1 : count;
    if (updated > 0) remaining[key] = updated;
  }
  if (Object.keys(remaining).length === 0) {
    const { treats: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, treats: remaining };
}

export function purchaseTreat(state: State, id: string, price: number): State {
  if (price < 0 || state.coins < price) return state;
  return addTreat({ ...state, coins: state.coins - price }, id, 1);
}

// One snack for `price` coins, if Fae can pay (spec 7, a `buy:` line).
export function purchaseSnack(state: State, price: number): State {
  return price < 0 || state.coins < price
    ? state
    : { ...state, coins: state.coins - price, snacks: state.snacks + 1 };
}

// A line's item tags act as it's shown (spec 7): `buy: snack <price>`,
// `buy-treat:`, `buy-badge:`, `buy-basket:`, `trade-fish:`, `buy-tickets:`,
// `gift:` (snack, coins, treat, badge), `feed: snack`, and `trade: <prize>`.
export function applyItemTags(world: World, state: State, tags: string[]): State {
  let next = state;
  for (const raw of tags) {
    const tag = raw.trim();
    const price = /^buy:\s*snack\s+(\d+)$/.exec(tag)?.[1];
    if (price !== undefined) next = purchaseSnack(next, Number(price));
    const treat = /^buy-treat:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (treat?.[1] !== undefined && treat[2] !== undefined)
      next = purchaseTreat(next, treat[1], Number(treat[2]));
    const seedBuy = /^buy-seed:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (seedBuy?.[1] !== undefined && seedBuy[2] !== undefined && isSeedId(seedBuy[1]))
      next = purchaseSeed(world.garden, next, seedBuy[1], Number(seedBuy[2]));
    const buyBadge = /^buy-badge:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (buyBadge?.[1] !== undefined && buyBadge[2] !== undefined) {
      const id = buyBadge[1];
      const cost = Number(buyBadge[2]);
      const spec = world.badges.badges.find((item) => item.id === id);
      if (spec?.unlock.kind === "shop" && spec.unlock.price === cost) {
        next = purchaseBadge(world, next, id);
      }
    }
    next = applyEconomyItemTag(world, next, tag);
    const gift = /^gift:\s*(snack|coins)\s+(\d+)$/.exec(tag);
    if (gift?.[1] === "snack") next = { ...next, snacks: next.snacks + Number(gift[2]) };
    if (gift?.[1] === "coins") next = { ...next, coins: next.coins + Number(gift[2]) };
    const giftTreat = /^gift:\s*treat\s+([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (giftTreat?.[1] !== undefined && giftTreat[2] !== undefined)
      next = addTreat(next, giftTreat[1], Number(giftTreat[2]));
    const giftSeed = /^gift:\s*seed\s+([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (giftSeed?.[1] !== undefined && giftSeed[2] !== undefined && isSeedId(giftSeed[1]))
      next = addSeed(next, giftSeed[1], Number(giftSeed[2]));
    const giftBadge = /^gift:\s*badge\s+([a-z][a-z0-9-]*)$/.exec(tag);
    if (giftBadge?.[1] !== undefined) next = grantBadge(world, next, giftBadge[1]);
    const fed = /^feed:\s*snack\s+(\d+)$/.exec(tag)?.[1];
    if (fed !== undefined) next = { ...next, snacks: Math.max(0, next.snacks - Number(fed)) };
    if (/^heal:\s*full$/.test(tag)) next = restoreFullVitals(next);
    const trade = /^trade:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    const prize = trade?.[1];
    const tickets = Number(trade?.[2]);
    if (prize !== undefined && next.tickets >= tickets && !next.prizes.includes(prize))
      next = { ...next, tickets: next.tickets - tickets, prizes: [...next.prizes, prize] };
  }
  return next;
}

export function battleMessage(
  battle: Battle,
  text: string,
  phase: Battle["phase"],
): Battle {
  return { ...battle, phase, message: text, revealed: 0, phaseTicks: 0 };
}

export function moveOn(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...battleMessage(battle, text, phase), check: null, lastGrade: null };
}

export function restTurn(rest: Battle["rest"]): Battle["rest"] {
  return Object.fromEntries(
    Object.entries(rest).flatMap(([id, turns]) => (turns > 1 ? [[id, turns - 1]] : [])),
  );
}

function closeTreatMenu(battle: Battle): Battle {
  const { treatMenu: _menu, treatSelected: _selected, ...rest } = battle;
  return rest;
}

function closeAllyTarget(battle: Battle, reopenTreatMenu: boolean): Battle {
  const { allyTarget: _target, treatMenu: _menu, treatSelected, ...rest } = battle;
  if (reopenTreatMenu) {
    return {
      ...rest,
      treatMenu: true,
      ...(treatSelected === undefined ? {} : { treatSelected }),
    };
  }
  return rest;
}

function buildVitalRestorePatches(
  world: World,
  state: State,
  battle: Battle,
  target: VitalTarget,
  lifeGain: number,
  energyGain: number,
  magicGain: number,
): Record<string, Partial<MemberVitals>> {
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const targets = target === "all" ? battleRosterIds(world, state) : [target];
  const dLife = target === "all" ? shareAllAmount(lifeGain) : lifeGain;
  const dEnergy = target === "all" ? shareAllAmount(energyGain) : energyGain;
  const dMagic = target === "all" ? shareAllAmount(magicGain) : magicGain;
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = vitals[id];
    if (cur === undefined) continue;
    patches[id] = {
      life: cur.life + dLife,
      energy: cur.energy + dEnergy,
      magic: cur.magic + dMagic,
    };
  }
  return patches;
}

export function stepRecoverCommand(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
): State {
  const actor = activeBattleActor(world, { ...state, battle: next });
  const actorVitals = battleMemberVitals(world, state, next, actor.id);
  const cost = recoverMagicCost(world);
  if (actorVitals.magic >= cost) {
    if (battleRosterIds(world, state).length >= 2) {
      return {
        ...nextBase,
        battle: {
          ...next,
          allyTarget: {
            action: "recover",
            selected: defaultAllyTargetIndex(world, state, next),
          },
        },
      };
    }
    return applyRecoverAction(world, state, nextBase, next, "fae");
  }
  const nextRest = restTurn(next.rest);
  for (const key of actorRestKeys(world, actor.id)) delete nextRest[key];
  const applied = applyBattleVitals(world, nextBase, next, {
    [actor.id]: {
      energy: actorVitals.energy + 2,
      magic: actorVitals.magic + 1,
    },
  });
  return {
    ...applied.state,
    battle: {
      ...moveOn(applied.battle, breatheMessage(actor), "result"),
      command: "recover",
      answered: false,
      rest: nextRest,
    },
  };
}

export function applyRecoverAction(
  world: World,
  state: State,
  nextBase: State,
  battle: Battle,
  target: VitalTarget,
): State {
  const actor = activeBattleActor(world, { ...state, battle });
  const nextRest = restTurn(battle.rest);
  for (const key of actorRestKeys(world, actor.id)) delete nextRest[key];
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const actorMp = vitals[actor.id]?.magic ?? 0;
  const healBonus = activeBlessingEffects(world, state).snackHealBonus;
  const singleHeal = recoverHealAmountForMember(world, state, actor.id) + healBonus;
  const patches: Record<string, Partial<MemberVitals>> = {};
  let line: string;
  if (target === "all") {
    const cost = recoverAllMagicCost(world);
    const healEach = recoverAllHealAmount(singleHeal);
    for (const id of battleRosterIds(world, state)) {
      const cur = vitals[id];
      if (cur !== undefined) patches[id] = { life: cur.life + healEach };
    }
    patches[actor.id] = {
      ...(patches[actor.id] ?? {}),
      magic: Math.max(0, actorMp - cost),
    };
    line = recoverAllMessage(actor);
  } else {
    const cost = recoverMagicCost(world);
    const targetVitals = vitals[target];
    if (targetVitals !== undefined) {
      patches[target] = { life: targetVitals.life + singleHeal };
    }
    patches[actor.id] = {
      ...(patches[actor.id] ?? {}),
      magic: Math.max(0, actorMp - cost),
    };
    const targetName =
      battleTurnRoster(world, state).find((member) => member.id === target)?.name ?? target;
    line = target === actor.id ? recoverMessage(actor) : recoverAllyMessage(actor, targetName);
  }
  const applied = applyBattleVitals(world, nextBase, battle, patches);
  return {
    ...applied.state,
    battle: {
      ...moveOn(applied.battle, line, "result"),
      command: "recover",
      answered: false,
      rest: nextRest,
    },
  };
}

export function applyPlainSnack(
  world: World,
  state: State,
  nextBase: State,
  battle: Battle,
  critter: Critter,
  answered: boolean,
  windUp: Battle["windUp"],
  feelingId: FeelingId | null = null,
  weatherMode: CozyWeatherMode = "clear",
  target: VitalTarget = "fae",
): State {
  if (hasEncoreModifier(battle, "pure-heart")) return { ...nextBase, battle };
  const mods = badgeModifiers(world, state);
  let afterState = nextBase;
  let savedSnack = false;
  if (mods.treatSaverChance > 0) {
    const [roll, rolled] = nextRandom(afterState);
    afterState = rolled;
    if (roll < mods.treatSaverChance) savedSnack = true;
  }
  const baseFeeling = encoreFeelingBonus(world, battle);
  const weatherBonus = answered
    ? battleWeatherResonance(state.area, state.tick, weatherMode, feelingId).feelingBonus
    : 0;
  const feelingGain = answered
    ? (hasBattleStatus(battle.statuses, "giddy") ? baseFeeling * 2 : baseFeeling) + weatherBonus
    : 0;
  const line = savedSnack
    ? `${critter.lines.snack} (Treat Saver kept it!)`
    : critter.lines.snack;
  const message = battleMessage(battle, line, "result");
  const calm = Math.min(
    calmLimit(critter),
    battle.calm + critter.commands.snack.calm + mods.snackExtraCalm + feelingGain,
  );
  const healBonus = activeBlessingEffects(world, state).snackHealBonus;
  const lifeGain = critter.commands.snack.energy + healBonus + mods.snackExtraEnergy;
  const patches = buildVitalRestorePatches(
    world,
    state,
    battle,
    target,
    lifeGain,
    PLAIN_SNACK_STAMINA,
    world.battle.commands.snack.magic,
  );
  const spent = { ...afterState, snacks: savedSnack ? state.snacks : state.snacks - 1 };
  const applied = applyBattleVitals(world, spent, message, patches);
  const updated: Battle = {
    ...applied.battle,
    answered,
    windUp,
    rest: restTurn(battle.rest),
    calm,
  };
  return {
    ...applied.state,
    battle: battle.foes === undefined ? updated : updateTargetFoe(updated, { calm, windUp }),
  };
}

export function applySpecialtyTreat(
  world: World,
  state: State,
  nextBase: State,
  battle: Battle,
  critter: Critter,
  treatId: string,
  answered: boolean,
  windUp: Battle["windUp"],
  target: VitalTarget = "fae",
  feelingId: FeelingId | null = null,
  weatherMode: CozyWeatherMode = "clear",
): State {
  const treat = findSpecialtyTreat(world, treatId);
  if (treat === undefined) return { ...nextBase, battle };
  const mods = badgeModifiers(world, state);
  let afterState = nextBase;
  let savedTreat = false;
  if (mods.treatSaverChance > 0) {
    const [roll, rolled] = nextRandom(afterState);
    afterState = rolled;
    if (roll < mods.treatSaverChance) savedTreat = true;
  }
  const isFav = treat.favourites.includes(critter.species);
  const baseFeeling = encoreFeelingBonus(world, battle);
  const weatherBonus = answered
    ? battleWeatherResonance(state.area, state.tick, weatherMode, feelingId).feelingBonus
    : 0;
  const feelingGain = answered
    ? (hasBattleStatus(battle.statuses, "giddy") ? baseFeeling * 2 : baseFeeling) + weatherBonus
    : 0;
  const calmGain = (isFav ? treat.favouriteCalm : treat.calm) + mods.snackExtraCalm + feelingGain;
  const calm = Math.min(calmLimit(critter), battle.calm + calmGain);
  const baseLine = isFav ? treat.favouriteLine : treat.useLine;
  const line = savedTreat ? `${baseLine} (Treat Saver kept it!)` : baseLine;
  const message = battleMessage(battle, line, "result");
  const healBonus = activeBlessingEffects(world, state).snackHealBonus;
  const sparkleGain = treat.sparkleBonus ?? 0;
  const nextSparkle = sparkleGain > 0
    ? Math.min(world.battle.together.chargeMax, (battle.sparkle ?? 0) + sparkleGain)
    : battle.sparkle;
  const afterConsume = savedTreat ? afterState : consumeTreat(afterState, treat.id);
  const patches = buildVitalRestorePatches(
    world,
    state,
    battle,
    target,
    treat.energy + healBonus + mods.snackExtraEnergy,
    treatStaminaValue(treat),
    treatMagicValue(treat),
  );
  const applied = applyBattleVitals(world, afterConsume, message, patches);
  const updated: Battle = {
    ...applied.battle,
    answered,
    windUp,
    rest: restTurn(battle.rest),
    calm,
    ...(nextSparkle !== undefined ? { sparkle: nextSparkle } : {}),
  };
  return {
    ...applied.state,
    battle: battle.foes === undefined ? updated : updateTargetFoe(updated, { calm, windUp }),
  };
}

export function stepAllyTarget(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  weatherMode: CozyWeatherMode = "clear",
): State {
  const allyTarget = next.allyTarget;
  if (allyTarget === undefined) return { ...nextBase, battle: next };
  const items = allyTargetItems(world, state, next, critter);
  const selectedIdx = Math.max(0, items.findIndex((item) => item.selected));
  const action = allyTarget.action;
  const reopenTreatMenu =
    typeof action !== "string" || (action === "snack" && totalTreatCount(state.treats) > 0);
  const cancelEdge = input.cancel && !state.previousInput.cancel;
  if (cancelEdge) return { ...nextBase, battle: closeAllyTarget(next, reopenTreatMenu) };
  const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
  const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
  if (up || down) {
    const delta = down ? 1 : -1;
    let cursor = selectedIdx;
    for (let stepIdx = 0; stepIdx < items.length; stepIdx += 1) {
      cursor = (cursor + delta + items.length) % items.length;
      if (items[cursor]?.disabled !== true) break;
    }
    return {
      ...nextBase,
      battle: { ...next, allyTarget: { ...allyTarget, selected: cursor } },
    };
  }
  const tapped = input.choose !== undefined && input.choose >= 0 && input.choose < items.length
    ? input.choose
    : undefined;
  if (input.choose !== undefined && tapped === undefined) return { ...nextBase, battle: next };
  if (tapped === undefined && !confirm) return { ...nextBase, battle: next };
  const picked = items[tapped ?? selectedIdx];
  if (picked === undefined || picked.disabled) return { ...nextBase, battle: next };
  if (picked.id === "back") {
    return { ...nextBase, battle: closeAllyTarget(next, reopenTreatMenu) };
  }
  const clean = closeAllyTarget(next, false);
  const target: VitalTarget = picked.id === "all" ? "all" : picked.id;
  if (action === "recover") {
    return applyRecoverAction(world, state, nextBase, clean, target);
  }
  const { answered, windUp, feelingId } = answerFeeling(world, clean, "snack");
  if (action === "snack") {
    return applyPlainSnack(
      world, state, nextBase, clean, critter, answered, windUp, feelingId, weatherMode, target,
    );
  }
  return applySpecialtyTreat(
    world, state, nextBase, clean, critter, action.treatId, answered, windUp, target,
    feelingId, weatherMode,
  );
}

export function stepTreatMenu(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  weatherMode: CozyWeatherMode = "clear",
): State {
  if (hasEncoreModifier(next, "pure-heart")) {
    return { ...nextBase, battle: closeTreatMenu(next) };
  }
  const items = treatTrayItems(world, state, critter);
  const currentSelected = Math.max(0, Math.min(items.length - 1, next.treatSelected ?? 0));
  const cancelEdge = input.cancel && !state.previousInput.cancel;
  if (cancelEdge) return { ...nextBase, battle: closeTreatMenu(next) };
  const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
  const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
  if (up || down) {
    const nextSel = (currentSelected + (down ? 1 : -1) + items.length) % items.length;
    return { ...nextBase, battle: { ...next, treatSelected: nextSel } };
  }
  const tapped = input.choose !== undefined && input.choose >= 0 &&
    input.choose < items.length ? input.choose : undefined;
  if (tapped === undefined && !confirm) return { ...nextBase, battle: next };
  const picked = items[tapped ?? currentSelected];
  if (picked === undefined || picked.id === "back")
    return { ...nextBase, battle: closeTreatMenu(next) };
  if (battleRosterIds(world, state).length >= 2) {
    const { treatMenu: _menu, ...withoutMenu } = next;
    return {
      ...nextBase,
      battle: {
        ...withoutMenu,
        treatSelected: tapped ?? currentSelected,
        allyTarget: {
          action: picked.id === "snack" ? "snack" : { treatId: picked.id },
          selected: defaultAllyTargetIndex(world, state, next),
        },
      },
    };
  }
  const { answered, windUp, feelingId } = answerFeeling(world, next, "snack");
  const closed = closeTreatMenu(next);
  if (picked.id === "snack") {
    return applyPlainSnack(
      world, state, nextBase, closed, critter, answered, windUp, feelingId, weatherMode, "fae",
    );
  }
  return applySpecialtyTreat(
    world, state, nextBase, closed, critter, picked.id, answered, windUp, "fae",
    feelingId, weatherMode,
  );
}

export function stepFluteAssist(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
): State | null {
  const friends = fluteAssistFriends(world, state);
  if (friends === null) return null;
  const { kind, hasPup, hasSquirrel, hasBunny } = friends;
  const assist = world.battle.fluteAssist;
  const fluteBonus = fluteTierBonuses(state);
  const harmonyCalm = activeBlessingEffects(world, state).fluteAssistCalmBonus;
  const calmGain =
    (hasPup ? assist.pupCalm : 0) +
    (hasBunny ? assist.bunnyCalm : 0) +
    harmonyCalm +
    fluteBonus.battleCalmBonus;
  const energyGain =
    (hasSquirrel ? assist.squirrelEnergy : 0) + fluteBonus.battleEnergyBonus;
  const softenGain = hasSquirrel ? assist.squirrelSoften : 0;
  const hasPartyTogether = battleParty(world, state.party).length >= 2;
  const togetherGain = hasPartyTogether
    ? (hasBunny ? assist.bunnyTogether : 0) + fluteBonus.battleSparkleBonus
    : 0;
  const healed = energyGain > 0
    ? (() => {
        const vitals = resolveBattlePartyVitals(world, state, next);
        const patches: Record<string, Partial<MemberVitals>> = {};
        for (const id of battleRosterIds(world, state)) {
          const cur = vitals[id];
          if (cur !== undefined) patches[id] = { life: cur.life + energyGain };
        }
        return applyBattleVitals(world, nextBase, next, patches);
      })()
    : { state: nextBase, battle: next };
  const nextSparkleCount = togetherGain > 0
    ? Math.min(world.battle.together.chargeMax, (next.sparkle ?? 0) + togetherGain)
    : next.sparkle;
  const nextUses = (next.fluteUses ?? 0) + 1;
  const exhausted = nextUses >= fluteBonus.maxBattleUses;
  const fluteFlags = exhausted
    ? { fluteUsed: true, ...(fluteBonus.maxBattleUses > 1 ? { fluteUses: nextUses } : {}) }
    : { fluteUses: nextUses };
  if (healed.battle.foes !== undefined) {
    const chorusFoes = applyFluteChorusToFoes(world, healed.battle.foes, calmGain);
    const synced = syncBattleTarget(
      healed.battle,
      chorusFoes,
      activeTargetIndex(healed.battle, chorusFoes),
    );
    const updated: Battle = {
      ...synced,
      ...fluteFlags,
      ...(softenGain > 0 ? { burstSoften: (next.burstSoften ?? 0) + softenGain } : {}),
      ...(nextSparkleCount !== undefined ? { sparkle: nextSparkleCount } : {}),
    };
    if (allFoesSoothed(chorusFoes)) {
      return {
        ...healed.state,
        battle: { ...moveOn(updated, critter.lines.soothed, "soothed"), windUp: null },
      };
    }
    return { ...healed.state, battle: battleMessage(updated, assist.lines[kind], "command") };
  }
  const nextCalm = Math.min(calmLimit(critter), next.calm + calmGain);
  const updated: Battle = {
    ...healed.battle,
    calm: nextCalm,
    ...fluteFlags,
    ...(softenGain > 0 ? { burstSoften: (next.burstSoften ?? 0) + softenGain } : {}),
    ...(nextSparkleCount !== undefined ? { sparkle: nextSparkleCount } : {}),
  };
  if (nextCalm >= critter.calmMax) {
    return {
      ...healed.state,
      battle: { ...moveOn(updated, critter.lines.soothed, "soothed"), windUp: null },
    };
  }
  return { ...healed.state, battle: battleMessage(updated, assist.lines[kind], "command") };
}

export function stepLassoAssist(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
): State {
  const assist = world.battle.lassoAssist;
  const lassoBonus = lassoTierBonuses(state);
  const mods = badgeModifiers(world, state);
  const nextCalm = Math.min(
    calmLimit(critter),
    next.calm + assist.calm + lassoBonus.battleCalmBonus + mods.lassoExtraCalm,
  );
  const nextSparkle = lassoBonus.battleSparkleBonus > 0
    ? Math.min(
        world.battle.together.chargeMax,
        (next.sparkle ?? 0) + lassoBonus.battleSparkleBonus,
      )
    : next.sparkle;
  const sparklePatch = nextSparkle === undefined ? {} : { sparkle: nextSparkle };
  const lassoStatuses = next.foes === undefined && mods.lassoAppliesTangled
    ? applyBattleStatus(next.statuses, "tangled", 2)
    : next.statuses;
  const statusPatch = lassoStatuses === undefined ? {} : { statuses: lassoStatuses };
  const going = next.windUp;
  const popIndex = going?.popped.findIndex((popped) => !popped) ?? -1;
  const finishLasso = (base: State, raw: Battle, line: string): State => {
    const synced = raw.foes === undefined
      ? raw
      : (() => {
          const target = raw.foes[activeTargetIndex(raw, raw.foes)];
          return updateTargetFoe(raw, {
            calm: raw.calm,
            windUp: raw.windUp,
            ...(mods.lassoAppliesTangled
              ? { statuses: applyBattleStatus(target?.statuses, "tangled", 2) }
              : {}),
          });
        })();
    const allCalm = synced.foes === undefined
      ? synced.calm >= critter.calmMax
      : allFoesSoothed(synced.foes);
    if (allCalm) {
      return {
        ...base,
        battle: { ...moveOn(synced, critter.lines.soothed, "soothed"), windUp: null },
      };
    }
    const ready = synced.foes === undefined
      ? synced
      : syncBattleTarget(synced, synced.foes, activeTargetIndex(synced, synced.foes));
    return { ...base, battle: battleMessage(ready, line, "command") };
  };
  if (going !== null && popIndex >= 0) {
    const windUp = {
      ...going,
      popped: going.popped.map((popped, index) => popped || index === popIndex),
    };
    return finishLasso(
      nextBase,
      { ...next, ...statusPatch, calm: nextCalm, windUp, lassoUsed: true, ...sparklePatch },
      assist.lines.windUp,
    );
  }
  return finishLasso(
    { ...nextBase, coins: state.coins + assist.coins },
    {
      ...next, ...statusPatch, calm: nextCalm, lassoUsed: true, lassoSteady: true, ...sparklePatch,
    },
    assist.lines.snag,
  );
}

export function stepTalkPhase(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  textSpeed: TextSpeed | undefined,
  onNextTurn: (world: World, state: State, battle: Battle, critter: Critter) => State,
): State {
  const talk = next.talk;
  if (talk === undefined || talk === null) return { ...nextBase, battle: next };
  if (talk.revealed < talk.text.length) {
    const revealed = confirm
      ? talk.text.length
      : revealCharacters(world, textSpeed, talk.revealed, talk.text.length);
    return { ...nextBase, battle: { ...next, talk: { ...talk, revealed } } };
  }
  const count = talk.choices.length;
  const tapped = input.choose !== undefined && input.choose >= 0 && input.choose < count
    ? input.choose
    : undefined;
  const chosen = tapped ?? (confirm && count > 0 ? talk.selected : undefined);
  if (chosen !== undefined) {
    const result = runInk(
      world.story,
      next.encore?.talkInk ?? state.ink,
      { type: "choose", index: chosen },
      inkFacts(world, state),
    );
    const grade = taggedGrade(result);
    const amount = grade === null ? 0 : talkContent(critter).calm[grade];
    const completedTalk = talk.turn === talkContent(critter).knots.length - 1;
    const updated = { ...talkLine(result, talk), knot: talk.knot, turn: talk.turn, grade };
    const synced = withEncoreTalkInk(next, result.ink);
    return {
      ...nextBase,
      ink: synced.preserveStoryInk ? state.ink : result.ink,
      battle: {
        ...synced.battle,
        talk: updated,
        calm: completedTalk
          ? critter.calmMax
          : Math.min(calmLimit(critter), next.calm + amount),
        lastGrade: grade,
      },
    };
  }
  if (count > 0) {
    const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
    const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
    if (up || down) {
      const selected = (talk.selected + (down ? 1 : -1) + count) % count;
      return { ...nextBase, battle: { ...next, talk: { ...talk, selected } } };
    }
    return { ...nextBase, battle: next };
  }
  if (!confirm) return { ...nextBase, battle: next };
  const result = runInk(
    world.story, next.encore?.talkInk ?? state.ink, { type: "next" }, inkFacts(world, state),
  );
  const synced = withEncoreTalkInk(next, result.ink);
  const nextState = { ...nextBase, ink: synced.preserveStoryInk ? state.ink : result.ink };
  if (result.line !== null || result.choices.length > 0)
    return { ...nextState, battle: { ...synced.battle, talk: talkLine(result, talk) } };
  const completed = { ...synced.battle, talk: null, lastGrade: talk.grade };
  if (completed.calm >= critter.calmMax) {
    return {
      ...nextState,
      battle: moveOn({ ...completed, talkMode: false }, critter.lines.soothed, "soothed"),
    };
  }
  return onNextTurn(world, nextState, { ...completed, phase: "command" }, critter);
}
