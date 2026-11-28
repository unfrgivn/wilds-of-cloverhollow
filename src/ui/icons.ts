import type { FeelingId, KeepsakeId } from "../core";
import { svgElement } from "./dom";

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
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

// Hand-crafted 48x48 storybook keepsake charms (warm #47321f ink outlines,
// zero text nodes) matching Fae's Clubhouse keepsakes.
export const keepsakeMarkup: Record<KeepsakeId, string> = {
  "star-crystal":
    '<polygon points="14,40 10,25 16,17 22,26 20,40" fill="#89dfd0" stroke="#47321f" ' +
    'stroke-width="2.2" stroke-linejoin="round"/>' +
    '<polygon points="27,40 28,25 34,19 38,28 33,40" fill="#9cd9ec" stroke="#47321f" ' +
    'stroke-width="2.2" stroke-linejoin="round"/>' +
    '<polygon points="18,41 16,22 24,7 32,22 30,41" fill="#67d5c4" stroke="#47321f" ' +
    'stroke-width="2.3" stroke-linejoin="round"/>' +
    '<polygon points="24,10 28.5,22 24,36 21.5,22" fill="#e8fff9" opacity="0.72"/>' +
    '<path d="M24 16 L25.8 21 L30.5 22.8 L25.8 24.5 L24 29.5 L22.2 24.5 L17.5 22.8 ' +
    'L22.2 21 Z" fill="#fff4b8" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>',
  "star-pin":
    '<polygon points="18,31 13,43 19.5,39.5 23.5,43 23.5,32" fill="#e87594" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<polygon points="30,31 35,43 28.5,39.5 24.5,43 24.5,32" fill="#e87594" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="21.5" r="14.5" fill="#fcefc8" stroke="#47321f" stroke-width="2.4"/>' +
    '<circle cx="24" cy="21.5" r="11.5" fill="none" stroke="#e4b448" stroke-width="1.6"/>' +
    '<polygon points="24,11.5 26.8,17.7 33.5,18.4 28.4,22.9 29.9,29.6 24,26.1 ' +
    '18.1,29.6 19.6,22.9 14.5,18.4 21.2,17.7" fill="#f8c846" stroke="#47321f" ' +
    'stroke-width="1.9" stroke-linejoin="round"/>' +
    '<ellipse cx="17.5" cy="14.5" rx="3" ry="1.6" transform="rotate(-30 17.5 14.5)" ' +
    'fill="#ffffff" opacity="0.8"/>',
  "star-geode":
    '<path d="M24 9 C36 9 41 18 39 29 C37 38 31 41 24 41 C16 41 10 36 9 27 ' +
    'C8 17 14 9 24 9 Z" fill="#c7b299" stroke="#47321f" stroke-width="2.4" ' +
    'stroke-linejoin="round"/>' +
    '<ellipse cx="24" cy="25.5" rx="11.5" ry="12.2" fill="#faf2e0" stroke="#7d6654" ' +
    'stroke-width="1.6"/>' +
    '<ellipse cx="24" cy="25.5" rx="8.6" ry="9.2" fill="#d8b8ff" stroke="#5b4374" ' +
    'stroke-width="1.5"/>' +
    '<polygon points="17,26 24,18 31,26 24,33" fill="#9cf2eb" opacity="0.72"/>' +
    '<polygon points="21,29 27,22 30,29 24,34" fill="#ffe48f" opacity="0.78"/>' +
    '<polygon points="21,19.8 23,22 21,24.2 19,22" fill="#ffffff"/>' +
    '<polygon points="26.5,22 29,24.5 26.5,27 24,24.5" fill="#ffffff"/>' +
    '<polygon points="23,27 24.8,29 23,31 21.2,29" fill="#ffffff"/>',
  "moon-feather":
    '<path d="M14 39 C13 27 18 14 33 8 C37 17 34 29 24 36 C21 38 17 39 14 39 Z" ' +
    'fill="#c4dcff" stroke="#47321f" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<path d="M17 35 C17 26 21 16 32 10 C34 16 32 24 25 31 Z" fill="#f0f7ff" ' +
    'opacity="0.7"/>' +
    '<path d="M12 42 Q21 27 32 11" fill="none" stroke="#47321f" stroke-width="2.2" ' +
    'stroke-linecap="round"/>' +
    '<circle cx="28.4" cy="16" r="3.4" fill="#ffe694"/>' +
    '<circle cx="29.8" cy="15.1" r="2.5" fill="#c4dcff"/>' +
    '<path d="M22 26 L17 23 M25 22 L31 22" stroke="#47321f" stroke-width="1.4" ' +
    'stroke-linecap="round" opacity="0.5"/>',
  "taco-badge":
    '<path d="M11 28 C10 18 17 14 21 18 C23 13 30 13 31 18 C35 15 39 20 37 28 Z" ' +
    'fill="#7fd19c" stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<circle cx="18" cy="21" r="2.8" fill="#e87594" stroke="#47321f" stroke-width="1.4"/>' +
    '<circle cx="25" cy="19" r="2.8" fill="#e87594" stroke="#47321f" stroke-width="1.4"/>' +
    '<circle cx="31" cy="22" r="2.8" fill="#e87594" stroke="#47321f" stroke-width="1.4"/>' +
    '<path d="M8 33 C8 19 40 19 40 33 Q24 38 8 33 Z" fill="#f6c95e" stroke="#47321f" ' +
    'stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M12 31 C13 24 35 24 36 31" fill="none" stroke="#fff0a8" stroke-width="2" ' +
    'stroke-linecap="round" opacity="0.75"/>' +
    '<circle cx="17" cy="29" r="1.3" fill="#8a5624" opacity="0.5"/>' +
    '<circle cx="23" cy="32" r="1.3" fill="#8a5624" opacity="0.5"/>' +
    '<circle cx="29" cy="28" r="1.3" fill="#8a5624" opacity="0.5"/>' +
    '<circle cx="33" cy="31" r="1.3" fill="#8a5624" opacity="0.5"/>',
  "clover-wreath":
    '<circle cx="24" cy="23" r="13.5" fill="none" stroke="#47321f" stroke-width="10"/>' +
    '<circle cx="24" cy="23" r="13.5" fill="none" stroke="#7ec682" stroke-width="6.2"/>' +
    '<circle cx="24" cy="23" r="13.5" fill="none" stroke="#b6e7b3" stroke-width="2.6" ' +
    'stroke-dasharray="5 5" stroke-linecap="round"/>' +
    '<circle cx="24" cy="9.5" r="3.6" fill="#ffe37d" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="24" cy="9.5" r="1.3" fill="#fff7cc"/>' +
    '<circle cx="36" cy="17" r="3.4" fill="#f49cb4" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="36" cy="17" r="1.2" fill="#fff7cc"/>' +
    '<circle cx="35.5" cy="30" r="3.4" fill="#d4b6fa" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="35.5" cy="30" r="1.2" fill="#fff7cc"/>' +
    '<circle cx="12.5" cy="30" r="3.4" fill="#ffe37d" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="12.5" cy="30" r="1.2" fill="#fff7cc"/>' +
    '<circle cx="12" cy="17" r="3.4" fill="#d4b6fa" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="12" cy="17" r="1.2" fill="#fff7cc"/>' +
    '<path d="M24 35.5 L17.5 43 L22 41 L24 37 L26 41 L30.5 43 Z" fill="#e8849f" ' +
    'stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<ellipse cx="20.2" cy="36" rx="3.4" ry="2.2" transform="rotate(-18 20.2 36)" ' +
    'fill="#e8849f" stroke="#47321f" stroke-width="1.6"/>' +
    '<ellipse cx="27.8" cy="36" rx="3.4" ry="2.2" transform="rotate(18 27.8 36)" ' +
    'fill="#e8849f" stroke="#47321f" stroke-width="1.6"/>' +
    '<circle cx="24" cy="36" r="2" fill="#fff3c4" stroke="#47321f" stroke-width="1.4"/>',
  "sea-compass":
    '<circle cx="24" cy="8.5" r="4" fill="none" stroke="#47321f" stroke-width="4.4"/>' +
    '<circle cx="24" cy="8.5" r="4" fill="none" stroke="#f0c762" stroke-width="2"/>' +
    '<circle cx="24" cy="26" r="15.5" fill="#f0c762" stroke="#47321f" stroke-width="2.4"/>' +
    '<circle cx="24" cy="26" r="11.6" fill="#89e5db" stroke="#47321f" stroke-width="1.8"/>' +
    '<circle cx="24" cy="26" r="8.8" fill="#c9fbf5" opacity="0.62"/>' +
    '<circle cx="24" cy="17.2" r="1.3" fill="#47321f"/>' +
    '<circle cx="32.8" cy="26" r="1.3" fill="#47321f"/>' +
    '<circle cx="24" cy="34.8" r="1.3" fill="#47321f"/>' +
    '<circle cx="15.2" cy="26" r="1.3" fill="#47321f"/>' +
    '<polygon points="31.4,18.6 25.8,27.8 22.2,24.2" fill="#e87594" stroke="#47321f" ' +
    'stroke-width="1.6" stroke-linejoin="round"/>' +
    '<polygon points="16.6,33.4 22.2,24.2 25.8,27.8" fill="#fce488" stroke="#47321f" ' +
    'stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="26" r="2.3" fill="#fff5cc" stroke="#47321f" stroke-width="1.5"/>' +
    '<path d="M16.4 20.4 A9.4 9.4 0 0 1 22.2 16.4" fill="none" stroke="#ffffff" ' +
    'stroke-width="2.1" stroke-linecap="round" opacity="0.82"/>',
  "alpine-clover":
    '<rect x="9" y="6" width="30" height="36" rx="4.5" fill="#fbf3dc" stroke="#47321f" ' +
    'stroke-width="2.3" stroke-linejoin="round"/>' +
    '<rect x="12.5" y="9.5" width="23" height="29" rx="2.5" fill="none" stroke="#c8ae82" ' +
    'stroke-width="1.3" stroke-dasharray="2.4 2.2"/>' +
    '<path d="M24 23 Q23.5 31 27 36.2" fill="none" stroke="#47321f" stroke-width="2.2" ' +
    'stroke-linecap="round"/>' +
    '<path d="M24 22.5 C20 15.5 21.5 11.5 24 13.5 C26.5 11.5 28 15.5 24 22.5 Z" ' +
    'fill="#86cf84" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M24 22.5 C31 18.5 35 20 33 22.5 C35 25 31 26.5 24 22.5 Z" ' +
    'fill="#72bf74" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M24 22.5 C28 29.5 26.5 33.5 24 31.5 C21.5 33.5 20 29.5 24 22.5 Z" ' +
    'fill="#86cf84" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M24 22.5 C17 26.5 13 25 15 22.5 C13 20 17 18.5 24 22.5 Z" ' +
    'fill="#72bf74" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="22.5" r="1.8" fill="#d9f7be" stroke="#47321f" stroke-width="1.2"/>' +
    '<polygon points="10.5,8.5 17,6.5 15.5,11 9,13" fill="#e8d6f5" stroke="#47321f" ' +
    'stroke-width="1.2" stroke-linejoin="round"/>' +
    '<polygon points="32.5,37 39,35 37.5,39.5 31,41.5" fill="#e8d6f5" stroke="#47321f" ' +
    'stroke-width="1.2" stroke-linejoin="round"/>',
  "star-whistle":
    '<path d="M13 25 C4 17 7 5 20 6 C31 7 32 16 25 21" fill="none" stroke="#47321f" ' +
    'stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M13 25 C4 17 7 5 20 6 C31 7 32 16 25 21" fill="none" stroke="#85a2e3" ' +
    'stroke-width="2.4" stroke-linecap="round"/>' +
    '<circle cx="13.5" cy="27.5" r="3.4" fill="none" stroke="#47321f" stroke-width="2.3"/>' +
    '<path d="M16 25 C16 19 25 18 30 22 L40 22 C42 22 42 27.5 39.5 28.5 L31 30 ' +
    'C31 37 22 40 17 36 C13.5 33 13.5 28 16 25 Z" fill="#f6cc5e" stroke="#47321f" ' +
    'stroke-width="2.3" stroke-linejoin="round"/>' +
    '<path d="M25.5 21.5 L30.5 21.5 L29.5 24.5 L26.5 24.5 Z" fill="#7d521b" ' +
    'stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<path d="M19.5 25 A6 6 0 0 1 25 22.5" fill="none" stroke="#fff9d6" ' +
    'stroke-width="2" stroke-linecap="round"/>' +
    '<polygon points="22.5,26.8 23.8,29.6 26.8,29.9 24.5,31.8 25.2,34.7 22.5,33.1 ' +
    '19.8,34.7 20.5,31.8 18.2,29.9 21.2,29.6" fill="#fff8d4" stroke="#7d521b" ' +
    'stroke-width="1.2" stroke-linejoin="round"/>',
  "loft-sketch":
    '<rect x="7.5" y="7.5" width="30" height="33.5" rx="4" fill="#fbf3dc" stroke="#47321f" ' +
    'stroke-width="2.3" stroke-linejoin="round"/>' +
    '<circle cx="22.5" cy="8.5" r="3.1" fill="#e87594" stroke="#47321f" stroke-width="1.6"/>' +
    '<circle cx="21.5" cy="7.6" r="1" fill="#fff5f8"/>' +
    '<path d="M13 31 L16.5 27.5 M14 33 L18 30.5" stroke="#f6c95e" stroke-width="2.4" ' +
    'stroke-linecap="round"/>' +
    '<path d="M15 27.5 L12.5 24 L17.5 23 Z M21 31.5 L24.5 34 L25.5 29 Z" fill="#e87594" ' +
    'stroke="#47321f" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M15.5 28.5 C17 21.5 22.5 16 29.5 14.5 C28 21.5 22.5 27 15.5 28.5 Z" ' +
    'fill="#c8a8f0" stroke="#47321f" stroke-width="1.9" stroke-linejoin="round"/>' +
    '<circle cx="22.5" cy="21.5" r="2.3" fill="#89dfd0" stroke="#47321f" stroke-width="1.3"/>' +
    '<polygon points="13.5,14.5 14.4,16.5 16.4,17.4 14.4,18.3 13.5,20.3 12.6,18.3 ' +
    '10.6,17.4 12.6,16.5" fill="#ffe37d"/>' +
    '<path d="M35 33 Q34.5 39 37.5 42.5" fill="none" stroke="#47321f" stroke-width="2" ' +
    'stroke-linecap="round"/>' +
    '<circle cx="35" cy="28.8" r="3.4" fill="#86cf84" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="39.2" cy="33" r="3.4" fill="#72bf74" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="35" cy="37.2" r="3.4" fill="#86cf84" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="30.8" cy="33" r="3.4" fill="#72bf74" stroke="#47321f" stroke-width="1.5"/>' +
    '<circle cx="35" cy="33" r="1.5" fill="#d9f7be"/>',
  "aurora-rubbing":
    '<rect x="6.5" y="8" width="35" height="32" rx="5.5" fill="#32386c" stroke="#47321f" ' +
    'stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M9.5 24 C14.5 15 21 20 27 14 C31.5 10 35.5 12 38.5 16" fill="none" ' +
    'stroke="#8ce8d8" stroke-width="5" stroke-linecap="round" opacity="0.72"/>' +
    '<path d="M9.5 28 C16 19 22 25 29 18.5 C33 15 36.5 16.5 39 19.5" fill="none" ' +
    'stroke="#d8b8ff" stroke-width="4.4" stroke-linecap="round" opacity="0.88"/>' +
    '<path d="M11 30.5 C18 24 24 27 31 22 C34.5 19.5 37 20.5 38.8 22.5" fill="none" ' +
    'stroke="#ffe37d" stroke-width="2.6" stroke-linecap="round" opacity="0.9"/>' +
    '<polygon points="14,13 14.9,14.8 16.8,15.6 14.9,16.4 14,18.2 13.1,16.4 ' +
    '11.2,15.6 13.1,14.8" fill="#fff6c4"/>' +
    '<circle cx="24" cy="12" r="1.2" fill="#fff6c4"/>' +
    '<circle cx="35" cy="12.5" r="1.4" fill="#fff6c4"/>' +
    '<path d="M7.5 34.5 Q18 31 25 34 Q33 31.5 40.5 34.5 L40.5 38.5 Q40.5 39.2 39.5 39.2 ' +
    'L8.5 39.2 Q7.5 39.2 7.5 38.5 Z" fill="#e6f2ff" stroke="#47321f" stroke-width="1.4"/>' +
    '<polygon points="14,35 17,27 20,35" fill="#4f746c" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linejoin="round"/>' +
    '<polygon points="22,36 25.5,25.5 29,36" fill="#3f625c" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linejoin="round"/>' +
    '<polygon points="30.5,35.5 33.5,28 36.5,35.5" fill="#4f746c" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linejoin="round"/>',
  "shell-shard":
    '<path d="M18 37 L30 37 L27.5 41 L20.5 41 Z" fill="#f7c8d8" stroke="#47321f" ' +
    'stroke-width="2.1" stroke-linejoin="round"/>' +
    '<path d="M19 37 C11 33 7.5 26 9.5 19 C11.5 14 15.5 12 18.5 13 C20 9.5 24 8.5 24 8.5 ' +
    'C24 8.5 28 9.5 29.5 13 C32.5 12 36.5 14 38.5 19 C40.5 26 37 33 29 37 Z" ' +
    'fill="#ffd9e6" stroke="#47321f" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<path d="M24 36 C19 28 18 19 24 11 C30 19 29 28 24 36 Z" fill="#c7f4ec" opacity="0.78"/>' +
    '<path d="M21 36 C14 29 12 22 15.5 15.5" fill="none" stroke="#d996b2" ' +
    'stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M24 36 L24 12.5" fill="none" stroke="#92c9be" stroke-width="1.6" ' +
    'stroke-linecap="round"/>' +
    '<path d="M27 36 C34 29 36 22 32.5 15.5" fill="none" stroke="#d996b2" ' +
    'stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M31.5 15.5 L33 19.2 L36.8 20.6 L33 22 L31.5 25.8 L30 22 L26.2 20.6 ' +
    'L30 19.2 Z" fill="#fff4b8" stroke="#47321f" stroke-width="1.1" stroke-linejoin="round"/>' +
    '<circle cx="16.5" cy="21" r="1.8" fill="#ffffff" opacity="0.82"/>',
  "festival-ribbon":
    '<polygon points="18.5,27 11.5,42.5 18,39.5 22.5,43 23.5,29" fill="#ee849e" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<polygon points="29.5,27 36.5,42.5 30,39.5 25.5,43 24.5,29" fill="#7fd1a8" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<path d="M24 6.5 L27.5 9.2 L32 8.8 L33.5 13 L37.2 15.5 L36 19.8 L37.8 24 ' +
    'L34.2 26.8 L33.2 31 L28.8 31.2 L24 33.5 L19.2 31.2 L14.8 31 L13.8 26.8 ' +
    'L10.2 24 L12 19.8 L10.8 15.5 L14.5 13 L16 8.8 L20.5 9.2 Z" fill="#f8c846" ' +
    'stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="20" r="8.8" fill="#fff6d4" stroke="#c48a1c" stroke-width="1.6"/>' +
    '<polygon points="24,13.6 25.9,17.8 30.5,18.3 27,21.3 28,25.8 24,23.4 ' +
    '20,25.8 21,21.3 17.5,18.3 22.1,17.8" fill="#ffe37d" stroke="#7d521b" ' +
    'stroke-width="1.4" stroke-linejoin="round"/>' +
    '<ellipse cx="18.5" cy="14.5" rx="2.4" ry="1.3" transform="rotate(-30 18.5 14.5)" ' +
    'fill="#ffffff" opacity="0.8"/>',
};

/** Hand-crafted inline SVG icon for each of Fae's thirteen quest keepsakes. */
export function keepsakeIcon(id: KeepsakeId): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "journal-keepsake-icon die-cut");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = keepsakeMarkup[id];
  return svg;
}

const commandIconMarkup: Readonly<Record<string, string>> = {
  soothe:
    '<path d="M8.5 14.2 V5.2 L16.2 3.4 V12.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<ellipse cx="6.2" cy="14.4" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>' +
    '<ellipse cx="14" cy="12.6" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>',
  play:
    '<ellipse cx="10" cy="13.2" rx="4.4" ry="3.4" fill="#f4b37c" stroke="#47321f" ' +
    'stroke-width="1.4"/>' +
    '<circle cx="5.2" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="6.2" r="2" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="14.8" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>',
  cast:
    '<path d="M3.2 16.6 L11.4 8.4" fill="none" stroke="#47321f" stroke-width="1.8" ' +
    'stroke-linecap="round"/>' +
    '<path d="M13.6 2.6 L14.9 6 L18.4 7.2 L14.9 8.4 L13.6 11.8 L12.3 8.4 ' +
    'L8.8 7.2 L12.3 6 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.2" ' +
    'stroke-linejoin="round"/>',
  juggle:
    '<path d="M3.6 14.2 C5.2 6.8 14.8 6.8 16.4 14.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-dasharray="2 2.2" stroke-linecap="round"/>' +
    '<circle cx="4.6" cy="14.2" r="2.6" fill="#f3a5be" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="5.6" r="2.6" fill="#f6cf4f" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="15.4" cy="14.2" r="2.6" fill="#9bd5cb" stroke="#47321f" stroke-width="1.3"/>',
  recover:
    '<path d="M4.2 15.2 C4.6 7.8 10.2 3.8 16.4 3.8 C15.8 10.2 11.8 15.4 4.2 15.2 Z" ' +
    'fill="#9bd58c" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M4.8 14.8 C8 11.8 11.4 8.8 14.4 6.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M14.8 11.2 L15.6 13 L17.4 13.8 L15.6 14.6 L14.8 16.4 L14 14.6 ' +
    'L12.2 13.8 L14 13 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1" ' +
    'stroke-linejoin="round"/>',
  snack:
    '<path d="M10 6.2 C6.4 5.4 3.8 8.2 4.4 12.2 C5 15.8 7.8 17.6 10 16.4 ' +
    'C12.2 17.6 15 15.8 15.6 12.2 C16.2 8.2 13.6 5.4 10 6.2 Z" ' +
    'fill="#ef8fa6" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 6.2 C10.2 4.2 11.4 3 13 2.8" fill="none" stroke="#47321f" ' +
    'stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M10.4 5.4 C12.2 3.2 14.6 3.4 15.4 5 C13.6 6.2 11.8 6.2 10.4 5.4 Z" ' +
    'fill="#97c982" stroke="#47321f" stroke-width="1.1" stroke-linejoin="round"/>',
  talk:
    '<path d="M3.2 9.4 C3.2 5.8 6.2 3.6 10 3.6 C13.8 3.6 16.8 5.8 16.8 9.4 ' +
    'C16.8 12.8 13.8 15 10 15 L6.8 17 L7.2 14.4 C4.8 13.6 3.2 11.8 3.2 9.4 Z" ' +
    'fill="#fff3c4" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 12.2 C7.8 10.6 7.2 9.4 7.6 8.3 C8.1 7.2 9.2 7.2 10 8.3 ' +
    'C10.8 7.2 11.9 7.2 12.4 8.3 C12.8 9.4 12.2 10.6 10 12.2 Z" fill="#ef8fa6"/>',
  run:
    '<path d="M3.2 8 H12.4 C15.2 8 16.4 5.4 14.4 4.2 C12.8 3.2 11.4 4.4 11.8 5.8" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>' +
    '<path d="M4.8 12.6 H14.8 C17 12.6 17.6 15.2 15.8 16.2 C14.4 17 13 15.8 13.6 14.6" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>',
};

const fallbackCommandMarkup =
  '<path d="M10 2.4 L12.2 7.8 L17.6 10 L12.2 12.2 L10 17.6 L7.8 12.2 L2.4 10 L7.8 7.8 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="1.3" stroke-linejoin="round"/>';

/** Inline SVG icon for a battle command button (`0 0 20 20`). */
export function battleCommandIcon(commandId: string): SVGSVGElement {
  return icon(commandIconMarkup[commandId] ?? fallbackCommandMarkup, "battle-command-icon");
}

const BATTLE_LASSO_LOOP =
  "M8.7 10.72 C7.63 9.42 8.32 7.42 10.4 5.75 C12.49 4.09 15.49 3.14 17.84 3.41 " +
  "C20.19 3.68 21.36 5.1 20.73 6.93 C20.1 8.76 17.82 10.58 15.08 11.44 " +
  "C12.34 12.3 9.76 12.01 8.7 10.72 Z";
const BATTLE_LASSO_TAIL =
  "M8.7 10.72 C6.6 12.3 6.9 14.7 10.35 15.6 C13.95 16.5 13.65 20.1 7.8 19.35";
const BATTLE_LASSO_ARCS: readonly [string, string][] = [
  ["coral", "M8.7 10.72 C7.63 9.42 8.32 7.42 10.4 5.75"],
  ["gold", "M10.4 5.75 C12.49 4.09 15.49 3.14 17.84 3.41"],
  ["mint", "M17.84 3.41 C20.19 3.68 21.36 5.1 20.73 6.93"],
  ["sky", "M20.73 6.93 C20.1 8.76 17.82 10.58 15.08 11.44"],
  ["lavender", "M15.08 11.44 C12.34 12.3 9.76 12.01 8.7 10.72"],
  ["coral", "M8.7 10.72 C7.65 11.51 7.2 12.51 7.44 13.42"],
  ["gold", "M7.44 13.42 C7.69 14.33 8.63 15.15 10.35 15.6"],
  ["mint", "M10.35 15.6 C12.15 16.05 12.98 17.18 12.62 18.09"],
  ["sky", "M12.62 18.09 C12.26 19.01 10.73 19.73 7.8 19.35"],
];
const BATTLE_LASSO_STAR =
  "M6.45 16.42 L7.18 18.05 L8.95 18.24 L7.63 19.43 L7.99 21.17 " +
  "L6.45 20.29 L4.91 21.17 L5.27 19.43 L3.95 18.24 L5.72 18.05 Z";

/** Inline SVG rainbow lasso icon for the Battle Lasso Assist button (`0 0 24 24`). */
export function battleLassoIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-lasso-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const loop = svgElement("path", "battle-lasso-loop");
  loop.setAttribute("d", BATTLE_LASSO_LOOP);
  const tail = svgElement("path", "battle-lasso-tail");
  tail.setAttribute("d", BATTLE_LASSO_TAIL);
  svg.append(loop, tail);
  for (const [band, d] of BATTLE_LASSO_ARCS) {
    const arc = svgElement("path", `battle-lasso-rope battle-lasso-band-${band}`);
    arc.setAttribute("d", d);
    svg.append(arc);
  }
  const knot = svgElement("ellipse", "battle-lasso-knot");
  knot.setAttribute("cx", "8.7");
  knot.setAttribute("cy", "10.72");
  knot.setAttribute("rx", "2.15");
  knot.setAttribute("ry", "1.45");
  knot.setAttribute("transform", "rotate(-22 8.7 10.72)");
  const star = svgElement("path", "battle-lasso-star");
  star.setAttribute("d", BATTLE_LASSO_STAR);
  svg.append(knot, star);
  return svg;
}
