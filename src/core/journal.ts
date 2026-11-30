import { runInk } from "./ink";
import { LAND_GEMS, landStickerProgress, mapLandName } from "./journal-atlas";
import { starGemsFound } from "./journal-progress";
import { inkFacts } from "./sim";
import type { FeelingId, State, World } from "./types";
import type { CozyWeatherMode } from "./weather";
import { critterWeatherHint } from "./weather-effects";

export {
  landAtlasSummaries,
  landStickerProgress,
  mapLandName,
  matchesAtlasFilter,
  type AtlasBossRef,
  type AtlasBusStatus,
  type AtlasFilter,
  type AtlasPinSummary,
} from "./journal-atlas";

export {
  STAR_GEM_VARIABLES,
  carriedTreats,
  creditsSummary,
  journalFish,
  journalKeepsakes,
  journalProgress,
  journalStarGems,
  starGemsFound,
  valleyCompletion,
  type CarriedTreat,
  type CreditsSummaryOptions,
  type JournalFish,
  type JournalKeepsake,
  type JournalProgress,
  type KeepsakeId,
  type LandProgress,
  type StarGemEntry,
  type StarGemId,
  type ValleyCompletion,
} from "./journal-progress";

export {
  mapBusRoutes, storySoFar, type BusRoute, type StorySoFar,
} from "./journal-story-summary";

export type CritterFieldNote = {
  stickerId: string;
  name: string;
  chaosName: string;
  level: number;
  lands: string[];
  calms: number;
  oldFriend: boolean;
  feelings: { id: FeelingId; label: string }[];
  favouriteTreats: string[];
  weatherHint?: string;
};

const LAND_HIGHLIGHTS: Readonly<Record<string, string>> = {
  cloverhollow: "Shops, Café & Arcade",
  bay: "Fishing, Boats & Cottage",
  pass: "Lodge, Summit & Cavern",
  hills: "Sanctuary & Taco Truck",
  forest: "Clubhouse & Garden",
  trail: "Cliffside Lookout",
  enchanted: "Misty Path & Ancient Tree",
};

/**
 * Concise interactive Land Field Guide line for a revealed land on the Journal
 * MAP (spec 9.1): combines sticker progress, Star Gem status once gems are in
 * play, Star-Line bus stop status, and iconic land highlights.
 */
export function landFieldGuide(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers" | "storyVariable">,
  state: Pick<State, "area" | "ink" | "stickers">,
  landId: string,
): string {
  const land = world.lands.find((entry) => entry.id === landId);
  if (land === undefined) return "";
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  if (mapLandName(land, currentLand, isSet) === "???") return "";

  const parts: string[] = [land.name];
  const progress = landStickerProgress(world, state)[land.id];
  if (progress !== undefined && progress.total > 0) {
    parts.push(`${progress.owned}/${progress.total} stickers`);
  }

  const landGems = LAND_GEMS[land.id];
  const showGems = starGemsFound(world, state).found > 0 || isSet("gem_quest");
  if (showGems && landGems !== undefined && landGems.length > 0) {
    let foundHere = 0;
    for (const variable of landGems) {
      if (isSet(variable)) foundHere += 1;
    }
    if (landGems.length === 1) {
      parts.push(foundHere === 1 ? "★ Gem" : "◇ Gem");
    } else {
      parts.push(
        foundHere >= landGems.length
          ? `★ Gem (${foundHere}/${landGems.length})`
          : `◇ Gem (${foundHere}/${landGems.length})`,
      );
    }
  }

  if (land.busStop) {
    parts.push("Star-Line stop");
  }

  const highlights = LAND_HIGHLIGHTS[land.id];
  if (highlights !== undefined) {
    parts.push(highlights);
  }

  return parts.join(" · ");
}

// Fae's notes, newest first: the `journal` knot's lines for the current story
// state. Runs on a copy of the Ink state and keeps no result, so reading the
// journal never changes the game.
export function journalNotes(world: World, state: State): string[] {
  const facts = inkFacts(world, state);
  const notes: string[] = [];
  let result = runInk(world.story, state.ink, { type: "start", knot: "journal" }, facts);
  for (let count = 0; count < 20; count += 1) {
    if (result.line !== null)
      notes.push(result.line.text);
    if (result.ended) break;
    result = runInk(world.story, result.ink, { type: "next" }, facts);
  }
  return notes;
}

/**
 * Field guide entry for an owned critter sticker (spec 9.1): returns null for
 * unowned or unknown stickers, otherwise data-driven lands, calms, Old Friend
 * status, feelings, and favourite treats.
 */
export function critterFieldNote(
  world: Pick<
    World,
    "areas" | "battle" | "critters" | "lands" | "stickers" | "storyVariable" | "treats"
  >,
  state: Pick<State, "area" | "calms" | "ink" | "stickers"> & Partial<Pick<State, "tick">>,
  stickerId: string,
  weatherMode: CozyWeatherMode = "clear",
): CritterFieldNote | null {
  if (!state.stickers.includes(stickerId)) return null;
  const entry = world.stickers.catalogue.find((item) => item.id === stickerId);
  if (entry === undefined) return null;
  const critter = world.critters[entry.critter];
  if (critter === undefined) return null;
  const species = critter.species;
  const kindIds = new Set(
    Object.values(world.critters)
      .filter((candidate) => candidate.species === species)
      .map((candidate) => candidate.id),
  );
  const foundLandIds = new Set<string>();
  let recurring = false;
  for (const area of Object.values(world.areas)) {
    const hasSetPiece = area.critters.some((piece) => kindIds.has(piece.id));
    const hasRecurring = area.recurring?.dens.some(
      (den) => den.kinds.some((kind) => kindIds.has(kind)),
    ) === true;
    if (hasRecurring) recurring = true;
    if ((hasSetPiece || hasRecurring) && area.land !== undefined)
      foundLandIds.add(area.land);
  }
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const revealed = world.lands
    .filter((land) => foundLandIds.has(land.id))
    .map((land) => mapLandName(land, currentLand, isSet))
    .filter((name) => name !== "???");
  const lands = revealed.length > 0 ? revealed : foundLandIds.size > 0 ? ["???"] : [];
  const calms = state.calms[species] ?? 0;
  const oldFriend = recurring && calms >= world.battle.oldFriends.calms;
  const feelings = critter.feelings.map((id) => ({
    id,
    label: world.battle.feelings[id].label,
  }));
  const favouriteTreats = world.treats
    .filter((treat) => treat.favourites.includes(species))
    .map((treat) => treat.name);
  const weatherHint = critterWeatherHint(
    critter.feelings,
    state.area,
    state.tick ?? 0,
    weatherMode,
  );
  return {
    stickerId: entry.id,
    name: entry.name,
    chaosName: critter.name,
    level: critter.level,
    lands,
    calms,
    oldFriend,
    feelings,
    favouriteTreats,
    ...(weatherHint === null ? {} : { weatherHint }),
  };
}

export function autosaveNeeded(previous: State, next: State): boolean {
  if (previous.finale !== null || next.finale !== null) return false;
  if (next.transition !== null) return false;
  if (next.cutscene !== undefined) return false;
  return (
    previous.area !== next.area ||
    previous.transition?.phase === "in" ||
    (previous.battle !== null && next.battle === null) ||
    (previous.arcade !== null && next.arcade === null) ||
    (previous.dialogue !== null && next.dialogue === null) ||
    (previous.cutscene !== undefined && next.cutscene === undefined) ||
    (previous.journalOpen && !next.journalOpen)
  );
}
