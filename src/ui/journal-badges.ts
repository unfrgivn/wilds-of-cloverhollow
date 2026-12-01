import "./journal-badges.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { preloadPortraitMedallions } from "./portrait-medallion";
import {
  buildEquippedChip, buildPinCard, isFocusableTarget, pinEmblemMarkup, viewSignature,
  type JournalBadgeRenderEntry, type JournalBadgesFilter, type JournalBadgesRenderView,
} from "./journal-badges-card";
import { syncEquippedEffects } from "./journal-badges-loadout";
import { buildBadgesShowcaseShell, restoreBadgesFocus } from "./journal-badges-shell";
import { applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey,
  modalBracketDelta, modalDigitIndex, stepToolbarButtonFocus } from "./journal-nav";
import { createJournalMeterBar } from "./journal-meter-bar";
import { focusableOverlayButtons } from "./journal-overlay-nav";
export { pinEmblemMarkup, type JournalBadgeRenderEntry, type JournalBadgesFilter,
  type JournalBadgesRenderView };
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
  const {
    overlay, card, metaWrap, ppText, ppDots, coinsPill, countPill, closeBtn, equippedCol,
    equippedPp, equippedList, emptyNote, loadout, effectsBox, effectsList, filterAll, filterOwned,
    filterShop, albumList, treasuresBtn, banner, bannerLabel, bannerPp,
  } = buildBadgesShowcaseShell({ onToggle, onFilterChange: options?.onFilterChange });
  const meter = createJournalMeterBar(metaWrap, "rose", "Backpack Charm Pins collected");
  meter.root.classList.add("is-inline");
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
    if (!openState || view === undefined) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false; loadout.sync(view);
    const nextSignature = viewSignature(view, activeFilter);
    if (nextSignature === signature) return;
    signature = nextSignature;

    const savedAlbumScroll = albumList.scrollTop, savedEquippedScroll = equippedCol.scrollTop;
    const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const activeAlbumId = activeEl !== null && albumList.contains(activeEl)
      ? (activeEl.closest<HTMLElement>("[data-badge]")?.dataset.badge ?? null) : null;
    const activeEquippedId = activeEl !== null && equippedList.contains(activeEl)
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
    equippedList.replaceChildren(...equippedEntries.map((e) => buildEquippedChip(e, onToggle)));
    syncEquippedEffects(effectsBox, effectsList, view.activeEffects);
    syncFilterButtons(view);
    const filtered = view.entries.filter((i) => activeFilter === "owned"
      ? i.owned : activeFilter === "shop" ? i.unlock.kind === "shop" : true);
    albumList.replaceChildren(...filtered.map((i) => buildPinCard(i, view.coins, onToggle, onBuy)));
    albumList.scrollTop = savedAlbumScroll; equippedCol.scrollTop = savedEquippedScroll;
    restoreBadgesFocus(card, albumList, equippedList, activeAlbumId, activeEquippedId);
  };

  const setFilter = (next: JournalBadgesFilter): void => {
    if (activeFilter === next) return;
    activeFilter = next; albumList.scrollTop = 0; options?.onFilterChange?.();
    if (latestView !== undefined) sync(latestView);
  }, focusFilter = (next: JournalBadgesFilter): void => {
    setFilter(next);
    (next === "all" ? filterAll : next === "owned" ? filterOwned : filterShop)
      .focus({ preventScroll: true });
  }, stepFilter = (delta: -1 | 1): void => {
    const idx = cycleIndex(FILTER_ORDER.indexOf(activeFilter), FILTER_ORDER.length, delta);
    const next = FILTER_ORDER[idx]; if (next !== undefined) focusFilter(next);
  }, stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false; stepFilter(delta); return true;
  }, syncTriggers = (view: JournalBadgesRenderView | undefined, anchor?: Element): void => {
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
      const wasOpen = openState; options?.onBeforeOpen?.(); void preloadPortraitMedallions();
      if (!openState) returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      openState = true; sync(view);
      if (!overlay.hidden) card.focus({ preventScroll: true });
      if (!wasOpen) options?.onVisibilityChange?.(true);
    },
    sync, syncTriggers, close, clear, isOpen: () => openState, stepTab,
    handleKeydown: (event) => {
      if (!openState) return false;
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      const stop = (): void => { event.preventDefault(); event.stopPropagation(); },
        { key, code } = event, noMod = !event.ctrlKey && !event.metaKey && !event.altKey,
        active = document.activeElement;
      if (isModalDismissKey(event)) { stop(); close(); return true; }
      if (isModalActivateKey(event) && active instanceof HTMLButtonElement && card.contains(active))
        { stop(); active.click(); return true; }
      const bDelta = modalBracketDelta(event);
      if (bDelta !== 0) { stop(); stepFilter(bDelta); return true; }
      if (event.repeat && noMod && (key === "[" || key === "]" ||
        code === "BracketLeft" || code === "BracketRight")) { stop(); return true; }
      const digitIdx = modalDigitIndex(event, FILTER_ORDER.length),
        digitFilter = digitIdx === -1 ? undefined : FILTER_ORDER[digitIdx];
      if (digitFilter !== undefined) { stop(); focusFilter(digitFilter); return true; }
      if (noMod && (key === "u" || key === "U")) {
        const clearBtn = overlay.querySelector<HTMLButtonElement>(".journal-pins-clear-btn");
        if (clearBtn !== null && !clearBtn.disabled)
          { stop(); if (!event.repeat) clearBtn.click(); return true; }
      }
      const low = key.toLowerCase(), preset = !noMod || event.repeat ? ""
        : low === "l" ? "lucky" : low === "s" ? "sparkle" : low === "c" ? "cozy" : "";
      if (preset !== "") {
        const btn = overlay.querySelector<HTMLButtonElement>(`[data-pins-preset="${preset}"]`);
        if (btn !== null && !btn.disabled && !btn.hidden) { stop(); btn.click(); return true; }
      }
      if (noMod && (key === "PageDown" || key === "PageUp"))
        { stop(); applyModalScrollKey([albumList, equippedCol, card], key); return true; }
      if (stepToolbarButtonFocus([filterAll, filterOwned, filterShop], active, key))
        { stop(); return true; }
      if (noMod &&
        ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key)) {
        const buttons = focusableOverlayButtons(overlay);
        if (buttons.length > 0) {
          const idx = active instanceof HTMLButtonElement ? buttons.indexOf(active) : -1,
            delta: -1 | 1 = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1,
            nextIdx = key === "Home" ? 0 : key === "End" ? buttons.length - 1
              : cycleIndex(idx, buttons.length, delta), target = buttons[nextIdx];
          if (target !== undefined) {
            stop(); target.focus({ preventScroll: true });
            target.scrollIntoView?.({ block: "nearest" }); return true;
          }
        }
      }
      return true;
    }, };
}
