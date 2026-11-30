import { applyAtlasCrop, type AtlasImage } from "./atlas";
import type { TimingGrade } from "./battle-checks-helpers";
import {
  bindAccessibleActionButton, clamp01, imageKey, SPIN_PETALS, spinSnagButtonLabel,
  type BattleCheckV2Callbacks, type BattleCheckV2View,
} from "./battle-checks-v2-meta";
import { element, setAttribute, setText, svgElement } from "./dom";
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
  else node.style.backgroundImage = "";
  return nextKey;
}

/** Mounts the Spin-Snag circular lasso pad DOM overlay, pointer capture, and render updater. */
export function createSpinSnagOverlay(
  callbacks: Pick<BattleCheckV2Callbacks, "onSpinArrow" | "onSnagConfirm" | "onSpinPointer">,
): SpinSnagOverlay {
  const layer = element("div", "battle-spin-snag");
  layer.style.display = "none";
  const spinHead = element("div", "battle-spin-snag-head");
  const spinBeads = element("div", "battle-spin-snag-beads");
  const spinBeadNodes: HTMLElement[] = [];
  const spinPhase = element("span", "battle-spin-snag-phase");
  const spinTimer = element("div", "battle-spin-snag-timer");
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
    bindAccessibleActionButton(
      button, () => callbacks.onSpinArrow(petal.dir), { stopPropagation: true },
    );
    return button;
  });
  const snagBtn = element("button", "battle-spin-snag-btn");
  snagBtn.type = "button";
  snagBtn.textContent = "SNAG!";
  snagBtn.setAttribute("aria-label", "Snag lasso now");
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
      layer.style.left = `${rect.x}px`; layer.style.top = `${rect.y}px`;
      layer.style.width = `${rect.width}px`; layer.style.height = `${rect.height}px`;
      setAttribute(layer, "data-phase", view.phase);
      setText(spinPhase, view.phase === "spin" ? "SPIN!" : "SNAG!");
      spinTimer.classList.toggle("is-active", view.phase === "spin");
      spinTimeFill.style.width = `${(view.phase === "spin" ? clamp01(view.spinTime) : 1) * 100}%`;
      while (spinBeadNodes.length < view.spinsNeeded) {
        const bead = element("span", "battle-spin-snag-bead");
        spinBeads.append(bead); spinBeadNodes.push(bead);
      }
      while (spinBeadNodes.length > view.spinsNeeded) spinBeadNodes.pop()?.remove();
      spinBeadNodes.forEach((bead, idx) => bead.classList.toggle("is-filled", idx < view.turns));
      spinCoilKey = syncAtlasArt(spinCoil, spinCoilKey, view.coil);
      spinCoil.style.transform = reduced
        ? "translate(-50%, -50%)"
        : `translate(-50%, -50%) rotate(${view.turns * 45}deg)`;
      const inSnag = view.phase === "snag";
      spinPetalButtons.forEach((btn, idx) => {
        btn.hidden = false; btn.disabled = inSnag;
        btn.classList.toggle("is-snag", inSnag);
        btn.classList.toggle("is-lit", !inSnag && view.lastSector === idx);
      });
      spinSvg.style.display = inSnag ? "" : "none";
      setText(snagBtn, spinSnagButtonLabel(inSnag, inputMode));
      snagBtn.hidden = !inSnag;
      if (inSnag) {
        const maxR = 86;
        snagTargetCircle.setAttribute("r", String(maxR * (1 - clamp01(view.snagTarget))));
        snagRingCircle.setAttribute("r", String(maxR * (1 - clamp01(view.snagProgress))));
      }
      renderGrade(view.grade, rect.x + rect.width / 2, rect.y - 24);
    },
  };
}
