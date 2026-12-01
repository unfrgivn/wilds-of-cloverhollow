import "./journal-world-atlas-detail.css";
import { element, setAttribute, setStyle } from "./dom";
import {
  ATLAS_MASTERED_TITLE, ATLAS_STAR_GEM_BY_AREA, atlasAreaGemStatus, biomeSkyLabel,
  buildAtlasAreaSpotlight, isAtlasAreaMastered, makeAtlasButton,
  type AtlasAreaGemStatus, type AtlasSpotlightHandlers,
} from "./journal-world-atlas-spot";
import type { JukeboxTrack } from "../core/music";
import type { WorldAtlasEntry, WorldAtlasSummary } from "../core/world-atlas";

export {
  ATLAS_STAR_GEM_BY_AREA, atlasAreaGemStatus, biomeSkyLabel, buildAtlasAreaSpotlight,
  isAtlasAreaMastered, makeAtlasButton, type AtlasAreaGemStatus, type AtlasSpotlightHandlers,
};

const SVG_NS = "http://www.w3.org/2000/svg";

/** Hand-inked #47321f inline SVG storybook compass-rose emblem (zero <text>). */
export const WORLD_ATLAS_COMPASS_MARKUP =
  '<circle cx="16" cy="16" r="12.5" fill="#f7e3b6" stroke="#47321f" stroke-width="1.9"/>' +
  '<circle cx="16" cy="16" r="9.6" fill="#fffaf0" stroke="#47321f" stroke-width="1.3"/>' +
  '<path d="M 16 5.4 L 18.7 13.3 L 26.6 16 L 18.7 18.7 L 16 26.6 L 13.3 18.7 ' +
  'L 5.4 16 L 13.3 13.3 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.25" ' +
  'stroke-linejoin="round"/>' +
  '<path d="M 16 6.2 L 18.2 15.8 L 16 14.5 L 13.8 15.8 Z" fill="#e06f6b" ' +
  'stroke="#47321f" stroke-width="1.05" stroke-linejoin="round"/>' +
  '<path d="M 16 25.8 L 18.2 16.2 L 16 17.5 L 13.8 16.2 Z" fill="#7ec47f" ' +
  'stroke="#47321f" stroke-width="1.05" stroke-linejoin="round"/>' +
  '<circle cx="16" cy="16" r="2.1" fill="#fffaf0" stroke="#47321f" stroke-width="1.2"/>';

export function makeAtlasCompassSvg(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = WORLD_ATLAS_COMPASS_MARKUP;
  return svg;
}

export function atlasRenderSignature(
  summary: WorldAtlasSummary, filter: string, spotlightId: string | null,
  playingTrack: JukeboxTrack | null, visitedKey = "", gemsKey = "",
): string {
  const lands = summary.lands
    .map((l) => `${l.landId}:${l.revealed ? 1 : 0}:${l.areaCount}`).join(",");
  const rows = summary.entries
    .map((e) => {
      const calmed = e.critters.filter((c) => c.calmed).length;
      return `${e.id}:${e.revealed ? 1 : 0}:${e.isCurrent ? 1 : 0}:` +
        `${e.puzzlesSolved}/${e.puzzlesTotal}:${calmed}/${e.critters.length}:${e.trackTitle}`;
    }).join("|");
  return `${filter}::${spotlightId ?? ""}::${playingTrack ?? ""}::${visitedKey}::${gemsKey}::` +
    `${summary.revealedCount}/${summary.totalCount}::${lands}::${rows}`;
}

export function buildAtlasAreaCard(
  entry: WorldAtlasEntry, onInspect: (entry: WorldAtlasEntry) => void,
  visited = false, foundGemIds?: ReadonlySet<string>,
): HTMLElement {
  const isVisited = entry.revealed && (visited || entry.isCurrent);
  const mastered = isAtlasAreaMastered(entry, foundGemIds);
  const cls = !entry.revealed ? "is-unrevealed" : entry.isCurrent ? "is-current" : "is-revealed";
  const card = element("article",
    `journal-world-atlas-item ${cls}${isVisited ? " is-visited" : ""}`);
  card.classList.toggle("is-mastered", mastered);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-area", entry.id); setAttribute(card, "data-land", entry.landId);
  setAttribute(card, "data-current", String(entry.isCurrent));
  setAttribute(card, "data-revealed", String(entry.revealed));
  if (isVisited) setAttribute(card, "data-visited", "true");
  if (mastered) setAttribute(card, "data-mastered", "true");
  if (entry.revealed) setStyle(card, "border-left-color", entry.accent);
  const top = element("div", "journal-world-atlas-row-top", card);
  const nameWrap = element("div", "journal-world-atlas-name-wrap", top);
  element("span", "journal-world-atlas-name", nameWrap).textContent = entry.name;
  if (entry.revealed && entry.isCurrent) {
    element("span", "journal-world-atlas-here", nameWrap).textContent = "★ Here";
  } else if (isVisited) {
    element("span", "journal-world-atlas-visited", nameWrap).textContent = "✓ Visited";
  }
  const landCls = entry.revealed ? "journal-world-atlas-land" : "journal-world-atlas-land is-fog";
  element("span", landCls, top).textContent = entry.revealed ? entry.landName : "Uncharted";
  if (!entry.revealed) {
    element("p", "journal-world-atlas-fog", card).textContent =
      "Explore further along Cloverhollow's trails to chart this area!";
    return card;
  }
  const visitedAria = isVisited ? ", visited" : "";
  const masteredAria = mastered ? ", 100% mastered" : "";
  setAttribute(card, "aria-label",
    `${entry.name}, ${entry.landName}${visitedAria}${masteredAria}. ` +
      "Press Enter to inspect area field card.");
  card.title = `Inspect ${entry.name} (${entry.landName})` +
    `${isVisited ? " · Visited" : ""}${mastered ? " · ★ Mastered" : ""}`;
  card.addEventListener("click", () => onInspect(entry));
  const tags = element("div", "journal-world-atlas-tags", card);
  const addTag = (tagCls: string, text: string): void => {
    element("span", `journal-world-atlas-tag ${tagCls}`, tags).textContent = text;
  };
  if (entry.hasRestSpot) addTag("is-rest", "☕ Rest");
  if (entry.hasBusStop) addTag("is-bus", "🚌 Bus");
  if (entry.puzzlesTotal > 0) {
    const pCls = entry.puzzlesSolved >= entry.puzzlesTotal ? "is-puzzle is-done" : "is-puzzle";
    addTag(pCls, `🧩 ${entry.puzzlesSolved}/${entry.puzzlesTotal}`);
  }
  if (entry.critters.length > 0) {
    const calmed = entry.critters.filter((c) => c.calmed).length;
    const done = calmed >= entry.critters.length;
    addTag(done ? "is-critters is-done" : "is-critters",
      `${done ? "✓" : "🐾"} ${calmed}/${entry.critters.length}`);
  }
  const gem = atlasAreaGemStatus(entry.id, foundGemIds);
  if (gem !== null) addTag(gem === "found" ? "is-gem is-done" : "is-gem",
    gem === "found" ? "✓ Star Gem" : "💎 Star Gem");
  if (mastered) {
    const mTag = element("span", "journal-world-atlas-tag is-mastered", tags);
    setAttribute(mTag, "data-atlas-mastered", "true");
    mTag.title = ATLAS_MASTERED_TITLE; mTag.textContent = "★ Mastered";
  }
  addTag("is-music", `♪ ${entry.trackTitle}`);
  const cue = element("span", "journal-world-atlas-inspect", tags);
  setAttribute(cue, "aria-hidden", "true"); cue.textContent = "Inspect ›";
  return card;
}
