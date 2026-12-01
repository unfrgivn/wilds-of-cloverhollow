import { element, setAttribute, setText } from "./dom";
import { buildHeartSpotlight, buildHeartTile, emptyHeartFilterMessage, filterHeartEntries,
  HEADER_HEART_MARKUP, HEART_ALBUM_FILTERS, makeHeartButton, makeHeartSvg,
  type HeartAlbumFilter } from "./journal-hearts-art";
import type { HeartToHeartEntry, HeartToHeartId, HeartToHeartSummary }
  from "../core/heart-to-hearts";

export type HeartsCardChrome = {
  count: HTMLSpanElement; closeBtn: HTMLButtonElement; filterBar: HTMLDivElement;
  filterBtns: Record<HeartAlbumFilter, HTMLButtonElement>; grid: HTMLDivElement;
  emptyNote: HTMLParagraphElement; spotSlot: HTMLDivElement; footer: HTMLParagraphElement;
  treasuresBtn: HTMLButtonElement;
};
export type HeartsContentHandlers = {
  onInspect: (entry: HeartToHeartEntry) => void;
  onBack: () => void; onStep: (delta: -1 | 1) => void;
};

/** Builds the Heart-to-Hearts album header, filters, grid, spotlight slot, and launcher button. */
export function createHeartsCardChrome(card: HTMLElement): HeartsCardChrome {
  const head = element("div", "journal-hearts-head", card),
    titleWrap = element("div", "journal-hearts-title-wrap", head),
    title = element("h3", "journal-hearts-title"),
    count = element("span", "journal-hearts-count"),
    closeBtn = makeHeartButton("journal-hearts-close", "Close Heart-to-Hearts", "×"),
    filterBar = element("div", "journal-hearts-filters", card);
  title.textContent = "HEART-TO-HEARTS";
  setAttribute(count, "aria-live", "polite"); setAttribute(count, "aria-atomic", "true");
  titleWrap.append(makeHeartSvg("journal-hearts-emblem", HEADER_HEART_MARKUP), title, count);
  closeBtn.title = "Close Heart-to-Heart Album (Esc)"; head.append(closeBtn);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter Heart-to-Hearts");
  const filterBtns: Record<HeartAlbumFilter, HTMLButtonElement> = {
    all: makeHeartButton("journal-hearts-filter", "Show all Heart-to-Hearts", "All · 6"),
    done: makeHeartButton("journal-hearts-filter", "Show shared Heart-to-Hearts", "Shared · 0"),
    ready: makeHeartButton("journal-hearts-filter", "Show ready Heart-to-Hearts", "Ready · 0"),
  };
  HEART_ALBUM_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key]; setAttribute(btn, "data-heart-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`; filterBar.append(btn);
  });
  const grid = element("div", "journal-hearts-grid", card),
    emptyNote = element("p", "journal-hearts-empty", card),
    spotSlot = element("div", "journal-hearts-spot-slot", card),
    footer = element("p", "journal-hearts-footer", card),
    treasuresBtn = makeHeartButton("journal-hearts-btn", "Open Heart-to-Hearts", "♥ Hearts · 0/6");
  setAttribute(grid, "role", "list");
  emptyNote.hidden = true; spotSlot.hidden = true; treasuresBtn.hidden = true;
  return {
    count, closeBtn, filterBar, filterBtns, grid, emptyNote, spotSlot, footer, treasuresBtn,
  };
}

/** Computes a compact signature for skipping redundant Heart-to-Hearts album DOM rebuilds. */
export const heartsSummarySignature = (
  activeFilter: HeartAlbumFilter, spotlightId: HeartToHeartId | null, summary: HeartToHeartSummary,
): string => `${activeFilter}:${spotlightId ?? ""}::${summary.entries
  .map((e) => `${e.id}:${e.unlocked ? 1 : 0}:${e.completed ? 1 : 0}`).join("|")}`;
/** Updates the Field Treasures launcher button state for Heart-to-Hearts. */
export function syncHeartsLauncher(
  treasuresBtn: HTMLButtonElement, summary: HeartToHeartSummary, complete: boolean,
): void {
  treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", complete);
  setText(treasuresBtn, `♥ Hearts · ${summary.completed}/${summary.total}`);
  setAttribute(treasuresBtn, "aria-label",
    `Open Heart-to-Hearts, ${summary.completed} of ${summary.total} shared`);
}
/** Updates filter pill counts and pressed states for the active Heart-to-Hearts filter. */
export function syncHeartsFilterBar(
  filterBtns: Record<HeartAlbumFilter, HTMLButtonElement>,
  summary: HeartToHeartSummary, activeFilter: HeartAlbumFilter, readyCount: number,
): void {
  setText(filterBtns.all, `All · ${summary.total}`);
  setText(filterBtns.done, `Shared · ${summary.completed}`);
  setText(filterBtns.ready, `Ready · ${readyCount}`);
  for (const key of HEART_ALBUM_FILTERS) {
    const active = key === activeFilter; filterBtns[key].classList.toggle("is-active", active);
    setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
  }
}
/** Renders either the Keepsake Spotlight panel or the filtered Heart-to-Hearts tile grid. */
export function renderHeartsContent(
  chrome: HeartsCardChrome, summary: HeartToHeartSummary, shared: readonly HeartToHeartEntry[],
  activeFilter: HeartAlbumFilter, spotlightId: HeartToHeartId | null, complete: boolean,
  handlers: HeartsContentHandlers,
): HTMLElement[] | null {
  chrome.count.classList.toggle("is-complete", complete);
  setText(chrome.count, complete ? `♥ ${summary.completed}/${summary.total} ALL HEARTS SHARED!`
    : `${summary.completed}/${summary.total}`);
  chrome.footer.classList.toggle("is-complete", complete);
  const spot = spotlightId === null ? undefined : shared.find((e) => e.id === spotlightId);
  if (spot !== undefined) {
    chrome.filterBar.hidden = true; chrome.grid.hidden = true; chrome.emptyNote.hidden = true;
    chrome.spotSlot.hidden = false;
    chrome.spotSlot.replaceChildren(buildHeartSpotlight(spot, shared, handlers));
    setText(chrome.footer, shared.length > 1
      ? "Use ← / → or [ / ] to browse shared memories · Esc to return to album"
      : "Press Esc to return to the Heart-to-Hearts album");
    return null;
  }
  chrome.filterBar.hidden = false; chrome.spotSlot.hidden = true; chrome.spotSlot.replaceChildren();
  const tiles = filterHeartEntries(summary.entries, activeFilter).map((entry) => {
    const tile = buildHeartTile(entry, handlers.onInspect);
    setAttribute(tile, "role", "listitem"); return tile;
  });
  chrome.grid.replaceChildren(...tiles); chrome.grid.hidden = tiles.length === 0;
  chrome.emptyNote.hidden = tiles.length > 0;
  if (tiles.length === 0) setText(chrome.emptyNote, emptyHeartFilterMessage(activeFilter));
  setText(chrome.footer, complete
    ? "♥ All 6 Heart-to-Hearts Shared — True Cloverhollow Best Friends!"
    : "Look for floating heart bubbles in the valley to share Heart-to-Hearts!");
  return tiles;
}
