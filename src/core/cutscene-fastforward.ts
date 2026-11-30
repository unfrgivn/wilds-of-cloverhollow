import {
  applyDespawnTemp, applyFlagStep, applySpawnTemp, dominantDirection, finishCutscene,
  getActorFacing, getActorPosition, moveActorTo, resolveCameraTarget, setActorFacing,
  setActorPose, withCutscene,
} from "./cutscene-actors";
import { ffDone, type FastForwardResult, type OpenCutsceneKnot } from "./cutscene-types";
import type { CutsceneScript, CutsceneStep, CutsceneStepProgress, State, World } from "./types";

/** Resolves a single cutscene step instantaneously during Hold-Cancel fast-forward. */
export function fastForwardStep(
  world: World,
  state: State,
  step: CutsceneStep,
  currentProgress: CutsceneStepProgress | undefined,
  openKnot: OpenCutsceneKnot,
): FastForwardResult {
  const cs = state.cutscene;
  if (cs === undefined || currentProgress?.kind === "done") return ffDone(state);

  if (step.type === "moveActor") {
    const pos = getActorPosition(world, state, step.actor);
    if (pos === undefined) return ffDone(state);
    const dx = step.to.x - pos.x;
    const dy = step.to.y - pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const facing =
      step.facing ?? dominantDirection(dx, dy, getActorFacing(world, state, step.actor));
    return ffDone(moveActorTo(world, state, step.actor, step.to, facing, dist, false));
  }

  if (step.type === "face") return ffDone(setActorFacing(world, state, step.actor, step.direction));
  if (step.type === "pose") {
    const pose = step.ticks === undefined ? step.pose : undefined;
    return ffDone(setActorPose(state, step.actor, pose));
  }
  if (step.type === "emote" || step.type === "wait" || step.type === "sfx") return ffDone(state);
  if (step.type === "cameraPan") {
    const target = resolveCameraTarget(world, state, step.to);
    const camera = { x: target.x, y: target.y, zoom: step.zoom ?? 1 };
    return ffDone(withCutscene(state, { camera }));
  }
  if (step.type === "setFlag") {
    return ffDone(applyFlagStep(world, state, step.flag, step.value, step.scope));
  }
  if (step.type === "spawnTempActor") return ffDone(applySpawnTemp(world, state, step, false));
  if (step.type === "despawnTempActor") return ffDone(applyDespawnTemp(state, step, false));
  if (step.type === "propState") {
    return ffDone(withCutscene(state, {
      propOverrides: { ...cs.propOverrides, [step.propId]: step.state },
    }));
  }

  if (step.type === "sayKnot") {
    const opened = openKnot(world, state, step.knot);
    if (opened.dialogue === null) return ffDone(withCutscene(opened, { dialogueWaiting: false }));
    return {
      state: withCutscene(opened, {
        dialogueWaiting: true,
        cancelHoldTicks: 0,
        emotes: [],
        effects: [],
      }),
      pausedAtDialogue: true,
      progress: { kind: "dialogue", opened: true },
    };
  }

  const children: CutsceneStepProgress[] =
    currentProgress?.kind === "parallel"
      ? currentProgress.children.slice()
      : step.steps.map(() => ({ kind: "idle" }));
  const doneFlags: boolean[] =
    currentProgress?.kind === "parallel"
      ? currentProgress.done.slice()
      : step.steps.map(() => false);
  let current = state;
  for (let i = 0; i < step.steps.length; i += 1) {
    if (doneFlags[i]) continue;
    const childStep = step.steps[i];
    if (childStep === undefined) continue;
    const res = fastForwardStep(world, current, childStep, children[i], openKnot);
    current = res.state;
    children[i] = res.progress;
    if (res.pausedAtDialogue) {
      return {
        state: current,
        pausedAtDialogue: true,
        progress: { kind: "parallel", children, done: doneFlags },
      };
    }
    doneFlags[i] = true;
  }
  return { state: current, pausedAtDialogue: false, progress: { kind: "done" } };
}

/** Fast-forwards an active cutscene to the next dialogue knot or cleanly finishes it. */
export function fastForwardCutscene(
  world: World,
  state: State,
  script: CutsceneScript,
  openKnot: OpenCutsceneKnot,
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  let current = withCutscene(state, { cancelHoldTicks: 0, emotes: [], effects: [] });
  for (let i = cs.stepIndex; i < script.steps.length; i += 1) {
    const step = script.steps[i];
    if (step === undefined) continue;
    const prevProgress = i === cs.stepIndex ? cs.progress : undefined;
    const res = fastForwardStep(world, current, step, prevProgress, openKnot);
    current = res.state;
    if (res.pausedAtDialogue) {
      return withCutscene(current, {
        stepIndex: i,
        progress: res.progress,
        cancelHoldTicks: 0,
        dialogueWaiting: true,
      });
    }
  }
  return finishCutscene(current, script.id);
}
