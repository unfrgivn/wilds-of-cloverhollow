import "./decor-picker.css";
import type { State, World } from "../core";
import type { ShortcutKeyEvent } from "../shell/input-shortcuts";
import { applyModalScrollKey, modalDigitIndex } from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import {
  buildDecorPickerShell, canDecorPickerStayOpen, decorButtonIdentity, decorFeedbackEffect,
  decorRenderSignature, enabledDecorButtons, findFocusedDecorButton, focusDecorButton,
  focusDecorSection, restoreDecorFocus, syncDecorDocumentFlag,
  type DecorPickerFeedback, type DecorPickerRoom,
} from "./decor-picker-chrome";
import {
  buildDecorHeader, buildPedestalsSection, buildShelfSection, buildSwatchesSection,
  buildVisitorsSection, el, type DecorSectionContext,
} from "./decor-picker-sections";
import { buildDecorStyleBanner } from "./decor-picker-visitors";
import { buildAmbianceSection, decorAmbianceSignature } from "./decor-picker-ambiance";

export { decorFeedbackEffect, type DecorPickerFeedback, type DecorPickerRoom };

export type DecorPickerDeps = {
  world: World; getState: () => State; applyState: (next: State) => void;
  onFeedback?: (cue: DecorPickerFeedback) => void; onClose?: () => void;
};
export type DecorPickerController = {
  open: (room: DecorPickerRoom) => void; openForArea: (area: string) => boolean;
  close: (silent?: boolean) => void; isOpen: () => boolean;
  render: (canStayOpen?: boolean) => void; stepFocus: (delta: -1 | 1) => void;
  stepRecord: (delta: -1 | 1) => boolean; activateFocused: () => void;
  scrollBy: (deltaY: number) => boolean;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

/**
 * Interactive hand-drawn storybook modal for Clubhouse decor swatches,
 * Velvet Plush Pedestals, Bedroom shelf plush curation, and visiting friends.
 */
export function createDecorPicker(
  root: HTMLElement,
  deps: DecorPickerDeps,
): DecorPickerController {
  const { backdrop, modal, statusEl } = buildDecorPickerShell(root);

  let activeRoom: DecorPickerRoom | null = null;
  let bodyEl: HTMLElement | null = null;
  let lastRenderedKey = "";
  let returnFocusEl: HTMLElement | null = null;
  let restoreButtonAfterRender = false;

  const announce = (message: string): void => { statusEl.textContent = message; };

  const applyAndRefresh = (next: State, cue: DecorPickerFeedback, message?: string): void => {
    deps.applyState(next);
    deps.onFeedback?.(cue);
    if (message !== undefined) announce(message);
    render(true);
  };

  const close = (silent = false): void => {
    if (activeRoom === null) return;
    const focusTarget = returnFocusEl;
    returnFocusEl = null;
    activeRoom = null;
    bodyEl = null;
    lastRenderedKey = "";
    statusEl.textContent = "";
    backdrop.hidden = true;
    delete backdrop.dataset.decorPicker;
    delete backdrop.dataset.decorRoom;
    syncDecorDocumentFlag(false);
    if (!silent) {
      if (focusTarget !== null && focusTarget.isConnected) {
        focusTarget.focus({ preventScroll: true });
      }
      deps.onFeedback?.("close");
      deps.onClose?.();
    }
  };

  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });

  const sectionCtx: DecorSectionContext = {
    world: deps.world,
    getState: deps.getState,
    applyAndRefresh,
  };

  const render = (canStayOpen = true): void => {
    if (activeRoom === null) return;
    const state = deps.getState();
    if (!canDecorPickerStayOpen(state, canStayOpen)) {
      close(true);
      return;
    }
    const key = decorRenderSignature(deps.world, state, activeRoom, decorAmbianceSignature());
    if (key === lastRenderedKey) return;
    lastRenderedKey = key;

    const prevScrollTop = bodyEl !== null ? bodyEl.scrollTop : 0;
    const prevFocused = restoreButtonAfterRender ? findFocusedDecorButton(modal) : null;
    const prevIdentity = prevFocused !== null ? decorButtonIdentity(prevFocused) : null;
    const prevIndex = prevFocused !== null ? enabledDecorButtons(modal).indexOf(prevFocused) : -1;

    const header = buildDecorHeader(state, activeRoom, () => close());
    const body = el("div", "decor-picker-body");
    const styleBanner = buildDecorStyleBanner(state);
    const swatches = buildSwatchesSection(sectionCtx, state);
    const pedestals = buildPedestalsSection(sectionCtx, state);
    const shelf = buildShelfSection(sectionCtx, state);
    const ambiance = buildAmbianceSection((cue, note) => {
      lastRenderedKey = "";
      deps.onFeedback?.(cue);
      announce(note);
      render(true);
    });
    const visitors = buildVisitorsSection(sectionCtx, state, activeRoom);
    if (activeRoom === "bedroom") body.append(styleBanner, shelf, pedestals, swatches, ambiance);
    else body.append(styleBanner, swatches, pedestals, shelf, ambiance);
    if (visitors !== null) body.append(visitors);

    bodyEl = body;
    modal.replaceChildren(header, body);
    if (prevScrollTop > 0) body.scrollTop = prevScrollTop;

    if (restoreButtonAfterRender) restoreDecorFocus(modal, prevIdentity, prevIndex);
  };

  const open = (room: DecorPickerRoom): void => {
    const wasOpen = activeRoom !== null;
    if (!wasOpen) {
      returnFocusEl =
        typeof document !== "undefined" && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    activeRoom = room;
    lastRenderedKey = "";
    backdrop.hidden = false;
    backdrop.dataset.decorPicker = "open";
    backdrop.dataset.decorRoom = room;
    syncDecorDocumentFlag(true);
    void preloadPortraitMedallions();
    render(true);
    if (!wasOpen) deps.onFeedback?.("open");
    modal.focus({ preventScroll: true });
  };

  const openForArea = (area: string): boolean => {
    if (area !== "clubhouse" && area !== "bedroom") return false;
    open(area);
    return true;
  };

  const stepFocus = (delta: -1 | 1): void => {
    if (activeRoom === null) return;
    const buttons = enabledDecorButtons(modal);
    if (buttons.length === 0) return;
    const active = findFocusedDecorButton(modal);
    const index = active !== null ? buttons.indexOf(active) : -1;
    const nextIndex =
      index < 0
        ? (delta > 0 ? 0 : buttons.length - 1)
        : (index + delta + buttons.length) % buttons.length;
    const target = buttons[nextIndex];
    if (target !== undefined) focusDecorButton(target);
  };

  const focusEdge = (edge: "first" | "last"): void => {
    if (activeRoom === null) return;
    const buttons = enabledDecorButtons(modal);
    const target = edge === "first" ? buttons[0] : buttons[buttons.length - 1];
    if (target !== undefined) focusDecorButton(target);
  };

  const clickFocusedButton = (button: HTMLButtonElement): void => {
    restoreButtonAfterRender = true;
    try { button.click(); } finally { restoreButtonAfterRender = false; }
  };

  const activateFocused = (): void => {
    if (activeRoom === null) return;
    const active = findFocusedDecorButton(modal);
    if (active !== null) clickFocusedButton(active);
  };

  const stepRecord = (delta: -1 | 1): boolean => {
    if (activeRoom === null) return false;
    const dir = delta < 0 ? "prev" : "next";
    const btn = modal.querySelector<HTMLButtonElement>(`[data-decor-ambiance="record-${dir}"]`);
    if (btn === null || btn.disabled) return false;
    clickFocusedButton(btn);
    return true;
  };

  const scrollBy = (deltaY: number): boolean => {
    if (activeRoom === null || deltaY === 0 || !Number.isFinite(deltaY)) return false;
    for (const box of [bodyEl, modal]) {
      if (box === null || box.scrollHeight <= box.clientHeight + 1) continue;
      const before = box.scrollTop;
      box.scrollTop = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, before + deltaY));
      if (box.scrollTop !== before) return true;
    }
    return false;
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (activeRoom === null) return false;
    const { code, key } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && code !== "Escape") return false;
    const consume = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
    if (
      code === "Escape" ||
      (noMod && (code === "Backspace" || code === "KeyX" || code === "KeyB"))
    ) {
      if (!event.repeat) close();
      return consume();
    }
    const isPrev = key === "MediaTrackPrevious" || (!event.shiftKey &&
      (code === "BracketLeft" || code === "Comma" || key === "[" || key === ","));
    const isNext = key === "MediaTrackNext" || (!event.shiftKey &&
      (code === "BracketRight" || code === "Period" || key === "]" || key === "."));
    if (event.repeat && noMod && (isPrev || isNext)) return consume();
    if (!event.repeat && noMod && (isPrev || isNext) && stepRecord(isPrev ? -1 : 1)) {
      return consume();
    }
    if (code === "ArrowRight" || code === "ArrowDown" || code === "KeyD" || code === "KeyS") {
      stepFocus(1); return consume();
    }
    if (code === "ArrowLeft" || code === "ArrowUp" || code === "KeyA" || code === "KeyW") {
      stepFocus(-1); return consume();
    }
    if (!event.repeat && !event.shiftKey && code === "Home") {
      focusEdge("first"); return consume();
    }
    if (!event.repeat && !event.shiftKey && code === "End") {
      focusEdge("last"); return consume();
    }
    if (code === "PageUp" || code === "PageDown" || key === "PageUp" || key === "PageDown") {
      applyModalScrollKey([bodyEl, modal], key === "PageUp" || key === "PageDown" ? key : code);
      return consume();
    }
    const digitIdx = !event.repeat ? modalDigitIndex(event, 6) : -1;
    if (digitIdx !== -1 && focusDecorSection(bodyEl, digitIdx)) return consume();
    if (code === "Enter" || code === "Space" || code === "KeyZ") {
      if (!event.repeat) activateFocused();
      return consume();
    }
    return false;
  };

  return {
    open, openForArea, close, isOpen: () => activeRoom !== null,
    render, stepFocus, stepRecord, activateFocused, scrollBy, handleKeydown,
  };
}
