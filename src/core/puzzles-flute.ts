import type { Area, Direction, State, World } from "./types";
import { restingParty } from "./party";
import { fluteTierBonuses } from "./workbench";
import {
  evaluatePuzzleGoals,
  pruneAreaState,
  type FluteWheelState,
  type ResonanceBellDef,
} from "./puzzles-queries";

const FLUTE_WHEEL_STATUS_TICKS = 24;

export function frozenBase(state: State, input: State["previousInput"]): State {
  return {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party: restingParty(state.party),
  };
}

export function openFluteWheel(
  state: State,
  input: State["previousInput"],
  bell: ResonanceBellDef,
): State {
  const wheel: FluteWheelState = {
    bellId: bell.id,
    entered: [],
    status: "listening",
    statusTicks: 0,
    noteSeq: 0,
  };
  return {
    ...frozenBase(state, input),
    puzzleArea: { ...(state.puzzleArea ?? {}), fluteWheel: wheel },
  };
}

function chooseToDirection(choose: number | undefined): Direction | undefined {
  if (choose === 0) return "up";
  if (choose === 1) return "right";
  if (choose === 2) return "down";
  if (choose === 3) return "left";
  return undefined;
}

export function stepFluteWheel(
  world: World,
  area: Area,
  state: State,
  input: State["previousInput"],
): State {
  const wheel = state.puzzleArea?.fluteWheel;
  if (wheel === undefined) return state;
  const previous = state.previousInput;
  const base = frozenBase(state, input);
  const closeWheel = (): State => {
    const { fluteWheel: _closed, ...restArea } = base.puzzleArea ?? {};
    return { ...base, puzzleArea: pruneAreaState(restArea) };
  };

  if ((input.cancel && !previous.cancel) || (input.flute === true && previous.flute !== true)) {
    return closeWheel();
  }
  if (wheel.status === "matched") {
    const ticks = wheel.statusTicks + 1;
    return ticks >= FLUTE_WHEEL_STATUS_TICKS
      ? closeWheel()
      : {
          ...base,
          puzzleArea: { ...(base.puzzleArea ?? {}), fluteWheel: { ...wheel, statusTicks: ticks } },
        };
  }
  const fluteBonus = fluteTierBonuses(state);
  if (wheel.status === "wrong") {
    const ticks = wheel.statusTicks + 1;
    const nextWheel: FluteWheelState =
      ticks >= fluteBonus.wheelWrongTicks
        ? { ...wheel, entered: [], status: "listening", statusTicks: 0 }
        : { ...wheel, statusTicks: ticks };
    return { ...base, puzzleArea: { ...(base.puzzleArea ?? {}), fluteWheel: nextWheel } };
  }

  let note =
    input.choose !== undefined && input.choose !== previous.choose
      ? chooseToDirection(input.choose)
      : undefined;
  if (note === undefined) {
    if (input.move.y < -0.5 && previous.move.y >= -0.5) note = "up";
    else if (input.move.x > 0.5 && previous.move.x <= 0.5) note = "right";
    else if (input.move.y > 0.5 && previous.move.y <= 0.5) note = "down";
    else if (input.move.x < -0.5 && previous.move.x >= -0.5) note = "left";
  }
  if (note === undefined) return base;

  const entered = [...wheel.entered, note];
  const bell = area.puzzles?.bells?.find((item) => item.id === wheel.bellId);
  let nextWheel: FluteWheelState = {
    ...wheel,
    entered,
    lastNote: note,
    noteSeq: wheel.noteSeq + 1,
  };
  let solvedBells = base.puzzleArea?.solvedBells;

  if (bell !== undefined && entered.length >= bell.sequence.length) {
    const seqLen = bell.sequence.length;
    const tailStart = entered.length - seqLen;
    const matched = bell.sequence.every(
      (expected, index) => entered[tailStart + index] === expected,
    );
    if (matched) {
      nextWheel = { ...nextWheel, status: "matched", statusTicks: 0 };
      if (!(solvedBells ?? []).includes(bell.id)) solvedBells = [...(solvedBells ?? []), bell.id];
    } else if (entered.length >= seqLen + fluteBonus.wheelForgiveness) {
      nextWheel = { ...nextWheel, status: "wrong", statusTicks: 0 };
    }
  }

  const updated: State = {
    ...base,
    puzzleArea: {
      ...(base.puzzleArea ?? {}),
      fluteWheel: nextWheel,
      recentChime: { note, tick: base.tick },
      ...(solvedBells === undefined ? {} : { solvedBells }),
    },
  };
  return nextWheel.status === "matched" ? evaluatePuzzleGoals(world, area, updated) : updated;
}
