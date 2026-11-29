import type { ActionFrame, Battle, Critter, MemberVitals, State, World } from "./types";
import { badgeModifiers } from "./badges";
import {
  activeTargetIndex,
  allFoesSoothed,
  applyFluteChorusToFoes,
  syncBattleTarget,
  updateTargetFoe,
} from "./battle-formations";
import { battleMessage, moveOn } from "./battle-items";
import { applyBattleVitals, resolveBattlePartyVitals } from "./battle-vitals";
import {
  calmLimit,
  fluteAssistFriends,
  revealCharacters,
  taggedGrade,
  talkContent,
  talkLine,
  type TextSpeed,
} from "./battle-view";
import { activeBlessingEffects } from "./blessings";
import { withEncoreTalkInk } from "./encore";
import { runInk } from "./ink";
import { battleParty } from "./party";
import { inkFacts } from "./roam";
import { applyBattleStatus } from "./statuses";
import { battleRosterIds } from "./vitals";
import { fluteTierBonuses, lassoTierBonuses } from "./workbench";

export {
  addTreat,
  applyItemTags,
  applyPlainSnack,
  applyRecoverAction,
  applySpecialtyTreat,
  battleMessage,
  consumeTreat,
  moveOn,
  purchaseSnack,
  purchaseTreat,
  restTurn,
  stepAllyTarget,
  stepRecoverCommand,
  stepTreatMenu,
} from "./battle-items";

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
