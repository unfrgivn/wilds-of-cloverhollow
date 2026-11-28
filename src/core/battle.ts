import type {
  ActionFrame, Battle, CheckSide, CheckSpec, Critter, FeelingId, State, World,
} from "./types";
import {
  addTreat, applyPlainSnack, battleMessage, consumeTreat, moveOn, purchaseTreat, restTurn,
  stepFluteAssist, stepLassoAssist, stepTalkPhase, stepTreatMenu,
} from "./battle-assists";
import {
  activeFoeIndices, activeTargetIndex, advanceMultiFoeTurn, allFoesSoothed, cycleTargetIndex,
  initMultiFoeFeelings, syncBattleTarget, updateTargetFoe,
} from "./battle-formations";
import {
  afterCalm, CALM_HOOK, resolveBurstCheckDefense, resolveRestPhase, resolveRewardPhase,
  resolveRunPhase, resolveSoothedPhase, startBattle, startFirstStrike, startFormationBattle,
  tryToolFirstStrike,
} from "./battle-resolve";
import {
  activeBattleActor, answerFeeling, battleCommands, battleTurnRoster, battleView,
  breatheMessage, inTalkMode, nextCommand, recoverMessage, resolveCritterCheck,
  revealCharacters, talkContent, talkLine, totalTreatCount, widenBattleCheck, type TextSpeed,
} from "./battle-view";
import { activeBlessingEffects } from "./blessings";
import { isBossPhase2, resolveBossPhase2Check } from "./boss-ai";
import {
  checkDraws, createCheck, echoNoteFromEdge, laneFromStick, leanFromStick, pickFromDraw, stepCheck,
} from "./checks";
import { dualComboById, isDualComboCommand } from "./combos";
import { encoreWindUpSpec, hasEncoreModifier, withEncoreTalkInk } from "./encore";
import {
  feelingFromDraw, feelingsOn, openFeelings, pickFeeling, windUpStarts,
} from "./feelings";
import { runInk } from "./ink";
import { battleParty, restingParty } from "./party";
import { nextRandom } from "./random";
import { inkFacts } from "./roam";
import {
  decayBattleStatuses, filterStatusesByTarget, hasBattleStatus, statusTurns,
} from "./statuses";
import {
  currentMagic, maxLife, recoverHealAmount, recoverMagicCost, withVitals,
} from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { firstEnabledSkillIndex, skillTrayItems, stepSkillMenu } from "./battle-skills";
import { actorRestKeys } from "./skills";

export {
  activeBattleActor, addTreat, afterCalm, battleCommands, battleTurnRoster, battleView, CALM_HOOK,
  consumeTreat, purchaseTreat, resolveBurstCheckDefense, resolveRestPhase, resolveRewardPhase,
  resolveRunPhase, resolveSoothedPhase, revealCharacters, startBattle, startFirstStrike,
  startFormationBattle, totalTreatCount, tryToolFirstStrike, type TextSpeed,
};

const ADVANCE_PHASES = new Set<Battle["phase"]>([
  "intro", "result", "burst", "burstResult", "fizzle", "run", "soothed", "reward", "rest",
]);

// Draws `count` feelings for a battle's critter, one PRNG value each, in
// order (spec 8).
function drawFeelings(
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

// Draws a wind-up's bubbles (spec 8): one PRNG value each, picked evenly from
// the kind's feelings Fae can answer that it isn't showing yet, until there
// are `count` or none are left.
function drawWindUp(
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

function firstEnabledCommand(commands: ReturnType<typeof battleCommands>): number {
  const index = commands.findIndex((command) => !command.disabled);
  return index >= 0 ? index : 0;
}

// A new turn (spec 8). A wind-up puffs on, or starts on its turn with its
// bubbles drawn while the feelings wait; otherwise the feelings move up one
// and one more is drawn.
function nextTurn(world: World, state: State, battle: Battle, critter: Critter): State {
  const turn = battle.turn + 1;
  const talk = critter.talk;
  const talkMode = talk !== null && battle.calm >= talk.talkAt;
  if (talkMode && talk === null) throw new Error(`Critter ${critter.id} has no Talk content`);
  const roster = battleTurnRoster(world, state);
  const actorIndex = talkMode || battle.turn === 0
    ? 0
    : ((battle.actorIndex ?? 0) + 1) % roster.length;
  const label = talkMode ? talk.prompt : critter.lines.command;
  const decayed = battle.foes !== undefined
    ? decayBattleStatuses(filterStatusesByTarget(battle.statuses, "party"))
    : decayBattleStatuses(battle.statuses);
  const { statuses: _oldStatuses, ...withoutStatuses } = moveOn(battle, label, "command");
  const fresh: Battle = {
    ...withoutStatuses,
    ...(decayed === undefined ? {} : { statuses: decayed }),
    turn,
    actorIndex,
    answered: false,
    talkMode,
  };
  const withSelected = (nextBattle: Battle): Battle => ({
    ...nextBattle,
    selected: firstEnabledCommand(battleCommands(world, { ...state, battle: nextBattle })),
  });
  if (talkMode)
    return { ...state, battle: withSelected({ ...fresh, feelings: [], windUp: null }) };
  // After a caught opening's burst, turn 1's feelings are the first drawn.
  if (battle.turn === 0) return { ...state, battle: withSelected(fresh) };
  if (fresh.foes !== undefined) {
    const advanced = advanceMultiFoeTurn(world, state, fresh, turn);
    return {
      ...advanced.state,
      battle: withSelected({ ...advanced.battle, message: advanced.message }),
    };
  }
  const going = battle.windUp;
  if (going !== null && going.left > 1)
    return {
      ...state,
      battle: withSelected({
        ...fresh,
        message: critter.windUp?.lines.puffing ?? critter.lines.command,
        windUp: { ...going, left: going.left - 1 },
      }),
    };
  const effectiveWindUp = encoreWindUpSpec(critter.windUp, battle.encore?.modifiers ?? []);
  if (effectiveWindUp !== null && windUpStarts(effectiveWindUp, turn)) {
    const [feelings, rolled] = drawWindUp(world, state, critter, effectiveWindUp.bubbles);
    if (feelings.length > 0)
      return {
        ...rolled,
        battle: withSelected({
          ...fresh,
          message: effectiveWindUp.lines.start,
          windUp: { feelings, popped: feelings.map(() => false), left: feelings.length },
        }),
      };
  }
  const [drawn, rolled] = battle.feelings.length === 0
    ? [[], state]
    : drawFeelings(world, state, critter, 1);
  return {
    ...rolled,
    battle: withSelected({
      ...fresh,
      windUp: null,
      feelings: [...battle.feelings.slice(1), ...drawn],
    }),
  };
}

function startCheck(
  battle: Battle,
  side: CheckSide,
  spec: CheckSpec,
  big = false,
  picks: number[] = [],
): Battle {
  return {
    ...battle,
    phase: "check",
    check: createCheck(spec, side, big, picks),
    phaseTicks: 0,
    lastGrade: null,
    message: "",
    revealed: 0,
  };
}

function revealBattleInstant(state: State, instant: boolean): State {
  if (!instant || state.battle === null) return state;
  const battle = state.battle;
  const talk = battle.talk;
  return {
    ...state,
    battle: {
      ...battle,
      revealed: battle.message.length,
      ...(talk !== null && talk !== undefined
        ? { talk: { ...talk, revealed: talk.text.length } }
        : {}),
    },
  };
}

export function stepBattle(
  world: World, state: State, input: ActionFrame, gentleTiming = false,
  textSpeed?: TextSpeed, weatherMode: CozyWeatherMode = "clear", bossSignatureChecks = false,
): State {
  const next = stepBattleInner(
    world, state, input, gentleTiming, textSpeed, weatherMode, bossSignatureChecks,
  );
  return revealBattleInstant(next, textSpeed === "instant");
}

function stepBattleInner(
  world: World, state: State, input: ActionFrame, gentleTiming: boolean,
  textSpeed: TextSpeed | undefined, weatherMode: CozyWeatherMode, bossSignatureChecks: boolean,
): State {
  const battle = state.battle;
  if (battle === null) return state;
  const critter = world.critters[battle.critterId];
  if (critter === undefined) return state;
  const confirm = input.confirm && !state.previousInput.confirm;
  const nextBase = {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party: restingParty(state.party),
  };
  let next = { ...battle, phaseTicks: battle.phaseTicks + 1 };
  if (next.phase === "talk" && next.talk !== undefined && next.talk !== null) {
    return stepTalkPhase(
      world, state, nextBase, next, critter, input, confirm, textSpeed, nextTurn,
    );
  }
  if (next.revealed < next.message.length) {
    const revealed = confirm
      ? next.message.length
      : revealCharacters(world, textSpeed, next.revealed, next.message.length);
    return { ...nextBase, battle: { ...next, revealed } };
  }
  if (ADVANCE_PHASES.has(next.phase)) {
    if (!confirm) return { ...nextBase, battle: next };
    if (next.phase === "intro") {
      // The first turn: three feelings in a row, once a friend has joined. A
      // critter that caught Fae bursts first, on turn 0 (Milestone 51).
      const talkValue = critter.talk;
      const talkMode = talkValue !== null && next.calm >= talkValue.talkAt;
      if (talkMode && talkValue === null)
        throw new Error(`Critter ${critter.id} has no Talk content`);
      if (next.foes !== undefined) {
        const openingMulti = next.turn === 0
          ? moveOn(next, critter.lines.burst, "burst")
          : moveOn(next, talkMode ? talkValue.prompt : critter.lines.command, "command");
        const [withFeelings, rolledMulti] = initMultiFoeFeelings(world, nextBase, {
          ...openingMulti,
          actorIndex: 0,
          talkMode,
        });
        const selectedMulti = withFeelings.phase === "command"
          ? firstEnabledCommand(battleCommands(world, { ...rolledMulti, battle: withFeelings }))
          : 0;
        return { ...rolledMulti, battle: { ...withFeelings, selected: selectedMulti } };
      }
      const [feelings, rolledFeelings] = !talkMode && feelingsOn(world, state)
        ? drawFeelings(world, nextBase, critter, 3) : [[], nextBase];
      const effWindUp = encoreWindUpSpec(critter.windUp, next.encore?.modifiers ?? []);
      const surgeStart = !talkMode && next.turn === 1 && feelingsOn(world, state) &&
        effWindUp !== null && windUpStarts(effWindUp, 1);
      const [surgeBubbles, rolled] = surgeStart && effWindUp !== null
        ? drawWindUp(world, rolledFeelings, critter, effWindUp.bubbles) : [[], rolledFeelings];
      const hasSurge = surgeStart && surgeBubbles.length > 0 && effWindUp !== null;
      const opening = next.turn === 0
        ? moveOn(next, critter.lines.burst, "burst")
        : moveOn(
            next,
            talkMode ? talkValue.prompt : hasSurge ? effWindUp.lines.start : critter.lines.command,
            "command",
          );
      const entered: Battle = {
        ...opening, actorIndex: 0, feelings: talkMode ? [] : feelings, talkMode,
        windUp: hasSurge
          ? { feelings: surgeBubbles, popped: surgeBubbles.map(() => false),
              left: surgeBubbles.length }
          : null,
      };
      const selected = entered.phase === "command"
        ? firstEnabledCommand(battleCommands(world, { ...rolled, battle: entered })) : 0;
      return { ...rolled, battle: { ...entered, selected } };
    } else if (next.phase === "result") {
      // Calm enough, it's soothed, any wind-up over with it. In a wind-up it
      // puffs on with no burst until its last turn; then, every bubble
      // popped, it fizzles, else it lets go (spec 8).
      if (next.foes !== undefined) {
        if (allFoesSoothed(next.foes)) {
          next = { ...moveOn(next, critter.lines.soothed, "soothed"), windUp: null };
        } else {
          const active = syncBattleTarget(next, next.foes, activeTargetIndex(next, next.foes));
          const activeCritter = world.critters[active.critterId] ?? critter;
          const going = active.windUp;
          if (going !== null && going.left > 1) {
            return nextTurn(world, nextBase, active, activeCritter);
          }
          if (going !== null && going.popped.every((popped) => popped)) {
            const fizzled = updateTargetFoe(active, { windUp: null });
            next = {
              ...moveOn(
                fizzled,
                activeCritter.windUp?.lines.fizzle ?? activeCritter.lines.burst,
                "fizzle",
              ),
              windUp: null,
            };
          } else if (going === null && statusTurns(active.statuses, "tangled") >= 2) {
            next = moveOn(
              active,
              `The ${activeCritter.name} is tangled in rainbow loops and giggles instead of ` +
                "bursting!",
              "fizzle",
            );
          } else next = moveOn(active, activeCritter.lines.burst, "burst");
        }
      } else {
        const going = next.windUp;
        if (next.calm >= critter.calmMax)
          next = { ...moveOn(next, critter.lines.soothed, "soothed"), windUp: null };
        else if (going !== null && going.left > 1) return nextTurn(world, nextBase, next, critter);
        else if (going !== null && going.popped.every((popped) => popped))
          next = {
            ...moveOn(next, critter.windUp?.lines.fizzle ?? critter.lines.burst, "fizzle"),
            windUp: null,
          };
        else if (going === null && statusTurns(next.statuses, "tangled") >= 2)
          next = moveOn(
            next,
            `The ${critter.name} is tangled in rainbow loops and giggles instead of bursting!`,
            "fizzle",
          );
        else next = moveOn(next, critter.lines.burst, "burst");
      }
    } else if (next.phase === "burst") {
      const letGo = next.windUp;
      const [roll, afterRoll]: [number, State] =
        letGo === null ? nextRandom(nextBase) : [1, nextBase];
      const rolledBig = letGo === null
        ? roll < critter.burst.bigChance
        : letGo.popped.every((popped) => !popped);
      const steady = next.lassoSteady === true;
      const big = steady || hasBattleStatus(next.statuses, "tangled") ? false : rolledBig;
      const regularBurst = next.signatureBurst ?? critter.burst.check;
      const bigBurst = next.bigSignatureBurst ?? next.signatureBurst ??
        critter.burst.big ?? critter.burst.check;
      const rawSpec = big ? bigBurst : regularBurst;
      const useSignature =
        bossSignatureChecks ||
        next.encore !== undefined ||
        (next.foes !== undefined && next.signatureBurst === undefined);
      const talkActive = useSignature ? next.talkMode === true : inTalkMode(next, critter);
      const phasedSpec = isBossPhase2(critter, next.calm, next.phase, talkActive)
        ? resolveBossPhase2Check(rawSpec, critter.id, useSignature, big)
        : rawSpec;
      const spec = widenBattleCheck(world, state, next, phasedSpec, gentleTiming, true);
      let rolled = afterRoll;
      const picks: number[] = [];
      for (let item = 0; item < checkDraws(spec); item += 1) {
        const [value, after] = nextRandom(rolled);
        picks.push(pickFromDraw(spec, value));
        rolled = after;
      }
      const { lassoSteady: _lassoSteady, ...withoutSteady } = next;
      const cleared = steady ? withoutSteady : next;
      const withClearedWindUp = cleared.foes === undefined
        ? cleared
        : updateTargetFoe(cleared, { windUp: null });
      return {
        ...rolled,
        battle: {
          ...startCheck(withClearedWindUp, "fae", spec, big, picks),
          windUp: null,
        },
      };
    } else if (next.phase === "burstResult" && next.energy <= 0)
      next = moveOn(next, critter.lines.rest, "rest");
    else if (
      next.phase === "burstResult" &&
      (next.foes !== undefined ? allFoesSoothed(next.foes) : next.calm >= critter.calmMax)
    )
      next = { ...moveOn(next, critter.lines.soothed, "soothed"), windUp: null };
    else if (next.phase === "burstResult" || next.phase === "fizzle")
      return nextTurn(world, nextBase, next, critter);
    else if (next.phase === "soothed")
      next = resolveSoothedPhase(world, state, next, critter);
    else if (next.phase === "reward")
      return resolveRewardPhase(world, state, nextBase, next, critter, weatherMode);
    else if (next.phase === "run")
      return resolveRunPhase(world, state, nextBase, next);
    else if (next.phase === "rest" && state.transition === null)
      return resolveRestPhase(state, nextBase, next);
    return { ...nextBase, battle: next };
  }
  if (next.phase === "command") {
    if (next.treatMenu === true) {
      return stepTreatMenu(world, state, nextBase, next, critter, input, confirm, weatherMode);
    }
    if (next.skillMenu === true) {
      return stepSkillMenu(world, state, nextBase, next, critter, input, confirm, gentleTiming);
    }
    const lanternEdge = input.lantern === true && state.previousInput.lantern !== true;
    if (lanternEdge && !next.lanternPeek && next.feelings.length > 0 && next.windUp === null &&
        world.storyVariable(state.ink, "has_lantern") === true)
      return { ...nextBase, battle: { ...next, lanternPeek: true } };
    const talkActive = inTalkMode(next, critter);
    const fluteEdge = input.flute === true && state.previousInput.flute !== true;
    if (fluteEdge && next.fluteUsed !== true && !talkActive) {
      const assisted = stepFluteAssist(world, state, nextBase, next, critter);
      if (assisted !== null) return assisted;
    }
    const lassoEdge = input.lasso === true && state.previousInput.lasso !== true;
    if (lassoEdge && next.lassoUsed !== true && !talkActive && (next.talk ?? null) === null &&
        world.storyVariable(state.ink, "has_lasso") === true) {
      return stepLassoAssist(world, state, nextBase, next, critter);
    }
    // Multi-critter target cycling (Track E7): Left/Right or direct `input.target`.
    if (!talkActive && next.foes !== undefined && activeFoeIndices(next.foes).length >= 2) {
      const currentTarget = activeTargetIndex(next, next.foes);
      if (
        input.target !== undefined &&
        input.target !== currentTarget &&
        next.foes[input.target]?.soothed === false
      ) {
        return { ...nextBase, battle: syncBattleTarget(next, next.foes, input.target) };
      }
      const leftEdge = input.move.x < -0.5 && state.previousInput.move.x >= -0.5;
      const rightEdge = input.move.x > 0.5 && state.previousInput.move.x <= 0.5;
      if (leftEdge || rightEdge) {
        const nextTarget = cycleTargetIndex(next.foes, currentTarget, rightEdge ? 1 : -1);
        return { ...nextBase, battle: syncBattleTarget(next, next.foes, nextTarget) };
      }
    }
    const cancelEdge = input.cancel && !state.previousInput.cancel;
    if (cancelEdge && !talkActive && battleParty(world, state.party).length >= 2 &&
        (next.sparkle ?? 0) >= world.battle.together.chargeMax) {
      const going = next.windUp;
      const windUp = going === null ? null : { ...going, popped: going.popped.map(() => true) };
      const poppedFoes = next.foes?.map((foe) =>
        foe.windUp === null
          ? foe
          : { ...foe, windUp: { ...foe.windUp, popped: foe.windUp.popped.map(() => true) } },
      );
      const baseSpec = world.battle.together.check;
      const spec = widenBattleCheck(world, state, next, baseSpec, gentleTiming, false);
      const { sparkle: _sparkle, ...withoutSparkle } = next;
      return {
        ...nextBase,
        battle: startCheck(
          {
            ...withoutSparkle,
            ...(poppedFoes === undefined ? {} : { foes: poppedFoes }),
            command: "together",
            answered: true,
            windUp,
            rest: restTurn(next.rest),
          },
          "critter",
          spec,
        ),
      };
    }
    const commands = battleCommands(world, { ...state, battle: next });
    if (input.choose !== undefined) {
      const chosen = commands[input.choose];
      if (chosen !== undefined && !chosen.disabled) next = { ...next, selected: input.choose };
      else return { ...nextBase, battle: next };
    }
    const up = input.move.y < -0.5 && state.previousInput.move.y >= -0.5;
    const down = input.move.y > 0.5 && state.previousInput.move.y <= 0.5;
    if (up || down)
      return {
        ...nextBase,
        battle: { ...next, selected: nextCommand(next.selected, down ? 1 : -1, commands) },
      };
    if (!confirm && input.choose === undefined) return { ...nextBase, battle: next };
    const chosen = commands[next.selected];
    if (chosen === undefined || chosen.disabled) return { ...nextBase, battle: next };
    if (chosen.id === "run")
      return { ...nextBase, battle: battleMessage(next, critter.lines.run, "run") };
    if (chosen.id === "recover") {
      const actor = activeBattleActor(world, { ...state, battle: next });
      const nextRest = restTurn(next.rest);
      for (const key of actorRestKeys(world, actor.id)) delete nextRest[key];
      const mp = currentMagic(world, state);
      const cost = recoverMagicCost(world);
      if (mp >= cost) {
        const healBonus = activeBlessingEffects(world, state).snackHealBonus;
        const healed = Math.min(
          maxLife(world, state),
          next.energy + recoverHealAmount(world, state) + healBonus,
        );
        return {
          ...withVitals(world, nextBase, { magic: mp - cost }),
          battle: {
            ...moveOn(next, recoverMessage(actor), "result"),
            command: "recover",
            answered: false,
            rest: nextRest,
            energy: healed,
          },
        };
      }
      return {
        ...withVitals(world, nextBase, { magic: mp + 1 }),
        battle: {
          ...moveOn(next, breatheMessage(actor), "result"),
          command: "recover",
          answered: false,
          rest: nextRest,
          energy: next.energy,
        },
      };
    }
    if (chosen.id === "talk" && critter.talk !== null) {
      const content = talkContent(critter);
      const turn = next.talkTurns ?? 0;
      const knot = content.knots[turn];
      if (knot === undefined)
        throw new Error(`Talk turn ${turn} is out of range for ${critter.id}`);
      const result = runInk(
        world.story, next.encore?.talkInk ?? state.ink, { type: "start", knot },
        inkFacts(world, state),
      );
      const synced = withEncoreTalkInk(next, result.ink);
      return {
        ...nextBase,
        ink: synced.preserveStoryInk ? state.ink : result.ink,
        battle: {
          ...synced.battle,
          phase: "talk", message: "", revealed: 0,
          talk: {
            ...talkLine(result, {
              knot, turn, speaker: null, text: "", revealed: 0, choices: [], selected: 0,
              ended: false, grade: null,
            }),
            knot, turn,
          },
          check: null, feelings: [], windUp: null, talkMode: true,
          talkTurns: turn + 1, phaseTicks: 0,
        },
      };
    }
    if (chosen.id === "snack") {
      if (hasEncoreModifier(next, "pure-heart")) return { ...nextBase, battle: next };
      if (totalTreatCount(state.treats) > 0)
        return { ...nextBase, battle: { ...next, treatMenu: true, treatSelected: 0 } };
      const { answered, windUp, feelingId } = answerFeeling(world, next, chosen.id);
      return applyPlainSnack(
        world, state, nextBase, next, critter, answered, windUp, feelingId, weatherMode,
      );
    }
    if (chosen.id === "skills") {
      const items = skillTrayItems(world, state, next, critter);
      return {
        ...nextBase,
        battle: { ...next, skillMenu: true, skillSelected: firstEnabledSkillIndex(items) },
      };
    }
    if (isDualComboCommand(chosen.id)) {
      const combo = dualComboById(chosen.id);
      if (combo !== null) {
        const remainingSparkle = Math.max(0, (next.sparkle ?? 0) - combo.cost);
        const { sparkle: _sparkle, ...withoutSparkle } = next;
        const spec = widenBattleCheck(world, state, next, combo.check, gentleTiming, false);
        return {
          ...nextBase,
          battle: startCheck(
            {
              ...withoutSparkle,
              ...(remainingSparkle > 0 ? { sparkle: remainingSparkle } : {}),
              command: combo.id,
              answered: false,
              rest: restTurn(next.rest),
            },
            "critter",
            spec,
          ),
        };
      }
    }
    const friend = critter.commands.friends[chosen.id];
    const partyOwner = state.party.find(
      (member) => world.party[member.id]?.command?.id === chosen.id,
    );
    const friendContent = partyOwner === undefined ? undefined : world.party[partyOwner.id];
    const baseSpec = friendContent?.command?.check ?? world.battle.commands.soothe.check;
    const spec = widenBattleCheck(world, state, next, baseSpec, gentleTiming, false);
    const rest = friend === undefined
      ? restTurn(next.rest)
      : { ...restTurn(next.rest), [chosen.id]: friend.rest };
    return {
      ...nextBase,
      battle: startCheck(
        { ...next, command: chosen.id, answered: false, rest },
        "critter",
        spec,
      ),
    };
  }
  if (next.phase === "check" && next.check !== null) {
    const check = next.check;
    const stepped = stepCheck(check, {
      confirmEdge: confirm,
      confirmHeld: input.confirm,
      lane: laneFromStick(input.move.y),
      lean: leanFromStick(input.move.x),
      move: input.move,
      previousMove: state.previousInput.move,
      choose: input.choose,
      pointer: input.pointer,
      echoNote: echoNoteFromEdge(state.previousInput.move, input.move),
    });
    const result = stepped.grade;
    const ended = { ...next, check: stepped.check };
    if (result === null) return { ...nextBase, battle: ended };
    if (check.side === "critter") {
      return resolveCritterCheck(world, state, nextBase, next, ended, critter, result, weatherMode);
    }
    return resolveBurstCheckDefense(
      world, state, nextBase, next, ended, critter, check.big, result,
    );
  }
  return { ...nextBase, battle: next };
}
