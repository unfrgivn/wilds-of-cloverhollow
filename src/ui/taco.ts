import "./taco.css";
import {
  classifyTacoPopup,
  createArcadePopupLayer,
  updateArcadeBestBadge,
  type ArcadeRecordBadge,
} from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import {
  element,
  measure,
  pixels,
  place,
  setAttribute,
  setStyle,
  setText,
  type Box,
} from "./dom";
import type { HudInputMode } from "./hud-hints";
import { createMinigameWeatherLayer } from "./minigame-weather";
import { bindPointerHold } from "./pointer-hold";
import { layoutTaco, type TacoLayout } from "./taco-layout";
import {
  createTacoFrameCache,
  createTacoHud,
  createTacoOrderBanner,
  createTacoTicket,
  renderTacoAssembly,
  renderTacoHud,
  renderTacoOrderBanner,
  renderTacoTicket,
  type TacoLayerNode,
} from "./taco-stage";
import {
  tacoToppings,
  type TacoCalibration,
  type TacoPhase,
  type TacoTopping,
  type TacoView,
} from "../core";

export type TacoInfo = {
  game: "taco";
  phase: TacoPhase;
  stage: Box;
  ticket: Box;
  hud: Box;
  shell: Box;
  bowls: { topping: TacoTopping; box: Box }[];
  orderBanner: Box | null;
  served: number;
  totalOrders: number;
  orderIndex: number;
  stepIndex: number;
  timeLeft: number;
  score: number;
  front: string;
};

// Chef Mateo's Taco Truck Kitchen close-up (spec 8.2): painted serving counter,
// hanging customer order ticket, shift timer & score pill, live taco assembly
// on the woven placemat, four direct-click/tap painted topping bowls, and the
// bottom counter caption bar.
export function createTaco(
  root: HTMLElement,
  art: (frame: string) => AtlasImage | null,
  calibration: TacoCalibration,
  image: string,
  onPickTopping: (topping: TacoTopping) => void = () => undefined,
  onConfirmHold: (held: boolean) => void = () => undefined,
  onCancel: () => void = () => undefined,
): {
  render: (
    view: TacoView | null,
    record?: ArcadeRecordBadge | null,
    inputMode?: HudInputMode,
  ) => void;
  info: () => TacoInfo | null;
} {
  const overlay = element("section", "taco-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Chef Mateo's Taco Truck Kitchen");
  overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);

  const stage = element("div", "taco-stage", overlay);
  stage.style.backgroundImage = `url("${image}")`;
  const weatherLayer = createMinigameWeatherLayer(stage, "taco");

  let lastView: TacoView | null = null;
  const pointerHold = bindPointerHold(
    stage,
    (held) => onConfirmHold(held),
    () => !overlay.hidden && (lastView?.phase === "ready" || lastView?.phase === "result"),
  );

  const ticket = createTacoTicket(stage);
  const hud = createTacoHud(stage);

  // Touch-aware leave pill during ready.
  const escape = element("button", "taco-escape", stage);
  escape.type = "button";
  escape.setAttribute("aria-label", "Leave taco truck");
  escape.title = "Leave taco truck (Esc / X)";
  const escapeText = element("span", "taco-escape-text", escape);
  escape.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (lastView?.phase === "ready") onCancel();
  });
  escape.addEventListener("click", (event) => {
    if (event.detail === 0 && lastView?.phase === "ready") onCancel();
  });
  escape.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && lastView?.phase === "ready") onCancel();
  });

  const orderBanner = createTacoOrderBanner(stage);
  const bestBadge = element("div", "arcade-best-badge taco-best-badge", stage);
  bestBadge.hidden = true;

  // Center live taco shell + stacked topping layers on the woven placemat.
  const shell = element("div", "taco-shell", stage);
  let shellLoaded = false;
  const layerNodes: TacoLayerNode[] = [];

  // Four direct-click / direct-tap painted topping bowls.
  type BowlNodes = {
    topping: TacoTopping; button: HTMLButtonElement; key: HTMLSpanElement;
    sprite: HTMLDivElement; label: HTMLSpanElement; loaded: boolean;
  };
  const bowlNodes: BowlNodes[] = tacoToppings.map((topping) => {
    const button = element("button", "taco-bowl", stage);
    button.type = "button";
    button.dataset.topping = topping;
    button.setAttribute("aria-label", `Add ${topping}`);
    const sprite = element("div", "taco-bowl-sprite", button);
    const foot = element("div", "taco-bowl-foot", button);
    const key = element("span", "taco-bowl-key", foot);
    key.setAttribute("aria-hidden", "true");
    const label = element("span", "taco-bowl-label", foot);
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (lastView?.phase === "serving") onPickTopping(topping);
    });
    button.addEventListener("click", (event) => {
      if (event.detail === 0 && lastView?.phase === "serving") onPickTopping(topping);
    });
    button.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && lastView?.phase === "serving") onPickTopping(topping);
    });
    return { topping, button, key, sprite, label, loaded: false };
  });

  // Bottom counter caption bar.
  const front = element("div", "taco-front", stage);
  const frontPill = element("div", "taco-front-pill", front);
  const frontText = element("span", "taco-front-text", frontPill);
  frontText.setAttribute("aria-live", "polite");
  frontText.setAttribute("aria-atomic", "true");

  const frameArt = createTacoFrameCache(art);

  let lastKey = "";
  let lastFrontKey = "";
  let lastLayout: TacoLayout | null = null;
  let lastRecord: ArcadeRecordBadge | null = null;
  let lastInputMode: HudInputMode = "keyboard";
  let prevPhase: string | null = null;
  let prevScore: number | null = null;

  const draw = (
    view: TacoView,
    layout: TacoLayout,
    record: ArcadeRecordBadge | null,
    inputMode: HudInputMode,
  ): void => {
    place(stage, { x: 0, y: 0, width: layout.width, height: layout.height });
    setStyle(stage, "border-radius", `${layout.radius}px`);
    stage.dataset.scale = String(layout.scale);
    stage.dataset.phase = view.phase;

    renderTacoTicket(ticket, view, layout, frameArt);
    renderTacoHud(hud, view, layout);

    // Touch- and gamepad-aware leave pill during ready.
    escape.hidden = !view.canCancel;
    place(escape, layout.escape);
    const touchOn = document.documentElement.dataset.touch === "on";
    setText(
      escapeText,
      touchOn ? "× · Leave" : adaptHintForInputMode("Esc · Leave", inputMode),
    );
    setStyle(escapeText, "font-size", `${Math.max(9, Math.round(layout.escape.height * 0.42))}px`);

    renderTacoOrderBanner(orderBanner, view, layout);
    shellLoaded = renderTacoAssembly(stage, shell, shellLoaded, layerNodes, layout, frameArt);

    const hideBowls = view.phase === "result";
    bowlNodes.forEach((nodes) => {
      const spec = layout.bowls.find((item) => item.topping === nodes.topping);
      if (spec === undefined || hideBowls) { nodes.button.hidden = true; return; }
      nodes.button.hidden = false;
      nodes.button.disabled = view.phase !== "serving";
      place(nodes.button, spec.box);
      const bPadX = Math.max(4, Math.round(layout.scale * 14));
      const bPadY = Math.max(4, Math.round(layout.scale * 10));
      setStyle(nodes.button, "padding", `${bPadY}px ${bPadX}px`);
      setStyle(nodes.button, "border-radius", `${Math.max(12, Math.round(layout.scale * 28))}px`);
      setText(nodes.key, spec.arrow);
      setStyle(nodes.key, "font-size", `${Math.max(9, Math.round(spec.box.height * 0.17))}px`);
      setText(nodes.label, spec.label);
      setStyle(nodes.label, "font-size", `${Math.max(9, Math.round(spec.box.height * 0.185))}px`);
      setAttribute(nodes.button, "title", `Add ${spec.label} (${spec.arrow})`);
      if (!nodes.loaded) {
        const crop = frameArt(nodes.topping);
        if (crop !== null) { applyAtlasCrop(nodes.sprite, crop); nodes.loaded = true; }
      }
    });

    // Bottom counter caption bar (hidden during result when dialogue takes over).
    const frontHint = touchOn && view.phase === "serving" && view.oopsTicks === 0
      ? "Tap the matching topping bowl to build each taco!"
      : adaptHintForInputMode(view.hint, inputMode);
    front.hidden = view.phase === "result" || frontHint === "";
    place(front, layout.front);
    setText(frontText, frontHint);
    const frontKey = `${frontHint}|${layout.front.width}|${layout.front.height}`;
    if (!front.hidden && frontKey !== lastFrontKey) {
      lastFrontKey = frontKey;
      const tall = Math.max(10, Math.floor(layout.front.height * 0.4));
      setStyle(frontText, "font-size", `${tall}px`);
      const maxWidth = Math.max(1, front.clientWidth * 0.84 - 36);
      const room = maxWidth / Math.max(1, frontText.scrollWidth);
      if (room < 1) setStyle(frontText, "font-size", `${Math.max(9, Math.floor(tall * room))}px`);
    }

    // Personal Best result badge centered cleanly on the taco truck awning header.
    setStyle(bestBadge, "left", `${Math.round(layout.width / 2)}px`);
    setStyle(bestBadge, "top", `${Math.round(layout.ticket.y * 0.5)}px`);
    setStyle(bestBadge, "font-size", `${Math.max(10, Math.round(layout.scale * 28))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
  };

  document.fonts.addEventListener("loadingdone", () => {
    lastFrontKey = "";
    if (lastView !== null && lastLayout !== null) {
      draw(lastView, lastLayout, lastRecord, lastInputMode);
    }
  });

  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      weatherLayer.sync("hills", view?.phaseTicks ?? 0, view !== null);
      lastView = view;
      lastRecord = record;
      lastInputMode = inputMode;
      if (view === null) {
        pointerHold.release();
        lastKey = "";
        prevPhase = null;
        prevScore = null;
        popups.clear();
        bestBadge.hidden = true;
        return;
      }
      const spotless = view.served >= view.totalOrders && view.mistakes === 0;
      const popupSpec = classifyTacoPopup(prevScore, prevPhase, view.score, view.phase, spotless);
      prevScore = view.score;
      prevPhase = view.phase;
      if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) - pixels(style.paddingBottom);
      const touch = document.documentElement.dataset.touch === "on" ? "1" : "0";
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${touch} ${inputMode} ${recordKey} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const scale = Math.max(
        0.01,
        Math.min(width / calibration.size.w, height / calibration.size.h),
      );
      lastLayout = layoutTaco(view, calibration, scale, inputMode);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => {
      if (lastView === null || lastLayout === null) return null;
      return {
        game: "taco",
        phase: lastView.phase,
        stage: measure(stage),
        ticket: measure(ticket.root),
        hud: measure(hud.root),
        shell: measure(shell),
        bowls: bowlNodes
          .filter((item) => !item.button.hidden)
          .map((item) => ({ topping: item.topping, box: measure(item.button) })),
        orderBanner: orderBanner.root.hidden ? null : measure(orderBanner.root),
        served: lastView.served,
        totalOrders: lastView.totalOrders,
        orderIndex: lastView.orderIndex,
        stepIndex: lastView.stepIndex,
        timeLeft: lastView.timeLeft,
        score: lastView.score,
        front: front.hidden ? "" : frontText.textContent ?? "",
      };
    },
  };
}
