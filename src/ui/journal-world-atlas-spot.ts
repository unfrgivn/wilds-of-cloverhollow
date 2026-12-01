import { element, setAttribute, setStyle } from "./dom";
import { createJournalMeterBar } from "./journal-meter-bar";
import type { StarGemId } from "../core/journal-keepsakes";
import type { JukeboxTrack } from "../core/music";
import type { WeatherBiome } from "../core/weather";
import type { WorldAtlasEntry } from "../core/world-atlas";

const BIOME_SKY_LABELS: Readonly<Record<WeatherBiome, string>> = {
  indoor: "Cozy Interior", town: "Meadow Sky", woods: "Woodland Sky",
  coast: "Coastal Sky", alpine: "Alpine Sky", enchanted: "Enchanted Sky",
};
/** Maps the 7 Star Gem areas to their canonical StarGemId (`spec.md` §1.2, zero cross-chunk). */
export const ATLAS_STAR_GEM_BY_AREA: Readonly<Record<string, StarGemId>> = {
  park: "gem_park", bay: "gem_bay", trail: "gem_trail", pass: "gem_pass",
  cavern: "gem_cavern", woods: "gem_woods", hills: "gem_hills",
};
export const ATLAS_MASTERED_TITLE =
  "100% mastered! Every puzzle, critter & Star Gem in this area is complete.";
export type AtlasAreaGemStatus = "hidden" | "found" | null;
/** Pure zero-DOM Star Gem status resolver for any Cloverhollow World Explorer Atlas area. */
export function atlasAreaGemStatus(areaId: string, foundGemIds?: ReadonlySet<string>):
  AtlasAreaGemStatus {
  const gemId = Object.hasOwn(ATLAS_STAR_GEM_BY_AREA, areaId)
    ? ATLAS_STAR_GEM_BY_AREA[areaId] : undefined;
  return gemId === undefined ? null : foundGemIds?.has(gemId) === true ? "found" : "hidden";
}
/** Pure zero-DOM resolver returning true when a revealed area's local objectives are 100% done. */
export function isAtlasAreaMastered(
  entry: Pick<WorldAtlasEntry, "id" | "revealed" | "puzzlesSolved" | "puzzlesTotal" | "critters">,
  foundGemIds?: ReadonlySet<string>,
): boolean {
  if (!entry.revealed) return false;
  const gem = atlasAreaGemStatus(entry.id, foundGemIds);
  const hasObjectives = entry.puzzlesTotal > 0 || entry.critters.length > 0 || gem !== null;
  if (!hasObjectives) return false;
  return entry.puzzlesSolved >= entry.puzzlesTotal &&
    entry.critters.every((c) => c.calmed) && gem !== "hidden";
}
/** Human-friendly storybook sky description for any area weather biome. */
export function biomeSkyLabel(biome: WeatherBiome): string { return BIOME_SKY_LABELS[biome]; }
export function makeAtlasButton(cls: string, aria: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", aria); btn.textContent = text; return btn;
}
export type AtlasSpotlightHandlers = {
  onBack: () => void; onStep: (delta: -1 | 1) => void; onPlayTrack?: (track: JukeboxTrack) => void;
};

function buildPuzzlesColumn(entry: WorldAtlasEntry): HTMLElement {
  const col = element("div", "journal-atlas-spot-col is-puzzles"),
    head = element("div", "journal-atlas-spot-col-head", col);
  element("h5", "journal-atlas-spot-col-title", head).textContent = "SPATIAL PUZZLES";
  if (entry.puzzles.length === 0) {
    element("p", "journal-atlas-spot-empty", col).textContent = "No spatial puzzles in this area.";
    return col;
  }
  const countText = `${entry.puzzlesSolved}/${entry.puzzlesTotal}`;
  element("span", "journal-atlas-spot-col-count", head).textContent = countText;
  const meter = createJournalMeterBar(head, "emerald", `${entry.name} spatial puzzles solved`);
  meter.root.classList.add("is-inline", "is-shelf");
  meter.update(entry.puzzlesSolved, entry.puzzlesTotal, countText);
  const list = element("div", "journal-atlas-spot-list", col);
  setAttribute(list, "role", "list"); setAttribute(list, "aria-label", "Spatial puzzles");
  for (const puzzle of entry.puzzles) {
    const row = element("div",
      `journal-atlas-spot-puzzle ${puzzle.solved ? "is-solved" : "is-unsolved"}`, list);
    setAttribute(row, "role", "listitem"); setAttribute(row, "data-atlas-puzzle", puzzle.id);
    row.title =
      `${puzzle.title} — ${puzzle.solved ? "Solved" : "Unsolved"} · ${puzzle.rewardLabel}`;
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
  const col = element("div", "journal-atlas-spot-col is-critters"),
    head = element("div", "journal-atlas-spot-col-head", col);
  element("h5", "journal-atlas-spot-col-title", head).textContent = "WILD CRITTERS";
  if (entry.critters.length === 0) {
    element("p", "journal-atlas-spot-empty", col).textContent =
      "Peaceful safe area — no wild critters!";
    return col;
  }
  const calmed = entry.critters.filter((c) => c.calmed).length,
    countText = `${calmed}/${entry.critters.length}`;
  element("span", "journal-atlas-spot-col-count", head).textContent = countText;
  const meter = createJournalMeterBar(head, "sky", `${entry.name} wild critters calmed`);
  meter.root.classList.add("is-inline", "is-shelf");
  meter.update(calmed, entry.critters.length, countText);
  const list = element("div", "journal-atlas-spot-chips is-critters", col);
  setAttribute(list, "role", "list"); setAttribute(list, "aria-label", "Wild critters");
  for (const critter of entry.critters) {
    const chip = element("span",
      `journal-atlas-spot-chip ${critter.calmed ? "is-calmed" : "is-mystery"}`, list);
    setAttribute(chip, "role", "listitem"); setAttribute(chip, "data-atlas-critter", critter.id);
    chip.title = critter.calmed
      ? `${critter.name} — calmed!`
      : "Uncalmed wild critter — explore this area to meet them!";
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
  setAttribute(root, "role", "region"); setAttribute(root, "data-spotlight-area", entry.id);
  setAttribute(root, "aria-label", `${entry.name} field card`);
  const bar = element("div", "journal-atlas-spot-bar", root), backBtn = makeAtlasButton(
    "journal-atlas-spot-back", "Back to World Explorer Atlas", "← Back to Atlas");
  backBtn.title = "Back to World Explorer Atlas (Esc)";
  backBtn.addEventListener("click", handlers.onBack); bar.append(backBtn);
  if (revealedEntries.length > 1) {
    const pager = element("div", "journal-atlas-spot-pager", bar);
    setAttribute(pager, "role", "group");
    setAttribute(pager, "aria-label", "Browse revealed areas");
    const stepBtn = (
      cls: string, aria: string, title: string, glyph: string, nav: string, delta: -1 | 1,
    ): HTMLButtonElement => {
      const btn = makeAtlasButton(`journal-atlas-spot-nav ${cls}`, aria, glyph);
      btn.title = title; setAttribute(btn, "data-atlas-spot-nav", nav);
      btn.addEventListener("click", () => handlers.onStep(delta)); return btn;
    };
    const idx = Math.max(0, revealedEntries.findIndex((item) => item.id === entry.id)),
      indexEl = element("span", "journal-atlas-spot-index");
    setAttribute(indexEl, "aria-live", "polite"); setAttribute(indexEl, "aria-atomic", "true");
    indexEl.textContent = `${idx + 1} / ${revealedEntries.length}`;
    pager.append(
      stepBtn("is-prev", "Previous revealed area", "Previous revealed area (← / [)", "‹", "prev",
        -1), indexEl,
      stepBtn("is-next", "Next revealed area", "Next revealed area (→ / ])", "›", "next", 1));
  }
  const hero = element("div", "journal-atlas-spot-hero", root),
    titleRow = element("div", "journal-atlas-spot-title-row", hero);
  setStyle(hero, "border-left-color", entry.accent);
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
  const addPill = (cls: string, text: string): void =>
    { element("span", `journal-atlas-spot-pill ${cls}`, pills).textContent = text; };
  addPill("is-land", entry.landName); addPill("is-sky", biomeSkyLabel(entry.biome));
  if (entry.hasRestSpot) addPill("is-rest", "☕ Rest Spot");
  if (entry.hasBusStop) addPill("is-bus", "🚌 Star-Line Bus");
  const gem = atlasAreaGemStatus(entry.id, foundGemIds);
  if (gem !== null) addPill(gem === "found" ? "is-gem is-done" : "is-gem",
    gem === "found" ? "✓ Star Gem Found" : "💎 Star Gem Hidden");
  if (isAtlasAreaMastered(entry, foundGemIds)) {
    const masteredTag = element("span", "journal-atlas-spot-tag is-mastered", pills);
    setAttribute(masteredTag, "data-atlas-mastered", "true");
    masteredTag.title = ATLAS_MASTERED_TITLE;
    masteredTag.textContent = "★ Area Mastered";
  }
  const music = element("div", "journal-atlas-spot-music", root);
  element("span", "journal-atlas-spot-track", music).textContent = `♪ Theme: ${entry.trackTitle}`;
  if (entry.trackId !== null && handlers.onPlayTrack !== undefined) {
    const track = entry.trackId, active = playingTrack === track, playBtn = makeAtlasButton(
      `journal-atlas-spot-play${active ? " is-playing" : ""}`, `Preview ${entry.trackTitle}`,
      active ? "♪ Playing!" : "▶ Listen");
    playBtn.title = `Preview ${entry.trackTitle} (L)`;
    setAttribute(playBtn, "data-atlas-play", track);
    setAttribute(playBtn, "aria-pressed", String(active));
    playBtn.addEventListener("click", () => {
      handlers.onPlayTrack?.(track); playBtn.classList.add("is-playing");
      playBtn.textContent = "♪ Playing!"; setAttribute(playBtn, "aria-pressed", "true");
    });
    music.append(playBtn);
  }
  element("div", "journal-atlas-spot-cols", root).append(
    buildPuzzlesColumn(entry), buildCrittersColumn(entry)); return root;
}
