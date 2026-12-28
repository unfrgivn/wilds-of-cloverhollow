import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, place, setAttribute, setStyle, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { ExpressionCastId, PortraitExpression } from "./portraits";
import type { TacoLayout } from "./taco-layout";
import type { TacoItemKind, TacoSlot, TacoView } from "../core";

export type TacoAtlas = "taco" | "food" | "fish";
export type TacoFrameLookup = (atlas: TacoAtlas, frame: string) => AtlasImage | null;
/** Touch and pointer actions: grab a belt item by id, pick a ticket by its place. */
export type TacoTaps = { grab: (item: number) => void; select: (slot: number) => void };

/** Where each thing on the belt is cut from: all art the game already has. */
export const TACO_FRAMES: Readonly<Record<TacoItemKind, readonly [TacoAtlas, string]>> = {
  beans: ["taco", "beans"], cheese: ["taco", "cheese"], salsa: ["taco", "salsa"],
  avocado: ["taco", "avocado"], lime: ["taco", "lime"], burnt: ["taco", "shell"],
  seashell: ["fish", "shell"], fish: ["fish", "perch"], jelly: ["fish", "jelly"],
  nuggets: ["food", "nuggets"], mac: ["food", "mac"],
};

const CUSTOMER_CASTS: Readonly<Record<string, ExpressionCastId>> = {
  sue: "sue", jordan: "jordan", buster: "buster", "ranger fern": "fern", fern: "fern",
  dad: "dad", rosie: "rosie",
};
/** Share of its patience under which a ticket asks to be hurried. */
const HURRY = 0.3;

export function tacoCustomerCastId(customer: string | undefined): ExpressionCastId | null {
  return customer === undefined ? null : CUSTOMER_CASTS[customer.trim().toLowerCase()] ?? null;
}

export function tacoCustomerExpression(slot: TacoSlot): PortraitExpression {
  if (slot.beat === "served") return "happy";
  if (slot.beat === "ruined") return "surprised";
  const ticket = slot.ticket;
  if (slot.beat === "lost" || (ticket !== null && ticket.patience < ticket.patienceMax * HURRY))
    return "worried";
  return "neutral";
}

/** Crops a node to an atlas frame once the art is in; safe to call every frame. */
export function paintTacoFrame(
  node: HTMLElement, atlas: TacoAtlas, frame: string, art: TacoFrameLookup,
): void {
  const key = `${atlas}/${frame}`;
  if (node.dataset.art === key) return;
  const crop = art(atlas, frame);
  if (crop === null) return;
  applyAtlasCrop(node, crop);
  node.dataset.art = key;
}

function paintKind(node: HTMLElement, kind: TacoItemKind, art: TacoFrameLookup): void {
  const [atlas, frame] = TACO_FRAMES[kind];
  node.classList.toggle("is-burnt", kind === "burnt");
  paintTacoFrame(node, atlas, frame, art);
}

/** A tap that works for a finger, a mouse, and a screen reader, and never takes focus. */
export function bindTacoTap(button: HTMLButtonElement, act: () => void): void {
  button.type = "button";
  button.tabIndex = -1;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    act();
  });
  button.addEventListener("click", (event) => { if (event.detail === 0) act(); });
}

type TicketNode = {
  root: HTMLButtonElement; avatar: HTMLSpanElement; avatarKey: string; name: HTMLSpanElement;
  flag: HTMLSpanElement; needs: HTMLDivElement; fill: HTMLDivElement;
  stamp: HTMLSpanElement; key: string;
};

export function createTacoTickets(
  stage: HTMLElement, select: (slot: number) => void,
): TicketNode[] {
  return [0, 1, 2].map((index) => {
    const root = element("button", "taco-ticket", stage);
    bindTacoTap(root, () => select(index));
    const head = element("span", "taco-ticket-head", root);
    const avatar = element("span", "taco-ticket-avatar", head);
    setAttribute(avatar, "aria-hidden", "true");
    const name = element("span", "taco-ticket-name", head);
    const flag = element("span", "taco-ticket-flag", root);
    setAttribute(flag, "aria-hidden", "true");
    setText(flag, "▼ MAKING");
    const needs = element("div", "taco-needs", root);
    const wait = element("div", "taco-wait", root);
    setAttribute(wait, "aria-hidden", "true");
    element("span", "taco-clock", wait);
    const bar = element("div", "taco-patience", wait);
    const fill = element("div", "taco-patience-fill", bar);
    const stamp = element("span", "taco-stamp", root);
    return { root, avatar, avatarKey: "", name, flag, needs, fill, stamp, key: "" };
  });
}

const STAMPS = { served: "ORDER UP! ★", ruined: "✕ BINNED!", lost: "TOO LATE" } as const;

export function renderTacoTicket(
  node: TicketNode, view: TacoView, index: number, layout: TacoLayout, art: TacoFrameLookup,
): void {
  const slot = view.slots[index];
  const rect = layout.tickets[index];
  const ticket = slot?.ticket ?? null;
  node.root.hidden = view.phase !== "serving" || ticket === null;
  if (node.root.hidden || slot === undefined || ticket === null || rect === undefined) return;
  place(node.root, rect);
  const selected = view.selected === index && slot.beat !== "served" && slot.beat !== "lost";
  node.root.classList.toggle("is-selected", selected);
  node.root.classList.toggle("is-ruined", slot.beat === "ruined");
  node.root.classList.toggle("is-done", slot.beat === "served");
  node.root.classList.toggle("is-lost", slot.beat === "lost");
  node.flag.hidden = !selected;
  const left = Math.max(0, ticket.patience / ticket.patienceMax);
  node.root.classList.toggle("is-hurry", left < HURRY);
  setStyle(node.fill, "transform", `scaleX(${left.toFixed(3)})`);

  const key = [ticket.order, ticket.got.join(), slot.beat, selected, rect.width,
    tacoCustomerExpression(slot), ticket.need.every((item) =>
      art(...TACO_FRAMES[item]) !== null)].join("|");
  if (key === node.key) return;
  node.key = key;
  setStyle(node.root, "font-size", `${Math.max(10, Math.round(rect.height * 0.13))}px`);
  setText(node.name, ticket.customer);
  const castId = tacoCustomerCastId(ticket.customer);
  node.avatar.hidden = castId === null;
  const expression = tacoCustomerExpression(slot);
  const face = castId === null ? "" : `${castId}:${expression}`;
  if (face !== node.avatarKey) {
    node.avatarKey = face;
    if (castId === null) node.avatar.replaceChildren();
    else {
      void preloadPortraitMedallions();
      const medal = createPortraitMedallion(castId, expression,
        { size: 28, className: "taco-medallion" });
      setAttribute(medal, "aria-hidden", "true");
      node.avatar.replaceChildren(medal);
    }
  }
  const side = Math.floor(Math.min(rect.height * 0.52, (rect.width - 16) / 4.3));
  node.needs.replaceChildren(...ticket.need.map((topping) => {
    const wrap = element("span", "taco-need");
    wrap.dataset.topping = topping;
    const done = ticket.got.includes(topping);
    wrap.classList.toggle("is-done", done);
    setStyle(wrap, "width", `${side}px`);
    setStyle(wrap, "height", `${side}px`);
    paintKind(element("span", "taco-art", wrap), topping, art);
    if (done) {
      const tick = element("span", "taco-check", wrap);
      setStyle(tick, "font-size", `${Math.round(side * 0.42)}px`);
      setText(tick, "✓");
    }
    return wrap;
  }));
  node.stamp.hidden = slot.beat === null;
  setText(node.stamp, slot.beat === null ? "" : STAMPS[slot.beat]);
  const wanted = ticket.need.map((item) => view.names[item]).join(", ");
  const has = ticket.got.map((item) => view.names[item]).join(", ");
  setAttribute(node.root, "aria-label",
    `${ticket.customer} wants ${wanted}.${has === "" ? "" : ` Has ${has}.`}`);
  setAttribute(node.root, "aria-pressed", selected ? "true" : "false");
}

export type TacoBelt = {
  root: HTMLDivElement; slats: HTMLDivElement; zone: HTMLDivElement; flag: HTMLSpanElement;
  items: Map<number, { node: HTMLButtonElement; art: HTMLSpanElement; label: HTMLSpanElement }>;
};

export function createTacoBelt(stage: HTMLElement): TacoBelt {
  const root = element("div", "taco-belt", stage);
  const slats = element("div", "taco-slats", root);
  const zone = element("div", "taco-zone", root);
  setAttribute(zone, "aria-hidden", "true");
  const flag = element("span", "taco-zone-flag", zone);
  return { root, slats, zone, flag, items: new Map() };
}

// Only transforms change while the belt runs, so a frame costs no layout.
export function renderTacoBelt(
  belt: TacoBelt, view: TacoView, layout: TacoLayout, art: TacoFrameLookup,
  grab: (item: number) => void,
): void {
  belt.root.hidden = view.phase === "result";
  if (belt.root.hidden) return;
  place(belt.root, layout.belt);
  const perUnit = layout.belt.width / view.belt.length;
  const period = Math.max(16, Math.round(layout.belt.height * 0.3));
  setStyle(belt.slats, "--taco-slat", `${period}px`);
  setStyle(belt.slats, "transform",
    `translate3d(${((view.travel * perUnit) % period - period).toFixed(1)}px,0,0)`);
  // The marker is the zone's middle, which is exactly `grabAt`.
  setStyle(belt.zone, "left", `${((view.belt.grabAt - view.belt.zone) * perUnit).toFixed(2)}px`);
  setStyle(belt.zone, "width", `${(2 * view.belt.zone * perUnit).toFixed(2)}px`);
  belt.zone.classList.toggle("is-locked", view.locked);
  setText(belt.flag, view.locked ? "✋ WAIT" : "GRAB");
  // The tag has the belt's top strip to itself; the food rides under it.
  const inner = layout.belt.height - 14;
  const tag = Math.max(16, Math.round(inner * 0.24));
  setStyle(belt.flag, "height", `${tag}px`);
  setStyle(belt.flag, "font-size", `${Math.round(tag * 0.82)}px`);
  const side = Math.max(44, Math.round(Math.min(inner - tag - 4,
    view.belt.gap * perUnit * 0.96)));
  const top = tag + Math.max(0, Math.round((inner - tag - side) / 2));
  const shown = new Set<number>();
  for (const item of view.items) {
    shown.add(item.id);
    let entry = belt.items.get(item.id);
    if (entry === undefined) {
      const node = element("button", "taco-item", belt.root);
      bindTacoTap(node, () => grab(item.id));
      node.dataset.kind = item.kind;
      node.dataset.id = String(item.id);
      entry = { node, art: element("span", "taco-art", node),
        label: element("span", "taco-item-label", node) };
      setText(entry.label, view.names[item.kind]);
      setAttribute(node, "aria-label", `Grab ${view.names[item.kind]}`);
      belt.items.set(item.id, entry);
    }
    paintKind(entry.art, item.kind, art);
    entry.node.classList.toggle("is-target", item.id === view.target);
    setStyle(entry.node, "width", `${side}px`);
    setStyle(entry.node, "height", `${side}px`);
    setStyle(entry.node, "top", `${top}px`);
    setStyle(entry.node, "font-size", `${Math.max(9, Math.round(side * 0.17))}px`);
    setStyle(entry.node, "transform",
      `translate3d(${(item.x * perUnit - side / 2).toFixed(1)}px,0,0)`);
  }
  for (const [id, entry] of belt.items) {
    if (shown.has(id)) continue;
    entry.node.remove();
    belt.items.delete(id);
  }
}

export type TacoAssembly = {
  shell: HTMLDivElement; fillings: HTMLDivElement; bin: HTMLDivElement; binArt: HTMLSpanElement;
  fae: HTMLSpanElement; key: string; face: PortraitExpression | "";
};

export function createTacoAssembly(stage: HTMLElement): TacoAssembly {
  const fae = element("span", "taco-fae", stage);
  setAttribute(fae, "aria-hidden", "true");
  const shell = element("div", "taco-shell", stage);
  const fillings = element("div", "taco-fillings", stage);
  const bin = element("div", "taco-bin", stage);
  setAttribute(bin, "aria-hidden", "true");
  element("span", "taco-bin-can", bin);
  const binArt = element("span", "taco-bin-item", bin);
  return { shell, fillings, bin, binArt, fae, key: "", face: "" };
}

export function renderTacoAssembly(
  nodes: TacoAssembly, view: TacoView, layout: TacoLayout, art: TacoFrameLookup,
): void {
  const result = view.phase === "result";
  place(nodes.shell, layout.shell);
  place(nodes.fillings, layout.shell);
  place(nodes.bin, layout.bin);
  place(nodes.fae, layout.fae);
  paintTacoFrame(nodes.shell, "taco", "shell", art);
  const ruined = view.slots.find((slot) => slot.beat === "ruined");
  nodes.bin.hidden = result || ruined === undefined;
  if (ruined?.wrong !== null && ruined?.wrong !== undefined)
    paintKind(nodes.binArt, ruined.wrong, art);
  nodes.fae.hidden = result;
  const face: PortraitExpression = ruined !== undefined ? "surprised"
    : view.slots.some((slot) => slot.beat === "served") ? "happy" : "determined";
  if (face !== nodes.face) {
    nodes.face = face;
    nodes.fae.replaceChildren(createPortraitMedallion("fae", face,
      { size: 28, className: "taco-medallion" }));
  }

  // The taco on the placemat is the picked ticket's; the result's is a full one.
  const toppings = result
    ? view.served > 0 ? ["beans", "cheese", "salsa", "avocado", "lime"] as const : []
    : view.slots[view.selected]?.ticket?.got ?? [];
  const key = `${toppings.join()}|${layout.shell.width}|` +
    String(toppings.every((item) => art(...TACO_FRAMES[item]) !== null));
  if (key === nodes.key) return;
  nodes.key = key;
  nodes.fillings.replaceChildren(...toppings.map((topping, index) => {
    const node = element("span", "taco-layer");
    node.dataset.frame = topping;
    const along = toppings.length <= 1 ? 0.5 : index / (toppings.length - 1);
    setStyle(node, "left", `${Math.round(10 + along * 40)}%`);
    setStyle(node, "top", `${Math.round(34 - along * 18 - (index % 2) * 8)}%`);
    paintKind(node, topping, art);
    return node;
  }));
}

export type TacoHud = {
  root: HTMLDivElement; orders: HTMLSpanElement; misses: HTMLSpanElement; score: HTMLSpanElement;
};

export function createTacoHud(stage: HTMLElement): TacoHud {
  const root = element("div", "taco-hud", stage);
  setAttribute(root, "role", "status");
  setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  return { root, orders: element("span", "taco-hud-orders", root),
    misses: element("span", "taco-hud-misses", root),
    score: element("span", "taco-hud-score", root) };
}

export function renderTacoHud(hud: TacoHud, view: TacoView, layout: TacoLayout): void {
  place(hud.root, layout.hud);
  setStyle(hud.root, "font-size", `${Math.max(11, Math.round(layout.hud.height * 0.42))}px`);
  setText(hud.orders, `Served ${view.served}/${view.totalOrders}`);
  // Hearts left before the kitchen closes: a shape each, not only a colour.
  const limit = view.lostLimit;
  hud.misses.hidden = limit === null;
  if (limit !== null) {
    const left = Math.max(0, limit - view.lost);
    setText(hud.misses, "♥".repeat(left) + "♡".repeat(limit - left));
    setAttribute(hud.misses, "aria-label", `${left} of ${limit} missed orders left`);
  }
  setText(hud.score, `★ ${view.score}`);
}
