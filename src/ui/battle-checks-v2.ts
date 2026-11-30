import { element, setAttribute, setText } from "./dom";
import type { TimingGrade } from "./battle-checks-helpers";
import type { HudInputMode } from "./hud-hints";
import {
  bindAccessibleActionButton, clamp01, reducedMotionOn, SPIN_PETALS, spinSnagButtonLabel,
  WHACK_SLOT_META, whackKeyCap, whichOnePhaseLabel, type AccessibleActionButtonTarget,
  type AccessibleClickEvent, type AccessibleKeyEvent, type AccessiblePointerEvent,
  type BattleCheckV2Callbacks, type BattleCheckV2View, type SpinPetalMeta, type WhackSlotMeta,
} from "./battle-checks-v2-meta";
import { createSpinSnagOverlay, syncAtlasArt } from "./battle-checks-v2-render";

export {
  bindAccessibleActionButton, SPIN_PETALS, spinSnagButtonLabel, WHACK_SLOT_META, whackKeyCap,
  whichOnePhaseLabel, type AccessibleActionButtonTarget, type AccessibleClickEvent,
  type AccessibleKeyEvent, type AccessiblePointerEvent, type BattleCheckV2Callbacks,
  type BattleCheckV2View, type SpinPetalMeta, type WhackSlotMeta,
};

/** Mounts the 3 Track E7 v2 battle check DOM overlays (`which-one`, `whack`, `spin-snag`). */
export function createBattleChecksV2(root: HTMLElement, callbacks: BattleCheckV2Callbacks): {
  render: (
    view: BattleCheckV2View | null,
    renderGrade: (grade: TimingGrade | null, x: number, y: number) => void,
    inputMode?: HudInputMode,
  ) => void;
} {
  // 1. Which-One cup-shuffle board.
  const whichLayer = element("div", "battle-which-one");
  whichLayer.style.display = "none";
  const whichHead = element("div", "battle-which-one-head");
  const whichPhase = element("span", "battle-which-one-phase");
  whichPhase.setAttribute("role", "status");
  whichPhase.setAttribute("aria-live", "polite"); whichPhase.setAttribute("aria-atomic", "true");
  const whichTimer = element("div", "battle-which-one-timer");
  whichTimer.setAttribute("role", "progressbar");
  whichTimer.setAttribute("aria-valuemin", "0");
  whichTimer.setAttribute("aria-valuemax", "100");
  whichTimer.setAttribute("aria-valuenow", "100");
  whichTimer.setAttribute("aria-label", "Cup pick time remaining");
  const whichTimeFill = element("div", "battle-which-one-time-fill");
  whichTimer.append(whichTimeFill);
  whichHead.append(whichPhase, whichTimer);
  const whichStage = element("div", "battle-which-one-stage");
  const whichStar = element("span", "battle-which-one-star");
  whichStar.setAttribute("aria-hidden", "true");
  whichStage.append(whichStar);
  let whichStarKey = "";
  const cupCurrentSlot: [number, number, number] = [0, 1, 2];
  const cupNodes = [0, 1, 2].map((cupIdx) => {
    const button = element("button", `battle-which-one-cup is-cup-${cupIdx}`);
    button.type = "button";
    button.dataset.cup = String(cupIdx);
    const art = element("span", "battle-which-one-cup-art");
    art.setAttribute("aria-hidden", "true");
    const badge = element("span", "battle-which-one-cup-num");
    badge.setAttribute("aria-hidden", "true");
    button.append(art, badge);
    bindAccessibleActionButton(button, () => {
      callbacks.onChooseSlot(cupCurrentSlot[cupIdx] ?? cupIdx);
    });
    whichStage.append(button);
    return { button, art, badge, artKey: "" };
  });
  whichLayer.append(whichHead, whichStage);

  // 2. Whack-a-Ticket 5-slot arcade board.
  const whackLayer = element("div", "battle-whack");
  whackLayer.style.display = "none";
  const whackDots = element("div", "battle-whack-dots");
  whackDots.setAttribute("role", "progressbar");
  whackDots.setAttribute("aria-valuemin", "0");
  whackDots.setAttribute("aria-valuemax", "1");
  whackDots.setAttribute("aria-valuenow", "0");
  whackDots.setAttribute("aria-label", "Whack hits: 0 of 1");
  const whackDotNodes: HTMLElement[] = [];
  const whackBoard = element("div", "battle-whack-board");
  const whackSlots = WHACK_SLOT_META.map((meta) => {
    const button = element("button", `battle-whack-slot is-${meta.slot}`);
    button.type = "button";
    button.dataset.slot = meta.slot;
    button.setAttribute("aria-label", meta.label);
    const art = element("span", "battle-whack-art");
    art.setAttribute("aria-hidden", "true");
    const key = element("span", "battle-whack-key");
    key.setAttribute("aria-hidden", "true");
    key.textContent = whackKeyCap(meta.slot);
    button.append(art, key);
    bindAccessibleActionButton(button, () => callbacks.onWhackSlot(meta.index));
    whackBoard.append(button);
    return { meta, button, art, key, artKey: "" };
  });
  whackLayer.append(whackDots, whackBoard);

  // 3. Spin-Snag circular lasso pad.
  const spin = createSpinSnagOverlay(callbacks);
  root.append(whichLayer, whackLayer, spin.layer);

  return {
    render: (view, renderGrade, inputMode = "keyboard") => {
      whichLayer.style.display = view?.kind === "which-one" ? "" : "none";
      whackLayer.style.display = view?.kind === "whack" ? "" : "none";
      spin.layer.style.display = view?.kind === "spin-snag" ? "" : "none";
      if (view === null) return;
      const reduced = reducedMotionOn();

      if (view.kind === "which-one") {
        whichLayer.style.left = `${view.x}px`; whichLayer.style.top = `${view.y}px`;
        setAttribute(whichLayer, "data-phase", view.phase);
        setText(whichPhase, whichOnePhaseLabel(view.phase));
        const timeRatio = view.phase === "pick" ? clamp01(view.time) : 1;
        whichTimer.classList.toggle("is-active", view.phase === "pick");
        whichTimeFill.style.width = `${timeRatio * 100}%`;
        setAttribute(whichTimer, "aria-valuenow", String(Math.round(timeRatio * 100)));
        const stageW = view.cupSpacing * 2 + view.cupSize + 24;
        const stageH = view.cupSize + 52;
        whichStage.style.width = `${stageW}px`; whichStage.style.height = `${stageH}px`;
        const slotX = (slot: number): number => stageW / 2 + (slot - 1) * view.cupSpacing;
        const baseY = stageH / 2 + 12;
        whichStarKey = syncAtlasArt(whichStar, whichStarKey, view.star);
        const showStar = view.phase === "show" || view.picked !== null;
        whichStar.hidden = !showStar;
        if (showStar) {
          const starSlot = view.phase === "show"
            ? (view.cupSlots[view.hidingCup] ?? view.hidingCup)
            : view.targetSlot;
          const starSize = Math.round(view.cupSize * 0.54);
          whichStar.style.width = `${starSize}px`; whichStar.style.height = `${starSize}px`;
          whichStar.style.left = `${slotX(starSlot)}px`; whichStar.style.top = `${baseY + 8}px`;
        }
        cupNodes.forEach((node, cupIdx) => {
          const slot = view.cupSlots[cupIdx] ?? cupIdx;
          cupCurrentSlot[cupIdx] = slot;
          let cx = slotX(slot);
          let cy = baseY;
          if (view.phase === "shuffle" && view.activeSwap !== null) {
            const [a, b] = view.activeSwap.pair;
            const p = clamp01(view.activeSwap.progress);
            if (slot === a) {
              cx = slotX(a) + (slotX(b) - slotX(a)) * p;
              cy = baseY - (reduced ? 0 : Math.sin(p * Math.PI) * 22);
            } else if (slot === b) {
              cx = slotX(b) + (slotX(a) - slotX(b)) * p;
              cy = baseY + (reduced ? 0 : Math.sin(p * Math.PI) * 18);
            }
          } else if (view.phase === "show" && cupIdx === view.hidingCup) {
            const lift = reduced ? 28 : Math.sin(clamp01(view.revealProgress) * Math.PI) * 38;
            cy = baseY - lift;
          } else if (view.picked !== null && slot === view.picked) {
            cy = baseY - 26;
          }
          const btnSize = Math.max(64, view.cupSize);
          node.button.style.width = `${btnSize}px`; node.button.style.height = `${btnSize}px`;
          node.button.style.left = `${cx}px`; node.button.style.top = `${cy}px`;
          const pickable = view.phase === "pick" && view.picked === null;
          node.button.disabled = !pickable;
          node.button.classList.toggle("is-cursor", pickable && slot === view.cursor);
          setAttribute(node.button, "aria-label", `Pick cup ${slot + 1}`);
          setAttribute(
            node.button,
            "title",
            pickable ? `Pick cup ${slot + 1} (${slot + 1})` : `Cup ${slot + 1}`,
          );
          node.badge.hidden = !pickable;
          setText(node.badge, String(slot + 1));
          node.artKey = syncAtlasArt(node.art, node.artKey, view.cups[cupIdx] ?? null);
        });
        renderGrade(view.grade, view.x, view.y - stageH / 2 - 36);
        return;
      }

      if (view.kind === "whack") {
        whackLayer.style.left = `${view.x}px`; whackLayer.style.top = `${view.y}px`;
        while (whackDotNodes.length < view.results.length) {
          const dot = element("span", "battle-whack-dot");
          dot.setAttribute("aria-hidden", "true");
          whackDots.append(dot); whackDotNodes.push(dot);
        }
        while (whackDotNodes.length > view.results.length) whackDotNodes.pop()?.remove();
        let hits = 0;
        whackDotNodes.forEach((dot, idx) => {
          const res = view.results[idx] ?? "pending";
          if (res === "hit") hits += 1;
          dot.classList.toggle("is-hit", res === "hit");
          dot.classList.toggle("is-miss", res === "miss");
          dot.classList.toggle("is-current", idx === view.activeIndex && res === "pending");
        });
        setAttribute(whackDots, "aria-valuemax", String(Math.max(1, view.results.length)));
        setAttribute(whackDots, "aria-valuenow", String(hits));
        setAttribute(whackDots, "aria-label", `Whack hits: ${hits} of ${view.results.length}`);
        const slotPx = Math.max(48, view.slotSize);
        const boardPx = view.spread * 2 + slotPx + 18;
        whackBoard.style.width = `${boardPx}px`; whackBoard.style.height = `${boardPx}px`;
        const center = boardPx / 2;
        whackSlots.forEach((entry) => {
          const isActive = view.activeSlot === entry.meta.slot;
          const isHit = view.lastSwing?.slot === entry.meta.slot && view.lastSwing.hit;
          const isMiss = view.lastSwing?.slot === entry.meta.slot && !view.lastSwing.hit;
          entry.button.style.width = `${slotPx}px`; entry.button.style.height = `${slotPx}px`;
          entry.button.style.left = `${center + entry.meta.dx * view.spread}px`;
          entry.button.style.top = `${center + entry.meta.dy * view.spread}px`;
          entry.button.classList.toggle("is-active", isActive);
          entry.button.classList.toggle("is-hit", isHit);
          entry.button.classList.toggle("is-miss", isMiss);
          setText(entry.key, whackKeyCap(entry.meta.slot, inputMode));
          setAttribute(
            entry.button,
            "title",
            `${entry.meta.label} (${whackKeyCap(entry.meta.slot, inputMode)})`,
          );
          const art = isHit ? view.art.hit : isActive ? view.art.pop : view.art.slot;
          entry.artKey = syncAtlasArt(entry.art, entry.artKey, art);
        });
        renderGrade(view.grade, view.x, view.y - boardPx / 2 - 26);
        return;
      }

      spin.render(view, renderGrade, reduced, inputMode);
    },
  };
}
