import { cycleIndex } from "./journal-nav";
import type { MeritRibbonEntry } from "../core/ribbons";

const SVG_NS = "http://www.w3.org/2000/svg";

export type RibbonTapestryFilter = "all" | "earned" | "unearned";

export const RIBBON_TAPESTRY_FILTERS: readonly RibbonTapestryFilter[] = [
  "all",
  "earned",
  "unearned",
];

/** Circularly steps the Valley Merit Ribbons filter forward (+1) or backward (-1). */
export function stepRibbonTapestryFilter(
  current: RibbonTapestryFilter,
  delta: -1 | 1,
): RibbonTapestryFilter {
  const idx = cycleIndex(
    RIBBON_TAPESTRY_FILTERS.indexOf(current),
    RIBBON_TAPESTRY_FILTERS.length,
    delta,
  );
  return RIBBON_TAPESTRY_FILTERS[idx] ?? "all";
}

/** Filters Valley Merit Ribbons entries by All, Earned, or To Earn. */
export function filterMeritRibbons<T extends { earned: boolean }>(
  ribbons: readonly T[],
  filter: RibbonTapestryFilter,
): T[] {
  if (filter === "all") return [...ribbons];
  return filter === "earned"
    ? ribbons.filter((ribbon) => ribbon.earned)
    : ribbons.filter((ribbon) => !ribbon.earned);
}

/** Cozy empty-state message when a filtered Merit Ribbons pool has zero cards. */
export function emptyRibbonFilterMessage(filter: RibbonTapestryFilter): string {
  if (filter === "earned") {
    return "No Merit Ribbons stitched yet — explore Cloverhollow to earn your first ribbon!";
  }
  if (filter === "unearned") {
    return "★ Every Valley Merit Ribbon is stitched — true Cloverhollow Legend!";
  }
  return "No Valley Merit Ribbons available yet.";
}

/** Returns the responsive tapestry column count for a given viewport width. */
export function ribbonGridColumnCount(viewportWidth: number): number {
  return viewportWidth <= 720 ? 2 : 5;
}

export type RibbonNumericProgress = { current: number; total: number; percent: number };

/**
 * Parses multi-step ribbon progress text (e.g. `"5/13"`) into clamped numeric progress.
 * Returns `null` for single-step (`total <= 1`) or non-numeric strings.
 */
export function parseRibbonProgress(progressText: string): RibbonNumericProgress | null {
  const match = /^(\d+)\s*\/\s*(\d+)/.exec(progressText.trim());
  if (match === null) return null;
  const rawCurrent = Number(match[1]);
  const total = Number(match[2]);
  if (!Number.isFinite(rawCurrent) || !Number.isFinite(total) || total <= 1) return null;
  const current = Math.max(0, Math.min(total, rawCurrent));
  return { current, total, percent: Math.round((current / total) * 100) };
}

type RibbonMotif = "heart" | "star" | "gem" | "wave" | "crown";

const ROSETTE_PATH =
  "M 28.2 16 Q 31.5 21.6 25.2 23.2 Q 23.6 29.5 18 26.2 Q 12.4 29.5 10.8 23.2 " +
  "Q 4.5 21.6 7.8 16 Q 4.5 10.4 10.8 8.8 Q 12.4 2.5 18 5.8 " +
  "Q 23.6 2.5 25.2 8.8 Q 31.5 10.4 28.2 16 Z";

const LEFT_TAIL_PATH = "M 11.4 23.4 L 8.4 39.2 L 13.4 35.8 L 17.2 39.2 L 17.8 24.4 Z";
const RIGHT_TAIL_PATH = "M 24.6 23.4 L 27.6 39.2 L 22.6 35.8 L 18.8 39.2 L 18.2 24.4 Z";

function ribbonMotif(ribbon: MeritRibbonEntry): RibbonMotif {
  if (ribbon.id === "encore-star" || ribbon.category === "mastery") return "crown";
  if (ribbon.id === "gem-scholar" || ribbon.id === "puzzle-solver") return "gem";
  if (ribbon.id === "master-angler" || ribbon.id === "starlight-keeper") return "wave";
  if (ribbon.id === "heart-collector" || ribbon.category === "story") return "heart";
  return "star";
}

function motifMarkup(motif: RibbonMotif, fill: string, stroke: string, earned: boolean): string {
  const f = earned ? fill : "none";
  const sw = earned ? "1.15" : "1.35";
  const s = `fill="${f}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"`;
  if (motif === "heart") {
    return (
      `<path d="M 18 20.4 C 14.3 17.8 13.2 15.6 13.2 14.3 C 13.2 12.8 14.4 11.9 15.7 11.9 ` +
      `C 16.7 11.9 17.5 12.5 18 13.3 C 18.5 12.5 19.3 11.9 20.3 11.9 ` +
      `C 21.6 11.9 22.8 12.8 22.8 14.3 C 22.8 15.6 21.7 17.8 18 20.4 Z" ${s}/>`
    );
  }
  if (motif === "gem") {
    return (
      `<polygon points="15.3,12 20.7,12 23,14.9 18,20.5 13,14.9" ${s}/>` +
      `<path d="M 13.5 14.9 H 22.5" stroke="${stroke}" stroke-width="0.95" opacity="0.7"/>`
    );
  }
  if (motif === "wave") {
    return (
      `<path d="M 12.8 15.1 Q 15.4 12.3 18 15.1 T 23.2 15.1 ` +
      `M 13.4 18.6 Q 15.7 16.3 18 18.6 T 22.6 18.6" fill="none" ` +
      `stroke="${earned ? "#47321f" : stroke}" stroke-width="1.55" stroke-linecap="round"/>`
    );
  }
  if (motif === "crown") {
    return (
      `<path d="M 13.2 19.3 L 12.8 13.9 L 15.8 16.1 L 18 12.3 L 20.2 16.1 ` +
      `L 23.2 13.9 L 22.8 19.3 Z" ${s}/>`
    );
  }
  return (
    `<path d="M 18 11.2 L 19.4 14.2 L 22.7 14.6 L 20.2 16.8 L 20.9 20.1 ` +
    `L 18 18.3 L 15.1 20.1 L 15.8 16.8 L 13.3 14.6 L 16.6 14.2 Z" ${s}/>`
  );
}

/** Pure inner SVG markup for a stitched Valley Merit Ribbon rosette (no SVG text nodes). */
export function meritRibbonEmblemMarkup(ribbon: MeritRibbonEntry): string {
  const earned = ribbon.earned;
  const tailAttrs = earned
    ? `fill="${ribbon.color}" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"`
    : 'fill="#e6dac2" stroke="#47321f" stroke-opacity="0.72" stroke-width="1.45" ' +
      'stroke-dasharray="2.3 1.7" stroke-linejoin="round"';
  const foldShadow = earned
    ? '<path d="M 11.4 23.4 L 17.8 24.4 L 17.5 28 L 10.6 27 Z" fill="#47321f" opacity="0.16"/>' +
      '<path d="M 24.6 23.4 L 18.2 24.4 L 18.5 28 L 25.4 27 Z" fill="#47321f" opacity="0.16"/>'
    : "";
  const bodyAttrs = earned
    ? `fill="${ribbon.color}" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"`
    : 'fill="#ece1ca" stroke="#47321f" stroke-opacity="0.74" stroke-width="1.55" ' +
      'stroke-dasharray="2.4 1.8" stroke-linejoin="round"';
  const stitchAttrs = earned
    ? 'stroke="#fffaf0" stroke-opacity="0.88" stroke-width="1.2" ' +
      'stroke-dasharray="2.1 1.8" stroke-linecap="round"'
    : 'stroke="#5a4028" stroke-opacity="0.58" stroke-width="1.15" stroke-dasharray="2 2"';
  const coreAttrs = earned
    ? 'fill="#fffaf0" stroke="#47321f" stroke-width="1.2"'
    : 'fill="#f7f0e0" stroke="#47321f" stroke-opacity="0.62" stroke-width="1.15"';
  const motifFill = earned ? ribbon.color : "#7a5e42";
  const motifStroke = earned ? "#47321f" : "#5a4028";
  return (
    `<path d="${LEFT_TAIL_PATH}" ${tailAttrs}/><path d="${RIGHT_TAIL_PATH}" ${tailAttrs}/>` +
    foldShadow +
    `<path d="${ROSETTE_PATH}" ${bodyAttrs}/>` +
    `<circle cx="18" cy="16" r="8.8" fill="none" ${stitchAttrs}/>` +
    `<circle cx="18" cy="16" r="6.7" ${coreAttrs}/>` +
    motifMarkup(ribbonMotif(ribbon), motifFill, motifStroke, earned)
  );
}

/**
 * Builds a hand-inked stitched rosette medallion SVG with twin notched ribbon tails,
 * dashed needlework ring, and distinct category motif (no SVG text nodes).
 */
export function createMeritRibbonEmblem(ribbon: MeritRibbonEntry): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", `journal-ribbon-svg ${ribbon.earned ? "is-earned" : "is-locked"}`);
  svg.setAttribute("viewBox", "0 0 36 42");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = meritRibbonEmblemMarkup(ribbon);
  return svg;
}

const HEADER_RIBBON: MeritRibbonEntry = {
  id: "valley-legend",
  title: "",
  category: "mastery",
  color: "#eab949",
  description: "",
  progressText: "★ Earned",
  earned: true,
};

/** Builds a decorative golden stitched rosette emblem for headers and banners. */
export function createHeaderRibbonEmblem(className: string): SVGSVGElement {
  const svg = createMeritRibbonEmblem(HEADER_RIBBON);
  svg.setAttribute("class", className);
  return svg;
}
