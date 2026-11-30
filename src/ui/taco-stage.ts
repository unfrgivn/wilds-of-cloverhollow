import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, place, setAttribute, setStyle, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { ExpressionCastId, PortraitExpression } from "./portraits";
import type { TacoLayout } from "./taco-layout";
import type { TacoView } from "../core";

export type TacoFrameLookup = (name: string) => AtlasImage | null;
export type TacoStepNode = {
  wrap: HTMLDivElement; sprite: HTMLDivElement; check: HTMLSpanElement; frame: string;
};
export type TacoLayerNode = { node: HTMLDivElement; frame: string };
export type TacoTicketRefs = {
  root: HTMLDivElement; avatar: HTMLSpanElement; avatarKey: string;
  order: HTMLSpanElement; steps: HTMLDivElement; stepNodes: TacoStepNode[];
};
export type TacoHudRefs = {
  root: HTMLDivElement; labels: readonly [HTMLSpanElement, HTMLSpanElement, HTMLSpanElement];
  timerValue: HTMLSpanElement; ordersValue: HTMLSpanElement; scoreValue: HTMLSpanElement;
};
export type TacoOrderBannerRefs = {
  root: HTMLDivElement; avatar: HTMLSpanElement; avatarKey: string; text: HTMLSpanElement;
};

const TACO_CUSTOMER_CASTS: Readonly<Record<string, ExpressionCastId>> = {
  sue: "sue", jordan: "jordan", buster: "buster", "ranger fern": "fern",
  fern: "fern", dad: "dad", rosie: "rosie", "chef mateo": "taco-chef",
};
const TACO_LOW_TIME_SECONDS = 6;
let tacoPortraitsPreloaded = false;

/** Maps a Taco Truck customer name to its watercolor bust cast ID (or null if none). */
export function tacoCustomerCastId(customer: string | undefined): ExpressionCastId | null {
  return customer === undefined ? null : (TACO_CUSTOMER_CASTS[customer.trim().toLowerCase()] ??
    null);
}

/** Resolves the live Taco Truck portrait expression from current shift state. */
export function tacoCustomerExpression(
  view: Pick<TacoView, "phase" | "oopsTicks" | "timeLeft" | "stepIndex" | "currentOrder">,
): PortraitExpression {
  if (view.phase === "order-clear") return "happy";
  if (view.oopsTicks > 0) return "surprised";
  if (view.phase === "serving" && Math.ceil(view.timeLeft / 60) <= TACO_LOW_TIME_SECONDS)
    return "worried";
  const len = view.currentOrder?.recipe.length ?? 0;
  if (view.phase === "serving" && len > 0 && view.stepIndex >= len - 1) return "determined";
  return view.phase === "ready" || view.phase === "result" ? "happy" : "neutral";
}

function syncTacoMedallion(
  slot: HTMLSpanElement, prevKey: string, castId: ExpressionCastId | null,
  expression: PortraitExpression, sizePx: number, cssVar: string, className: string,
): string {
  if (castId === null) {
    slot.hidden = true;
    if (prevKey !== "") slot.replaceChildren();
    return "";
  }
  slot.hidden = false;
  setStyle(slot, cssVar, `${sizePx}px`);
  const key = `${castId}:${expression}`;
  if (prevKey !== key) {
    if (!tacoPortraitsPreloaded) {
      tacoPortraitsPreloaded = true;
      void preloadPortraitMedallions();
    }
    const med = createPortraitMedallion(castId, expression, { size: 28, className });
    setAttribute(med, "aria-hidden", "true");
    slot.replaceChildren(med);
  }
  return key;
}

export function createTacoFrameCache(art: TacoFrameLookup): TacoFrameLookup {
  const frames = new Map<string, AtlasImage | null>();
  return (name: string): AtlasImage | null => {
    const cached = frames.get(name);
    if (cached !== undefined && cached !== null) return cached;
    const loaded = art(name);
    if (loaded !== null) frames.set(name, loaded);
    return loaded;
  };
}

export function createTacoTicket(stage: HTMLElement): TacoTicketRefs {
  const root = element("div", "taco-ticket", stage);
  const head = element("div", "taco-ticket-head", root);
  const avatar = element("span", "taco-ticket-avatar", head);
  setAttribute(avatar, "aria-hidden", "true"); avatar.hidden = true;
  const steps = element("div", "taco-ticket-steps", root);
  setAttribute(steps, "role", "progressbar"); setAttribute(steps, "aria-valuemin", "0");
  setAttribute(steps, "aria-label", "Order topping progress");
  return { root, avatar, avatarKey: "", order: element("span", "taco-ticket-order", head),
    steps, stepNodes: [] };
}

export function renderTacoTicket(
  ticket: TacoTicketRefs, view: TacoView, layout: TacoLayout, frameArt: TacoFrameLookup,
): void {
  place(ticket.root, layout.ticket);
  const tPadX = Math.max(8, Math.round(layout.scale * 24));
  const tPadY = Math.max(5, Math.round(layout.scale * 16));
  const tGap = Math.max(4, Math.round(layout.scale * 12));
  setStyle(ticket.root, "padding", `${tPadY}px ${tPadX}px`);
  setStyle(ticket.root, "gap", `${tGap}px`);
  setStyle(ticket.root, "border-radius", `${Math.max(10, Math.round(layout.scale * 20))}px`);
  ticket.root.classList.toggle("is-oops", view.oopsTicks > 0);
  const orderNum = Math.min(view.orderIndex + 1, view.totalOrders);
  const customer = view.currentOrder?.customer ?? "Cloverhollow";
  const castId = view.phase === "ready" || view.phase === "result"
    ? "taco-chef" : tacoCustomerCastId(view.currentOrder?.customer);
  const avatarPx = Math.max(18, Math.round(layout.ticket.height * 0.25));
  ticket.avatarKey = syncTacoMedallion(ticket.avatar, ticket.avatarKey, castId,
    tacoCustomerExpression(view), avatarPx, "--taco-avatar-size", "taco-customer-medallion");
  setText(ticket.order, `ORDER ${orderNum}/${view.totalOrders} · ${customer.toUpperCase()}`);
  const orderFont = Math.max(9, Math.round(layout.ticket.height * 0.165));
  setStyle(ticket.order, "font-size", `${orderFont}px`);
  const recipe = view.currentOrder?.recipe ?? [];
  const stepGap = Math.max(4, Math.round(layout.scale * 16));
  setStyle(ticket.steps, "gap", `${stepGap}px`);
  const doneSteps = Math.min(recipe.length, view.stepIndex);
  setAttribute(ticket.steps, "aria-valuemax", String(Math.max(1, recipe.length)));
  setAttribute(ticket.steps, "aria-valuenow", String(doneSteps));
  setAttribute(ticket.steps, "aria-valuetext", `${doneSteps}/${recipe.length} toppings`);
  const maxSlot = Math.floor((layout.ticket.width - 2 * tPadX -
    Math.max(0, recipe.length - 1) * stepGap) / Math.max(1, recipe.length));
  const headPx = (castId === null ? orderFont : Math.max(orderFont, avatarPx)) + 6;
  const maxStepH = Math.max(22, layout.ticket.height - 2 * tPadY - headPx - tGap - 8);
  const stepCap = Math.min(maxSlot, maxStepH, Math.round(layout.ticket.height * 0.56));
  const stepSize = Math.max(22, stepCap);
  while (ticket.stepNodes.length < recipe.length) {
    const wrap = element("div", "taco-step", ticket.steps);
    const sprite = element("div", "taco-step-sprite", wrap);
    const check = element("span", "taco-step-check", wrap); setText(check, "✓");
    ticket.stepNodes.push({ wrap, sprite, check, frame: "" });
  }
  ticket.stepNodes.forEach((slot, index) => {
    const topping = recipe[index];
    if (topping === undefined) { slot.wrap.hidden = true; return; }
    slot.wrap.hidden = false;
    setStyle(slot.wrap, "width", `${stepSize}px`); setStyle(slot.wrap, "height", `${stepSize}px`);
    const done = view.phase === "order-clear" ||
      (view.phase === "result" && view.served > 0) || index < view.stepIndex;
    const active = view.phase === "serving" && index === view.stepIndex;
    slot.wrap.classList.toggle("is-done", done); slot.wrap.classList.toggle("is-active", active);
    slot.wrap.classList.toggle("is-oops", active && view.oopsTicks > 0);
    slot.wrap.dataset.topping = topping; slot.check.hidden = !done;
    setStyle(slot.check, "font-size", `${Math.max(8, Math.round(stepSize * 0.3))}px`);
    if (slot.frame !== topping) {
      const crop = frameArt(topping);
      if (crop !== null) { applyAtlasCrop(slot.sprite, crop); slot.frame = topping; }
    }
  });
}

export function createTacoHud(stage: HTMLElement): TacoHudRefs {
  const root = element("div", "taco-hud", stage);
  setAttribute(root, "role", "status"); setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true");
  const makeCell = (labelText: string, valueClass: string): [HTMLSpanElement, HTMLSpanElement] => {
    const cell = element("div", "taco-hud-cell", root);
    const label = element("span", "taco-hud-label", cell); setText(label, labelText);
    return [label, element("span", valueClass, cell)];
  };
  const [timerLabel, timerValue] = makeCell("TIME", "taco-hud-value is-timer");
  element("div", "taco-hud-divider", root);
  const [ordersLabel, ordersValue] = makeCell("ORDERS", "taco-hud-value");
  element("div", "taco-hud-divider", root);
  const [scoreLabel, scoreValue] = makeCell("SCORE", "taco-hud-value");
  return { root, labels: [timerLabel, ordersLabel, scoreLabel], timerValue, ordersValue,
    scoreValue };
}

export function renderTacoHud(hud: TacoHudRefs, view: TacoView, layout: TacoLayout): void {
  place(hud.root, layout.hud);
  setStyle(hud.root, "padding", `2px ${Math.max(10, Math.round(layout.scale * 30))}px`);
  const labelFont = `${Math.max(8, Math.round(layout.hud.height * 0.21))}px`;
  const valueFont = `${Math.max(11, Math.round(layout.hud.height * 0.36))}px`;
  for (const node of hud.labels) setStyle(node, "font-size", labelFont);
  for (const node of [hud.timerValue, hud.ordersValue, hud.scoreValue])
    setStyle(node, "font-size", valueFont);
  const seconds = Math.ceil(view.timeLeft / 60);
  setText(hud.timerValue, `${seconds}s`);
  hud.timerValue.classList.toggle("is-low", view.phase === "serving" && seconds <= 5);
  setText(hud.ordersValue, `${view.served}/${view.totalOrders}`);
  setText(hud.scoreValue, `★ ${view.score}`);
}

export function createTacoOrderBanner(stage: HTMLElement): TacoOrderBannerRefs {
  const root = element("div", "taco-order-banner", stage);
  const avatar = element("span", "taco-banner-avatar", root);
  setAttribute(avatar, "aria-hidden", "true"); avatar.hidden = true;
  return { root, avatar, avatarKey: "", text: element("span", "taco-order-banner-text", root) };
}

export function renderTacoOrderBanner(
  banner: TacoOrderBannerRefs, view: TacoView, layout: TacoLayout,
): void {
  const show = view.phase === "order-clear" || view.phase === "result";
  banner.root.hidden = !show;
  if (!show) return;
  place(banner.root, layout.orderBanner);
  const castId = view.phase === "order-clear"
    ? tacoCustomerCastId(view.currentOrder?.customer) : null;
  const avatarPx = Math.max(18, Math.round(layout.orderBanner.height * 0.66));
  banner.avatarKey = syncTacoMedallion(banner.avatar, banner.avatarKey, castId, "happy", avatarPx,
    "--taco-banner-avatar-size", "taco-banner-medallion");
  const spotless = view.served >= view.totalOrders && view.mistakes === 0;
  const label = view.phase === "order-clear" ? "ORDER UP! ★"
    : spotless ? "SPOTLESS SHIFT! ★"
      : view.served > 0 ? `${view.served}/${view.totalOrders} SERVED! ★` : "LUNCH BELL!";
  setText(banner.text, label);
  const px = Math.max(12, Math.round(layout.orderBanner.height * 0.48));
  setStyle(banner.text, "font-size", `${px}px`);
}

export function renderTacoAssembly(
  stage: HTMLElement, shell: HTMLDivElement, shellLoaded: boolean,
  layerNodes: TacoLayerNode[], layout: TacoLayout, frameArt: TacoFrameLookup,
): boolean {
  let loaded = shellLoaded;
  place(shell, layout.shell);
  if (!loaded) {
    const crop = frameArt("shell");
    if (crop !== null) { applyAtlasCrop(shell, crop); loaded = true; }
  }
  while (layerNodes.length < layout.layers.length)
    layerNodes.push({ node: element("div", "taco-layer", stage), frame: "" });
  layerNodes.forEach((entry, index) => {
    const spec = layout.layers[index];
    if (spec === undefined) { entry.node.hidden = true; return; }
    entry.node.hidden = false;
    place(entry.node, spec.box);
    setStyle(entry.node, "z-index", String(spec.zIndex));
    entry.node.dataset.frame = spec.frame;
    if (entry.frame !== spec.frame) {
      const crop = frameArt(spec.frame);
      if (crop !== null) { applyAtlasCrop(entry.node, crop); entry.frame = spec.frame; }
    }
  });
  return loaded;
}
