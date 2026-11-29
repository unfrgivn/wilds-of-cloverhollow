import "./journal-world-atlas.css";
import { element, setAttribute, setText } from "./dom";
import {
  applyModalScrollKey, cycleIndex, isModalDismissKey, modalDigitIndex,
} from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type {
  WorldAtlasEntry, WorldAtlasLandGroup, WorldAtlasSummary,
} from "../core/world-atlas";

const SVG_NS = "http://www.w3.org/2000/svg";

export type WorldAtlasFilter = "all" | string;
export type JournalWorldAtlasOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void; onFilterChange?: () => void;
};
export type JournalWorldAtlasModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: WorldAtlasSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: WorldAtlasSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Hand-inked #47321f inline SVG storybook compass-rose emblem (zero <text>). */
export const WORLD_ATLAS_COMPASS_MARKUP =
  '<circle cx="16" cy="16" r="12.5" fill="#f7e3b6" stroke="#47321f" stroke-width="1.9"/>' +
  '<circle cx="16" cy="16" r="9.6" fill="#fffaf0" stroke="#47321f" stroke-width="1.3"/>' +
  '<path d="M 16 5.4 L 18.7 13.3 L 26.6 16 L 18.7 18.7 L 16 26.6 L 13.3 18.7 ' +
  'L 5.4 16 L 13.3 13.3 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.25" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M 16 6.2 L 18.2 15.8 L 16 14.5 L 13.8 15.8 Z" fill="#e06f6b" ' +
  'stroke="#47321f" stroke-width="1.05" stroke-linejoin="round"/>' +
  '<path d="M 16 25.8 L 18.2 16.2 L 16 17.5 L 13.8 16.2 Z" fill="#7ec47f" ' +
  'stroke="#47321f" stroke-width="1.05" stroke-linejoin="round"/>' +
  '<circle cx="16" cy="16" r="2.1" fill="#fffaf0" stroke="#47321f" stroke-width="1.2"/>';

/** Builds the canonical filter-tab sequence: `"all"` followed by each world land ID. */
export function worldAtlasFilterOrder(
  lands: readonly WorldAtlasLandGroup[],
): readonly WorldAtlasFilter[] {
  return ["all", ...lands.map((land) => land.landId)];
}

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

function makeCompassSvg(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = WORLD_ATLAS_COMPASS_MARKUP;
  return svg;
}

function makeButton(className: string, ariaLabel: string, text: string): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel); btn.textContent = text;
  return btn;
}

const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

function bracketDelta(event: KeyboardEvent): -1 | 1 | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return null;
  if (event.code === "BracketLeft" || event.key === "[") return -1;
  return event.code === "BracketRight" || event.key === "]" ? 1 : null;
}

function atlasSignature(summary: WorldAtlasSummary, filter: WorldAtlasFilter): string {
  const lands = summary.lands
    .map((l) => `${l.landId}:${l.revealed ? 1 : 0}:${l.areaCount}`)
    .join(",");
  const rows = summary.entries
    .map((e) =>
      `${e.id}:${e.revealed ? 1 : 0}:${e.isCurrent ? 1 : 0}:` +
      `${e.puzzlesSolved}/${e.puzzlesTotal}:${e.trackTitle}`,
    )
    .join("|");
  return `${filter}::${summary.revealedCount}/${summary.totalCount}::${lands}::${rows}`;
}

function buildAreaCard(entry: WorldAtlasEntry): HTMLElement {
  const cls = !entry.revealed ? "is-unrevealed" : entry.isCurrent ? "is-current" : "is-revealed";
  const card = element("article", `journal-world-atlas-item ${cls}`);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-area", entry.id); setAttribute(card, "data-land", entry.landId);
  setAttribute(card, "data-current", String(entry.isCurrent));
  setAttribute(card, "data-revealed", String(entry.revealed));
  if (entry.revealed) card.style.borderLeftColor = entry.accent;

  const top = element("div", "journal-world-atlas-row-top", card);
  const nameWrap = element("div", "journal-world-atlas-name-wrap", top);
  element("span", "journal-world-atlas-name", nameWrap).textContent = entry.name;
  if (entry.revealed && entry.isCurrent) {
    element("span", "journal-world-atlas-here", nameWrap).textContent = "★ Here";
  }
  const landCls = entry.revealed ? "journal-world-atlas-land" : "journal-world-atlas-land is-fog";
  element("span", landCls, top).textContent = entry.revealed ? entry.landName : "Uncharted";
  if (!entry.revealed) {
    element("p", "journal-world-atlas-fog", card).textContent =
      "Explore further along Cloverhollow's trails to chart this area!";
    return card;
  }
  const tags = element("div", "journal-world-atlas-tags", card);
  const addTag = (cls: string, text: string): void => {
    element("span", `journal-world-atlas-tag ${cls}`, tags).textContent = text;
  };
  if (entry.hasRestSpot) addTag("is-rest", "☕ Rest");
  if (entry.hasBusStop) addTag("is-bus", "🚌 Bus");
  if (entry.puzzlesTotal > 0) {
    const done = entry.puzzlesSolved >= entry.puzzlesTotal;
    addTag(`is-puzzle${done ? " is-done" : ""}`, `🧩 ${entry.puzzlesSolved}/${entry.puzzlesTotal}`);
  }
  addTag("is-music", `♪ ${entry.trackTitle}`);
  return card;
}

/** Creates Fae & Jordan's illustrated 54-Area World Explorer Atlas modal in Fae's Journal. */
export function createJournalWorldAtlas(
  options?: JournalWorldAtlasOptions,
): JournalWorldAtlasModal {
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
  titleWrap.append(curator, makeCompassSvg("journal-world-atlas-emblem"), title, countPill);
  const closeBtn = makeButton("journal-world-atlas-close", "Close World Explorer Atlas", "×");
  head.append(closeBtn);

  const filterBar = element("div", "journal-world-atlas-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter World Atlas by land");
  const grid = element("div", "journal-world-atlas-grid", card);
  setAttribute(grid, "role", "list"); setAttribute(grid, "aria-label", "Playable areas");
  const footer = element("p", "journal-world-atlas-footer", card);
  setAttribute(footer, "aria-live", "polite"); setAttribute(footer, "aria-atomic", "true");
  const treasuresBtn = makeButton("journal-world-atlas-btn", "Open World Atlas", "🧭 Atlas");
  treasuresBtn.hidden = true;

  let openState = false; let activeFilter: WorldAtlasFilter = "all"; let lastSig = "";
  let latestSummary: WorldAtlasSummary | undefined; let returnFocusEl: HTMLElement | null = null;
  const filterBtns = new Map<WorldAtlasFilter, HTMLButtonElement>();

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
  const selectFilter = (next: WorldAtlasFilter, focusPill: boolean): void => {
    if (latestSummary === undefined) return;
    const order = worldAtlasFilterOrder(latestSummary.lands);
    const resolved = order.includes(next) ? next : "all";
    const changed = activeFilter !== resolved; activeFilter = resolved;
    if (changed) { grid.scrollTop = 0; options?.onFilterChange?.(); }
    renderModal(latestSummary);
    if (focusPill) filterBtns.get(resolved)?.focus({ preventScroll: true });
  };

  const renderModal = (summary: WorldAtlasSummary): void => {
    overlay.hidden = false;
    if (!worldAtlasFilterOrder(summary.lands).includes(activeFilter)) activeFilter = "all";
    const nextSig = atlasSignature(summary, activeFilter);
    if (nextSig === lastSig) return;
    lastSig = nextSig;

    const complete = summary.totalCount > 0 && summary.revealedCount >= summary.totalCount;
    countPill.classList.toggle("is-complete", complete);
    const pillText = complete
      ? `★ ${summary.totalCount}/${summary.totalCount} EXPLORED!`
      : `${summary.revealedCount}/${summary.totalCount} Areas`;
    setText(countPill, pillText);

    filterBtns.clear();
    const makeFilter = (
      id: WorldAtlasFilter, label: string, aria: string, fog: boolean,
    ): HTMLButtonElement => {
      const sel = activeFilter === id;
      const cls = `journal-world-atlas-filter${sel ? " is-active" : ""}${fog ? " is-fog" : ""}`;
      const btn = makeButton(cls, aria, label);
      setAttribute(btn, "data-atlas-filter", id); setAttribute(btn, "aria-pressed", String(sel));
      btn.addEventListener("click", () => selectFilter(id, false));
      filterBtns.set(id, btn);
      return btn;
    };
    const pills: HTMLButtonElement[] = [
      makeFilter(
        "all", `All · ${summary.totalCount}`, `Show all ${summary.totalCount} areas`, false,
      ),
      ...summary.lands.map((land) => makeFilter(
        land.landId, `${land.landName} · ${land.areaCount}`,
        land.revealed ? `Show ${land.landName}` : "Show uncharted land", !land.revealed,
      )),
    ];
    filterBar.replaceChildren(...pills);
    const visible = filterWorldAtlasEntries(summary.entries, activeFilter);
    grid.replaceChildren(...visible.map(buildAreaCard));
    const activeLand = summary.lands.find((land) => land.landId === activeFilter);
    footer.classList.toggle("is-complete", complete && activeFilter === "all");
    const scopeLabel = activeLand === undefined
      ? `${visible.length} of ${summary.totalCount} areas`
      : `${activeLand.landName} · ${visible.length} area${visible.length === 1 ? "" : "s"}`;
    setText(
      footer,
      complete && activeFilter === "all"
        ? `★ All ${summary.totalCount} Cloverhollow areas charted! · 1–8 / [/] Filter · Esc Close`
        : `${scopeLabel} · 1–8 / [/] Filter · ↑/↓ Scroll · Esc Close`,
    );
  };

  const sync = (summary: WorldAtlasSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined || summary.totalCount === 0) {
      treasuresBtn.hidden = true; if (openState) clear(); return;
    }
    const complete = summary.revealedCount >= summary.totalCount;
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", complete);
    const btnText = summary.revealedCount > 0
      ? `🧭 Atlas · ${summary.revealedCount}/${summary.totalCount}` : "🧭 Atlas";
    setText(treasuresBtn, btnText);
    setAttribute(
      treasuresBtn, "aria-label",
      `Open World Explorer Atlas, ${summary.revealedCount} of ${summary.totalCount} areas charted`,
    );
    if (!openState) { if (!overlay.hidden) clear(); return; }
    renderModal(summary);
  };

  const open = (
    summary: WorldAtlasSummary | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    if (summary === undefined || summary.totalCount === 0) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    latestSummary = summary; activeFilter = "all"; openState = true; lastSig = "";
    grid.scrollTop = 0; void preloadPortraitMedallions(); renderModal(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState || latestSummary === undefined) return false;
    selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, delta), true);
    return true;
  };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    const active = document.activeElement;
    if ((key === "Enter" || key === " ") && active instanceof HTMLButtonElement &&
      card.contains(active)) { stop(); active.click(); return true; }
    const bDelta = bracketDelta(event);
    if (bDelta !== null && latestSummary !== undefined) {
      stop(); selectFilter(stepWorldAtlasFilter(activeFilter, latestSummary.lands, bDelta), true);
      return true;
    }
    if (noMod && (key === "h" || key === "H") && latestSummary !== undefined) {
      const here = latestSummary.entries.find((e) => e.isCurrent);
      if (here !== undefined) {
        stop(); selectFilter(here.landId, true);
        const cur = grid.querySelector<HTMLElement>(".journal-world-atlas-item.is-current");
        cur?.scrollIntoView?.({ block: "nearest" }); return true;
      }
    }
    if (latestSummary !== undefined) {
      const order = worldAtlasFilterOrder(latestSummary.lands);
      const targetFilter = order[modalDigitIndex(event, order.length)];
      if (targetFilter !== undefined) { stop(); selectFilter(targetFilter, true); return true; }
    }
    if (noMod && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
      stop(); applyModalScrollKey([grid, card], key); options?.onStep?.();
    }
    return true;
  };

  return {
    overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState,
    stepTab, handleKeydown,
  };
}
