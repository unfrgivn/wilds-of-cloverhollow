import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, place, setStyle, setText } from "./dom";
import type { TacoLayout } from "./taco-layout";
import type { TacoView } from "../core";

export type TacoFrameLookup = (name: string) => AtlasImage | null;
export type TacoStepNode = {
  wrap: HTMLDivElement; sprite: HTMLDivElement; check: HTMLSpanElement; frame: string;
};
export type TacoLayerNode = { node: HTMLDivElement; frame: string };
export type TacoTicketRefs = {
  root: HTMLDivElement; order: HTMLSpanElement; steps: HTMLDivElement; stepNodes: TacoStepNode[];
};
export type TacoHudRefs = {
  root: HTMLDivElement; labels: readonly [HTMLSpanElement, HTMLSpanElement, HTMLSpanElement];
  timerValue: HTMLSpanElement; ordersValue: HTMLSpanElement; scoreValue: HTMLSpanElement;
};
export type TacoOrderBannerRefs = { root: HTMLDivElement; text: HTMLSpanElement };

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
  const order = element("span", "taco-ticket-order", head);
  const steps = element("div", "taco-ticket-steps", root);
  return { root, order, steps, stepNodes: [] };
}

export function renderTacoTicket(
  ticket: TacoTicketRefs, view: TacoView, layout: TacoLayout, frameArt: TacoFrameLookup,
): void {
  place(ticket.root, layout.ticket);
  const tPadX = Math.max(8, Math.round(layout.scale * 24));
  const tPadY = Math.max(5, Math.round(layout.scale * 16));
  setStyle(ticket.root, "padding", `${tPadY}px ${tPadX}px`);
  setStyle(ticket.root, "gap", `${Math.max(4, Math.round(layout.scale * 12))}px`);
  setStyle(ticket.root, "border-radius", `${Math.max(10, Math.round(layout.scale * 20))}px`);
  ticket.root.classList.toggle("is-oops", view.oopsTicks > 0);
  const orderNum = Math.min(view.orderIndex + 1, view.totalOrders);
  const customer = view.currentOrder?.customer ?? "Cloverhollow";
  setText(ticket.order, `ORDER ${orderNum}/${view.totalOrders} · ${customer.toUpperCase()}`);
  setStyle(ticket.order, "font-size", `${Math.max(9, Math.round(layout.ticket.height * 0.165))}px`);

  const recipe = view.currentOrder?.recipe ?? [];
  const stepGap = Math.max(4, Math.round(layout.scale * 16));
  setStyle(ticket.steps, "gap", `${stepGap}px`);
  const maxSlot = Math.floor(
    (layout.ticket.width - 2 * tPadX - Math.max(0, recipe.length - 1) * stepGap) /
      Math.max(1, recipe.length),
  );
  const stepSize = Math.max(22, Math.min(maxSlot, Math.round(layout.ticket.height * 0.56)));
  while (ticket.stepNodes.length < recipe.length) {
    const wrap = element("div", "taco-step", ticket.steps);
    const sprite = element("div", "taco-step-sprite", wrap);
    const check = element("span", "taco-step-check", wrap);
    setText(check, "✓");
    ticket.stepNodes.push({ wrap, sprite, check, frame: "" });
  }
  ticket.stepNodes.forEach((slot, index) => {
    const topping = recipe[index];
    if (topping === undefined) { slot.wrap.hidden = true; return; }
    slot.wrap.hidden = false;
    setStyle(slot.wrap, "width", `${stepSize}px`);
    setStyle(slot.wrap, "height", `${stepSize}px`);
    const done = view.phase === "order-clear" ||
      (view.phase === "result" && view.served > 0) || index < view.stepIndex;
    const active = view.phase === "serving" && index === view.stepIndex;
    slot.wrap.classList.toggle("is-done", done);
    slot.wrap.classList.toggle("is-active", active);
    slot.wrap.classList.toggle("is-oops", active && view.oopsTicks > 0);
    slot.wrap.dataset.topping = topping;
    slot.check.hidden = !done;
    setStyle(slot.check, "font-size", `${Math.max(8, Math.round(stepSize * 0.3))}px`);
    if (slot.frame !== topping) {
      const crop = frameArt(topping);
      if (crop !== null) { applyAtlasCrop(slot.sprite, crop); slot.frame = topping; }
    }
  });
}

export function createTacoHud(stage: HTMLElement): TacoHudRefs {
  const root = element("div", "taco-hud", stage);
  const makeCell = (labelText: string, valueClass: string): [HTMLSpanElement, HTMLSpanElement] => {
    const cell = element("div", "taco-hud-cell", root);
    const label = element("span", "taco-hud-label", cell);
    setText(label, labelText);
    return [label, element("span", valueClass, cell)];
  };
  const [timerLabel, timerValue] = makeCell("TIME", "taco-hud-value is-timer");
  element("div", "taco-hud-divider", root);
  const [ordersLabel, ordersValue] = makeCell("ORDERS", "taco-hud-value");
  element("div", "taco-hud-divider", root);
  const [scoreLabel, scoreValue] = makeCell("SCORE", "taco-hud-value");
  return {
    root, labels: [timerLabel, ordersLabel, scoreLabel], timerValue, ordersValue, scoreValue,
  };
}

export function renderTacoHud(hud: TacoHudRefs, view: TacoView, layout: TacoLayout): void {
  place(hud.root, layout.hud);
  setStyle(hud.root, "padding", `2px ${Math.max(10, Math.round(layout.scale * 30))}px`);
  const labelFont = Math.max(8, Math.round(layout.hud.height * 0.21));
  const valueFont = Math.max(11, Math.round(layout.hud.height * 0.36));
  for (const node of hud.labels) setStyle(node, "font-size", `${labelFont}px`);
  for (const node of [hud.timerValue, hud.ordersValue, hud.scoreValue]) {
    setStyle(node, "font-size", `${valueFont}px`);
  }
  const seconds = Math.ceil(view.timeLeft / 60);
  setText(hud.timerValue, `${seconds}s`);
  hud.timerValue.classList.toggle("is-low", view.phase === "serving" && seconds <= 5);
  setText(hud.ordersValue, `${view.served}/${view.totalOrders}`);
  setText(hud.scoreValue, `★ ${view.score}`);
}

export function createTacoOrderBanner(stage: HTMLElement): TacoOrderBannerRefs {
  const root = element("div", "taco-order-banner", stage);
  return { root, text: element("span", "taco-order-banner-text", root) };
}

export function renderTacoOrderBanner(
  banner: TacoOrderBannerRefs, view: TacoView, layout: TacoLayout,
): void {
  const show = view.phase === "order-clear" || view.phase === "result";
  banner.root.hidden = !show;
  if (!show) return;
  place(banner.root, layout.orderBanner);
  const spotless = view.served >= view.totalOrders && view.mistakes === 0;
  const label = view.phase === "order-clear"
    ? "ORDER UP! ★"
    : spotless
      ? "SPOTLESS SHIFT! ★"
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
  while (layerNodes.length < layout.layers.length) {
    layerNodes.push({ node: element("div", "taco-layer", stage), frame: "" });
  }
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
