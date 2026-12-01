import type { CometView } from "../core";
import { createArcadePopupLayer, type ArcadePopupLayer } from "./arcade-popups";
import type { CometLayout, Rect } from "./comet-layout";
import { element, measure, setAttribute, setStyle, type Box } from "./dom";

// The close-up as drawn (spec 11, renderInfo().arcade), in CSS px.
export type CometInfo = {
  game: "comet"; phase: string; machine: Box; field: Box; marquee: Box; hud: Box | null;
  rocket: { x: number; y: number; frame: string };
  objects: { kind: string; x: number; y: number; frame: string; opacity: number }[];
  keys: Box[]; score: string;
};
// The screen's night: tiny stars at fixed places so screenshots stay deterministic.
const twinkles = Array.from({ length: 30 }, (_, index) => ({
  x: (0.137 + index * 0.6180339887) % 1, y: (0.071 + index * 0.7548776662) % 1,
  size: index % 3 === 0 ? 3 : 2,
}));
const svg = "http://www.w3.org/2000/svg";

export type CometStage = {
  overlay: HTMLElement; popups: ArcadePopupLayer;
  machine: HTMLDivElement; paint: HTMLDivElement;
  marquee: HTMLDivElement; marqueeText: HTMLSpanElement;
  hud: HTMLDivElement; bestBadge: HTMLDivElement;
  score: HTMLSpanElement; left: HTMLSpanElement;
  field: HTMLDivElement; lines: SVGSVGElement; strokes: SVGLineElement[];
  rocket: HTMLDivElement; keys: HTMLSpanElement[];
};

/** Mounts the Comet Cruise cabinet dialog, HUD, starfield lane, SVG lane dividers, and rocket. */
export function buildCometStage(root: HTMLElement, image: string): CometStage {
  const overlay = element("section", "comet-overlay", root);
  overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Comet Cruise"); overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay),
    machine = element("div", "comet-machine", overlay),
    paint = element("div", "comet-paint", machine),
    marquee = element("div", "comet-marquee", machine),
    marqueeText = element("span", "comet-marquee-text", marquee),
    hud = element("div", "comet-hud", machine),
    bestBadge = element("div", "arcade-best-badge is-left-anchored", machine),
    score = element("span", "comet-score", hud),
    left = element("span", "comet-left", hud),
    field = element("div", "comet-field", machine),
    stars = element("div", "comet-stars", field);
  setStyle(paint, "background-image", `url("${image}")`);
  marquee.setAttribute("aria-live", "polite"); marquee.setAttribute("aria-atomic", "true");
  hud.setAttribute("role", "status"); hud.setAttribute("aria-live", "polite");
  hud.setAttribute("aria-atomic", "true"); bestBadge.hidden = true;
  for (const offset of [0, -100]) {
    const layer = element("div", "comet-star-layer", stars);
    setStyle(layer, "top", `${offset}%`);
    for (const twinkle of twinkles) {
      const dot = element("i", "comet-twinkle", layer);
      setStyle(dot, "left", `${(twinkle.x * 100).toFixed(2)}%`);
      setStyle(dot, "top", `${(twinkle.y * 100).toFixed(2)}%`);
      setStyle(dot, "width", `${twinkle.size}px`);
      setStyle(dot, "height", `${twinkle.size}px`);
    }
  }
  const lines = document.createElementNS(svg, "svg");
  lines.setAttribute("class", "comet-lines");
  lines.setAttribute("aria-hidden", "true");
  const strokes = [0, 1].map(() => {
    const line = document.createElementNS(svg, "line");
    lines.append(line);
    return line;
  });
  field.append(lines);
  const rocket = element("div", "comet-sprite comet-rocket", field);
  const keys = (["left", "right"] as const).map((side) => {
    const key = element("span", `comet-key is-${side}`, machine);
    key.setAttribute("aria-hidden", "true");
    return key;
  });
  return {
    overlay, popups, machine, paint, marquee, marqueeText, hud, bestBadge,
    score, left, field, lines, strokes, rocket, keys,
  };
}

/** Syncs the SVG perspective lane divider coordinates for the current cabinet layout. */
export function syncCometLaneLines(stage: CometStage, layout: CometLayout): void {
  setAttribute(stage.lines, "viewBox", `0 0 ${layout.field.width} ${layout.field.height}`);
  stage.strokes.forEach((stroke, index) => {
    const at = layout.lines[index]; if (at === undefined) return;
    setAttribute(stroke, "x1", String(at.x1)); setAttribute(stroke, "y1", String(at.y1));
    setAttribute(stroke, "x2", String(at.x2)); setAttribute(stroke, "y2", String(at.y2));
  });
}

/** Measures the live Comet Cruise cabinet DOM boxes for harness inspection (`renderInfo`). */
export function measureCometInfo(
  stage: CometStage, view: CometView, layout: CometLayout,
): CometInfo {
  const origin = measure(stage.machine);
  const inField = (rect: Rect): { x: number; y: number } => ({
    x: origin.x + layout.field.x + rect.x + rect.width / 2,
    y: origin.y + layout.field.y + rect.y + rect.height / 2,
  });
  return {
    game: "comet", phase: view.phase, machine: origin, field: measure(stage.field),
    marquee: measure(stage.marquee), hud: stage.hud.hidden ? null : measure(stage.hud),
    rocket: { ...inField(layout.rocket), frame: layout.rocket.frame },
    objects: layout.objects.map((item) => ({
      kind: item.kind, ...inField(item), frame: item.frame, opacity: item.opacity,
    })),
    keys: stage.keys.filter((node) => node.offsetParent !== null).map(measure),
    score: stage.score.textContent ?? "",
  };
}
