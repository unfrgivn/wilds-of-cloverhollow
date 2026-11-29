import type { AreaPuzzles, PuzzleGoalDef } from "./puzzles-prism";
import type { State, World } from "./types";

export type PuzzleLedgerEntry = {
  id: string;
  title: string;
  areaId: string;
  areaName: string;
  landId: string;
  solved: boolean;
  mechanics: readonly string[];
  rewardLabel: string;
  accent: string;
};

export type PuzzleLedgerSummary = {
  solvedCount: number;
  totalCount: number;
  complete: boolean;
  entries: readonly PuzzleLedgerEntry[];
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

const PUZZLE_TITLES: Readonly<Record<string, string>> = {
  "gym-supply-puzzle": "Gym Supply Vault",
  "bay-solar-cache": "Bay Solar Cache",
  "pass-snowball-coop": "Snowball Co-op Switch",
  "pass-frost-prism-cache": "Frost Prism Cache",
  "trail-crossing": "Cliffside Gap Crossing",
  "woods-vine-harmony": "Whispering Vine Harmony",
  "woods-sunbeam-cache": "Woods Sunbeam Cache",
  "mist-lantern-ritual": "Misty Lantern Stones",
  "mist-lasso-ritual": "Misty Gully Rope Bridge",
  "mist-flute-ritual": "Misty Seal Shrine",
  "mist-forest-seal": "Enchanted Forest Seal",
  "hills-meadow-prism": "Meadow Prism Cache",
  "cavern-prism": "Cavern Prism Bridge",
  "cavern-geode-vault": "Cavern Geode Vault",
  "island-seashell-harmony": "Seashell Harmony Chime",
  "island-starlight-beacon": "Starlight Island Beacon",
  "lane-sunberry-cache": "Sunberry Crate Cache",
  "crossing-brook-shortcut": "Willowbrook Log Shortcut",
  "boardwalk-seaglass-nook": "Sea-Glass Lantern Nook",
  "root-prisms-lit": "Root Prism Chamber",
  "root-labyrinth-seal": "Root Labyrinth Seal",
  "canopy-bridge-lowered": "Canopy Bough Bridge",
  "canopy-four-seasons": "Four-Seasons Canopy Seal",
  "basement-valve": "School Cellar Soda Valve",
  "greenhouse-sun": "Greenhouse Sunbeam Mirrors",
  "greenhouse-pollinate": "Greenhouse Bee Harmony",
  "mill-yard-bridge": "Old Mill Dock Bridge",
  "mill-gearhouse-unlock": "Mill Gearhouse Mechanism",
  "cavern-mirrors-prisms": "Hall of UV Prisms",
  "cavern-resonance-party": "Resonance Four-Hero Plates",
  "cavern-resonance-vault": "Resonance Shrine Vault",
  "springs-cool-vents": "Hot Springs Steam Vents",
  "hollow-heartwood-crest": "Ancient Hollow Heartwood Crest",
  "kelp-tide-lock": "Kelp Cove Tide-Lock Prisms",
  "grotto-entry-gate": "Sea-Glass Grotto Entry Gate",
  "grotto-vault-whirlpool": "Tidal Vault Whirlpool Chime",
  "grotto-heart-tide-lock": "Pearl Chorus Tide-Lock Plates",
};

function titleCaseId(id: string): string {
  return id
    .split(/[-_]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function companionPlateLabel(companion: string | undefined, hold: boolean | undefined): string {
  if (companion === "maddie") return "Maddie Co-op";
  if (companion === "sue") return "Sue Co-op";
  if (companion === "jordan") return "Jordan Co-op";
  if (hold === true || companion !== undefined) return "Companion Co-op";
  return "Floor Plate";
}

function derivePuzzleMechanics(
  puzzles: AreaPuzzles,
  goal: PuzzleGoalDef,
  visited = new Set<string>(),
): string[] {
  if (visited.has(goal.id)) return [];
  visited.add(goal.id);

  const tags: string[] = [];
  const add = (label: string): void => {
    if (!tags.includes(label)) tags.push(label);
  };

  if ((goal.requireReceivers?.length ?? 0) > 0) {
    const emitters = puzzles.emitters ?? [];
    for (const receiverId of goal.requireReceivers ?? []) {
      const prefix = receiverId.replace(/-receiver$/, "");
      const matched = emitters.filter((e) => e.id.startsWith(prefix));
      const pool = matched.length > 0 ? matched : emitters;
      if (pool.some((e) => e.requiresLantern === true)) add("UV Prism");
      if (pool.some((e) => e.requiresLantern !== true)) add("Sunlight Prism");
      if (pool.length === 0) add("Sunlight Prism");
    }
  }

  if ((goal.requireSteppingStones?.length ?? 0) > 0) {
    add("UV Lantern");
  }

  if ((goal.requireLevers?.length ?? 0) > 0) {
    add("Rainbow Lasso");
  }

  if ((goal.requireBells?.length ?? 0) > 0) {
    add("Harmony Flute");
  }

  if ((goal.requirePlates?.length ?? 0) > 0) {
    const plates = puzzles.plates ?? [];
    for (const plateId of goal.requirePlates ?? []) {
      const plate = plates.find((item) => item.id === plateId);
      const companion = plate?.requiredCompanion ?? plate?.preferredCompanion;
      add(companionPlateLabel(companion, plate?.companionHold));
    }
    if ((puzzles.pushables?.length ?? 0) > 0) add("Pushables");
  }

  if ((puzzles.bridges ?? []).some((bridge) => bridge.opensOn === goal.id)) {
    add("Vine Bridge");
  }

  for (const reqId of goal.requirePuzzles ?? []) {
    const nested = puzzles.goals?.find((candidate) => candidate.id === reqId);
    if (nested === undefined) continue;
    for (const tag of derivePuzzleMechanics(puzzles, nested, visited)) add(tag);
  }

  if (tags.length === 0) add("Spatial Puzzle");
  return tags;
}

function formatPuzzleReward(goal: PuzzleGoalDef): string {
  const parts: string[] = [];
  const coins = goal.rewardCoins ?? 0;
  const scraps = goal.rewardScraps ?? 0;
  const snacks = goal.rewardSnacks ?? 0;
  if (coins > 0) parts.push(coins === 1 ? "1 coin" : `${coins} coins`);
  if (scraps > 0) parts.push(scraps === 1 ? "1 Star Scrap" : `${scraps} Star Scraps`);
  if (snacks > 0) parts.push(snacks === 1 ? "1 snack" : `${snacks} snacks`);
  return parts.length > 0 ? parts.join(" · ") : "Story Milestone";
}

/**
 * Dynamically discovers every spatial puzzle goal authored across Cloverhollow's
 * playable areas (excluding `"harness"`) and projects solved status, derived tool /
 * co-op mechanic tags, area badges, and real rewards for Fae's Valley Chronicle.
 */
export function evaluatePuzzleLedger(
  world: Pick<World, "areas">,
  state: Partial<Pick<State, "puzzles">>,
): PuzzleLedgerSummary {
  const entries: PuzzleLedgerEntry[] = [];
  let solvedCount = 0;

  for (const [areaId, area] of Object.entries(world.areas)) {
    if (areaId === "harness") continue;
    const areaPuzzles = area.puzzles;
    const goals = areaPuzzles?.goals;
    if (areaPuzzles === undefined || goals === undefined || goals.length === 0) continue;
    const landId = area.land ?? "cloverhollow";
    const accent = LAND_ACCENTS[landId] ?? "#7ec47f";
    for (const goal of goals) {
      const solved = state.puzzles?.[goal.id] === true;
      if (solved) solvedCount += 1;
      entries.push({
        id: goal.id,
        title: PUZZLE_TITLES[goal.id] ?? titleCaseId(goal.id),
        areaId,
        areaName: area.name,
        landId,
        solved,
        mechanics: derivePuzzleMechanics(areaPuzzles, goal),
        rewardLabel: formatPuzzleReward(goal),
        accent,
      });
    }
  }

  const totalCount = entries.length;
  return {
    solvedCount,
    totalCount,
    complete: totalCount > 0 && solvedCount >= totalCount,
    entries,
  };
}
