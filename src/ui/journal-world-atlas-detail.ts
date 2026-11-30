import "./journal-world-atlas-detail.css";
import { element, setAttribute } from "./dom";
import { createJournalMeterBar } from "./journal-meter-bar";
import type { StarGemId } from "../core/journal-keepsakes";
import type { JukeboxTrack } from "../core/music";
import type { WeatherBiome } from "../core/weather";
import type { WorldAtlasEntry, WorldAtlasSummary } from "../core/world-atlas";

const SVG_NS = "http://www.w3.org/2000/svg";
const BIOME_SKY_LABELS: Readonly<Record<WeatherBiome, string>> = {
  indoor: "Cozy Interior", town: "Meadow Sky", woods: "Woodland Sky",
  coast: "Coastal Sky", alpine: "Alpine Sky", enchanted: "Enchanted Sky",
};

/** Maps the 7 Star Gem areas to their canonical StarGemId (`spec.md` §1.2, zero cross-chunk). */
export const ATLAS_STAR_GEM_BY_AREA: Readonly<Record<string, StarGemId>> = {
  park: "gem_park", bay: "gem_bay", trail: "gem_trail", pass: "gem_pass",
  cavern: "gem_cavern", woods: "gem_woods", hills: "gem_hills",
};
export type AtlasAreaGemStatus = "hidden" | "found" | null;

/** Pure zero-DOM Star Gem status resolver for any Cloverhollow World Explorer Atlas area. */
export function atlasAreaGemStatus(
  areaId: string, foundGemIds?: ReadonlySet<string>,
): AtlasAreaGemStatus {
  const gemId = Object.hasOwn(ATLAS_STAR_GEM_BY_AREA, areaId)
    ? ATLAS_STAR_GEM_BY_AREA[areaId] : undefined;
  return gemId === undefined ? null : foundGemIds?.has(gemId) === true ? "found" : "hidden";
}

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

/** Human-friendly storybook sky description for any area weather biome. */
export function biomeSkyLabel(biome: WeatherBiome): string { return BIOME_SKY_LABELS[biome]; }
export function makeAtlasCompassSvg(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = WORLD_ATLAS_COMPASS_MARKUP;
  return svg;
}
export function makeAtlasButton(cls: string, aria: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", aria); btn.textContent = text;
  return btn;
}

export type AtlasSpotlightHandlers = {
  onBack: () => void; onStep: (delta: -1 | 1) => void; onPlayTrack?: (track: JukeboxTrack) => void;
};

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
  const cls = !entry.revealed ? "is-unrevealed" : entry.isCurrent ? "is-current" : "is-revealed";
  const card = element("article",
    `journal-world-atlas-item ${cls}${isVisited ? " is-visited" : ""}`);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-area", entry.id); setAttribute(card, "data-land", entry.landId);
  setAttribute(card, "data-current", String(entry.isCurrent));
  setAttribute(card, "data-revealed", String(entry.revealed));
  if (isVisited) setAttribute(card, "data-visited", "true");
  if (entry.revealed) card.style.borderLeftColor = entry.accent;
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
  setAttribute(card, "aria-label",
    `${entry.name}, ${entry.landName}${visitedAria}. Press Enter to inspect area field card.`);
  card.title = `Inspect ${entry.name} (${entry.landName})${isVisited ? " · Visited" : ""}`;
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
  addTag("is-music", `♪ ${entry.trackTitle}`);
  const cue = element("span", "journal-world-atlas-inspect", tags);
  setAttribute(cue, "aria-hidden", "true"); cue.textContent = "Inspect ›";
  return card;
}

function buildPuzzlesColumn(entry: WorldAtlasEntry): HTMLElement {
  const col = element("div", "journal-atlas-spot-col is-puzzles");
  const head = element("div", "journal-atlas-spot-col-head", col);
  element("h5", "journal-atlas-spot-col-title", head).textContent = "SPATIAL PUZZLES";
  if (entry.puzzles.length > 0) {
    const countText = `${entry.puzzlesSolved}/${entry.puzzlesTotal}`;
    element("span", "journal-atlas-spot-col-count", head).textContent = countText;
    const meter = createJournalMeterBar(head, "emerald", `${entry.name} spatial puzzles solved`);
    meter.root.classList.add("is-inline", "is-shelf");
    meter.update(entry.puzzlesSolved, entry.puzzlesTotal, countText);
  }
  if (entry.puzzles.length === 0) {
    element("p", "journal-atlas-spot-empty", col).textContent = "No spatial puzzles in this area.";
    return col;
  }
  const list = element("div", "journal-atlas-spot-list", col);
  setAttribute(list, "role", "list"); setAttribute(list, "aria-label", "Spatial puzzles");
  for (const puzzle of entry.puzzles) {
    const pCls = puzzle.solved ? "is-solved" : "is-unsolved";
    const row = element("div", `journal-atlas-spot-puzzle ${pCls}`, list);
    setAttribute(row, "role", "listitem"); setAttribute(row, "data-atlas-puzzle", puzzle.id);
    const top = element("div", "journal-atlas-spot-puzzle-top", row);
    element("span", "journal-atlas-spot-puzzle-name", top).textContent =
      `${puzzle.solved ? "✓" : "○"} ${puzzle.title}`;
    element("span", "journal-atlas-spot-puzzle-reward", top).textContent = puzzle.rewardLabel;
    const chips = element("div", "journal-atlas-spot-chips", row);
    for (const mech of puzzle.mechanics)
      element("span", "journal-atlas-spot-chip is-mech", chips).textContent = mech;
  }
  return col;
}

function buildCrittersColumn(entry: WorldAtlasEntry): HTMLElement {
  const col = element("div", "journal-atlas-spot-col is-critters");
  const head = element("div", "journal-atlas-spot-col-head", col);
  element("h5", "journal-atlas-spot-col-title", head).textContent = "WILD CRITTERS";
  if (entry.critters.length > 0) {
    const calmedCount = entry.critters.filter((c) => c.calmed).length;
    element("span", "journal-atlas-spot-col-count", head).textContent =
      `${calmedCount}/${entry.critters.length}`;
    const meter = createJournalMeterBar(head, "sky", `${entry.name} wild critters calmed`);
    meter.root.classList.add("is-inline", "is-shelf");
    meter.update(calmedCount, entry.critters.length, `${calmedCount}/${entry.critters.length}`);
  }
  if (entry.critters.length === 0) {
    element("p", "journal-atlas-spot-empty", col).textContent =
      "Peaceful safe area — no wild critters!";
    return col;
  }
  const list = element("div", "journal-atlas-spot-chips is-critters", col);
  setAttribute(list, "role", "list"); setAttribute(list, "aria-label", "Wild critters");
  for (const critter of entry.critters) {
    const cCls = critter.calmed ? "is-calmed" : "is-mystery";
    const chip = element("span", `journal-atlas-spot-chip ${cCls}`, list);
    setAttribute(chip, "role", "listitem"); setAttribute(chip, "data-atlas-critter", critter.id);
    chip.textContent = critter.calmed ? `✓ ${critter.name}` : "? Mystery Critter";
  }
  return col;
}

/** Builds the interactive Area Field Spotlight Card for any revealed World Atlas area. */
export function buildAtlasAreaSpotlight(
  entry: WorldAtlasEntry, revealedEntries: readonly WorldAtlasEntry[],
  handlers: AtlasSpotlightHandlers, playingTrack?: JukeboxTrack | null,
  visited = false, foundGemIds?: ReadonlySet<string>,
): HTMLElement {
  const root = element("section", "journal-world-atlas-spotlight");
  setAttribute(root, "role", "region");
  setAttribute(root, "aria-label", `${entry.name} field card`);
  setAttribute(root, "data-spotlight-area", entry.id);

  const bar = element("div", "journal-atlas-spot-bar", root);
  const backBtn = makeAtlasButton("journal-atlas-spot-back",
    "Back to World Explorer Atlas", "← Back to Atlas");
  backBtn.title = "Back to World Explorer Atlas (Esc)";
  backBtn.addEventListener("click", handlers.onBack); bar.append(backBtn);
  if (revealedEntries.length > 1) {
    const pager = element("div", "journal-atlas-spot-pager", bar);
    setAttribute(pager, "role", "group");
    setAttribute(pager, "aria-label", "Browse revealed areas");
    const stepBtn = (
      cls: string, aria: string, title: string, glyph: string, nav: string, delta: -1 | 1,
    ) => {
      const btn = makeAtlasButton(`journal-atlas-spot-nav ${cls}`, aria, glyph);
      btn.title = title; setAttribute(btn, "data-atlas-spot-nav", nav);
      btn.addEventListener("click", () => handlers.onStep(delta)); return btn;
    };
    const idx = Math.max(0, revealedEntries.findIndex((item) => item.id === entry.id));
    const indexEl = element("span", "journal-atlas-spot-index");
    setAttribute(indexEl, "aria-live", "polite"); setAttribute(indexEl, "aria-atomic", "true");
    indexEl.textContent = `${idx + 1} / ${revealedEntries.length}`;
    pager.append(
      stepBtn("is-prev", "Previous revealed area",
        "Previous revealed area (← / [)", "‹", "prev", -1),
      indexEl,
      stepBtn("is-next", "Next revealed area", "Next revealed area (→ / ])", "›", "next", 1),
    );
  }
  const hero = element("div", "journal-atlas-spot-hero", root);
  hero.style.borderLeftColor = entry.accent;
  const titleRow = element("div", "journal-atlas-spot-title-row", hero);
  element("h4", "journal-atlas-spot-title", titleRow).textContent = entry.name;
  if (entry.isCurrent) {
    element("span", "journal-atlas-spot-here", titleRow).textContent = "★ Here";
    root.dataset.spotlightVisit = "here";
  } else if (visited) {
    element("span", "journal-atlas-spot-visit is-visited", titleRow).textContent = "✓ Visited";
    root.dataset.spotlightVisit = "visited";
  } else {
    element("span", "journal-atlas-spot-visit is-unvisited", titleRow).textContent = "◇ Unvisited";
    root.dataset.spotlightVisit = "unvisited";
  }
  const pills = element("div", "journal-atlas-spot-pills", hero);
  const addPill = (cls: string, text: string): void => {
    element("span", `journal-atlas-spot-pill ${cls}`, pills).textContent = text;
  };
  addPill("is-land", entry.landName); addPill("is-sky", biomeSkyLabel(entry.biome));
  if (entry.hasRestSpot) addPill("is-rest", "☕ Rest Spot");
  if (entry.hasBusStop) addPill("is-bus", "🚌 Star-Line Bus");
  const gem = atlasAreaGemStatus(entry.id, foundGemIds);
  if (gem !== null) {
    addPill(gem === "found" ? "is-gem is-done" : "is-gem",
      gem === "found" ? "✓ Star Gem Found" : "💎 Star Gem Hidden");
  }
  const music = element("div", "journal-atlas-spot-music", root);
  element("span", "journal-atlas-spot-track", music).textContent = `♪ Theme: ${entry.trackTitle}`;
  if (entry.trackId !== null && handlers.onPlayTrack !== undefined) {
    const track = entry.trackId;
    const active = playingTrack === track;
    const playBtn = makeAtlasButton(`journal-atlas-spot-play${active ? " is-playing" : ""}`,
      `Preview ${entry.trackTitle}`, active ? "♪ Playing!" : "▶ Listen");
    playBtn.title = `Preview ${entry.trackTitle} (L)`;
    setAttribute(playBtn, "data-atlas-play", track);
    setAttribute(playBtn, "aria-pressed", String(active));
    playBtn.addEventListener("click", () => {
      handlers.onPlayTrack?.(track); playBtn.classList.add("is-playing");
      playBtn.textContent = "♪ Playing!"; setAttribute(playBtn, "aria-pressed", "true");
    });
    music.append(playBtn);
  }
  element("div", "journal-atlas-spot-cols", root)
    .append(buildPuzzlesColumn(entry), buildCrittersColumn(entry));
  return root;
}
