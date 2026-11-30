import {
  availableStarScraps, gardenBeds, toolTierOf, type State, type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { createPortraitMedallion } from "./portrait-medallion";
import { applyWorkbenchTabBadge, workbenchTabReadiness } from "./workbench-actions";
import {
  buildBloomBar, el, mkBtn, type WorkbenchFeedback, type WorkbenchTab,
} from "./workbench-panels";

export const WORKBENCH_TABS: readonly WorkbenchTab[] = ["garden", "snacks", "upgrades"];

export const WORKBENCH_TAB_SPECS: readonly { id: WorkbenchTab; label: string }[] = [
  { id: "garden", label: "Magical Garden" },
  { id: "snacks", label: "Craft Snacks" },
  { id: "upgrades", label: "Tool Upgrades" },
];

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

/** Computes a deterministic UI render signature for Fae's Inventor Workbench & Garden. */
export function workbenchRenderSignature(state: State, tab: WorkbenchTab, toast: string): string {
  const beds = gardenBeds(state)
    .map((b) => `${b.seedId ?? "e"}:${b.growth}:${b.watered ? 1 : 0}`).join(",");
  const kv = (rec: Record<string, number> | undefined): string =>
    Object.entries(rec ?? {}).map(([k, v]) => `${k}=${v}`).join(",");
  const tiers = [
    toolTierOf(state, "lantern"), toolTierOf(state, "lasso"), toolTierOf(state, "flute"),
  ].join("/");
  const dew = weatherForArea("woods", state.tick, getCozyWeatherMode()).effects.gardenDewBonus;
  return [
    tab, state.coins, availableStarScraps(state), beds,
    kv(state.seedPouch), kv(state.garden?.blooms), kv(state.treats),
    tiers, state.garden?.starterClaimed === true ? "1" : "0", String(dew), toast,
  ].join("|");
}

/** Builds the outer dialog backdrop, modal surface, and polite ARIA live status node. */
export function buildWorkbenchShell(root: HTMLElement): {
  backdrop: HTMLDivElement;
  modal: HTMLDivElement;
  statusEl: HTMLDivElement;
} {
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
  return { backdrop, modal, statusEl };
}

/** Builds the Workbench header with Fae's portrait medallion, currency pills, and close button. */
export function buildWorkbenchHeader(state: State, onClose: () => void): HTMLElement {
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
    size: 38, className: "workbench-header-medallion",
  });
  brand.append(faeBadge, titleWrap);
  const right = el("div", "workbench-header-right");
  const scraps = `${availableStarScraps(state)} Star Scraps`;
  right.append(
    el("span", "workbench-pill workbench-pill--gold", `${state.coins} Coins`),
    el("span", "workbench-pill workbench-pill--lavender", scraps),
  );
  const closeBtn = mkBtn("workbench-close-btn", "× Close", onClose);
  closeBtn.dataset.wbAction = "close";
  closeBtn.title = "Close Inventor Workbench (Esc)";
  closeBtn.setAttribute("aria-label", "Close Inventor Workbench");
  right.append(closeBtn);
  header.append(brand, right);
  return header;
}

/** Builds the Workbench tablist with live readiness badges and biome bloom summary bar. */
export function buildWorkbenchToolbar(
  world: World, state: State, currentTab: WorkbenchTab, onSelectTab: (tab: WorkbenchTab) => void,
): HTMLElement {
  const bar = el("div", "workbench-toolbar");
  const tabs = el("div", "workbench-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Workbench sections");
  const readiness = workbenchTabReadiness(world, state, getCozyWeatherMode());
  for (const [idx, tab] of WORKBENCH_TAB_SPECS.entries()) {
    const btn = mkBtn("workbench-tab", tab.label, () => onSelectTab(tab.id));
    btn.title = `${tab.label} (${idx + 1})`;
    applyWorkbenchTabBadge(btn, tab.label, tab.id, readiness);
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(currentTab === tab.id));
    btn.dataset.wbTab = tab.id;
    btn.classList.toggle("is-active", currentTab === tab.id);
    tabs.append(btn);
  }
  bar.append(tabs, buildBloomBar(state));
  return bar;
}
