import type { State, TreatItem, World } from "./types";

export type SeedId =
  | "sunberry"
  | "bubblegum-mint"
  | "snowdrop-clover"
  | "starlight-berry";

export type BloomId =
  | "sunberry"
  | "mint-leaf"
  | "frost-clover"
  | "starlight-petal";

export type BedStage = "empty" | "seedling" | "sprout" | "blooming";

export type GardenBed = {
  seedId: SeedId | null;
  growth: number;
  watered: boolean;
};

export type GardenState = {
  beds: GardenBed[];
  blooms?: Record<string, number>;
  totalHarvests?: number;
  scrapsSpent?: number;
  scrapsBonus?: number;
  chaptersSeen?: number;
  starterClaimed?: boolean;
};

export type GardenSeedSpec = {
  id: SeedId;
  name: string;
  biome: string;
  price: number;
  calmsToBloom: number;
  bloomId: BloomId;
  bloomName: string;
  harvestYield: number;
  bonusTreatId: string | null;
  bonusSnacks: number;
  accent: string;
  description: string;
};

export type CraftedSnackSpec = TreatItem & {
  coins: number;
  scraps: number;
  blooms: Record<string, number>;
  sparkleBonus: number;
};

export type ToolId = "lantern" | "lasso" | "flute";
export type ToolTier = 1 | 2 | 3;

export type ToolTiers = {
  lantern?: ToolTier;
  lasso?: ToolTier;
  flute?: ToolTier;
};

export type ToolUpgradeSpec = {
  id: string;
  tool: ToolId;
  tier: 2 | 3;
  name: string;
  coins: number;
  scraps: number;
  blooms: Record<string, number>;
  summary: string;
  flavor: string;
};

export type GardenContent = {
  bedCount: number;
  seeds: GardenSeedSpec[];
  snacks: CraftedSnackSpec[];
  upgrades: ToolUpgradeSpec[];
};

export const GARDEN_BED_COUNT = 4;

export const SEED_IDS: readonly SeedId[] = [
  "sunberry",
  "bubblegum-mint",
  "snowdrop-clover",
  "starlight-berry",
];

export const BLOOM_IDS: readonly BloomId[] = [
  "sunberry",
  "mint-leaf",
  "frost-clover",
  "starlight-petal",
];

const SEED_SET: ReadonlySet<string> = new Set<string>(SEED_IDS);
const BLOOM_SET: ReadonlySet<string> = new Set<string>(BLOOM_IDS);

export const CHAPTER_MILESTONE_VARS: readonly string[] = [
  "club_open",
  "sue_joined",
  "jordan_joined",
  "clubhouse_claimed",
  "milo_revealed",
];

export function isSeedId(value: unknown): value is SeedId {
  return typeof value === "string" && SEED_SET.has(value);
}

export function isBloomId(value: unknown): value is BloomId {
  return typeof value === "string" && BLOOM_SET.has(value);
}

export function emptyGardenBed(): GardenBed {
  return { seedId: null, growth: 0, watered: false };
}

export function emptyGardenBeds(count = GARDEN_BED_COUNT): GardenBed[] {
  return Array.from({ length: count }, () => emptyGardenBed());
}

export function seedSpecFor(
  garden: GardenContent,
  seedId: string | null,
): GardenSeedSpec | undefined {
  if (seedId === null) return undefined;
  return garden.seeds.find((seed) => seed.id === seedId);
}

export function gardenBeds(state: Pick<State, "garden">): GardenBed[] {
  if (state.garden === undefined) return emptyGardenBeds();
  return Array.from(
    { length: GARDEN_BED_COUNT },
    (_, i) => state.garden?.beds[i] ?? emptyGardenBed(),
  );
}

export function bedStage(garden: GardenContent, bed: GardenBed): BedStage {
  if (bed.seedId === null) return "empty";
  const spec = seedSpecFor(garden, bed.seedId);
  const target = spec?.calmsToBloom ?? 2;
  if (bed.growth >= target) return "blooming";
  if (bed.growth <= 0) return "seedling";
  return "sprout";
}

export function bedSpriteFrame(garden: GardenContent, bed: GardenBed): string {
  const stage = bedStage(garden, bed);
  if (stage === "empty" || bed.seedId === null) return "bed-empty";
  return `${bed.seedId}-${stage}`;
}

export function seedCount(state: Pick<State, "seedPouch">, seedId: SeedId): number {
  return state.seedPouch?.[seedId] ?? 0;
}

export function bloomCount(state: Pick<State, "garden">, bloomId: BloomId): number {
  return state.garden?.blooms?.[bloomId] ?? 0;
}

export function bloomingBedCount(
  garden: GardenContent,
  state: Pick<State, "garden">,
): number {
  return gardenBeds(state).filter((bed) => bedStage(garden, bed) === "blooming").length;
}

export function totalCalmsCount(state: Pick<State, "calms">): number {
  let total = 0;
  for (const count of Object.values(state.calms)) {
    if (count > 0) total += count;
  }
  return total;
}

export function totalCaughtFish(state: Pick<State, "caughtFish">): number {
  let total = 0;
  for (const count of Object.values(state.caughtFish ?? {})) {
    if (count > 0) total += count;
  }
  return total;
}

/**
 * Fish & Star Scraps available for Fae's Inventor Workbench: earned deterministically
 * from calmed critters, caught Bubblegum Bay fish, and collected stickers minus spent.
 */
export function availableStarScraps(
  state: Pick<State, "calms" | "caughtFish" | "stickers" | "garden">,
): number {
  const earned =
    totalCalmsCount(state) + totalCaughtFish(state) + state.stickers.length;
  const spent = state.garden?.scrapsSpent ?? 0;
  const bonus = state.garden?.scrapsBonus ?? 0;
  return Math.max(0, earned + bonus - spent);
}

export function storyChapterCount(world: World, state: Pick<State, "ink">): number {
  let chapters = 0;
  for (const name of CHAPTER_MILESTONE_VARS) {
    if (world.storyVariable(state.ink, name) === true) chapters += 1;
  }
  return chapters;
}
