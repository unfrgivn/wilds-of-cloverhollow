export { SCENE_SPECS, type SceneSpec } from "./story-chronicle-scenes";

export type TownQuestId =
  | "star-chart" | "kite-chain" | "lullaby" | "valley-spice"
  | "brass-locket" | "town-sprout" | "plaza-bulletin" | "catch-of-the-tide";

export type MysteryClueId =
  | "school-sketch" | "plaza-note" | "bay-wrapper" | "pass-melody" | "loft-sketch";

export type QuestSpec = {
  id: TownQuestId; title: string; giver: string; startArea: string;
  startFlag: string; doneFlag: string;
  steps: readonly { flag: string; label: string }[];
  rewardNote: string; completionsVar?: string;
};

export type ClueSpec = {
  id: MysteryClueId; flag: string; title: string; areaLabel: string;
  revealedAreaLabel?: string; note: string; revealedNote?: string; hint: string;
};

export const QUEST_SPECS: readonly QuestSpec[] = [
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
  {
    id: "town-sprout",
    title: "Town Sprout Relay",
    giver: "Flora",
    startArea: "Town Plaza",
    startFlag: "errand_sprout_active",
    doneFlag: "errand_sprout_done_once",
    steps: [
      { flag: "errand_sprout_market", label: "Grocery Market" },
      { flag: "errand_sprout_cafe", label: "Bon Appetit Cafe" },
      { flag: "errand_sprout_park", label: "Meadow Park" },
      { flag: "errand_sprout_playground", label: "Playground Sandbox" },
    ],
    rewardNote: "12 coins, snack & Sunberry seed (repeatable)",
    completionsVar: "errand_sprout_completions",
  },
  {
    id: "plaza-bulletin",
    title: "Plaza Bulletin Errand",
    giver: "Mailman Gus",
    startArea: "Town Plaza",
    startFlag: "errand_bulletin_active",
    doneFlag: "errand_bulletin_done_once",
    steps: [
      { flag: "errand_bulletin_park", label: "Meadow Park RSVP" },
      { flag: "errand_bulletin_done_once", label: "Return to Gus" },
    ],
    rewardNote: "8 coins, snack & Berry Swirl Cone (repeatable)",
    completionsVar: "errand_bulletin_completions",
  },
  {
    id: "catch-of-the-tide",
    title: "Coral Pier Fish Orders",
    giver: "Bay keeper",
    startArea: "Bubblegum Bay",
    startFlag: "errand_fish_orders_started",
    doneFlag: "errand_fish_done_once",
    steps: [
      { flag: "errand_fish_orders_started", label: "Coral Pier Board" },
      { flag: "errand_fish_done_once", label: "Deliver Bay Catch" },
    ],
    rewardNote: "10 coins & Sea-Salt Taffy per order (repeatable)",
    completionsVar: "errand_fish_orders",
  },
];

export const CLUE_SPECS: readonly ClueSpec[] = [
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
