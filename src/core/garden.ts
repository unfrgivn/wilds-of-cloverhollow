import type { State, TreatItem, World } from "./types";
import { addTreat } from "./battle-view";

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

const GARDEN_KEYS: ReadonlySet<string> = new Set([
  "beds",
  "blooms",
  "totalHarvests",
  "scrapsSpent",
  "chaptersSeen",
  "starterClaimed",
]);

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

export function normalizeSeedPouch(
  pouch: Record<string, number> | undefined,
): Record<string, number> | undefined {
  if (pouch === undefined) return undefined;
  const cleaned: Record<string, number> = {};
  for (const id of SEED_IDS) {
    const raw = pouch[id];
    if (typeof raw === "number" && Number.isInteger(raw) && raw > 0) {
      cleaned[id] = Math.min(99, raw);
    }
  }
  return Object.keys(cleaned).length === 0 ? undefined : cleaned;
}

export function withSeedPouch(
  state: State,
  pouch: Record<string, number> | undefined,
): State {
  const normalized = normalizeSeedPouch(pouch);
  if (normalized === undefined) {
    if (state.seedPouch === undefined) return state;
    const { seedPouch: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, seedPouch: normalized };
}

function normalizeBlooms(
  blooms: Record<string, number> | undefined,
): Record<string, number> | undefined {
  if (blooms === undefined) return undefined;
  const cleaned: Record<string, number> = {};
  for (const id of BLOOM_IDS) {
    const raw = blooms[id];
    if (typeof raw === "number" && Number.isInteger(raw) && raw > 0) {
      cleaned[id] = Math.min(99, raw);
    }
  }
  return Object.keys(cleaned).length === 0 ? undefined : cleaned;
}

/** Strips default/empty garden states back to `undefined` for hash-safe v10 saves. */
export function normalizeGarden(
  garden: GardenState | undefined,
): GardenState | undefined {
  if (garden === undefined) return undefined;
  const beds: GardenBed[] = Array.from({ length: GARDEN_BED_COUNT }, (_, index) => {
    const raw = garden.beds[index];
    if (raw === undefined || raw.seedId === null || !isSeedId(raw.seedId)) {
      return emptyGardenBed();
    }
    return {
      seedId: raw.seedId,
      growth: Math.max(0, Math.min(9, Math.floor(raw.growth))),
      watered: raw.watered === true,
    };
  });
  const anyPlanted = beds.some((bed) => bed.seedId !== null);
  const blooms = normalizeBlooms(garden.blooms);
  const totalHarvests =
    typeof garden.totalHarvests === "number" &&
    Number.isInteger(garden.totalHarvests) &&
    garden.totalHarvests > 0
      ? garden.totalHarvests
      : undefined;
  const scrapsSpent =
    typeof garden.scrapsSpent === "number" &&
    Number.isInteger(garden.scrapsSpent) &&
    garden.scrapsSpent > 0
      ? garden.scrapsSpent
      : undefined;
  const chaptersSeen =
    typeof garden.chaptersSeen === "number" &&
    Number.isInteger(garden.chaptersSeen) &&
    garden.chaptersSeen > 0
      ? garden.chaptersSeen
      : undefined;
  const starterClaimed = garden.starterClaimed === true ? true : undefined;
  if (
    !anyPlanted &&
    blooms === undefined &&
    totalHarvests === undefined &&
    scrapsSpent === undefined &&
    chaptersSeen === undefined &&
    starterClaimed === undefined
  ) {
    return undefined;
  }
  return {
    beds,
    ...(blooms === undefined ? {} : { blooms }),
    ...(totalHarvests === undefined ? {} : { totalHarvests }),
    ...(scrapsSpent === undefined ? {} : { scrapsSpent }),
    ...(chaptersSeen === undefined ? {} : { chaptersSeen }),
    ...(starterClaimed === undefined ? {} : { starterClaimed }),
  };
}

export function withGarden(state: State, garden: GardenState | undefined): State {
  const normalized = normalizeGarden(garden);
  if (normalized === undefined) {
    if (state.garden === undefined) return state;
    const { garden: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, garden: normalized };
}

export function validSeedPouch(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isObj(value)) return false;
  return Object.entries(value).every(
    ([id, count]) =>
      isSeedId(id) &&
      typeof count === "number" &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= 99,
  );
}

export function validGardenState(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isObj(value)) return false;
  for (const key of Object.keys(value)) {
    if (!GARDEN_KEYS.has(key)) return false;
  }
  if (!Array.isArray(value.beds) || value.beds.length !== GARDEN_BED_COUNT) {
    return false;
  }
  for (const bed of value.beds) {
    if (!isObj(bed)) return false;
    for (const key of Object.keys(bed)) {
      if (key !== "seedId" && key !== "growth" && key !== "watered") return false;
    }
    if (bed.seedId !== null && !isSeedId(bed.seedId)) return false;
    if (
      typeof bed.growth !== "number" ||
      !Number.isInteger(bed.growth) ||
      bed.growth < 0 ||
      bed.growth > 9
    ) {
      return false;
    }
    if (typeof bed.watered !== "boolean") return false;
    if (bed.seedId === null && (bed.growth !== 0 || bed.watered)) return false;
  }
  if (value.blooms !== undefined) {
    if (!isObj(value.blooms)) return false;
    for (const [id, count] of Object.entries(value.blooms)) {
      if (
        !isBloomId(id) ||
        typeof count !== "number" ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 99
      ) {
        return false;
      }
    }
  }
  if (
    value.totalHarvests !== undefined &&
    (typeof value.totalHarvests !== "number" ||
      !Number.isInteger(value.totalHarvests) ||
      value.totalHarvests < 0 ||
      value.totalHarvests > 99999)
  ) {
    return false;
  }
  if (
    value.scrapsSpent !== undefined &&
    (typeof value.scrapsSpent !== "number" ||
      !Number.isInteger(value.scrapsSpent) ||
      value.scrapsSpent < 0 ||
      value.scrapsSpent > 99999)
  ) {
    return false;
  }
  if (
    value.chaptersSeen !== undefined &&
    (typeof value.chaptersSeen !== "number" ||
      !Number.isInteger(value.chaptersSeen) ||
      value.chaptersSeen < 0 ||
      value.chaptersSeen > 20)
  ) {
    return false;
  }
  if (
    value.starterClaimed !== undefined &&
    typeof value.starterClaimed !== "boolean"
  ) {
    return false;
  }
  return true;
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
  return Math.max(0, earned - spent);
}

export function storyChapterCount(world: World, state: Pick<State, "ink">): number {
  let chapters = 0;
  for (const name of CHAPTER_MILESTONE_VARS) {
    if (world.storyVariable(state.ink, name) === true) chapters += 1;
  }
  return chapters;
}

export function addSeed(state: State, seedId: SeedId, count = 1): State {
  if (count <= 0) return state;
  const current = state.seedPouch?.[seedId] ?? 0;
  return withSeedPouch(state, {
    ...(state.seedPouch ?? {}),
    [seedId]: Math.min(99, current + count),
  });
}

export function purchaseSeed(
  garden: GardenContent,
  state: State,
  seedId: SeedId,
  priceOverride?: number,
): State {
  const spec = seedSpecFor(garden, seedId);
  if (spec === undefined) return state;
  const price = priceOverride ?? spec.price;
  if (price < 0 || state.coins < price) return state;
  return addSeed({ ...state, coins: state.coins - price }, seedId, 1);
}

export function claimStarterSeeds(world: World, state: State): State {
  if (state.garden?.starterClaimed === true) return state;
  const seeded = addSeed(state, "sunberry", 2);
  const current = seeded.garden ?? { beds: emptyGardenBeds() };
  return withGarden(seeded, {
    ...current,
    starterClaimed: true,
    chaptersSeen: Math.max(current.chaptersSeen ?? 0, storyChapterCount(world, seeded)),
  });
}

export function plantSeed(
  world: World,
  state: State,
  bedIndex: number,
  seedId: SeedId,
): State {
  if (bedIndex < 0 || bedIndex >= GARDEN_BED_COUNT) return state;
  if (seedCount(state, seedId) <= 0) return state;
  const beds = gardenBeds(state);
  const existing = beds[bedIndex];
  if (existing === undefined || existing.seedId !== null) return state;

  const nextPouch = {
    ...(state.seedPouch ?? {}),
    [seedId]: seedCount(state, seedId) - 1,
  };
  const nextBeds = beds.map((bed, idx) =>
    idx === bedIndex ? { seedId, growth: 0, watered: false } : bed,
  );
  const currentGarden = state.garden ?? { beds: emptyGardenBeds() };
  const chaptersSeen = Math.max(
    currentGarden.chaptersSeen ?? 0,
    storyChapterCount(world, state),
  );
  return withGarden(withSeedPouch(state, nextPouch), {
    ...currentGarden,
    beds: nextBeds,
    chaptersSeen,
  });
}

/**
 * Deterministic watering boost (zero wall-clock timers): advances a planted,
 * non-blooming bed by +1 growth once per calm/chapter cycle (`watered` resets
 * on the next battle calm or story chapter milestone).
 */
export function waterBed(
  garden: GardenContent,
  state: State,
  bedIndex: number,
  dewBonus = 0,
): State {
  if (bedIndex < 0 || bedIndex >= GARDEN_BED_COUNT) return state;
  if (state.garden === undefined) return state;
  const beds = gardenBeds(state);
  const bed = beds[bedIndex];
  if (bed === undefined || bed.seedId === null || bed.watered) return state;
  const spec = seedSpecFor(garden, bed.seedId);
  if (spec === undefined || bed.growth >= spec.calmsToBloom) return state;

  const gain = 1 + Math.max(0, Math.floor(dewBonus));
  const nextBeds = beds.map((item, idx) =>
    idx === bedIndex
      ? {
          ...item,
          growth: Math.min(spec.calmsToBloom, item.growth + gain),
          watered: true,
        }
      : item,
  );
  return withGarden(state, { ...state.garden, beds: nextBeds });
}

function advancePlantedBeds(
  garden: GardenContent,
  state: State,
  steps: number,
  chaptersSeen?: number,
): State {
  if (state.garden === undefined || steps <= 0) return state;
  let changed = chaptersSeen !== undefined && chaptersSeen !== state.garden.chaptersSeen;
  const nextBeds = gardenBeds(state).map((bed) => {
    if (bed.seedId === null) return bed;
    const spec = seedSpecFor(garden, bed.seedId);
    if (spec === undefined) return bed;
    const nextGrowth = Math.min(spec.calmsToBloom, bed.growth + steps);
    const nextWatered = false;
    if (nextGrowth !== bed.growth || bed.watered !== nextWatered) changed = true;
    return { ...bed, growth: nextGrowth, watered: nextWatered };
  });
  if (!changed) return state;
  return withGarden(state, {
    ...state.garden,
    beds: nextBeds,
    ...(chaptersSeen === undefined ? {} : { chaptersSeen }),
  });
}

/**
 * Deterministic growth hook fired when a battle finishes calming a critter.
 * No-op whenever `state.garden === undefined`, keeping untouched saves hash-identical.
 */
export function advanceGardenOnCalm(
  garden: GardenContent,
  state: State,
  calmsDelta = 1,
  dewBonus = 0,
): State {
  if (state.garden === undefined || calmsDelta <= 0) return state;
  return advancePlantedBeds(garden, state, calmsDelta + Math.max(0, dewBonus));
}

/**
 * Deterministic growth hook fired when Fae progresses a story chapter milestone
 * while her Clubhouse garden is initialized. No-op when `state.garden === undefined`.
 */
export function advanceGardenOnChapter(world: World, state: State): State {
  if (state.garden === undefined) return state;
  const chapters = storyChapterCount(world, state);
  const previous = state.garden.chaptersSeen ?? 0;
  if (chapters <= previous) return state;
  return advancePlantedBeds(world.garden, state, chapters - previous, chapters);
}

export type HarvestResult = {
  state: State;
  harvested: boolean;
  bloomId: BloomId | null;
  bloomYield: number;
  bonusTreatId: string | null;
  bonusSnacks: number;
};

/**
 * Harvests a blooming planter bed: resets bed to `empty`, grants bloom ingredients
 * into `state.garden.blooms`, and grants bonus specialty treats / snacks directly
 * into Fae's inventory!
 */
export function harvestBed(
  garden: GardenContent,
  state: State,
  bedIndex: number,
): HarvestResult {
  const none: HarvestResult = {
    state,
    harvested: false,
    bloomId: null,
    bloomYield: 0,
    bonusTreatId: null,
    bonusSnacks: 0,
  };
  if (bedIndex < 0 || bedIndex >= GARDEN_BED_COUNT) return none;
  if (state.garden === undefined) return none;
  const beds = gardenBeds(state);
  const bed = beds[bedIndex];
  if (bed === undefined || bed.seedId === null) return none;
  const spec = seedSpecFor(garden, bed.seedId);
  if (spec === undefined || bed.growth < spec.calmsToBloom) return none;

  const nextBeds = beds.map((item, idx) => (idx === bedIndex ? emptyGardenBed() : item));
  const nextBlooms = {
    ...(state.garden.blooms ?? {}),
    [spec.bloomId]: Math.min(99, bloomCount(state, spec.bloomId) + spec.harvestYield),
  };
  let nextState = withGarden(state, {
    ...state.garden,
    beds: nextBeds,
    blooms: nextBlooms,
    totalHarvests: (state.garden.totalHarvests ?? 0) + 1,
  });
  if (spec.bonusTreatId !== null) {
    nextState = addTreat(nextState, spec.bonusTreatId, 1);
  }
  if (spec.bonusSnacks > 0) {
    nextState = { ...nextState, snacks: nextState.snacks + spec.bonusSnacks };
  }
  return {
    state: nextState,
    harvested: true,
    bloomId: spec.bloomId,
    bloomYield: spec.harvestYield,
    bonusTreatId: spec.bonusTreatId,
    bonusSnacks: spec.bonusSnacks,
  };
}
