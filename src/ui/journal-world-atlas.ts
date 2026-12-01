import "./journal-world-atlas.css";
import { applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import {
  buildWorldAtlasShell, filterWorldAtlasEntries, focusNextAtlasGridCard, formatExploredAtlasCount,
  isAtlasFocusable, isAtlasVisited, pickUnvisitedAtlasTarget, renderWorldAtlasBody,
  stepWorldAtlasFilter, syncWorldAtlasTrigger, worldAtlasFilterOrder, type WorldAtlasFilter,
} from "./journal-world-atlas-card";
import { atlasRenderSignature, WORLD_ATLAS_COMPASS_MARKUP } from "./journal-world-atlas-detail";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { StarGemEntry } from "../core/journal";
import type { JukeboxTrack } from "../core/music";
import type { WorldAtlasEntry, WorldAtlasSummary } from "../core/world-atlas";
import { getVisitedAreas, subscribeVisitedAreas } from "../platform/visited-areas";

export {
  filterWorldAtlasEntries, formatExploredAtlasCount, stepWorldAtlasFilter,
  WORLD_ATLAS_COMPASS_MARKUP, worldAtlasFilterOrder, type WorldAtlasFilter,
};
export type JournalWorldAtlasOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void; onFilterChange?: () => void;
  onSelectTrack?: (track: JukeboxTrack) => void;
};
export type JournalWorldAtlasModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: WorldAtlasSummary | undefined, returnTarget?: HTMLElement | null,
    starGems?: readonly StarGemEntry[]) => void;
  sync: (summary: WorldAtlasSummary | undefined, starGems?: readonly StarGemEntry[]) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Creates Fae & Jordan's illustrated 54-Area World Explorer Atlas modal in Fae's Journal. */
export function createJournalWorldAtlas(
  options?: JournalWorldAtlasOptions,
): JournalWorldAtlasModal {
  const shell = buildWorldAtlasShell();
  const { overlay, card, unvisitedBtn, closeBtn, grid, spotSlot, treasuresBtn } = shell;
  let openState = false; let activeFilter: WorldAtlasFilter = "all"; let unvisitedOnly = false;
  let lastSig = ""; let spotlightId: string | null = null;
  let playingTrack: JukeboxTrack | null = null; let latestFoundGems = new Set<string>();
  let latestSummary: WorldAtlasSummary | undefined; let returnFocusEl: HTMLElement | null = null;
  const filterBtns = new Map<WorldAtlasFilter, HTMLButtonElement>();
  const setGems = (gems?: readonly StarGemEntry[]): void => {
    if (gems !== undefined) latestFoundGems = new Set(gems.filter((g) => g.found).map((g) => g.id));
  };
  const revealedVisible = (): readonly WorldAtlasEntry[] => latestSummary === undefined
    ? [] : filterWorldAtlasEntries(
      latestSummary.entries, activeFilter, unvisitedOnly, new Set(getVisitedAreas()),
    ).filter((e) => e.revealed);
  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; unvisitedOnly = false;
    spotlightId = null; playingTrack = null;
    lastSig = ""; if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true; spotSlot.hidden = true; spotSlot.replaceChildren();
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isAtlasFocusable(target)) target.focus({ preventScroll: true });
  };
  const applySpotlight = (next: WorldAtlasEntry | undefined, focusBack: boolean): boolean => {
    if (next === undefined || !next.revealed || latestSummary === undefined) return false;
    spotlightId = next.id; playingTrack = null; spotSlot.scrollTop = 0;
    renderModal(latestSummary); options?.onStep?.();
    if (focusBack) {
      spotSlot.querySelector<HTMLElement>(".journal-atlas-spot-back")
        ?.focus({ preventScroll: true });
    }
    return true;
  };
  const openSpotlight = (entry: WorldAtlasEntry): void => { applySpotlight(entry, true); };
  const closeSpotlight = (): void => {
    if (spotlightId === null || latestSummary === undefined) return;
    const returnId = spotlightId; spotlightId = null; playingTrack = null;
    renderModal(latestSummary); options?.onStep?.();
    const tile = grid.querySelector<HTMLElement>(
      `.journal-world-atlas-item[data-area="${returnId}"]`,
    );
    if (isAtlasFocusable(tile)) {
      tile.focus({ preventScroll: true }); tile.scrollIntoView?.({ block: "nearest" });
    } else card.focus({ preventScroll: true });
  };
  const stepSpotlight = (delta: -1 | 1): boolean => {
    const list = revealedVisible();
    const next = list[cycleIndex(list.findIndex((e) => e.id === spotlightId), list.length, delta)];
    return next !== undefined && next.id !== spotlightId && applySpotlight(next, false);
  };
  const jumpSpotlight = (edge: "first" | "last"): boolean => {
    const list = revealedVisible();
    const next = edge === "first" ? list[0] : list[list.length - 1];
    return next !== undefined && next.id !== spotlightId && applySpotlight(next, false);
  };
  const selectFilter = (next: WorldAtlasFilter, focusPill: boolean): void => {
    if (latestSummary === undefined) return;
    const resolved = worldAtlasFilterOrder(latestSummary.lands).includes(next) ? next : "all";
    const changed = activeFilter !== resolved; activeFilter = resolved; spotlightId = null;
    if (changed) { grid.scrollTop = 0; options?.onFilterChange?.(); }
    renderModal(latestSummary);
    if (focusPill) filterBtns.get(resolved)?.focus({ preventScroll: true });
  };
  const toggleUnvisited = (): void => {
    if (latestSummary === undefined || spotlightId !== null) return;
    unvisitedOnly = !unvisitedOnly; grid.scrollTop = 0; options?.onFilterChange?.();
    renderModal(latestSummary);
  };
  const renderModal = (summary: WorldAtlasSummary): void => {
    overlay.hidden = false;
    if (!worldAtlasFilterOrder(summary.lands).includes(activeFilter)) activeFilter = "all";
    const visitedList = getVisitedAreas(); const visitedSet = new Set(visitedList);
    const visible = filterWorldAtlasEntries(summary.entries, activeFilter, unvisitedOnly,
      visitedSet);
    const unvisitedInLandCount =
      filterWorldAtlasEntries(summary.entries, activeFilter, true, visitedSet).length;
    const revealed = visible.filter((e) => e.revealed);
    const spot = spotlightId === null ? undefined : revealed.find((e) => e.id === spotlightId);
    if (spotlightId !== null && spot === undefined) spotlightId = null;
    const visitedCount = summary.entries.filter((e) => isAtlasVisited(e, visitedSet)).length;
    const nextSig = atlasRenderSignature(summary, activeFilter, spotlightId, playingTrack,
      `${unvisitedOnly ? "1" : "0"}:${visitedCount}:${visitedList.join(",")}`,
      [...latestFoundGems].sort().join(","));
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    const onPlayTrack = options?.onSelectTrack === undefined ? undefined
      : (t: JukeboxTrack): void => { playingTrack = t; options.onSelectTrack?.(t); };
    renderWorldAtlasBody({
      shell, summary, visible, revealed, activeFilter, unvisitedOnly, unvisitedInLandCount,
      spot, playingTrack, visitedCount, visitedSet, foundGemIds: latestFoundGems, filterBtns,
      onSelectFilter: selectFilter, onOpenSpotlight: openSpotlight,
      spotlightHandlers: { onBack: closeSpotlight, onStep: stepSpotlight, onPlayTrack },
    });
  };
  const sync = (summary: WorldAtlasSummary | undefined, gems?: readonly StarGemEntry[]): void => {
    latestSummary = summary; setGems(gems);
    if (summary === undefined || summary.totalCount === 0) {
      if (gems === undefined) latestFoundGems = new Set();
      treasuresBtn.hidden = true; if (openState) clear(); return;
    }
    syncWorldAtlasTrigger(treasuresBtn, summary);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    renderModal(summary);
  };
  const open = (
    summary: WorldAtlasSummary | undefined, ret?: HTMLElement | null,
    gems?: readonly StarGemEntry[],
  ): void => {
    if (summary === undefined || summary.totalCount === 0) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) returnFocusEl = ret ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    latestSummary = summary; setGems(gems); activeFilter = "all"; unvisitedOnly = false;
    spotlightId = null; playingTrack = null; openState = true; lastSig = ""; grid.scrollTop = 0;
    void preloadPortraitMedallions(); renderModal(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState || latestSummary === undefined) return false;
    if (spotlightId !== null) return stepSpotlight(delta);
    selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, delta), true); return true;
  };
  unvisitedBtn.addEventListener("click", toggleUnvisited);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  subscribeVisitedAreas(() => {
    if (openState && latestSummary !== undefined) renderModal(latestSummary);
  });

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key, code } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const active = document.activeElement; const bDelta = modalBracketDelta(event);
    const repeatBracket = event.repeat && noMod &&
      (key === "[" || key === "]" || code === "BracketLeft" || code === "BracketRight");
    if (spotlightId !== null) {
      if (isModalDismissKey(event)) { stop(); if (!event.repeat) closeSpotlight(); return true; }
      if (isModalActivateKey(event) &&
        active instanceof HTMLButtonElement && card.contains(active)) {
        stop(); active.click(); return true;
      }
      if (!event.repeat && noMod && (key === "l" || key === "L")) {
        const btn = spotSlot.querySelector<HTMLButtonElement>(".journal-atlas-spot-play");
        if (btn !== null && !btn.disabled && !btn.hidden) { stop(); btn.click(); return true; }
      }
      const stepD = noMod && key === "ArrowLeft" ? -1 : noMod && key === "ArrowRight" ? 1 : bDelta;
      if (stepD !== 0) { stop(); stepSpotlight(stepD); return true; }
      if (repeatBracket) { stop(); return true; }
      if (noMod && !event.repeat && !event.shiftKey && (key === "Home" || key === "End")) {
        stop(); jumpSpotlight(key === "Home" ? "first" : "last"); return true;
      }
      if (!event.repeat && noMod && (key === "h" || key === "H") && latestSummary !== undefined) {
        const here = latestSummary.entries.find((e) => e.isCurrent && e.revealed);
        if (here !== undefined) {
          stop(); if (unvisitedOnly) unvisitedOnly = false;
          if (activeFilter !== "all") activeFilter = here.landId;
          openSpotlight(here); return true;
        }
      }
      if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)) {
        stop(); applyModalScrollKey([spotSlot, card], key); options?.onStep?.();
      }
      return true;
    }
    if (isModalDismissKey(event)) { stop(); if (!event.repeat) close(); return true; }
    if (isModalActivateKey(event) && active instanceof HTMLElement && card.contains(active)) {
      if (active instanceof HTMLButtonElement) { stop(); active.click(); return true; }
      const hit = latestSummary?.entries.find(
        (e) => e.id === active.getAttribute("data-area") && e.revealed);
      if (hit !== undefined) { stop(); openSpotlight(hit); return true; }
    }
    if (bDelta !== 0 && latestSummary !== undefined) {
      stop(); selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, bDelta), true);
      return true;
    }
    if (repeatBracket) { stop(); return true; }
    if (!event.repeat && noMod && (key === "h" || key === "H") && latestSummary !== undefined) {
      const here = latestSummary.entries.find((e) => e.isCurrent);
      if (here !== undefined) {
        stop(); if (unvisitedOnly) unvisitedOnly = false;
        selectFilter(here.landId, true);
        const cur = grid.querySelector<HTMLElement>(".journal-world-atlas-item.is-current");
        cur?.focus({ preventScroll: true }); cur?.scrollIntoView?.({ block: "nearest" });
        return true;
      }
    }
    if (noMod && !event.shiftKey && (code === "KeyV" || key === "v" || key === "V") &&
      latestSummary !== undefined) {
      stop(); if (!event.repeat) toggleUnvisited(); return true;
    }
    if (!event.repeat && noMod && (key === "u" || key === "U") && latestSummary !== undefined) {
      const curArea = active instanceof HTMLElement ? active.getAttribute("data-area") : null;
      const target = pickUnvisitedAtlasTarget(
        latestSummary.entries, new Set(getVisitedAreas()), curArea, event.shiftKey,
      );
      if (target !== undefined) {
        stop();
        if (activeFilter !== "all" && activeFilter !== target.landId) selectFilter("all", false);
        const el = grid.querySelector<HTMLElement>(`[data-area="${target.id}"]`);
        el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: "nearest" });
        options?.onStep?.(); return true;
      }
    }
    if (latestSummary !== undefined) {
      const order = worldAtlasFilterOrder(latestSummary.lands);
      const targetFilter = order[modalDigitIndex(event, order.length)];
      if (targetFilter !== undefined) { stop(); selectFilter(targetFilter, true); return true; }
    }
    if (stepToolbarButtonFocus([...filterBtns.values(), unvisitedBtn], active, key)) {
      stop(); return true;
    }
    if (noMod && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key) &&
      focusNextAtlasGridCard(grid, card, active, key)) { stop(); options?.onStep?.(); return true; }
    if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
      stop(); applyModalScrollKey([grid, card], key); options?.onStep?.();
    }
    return true;
  };
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState,
    stepTab, handleKeydown };
}
