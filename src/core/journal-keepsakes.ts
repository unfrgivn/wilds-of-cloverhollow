import type { State, World } from "./types";

export type KeepsakeId =
  | "star-crystal" | "star-pin" | "star-geode" | "moon-feather" | "taco-badge"
  | "clover-wreath" | "sea-compass" | "alpine-clover" | "star-whistle" | "loft-sketch"
  | "aurora-rubbing" | "shell-shard" | "festival-ribbon";

export type JournalKeepsake = {
  id: KeepsakeId; name: string; source: string; displaySpot: string;
  memory: string; owned: boolean;
};

export const STAR_GEM_VARIABLES = [
  "gem_park", "gem_bay", "gem_trail", "gem_pass", "gem_cavern", "gem_woods", "gem_hills",
] as const;

export type StarGemId = (typeof STAR_GEM_VARIABLES)[number];

export type StarGemEntry = {
  id: StarGemId; name: string; areaName: string; color: string;
  hint: string; foundNote: string; found: boolean;
};

const STAR_GEM_SPECS: Readonly<Record<StarGemId, Omit<StarGemEntry, "id" | "found">>> = {
  gem_park: {
    name: "Amethyst Star Gem", areaName: "Meadow Park", color: "#b580e8",
    hint: "Shine the blacklight lantern over the north meadow clover.",
    foundNote: "Found glowing in the north meadow clover under blacklight.",
  },
  gem_bay: {
    name: "Aqua Star Gem", areaName: "Bubblegum Bay", color: "#5fc9d8",
    hint: "Bring Pond Pup to fetch the glint out in the tide pool.",
    foundNote: "Fetched from the sparkling tide pool by Pond Pup.",
  },
  gem_trail: {
    name: "Citrine Star Gem", areaName: "Cliffside Trail",
    color: "#f2c44d",
    hint: "Ask Ribbon Bunny to hop into the rocky cliffside burrow.",
    foundNote: "Rolled out of the cliffside burrow by Ribbon Bunny.",
  },
  gem_pass: {
    name: "Frost Star Gem", areaName: "Pinecone Pass",
    color: "#7cc4f5",
    hint: "Twirl Coach Ash's Rainbow Lasso at the snowy pine branch.",
    foundNote: "Looped down from a snow-dusted pine branch with the lasso.",
  },
  gem_cavern: {
    name: "Prism Star Gem", areaName: "Crystal Cavern",
    color: "#e886b6",
    hint: "Shine the blacklight lantern on the east crystal grotto floor.",
    foundNote: "Lifted from a secret rainbow prism pocket in the east grotto.",
  },
  gem_woods: {
    name: "Amber Star Gem", areaName: "Whispering Woods",
    color: "#eb9b52",
    hint: "Ask Acorn Squirrel to climb the mossy east tree hollow.",
    foundNote: "Climbed down from the mossy east tree hollow by Acorn Squirrel.",
  },
  gem_hills: {
    name: "Clover Star Gem", areaName: "Clover Hills",
    color: "#72c77d",
    hint: "Ask Ribbon Bunny to explore the clover burrow by the boulders.",
    foundNote: "Fetched from the four-leaf clover burrow by Ribbon Bunny.",
  },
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
