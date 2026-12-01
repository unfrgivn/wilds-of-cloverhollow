import "./journal-arcade.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  buildGameCard, formatValleyGameCardSummary, ledgerSignature, makeButton, makeSvg,
  summarizeFromView,
} from "./journal-arcade-card";
import {
  ARCADE_LEDGER_FILTERS, emptyArcadeFilterMessage, filterValleyGames, HEADER_ARCADE_MARKUP,
  stepArcadeLedgerFilter, type ArcadeLedgerFilter,
} from "./journal-arcade-helpers";
import type { JournalFieldNoteSource } from "./journal-field-note-data";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta, modalDigitIndex,
  stepGridCardIndex,
} from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { MinigameLedgerSummary } from "../platform/minigame-ledger";

export {
  ARCADE_LEDGER_FILTERS, emptyArcadeFilterMessage, filterValleyGames, formatValleyGameCardSummary,
  HEADER_ARCADE_MARKUP, stepArcadeLedgerFilter, type ArcadeLedgerFilter,
};

export type JournalArcadeLedgerOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void;
};

export type JournalArcadeLedgerModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (
    view: JournalFieldNoteSource | null | undefined, returnTarget?: HTMLElement | null,
  ) => void;
  sync: (view: JournalFieldNoteSource | null | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

/** Creates the hand-inked Valley Games & High-Score Trophy Ledger modal inside Fae's Journal. */
export function createJournalArcadeLedger(
  options?: JournalArcadeLedgerOptions,
): JournalArcadeLedgerModal {
  const overlay = element("div", "journal-arcade-overlay"); overlay.hidden = true;
  const card = element("article", "journal-arcade-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Valley Games");

  const head = element("div", "journal-arcade-head", card);
  const titleWrap = element("div", "journal-arcade-title-wrap", head);
  const title = element("h3", "journal-arcade-title"); title.textContent = "VALLEY GAMES";
  const countPill = element("span", "journal-arcade-count");
  setAttribute(countPill, "aria-live", "polite"); setAttribute(countPill, "aria-atomic", "true");
  titleWrap.append(makeSvg("journal-arcade-emblem", HEADER_ARCADE_MARKUP), title, countPill);
  const closeBtn = makeButton("journal-arcade-close", "Close Valley Games", "×");
  closeBtn.title = "Close Arcade Record Book (Esc)"; head.append(closeBtn);
  const toolbar = element("div", "journal-arcade-toolbar", card);
  const filterGroup = element("div", "journal-arcade-filters", toolbar);
  setAttribute(filterGroup, "role", "group");
  setAttribute(filterGroup, "aria-label", "Filter Valley Games");
  const filterBtns: Record<ArcadeLedgerFilter, HTMLButtonElement> = {
    all: makeButton("journal-arcade-filter", "Show all Valley Games", "All · 7"),
    champion: makeButton("journal-arcade-filter", "Show 3-star Champion games", "Champion ★★★ · 0"),
    progress: makeButton("journal-arcade-filter", "Show Valley Games to master", "To Master · 7"),
  };
  ARCADE_LEDGER_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key];
    setAttribute(btn, "data-arcade-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`;
    filterGroup.append(btn);
  });
  const meter = element("div", "journal-arcade-meter", toolbar);
  setAttribute(meter, "role", "progressbar");
  setAttribute(meter, "aria-valuemin", "0"); setAttribute(meter, "aria-valuemax", "21");
  setAttribute(meter, "aria-valuenow", "0");
  setAttribute(meter, "aria-valuetext", "0 of 21 stars (0%)");
  setAttribute(meter, "aria-label", "Valley Games stars: 0 of 21 stars earned");
  const meterTrack = element("span", "journal-arcade-meter-track", meter);
  setAttribute(meterTrack, "aria-hidden", "true");
  const meterFill = element("span", "journal-arcade-meter-fill", meterTrack);
  const meterText = element("span", "journal-arcade-meter-text", meter);
  setAttribute(meterText, "aria-hidden", "true");
  const grid = element("div", "journal-arcade-grid", card); setAttribute(grid, "role", "list");
  const emptyNote = element("p", "journal-arcade-empty", card); emptyNote.hidden = true;
  const footer = element("p", "journal-arcade-footer", card);
  setAttribute(footer, "aria-live", "polite"); setAttribute(footer, "aria-atomic", "true");
  const treasuresBtn = makeButton("journal-arcade-btn", "Open Valley Games", "🏆 Games");
  let openState = false; let lastSig = ""; let activeFilter: ArcadeLedgerFilter = "all";
  let latestSummary: MinigameLedgerSummary | null = null; let cards: HTMLElement[] = [];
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

  const renderContent = (summary: MinigameLedgerSummary): void => {
    const champCount = summary.games.filter((g) => g.stars >= 3).length;
    setText(filterBtns.all, `All · ${summary.gamesTotal}`);
    setText(filterBtns.champion, `Champion ★★★ · ${champCount}`);
    setText(filterBtns.progress, `To Master · ${summary.gamesTotal - champCount}`);
    for (const key of ARCADE_LEDGER_FILTERS) {
      const active = key === activeFilter;
      filterBtns[key].classList.toggle("is-active", active);
      setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
    }
    const pct = Math.round((summary.starsEarned / Math.max(1, summary.starsTotal)) * 100);
    const starsOf = `${summary.starsEarned} of ${summary.starsTotal}`;
    meter.classList.toggle("is-complete", summary.allMastered);
    setAttribute(meter, "aria-valuemax", String(summary.starsTotal));
    setAttribute(meter, "aria-valuenow", String(summary.starsEarned));
    setAttribute(meter, "aria-valuetext", `${starsOf} stars (${pct}%)`);
    setAttribute(meter, "aria-label", `Valley Games stars: ${starsOf} stars earned`);
    setAttribute(meter, "title", `Valley Games stars: ${starsOf} (${pct}%)`);
    setStyle(meterFill, "width", `${pct}%`); setText(meterText, `${pct}%`);

    countPill.classList.toggle("is-complete", summary.allMastered);
    setText(countPill, summary.allMastered
      ? `★ ${summary.starsEarned}/${summary.starsTotal} CHAMPION!`
      : `${summary.starsEarned}/${summary.starsTotal} ★`);
    cards = filterValleyGames(summary.games, activeFilter).map(buildGameCard);
    grid.replaceChildren(...cards); grid.hidden = cards.length === 0;
    emptyNote.hidden = cards.length > 0;
    if (cards.length === 0) setText(emptyNote, emptyArcadeFilterMessage(activeFilter));
    footer.classList.toggle("is-complete", summary.allMastered);
    setText(footer, summary.allMastered
      ? "★ All 7 Valley Games Mastered — Cloverhollow Arcade & Festival Champion!"
      : `${summary.playedCount}/${summary.gamesTotal} games played · ` +
        `${summary.starsEarned}/${summary.starsTotal} ★ — visit Arcade, Clubhouse, Bay & Plaza!`);
  };

  const syncSummary = (summary: MinigameLedgerSummary): void => {
    latestSummary = summary;
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", summary.allMastered);
    setText(treasuresBtn, summary.starsEarned > 0
      ? `🏆 Games · ${summary.starsEarned}/${summary.starsTotal} ★` : "🏆 Games");
    setAttribute(treasuresBtn, "aria-label",
      `Open Valley Games, ${summary.starsEarned} of ${summary.starsTotal} stars earned`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    const nextSig = ledgerSignature(summary, activeFilter);
    if (nextSig === lastSig) return;
    lastSig = nextSig; renderContent(summary);
  };
  const sync = (view: JournalFieldNoteSource | null | undefined): void =>
    syncSummary(summarizeFromView(view));

  const selectFilter = (next: ArcadeLedgerFilter, focusPill: boolean): void => {
    const changed = activeFilter !== next; activeFilter = next;
    if (changed) { grid.scrollTop = 0; card.scrollTop = 0; options?.onStep?.(); }
    if (latestSummary !== null) syncSummary(latestSummary);
    if (focusPill) filterBtns[next].focus({ preventScroll: true });
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    selectFilter(stepArcadeLedgerFilter(activeFilter, delta), true); return true;
  };
  for (const key of ARCADE_LEDGER_FILTERS)
    filterBtns[key].addEventListener("click", () => selectFilter(key, false));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  const open = (
    view: JournalFieldNoteSource | null | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) returnFocusEl = returnTarget ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    activeFilter = "all"; openState = true; lastSig = "";
    void preloadPortraitMedallions(); sync(view);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    const active = document.activeElement;
    if (isModalActivateKey(event) && active === closeBtn) { stop(); close(); return true; }
    if (isModalActivateKey(event) && active instanceof HTMLButtonElement &&
      filterGroup.contains(active)) { stop(); active.click(); return true; }
    const bDelta = modalBracketDelta(event);
    if (bDelta !== 0) {
      stop(); selectFilter(stepArcadeLedgerFilter(activeFilter, bDelta), true); return true;
    }
    if (event.repeat && !event.shiftKey && (event.code === "BracketLeft" ||
      event.code === "BracketRight" || key === "[" || key === "]")) { stop(); return true; }
    const dFilter = ARCADE_LEDGER_FILTERS[modalDigitIndex(event, ARCADE_LEDGER_FILTERS.length)];
    if (dFilter !== undefined) { stop(); selectFilter(dFilter, true); return true; }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const len = cards.length; if (len === 0) return true;
    const idx = cards.findIndex((node) => node === active);
    const next = stepGridCardIndex(idx, len, key, 2);
    if (next !== null) {
      stop(); const target = cards[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
      if (next !== idx) options?.onStep?.();
    }
    return true;
  };
  return {
    overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown,
  };
}
