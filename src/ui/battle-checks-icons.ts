import type { ChainLook } from "../core";
import { svgElement } from "./dom";

export function chainIcon(look: ChainLook): SVGSVGElement {
  const svg = svgElement("svg", `battle-icon battle-icon-${look}`);
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  const part = <K extends "circle" | "ellipse" | "path">(
    tag: K,
    className: string,
    attributes: Record<string, string>,
  ): void => {
    const node = svgElement(tag, className);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    svg.append(node);
  };
  if (look === "bubble") {
    part("circle", "battle-icon-fill", { cx: "16", cy: "16", r: "13" });
    part("ellipse", "battle-icon-shine", {
      cx: "11.5", cy: "10.5", rx: "4", ry: "2.6", transform: "rotate(-35 11.5 10.5)",
    });
    part("circle", "battle-icon-shine", { cx: "20.5", cy: "8.5", r: "1.4" });
  } else if (look === "pinecone") {
    part("path", "battle-icon-mark", { d: "M16 5 L17.5 1.5" });
    part("ellipse", "battle-icon-fill", { cx: "16", cy: "17.5", rx: "9", ry: "12.5" });
    part("path", "battle-icon-mark", {
      d: "M9 12 Q16 16 23 12 M8 18 Q16 22.5 24 18 M10 24 Q16 27.5 22 24 " +
        "M13 6.5 Q12 17 14.5 29 M19 6.5 Q20 17 17.5 29",
    });
  } else if (look === "star") {
    part("path", "battle-icon-fill", {
      d: "M16 2.5 L19.8 11.2 L29.2 12 L22 18.2 L24.2 27.5 L16 22.4 L7.8 27.5 " +
        "L10 18.2 L2.8 12 L12.2 11.2 Z",
    });
    part("circle", "battle-icon-shine", { cx: "13.5", cy: "13", r: "2.2" });
    part("circle", "battle-icon-shine", { cx: "17.8", cy: "10.5", r: "1.1" });
  } else {
    part("path", "battle-icon-fill", {
      d: "M7 24 C2 23 2 16 8 15.5 C8 9 16 7 19 12 C23 9 30 12 28 18.5 " +
        "C32 22 28 27 24 25.5 C21 29 11 29 7 24 Z",
    });
    part("path", "battle-icon-mark", { d: "M3 9 L8 11 M5 4 L10 7.5" });
  }
  return svg;
}

const STAR_SHAPE = "M12 1.6 L14.8 8.7 L22.5 9.2 L16.6 14.1 L18.5 21.5 L12 17.4 L5.5 21.5 " +
  "L7.4 14.1 L1.5 9.2 L9.2 8.7 Z";

function buildStarSvg(className: string): SVGSVGElement {
  const svg = svgElement("svg", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const partClass of ["battle-lean-star-rim", "battle-lean-star-fill"]) {
    const path = svgElement("path", partClass);
    path.setAttribute("d", STAR_SHAPE);
    svg.append(path);
  }
  return svg;
}

export function starIcon(): SVGSVGElement {
  return buildStarSvg("battle-lean-star");
}

export function swooshIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-lean-swoosh");
  svg.setAttribute("viewBox", "0 0 60 20");
  svg.setAttribute("aria-hidden", "true");
  for (const className of ["battle-lean-swoosh-rim", "battle-lean-swoosh-ink"]) {
    const path = svgElement("path", className);
    path.setAttribute("d", "M58 15 H25 C12 15 4 8 9 3.5 C13 0 21 2 19.5 8.5");
    svg.append(path);
  }
  return svg;
}

export function peekabooEyesIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-peekaboo-eyes");
  svg.setAttribute("viewBox", "0 0 36 18");
  svg.setAttribute("aria-hidden", "true");
  const add = <K extends "path" | "circle" | "ellipse">(
    parent: Element,
    tag: K,
    className: string,
    attributes: Record<string, string>,
  ): void => {
    const node = svgElement(tag, className);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
  };
  const safeGroup = svgElement("g", "battle-peekaboo-eyes-safe");
  add(safeGroup, "path", "battle-peekaboo-lid", { d: "M4 11 Q10 6 16 11" });
  add(safeGroup, "path", "battle-peekaboo-lid", { d: "M20 11 Q26 6 32 11" });
  const warnGroup = svgElement("g", "battle-peekaboo-eyes-warning");
  add(warnGroup, "ellipse", "battle-peekaboo-sclera", { cx: "10", cy: "10", rx: "6", ry: "3.4" });
  add(warnGroup, "ellipse", "battle-peekaboo-sclera", { cx: "26", cy: "10", rx: "6", ry: "3.4" });
  add(warnGroup, "circle", "battle-peekaboo-pupil", { cx: "10", cy: "10.5", r: "2" });
  add(warnGroup, "circle", "battle-peekaboo-pupil", { cx: "26", cy: "10.5", r: "2" });
  add(warnGroup, "path", "battle-peekaboo-lid", { d: "M4 8.5 Q10 6.5 16 8.5" });
  add(warnGroup, "path", "battle-peekaboo-lid", { d: "M20 8.5 Q26 6.5 32 8.5" });
  const watchGroup = svgElement("g", "battle-peekaboo-eyes-watching");
  add(watchGroup, "circle", "battle-peekaboo-sclera", { cx: "10", cy: "9", r: "6.4" });
  add(watchGroup, "circle", "battle-peekaboo-sclera", { cx: "26", cy: "9", r: "6.4" });
  add(watchGroup, "circle", "battle-peekaboo-pupil", { cx: "10", cy: "9", r: "3.5" });
  add(watchGroup, "circle", "battle-peekaboo-pupil", { cx: "26", cy: "9", r: "3.5" });
  add(watchGroup, "circle", "battle-peekaboo-spark", { cx: "8.5", cy: "7.5", r: "1.4" });
  add(watchGroup, "circle", "battle-peekaboo-spark", { cx: "24.5", cy: "7.5", r: "1.4" });
  svg.append(safeGroup, warnGroup, watchGroup);
  return svg;
}

export function peekabooStarIcon(): SVGSVGElement {
  return buildStarSvg("battle-peekaboo-star");
}
