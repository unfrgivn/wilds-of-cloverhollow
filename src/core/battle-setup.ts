import type { Battle, Critter, FeelingId, State, World } from "./types";
import { moveOn } from "./battle-assists";
import { advanceMultiFoeTurn, initMultiFoeFeelings } from "./battle-formations";
import { battleCommands } from "./battle-view";
import { nextStandingActorIndex } from "./battle-vitals";
import { encoreWindUpSpec } from "./encore";
import {
  feelingFromDraw, feelingsOn, openFeelings, pickFeeling, windUpStarts,
} from "./feelings";
import { nextRandom } from "./random";
import { decayBattleStatuses, filterStatusesByTarget } from "./statuses";

// Draws `count` feelings for a battle's critter, one PRNG value each, in
// order (spec 8).
export function drawFeelings(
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
export function drawWindUp(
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

export function firstEnabledCommand(commands: ReturnType<typeof battleCommands>): number {
  const index = commands.findIndex((command) => !command.disabled);
  return index >= 0 ? index : 0;
}

// The first turn: three feelings in a row, once a friend has joined. A
// critter that caught Fae bursts first, on turn 0 (Milestone 51).
export function enterOpeningTurn(
  world: World,
  state: State,
  nextBase: State,
  next: Battle,
  critter: Critter,
): State {
  const talkValue = critter.talk;
  const talkMode = talkValue !== null && next.calm >= talkValue.talkAt;
  if (talkMode && talkValue === null) {
    throw new Error(`Critter ${critter.id} has no Talk content`);
  }
  if (next.foes !== undefined) {
    const openingMulti = next.turn === 0
      ? moveOn(next, critter.lines.burst, "burst")
      : moveOn(next, talkMode ? talkValue.prompt : critter.lines.command, "command");
    const [withFeelings, rolledMulti] = initMultiFoeFeelings(world, nextBase, {
      ...openingMulti,
      actorIndex: talkMode ? 0 : nextStandingActorIndex(world, state, openingMulti, 0),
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
    ...opening,
    actorIndex: talkMode ? 0 : nextStandingActorIndex(world, state, opening, 0),
    feelings: talkMode ? [] : feelings,
    talkMode,
    windUp: hasSurge
      ? { feelings: surgeBubbles, popped: surgeBubbles.map(() => false),
          left: surgeBubbles.length }
      : null,
  };
  const selected = entered.phase === "command"
    ? firstEnabledCommand(battleCommands(world, { ...rolled, battle: entered })) : 0;
  return { ...rolled, battle: { ...entered, selected } };
}

// A new turn (spec 8). A wind-up puffs on, or starts on its turn with its
// bubbles drawn while the feelings wait; otherwise the feelings move up one
// and one more is drawn.
export function nextTurn(world: World, state: State, battle: Battle, critter: Critter): State {
  const turn = battle.turn + 1;
  const talk = critter.talk;
  const talkMode = talk !== null && battle.calm >= talk.talkAt;
  if (talkMode && talk === null) throw new Error(`Critter ${critter.id} has no Talk content`);
  const actorIndex = talkMode
    ? 0
    : battle.turn === 0
      ? nextStandingActorIndex(world, state, battle, 0)
      : nextStandingActorIndex(world, state, battle, (battle.actorIndex ?? 0) + 1);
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

export function revealBattleInstant(state: State, instant: boolean): State {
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
