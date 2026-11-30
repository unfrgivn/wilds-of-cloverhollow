import type { ActionFrame, Battle, Critter, Grade, State, World } from "./types";
import { moveOn } from "./battle-assists";
import {
  activeTargetIndex, allFoesSoothed, syncBattleTarget, updateTargetFoe,
} from "./battle-formations";
import {
  resolveBurstCheckDefense, resolveRestPhase, resolveRewardPhase, resolveRunPhase,
  resolveSoothedPhase,
} from "./battle-resolve";
import { rollBurstDefenseGrade } from "./battle-rng";
import { enterOpeningTurn, nextTurn } from "./battle-setup";
import { resolveCritterCheck } from "./battle-view";
import { allBattlePartyResting } from "./battle-vitals";
import { echoNoteFromEdge, laneFromStick, leanFromStick, stepCheck } from "./checks";
import { nextRandom } from "./random";
import { hasBattleStatus, statusTurns } from "./statuses";
import type { CozyWeatherMode } from "./weather";

export const ADVANCE_PHASES = new Set<Battle["phase"]>([
  "intro", "result", "burst", "burstResult", "fizzle", "run", "soothed", "reward", "rest",
]);

/** Steps confirmation-gated battle phases (`intro`, `result`, `burst`, `soothed`, etc.). */
export function stepAdvancePhase(
  world: World,
  state: State,
  nextBase: State,
  battle: Battle,
  critter: Critter,
  confirm: boolean,
  gentleTiming: boolean,
  weatherMode: CozyWeatherMode,
): State {
  if (!confirm) return { ...nextBase, battle };
  let next = battle;
  if (next.phase === "intro") {
    return enterOpeningTurn(world, state, nextBase, next, critter);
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
    const enemyAmbushHit = next.turn === 0 && next.ambush === "enemy";
    const [roll, afterRoll]: [number, State] =
      letGo === null && !enemyAmbushHit ? nextRandom(nextBase) : [1, nextBase];
    const rolledBig = enemyAmbushHit
      ? true
      : letGo === null
        ? roll < critter.burst.bigChance
        : letGo.popped.every((popped) => !popped);
    const steady = next.lassoSteady === true;
    const big = steady || hasBattleStatus(next.statuses, "tangled") ? false : rolledBig;
    const { lassoSteady: _lassoSteady, ...withoutSteady } = next;
    const cleared = steady ? withoutSteady : next;
    const withClearedWindUp = cleared.foes === undefined
      ? cleared
      : updateTargetFoe(cleared, { windUp: null });
    const [grade, rolled]: [Grade, State] = enemyAmbushHit
      ? ["miss", afterRoll]
      : rollBurstDefenseGrade(world, afterRoll, withClearedWindUp, critter, gentleTiming);
    return resolveBurstCheckDefense(
      world,
      state,
      rolled,
      withClearedWindUp,
      { ...withClearedWindUp, check: null, windUp: null },
      critter,
      big,
      grade,
    );
  } else if (next.phase === "burstResult" && allBattlePartyResting(world, state, next))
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

/** Steps an active timed-press battle check and resolves its outcome when complete. */
export function stepCheckPhase(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
  input: ActionFrame,
  confirm: boolean,
  weatherMode: CozyWeatherMode,
): State {
  const check = next.check;
  if (check === null) return { ...nextBase, battle: next };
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
