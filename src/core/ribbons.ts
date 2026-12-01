import { heartToHeartSummary } from "./heart-to-hearts";
import { journalKeepsakes, journalProgress, valleyCompletion } from "./journal";
import {
  countDecorCustomizations, countEncoreTrophies, countSolvedPuzzles,
  evaluateExpansionMastery, expansionMasteryFromStickers, type MeritRibbonJournalInput,
} from "./ribbons-mastery";
import {
  MERIT_RIBBON_IDS, MERIT_RIBBON_SPECS,
  type ExpansionMasteryFacts, type MeritRibbonCategory, type MeritRibbonEntry,
  type MeritRibbonFacts, type MeritRibbonId, type MeritRibbonSummary,
} from "./ribbons-specs";
import type { State, World } from "./types";

export {
  countDecorCustomizations, countEncoreTrophies, countSolvedPuzzles,
  evaluateExpansionMastery, MERIT_RIBBON_IDS,
  type ExpansionMasteryFacts, type MeritRibbonCategory, type MeritRibbonEntry,
  type MeritRibbonId, type MeritRibbonJournalInput, type MeritRibbonSummary,
};

function buildMeritRibbonSummary(facts: MeritRibbonFacts): MeritRibbonSummary {
  const ribbons: MeritRibbonEntry[] = MERIT_RIBBON_SPECS.map((spec) => {
    const result = spec.evaluate(facts);
    return {
      id: spec.id, title: spec.title, category: spec.category, color: spec.color,
      description: spec.description, progressText: result.progressText, earned: result.earned,
    };
  });
  const earned = ribbons.filter((item) => item.earned).length;
  const total = ribbons.length;
  return { earned, total, complete: earned === total, ribbons };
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
    ink: state.ink, stickers: state.stickers, party: state.party, finale: state.finale ?? null,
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
    stickersOwned, hasSue: memberIds.has("sue"), hasJordan: memberIds.has("jordan"),
    gemsFound, gemsTotal, fishCaught, fishTotal, prizesOwned, prizesTotal,
    tacoScore: input.arcadeRecords?.taco ?? 0,
    ownedKeepsakes, heartToHeartsCompleted,
    encoreTrophies: input.encoreTrophies ?? 0,
    decorCount: input.decorCount ?? 0,
    puzzlesSolved: input.puzzlesSolved ?? 0,
    expansionMastery: input.expansionMastery ?? expansionMasteryFromStickers(input.stickers),
    valleyComplete, collectiblesOwned, collectiblesTotal,
  });
}
