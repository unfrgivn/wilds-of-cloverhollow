import type {
  CutsceneScript, CutsceneStepProgress, CutsceneView, State, World,
} from "./types";

export const CUTSCENE_SKIP_HOLD_TICKS = 30;
export const CUTSCENE_LETTERBOX_TICKS = 12;
export const CUTSCENE_EFFECT_TICKS = 28;

export type OpenCutsceneKnot = (world: World, state: State, knot: string) => State;

export type StepResult = {
  state: State;
  progress: CutsceneStepProgress;
  done: boolean;
};

export const stepDone = (state: State): StepResult => ({
  state,
  progress: { kind: "done" },
  done: true,
});

export type FastForwardResult = {
  state: State;
  pausedAtDialogue: boolean;
  progress: CutsceneStepProgress;
};

export const ffDone = (state: State): FastForwardResult => ({
  state,
  pausedAtDialogue: false,
  progress: { kind: "done" },
});

export function isCutsceneSeen(state: State, id: string): boolean {
  return state.cutscenesSeen?.includes(id) === true;
}

export function completeWaitingDialogue(
  progress: CutsceneStepProgress,
): { progress: CutsceneStepProgress; completed: boolean; stepDone: boolean } {
  if (progress.kind === "dialogue" && progress.opened) {
    return { progress: { kind: "done" }, completed: true, stepDone: true };
  }
  if (progress.kind === "parallel") {
    const children = progress.children.slice();
    const done = progress.done.slice();
    let completed = false;
    for (let i = 0; i < children.length; i += 1) {
      if (done[i]) continue;
      const child = children[i];
      if (child === undefined) continue;
      const res = completeWaitingDialogue(child);
      if (res.completed) {
        children[i] = res.progress;
        if (res.stepDone) done[i] = true;
        completed = true;
        break;
      }
    }
    const allDone = done.every(Boolean);
    return {
      progress: allDone ? { kind: "done" } : { kind: "parallel", children, done },
      completed,
      stepDone: allDone,
    };
  }
  return { progress, completed: false, stepDone: progress.kind === "done" };
}

export function findTriggeredCutscene(
  world: World,
  previous: State,
  next: State,
): CutsceneScript | undefined {
  if (
    next.cutscene !== undefined ||
    next.battle !== null ||
    next.arcade !== null ||
    next.transition !== null ||
    next.finale !== null ||
    next.puzzleArea?.fluteWheel !== undefined
  ) {
    return undefined;
  }
  const scripts = Object.values(world.cutscenes).sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  for (const script of scripts) {
    const trigger = script.trigger;
    if (trigger === undefined || trigger.kind === "manual") continue;
    if (trigger.once !== false && isCutsceneSeen(next, script.id)) continue;
    const isBeforeKnot = trigger.kind === "before-knot";
    if (!isBeforeKnot && next.dialogue !== null) continue;
    const checkInk = isBeforeKnot ? previous.ink : next.ink;
    if (
      trigger.requiresVariable !== undefined &&
      world.storyVariable(checkInk, trigger.requiresVariable) !== true
    ) {
      continue;
    }
    if (
      trigger.forbidsVariable !== undefined &&
      world.storyVariable(checkInk, trigger.forbidsVariable) === true
    ) {
      continue;
    }
    if (trigger.kind === "before-knot") {
      if (
        next.area === trigger.area &&
        previous.dialogue === null &&
        next.dialogue !== null &&
        next.dialogue.knot === trigger.knot
      ) {
        return script;
      }
      continue;
    }
    if (trigger.kind === "after-knot") {
      if (
        next.area === trigger.area &&
        previous.dialogue !== null &&
        next.dialogue === null &&
        previous.dialogue.knot === trigger.knot
      ) {
        return script;
      }
      continue;
    }
    if (trigger.kind === "after-calm") {
      if (
        next.area === trigger.area &&
        previous.battle !== null &&
        previous.battle.phase === "reward" &&
        previous.battle.encore === undefined &&
        previous.battle.critterId === trigger.critter &&
        next.battle === null
      ) {
        return script;
      }
      continue;
    }
    if (trigger.kind === "on-variable") {
      if (
        next.area === trigger.area &&
        world.storyVariable(next.ink, trigger.variable) === true &&
        (world.storyVariable(previous.ink, trigger.variable) !== true ||
          previous.puzzleArea?.fluteWheel !== undefined ||
          previous.dialogue !== null)
      ) {
        return script;
      }
      continue;
    }
    if (trigger.kind === "area-enter") {
      const entered =
        (previous.tick === 0 && next.tick === 1) ||
        (previous.transition !== null && next.transition === null) ||
        (previous.area !== next.area && next.transition === null);
      if (next.area === trigger.area && entered) return script;
    }
  }
  return undefined;
}

export function cutsceneView(state: State): CutsceneView | null {
  const cs = state.cutscene;
  if (cs === undefined) return null;
  return {
    id: cs.id,
    tick: cs.tick,
    stepIndex: cs.stepIndex,
    letterbox: Math.min(1, cs.tick / CUTSCENE_LETTERBOX_TICKS),
    camera: cs.camera,
    tempActors: cs.tempActors,
    actorOverrides: cs.actorOverrides,
    emotes: cs.emotes,
    effects: cs.effects,
    propOverrides: cs.propOverrides,
    skipProgress: Math.min(1, cs.cancelHoldTicks / CUTSCENE_SKIP_HOLD_TICKS),
    dialogueActive: state.dialogue !== null,
  };
}
