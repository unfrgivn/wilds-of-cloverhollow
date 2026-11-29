import {
  actorLevelInState,
  isEncoreShrineUnlocked,
  learnedSkillsForActor,
  ownedBadgeIds,
  type State,
  type World,
} from "../core";
import type { DiscoveryId } from "./discovery-catalog";

export type DiscoveryWorld = Pick<
  World,
  "areas" | "badges" | "critters" | "encore" | "levels" | "skills" | "storyVariable"
>;

export type ObserveSnapshot = {
  ink: string;
  area: string;
  xp: number;
  stickers: State["stickers"];
  badges: State["badges"];
  party: State["party"];
  garden: State["garden"];
  critters: State["critters"];
  sparkle: number;
};

/**
 * Pure detector returning every major ability/feature currently unlocked in `state`.
 * Never mutates `state` or `world`.
 */
export function detectUnlockedDiscoveries(
  world: DiscoveryWorld,
  state: State,
): DiscoveryId[] {
  const flag = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  const hasLantern = flag("has_lantern");
  const hasLasso = flag("has_lasso");
  const hasFlute = flag("has_flute");
  const clubhouseClaimed = flag("clubhouse_claimed");
  const gardenPlanted = flag("garden_planted");
  const sueJoined = flag("sue_joined");
  const jordanJoined = flag("jordan_joined");

  const hasCharmPins = ownedBadgeIds(world, state).length >= 2;
  const hasDualCombos =
    sueJoined ||
    jordanJoined ||
    state.party.some((member) => member.id === "sue" || member.id === "jordan") ||
    (state.battle !== null && (state.battle.sparkle ?? 0) >= 2);
  const hasGarden = clubhouseClaimed || gardenPlanted || state.garden !== undefined;
  const hasEncore = isEncoreShrineUnlocked(world, state);
  const hasSkills =
    learnedSkillsForActor(world, "fae", actorLevelInState(world, state, "fae")).length > 0 ||
    state.party.some(
      (member) =>
        learnedSkillsForActor(world, member.id, actorLevelInState(world, state, member.id))
          .length > 0,
    );
  const areaLand = world.areas[state.area]?.land;
  const hasValleyMap =
    (areaLand !== undefined && areaLand !== "cloverhollow") ||
    flag("visited_hills") ||
    flag("found_mist_way");

  const unlocked: DiscoveryId[] = [];
  if (hasLantern) unlocked.push("lantern");
  if (hasLasso) unlocked.push("lasso");
  if (hasFlute) unlocked.push("flute");
  if (hasCharmPins) unlocked.push("charm-pins");
  if (hasDualCombos) unlocked.push("dual-combos");
  if (hasGarden) unlocked.push("clubhouse-garden");
  if (hasEncore) unlocked.push("encore-shrine");
  if (hasSkills) unlocked.push("skills");
  if (hasValleyMap) unlocked.push("valley-map");
  return unlocked;
}

/**
 * Pure unlock-diff classifier. Returns newly unlocked, previously unseen
 * discovery IDs in canonical order during live gameplay; always returns `[]`
 * during paused harness stepping or non-live transitions.
 */
export function diffNewDiscoveries(
  previousUnlocked: ReadonlySet<DiscoveryId>,
  nextUnlocked: readonly DiscoveryId[],
  seenIds: ReadonlySet<DiscoveryId>,
  options: { live: boolean },
): DiscoveryId[] {
  if (!options.live) return [];
  const added: DiscoveryId[] = [];
  for (const id of nextUnlocked) {
    if (!previousUnlocked.has(id) && !seenIds.has(id)) {
      added.push(id);
    }
  }
  return added;
}

/** Returns true when every discovery-relevant slice of `state` matches `prev` by reference. */
export function snapshotMatches(prev: ObserveSnapshot | null, state: State): boolean {
  if (prev === null) return false;
  return (
    prev.ink === state.ink &&
    prev.area === state.area &&
    prev.xp === state.xp &&
    prev.stickers === state.stickers &&
    prev.badges === state.badges &&
    prev.party === state.party &&
    prev.garden === state.garden &&
    prev.critters === state.critters &&
    prev.sparkle === (state.battle?.sparkle ?? 0)
  );
}

/** Captures a shallow snapshot of every discovery-relevant slice of `state`. */
export function captureSnapshot(state: State): ObserveSnapshot {
  return {
    ink: state.ink,
    area: state.area,
    xp: state.xp,
    stickers: state.stickers,
    badges: state.badges,
    party: state.party,
    garden: state.garden,
    critters: state.critters,
    sparkle: state.battle?.sparkle ?? 0,
  };
}
