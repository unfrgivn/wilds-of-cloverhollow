import {
  encoreJournalSummary,
  evaluatePartySkillBook,
  evaluatePuzzleLedger,
  levelForXp,
  type State,
  type World,
} from "../core";

export type SlotMasteryKnown = {
  stickersOwned: number;
  stickersTotal: number;
  gemsFound: number;
  gemsTotal: number;
  ribbonsEarned: number;
  ribbonsTotal: number;
};

export type SlotMasteryProjection = {
  partyLevel: number;
  masteryPercent: number;
  masteryOwned: number;
  masteryTotal: number;
};

function clampPillar(
  rawOwned: number,
  rawTotal: number,
): { owned: number; total: number } {
  const total = Math.max(0, Math.floor(rawTotal));
  if (total <= 0) return { owned: 0, total: 0 };
  const owned = Math.max(0, Math.min(total, Math.floor(rawOwned)));
  return { owned, total };
}

/**
 * Evaluates a save slot's party level (`state.xp`) and overall Valley Mastery
 * percentage across the same 6 pillars as Field Treasures' Valley Completion
 * Passport: Stickers, Star Gems, Merit Ribbons, Party Skills, Spatial Puzzles,
 * and (post-finale only when `encore.unlocked === true`) Dream Encore Trophies.
 */
export function evaluateSlotMastery(
  world: World,
  state: State,
  known: SlotMasteryKnown,
): SlotMasteryProjection {
  const partyLevel = levelForXp(world.levels, state.xp);
  const skills = evaluatePartySkillBook(world, state);
  const puzzles = evaluatePuzzleLedger(world, state);
  const encore = encoreJournalSummary(world, state);

  const pillars = [
    clampPillar(known.stickersOwned, known.stickersTotal),
    clampPillar(known.gemsFound, known.gemsTotal),
    clampPillar(known.ribbonsEarned, known.ribbonsTotal),
    clampPillar(skills.learnedTotal, skills.totalSkills),
    clampPillar(puzzles.solvedCount, puzzles.totalCount),
  ];
  if (encore.unlocked) {
    pillars.push(clampPillar(encore.earned, encore.total));
  }

  let masteryOwned = 0;
  let masteryTotal = 0;
  for (const pillar of pillars) {
    masteryOwned += pillar.owned;
    masteryTotal += pillar.total;
  }
  const masteryPercent =
    masteryTotal > 0 ? Math.min(100, Math.round((masteryOwned / masteryTotal) * 100)) : 0;

  return { partyLevel, masteryPercent, masteryOwned, masteryTotal };
}
