import "./journal-curator-medallions.css";
import "./journal-gems-filters.css";
import { element, setAttribute, setText } from "./dom";
import {
  GEM_LEDGER_FILTERS, buildGemTile, buildGeodePip, createHeaderEmblem, emptyGemFilterMessage,
  filterStarGems, gemGridColumns, makeGemButton, stepGemLedgerFilter, stepGeodePipFocus,
  type GemLedgerFilter,
} from "./journal-gems-card";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepGridCardIndex, stepToolbarButtonFocus,
} from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { StarGemEntry } from "../core/journal";

export {
  GEM_LEDGER_FILTERS, createStarGemIcon, emptyGemFilterMessage, filterStarGems, geodePipLabel,
  stepGemLedgerFilter, stepGeodePipFocus, type GemLedgerFilter,
} from "./journal-gems-card";

export type JournalGemsLedger = {
  overlay: HTMLDivElement;
  open: (gems: readonly StarGemEntry[] | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (gems: readonly StarGemEntry[] | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

/** Creates the interactive Star Gem Field Ledger modal for Fae's Journal NOTES page. */
export function createJournalGemsLedger(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
}): JournalGemsLedger {
  const overlay = element("div", "journal-gems-overlay"); overlay.hidden = true;
  const card = element("article", "journal-gems-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Star Gem Field Ledger");
  const head = element("div", "journal-gems-head", card);
  const titleWrap = element("div", "journal-gems-title-wrap", head);
  const title = element("h3", "journal-gems-title"); title.textContent = "STAR GEM LEDGER";
  const count = element("span", "journal-gems-count");
  setAttribute(count, "aria-live", "polite"); setAttribute(count, "aria-atomic", "true");
  const curator = createPortraitMedallion("barnaby", "happy", {
    size: 36, className: "journal-gems-curator",
  });
  titleWrap.append(curator, createHeaderEmblem(), title, count);
  const closeBtn = makeGemButton("journal-gems-close", "Close Star Gem Ledger", "×");
  closeBtn.title = "Close Rainbow Star Gems Ledger (Esc)"; head.append(closeBtn);
  const toolbar = element("div", "journal-gems-toolbar", card);
  const filterGroup = element("div", "journal-gems-filters", toolbar);
  setAttribute(filterGroup, "role", "group");
  setAttribute(filterGroup, "aria-label", "Filter Star Gems");
  const filterBtns: Record<GemLedgerFilter, HTMLButtonElement> = {
    all: makeGemButton("journal-gems-filter", "Show all Star Gems", "All · 7"),
    found: makeGemButton("journal-gems-filter", "Show found Star Gems", "Found · 0"),
    hidden: makeGemButton("journal-gems-filter", "Show hidden Star Gems", "Hidden · 7"),
  };
  GEM_LEDGER_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key];
    setAttribute(btn, "data-gem-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`; filterGroup.append(btn);
  });
  const geode = element("div", "journal-gems-geode", toolbar);
  setAttribute(geode, "role", "progressbar"); setAttribute(geode, "aria-valuemin", "0");
  setAttribute(geode, "aria-valuemax", "7"); setAttribute(geode, "aria-valuenow", "0");
  setAttribute(geode, "aria-valuetext", "0 of 7 Star Gems (0%)");
  setAttribute(geode, "aria-label", "Rainbow Geode charge: 0 of 7 Star Gems found");
  const geodeLabel = element("span", "journal-gems-geode-label");
  setAttribute(geodeLabel, "aria-hidden", "true"); geodeLabel.textContent = "Geode";
  const grid = element("div", "journal-gems-grid", card); grid.setAttribute("role", "list");
  const emptyNote = element("p", "journal-gems-empty", card); emptyNote.hidden = true;
  const footer = element("p", "journal-gems-footer", card);

  let openState = false; let signature = ""; let activeFilter: GemLedgerFilter = "all";
  let latestGems: readonly StarGemEntry[] | undefined; let tiles: HTMLDivElement[] = [];
  let returnFocusEl: HTMLElement | null = null;
  let highlightTimer: ReturnType<typeof setTimeout> | null = null;
  let highlightedTile: HTMLDivElement | null = null;
  const clearJumpHighlight = (): void => {
    if (highlightTimer !== null) { clearTimeout(highlightTimer); highlightTimer = null; }
    highlightedTile?.classList.remove("is-jump-highlight"); highlightedTile = null;
  };
  const clear = (): void => {
    clearJumpHighlight();
    returnFocusEl = null; activeFilter = "all"; signature = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear(); options?.onVisibilityChange?.(false);
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  };
  const focusGem = (gemId: string): void => {
    if (!openState || latestGems === undefined) return;
    if (!tiles.some((tile) => tile.getAttribute("data-gem") === gemId)) {
      activeFilter = "all"; sync(latestGems);
    }
    const target = tiles.find((tile) => tile.getAttribute("data-gem") === gemId);
    if (target === undefined) return;
    clearJumpHighlight();
    target.focus({ preventScroll: true }); target.scrollIntoView?.({ block: "nearest" });
    target.classList.add("is-jump-highlight"); highlightedTile = target;
    highlightTimer = setTimeout(clearJumpHighlight, 1400);
  };
  const sync = (gems: readonly StarGemEntry[] | undefined): void => {
    latestGems = gems;
    if (!openState || gems === undefined || gems.length === 0) {
      if (!overlay.hidden) clear(); return;
    }
    overlay.hidden = false;
    const foundCount = gems.filter((entry) => entry.found).length; const total = gems.length;
    setText(filterBtns.all, `All · ${total}`); setText(filterBtns.found, `Found · ${foundCount}`);
    setText(filterBtns.hidden, `Hidden · ${total - foundCount}`);
    for (const key of GEM_LEDGER_FILTERS) {
      const active = key === activeFilter;
      filterBtns[key].classList.toggle("is-active", active);
      setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
    }
    const nextSignature = `${activeFilter}::${gems.map((e) => `${e.id}:${e.found}`).join("|")}`;
    if (nextSignature === signature) return;
    signature = nextSignature;
    const complete = total > 0 && foundCount >= total;
    count.classList.toggle("is-complete", complete);
    setText(count, complete ? `★ ${foundCount}/${total} COMPLETE!` : `${foundCount}/${total}`);
    geode.classList.toggle("is-complete", complete);
    const pct = Math.round((foundCount / Math.max(1, total)) * 100);
    const gemsOf = `${foundCount} of ${total} Star Gems`;
    setAttribute(geode, "aria-valuemax", String(total));
    setAttribute(geode, "aria-valuenow", String(foundCount));
    setAttribute(geode, "aria-valuetext", `${gemsOf} (${pct}%)`);
    setAttribute(geode, "aria-label", `Rainbow Geode charge: ${gemsOf} found`);
    setAttribute(geode, "title", `Rainbow Geode charge: ${gemsOf} (${pct}%)`);
    geode.replaceChildren(geodeLabel, ...gems.map((entry) => buildGeodePip(entry, focusGem)));
    tiles = filterStarGems(gems, activeFilter).map(buildGemTile);
    grid.replaceChildren(...tiles); grid.hidden = tiles.length === 0;
    emptyNote.hidden = tiles.length > 0;
    if (tiles.length === 0) setText(emptyNote, emptyGemFilterMessage(activeFilter));
    footer.classList.toggle("is-complete", complete);
    setText(footer, complete
      ? "★ All 7 Valley Star Gems found — Grandpa Barnaby's Rainbow Geode shines!"
      : "Bring all 7 Star Gems to Grandpa Barnaby at the Mountain Lodge!");
  };

  const selectFilter = (next: GemLedgerFilter, focusPill: boolean): void => {
    clearJumpHighlight();
    if (activeFilter !== next) card.scrollTop = 0;
    activeFilter = next; sync(latestGems);
    if (focusPill) filterBtns[next].focus({ preventScroll: true });
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    selectFilter(stepGemLedgerFilter(activeFilter, delta), true); return true;
  };
  for (const key of GEM_LEDGER_FILTERS)
    filterBtns[key].addEventListener("click", () => selectFilter(key, false));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  return {
    overlay,
    open: (gems, returnTarget) => {
      if (gems === undefined || gems.length === 0) return;
      const wasOpen = openState; options?.onBeforeOpen?.();
      void preloadPortraitMedallions();
      if (!openState) returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      activeFilter = "all"; signature = ""; openState = true; sync(gems);
      if (!overlay.hidden) card.focus({ preventScroll: true });
      if (!wasOpen) options?.onVisibilityChange?.(true);
    },
    sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown: (event) => {
      if (!openState) return false;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const key = event.key;
      if (isModalDismissKey(event)) { stop(); close(); return true; }
      const active = document.activeElement;
      if (isModalActivateKey(event) && active === closeBtn) { stop(); close(); return true; }
      if (isModalActivateKey(event) && active instanceof HTMLButtonElement &&
        (filterGroup.contains(active) || geode.contains(active))) {
        stop(); active.click(); return true;
      }
      const bDelta = modalBracketDelta(event);
      if (bDelta !== 0) {
        stop(); selectFilter(stepGemLedgerFilter(activeFilter, bDelta), true); return true;
      }
      if (event.repeat && (key === "[" || key === "]" ||
        event.code === "BracketLeft" || event.code === "BracketRight")) { stop(); return true; }
      const dFilter = GEM_LEDGER_FILTERS[modalDigitIndex(event, GEM_LEDGER_FILTERS.length)];
      if (dFilter !== undefined) { stop(); selectFilter(dFilter, true); return true; }
      if (key === "PageDown" || key === "PageUp") {
        stop(); applyModalScrollKey([grid, card], key); return true;
      }
      if (stepGeodePipFocus(geode, active, key)) { stop(); return true; }
      if (stepToolbarButtonFocus(GEM_LEDGER_FILTERS.map((k) => filterBtns[k]), active, key)) {
        stop(); return true;
      }
      const len = tiles.length; if (len === 0) return true;
      const cols = gemGridColumns(grid);
      const idx = tiles.findIndex((tile) => tile === active);
      const next = stepGridCardIndex(idx, len, key, cols);
      if (next !== null) {
        stop();
        const beforeTop = card.scrollTop; const target = tiles[next];
        target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
        const scrollFallback =
          (key === "ArrowDown" || key === "ArrowUp") && idx === -1 && card.scrollTop === beforeTop;
        if (key === "Home" || key === "End" || scrollFallback)
          applyModalScrollKey([grid, card], key);
      }
      return true;
    },
  };
}
