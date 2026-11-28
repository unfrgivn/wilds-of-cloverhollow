import { heartToHeartSummary } from "./heart-to-hearts";
import { runInk } from "./ink";
import { inkFacts } from "./sim";
import type { FeelingId, State, World } from "./types";
import { treatMagicValue } from "./vitals";

export type LandProgress = { owned: number; total: number };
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
};
export type CarriedTreat = {
  id: string;
  name: string;
  count: number;
  energy: number;
  magic: number;
};
export type KeepsakeId =
  | "star-crystal"
  | "star-pin"
  | "star-geode"
  | "moon-feather"
  | "taco-badge"
  | "clover-wreath"
  | "sea-compass"
  | "alpine-clover"
  | "star-whistle"
  | "loft-sketch"
  | "aurora-rubbing"
  | "shell-shard"
  | "festival-ribbon";
export type JournalKeepsake = {
  id: KeepsakeId;
  name: string;
  source: string;
  displaySpot: string;
  memory: string;
  owned: boolean;
};
export type JournalFish = {
  id: string;
  name: string;
  frame: string;
  owned: boolean;
  rare: boolean;
  coins: number;
  snacks: number;
  blurb: string;
};
export type JournalProgress = {
  stickers: LandProgress;
  prizes: LandProgress;
  fish: LandProgress;
  keepsakes: LandProgress;
  gems: LandProgress;
};
export type ValleyCompletion = {
  owned: number;
  total: number;
  percent: number;
  complete: boolean;
};

export const STAR_GEM_VARIABLES = [
  "gem_park",
  "gem_bay",
  "gem_trail",
  "gem_pass",
  "gem_cavern",
  "gem_woods",
  "gem_hills",
] as const;

export type StarGemId = (typeof STAR_GEM_VARIABLES)[number];

export type StarGemEntry = {
  id: StarGemId;
  name: string;
  areaName: string;
  color: string;
  hint: string;
  foundNote: string;
  found: boolean;
};

const STAR_GEM_SPECS: Readonly<Record<StarGemId, Omit<StarGemEntry, "id" | "found">>> = {
  gem_park: {
    name: "Amethyst Star Gem",
    areaName: "Meadow Park",
    color: "#b580e8",
    hint: "Shine the blacklight lantern over the north meadow clover.",
    foundNote: "Found glowing in the north meadow clover under blacklight.",
  },
  gem_bay: {
    name: "Aqua Star Gem",
    areaName: "Bubblegum Bay",
    color: "#5fc9d8",
    hint: "Bring Pond Pup to fetch the glint out in the tide pool.",
    foundNote: "Fetched from the sparkling tide pool by Pond Pup.",
  },
  gem_trail: {
    name: "Citrine Star Gem",
    areaName: "Cliffside Trail",
    color: "#f2c44d",
    hint: "Ask Ribbon Bunny to hop into the rocky cliffside burrow.",
    foundNote: "Rolled out of the cliffside burrow by Ribbon Bunny.",
  },
  gem_pass: {
    name: "Frost Star Gem",
    areaName: "Pinecone Pass",
    color: "#7cc4f5",
    hint: "Twirl Coach Ash's Rainbow Lasso at the snowy pine branch.",
    foundNote: "Looped down from a snow-dusted pine branch with the lasso.",
  },
  gem_cavern: {
    name: "Prism Star Gem",
    areaName: "Crystal Cavern",
    color: "#e886b6",
    hint: "Shine the blacklight lantern on the east crystal grotto floor.",
    foundNote: "Lifted from a secret rainbow prism pocket in the east grotto.",
  },
  gem_woods: {
    name: "Amber Star Gem",
    areaName: "Whispering Woods",
    color: "#eb9b52",
    hint: "Ask Acorn Squirrel to climb the mossy east tree hollow.",
    foundNote: "Climbed down from the mossy east tree hollow by Acorn Squirrel.",
  },
  gem_hills: {
    name: "Clover Star Gem",
    areaName: "Clover Hills",
    color: "#72c77d",
    hint: "Ask Ribbon Bunny to explore the clover burrow by the boulders.",
    foundNote: "Fetched from the four-leaf clover burrow by Ribbon Bunny.",
  },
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

/** Counts how many of Cloverhollow's seven Star Gems Fae has found. */
export function starGemsFound(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink">,
): { found: number; total: number } {
  let found = 0;
  for (const variable of STAR_GEM_VARIABLES) {
    if (world.storyVariable(state.ink, variable) === true) found += 1;
  }
  return { found, total: STAR_GEM_VARIABLES.length };
}

/** Returns all seven valley Star Gems in canonical order with Grandpa Barnaby's field hints. */
export function journalStarGems(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink">,
): StarGemEntry[] {
  return STAR_GEM_VARIABLES.map((id) => ({
    id,
    ...STAR_GEM_SPECS[id],
    found: world.storyVariable(state.ink, id) === true,
  }));
}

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
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const calmed = (id: string): boolean => state.critters[id] === "calm";
  const beat = (chapter: string, goal: string): StorySoFar => ({ chapter, goal });

  if (state.finale !== null || isSet("awake"))
    return beat("Epilogue", "Good morning! Say hello to Milo by the front door.");
  if (isSet("festival_toast_done"))
    return beat("Post-Finale", "The valley is calm! Explore & finish every collection.");
  if (
    isSet("milo_revealed") ||
    calmed("hooded-kid") ||
    world.storyVariable(state.ink, "forest_fizzy") === false
  )
    return beat("Celebration", "Join friends at the Wildlife Sanctuary for the Jubilee!");
  if (isSet("heard_wish"))
    return beat("Finale", "Calm the kid in the purple hood under the Ancient Tree.");
  if (isSet("seal_open"))
    return beat("Finale", "Enter the Enchanted Forest beyond the parted seal.");
  if (isSet("found_mist_way"))
    return beat("Act 3", "Cross the Misty Path with lantern, lasso, and flute.");
  if (isSet("recess") && isSet("has_flute") && isSet("coach_thanked"))
    return beat("Act 3", "Bring lantern, lasso, and flute to the Misty Path.");
  if (isSet("recess"))
    return beat("Act 3", "Follow the purple hood onto the school playing field.");
  if (isSet("music_time") && !isSet("has_flute"))
    return beat("Act 2", "Help Ms. Willow in the music room to earn her flute.");
  if (isSet("pe_time") && !isSet("coach_thanked"))
    return beat("Act 2", "Help Coach Ash in the gym to borrow his rainbow lasso.");
  if (isSet("story_time"))
    return beat("Act 2", "Join story time in class and follow the purple hood.");
  if (calmed("arcade-keeper"))
    return beat("Act 2", "Head back to Cloverhollow School for story time.");
  if (isSet("clubhouse_claimed"))
    return beat("Act 2", "Check the plaza arcade — the hooded kid's next stop!");
  if (isSet("found_old_trail"))
    return beat("Act 2", "Follow the glowing trail west into Whispering Woods.");
  if (isSet("has_lantern"))
    return beat("Act 2", "Shine the blacklight lantern at Pinecone Pass for clues.");
  if (isSet("visited_pass") || isSet("rode_bus"))
    return beat("Act 2", "Explore Pinecone Pass and team up with Jordan.");
  if (isSet("sue_joined"))
    return beat("Act 2", "Head north to Pinecone Pass via bus or Cliffside Trail.");
  if (isSet("club_open"))
    return beat("Act 1", "Follow the east road to Bubblegum Bay and meet Sue.");
  if (isSet("knows_password"))
    return beat("Act 1", "Try the password at the tree house in Meadow Park.");
  if (isSet("hall_pass"))
    return beat("Act 1", "Follow the purple thread from school to the hooded kid.");
  if (calmed("fountain-frog"))
    return beat("Act 1", "Follow the fizz drips to Meadow Park and school.");
  if (isSet("ate_breakfast") || state.area !== "bedroom")
    return beat("Act 1", "Investigate the fizzing pink fountain in town plaza.");
  return beat("Act 1", "Check the fizzing plaza fountain after breakfast.");
}

/**
 * Pure per-land live status summaries for the Valley Atlas: stickers, Star Gems,
 * active uncalmed Chaos Bosses, Star-Line bus stops, clubhouse garden, and objectives.
 */
export function landAtlasSummaries(
  world: Pick<World, "areas" | "critters" | "lands" | "stickers" | "storyVariable">,
  state: Pick<State, "area" | "critters" | "ink" | "stickers">,
): AtlasPinSummary[] {
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const stickerProgress = landStickerProgress(world, state);

  const bossesByLand = new Map<string, AtlasBossRef[]>();
  const seenBossIds = new Map<string, Set<string>>();
  for (const area of Object.values(world.areas)) {
    if (area.land === undefined) continue;
    if (area.id === "arcade" && !(isSet("clubhouse_claimed") || state.area === "arcade")) {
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

    let gardenNote: string | null = null;
    if (revealed && land.id === "forest") {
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
  state: Pick<State, "area" | "calms" | "ink" | "stickers">,
  stickerId: string,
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
  };
}

/** Specialty treats currently in Fae's backpack, in catalogue order. */
export function carriedTreats(
  world: Pick<World, "treats"> & { garden?: World["garden"] },
  state: Pick<State, "treats">,
): CarriedTreat[] {
  if (state.treats === undefined) return [];
  const all = [...world.treats, ...(world.garden?.snacks ?? [])];
  return all.flatMap((treat) => {
    const count = state.treats?.[treat.id] ?? 0;
    return count > 0
      ? [{
          id: treat.id,
          name: treat.name,
          count,
          energy: treat.energy,
          magic: treatMagicValue(treat),
        }]
      : [];
  });
}

const FISH_BLURBS: Readonly<Record<string, string>> = {
  minnow: "A rosy little minnow that loves darting between the dock pilings.",
  perch: "A sunny golden perch that nibbles right near the warm shallows.",
  shell: "A rosy spiral shell tucked into Bubblegum Bay's sandy bottom.",
  koi: "A shimmering rainbow koi that dances under the afternoon ripples.",
  jelly: "A glowing lavender jelly that winks softly before drifting home.",
  starfish: "A dazzling golden starfish from Bubblegum Bay's deepest waters!",
};

/** All thirteen quest keepsakes in canonical display order with ownership state. */
export function journalKeepsakes(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink" | "stickers">,
): JournalKeepsake[] {
  const flag = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  return [
    {
      id: "star-crystal",
      name: "Star Crystal",
      source: "Crystal Cavern",
      displaySpot: "Clubhouse Crate",
      memory: "A shimmering crystal from Crystal Cavern. It still hums when I hold it!",
      owned: flag("cavern_chime_rung"),
    },
    {
      id: "star-pin",
      name: "Bon Appetit Star Pin",
      source: "Bon Appetit Café",
      displaySpot: "Clubhouse Shelf",
      memory: "Chef Bea's golden pin still smells faintly like warm star cinnamon!",
      owned: flag("spice_returned"),
    },
    {
      id: "star-geode",
      name: "Rainbow Star Geode",
      source: "7 Star Gems",
      displaySpot: "Clubhouse Shelf",
      memory: "All seven Star Gems sparkle inside Grandpa Barnaby's geode like a tiny galaxy!",
      owned: flag("gem_reward_all"),
    },
    {
      id: "moon-feather",
      name: "Moon Feather",
      source: "Starry Owl",
      displaySpot: "Clubhouse Crate",
      memory: "Starry Owl's iridescent feather shimmers softly even when the lights are low.",
      owned: state.stickers.includes("starry-owl"),
    },
    {
      id: "taco-badge",
      name: "Golden Taco Badge",
      source: "Chef Mateo",
      displaySpot: "Clubhouse Wall",
      memory: "Chef Mateo's shiny golden badge for best taste-tester in Cloverhollow Hills!",
      owned: state.stickers.includes("taco-chef"),
    },
    {
      id: "clover-wreath",
      name: "Sanctuary Clover Wreath",
      source: "Wildlife Sanctuary",
      displaySpot: "Clubhouse Wall",
      memory: "Dried alpine wildflower petals still smell like meadow sunshine.",
      owned: flag("sanctuary_reward_14"),
    },
    {
      id: "sea-compass",
      name: "Sea-Glass Compass",
      source: "Sue's Beach Cottage",
      displaySpot: "Clubhouse Crate",
      memory: "Its needle always points gently toward Bubblegum Bay!",
      owned: flag("sue_compass"),
    },
    {
      id: "alpine-clover",
      name: "Pressed Alpine Clover",
      source: "Jordan's Mountain Cabin",
      displaySpot: "Clubhouse Wall",
      memory: "A four-leaf clover pressed from Jordan's grandma's mountain botany book.",
      owned: flag("jordan_clover"),
    },
    {
      id: "star-whistle",
      name: "Golden Star-Line Whistle",
      source: "Buster · Star-Line",
      displaySpot: "Clubhouse Shelf",
      memory: "Buster's golden bus whistle shines like a tiny Star-Line stop sign!",
      owned: flag("buster_reward"),
    },
    {
      id: "loft-sketch",
      name: "Rocket Doodle & Clover",
      source: "Milo & Rosie",
      displaySpot: "Clubhouse Wall",
      memory:
        "A starry rocket sketch from Milo's loft tucked beside Rosie's pressed garden clover.",
      owned: flag("milo_loft_visited") && flag("rosie_cottage_visited"),
    },
    {
      id: "aurora-rubbing",
      name: "Alpine Aurora Sketch",
      source: "Alpine Summit",
      displaySpot: "Clubhouse Wall",
      memory:
        "Lavender-and-gold crayon rubbings of the starlit Alpine Summit Overlook legend.",
      owned: flag("summit_aurora_read"),
    },
    {
      id: "shell-shard",
      name: "Starlight Shell Shard",
      source: "Starlight Island",
      displaySpot: "Clubhouse Post",
      memory:
        "A pearlescent pastel shell shard that hums with Starlight Island's four-note chime.",
      owned: flag("island_shells_solved"),
    },
    {
      id: "festival-ribbon",
      name: "Jubilee Festival Ribbon",
      source: "Sanctuary Festival",
      displaySpot: "Clubhouse Post",
      memory:
        "A sunlit golden ribbon from Cloverhollow's grand Wildlife Sanctuary celebration.",
      owned: flag("festival_toast_done"),
    },
  ];
}

/** Bubblegum Bay fishing catches mapped against Fae's caught species log. */
export function journalFish(
  world: Pick<World, "arcade">,
  state: Pick<State, "caughtFish">,
): JournalFish[] {
  const caught = state.caughtFish ?? {};
  return world.arcade.fish.catches.map((item) => ({
    id: item.id,
    name: item.name,
    frame: item.frame,
    owned: (caught[item.id] ?? 0) > 0,
    rare: item.rarity === "rare",
    coins: item.coins,
    snacks: item.snacks,
    blurb: FISH_BLURBS[item.id] ?? "A bright little treasure from Bubblegum Bay.",
  }));
}

/** Unified collection completion counters across stickers, prizes, fish, keepsakes, and gems. */
export function journalProgress(
  world: Pick<World, "arcade" | "stickers" | "storyVariable">,
  state: Pick<State, "caughtFish" | "ink" | "prizes" | "stickers">,
): JournalProgress {
  const validStickers = new Set(world.stickers.catalogue.map((entry) => entry.id));
  const ownedStickers = new Set(state.stickers.filter((id) => validStickers.has(id)));
  const validPrizes = new Set(world.arcade.prizes.map((entry) => entry.id));
  const ownedPrizes = new Set(state.prizes.filter((id) => validPrizes.has(id)));
  const fish = journalFish(world, state);
  const keepsakes = journalKeepsakes(world, state);
  const gems = starGemsFound(world, state);
  return {
    stickers: { owned: ownedStickers.size, total: world.stickers.catalogue.length },
    prizes: { owned: ownedPrizes.size, total: world.arcade.prizes.length },
    fish: { owned: fish.filter((item) => item.owned).length, total: fish.length },
    keepsakes: { owned: keepsakes.filter((item) => item.owned).length, total: keepsakes.length },
    gems: { owned: gems.found, total: gems.total },
  };
}

/** Overall valley completion tally across stickers, prizes, fish, keepsakes, and gems. */
export function valleyCompletion(progress: JournalProgress): ValleyCompletion {
  const owned =
    progress.stickers.owned +
    progress.prizes.owned +
    progress.fish.owned +
    progress.keepsakes.owned +
    progress.gems.owned;
  const total =
    progress.stickers.total +
    progress.prizes.total +
    progress.fish.total +
    progress.keepsakes.total +
    progress.gems.total;
  const percent = total > 0 ? Math.floor((owned / total) * 100) : 0;
  const complete = total > 0 && owned >= total;
  return { owned, total, percent, complete };
}

export type CreditsSummaryOptions = {
  ribbonsEarned?: number;
  ribbonsTotal?: number;
};

/** Compact journey progress pills for the credits screen, omitting zero categories. */
export function creditsSummary(
  world: Pick<World, "stickers" | "arcade" | "storyVariable"> & Partial<Pick<World, "encore">>,
  state: Pick<State, "stickers" | "prizes" | "caughtFish" | "ink"> &
    Partial<Pick<State, "encore" | "party" | "finale" | "decor" | "puzzles">>,
  options?: CreditsSummaryOptions,
): string[] {
  const progress = journalProgress(world, state);
  const pills: string[] = [];
  if (valleyCompletion(progress).complete) {
    pills.push("★ 100% Valley Explorer!");
  }
  if (progress.stickers.owned > 0) {
    pills.push(`${progress.stickers.owned}/${progress.stickers.total} Stickers`);
  }
  if (progress.gems.owned > 0) {
    pills.push(`${progress.gems.owned}/${progress.gems.total} Star Gems`);
  }
  if (progress.fish.owned > 0) {
    pills.push(`${progress.fish.owned}/${progress.fish.total} Fish`);
  }
  if (progress.keepsakes.owned > 0) {
    pills.push(`${progress.keepsakes.owned}/${progress.keepsakes.total} Keepsakes`);
  }
  if (progress.prizes.owned > 0) {
    pills.push(`${progress.prizes.owned}/${progress.prizes.total} Prizes`);
  }
  const h2h = heartToHeartSummary(world, {
    ink: state.ink,
    stickers: state.stickers,
    party: state.party ?? [],
    finale: state.finale ?? null,
  });
  if (h2h.completed > 0) {
    pills.push(`${h2h.completed}/${h2h.total} Hearts`);
  }
  const encoreTrophies = new Set(state.encore?.trophies ?? []).size;
  if (encoreTrophies > 0) {
    const encoreTotal =
      world.encore !== undefined && world.encore.bosses.length > 0
        ? world.encore.bosses.length
        : 9;
    pills.push(`${encoreTrophies}/${encoreTotal} Encore`);
  }
  if (
    options?.ribbonsEarned !== undefined &&
    options.ribbonsTotal !== undefined &&
    options.ribbonsTotal > 0 &&
    options.ribbonsEarned >= options.ribbonsTotal
  ) {
    pills.push(`★ ${options.ribbonsEarned}/${options.ribbonsTotal} Ribbons!`);
  }
  return pills;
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
