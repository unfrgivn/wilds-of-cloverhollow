import type { ActionFrame, Battle, State, World } from "./types";
import {
  applyPlainSnack, battleMessage, restTurn, stepAllyTarget, stepFluteAssist,
  stepLassoAssist, stepRecoverCommand, stepTalkPhase, stepTreatMenu,
} from "./battle-assists";
import {
  activeFoeIndices, activeTargetIndex, cycleTargetIndex, syncBattleTarget,
} from "./battle-formations";
import { ADVANCE_PHASES, stepAdvancePhase, stepCheckPhase } from "./battle-phase-step";
import { rollAttackGrade } from "./battle-rng";
import { nextTurn, revealBattleInstant } from "./battle-setup";
import { firstEnabledSkillIndex, skillTrayItems, stepSkillMenu } from "./battle-skills";
import {
  answerFeeling, battleCommands, defaultAllyTargetIndex, inTalkMode, nextCommand,
  resolveCritterCheck, revealCharacters, talkContent, talkLine, totalTreatCount,
  type TextSpeed,
} from "./battle-view";
import { dualComboById, isDualComboCommand } from "./combos";
import { hasEncoreModifier, withEncoreTalkInk } from "./encore";
import { runInk } from "./ink";
import { battleParty, restingParty } from "./party";
import { inkFacts } from "./roam";
import { battleRosterIds } from "./vitals";
import type { CozyWeatherMode } from "./weather";

export { addTreat, consumeTreat, purchaseTreat } from "./battle-assists";
export { ADVANCE_PHASES, stepAdvancePhase, stepCheckPhase } from "./battle-phase-step";
export {
  afterCalm, CALM_HOOK, resolveBurstCheckDefense, resolveRestPhase, resolveRewardPhase,
  resolveRunPhase, resolveSoothedPhase, startBattle, startFirstStrike, startFormationBattle,
  tryToolFirstStrike,
} from "./battle-resolve";
export {
  attackGradeOdds, burstDefenseOdds, rollAttackGrade, rollBurstDefenseGrade, rollGradeFromDraw,
  type GradeOdds,
} from "./battle-rng";
export {
  drawFeelings, drawWindUp, enterOpeningTurn, firstEnabledCommand, nextTurn, revealBattleInstant,
} from "./battle-setup";
export {
  activeBattleActor, battleCommands, battleTurnRoster, battleView, revealCharacters,
  totalTreatCount, type TextSpeed,
} from "./battle-view";

export function stepBattle(
  world: World, state: State, input: ActionFrame, gentleTiming = false,
  textSpeed?: TextSpeed, weatherMode: CozyWeatherMode = "clear", _bossSignatureChecks = false,
): State {
  const next = stepBattleInner(world, state, input, gentleTiming, textSpeed, weatherMode);
  return revealBattleInstant(next, textSpeed === "instant");
}

function stepBattleInner(
  world: World, state: State, input: ActionFrame, gentleTiming: boolean,
  textSpeed: TextSpeed | undefined, weatherMode: CozyWeatherMode,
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
    return stepAdvancePhase(
      world, state, nextBase, next, critter, confirm, gentleTiming, weatherMode,
    );
  }
  if (next.phase === "command") {
    if (next.allyTarget !== undefined) {
      return stepAllyTarget(world, state, nextBase, next, critter, input, confirm, weatherMode);
    }
    if (next.treatMenu === true) {
      return stepTreatMenu(world, state, nextBase, next, critter, input, confirm, weatherMode);
    }
    if (next.skillMenu === true) {
      return stepSkillMenu(
        world, state, nextBase, next, critter, input, confirm, gentleTiming, weatherMode,
      );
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
      const { sparkle: _sparkle, ...withoutSparkle } = next;
      const preparedBattle: Battle = {
        ...withoutSparkle,
        ...(poppedFoes === undefined ? {} : { foes: poppedFoes }),
        command: "together",
        answered: true,
        windUp,
        rest: restTurn(next.rest),
      };
      const [grade, rolled] = rollAttackGrade(world, nextBase, preparedBattle, gentleTiming);
      return resolveCritterCheck(
        world, state, rolled, preparedBattle, { ...preparedBattle, check: null },
        critter, grade, weatherMode,
      );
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
      return stepRecoverCommand(world, state, nextBase, next);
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
      if (battleRosterIds(world, state).length >= 2) {
        return {
          ...nextBase,
          battle: {
            ...next,
            allyTarget: {
              action: "snack",
              selected: defaultAllyTargetIndex(world, state, next),
            },
          },
        };
      }
      const { answered, windUp, feelingId } = answerFeeling(world, next, chosen.id);
      return applyPlainSnack(
        world, state, nextBase, next, critter, answered, windUp, feelingId, weatherMode, "fae",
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
        const preparedBattle: Battle = {
          ...withoutSparkle,
          ...(remainingSparkle > 0 ? { sparkle: remainingSparkle } : {}),
          command: combo.id,
          answered: false,
          rest: restTurn(next.rest),
        };
        const [grade, rolled] = rollAttackGrade(world, nextBase, preparedBattle, gentleTiming);
        return resolveCritterCheck(
          world, state, rolled, preparedBattle, { ...preparedBattle, check: null },
          critter, grade, weatherMode,
        );
      }
    }
    const friend = critter.commands.friends[chosen.id];
    const rest = friend === undefined
      ? restTurn(next.rest)
      : { ...restTurn(next.rest), [chosen.id]: friend.rest };
    const preparedBattle: Battle = { ...next, command: chosen.id, answered: false, rest };
    const [grade, rolled] = rollAttackGrade(world, nextBase, preparedBattle, gentleTiming);
    return resolveCritterCheck(
      world, state, rolled, preparedBattle, { ...preparedBattle, check: null },
      critter, grade, weatherMode,
    );
  }
  if (next.phase === "check" && next.check !== null) {
    return stepCheckPhase(world, state, nextBase, next, critter, input, confirm, weatherMode);
  }
  return { ...nextBase, battle: next };
}
