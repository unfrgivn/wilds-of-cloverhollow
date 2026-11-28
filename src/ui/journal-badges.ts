import "./journal-badges.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { applyModalScrollKey, cycleIndex } from "./journal-nav";
import { focusableOverlayButtons } from "./journal-overlay-nav";
import type { JournalBadgeEntry, JournalBadgesView } from "../core/badges";

const svgNamespace = "http://www.w3.org/2000/svg";
const FILTER_ORDER: readonly JournalBadgesFilter[] = ["all", "owned", "shop"];

export type JournalBadgeRenderEntry = JournalBadgeEntry & {
  image: AtlasImage | null;
};

export type JournalBadgesRenderView = Omit<JournalBadgesView, "entries"> & {
  coins: number;
  entries: JournalBadgeRenderEntry[];
};

export type JournalBadgesFilter = "all" | "owned" | "shop";

export type JournalBadgesShowcase = {
  overlay: HTMLDivElement;
  banner: HTMLButtonElement;
  treasuresBtn: HTMLButtonElement;
  open: (view: JournalBadgesRenderView | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (view: JournalBadgesRenderView | undefined) => void;
  syncTriggers: (view: JournalBadgesRenderView | undefined, anchor?: Element) => void;
  close: () => void;
  clear: () => void;
  isOpen: () => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Pure inner SVG markup for Fae's 4-leaf clover backpack charm pin (zero `<text>` nodes). */
export function pinEmblemMarkup(): string {
  return (
    '<circle cx="14" cy="14" r="12.2" fill="#fffaf0" stroke="#47321f" stroke-width="1.6"/>' +
    '<circle cx="14" cy="14" r="10" fill="none" stroke="#c98f22" stroke-width="1.1" ' +
    'stroke-dasharray="2 1.8"/>' +
    '<path d="M14 13.6 C10.4 10.6 9.8 6.4 14 6.4 C18.2 6.4 17.6 10.6 14 13.6 Z" ' +
    'fill="#7ec47f" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M14.4 14 C17.4 10.4 21.6 9.8 21.6 14 C21.6 18.2 17.4 17.6 14.4 14 Z" ' +
    'fill="#8ed08e" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M14 14.4 C17.6 17.4 18.2 21.6 14 21.6 C9.8 21.6 10.4 17.4 14 14.4 Z" ' +
    'fill="#7ec47f" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M13.6 14 C10.6 17.6 6.4 18.2 6.4 14 C6.4 9.8 10.6 10.4 13.6 14 Z" ' +
    'fill="#8ed08e" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<circle cx="14" cy="14" r="2.3" fill="#f6cf4f" stroke="#47321f" stroke-width="1.2"/>' +
    '<circle cx="13.2" cy="13.1" r="0.7" fill="#fffdf7"/>'
  );
}

function createPinEmblem(className: string): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = pinEmblemMarkup();
  return svg;
}

function isFocusableTarget(node: HTMLElement | null): node is HTMLElement {
  return node !== null && node.isConnected && node.closest("[hidden]") === null;
}

function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", ariaLabel);
  if (text !== "") button.textContent = text;
  return button;
}

function buildEquippedChip(
  entry: JournalBadgeRenderEntry,
  onToggle: (id: string) => void,
): HTMLButtonElement {
  const chip = makeButton(
    "journal-pin-chip",
    `Unequip ${entry.name} (${entry.pp} PP)`,
  );
  setAttribute(chip, "data-equipped-badge", entry.id);
  chip.style.borderLeftColor = entry.accent;
  const iconWrap = element("span", "journal-pin-chip-icon-wrap");
  if (entry.image !== null) {
    const art = element("span", "journal-pin-chip-icon die-cut");
    art.setAttribute("aria-hidden", "true");
    applyAtlasCrop(art, entry.image);
    iconWrap.append(art);
  } else {
    iconWrap.append(createPinEmblem("journal-pin-chip-fallback"));
  }
  const name = element("span", "journal-pin-chip-name");
  name.textContent = entry.name;
  const pp = element("span", "journal-pin-chip-pp");
  pp.textContent = `${entry.pp} PP`;
  const remove = element("span", "journal-pin-chip-remove");
  remove.setAttribute("aria-hidden", "true");
  remove.textContent = "×";
  chip.append(iconWrap, name, pp, remove);
  chip.addEventListener("click", () => onToggle(entry.id));
  return chip;
}

function buildPinAction(
  entry: JournalBadgeRenderEntry,
  coins: number,
  onToggle: (id: string) => void,
  onBuy: (id: string) => void,
): HTMLElement {
  if (entry.equipped) {
    const btn = makeButton(
      "journal-pin-action is-equipped",
      `Unequip ${entry.name}`,
      "Equipped ✓",
    );
    setAttribute(btn, "data-pin-action", "unequip");
    btn.addEventListener("click", () => onToggle(entry.id));
    return btn;
  }
  if (entry.owned && entry.canEquip) {
    const btn = makeButton("journal-pin-action is-equip", `Equip ${entry.name}`, "Equip");
    setAttribute(btn, "data-pin-action", "equip");
    btn.addEventListener("click", () => onToggle(entry.id));
    return btn;
  }
  if (entry.owned) {
    const btn = makeButton(
      "journal-pin-action is-over-pp",
      `${entry.name} needs ${entry.pp} Pin Points`,
      `Need ${entry.pp} PP`,
    );
    setAttribute(btn, "data-pin-action", "over-pp");
    btn.disabled = true;
    return btn;
  }
  if (entry.unlock.kind === "shop") {
    const price = entry.unlock.price;
    if (coins >= price) {
      const btn = makeButton(
        "journal-pin-action is-buy",
        `Buy ${entry.name} for ${price} coins`,
        `Buy · ${price}c`,
      );
      setAttribute(btn, "data-pin-action", "buy");
      btn.addEventListener("click", () => onBuy(entry.id));
      return btn;
    }
    const btn = makeButton(
      "journal-pin-action is-shop-locked",
      `${entry.name} costs ${price} coins`,
      `${price}c`,
    );
    setAttribute(btn, "data-pin-action", "shop-locked");
    btn.disabled = true;
    return btn;
  }
  const tag = element("span", "journal-pin-action is-locked");
  setAttribute(tag, "data-pin-action", "locked");
  tag.textContent = "Find";
  return tag;
}

function buildPinCard(
  entry: JournalBadgeRenderEntry,
  coins: number,
  onToggle: (id: string) => void,
  onBuy: (id: string) => void,
): HTMLDivElement {
  const isShop = !entry.owned && entry.unlock.kind === "shop";
  const classes = [
    "journal-pin-card",
    entry.owned ? "is-owned" : isShop ? "is-shop" : "is-locked",
    ...(entry.equipped ? ["is-equipped"] : []),
  ].join(" ");
  const card = element("div", classes);
  setAttribute(card, "data-badge", entry.id);
  setAttribute(card, "data-owned", String(entry.owned));
  setAttribute(card, "data-equipped", String(entry.equipped));
  card.style.borderLeftColor = entry.accent;

  const iconSlot = element("div", "journal-pin-icon");
  if (entry.image !== null && (entry.owned || isShop)) {
    const art = element(
      "div",
      isShop ? "journal-pin-art die-cut is-shop-preview" : "journal-pin-art die-cut",
    );
    art.setAttribute("role", "img");
    art.setAttribute("aria-label", entry.name);
    applyAtlasCrop(art, entry.image);
    iconSlot.append(art);
  } else {
    const unknown = element("span", "journal-pin-unknown");
    unknown.setAttribute("aria-hidden", "true");
    unknown.textContent = "?";
    iconSlot.append(unknown);
  }

  const copy = element("div", "journal-pin-copy");
  const top = element("div", "journal-pin-top");
  const name = element("span", "journal-pin-name");
  name.textContent = entry.name;
  const pp = element("span", "journal-pin-pp");
  setAttribute(pp, "data-pp", String(entry.pp));
  pp.textContent = `${entry.pp} PP`;
  top.append(name, pp);

  const descClass = entry.owned || isShop ? "journal-pin-desc" : "journal-pin-desc is-hint";
  const desc = element("p", descClass);
  desc.textContent = entry.owned || isShop ? entry.summary : entry.source;
  copy.append(top, desc);

  const actionWrap = element("div", "journal-pin-action-wrap");
  actionWrap.append(buildPinAction(entry, coins, onToggle, onBuy));

  card.append(iconSlot, copy, actionWrap);
  return card;
}

function viewSignature(
  view: JournalBadgesRenderView,
  filter: JournalBadgesFilter,
): string {
  const rows = view.entries.map((item) => [
    item.id,
    item.owned ? 1 : 0,
    item.equipped ? 1 : 0,
    item.canEquip ? 1 : 0,
    item.image === null ? 0 : 1,
  ].join(":")).join(",");
  return `${filter}|${view.level}|${view.usedPp}/${view.maxPp}|${view.coins}|${rows}`;
}

/** Creates the Backpack Charm Pins showcase modal and entry triggers for Fae's Journal. */
export function createJournalBadgesShowcase(options?: {
  onBeforeOpen?: () => void;
  onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void;
  onToggleBadge?: (id: string) => void;
  onBuyBadge?: (id: string) => void;
  onFilterChange?: () => void;
}): JournalBadgesShowcase {
  const onToggle = (id: string): void => options?.onToggleBadge?.(id);
  const onBuy = (id: string): void => options?.onBuyBadge?.(id);

  const overlay = element("div", "journal-pins-overlay");
  overlay.hidden = true;
  const card = element("article", "journal-pins-card");
  card.tabIndex = -1;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Backpack Charm Pins");

  const head = element("div", "journal-pins-head");
  const titleWrap = element("div", "journal-pins-title-wrap");
  const title = element("h3", "journal-pins-title");
  title.textContent = "BACKPACK CHARM PINS";
  const metaWrap = element("div", "journal-pins-meta");
  const ppPill = element("div", "journal-pins-pp");
  ppPill.setAttribute("aria-live", "polite");
  const ppText = element("span", "journal-pins-pp-text");
  const ppDots = element("span", "journal-pins-pp-dots");
  ppDots.setAttribute("aria-hidden", "true");
  ppPill.append(ppText, ppDots);
  const coinsPill = element("span", "journal-pins-coins");
  const countPill = element("span", "journal-pins-count");
  countPill.setAttribute("aria-live", "polite");
  metaWrap.append(ppPill, coinsPill, countPill);
  titleWrap.append(createPinEmblem("journal-pins-emblem"), title, metaWrap);
  const closeBtn = makeButton("journal-pins-close", "Close Backpack Charm Pins", "×");
  head.append(titleWrap, closeBtn);

  const body = element("div", "journal-pins-body");
  const equippedCol = element("section", "journal-pins-equipped-col");
  equippedCol.setAttribute("aria-label", "Equipped Charm Pins");
  const equippedHead = element("div", "journal-pins-col-head");
  const equippedHeading = element("h4", "journal-pins-col-title");
  equippedHeading.textContent = "EQUIPPED";
  const equippedPp = element("span", "journal-pins-col-count");
  equippedHead.append(equippedHeading, equippedPp);
  const equippedList = element("div", "journal-pins-equipped-list");
  const emptyNote = element("p", "journal-pins-empty");
  emptyNote.textContent = "No pins equipped yet. Pick a Charm Pin to boost Fae & friends!";
  const effectsBox = element("div", "journal-pins-effects");
  effectsBox.hidden = true;
  const effectsHeading = element("div", "journal-pins-effects-title");
  effectsHeading.textContent = "ACTIVE BONUSES";
  const effectsList = element("ul", "journal-pins-effects-list");
  effectsBox.append(effectsHeading, effectsList);
  equippedCol.append(equippedHead, equippedList, emptyNote, effectsBox);

  const albumCol = element("section", "journal-pins-album-col");
  albumCol.setAttribute("aria-label", "Charm Pin Album");
  const albumHead = element("div", "journal-pins-album-head");
  const albumHeading = element("h4", "journal-pins-col-title");
  albumHeading.textContent = "CHARM PIN ALBUM";
  const filters = element("div", "journal-pins-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Filter Charm Pins");
  const filterAll = makeButton("journal-pins-filter", "Show all Charm Pins");
  const filterOwned = makeButton("journal-pins-filter", "Show owned Charm Pins");
  const filterShop = makeButton("journal-pins-filter", "Show shop Charm Pins");
  setAttribute(filterAll, "data-pins-filter", "all");
  setAttribute(filterOwned, "data-pins-filter", "owned");
  setAttribute(filterShop, "data-pins-filter", "shop");
  filters.append(filterAll, filterOwned, filterShop);
  albumHead.append(albumHeading, filters);
  const albumList = element("div", "journal-pins-list");
  albumCol.append(albumHead, albumList);

  body.append(equippedCol, albumCol);
  card.append(head, body);
  overlay.append(card);

  const treasuresBtn = makeButton(
    "journal-pins-treasures-btn",
    "Open Backpack Charm Pins",
    "✦ Pins · 0/14",
  );
  treasuresBtn.hidden = true;

  const banner = makeButton("journal-pins-banner", "Open Backpack Charm Pins");
  banner.hidden = true;
  const bannerMain = element("span", "journal-pins-banner-main");
  const bannerLabel = element("span", "journal-pins-banner-label");
  bannerMain.append(createPinEmblem("journal-pins-banner-emblem"), bannerLabel);
  const bannerRight = element("span", "journal-pins-banner-right");
  const bannerPp = element("span", "journal-pins-banner-pp");
  const bannerCta = element("span", "journal-pins-banner-cta");
  bannerCta.textContent = "Equip ›";
  bannerRight.append(bannerPp, bannerCta);
  banner.append(bannerMain, bannerRight);

  let openState = false;
  let activeFilter: JournalBadgesFilter = "all";
  let signature = "";
  let latestView: JournalBadgesRenderView | undefined;
  let returnFocusEl: HTMLElement | null = null;

  const clear = (): void => {
    returnFocusEl = null;
    if (!openState && overlay.hidden) return;
    openState = false;
    overlay.hidden = true;
  };

  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl;
    clear();
    options?.onClose?.();
    options?.onVisibilityChange?.(false);
    if (isFocusableTarget(target)) target.focus({ preventScroll: true });
  };

  const syncFilterButtons = (view: JournalBadgesRenderView): void => {
    const shopCount = view.entries.filter((item) => item.unlock.kind === "shop").length;
    setText(filterAll, `All (${view.totalCount})`);
    setText(filterOwned, `Owned (${view.ownedCount})`);
    setText(filterShop, `Shop (${shopCount})`);
    for (const [btn, kind] of [
      [filterAll, "all"],
      [filterOwned, "owned"],
      [filterShop, "shop"],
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
      ...Array.from({ length: view.maxPp }, (_, index) =>
        element(
          "span",
          index < view.usedPp ? "journal-pins-pp-dot is-used" : "journal-pins-pp-dot",
        ),
      ),
    );
    setText(coinsPill, `${view.coins} coins`);
    setText(countPill, `${view.ownedCount}/${view.totalCount}`);
    setText(equippedPp, `${view.usedPp} / ${view.maxPp} PP`);

    const equippedEntries = view.equippedIds
      .map((id) => view.entries.find((item) => item.id === id))
      .filter((item): item is JournalBadgeRenderEntry => item !== undefined);
    emptyNote.hidden = equippedEntries.length > 0;
    equippedList.replaceChildren(
      ...equippedEntries.map((item) => buildEquippedChip(item, onToggle)),
    );

    effectsBox.hidden = view.activeEffects.length === 0;
    effectsList.replaceChildren(
      ...view.activeEffects.map((effect) => {
        const li = element("li", "journal-pins-effect");
        li.textContent = effect;
        return li;
      }),
    );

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

  const stepFilter = (delta: -1 | 1): void => {
    const idx = cycleIndex(FILTER_ORDER.indexOf(activeFilter), FILTER_ORDER.length, delta);
    const next = FILTER_ORDER[idx];
    if (next === undefined) return;
    setFilter(next);
    const target = next === "all" ? filterAll : next === "owned" ? filterOwned : filterShop;
    target.focus({ preventScroll: true });
  };

  const syncTriggers = (
    view: JournalBadgesRenderView | undefined,
    anchor?: Element,
  ): void => {
    const show = view !== undefined;
    treasuresBtn.hidden = !show;
    banner.hidden = !show;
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
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });

  return {
    overlay,
    banner,
    treasuresBtn,
    open: (view, returnTarget) => {
      if (view === undefined) return;
      const wasOpen = openState;
      options?.onBeforeOpen?.();
      if (!openState) {
        returnFocusEl = returnTarget ??
          (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      }
      openState = true;
      sync(view);
      if (!overlay.hidden) card.focus({ preventScroll: true });
      if (!wasOpen) options?.onVisibilityChange?.(true);
    },
    sync,
    syncTriggers,
    close,
    clear,
    isOpen: () => openState,
    handleKeydown: (event) => {
      if (!openState) return false;
      const stop = (): void => {
        event.preventDefault();
        event.stopPropagation();
      };
      const key = event.key;
      const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (key === "Escape" || (noMod && ["x", "X", "b", "B"].includes(key))) {
        stop();
        close();
        return true;
      }
      if (event.code === "BracketLeft" || key === "[") {
        stop();
        stepFilter(-1);
        return true;
      }
      if (event.code === "BracketRight" || key === "]") {
        stop();
        stepFilter(1);
        return true;
      }
      if (key === "PageDown" || key === "PageUp") {
        stop();
        applyModalScrollKey([albumList, equippedCol, card], key);
        return true;
      }
      if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key)) {
        const buttons = focusableOverlayButtons(overlay);
        if (buttons.length > 0) {
          const active =
            document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
          const idx = active === null ? -1 : buttons.indexOf(active);
          const delta: -1 | 1 = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
          const nextIdx =
            key === "Home" ? 0
            : key === "End" ? buttons.length - 1
            : cycleIndex(idx, buttons.length, delta);
          const target = buttons[nextIdx];
          if (target !== undefined) {
            stop();
            target.focus({ preventScroll: true });
            target.scrollIntoView?.({ block: "nearest" });
            return true;
          }
        }
      }
      return true;
    },
  };
}
