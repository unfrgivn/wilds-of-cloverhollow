import {
  activeClubhouseSwatch, CLUBHOUSE_SWATCH_IDS, CLUBHOUSE_SWATCHES, equipClubhouseSwatch,
  isSwatchUnlocked, swatchPriceFor, unlockClubhouseSwatch, type ClubhouseSwatchId, type State,
} from "../core";
import type { DecorPickerRoom } from "./decor-picker-chrome";
import { buildPedestalsSection, buildShelfSection } from "./decor-picker-shelves";
import { buildVisitorsSection, type DecorSectionContext } from "./decor-picker-visitors";
import { setStyle } from "./dom";
import { createPortraitMedallionStack } from "./portrait-medallion";

export { buildPedestalsSection, buildShelfSection, buildVisitorsSection, type DecorSectionContext };
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className?: string, text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined && className.length > 0) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function buildDecorHeader(
  state: State, room: DecorPickerRoom, onClose: () => void,
): HTMLElement {
  const header = el("div", "decor-picker-header");
  const brand = el("div", "decor-picker-brand");
  const titleWrap = el("div", "decor-picker-title-wrap");
  const title = el(
    "h2",
    "decor-picker-title",
    room === "clubhouse" ? "Clubhouse Decorating" : "Fae's Bedroom Shelf",
  );
  title.id = "decor-picker-title";
  const subtitle = el(
    "p",
    "decor-picker-subtitle",
    room === "clubhouse"
      ? "Style rugs, bunting, plush pedestals, and invite friends over."
      : "Arrange Fae's arcade plushes and unlock velvet display pedestals.",
  );
  titleWrap.append(title, subtitle);
  brand.append(
    createPortraitMedallionStack(["fae", "maddie"], "happy", {
      size: 32,
      className: "decor-header-medallions",
    }),
    titleWrap,
  );
  const right = el("div", "decor-picker-header-right");
  const coins = el("span", "decor-currency-pill is-coins", `${state.coins} Coins`);
  coins.dataset.decorCoins = String(state.coins);
  const tickets = el("span", "decor-currency-pill is-tickets", `${state.tickets} Tickets`);
  tickets.dataset.decorTickets = String(state.tickets);
  const closeBtn = el("button", "decor-close-btn", "Done");
  closeBtn.type = "button";
  closeBtn.dataset.decorClose = "true";
  closeBtn.title = "Close Room Decor (Esc)";
  closeBtn.setAttribute("aria-label", "Close decorating menu");
  closeBtn.addEventListener("click", onClose);
  right.append(coins, tickets, closeBtn);
  header.append(brand, right);
  return header;
}
function makeBuySwatchButton(
  ctx: DecorSectionContext,
  id: ClubhouseSwatchId,
  name: string,
  currency: "coins" | "tickets",
  cost: number,
  disabled: boolean,
): HTMLButtonElement {
  const label = currency === "coins" ? `Buy · ${cost} Coins` : `Buy · ${cost} Tickets`;
  const btn = el(
    "button",
    currency === "coins" ? "decor-btn is-buy" : "decor-btn is-buy-ticket",
    label,
  );
  btn.type = "button";
  btn.disabled = disabled;
  const buyTip = disabled
    ? `Need ${cost} ${currency} to buy ${name}`
    : `Buy ${name} for ${cost} ${currency}`;
  btn.setAttribute("aria-label", buyTip);
  btn.title = buyTip;
  if (currency === "coins") btn.dataset.swatchBuyCoins = id;
  else btn.dataset.swatchBuyTickets = id;
  btn.addEventListener("click", () => {
    const current = ctx.getState();
    const unlocked = unlockClubhouseSwatch(ctx.world, current, id, currency);
    if (unlocked === current) return;
    const equipped = equipClubhouseSwatch(unlocked, id);
    ctx.applyAndRefresh(
      equipped, "buy", `${CLUBHOUSE_SWATCHES[id].name} unlocked and equipped.`,
    );
  });
  return btn;
}

export function buildSwatchesSection(ctx: DecorSectionContext, state: State): HTMLElement {
  const section = el("section", "decor-section");
  section.dataset.decorSwatches = "true";
  const head = el("div", "decor-section-head");
  head.append(el("h3", "decor-section-title", "Clubhouse Decor Swatches"));
  section.append(head);

  const grid = el("div", "decor-swatch-grid");
  const activeSwatch = activeClubhouseSwatch(state);
  for (const id of CLUBHOUSE_SWATCH_IDS) {
    const spec = CLUBHOUSE_SWATCHES[id];
    const equipped = activeSwatch === id;
    const unlocked = isSwatchUnlocked(state, id);
    const price = swatchPriceFor(ctx.world, id);

    const card = el("div", equipped ? "decor-swatch-card is-equipped" : "decor-swatch-card");
    card.dataset.swatch = id;

    const top = el("div", "decor-swatch-top");
    top.append(el("span", "decor-swatch-name", spec.name));
    const dots = el("span", "decor-swatch-dots");
    dots.setAttribute("aria-hidden", "true");
    for (const color of spec.previewColors) {
      const dot = el("span", "decor-swatch-dot");
      setStyle(dot, "background", color);
      dots.append(dot);
    }
    top.append(dots);
    card.append(top, el("p", "decor-swatch-tagline", spec.tagline));

    const actions = el("div", "decor-card-actions");
    if (equipped) {
      const badge = el("span", "decor-badge is-equipped", "Equipped");
      badge.dataset.swatchState = "equipped";
      actions.append(badge);
    } else if (unlocked) {
      const equipBtn = el("button", "decor-btn is-equip", "Equip");
      equipBtn.type = "button";
      equipBtn.dataset.swatchEquip = id;
      const equipLabel = `Equip ${spec.name} room style`;
      equipBtn.setAttribute("aria-label", equipLabel);
      equipBtn.title = equipLabel;
      equipBtn.addEventListener("click", () => {
        const current = ctx.getState();
        const next = equipClubhouseSwatch(current, id);
        if (next !== current) ctx.applyAndRefresh(next, "equip", `${spec.name} equipped.`);
      });
      actions.append(equipBtn);
    } else {
      const buyCoins = makeBuySwatchButton(
        ctx, id, spec.name, "coins", price.coins, state.coins < price.coins,
      );
      const buyTickets = makeBuySwatchButton(
        ctx, id, spec.name, "tickets", price.tickets, state.tickets < price.tickets,
      );
      actions.append(buyCoins, buyTickets);
    }
    card.append(actions);
    grid.append(card);
  }
  section.append(grid);
  return section;
}
