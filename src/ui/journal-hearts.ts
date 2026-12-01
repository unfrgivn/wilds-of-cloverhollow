import "./journal-hearts.css";
import { element, setAttribute } from "./dom";
import { createHeartEmblem, filterHeartEntries, HEART_ALBUM_FILTERS, heartEmblemMarkup,
  heartMemoryKeepsake, stepHeartAlbumFilter, type HeartAlbumFilter, type HeartEmblemState,
  type HeartMemoryKeepsake } from "./journal-hearts-art";
import { createHeartsCardChrome, heartsSummarySignature, renderHeartsContent, syncHeartsFilterBar,
  syncHeartsLauncher } from "./journal-hearts-card";
import { applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey,
  modalBracketDelta, modalDigitIndex, stepGridCardIndex } from "./journal-nav";
import { createJournalMeterBar } from "./journal-meter-bar";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { HeartToHeartEntry, HeartToHeartId, HeartToHeartSummary }
  from "../core/heart-to-hearts";

export { createHeartEmblem, filterHeartEntries, HEART_ALBUM_FILTERS, heartEmblemMarkup,
  heartMemoryKeepsake, stepHeartAlbumFilter, type HeartAlbumFilter, type HeartEmblemState,
  type HeartMemoryKeepsake };

export type JournalHeartsAlbum = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: HeartToHeartSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: HeartToHeartSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

/** Creates the hand-inked Party Heart-to-Heart Scrapbook Album modal for Fae's Journal. */
export function createJournalHeartsAlbum(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void;
}): JournalHeartsAlbum {
  const overlay = element("div", "journal-hearts-overlay"); overlay.hidden = true;
  const card = element("article", "journal-hearts-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Heart-to-Hearts");
  const chrome = createHeartsCardChrome(card);
  const { closeBtn, filterBar, filterBtns, grid, spotSlot, treasuresBtn } = chrome;
  const meter = createJournalMeterBar(filterBar, "rose", "Heart-to-Heart memories shared");
  let openState = false, lastSig = "", activeFilter: HeartAlbumFilter = "all";
  let spotlightId: HeartToHeartId | null = null, tiles: HTMLElement[] = [];
  let latestSummary: HeartToHeartSummary | undefined, returnFocusEl: HTMLElement | null = null;
  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; spotlightId = null; lastSig = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const applySpotlight = (id: HeartToHeartId, prevNav: string | null = null): true => {
    spotlightId = id; card.scrollTop = 0; options?.onStep?.(); sync(latestSummary);
    const sel = prevNav !== null
      ? `.journal-hearts-spot-nav[data-spot-nav="${prevNav}"]` : ".journal-hearts-spot-back";
    (spotSlot.querySelector<HTMLElement>(sel) ?? card).focus({ preventScroll: true });
    return true;
  };
  const openSpotlight = (entry: HeartToHeartEntry): void => {
    if (entry.completed && latestSummary !== undefined) applySpotlight(entry.id);
  };
  const closeSpotlight = (): void => {
    if (spotlightId === null) return;
    const returnId = spotlightId; spotlightId = null; card.scrollTop = 0; options?.onStep?.();
    if (latestSummary !== undefined) sync(latestSummary);
    const origin = tiles.find((tile) => tile.getAttribute("data-heart") === returnId);
    (origin ?? card).focus({ preventScroll: true }); origin?.scrollIntoView?.({ block: "nearest" });
  };
  const stepSpotlight = (delta: -1 | 1): boolean => {
    const shared = (latestSummary?.entries ?? []).filter((e) => e.completed);
    if (spotlightId === null || shared.length <= 1) return false;
    const next = shared[cycleIndex(shared.findIndex((e) => e.id === spotlightId),
      shared.length, delta)];
    if (next === undefined) return false;
    const prevNav = document.activeElement instanceof HTMLElement
      ? document.activeElement.getAttribute("data-spot-nav") : null;
    return applySpotlight(next.id, prevNav);
  };
  const jumpSpotlight = (edge: "first" | "last"): boolean => {
    const shared = (latestSummary?.entries ?? []).filter((e) => e.completed);
    if (spotlightId === null || shared.length < 2) return false;
    const target = edge === "first" ? shared[0] : shared[shared.length - 1];
    return target !== undefined && target.id !== spotlightId ? applySpotlight(target.id) : false;
  };
  const sync = (summary: HeartToHeartSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined) { treasuresBtn.hidden = true; if (openState) clear(); return; }
    const complete = summary.total > 0 && summary.completed >= summary.total;
    const readyCount = summary.entries.filter((e) => e.unlocked && !e.completed).length;
    syncHeartsLauncher(treasuresBtn, summary, complete);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    syncHeartsFilterBar(filterBtns, summary, activeFilter, readyCount);
    const shared = summary.entries.filter((e) => e.completed);
    if (spotlightId !== null && !shared.some((e) => e.id === spotlightId)) spotlightId = null;
    const nextSig = heartsSummarySignature(activeFilter, spotlightId, summary);
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    meter.update(summary.completed, summary.total, `${summary.completed}/${summary.total}`);
    const nextTiles = renderHeartsContent(chrome, summary, shared, activeFilter, spotlightId,
      complete, { onInspect: openSpotlight, onBack: closeSpotlight, onStep: stepSpotlight });
    if (nextTiles !== null) tiles = nextTiles;
  };
  const selectFilter = (next: HeartAlbumFilter, focusPill: boolean): void => {
    const changed = activeFilter !== next; activeFilter = next;
    if (changed) { card.scrollTop = 0; options?.onStep?.(); }
    if (latestSummary !== undefined) sync(latestSummary);
    if (focusPill) filterBtns[next].focus({ preventScroll: true });
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    if (spotlightId !== null) { stepSpotlight(delta); return true; }
    selectFilter(stepHeartAlbumFilter(activeFilter, delta), true); return true;
  };
  for (const key of HEART_ALBUM_FILTERS)
    filterBtns[key].addEventListener("click", () => selectFilter(key, false));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  const open = (
    summary: HeartToHeartSummary | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    if (summary === undefined) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) returnFocusEl = returnTarget ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    activeFilter = "all"; spotlightId = null; lastSig = ""; openState = true;
    void preloadPortraitMedallions(); sync(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key, code } = event, noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const bDelta = modalBracketDelta(event), active = document.activeElement;
    if (isModalActivateKey(event) && active === closeBtn) { stop(); close(); return true; }
    if (spotlightId !== null) {
      if (isModalDismissKey(event)) { stop(); if (!event.repeat) closeSpotlight(); return true; }
      if (isModalActivateKey(event) && active instanceof HTMLButtonElement &&
        spotSlot.contains(active)) { stop(); active.click(); return true; }
      const stepD = noMod && key === "ArrowLeft" ? -1 : noMod && key === "ArrowRight" ? 1 : bDelta;
      if (stepD !== 0) { stop(); stepSpotlight(stepD); return true; }
      if (event.repeat && noMod && (key === "[" || key === "]" ||
        code === "BracketLeft" || code === "BracketRight")) { stop(); return true; }
      if (noMod && !event.repeat && !event.shiftKey && (key === "Home" || key === "End")) {
        stop(); jumpSpotlight(key === "Home" ? "first" : "last"); return true;
      }
      if (noMod && (key === "PageDown" || key === "PageUp")) {
        stop(); applyModalScrollKey([card], key);
      }
      return true;
    }
    if (isModalDismissKey(event)) { stop(); if (!event.repeat) close(); return true; }
    if (isModalActivateKey(event) && active instanceof HTMLElement) {
      if (active instanceof HTMLButtonElement && filterBar.contains(active)) {
        stop(); active.click(); return true;
      }
      const entry = latestSummary?.entries.find((e) =>
        e.id === active.getAttribute("data-heart") && e.completed);
      if (entry !== undefined) { stop(); openSpotlight(entry); return true; }
    }
    if (bDelta !== 0) {
      stop(); selectFilter(stepHeartAlbumFilter(activeFilter, bDelta), true); return true;
    }
    if (event.repeat && noMod && (key === "[" || key === "]" ||
      code === "BracketLeft" || code === "BracketRight")) { stop(); return true; }
    const dFilter = HEART_ALBUM_FILTERS[modalDigitIndex(event, HEART_ALBUM_FILTERS.length)];
    if (dFilter !== undefined) { stop(); selectFilter(dFilter, true); return true; }
    if (noMod && (key === "PageDown" || key === "PageUp")) {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    if (!noMod || tiles.length === 0) return true;
    const next = stepGridCardIndex(tiles.findIndex((t) => t === active), tiles.length, key, 2);
    if (next !== null) {
      stop(); const target = tiles[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };
  return {
    overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown,
  };
}
