import { createState, parseSave, stableHash, type Fixture, type State, type World } from "../core";
import type { MinigameRecords } from "../platform/minigame-records";
import {
  parseSlotMeta, readRawBootBundle, removeSlotPayload, resolveLegacySlot1Migration,
  safeStorageGet, slotKeyOf, writeActiveSlotKey, writeMigratedSlot1Payload, writeSlotMeta,
  writeSlotPayload,
} from "./save-slots-storage";
import {
  parseSlotIndex, rawDigest, SLOT_INDICES, slotStorageKey, summarizeSlot,
  type SlotIndex, type SlotSummary,
} from "./save-slots-summary";
import {
  buildSpeciesXp, defaultSaveStorageAdapter,
  type SaveMeta, type SaveStorageAdapter, type SaveStore,
} from "./save-storage";

export * from "./save-slots-summary";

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
    world: World, records?: MinigameRecords,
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

  const persistMeta = (): Promise<void> =>
    writeSlotMeta(adapter, savedAtSlots, slot1MirrorDigest);

  const clearSlotCache = (slot: SlotIndex): void => {
    rawSlots[slot] = null;
    parsedSlots[slot] = null;
    savedAtSlots[slot] = null;
    if (slot === 1) slot1MirrorDigest = null;
    if (slot === currentActiveSlot) { lastMeta = null; latestRawValue = null; }
  };

  const syncActiveMetaFromCache = (slot: SlotIndex): void => {
    const parsed = parsedSlots[slot];
    const raw = rawSlots[slot];
    if (parsed !== null && raw !== null) {
      const meta: SaveMeta = { tick: parsed.tick, hash: stableHash(parsed) };
      loadedMeta = meta; lastMeta = meta; latestRawValue = raw;
    } else {
      loadedMeta = null; lastMeta = null; latestRawValue = null;
    }
  };

  const performWriteSlot = async (
    slot: SlotIndex, serialized: string, meta: SaveMeta,
  ): Promise<boolean> => {
    const written = await writeSlotPayload(adapter, slot, serialized);
    if (!written.ok) return false;
    if (slot === 1) slot1MirrorDigest = written.mirrorDigest ?? null;
    rawSlots[slot] = serialized;
    parsedSlots[slot] = options.parse(serialized);
    savedAtSlots[slot] = now();
    if (slot === currentActiveSlot) { lastMeta = meta; latestRawValue = serialized; }
    await persistMeta();
    return true;
  };

  const persistMigratedSlot1 = async (legacyRaw: string, legacyParsed: State): Promise<void> => {
    rawSlots[1] = legacyRaw;
    parsedSlots[1] = legacyParsed;
    slot1MirrorDigest = rawDigest(legacyRaw);
    await enqueue(async () => {
      await writeMigratedSlot1Payload(adapter, legacyRaw);
      await persistMeta();
    });
  };

  const bootLoad = async (): Promise<SaveSlotBootResult> => {
    const bundle = await readRawBootBundle(adapter);
    const meta = parseSlotMeta(bundle.metaRaw);
    slot1MirrorDigest = meta.slot1MirrorDigest;
    for (const slot of SLOT_INDICES) {
      savedAtSlots[slot] = meta.savedAt[slotKeyOf(slot)] ?? null;
      const raw = bundle.rawSlots[slot];
      const parsed = raw !== null ? options.parse(raw) : null;
      rawSlots[slot] = parsed !== null ? raw : null;
      parsedSlots[slot] = parsed;
      if (parsed === null) savedAtSlots[slot] = null;
    }

    const migration = resolveLegacySlot1Migration({
      raw1: bundle.rawSlots[1], parsed1: parsedSlots[1],
      legacyRaw: bundle.legacyRaw, slot1MirrorDigest, parse: options.parse,
    });
    if (migration !== null) await persistMigratedSlot1(migration.raw, migration.parsed);

    currentActiveSlot = migration?.syncedExternalLegacy === true
      ? 1 : (parseSlotIndex(bundle.activeRaw) ?? 1);
    syncActiveMetaFromCache(currentActiveSlot);

    return {
      activeSlot: currentActiveSlot,
      migrated: migration !== null,
      slots: { 1: parsedSlots[1], 2: parsedSlots[2], 3: parsedSlots[3] },
    };
  };

  const setActiveSlot = (slot: SlotIndex): Promise<boolean> => {
    currentActiveSlot = slot;
    syncActiveMetaFromCache(slot);
    return enqueue(() => writeActiveSlotKey(adapter, slot));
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
    clearSlotCache(slot);
    return enqueue(async () => {
      await removeSlotPayload(adapter, slot);
      clearSlotCache(slot);
      await persistMeta();
    });
  };

  const summaries = (
    world: World, records?: MinigameRecords,
  ): readonly [SlotSummary, SlotSummary, SlotSummary] => {
    const currentTime = now();
    const summaryFor = (slot: SlotIndex): SlotSummary =>
      summarizeSlot(world, slot, parsedSlots[slot], {
        records, savedAt: savedAtSlots[slot], now: currentTime,
      });
    return [summaryFor(1), summaryFor(2), summaryFor(3)];
  };

  const occupiedFlags = (): readonly [boolean, boolean, boolean] => [
    parsedSlots[1] !== null, parsedSlots[2] !== null, parsedSlots[3] !== null,
  ];

  const occupiedCount = (): number =>
    (parsedSlots[1] !== null ? 1 : 0) + (parsedSlots[2] !== null ? 1 : 0) +
    (parsedSlots[3] !== null ? 1 : 0);

  const asSaveStore = (): SaveStore => ({
    load: async () =>
      rawSlots[currentActiveSlot] ??
      (await safeStorageGet(adapter, slotStorageKey(currentActiveSlot))),
    write: (serialized, meta) => writeSlot(currentActiveSlot, serialized, meta),
    clear: () => eraseSlot(currentActiveSlot),
    last: () => lastMeta,
    loaded: () => loadedMeta,
    latestRaw: () => latestRawValue,
    setLoaded: (meta, raw = null) => {
      loadedMeta = meta; lastMeta = meta; latestRawValue = meta === null ? null : raw;
      if (
        meta !== null && raw !== null &&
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
    bootLoad, activeSlot: () => currentActiveSlot, setActiveSlot,
    getState: (slot) => parsedSlots[slot], getRaw: (slot) => rawSlots[slot],
    getSavedAt: (slot) => savedAtSlots[slot], writeSlot, copySlot, eraseSlot,
    summaries, occupiedFlags, occupiedCount, asSaveStore,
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
