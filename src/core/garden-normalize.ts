import type { State } from "./types";
import {
  BLOOM_IDS,
  GARDEN_BED_COUNT,
  SEED_IDS,
  emptyGardenBed,
  isBloomId,
  isSeedId,
  type GardenBed,
  type GardenState,
} from "./garden-catalog";

const GARDEN_KEYS: ReadonlySet<string> = new Set([
  "beds",
  "blooms",
  "totalHarvests",
  "scrapsSpent",
  "scrapsBonus",
  "chaptersSeen",
  "starterClaimed",
]);

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntInRange(value: unknown, min: number, max: number): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function positiveInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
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
  const totalHarvests = positiveInt(garden.totalHarvests);
  const scrapsSpent = positiveInt(garden.scrapsSpent);
  const scrapsBonus = positiveInt(garden.scrapsBonus);
  const chaptersSeen = positiveInt(garden.chaptersSeen);
  const starterClaimed = garden.starterClaimed === true ? true : undefined;
  if (
    !anyPlanted &&
    blooms === undefined &&
    totalHarvests === undefined &&
    scrapsSpent === undefined &&
    scrapsBonus === undefined &&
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
    ...(scrapsBonus === undefined ? {} : { scrapsBonus }),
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
  return Object.entries(value).every(([id, count]) => isSeedId(id) && isIntInRange(count, 1, 99));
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
    if (!isIntInRange(bed.growth, 0, 9)) return false;
    if (typeof bed.watered !== "boolean") return false;
    if (bed.seedId === null && (bed.growth !== 0 || bed.watered)) return false;
  }
  if (value.blooms !== undefined) {
    if (!isObj(value.blooms)) return false;
    for (const [id, count] of Object.entries(value.blooms)) {
      if (!isBloomId(id) || !isIntInRange(count, 1, 99)) return false;
    }
  }
  if (value.totalHarvests !== undefined && !isIntInRange(value.totalHarvests, 0, 99999)) {
    return false;
  }
  if (value.scrapsSpent !== undefined && !isIntInRange(value.scrapsSpent, 0, 99999)) return false;
  if (value.scrapsBonus !== undefined && !isIntInRange(value.scrapsBonus, 0, 99999)) return false;
  if (value.chaptersSeen !== undefined && !isIntInRange(value.chaptersSeen, 0, 20)) return false;
  if (value.starterClaimed !== undefined && typeof value.starterClaimed !== "boolean") return false;
  return true;
}
