import "./cook.css";
import {
  classifyCookPopup, createArcadePopupLayer, updateArcadeBestBadge, type ArcadeRecordBadge,
} from "./arcade-popups";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import {
  element, measure, pixels, place, setAttribute, setStyle, setText, type Box,
} from "./dom";
import { cookFront, layoutCook, type CookLayout } from "./cook-layout";
import type { HudInputMode } from "./hud-hints";
import { bindPointerHold } from "./pointer-hold";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type { CookCalibration, CookView } from "../core";

export type CookFaeExpressionView = Pick<
  CookView, "phase" | "cooking" | "zone" | "smoke" | "darkness"
> & Partial<Pick<CookView, "display" | "boxTime" | "goldenWindow">>;

function parseCookSeconds(text: string): number | null {
  const [m, s, extra] = text.split(":");
  if (extra !== undefined || m === undefined || s === undefined) return null;
  const mins = Number(m), secs = Number(s);
  return Number.isFinite(mins) && Number.isFinite(secs) ? mins * 60 + secs : null;
}

function isCookingInGolden(view: CookFaeExpressionView): boolean {
  if (!view.cooking || view.goldenWindow === undefined) return false;
  if (view.display === undefined || view.boxTime === undefined) return false;
  const sec = parseCookSeconds(view.display), boxSec = parseCookSeconds(view.boxTime);
  const mid = (view.goldenWindow.start + view.goldenWindow.end) / 2;
  if (sec === null || boxSec === null || boxSec <= 0 || mid <= 0) return false;
  const ratio = (sec * mid) / boxSec;
  return ratio >= view.goldenWindow.start - 1e-9 && ratio <= view.goldenWindow.end + 1e-9;
}

/** Resolves Fae's live taste-tester medallion expression for the clubhouse microwave. */
export function cookFaeExpression(view: CookFaeExpressionView): PortraitExpression {
  if (view.smoke || view.darkness >= 0.45) return view.phase === "result" ? "surprised" : "worried";
  if (view.zone === "golden" || isCookingInGolden(view)) return "happy";
  if (view.cooking) return "determined";
  return view.phase === "result" ? "surprised" : "neutral";
}

// The close-up as drawn (spec 11, renderInfo().arcade), in CSS px.
export type CookInfo = {
  game: "cook"; phase: string; machine: Box; glass: Box; food: Box;
  display: string; front: string; frost: number; darkness: number;
  light: boolean; wisps: number; smoke: boolean;
};

// The clubhouse microwave's close-up (spec 8.2): the painted microwave on the
// fridge, Mom's dish on its turntable behind the glass, and the timer, the
// button, and the hint drawn over it by `layoutCook` from the painting's
// calibration. How the food looks comes from the view alone.
export function createCook(
  root: HTMLElement,
  art: (frame: string) => AtlasImage | null,
  calibration: CookCalibration,
  image: string,
  onConfirmHold: (held: boolean) => void = () => undefined,
): {
  render: (
    view: CookView | null,
    record?: ArcadeRecordBadge | null,
    inputMode?: HudInputMode,
  ) => void;
  info: () => CookInfo | null;
} {
  const overlay = element("section", "cook-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "The clubhouse microwave");
  overlay.hidden = true;
  const pointerHold = bindPointerHold(
    overlay,
    (held) => onConfirmHold(held),
    () => !overlay.hidden,
  );
  const popups = createArcadePopupLayer(overlay);
  const machine = element("div", "cook-machine", overlay);
  machine.style.backgroundImage = `url("${image}")`;
  const glass = element("div", "cook-glass", machine);
  const food = element("div", "cook-food", glass);
  const frost = element("div", "cook-frost", glass);
  const light = element("div", "cook-light", glass);
  const wisps: HTMLDivElement[] = [];
  element("div", "cook-sheen", glass);
  const display = element("div", "cook-display", machine);
  setAttribute(display, "role", "status");
  const button = element("div", "cook-button", machine);
  button.title = "Hold Confirm or Space to heat dish";
  const bestBadge = element("div", "arcade-best-badge cook-best-badge", machine);
  bestBadge.hidden = true;
  const front = element("div", "cook-front", machine);
  const faeAvatar = element("span", "cook-fae-avatar", front);
  setAttribute(faeAvatar, "aria-hidden", "true");
  const frontText = element("span", "cook-front-text", front);
  frontText.setAttribute("aria-live", "polite");
  frontText.setAttribute("aria-atomic", "true");
  let lastKey = "";
  let lastFrontKey = "";
  let lastFaeExpr: PortraitExpression | null = null;
  let faePreloaded = false;
  let lastView: CookView | null = null;
  let lastLayout: CookLayout | null = null;
  let lastRecord: ArcadeRecordBadge | null = null;
  let lastInputMode: HudInputMode = "keyboard";
  let prevPhase: string | null = null;
  let lastDish = "";

  const draw = (
    view: CookView,
    layout: CookLayout,
    record: ArcadeRecordBadge | null,
    inputMode: HudInputMode,
  ): void => {
    place(machine, { x: 0, y: 0, width: layout.width, height: layout.height });
    machine.dataset.scale = String(layout.scale);
    machine.dataset.phase = view.phase;
    place(glass, layout.glass);
    setStyle(glass, "border-radius", `${layout.glass.radius}px`);
    if (view.dish !== lastDish) {
      const dish = art(view.dish);
      if (dish !== null) {
        applyAtlasCrop(food, dish);
        applyAtlasCrop(frost, dish);
      }
      lastDish = view.dish;
    }
    place(food, layout.food);
    place(frost, layout.food);
    // Gentle deterministic turntable oval sway while the microwave runs.
    const sway = view.cooking ? Math.sin(view.cooked * 0.14) * 5 : 0;
    const stretch = view.cooking ? 1 + Math.cos(view.cooked * 0.28) * 0.025 : 1;
    const turnTransform = view.cooking
      ? `translateX(${sway.toFixed(2)}px) scaleX(${stretch.toFixed(4)})`
      : "";
    setStyle(food, "transform", turnTransform);
    setStyle(frost, "transform", turnTransform);
    // Darker and browner as it overcooks: a deep brown at burnt.
    const dark = view.darkness;
    setStyle(food, "filter", dark === 0 ? "none"
      : `brightness(${(1 - 0.62 * dark).toFixed(3)}) sepia(${(0.35 * dark).toFixed(3)})`);
    setStyle(frost, "opacity", (view.frost * 0.7).toFixed(3));
    light.classList.toggle("is-on", view.cooking);
    while (wisps.length < layout.wisps.length) wisps.push(element("div", "cook-wisp", glass));
    wisps.forEach((wisp, index) => {
      const puff = layout.wisps[index];
      wisp.hidden = puff === undefined;
      if (puff === undefined) return;
      place(wisp, { x: puff.x, y: puff.y, width: puff.size, height: puff.size });
      setStyle(wisp, "opacity", String(puff.opacity));
      wisp.classList.toggle("is-smoke", view.smoke);
    });
    place(display, layout.display);
    setStyle(display, "font-size", `${Math.max(10, Math.round(layout.display.height * 0.62))}px`);
    setText(display, view.display);
    setAttribute(display, "aria-label", `Microwave timer: ${view.display}`);
    const size = layout.button.radius * 2;
    place(button, { x: layout.button.x - layout.button.radius,
      y: layout.button.y - layout.button.radius, width: size, height: size });
    button.classList.toggle("is-held", view.cooking);
    // The hint + Fae taste-tester medallion sized cleanly to the fridge's front.
    place(front, layout.front);
    front.hidden = view.phase === "result";
    const avatarPx = Math.max(18, Math.round(layout.front.height * 0.54));
    setStyle(faeAvatar, "--cook-avatar-size", `${avatarPx}px`);
    const faeExpr = cookFaeExpression(view);
    if (faeExpr !== lastFaeExpr) {
      lastFaeExpr = faeExpr;
      if (!faePreloaded) { faePreloaded = true; void preloadPortraitMedallions(); }
      const medallion = createPortraitMedallion("fae", faeExpr, {
        size: avatarPx,
        className: "cook-fae-medallion",
      });
      setAttribute(medallion, "aria-hidden", "true");
      faeAvatar.replaceChildren(medallion);
    }
    const text = adaptHintForInputMode(cookFront(view), inputMode);
    setText(frontText, text);
    const frontKey = `${text}|${layout.front.width}|${layout.front.height}|${avatarPx}`;
    if (!front.hidden && frontKey !== lastFrontKey) {
      lastFrontKey = frontKey;
      const tall = Math.max(10, Math.floor(layout.front.height * 0.42));
      setStyle(frontText, "font-size", `${tall}px`);
      const avail = Math.max(1, front.clientWidth * 0.94 - avatarPx - 12);
      const room = avail / Math.max(1, frontText.scrollWidth);
      if (room < 1) setStyle(frontText, "font-size", `${Math.max(9, Math.floor(tall * room))}px`);
    }
    setStyle(bestBadge, "left", `${Math.round(layout.glass.x + layout.glass.width / 2)}px`);
    setStyle(bestBadge, "top", `${Math.max(6, Math.round(layout.glass.y * 0.5))}px`);
    setStyle(bestBadge, "font-size", `${Math.max(10, Math.round(layout.scale * 26))}px`);
    updateArcadeBestBadge(bestBadge, view.phase === "result", record);
  };
  // The front was measured in whatever font was usable, and Nunito swaps in
  // when it loads (spec 7.1): what's shown is drawn again then.
  document.fonts.addEventListener("loadingdone", () => {
    lastFrontKey = "";
    if (lastView !== null && lastLayout !== null) {
      draw(lastView, lastLayout, lastRecord, lastInputMode);
    }
  });

  return {
    render: (view, record = null, inputMode = "keyboard") => {
      overlay.hidden = view === null;
      lastView = view;
      lastRecord = record;
      lastInputMode = inputMode;
      if (view === null) {
        pointerHold.release();
        lastKey = "";
        prevPhase = null;
        popups.clear();
        bestBadge.hidden = true;
        return;
      }
      const popupSpec = classifyCookPopup(prevPhase, view.phase, view.zone);
      prevPhase = view.phase;
      if (popupSpec !== null) popups.spawn(popupSpec);
      const style = getComputedStyle(overlay);
      const width = overlay.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight);
      const height = overlay.clientHeight - pixels(style.paddingTop) -
        pixels(style.paddingBottom);
      const recordKey = record === null ? "" : `${record.best}:${record.isNewBest ? 1 : 0}`;
      const key = `${width}x${height} ${recordKey} ${inputMode} ${JSON.stringify(view)}`;
      if (key === lastKey) return;
      lastKey = key;
      const scale = Math.max(0.01,
        Math.min(width / calibration.size.w, height / calibration.size.h));
      lastLayout = layoutCook(view, calibration, scale);
      draw(view, lastLayout, record, inputMode);
    },
    info: () => {
      if (lastView === null || lastLayout === null) return null;
      return {
        game: "cook",
        phase: lastView.phase,
        machine: measure(machine),
        glass: measure(glass),
        food: measure(food),
        display: display.textContent ?? "",
        front: front.hidden ? "" : frontText.textContent ?? "",
        frost: Number.parseFloat(frost.style.opacity || "0"),
        darkness: lastView.darkness,
        light: light.classList.contains("is-on"),
        wisps: lastLayout.wisps.length,
        smoke: lastView.smoke,
      };
    },
  };
}
