import type { FishCalibration, FishView } from "../core";
import { setStyle } from "./dom";
import type { FishLayout } from "./fish-layout";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  parent: SVGElement,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.appendChild(node);
  return node;
}

export type FishRigSvg = {
  shadowGroup: SVGGElement;
  rippleNodes: readonly SVGEllipseElement[];
  rodGroup: SVGGElement;
  rodOutline: SVGPathElement;
  rodWood: SVGPathElement;
  rodHighlight: SVGPathElement;
  rodGrip: SVGPathElement;
  rodGripHi: SVGPathElement;
  rodReel: SVGGElement;
  rodRing: SVGCircleElement;
  rodEyelet: SVGCircleElement;
  lineShadow: SVGPathElement;
  lineGlow: SVGPathElement;
  bobberGroup: SVGGElement;
  splashGroup: SVGGElement;
};

/** Builds the live SVG fishing rig (shadow, ripples, rod, Bezier line, cork bobber, splashes). */
export function createFishRigSvg(stage: HTMLElement, calibration: FishCalibration): FishRigSvg {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.classList.add("fish-svg");
  svg.setAttribute("viewBox", `0 0 ${calibration.size.w} ${calibration.size.h}`);
  svg.setAttribute("aria-hidden", "true");
  stage.appendChild(svg);

  // Subtle dark-teal watercolor fish shadow beneath the water surface.
  const shadowGroup = svgElement("g", svg);
  svgElement("ellipse", shadowGroup, { cx: "0", cy: "0", rx: "30", ry: "11", fill: "#286675" });
  svgElement("path", shadowGroup, {
    d: "M -24 0 L -42 -11 L -38 0 L -42 11 Z", fill: "#286675",
  });

  // Expanding concentric cream ripple rings.
  const rippleGroup = svgElement("g", svg);
  const rippleNodes: SVGEllipseElement[] = ["4.5", "3.5", "3"].map((width) =>
    svgElement("ellipse", rippleGroup, { fill: "none", stroke: "#fffdf2", "stroke-width": width }),
  );

  // Hand-crafted wooden fishing rod with cork grip, brass reel, and guide rings.
  const rodGroup = svgElement("g", svg);
  const strokePath = (parent: SVGElement, stroke: string, width: string, opacity?: string) =>
    svgElement("path", parent, {
      fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round",
      ...(opacity === undefined ? {} : { opacity }),
    });
  const rodOutline = strokePath(rodGroup, "#5c3d2e", "21");
  const rodWood = strokePath(rodGroup, "#d9924c", "13");
  const rodHighlight = strokePath(rodGroup, "#f8d49a", "4");
  const rodGrip = strokePath(rodGroup, "#7a4e32", "24");
  const rodGripHi = strokePath(rodGroup, "#b97a49", "14");
  const rodReel = svgElement("g", rodGroup);
  svgElement("circle", rodReel, {
    cx: "0", cy: "0", r: "18", fill: "#f2c357", stroke: "#5c3d2e", "stroke-width": "4",
  });
  svgElement("circle", rodReel, {
    cx: "0", cy: "0", r: "7", fill: "#fff4d4", stroke: "#5c3d2e", "stroke-width": "3",
  });
  svgElement("line", rodReel, {
    x1: "0", y1: "0", x2: "19", y2: "13", stroke: "#5c3d2e", "stroke-width": "4.5",
    "stroke-linecap": "round",
  });
  svgElement("circle", rodReel, {
    cx: "20", cy: "14", r: "4.5", fill: "#7a4e32", stroke: "#5c3d2e", "stroke-width": "2.5",
  });
  const rodRing = svgElement("circle", rodGroup, {
    r: "6", fill: "none", stroke: "#f7cf65", "stroke-width": "3.5",
  });
  const rodEyelet = svgElement("circle", rodGroup, {
    r: "7", fill: "#f7cf65", stroke: "#5c3d2e", "stroke-width": "3.5",
  });

  // Live quadratic Bezier fishing line.
  const lineShadow = strokePath(svg, "#5c3d2e", "4.5", "0.7");
  const lineGlow = strokePath(svg, "#fff8eb", "2", "0.85");

  // Crisp hand-crafted SVG red-and-cream cork bobber + bite splash droplets.
  const bobberGroup = svgElement("g", svg);
  const splashGroup = svgElement("g", bobberGroup);
  svgElement("path", splashGroup, {
    d: "M -28 -6 Q -42 -28 -52 -16 M 28 -6 Q 42 -28 52 -16 M 0 -22 Q 4 -44 12 -34",
    fill: "none", stroke: "#fffdf5", "stroke-width": "5", "stroke-linecap": "round",
  });
  svgElement("circle", splashGroup, { cx: "-46", cy: "-30", r: "5", fill: "#fffdf5" });
  svgElement("circle", splashGroup, { cx: "46", cy: "-28", r: "5", fill: "#fffdf5" });
  svgElement("circle", splashGroup, { cx: "16", cy: "-42", r: "4", fill: "#fffdf5" });
  svgElement("circle", bobberGroup, {
    cx: "0", cy: "-21", r: "5", fill: "#f7cf65", stroke: "#5c3d2e", "stroke-width": "3",
  });
  svgElement("path", bobberGroup, {
    d: "M -20 0 A 20 20 0 0 1 20 0 Z", fill: "#e85a50", stroke: "#5c3d2e", "stroke-width": "4",
  });
  svgElement("path", bobberGroup, {
    d: "M -20 0 A 20 20 0 0 0 20 0 Z", fill: "#fff6df", stroke: "#5c3d2e", "stroke-width": "4",
  });
  svgElement("ellipse", bobberGroup, {
    cx: "-7", cy: "-9", rx: "5.5", ry: "3", fill: "#ffffff", opacity: "0.85",
  });

  return {
    shadowGroup, rippleNodes, rodGroup, rodOutline, rodWood, rodHighlight, rodGrip, rodGripHi,
    rodReel, rodRing, rodEyelet, lineShadow, lineGlow, bobberGroup, splashGroup,
  };
}

/** Builds the hand-inked coral fish SVG icon inside the Watercolor Reel-In Meter. */
export function createReelFishIcon(): SVGSVGElement {
  const fishIcon = document.createElementNS(SVG_NS, "svg");
  fishIcon.setAttribute("viewBox", "0 0 40 40");
  fishIcon.setAttribute("aria-hidden", "true");
  svgElement("path", fishIcon, {
    d: "M 13 20 L 3 10 L 6 20 L 3 30 Z",
    fill: "#e85a50", stroke: "#3d281c", "stroke-width": "2.8", "stroke-linejoin": "round",
  });
  svgElement("ellipse", fishIcon, {
    cx: "23", cy: "20", rx: "13", ry: "9.5",
    fill: "#f06855", stroke: "#3d281c", "stroke-width": "2.8",
  });
  svgElement("ellipse", fishIcon, {
    cx: "24", cy: "23", rx: "8", ry: "4", fill: "#fff5dc", opacity: "0.85",
  });
  svgElement("circle", fishIcon, { cx: "29", cy: "17.5", r: "2.6", fill: "#2d1a12" });
  svgElement("circle", fishIcon, { cx: "29.9", cy: "16.6", r: "1", fill: "#ffffff" });
  return fishIcon;
}

/** Updates SVG rod flex, Bezier line, submerged shadow, ripple rings, and cork bobber pose. */
export function updateFishRigSvg(rig: FishRigSvg, view: FishView, layout: FishLayout): void {
  const rodVisible = view.phase !== "result";
  setStyle(rig.rodGroup, "display", rodVisible ? "" : "none");
  if (rodVisible) {
    const flex = view.phase === "bite" ? 54
      : view.phase === "reeling" ? (view.holding ? 62 : 42)
      : view.phase === "casting" ? 34 : 18;
    const midX = layout.rodBase.x * 0.44 + layout.rodTip.x * 0.56;
    const midY = layout.rodBase.y * 0.44 + layout.rodTip.y * 0.56 - flex;
    const rodPath = `M ${layout.rodBase.x.toFixed(1)} ${layout.rodBase.y.toFixed(1)} ` +
      `Q ${midX.toFixed(1)} ${midY.toFixed(1)} ` +
      `${layout.rodTip.x.toFixed(1)} ${layout.rodTip.y.toFixed(1)}`;
    rig.rodOutline.setAttribute("d", rodPath);
    rig.rodWood.setAttribute("d", rodPath);
    rig.rodHighlight.setAttribute("d", rodPath);
    const gripEndX = layout.rodBase.x * 0.72 + midX * 0.28;
    const gripEndY = layout.rodBase.y * 0.72 + midY * 0.28;
    const gripPath = `M ${layout.rodBase.x.toFixed(1)} ${layout.rodBase.y.toFixed(1)} ` +
      `L ${gripEndX.toFixed(1)} ${gripEndY.toFixed(1)}`;
    rig.rodGrip.setAttribute("d", gripPath);
    rig.rodGripHi.setAttribute("d", gripPath);
    const reelX = gripEndX - 10;
    const reelY = gripEndY + 14;
    rig.rodReel.setAttribute("transform", `translate(${reelX.toFixed(1)} ${reelY.toFixed(1)})`);
    const ringX = 0.25 * layout.rodBase.x + 0.5 * midX + 0.25 * layout.rodTip.x;
    const ringY = 0.25 * layout.rodBase.y + 0.5 * midY + 0.25 * layout.rodTip.y;
    rig.rodRing.setAttribute("cx", ringX.toFixed(1));
    rig.rodRing.setAttribute("cy", ringY.toFixed(1));
    rig.rodEyelet.setAttribute("cx", layout.rodTip.x.toFixed(1));
    rig.rodEyelet.setAttribute("cy", layout.rodTip.y.toFixed(1));
  }

  const lineVisible = layout.bobber.visible;
  setStyle(rig.lineShadow, "display", lineVisible ? "" : "none");
  setStyle(rig.lineGlow, "display", lineVisible ? "" : "none");
  if (lineVisible) {
    const linePath = `M ${layout.rodTip.x.toFixed(1)} ${layout.rodTip.y.toFixed(1)} ` +
      `Q ${layout.lineControl.x.toFixed(1)} ${layout.lineControl.y.toFixed(1)} ` +
      `${layout.bobber.x.toFixed(1)} ${(layout.bobber.y - 21).toFixed(1)}`;
    rig.lineShadow.setAttribute("d", linePath);
    rig.lineGlow.setAttribute("d", linePath);
  }

  setStyle(rig.shadowGroup, "display", layout.shadow.visible ? "" : "none");
  if (layout.shadow.visible) {
    rig.shadowGroup.setAttribute(
      "transform",
      `translate(${layout.shadow.x.toFixed(1)} ${layout.shadow.y.toFixed(1)}) ` +
        `rotate(${layout.shadow.angle.toFixed(1)})`,
    );
    rig.shadowGroup.setAttribute("opacity", layout.shadow.opacity.toFixed(2));
  }

  rig.rippleNodes.forEach((node, index) => {
    const ripple = layout.ripples[index];
    if (ripple === undefined) { setStyle(node, "display", "none"); return; }
    setStyle(node, "display", "");
    node.setAttribute("cx", ripple.cx.toFixed(1));
    node.setAttribute("cy", ripple.cy.toFixed(1));
    node.setAttribute("rx", ripple.rx.toFixed(1));
    node.setAttribute("ry", ripple.ry.toFixed(1));
    node.setAttribute("opacity", ripple.opacity.toFixed(2));
  });

  setStyle(rig.bobberGroup, "display", layout.bobber.visible ? "" : "none");
  if (layout.bobber.visible) {
    const bobberScale = layout.bobber.submerged ? 0.88 : 1;
    rig.bobberGroup.setAttribute(
      "transform",
      `translate(${layout.bobber.x.toFixed(1)} ${layout.bobber.y.toFixed(1)}) ` +
        `scale(${bobberScale})`,
    );
    setStyle(
      rig.splashGroup,
      "display",
      view.phase === "bite" || view.phase === "reeling" ? "" : "none",
    );
  }
}
