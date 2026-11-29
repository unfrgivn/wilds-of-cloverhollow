import { element, setAttribute, setText, svgElement } from "./dom";
import {
  adaptHintForInputMode, chainIcon, clamp01, echoChimeMeta, GRADE_GAP, gradeLabels,
  peekabooEyesIcon, peekabooLabels, peekabooStarIcon, PUFF_GAP, PUFF_SPACING, renderGrade,
  resolveCheckPointerDirection, starIcon, SWOOSH_CYCLES, swooshIcon, tracePathData,
  type BattleCheckView, type TimingGrade,
} from "./battle-checks-helpers";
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
  adaptHintForInputMode, bindAccessibleActionButton, chainIcon, clamp01, createClassicBattleChecks,
  echoChimeMeta, GRADE_GAP, gradeLabels, isClassicCheckView, peekabooEyesIcon, peekabooLabels,
  peekabooStarIcon, PUFF_GAP, PUFF_SPACING, renderGrade, resolveCheckPointerDirection,
  spinSnagButtonLabel, starIcon, SWOOSH_CYCLES, swooshIcon, tracePathData, whackKeyCap,
  type BattleCheckV2View, type BattleCheckView, type ClassicBattleCheckView, type TimingGrade,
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

  const traceLayer = element("div", "battle-trace");
  const traceSvg = svgElement("svg", "battle-trace-svg");
  traceSvg.setAttribute("aria-hidden", "true");
  const tracePath = svgElement("path", "battle-trace-path");
  const tracePaint = svgElement("path", "battle-trace-paint");
  // The paint goes over the purple scribble: Fae paints it back.
  traceSvg.append(tracePath, tracePaint);
  const traceDots = element("div", "battle-trace-dots");
  const traceBrush = element("div", "battle-trace-brush");
  const traceDry = element("div", "battle-trace-dry");
  traceLayer.append(traceSvg, traceDots, traceBrush, traceDry);

  // Peekaboo (Milestone 81): status sticker with SVG eyes above a cream
  // progress bar filling left-to-right toward a gold star, plus peek dots.
  const peekabooLayer = element("div", "battle-peekaboo");
  const peekabooBadge = element("div", "battle-peekaboo-badge");
  const peekabooEyes = peekabooEyesIcon();
  const peekabooStatusLabel = element("span", "battle-peekaboo-status");
  peekabooStatusLabel.setAttribute("role", "status");
  peekabooStatusLabel.setAttribute("aria-live", "polite");
  peekabooStatusLabel.setAttribute("aria-atomic", "true");
  peekabooBadge.append(peekabooEyes, peekabooStatusLabel);
  const peekabooTrack = element("div", "battle-peekaboo-track");
  const peekabooFill = element("div", "battle-peekaboo-fill");
  peekabooTrack.append(peekabooFill);
  const peekabooStar = peekabooStarIcon();
  const peekabooDots = element("div", "battle-peekaboo-dots");
  peekabooLayer.append(peekabooBadge, peekabooTrack, peekabooStar, peekabooDots);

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

  // Echo chime board: note progress dots, phase pill, timer bar, and four
  // directional chime stickers.
  const echoLayer = element("div", "battle-echo");
  const echoHead = element("div", "battle-echo-head");
  const echoDots = element("div", "battle-echo-dots");
  const echoPhase = element("span", "battle-echo-phase");
  echoPhase.setAttribute("role", "status");
  echoPhase.setAttribute("aria-live", "polite");
  echoPhase.setAttribute("aria-atomic", "true");
  echoHead.append(echoDots, echoPhase);
  const echoTimer = element("div", "battle-echo-timer");
  const echoTimeFill = element("div", "battle-echo-time-fill");
  echoTimer.append(echoTimeFill);
  const echoPad = element("div", "battle-echo-pad");
  const echoChimeButtons: HTMLButtonElement[] = echoChimeMeta.map((meta) => {
    const button = element("button", `battle-echo-chime battle-echo-chime-${meta.key}`);
    button.type = "button";
    button.dataset.note = String(meta.note);
    button.setAttribute("aria-label", `${meta.label} chime (${meta.dir})`);
    const arrow = element("span", "battle-echo-arrow");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = meta.arrow;
    const name = element("span", "battle-echo-name");
    name.textContent = meta.label;
    button.append(arrow, name);
    bindAccessibleActionButton(button, () => echoNoteHandler(meta.note));
    echoPad.append(button);
    return button;
  });
  echoLayer.append(echoHead, echoTimer, echoPad);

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
  const grade = element("div", "battle-grade");
  grade.setAttribute("role", "status");
  grade.setAttribute("aria-live", "polite");
  grade.setAttribute("aria-atomic", "true");
  grade.hidden = true;
  const hide = (node: HTMLElement | SVGSVGElement, hidden: boolean): void => {
    node.style.display = hidden ? "none" : "";
  };
  for (const node of [traceLayer, peekabooLayer, echoLayer, hint]) hide(node, true);
  root.append(
    ...classicChecks.layers,
    traceLayer,
    peekabooLayer,
    tapStage,
    echoLayer,
    hint,
    grade,
  );
  const peekDotNodes: HTMLElement[] = [];
  const echoDotNodes: HTMLElement[] = [];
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
      hide(traceLayer, view?.kind !== "trace");
      hide(peekabooLayer, view?.kind !== "peekaboo");
      hide(echoLayer, view?.kind !== "echo");
      hide(hint, view?.hint === null || view === null);
      const isClassic = view !== null && isClassicCheckView(view);
      const isV2 = view !== null &&
        (view.kind === "which-one" || view.kind === "whack" || view.kind === "spin-snag");
      if (!isClassic) classicChecks.render(null, () => undefined);
      if (!isV2) checksV2.render(null, () => undefined, inputMode);
      if (view === null) {
        grade.hidden = true;
        return;
      }
      if (view.hint !== null) {
        setText(hint, adaptHintForInputMode(view.hint, inputMode));
        hint.style.left = `${view.hintAt.x}px`;
        hint.style.top = `${view.hintAt.y}px`;
      }
      if (isV2) {
        checksV2.render(view, (g, gx, gy) => renderGrade(grade, g, gx, gy), inputMode);
        return;
      }
      if (isClassic) {
        classicChecks.render(view, (g, gx, gy) => renderGrade(grade, g, gx, gy));
        return;
      }
      if (view.kind === "trace") {
        const { rect } = view;
        traceLayer.style.left = `${rect.x}px`;
        traceLayer.style.top = `${rect.y}px`;
        traceLayer.style.width = `${rect.width}px`;
        traceLayer.style.height = `${rect.height}px`;
        traceSvg.setAttribute("viewBox", "0 0 1000 1000");
        tracePath.setAttribute("d", tracePathData(view.points));
        // Painted from the start through every point reached, up to the brush.
        const painted = tracePathData([
          ...view.points.slice(0, Math.max(1, view.checkpoint)),
          view.brush,
        ]);
        tracePaint.setAttribute("d", painted);
        while (traceDots.children.length < view.points.length)
          traceDots.append(element("span", "battle-trace-dot"));
        // A shorter scribble after a longer one leaves no stale dots behind.
        while (traceDots.children.length > view.points.length)
          traceDots.lastElementChild?.remove();
        [...traceDots.querySelectorAll<HTMLElement>(".battle-trace-dot")].forEach((dot, index) => {
          const point = view.points[index];
          if (point === undefined) return;
          dot.style.left = `${point.x / 10}%`;
          dot.style.top = `${point.y / 10}%`;
          dot.classList.toggle("is-next", index === view.checkpoint);
          dot.classList.toggle("is-hit", view.results[index] === "hit");
          dot.classList.toggle("is-miss", view.results[index] === "miss");
        });
        traceBrush.style.left = `${view.brush.x / 10}%`;
        traceBrush.style.top = `${view.brush.y / 10}%`;
        traceDry.style.setProperty("--dry", String(view.dry));
        // On the notched phone the HUD occupies the band immediately above the
        // square, so a completed grade hangs just inside the paper, not over
        // the calm meter.
        renderGrade(grade, view.grade, rect.x + rect.width / 2, rect.y + 52);
      } else if (view.kind === "peekaboo") {
        const { x, y, width, height } = view.track;
        setAttribute(peekabooBadge, "data-status", view.status);
        setText(peekabooStatusLabel, peekabooLabels[view.status]);
        peekabooBadge.style.setProperty("--peekaboo-x", `${x}px`);
        peekabooBadge.style.top = `${y - height / 2 - 6}px`;
        peekabooTrack.style.left = `${x}px`;
        peekabooTrack.style.top = `${y}px`;
        peekabooTrack.style.width = `${width}px`;
        peekabooTrack.style.height = `${height}px`;
        peekabooFill.style.width = `${clamp01(view.progress) * 100}%`;
        const starSize = Math.round(Math.max(24, height * 1.7));
        setAttribute(peekabooStar, "width", String(starSize));
        setAttribute(peekabooStar, "height", String(starSize));
        peekabooStar.style.left = `${x + width / 2}px`;
        peekabooStar.style.top = `${y}px`;
        while (peekDotNodes.length < view.peeks.length) {
          const dot = element("span", "battle-peekaboo-dot");
          peekabooDots.append(dot);
          peekDotNodes.push(dot);
        }
        peekDotNodes.forEach((dot, index) => {
          const state = view.peeks[index];
          dot.hidden = state === undefined;
          if (state === undefined) return;
          dot.classList.toggle("is-cleared", state === "cleared");
          dot.classList.toggle("is-spotted", state === "spotted");
          dot.style.left = `${x + (index - (view.peeks.length - 1) / 2) * PUFF_SPACING}px`;
          dot.style.top = `${y + height / 2 + 8}px`;
        });
        renderGrade(grade, view.grade, x, y + height / 2 + 54);
      } else {
        echoLayer.style.left = `${view.x}px`;
        echoLayer.style.setProperty("--echo-y", `${view.y}px`);
        setAttribute(echoLayer, "data-phase", view.phase);
        setText(echoPhase, view.phase === "demo" ? "LISTEN..." : "YOUR TURN!");
        echoTimer.classList.toggle("is-active", view.phase === "input");
        echoTimeFill.style.width = `${(view.phase === "input" ? clamp01(view.time) : 1) * 100}%`;
        while (echoDotNodes.length < view.sequence.length) {
          const dot = element("span", "battle-echo-dot");
          echoDots.append(dot);
          echoDotNodes.push(dot);
        }
        while (echoDotNodes.length > view.sequence.length) {
          echoDotNodes.pop()?.remove();
        }
        echoDotNodes.forEach((dot, index) => {
          const result = view.results[index] ?? "pending";
          const note = view.sequence[index] ?? 0;
          const isDemoLit = view.phase === "demo" && index === view.demoIndex;
          const isCurrent = view.phase === "input" && index === view.entered &&
            result === "pending";
          setAttribute(dot, "data-note", isDemoLit ? String(note) : "");
          dot.classList.toggle("is-demo", isDemoLit);
          dot.classList.toggle("is-current", isCurrent);
          dot.classList.toggle("is-hit", result === "hit");
          dot.classList.toggle("is-miss", result === "miss");
          setText(dot, result === "hit" ? "✓" : result === "miss" ? "×" : "");
        });
        echoChimeButtons.forEach((button, index) => {
          button.classList.toggle("is-lit", view.litNote === index);
        });
        renderGrade(grade, view.grade, view.x, Math.max(132, view.y - 68));
      }
    },
  };
}
