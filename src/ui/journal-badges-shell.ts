import { element, setAttribute } from "./dom";
import { buildPinTriggers, createPinEmblem, isFocusableTarget, makeButton }
  from "./journal-badges-card";
import { createBadgesLoadoutPanel, createEquippedEffectsBox, type BadgesLoadoutPanel }
  from "./journal-badges-loadout";
import { createPortraitMedallion } from "./portrait-medallion";

export type BadgesShowcaseShell = {
  overlay: HTMLDivElement; card: HTMLElement; metaWrap: HTMLDivElement;
  ppText: HTMLSpanElement; ppDots: HTMLSpanElement; coinsPill: HTMLSpanElement;
  countPill: HTMLSpanElement; closeBtn: HTMLButtonElement; equippedCol: HTMLElement;
  equippedPp: HTMLSpanElement; equippedList: HTMLDivElement; emptyNote: HTMLParagraphElement;
  loadout: BadgesLoadoutPanel; effectsBox: HTMLDivElement; effectsList: HTMLUListElement;
  filterAll: HTMLButtonElement; filterOwned: HTMLButtonElement; filterShop: HTMLButtonElement;
  albumList: HTMLDivElement; treasuresBtn: HTMLButtonElement; banner: HTMLButtonElement;
  bannerLabel: HTMLSpanElement; bannerPp: HTMLSpanElement;
};

/** Builds the Backpack Charm Pins modal DOM shell, header, columns, filters, and triggers. */
export function buildBadgesShowcaseShell(options: {
  onToggle: (id: string) => void; onFilterChange?: () => void;
}): BadgesShowcaseShell {
  const overlay = element("div", "journal-pins-overlay"); overlay.hidden = true;
  const card = element("article", "journal-pins-card", overlay); card.tabIndex = -1;
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Backpack Charm Pins");
  const head = element("div", "journal-pins-head", card),
    titleWrap = element("div", "journal-pins-title-wrap", head),
    title = element("h3", "journal-pins-title"), metaWrap = element("div", "journal-pins-meta"),
    ppPill = element("div", "journal-pins-pp", metaWrap),
    ppText = element("span", "journal-pins-pp-text", ppPill),
    ppDots = element("span", "journal-pins-pp-dots", ppPill),
    coinsPill = element("span", "journal-pins-coins", metaWrap),
    countPill = element("span", "journal-pins-count", metaWrap);
  title.textContent = "BACKPACK CHARM PINS"; ppDots.setAttribute("aria-hidden", "true");
  ppPill.setAttribute("aria-live", "polite"); ppPill.setAttribute("aria-atomic", "true");
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
  const curator = createPortraitMedallion("fae", "happy",
    { size: 34, className: "journal-badges-curator" });
  titleWrap.append(curator, createPinEmblem("journal-pins-emblem"), title, metaWrap);
  const closeBtn = makeButton("journal-pins-close", "Close Backpack Charm Pins", "×");
  head.append(closeBtn);
  const body = element("div", "journal-pins-body", card),
    equippedCol = element("section", "journal-pins-equipped-col", body),
    equippedHead = element("div", "journal-pins-col-head", equippedCol);
  equippedCol.setAttribute("aria-label", "Equipped Charm Pins");
  element("h4", "journal-pins-col-title", equippedHead).textContent = "EQUIPPED";
  const equippedPp = element("span", "journal-pins-col-count", equippedHead),
    equippedList = element("div", "journal-pins-equipped-list", equippedCol),
    emptyNote = element("p", "journal-pins-empty", equippedCol);
  emptyNote.textContent = "No pins equipped yet. Pick a Charm Pin to boost Fae & friends!";
  const loadout = createBadgesLoadoutPanel({
    onToggle: options.onToggle, onFeedback: () => options.onFilterChange?.(),
  }), { effectsBox, effectsList } = createEquippedEffectsBox();
  equippedCol.append(loadout.root, effectsBox);
  const albumCol = element("section", "journal-pins-album-col", body),
    albumHead = element("div", "journal-pins-album-head", albumCol);
  albumCol.setAttribute("aria-label", "Charm Pin Album");
  element("h4", "journal-pins-col-title", albumHead).textContent = "CHARM PIN ALBUM";
  const filters = element("div", "journal-pins-filters", albumHead),
    filterAll = makeButton("journal-pins-filter", "Show all Charm Pins"),
    filterOwned = makeButton("journal-pins-filter", "Show owned Charm Pins"),
    filterShop = makeButton("journal-pins-filter", "Show shop Charm Pins"),
    albumList = element("div", "journal-pins-list", albumCol);
  filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "Filter Charm Pins");
  setAttribute(filterAll, "data-pins-filter", "all");
  setAttribute(filterOwned, "data-pins-filter", "owned");
  setAttribute(filterShop, "data-pins-filter", "shop");
  filters.append(filterAll, filterOwned, filterShop);
  return {
    overlay, card, metaWrap, ppText, ppDots, coinsPill, countPill, closeBtn, equippedCol,
    equippedPp, equippedList, emptyNote, loadout, effectsBox, effectsList, filterAll, filterOwned,
    filterShop, albumList, ...buildPinTriggers(),
  };
}

/** Restores keyboard focus after a Charm Pin album/equipped-list re-render. */
export function restoreBadgesFocus(
  card: HTMLElement, albumList: HTMLElement, equippedList: HTMLElement,
  activeAlbumId: string | null, activeEquippedId: string | null,
): void {
  const pinBtn = (id: string): HTMLButtonElement | null =>
    albumList.querySelector(`[data-badge="${id}"] button.journal-pin-action:not(:disabled)`);
  if (activeAlbumId !== null) {
    const btn = pinBtn(activeAlbumId);
    (btn !== null && isFocusableTarget(btn) ? btn : card).focus({ preventScroll: true });
  } else if (activeEquippedId !== null) {
    const target = equippedList.querySelector<HTMLButtonElement>(
      `[data-equipped-badge="${activeEquippedId}"]`,
    ) ?? equippedList.querySelector<HTMLButtonElement>(".journal-pin-chip") ??
      pinBtn(activeEquippedId) ?? card;
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  }
}
