import "./journal-arcade.css";
import { element, setAttribute, setText } from "./dom";
import type { JournalFieldNoteSource } from "./journal-field-note-data";
import { applyModalScrollKey } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import {
  evaluateMinigameLedger, gameHostExpression,
  type MinigameLedgerSummary, type ValleyGameEntry,
} from "../platform/minigame-ledger";

const SVG_NS = "http://www.w3.org/2000/svg";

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
  handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Pure inner SVG markup for the hand-inked golden arcade-trophy header emblem (no SVG text). */
export const HEADER_ARCADE_MARKUP =
  '<path d="M 9.2 7.2 H 6.4 C 5.1 7.2 4.6 9 5.2 11.1 C 5.8 13.2 7.5 14.3 9.5 14.2 ' +
  'M 22.8 7.2 H 25.6 C 26.9 7.2 27.4 9 26.8 11.1 C 26.2 13.2 24.5 14.3 22.5 14.2" ' +
  'fill="none" stroke="#47321f" stroke-width="1.75" stroke-linecap="round"/>' +
  '<path d="M 14 20.2 H 18 V 23.2 L 21.8 25.2 V 27.4 H 10.2 V 25.2 L 14 23.2 Z" ' +
  'fill="#e6b647" stroke="#47321f" stroke-width="1.55" stroke-linejoin="round"/>' +
  '<path d="M 9.2 5.4 H 22.8 V 13.6 C 22.8 17.6 19.8 20.4 16 20.4 ' +
  'C 12.2 20.4 9.2 17.6 9.2 13.6 Z" ' +
  'fill="#ffd966" stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 16 8.4 L 17.2 11.3 L 20.2 12.1 L 17.8 14 L 18.6 17 L 16 15.3 ' +
  'L 13.4 17 L 14.2 14 L 11.8 12.1 L 14.8 11.3 Z" ' +
  'fill="#fff8d6" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>' +
  '<path d="M 26.2 2.8 L 27 4.7 L 28.9 5.5 L 27 6.3 L 26.2 8.2 L 25.4 6.3 ' +
  'L 23.5 5.5 L 25.4 4.7 Z" fill="#ffe878" stroke="#47321f" stroke-width="0.95" ' +
  'stroke-linejoin="round"/>' +
  '<circle cx="6.2" cy="4.8" r="1.4" fill="#f7b779" stroke="#47321f" stroke-width="0.9"/>';

const CHAMPION_BADGE_MARKUP =
  '<circle cx="16" cy="16" r="13.2" fill="#ffd966" stroke="#47321f" stroke-width="2.2"/>' +
  '<path d="M 16 7.4 L 18.4 13.1 L 24.4 13.8 L 19.8 17.8 L 21.2 23.8 L 16 20.6 ' +
  'L 10.8 23.8 L 12.2 17.8 L 7.6 13.8 L 13.6 13.1 Z" fill="#fff8d6" stroke="#47321f" ' +
  'stroke-width="1.5" stroke-linejoin="round"/>';

function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}

function makeButton(className: string, ariaLabel: string, text: string): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel); btn.textContent = text;
  return btn;
}

const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

function summarizeFromView(view: JournalFieldNoteSource | null | undefined): MinigameLedgerSummary {
  const prizesOwned = view?.prizesOwned ?? view?.prizes?.filter((p) => p.owned).length ?? 0;
  const prizesTotal = view?.prizesTotal ?? view?.prizes?.length ?? 13;
  return evaluateMinigameLedger({ records: view?.arcadeRecords, prizesOwned, prizesTotal });
}

function ledgerSignature(summary: MinigameLedgerSummary): string {
  return summary.games.map((g) => `${g.id}:${g.best}:${g.stars}:${g.bestLabel}`).join("|");
}

function buildGameCard(entry: ValleyGameEntry): HTMLElement {
  const cls = entry.stars === 3 ? "is-champion" : entry.played ? "is-played" : "is-unplayed";
  const card = element("article", `journal-arcade-item ${cls}`);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-game", entry.id); setAttribute(card, "data-stars", String(entry.stars));
  if (entry.played) card.style.borderLeftColor = entry.accent;

  const portraitWrap = element("div", "journal-arcade-portrait-wrap", card);
  portraitWrap.append(createPortraitMedallion(
    entry.hostCast, gameHostExpression(entry.stars),
    { size: 38, className: "journal-arcade-host", accent: entry.accent },
  ));
  if (entry.stars === 3) {
    portraitWrap.append(makeSvg("journal-arcade-corner-badge", CHAMPION_BADGE_MARKUP));
  }

  const body = element("div", "journal-arcade-body", card);
  const top = element("div", "journal-arcade-row-top", body);
  element("span", "journal-arcade-name", top).textContent = entry.title;
  element("span", "journal-arcade-loc", top).textContent = entry.location;

  const bottom = element("div", "journal-arcade-row-bottom", body);
  const stars = element("span", "journal-arcade-stars", bottom);
  setAttribute(stars, "role", "img");
  setAttribute(stars, "aria-label", `${entry.stars} of 3 stars`);
  for (let i = 0; i < 3; i += 1) {
    const pip = element("span", i < entry.stars ? "is-filled" : "is-empty", stars);
    setAttribute(pip, "aria-hidden", "true"); pip.textContent = i < entry.stars ? "★" : "☆";
  }
  element("span", "journal-arcade-best", bottom).textContent = entry.bestLabel;
  const goalCls = entry.stars === 3 ? "journal-arcade-goal is-champion" : "journal-arcade-goal";
  element("span", goalCls, bottom).textContent = entry.nextGoalLabel;
  return card;
}

function stepCardIndex(idx: number, len: number, key: string): number | null {
  if (key === "Home") return 0;
  if (key === "End") return len - 1;
  if (key === "ArrowRight") return idx === -1 ? 0 : (idx + 1) % len;
  if (key === "ArrowLeft") return idx === -1 ? len - 1 : (idx - 1 + len) % len;
  if (key === "ArrowDown") {
    return idx === -1 ? 0 : idx + 2 < len ? idx + 2 : idx === len - 2 ? len - 1 : idx % 2;
  }
  if (key === "ArrowUp") {
    if (idx === -1) return len - 1;
    if (idx === len - 1 && len % 2 === 1) return Math.max(0, len - 3);
    return idx >= 2 ? idx - 2 : len - 1;
  }
  return null;
}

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
  head.append(closeBtn);

  const grid = element("div", "journal-arcade-grid", card); setAttribute(grid, "role", "list");
  const footer = element("p", "journal-arcade-footer", card);
  setAttribute(footer, "aria-live", "polite"); setAttribute(footer, "aria-atomic", "true");
  const treasuresBtn = makeButton("journal-arcade-btn", "Open Valley Games", "🏆 Games");

  let openState = false; let lastSig = ""; let cards: HTMLElement[] = [];
  let returnFocusEl: HTMLElement | null = null;

  const clear = (): void => {
    returnFocusEl = null;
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
    countPill.classList.toggle("is-complete", summary.allMastered);
    setText(countPill, summary.allMastered
      ? `★ ${summary.starsEarned}/${summary.starsTotal} CHAMPION!`
      : `${summary.starsEarned}/${summary.starsTotal} ★`);
    cards = summary.games.map(buildGameCard); grid.replaceChildren(...cards);
    footer.classList.toggle("is-complete", summary.allMastered);
    setText(footer, summary.allMastered
      ? "★ All 7 Valley Games Mastered — Cloverhollow Arcade & Festival Champion!"
      : `${summary.playedCount}/${summary.gamesTotal} games played · ` +
        `${summary.starsEarned}/${summary.starsTotal} ★ — visit Arcade, Clubhouse, Bay & Plaza!`);
  };

  const sync = (view: JournalFieldNoteSource | null | undefined): void => {
    const summary = summarizeFromView(view);
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", summary.allMastered);
    setText(treasuresBtn, summary.starsEarned > 0
      ? `🏆 Games · ${summary.starsEarned}/${summary.starsTotal} ★` : "🏆 Games");
    setAttribute(treasuresBtn, "aria-label",
      `Open Valley Games, ${summary.starsEarned} of ${summary.starsTotal} stars earned`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    const nextSig = ledgerSignature(summary);
    if (nextSig === lastSig) return;
    lastSig = nextSig; renderContent(summary);
  };

  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  const open = (
    view: JournalFieldNoteSource | null | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    openState = true; lastSig = ""; void preloadPortraitMedallions(); sync(view);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key;
    if (["Escape", "x", "X", "b", "B"].includes(key)) { stop(); close(); return true; }
    if ((key === "Enter" || key === " ") && document.activeElement === closeBtn) {
      stop(); close(); return true;
    }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const len = cards.length;
    if (len === 0) return true;
    const idx = cards.findIndex((node) => node === document.activeElement);
    const next = stepCardIndex(idx, len, key);
    if (next !== null) {
      stop();
      const target = cards[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
      if (next !== idx) options?.onStep?.();
    }
    return true;
  };

  return {
    overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, handleKeydown,
  };
}
