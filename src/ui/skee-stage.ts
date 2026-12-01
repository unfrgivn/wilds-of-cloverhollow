import { createArcadePopupLayer, type ArcadePopupLayer } from "./arcade-popups";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";
import type { SkeeLayout, Target } from "./skee-layout";

export function attributes(node: Element, values: Record<string, string | number>): void {
  for (const [name, value] of Object.entries(values)) setAttribute(node, name, String(value));
}

// One drawn target: its collar and, for the holes, the dark mouth inside.
export type TargetNodes = { collar: SVGEllipseElement; label: SVGTextElement };

export type SkeeStage = {
  overlay: HTMLElement; popups: ArcadePopupLayer;
  frame: HTMLDivElement; machine: HTMLDivElement; target: SVGSVGElement;
  board: HTMLDivElement; plate: HTMLDivElement; plateText: HTMLSpanElement;
  hud: HTMLDivElement; bestBadge: HTMLDivElement; score: HTMLSpanElement; balls: HTMLSpanElement;
  meter: HTMLDivElement; meterLabel: HTMLSpanElement; meterFill: HTMLDivElement;
  meterTop: HTMLDivElement; arrow: SVGSVGElement; ghost: HTMLDivElement;
  ball: HTMLDivElement; pop: HTMLDivElement;
  rings: TargetNodes[]; corners: TargetNodes[]; floor: SVGTextElement;
};

/** Mounts the Skee-Ball dialog, lane, SVG target rings/arrow, power progressbar, and HUD. */
export function buildSkeeStage(root: HTMLElement, image: string): SkeeStage {
  const overlay = element("section", "skee-overlay", root);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Skee-ball");
  overlay.hidden = true;
  const popups = createArcadePopupLayer(overlay);
  // The close-up shows part of the painting (`skeeFrame`): a frame that clips
  // it, holding the whole painting moved so that part shows.
  const frame = element("div", "skee-frame", overlay),
    machine = element("div", "skee-machine", frame);
  setStyle(machine, "background-image", `url("${image}")`);
  const target = svgElement("svg", "skee-target", machine);
  target.setAttribute("aria-hidden", "true");
  const board = element("div", "skee-board", machine),
    plate = element("div", "skee-plate", machine),
    plateText = element("span", "skee-plate-text", plate),
    hud = element("div", "skee-hud", machine),
    bestBadge = element("div", "arcade-best-badge", machine),
    score = element("span", "skee-score", hud),
    balls = element("span", "skee-balls", hud);
  plate.setAttribute("aria-live", "polite");
  plate.setAttribute("aria-atomic", "true");
  hud.setAttribute("role", "status");
  hud.setAttribute("aria-live", "polite");
  hud.setAttribute("aria-atomic", "true");
  hud.setAttribute("aria-label", "Skee-Ball score and balls");
  bestBadge.hidden = true;
  balls.setAttribute("role", "img");
  balls.setAttribute("aria-label", "balls left");
  const meter = element("div", "skee-meter", machine);
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-label", "Roll power");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", "100");
  meter.setAttribute("aria-valuenow", "0");
  meter.setAttribute("aria-valuetext", "0%");
  const meterLabel = element("span", "skee-meter-label", meter),
    meterTrack = element("div", "skee-meter-track", meter),
    meterFill = element("div", "skee-meter-fill", meterTrack),
    meterTop = element("div", "skee-meter-top", meterTrack);
  setText(meterLabel, "PWR");
  const arrow = svgElement("svg", "skee-arrow", machine);
  arrow.setAttribute("viewBox", "0 0 40 100");
  arrow.setAttribute("aria-hidden", "true");
  svgElement("path", "skee-arrow-shape", arrow)
    .setAttribute("d", "M20 2 L37 34 L26 34 L26 98 L14 98 L14 34 L3 34 Z");
  const ghost = element("div", "skee-ghost", machine),
    ball = element("div", "skee-ball", machine),
    pop = element("div", "skee-pop", machine);
  const rings: TargetNodes[] = [], corners: TargetNodes[] = [];
  const floor = svgElement("text", "skee-label skee-floor", target);
  return {
    overlay, popups, frame, machine, target, board, plate, plateText, hud, bestBadge,
    score, balls, meter, meterLabel, meterFill, meterTop, arrow, ghost, ball, pop,
    rings, corners, floor,
  };
}

function drawTarget(nodes: TargetNodes, item: Target, labelY: number, band: number): void {
  attributes(nodes.collar, { cx: item.cx, cy: item.cy, rx: item.rx, ry: item.ry });
  nodes.collar.classList.toggle("is-lit", item.lit);
  attributes(nodes.label, { x: item.cx, y: labelY });
  setStyle(nodes.label, "font-size", `${Math.max(9, Math.round(band))}px`);
  setText(nodes.label, String(item.points));
  nodes.label.classList.toggle("is-lit", item.lit);
}

/** Positions and lights the SVG skee-ball target rings, corner holes, and floor score label. */
export function drawSkeeTargets(stage: SkeeStage, layout: SkeeLayout): void {
  const ensure = (list: TargetNodes[], count: number, className: string): void => {
    while (list.length < count) {
      list.push({
        collar: svgElement("ellipse", `skee-collar ${className}`, stage.target),
        label: svgElement("text", "skee-label", stage.target),
      });
    }
  };
  ensure(stage.rings, layout.rings.length, "skee-ring");
  layout.rings.forEach((item, index) => {
    const nodes = stage.rings[index];
    if (nodes === undefined) return;
    const inner = layout.rings[index + 1];
    const band = item.ry - (inner?.ry ?? 0);
    drawTarget(nodes, item, item.cy - item.ry + band * 0.62, band * 0.55);
    nodes.collar.classList.toggle("is-hole", inner === undefined);
  });
  ensure(stage.corners, layout.corners.length, "skee-corner is-hole");
  layout.corners.forEach((item, index) => {
    const nodes = stage.corners[index];
    if (nodes !== undefined)
      drawTarget(nodes, item, item.cy - item.ry - item.ry * 0.25, item.ry * 0.7);
  });
  attributes(stage.floor, { x: layout.floor.x, y: layout.floor.y - 4 });
  setText(stage.floor, String(layout.floor.points));
  stage.floor.classList.toggle("is-lit", layout.floor.lit);
  setStyle(stage.floor, "font-size", `${Math.max(9, Math.round(layout.board.height * 0.07))}px`);
}
