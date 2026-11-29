import { bloomingBedCount, gardenBeds } from "./garden";
import { runInk } from "./ink";
import {
  starGemsFound,
  type LandProgress,
  type StarGemId,
} from "./journal-progress";
import { inkFacts } from "./sim";
import type { FeelingId, State, World } from "./types";
import type { CozyWeatherMode } from "./weather";
import { critterWeatherHint } from "./weather-effects";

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

export type BusRoute = { from: string; to: string; open: boolean };
export type StorySoFar = { chapter: string; goal: string };
export type AtlasBusStatus = "none" | "unlocked" | "on-foot";
export type AtlasFilter = "all" | "gems" | "bosses" | "bus";
export type AtlasBossRef = { id: string; name: string };
export type AtlasPinSummary = {
  landId: string;
  name: string;
  revealed: boolean;
  isCurrent: boolean;
  stickers: LandProgress;
  gemsFound: number;
  gemsTotal: number;
  gemsRemaining: number;
  activeBosses: AtlasBossRef[];
  hasUncalmedBoss: boolean;
  busStop: AtlasBusStatus;
  gardenNote: string | null;
  gardenReady: boolean;
  stickersComplete: boolean;
  landComplete: boolean;
  objectives: string[];
};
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

const LAND_GEMS: Readonly<Record<string, readonly StarGemId[]>> = {
  cloverhollow: ["gem_park"],
  bay: ["gem_bay"],
  trail: ["gem_trail"],
  pass: ["gem_pass", "gem_cavern"],
  forest: ["gem_woods"],
  hills: ["gem_hills"],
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

export function mapLandName(
  land: { id: string; name: string; revealVariable?: string },
  currentLand: string | null,
  isSet: (variable: string) => boolean,
): string {
  return (land.revealVariable !== undefined && currentLand !== land.id &&
    !isSet(land.revealVariable))
    ? "???"
    : land.name;
}

/**
 * Counts owned vs total discoverable stickers per land from the world's areas,
 * critter set pieces, recurring dens, and sticker catalogue.
 */
export function landStickerProgress(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers">,
  state: Pick<State, "stickers">,
): Record<string, LandProgress> {
  const validIds = new Set(world.stickers.catalogue.map((entry) => entry.id));
  const speciesToSticker = new Map<string, string>();
  for (const entry of world.stickers.catalogue) {
    const critter = world.critters[entry.critter];
    if (critter !== undefined) speciesToSticker.set(critter.species, entry.id);
  }
  const perLand = new Map<string, Set<string>>();
  for (const land of world.lands) perLand.set(land.id, new Set());
  for (const area of Object.values(world.areas)) {
    if (area.land === undefined) continue;
    const bucket = perLand.get(area.land);
    if (bucket === undefined) continue;
    const kinds = [
      ...area.critters.map((piece) => piece.id),
      ...(area.recurring?.dens.flatMap((den) => den.kinds) ?? []),
    ];
    for (const kind of kinds) {
      const critter = world.critters[kind];
      if (critter === undefined) continue;
      const stickerId = speciesToSticker.get(critter.species) ?? critter.sticker.id;
      if (validIds.has(stickerId)) bucket.add(stickerId);
    }
  }
  const ownedSet = new Set(state.stickers);
  const result: Record<string, LandProgress> = {};
  for (const land of world.lands) {
    const ids = perLand.get(land.id) ?? new Set<string>();
    let owned = 0;
    for (const id of ids) if (ownedSet.has(id)) owned += 1;
    result[land.id] = { owned, total: ids.size };
  }
  return result;
}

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

/**
 * The bus network connecting the world's bus-stop lands, with each route's
 * open status driven by the story's bus stop unlock rules.
 */
export function mapBusRoutes(
  lands: readonly { id: string; busStop: boolean }[],
  isSet: (variable: string) => boolean,
): BusRoute[] {
  const stops = new Set(lands.filter((land) => land.busStop).map((land) => land.id));
  const bayOpen = isSet("visited_bay") || isSet("sue_joined");
  const passOpen = isSet("visited_pass") || isSet("rode_bus");
  const routes: BusRoute[] = [];
  if (stops.has("cloverhollow") && stops.has("bay"))
    routes.push({ from: "cloverhollow", to: "bay", open: bayOpen });
  if (stops.has("cloverhollow") && stops.has("pass"))
    routes.push({ from: "cloverhollow", to: "pass", open: passOpen });
  if (stops.has("bay") && stops.has("pass"))
    routes.push({ from: "bay", to: "pass", open: bayOpen && passOpen });
  return routes;
}

/**
 * Pure reverse-order story progress summary for the Valley Atlas banner.
 * Reads Ink variables and battle/finale state without running or mutating Ink.
 */
export function storySoFar(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "area" | "critters" | "finale" | "ink">,
): StorySoFar {
  const v = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const c = (id: string): boolean => state.critters[id] === "calm";
  const beat = (chapter: string, goal: string): StorySoFar => ({ chapter, goal });

  const forestClear = world.storyVariable(state.ink, "forest_fizzy") === false;
  const passOpen = v("visited_pass") || v("rode_bus");
  const rows: readonly (readonly [boolean, string, string])[] = [
    [state.finale !== null || v("awake"), "Epilogue",
      "Good morning! Say hello to Milo by the front door."],
    [v("festival_toast_done"), "Post-Finale",
      "The valley is calm! Explore & finish every collection."],
    [v("milo_revealed") || c("hooded-kid") || forestClear, "Celebration",
      "Join friends at the Wildlife Sanctuary for the Jubilee!"],
    [v("heard_wish"), "Finale", "Calm the kid in the purple hood under the Ancient Tree."],
    [v("seal_open"), "Finale", "Enter the Enchanted Forest beyond the parted seal."],
    [v("found_mist_way"), "Finale", "Cross the Misty Path with lantern, lasso, and flute."],
    [v("clubhouse_claimed") && !c("moon-owl"), "Act 3",
      "Calm Starey Owl in southeast Whispering Woods."],
    [v("clubhouse_claimed") && (!v("fridge_fixed") || !v("garden_planted")), "Act 3",
      "Fix the clubhouse fridge with Sue and plant Jordan's garden."],
    [v("clubhouse_claimed"), "Finale", "Bring lantern, lasso, and flute to the Misty Path."],
    [v("found_old_trail"), "Act 3", "Follow the glowing trail west into Whispering Woods."],
    [v("has_lantern") && !c("lodge-keeper"), "Act 3",
      "Check Mrs. Flurry's Mountain Lodge at Pinecone Pass."],
    [v("has_lantern") && !v("cavern_bridge_lit"), "Act 3",
      "Explore Crystal Cavern and light the glowing mural."],
    [v("has_lantern"), "Act 3", "Shine the blacklight lantern at Pinecone Pass for clues."],
    [passOpen && v("jordan_joined"), "Act 3", "Calm Hiker Hamster in Pinecone Pass with Jordan."],
    [passOpen, "Act 3", "Explore Pinecone Pass and team up with Jordan."],
    [v("bay_trail_open") && (v("gull_calmed") || c("gull")), "Act 2",
      "Follow Cliffside Trail north to Pinecone Pass and meet Jordan."],
    [v("bay_trail_open"), "Act 2", "Climb Cliffside Trail and calm Lookout Gull."],
    [v("sue_joined") && !(v("bluebird_calmed") || c("bluebird")), "Act 2",
      "Calm the fizzy Bay Bluebird at Bubblegum Bay."],
    [v("sue_joined") && !c("lifeguard"), "Act 2",
      "Check on Ms. Coral at the Bubblegum Bay picnic."],
    [v("sue_joined") && !v("treasure_found"), "Act 2",
      "Lasso Sue's dock bottle and dig up the beach treasure."],
    [v("sue_joined") && !v("island_shells_solved"), "Act 2",
      "Row to Starlight Island with Sue and solve the seashell chime."],
    [v("sue_joined"), "Act 2", "Climb Cliffside Trail and calm Lookout Gull at the lookout."],
    [v("bay_road_open"), "Act 2", "Follow the east road to Bubblegum Bay and meet Sue."],
    [v("art_open") || c("art-teacher"), "Act 1", "Head to Clover Hills and calm Chef Mateo."],
    [v("stash_found"), "Act 1", "Check the locked art room in East Hall and help Ms. Rowan."],
    [v("recess"), "Act 1", "Follow the purple hood onto the school playing field."],
    [v("music_time") && !v("has_flute"), "Act 1", "Help Ms. Willow in music room for her flute."],
    [v("pe_time") && !v("coach_thanked"), "Act 1", "Help Coach Ash in the gym for his lasso."],
    [v("story_time"), "Act 1", "Join story time in class and follow the purple hood."],
    [c("arcade-keeper") && !c("principal"), "Act 1",
      "Check Principal Mr. Bell's fizzing megaphone at school."],
    [c("arcade-keeper"), "Act 1", "Head back to Cloverhollow School for story time."],
    [v("club_open"), "Act 1", "Check Cloverhollow Arcade — the tree house note's next stop!"],
    [v("knows_password"), "Act 1", "Try the password at the tree house in Meadow Park."],
    [v("hall_pass"), "Act 1", "Follow the purple thread from school to the hooded kid."],
    [c("fountain-frog"), "Act 1", "Follow the fizz drips to Meadow Park and school."],
    [v("ate_breakfast") || state.area !== "bedroom", "Act 1",
      "Investigate the fizzing pink fountain in town plaza."],
  ];
  const hit = rows.find(([ok]) => ok);
  return hit === undefined
    ? beat("Act 1", "Check the fizzing plaza fountain after breakfast.")
    : beat(hit[1], hit[2]);
}

/**
 * Pure per-land live status summaries for the Valley Atlas: stickers, Star Gems,
 * active uncalmed Chaos Bosses, Star-Line bus stops, clubhouse garden, and objectives.
 */
export function landAtlasSummaries(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers" | "storyVariable"> &
    Partial<Pick<World, "garden">>,
  state: Pick<State, "area" | "critters" | "ink" | "stickers"> &
    Partial<Pick<State, "garden">>,
): AtlasPinSummary[] {
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const stickerProgress = landStickerProgress(world, state);

  const bossesByLand = new Map<string, AtlasBossRef[]>();
  const seenBossIds = new Map<string, Set<string>>();
  for (const area of Object.values(world.areas)) {
    if (area.land === undefined) continue;
    if (area.id === "arcade" && !(isSet("club_open") || state.area === "arcade")) {
      continue;
    }
    for (const piece of area.critters) {
      const critter = world.critters[piece.id];
      if (critter === undefined) continue;
      const isBoss = critter.windUp !== null || critter.talk !== null || !critter.canRun;
      if (!isBoss) continue;
      if (piece.visibleWhile !== undefined && !isSet(piece.visibleWhile)) continue;
      if (state.critters[piece.id] === "calm") continue;

      let seen = seenBossIds.get(area.land);
      if (seen === undefined) {
        seen = new Set<string>();
        seenBossIds.set(area.land, seen);
      }
      if (seen.has(critter.id)) continue;
      seen.add(critter.id);

      let list = bossesByLand.get(area.land);
      if (list === undefined) {
        list = [];
        bossesByLand.set(area.land, list);
      }
      list.push({
        id: critter.id,
        name: critter.id === "hooded-kid" ? "Hooded Kid" : critter.name,
      });
    }
  }

  return world.lands.map((land) => {
    const name = mapLandName(land, currentLand, isSet);
    const revealed = name !== "???";
    const isCurrent = currentLand === land.id;
    const stickers: LandProgress = stickerProgress[land.id] ?? { owned: 0, total: 0 };

    let gemsFound = 0;
    let gemsTotal = 0;
    let gemsRemaining = 0;
    if (revealed) {
      const landGems = LAND_GEMS[land.id] ?? [];
      gemsTotal = landGems.length;
      for (const variable of landGems) {
        if (isSet(variable)) gemsFound += 1;
      }
      gemsRemaining = Math.max(0, gemsTotal - gemsFound);
    }

    const activeBosses: AtlasBossRef[] = revealed ? (bossesByLand.get(land.id) ?? []) : [];
    const hasUncalmedBoss = activeBosses.length > 0;

    let busStop: AtlasBusStatus = "none";
    if (land.busStop) {
      if (land.id === "cloverhollow") {
        busStop = "unlocked";
      } else if (land.id === "bay") {
        busStop = isSet("visited_bay") || isSet("sue_joined") ? "unlocked" : "on-foot";
      } else if (land.id === "pass") {
        busStop = isSet("visited_pass") || isSet("rode_bus") ? "unlocked" : "on-foot";
      } else {
        busStop = "unlocked";
      }
    }

    let gardenReady = false;
    let gardenNote: string | null = null;
    if (revealed && land.id === "forest") {
      const gardenContent = world.garden;
      const gardenState = state.garden;
      const blooming = gardenContent !== undefined && gardenState !== undefined
        ? bloomingBedCount(gardenContent, { garden: gardenState })
        : 0;
      const planted = gardenContent !== undefined && gardenState !== undefined
        ? gardenBeds({ garden: gardenState }).filter((bed) => bed.seedId !== null).length
        : 0;
      if (blooming > 0) {
        gardenReady = true;
        gardenNote = blooming === 1
          ? "Garden ready · 1 bloom!"
          : `Garden ready · ${blooming} blooms!`;
      } else {
        const rawHarvests = world.storyVariable(state.ink, "sunberry_harvests");
        const sunberryHarvests =
          typeof rawHarvests === "number"
            ? rawHarvests
            : typeof rawHarvests === "string"
              ? Number(rawHarvests)
              : 0;
        if (isSet("garden_ripe")) {
          gardenNote = "Garden strawberries ripe!";
        } else if (Number.isFinite(sunberryHarvests) && sunberryHarvests > 0) {
          gardenNote = "Sunberries blooming";
        } else if (isSet("garden_planted")) {
          gardenNote = "Garden growing";
        } else if (planted > 0) {
          gardenNote = planted === 1
            ? "Clubhouse garden growing (1 bed)"
            : `Clubhouse garden growing (${planted} beds)`;
        }
      }
    }

    const stickersComplete = revealed && stickers.total > 0 && stickers.owned >= stickers.total;
    const landComplete =
      revealed && stickersComplete && gemsRemaining === 0 && activeBosses.length === 0;

    const objectives: string[] = [];
    if (revealed) {
      for (const boss of activeBosses) {
        objectives.push(`${boss.name} waiting`);
      }
      if (gemsRemaining === 1) {
        objectives.push("1 Star Gem hidden");
      } else if (gemsRemaining > 1) {
        objectives.push(`${gemsRemaining} Star Gems hidden`);
      } else if (gemsTotal > 0) {
        objectives.push("Star Gems found ✓");
      }
      if (busStop === "unlocked") {
        objectives.push("Bus stop unlocked");
      } else if (busStop === "on-foot") {
        objectives.push("Bus stop (visit on foot)");
      }
      if (gardenNote !== null) {
        objectives.push(gardenNote);
      }
      if (landComplete) {
        objectives.push("Calm & 100% complete ★");
      } else if (stickers.total > 0 && stickers.owned < stickers.total) {
        const remaining = stickers.total - stickers.owned;
        objectives.push(`${remaining} sticker${remaining === 1 ? "" : "s"} to find`);
      } else if (stickersComplete) {
        objectives.push("All stickers found ✓");
      }
    }

    return {
      landId: land.id,
      name,
      revealed,
      isCurrent,
      stickers,
      gemsFound,
      gemsTotal,
      gemsRemaining,
      activeBosses,
      hasUncalmedBoss,
      busStop,
      gardenNote,
      gardenReady,
      stickersComplete,
      landComplete,
      objectives,
    };
  });
}

/** Tests whether a Valley Atlas land pin matches the currently active Atlas filter. */
export function matchesAtlasFilter(pin: AtlasPinSummary, filter: AtlasFilter): boolean {
  if (!pin.revealed) return false;
  if (filter === "all") return true;
  if (filter === "gems") return pin.gemsRemaining > 0;
  if (filter === "bosses") return pin.hasUncalmedBoss;
  return pin.busStop !== "none";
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
