import type { CheckSpec, Critter, State, Wild, World } from "./types";
import { oldFriend } from "./encounter";
import { battleParty } from "./party";

export {
  activeFoeIndices, activeTargetIndex, allFoesSoothed, applyFluteChorusToFoes, applySkillToFoes,
  battleEnergyMax, battleFoes, buildFormationBattle, commandTargetScope, cycleTargetIndex,
  foeCalmLimit, formationRewards, type FormationBattleOptions, type FormationRewardSummary,
} from "./battle-formations-ops";

export type BiomeFormation = {
  id: string; area: string; title: string; critterIds: readonly string[];
  signatureBurst?: CheckSpec; bigSignatureBurst?: CheckSpec;
};

export const BIOME_FORMATIONS: readonly BiomeFormation[] = [
  { id: "bay-pair", area: "bay", title: "Bay Splash Duo", critterIds: ["pup", "crab"] },
  {
    id: "woods-pair", area: "woods", title: "Woodland Mischief Duo",
    critterIds: ["raccoon", "squirrel"],
    signatureBurst: { kind: "which-one", showTicks: 32, shuffles: 4,
      swapTicks: 20, pickTicks: 120 },
    bigSignatureBurst: { kind: "which-one", showTicks: 28, shuffles: 5,
      swapTicks: 18, pickTicks: 110 },
  },
  { id: "pass-pair", area: "pass", title: "Snowdrift Duo", critterIds: ["penguin", "hamster"] },
  { id: "cavern-pair", area: "cavern", title: "Crystal Echo Duo",
    critterIds: ["bat", "crystal-mole"] },
  { id: "bay-trio", area: "bay", title: "Bubblegum Beach Jam",
    critterIds: ["pup", "crab", "bluebird"] },
  {
    id: "woods-trio", area: "woods", title: "Whispering Woods Ruckus",
    critterIds: ["raccoon", "squirrel", "bunny"],
    signatureBurst: { kind: "which-one", showTicks: 30, shuffles: 4,
      swapTicks: 19, pickTicks: 120 },
    bigSignatureBurst: { kind: "which-one", showTicks: 26, shuffles: 5,
      swapTicks: 17, pickTicks: 110 },
  },
  { id: "pass-trio", area: "pass", title: "Pinecone Avalanche Trio",
    critterIds: ["penguin", "hamster", "bluebird"] },
  {
    id: "arcade-encore", area: "arcade", title: "Mr. Pip's Jackpot Encore",
    critterIds: ["arcade-keeper", "pup"],
    signatureBurst: { kind: "whack", pops: 5, stayTicks: 28, gapTicks: 8 },
    bigSignatureBurst: { kind: "whack", pops: 6, stayTicks: 24, gapTicks: 7 },
  },
  { id: "park-pair", area: "lane", title: "Meadow Bounce Duo", critterIds: ["pup", "lamb"] },
  { id: "park-trio", area: "lane", title: "Meadow Pond Jamboree",
    critterIds: ["pup", "lamb", "fountain-frog"] },
  { id: "hills-pair", area: "hills", title: "Clover Hills Duo", critterIds: ["lamb", "hedgehog"] },
  { id: "hills-trio", area: "hills", title: "Starlight Hills Trio",
    critterIds: ["lamb", "hedgehog", "moon-owl"] },
  { id: "field-pair", area: "field", title: "Recess Rally Duo",
    critterIds: ["gym-pup", "oak-squirrel"] },
  { id: "island-pair", area: "island", title: "Starlight Shore Duo",
    critterIds: ["crab", "bluebird"] },
  { id: "island-trio", area: "island", title: "Starlight Cove Trio",
    critterIds: ["crab", "bluebird", "moon-owl"] },
  { id: "summit-pair", area: "summit", title: "Alpine Summit Duo",
    critterIds: ["penguin", "hamster"] },
  { id: "mist-pair", area: "mist", title: "Misty Hollow Duo", critterIds: ["moon-owl", "raccoon"] },
  { id: "mist-trio", area: "mist", title: "Misty Trail Mischief",
    critterIds: ["moon-owl", "raccoon", "cat"] },
  { id: "enchanted-trio", area: "enchanted", title: "Enchanted Canopy Trio",
    critterIds: ["moon-owl", "raccoon", "cat"] },
  { id: "lane-pair", area: "lane", title: "Sunberry Hop Duo", critterIds: ["bunny", "frog"] },
  { id: "lane-trio", area: "lane", title: "Sunberry Lane Parade",
    critterIds: ["bunny", "frog", "pup"] },
  { id: "crossing-pair", area: "crossing", title: "Willowbrook Dash Duo",
    critterIds: ["frog", "squirrel"] },
  { id: "crossing-trio", area: "crossing", title: "Willowbrook Crossing Crew",
    critterIds: ["frog", "squirrel", "bunny"] },
  { id: "boardwalk-pair", area: "boardwalk", title: "Salt-Marsh Breeze Duo",
    critterIds: ["bluebird", "crab"] },
  { id: "boardwalk-trio", area: "boardwalk", title: "Salt-Marsh Boardwalk Bash",
    critterIds: ["bluebird", "crab", "bunny"] },
  { id: "enchanted-canopy", area: "canopy-bridges", title: "Starlight Canopy Flutter",
    critterIds: ["star-moth", "moon-owl", "raccoon"] },
  { id: "cavern-mirrors-pair", area: "cavern-mirrors", title: "UV Prism Echo Duo",
    critterIds: ["echo-fox", "quartz-badger"] },
  { id: "cavern-mirrors-trio", area: "cavern-mirrors", title: "Crystal Geode Chorus",
    critterIds: ["echo-fox", "quartz-badger", "crystal-mole"] },
  { id: "kelp-cove-pair", area: "kelp-cove", title: "Kelp Tide Splash Duo",
    critterIds: ["otter", "pelican"] },
  { id: "kelp-cove-trio", area: "kelp-cove", title: "Whispering Kelp Trio",
    critterIds: ["otter", "pelican", "crab"] },
];

export function formationById(id: string): BiomeFormation | null {
  return BIOME_FORMATIONS.find((item) => item.id === id) ?? null;
}
export function allFormations(): readonly BiomeFormation[] { return BIOME_FORMATIONS; }
export function formationPartnersForArea(areaId: string): BiomeFormation[] {
  return BIOME_FORMATIONS.filter((item) => item.area === areaId);
}

/**
 * Resolves a biome pair or trio formation for repeat visits so first-visit
 * single-foe story encounters and recorded golden sims remain 100% unchanged.
 */
export function resolveBiomeFormation(
  world: World, state: State, leadCritter: Critter, wildTouch: Wild | undefined,
): BiomeFormation | null {
  if (wildTouch === undefined || oldFriend(world, state, leadCritter)) return null;
  const partyCount = battleParty(world, state.party).length; if (partyCount < 2) return null;
  const calms = state.calms[leadCritter.species] ?? 0; if (calms < 1) return null;
  const inArea = BIOME_FORMATIONS.filter((item) =>
    item.area === state.area && item.critterIds[0] === leadCritter.id &&
    item.critterIds.every((id) => {
      const entry = world.critters[id];
      return entry !== undefined && (state.calms[entry.species] ?? 0) >= 1;
    }),
  );
  if (inArea.length === 0) return null;
  if (calms === 2 && partyCount >= 3) {
    const trio = inArea.find((item) => item.critterIds.length === 3);
    if (trio !== undefined) return trio;
  }
  const pair = inArea.find((item) => item.critterIds.length === 2);
  return pair ?? inArea[0] ?? null;
}
