import { svgElement } from "./dom";

export type MaddieHintDismissKeyEvent = {
  key: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
};

/**
 * Formats a multi-step area route for Maddie's wayfinder bubble.
 * Returns `[]` for same-area (<2 hop) hints and condenses routes over 4 areas
 * to `[first, second, "…", last]` so compact phone layouts never overflow.
 */
export function formatMaddieRouteBreadcrumbs(routeNames: readonly string[]): string[] {
  const cleaned: string[] = [];
  for (const raw of routeNames) {
    const trimmed = raw.trim();
    if (trimmed.length > 0) cleaned.push(trimmed);
  }
  if (cleaned.length < 2) return [];
  if (cleaned.length <= 4) return cleaned;
  const first = cleaned[0] ?? "";
  const second = cleaned[1] ?? "";
  const last = cleaned[cleaned.length - 1] ?? "";
  return [first, second, "…", last];
}

/** Picks Maddie's medallion expression: determined on multi-stop routes, happy nearby/complete. */
export function maddieHintPortraitExpression(
  routeNames: readonly string[] | undefined,
  complete = false,
): "happy" | "determined" {
  if (complete || routeNames === undefined) return "happy";
  let stops = 0;
  for (const raw of routeNames) {
    if (raw.trim().length > 0) stops += 1;
    if (stops >= 2) return "determined";
  }
  return "happy";
}

/** Formats Maddie's header route distance badge (`★ All Done!`, `★ Right Here`, or `N Stop(s)`). */
export function formatMaddieRouteStopsBadge(
  routeNames: readonly string[] | undefined,
  complete = false,
): string {
  if (complete) return "★ All Done!";
  let cleaned = 0;
  if (routeNames !== undefined) {
    for (const raw of routeNames) {
      if (raw.trim().length > 0) cleaned += 1;
    }
  }
  if (cleaned < 2) return "★ Right Here";
  const hops = cleaned - 1;
  return `${hops} ${hops === 1 ? "Stop" : "Stops"}`;
}

/** True when a keydown event is an unmodified, non-repeating Escape or Backspace press. */
export function isMaddieHintDismissKey(event: MaddieHintDismissKeyEvent): boolean {
  return (
    (event.key === "Escape" || event.key === "Backspace") &&
    event.repeat !== true &&
    event.ctrlKey !== true &&
    event.metaKey !== true &&
    event.altKey !== true
  );
}

/** Hand-inked SVG golden paw-compass icon for Ask Maddie controls (vector paths only). */
export function pawCompassIcon(): SVGSVGElement {
  const svg = svgElement("svg", "hud-wayfinder-icon");
  svg.setAttribute("viewBox", "0 0 22 22");
  svg.setAttribute("aria-hidden", "true");

  const ring = svgElement("circle", "hud-wayfinder-ring", svg);
  ring.setAttribute("cx", "11");
  ring.setAttribute("cy", "11.5");
  ring.setAttribute("r", "8.6");
  ring.setAttribute("fill", "#fffaf2");
  ring.setAttribute("stroke", "#47321f");
  ring.setAttribute("stroke-width", "1.7");

  // Golden compass north pointer
  const north = svgElement("path", "hud-wayfinder-north", svg);
  north.setAttribute("d", "M 11 1.2 L 13.1 4.8 L 8.9 4.8 Z");
  north.setAttribute("fill", "#f6cf4f");
  north.setAttribute("stroke", "#47321f");
  north.setAttribute("stroke-width", "1.2");
  north.setAttribute("stroke-linejoin", "round");

  // Main golden paw pad
  const pad = svgElement("path", "hud-wayfinder-pad", svg);
  pad.setAttribute(
    "d",
    "M 11 10.6 C 13.3 10.6 14.9 12.2 14.7 14.1 C 14.5 15.6 13.2 16.4 11 16.0 " +
      "C 8.8 16.4 7.5 15.6 7.3 14.1 C 7.1 12.2 8.7 10.6 11 10.6 Z",
  );
  pad.setAttribute("fill", "#f6cf4f");
  pad.setAttribute("stroke", "#47321f");
  pad.setAttribute("stroke-width", "1.3");
  pad.setAttribute("stroke-linejoin", "round");

  // Three golden toe beans
  const toes: readonly [string, string, string, string][] = [
    ["7.4", "9.2", "1.55", "1.95"],
    ["11", "7.8", "1.6", "2.05"],
    ["14.6", "9.2", "1.55", "1.95"],
  ];
  for (const [cx, cy, rx, ry] of toes) {
    const toe = svgElement("ellipse", "hud-wayfinder-toe", svg);
    toe.setAttribute("cx", cx);
    toe.setAttribute("cy", cy);
    toe.setAttribute("rx", rx);
    toe.setAttribute("ry", ry);
    toe.setAttribute("fill", "#f6cf4f");
    toe.setAttribute("stroke", "#47321f");
    toe.setAttribute("stroke-width", "1.2");
  }

  return svg;
}

/** Hand-inked SVG pastel-gold butterfly badge icon for Maddie's thought bubble. */
export function butterflyBadgeIcon(): SVGSVGElement {
  const svg = svgElement("svg", "maddie-hint-butterfly");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");

  const upperLeft = svgElement("path", "maddie-hint-wing", svg);
  upperLeft.setAttribute("d", "M 9.6 9.8 C 7.2 5.0 2.5 4.2 2.2 7.8 C 2.0 10.6 5.5 11.8 9.6 10.6 Z");
  upperLeft.setAttribute("fill", "#f7c948");
  upperLeft.setAttribute("stroke", "#47321f");
  upperLeft.setAttribute("stroke-width", "1.25");
  upperLeft.setAttribute("stroke-linejoin", "round");

  const upperRight = svgElement("path", "maddie-hint-wing", svg);
  upperRight.setAttribute(
    "d",
    "M 10.4 9.8 C 12.8 5.0 17.5 4.2 17.8 7.8 C 18.0 10.6 14.5 11.8 10.4 10.6 Z",
  );
  upperRight.setAttribute("fill", "#f7c948");
  upperRight.setAttribute("stroke", "#47321f");
  upperRight.setAttribute("stroke-width", "1.25");
  upperRight.setAttribute("stroke-linejoin", "round");

  const lowerLeft = svgElement("path", "maddie-hint-wing", svg);
  lowerLeft.setAttribute(
    "d",
    "M 9.6 10.8 C 5.8 11.2 4.2 14.6 6.4 16.0 C 8.0 17.0 9.6 15.0 9.6 12.4 Z",
  );
  lowerLeft.setAttribute("fill", "#fff3b0");
  lowerLeft.setAttribute("stroke", "#47321f");
  lowerLeft.setAttribute("stroke-width", "1.2");
  lowerLeft.setAttribute("stroke-linejoin", "round");

  const lowerRight = svgElement("path", "maddie-hint-wing", svg);
  lowerRight.setAttribute(
    "d",
    "M 10.4 10.8 C 14.2 11.2 15.8 14.6 13.6 16.0 C 12.0 17.0 10.4 15.0 10.4 12.4 Z",
  );
  lowerRight.setAttribute("fill", "#fff3b0");
  lowerRight.setAttribute("stroke", "#47321f");
  lowerRight.setAttribute("stroke-width", "1.2");
  lowerRight.setAttribute("stroke-linejoin", "round");

  const body = svgElement("ellipse", "maddie-hint-butterfly-body", svg);
  body.setAttribute("cx", "10");
  body.setAttribute("cy", "10.8");
  body.setAttribute("rx", "1.25");
  body.setAttribute("ry", "4.2");
  body.setAttribute("fill", "#47321f");

  const antennae = svgElement("path", "maddie-hint-antennae", svg);
  antennae.setAttribute("d", "M 9.4 6.8 Q 8.0 3.8 6.8 3.2 M 10.6 6.8 Q 12.0 3.8 13.2 3.2");
  antennae.setAttribute("fill", "none");
  antennae.setAttribute("stroke", "#47321f");
  antennae.setAttribute("stroke-width", "1.1");
  antennae.setAttribute("stroke-linecap", "round");

  return svg;
}
