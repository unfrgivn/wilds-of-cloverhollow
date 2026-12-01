import {
  cutsceneSpriteIds, finishCutscene, markCutsceneSeen, prepareTickCutscene, withCutscene,
} from "./cutscene-actors";
import { advanceStep } from "./cutscene-advance";
import { fastForwardCutscene, fastForwardStep } from "./cutscene-fastforward";
import {
  CUTSCENE_EFFECT_TICKS, CUTSCENE_LETTERBOX_TICKS, CUTSCENE_SKIP_HOLD_TICKS,
  completeWaitingDialogue, cutsceneView, ffDone, findTriggeredCutscene, isCutsceneSeen, stepDone,
  type FastForwardResult, type OpenCutsceneKnot, type StepResult,
} from "./cutscene-types";
import { haltedParty } from "./party";
import type { ActionFrame, CutsceneState, Event, State, World } from "./types";

export {
  CUTSCENE_EFFECT_TICKS, CUTSCENE_LETTERBOX_TICKS, CUTSCENE_SKIP_HOLD_TICKS,
  completeWaitingDialogue, cutsceneSpriteIds, cutsceneView, fastForwardCutscene, fastForwardStep,
  ffDone, findTriggeredCutscene, isCutsceneSeen, stepDone,
  type FastForwardResult, type OpenCutsceneKnot, type StepResult,
};

export function startCutscene(world: World, state: State, id: string): State {
  const script = world.cutscenes[id];
  if (
    script === undefined || state.cutscene !== undefined ||
    state.battle !== null || state.arcade !== null
  ) {
    return state;
  }
  if (script.steps.length === 0) {
    return {
      ...state,
      motion: { ...state.motion, moving: false },
      party: haltedParty(state.party),
      cutscenesSeen: markCutsceneSeen(state, id),
    };
  }
  const cutscene: CutsceneState = {
    id, tick: 0, stepIndex: 0, progress: { kind: "idle" }, camera: null,
    tempActors: [], actorOverrides: {}, emotes: [], effects: [], propOverrides: {},
    flags: {}, tickSfx: [], cancelHoldTicks: 0, dialogueWaiting: false,
  };
  return {
    ...state,
    motion: { ...state.motion, moving: false },
    party: haltedParty(state.party),
    cutscene,
  };
}

export function stepCutscene(
  world: World, state: State, input: ActionFrame, openKnot: OpenCutsceneKnot,
): { state: State; events: Event[] } {
  const cs = state.cutscene;
  if (cs === undefined) return { state, events: [] };
  const script = world.cutscenes[cs.id];
  if (script === undefined) return { state: finishCutscene(state, cs.id), events: [] };
  const nextCutscene = prepareTickCutscene(cs, input);
  const prepared: State = {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party: haltedParty(state.party),
    cutscene: nextCutscene,
  };
  if (nextCutscene.cancelHoldTicks >= CUTSCENE_SKIP_HOLD_TICKS) {
    return { state: fastForwardCutscene(world, prepared, script, openKnot), events: [] };
  }
  const step = script.steps[nextCutscene.stepIndex];
  if (step === undefined) return { state: finishCutscene(prepared, script.id), events: [] };
  const result = advanceStep(world, prepared, step, nextCutscene.progress, openKnot);
  if (result.done) {
    const nextIndex = nextCutscene.stepIndex + 1;
    if (nextIndex >= script.steps.length) {
      return { state: finishCutscene(result.state, script.id), events: [] };
    }
    return {
      state: withCutscene(result.state, { stepIndex: nextIndex, progress: { kind: "idle" } }),
      events: [],
    };
  }
  return { state: withCutscene(result.state, { progress: result.progress }), events: [] };
}

export function resumeCutsceneAfterDialogue(world: World, state: State): State {
  const cs = state.cutscene;
  if (cs === undefined || !cs.dialogueWaiting) return state;
  const script = world.cutscenes[cs.id];
  if (script === undefined) return finishCutscene(state, cs.id);
  const resolved = completeWaitingDialogue(cs.progress);
  if (resolved.stepDone) {
    const nextIndex = cs.stepIndex + 1;
    if (nextIndex >= script.steps.length) return finishCutscene(state, script.id);
    return withCutscene(state, {
      stepIndex: nextIndex, progress: { kind: "idle" }, dialogueWaiting: false,
    });
  }
  return withCutscene(state, { progress: resolved.progress, dialogueWaiting: false });
}
