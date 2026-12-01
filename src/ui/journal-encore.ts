import "./journal-encore.css";
import { element, setAttribute, setText } from "./dom";
import { emptyFilterMessage, ENCORE_CASE_FILTERS, filterEncoreCaseBosses,
  gridColumnCount, HEADER_TROPHY_MARKUP, stepEncoreCaseFilter, trophyEmblemMarkup,
  type EncoreCaseFilter } from "./journal-encore-art";
import { buildEncoreTile, isFocusable, makeButton, makeSvg } from "./journal-encore-card";
import { createJournalMeterBar } from "./journal-meter-bar";
import { applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepGridCardIndex, stepToolbarButtonFocus } from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { JournalEncoreSummary } from "../core/encore";
export { ENCORE_CASE_FILTERS, filterEncoreCaseBosses, HEADER_TROPHY_MARKUP, stepEncoreCaseFilter,
  trophyEmblemMarkup, type EncoreCaseFilter };

export type JournalEncoreCase = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: JournalEncoreSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: JournalEncoreSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Creates the hand-inked Dream Encore Trophy Case modal for Fae's Journal. */
export function createJournalEncoreCase(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void;
}): JournalEncoreCase {
  const overlay = element("div", "journal-encore-overlay"); overlay.hidden = true;
  const card = element("article", "journal-encore-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Dream Encore Trophies");
  const head = element("div", "journal-encore-head", card);
  const titleWrap = element("div", "journal-encore-title-wrap", head);
  const title = element("h3", "journal-encore-title"); title.textContent = "DREAM ENCORE TROPHIES";
  const count = element("span", "journal-encore-count");
  setAttribute(count, "aria-live", "polite"); setAttribute(count, "aria-atomic", "true");
  titleWrap.append(makeSvg("journal-encore-emblem", HEADER_TROPHY_MARKUP), title, count);
  const closeBtn = makeButton("journal-encore-close", "Close Dream Encore Trophies", "×");
  closeBtn.title = "Close Dream Encore Trophy Case (Esc)";
  head.append(closeBtn);
  const filterBar = element("div", "journal-encore-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter Encore trophies");
  const filterBtns: Record<EncoreCaseFilter, HTMLButtonElement> = {
    all: makeButton("journal-encore-filter", "Show all Encore trophies", "All · 16"),
    earned: makeButton("journal-encore-filter", "Show earned Encore trophies", "Earned · 0"),
    unclaimed: makeButton(
      "journal-encore-filter", "Show Encore bosses to challenge", "To Challenge · 16",
    ),
  };
  ENCORE_CASE_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key];
    setAttribute(btn, "data-encore-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`;
    filterBar.append(btn);
  });
  const meter = createJournalMeterBar(filterBar, "lavender", "Dream Encore stars earned");
  const grid = element("div", "journal-encore-grid", card); setAttribute(grid, "role", "list");
  const emptyNote = element("p", "journal-encore-empty", card); emptyNote.hidden = true;
  const footer = element("p", "journal-encore-footer", card);
  const treasuresBtn = makeButton(
    "journal-encore-btn", "Open Dream Encore Trophies", "★ Encore · 0/16",
  );
  treasuresBtn.hidden = true;
  let openState = false; let lastSig = ""; let activeFilter: EncoreCaseFilter = "all";
  let tiles: HTMLElement[] = []; let latestSummary: JournalEncoreSummary | undefined;
  let returnFocusEl: HTMLElement | null = null;
  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; lastSig = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const sync = (summary: JournalEncoreSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined || !summary.unlocked) {
      treasuresBtn.hidden = true;
      if (openState) clear();
      return;
    }
    const complete = summary.total > 0 && summary.earned >= summary.total;
    const unclaimed = Math.max(0, summary.total - summary.earned);
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", complete);
    setText(treasuresBtn, `★ Encore · ${summary.earned}/${summary.total}`);
    const aria = `Open Dream Encore Trophies, ${summary.earned} of ${summary.total} claimed`;
    setAttribute(treasuresBtn, "aria-label", aria);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    setText(filterBtns.all, `All · ${summary.total}`);
    setText(filterBtns.earned, `Earned · ${summary.earned}`);
    setText(filterBtns.unclaimed, `To Challenge · ${unclaimed}`);
    for (const key of ENCORE_CASE_FILTERS) {
      const active = key === activeFilter;
      filterBtns[key].classList.toggle("is-active", active);
      setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
    }
    const nextSig = `${activeFilter}::${summary.entries
      .map((entry) => `${entry.id}:${entry.won ? 1 : 0}:${entry.stars}`).join("|")}`;
    if (nextSig === lastSig) return;
    lastSig = nextSig;
    const starsEarned = summary.entries.reduce((sum, entry) => sum + entry.stars, 0);
    const starsTotal = summary.entries.reduce((sum, entry) => sum + entry.maxStars, 0);
    meter.update(starsEarned, starsTotal, `${starsEarned}/${starsTotal} ★`);
    count.classList.toggle("is-complete", complete);
    setText(count, complete ? `★ ${summary.earned}/${summary.total} ENCORE MASTER!`
      : `${summary.earned}/${summary.total}`);
    const visible = filterEncoreCaseBosses(summary.entries, activeFilter);
    tiles = visible.map((entry) => buildEncoreTile(entry, summary.unlocked));
    grid.replaceChildren(...tiles); grid.hidden = tiles.length === 0;
    emptyNote.hidden = tiles.length > 0;
    if (tiles.length === 0) setText(emptyNote, emptyFilterMessage(activeFilter));
    footer.classList.toggle("is-complete", complete);
    const doneText = `★ All ${summary.total} Dream Encore Trophies Claimed — ` +
      "Radiant Trophy Gleams in the Clubhouse!";
    const openText =
      "Visit the Wildlife Sanctuary Dream Memory Shrine to replay bosses with Star Challenges!";
    setText(footer, complete ? doneText : openText);
  };
  const selectFilter = (next: EncoreCaseFilter, focusPill: boolean): void => {
    const changed = activeFilter !== next;
    activeFilter = next;
    if (changed) { card.scrollTop = 0; options?.onStep?.(); }
    if (latestSummary !== undefined) sync(latestSummary);
    if (focusPill) filterBtns[next].focus({ preventScroll: true });
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    selectFilter(stepEncoreCaseFilter(activeFilter, delta), true); return true;
  };
  for (const key of ENCORE_CASE_FILTERS)
    filterBtns[key].addEventListener("click", () => selectFilter(key, false));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  const open = (
    summary: JournalEncoreSummary | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    if (summary === undefined || !summary.unlocked) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    activeFilter = "all"; lastSig = ""; openState = true;
    void preloadPortraitMedallions(); sync(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    if (isModalActivateKey(event) && document.activeElement === closeBtn) {
      stop(); close(); return true;
    }
    if (event.repeat && noMod && !event.shiftKey &&
      (event.code === "BracketLeft" || event.code === "BracketRight")) { stop(); return true; }
    const filterDelta = modalBracketDelta(event);
    if (filterDelta !== 0) {
      stop(); selectFilter(stepEncoreCaseFilter(activeFilter, filterDelta), true); return true;
    }
    const digitIdx = modalDigitIndex(event, ENCORE_CASE_FILTERS.length);
    const digitFilter = digitIdx === -1 ? undefined : ENCORE_CASE_FILTERS[digitIdx];
    if (digitFilter !== undefined) { stop(); selectFilter(digitFilter, true); return true; }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const active = document.activeElement;
    if (stepToolbarButtonFocus(ENCORE_CASE_FILTERS.map((k) => filterBtns[k]), active, key)) {
      stop(); return true;
    }
    const len = tiles.length;
    if (len === 0) return true;
    const stepCols = gridColumnCount(tiles);
    const idx = tiles.findIndex((tile) => tile === active);
    const next = stepGridCardIndex(idx, len, key, stepCols);
    if (next !== null) {
      stop();
      const target = tiles[next];
      target?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };
  return {
    overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown,
  };
}
