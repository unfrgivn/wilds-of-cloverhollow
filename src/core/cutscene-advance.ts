import {
  addEffect, applyDespawnTemp, applyFlagStep, applySpawnTemp, canonicalActorKey,
  dominantDirection, getActorFacing, getActorPosition, moveActorTo, resolveCameraTarget,
  setActorFacing, setActorPose, withCutscene,
} from "./cutscene-actors";
import { stepDone, type OpenCutsceneKnot, type StepResult } from "./cutscene-types";
import type {
  CutsceneEmoteState, CutsceneStep, CutsceneStepProgress, State, World,
} from "./types";

export function advanceStep(
  world: World, state: State, step: CutsceneStep,
  progress: CutsceneStepProgress, openKnot: OpenCutsceneKnot,
): StepResult {
  const cs = state.cutscene;
  if (cs === undefined) return stepDone(state);
  if (step.type === "moveActor") {
    const pos = getActorPosition(world, state, step.actor);
    if (pos === undefined) return stepDone(state);
    const dx = step.to.x - pos.x;
    const dy = step.to.y - pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const currentFacing = getActorFacing(world, state, step.actor);
    if (dist <= step.speed) {
      const arrivalFacing = step.facing ?? dominantDirection(dx, dy, currentFacing);
      return stepDone(
        moveActorTo(world, state, step.actor, step.to, arrivalFacing, dist, dist > 0.0001),
      );
    }
    const ratio = step.speed / dist;
    const stepPoint = { x: pos.x + dx * ratio, y: pos.y + dy * ratio };
    const transitFacing = dominantDirection(dx, dy, currentFacing);
    const next = moveActorTo(world, state, step.actor, stepPoint, transitFacing, step.speed, true);
    return { state: next, progress: { kind: "move" }, done: false };
  }
  if (step.type === "face") {
    return stepDone(setActorFacing(world, state, step.actor, step.direction));
  }

  if (step.type === "pose") {
    if (step.ticks === undefined) {
      let next = setActorPose(state, step.actor, step.pose);
      if (step.effect !== undefined) {
        const at = getActorPosition(world, next, step.actor);
        if (at !== undefined) next = addEffect(next, step.effect, at);
      }
      return stepDone(next);
    }
    if (progress.kind === "idle") {
      let next = step.ticks > 0 ? setActorPose(state, step.actor, step.pose) : state;
      if (step.effect !== undefined) {
        const at = getActorPosition(world, next, step.actor);
        if (at !== undefined) next = addEffect(next, step.effect, at);
      }
      if (step.ticks <= 1) {
        if (step.ticks <= 0) next = setActorPose(next, step.actor, undefined);
        return stepDone(next);
      }
      return { state: next, progress: { kind: "ticks", elapsed: 1 }, done: false };
    }
    const elapsed = (progress.kind === "ticks" ? progress.elapsed : 0) + 1;
    if (elapsed >= step.ticks) return stepDone(setActorPose(state, step.actor, undefined));
    return { state, progress: { kind: "ticks", elapsed }, done: false };
  }

  if (step.type === "emote") {
    if (step.ticks <= 0) return stepDone(state);
    if (progress.kind === "idle") {
      const key = canonicalActorKey(state, step.actor);
      const created: CutsceneEmoteState = {
        actor: key, kind: step.kind, elapsed: 0, duration: step.ticks,
      };
      const emotes = [...cs.emotes.filter((item) => item.actor !== key), created];
      const next = withCutscene(state, { emotes });
      if (step.ticks <= 1) return stepDone(next);
      return { state: next, progress: { kind: "ticks", elapsed: 1 }, done: false };
    }
    const elapsed = (progress.kind === "ticks" ? progress.elapsed : 0) + 1;
    if (elapsed >= step.ticks) return stepDone(state);
    return { state, progress: { kind: "ticks", elapsed }, done: false };
  }

  if (step.type === "wait") {
    if (step.ticks <= 0) return stepDone(state);
    const elapsed = (progress.kind === "ticks" ? progress.elapsed : 0) + 1;
    if (elapsed >= step.ticks) return stepDone(state);
    return { state, progress: { kind: "ticks", elapsed }, done: false };
  }

  if (step.type === "cameraPan") {
    const fromX = progress.kind === "camera" ? progress.fromX : (cs.camera?.x ?? state.player.x);
    const fromY = progress.kind === "camera" ? progress.fromY : (cs.camera?.y ?? state.player.y);
    const fromZoom = progress.kind === "camera" ? progress.fromZoom : (cs.camera?.zoom ?? 1);
    const elapsed = (progress.kind === "camera" ? progress.elapsed : 0) + 1;
    const target = resolveCameraTarget(world, state, step.to);
    const targetZoom = step.zoom ?? 1;
    const t = step.ticks <= 0 ? 1 : Math.min(1, elapsed / step.ticks);
    const camera = {
      x: fromX + (target.x - fromX) * t, y: fromY + (target.y - fromY) * t,
      zoom: fromZoom + (targetZoom - fromZoom) * t,
    };
    const next = withCutscene(state, { camera });
    if (elapsed >= step.ticks) return stepDone(next);
    return {
      state: next, progress: { kind: "camera", elapsed, fromX, fromY, fromZoom }, done: false,
    };
  }

  if (step.type === "sfx") {
    return stepDone(withCutscene(state, { tickSfx: [...cs.tickSfx, step.cue] }));
  }
  if (step.type === "setFlag") {
    return stepDone(applyFlagStep(world, state, step.flag, step.value, step.scope));
  }
  if (step.type === "spawnTempActor") return stepDone(applySpawnTemp(world, state, step, true));
  if (step.type === "despawnTempActor") return stepDone(applyDespawnTemp(state, step, true));
  if (step.type === "propState") {
    return stepDone(withCutscene(state, {
      propOverrides: { ...cs.propOverrides, [step.propId]: step.state },
    }));
  }

  if (step.type === "sayKnot") {
    if (progress.kind === "dialogue" && progress.opened) return { state, progress, done: false };
    const opened = openKnot(world, state, step.knot);
    if (opened.dialogue === null) return stepDone(withCutscene(opened, { dialogueWaiting: false }));
    return {
      state: withCutscene(opened, { dialogueWaiting: true }),
      progress: { kind: "dialogue", opened: true }, done: false,
    };
  }

  if (step.steps.length === 0) return stepDone(state);
  const children: CutsceneStepProgress[] = progress.kind === "parallel"
    ? progress.children.slice() : step.steps.map(() => ({ kind: "idle" }));
  const doneFlags: boolean[] = progress.kind === "parallel"
    ? progress.done.slice() : step.steps.map(() => false);
  let current = state;
  for (let i = 0; i < step.steps.length; i += 1) {
    if (doneFlags[i]) continue;
    const childStep = step.steps[i];
    const childProgress = children[i] ?? { kind: "idle" };
    if (childStep === undefined) continue;
    const result = advanceStep(world, current, childStep, childProgress, openKnot);
    current = result.state;
    children[i] = result.progress;
    doneFlags[i] = result.done;
    if (current.cutscene?.dialogueWaiting === true) break;
  }
  const allDone = doneFlags.every(Boolean);
  return {
    state: current,
    progress: allDone ? { kind: "done" } : { kind: "parallel", children, done: doneFlags },
    done: allDone,
  };
}
