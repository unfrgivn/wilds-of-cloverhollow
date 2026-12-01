import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setStyle } from "./dom";
import type { JournalBadgeEntry, JournalBadgesView } from "../core/badges";

const svgNamespace = "http://www.w3.org/2000/svg";

export type JournalBadgeRenderEntry = JournalBadgeEntry & {
  image: AtlasImage | null;
};

export type JournalBadgesRenderView = Omit<JournalBadgesView, "entries"> & {
  coins: number;
  entries: JournalBadgeRenderEntry[];
};

export type JournalBadgesFilter = "all" | "owned" | "shop";

export type PinTriggersDom = {
  treasuresBtn: HTMLButtonElement;
  banner: HTMLButtonElement;
  bannerLabel: HTMLSpanElement;
  bannerPp: HTMLSpanElement;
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

export function createPinEmblem(className: string): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = pinEmblemMarkup();
  return svg;
}

export function isFocusableTarget(node: HTMLElement | null): node is HTMLElement {
  return node !== null && node.isConnected && node.closest("[hidden]") === null;
}

export function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", ariaLabel);
  if (text !== "") button.textContent = text;
  return button;
}

export function buildEquippedChip(
  entry: JournalBadgeRenderEntry,
  onToggle: (id: string) => void,
): HTMLButtonElement {
  const chipLabel = `Unequip ${entry.name} (${entry.pp} PP)`;
  const chip = makeButton("journal-pin-chip", chipLabel);
  chip.title = chipLabel;
  setAttribute(chip, "data-equipped-badge", entry.id);
  setStyle(chip, "border-left-color", entry.accent);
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

function pinActionButton(
  variant: string,
  action: string,
  ariaLabel: string,
  text: string,
  onClick?: () => void,
): HTMLButtonElement {
  const btn = makeButton(`journal-pin-action ${variant}`, ariaLabel, text);
  btn.title = ariaLabel;
  setAttribute(btn, "data-pin-action", action);
  if (onClick !== undefined) btn.addEventListener("click", onClick);
  else btn.disabled = true;
  return btn;
}

function buildPinAction(
  entry: JournalBadgeRenderEntry,
  coins: number,
  onToggle: (id: string) => void,
  onBuy: (id: string) => void,
): HTMLElement {
  if (entry.equipped) {
    return pinActionButton(
      "is-equipped", "unequip", `Unequip ${entry.name}`, "Equipped ✓", () => onToggle(entry.id),
    );
  }
  if (entry.owned && entry.canEquip) {
    return pinActionButton(
      "is-equip", "equip", `Equip ${entry.name}`, "Equip", () => onToggle(entry.id),
    );
  }
  if (entry.owned) {
    return pinActionButton(
      "is-over-pp", "over-pp", `${entry.name} needs ${entry.pp} Pin Points`, `Need ${entry.pp} PP`,
    );
  }
  if (entry.unlock.kind === "shop") {
    const price = entry.unlock.price;
    return coins >= price
      ? pinActionButton(
          "is-buy", "buy", `Buy ${entry.name} for ${price} coins`, `Buy · ${price}c`,
          () => onBuy(entry.id),
        )
      : pinActionButton(
          "is-shop-locked", "shop-locked", `${entry.name} costs ${price} coins`, `${price}c`,
        );
  }
  const tag = element("span", "journal-pin-action is-locked");
  setAttribute(tag, "data-pin-action", "locked");
  tag.title = `${entry.name} — ${entry.source}`;
  tag.textContent = "Find";
  return tag;
}

export function buildPinCard(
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
  setStyle(card, "border-left-color", entry.accent);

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

export function buildPinTriggers(): PinTriggersDom {
  const treasuresBtn = makeButton(
    "journal-pins-treasures-btn", "Open Backpack Charm Pins", "✦ Pins · 0/14",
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

  return { treasuresBtn, banner, bannerLabel, bannerPp };
}

export function viewSignature(view: JournalBadgesRenderView, filter: JournalBadgesFilter): string {
  const rows = view.entries
    .map((item) =>
      `${item.id}:${item.owned ? 1 : 0}:${item.equipped ? 1 : 0}:` +
      `${item.canEquip ? 1 : 0}:${item.image === null ? 0 : 1}`,
    )
    .join(",");
  return `${filter}|${view.level}|${view.usedPp}/${view.maxPp}|${view.coins}|${rows}`;
}
