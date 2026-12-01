import { element, setAttribute, setStyle } from "./dom";
import { gemMarkup } from "./icons";
import { cycleIndex } from "./journal-nav";
import type { StarGemEntry } from "../core/journal";

const svgNamespace = "http://www.w3.org/2000/svg";

export type GemLedgerFilter = "all" | "found" | "hidden";
export const GEM_LEDGER_FILTERS: readonly GemLedgerFilter[] = ["all", "found", "hidden"];

/** Cycles the active Star Gem Ledger filter pill forward or backward with wrap-around. */
export function stepGemLedgerFilter(current: GemLedgerFilter, delta: -1 | 1): GemLedgerFilter {
  const idx = GEM_LEDGER_FILTERS.indexOf(current);
  return GEM_LEDGER_FILTERS[cycleIndex(idx, GEM_LEDGER_FILTERS.length, delta)] ?? "all";
}

/** Filters Star Gem entries by the active Star Gem Ledger filter pill. */
export function filterStarGems<T extends { found: boolean }>(
  gems: readonly T[], filter: GemLedgerFilter,
): T[] {
  if (filter === "found") return gems.filter((entry) => entry.found);
  if (filter === "hidden") return gems.filter((entry) => !entry.found);
  return [...gems];
}

/** Friendly empty-state copy when a filtered Star Gem pool has zero matches. */
export function emptyGemFilterMessage(filter: GemLedgerFilter): string {
  if (filter === "found")
    return "No Star Gems found yet — follow Grandpa Barnaby's field hints across Cloverhollow!";
  if (filter === "hidden")
    return "★ All 7 Valley Star Gems found — none left hidden anywhere in Cloverhollow!";
  return "No Star Gems recorded in this ledger yet.";
}

export function createHeaderEmblem(): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", "journal-gems-emblem"); svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = gemMarkup;
  return svg;
}

/** Builds a faceted jewel-tinted or muted-silhouette SVG icon with zero `<text>` nodes. */
export function createStarGemIcon(color: string, found: boolean): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", found ? "journal-gem-svg is-found" : "journal-gem-svg is-missing");
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = found
    ? `<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" fill="${color}"/>` +
      '<polygon points="8.6,4.6 19.4,4.6 17.6,11.4 10.4,11.4" fill="#ffffff" opacity="0.46"/>' +
      '<polygon points="3.2,11.4 8.6,4.6 10.4,11.4" fill="#ffffff" opacity="0.24"/>' +
      '<polygon points="19.4,4.6 24.8,11.4 17.6,11.4" fill="#47321f" opacity="0.14"/>' +
      '<polygon points="3.2,11.4 10.4,11.4 14,24.4" fill="#47321f" opacity="0.08"/>' +
      '<polygon points="17.6,11.4 24.8,11.4 14,24.4" fill="#47321f" opacity="0.22"/>' +
      '<path d="M3.8 11.4 H24.2 M10.4 11.4 L14 23.8 M17.6 11.4 L14 23.8" ' +
      'stroke="#47321f" stroke-opacity="0.34" stroke-width="0.9" fill="none"/>' +
      '<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" fill="none" ' +
      'stroke="#47321f" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M8.8 6.4 L9.6 8.3 L11.5 9.1 L9.6 9.9 L8.8 11.8 L8 9.9 L6.1 9.1 L8 8.3 Z" ' +
      'fill="#ffffff"/>'
    : '<polygon points="8.6,4.6 19.4,4.6 24.8,11.4 14,24.4 3.2,11.4" ' +
      'fill="#e9dec7" stroke="#47321f" stroke-opacity="0.52" stroke-width="1.6" ' +
      'stroke-dasharray="2.4 2" stroke-linejoin="round"/>' +
      '<polygon points="8.6,4.6 19.4,4.6 17.6,11.4 10.4,11.4" fill="#f7f0e0" opacity="0.72"/>' +
      '<path d="M11.6 10.4 C11.6 7.8 16.4 7.8 16.4 10.3 C16.4 12.1 14 12.3 14 14.3" ' +
      'fill="none" stroke="#6b5239" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="14" cy="17.2" r="1.2" fill="#6b5239"/>';
  return svg;
}

export function makeGemButton(cls: string, ariaLabel: string, text: string): HTMLButtonElement {
  const btn = element("button", cls); btn.type = "button";
  setAttribute(btn, "aria-label", ariaLabel); btn.textContent = text;
  return btn;
}

export function gemGridColumns(grid: HTMLElement): number {
  if (typeof window === "undefined") return 2;
  const raw = window.getComputedStyle(grid).gridTemplateColumns.trim();
  if (raw !== "" && raw !== "none" && !raw.includes("("))
    return Math.max(1, raw.split(/\s+/).length);
  return window.innerWidth <= 560 ? 1 : 2;
}

export function buildGemTile(entry: StarGemEntry): HTMLDivElement {
  const cls = entry.found ? "journal-gem-tile is-found" : "journal-gem-tile is-missing";
  const tile = element("div", cls); tile.tabIndex = 0; setAttribute(tile, "role", "listitem");
  const ariaLabel = entry.found
    ? `${entry.name} (${entry.areaName}) — Found: ${entry.foundNote}`
    : `Undiscovered Star Gem (${entry.areaName}) — Not yet found: ${entry.hint}`;
  setAttribute(tile, "aria-label", ariaLabel);
  tile.title = entry.found
    ? `${entry.name} (${entry.areaName})`
    : `Undiscovered Star Gem · ${entry.areaName}`;
  setAttribute(tile, "data-gem", entry.id); setAttribute(tile, "data-found", String(entry.found));
  const iconWrap = element("div", "journal-gem-icon-wrap");
  if (entry.found) setStyle(iconWrap, "border-color", entry.color);
  iconWrap.append(createStarGemIcon(entry.color, entry.found));
  const copy = element("div", "journal-gem-copy");
  const top = element("div", "journal-gem-top");
  const name = element("span", "journal-gem-name");
  if (entry.found) {
    name.textContent = `${entry.name} ★`;
    const area = element("span", "journal-gem-area"); area.textContent = entry.areaName;
    top.append(name, area);
  } else {
    name.textContent = `Undiscovered · ${entry.areaName}`; top.append(name);
  }
  const note = element("p", entry.found ? "journal-gem-note" : "journal-gem-note is-hint");
  note.textContent = entry.found ? entry.foundNote : entry.hint;
  copy.append(top, note);
  tile.append(iconWrap, copy);
  return tile;
}

/** Accessible label and hover tooltip for an interactive Rainbow Geode jump pip. */
export function geodePipLabel(entry: Pick<StarGemEntry, "name" | "areaName" | "found">): string {
  return entry.found
    ? `${entry.name} (${entry.areaName}) — Jump to Star Gem`
    : `Undiscovered Star Gem (${entry.areaName}) — Jump to hint`;
}

export function buildGeodePip(
  entry: StarGemEntry, onSelect?: (id: string) => void,
): HTMLButtonElement {
  const cls = entry.found ? "journal-gems-geode-pip is-found" : "journal-gems-geode-pip is-missing";
  const pip = element("button", cls);
  pip.type = "button";
  const label = geodePipLabel(entry);
  setAttribute(pip, "aria-label", label);
  pip.title = label;
  setAttribute(pip, "data-gem", entry.id); setAttribute(pip, "data-found", String(entry.found));
  const dot = element("span", "journal-gems-geode-dot", pip);
  setAttribute(dot, "aria-hidden", "true");
  if (entry.found) setStyle(dot, "background-color", entry.color);
  pip.addEventListener("click", () => onSelect?.(entry.id));
  return pip;
}

export type GeodePipFocusable = { focus: (options?: FocusOptions) => void };
export type GeodePipStrip = {
  contains: (node: unknown) => boolean;
  querySelectorAll: (selector: string) => Iterable<GeodePipFocusable>;
};

const isDomStrip = (geode: HTMLElement | GeodePipStrip): geode is HTMLElement =>
  typeof HTMLElement !== "undefined" && geode instanceof HTMLElement;

/** Steps horizontal roving keyboard focus across Rainbow Geode jump pips. */
export function stepGeodePipFocus(
  geode: HTMLElement | GeodePipStrip, active: Element | GeodePipFocusable | null, key: string,
): boolean {
  if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") return false;
  let pips: GeodePipFocusable[];
  if (isDomStrip(geode)) {
    if (!(active instanceof HTMLButtonElement) || !geode.contains(active)) return false;
    pips = [...geode.querySelectorAll<HTMLButtonElement>(".journal-gems-geode-pip")];
  } else {
    if (active === null || !geode.contains(active)) return false;
    pips = [...geode.querySelectorAll(".journal-gems-geode-pip")];
  }
  const idx = pips.findIndex((pip) => pip === active);
  if (idx < 0 || pips.length === 0) return false;
  const next = key === "Home" ? 0 : key === "End" ? pips.length - 1
    : cycleIndex(idx, pips.length, key === "ArrowRight" ? 1 : -1);
  pips[next]?.focus({ preventScroll: true });
  return true;
}
