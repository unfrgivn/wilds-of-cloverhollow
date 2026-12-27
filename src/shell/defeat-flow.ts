import {
  blankInput, respawnAtSafeSpot, type ActionFrame, type State, type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import type { MinigameRecords } from "../platform/minigame-records";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { defeatOptionsReady } from "../render/battle-defeat";
import {
  createBattleDefeat, type BattleDefeatOverlay, type DefeatChoiceId,
} from "../ui/battle-defeat";
import {
  battleDefeatCoachTip, defeatEffectForTransition, defeatFlow, defeatInputFromFrames,
  defeatResumeDetail, type DefeatAction, type DefeatInput, type DefeatResult,
} from "./defeat-flow-logic";
import type { TitleMode } from "./title-flow";

export {
  battleDefeatCoachTip, defeatEffectForTransition, defeatFlow, defeatInputFromFrames,
  defeatResumeDetail, type DefeatAction, type DefeatInput, type DefeatResult,
};

export type DefeatControllerDeps = {
  world: World;
  overlay?: BattleDefeatOverlay;
  tip?: ((world: World, critterId: string | null) => string) | undefined;
  uiRoot?: HTMLElement;
  getState: () => State;
  applyState: (next: State) => void;
  createFreshState: () => State;
  lastSaved: () => State | null;
  minigameRecords?: () => MinigameRecords;
  isReducedMotion?: () => boolean;
  isQaRestricted: () => boolean;
  isTitleOpen: () => boolean;
  isQaOverlayOpen: () => boolean;
  resetQa: () => void;
  onResume: (areaChanged: boolean) => void;
  openTitle: (mode: Exclude<TitleMode, "confirm">, frame: ActionFrame) => void;
  playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  swallowFromFrame: (frame: ActionFrame) => void;
  invalidate: () => void;
};

export type DefeatController = {
  reset: () => void;
  step: (frame: ActionFrame, stepCoreBlank: () => void) => void;
  choose: (id: DefeatChoiceId) => void;
  render: (reducedMotion?: boolean) => void;
};

export function createDefeatController(deps: DefeatControllerDeps): DefeatController {
  const overlay =
    deps.overlay ??
    (deps.uiRoot !== undefined ? createBattleDefeat(deps.uiRoot) : undefined);
  if (overlay === undefined) {
    throw new Error("createDefeatController requires overlay or uiRoot");
  }
  const checkReducedMotion = deps.isReducedMotion ?? isReducedMotionActive;
  let selected: DefeatChoiceId = "resume";
  let previousFrame: ActionFrame = blankInput();
  let wasReady = false;

  const reset = (): void => {
    selected = "resume";
    previousFrame = blankInput();
    wasReady = false;
  };

  const applyDecision = (input: DefeatInput, sourceFrame: ActionFrame | null): void => {
    const beforeSelected = selected;
    const result = defeatFlow(selected, input);
    selected = result.selected;
    const effect = defeatEffectForTransition(beforeSelected, result);
    if (effect !== null) {
      deps.playEffect(effect);
      if (effect === "title-start") deps.lightHaptic();
    }
    if (result.action === "resume") {
      const current = deps.getState();
      const saved = deps.isQaRestricted() ? null : deps.lastSaved();
      const next = saved ?? respawnAtSafeSpot(deps.world, current);
      const areaChanged = next.area !== current.area;
      deps.applyState(next);
      reset();
      if (sourceFrame !== null) deps.swallowFromFrame(sourceFrame);
      deps.onResume(areaChanged);
      return;
    }
    if (result.action === "title") {
      deps.resetQa();
      const saved = deps.lastSaved();
      const next = saved ?? deps.createFreshState();
      deps.applyState(next);
      reset();
      if (sourceFrame !== null) deps.swallowFromFrame(sourceFrame);
      deps.openTitle(saved !== null ? "continue" : "fresh", sourceFrame ?? blankInput());
      return;
    }
    if (beforeSelected !== selected) deps.invalidate();
  };

  const step = (frame: ActionFrame, stepCoreBlank: () => void): void => {
    stepCoreBlank();
    const battle = deps.getState().battle;
    if (battle === null || battle.phase !== "rest") {
      reset();
      return;
    }
    const ready = defeatOptionsReady(battle.phaseTicks, checkReducedMotion());
    if (!ready) {
      wasReady = false;
      previousFrame = frame;
      return;
    }
    if (!wasReady) {
      wasReady = true;
      selected = "resume";
      previousFrame = frame;
      deps.invalidate();
      return;
    }
    const input = defeatInputFromFrames(frame, previousFrame);
    previousFrame = frame;
    applyDecision(input, frame);
  };

  const choose = (id: DefeatChoiceId): void => {
    if (deps.isTitleOpen() || deps.isQaOverlayOpen()) return;
    const battle = deps.getState().battle;
    if (battle === null || battle.phase !== "rest") return;
    if (!defeatOptionsReady(battle.phaseTicks, checkReducedMotion())) return;
    applyDecision(
      { up: false, down: false, left: false, right: false, confirm: false, choose: id },
      null,
    );
  };

  overlay.onChoose(choose);

  const render = (reducedMotion = checkReducedMotion()): void => {
    const state = deps.getState();
    const battle = state.battle;
    const visible =
      !deps.isTitleOpen() && !deps.isQaOverlayOpen() &&
      battle !== null && battle.phase === "rest" &&
      defeatOptionsReady(battle.phaseTicks, reducedMotion);
    if (!visible) {
      overlay.render({ visible: false, message: "", selected, resumeDetail: "", tip: "" });
      return;
    }
    const saved = deps.isQaRestricted() ? null : deps.lastSaved();
    overlay.render({
      visible: true,
      message: battle.message,
      selected,
      resumeDetail: defeatResumeDetail(deps.world, state, saved, deps.minigameRecords?.()),
      tip: (deps.tip ?? battleDefeatCoachTip)(deps.world, state.battle?.critterId ?? null),
    });
  };

  return { reset, step, choose, render };
}
