import {
  bedroomShelfCapacity, hasPlushPedestals, plushPedestalPrice, resetBedroomShelfPrizes,
  resolvedBedroomShelfPrizes, toggleBedroomShelfPrize, unlockPlushPedestals, type State,
} from "../core";
import type { DecorSectionContext } from "./decor-picker-visitors";
import { element } from "./dom";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text?: string,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function buildPedestalsSection(ctx: DecorSectionContext, state: State): HTMLElement {
  const section = el("section", "decor-section");
  section.dataset.decorPedestals = "true";
  const row = el("div", "decor-pedestal-row");
  const copy = el("div", "decor-pedestal-copy");
  copy.append(
    el("span", "decor-pedestal-name", "Velvet Plush Pedestals"),
    el(
      "p", "decor-pedestal-desc",
      "+1 Bedroom Shelf slot (5 total) & gilded cushions under displayed plushes",
    ),
  );
  const actions = el("div", "decor-card-actions");
  if (hasPlushPedestals(state)) {
    const badge = el("span", "decor-badge is-unlocked", "Unlocked");
    badge.dataset.pedestalState = "unlocked";
    actions.append(badge);
  } else {
    const price = plushPedestalPrice(ctx.world);
    const buyCoins = el("button", "decor-btn is-buy", `Buy · ${price.coins} Coins`);
    buyCoins.type = "button"; buyCoins.dataset.pedestalBuyCoins = "true";
    buyCoins.disabled = state.coins < price.coins;
    const coinsLabel = `Buy Velvet Plush Pedestals for ${price.coins} Coins`;
    buyCoins.setAttribute("aria-label", coinsLabel); buyCoins.title = coinsLabel;
    buyCoins.addEventListener("click", () => {
      const current = ctx.getState();
      const next = unlockPlushPedestals(ctx.world, current, "coins");
      if (next !== current) ctx.applyAndRefresh(next, "buy", "Velvet Plush Pedestals unlocked.");
    });
    const buyTickets = el("button", "decor-btn is-buy-ticket", `Buy · ${price.tickets} Tickets`);
    buyTickets.type = "button"; buyTickets.dataset.pedestalBuyTickets = "true";
    buyTickets.disabled = state.tickets < price.tickets;
    const ticketsLabel = `Buy Velvet Plush Pedestals for ${price.tickets} Tickets`;
    buyTickets.setAttribute("aria-label", ticketsLabel); buyTickets.title = ticketsLabel;
    buyTickets.addEventListener("click", () => {
      const current = ctx.getState();
      const next = unlockPlushPedestals(ctx.world, current, "tickets");
      if (next !== current) ctx.applyAndRefresh(next, "buy", "Velvet Plush Pedestals unlocked.");
    });
    actions.append(buyCoins, buyTickets);
  }
  row.append(copy, actions); section.append(row); return section;
}

export function buildShelfSection(ctx: DecorSectionContext, state: State): HTMLElement {
  const section = el("section", "decor-section");
  section.dataset.decorShelf = "true";
  const displayed = resolvedBedroomShelfPrizes(ctx.world, state);
  const displayedSet = new Set(displayed);
  const capacity = bedroomShelfCapacity(state);

  const head = el("div", "decor-section-head");
  head.append(el("h3", "decor-section-title", "Bedroom Shelf Plush Display"));
  const meta = el("div", "decor-section-meta");
  const count = el("span", "decor-shelf-count", `${displayed.length} / ${capacity}`);
  count.dataset.shelfCount = `${displayed.length}/${capacity}`;
  meta.append(count);
  if (state.decor?.bedroomSlots !== undefined) {
    const resetBtn = el("button", "decor-btn is-secondary", "Reset Auto");
    resetBtn.type = "button";
    resetBtn.dataset.shelfReset = "true";
    resetBtn.addEventListener("click", () => {
      const current = ctx.getState();
      const next = resetBedroomShelfPrizes(current);
      if (next !== current) ctx.applyAndRefresh(next, "toggle", "Bedroom shelf reset to auto.");
    });
    meta.append(resetBtn);
  }
  head.append(meta);
  section.append(head);

  const ownedSet = new Set(state.prizes);
  const ownedPrizes = ctx.world.arcade.prizes.filter((entry) => ownedSet.has(entry.id));
  if (ownedPrizes.length === 0) {
    section.append(el("p", "decor-empty-hint",
      "Win plushes at the Arcade Claw Machine or Ticket Counter to display them " +
      "on Fae's Bedroom shelf!"));
    return section;
  }
  const list = el("div", "decor-prize-list");
  for (const prize of ownedPrizes) {
    const active = displayedSet.has(prize.id);
    const pill = el("button", active ? "decor-prize-pill is-active" : "decor-prize-pill",
      prize.name);
    pill.type = "button"; pill.dataset.shelfPrize = prize.id;
    pill.setAttribute("aria-pressed", active ? "true" : "false");
    pill.addEventListener("click", () => {
      const current = ctx.getState(), next = toggleBedroomShelfPrize(ctx.world, current, prize.id);
      if (next !== current) {
        const action = active ? "removed from" : "placed on";
        ctx.applyAndRefresh(next, "toggle", `${prize.name} ${action} bedroom shelf.`);
      }
    });
    list.append(pill);
  }
  section.append(list); return section;
}
