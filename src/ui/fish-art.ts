import type { FishCalibration, FishView } from "../core";
import { assetUrl } from "../platform/assets";
import { setAttribute, setStyle } from "./dom";
import type { FishLayout } from "./fish-layout";

const SVG_NS = "http://www.w3.org/2000/svg";
const ROD_SLICES = 16, ROD_SLICE = 40; // slices of the 640 px rod picture, and one's width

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
  rodSlices: readonly SVGSVGElement[];
  rodReel: SVGGElement;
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

  // Expanding rings of cream running stitch.
  const rippleGroup = svgElement("g", svg);
  const rippleNodes: SVGEllipseElement[] = ["4.5", "3.5", "3"].map((width) =>
    svgElement("ellipse", rippleGroup, { fill: "none", stroke: "#fffdf2", "stroke-width": width,
      "stroke-dasharray": "15 7", "stroke-linecap": "round" }),
  );

  // A yarn-wrapped fishing rod, cut in slices so it can bend, and its felt reel.
  const rodGroup = svgElement("g", svg, { class: "fish-rod" });
  const strokePath = (parent: SVGElement, stroke: string, width: string, opacity?: string) =>
    svgElement("path", parent, {
      fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round",
      ...(opacity === undefined ? {} : { opacity }),
    });
  const rodSlices = Array.from({ length: ROD_SLICES }, (_, index) => {
    const slice = svgElement("svg", svgElement("g", rodGroup), {
      viewBox: `${index * ROD_SLICE} 0 ${ROD_SLICE + 1} 64`, preserveAspectRatio: "none",
      y: "-30", height: "60",
    });
    slice.setAttribute("aria-hidden", "true");
    svgElement("image", slice, {
      href: assetUrl("assets/arcade/tools/rod.webp"), width: String(ROD_SLICE * ROD_SLICES),
      height: "64",
    });
    return slice;
  });
  const rodReel = svgElement("g", rodGroup);
  svgElement("image", rodReel, {
    href: assetUrl("assets/arcade/tools/reel.webp"), x: "-25", y: "-25", width: "50", height: "50",
  });

  // Live quadratic Bezier fishing line.
  const lineShadow = strokePath(svg, "#b3653a", "5", "0.9");
  const lineGlow = strokePath(svg, "#fff1d6", "3.5");
  lineGlow.setAttribute("stroke-dasharray", "7 5");

  // The woolly red-and-cream bobber, its middle on the waterline, and bite splashes.
  const bobberGroup = svgElement("g", svg);
  const splashGroup = svgElement("g", bobberGroup);
  svgElement("path", splashGroup, {
    d: "M -28 -6 Q -42 -28 -52 -16 M 28 -6 Q 42 -28 52 -16 M 0 -22 Q 4 -44 12 -34",
    fill: "none", stroke: "#fffdf5", "stroke-width": "5", "stroke-linecap": "round",
  });
  svgElement("circle", splashGroup, { cx: "-46", cy: "-30", r: "5", fill: "#fffdf5" });
  svgElement("circle", splashGroup, { cx: "46", cy: "-28", r: "5", fill: "#fffdf5" });
  svgElement("circle", splashGroup, { cx: "16", cy: "-42", r: "4", fill: "#fffdf5" });
  svgElement("image", bobberGroup, {
    href: assetUrl("assets/arcade/tools/bobber.webp"),
    x: "-28.8", y: "-45", width: "57.6", height: "72",
  });

  return {
    shadowGroup, rippleNodes, rodGroup, rodSlices, rodReel, lineShadow, lineGlow, bobberGroup,
    splashGroup,
  };
}

/** Builds the little felt fish that swims in the Reel-In Meter. */
export function createReelFishIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("viewBox", "0 0 40 40");
  icon.setAttribute("aria-hidden", "true");
  svgElement("image", icon, {
    href: assetUrl("assets/arcade/tools/reel-fish.webp"), x: "0", y: "0", width: "40", height: "40",
  });
  return icon;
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
    // Each slice of the picture lies along its own stretch of the bent rod.
    const along = (t: number): { x: number; y: number } => ({
      x: (1 - t) ** 2 * layout.rodBase.x + 2 * t * (1 - t) * midX + t * t * layout.rodTip.x,
      y: (1 - t) ** 2 * layout.rodBase.y + 2 * t * (1 - t) * midY + t * t * layout.rodTip.y,
    });
    rig.rodSlices.forEach((slice, index) => {
      const from = along(index / ROD_SLICES), to = along((index + 1) / ROD_SLICES);
      const dx = to.x - from.x, dy = to.y - from.y;
      setAttribute(slice, "width", (Math.hypot(dx, dy) * (1 + 1 / ROD_SLICE)).toFixed(1));
      if (slice.parentElement !== null) setAttribute(slice.parentElement, "transform",
        `translate(${from.x.toFixed(1)} ${from.y.toFixed(1)}) ` +
          `rotate(${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2)})`);
    });
    const reel = along(0.26);
    setAttribute(rig.rodReel, "transform",
      `translate(${(reel.x - 6).toFixed(1)} ${(reel.y + 22).toFixed(1)})`);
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
