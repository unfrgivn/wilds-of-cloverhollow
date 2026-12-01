import { element } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { assetUrl } from "../platform/assets";
import type { EncoreModifierId } from "../core";

const SVG_NS = "http://www.w3.org/2000/svg";
const TROPHY_IMG_URL = "assets/props/encore-shrine/star-trophy.webp";

export const MODIFIER_SHORT_NAMES: Readonly<Record<EncoreModifierId, string>> = {
  "brisk-breeze": "Brisk Breeze",
  "windup-surge": "Wind-Up Surge",
  "pure-heart": "Pure Heart",
};

/** Adapts the Dream Memory Shrine footer hint for touch, gamepad, and keyboard input. */
export function encoreFooterHint(
  inputMode: HudInputMode = "keyboard",
  touchActive = false,
): string {
  if (touchActive) {
    return "Tap a memory · Tap Star Challenges · Tap Begin Encore";
  }
  if (inputMode === "gamepad") {
    return "D-Pad pick a memory · L/R toggle Star Challenges · A launch · B close";
  }
  return (
    "Arrows/WASD pick a memory · 1/2/3 toggle Star Challenges · Enter/Z launch · Esc close"
  );
}

export function makeEncoreSvg(className: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function starSvg(filled: boolean): SVGSVGElement {
  const dash = filled ? "" : ' stroke-dasharray="2.1 1.6"';
  return makeEncoreSvg(
    "encore-star-svg",
    "0 0 20 20",
    '<path d="M10 1.8 L12.5 6.8 L18 7.6 L14 11.4 L14.9 16.9 L10 14.3 L5.1 16.9 ' +
      `L6 11.4 L2 7.6 L7.5 6.8 Z" fill="${filled ? "#f4c542" : "#efe4c8"}" ` +
      `stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"${dash}/>`,
  );
}

const CUP_D =
  "M 13.2 10.6 H 26.8 V 17.8 C 26.8 21.8 23.8 24.6 20 24.6 C 16.2 24.6 13.2 21.8 13.2 17.8 Z";
const HANDLES_D =
  "M 13.2 12.4 H 10.6 C 9.3 12.4 8.8 14 9.3 16 C 9.8 18.1 11.4 19.2 13.4 19.1 " +
  "M 26.8 12.4 H 29.4 C 30.7 12.4 31.2 14 30.7 16 C 30.2 18.1 28.6 19.2 26.6 19.1";
const BASE_D = "M 18.2 24.4 H 21.8 V 27.4 L 25.4 29.4 V 31.4 H 14.6 V 29.4 L 18.2 27.4 Z";
const STAR_D =
  "M 20 13.4 L 21.1 16.1 L 23.8 17.1 L 21.1 18.1 L 20 20.8 L 18.9 18.1 L 16.2 17.1 L 18.9 16.1 Z";
const TWINKLE_D =
  "M 30.4 7.4 L 31.2 9.3 L 33.1 10.1 L 31.2 10.9 L 30.4 12.8 L 29.6 10.9 L 27.7 10.1 L 29.6 9.3 Z";

/** Creates a hand-inked circular golden trophy-cup SVG emblem (zero SVG text nodes). */
export function bossCrestSvg(won: boolean): SVGSVGElement {
  const op = won ? "" : ' stroke-opacity="0.72"';
  const hDash = won ? "" : ' stroke-dasharray="2.2 1.8"';
  const tw = won
    ? `<path d="${TWINKLE_D}" fill="#ffe878" stroke="#47321f" stroke-width="0.95"/>`
    : "";
  const svg = makeEncoreSvg(
    "encore-boss-crest",
    "0 0 40 40",
    `<path d="${HANDLES_D}" fill="none" stroke="#47321f"${op} stroke-width="1.7" ` +
      `stroke-linecap="round"${hDash}/>` +
      `<path d="${BASE_D}" fill="${won ? "#e6b647" : "#e6d2a4"}" stroke="#47321f"${op} ` +
      'stroke-width="1.5" stroke-linejoin="round"/>' +
      `<path d="${CUP_D}" fill="${won ? "#ffd966" : "#f1dfa9"}" stroke="#47321f"${op} ` +
      'stroke-width="1.6" stroke-linejoin="round"/>' +
      `<path d="${STAR_D}" fill="${won ? "#fff8d6" : "#fff8e0"}" stroke="#47321f"${op} ` +
      `stroke-width="0.95" stroke-linejoin="round"/>${tw}`,
  );
  svg.setAttribute("data-won", String(won));
  return svg;
}

export function makeTrophyImg(className: string): HTMLImageElement {
  const img = element("img", className);
  img.src = assetUrl(TROPHY_IMG_URL);
  img.alt = "";
  img.decoding = "async";
  img.setAttribute("aria-hidden", "true");
  return img;
}
