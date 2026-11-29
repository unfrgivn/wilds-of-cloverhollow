import "./workbench.css";
import {
  availableStarScraps, gardenBeds, toolTierOf, type State, type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import type { ShortcutDecorControl, ShortcutKeyEvent } from "../shell/input-shortcuts";
import {
  createDecorPicker, decorFeedbackEffect, type DecorPickerController, type DecorPickerFeedback,
} from "./decor-picker";
import { modalDigitIndex } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { applyWorkbenchTabBadge, workbenchTabReadiness } from "./workbench-actions";
import {
  buildBloomBar, buildGardenPanel, buildSnacksPanel, buildUpgradesPanel,
  el, mkBtn, type WorkbenchFeedback, type WorkbenchTab,
} from "./workbench-panels";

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
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
};

const WORKBENCH_TABS: readonly WorkbenchTab[] = ["garden", "snacks", "upgrades"];

/** Wraps cleanly across Garden, Craft Snacks, and Tool Upgrades workbench tabs. */
export function stepWorkbenchTab(current: WorkbenchTab, delta: -1 | 1): WorkbenchTab {
  const idx = WORKBENCH_TABS.indexOf(current);
  const base = idx < 0 ? 0 : idx;
  return WORKBENCH_TABS[(base + delta + WORKBENCH_TABS.length) % WORKBENCH_TABS.length] ?? "garden";
}

/** Maps Inventor Workbench actions to warm bespoke storybook UI foley effects. */
export function workbenchFeedbackEffect(cue: WorkbenchFeedback): CompanionAudioEffect {
  if (cue === "open") return "card-open";
  if (cue === "close") return "card-close";
  if (cue === "water") return "garden-water";
  if (cue === "plant") return "garden-plant";
  if (cue === "craft" || cue === "upgrade") return "workbench-craft";
  if (cue === "harvest") return "tool-sparkle";
  return "atlas-pin";
}

/** Selects tactile haptic intensity for Inventor Workbench & Magical Garden actions. */
export function workbenchHapticKind(cue: WorkbenchFeedback): "light" | "celebrate" {
  return cue === "craft" || cue === "upgrade" ? "celebrate" : "light";
}

function renderSignature(state: State, tab: WorkbenchTab, toast: string): string {
  const beds = gardenBeds(state)
    .map((b) => `${b.seedId ?? "e"}:${b.growth}:${b.watered ? 1 : 0}`)
    .join(",");
  const kv = (rec: Record<string, number> | undefined): string =>
    Object.entries(rec ?? {}).map(([k, v]) => `${k}=${v}`).join(",");
  const tiers = [
    toolTierOf(state, "lantern"),
    toolTierOf(state, "lasso"),
    toolTierOf(state, "flute"),
  ].join("/");
  const dew = weatherForArea("woods", state.tick, getCozyWeatherMode()).effects.gardenDewBonus;
  return [
    tab, state.coins, availableStarScraps(state), beds,
    kv(state.seedPouch), kv(state.garden?.blooms), kv(state.treats),
    tiers, state.garden?.starterClaimed === true ? "1" : "0", String(dew), toast,
  ].join("|");
}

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
export function createWorkbench(
  root: HTMLElement,
  deps: WorkbenchDeps,
): WorkbenchController {
  const backdrop = el("div", "workbench-backdrop");
  backdrop.hidden = true;
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "workbench-title");

  const modal = el("div", "workbench-modal");
  modal.tabIndex = -1;
  const statusEl = el("div", "workbench-status");
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.setAttribute("aria-atomic", "true");
  backdrop.append(modal, statusEl);
  root.append(backdrop);

  let openFlag = false;
  let currentTab: WorkbenchTab = "garden";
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

  const close = (silent = false): void => {
    if (!openFlag) return;
    openFlag = false;
    toastMessage = "";
    lastKey = "";
    backdrop.hidden = true;
    delete backdrop.dataset.workbench;
    syncFlag(false);
    if (!silent) {
      deps.onFeedback?.("close");
      deps.onClose?.();
    }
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

  const buildHeader = (state: State): HTMLElement => {
    const header = el("div", "workbench-header");
    const brand = el("div", "workbench-header-brand");
    const titleWrap = el("div", "workbench-title-wrap");
    const title = el("h2", "workbench-title", "Fae's Inventor Workbench & Garden");
    title.id = "workbench-title";
    titleWrap.append(
      title,
      el(
        "p",
        "workbench-subtitle",
        "Grow biome blooms through calm adventures, whip up magical snacks, and upgrade tools!",
      ),
    );
    const faeBadge = createPortraitMedallion("fae", "happy", {
      size: 38,
      className: "workbench-header-medallion",
    });
    brand.append(faeBadge, titleWrap);
    const right = el("div", "workbench-header-right");
    right.append(
      el("span", "workbench-pill workbench-pill--gold", `${state.coins} Coins`),
      el(
        "span",
        "workbench-pill workbench-pill--lavender",
        `${availableStarScraps(state)} Star Scraps`,
      ),
    );
    const closeBtn = mkBtn("workbench-close-btn", "× Close", () => close(false));
    closeBtn.dataset.wbAction = "close";
    closeBtn.setAttribute("aria-label", "Close Inventor Workbench");
    right.append(closeBtn);
    header.append(brand, right);
    return header;
  };

  const buildToolbar = (state: State): HTMLElement => {
    const bar = el("div", "workbench-toolbar");
    const tabs = el("div", "workbench-tabs");
    tabs.setAttribute("role", "tablist");
    const readiness = workbenchTabReadiness(deps.world, state, getCozyWeatherMode());
    const tabSpecs: readonly { id: WorkbenchTab; label: string }[] = [
      { id: "garden", label: "Magical Garden" },
      { id: "snacks", label: "Craft Snacks" },
      { id: "upgrades", label: "Tool Upgrades" },
    ];
    for (const spec of tabSpecs) {
      const btn = mkBtn("workbench-tab", spec.label, () => {
        if (currentTab === spec.id) return;
        currentTab = spec.id; toastMessage = ""; restoreFocus = true;
        deps.onFeedback?.("tab"); draw();
      });
      applyWorkbenchTabBadge(btn, spec.label, spec.id, readiness);
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(currentTab === spec.id));
      btn.dataset.wbTab = spec.id;
      btn.classList.toggle("is-active", currentTab === spec.id);
      tabs.append(btn);
    }
    bar.append(tabs, buildBloomBar(state));
    return bar;
  };

  const draw = (): void => {
    if (!openFlag) return;
    const state = deps.getState();
    const sig = renderSignature(state, currentTab, toastMessage);
    if (sig === lastKey) return;
    lastKey = sig;

    const activeBtn = document.activeElement;
    const prevKey = activeBtn instanceof HTMLButtonElement ? focusKeyOf(activeBtn) : null;

    modal.replaceChildren(buildHeader(state), buildToolbar(state));
    if (toastMessage.length > 0) modal.append(el("div", "workbench-toast", toastMessage));
    modal.append(
      currentTab === "garden"
        ? buildGardenPanel(deps.world, state, deps.getState, commit)
        : currentTab === "snacks"
          ? buildSnacksPanel(deps.world, state, deps.getState, commit)
          : buildUpgradesPanel(deps.world, state, deps.getState, commit),
    );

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
    toastMessage = "";
    lastKey = "";
    restoreFocus = true;
    void preloadPortraitMedallions();
    draw();
  };

  const render = (canStayOpen = true): void => {
    if (!openFlag) return;
    if (!canStayOpen) {
      close(true);
      return;
    }
    draw();
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (!openFlag) return false;
    const { code } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!noMod && code !== "Escape") return false;
    const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
    if (code === "Escape" || code === "Backspace" || code === "KeyX" || code === "KeyB") {
      close(false); return stop();
    }
    if (code === "BracketLeft" || code === "PageUp") {
      if (event.repeat !== true) stepTab(-1);
      return stop();
    }
    if (code === "BracketRight" || code === "PageDown") {
      if (event.repeat !== true) stepTab(1);
      return stop();
    }
    const digitIdx = modalDigitIndex(event, WORKBENCH_TABS.length);
    const digitTab = digitIdx === -1 ? undefined : WORKBENCH_TABS[digitIdx];
    if (digitTab !== undefined) {
      if (event.repeat !== true) selectTab(digitTab);
      return stop();
    }
    if (code === "Home" || code === "End") {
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
      activateFocused(); return stop();
    }
    return true;
  };

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close(false);
  });

  return {
    open,
    close,
    isOpen: () => openFlag,
    activeTab: () => currentTab,
    render,
    stepTab,
    stepFocus,
    activateFocused,
    handleKeydown,
  };
}

export type ClubhouseHubController = {
  decorPicker: DecorPickerController;
  workbench: WorkbenchController;
  shortcuts: ShortcutDecorControl;
  isAnyOpen: () => boolean;
  closeAll: (silent?: boolean) => void;
  renderAll: (canStayOpen: boolean) => void;
};

export type RoomOverlaysDeps = {
  world: World;
  getState: () => State;
  applyState: (next: State) => void;
  playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  celebrateHaptic?: () => void;
  onClose: () => void;
};

/**
 * Mounts both Clubhouse modals (Decor Picker + Fae's Inventor Workbench/Garden)
 * behind one shared shortcut/gate facade so `src/main.ts` and `input-shortcuts.ts`
 * stay lean and mutually exclusive.
 */
export function mountClubhouseHub(
  root: HTMLElement,
  deps: RoomOverlaysDeps,
): ClubhouseHubController {
  const decorPicker = createDecorPicker(root, {
    world: deps.world,
    getState: deps.getState,
    applyState: deps.applyState,
    onFeedback: (cue: DecorPickerFeedback) => {
      deps.playEffect(decorFeedbackEffect(cue));
      deps.lightHaptic();
    },
    onClose: deps.onClose,
  });
  const workbench = createWorkbench(root, {
    world: deps.world,
    getState: deps.getState,
    applyState: deps.applyState,
    onFeedback: (cue) => {
      deps.playEffect(workbenchFeedbackEffect(cue));
      if (workbenchHapticKind(cue) === "celebrate") (deps.celebrateHaptic ?? deps.lightHaptic)();
      else deps.lightHaptic();
    },
    onClose: deps.onClose,
  });

  const shortcuts: ShortcutDecorControl = {
    isOpen: () => workbench.isOpen() || decorPicker.isOpen(),
    openForArea: (area: string) => (workbench.isOpen() ? false : decorPicker.openForArea(area)),
    close: () => (workbench.isOpen() ? workbench.close(false) : decorPicker.close(false)),
    stepTab: (delta) => {
      if (workbench.isOpen()) workbench.stepTab(delta);
      else if (decorPicker.isOpen()) decorPicker.stepRecord(delta);
    },
    stepFocus: (delta) =>
      workbench.isOpen() ? workbench.stepFocus(delta) : decorPicker.stepFocus(delta),
    activateFocused: () =>
      workbench.isOpen() ? workbench.activateFocused() : decorPicker.activateFocused(),
    handleKeydown: (event) =>
      workbench.isOpen() ? workbench.handleKeydown(event) : decorPicker.handleKeydown(event),
  };

  return {
    decorPicker,
    workbench,
    shortcuts,
    isAnyOpen: () => workbench.isOpen() || decorPicker.isOpen(),
    closeAll: (silent = true) => {
      decorPicker.close(silent);
      workbench.close(silent);
    },
    renderAll: (canStayOpen: boolean) => {
      decorPicker.render(canStayOpen && !workbench.isOpen());
      workbench.render(canStayOpen && !decorPicker.isOpen());
    },
  };
}
