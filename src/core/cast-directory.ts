import type { State, World } from "./types";

export type CastGroup = "party" | "town" | "leaders";

export type CastMemberId =
  | "fae" | "maddie" | "sue" | "jordan" | "milo" | "mom" | "dad" | "barnaby"
  | "teacher" | "nurse" | "coach" | "rosie" | "buster" | "fern" | "pippin" | "penny"
  | "arcade-keeper" | "lifeguard" | "lodge-keeper" | "art-teacher" | "principal" | "taco-chef";

export type CastEntryId = CastMemberId | "mystery-friend";

export type CastYearbookEntry = {
  id: CastEntryId;
  portraitId: CastMemberId | null;
  displayName: string;
  role: string;
  homeArea: string;
  group: CastGroup;
  met: boolean;
  statusLabel: string;
  bio: string;
  accent: string;
};

export type CastDirectorySummary = {
  metCount: number;
  totalCount: 22;
  complete: boolean;
  entries: readonly CastYearbookEntry[];
};

export type CastDirectoryState = Pick<
  State,
  "area" | "stickers" | "critters" | "ink"
> & {
  party: readonly { id: string }[];
} & Partial<Pick<State, "cutscenesSeen" | "prizes" | "finale">>;

type EvalContext = {
  isSet: (flag: string) => boolean;
  storyVar: (name: string) => unknown;
  inParty: (id: string) => boolean;
  isCalmed: (id: string) => boolean;
  inArea: (...areas: readonly string[]) => boolean;
  seenScene: (id: string) => boolean;
  hasPrizes: boolean;
};

type CastSpec = {
  id: CastMemberId;
  displayName: string;
  role: string;
  homeArea: string;
  group: CastGroup;
  accent: string;
  bio: string;
  isMet: (ctx: EvalContext) => boolean;
  status: (ctx: EvalContext, met: boolean) => string;
  secret?: true;
};

const UNMET_BIO = "Explore Cloverhollow to meet this neighbor and unlock all 5 portraits!";
const MYSTERY_BIO = "Keep exploring Cloverhollow to meet this mystery friend!";

const fixedStatus = (label: string) => (_: EvalContext, met: boolean): string =>
  met ? label : "Unmet";
const leaderStatus = (id: string) => (ctx: EvalContext, met: boolean): string =>
  ctx.isCalmed(id) ? "Calmed ★" : met ? "Met" : "Unmet";

function spec(
  id: CastMemberId, displayName: string, role: string, homeArea: string,
  group: CastGroup, accent: string, bio: string,
  isMet: (ctx: EvalContext) => boolean,
  status: (ctx: EvalContext, met: boolean) => string,
  secret?: true,
): CastSpec {
  return { id, displayName, role, homeArea, group, accent, bio, isMet, status, secret };
}

const CAST_SPECS: readonly CastSpec[] = [
  // Party & Family (7)
  spec("fae", "Fae", "Explorer & Artist", "Cloverhollow Home", "party", "#e07b9a",
    "Ten-year-old dreamer carrying a painted journal, a warm heart, and three magical tools.",
    () => true, fixedStatus("Hero")),
  spec("maddie", "Maddie", "Clever Tabby Cat", "Cloverhollow Home", "party", "#d9934c",
    "Fae's clever orange tabby companion who never misses a clue, sunbeam, or crunchy snack.",
    () => true, fixedStatus("Best Friend")),
  spec("sue", "Sue", "Bubblegum Bay Swimmer", "Sue's Beach Cottage", "party", "#5ca8c9",
    "Bright Bubblegum Bay friend who rides the sea breeze and splashes fizzy clouds away.",
    (c) => c.inParty("sue") || c.isSet("sue_joined") || c.isSet("visited_bay") ||
      c.isSet("sue_cottage_visited") || c.inArea("bay", "sue-cottage", "boardwalk", "island") ||
      c.seenScene("sue-bay-intro"),
    fixedStatus("Party")),
  spec("jordan", "Jordan", "Pinecone Pass Hiker", "Jordan's Mountain Cabin", "party", "#6f9e62",
    "Steady Pinecone Pass explorer who shares a glowing blacklight lantern and calm courage.",
    (c) => c.inParty("jordan") || c.isSet("jordan_joined") || c.isSet("visited_pass") ||
      c.isSet("has_lantern") || c.isSet("jordan_cabin_visited") ||
      c.inArea("pass", "lodge", "jordan-cabin", "summit") || c.seenScene("jordan-pass-intro"),
    fixedStatus("Party")),
  spec("mom", "Mom", "Fae's Mom", "Cloverhollow Home", "party", "#cf7d90",
    "Warmhearted mom who wakes Fae with pancakes, cozy hugs, and baby Oliver on her hip.",
    () => true, fixedStatus("Family")),
  spec("dad", "Dad", "Fae's Dad", "Bon Appetit Cafe", "party", "#7494b8",
    "Proud dad who gifted Fae her journal and sneaks warm cinnamon buns at Bon Appetit Cafe.",
    (c) => c.inArea("cafe") || c.isSet("met_dad") || c.isSet("festival_dad_talked"),
    fixedStatus("Family")),
  spec("barnaby", "Grandpa Barnaby", "Valley Storyteller", "Bon Appetit Cafe", "party", "#b88952",
    "Storybook-loving grandpa sipping chamomile tea while sharing legends of Star Gems.",
    (c) => c.inArea("cafe") || c.isSet("barnaby_gift") || c.isSet("star_chart_quest") ||
      c.isSet("star_chart_done") || c.isSet("gem_reward_3") || c.isSet("gem_reward_all"),
    fixedStatus("Family")),
  // Town & Valley (9)
  spec("teacher", "Ms. Maple", "Classroom Teacher", "Cloverhollow School", "town", "#729b68",
    "Kind school teacher who fills Story Time with wonder and keeps hall passes handy.",
    (c) => c.inArea("classroom", "school", "east-hall") || c.isSet("hall_pass") ||
      c.isSet("story_time") || c.storyVar("maple_in_hall") === false,
    fixedStatus("Friend")),
  spec("nurse", "Nurse Holly", "School Nurse", "Cloverhollow School", "town", "#d4828b",
    "Gentle school nurse with clover-scented bandages, warm tea, and a calm smile for all.",
    (c) => c.inArea("school", "east-hall") || c.isSet("hall_pass") ||
      c.isSet("story_time") || c.isSet("recess"),
    fixedStatus("Friend")),
  spec("coach", "Coach Ash", "Gym Teacher", "School Gymnasium", "town", "#c98849",
    "Upbeat gym coach who teaches Fae the Rainbow Lasso and cheers loudest from the court.",
    (c) => c.inArea("gym") || c.isSet("pe_time") || c.isSet("gym_quest") ||
      c.isSet("has_lasso") || c.isSet("coach_thanked"),
    fixedStatus("Friend")),
  spec("rosie", "Rosie", "Classmate & Kite Maker", "Rosie's Flower Cottage", "town", "#d97fa2",
    "Cheerful neighbor whose flower cottage brims with pastel ribbons, clovers, and kites.",
    (c) => c.inArea("park", "rosie-cottage", "classroom", "plaza") ||
      c.isSet("rosie_cottage_visited") || c.isSet("kite_chain_quest") ||
      c.isSet("kite_chain_done") || c.isSet("story_time") || c.isSet("festival_rosie_gift"),
    fixedStatus("Friend")),
  spec("buster", "Buster", "Star-Line Bus Driver", "Town Plaza Bus Stop", "town", "#5f92b5",
    "Friendly Star-Line driver looping between Cloverhollow Plaza, pink sands, and pines.",
    (c) => c.inArea("plaza", "bay", "pass") || c.isSet("buster_quest") ||
      c.isSet("buster_reward") || c.isSet("rode_bus") || c.isSet("visited_pass"),
    fixedStatus("Friend")),
  spec("fern", "Ranger Fern", "Sanctuary Ranger", "Wildlife Sanctuary", "town", "#639c67",
    "Caretaker of the sunny Wildlife Sanctuary meadow who weaves clover wreaths for friends.",
    (c) => c.inArea("sanctuary") || c.isSet("sanctuary_visited") ||
      c.isSet("sanctuary_reward_3") || c.isSet("sanctuary_reward_8") ||
      c.isSet("sanctuary_reward_14") || c.isSet("sanctuary_gift"),
    fixedStatus("Friend")),
  spec("pippin", "Grocer Pippin", "Orchard Grocer", "Cloverhollow Grocery Market",
    "town", "#c97b4b",
    "Jolly market grocer stocking crisp orchard apples, crunchy fish crackers, and seeds.",
    (c) => c.inArea("market", "plaza") || c.isSet("market_visited") || c.isSet("market_note_read"),
    fixedStatus("Friend")),
  spec("penny", "Scooper Penny", "Ice Cream Scooper", "Sweet Scoop Parlor", "town", "#d984a8",
    "Upbeat parlor scooper swirling pastel Berry Cones and marshmallow Cozy Cocoa Sundaes.",
    (c) => c.inArea("parlor", "plaza") || c.isSet("parlor_visited") || c.isSet("parlor_note_read"),
    fixedStatus("Friend")),
  spec("milo", "Milo", "Classmate & Artist", "Milo's Sketch Loft", "town", "#9f87c7",
    "Fae's quiet classmate with a rocket-filled sketchbook, smiling bright again with friends.",
    (c) => c.isSet("milo_revealed"), fixedStatus("Reunited ★"), true),
  // Valley Leaders (6)
  spec("arcade-keeper", "Mr. Pip", "Arcade Keeper", "Mr. Pip's Arcade", "leaders", "#8e74c4",
    "Energetic arcade host presiding over Claw Machine plushes, Skee-Ball, and Comet Cruise.",
    (c) => c.isCalmed("arcade-keeper") || c.inArea("arcade") || c.isSet("vignette_pip_seen") ||
      c.seenScene("miniboss-mr-pip") || c.hasPrizes,
    leaderStatus("arcade-keeper")),
  spec("lifeguard", "Ms. Coral", "Bay Lifeguard", "Bubblegum Bay", "leaders", "#4fa3b8",
    "Watchful Bubblegum Bay lifeguard who keeps swimmers safe and loves gentle coastal tides.",
    (c) => c.isCalmed("lifeguard") || c.inArea("bay", "boardwalk", "island") ||
      c.isSet("lifeguard_back") || c.isSet("vignette_coral_seen") ||
      c.seenScene("miniboss-ms-coral"),
    leaderStatus("lifeguard")),
  spec("lodge-keeper", "Mrs. Flurry", "Lodge Keeper", "Pinecone Pass Lodge", "leaders", "#6c92bd",
    "Cozy caretaker of Pinecone Pass Lodge pouring steaming marshmallow cocoa by the hearth.",
    (c) => c.isCalmed("lodge-keeper") || c.inArea("lodge", "pass") || c.isSet("keeper_back") ||
      c.isSet("lodge_open") || c.isSet("lodge_cocoa_had") || c.isSet("vignette_flurry_seen") ||
      c.seenScene("miniboss-mrs-flurry"),
    leaderStatus("lodge-keeper")),
  spec("art-teacher", "Ms. Rowan", "Art Teacher", "Cloverhollow Art Room", "leaders", "#c97896",
    "Passionate art teacher whose sunlit studio overflows with watercolor washes and sketches.",
    (c) => c.isCalmed("art-teacher") || c.inArea("art-room", "east-hall") ||
      c.isSet("art_teacher_out") || c.isSet("art_open") || c.isSet("vignette_rowan_seen") ||
      c.seenScene("miniboss-ms-rowan"),
    leaderStatus("art-teacher")),
  spec("principal", "Mr. Bell", "School Principal", "Cloverhollow School", "leaders", "#b88d4d",
    "Well-meaning principal who trades his megaphone for cheerful hallway waves once calm.",
    (c) => c.isCalmed("principal") || c.inArea("school", "east-hall") ||
      c.isSet("principal_out") || c.isSet("vignette_bell_seen") || c.seenScene("miniboss-mr-bell"),
    leaderStatus("principal")),
  spec("taco-chef", "Chef Mateo", "Taco Truck Chef", "Clover Hills", "leaders", "#d17a45",
    "Sunny Clover Hills chef grilling crispy lime-kissed tacos and sharing warm valley smiles.",
    (c) => c.isCalmed("taco-chef") || c.inArea("hills") || c.isSet("taco_chef_out") ||
      c.isSet("mateo_snacks_given") || c.isSet("vignette_mateo_seen") ||
      c.seenScene("miniboss-chef-mateo"),
    leaderStatus("taco-chef")),
];

/** Canonical display order of all 22 Cloverhollow Cast Yearbook members. */
export const CAST_MEMBER_IDS: readonly CastMemberId[] = CAST_SPECS.map((item) => item.id);

/**
 * Evaluates Fae's 22-character Cloverhollow Cast Yearbook from live state and
 * Ink variables, enforcing strict spec.md §1.2 secrecy prior to `milo_revealed`.
 */
export function evaluateCastDirectory(
  world: Pick<World, "storyVariable">,
  state: CastDirectoryState,
): CastDirectorySummary {
  const storyVar = (name: string): unknown => world.storyVariable(state.ink, name);
  const isSet = (flag: string): boolean => storyVar(flag) === true;
  const partyIds = new Set(state.party.map((member) => member.id));
  const stickerIds = new Set(state.stickers);
  const sceneIds = new Set(state.cutscenesSeen ?? []);

  const ctx: EvalContext = {
    isSet,
    storyVar,
    inParty: (id) => partyIds.has(id),
    isCalmed: (id) => state.critters[id] === "calm" || stickerIds.has(id),
    inArea: (...areas) => areas.includes(state.area),
    seenScene: (id) => sceneIds.has(id),
    hasPrizes: (state.prizes?.length ?? 0) > 0,
  };

  let metCount = 0;
  const entries: CastYearbookEntry[] = CAST_SPECS.map((item) => {
    const met = item.isMet(ctx);
    if (met) metCount += 1;
    if (!met && item.secret === true) {
      return {
        id: "mystery-friend",
        portraitId: null,
        displayName: "???",
        role: "Mystery Friend",
        homeArea: "Somewhere in the Valley",
        group: item.group,
        met: false,
        statusLabel: "Unmet",
        bio: MYSTERY_BIO,
        accent: item.accent,
      };
    }
    return {
      id: item.id,
      portraitId: met ? item.id : null,
      displayName: met ? item.displayName : "???",
      role: item.role,
      homeArea: item.homeArea,
      group: item.group,
      met,
      statusLabel: item.status(ctx, met),
      bio: met ? item.bio : UNMET_BIO,
      accent: item.accent,
    };
  });

  return { metCount, totalCount: 22, complete: metCount === 22, entries };
}
