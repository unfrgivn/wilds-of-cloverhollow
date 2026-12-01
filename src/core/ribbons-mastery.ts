import type { ExpansionMasteryFacts } from "./ribbons-specs";
import type { State, World } from "./types";

export type MeritRibbonJournalInput = {
  stickersOwned?: number;
  stickersTotal?: number;
  stickers?: readonly { id?: string; owned: boolean }[];
  prizesOwned?: number;
  prizesTotal?: number;
  prizes?: readonly { owned: boolean }[];
  fish?: readonly { owned: boolean }[];
  keepsakes?: readonly { id: string; owned: boolean }[];
  gems?: { found: number; total: number };
  starGems?: readonly { found: boolean }[];
  valleyComplete?: boolean;
  members?: readonly { id: string }[];
  arcadeRecords?: { taco?: number };
  heartToHearts?: { completed: number };
  heartToHeartsCompleted?: number;
  encoreTrophies?: number;
  decorCount?: number;
  puzzlesSolved?: number;
  expansionMastery?: ExpansionMasteryFacts;
};

/** Evaluates all 4 Act expansion mastery milestones from stickers, bosses, and story flags. */
export function evaluateExpansionMastery(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "stickers" | "ink"> & Partial<Pick<State, "critters">>,
): ExpansionMasteryFacts {
  const flag = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  const calm = (id: string): boolean =>
    state.stickers.includes(id) || state.critters?.[id] === "calm";
  const act1 =
    (calm("custodian") ? 1 : 0) +
    (calm("mill-keeper") || flag("mill_wheel_restored") || flag("mill_bell_keepsake") ? 1 : 0);
  const act2 =
    (calm("harbor-master") ? 1 : 0) +
    (calm("glass-sculptor") || flag("grotto_cleared") || flag("sea_glass_pearl") ? 1 : 0);
  const act3 =
    (calm("quartz-guardian") || flag("cavern_deep_cleared") || flag("prism_tuning_fork") ? 1 : 0) +
    (calm("ski-captain") ? 1 : 0);
  const act4 =
    calm("dream-stag") || flag("starlight_nexus_cleared") || flag("dream_stag_blessing");
  return { act1, act2, act3, act4 };
}

/** Projects Act expansion mastery counts from rendered Journal sticker snapshots. */
export function expansionMasteryFromStickers(
  stickers?: readonly { id?: string; owned: boolean }[],
): ExpansionMasteryFacts {
  const owned = new Set<string>();
  for (const item of stickers ?? []) {
    if (item.owned && typeof item.id === "string") owned.add(item.id);
  }
  return {
    act1: (owned.has("custodian") ? 1 : 0) + (owned.has("mill-keeper") ? 1 : 0),
    act2: (owned.has("harbor-master") ? 1 : 0) + (owned.has("glass-sculptor") ? 1 : 0),
    act3: (owned.has("quartz-guardian") ? 1 : 0) + (owned.has("ski-captain") ? 1 : 0),
    act4: owned.has("dream-stag"),
  };
}

/** Counts distinct Dream Memory Shrine Star Trophies earned in `state.encore`. */
export function countEncoreTrophies(encore: State["encore"]): number {
  return new Set(encore?.trophies ?? []).size;
}

/** Counts Bedroom or Clubhouse decor customizations (non-default swatches, pedestals, shelves). */
export function countDecorCustomizations(decor: State["decor"]): number {
  if (decor === undefined) return 0;
  const swatches = new Set<string>();
  if (decor.swatch !== undefined && decor.swatch !== "classic") swatches.add(decor.swatch);
  for (const id of decor.unlockedSwatches ?? []) {
    if (id !== "classic") swatches.add(id);
  }
  const pedestals = decor.pedestals === true ? 1 : 0;
  const placed = decor.bedroomSlots?.length ?? 0;
  return swatches.size + pedestals + placed;
}

/** Counts solved spatial tool puzzles recorded in `state.puzzles`. */
export function countSolvedPuzzles(puzzles: State["puzzles"]): number {
  if (puzzles === undefined) return 0;
  let count = 0;
  for (const solved of Object.values(puzzles)) {
    if (solved === true) count += 1;
  }
  return count;
}
