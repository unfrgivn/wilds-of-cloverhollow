import { createState, parseSave, stableHash, type Fixture, type State, type World } from "../core";
import type { MinigameRecords } from "../platform/minigame-records";
import {
  ACTIVE_SLOT_KEY,
  LEGACY_SAVE_KEY,
  parseSlotIndex,
  rawDigest,
  SLOT_INDICES,
  SLOT_META_KEY,
  slotStorageKey,
  summarizeSlot,
  type SlotIndex,
  type SlotSummary,
} from "./save-slots-summary";
import {
  buildSpeciesXp,
  defaultSaveStorageAdapter,
  type SaveMeta,
  type SaveStorageAdapter,
  type SaveStore,
} from "./save-storage";

export * from "./save-slots-summary";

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
    queue = next.then(() => undefined, () => undefined);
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

  const persistMigratedSlot1 = async (legacyRaw: string, legacyParsed: State): Promise<void> => {
    rawSlots[1] = legacyRaw;
    parsedSlots[1] = legacyParsed;
    slot1MirrorDigest = rawDigest(legacyRaw);
    await enqueue(async () => {
      try {
        await adapter.set(slotStorageKey(1), legacyRaw);
      } catch {
        // Keep migrated/synced in-memory slot available even if storage write fails.
      }
      await persistMeta();
    });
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
        migrated = true;
        await persistMigratedSlot1(legacyRaw, legacyParsed);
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
        migrated = true;
        syncedExternalLegacy = true;
        await persistMigratedSlot1(legacyRaw, legacyParsed);
      }
    }

    currentActiveSlot = syncedExternalLegacy ? 1 : (parseSlotIndex(activeRaw) ?? 1);
    syncActiveMetaFromCache(currentActiveSlot);

    return {
      activeSlot: currentActiveSlot,
      migrated,
      slots: { 1: parsedSlots[1], 2: parsedSlots[2], 3: parsedSlots[3] },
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
    const summaryFor = (slot: SlotIndex): SlotSummary =>
      summarizeSlot(world, slot, parsedSlots[slot], {
        records,
        savedAt: savedAtSlots[slot],
        now: currentTime,
      });
    return [summaryFor(1), summaryFor(2), summaryFor(3)];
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
