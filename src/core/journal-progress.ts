import { heartToHeartSummary } from "./heart-to-hearts";
import type { State, World } from "./types";
import { treatMagicValue, treatStaminaValue } from "./vitals";

export type LandProgress = { owned: number; total: number };
export type CarriedTreat = {
  id: string;
  name: string;
  count: number;
  energy: number;
  stamina: number;
  magic: number;
};
export type KeepsakeId =
  | "star-crystal" | "star-pin" | "star-geode" | "moon-feather" | "taco-badge"
  | "clover-wreath" | "sea-compass" | "alpine-clover" | "star-whistle" | "loft-sketch"
  | "aurora-rubbing" | "shell-shard" | "festival-ribbon";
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
  "gem_park", "gem_bay", "gem_trail", "gem_pass", "gem_cavern", "gem_woods", "gem_hills",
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

export type CreditsSummaryOptions = {
  ribbonsEarned?: number;
  ribbonsTotal?: number;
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

const FISH_BLURBS: Readonly<Record<string, string>> = {
  minnow: "A rosy little minnow that loves darting between the dock pilings.",
  perch: "A sunny golden perch that nibbles right near the warm shallows.",
  shell: "A rosy spiral shell tucked into Bubblegum Bay's sandy bottom.",
  koi: "A shimmering rainbow koi that dances under the afternoon ripples.",
  jelly: "A glowing lavender jelly that winks softly before drifting home.",
  starfish: "A dazzling golden starfish from Bubblegum Bay's deepest waters!",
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
          stamina: treatStaminaValue(treat),
          magic: treatMagicValue(treat),
        }]
      : [];
  });
}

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
        : 16;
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
