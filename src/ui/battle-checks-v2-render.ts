import { applyAtlasCrop, type AtlasImage } from "./atlas";
import type { TimingGrade } from "./battle-checks-helpers";
import {
  bindAccessibleActionButton, clamp01, imageKey, SPIN_PETALS, spinSnagButtonLabel,
  type BattleCheckV2Callbacks, type BattleCheckV2View,
} from "./battle-checks-v2-meta";
import { element, place, setAttribute, setStyle, setText, svgElement } from "./dom";
import type { HudInputMode } from "./hud-hints";

export type GradeRenderer = (grade: TimingGrade | null, x: number, y: number) => void;
export type SpinSnagCheckView = Extract<BattleCheckV2View, { kind: "spin-snag" }>;

export type SpinSnagOverlay = {
  layer: HTMLElement;
  render: (
    view: SpinSnagCheckView,
    renderGrade: GradeRenderer,
    reduced: boolean,
    inputMode: HudInputMode,
  ) => void;
};

/** Applies an atlas crop to a check sprite slot only when its cache key changes. */
export function syncAtlasArt(
  node: HTMLElement,
  prevKey: string,
  art: AtlasImage | null,
): string {
  const nextKey = imageKey(art);
  if (prevKey === nextKey) return prevKey;
  if (art !== null) applyAtlasCrop(node, art);
  else setStyle(node, "background-image", "");
  return nextKey;
}

/** Mounts the Spin-Snag circular lasso pad DOM overlay, pointer capture, and render updater. */
export function createSpinSnagOverlay(
  callbacks: Pick<BattleCheckV2Callbacks, "onSpinArrow" | "onSnagConfirm" | "onSpinPointer">,
): SpinSnagOverlay {
  const layer = element("div", "battle-spin-snag");
  setStyle(layer, "display", "none");
  const spinHead = element("div", "battle-spin-snag-head");
  const spinBeads = element("div", "battle-spin-snag-beads");
  spinBeads.setAttribute("role", "progressbar");
  spinBeads.setAttribute("aria-valuemin", "0"); spinBeads.setAttribute("aria-valuemax", "1");
  spinBeads.setAttribute("aria-valuenow", "0");
  spinBeads.setAttribute("aria-valuetext", "0 of 1 spins");
  spinBeads.setAttribute("aria-label", "Lasso spin progress: 0 of 1");
  const spinBeadNodes: HTMLElement[] = [];
  const spinPhase = element("span", "battle-spin-snag-phase");
  spinPhase.setAttribute("role", "status");
  spinPhase.setAttribute("aria-live", "polite"); spinPhase.setAttribute("aria-atomic", "true");
  const spinTimer = element("div", "battle-spin-snag-timer");
  spinTimer.setAttribute("role", "progressbar");
  spinTimer.setAttribute("aria-valuemin", "0"); spinTimer.setAttribute("aria-valuemax", "100");
  spinTimer.setAttribute("aria-valuenow", "100");
  spinTimer.setAttribute("aria-valuetext", "100% time left");
  spinTimer.setAttribute("aria-label", "Spin time remaining");
  const spinTimeFill = element("div", "battle-spin-snag-time-fill");
  spinTimer.append(spinTimeFill);
  spinHead.append(spinBeads, spinPhase, spinTimer);

  const spinPad = element("div", "battle-spin-snag-pad");
  const spinCoil = element("span", "battle-spin-snag-coil");
  spinCoil.setAttribute("aria-hidden", "true");
  let spinCoilKey = "";
  const spinSvg = svgElement("svg", "battle-spin-snag-svg");
  spinSvg.setAttribute("aria-hidden", "true");
  spinSvg.setAttribute("viewBox", "0 0 200 200");
  const snagTargetCircle = svgElement("circle", "battle-spin-snag-target");
  const snagRingCircle = svgElement("circle", "battle-spin-snag-ring");
  for (const node of [snagTargetCircle, snagRingCircle]) {
    node.setAttribute("cx", "100");
    node.setAttribute("cy", "100");
  }
  spinSvg.append(snagTargetCircle, snagRingCircle);

  const spinPetalButtons = SPIN_PETALS.map((petal) => {
    const button = element("button", `battle-spin-snag-petal is-${petal.key}`);
    button.type = "button";
    button.dataset.sector = String(petal.sector);
    button.textContent = petal.arrow;
    button.setAttribute("aria-label", petal.label);
    button.title = `${petal.label} (${petal.arrow})`;
    bindAccessibleActionButton(
      button, () => callbacks.onSpinArrow(petal.dir), { stopPropagation: true },
    );
    return button;
  });
  const snagBtn = element("button", "battle-spin-snag-btn");
  snagBtn.type = "button";
  snagBtn.textContent = "SNAG!";
  snagBtn.setAttribute("aria-label", "Snag lasso now");
  snagBtn.title = "Snag lasso now (Space / Enter / Z)";
  snagBtn.hidden = true;
  bindAccessibleActionButton(snagBtn, () => callbacks.onSnagConfirm(), { stopPropagation: true });

  let dragPointerId: number | null = null;
  spinPad.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Element && event.target.closest("button") !== null) return;
    event.preventDefault();
    dragPointerId = event.pointerId;
    try {
      spinPad.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic pointer capture rejections.
    }
    callbacks.onSpinPointer("down", event);
  });
  spinPad.addEventListener("pointermove", (event) => {
    if (dragPointerId !== event.pointerId) return;
    callbacks.onSpinPointer("move", event);
  });
  const endDrag = (event: PointerEvent): void => {
    if (dragPointerId !== event.pointerId) return;
    dragPointerId = null;
    callbacks.onSpinPointer("up", event);
  };
  spinPad.addEventListener("pointerup", endDrag);
  spinPad.addEventListener("pointercancel", endDrag);
  spinPad.append(spinCoil, spinSvg, ...spinPetalButtons, snagBtn);
  layer.append(spinHead, spinPad);

  return {
    layer,
    render: (view, renderGrade, reduced, inputMode) => {
      const { rect } = view;
      place(layer, rect);
      setAttribute(layer, "data-phase", view.phase);
      setText(spinPhase, view.phase === "spin" ? "SPIN!" : "SNAG!");
      const spinRatio = view.phase === "spin" ? clamp01(view.spinTime) : 1;
      spinTimer.classList.toggle("is-active", view.phase === "spin");
      setStyle(spinTimeFill, "width", `${spinRatio * 100}%`);
      setAttribute(spinTimer, "aria-valuenow", String(Math.round(spinRatio * 100)));
      setAttribute(spinTimer, "aria-valuetext", `${Math.round(spinRatio * 100)}% time left`);
      while (spinBeadNodes.length < view.spinsNeeded) {
        const bead = element("span", "battle-spin-snag-bead");
        bead.setAttribute("aria-hidden", "true");
        spinBeads.append(bead); spinBeadNodes.push(bead);
      }
      while (spinBeadNodes.length > view.spinsNeeded) spinBeadNodes.pop()?.remove();
      spinBeadNodes.forEach((bead, idx) => bead.classList.toggle("is-filled", idx < view.turns));
      const spinProgress = Math.min(view.turns, view.spinsNeeded);
      setAttribute(spinBeads, "aria-valuemax", String(Math.max(1, view.spinsNeeded)));
      setAttribute(spinBeads, "aria-valuenow", String(spinProgress));
      setAttribute(spinBeads, "aria-valuetext", `${spinProgress} of ${view.spinsNeeded} spins`);
      setAttribute(
        spinBeads,
        "aria-label",
        `Lasso spin progress: ${spinProgress} of ${view.spinsNeeded}`,
      );
      spinCoilKey = syncAtlasArt(spinCoil, spinCoilKey, view.coil);
      const coilTx = reduced
        ? "translate(-50%, -50%)"
        : `translate(-50%, -50%) rotate(${view.turns * 45}deg)`;
      setStyle(spinCoil, "transform", coilTx);
      const inSnag = view.phase === "snag";
      spinPetalButtons.forEach((btn, idx) => {
        btn.hidden = false; btn.disabled = inSnag;
        btn.classList.toggle("is-snag", inSnag);
        btn.classList.toggle("is-lit", !inSnag && view.lastSector === idx);
      });
      setStyle(spinSvg, "display", inSnag ? "" : "none");
      setText(snagBtn, spinSnagButtonLabel(inSnag, inputMode));
      setAttribute(
        snagBtn,
        "title",
        inputMode === "gamepad" ? "Snag lasso now (A)" : "Snag lasso now (Space / Enter / Z)",
      );
      snagBtn.hidden = !inSnag;
      if (inSnag) {
        const maxR = 86;
        setAttribute(snagTargetCircle, "r", String(maxR * (1 - clamp01(view.snagTarget))));
        setAttribute(snagRingCircle, "r", String(maxR * (1 - clamp01(view.snagProgress))));
      }
      renderGrade(view.grade, rect.x + rect.width / 2, rect.y - 24);
    },
  };
}
