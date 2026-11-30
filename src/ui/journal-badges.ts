import "./journal-badges.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import {
  buildEquippedChip, buildPinCard, buildPinTriggers, createPinEmblem, isFocusableTarget,
  makeButton, pinEmblemMarkup, viewSignature,
  type JournalBadgeRenderEntry, type JournalBadgesFilter, type JournalBadgesRenderView,
} from "./journal-badges-card";
import {
  applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalBracketDelta,
  modalDigitIndex,
} from "./journal-nav";
import {
  createBadgesLoadoutPanel, createEquippedEffectsBox, syncEquippedEffects,
} from "./journal-badges-loadout";
import { createJournalMeterBar } from "./journal-meter-bar";
import { focusableOverlayButtons } from "./journal-overlay-nav";

export {
  pinEmblemMarkup, type JournalBadgeRenderEntry, type JournalBadgesFilter,
  type JournalBadgesRenderView,
};

const FILTER_ORDER: readonly JournalBadgesFilter[] = ["all", "owned", "shop"];

export type JournalBadgesShowcase = {
  overlay: HTMLDivElement; banner: HTMLButtonElement; treasuresBtn: HTMLButtonElement;
  open: (view: JournalBadgesRenderView | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (view: JournalBadgesRenderView | undefined) => void;
  syncTriggers: (view: JournalBadgesRenderView | undefined, anchor?: Element) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Creates the Backpack Charm Pins showcase modal and entry triggers for Fae's Journal. */
export function createJournalBadgesShowcase(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onToggleBadge?: (id: string) => void;
  onBuyBadge?: (id: string) => void; onFilterChange?: () => void;
}): JournalBadgesShowcase {
  const onToggle = (id: string): void => options?.onToggleBadge?.(id);
  const onBuy = (id: string): void => options?.onBuyBadge?.(id);

  const overlay = element("div", "journal-pins-overlay"); overlay.hidden = true;
  const card = element("article", "journal-pins-card"); card.tabIndex = -1;
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Backpack Charm Pins");
  const head = element("div", "journal-pins-head");
  const titleWrap = element("div", "journal-pins-title-wrap");
  const title = element("h3", "journal-pins-title"); title.textContent = "BACKPACK CHARM PINS";
  const metaWrap = element("div", "journal-pins-meta");
  const ppPill = element("div", "journal-pins-pp");
  ppPill.setAttribute("aria-live", "polite"); ppPill.setAttribute("aria-atomic", "true");
  const ppText = element("span", "journal-pins-pp-text");
  const ppDots = element("span", "journal-pins-pp-dots");
  ppDots.setAttribute("aria-hidden", "true"); ppPill.append(ppText, ppDots);
  const coinsPill = element("span", "journal-pins-coins");
  const countPill = element("span", "journal-pins-count");
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
  metaWrap.append(ppPill, coinsPill, countPill);
  const meter = createJournalMeterBar(metaWrap, "rose", "Backpack Charm Pins collected");
  meter.root.classList.add("is-inline");
  const curator = createPortraitMedallion("fae", "happy", {
    size: 34, className: "journal-badges-curator",
  });
  titleWrap.append(curator, createPinEmblem("journal-pins-emblem"), title, metaWrap);
  const closeBtn = makeButton("journal-pins-close", "Close Backpack Charm Pins", "×");
  head.append(titleWrap, closeBtn);

  const body = element("div", "journal-pins-body");
  const equippedCol = element("section", "journal-pins-equipped-col");
  equippedCol.setAttribute("aria-label", "Equipped Charm Pins");
  const equippedHead = element("div", "journal-pins-col-head");
  element("h4", "journal-pins-col-title", equippedHead).textContent = "EQUIPPED";
  const equippedPp = element("span", "journal-pins-col-count", equippedHead);
  const equippedList = element("div", "journal-pins-equipped-list");
  const emptyNote = element("p", "journal-pins-empty");
  emptyNote.textContent = "No pins equipped yet. Pick a Charm Pin to boost Fae & friends!";
  const loadout = createBadgesLoadoutPanel({
    onToggle, onFeedback: () => options?.onFilterChange?.(),
  });
  const { effectsBox, effectsList } = createEquippedEffectsBox();
  equippedCol.append(equippedHead, equippedList, emptyNote, loadout.root, effectsBox);

  const albumCol = element("section", "journal-pins-album-col");
  albumCol.setAttribute("aria-label", "Charm Pin Album");
  const albumHead = element("div", "journal-pins-album-head");
  element("h4", "journal-pins-col-title", albumHead).textContent = "CHARM PIN ALBUM";
  const filters = element("div", "journal-pins-filters");
  filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "Filter Charm Pins");
  const filterAll = makeButton("journal-pins-filter", "Show all Charm Pins");
  const filterOwned = makeButton("journal-pins-filter", "Show owned Charm Pins");
  const filterShop = makeButton("journal-pins-filter", "Show shop Charm Pins");
  setAttribute(filterAll, "data-pins-filter", "all");
  setAttribute(filterOwned, "data-pins-filter", "owned");
  setAttribute(filterShop, "data-pins-filter", "shop");
  filters.append(filterAll, filterOwned, filterShop); albumHead.append(filters);
  const albumList = element("div", "journal-pins-list"); albumCol.append(albumHead, albumList);

  body.append(equippedCol, albumCol); card.append(head, body); overlay.append(card);

  const { treasuresBtn, banner, bannerLabel, bannerPp } = buildPinTriggers();
  let openState = false; let activeFilter: JournalBadgesFilter = "all"; let signature = "";
  let latestView: JournalBadgesRenderView | undefined; let returnFocusEl: HTMLElement | null = null;
  const clear = (): void => {
    returnFocusEl = null;
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  };
  const syncFilterButtons = (view: JournalBadgesRenderView): void => {
    const shopCount = view.entries.filter((item) => item.unlock.kind === "shop").length;
    setText(filterAll, `All (${view.totalCount})`);
    setText(filterOwned, `Owned (${view.ownedCount})`);
    setText(filterShop, `Shop (${shopCount})`);
    for (const [btn, kind] of [
      [filterAll, "all"], [filterOwned, "owned"], [filterShop, "shop"],
    ] as const) {
      const selected = activeFilter === kind;
      setAttribute(btn, "aria-pressed", String(selected));
      btn.classList.toggle("is-active", selected);
    }
  };

  const sync = (view: JournalBadgesRenderView | undefined): void => {
    latestView = view;
    if (!openState || view === undefined) {
      if (!overlay.hidden) clear();
      return;
    }
    overlay.hidden = false;
    loadout.sync(view);
    const nextSignature = viewSignature(view, activeFilter);
    if (nextSignature === signature) return;
    signature = nextSignature;

    const savedAlbumScroll = albumList.scrollTop;
    const savedEquippedScroll = equippedCol.scrollTop;
    const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const activeAlbumId =
      activeEl !== null && albumList.contains(activeEl)
        ? (activeEl.closest<HTMLElement>("[data-badge]")?.dataset.badge ?? null)
        : null;
    const activeEquippedId =
      activeEl !== null && equippedList.contains(activeEl)
        ? (activeEl.closest<HTMLElement>("[data-equipped-badge]")?.dataset.equippedBadge ?? null)
        : null;

    setText(ppText, `PP ${view.usedPp}/${view.maxPp} · Lv ${view.level}`);
    ppDots.replaceChildren(
      ...Array.from({ length: view.maxPp }, (_, i) =>
        element("span", i < view.usedPp ? "journal-pins-pp-dot is-used" : "journal-pins-pp-dot"),
      ),
    );
    setText(coinsPill, `${view.coins} coins`);
    setText(countPill, `${view.ownedCount}/${view.totalCount}`);
    meter.update(view.ownedCount, view.totalCount, `${view.ownedCount}/${view.totalCount}`);
    setText(equippedPp, `${view.usedPp} / ${view.maxPp} PP`);

    const equippedEntries = view.equippedIds
      .map((id) => view.entries.find((item) => item.id === id))
      .filter((item): item is JournalBadgeRenderEntry => item !== undefined);
    emptyNote.hidden = equippedEntries.length > 0;
    equippedList.replaceChildren(
      ...equippedEntries.map((item) => buildEquippedChip(item, onToggle)),
    );

    syncEquippedEffects(effectsBox, effectsList, view.activeEffects);

    syncFilterButtons(view);
    const filtered = view.entries.filter((item) => {
      if (activeFilter === "owned") return item.owned;
      if (activeFilter === "shop") return item.unlock.kind === "shop";
      return true;
    });
    albumList.replaceChildren(
      ...filtered.map((item) => buildPinCard(item, view.coins, onToggle, onBuy)),
    );

    albumList.scrollTop = savedAlbumScroll;
    equippedCol.scrollTop = savedEquippedScroll;

    if (activeAlbumId !== null) {
      const btn = albumList.querySelector<HTMLButtonElement>(
        `[data-badge="${activeAlbumId}"] button.journal-pin-action:not(:disabled)`,
      );
      if (btn !== null && isFocusableTarget(btn)) btn.focus({ preventScroll: true });
      else card.focus({ preventScroll: true });
    } else if (activeEquippedId !== null) {
      const sameChip = equippedList.querySelector<HTMLButtonElement>(
        `[data-equipped-badge="${activeEquippedId}"]`,
      );
      const nextChip = equippedList.querySelector<HTMLButtonElement>(".journal-pin-chip");
      const albumBtn = albumList.querySelector<HTMLButtonElement>(
        `[data-badge="${activeEquippedId}"] button.journal-pin-action:not(:disabled)`,
      );
      const target = sameChip ?? nextChip ?? albumBtn ?? card;
      if (isFocusableTarget(target)) target.focus({ preventScroll: true });
    }
  };

  const setFilter = (next: JournalBadgesFilter): void => {
    if (activeFilter === next) return;
    activeFilter = next;
    albumList.scrollTop = 0;
    options?.onFilterChange?.();
    if (latestView !== undefined) sync(latestView);
  };

  const focusFilter = (next: JournalBadgesFilter): void => {
    setFilter(next);
    (next === "all" ? filterAll : next === "owned" ? filterOwned : filterShop)
      .focus({ preventScroll: true });
  };
  const stepFilter = (delta: -1 | 1): void => {
    const idx = cycleIndex(FILTER_ORDER.indexOf(activeFilter), FILTER_ORDER.length, delta);
    const next = FILTER_ORDER[idx];
    if (next !== undefined) focusFilter(next);
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    stepFilter(delta);
    return true;
  };

  const syncTriggers = (view: JournalBadgesRenderView | undefined, anchor?: Element): void => {
    const show = view !== undefined;
    treasuresBtn.hidden = !show; banner.hidden = !show;
    if (anchor !== undefined) syncAttachedAfter(anchor, banner, show);
    if (view !== undefined) {
      const aria =
        `Open Backpack Charm Pins, ${view.ownedCount} of ${view.totalCount} found, ` +
        `${view.usedPp} of ${view.maxPp} Pin Points used`;
      setText(treasuresBtn, `✦ Pins · ${view.ownedCount}/${view.totalCount}`);
      setAttribute(treasuresBtn, "aria-label", aria);
      setText(bannerLabel, `Backpack Charm Pins · ${view.ownedCount}/${view.totalCount}`);
      setText(bannerPp, `PP ${view.usedPp}/${view.maxPp}`);
      setAttribute(banner, "aria-label", aria);
    }
    sync(view);
  };
  filterAll.addEventListener("click", () => setFilter("all"));
  filterOwned.addEventListener("click", () => setFilter("owned"));
  filterShop.addEventListener("click", () => setFilter("shop"));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  return {
    overlay, banner, treasuresBtn,
    open: (view, returnTarget) => {
      if (view === undefined) return;
      const wasOpen = openState;
      options?.onBeforeOpen?.();
      void preloadPortraitMedallions();
      if (!openState) {
        returnFocusEl = returnTarget ??
          (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      }
      openState = true;
      sync(view);
      if (!overlay.hidden) card.focus({ preventScroll: true });
      if (!wasOpen) options?.onVisibilityChange?.(true);
    },
    sync, syncTriggers, close, clear, isOpen: () => openState, stepTab,
    handleKeydown: (event) => {
      if (!openState) return false;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
      const { key, code } = event;
      const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      const active = document.activeElement;
      if (isModalDismissKey(event)) { stop(); close(); return true; }
      if (isModalActivateKey(event) &&
        active instanceof HTMLButtonElement && card.contains(active)) {
        stop(); active.click(); return true;
      }
      const bDelta = modalBracketDelta(event);
      if (bDelta !== 0) { stop(); stepFilter(bDelta); return true; }
      if (event.repeat && noMod && (key === "[" || key === "]" ||
        code === "BracketLeft" || code === "BracketRight")) { stop(); return true; }
      const digitIdx = modalDigitIndex(event, FILTER_ORDER.length);
      const digitFilter = digitIdx === -1 ? undefined : FILTER_ORDER[digitIdx];
      if (digitFilter !== undefined) { stop(); focusFilter(digitFilter); return true; }
      if (noMod && (key === "u" || key === "U")) {
        const clearBtn = overlay.querySelector<HTMLButtonElement>(".journal-pins-clear-btn");
        if (clearBtn !== null && !clearBtn.disabled) {
          stop(); if (!event.repeat) clearBtn.click(); return true;
        }
      }
      const low = key.toLowerCase();
      const preset = !noMod || event.repeat ? ""
        : low === "l" ? "lucky" : low === "s" ? "sparkle" : low === "c" ? "cozy" : "";
      if (preset !== "") {
        const btn = overlay.querySelector<HTMLButtonElement>(`[data-pins-preset="${preset}"]`);
        if (btn !== null && !btn.disabled && !btn.hidden) { stop(); btn.click(); return true; }
      }
      if (noMod && (key === "PageDown" || key === "PageUp")) {
        stop(); applyModalScrollKey([albumList, equippedCol, card], key); return true;
      }
      if (noMod &&
        ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key)) {
        const buttons = focusableOverlayButtons(overlay);
        if (buttons.length > 0) {
          const btnEl = active instanceof HTMLButtonElement ? active : null;
          const idx = btnEl === null ? -1 : buttons.indexOf(btnEl);
          const delta: -1 | 1 = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
          const nextIdx =
            key === "Home" ? 0
            : key === "End" ? buttons.length - 1
            : cycleIndex(idx, buttons.length, delta);
          const target = buttons[nextIdx];
          if (target !== undefined) {
            stop(); target.focus({ preventScroll: true });
            target.scrollIntoView?.({ block: "nearest" });
            return true;
          }
        }
      }
      return true;
    },
  };
}
