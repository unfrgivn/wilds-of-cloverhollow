import type { ClawView } from "../core";
import {
  createArcadePopupLayer, type ArcadePopupLayer, type ClawPopupOutcome,
} from "./arcade-popups";
import type { ClawLayout, Line } from "./claw-layout";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";

export function clawViewOutcome(view: ClawView): ClawPopupOutcome | null {
  if (view.prize !== null || view.plushes.some((item) => item.held)) return "grabbed";
  if (view.plushes.some((item) => item.tug)) return "stuck";
  if (view.phase === "lifting" || view.phase === "returning" ||
    view.phase === "releasing" || view.phase === "result") return "empty";
  return null;
}

export function drawLine(node: SVGLineElement, line: Line): void {
  attributes(node, { x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2 });
}

export function attributes(node: Element, values: Record<string, string | number>): void {
  for (const [name, value] of Object.entries(values)) setAttribute(node, name, String(value));
}

// The claw in a 100 x 100 box: its head and collar at the top, three prongs
// whose tips touch the box's bottom edge, spread open or curled shut.
const prongs = {
  spread: [
    "M45 40 Q24 46 16 72 Q12 88 22 97", "M50 40 L50 97", "M55 40 Q76 46 84 72 Q88 88 78 97",
  ],
  curled: [
    "M45 40 Q32 52 34 74 Q35 90 44 97", "M50 40 L50 97", "M55 40 Q68 52 66 74 Q65 90 56 97",
  ],
};

export type ClawStage = {
  overlay: HTMLElement; popups: ArcadePopupLayer;
  tries: HTMLDivElement; triesDots: HTMLSpanElement;
  machine: HTMLDivElement; scene: HTMLDivElement;
  marker: HTMLDivElement; cable: HTMLDivElement;
  claw: SVGSVGElement; gantry: SVGSVGElement;
  railInk: SVGLineElement[]; rails: SVGLineElement[];
  crossbarInk: SVGLineElement; crossbar: SVGLineElement; carriage: SVGRectElement;
  glass: HTMLDivElement; chute: HTMLDivElement;
  plate: HTMLDivElement; plateText: HTMLSpanElement;
};

/** Mounts the Claw Machine dialog, tries progressbar, cabinet SVG rig, and plate nodes. */
export function buildClawStage(root: HTMLElement, cabinet: string): ClawStage {
  const overlay = element("section", "arcade-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Claw machine");
  overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);
  const tries = element("div", "arcade-tries", overlay);
  tries.setAttribute("role", "progressbar");
  tries.setAttribute("aria-valuemin", "0");
  tries.setAttribute("aria-valuemax", "1");
  tries.setAttribute("aria-valuenow", "0");
  tries.setAttribute("aria-valuetext", "0 of 1 tries");
  tries.setAttribute("aria-live", "polite");
  tries.setAttribute("aria-atomic", "true");
  tries.setAttribute("aria-label", "Claw tries remaining");
  tries.title = "Claw tries remaining";
  const triesLabel = element("span", "arcade-tries-label", tries);
  triesLabel.setAttribute("aria-hidden", "true");
  setText(triesLabel, "TRIES");
  const triesDots = element("span", "arcade-tries-dots", tries);
  triesDots.setAttribute("role", "img");
  triesDots.setAttribute("aria-label", "tries left");
  const machine = element("div", "arcade-machine", overlay);
  setStyle(machine, "background-image", `url("${cabinet}")`);
  const scene = element("div", "arcade-scene", machine);
  const marker = element("div", "arcade-marker", scene);
  const cable = element("div", "arcade-cable", scene);
  const claw = svgElement("svg", "arcade-claw", scene);
  claw.setAttribute("viewBox", "0 0 100 100");
  claw.setAttribute("aria-hidden", "true");
  for (const [state, paths] of Object.entries(prongs)) {
    const group = svgElement("g", `arcade-prongs arcade-prongs-${state}`, claw);
    for (const d of paths) {
      svgElement("path", "arcade-prong-ink", group).setAttribute("d", d);
      svgElement("path", "arcade-prong", group).setAttribute("d", d);
    }
  }
  attributes(svgElement("rect", "arcade-claw-collar", claw),
    { x: 40, y: 28, width: 20, height: 13, rx: 4 });
  attributes(svgElement("circle", "arcade-claw-head", claw), { cx: 50, cy: 17, r: 13 });
  const gantry = svgElement("svg", "arcade-gantry", scene);
  gantry.setAttribute("aria-hidden", "true");
  const railInk = [
    svgElement("line", "arcade-rail-ink", gantry), svgElement("line", "arcade-rail-ink", gantry),
  ];
  const rails = [
    svgElement("line", "arcade-rail", gantry), svgElement("line", "arcade-rail", gantry),
  ];
  const crossbarInk = svgElement("line", "arcade-crossbar-ink", gantry);
  const crossbar = svgElement("line", "arcade-crossbar", gantry);
  const carriage = svgElement("rect", "arcade-carriage", gantry);
  element("div", "arcade-reflections", scene);
  const glass = element("div", "arcade-glass", machine);
  const chute = element("div", "arcade-chute", machine);
  const plate = element("div", "arcade-plate", machine);
  plate.setAttribute("aria-live", "polite");
  plate.setAttribute("aria-atomic", "true");
  const plateText = element("span", "arcade-plate-text", plate);
  return {
    overlay, popups, tries, triesDots, machine, scene, marker, cable, claw, gantry,
    railInk, rails, crossbarInk, crossbar, carriage, glass, chute, plate, plateText,
  };
}

/** Positions the SVG overhead gantry rails, crossbar, and carriage for the current layout. */
export function drawClawGantry(stage: ClawStage, layout: ClawLayout): void {
  setAttribute(stage.gantry, "viewBox", `0 0 ${layout.width} ${layout.height}`);
  layout.rails.forEach((line, index) => {
    const ink = stage.railInk[index], rail = stage.rails[index];
    if (ink === undefined || rail === undefined) return;
    drawLine(ink, line);
    drawLine(rail, line);
    setStyle(ink, "stroke-width", `${Math.max(4, layout.bar)}px`);
    setStyle(rail, "stroke-width", `${Math.max(2, layout.bar - 3)}px`);
  });
  drawLine(stage.crossbarInk, layout.crossbar);
  drawLine(stage.crossbar, layout.crossbar);
  setStyle(stage.crossbarInk, "stroke-width", `${layout.bar + 3}px`);
  setStyle(stage.crossbar, "stroke-width", `${layout.bar}px`);
  const c = layout.carriage;
  attributes(stage.carriage,
    { x: c.x, y: c.y, width: c.width, height: c.height, rx: Math.round(c.height / 3) });
}
