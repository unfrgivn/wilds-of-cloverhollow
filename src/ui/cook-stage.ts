import { createArcadePopupLayer, type ArcadePopupLayer } from "./arcade-popups";
import type { CookLayout } from "./cook-layout";
import { element, getStyle, measure, place, setAttribute, setStyle, type Box } from "./dom";
import type { PortraitExpression } from "./portraits";
import type { CookView } from "../core";

export type CookFaeExpressionView = Pick<
  CookView, "phase" | "cooking" | "zone" | "smoke" | "darkness"
> & Partial<Pick<CookView, "display" | "boxTime" | "goldenWindow">>;

export function parseCookSeconds(text: string): number | null {
  const [m, s, extra] = text.split(":");
  if (extra !== undefined || m === undefined || s === undefined) return null;
  const mins = Number(m), secs = Number(s);
  return Number.isFinite(mins) && Number.isFinite(secs) ? mins * 60 + secs : null;
}

export function isCookingInGolden(view: CookFaeExpressionView): boolean {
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
  if (view.smoke || view.darkness >= 0.45) {
    return view.phase === "result" ? "surprised" : "worried";
  }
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

export type CookStage = {
  overlay: HTMLElement; popups: ArcadePopupLayer;
  machine: HTMLDivElement; glass: HTMLDivElement; food: HTMLDivElement;
  frost: HTMLDivElement; light: HTMLDivElement; wisps: HTMLDivElement[];
  display: HTMLDivElement; button: HTMLDivElement; bestBadge: HTMLDivElement;
  front: HTMLDivElement; faeAvatar: HTMLSpanElement; frontText: HTMLSpanElement;
};

/** Mounts the clubhouse microwave dialog, cabinet, glass turntable, LED timer, button, and tray. */
export function buildCookStage(root: HTMLElement, image: string): CookStage {
  const overlay = element("section", "cook-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "The clubhouse microwave");
  overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);
  const machine = element("div", "cook-machine", overlay);
  setStyle(machine, "background-image", `url("${image}")`);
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
  return {
    overlay, popups, machine, glass, food, frost, light, wisps,
    display, button, bestBadge, front, faeAvatar, frontText,
  };
}

/** Syncs rising steam/smoke wisp nodes inside the microwave glass to the current layout. */
export function syncCookWisps(stage: CookStage, layout: CookLayout, smoke: boolean): void {
  while (stage.wisps.length < layout.wisps.length) {
    stage.wisps.push(element("div", "cook-wisp", stage.glass));
  }
  stage.wisps.forEach((wisp, index) => {
    const puff = layout.wisps[index];
    wisp.hidden = puff === undefined;
    if (puff === undefined) return;
    place(wisp, { x: puff.x, y: puff.y, width: puff.size, height: puff.size });
    setStyle(wisp, "opacity", String(puff.opacity));
    wisp.classList.toggle("is-smoke", smoke);
  });
}

/** Measures the rendered microwave stage geometry and live state for `renderInfo().arcade`. */
export function measureCookInfo(
  stage: CookStage, view: CookView, layout: CookLayout,
): CookInfo {
  return {
    game: "cook", phase: view.phase, machine: measure(stage.machine), glass: measure(stage.glass),
    food: measure(stage.food), display: stage.display.textContent ?? "",
    front: stage.front.hidden ? "" : stage.frontText.textContent ?? "",
    frost: Number.parseFloat(getStyle(stage.frost, "opacity") || "0"),
    darkness: view.darkness, light: stage.light.classList.contains("is-on"),
    wisps: layout.wisps.length, smoke: view.smoke,
  };
}
