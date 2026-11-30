import { element, setAttribute, setText } from "./dom";
import { applyModalScrollKey, cycleIndex, stepGridCardIndex } from "./journal-nav";
import {
  buildAtlasAreaCard, buildAtlasAreaSpotlight, makeAtlasButton, makeAtlasCompassSvg,
  type AtlasSpotlightHandlers,
} from "./journal-world-atlas-detail";
import { createPortraitMedallion } from "./portrait-medallion";
import type { JukeboxTrack } from "../core/music";
import type { WorldAtlasEntry, WorldAtlasLandGroup, WorldAtlasSummary } from "../core/world-atlas";

export type WorldAtlasFilter = "all" | string;
export type WorldAtlasShell = {
  overlay: HTMLDivElement; card: HTMLElement; countPill: HTMLSpanElement;
  exploredPill: HTMLSpanElement; closeBtn: HTMLButtonElement; filterBar: HTMLDivElement;
  grid: HTMLDivElement; spotSlot: HTMLDivElement; footer: HTMLParagraphElement;
  treasuresBtn: HTMLButtonElement;
};
export type WorldAtlasRenderContext = {
  shell: WorldAtlasShell; summary: WorldAtlasSummary; visible: readonly WorldAtlasEntry[];
  revealed: readonly WorldAtlasEntry[]; activeFilter: WorldAtlasFilter;
  spot: WorldAtlasEntry | undefined; playingTrack: JukeboxTrack | null;
  visitedCount: number; visitedSet: ReadonlySet<string>;
  filterBtns: Map<WorldAtlasFilter, HTMLButtonElement>; spotlightHandlers: AtlasSpotlightHandlers;
  onSelectFilter: (id: WorldAtlasFilter, focusPill: boolean) => void;
  onOpenSpotlight: (entry: WorldAtlasEntry) => void;
};

/** Builds the canonical filter-tab sequence: `"all"` followed by each world land ID. */
export const worldAtlasFilterOrder = (
  lands: readonly WorldAtlasLandGroup[],
): readonly WorldAtlasFilter[] => ["all", ...lands.map((land) => land.landId)];
/** Steps the active World Explorer Atlas land filter with clean wrap-around. */
export function stepWorldAtlasFilter(
  current: WorldAtlasFilter, lands: readonly WorldAtlasLandGroup[], delta: -1 | 1,
): WorldAtlasFilter {
  const order = worldAtlasFilterOrder(lands);
  const idx = order.indexOf(current);
  return order[cycleIndex(idx === -1 ? 0 : idx, order.length, delta)] ?? "all";
}
/** Filters World Explorer Atlas entries by `"all"` or a specific `landId`. */
export const filterWorldAtlasEntries = (
  entries: readonly WorldAtlasEntry[], filter: WorldAtlasFilter,
): readonly WorldAtlasEntry[] =>
  filter === "all" ? entries : entries.filter((entry) => entry.landId === filter);
/** Formats the live visited-areas passport badge for Fae & Jordan's World Explorer Atlas. */
export function formatExploredAtlasCount(explored: number, total: number): string {
  const safeExplored = Math.max(0, Math.floor(explored));
  const safeTotal = Math.max(0, Math.floor(total));
  return safeTotal > 0 && safeExplored >= safeTotal
    ? `★ ${safeExplored}/${safeTotal} Explored!` : `Explored · ${safeExplored}/${safeTotal}`;
}
export const isAtlasFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
export const isAtlasVisited = (entry: WorldAtlasEntry, visited: ReadonlySet<string>): boolean =>
  entry.isCurrent || visited.has(entry.id) ||
  (entry.id === "quiet-house" && visited.has("milo-house"));

/** Picks the next (or previous) unvisited revealed area for `KeyU`/`Shift+U` jumps. */
export function pickUnvisitedAtlasTarget(
  entries: readonly WorldAtlasEntry[], visited: ReadonlySet<string>,
  currentAreaId: string | null, backward: boolean,
): WorldAtlasEntry | undefined {
  const unvisited = entries.filter((e) => e.revealed && !isAtlasVisited(e, visited));
  if (unvisited.length === 0) return undefined;
  const curIdx = currentAreaId === null ? -1 : unvisited.findIndex((e) => e.id === currentAreaId);
  return unvisited[curIdx === -1 ? 0
    : (curIdx + (backward ? -1 : 1) + unvisited.length) % unvisited.length];
}
/** Moves 2D keyboard focus across revealed Atlas grid cards and scrolls edge jumps cleanly. */
export function focusNextAtlasGridCard(
  grid: HTMLElement, card: HTMLElement, active: Element | null, key: string,
): boolean {
  const cards = [...grid.querySelectorAll<HTMLElement>(
    '.journal-world-atlas-item[data-revealed="true"][tabindex="0"]',
  )];
  const next = stepGridCardIndex(
    active instanceof HTMLElement ? cards.indexOf(active) : -1, cards.length, key, 2,
  );
  if (next === null || cards[next] === undefined) return false;
  cards[next].focus({ preventScroll: true }); cards[next].scrollIntoView?.({ block: "nearest" });
  if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
  return true;
}
const SPOT_FOOTER = "←/→ or [/] Browse · Home/End Jump · L Listen · H Here · Esc Back to Atlas";
const setLive = (el: HTMLElement): void => {
  setAttribute(el, "aria-live", "polite"); setAttribute(el, "aria-atomic", "true");
};
const setRegion = (el: HTMLElement, role: string, label: string): void => {
  setAttribute(el, "role", role); setAttribute(el, "aria-label", label);
};
/** Builds the World Explorer Atlas dialog shell, curator medallion header, and footer. */
export function buildWorldAtlasShell(): WorldAtlasShell {
  const overlay = element("div", "journal-world-atlas-overlay"); overlay.hidden = true;
  const card = element("article", "journal-world-atlas-card", overlay); card.tabIndex = -1;
  setRegion(card, "dialog", "World Explorer Atlas"); setAttribute(card, "aria-modal", "true");
  const head = element("div", "journal-world-atlas-head", card);
  const titleWrap = element("div", "journal-world-atlas-title-wrap", head);
  const curator = createPortraitMedallion("jordan", "happy", {
    size: 34, className: "journal-world-atlas-curator", accent: "#6f9e62",
  });
  const title = element("h3", "journal-world-atlas-title"); title.textContent = "WORLD ATLAS";
  const countPill = element("span", "journal-world-atlas-count"); setLive(countPill);
  const exploredPill = element("span", "journal-world-atlas-explored"); setLive(exploredPill);
  titleWrap.append(
    curator, makeAtlasCompassSvg("journal-world-atlas-emblem"), title, countPill, exploredPill,
  );
  const closeBtn = makeAtlasButton("journal-world-atlas-close", "Close World Explorer Atlas", "×");
  head.append(closeBtn);
  const filterBar = element("div", "journal-world-atlas-filters", card);
  setRegion(filterBar, "group", "Filter World Atlas by land");
  const grid = element("div", "journal-world-atlas-grid", card);
  setRegion(grid, "list", "Playable areas");
  const spotSlot = element("div", "journal-world-atlas-spot-slot", card); spotSlot.hidden = true;
  const footer = element("p", "journal-world-atlas-footer", card); setLive(footer);
  const treasuresBtn = makeAtlasButton("journal-world-atlas-btn", "Open World Atlas", "🧭 Atlas");
  treasuresBtn.hidden = true;
  return { overlay, card, countPill, exploredPill, closeBtn, filterBar, grid, spotSlot,
    footer, treasuresBtn };
}
/** Updates header pills and renders either the Spotlight panel or the Land-Filter Area Grid. */
export function renderWorldAtlasBody(ctx: WorldAtlasRenderContext): void {
  const { shell, summary, visible, activeFilter, spot, visitedCount, visitedSet, filterBtns } = ctx;
  const n = summary.totalCount; const complete = n > 0 && summary.revealedCount >= n;
  shell.countPill.classList.toggle("is-complete", complete);
  setText(shell.countPill, complete ? `★ ${n}/${n} EXPLORED!`
    : `${summary.revealedCount}/${n} Areas`);
  shell.exploredPill.classList.toggle("is-complete", n > 0 && visitedCount >= n);
  setText(shell.exploredPill, formatExploredAtlasCount(visitedCount, n));
  if (spot !== undefined) {
    shell.filterBar.hidden = true; shell.grid.hidden = true; shell.spotSlot.hidden = false;
    shell.spotSlot.replaceChildren(
      buildAtlasAreaSpotlight(spot, ctx.revealed, ctx.spotlightHandlers, ctx.playingTrack),
    );
    shell.footer.classList.toggle("is-complete", false); setText(shell.footer, SPOT_FOOTER);
    return;
  }
  shell.filterBar.hidden = false; shell.grid.hidden = false;
  shell.spotSlot.hidden = true; shell.spotSlot.replaceChildren(); filterBtns.clear();
  const makeFilter = (id: WorldAtlasFilter, label: string, aria: string, fog: boolean) => {
    const sel = activeFilter === id;
    const cls = `journal-world-atlas-filter${sel ? " is-active" : ""}${fog ? " is-fog" : ""}`;
    const btn = makeAtlasButton(cls, aria, label);
    setAttribute(btn, "data-atlas-filter", id); setAttribute(btn, "aria-pressed", String(sel));
    btn.addEventListener("click", () => ctx.onSelectFilter(id, false));
    filterBtns.set(id, btn); return btn;
  };
  shell.filterBar.replaceChildren(
    makeFilter("all", `All · ${n}`, `Show all ${n} areas`, false),
    ...summary.lands.map((l) => makeFilter(l.landId, `${l.landName} · ${l.areaCount}`,
      l.revealed ? `Show ${l.landName}` : "Show uncharted land", !l.revealed)),
  );
  shell.grid.replaceChildren(
    ...visible.map((e) => buildAtlasAreaCard(e, ctx.onOpenSpotlight,
      isAtlasVisited(e, visitedSet))),
  );
  const activeLand = summary.lands.find((land) => land.landId === activeFilter);
  shell.footer.classList.toggle("is-complete", complete && activeFilter === "all");
  const scopeLabel = activeLand === undefined ? `${visible.length} of ${n} areas`
    : `${activeLand.landName} · ${visible.length} area${visible.length === 1 ? "" : "s"}`;
  setText(shell.footer, complete && activeFilter === "all"
    ? `★ All ${n} Cloverhollow areas charted! · Enter Inspect · Esc Close`
    : `${scopeLabel} · Click/Enter Inspect · 1–8 / [/] Filter · Esc Close`);
}
/** Syncs the Field Treasures Atlas entry button text, completion style, and aria-label. */
export function syncWorldAtlasTrigger(btn: HTMLButtonElement, summary: WorldAtlasSummary): void {
  btn.hidden = false;
  btn.classList.toggle("is-complete", summary.revealedCount >= summary.totalCount);
  setText(btn, summary.revealedCount > 0
    ? `🧭 Atlas · ${summary.revealedCount}/${summary.totalCount}` : "🧭 Atlas");
  setAttribute(btn, "aria-label",
    `Open World Explorer Atlas, ${summary.revealedCount} of ${summary.totalCount} areas charted`);
}
