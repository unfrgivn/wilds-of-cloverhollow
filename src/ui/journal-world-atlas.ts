import "./journal-world-atlas.css";
import { element, setAttribute, setText } from "./dom";
import {
  applyModalScrollKey, cycleIndex, isModalDismissKey, modalBracketDelta, modalDigitIndex,
  stepGridCardIndex,
} from "./journal-nav";
import {
  atlasRenderSignature, buildAtlasAreaCard, buildAtlasAreaSpotlight, makeAtlasButton,
  makeAtlasCompassSvg, WORLD_ATLAS_COMPASS_MARKUP,
} from "./journal-world-atlas-detail";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { JukeboxTrack } from "../core/music";
import type { WorldAtlasEntry, WorldAtlasLandGroup, WorldAtlasSummary } from "../core/world-atlas";
import { getVisitedAreas, subscribeVisitedAreas } from "../platform/visited-areas";

export { WORLD_ATLAS_COMPASS_MARKUP };

export type WorldAtlasFilter = "all" | string;
export type JournalWorldAtlasOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void; onFilterChange?: () => void;
  onSelectTrack?: (track: JukeboxTrack) => void;
};
export type JournalWorldAtlasModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: WorldAtlasSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: WorldAtlasSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Builds the canonical filter-tab sequence: `"all"` followed by each world land ID. */
export function worldAtlasFilterOrder(
  lands: readonly WorldAtlasLandGroup[],
): readonly WorldAtlasFilter[] { return ["all", ...lands.map((land) => land.landId)]; }

/** Steps the active World Explorer Atlas land filter with clean wrap-around. */
export function stepWorldAtlasFilter(
  current: WorldAtlasFilter, lands: readonly WorldAtlasLandGroup[], delta: -1 | 1,
): WorldAtlasFilter {
  const order = worldAtlasFilterOrder(lands);
  const idx = order.indexOf(current);
  return order[cycleIndex(idx === -1 ? 0 : idx, order.length, delta)] ?? "all";
}
/** Filters World Explorer Atlas entries by `"all"` or a specific `landId`. */
export function filterWorldAtlasEntries(
  entries: readonly WorldAtlasEntry[], filter: WorldAtlasFilter,
): readonly WorldAtlasEntry[] {
  return filter === "all" ? entries : entries.filter((entry) => entry.landId === filter);
}
/** Formats the live visited-areas passport badge for Fae & Jordan's World Explorer Atlas. */
export function formatExploredAtlasCount(explored: number, total: number): string {
  const safeExplored = Math.max(0, Math.floor(explored));
  const safeTotal = Math.max(0, Math.floor(total));
  return safeTotal > 0 && safeExplored >= safeTotal
    ? `★ ${safeExplored}/${safeTotal} Explored!`
    : `Explored · ${safeExplored}/${safeTotal}`;
}
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
const isAtlasVisited = (entry: WorldAtlasEntry, visited: ReadonlySet<string>): boolean =>
  entry.isCurrent || visited.has(entry.id) ||
  (entry.id === "quiet-house" && visited.has("milo-house"));
function makeAreaItem(
  entry: WorldAtlasEntry, onOpen: (e: WorldAtlasEntry) => void, visited: boolean,
): HTMLElement {
  const card = buildAtlasAreaCard(entry, onOpen, visited);
  setAttribute(card, "role", "listitem"); return card;
}
/** Creates Fae & Jordan's illustrated 54-Area World Explorer Atlas modal in Fae's Journal. */
export function createJournalWorldAtlas(
  options?: JournalWorldAtlasOptions): JournalWorldAtlasModal {
  const overlay = element("div", "journal-world-atlas-overlay"); overlay.hidden = true;
  const card = element("article", "journal-world-atlas-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "World Explorer Atlas");
  const head = element("div", "journal-world-atlas-head", card);
  const titleWrap = element("div", "journal-world-atlas-title-wrap", head);
  const curator = createPortraitMedallion("jordan", "happy", {
    size: 34, className: "journal-world-atlas-curator", accent: "#6f9e62",
  });
  const title = element("h3", "journal-world-atlas-title"); title.textContent = "WORLD ATLAS";
  const countPill = element("span", "journal-world-atlas-count");
  setAttribute(countPill, "aria-live", "polite"); setAttribute(countPill, "aria-atomic", "true");
  const exploredPill = element("span", "journal-world-atlas-explored");
  setAttribute(exploredPill, "aria-live", "polite");
  setAttribute(exploredPill, "aria-atomic", "true");
  titleWrap.append(
    curator, makeAtlasCompassSvg("journal-world-atlas-emblem"), title, countPill, exploredPill,
  );
  const closeBtn = makeAtlasButton("journal-world-atlas-close", "Close World Explorer Atlas", "×");
  head.append(closeBtn);
  const filterBar = element("div", "journal-world-atlas-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter World Atlas by land");
  const grid = element("div", "journal-world-atlas-grid", card);
  setAttribute(grid, "role", "list"); setAttribute(grid, "aria-label", "Playable areas");
  const spotSlot = element("div", "journal-world-atlas-spot-slot", card); spotSlot.hidden = true;
  const footer = element("p", "journal-world-atlas-footer", card);
  setAttribute(footer, "aria-live", "polite"); setAttribute(footer, "aria-atomic", "true");
  const treasuresBtn = makeAtlasButton("journal-world-atlas-btn", "Open World Atlas", "🧭 Atlas");
  treasuresBtn.hidden = true;
  let openState = false; let activeFilter: WorldAtlasFilter = "all"; let lastSig = "";
  let spotlightId: string | null = null; let playingTrack: JukeboxTrack | null = null;
  let latestSummary: WorldAtlasSummary | undefined; let returnFocusEl: HTMLElement | null = null;
  const filterBtns = new Map<WorldAtlasFilter, HTMLButtonElement>();
  const revealedVisible = (): readonly WorldAtlasEntry[] => latestSummary === undefined
    ? [] : filterWorldAtlasEntries(latestSummary.entries, activeFilter).filter((e) => e.revealed);
  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; spotlightId = null;
    playingTrack = null; lastSig = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true; spotSlot.hidden = true; spotSlot.replaceChildren();
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const applySpotlight = (next: WorldAtlasEntry | undefined, focusBack: boolean): boolean => {
    if (next === undefined || !next.revealed || latestSummary === undefined) return false;
    spotlightId = next.id; playingTrack = null; spotSlot.scrollTop = 0;
    renderModal(latestSummary); options?.onStep?.();
    const back = focusBack ? spotSlot.querySelector<HTMLElement>(".journal-atlas-spot-back") : null;
    back?.focus({ preventScroll: true });
    return true;
  };
  const openSpotlight = (entry: WorldAtlasEntry): void => { applySpotlight(entry, true); };
  const closeSpotlight = (): void => {
    if (spotlightId === null || latestSummary === undefined) return;
    const returnId = spotlightId; spotlightId = null; playingTrack = null;
    renderModal(latestSummary); options?.onStep?.();
    const sel = `.journal-world-atlas-item[data-area="${returnId}"]`;
    const tile = grid.querySelector<HTMLElement>(sel);
    if (isFocusable(tile)) {
      tile.focus({ preventScroll: true }); tile.scrollIntoView?.({ block: "nearest" });
    } else card.focus({ preventScroll: true });
  };
  const stepSpotlight = (delta: -1 | 1): boolean => {
    const list = revealedVisible();
    const idx = list.findIndex((e) => e.id === spotlightId);
    const next = list[cycleIndex(idx === -1 ? 0 : idx, list.length, delta)];
    return next !== undefined && next.id !== spotlightId && applySpotlight(next, false);
  };
  const jumpSpotlight = (edge: "first" | "last"): boolean => {
    const list = revealedVisible();
    const next = edge === "first" ? list[0] : list[list.length - 1];
    return next !== undefined && next.id !== spotlightId && applySpotlight(next, false);
  };
  const selectFilter = (next: WorldAtlasFilter, focusPill: boolean): void => {
    if (latestSummary === undefined) return;
    const order = worldAtlasFilterOrder(latestSummary.lands);
    const resolved = order.includes(next) ? next : "all";
    const changed = activeFilter !== resolved; activeFilter = resolved; spotlightId = null;
    if (changed) { grid.scrollTop = 0; options?.onFilterChange?.(); }
    renderModal(latestSummary);
    if (focusPill) filterBtns.get(resolved)?.focus({ preventScroll: true });
  };

  const renderModal = (summary: WorldAtlasSummary): void => {
    overlay.hidden = false;
    if (!worldAtlasFilterOrder(summary.lands).includes(activeFilter)) activeFilter = "all";
    const visible = filterWorldAtlasEntries(summary.entries, activeFilter);
    const revealed = visible.filter((e) => e.revealed);
    const spot = spotlightId === null ? undefined : revealed.find((e) => e.id === spotlightId);
    if (spotlightId !== null && spot === undefined) spotlightId = null;
    const visitedList = getVisitedAreas();
    const visitedSet = new Set(visitedList);
    const visitedCount = summary.entries.filter((e) => isAtlasVisited(e, visitedSet)).length;
    const visitedKey = `${visitedCount}:${visitedList.join(",")}`;
    const nextSig = atlasRenderSignature(
      summary, activeFilter, spotlightId, playingTrack, visitedKey,
    );
    if (nextSig === lastSig) return;
    lastSig = nextSig;

    const complete = summary.totalCount > 0 && summary.revealedCount >= summary.totalCount;
    countPill.classList.toggle("is-complete", complete);
    setText(countPill, complete
      ? `★ ${summary.totalCount}/${summary.totalCount} EXPLORED!`
      : `${summary.revealedCount}/${summary.totalCount} Areas`);
    const allVisited = summary.totalCount > 0 && visitedCount >= summary.totalCount;
    exploredPill.classList.toggle("is-complete", allVisited);
    setText(exploredPill, formatExploredAtlasCount(visitedCount, summary.totalCount));

    if (spot !== undefined) {
      filterBar.hidden = true; grid.hidden = true; spotSlot.hidden = false;
      const play = options?.onSelectTrack === undefined ? undefined
        : (t: JukeboxTrack): void => { playingTrack = t; options.onSelectTrack?.(t); };
      spotSlot.replaceChildren(buildAtlasAreaSpotlight(spot, revealed, {
        onBack: closeSpotlight, onStep: stepSpotlight, onPlayTrack: play,
      }, playingTrack));
      footer.classList.toggle("is-complete", false);
      setText(footer, "←/→ or [/] Browse · Home/End Jump · L Listen · H Here · Esc Back to Atlas");
      return;
    }

    filterBar.hidden = false; grid.hidden = false;
    spotSlot.hidden = true; spotSlot.replaceChildren(); filterBtns.clear();
    const makeFilter = (
      id: WorldAtlasFilter, label: string, aria: string, fog: boolean,
    ): HTMLButtonElement => {
      const sel = activeFilter === id;
      const cls = `journal-world-atlas-filter${sel ? " is-active" : ""}${fog ? " is-fog" : ""}`;
      const btn = makeAtlasButton(cls, aria, label);
      setAttribute(btn, "data-atlas-filter", id); setAttribute(btn, "aria-pressed", String(sel));
      btn.addEventListener("click", () => selectFilter(id, false));
      filterBtns.set(id, btn); return btn;
    };
    const n = summary.totalCount;
    filterBar.replaceChildren(
      makeFilter("all", `All · ${n}`, `Show all ${n} areas`, false),
      ...summary.lands.map((l) => makeFilter(l.landId, `${l.landName} · ${l.areaCount}`,
        l.revealed ? `Show ${l.landName}` : "Show uncharted land", !l.revealed)),
    );
    grid.replaceChildren(
      ...visible.map((e) => makeAreaItem(e, openSpotlight, isAtlasVisited(e, visitedSet))),
    );
    const activeLand = summary.lands.find((land) => land.landId === activeFilter);
    footer.classList.toggle("is-complete", complete && activeFilter === "all");
    const scopeLabel = activeLand === undefined
      ? `${visible.length} of ${summary.totalCount} areas`
      : `${activeLand.landName} · ${visible.length} area${visible.length === 1 ? "" : "s"}`;
    setText(footer, complete && activeFilter === "all"
      ? `★ All ${summary.totalCount} Cloverhollow areas charted! · Enter Inspect · Esc Close`
      : `${scopeLabel} · Click/Enter Inspect · 1–8 / [/] Filter · Esc Close`);
  };

  const sync = (summary: WorldAtlasSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined || summary.totalCount === 0) {
      treasuresBtn.hidden = true; if (openState) clear(); return;
    }
    const complete = summary.revealedCount >= summary.totalCount;
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", complete);
    setText(treasuresBtn, summary.revealedCount > 0
      ? `🧭 Atlas · ${summary.revealedCount}/${summary.totalCount}` : "🧭 Atlas");
    setAttribute(treasuresBtn, "aria-label",
      `Open World Explorer Atlas, ${summary.revealedCount} of ${summary.totalCount} areas charted`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    renderModal(summary);
  };
  const open = (summary: WorldAtlasSummary | undefined, ret?: HTMLElement | null): void => {
    if (summary === undefined || summary.totalCount === 0) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) returnFocusEl = ret ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    latestSummary = summary; activeFilter = "all"; spotlightId = null; playingTrack = null;
    openState = true; lastSig = ""; grid.scrollTop = 0;
    void preloadPortraitMedallions(); renderModal(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState || latestSummary === undefined) return false;
    if (spotlightId !== null) return stepSpotlight(delta);
    selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, delta), true); return true;
  };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  subscribeVisitedAreas(() => {
    if (openState && latestSummary !== undefined) renderModal(latestSummary);
  });

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const active = document.activeElement; const bDelta = modalBracketDelta(event);
    if (spotlightId !== null) {
      if (isModalDismissKey(event)) { stop(); closeSpotlight(); return true; }
      if (!event.repeat && (key === "Enter" || key === " ") &&
        active instanceof HTMLButtonElement && card.contains(active)) {
        stop(); active.click(); return true;
      }
      if (!event.repeat && noMod && (key === "l" || key === "L")) {
        const btn = spotSlot.querySelector<HTMLButtonElement>(".journal-atlas-spot-play");
        if (btn !== null && !btn.disabled && !btn.hidden) { stop(); btn.click(); return true; }
      }
      const stepD = noMod && key === "ArrowLeft" ? -1 : noMod && key === "ArrowRight" ? 1 : bDelta;
      if (stepD !== 0) { stop(); stepSpotlight(stepD); return true; }
      if (noMod && (key === "Home" || key === "End")) {
        stop(); jumpSpotlight(key === "Home" ? "first" : "last"); return true;
      }
      if (!event.repeat && noMod && (key === "h" || key === "H") && latestSummary !== undefined) {
        const here = latestSummary.entries.find((e) => e.isCurrent && e.revealed);
        if (here !== undefined) {
          stop(); if (activeFilter !== "all") activeFilter = here.landId;
          openSpotlight(here); return true;
        }
      }
      if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)) {
        stop(); applyModalScrollKey([spotSlot, card], key); options?.onStep?.();
      }
      return true;
    }
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    if (!event.repeat && (key === "Enter" || key === " ") &&
      active instanceof HTMLElement && card.contains(active)) {
      if (active instanceof HTMLButtonElement) { stop(); active.click(); return true; }
      const hit = latestSummary?.entries.find(
        (e) => e.id === active.getAttribute("data-area") && e.revealed);
      if (hit !== undefined) { stop(); openSpotlight(hit); return true; }
    }
    if (bDelta !== 0 && latestSummary !== undefined) {
      stop(); selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, bDelta), true);
      return true;
    }
    if (!event.repeat && noMod && (key === "h" || key === "H") && latestSummary !== undefined) {
      const here = latestSummary.entries.find((e) => e.isCurrent);
      if (here !== undefined) {
        stop(); selectFilter(here.landId, true);
        const cur = grid.querySelector<HTMLElement>(".journal-world-atlas-item.is-current");
        cur?.focus({ preventScroll: true }); cur?.scrollIntoView?.({ block: "nearest" });
        return true;
      }
    }
    if (!event.repeat && noMod && (key === "u" || key === "U") && latestSummary !== undefined) {
      const seen = new Set(getVisitedAreas());
      const unvisited = latestSummary.entries.filter((e) => e.revealed && !isAtlasVisited(e, seen));
      if (unvisited.length > 0) {
        const curArea = active instanceof HTMLElement ? active.getAttribute("data-area") : null;
        const curIdx = curArea === null ? -1 : unvisited.findIndex((e) => e.id === curArea);
        const step = event.shiftKey ? -1 : 1;
        const idx = curIdx === -1 ? 0 : (curIdx + step + unvisited.length) % unvisited.length;
        const target = unvisited[idx];
        if (target !== undefined) {
          stop();
          if (activeFilter !== "all" && activeFilter !== target.landId) selectFilter("all", false);
          const el = grid.querySelector<HTMLElement>(`[data-area="${target.id}"]`);
          el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: "nearest" });
          options?.onStep?.(); return true;
        }
      }
    }
    if (latestSummary !== undefined) {
      const order = worldAtlasFilterOrder(latestSummary.lands);
      const targetFilter = order[modalDigitIndex(event, order.length)];
      if (targetFilter !== undefined) { stop(); selectFilter(targetFilter, true); return true; }
    }
    if (noMod && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) {
      const cards = [
        ...grid.querySelectorAll<HTMLElement>(
          '.journal-world-atlas-item[data-revealed="true"][tabindex="0"]',
        ),
      ];
      const cur = active instanceof HTMLElement ? cards.indexOf(active) : -1;
      const next = stepGridCardIndex(cur, cards.length, key, 2);
      if (next !== null && cards[next] !== undefined) {
        stop(); cards[next].focus({ preventScroll: true });
        cards[next].scrollIntoView?.({ block: "nearest" });
        if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
        options?.onStep?.(); return true;
      }
    }
    if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
      stop(); applyModalScrollKey([grid, card], key); options?.onStep?.();
    }
    return true;
  };
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState,
    stepTab, handleKeydown };
}
