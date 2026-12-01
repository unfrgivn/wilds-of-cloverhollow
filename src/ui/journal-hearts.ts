import "./journal-hearts.css";
import { element, setAttribute, setText } from "./dom";
import {
  buildHeartSpotlight, buildHeartTile, createHeartEmblem, emptyHeartFilterMessage,
  filterHeartEntries, HEADER_HEART_MARKUP, HEART_ALBUM_FILTERS, heartEmblemMarkup,
  heartMemoryKeepsake, makeHeartButton, makeHeartSvg, stepHeartAlbumFilter,
  type HeartAlbumFilter, type HeartEmblemState, type HeartMemoryKeepsake,
} from "./journal-hearts-art";
import {
  applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepGridCardIndex,
} from "./journal-nav";
import { createJournalMeterBar } from "./journal-meter-bar";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type {
  HeartToHeartEntry, HeartToHeartId, HeartToHeartSummary,
} from "../core/heart-to-hearts";

export {
  createHeartEmblem, filterHeartEntries, HEART_ALBUM_FILTERS, heartEmblemMarkup,
  heartMemoryKeepsake, stepHeartAlbumFilter,
  type HeartAlbumFilter, type HeartEmblemState, type HeartMemoryKeepsake,
};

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
  const head = element("div", "journal-hearts-head", card);
  const titleWrap = element("div", "journal-hearts-title-wrap", head);
  const title = element("h3", "journal-hearts-title"); title.textContent = "HEART-TO-HEARTS";
  const count = element("span", "journal-hearts-count");
  setAttribute(count, "aria-live", "polite"); setAttribute(count, "aria-atomic", "true");
  titleWrap.append(makeHeartSvg("journal-hearts-emblem", HEADER_HEART_MARKUP), title, count);
  const closeBtn = makeHeartButton("journal-hearts-close", "Close Heart-to-Hearts", "×");
  closeBtn.title = "Close Heart-to-Heart Album (Esc)";
  head.append(closeBtn);
  const filterBar = element("div", "journal-hearts-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter Heart-to-Hearts");
  const filterBtns: Record<HeartAlbumFilter, HTMLButtonElement> = {
    all: makeHeartButton("journal-hearts-filter", "Show all Heart-to-Hearts", "All · 6"),
    done: makeHeartButton("journal-hearts-filter", "Show shared Heart-to-Hearts", "Shared · 0"),
    ready: makeHeartButton("journal-hearts-filter", "Show ready Heart-to-Hearts", "Ready · 0"),
  };
  HEART_ALBUM_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key];
    setAttribute(btn, "data-heart-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`;
    filterBar.append(btn);
  });
  const meter = createJournalMeterBar(filterBar, "rose", "Heart-to-Heart memories shared");
  const grid = element("div", "journal-hearts-grid", card); setAttribute(grid, "role", "list");
  const emptyNote = element("p", "journal-hearts-empty", card); emptyNote.hidden = true;
  const spotSlot = element("div", "journal-hearts-spot-slot", card); spotSlot.hidden = true;
  const footer = element("p", "journal-hearts-footer", card);
  const treasuresBtn = makeHeartButton(
    "journal-hearts-btn", "Open Heart-to-Hearts", "♥ Hearts · 0/6",
  );
  treasuresBtn.hidden = true;
  let openState = false; let lastSig = ""; let activeFilter: HeartAlbumFilter = "all";
  let spotlightId: HeartToHeartId | null = null; let tiles: HTMLElement[] = [];
  let latestSummary: HeartToHeartSummary | undefined; let returnFocusEl: HTMLElement | null = null;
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
    if (spotlightId === null || latestSummary === undefined) return false;
    const shared = latestSummary.entries.filter((entry) => entry.completed);
    if (shared.length <= 1) return false;
    const cur = shared.findIndex((e) => e.id === spotlightId);
    const next = shared[cycleIndex(cur, shared.length, delta)];
    if (next === undefined) return false;
    const prevNav = document.activeElement instanceof HTMLElement
      ? document.activeElement.getAttribute("data-spot-nav") : null;
    return applySpotlight(next.id, prevNav);
  };
  const jumpSpotlight = (edge: "first" | "last"): boolean => {
    const shared = (latestSummary?.entries ?? []).filter((e) => e.completed);
    if (spotlightId === null || shared.length < 2) return false;
    const target = edge === "first" ? shared[0] : shared[shared.length - 1];
    if (target === undefined || target.id === spotlightId) return false;
    return applySpotlight(target.id);
  };
  const sync = (summary: HeartToHeartSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined) { treasuresBtn.hidden = true; if (openState) clear(); return; }
    const complete = summary.total > 0 && summary.completed >= summary.total;
    const readyCount = summary.entries.filter((e) => e.unlocked && !e.completed).length;
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", complete);
    setText(treasuresBtn, `♥ Hearts · ${summary.completed}/${summary.total}`);
    setAttribute(treasuresBtn, "aria-label",
      `Open Heart-to-Hearts, ${summary.completed} of ${summary.total} shared`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    setText(filterBtns.all, `All · ${summary.total}`);
    setText(filterBtns.done, `Shared · ${summary.completed}`);
    setText(filterBtns.ready, `Ready · ${readyCount}`);
    for (const key of HEART_ALBUM_FILTERS) {
      const active = key === activeFilter;
      filterBtns[key].classList.toggle("is-active", active);
      setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
    }
    const shared = summary.entries.filter((e) => e.completed);
    if (spotlightId !== null && !shared.some((e) => e.id === spotlightId)) spotlightId = null;
    const nextSig = `${activeFilter}:${spotlightId ?? ""}::${summary.entries
      .map((e) => `${e.id}:${e.unlocked ? 1 : 0}:${e.completed ? 1 : 0}`).join("|")}`;
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    meter.update(summary.completed, summary.total, `${summary.completed}/${summary.total}`);
    count.classList.toggle("is-complete", complete);
    setText(count, complete ? `♥ ${summary.completed}/${summary.total} ALL HEARTS SHARED!`
      : `${summary.completed}/${summary.total}`);
    footer.classList.toggle("is-complete", complete);
    const spot = spotlightId === null ? undefined : shared.find((e) => e.id === spotlightId);
    if (spot !== undefined) {
      filterBar.hidden = true; grid.hidden = true; emptyNote.hidden = true; spotSlot.hidden = false;
      spotSlot.replaceChildren(buildHeartSpotlight(
        spot, shared, { onBack: closeSpotlight, onStep: stepSpotlight },
      ));
      setText(footer, shared.length > 1
        ? "Use ← / → or [ / ] to browse shared memories · Esc to return to album"
        : "Press Esc to return to the Heart-to-Hearts album");
      return;
    }
    filterBar.hidden = false; spotSlot.hidden = true; spotSlot.replaceChildren();
    tiles = filterHeartEntries(summary.entries, activeFilter).map((entry) => {
      const tile = buildHeartTile(entry, openSpotlight);
      setAttribute(tile, "role", "listitem"); return tile;
    });
    grid.replaceChildren(...tiles); grid.hidden = tiles.length === 0;
    emptyNote.hidden = tiles.length > 0;
    if (tiles.length === 0) setText(emptyNote, emptyHeartFilterMessage(activeFilter));
    setText(footer, complete ? "♥ All 6 Heart-to-Hearts Shared — True Cloverhollow Best Friends!"
      : "Look for floating heart bubbles in the valley to share Heart-to-Hearts!");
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
    const { key, code } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const bDelta = modalBracketDelta(event);
    const active = document.activeElement;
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
    if (!noMod) return true;
    const len = tiles.length; if (len === 0) return true;
    const idx = tiles.findIndex((tile) => tile === active);
    const next = stepGridCardIndex(idx, len, key, 2);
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
