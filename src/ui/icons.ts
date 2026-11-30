import type { FeelingId } from "../core";

export { keepsakeIcon, keepsakeMarkup } from "./icons-keepsakes";

// Small icons drawn in code in the sticker style (warm-brown ink, soft
// fills), shared by the journal and the battle. Each is SVG markup for a
// 0 0 20 20 viewBox.

// A gold coin: Fae's coins.
export const coinMarkup =
  '<circle cx="10" cy="10" r="8.2" fill="#f2c94c" stroke="#47321f" stroke-width="1.4"/>' +
  '<circle cx="10" cy="10" r="4.6" fill="none" stroke="#c48a1c" stroke-width="1.3"/>';
// A chocolate-chip cookie: Fae's snacks, and a hungry critter's feeling.
export const cookieMarkup =
  '<circle cx="10" cy="10" r="8.2" fill="#dba468" stroke="#47321f" stroke-width="1.4"/>' +
  '<circle cx="7" cy="7.6" r="1.5" fill="#6b4226"/>' +
  '<circle cx="12.8" cy="7" r="1.3" fill="#6b4226"/>' +
  '<circle cx="11.4" cy="12.6" r="1.5" fill="#6b4226"/>' +
  '<circle cx="6.6" cy="12.8" r="1.1" fill="#6b4226"/>';
// An orange arcade ticket with notched ends: Fae's tickets (spec 9.1).
export const ticketMarkup =
  '<path d="M2 5.2 L18 5.2 L18 8.2 A1.8 1.8 0 0 0 18 11.8 L18 14.8 L2 14.8 L2 11.8 ' +
  'A1.8 1.8 0 0 0 2 8.2 Z" fill="#f4a259" stroke="#47321f" stroke-width="1.4" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M7 7.4 L7 12.6" stroke="#47321f" stroke-width="1" stroke-dasharray="1.2 1.2"/>' +
  '<path d="M11.6 7.6 L12.4 9.3 L14.2 9.5 L12.9 10.7 L13.2 12.5 L11.6 11.6 L10 12.5 ' +
  'L10.3 10.7 L9 9.5 L10.8 9.3 Z" fill="#fff3c4" stroke="#47321f" stroke-width=".8" ' +
  'stroke-linejoin="round"/>';

// What a chaos critter feels (spec 8.1): zoomy a lightning bolt, curious a
// question mark, bored a flat little face, grumpy a storm cloud, and hungry
// the snack it wants.
export const feelingMarkup: Record<FeelingId, string> = {
  zoomy: '<path d="M11.6 1.6 L4.4 11 L9.2 11 L7.6 18.4 L15.6 8.2 L10.6 8.2 Z" ' +
    'fill="#f6cf4f" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>',
  curious: '<circle cx="10" cy="10" r="8.4" fill="#addbd8" stroke="#47321f" stroke-width="1.4"/>' +
    '<path d="M7.2 7.6 C7.2 4.2 12.8 4.2 12.8 7.4 C12.8 9.6 10 9.8 10 12.2" fill="none" ' +
    'stroke="#47321f" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="10" cy="15" r="1.2" fill="#47321f"/>',
  bored: '<circle cx="10" cy="10" r="8.4" fill="#f3ecda" stroke="#47321f" stroke-width="1.4"/>' +
    '<path d="M5.6 8.4 L8.4 8.4 M11.6 8.4 L14.4 8.4 M6.8 13.4 L13.2 13.4" fill="none" ' +
    'stroke="#47321f" stroke-width="1.6" stroke-linecap="round"/>',
  grumpy: '<path d="M4.6 13.6 C1.4 13.6 1.4 9 4.8 8.8 C5 5.2 10 4 11.8 6.8 C14.4 5.2 18 7.2 ' +
    '16.8 10.4 C19 11.4 18 13.6 16 13.6 Z" fill="#b6bfd6" stroke="#47321f" stroke-width="1.4" ' +
    'stroke-linejoin="round"/>' +
    '<path d="M10.8 13.6 L9 16.4 L11 16.4 L9.4 19" fill="none" stroke="#e0a43a" ' +
    'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  hungry: cookieMarkup,
};

// A heart, for a feeling answered.
export const heartMarkup =
  '<path d="M10 17.2 C3.6 12.6 1.8 9.6 2.6 6.6 C3.6 3.4 7.6 2.8 10 6 C12.4 2.8 16.4 3.4 17.4 6.6 ' +
  'C18.2 9.6 16.4 12.6 10 17.2 Z" fill="#ef8fa6" stroke="#47321f" stroke-width="1.4" ' +
  'stroke-linejoin="round"/>';

// A faceted amethyst Star Gem (collectibles_candy_gems.png): pastel lavender
// facets, warm-brown ink outline, and a crisp white star glint.
export const gemMarkup =
  '<polygon points="6.2,3.4 13.8,3.4 17.6,8.2 10,17.4 2.4,8.2" fill="#c8a8f0"/>' +
  '<polygon points="6.2,3.4 13.8,3.4 12.6,8.2 7.4,8.2" fill="#efe2ff"/>' +
  '<polygon points="2.4,8.2 6.2,3.4 7.4,8.2" fill="#dfc4fa"/>' +
  '<polygon points="13.8,3.4 17.6,8.2 12.6,8.2" fill="#b490e6"/>' +
  '<polygon points="2.4,8.2 7.4,8.2 10,17.4" fill="#b996e9"/>' +
  '<polygon points="12.6,8.2 17.6,8.2 10,17.4" fill="#9c7ad8"/>' +
  '<path d="M2.8 8.2 H17.2 M7.4 8.2 L10 17 M12.6 8.2 L10 17" ' +
  'stroke="#7f5db8" stroke-width="0.7" fill="none"/>' +
  '<polygon points="6.2,3.4 13.8,3.4 17.6,8.2 10,17.4 2.4,8.2" fill="none" ' +
  'stroke="#5B3530" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M6.2 4.6 L6.8 5.9 L8.1 6.5 L6.8 7.1 L6.2 8.4 L5.6 7.1 L4.3 6.5 L5.6 5.9 Z" ' +
  'fill="#ffffff"/>';

export const gemIconSvg = `<svg viewBox="0 0 20 20" aria-hidden="true">${gemMarkup}</svg>`;

/** An icon as an SVG element (decoration: hidden from screen readers). */
export function icon(markup: string, className: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup; return svg;
}
