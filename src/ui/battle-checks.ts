import { element, setAttribute, setStyle, setText } from "./dom";
import {
  adaptHintForInputMode, chainIcon, clamp01, echoChimeMeta, GRADE_GAP, gradeLabels,
  peekabooEyesIcon, peekabooLabels, peekabooStarIcon, PUFF_GAP, PUFF_SPACING, renderGrade,
  resolveCheckPointerDirection, starIcon, SWOOSH_CYCLES, swooshIcon, tracePathData,
  type BattleCheckView, type TimingGrade,
} from "./battle-checks-helpers";
import {
  battleCheckKindTag, createMidBattleChecks, isMidCheckView, type MidBattleCheckView,
} from "./battle-checks-mid";
import {
  createClassicBattleChecks, isClassicCheckView, type ClassicBattleCheckView,
} from "./battle-checks-modes";
import {
  createBattleChecksV2, spinSnagButtonLabel, whackKeyCap, type BattleCheckV2View,
} from "./battle-checks-v2";
import { bindAccessibleActionButton } from "./battle-checks-v2-meta";
import type { HudInputMode } from "./hud-hints";
import {
  bindPointerHold, bindPointerMoveHold, isConfirmCheckKind, isDirectionalCheckKind,
} from "./pointer-hold";
import type { EchoNote, Point } from "../core";

export {
  adaptHintForInputMode, battleCheckKindTag, bindAccessibleActionButton, chainIcon, clamp01,
  createClassicBattleChecks, createMidBattleChecks, echoChimeMeta, GRADE_GAP, gradeLabels,
  isClassicCheckView, isMidCheckView, peekabooEyesIcon, peekabooLabels, peekabooStarIcon, PUFF_GAP,
  PUFF_SPACING, renderGrade, resolveCheckPointerDirection, spinSnagButtonLabel, starIcon,
  SWOOSH_CYCLES, swooshIcon, tracePathData, whackKeyCap, type BattleCheckV2View,
  type BattleCheckView, type ClassicBattleCheckView, type MidBattleCheckView, type TimingGrade,
};

/** The complete check overlay, kept in one fixed DOM layer above the scene. */
export function createBattleCheck(root: HTMLElement): {
  render: (view: BattleCheckView | null, inputMode?: HudInputMode) => void;
  onEchoNote: (callback: (note: EchoNote) => void) => void;
  onConfirmHold: (callback: (held: boolean) => void) => void;
  onDirectionHold: (callback: (dir: Point) => void) => void;
  onCheckChoice: (callback: (index: number) => void) => void;
  onSpinArrow: (callback: (dir: Point) => void) => void;
  onSnagConfirm: (callback: () => void) => void;
  onSpinPointer: (callback: (phase: "down" | "move" | "up", event: PointerEvent) => void) => void;
} {
  let echoNoteHandler: (note: EchoNote) => void = () => undefined;
  let confirmHoldHandler: (held: boolean) => void = () => undefined;
  let directionHoldHandler: (dir: Point) => void = () => undefined;
  let checkChoiceHandler: (index: number) => void = () => undefined;
  let spinArrowHandler: (dir: Point) => void = () => undefined;
  let snagConfirmHandler: () => void = () => undefined;
  let spinPointerHandler: (phase: "down" | "move" | "up", event: PointerEvent) => void =
    () => undefined;
  let activeView: BattleCheckView | null = null;
  let confirmActive = false;
  let directionalActive = false;

  const classicChecks = createClassicBattleChecks();
  const midChecks = createMidBattleChecks((note) => echoNoteHandler(note));

  const tapStage = element("div", "battle-check-tap");
  tapStage.setAttribute("aria-hidden", "true");
  tapStage.hidden = true;
  const confirmHold = bindPointerHold(
    tapStage,
    (held) => confirmHoldHandler(held),
    () => confirmActive,
  );
  const dirHold = bindPointerMoveHold(
    tapStage,
    (dir) => directionHoldHandler(dir),
    (clientX, clientY) => resolveCheckPointerDirection(activeView, clientX, clientY),
    () => directionalActive,
  );

  const checksV2 = createBattleChecksV2(root, {
    onChooseSlot: (slot) => checkChoiceHandler(slot),
    onWhackSlot: (slotIndex) => checkChoiceHandler(slotIndex),
    onSpinArrow: (dir) => spinArrowHandler(dir),
    onSnagConfirm: () => snagConfirmHandler(),
    onSpinPointer: (phase, event) => spinPointerHandler(phase, event),
  });

  const hint = element("div", "battle-check-hint");
  hint.setAttribute("aria-live", "polite");
  hint.setAttribute("aria-atomic", "true");
  const hintTag = element("span", "battle-check-kind-tag");
  hintTag.setAttribute("aria-hidden", "true");
  const hintText = element("span", "battle-check-hint-text");
  hint.append(hintTag, hintText);
  setStyle(hint, "display", "none");

  const grade = element("div", "battle-grade");
  grade.setAttribute("role", "status");
  grade.setAttribute("aria-live", "polite");
  grade.setAttribute("aria-atomic", "true");
  grade.hidden = true;

  root.append(...classicChecks.layers, tapStage, ...midChecks.layers, hint, grade);

  const showGrade = (g: TimingGrade | null, gx: number, gy: number): void => {
    renderGrade(grade, g, gx, gy);
  };

  return {
    onEchoNote: (callback) => { echoNoteHandler = callback; },
    onConfirmHold: (callback) => { confirmHoldHandler = callback; },
    onDirectionHold: (callback) => { directionHoldHandler = callback; },
    onCheckChoice: (callback) => { checkChoiceHandler = callback; },
    onSpinArrow: (callback) => { spinArrowHandler = callback; },
    onSnagConfirm: (callback) => { snagConfirmHandler = callback; },
    onSpinPointer: (callback) => { spinPointerHandler = callback; },
    render: (view, inputMode = "keyboard") => {
      activeView = view;
      confirmActive = view !== null && isConfirmCheckKind(view.kind) && view.grade === null;
      directionalActive =
        view !== null && isDirectionalCheckKind(view.kind) && view.grade === null;
      tapStage.hidden = !confirmActive && !directionalActive;
      if (!confirmActive) confirmHold.release();
      if (!directionalActive) dirHold.release();
      else dirHold.refresh();

      setStyle(hint, "display", view === null || view.hint === null ? "none" : "");
      const isClassic = view !== null && isClassicCheckView(view);
      const isMid = view !== null && isMidCheckView(view);
      const isV2 = view !== null &&
        (view.kind === "which-one" || view.kind === "whack" || view.kind === "spin-snag");
      if (!isClassic) classicChecks.render(null, () => undefined);
      if (!isMid) midChecks.render(null, () => undefined);
      if (!isV2) checksV2.render(null, () => undefined, inputMode);
      if (view === null) {
        grade.hidden = true;
        return;
      }
      if (view.hint !== null) {
        setAttribute(hint, "data-check-kind", view.kind);
        setText(hintTag, battleCheckKindTag(view.kind));
        setText(hintText, adaptHintForInputMode(view.hint, inputMode));
        setStyle(hint, "left", `${view.hintAt.x}px`);
        setStyle(hint, "top", `${view.hintAt.y}px`);
      }
      if (isV2) {
        checksV2.render(view, showGrade, inputMode);
      } else if (isClassic) {
        classicChecks.render(view, showGrade);
      } else if (isMid) {
        midChecks.render(view, showGrade);
      }
    },
  };
}
