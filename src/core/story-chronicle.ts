import {
  evaluateCampaignActs,
  type CampaignActsState,
  type CampaignActsSummary,
} from "./campaign-acts";
import {
  resolveStoryHint,
  type StoryHint,
  type StoryHintState,
  type StoryHintWorld,
} from "./story-hint";
import type { State, World } from "./types";

export type TownQuestId =
  | "star-chart"
  | "kite-chain"
  | "lullaby"
  | "valley-spice"
  | "brass-locket";
export type TownQuestStatus = "unstarted" | "active" | "done";

export type TownQuestStep = {
  label: string;
  done: boolean;
};

export type TownQuestEntry = {
  id: TownQuestId;
  title: string;
  giver: string;
  startArea: string;
  status: TownQuestStatus;
  steps: readonly TownQuestStep[];
  rewardNote: string;
};

export type MysteryClueId =
  | "school-sketch"
  | "plaza-note"
  | "bay-wrapper"
  | "pass-melody"
  | "loft-sketch";

export type MysteryClueEntry = {
  id: MysteryClueId;
  title: string;
  areaLabel: string;
  found: boolean;
  note: string;
  hint: string;
};

export type StorySceneEntry = {
  id: string;
  title: string;
  areaLabel: string;
  seen: boolean;
  hint: string;
};

export type StoryChronicleSummary = {
  questsDone: number;
  questsTotal: number;
  cluesFound: number;
  cluesTotal: number;
  mysterySolved: boolean;
  scenesSeen: number;
  scenesTotal: number;
  quests: readonly TownQuestEntry[];
  clues: readonly MysteryClueEntry[];
  scenes: readonly StorySceneEntry[];
  storyHint?: StoryHint;
  campaign?: CampaignActsSummary;
};

type QuestSpec = {
  id: TownQuestId;
  title: string;
  giver: string;
  startArea: string;
  startFlag: string;
  doneFlag: string;
  steps: readonly { flag: string; label: string }[];
  rewardNote: string;
};

type ClueSpec = {
  id: MysteryClueId;
  flag: string;
  title: string;
  areaLabel: string;
  revealedAreaLabel?: string;
  note: string;
  revealedNote?: string;
  hint: string;
};

type SceneSpec = {
  cutsceneId: string;
  maskedId?: string;
  flag?: string;
  /** True for non-cutscene Ink story moments not backed by a `content/cutscenes/*.json` file. */
  flagOnly?: true;
  title: string;
  areaLabel: string;
  revealedAreaLabel?: string;
  hint: string;
};

const QUEST_SPECS: readonly QuestSpec[] = [
  {
    id: "star-chart",
    title: "Star Chart Expedition",
    giver: "Grandpa Barnaby",
    startArea: "Bon Appetit Cafe",
    startFlag: "star_chart_quest",
    doneFlag: "star_chart_done",
    steps: [
      { flag: "star_chart_plaza", label: "Town Plaza" },
      { flag: "star_chart_bay", label: "Bubblegum Bay" },
      { flag: "star_chart_pass", label: "Pinecone Pass" },
    ],
    rewardNote: "25 coins & 2 warm bakery snacks",
  },
  {
    id: "kite-chain",
    title: "Four-Tail Kite Chain",
    giver: "Rosie",
    startArea: "Rosie's Flower Cottage",
    startFlag: "kite_chain_quest",
    doneFlag: "kite_chain_done",
    steps: [
      { flag: "kite_tail_park", label: "Meadow Park" },
      { flag: "kite_tail_lane", label: "Sunberry Lane" },
      { flag: "kite_tail_crossing", label: "Willowbrook Crossing" },
      { flag: "kite_tail_boardwalk", label: "Bay Boardwalk" },
    ],
    rewardNote: "25 coins, Berry Swirl Cone & snack",
  },
  {
    id: "lullaby",
    title: "Three-Note Valley Lullaby",
    giver: "Toby",
    startArea: "Meadow Park",
    startFlag: "lullaby_quest",
    doneFlag: "lullaby_done",
    steps: [
      { flag: "lullaby_note_plaza", label: "Town Plaza" },
      { flag: "lullaby_note_park", label: "Meadow Park" },
      { flag: "lullaby_note_woods", label: "Whispering Woods" },
    ],
    rewardNote: "25 coins, Orchard Apple & cafe snack",
  },
  {
    id: "valley-spice",
    title: "Valley Spice Trio",
    giver: "Chef Bea",
    startArea: "Bon Appetit Cafe",
    startFlag: "valley_spice_quest",
    doneFlag: "valley_spice_done",
    steps: [
      { flag: "valley_spice_salt", label: "Sea Salt" },
      { flag: "valley_spice_pine", label: "Pine Sugar" },
      { flag: "valley_spice_mint", label: "Meadow Mint" },
    ],
    rewardNote: "30 coins, 2 tart snacks & Sunberry Nectar",
  },
  {
    id: "brass-locket",
    title: "Flora's Brass Seed Locket",
    giver: "Flora",
    startArea: "Town Plaza",
    startFlag: "playground_locket_quest",
    doneFlag: "playground_locket_returned",
    steps: [
      { flag: "playground_locket_found", label: "Playground Sandbox" },
      { flag: "playground_locket_returned", label: "Return to Flora" },
    ],
    rewardNote: "12 coins & 1 warm snack",
  },
];

const CLUE_SPECS: readonly ClueSpec[] = [
  {
    id: "school-sketch",
    flag: "milo_beat_school",
    title: "Crayon Rocket Margin",
    areaLabel: "School Hallway",
    note:
      "A quiet classmate sketched crayon rockets by the art wall and hummed a soft " +
      "four-note countdown.",
    hint: "Check the quiet corner beside the classroom art wall at school.",
  },
  {
    id: "plaza-note",
    flag: "milo_beat_plaza",
    title: "Kindness by the Crates",
    areaLabel: "Town Plaza",
    note:
      "By the plaza market, a classmate shielded a jumpy stray raccoon with an apple slice, " +
      "muttering town gets too loud.",
    hint: "Look beside the grocery crates in Cloverhollow Plaza.",
  },
  {
    id: "bay-wrapper",
    flag: "milo_beat_bay",
    title: "Purple-Fizz Wrapper",
    areaLabel: "Bubblegum Bay",
    note:
      "A crumpled purple-fizz wrapper along the shore hid a glowing tiny rocket doodle " +
      "and three crooked stars inside.",
    hint: "Inspect the pastel tide shells along Bubblegum Bay's shore.",
  },
  {
    id: "pass-melody",
    flag: "milo_beat_pass",
    title: "Four-Note Pine Hum",
    areaLabel: "Pinecone Pass",
    note:
      "Behind Pinecone Pass's pines, a shy four-note countdown hum drifted past before " +
      "small sneaker tracks vanished in the snow.",
    hint: "Listen near the snowman and frosted pines in Pinecone Pass.",
  },
  {
    id: "loft-sketch",
    flag: "milo_beat_loft",
    title: "A Rocket Sketch Margin",
    areaLabel: "Neighborhood Sketch Loft",
    revealedAreaLabel: "Milo's Sketch Loft",
    note:
      "Under rocket comics by the park, a torn sketch shows a lonely purple-caped hero " +
      "waving from afar.",
    revealedNote:
      "Under Milo's rocket comics, a torn sketch showed a lonely purple-caped hero " +
      "wishing for a seat at the table.",
    hint: "Peek beneath the rocket comics in the Neighborhood Sketch Loft by Meadow Park.",
  },
];

const SCENE_SPECS: readonly SceneSpec[] = [
  {
    cutsceneId: "dawn-wakeup",
    title: "Sunny Morning Wakeup",
    areaLabel: "Fae's Bedroom",
    hint: "Begin Fae's cozy adventure in her bedroom.",
  },
  {
    cutsceneId: "plaza-hood-sighting",
    title: "A Flash of Purple",
    areaLabel: "Cloverhollow Plaza",
    hint: "Read the Town Plaza notice board.",
  },
  {
    cutsceneId: "milo-school-sketch",
    maskedId: "clue-school-sketch",
    flag: "milo_beat_school",
    title: "Rocket Margin Sketch",
    areaLabel: "School Classroom",
    hint: "Inspect the classroom art wall between bells.",
  },
  {
    cutsceneId: "milo-plaza-raccoon",
    maskedId: "clue-plaza-raccoon",
    flag: "milo_beat_plaza",
    title: "Apple for a Stray",
    areaLabel: "Cloverhollow Plaza",
    hint: "Check near the grocery crates in Town Plaza.",
  },
  {
    cutsceneId: "sue-bay-intro",
    title: "Meeting Sue at the Bay",
    areaLabel: "Bubblegum Bay",
    hint: "Walk onto the pink sand of Bubblegum Bay.",
  },
  {
    cutsceneId: "milo-bay-wrapper",
    maskedId: "clue-bay-wrapper",
    flag: "milo_beat_bay",
    title: "Crumpled Fizz Wrapper",
    areaLabel: "Bubblegum Bay",
    hint: "Check the tide shells on Bubblegum Bay.",
  },
  {
    cutsceneId: "jordan-pass-intro",
    title: "Meeting Jordan on the Pass",
    areaLabel: "Pinecone Pass",
    hint: "Step onto the snowy trail at Pinecone Pass.",
  },
  {
    cutsceneId: "milo-pass-melody",
    maskedId: "clue-pass-melody",
    flag: "milo_beat_pass",
    title: "Snowy Four-Note Hum",
    areaLabel: "Pinecone Pass",
    hint: "Listen by the snowman in Pinecone Pass.",
  },
  {
    cutsceneId: "milo-loft-sketch",
    maskedId: "clue-loft-sketch",
    flag: "milo_beat_loft",
    title: "Torn Cape Sketch",
    areaLabel: "Neighborhood Sketch Loft",
    revealedAreaLabel: "Milo's Sketch Loft",
    hint: "Peek beneath the rocket comics by Meadow Park.",
  },
  {
    cutsceneId: "miniboss-ms-rowan",
    flag: "vignette_rowan_seen",
    title: "Ms. Rowan's Art Swirl",
    areaLabel: "School East Hall",
    hint: "Check the Art Room door in the East Hall.",
  },
  {
    cutsceneId: "miniboss-mr-bell",
    flag: "vignette_bell_seen",
    title: "Mr. Bell's Megaphone",
    areaLabel: "School Hallway",
    hint: "Inspect the buzzing megaphone at school.",
  },
  {
    cutsceneId: "miniboss-ms-coral",
    flag: "vignette_coral_seen",
    title: "Ms. Coral's Tide Whistle",
    areaLabel: "Bubblegum Bay",
    hint: "Approach the picnic spot at Bubblegum Bay.",
  },
  {
    cutsceneId: "miniboss-mr-pip",
    flag: "vignette_pip_seen",
    title: "Mr. Pip's High-Score Jam",
    areaLabel: "Mr. Pip's Arcade",
    hint: "Step inside Mr. Pip's Arcade.",
  },
  {
    cutsceneId: "miniboss-chef-mateo",
    flag: "vignette_mateo_seen",
    title: "Chef Mateo's Flyer Gust",
    areaLabel: "Clover Hills",
    hint: "Check the drifting taco flyer in Clover Hills.",
  },
  {
    cutsceneId: "miniboss-mrs-flurry",
    flag: "vignette_flurry_seen",
    title: "Mrs. Flurry's Snow Porch",
    areaLabel: "Pinecone Pass",
    hint: "Approach the lodge porch in Pinecone Pass.",
  },
  {
    cutsceneId: "forest-seal-ritual",
    flag: "seal_open",
    title: "The Three-Tool Forest Seal",
    areaLabel: "Misty Path",
    hint: "Unite Lantern, Lasso, and Flute to unseal the Misty Path.",
  },
  {
    cutsceneId: "milo-hood-drop",
    maskedId: "finale-hood-drop",
    flag: "milo_revealed",
    title: "Under the Ancient Tree",
    areaLabel: "Enchanted Forest",
    hint: "Reach the Ancient Tree and calm the purple hood's fizz.",
  },
  {
    cutsceneId: "hth-maddie",
    flag: "h2h_fae_maddie_done",
    title: "Heart-to-Heart: Journal & Kitten",
    areaLabel: "Fae's Bedroom",
    hint: "Sit on Fae's bedroom rug with Maddie for a quiet heart-to-heart.",
  },
  {
    cutsceneId: "hth-sue",
    flag: "h2h_fae_sue_done",
    title: "Heart-to-Heart: Sea-Glass Courage",
    areaLabel: "Bubblegum Bay",
    hint: "Rest beside Sue on Bubblegum Bay's pier once the tide calms.",
  },
  {
    cutsceneId: "hth-jordan",
    flag: "h2h_fae_jordan_done",
    title: "Heart-to-Heart: Mountain Breather",
    areaLabel: "Pinecone Pass",
    hint: "Pause at the snowy overlook in Pinecone Pass with Jordan.",
  },
  {
    cutsceneId: "hth-sue-jordan",
    flag: "h2h_sue_jordan_done",
    title: "Heart-to-Heart: Cocoa vs. Taffy",
    areaLabel: "Bon Appetit Cafe",
    hint: "Gather Sue and Jordan at a sunny table inside Bon Appetit Cafe.",
  },
  {
    cutsceneId: "hth-trio",
    flag: "h2h_clubhouse_trio_done",
    title: "Heart-to-Heart: Clubhouse Snack Night",
    areaLabel: "Whispering Clubhouse",
    hint: "Share snacks on the rug in your Whispering Woods Clubhouse.",
  },
  {
    cutsceneId: "hth-sanctuary",
    flag: "h2h_sanctuary_encore_done",
    title: "Heart-to-Heart: Sanctuary Clover",
    areaLabel: "Wildlife Sanctuary",
    hint: "Gather your friends in the sunny Wildlife Sanctuary after restoring the forest.",
  },
  {
    cutsceneId: "playground-swing-memory",
    flag: "playground_swing_memory_seen",
    flagOnly: true,
    title: "High on the Playground Swings",
    areaLabel: "Cloverhollow Playground",
    hint: "Pump high on the Cloverhollow Playground swings to remember a warm afternoon.",
  },
];

/** Canonical list of all 23 choreographed cutscene IDs tracked by the Chronicle. */
export const STORY_SCENE_CUTSCENE_IDS: readonly string[] = SCENE_SPECS
  .filter((spec) => spec.flagOnly !== true)
  .map((spec) => spec.cutsceneId);

/**
 * Evaluates Fae's Town Quests (5), Purple-Hood Mystery Clues (5), and
 * Story Scenes (24: 23 choreographed cutscenes + High on the Playground Swings)
 * with strict §1.2 spoiler masking pre-reveal.
 */
export function evaluateStoryChronicle(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "ink" | "cutscenesSeen"> & CampaignActsState,
): StoryChronicleSummary {
  const isSet = (flag: string): boolean => world.storyVariable(state.ink, flag) === true;
  const mysterySolved = isSet("milo_revealed");
  const seenSet = new Set(state.cutscenesSeen ?? []);

  const quests: TownQuestEntry[] = QUEST_SPECS.map((spec) => {
    const done = isSet(spec.doneFlag);
    const steps: TownQuestStep[] = spec.steps.map((step) => ({
      label: step.label,
      done: done || isSet(step.flag),
    }));
    const started = isSet(spec.startFlag) || steps.some((step) => step.done);
    const status: TownQuestStatus = done ? "done" : started ? "active" : "unstarted";
    return {
      id: spec.id,
      title: spec.title,
      giver: spec.giver,
      startArea: spec.startArea,
      status,
      steps,
      rewardNote: spec.rewardNote,
    };
  });

  const clues: MysteryClueEntry[] = CLUE_SPECS.map((spec) => ({
    id: spec.id,
    title: spec.title,
    areaLabel: mysterySolved && spec.revealedAreaLabel !== undefined
      ? spec.revealedAreaLabel
      : spec.areaLabel,
    found: isSet(spec.flag),
    note: mysterySolved && spec.revealedNote !== undefined ? spec.revealedNote : spec.note,
    hint: spec.hint,
  }));

  const scenes: StorySceneEntry[] = SCENE_SPECS.map((spec) => ({
    id: !mysterySolved && spec.maskedId !== undefined ? spec.maskedId : spec.cutsceneId,
    title: spec.title,
    areaLabel: mysterySolved && spec.revealedAreaLabel !== undefined
      ? spec.revealedAreaLabel
      : spec.areaLabel,
    seen: seenSet.has(spec.cutsceneId) || (spec.flag !== undefined && isSet(spec.flag)),
    hint: spec.hint,
  }));

  return {
    questsDone: quests.filter((quest) => quest.status === "done").length,
    questsTotal: quests.length,
    cluesFound: clues.filter((clue) => clue.found).length,
    cluesTotal: clues.length,
    mysterySolved,
    scenesSeen: scenes.filter((scene) => scene.seen).length,
    scenesTotal: scenes.length,
    quests,
    clues,
    scenes,
    campaign: evaluateCampaignActs(world, state),
  };
}

/**
 * Evaluates Fae's Valley Chronicle together with her current structured Main Story
 * guidance (`resolveStoryHint`), preserving strict §1.2 pre-reveal secrecy.
 */
export function evaluateStoryChronicleWithHint(
  world: Pick<World, "storyVariable"> & StoryHintWorld,
  state: Pick<State, "ink" | "cutscenesSeen"> & StoryHintState & CampaignActsState,
): StoryChronicleSummary {
  return {
    ...evaluateStoryChronicle(world, state),
    storyHint: resolveStoryHint(world, state),
  };
}
