import {
  createState,
  journalProgress,
  parseSave,
  stableHash,
  STAR_GEM_VARIABLES,
  valleyCompletion,
  type Fixture,
  type State,
  type World,
} from "../core";
import { evaluateMeritRibbons, MERIT_RIBBON_IDS } from "../core/ribbons";
import {
  defaultMinigameRecords,
  type MinigameRecords,
} from "../platform/minigame-records";
import {
  buildSpeciesXp,
  defaultSaveStorageAdapter,
  type SaveMeta,
  type SaveStorageAdapter,
  type SaveStore,
} from "./save-storage";

export type SlotIndex = 1 | 2 | 3;

export const SLOT_INDICES: readonly SlotIndex[] = [1, 2, 3];
export const LEGACY_SAVE_KEY = "cloverhollow-save";
export const ACTIVE_SLOT_KEY = "cloverhollow-active-slot";
export const SLOT_META_KEY = "cloverhollow-save-meta";

export function slotStorageKey(slot: SlotIndex): string {
  return `cloverhollow-save-slot-${slot}`;
}

export function isSlotIndex(value: unknown): value is SlotIndex {
  return value === 1 || value === 2 || value === 3;
}

export function parseSlotIndex(raw: string | null): SlotIndex | null {
  if (raw === "1") return 1;
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  return null;
}

export type SlotTheme = {
  slot: SlotIndex;
  label: string;
  paletteName: string;
  ribbonColor: string;
  tintBg: string;
  accentBorder: string;
  dotColor: string;
};

export const SLOT_THEMES: Readonly<Record<SlotIndex, SlotTheme>> = {
  1: {
    slot: 1,
    label: "Bookmark 1",
    paletteName: "Clover Mint",
    ribbonColor: "#a2ce8f",
    tintBg: "#eef8e6",
    accentBorder: "#6b9e56",
    dotColor: "#78b464",
  },
  2: {
    slot: 2,
    label: "Bookmark 2",
    paletteName: "Bubblegum Rose",
    ribbonColor: "#f2b2c6",
    tintBg: "#fdf0f4",
    accentBorder: "#c46b89",
    dotColor: "#de84a2",
  },
  3: {
    slot: 3,
    label: "Bookmark 3",
    paletteName: "Starlight Butter",
    ribbonColor: "#f5dc82",
    tintBg: "#fdf8e4",
    accentBorder: "#c29228",
    dotColor: "#dfb543",
  },
};

const LAND_ACCENTS: Readonly<Record<string, string>> = {
  cloverhollow: "#a2ce8f",
  bay: "#f3b8cb",
  pass: "#a6d4f2",
  trail: "#e8c682",
  forest: "#8ec4a6",
  enchanted: "#cbb6f2",
  hills: "#f4cf7a",
};

const DEFAULT_LAND_ACCENT = "#d9caa8";

export function landAccentColor(landId: string | null | undefined): string {
  if (landId === null || landId === undefined) return DEFAULT_LAND_ACCENT;
  return LAND_ACCENTS[landId] ?? DEFAULT_LAND_ACCENT;
}

export type SlotCrown = "none" | "explorer" | "legend";

export type SlotSummary = {
  slot: SlotIndex;
  occupied: boolean;
  areaId: string | null;
  areaLabel: string;
  landId: string | null;
  landName: string | null;
  landAccent: string;
  partyMemberIds: readonly string[];
  stickerCount: number;
  stickerTotal: number;
  gemCount: number;
  gemTotal: number;
  ribbonCount: number;
  ribbonTotal: number;
  crown: SlotCrown;
  savedAt: number | null;
  savedLabel: string | null;
  detailLine: string;
  hash: string | null;
  tick: number | null;
};

const MONTHS: readonly string[] = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

/** Formats a saved timestamp purely and deterministically without reading system time. */
export function formatSavedTimestamp(savedAt: number | null, now?: number): string | null {
  if (savedAt === null || !Number.isFinite(savedAt)) return null;
  if (now !== undefined && Number.isFinite(now)) {
    const diff = now - savedAt;
    if (diff >= 0 && diff < MINUTE_MS) return "Just now";
    if (diff >= 0 && diff < HOUR_MS) return `${Math.floor(diff / MINUTE_MS)}m ago`;
    if (diff >= 0 && diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)}h ago`;
    if (diff >= 0 && diff < WEEK_MS) return `${Math.floor(diff / DAY_MS)}d ago`;
  }
  const date = new Date(savedAt);
  const month = MONTHS[date.getUTCMonth()];
  if (month === undefined) return null;
  return `${month} ${date.getUTCDate()}`;
}

/** Returns Fae followed by unique party member IDs in party order. */
export function partyIdsForSlot(state: State): readonly string[] {
  const seen = new Set<string>(["fae"]);
  const ids: string[] = ["fae"];
  for (const member of state.party) {
    if (!seen.has(member.id)) {
      seen.add(member.id);
      ids.push(member.id);
    }
  }
  return ids;
}

/** Projects a save slot's state (or empty slot) into a pure storybook bookmark summary. */
export function summarizeSlot(
  world: World,
  slot: SlotIndex,
  state: State | null,
  options?: { records?: MinigameRecords; savedAt?: number | null; now?: number },
): SlotSummary {
  if (state === null) {
    return {
      slot,
      occupied: false,
      areaId: null,
      areaLabel: "Empty Bookmark",
      landId: null,
      landName: null,
      landAccent: SLOT_THEMES[slot].ribbonColor,
      partyMemberIds: [],
      stickerCount: 0,
      stickerTotal: world.stickers.catalogue.length,
      gemCount: 0,
      gemTotal: STAR_GEM_VARIABLES.length,
      ribbonCount: 0,
      ribbonTotal: MERIT_RIBBON_IDS.length,
      crown: "none",
      savedAt: null,
      savedLabel: null,
      detailLine: "Open page · ready for a new journey",
      hash: null,
      tick: null,
    };
  }

  const area = world.areas[state.area];
  const areaLabel = area?.name ?? state.area;
  const landId = area?.land ?? null;
  const land = landId !== null ? world.lands.find((entry) => entry.id === landId) : undefined;
  const progress = journalProgress(world, state);
  const completion = valleyCompletion(progress);
  const ribbons = evaluateMeritRibbons(
    world,
    state,
    options?.records ?? defaultMinigameRecords(),
  );
  const crown: SlotCrown = completion.complete
    ? options?.records !== undefined && ribbons.complete
      ? "legend"
      : "explorer"
    : "none";

  let detailLine: string;
  if (crown === "legend") {
    detailLine = `${areaLabel} · ★ 16/16 Valley Legend`;
  } else if (crown === "explorer") {
    detailLine = `${areaLabel} · ★ 100% Valley Explorer`;
  } else {
    const count = state.stickers.length;
    const parts = [`${areaLabel} · ${count} sticker${count === 1 ? "" : "s"}`];
    const highlights: string[] = [];
    if (progress.gems.owned > 0) {
      highlights.push(`${progress.gems.owned}/${progress.gems.total} gems`);
    }
    if (progress.keepsakes.owned > 0) {
      highlights.push(
        `${progress.keepsakes.owned} keepsake${progress.keepsakes.owned === 1 ? "" : "s"}`,
      );
    }
    if (progress.fish.owned > 0) {
      highlights.push(`${progress.fish.owned} fish`);
    }
    parts.push(...highlights.slice(0, 2));
    detailLine = parts.join(" · ");
  }

  const savedAt = options?.savedAt ?? null;
  return {
    slot,
    occupied: true,
    areaId: state.area,
    areaLabel,
    landId,
    landName: land?.name ?? null,
    landAccent: landAccentColor(area?.land),
    partyMemberIds: partyIdsForSlot(state),
    stickerCount: progress.stickers.owned,
    stickerTotal: progress.stickers.total,
    gemCount: progress.gems.owned,
    gemTotal: progress.gems.total,
    ribbonCount: ribbons.earned,
    ribbonTotal: ribbons.total,
    crown,
    savedAt,
    savedLabel: formatSavedTimestamp(savedAt, options?.now),
    detailLine,
    hash: stableHash(state),
    tick: state.tick,
  };
}

/** Pure 32-bit FNV-1a hex digest (8 lowercase hex characters). */
export function rawDigest(raw: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

type SlotKey = "1" | "2" | "3";

type StoredSlotMeta = {
  savedAt: Partial<Record<SlotKey, number>>;
  slot1MirrorDigest: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function slotKeyOf(slot: SlotIndex): SlotKey {
  if (slot === 1) return "1";
  if (slot === 2) return "2";
  return "3";
}

function emptyStoredMeta(): StoredSlotMeta {
  return { savedAt: {}, slot1MirrorDigest: null };
}

function parseSlotMeta(raw: string | null): StoredSlotMeta {
  if (raw === null) return emptyStoredMeta();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return emptyStoredMeta();
    const savedAt: Partial<Record<SlotKey, number>> = {};
    if (isRecord(parsed.savedAt)) {
      for (const slot of SLOT_INDICES) {
        const key = slotKeyOf(slot);
        const value = parsed.savedAt[key];
        if (typeof value === "number" && Number.isFinite(value)) {
          savedAt[key] = value;
        }
      }
    }
    const mirror =
      typeof parsed.slot1MirrorDigest === "string" && parsed.slot1MirrorDigest.length > 0
        ? parsed.slot1MirrorDigest
        : null;
    return { savedAt, slot1MirrorDigest: mirror };
  } catch {
    return emptyStoredMeta();
  }
}

export type SaveSlotBootResult = {
  activeSlot: SlotIndex;
  migrated: boolean;
  slots: Record<SlotIndex, State | null>;
};

export type SaveSlotManagerOptions = {
  adapter?: SaveStorageAdapter;
  parse: (raw: string) => State | null;
  now?: () => number;
};

export type SaveSlotManager = {
  bootLoad: () => Promise<SaveSlotBootResult>;
  activeSlot: () => SlotIndex;
  setActiveSlot: (slot: SlotIndex) => Promise<boolean>;
  getState: (slot: SlotIndex) => State | null;
  getRaw: (slot: SlotIndex) => string | null;
  getSavedAt: (slot: SlotIndex) => number | null;
  writeSlot: (slot: SlotIndex, serialized: string, meta: SaveMeta) => Promise<boolean>;
  copySlot: (from: SlotIndex, to: SlotIndex) => Promise<boolean>;
  eraseSlot: (slot: SlotIndex) => Promise<void>;
  summaries: (
    world: World,
    records?: MinigameRecords,
  ) => readonly [SlotSummary, SlotSummary, SlotSummary];
  occupiedFlags: () => readonly [boolean, boolean, boolean];
  occupiedCount: () => number;
  asSaveStore: () => SaveStore;
};

/**
 * Manages 3 isolated storybook save slots with legacy `cloverhollow-save`
 * migration, Slot 1 mirroring, and a single self-recovering FIFO write queue.
 */
export function createSaveSlotManager(options: SaveSlotManagerOptions): SaveSlotManager {
  const adapter: SaveStorageAdapter = options.adapter ?? defaultSaveStorageAdapter;
  const now: () => number = options.now ?? (() => Date.now());

  let queue: Promise<void> = Promise.resolve();
  let currentActiveSlot: SlotIndex = 1;
  const rawSlots: Record<SlotIndex, string | null> = { 1: null, 2: null, 3: null };
  const parsedSlots: Record<SlotIndex, State | null> = { 1: null, 2: null, 3: null };
  const savedAtSlots: Record<SlotIndex, number | null> = { 1: null, 2: null, 3: null };
  let slot1MirrorDigest: string | null = null;
  let loadedMeta: SaveMeta | null = null;
  let lastMeta: SaveMeta | null = null;
  let latestRawValue: string | null = null;

  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const safeGet = async (key: string): Promise<string | null> => {
    try {
      return await adapter.get(key);
    } catch {
      return null;
    }
  };

  const persistMeta = async (): Promise<void> => {
    const savedAt: Partial<Record<SlotKey, number>> = {};
    for (const slot of SLOT_INDICES) {
      const ts = savedAtSlots[slot];
      if (ts !== null && Number.isFinite(ts)) {
        savedAt[slotKeyOf(slot)] = ts;
      }
    }
    const payload: StoredSlotMeta = { savedAt, slot1MirrorDigest };
    try {
      await adapter.set(SLOT_META_KEY, JSON.stringify(payload));
    } catch {
      // Metadata persistence is best-effort; slot payloads remain authoritative.
    }
  };

  const syncActiveMetaFromCache = (slot: SlotIndex): void => {
    const parsed = parsedSlots[slot];
    const raw = rawSlots[slot];
    if (parsed !== null && raw !== null) {
      const meta: SaveMeta = { tick: parsed.tick, hash: stableHash(parsed) };
      loadedMeta = meta;
      lastMeta = meta;
      latestRawValue = raw;
    } else {
      loadedMeta = null;
      lastMeta = null;
      latestRawValue = null;
    }
  };

  const performWriteSlot = async (
    slot: SlotIndex,
    serialized: string,
    meta: SaveMeta,
  ): Promise<boolean> => {
    try {
      await adapter.set(slotStorageKey(slot), serialized);
    } catch {
      return false;
    }
    if (slot === 1) {
      try {
        await adapter.set(LEGACY_SAVE_KEY, serialized);
        slot1MirrorDigest = rawDigest(serialized);
      } catch {
        slot1MirrorDigest = null;
      }
    }
    rawSlots[slot] = serialized;
    parsedSlots[slot] = options.parse(serialized);
    savedAtSlots[slot] = now();
    if (slot === currentActiveSlot) {
      lastMeta = meta;
      latestRawValue = serialized;
    }
    await persistMeta();
    return true;
  };

  const bootLoad = async (): Promise<SaveSlotBootResult> => {
    const [activeRaw, metaRaw, raw1, raw2, raw3, legacyRaw] = await Promise.all([
      safeGet(ACTIVE_SLOT_KEY),
      safeGet(SLOT_META_KEY),
      safeGet(slotStorageKey(1)),
      safeGet(slotStorageKey(2)),
      safeGet(slotStorageKey(3)),
      safeGet(LEGACY_SAVE_KEY),
    ]);

    const meta = parseSlotMeta(metaRaw);
    slot1MirrorDigest = meta.slot1MirrorDigest;
    for (const slot of SLOT_INDICES) {
      savedAtSlots[slot] = meta.savedAt[slotKeyOf(slot)] ?? null;
    }

    const fetched: Record<SlotIndex, string | null> = { 1: raw1, 2: raw2, 3: raw3 };
    for (const slot of SLOT_INDICES) {
      const raw = fetched[slot];
      const parsed = raw !== null ? options.parse(raw) : null;
      rawSlots[slot] = parsed !== null ? raw : null;
      parsedSlots[slot] = parsed;
      if (parsed === null) savedAtSlots[slot] = null;
    }

    let migrated = false;
    let syncedExternalLegacy = false;

    if (parsedSlots[1] === null && legacyRaw !== null) {
      const legacyParsed = options.parse(legacyRaw);
      if (legacyParsed !== null) {
        rawSlots[1] = legacyRaw;
        parsedSlots[1] = legacyParsed;
        slot1MirrorDigest = rawDigest(legacyRaw);
        migrated = true;
        await enqueue(async () => {
          try {
            await adapter.set(slotStorageKey(1), legacyRaw);
          } catch {
            // Keep migrated in-memory slot available even if storage write fails.
          }
          await persistMeta();
        });
      }
    } else if (
      raw1 !== null &&
      legacyRaw !== null &&
      slot1MirrorDigest !== null &&
      rawDigest(raw1) === slot1MirrorDigest &&
      rawDigest(legacyRaw) !== slot1MirrorDigest
    ) {
      const legacyParsed = options.parse(legacyRaw);
      if (legacyParsed !== null) {
        rawSlots[1] = legacyRaw;
        parsedSlots[1] = legacyParsed;
        slot1MirrorDigest = rawDigest(legacyRaw);
        migrated = true;
        syncedExternalLegacy = true;
        await enqueue(async () => {
          try {
            await adapter.set(slotStorageKey(1), legacyRaw);
          } catch {
            // Keep synced in-memory slot available even if storage write fails.
          }
          await persistMeta();
        });
      }
    }

    currentActiveSlot = syncedExternalLegacy ? 1 : (parseSlotIndex(activeRaw) ?? 1);
    syncActiveMetaFromCache(currentActiveSlot);

    return {
      activeSlot: currentActiveSlot,
      migrated,
      slots: {
        1: parsedSlots[1],
        2: parsedSlots[2],
        3: parsedSlots[3],
      },
    };
  };

  const setActiveSlot = (slot: SlotIndex): Promise<boolean> => {
    currentActiveSlot = slot;
    syncActiveMetaFromCache(slot);
    return enqueue(async () => {
      try {
        await adapter.set(ACTIVE_SLOT_KEY, String(slot));
        return true;
      } catch {
        return false;
      }
    });
  };

  const writeSlot = (slot: SlotIndex, serialized: string, meta: SaveMeta): Promise<boolean> =>
    enqueue(() => performWriteSlot(slot, serialized, meta));

  const copySlot = (from: SlotIndex, to: SlotIndex): Promise<boolean> => {
    if (from === to) return Promise.resolve(false);
    return enqueue(async () => {
      const raw = rawSlots[from];
      const parsed = parsedSlots[from];
      if (raw === null || parsed === null) return false;
      return performWriteSlot(to, raw, { tick: parsed.tick, hash: stableHash(parsed) });
    });
  };

  const eraseSlot = (slot: SlotIndex): Promise<void> => {
    rawSlots[slot] = null;
    parsedSlots[slot] = null;
    savedAtSlots[slot] = null;
    if (slot === 1) slot1MirrorDigest = null;
    if (slot === currentActiveSlot) {
      lastMeta = null;
      latestRawValue = null;
    }
    return enqueue(async () => {
      try {
        await adapter.remove(slotStorageKey(slot));
      } catch {
        // Storage unavailable; keep in-memory state cleared cleanly.
      }
      if (slot === 1) {
        try {
          await adapter.remove(LEGACY_SAVE_KEY);
        } catch {
          // Storage unavailable; keep mirror cleared cleanly.
        }
        slot1MirrorDigest = null;
      }
      rawSlots[slot] = null;
      parsedSlots[slot] = null;
      savedAtSlots[slot] = null;
      if (slot === currentActiveSlot) {
        lastMeta = null;
        latestRawValue = null;
      }
      await persistMeta();
    });
  };

  const summaries = (
    world: World,
    records?: MinigameRecords,
  ): readonly [SlotSummary, SlotSummary, SlotSummary] => {
    const currentTime = now();
    return [
      summarizeSlot(world, 1, parsedSlots[1], {
        records,
        savedAt: savedAtSlots[1],
        now: currentTime,
      }),
      summarizeSlot(world, 2, parsedSlots[2], {
        records,
        savedAt: savedAtSlots[2],
        now: currentTime,
      }),
      summarizeSlot(world, 3, parsedSlots[3], {
        records,
        savedAt: savedAtSlots[3],
        now: currentTime,
      }),
    ];
  };

  const occupiedFlags = (): readonly [boolean, boolean, boolean] => [
    parsedSlots[1] !== null,
    parsedSlots[2] !== null,
    parsedSlots[3] !== null,
  ];

  const occupiedCount = (): number =>
    (parsedSlots[1] !== null ? 1 : 0) +
    (parsedSlots[2] !== null ? 1 : 0) +
    (parsedSlots[3] !== null ? 1 : 0);

  const asSaveStore = (): SaveStore => ({
    load: async () =>
      rawSlots[currentActiveSlot] ?? (await safeGet(slotStorageKey(currentActiveSlot))),
    write: (serialized, meta) => writeSlot(currentActiveSlot, serialized, meta),
    clear: () => eraseSlot(currentActiveSlot),
    last: () => lastMeta,
    loaded: () => loadedMeta,
    latestRaw: () => latestRawValue,
    setLoaded: (meta, raw = null) => {
      loadedMeta = meta;
      lastMeta = meta;
      latestRawValue = meta === null ? null : raw;
      if (
        meta !== null &&
        raw !== null &&
        (rawSlots[currentActiveSlot] === null || parsedSlots[currentActiveSlot] === null)
      ) {
        const parsed = options.parse(raw);
        if (parsed !== null) {
          rawSlots[currentActiveSlot] = raw;
          parsedSlots[currentActiveSlot] = parsed;
        }
      }
    },
  });

  return {
    bootLoad,
    activeSlot: () => currentActiveSlot,
    setActiveSlot,
    getState: (slot) => parsedSlots[slot],
    getRaw: (slot) => rawSlots[slot],
    getSavedAt: (slot) => savedAtSlots[slot],
    writeSlot,
    copySlot,
    eraseSlot,
    summaries,
    occupiedFlags,
    occupiedCount,
    asSaveStore,
  };
}

/** Restores the active save slot (or QA URL pack save) alongside a fresh baseline state. */
export async function restoreBootSlot(
  world: World, fixture: Fixture, qaUrlPackSave: string | null, qaBlocked: boolean,
) {
  const fresh = createState(world, fixture);
  const speciesXp = buildSpeciesXp(world);
  const parseSlotSave = (raw: string): State | null =>
    parseSave(raw, fresh, speciesXp, world.levels.thresholds);
  const slotManager = createSaveSlotManager({ parse: parseSlotSave });
  const saveStore = slotManager.asSaveStore();
  let restored: State | null = null;
  if (qaUrlPackSave === null && !qaBlocked) {
    const bootSlots = await slotManager.bootLoad();
    restored = bootSlots.slots[bootSlots.activeSlot];
  } else if (qaUrlPackSave !== null) {
    restored = parseSlotSave(qaUrlPackSave);
    if (restored !== null)
      saveStore.setLoaded({ tick: restored.tick, hash: stableHash(restored) }, null);
  }
  return { fresh, slotManager, saveStore, restored };
}
