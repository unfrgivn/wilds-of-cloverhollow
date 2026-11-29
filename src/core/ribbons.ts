import { heartToHeartSummary } from "./heart-to-hearts";
import {
  journalKeepsakes,
  journalProgress,
  valleyCompletion,
} from "./journal";
import {
  MERIT_RIBBON_IDS,
  MERIT_RIBBON_SPECS,
  type ExpansionMasteryFacts,
  type MeritRibbonCategory,
  type MeritRibbonEntry,
  type MeritRibbonFacts,
  type MeritRibbonId,
  type MeritRibbonSummary,
} from "./ribbons-specs";
import type { State, World } from "./types";

export {
  MERIT_RIBBON_IDS,
  type ExpansionMasteryFacts,
  type MeritRibbonCategory,
  type MeritRibbonEntry,
  type MeritRibbonId,
  type MeritRibbonSummary,
};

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

function expansionMasteryFromStickers(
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

function buildMeritRibbonSummary(facts: MeritRibbonFacts): MeritRibbonSummary {
  const ribbons: MeritRibbonEntry[] = MERIT_RIBBON_SPECS.map((spec) => {
    const result = spec.evaluate(facts);
    return {
      id: spec.id,
      title: spec.title,
      category: spec.category,
      color: spec.color,
      description: spec.description,
      progressText: result.progressText,
      earned: result.earned,
    };
  });
  const earned = ribbons.filter((item) => item.earned).length;
  const total = ribbons.length;
  return {
    earned,
    total,
    complete: earned === total,
    ribbons,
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

/** Returns ribbons whose `earned` state transitioned from `false -> true` in tapestry order. */
export function newlyEarnedRibbons(
  prev: MeritRibbonSummary | null,
  next: MeritRibbonSummary,
): MeritRibbonEntry[] {
  if (prev === null) return [];
  const previouslyEarned = new Set<MeritRibbonId>(
    prev.ribbons.filter((item) => item.earned).map((item) => item.id),
  );
  return next.ribbons.filter((item) => item.earned && !previouslyEarned.has(item.id));
}

/** Evaluates all 20 canonical Valley Merit Ribbons from core world, state, and arcade records. */
export function evaluateMeritRibbons(
  world: Pick<World, "stickers" | "arcade" | "storyVariable">,
  state: Pick<State, "stickers" | "prizes" | "caughtFish" | "ink" | "party"> &
    Partial<Pick<State, "finale" | "encore" | "decor" | "puzzles" | "critters">>,
  records?: { taco?: number },
): MeritRibbonSummary {
  const progress = journalProgress(world, state);
  const completion = valleyCompletion(progress);
  const keepsakes = journalKeepsakes(world, state);
  const ownedKeepsakes = new Set<string>(
    keepsakes.filter((item) => item.owned).map((item) => item.id),
  );
  const partyIds = new Set(state.party.map((member) => member.id));
  const heartToHeartsCompleted = heartToHeartSummary(world, {
    ink: state.ink,
    stickers: state.stickers,
    party: state.party,
    finale: state.finale ?? null,
  }).completed;
  return buildMeritRibbonSummary({
    stickersOwned: progress.stickers.owned,
    hasSue: partyIds.has("sue"),
    hasJordan: partyIds.has("jordan"),
    gemsFound: progress.gems.owned,
    gemsTotal: progress.gems.total,
    fishCaught: progress.fish.owned,
    fishTotal: progress.fish.total,
    prizesOwned: progress.prizes.owned,
    prizesTotal: progress.prizes.total,
    tacoScore: records?.taco ?? 0,
    ownedKeepsakes,
    heartToHeartsCompleted,
    encoreTrophies: countEncoreTrophies(state.encore),
    decorCount: countDecorCustomizations(state.decor),
    puzzlesSolved: countSolvedPuzzles(state.puzzles),
    expansionMastery: evaluateExpansionMastery(world, state),
    valleyComplete: completion.complete,
    collectiblesOwned: completion.owned,
    collectiblesTotal: completion.total,
  });
}

/** Projects all 20 Valley Merit Ribbons directly from a rendered JournalView snapshot. */
export function evaluateMeritRibbonsFromJournal(
  input: MeritRibbonJournalInput,
): MeritRibbonSummary {
  const stickersOwned =
    input.stickers !== undefined && input.stickers.length > 0
      ? input.stickers.filter((item) => item.owned).length
      : (input.stickersOwned ?? 0);
  const stickersTotal =
    input.stickersTotal ?? (input.stickers !== undefined ? input.stickers.length : 0);
  const prizesOwned =
    input.prizes !== undefined && input.prizes.length > 0
      ? input.prizes.filter((item) => item.owned).length
      : (input.prizesOwned ?? 0);
  const prizesTotal =
    input.prizesTotal ?? (input.prizes !== undefined ? input.prizes.length : 0);
  const fishCaught = input.fish?.filter((item) => item.owned).length ?? 0;
  const fishTotal = input.fish !== undefined && input.fish.length > 0 ? input.fish.length : 6;
  const ownedKeepsakes = new Set<string>(
    (input.keepsakes ?? []).filter((item) => item.owned).map((item) => item.id),
  );
  const keepsakesTotal = input.keepsakes?.length ?? 0;
  const gemsFound =
    input.gems?.found ??
    (input.starGems !== undefined ? input.starGems.filter((item) => item.found).length : 0);
  const gemsTotal =
    input.gems?.total ??
    (input.starGems !== undefined && input.starGems.length > 0 ? input.starGems.length : 7);
  const memberIds = new Set((input.members ?? []).map((member) => member.id));
  const hasTotals = stickersTotal > 0 && prizesTotal > 0 && keepsakesTotal > 0;
  const collectiblesOwned =
    stickersOwned + prizesOwned + fishCaught + ownedKeepsakes.size + gemsFound;
  const collectiblesTotal = hasTotals
    ? stickersTotal + prizesTotal + fishTotal + keepsakesTotal + gemsTotal
    : 0;
  const valleyComplete =
    input.valleyComplete === true ||
    (input.valleyComplete === undefined &&
      collectiblesTotal > 0 &&
      collectiblesOwned >= collectiblesTotal);
  const heartToHeartsCompleted =
    input.heartToHeartsCompleted ?? input.heartToHearts?.completed ?? 0;

  return buildMeritRibbonSummary({
    stickersOwned,
    hasSue: memberIds.has("sue"),
    hasJordan: memberIds.has("jordan"),
    gemsFound,
    gemsTotal,
    fishCaught,
    fishTotal,
    prizesOwned,
    prizesTotal,
    tacoScore: input.arcadeRecords?.taco ?? 0,
    ownedKeepsakes,
    heartToHeartsCompleted,
    encoreTrophies: input.encoreTrophies ?? 0,
    decorCount: input.decorCount ?? 0,
    puzzlesSolved: input.puzzlesSolved ?? 0,
    expansionMastery: input.expansionMastery ?? expansionMasteryFromStickers(input.stickers),
    valleyComplete,
    collectiblesOwned,
    collectiblesTotal,
  });
}
