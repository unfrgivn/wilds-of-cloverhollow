import type { SkillRole } from "./skills-types";

/** What a skill costs in a fight. The menus and the fight both read it here. */
type Priced = { mpCost: number; rest: number; role: SkillRole };

/** Stars Fae spends to sing a learned song. */
export function songStars(skill: Priced): 1 | 2 {
  return skill.role === "offense" && skill.mpCost >= 3 ? 2 : 1;
}

/** Seconds before a friend can act again after this move: bigger move, longer refill. */
export function friendRecharge(skill: Priced): number {
  return Math.min(16, Math.max(6, 6 + skill.mpCost * 1.5 + skill.rest * 2));
}

/** What one round is worth to a friend catching their breath. */
const ROUND_REST = 11;

export function arenaCostLabel(actorId: string, skill: Priced): string {
  if (actorId !== "fae") {
    return friendRecharge(skill) <= ROUND_REST ? "Ready every turn" : "Ready every other turn";
  }
  return songStars(skill) === 1 ? "1 star" : "2 stars";
}
