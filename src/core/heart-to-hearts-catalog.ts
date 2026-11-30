import type { Point, State, World } from "./types";

export type HeartToHeartId =
  | "fae-maddie"
  | "fae-sue"
  | "fae-jordan"
  | "sue-jordan"
  | "clubhouse-trio"
  | "sanctuary-encore";

export type HeartToHeartSpec = {
  id: HeartToHeartId;
  title: string;
  area: string;
  point: Point;
  knot: string;
  doneVariable: string;
  participants: readonly string[];
  /** Optional secondary scenic hangout spot offered while the scene is still unseen. */
  altSpot?: { area: string; point: Point };
  unlocked: (
    world: Pick<World, "storyVariable">,
    state: Pick<State, "ink" | "stickers" | "party" | "finale">,
  ) => boolean;
};

export type ActiveHeartSpot = {
  id: string;
  h2hId: HeartToHeartId;
  knot: string;
  point: Point;
  prompt: "Heart";
  completed: boolean;
};

export type HeartToHeartEntry = {
  id: HeartToHeartId;
  title: string;
  area: string;
  knot: string;
  unlocked: boolean;
  completed: boolean;
};

export type HeartToHeartSummary = {
  completed: number;
  total: number;
  entries: readonly HeartToHeartEntry[];
};

export type HeartToHeartMeta = {
  participantsLabel: string;
  locationLabel: string;
  accent: string;
  unlockHint: string;
  memoryNote: string;
  pinLabel: string;
};

export type LullabyFluteSpot = {
  id: string;
  area: string;
  point: Point;
  knot: string;
  doneVariable: string;
};

function flag(world: Pick<World, "storyVariable">, ink: string, name: string): boolean {
  return world.storyVariable(ink, name) === true;
}

/**
 * Six optional Party Heart-to-Heart hangout spots (Track E11).
 * Unlocks respect party joins, story milestones, and spec §1.2 Milo secrecy.
 */
export const HEART_TO_HEARTS: readonly HeartToHeartSpec[] = [
  {
    id: "fae-maddie",
    title: "The Journal Under the Pillow",
    area: "bedroom",
    point: { x: 645, y: 485 },
    knot: "h2h_fae_maddie",
    doneVariable: "h2h_fae_maddie_done",
    participants: ["fae", "maddie"],
    altSpot: { area: "park", point: { x: 620, y: 620 } },
    unlocked: (world, state) =>
      state.finale === null &&
      (flag(world, state.ink, "ate_breakfast") ||
        flag(world, state.ink, "clubhouse_claimed") ||
        state.stickers.includes("fountain-frog")),
  },
  {
    id: "fae-sue",
    title: "Sea-Glass Courage",
    area: "bay",
    point: { x: 1230, y: 375 },
    knot: "h2h_fae_sue",
    doneVariable: "h2h_fae_sue_done",
    participants: ["fae", "sue"],
    unlocked: (world, state) =>
      state.finale === null &&
      flag(world, state.ink, "sue_joined") &&
      (state.stickers.includes("bay-bluebird") ||
        state.stickers.includes("lifeguard") ||
        flag(world, state.ink, "bluebird_calmed")),
  },
  {
    id: "fae-jordan",
    title: "Catching Your Breath",
    area: "pass",
    point: { x: 870, y: 680 },
    knot: "h2h_fae_jordan",
    doneVariable: "h2h_fae_jordan_done",
    participants: ["fae", "jordan"],
    unlocked: (world, state) =>
      state.finale === null &&
      flag(world, state.ink, "jordan_joined") &&
      (flag(world, state.ink, "has_lantern") || state.stickers.includes("hiker-hamster")),
  },
  {
    id: "sue-jordan",
    title: "Hot Cocoa vs. Sea-Salt Taffy",
    area: "cafe",
    point: { x: 575, y: 575 },
    knot: "h2h_sue_jordan",
    doneVariable: "h2h_sue_jordan_done",
    participants: ["fae", "sue", "jordan", "maddie"],
    unlocked: (world, state) =>
      state.finale === null &&
      flag(world, state.ink, "sue_joined") &&
      flag(world, state.ink, "jordan_joined"),
  },
  {
    id: "clubhouse-trio",
    title: "Clubhouse Snack Night",
    area: "clubhouse",
    point: { x: 345, y: 530 },
    knot: "h2h_clubhouse_trio",
    doneVariable: "h2h_clubhouse_trio_done",
    participants: ["fae", "sue", "jordan", "maddie"],
    unlocked: (world, state) =>
      state.finale === null &&
      flag(world, state.ink, "clubhouse_claimed") &&
      flag(world, state.ink, "sue_joined") &&
      flag(world, state.ink, "jordan_joined"),
  },
  {
    id: "sanctuary-encore",
    title: "Wildest Moments of the Dream",
    area: "sanctuary",
    point: { x: 1360, y: 640 },
    knot: "h2h_sanctuary_encore",
    doneVariable: "h2h_sanctuary_encore_done",
    participants: ["fae", "maddie", "sue", "jordan", "milo"],
    unlocked: (world, state) =>
      state.finale === null && flag(world, state.ink, "milo_revealed"),
  },
];

/**
 * Three musical landmarks for Toby's Sleepy Lullaby quest (Track E11).
 * Pressing the Harmony Flute near an unrecorded landmark while Toby's quest is
 * active opens that landmark's flute echo knot directly.
 */
export const LULLABY_FLUTE_SPOTS: readonly LullabyFluteSpot[] = [
  {
    id: "lullaby-plaza",
    area: "plaza",
    point: { x: 1090, y: 735 },
    knot: "lullaby_plaza",
    doneVariable: "lullaby_note_plaza",
  },
  {
    id: "lullaby-park",
    area: "park",
    point: { x: 640, y: 775 },
    knot: "lullaby_park",
    doneVariable: "lullaby_note_park",
  },
  {
    id: "lullaby-woods",
    area: "woods",
    point: { x: 710, y: 650 },
    knot: "lullaby_woods",
    doneVariable: "lullaby_note_woods",
  },
];
