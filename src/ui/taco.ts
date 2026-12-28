import "./taco.css";
import { classifyTacoPopup, createArcadePopupLayer, updateArcadeBestBadge,
  type ArcadeRecordBadge } from "./arcade-popups";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import { element, measure, measureContentBox, place, setStyle, setText, type Box } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { createMinigameWeatherLayer } from "./minigame-weather";
import { bindPointerHold } from "./pointer-hold";
import { layoutTaco, type TacoLayout } from "./taco-layout";
import { bindTacoTap, createTacoAssembly, createTacoBelt, createTacoHud, createTacoTickets,
  renderTacoAssembly, renderTacoBelt, renderTacoHud, renderTacoTicket, type TacoFrameLookup,
  type TacoTaps } from "./taco-stage";
import { tacoSpotless, type TacoCalibration, type TacoPhase, type TacoView } from "../core";

export type { TacoTaps };
export type TacoInfo = {
  game: "taco"; phase: TacoPhase; stage: Box; hud: Box; shell: Box; belt: Box;
  tickets: { slot: number; box: Box; selected: boolean }[];
  items: { id: number; kind: string; box: Box }[];
  banner: Box | null; served: number; totalOrders: number; selected: number; score: number;
  front: string;
};

// Chef Mateo's Taco Truck Kitchen close-up (spec 8.2): the order tickets on the
// shutter rail, the conveyor across the window, the picked ticket's taco on the
// placemat, and the counter's hint bar.
export function createTaco(
  root: HTMLElement, art: TacoFrameLookup, calibration: TacoCalibration, image: string,
  taps: TacoTaps = { grab: () => undefined, select: () => undefined },
  onConfirmHold: (held: boolean) => void = () => undefined, onCancel: () => void = () => undefined,
): {
  render: (
    view: TacoView | null, record?: ArcadeRecordBadge | null, inputMode?: HudInputMode,
  ) => void;
  info: () => TacoInfo | null;
} {
  const overlay = element("section", "taco-overlay", root);
  overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Chef Mateo's Taco Truck Kitchen"); overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);
  const stage = element("div", "taco-stage", overlay);
  setStyle(stage, "background-image", `url("${image}")`);
  const weatherLayer = createMinigameWeatherLayer(stage, "taco");
  let lastView: TacoView | null = null;
  const pointerHold = bindPointerHold(stage, (held) => onConfirmHold(held),
    () => !overlay.hidden && (lastView?.phase === "ready" || lastView?.phase === "result"));
  const hud = createTacoHud(stage);
  const tickets = createTacoTickets(stage, taps.select);
  const belt = createTacoBelt(stage);
  const assembly = createTacoAssembly(stage);
  const escape = element("button", "taco-escape", stage);
  bindTacoTap(escape, () => { if (lastView?.phase === "ready") onCancel(); });
  escape.setAttribute("aria-label", "Leave taco truck");
  escape.title = "Leave taco truck (Esc / X)";
  const escapeText = element("span", "taco-escape-text", escape);
  const banner = element("div", "taco-banner", stage);
  const bestBadge = element("div", "arcade-best-badge taco-best-badge", stage);
  bestBadge.hidden = true;
  const front = element("div", "taco-front", stage);
  const frontText = element("span", "taco-front-text", element("div", "taco-front-pill", front));
  frontText.setAttribute("aria-live", "polite");
  frontText.setAttribute("aria-atomic", "true");

  let layout: TacoLayout | null = null, layoutKey = "", frontKey = "",
    prevPhase: string | null = null, prevScore: number | null = null;
  // Measuring forces layout, so it's done only when the screen or phase changes.
  const fit = (phase: TacoPhase, inputMode: HudInputMode): TacoLayout => {
    const touch = document.documentElement.dataset.touch ?? "";
    const key = `${window.innerWidth}x${window.innerHeight} ${touch} ${inputMode} ${phase}`;
    if (key === layoutKey && layout !== null) return layout;
    const { width, height } = measureContentBox(overlay);
    layoutKey = key;
    frontKey = "";
    const scale = Math.max(0.01,
      Math.min(width / calibration.size.w, height / calibration.size.h));
    layout = layoutTaco(phase, calibration, scale);
    place(stage, { x: 0, y: 0, width: layout.width, height: layout.height });
    setStyle(stage, "border-radius", `${layout.radius}px`);
    stage.dataset.scale = String(scale);
    place(escape, layout.escape);
    setStyle(escapeText, "font-size", `${Math.max(11, Math.round(layout.scale * 40))}px`);
    setText(escapeText,
      touch === "on" ? "× · Leave" : adaptHintForInputMode("Esc · Leave", inputMode));
    place(front, layout.front);
    place(banner, layout.banner);
    setStyle(banner, "font-size", `${Math.max(12, Math.round(layout.banner.height * 0.45))}px`);
    setStyle(bestBadge, "left", `${Math.round(layout.width / 2)}px`);
    setStyle(bestBadge, "top", `${Math.round(layout.scale * 220)}px`);
    setStyle(bestBadge, "font-size", `${Math.max(10, Math.round(layout.scale * 32))}px`);
    return layout;
  };
  document.fonts.addEventListener("loadingdone", () => { frontKey = ""; });

  const draw = (
    view: TacoView, record: ArcadeRecordBadge | null, inputMode: HudInputMode,
  ): void => {
    const at = fit(view.phase, inputMode);
    stage.dataset.phase = view.phase;
    renderTacoHud(hud, view, at);
    tickets.forEach((node, index) => renderTacoTicket(node, view, index, at, art));
    renderTacoBelt(belt, view, at, art, taps.grab);
    renderTacoAssembly(assembly, view, at, art);
    escape.hidden = !view.canCancel;
    banner.hidden = view.phase !== "result";
    if (!banner.hidden) {
      const closed = view.lostLimit !== null && view.lost >= view.lostLimit;
      setText(banner, tacoSpotless(view, view.totalOrders) ? "SPOTLESS SHIFT! ★"
        : closed ? "KITCHEN CLOSED"
          : view.served > 0 ? `${view.served}/${view.totalOrders} SERVED! ★` : "LUNCH BELL!");
    }
    const hint = document.documentElement.dataset.touch === "on"
      ? view.touchHint : adaptHintForInputMode(view.hint, inputMode);
    front.hidden = hint === "";
    setText(frontText, hint);
    const nextFront = `${hint}|${at.front.width}`;
    if (!front.hidden && nextFront !== frontKey) {
      frontKey = nextFront;
      const tall = Math.max(10, Math.floor(at.front.height * 0.46));
      setStyle(frontText, "font-size", `${tall}px`);
      const room = Math.max(1, front.clientWidth * 0.96 - 28) / Math.max(1, frontText.scrollWidth);
      if (room < 1) setStyle(frontText, "font-size", `${Math.max(9, Math.floor(tall * room))}px`);
    }
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
  };

  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      weatherLayer.sync("hills", view?.phaseTicks ?? 0, view !== null);
      lastView = view;
      if (view === null) {
        pointerHold.release(); layoutKey = ""; prevPhase = null; prevScore = null;
        popups.clear(); bestBadge.hidden = true;
        return;
      }
      const popup = classifyTacoPopup(prevScore, prevPhase, view.score, view.phase,
        tacoSpotless(view, view.totalOrders));
      prevScore = view.score; prevPhase = view.phase;
      if (popup !== null) popups.spawn(popup);
      draw(view, record, inputMode);
    },
    info: () => {
      if (lastView === null) return null;
      return {
        game: "taco", phase: lastView.phase, stage: measure(stage), hud: measure(hud.root),
        shell: measure(assembly.shell), belt: measure(belt.root),
        tickets: tickets.flatMap((node, slot) => node.root.hidden ? [] : [{
          slot, box: measure(node.root), selected: node.root.classList.contains("is-selected"),
        }]),
        items: [...belt.items].map(([id, entry]) => ({
          id, kind: entry.node.dataset.kind ?? "", box: measure(entry.node),
        })),
        banner: banner.hidden ? null : measure(banner),
        served: lastView.served, totalOrders: lastView.totalOrders, selected: lastView.selected,
        score: lastView.score, front: front.hidden ? "" : frontText.textContent ?? "",
      };
    },
  };
}
