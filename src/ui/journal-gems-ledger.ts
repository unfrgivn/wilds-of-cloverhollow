import "./journal-curator-medallions.css";
import "./journal-gems-filters.css";
import { element, setAttribute, setText } from "./dom";
import { gemMarkup } from "./icons";
import { applyModalScrollKey, cycleIndex, isModalDismissKey, modalDigitIndex } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { StarGemEntry } from "../core/journal";

const svgNamespace = "http://www.w3.org/2000/svg";

export type GemLedgerFilter = "all" | "found" | "hidden";
export const GEM_LEDGER_FILTERS: readonly GemLedgerFilter[] = ["all", "found", "hidden"];

/** Cycles the active Star Gem Ledger filter pill forward or backward with wrap-around. */
export function stepGemLedgerFilter(current: GemLedgerFilter, delta: -1 | 1): GemLedgerFilter {
  const idx = GEM_LEDGER_FILTERS.indexOf(current);
  return GEM_LEDGER_FILTERS[cycleIndex(idx, GEM_LEDGER_FILTERS.length, delta)] ?? "all";
}

/** Filters Star Gem entries by the active Star Gem Ledger filter pill. */
export function filterStarGems<T extends { found: boolean }>(
  gems: readonly T[], filter: GemLedgerFilter,
): T[] {
  if (filter === "found") return gems.filter((entry) => entry.found);
  if (filter === "hidden") return gems.filter((entry) => !entry.found);
  return [...gems];
}

/** Friendly empty-state copy when a filtered Star Gem pool has zero matches. */
export function emptyGemFilterMessage(filter: GemLedgerFilter): string {
  if (filter === "found") {
    return "No Star Gems found yet — follow Grandpa Barnaby's field hints across Cloverhollow!";
  }
  if (filter === "hidden") {
    return "★ All 7 Valley Star Gems found — none left hidden anywhere in Cloverhollow!";
  }
  return "No Star Gems recorded in this ledger yet.";
}

export type JournalGemsLedger = {
  overlay: HTMLDivElement;
  open: (gems: readonly StarGemEntry[] | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (gems: readonly StarGemEntry[] | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

function createHeaderEmblem(): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", "journal-gems-emblem"); svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = gemMarkup;
  return svg;
}

/** Builds a faceted jewel-tinted or muted-silhouette SVG icon with zero `<text>` nodes. */
export function createStarGemIcon(color: string, found: boolean): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", found ? "journal-gem-svg is-found" : "journal-gem-svg is-missing");
  svg.setAttribute("viewBox", "0 0 28 28"); svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = found
    ? `<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" fill="${color}"/>` +
      '<polygon points="8.6,4.6 19.4,4.6 17.6,11.4 10.4,11.4" fill="#ffffff" opacity="0.46"/>' +
      '<polygon points="3.2,11.4 8.6,4.6 10.4,11.4" fill="#ffffff" opacity="0.24"/>' +
      '<polygon points="19.4,4.6 24.8,11.4 17.6,11.4" fill="#47321f" opacity="0.14"/>' +
      '<polygon points="3.2,11.4 10.4,11.4 14,24.4" fill="#47321f" opacity="0.08"/>' +
      '<polygon points="17.6,11.4 24.8,11.4 14,24.4" fill="#47321f" opacity="0.22"/>' +
      '<path d="M3.8 11.4 H24.2 M10.4 11.4 L14 23.8 M17.6 11.4 L14 23.8" ' +
      'stroke="#47321f" stroke-opacity="0.34" stroke-width="0.9" fill="none"/>' +
      '<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" fill="none" ' +
      'stroke="#47321f" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M8.8 6.4 L9.6 8.3 L11.5 9.1 L9.6 9.9 L8.8 11.8 L8 9.9 L6.1 9.1 L8 8.3 Z" ' +
      'fill="#ffffff"/>'
    : '<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" ' +
      'fill="#e9dec7" stroke="#47321f" stroke-opacity="0.52" stroke-width="1.6" ' +
      'stroke-dasharray="2.4 2" stroke-linejoin="round"/>' +
      '<polygon points="8.6,4.6 19.4,4.6 17.6,11.4 10.4,11.4" fill="#f7f0e0" opacity="0.72"/>' +
      '<path d="M11.6 10.4 C11.6 7.8 16.4 7.8 16.4 10.3 C16.4 12.1 14 12.3 14 14.3" ' +
      'fill="none" stroke="#6b5239" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="14" cy="17.2" r="1.2" fill="#6b5239"/>';
  return svg;
}

function makeGemButton(cls: string, ariaLabel: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; setAttribute(btn, "aria-label", ariaLabel); btn.textContent = text;
  return btn;
}
const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
function bracketDelta(event: KeyboardEvent): -1 | 1 | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return null;
  if (event.code === "BracketLeft" || event.key === "[") return -1;
  return event.code === "BracketRight" || event.key === "]" ? 1 : null;
}
function gemGridColumns(grid: HTMLElement): number {
  if (typeof window === "undefined") return 2;
  const raw = window.getComputedStyle(grid).gridTemplateColumns.trim();
  if (raw !== "" && raw !== "none" && !raw.includes("(")) {
    return Math.max(1, raw.split(/\s+/).length);
  }
  return window.innerWidth <= 560 ? 1 : 2;
}

function buildGemTile(entry: StarGemEntry): HTMLDivElement {
  const cls = entry.found ? "journal-gem-tile is-found" : "journal-gem-tile is-missing";
  const tile = element("div", cls);
  tile.tabIndex = 0; setAttribute(tile, "role", "listitem");
  const ariaLabel = entry.found
    ? `${entry.name} (${entry.areaName}) — Found: ${entry.foundNote}`
    : `Undiscovered Star Gem (${entry.areaName}) — Not yet found: ${entry.hint}`;
  setAttribute(tile, "aria-label", ariaLabel);
  setAttribute(tile, "data-gem", entry.id); setAttribute(tile, "data-found", String(entry.found));
  const iconWrap = element("div", "journal-gem-icon-wrap");
  if (entry.found) iconWrap.style.borderColor = entry.color;
  iconWrap.append(createStarGemIcon(entry.color, entry.found));
  const copy = element("div", "journal-gem-copy");
  const top = element("div", "journal-gem-top");
  const name = element("span", "journal-gem-name");
  if (entry.found) {
    name.textContent = `${entry.name} ★`;
    const area = element("span", "journal-gem-area");
    area.textContent = entry.areaName; top.append(name, area);
  } else {
    name.textContent = `Undiscovered · ${entry.areaName}`; top.append(name);
  }
  const note = element("p", entry.found ? "journal-gem-note" : "journal-gem-note is-hint");
  note.textContent = entry.found ? entry.foundNote : entry.hint;
  copy.append(top, note); tile.append(iconWrap, copy);
  return tile;
}

function buildGeodePip(entry: StarGemEntry): HTMLSpanElement {
  const cls = entry.found ? "journal-gems-geode-pip is-found" : "journal-gems-geode-pip is-missing";
  const pip = element("span", cls);
  setAttribute(pip, "aria-hidden", "true"); setAttribute(pip, "data-gem", entry.id);
  setAttribute(pip, "data-found", String(entry.found));
  if (entry.found) pip.style.backgroundColor = entry.color;
  return pip;
}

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
  head.append(closeBtn);
  const toolbar = element("div", "journal-gems-toolbar", card);
  const filterGroup = element("div", "journal-gems-filters", toolbar);
  setAttribute(filterGroup, "role", "group");
  setAttribute(filterGroup, "aria-label", "Filter Star Gems");
  const filterBtns: Record<GemLedgerFilter, HTMLButtonElement> = {
    all: makeGemButton("journal-gems-filter", "Show all Star Gems", "All · 7"),
    found: makeGemButton("journal-gems-filter", "Show found Star Gems", "Found · 0"),
    hidden: makeGemButton("journal-gems-filter", "Show hidden Star Gems", "Hidden · 7"),
  };
  for (const key of GEM_LEDGER_FILTERS) {
    setAttribute(filterBtns[key], "data-gem-filter", key);
    setAttribute(filterBtns[key], "aria-pressed", key === "all" ? "true" : "false");
    filterGroup.append(filterBtns[key]);
  }
  const geode = element("div", "journal-gems-geode", toolbar);
  setAttribute(geode, "role", "progressbar"); setAttribute(geode, "aria-valuemin", "0");
  setAttribute(geode, "aria-valuemax", "7"); setAttribute(geode, "aria-valuenow", "0");
  setAttribute(geode, "aria-label", "Rainbow Geode charge: 0 of 7 Star Gems found");
  const geodeLabel = element("span", "journal-gems-geode-label");
  setAttribute(geodeLabel, "aria-hidden", "true"); geodeLabel.textContent = "Geode";
  const grid = element("div", "journal-gems-grid", card);
  grid.setAttribute("role", "list");
  const emptyNote = element("p", "journal-gems-empty", card); emptyNote.hidden = true;
  const footer = element("p", "journal-gems-footer", card);

  let openState = false; let signature = ""; let activeFilter: GemLedgerFilter = "all";
  let latestGems: readonly StarGemEntry[] | undefined; let tiles: HTMLDivElement[] = [];
  let returnFocusEl: HTMLElement | null = null;

  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; signature = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear(); options?.onVisibilityChange?.(false);
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  };

  const sync = (gems: readonly StarGemEntry[] | undefined): void => {
    latestGems = gems;
    if (!openState || gems === undefined || gems.length === 0) {
      if (!overlay.hidden) clear();
      return;
    }
    overlay.hidden = false;
    const foundCount = gems.filter((entry) => entry.found).length;
    const total = gems.length;
    setText(filterBtns.all, `All · ${total}`);
    setText(filterBtns.found, `Found · ${foundCount}`);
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
    setAttribute(geode, "aria-valuemax", String(total));
    setAttribute(geode, "aria-valuenow", String(foundCount));
    setAttribute(geode, "aria-label",
      `Rainbow Geode charge: ${foundCount} of ${total} Star Gems found`);
    geode.replaceChildren(geodeLabel, ...gems.map(buildGeodePip));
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
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const key = event.key;
      if (isModalDismissKey(event)) { stop(); close(); return true; }
      const active = document.activeElement;
      if ((key === "Enter" || key === " ") && active === closeBtn) { stop(); close(); return true; }
      if ((key === "Enter" || key === " ") && active instanceof HTMLButtonElement &&
        filterGroup.contains(active)) { stop(); active.click(); return true; }
      const bDelta = bracketDelta(event);
      if (bDelta !== null) {
        stop(); selectFilter(stepGemLedgerFilter(activeFilter, bDelta), true); return true;
      }
      const dFilter = GEM_LEDGER_FILTERS[modalDigitIndex(event, GEM_LEDGER_FILTERS.length)];
      if (dFilter !== undefined) { stop(); selectFilter(dFilter, true); return true; }
      if (key === "PageDown" || key === "PageUp") {
        stop(); applyModalScrollKey([grid, card], key); return true;
      }
      const len = tiles.length;
      if (len === 0) return true;
      const cols = gemGridColumns(grid);
      const idx = tiles.findIndex((tile) => tile === active);
      const next = key === "Home" ? 0 : key === "End" ? len - 1
        : key === "ArrowRight" ? (idx === -1 ? 0 : (idx + 1) % len)
        : key === "ArrowLeft" ? (idx === -1 ? len - 1 : (idx - 1 + len) % len)
        : key === "ArrowDown" ? (idx === -1 ? 0 : (idx + cols) % len)
        : key === "ArrowUp" ? (idx === -1 ? len - 1 : (idx - cols + len) % len) : null;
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
