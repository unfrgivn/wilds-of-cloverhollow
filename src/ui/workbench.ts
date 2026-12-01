import "./workbench.css";
import type { State, World } from "../core";
import type { ShortcutKeyEvent } from "../shell/input-shortcuts";
import { modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import {
  buildWorkbenchHeader, buildWorkbenchShell, buildWorkbenchToolbar,
  stepWorkbenchTab, WORKBENCH_TABS, workbenchFeedbackEffect, workbenchHapticKind,
  workbenchRenderSignature,
} from "./workbench-chrome";
import {
  buildGardenPanel, buildSnacksPanel, buildUpgradesPanel,
  el, type WorkbenchFeedback, type WorkbenchTab,
} from "./workbench-panels";

export { applyWorkbenchTabBadge } from "./workbench-actions";
export { stepWorkbenchTab, WORKBENCH_TABS, workbenchFeedbackEffect, workbenchHapticKind };
export type { WorkbenchFeedback, WorkbenchTab };
export type WorkbenchOpenTab = "garden" | "workbench";

export type WorkbenchDeps = {
  world: World;
  getState: () => State;
  applyState: (next: State) => void;
  onFeedback?: (cue: WorkbenchFeedback) => void;
  onClose?: () => void;
};

export type WorkbenchController = {
  open: (tab?: WorkbenchOpenTab | WorkbenchTab) => void;
  close: (silent?: boolean) => void;
  isOpen: () => boolean;
  activeTab: () => WorkbenchTab;
  render: (canStayOpen?: boolean) => void;
  stepTab: (delta: -1 | 1) => void;
  stepFocus: (delta: -1 | 1) => void;
  activateFocused: () => void;
  scrollBy: (deltaY: number) => boolean;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

function focusKeyOf(btn: HTMLButtonElement): string | null {
  return (
    btn.dataset.wbAction ?? btn.dataset.wbTab ?? btn.dataset.wbQuick ??
    btn.dataset.wbUpgrade ?? btn.dataset.wbCraft ?? btn.dataset.wbHarvest ??
    btn.dataset.wbWater ?? btn.dataset.wbBuySeed ?? btn.dataset.wbPlant ?? null
  );
}

/**
 * Tactile die-cut sketchbook overlay for Fae's Clubhouse Magical Garden Beds
 * and Inventor Workbench (Crafted Magical Snacks + Tier 2/3 Tool Upgrades).
 */
export function createWorkbench(root: HTMLElement, deps: WorkbenchDeps): WorkbenchController {
  const { backdrop, modal, statusEl } = buildWorkbenchShell(root);

  let openFlag = false;
  let currentTab: WorkbenchTab = "garden";
  let bodyEl: HTMLElement | null = null;
  let toastMessage = "";
  let lastKey = "";
  let returnFocusEl: HTMLElement | null = null;
  let restoreFocus = false;

  const syncFlag = (open: boolean): void => {
    if (typeof document === "undefined") return;
    if (open) document.documentElement.dataset.workbench = "open";
    else delete document.documentElement.dataset.workbench;
  };

  const focusables = (): HTMLButtonElement[] =>
    Array.from(modal.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));

  const selectTab = (next: WorkbenchTab): void => {
    if (!openFlag || next === currentTab) return;
    currentTab = next; toastMessage = ""; restoreFocus = false;
    deps.onFeedback?.("tab"); draw();
    modal.querySelector<HTMLButtonElement>('.workbench-tab[aria-selected="true"]')?.focus();
  };
  const stepTab = (delta: -1 | 1): void => selectTab(stepWorkbenchTab(currentTab, delta));

  const stepFocus = (delta: -1 | 1): void => {
    if (!openFlag) return;
    const list = focusables();
    if (list.length === 0) return;
    const idx = list.findIndex((btn) => btn === document.activeElement);
    const next = idx < 0
      ? (delta > 0 ? 0 : list.length - 1)
      : (idx + delta + list.length) % list.length;
    list[next]?.focus();
  };

  const focusEdge = (edge: "first" | "last"): void => {
    if (!openFlag) return;
    const list = focusables();
    const target = edge === "first" ? list[0] : list[list.length - 1];
    target?.focus({ preventScroll: true });
  };

  const activateFocused = (): void => {
    if (!openFlag) return;
    const active = document.activeElement;
    if (active instanceof HTMLButtonElement && modal.contains(active) && !active.disabled) {
      active.click();
      return;
    }
    focusables()[0]?.click();
  };

  const scrollBy = (deltaY: number): boolean => {
    if (!openFlag || deltaY === 0 || !Number.isFinite(deltaY)) return false;
    for (const box of [bodyEl, modal]) {
      if (box === null || box.scrollHeight <= box.clientHeight + 1) continue;
      const before = box.scrollTop;
      box.scrollTop = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, before + deltaY));
      if (box.scrollTop !== before) return true;
    }
    return false;
  };

  const close = (silent = false): void => {
    if (!openFlag) return;
    openFlag = false; bodyEl = null; toastMessage = ""; lastKey = "";
    backdrop.hidden = true; delete backdrop.dataset.workbench; syncFlag(false);
    if (!silent) { deps.onFeedback?.("close"); deps.onClose?.(); }
    if (returnFocusEl !== null && returnFocusEl.isConnected) returnFocusEl.focus();
    returnFocusEl = null;
  };

  const commit = (next: State, cue: WorkbenchFeedback, message: string): void => {
    if (next === deps.getState()) return;
    restoreFocus = true;
    toastMessage = message;
    statusEl.textContent = message;
    deps.applyState(next);
    deps.onFeedback?.(cue);
    draw();
  };

  const handleTabClick = (next: WorkbenchTab): void => {
    if (currentTab === next) return;
    currentTab = next; toastMessage = ""; restoreFocus = true;
    deps.onFeedback?.("tab"); draw();
  };

  const draw = (): void => {
    if (!openFlag) return;
    const state = deps.getState();
    const sig = workbenchRenderSignature(state, currentTab, toastMessage);
    if (sig === lastKey) return;
    lastKey = sig;

    const activeBtn = document.activeElement;
    const prevKey = activeBtn instanceof HTMLButtonElement ? focusKeyOf(activeBtn) : null;

    modal.replaceChildren(
      buildWorkbenchHeader(state, () => close(false)),
      buildWorkbenchToolbar(deps.world, state, currentTab, handleTabClick),
    );
    if (toastMessage.length > 0) modal.append(el("div", "workbench-toast", toastMessage));
    bodyEl = currentTab === "garden"
      ? buildGardenPanel(deps.world, state, deps.getState, commit)
      : currentTab === "snacks"
        ? buildSnacksPanel(deps.world, state, deps.getState, commit)
        : buildUpgradesPanel(deps.world, state, deps.getState, commit);
    modal.append(bodyEl);

    if (restoreFocus) {
      restoreFocus = false;
      const buttons = focusables();
      const match = prevKey === null ? undefined : buttons.find((b) => focusKeyOf(b) === prevKey);
      (match ?? buttons[0] ?? modal).focus();
    }
  };

  const open = (tab: WorkbenchOpenTab | WorkbenchTab = "workbench"): void => {
    currentTab = tab === "workbench" ? "upgrades" : tab;
    if (!openFlag) {
      returnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      openFlag = true;
      backdrop.hidden = false;
      backdrop.dataset.workbench = "open";
      syncFlag(true);
      deps.onFeedback?.("open");
    }
    toastMessage = ""; lastKey = ""; restoreFocus = true;
    void preloadPortraitMedallions();
    draw();
  };

  const render = (canStayOpen = true): void => {
    if (!openFlag) return;
    if (!canStayOpen) { close(true); return; }
    draw();
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (!openFlag) return false;
    const { code } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && code !== "Escape") return false;
    const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
    if (code === "Escape" || code === "Backspace" || code === "KeyX" || code === "KeyB") {
      if (event.repeat !== true) close(false);
      return stop();
    }
    if ((!event.shiftKey && code === "BracketLeft") || code === "PageUp") {
      if (event.repeat !== true) stepTab(-1);
      return stop();
    }
    if ((!event.shiftKey && code === "BracketRight") || code === "PageDown") {
      if (event.repeat !== true) stepTab(1);
      return stop();
    }
    const digitIdx = modalDigitIndex(event, WORKBENCH_TABS.length);
    const digitTab = digitIdx === -1 ? undefined : WORKBENCH_TABS[digitIdx];
    if (digitTab !== undefined) {
      if (event.repeat !== true) selectTab(digitTab);
      return stop();
    }
    const tabButtons = [...modal.querySelectorAll<HTMLButtonElement>("[role='tab']")];
    if (
      !event.shiftKey &&
      stepToolbarButtonFocus(tabButtons, document.activeElement, event.key ?? code)
    ) {
      return stop();
    }
    if (!event.shiftKey && (code === "Home" || code === "End")) {
      if (event.repeat !== true) focusEdge(code === "Home" ? "first" : "last");
      return stop();
    }
    if (code === "Tab") { stepFocus(event.shiftKey === true ? -1 : 1); return stop(); }
    if (code === "ArrowRight" || code === "ArrowDown" || code === "KeyD" || code === "KeyS") {
      stepFocus(1); return stop();
    }
    if (code === "ArrowLeft" || code === "ArrowUp" || code === "KeyA" || code === "KeyW") {
      stepFocus(-1); return stop();
    }
    if (code === "Enter" || code === "Space" || code === "KeyZ") {
      if (event.repeat !== true) activateFocused();
      return stop();
    }
    return true;
  };

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close(false);
  });

  return {
    open, close, isOpen: () => openFlag, activeTab: () => currentTab,
    render, stepTab, stepFocus, activateFocused, scrollBy, handleKeydown,
  };
}
