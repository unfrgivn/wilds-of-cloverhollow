import type { State, World } from "./types";
import { addTreat } from "./battle-view";
import {
  GARDEN_BED_COUNT, bloomCount, emptyGardenBed, emptyGardenBeds, gardenBeds, seedCount,
  seedSpecFor, storyChapterCount, type BloomId, type GardenContent, type SeedId,
} from "./garden-catalog";
import { withGarden, withSeedPouch } from "./garden-normalize";

export * from "./garden-catalog";
export * from "./garden-normalize";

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
export function harvestBed(garden: GardenContent, state: State, bedIndex: number): HarvestResult {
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
