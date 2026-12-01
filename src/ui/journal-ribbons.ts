import "./journal-ribbons.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex, stepGridCardIndex, stepToolbarButtonFocus } from "./journal-nav";
import { createJournalMeterBar } from "./journal-meter-bar";
import { createHeaderRibbonEmblem, createMeritRibbonEmblem, emptyRibbonFilterMessage,
  filterMeritRibbons, meritRibbonEmblemMarkup, parseRibbonProgress, RIBBON_TAPESTRY_FILTERS,
  ribbonGridColumnCount, stepRibbonTapestryFilter, type RibbonNumericProgress,
  type RibbonTapestryFilter } from "./journal-ribbons-art";
import {
  buildRibbonBanner, buildRibbonTile, isFocusableTarget, makeRibbonButton, ribbonGridColumns,
} from "./journal-ribbons-card";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";
import type { MeritRibbonSummary } from "../core/ribbons";
export { createHeaderRibbonEmblem, createMeritRibbonEmblem, emptyRibbonFilterMessage,
  filterMeritRibbons, meritRibbonEmblemMarkup, parseRibbonProgress, RIBBON_TAPESTRY_FILTERS,
  ribbonGridColumnCount, stepRibbonTapestryFilter, type RibbonNumericProgress,
  type RibbonTapestryFilter };
export type JournalRibbonsShowcase = {
  overlay: HTMLDivElement; banner: HTMLButtonElement; treasuresBtn: HTMLButtonElement;
  open: (summary: MeritRibbonSummary, returnTarget?: HTMLElement | null) => void;
  sync: (summary: MeritRibbonSummary) => void;
  syncTriggers: (summary: MeritRibbonSummary, showBanner: boolean, anchor?: Element) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};
/** Creates the hand-stitched Valley Merit Ribbons showcase modal for Fae's Journal. */
export function createJournalRibbonsShowcase(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void;
}): JournalRibbonsShowcase {
  const overlay = element("div", "journal-ribbons-overlay"); overlay.hidden = true;
  const card = element("article", "journal-ribbons-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Valley Merit Ribbons");
  const head = element("div", "journal-ribbons-head", card);
  const titleWrap = element("div", "journal-ribbons-title-wrap", head);
  const title = element("h3", "journal-ribbons-title"); title.textContent = "VALLEY MERIT RIBBONS";
  const count = element("span", "journal-ribbons-count");
  setAttribute(count, "aria-live", "polite"); setAttribute(count, "aria-atomic", "true");
  const curators = createPortraitMedallionStack(["fae", "maddie"], "happy", {
    size: 30, className: "journal-ribbons-curators",
  });
  titleWrap.append(curators, createHeaderRibbonEmblem("journal-ribbons-emblem"), title, count);
  const closeBtn = makeRibbonButton("journal-ribbons-close", "Close Valley Merit Ribbons", "×");
  closeBtn.title = "Close Valley Merit Ribbons (Esc)";
  head.append(closeBtn);
  const filterBar = element("div", "journal-ribbons-filters", card);
  setAttribute(filterBar, "role", "group");
  setAttribute(filterBar, "aria-label", "Filter Valley Merit Ribbons");
  const filterBtns: Record<RibbonTapestryFilter, HTMLButtonElement> = {
    all: makeRibbonButton("journal-ribbons-filter", "Show all Valley Merit Ribbons", "All · 20"),
    earned: makeRibbonButton(
      "journal-ribbons-filter", "Show earned Valley Merit Ribbons", "Earned · 0"),
    unearned: makeRibbonButton(
      "journal-ribbons-filter", "Show ribbons still to earn", "To Earn · 20"),
  };
  RIBBON_TAPESTRY_FILTERS.forEach((key, idx) => {
    const btn = filterBtns[key];
    setAttribute(btn, "data-ribbon-filter", key);
    setAttribute(btn, "aria-pressed", key === "all" ? "true" : "false");
    btn.title = `${btn.getAttribute("aria-label") ?? key} (${idx + 1})`; filterBar.append(btn);
  });
  const meter = createJournalMeterBar(filterBar, "emerald", "Valley Merit Ribbons earned");
  const grid = element("div", "journal-ribbons-grid", card); setAttribute(grid, "role", "list");
  const emptyNote = element("p", "journal-ribbons-empty", card); emptyNote.hidden = true;
  const footer = element("p", "journal-ribbons-footer", card);
  const treasuresBtn = makeRibbonButton(
    "journal-ribbons-btn", "Inspect Valley Merit Ribbons", "★ Ribbons · 0/20",
  );
  const { banner, bannerLabel } = buildRibbonBanner();
  let openState = false; let signature = ""; let activeFilter: RibbonTapestryFilter = "all";
  let tiles: HTMLDivElement[] = []; let latestSummary: MeritRibbonSummary | undefined;
  let returnFocusEl: HTMLElement | null = null;
  const clear = (): void => {
    returnFocusEl = null; activeFilter = "all"; signature = "";
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  };
  const sync = (summary: MeritRibbonSummary): void => {
    latestSummary = summary;
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    const unearned = Math.max(0, summary.total - summary.earned);
    setText(filterBtns.all, `All · ${summary.total}`);
    setText(filterBtns.earned, `Earned · ${summary.earned}`);
    setText(filterBtns.unearned, `To Earn · ${unearned}`);
    for (const key of RIBBON_TAPESTRY_FILTERS) {
      const active = key === activeFilter;
      filterBtns[key].classList.toggle("is-active", active);
      setAttribute(filterBtns[key], "aria-pressed", active ? "true" : "false");
    }
    const nextSig = `${activeFilter}::${summary.ribbons
      .map((item) => `${item.id}:${item.earned}:${item.progressText}`).join("|")}`;
    if (nextSig === signature) return;
    signature = nextSig;
    meter.update(summary.earned, summary.total, `${summary.earned}/${summary.total}`);
    count.classList.toggle("is-complete", summary.complete);
    setText(count, summary.complete
      ? `★ ${summary.earned}/${summary.total} VALLEY LEGEND!`
      : `${summary.earned}/${summary.total}`);
    const visible = filterMeritRibbons(summary.ribbons, activeFilter);
    tiles = visible.map(buildRibbonTile);
    grid.replaceChildren(...tiles); grid.hidden = tiles.length === 0;
    emptyNote.hidden = tiles.length > 0;
    if (tiles.length === 0) setText(emptyNote, emptyRibbonFilterMessage(activeFilter));
    footer.classList.toggle("is-complete", summary.complete);
    setText(footer, summary.complete
      ? `★ All ${summary.total} Valley Merit Ribbons Stitched — True Cloverhollow Legend!`
      : "Earn Merit Ribbons across Cloverhollow's stories, wilds, and arcades!");
  };
  const selectFilter = (next: RibbonTapestryFilter, focusPill: boolean): void => {
    const changed = activeFilter !== next; activeFilter = next;
    if (changed) { card.scrollTop = 0; options?.onStep?.(); }
    if (latestSummary !== undefined) sync(latestSummary);
    if (focusPill) filterBtns[next].focus({ preventScroll: true });
  }, stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    selectFilter(stepRibbonTapestryFilter(activeFilter, delta), true); return true;
  }, syncTriggers = (summary: MeritRibbonSummary, showBanner: boolean, anchor?: Element): void => {
    const aria = `Inspect Valley Merit Ribbons, ${summary.earned} of ${summary.total} earned`;
    treasuresBtn.classList.toggle("is-complete", summary.complete);
    setText(treasuresBtn, `★ Ribbons · ${summary.earned}/${summary.total}`);
    setAttribute(treasuresBtn, "aria-label", aria);
    banner.hidden = !showBanner;
    if (anchor !== undefined) syncAttachedAfter(anchor, banner, showBanner);
    if (showBanner) {
      banner.classList.toggle("is-complete", summary.complete);
      setText(bannerLabel, `★ Valley Merit Ribbons · ${summary.earned}/${summary.total}`);
      setAttribute(banner, "aria-label", aria);
    }
    sync(summary);
  };
  for (const key of RIBBON_TAPESTRY_FILTERS)
    filterBtns[key].addEventListener("click", () => selectFilter(key, false));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  return {
    overlay, banner, treasuresBtn,
    open: (summary, returnTarget) => {
      const wasOpen = openState; options?.onBeforeOpen?.();
      void preloadPortraitMedallions();
      if (!openState) {
        returnFocusEl = returnTarget ??
          (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      }
      activeFilter = "all"; signature = ""; openState = true;
      sync(summary);
      if (!overlay.hidden) card.focus({ preventScroll: true });
      if (!wasOpen) options?.onVisibilityChange?.(true);
    },
    sync, syncTriggers, close, clear, isOpen: () => openState, stepTab,
    handleKeydown: (event) => {
      if (!openState) return false;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const key = event.key;
      const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (isModalDismissKey(event)) { stop(); close(); return true; }
      if (isModalActivateKey(event) && document.activeElement === closeBtn)
        { stop(); close(); return true; }
      if (event.repeat && noMod && !event.shiftKey &&
        (event.code === "BracketLeft" || event.code === "BracketRight")) { stop(); return true; }
      const filterDelta = modalBracketDelta(event);
      if (filterDelta !== 0) {
        stop();
        selectFilter(stepRibbonTapestryFilter(activeFilter, filterDelta), true);
        return true;
      }
      const digitIdx = modalDigitIndex(event, RIBBON_TAPESTRY_FILTERS.length);
      const digitFilter = digitIdx === -1 ? undefined : RIBBON_TAPESTRY_FILTERS[digitIdx];
      if (digitFilter !== undefined) { stop(); selectFilter(digitFilter, true); return true; }
      if (key === "PageDown" || key === "PageUp") {
        stop(); applyModalScrollKey([grid, card], key); return true;
      }
      const active = document.activeElement;
      if (stepToolbarButtonFocus(RIBBON_TAPESTRY_FILTERS.map((k) => filterBtns[k]), active, key)) {
        stop(); return true;
      }
      const len = tiles.length; if (len === 0) return true;
      const cols = ribbonGridColumns(grid), idx = tiles.findIndex((tile) => tile === active);
      const next = stepGridCardIndex(idx, len, key, cols);
      if (next !== null) {
        stop(); const beforeTop = card.scrollTop, target = tiles[next];
        target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
        const scrollFallback =
          (key === "ArrowDown" || key === "ArrowUp") && idx === -1 && card.scrollTop === beforeTop;
        if (key === "Home" || key === "End" || scrollFallback) {
          applyModalScrollKey([grid, card], key);
        }
      }
      return true;
    },
  };
}
