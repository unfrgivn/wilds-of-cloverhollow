import type { Area, State, World } from "./types";
import { fluteTierBonuses } from "./workbench";
import { frozenBase, openFluteWheel, stepFluteWheel } from "./puzzles-flute";
import { stepLassoSwing, triggerLasso } from "./puzzles-lasso";
import {
  availableHoldCompanion, evaluatePuzzleGoals, facingBetween, mirrorOrientation,
  nearbyResonanceBell, nudgeOutOfUnlitGaps, pruneAreaState, resetPushable, rotateOrientation,
  targetPuzzleAction, type AreaPuzzleState, type PuzzleActionTarget,
} from "./puzzles-queries";

export function applyPuzzleConfirm(
  world: World, area: Area, state: State, input: State["previousInput"], action: PuzzleActionTarget,
): State {
  if (action.kind === "reset-pushable") return resetPushable(world, area, state, input, action.id);
  if (action.kind === "play-bell") {
    const bell = area.puzzles?.bells?.find((item) => item.id === action.id);
    return bell === undefined ? state : openFluteWheel(state, input, bell);
  }

  if (action.kind === "look-bell") {
    const knot = area.puzzles?.bells?.find((item) => item.id === action.id)?.fluteless;
    return knot === undefined ? state : {
      ...frozenBase(state, input),
      puzzleArea: { ...(state.puzzleArea ?? {}), pendingKnot: knot },
    };
  }

  if (action.kind === "rotate-mirror") {
    const mirror = area.puzzles?.mirrors?.find((item) => item.id === action.id);
    if (mirror === undefined) return state;
    const rotated = rotateOrientation(mirrorOrientation(area, state, mirror));
    return evaluatePuzzleGoals(world, area, {
      ...frozenBase(state, input),
      puzzleArea: {
        ...(state.puzzleArea ?? {}),
        mirrors: { ...(state.puzzleArea?.mirrors ?? {}), [mirror.id]: rotated },
      },
    });
  }

  const plate = area.puzzles?.plates?.find((item) => item.id === action.id);
  if (plate === undefined) return state;

  if (action.kind === "release-plate") {
    const held = { ...(state.puzzleArea?.heldPlates ?? {}) };
    delete held[plate.id];
    const nextPuzzleArea: AreaPuzzleState = { ...(state.puzzleArea ?? {}) };
    if (Object.keys(held).length === 0) delete nextPuzzleArea.heldPlates;
    else nextPuzzleArea.heldPlates = held;
    return { ...frozenBase(state, input), puzzleArea: pruneAreaState(nextPuzzleArea) };
  }

  const companion = availableHoldCompanion(state, plate);
  if (companion === undefined) return state;
  const platePoint = { x: plate.x, y: plate.y };
  const party = state.party.map((member) =>
    member.id === companion.id
      ? {
          ...member,
          x: platePoint.x,
          y: platePoint.y,
          facing: facingBetween(platePoint, state.player),
          motion: { ...member.motion, moving: false },
          trail: [platePoint],
        }
      : member,
  );
  return evaluatePuzzleGoals(world, area, {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party,
    puzzleArea: {
      ...(state.puzzleArea ?? {}),
      heldPlates: { ...(state.puzzleArea?.heldPlates ?? {}), [plate.id]: companion.id },
    },
  });
}

export function tryPuzzleConfirm(
  world: World, area: Area, state: State, input: State["previousInput"],
): State | undefined {
  const action = targetPuzzleAction(world, state);
  return action === undefined ? undefined : applyPuzzleConfirm(world, area, state, input, action);
}

export function stepPuzzleIntercept(
  world: World, area: Area, solidFor: (targetState: State, excludeId?: string) => Area,
  state: State, input: State["previousInput"],
): State | undefined {
  if (state.transition !== null) return undefined;
  if (state.puzzleArea?.fluteWheel !== undefined) return stepFluteWheel(world, area, state, input);
  if (state.puzzleArea?.lasso?.kind === "swing") {
    return stepLassoSwing(world, area, solidFor(state), state, input);
  }
  if (state.finale !== null) return undefined;

  const lanternEdge = input.lantern === true && state.previousInput.lantern !== true;
  if (lanternEdge && world.storyVariable(state.ink, "has_lantern") === true) {
    const toggled: State = {
      ...state, tick: state.tick + 1, lantern: !state.lantern, previousInput: { ...input },
    };
    if (area.puzzles === undefined) return toggled;
    return toggled.lantern
      ? evaluatePuzzleGoals(world, area, toggled)
      : nudgeOutOfUnlitGaps(world, area, solidFor(toggled), toggled);
  }
  const fluteEdge = input.flute === true && state.previousInput.flute !== true;
  if (fluteEdge && world.storyVariable(state.ink, "has_flute") === true) {
    const bell = nearbyResonanceBell(area, state.player, fluteTierBonuses(state).bellRadiusScale);
    return bell === undefined ? undefined : openFluteWheel(state, input, bell);
  }

  const lassoEdge = input.lasso === true && state.previousInput.lasso !== true;
  if (
    lassoEdge &&
    state.puzzleArea?.lasso === undefined &&
    world.storyVariable(state.ink, "has_lasso") === true
  ) {
    return triggerLasso(world, area, (excludeId) => solidFor(state, excludeId), state, input);
  }
  return undefined;
}
