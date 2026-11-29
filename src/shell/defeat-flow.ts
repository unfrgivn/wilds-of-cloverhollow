import {
  blankInput,
  respawnAtSafeSpot,
  type ActionFrame,
  type State,
  type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import type { MinigameRecords } from "../platform/minigame-records";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { defeatOptionsReady } from "../render/battle-defeat";
import {
  createBattleDefeat,
  type BattleDefeatOverlay,
  type DefeatChoiceId,
} from "../ui/battle-defeat";
import { continueDetail, type TitleMode } from "./title-flow";

export type DefeatInput = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  choose?: DefeatChoiceId;
};

export type DefeatAction = DefeatChoiceId | null;

export type DefeatResult = {
  selected: DefeatChoiceId;
  action: DefeatAction;
};

export function defeatFlow(selected: DefeatChoiceId, input: DefeatInput): DefeatResult {
  if (input.choose !== undefined) {
    return { selected: input.choose, action: input.choose };
  }
  const picked: DefeatChoiceId =
    input.left || input.up
      ? "resume"
      : input.right || input.down
        ? "title"
        : selected;
  if (input.confirm) {
    return { selected: picked, action: picked };
  }
  return { selected: picked, action: null };
}

export function defeatInputFromFrames(
  frame: ActionFrame,
  previous: ActionFrame,
): DefeatInput {
  return {
    up: frame.move.y < -0.5 && previous.move.y >= -0.5,
    down: frame.move.y > 0.5 && previous.move.y <= 0.5,
    left: frame.move.x < -0.5 && previous.move.x >= -0.5,
    right: frame.move.x > 0.5 && previous.move.x <= 0.5,
    confirm: frame.confirm && !previous.confirm,
  };
}

export function defeatEffectForTransition(
  beforeSelected: DefeatChoiceId,
  after: DefeatResult,
): CompanionAudioEffect | null {
  if (after.action !== null) return "title-start";
  if (beforeSelected !== after.selected) return "title-move";
  return null;
}

const DEFAULT_DEFEAT_COACH_TIP =
  "Peek feelings with I, match counters to charge Together!, or pin Bubble Charm & Steady Star!";

function answerCommandLabel(world: Pick<World, "battle">, answer: string): string {
  if (answer === "soothe") return world.battle.commands.soothe.label;
  if (answer === "snack") return world.battle.commands.snack.label;
  return answer.length === 0 ? answer : `${answer.slice(0, 1).toUpperCase()}${answer.slice(1)}`;
}

/** Returns a spoiler-free Maddie coaching hint tailored to a critter's first feeling. */
export function battleDefeatCoachTip(
  world: Pick<World, "critters" | "battle">,
  critterId: string | null,
): string {
  if (critterId === null || critterId === "hooded-kid") return DEFAULT_DEFEAT_COACH_TIP;
  const firstFeeling = world.critters[critterId]?.feelings[0];
  if (firstFeeling === undefined) return DEFAULT_DEFEAT_COACH_TIP;
  const spec = world.battle.feelings[firstFeeling];
  if (spec === undefined) return DEFAULT_DEFEAT_COACH_TIP;
  const commandLabel = answerCommandLabel(world, spec.answer);
  return (
    `Match ${spec.label} with ${commandLabel} to charge Sparkle, ` +
    "or try Bubble Charm & Steady Star pins!"
  );
}

export function defeatResumeDetail(
  world: World,
  state: State,
  saved: State | null,
  records?: MinigameRecords,
): string {
  if (saved !== null) return continueDetail(world, saved, records);
  const areaName = world.areas[state.safeSpot.area]?.name ?? state.safeSpot.area;
  return `${areaName} · safe spot`;
}

export type DefeatControllerDeps = {
  world: World;
  overlay?: BattleDefeatOverlay;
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

  const applyDecision = (
    input: DefeatInput,
    sourceFrame: ActionFrame | null,
  ): void => {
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
      !deps.isTitleOpen() &&
      !deps.isQaOverlayOpen() &&
      battle !== null &&
      battle.phase === "rest" &&
      defeatOptionsReady(battle.phaseTicks, reducedMotion);
    if (!visible) {
      overlay.render({
        visible: false,
        message: "",
        selected,
        resumeDetail: "",
        tip: "",
      });
      return;
    }
    const saved = deps.isQaRestricted() ? null : deps.lastSaved();
    overlay.render({
      visible: true,
      message: battle.message,
      selected,
      resumeDetail: defeatResumeDetail(deps.world, state, saved, deps.minigameRecords?.()),
      tip: battleDefeatCoachTip(deps.world, state.battle?.critterId ?? null),
    });
  };

  return { reset, step, choose, render };
}
