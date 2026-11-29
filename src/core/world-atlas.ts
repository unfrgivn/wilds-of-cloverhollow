import { mapLandName } from "./journal-atlas";
import { trackForArea, trackTitles } from "./music";
import { restSpotsForArea } from "./rest";
import type { Area, State, World } from "./types";
import { weatherBiomeForArea, type WeatherBiome } from "./weather";

export type WorldAtlasLandGroup = {
  landId: string;
  landName: string;
  revealed: boolean;
  areaCount: number;
  revealedCount: number;
  accent: string;
};

export type WorldAtlasEntry = {
  id: string;
  name: string;
  landId: string;
  landName: string;
  revealed: boolean;
  isCurrent: boolean;
  hasRestSpot: boolean;
  hasBusStop: boolean;
  puzzlesSolved: number;
  puzzlesTotal: number;
  trackTitle: string;
  biome: WeatherBiome;
  accent: string;
};

export type WorldAtlasSummary = {
  revealedCount: number;
  totalCount: number;
  currentAreaId: string;
  lands: readonly WorldAtlasLandGroup[];
  entries: readonly WorldAtlasEntry[];
};

const LAND_ACCENTS: Readonly<Record<string, string>> = {
  cloverhollow: "#7ec47f",
  bay: "#7ecce6",
  trail: "#f2a88a",
  pass: "#9ab8ec",
  forest: "#86c99b",
  hills: "#d8c26b",
  enchanted: "#b89ce8",
};

const SMALL_TITLE_WORDS: ReadonlySet<string> = new Set([
  "of", "the", "and", "in", "at", "to", "on", "for", "by",
]);

const MILO_PATTERN = /milo/i;

function formatAreaTitle(raw: string): string {
  return raw
    .split(" ")
    .map((word, index) => {
      if (word.length === 0) return word;
      if (index > 0 && SMALL_TITLE_WORDS.has(word.toLowerCase())) return word;
      const first = word.charAt(0);
      return first === first.toUpperCase() ? word : `${first.toUpperCase()}${word.slice(1)}`;
    })
    .join(" ");
}

function isMiloArea(area: Pick<Area, "id" | "name">): boolean {
  return MILO_PATTERN.test(area.id) || MILO_PATTERN.test(area.name);
}

function hasAreaBusStop(area: Pick<Area, "interactables" | "npcs">): boolean {
  return (
    area.interactables.some((item) => item.id.includes("bus")) ||
    area.npcs.some((npc) => npc.id.includes("bus"))
  );
}

function safeTrackTitle(rawTitle: string, miloRevealed: boolean): string {
  if (!miloRevealed && MILO_PATTERN.test(rawTitle)) return "Quiet Sketchbook";
  return rawTitle;
}

/**
 * Pure zero-DOM evaluator discovering every playable area across all Cloverhollow
 * lands in canonical order, with fog-of-war masking on unrevealed lands and strict
 * `spec.md` §1.2 Milo secrecy prior to `milo_revealed`.
 */
export function evaluateWorldAtlas(
  world: Pick<World, "areas" | "lands" | "storyVariable">,
  state: Pick<State, "area" | "ink"> & Partial<Pick<State, "puzzles">>,
): WorldAtlasSummary {
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const miloRevealed = isSet("milo_revealed");
  const enchantedCalm = world.storyVariable(state.ink, "forest_fizzy") === false;
  const currentLand = world.areas[state.area]?.land ?? null;

  const areasByLand = new Map<string, Area[]>();
  for (const land of world.lands) areasByLand.set(land.id, []);
  for (const area of Object.values(world.areas)) {
    if (area.id === "harness" || area.land === undefined) continue;
    const bucket = areasByLand.get(area.land);
    if (bucket !== undefined) bucket.push(area);
  }

  const lands: WorldAtlasLandGroup[] = [];
  const entries: WorldAtlasEntry[] = [];
  let revealedCount = 0;

  for (const land of world.lands) {
    const landAreas = areasByLand.get(land.id) ?? [];
    const landName = mapLandName(land, currentLand, isSet);
    const revealed = landName !== "???";
    const accent = LAND_ACCENTS[land.id] ?? "#7ec47f";
    const landRevealedCount = revealed ? landAreas.length : 0;
    revealedCount += landRevealedCount;

    lands.push({
      landId: land.id,
      landName,
      revealed,
      areaCount: landAreas.length,
      revealedCount: landRevealedCount,
      accent,
    });

    for (const area of landAreas) {
      const secretMilo = !miloRevealed && isMiloArea(area);
      const entryId = secretMilo ? "quiet-house" : area.id;
      const biome = weatherBiomeForArea(area.id);

      if (!revealed) {
        entries.push({
          id: entryId,
          name: "???",
          landId: land.id,
          landName: "???",
          revealed: false,
          isCurrent: false,
          hasRestSpot: false,
          hasBusStop: false,
          puzzlesSolved: 0,
          puzzlesTotal: 0,
          trackTitle: "???",
          biome,
          accent,
        });
        continue;
      }

      const goals = area.puzzles?.goals ?? [];
      let puzzlesSolved = 0;
      for (const goal of goals) {
        if (state.puzzles?.[goal.id] === true) puzzlesSolved += 1;
      }
      const track = trackForArea(area.id, land.id, {
        enchantedCalm,
        festival: miloRevealed,
      });

      entries.push({
        id: entryId,
        name: secretMilo ? "Quiet House" : formatAreaTitle(area.name),
        landId: land.id,
        landName,
        revealed: true,
        isCurrent: state.area === area.id,
        hasRestSpot: restSpotsForArea(area.id).length > 0,
        hasBusStop: hasAreaBusStop(area),
        puzzlesSolved,
        puzzlesTotal: goals.length,
        trackTitle: safeTrackTitle(trackTitles[track], miloRevealed),
        biome,
        accent,
      });
    }
  }

  const currentAreaId =
    !miloRevealed && MILO_PATTERN.test(state.area) ? "quiet-house" : state.area;

  return {
    revealedCount,
    totalCount: entries.length,
    currentAreaId,
    lands,
    entries,
  };
}
