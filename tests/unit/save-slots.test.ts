import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  parseSave,
  serializeSave,
  setInkVariables,
  stableHash,
  STAR_GEM_VARIABLES,
  type PartyMember,
  type State,
} from "../../src/core";
import { MERIT_RIBBON_IDS } from "../../src/core/ribbons";
import {
  defaultMinigameRecords,
  type MinigameRecords,
} from "../../src/platform/minigame-records";
import {
  ACTIVE_SLOT_KEY,
  createSaveSlotManager,
  formatSavedTimestamp,
  isSlotIndex,
  landAccentColor,
  LEGACY_SAVE_KEY,
  parseSlotIndex,
  partyIdsForSlot,
  rawDigest,
  SLOT_INDICES,
  SLOT_META_KEY,
  SLOT_THEMES,
  slotStorageKey,
  summarizeSlot,
} from "../../src/shell/save-slots";
import { buildSpeciesXp, type SaveStorageAdapter } from "../../src/shell/save-storage";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");
const fresh: State = createState(world, newGameFixture, 1);
const speciesXp = buildSpeciesXp(world);

function parseReal(raw: string): State | null {
  return parseSave(raw, fresh, speciesXp, world.levels.thresholds);
}

function makeMemoryStorage(initial?: Record<string, string>): {
  map: Map<string, string>;
  adapter: SaveStorageAdapter;
} {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  const adapter: SaveStorageAdapter = {
    get: async (key) => map.get(key) ?? null,
    set: async (key, value) => {
      map.set(key, value);
    },
    remove: async (key) => {
      map.delete(key);
    },
  };
  return { map, adapter };
}

function makeMember(id: string): PartyMember {
  return {
    id,
    xp: 0,
    x: 0,
    y: 0,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  };
}

const ALL_KEEPSAKE_VARS: Record<string, boolean> = {
  cavern_chime_rung: true,
  spice_returned: true,
  gem_reward_all: true,
  sanctuary_reward_14: true,
  sue_compass: true,
  jordan_clover: true,
  buster_reward: true,
  milo_loft_visited: true,
  rosie_cottage_visited: true,
  summit_aurora_read: true,
  island_shells_solved: true,
  festival_toast_done: true,
};

const ALL_HEART_VARS: Record<string, boolean> = {
  h2h_fae_maddie_done: true,
  h2h_fae_sue_done: true,
  h2h_fae_jordan_done: true,
  h2h_sue_jordan_done: true,
  h2h_clubhouse_trio_done: true,
  h2h_sanctuary_encore_done: true,
};

function buildValleyCompleteState(): State {
  const allFish = Object.fromEntries(world.arcade.fish.catches.map((item) => [item.id, 1]));
  const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((id) => [id, true]));
  return {
    ...fresh,
    area: "clubhouse",
    tick: 900,
    stickers: world.stickers.catalogue.map((entry) => entry.id),
    prizes: world.arcade.prizes.map((entry) => entry.id),
    caughtFish: allFish,
    party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
    ink: setInkVariables(fresh.ink, { ...ALL_KEEPSAKE_VARS, ...allGems }),
  };
}

function buildFullLegendState(): State {
  const base = buildValleyCompleteState();
  return {
    ...base,
    tick: 1200,
    ink: setInkVariables(base.ink, ALL_HEART_VARS),
    encore: { bosses: {}, trophies: ["trophy-gull"] },
    decor: { swatch: "starlight-cozy", unlockedSwatches: ["starlight-cozy"] },
    puzzles: { "cavern-prism": true },
  };
}

describe("save-slots: constants, helpers, themes, and timestamps", () => {
  it("validates and parses slot indices and storage keys", () => {
    expect(SLOT_INDICES).toEqual([1, 2, 3]);
    expect(slotStorageKey(1)).toBe("cloverhollow-save-slot-1");
    expect(slotStorageKey(2)).toBe("cloverhollow-save-slot-2");
    expect(slotStorageKey(3)).toBe("cloverhollow-save-slot-3");

    expect(isSlotIndex(1)).toBe(true);
    expect(isSlotIndex(2)).toBe(true);
    expect(isSlotIndex(3)).toBe(true);
    expect(isSlotIndex(0)).toBe(false);
    expect(isSlotIndex(4)).toBe(false);
    expect(isSlotIndex("1")).toBe(false);
    expect(isSlotIndex(null)).toBe(false);

    expect(parseSlotIndex("1")).toBe(1);
    expect(parseSlotIndex("2")).toBe(2);
    expect(parseSlotIndex("3")).toBe(3);
    expect(parseSlotIndex("0")).toBeNull();
    expect(parseSlotIndex("4")).toBeNull();
    expect(parseSlotIndex("slot-1")).toBeNull();
    expect(parseSlotIndex(null)).toBeNull();
  });

  it("exposes bookmark palettes and land accent colors", () => {
    expect(SLOT_THEMES[1].paletteName).toBe("Clover Mint");
    expect(SLOT_THEMES[1].ribbonColor).toBe("#a2ce8f");
    expect(SLOT_THEMES[2].paletteName).toBe("Bubblegum Rose");
    expect(SLOT_THEMES[2].ribbonColor).toBe("#f2b2c6");
    expect(SLOT_THEMES[3].paletteName).toBe("Starlight Butter");
    expect(SLOT_THEMES[3].ribbonColor).toBe("#f5dc82");

    expect(landAccentColor("cloverhollow")).toBe("#a2ce8f");
    expect(landAccentColor("bay")).toBe("#f3b8cb");
    expect(landAccentColor("pass")).toBe("#a6d4f2");
    expect(landAccentColor("trail")).toBe("#e8c682");
    expect(landAccentColor("forest")).toBe("#8ec4a6");
    expect(landAccentColor("enchanted")).toBe("#cbb6f2");
    expect(landAccentColor("hills")).toBe("#f4cf7a");
    expect(landAccentColor("unknown")).toBe("#d9caa8");
    expect(landAccentColor(null)).toBe("#d9caa8");
    expect(landAccentColor(undefined)).toBe("#d9caa8");
  });

  it("formats saved timestamps deterministically without consulting system clock", () => {
    const nov28 = Date.UTC(2026, 10, 28, 12, 0, 0);
    expect(formatSavedTimestamp(null, nov28)).toBeNull();
    expect(formatSavedTimestamp(Number.NaN, nov28)).toBeNull();
    expect(formatSavedTimestamp(Number.POSITIVE_INFINITY, nov28)).toBeNull();

    expect(formatSavedTimestamp(nov28 - 15_000, nov28)).toBe("Just now");
    expect(formatSavedTimestamp(nov28 - 5 * 60_000, nov28)).toBe("5m ago");
    expect(formatSavedTimestamp(nov28 - 2 * 3_600_000, nov28)).toBe("2h ago");
    expect(formatSavedTimestamp(nov28 - 3 * 86_400_000, nov28)).toBe("3d ago");
    expect(formatSavedTimestamp(nov28, nov28 + 10 * 86_400_000)).toBe("Nov 28");
    expect(formatSavedTimestamp(nov28)).toBe("Nov 28");
    expect(formatSavedTimestamp(nov28 + 60_000, nov28)).toBe("Nov 28");
  });

  it("produces deterministic 8-hex FNV-1a raw digests", () => {
    const d1 = rawDigest("hello");
    const d2 = rawDigest("hello");
    const d3 = rawDigest("world");
    expect(d1).toBe(d2);
    expect(d1).not.toBe(d3);
    expect(d1).toMatch(/^[0-9a-f]{8}$/);
  });

  it("extracts unique party IDs with Fae always first", () => {
    const state: State = {
      ...fresh,
      party: [
        makeMember("maddie"),
        makeMember("fae"),
        makeMember("sue"),
        makeMember("maddie"),
        makeMember("jordan"),
      ],
    };
    expect(partyIdsForSlot(state)).toEqual(["fae", "maddie", "sue", "jordan"]);
  });
});

describe("save-slots: summarizeSlot", () => {
  it("builds empty, populated, Explorer, and Legend summaries accurately", () => {
    const empty = summarizeSlot(world, 2, null);
    expect(empty).toEqual({
      slot: 2,
      occupied: false,
      areaId: null,
      areaLabel: "Empty Bookmark",
      landId: null,
      landName: null,
      landAccent: SLOT_THEMES[2].ribbonColor,
      partyMemberIds: [],
      stickerCount: 0,
      stickerTotal: world.stickers.catalogue.length,
      gemCount: 0,
      gemTotal: STAR_GEM_VARIABLES.length,
      ribbonCount: 0,
      ribbonTotal: MERIT_RIBBON_IDS.length,
      crown: "none",
      actNumber: null,
      actLabel: "",
      actComplete: false,
      savedAt: null,
      savedLabel: null,
      detailLine: "Open page · ready for a new journey",
      hash: null,
      tick: null,
    });

    const now = Date.UTC(2026, 10, 28, 15, 0, 0);
    const savedAt = now - 5 * 60_000;
    const midState: State = {
      ...fresh,
      area: "bay",
      tick: 321,
      stickers: ["fountain-frog", "pond-pup"],
      party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
      ink: setInkVariables(fresh.ink, { gem_bay: true, gem_park: true }),
    };
    const mid = summarizeSlot(world, 1, midState, { savedAt, now });
    expect(mid.occupied).toBe(true);
    expect(mid.areaId).toBe("bay");
    expect(mid.areaLabel).toBe(world.areas.bay?.name);
    expect(mid.landId).toBe("bay");
    expect(mid.landName).toBe("Bubblegum Bay");
    expect(mid.landAccent).toBe("#f3b8cb");
    expect(mid.partyMemberIds).toEqual(["fae", "maddie", "sue", "jordan"]);
    expect(mid.stickerCount).toBe(2);
    expect(mid.stickerTotal).toBe(world.stickers.catalogue.length);
    expect(mid.gemCount).toBe(2);
    expect(mid.gemTotal).toBe(7);
    expect(mid.ribbonCount).toBe(2);
    expect(mid.ribbonTotal).toBe(16);
    expect(mid.crown).toBe("none");
    expect(mid.savedAt).toBe(savedAt);
    expect(mid.savedLabel).toBe("5m ago");
    expect(mid.detailLine).toBe("Bubblegum Bay · 2 stickers · 2/7 gems");
    expect(mid.hash).toBe(stableHash(midState));
    expect(mid.tick).toBe(321);

    const explorerState = buildValleyCompleteState();
    const explorer = summarizeSlot(world, 1, explorerState);
    expect(explorer.crown).toBe("explorer");
    expect(explorer.detailLine).toBe("Clubhouse · ★ 100% Valley Explorer");

    const legendState = buildFullLegendState();
    const emptyRecords = defaultMinigameRecords();
    const tacoRecords: MinigameRecords = { ...emptyRecords, taco: 600 };

    const almostLegend = summarizeSlot(world, 3, legendState, { records: emptyRecords });
    expect(almostLegend.ribbonCount).toBe(15);
    expect(almostLegend.crown).toBe("explorer");
    expect(almostLegend.detailLine).toBe("Clubhouse · ★ 100% Valley Explorer");

    const legend = summarizeSlot(world, 3, legendState, { records: tacoRecords });
    expect(legend.ribbonCount).toBe(16);
    expect(legend.ribbonTotal).toBe(16);
    expect(legend.crown).toBe("legend");
    expect(legend.detailLine).toBe("Clubhouse · ★ 16/16 Valley Legend");
  });
});

describe("save-slots: legacy migration, mirroring, and 3-slot isolation", () => {
  it("migrates valid legacy cloverhollow-save into empty Slot 1 with identical hash", async () => {
    const legacyState: State = {
      ...fresh,
      area: "plaza",
      tick: 77,
      stickers: ["fountain-frog"],
    };
    const legacyRaw = serializeSave(legacyState);
    const { map, adapter } = makeMemoryStorage({ [LEGACY_SAVE_KEY]: legacyRaw });

    const manager = createSaveSlotManager({ adapter, parse: parseReal });
    const boot = await manager.bootLoad();

    expect(boot.migrated).toBe(true);
    expect(boot.activeSlot).toBe(1);
    expect(boot.slots[1]).not.toBeNull();
    expect(stableHash(boot.slots[1])).toBe(stableHash(legacyState));
    expect(boot.slots[2]).toBeNull();
    expect(boot.slots[3]).toBeNull();
    expect(map.get(slotStorageKey(1))).toBe(legacyRaw);
    expect(map.get(LEGACY_SAVE_KEY)).toBe(legacyRaw);
    expect(manager.occupiedFlags()).toEqual([true, false, false]);
    expect(manager.occupiedCount()).toBe(1);
  });

  it("does NOT clobber independently populated Slot 1 when older legacy save exists", async () => {
    const olderLegacy: State = { ...fresh, area: "plaza", tick: 10 };
    const newerSlot1: State = { ...fresh, area: "bay", tick: 250, stickers: ["pond-pup"] };
    const { map, adapter } = makeMemoryStorage({
      [LEGACY_SAVE_KEY]: serializeSave(olderLegacy),
      [slotStorageKey(1)]: serializeSave(newerSlot1),
    });

    const manager = createSaveSlotManager({ adapter, parse: parseReal });
    const boot = await manager.bootLoad();

    expect(boot.migrated).toBe(false);
    expect(boot.activeSlot).toBe(1);
    expect(stableHash(boot.slots[1])).toBe(stableHash(newerSlot1));
    expect(map.get(slotStorageKey(1))).toBe(serializeSave(newerSlot1));
  });

  it("ignores invalid legacy sentinel without mutating or deleting it", async () => {
    const sentinel = "player-save-sentinel";
    const { map, adapter } = makeMemoryStorage({ [LEGACY_SAVE_KEY]: sentinel });

    const manager = createSaveSlotManager({ adapter, parse: parseReal });
    const boot = await manager.bootLoad();

    expect(boot.migrated).toBe(false);
    expect(boot.slots[1]).toBeNull();
    expect(map.get(LEGACY_SAVE_KEY)).toBe(sentinel);
    expect(map.has(slotStorageKey(1))).toBe(false);
    expect(manager.occupiedCount()).toBe(0);
  });

  it("syncs external legacy updates into Slot 1 after Slot 1 was mirrored", async () => {
    const { map, adapter } = makeMemoryStorage();
    let clock = 1_700_000_000_000;
    const manager1 = createSaveSlotManager({ adapter, parse: parseReal, now: () => clock });
    await manager1.bootLoad();

    const firstState: State = { ...fresh, area: "plaza", tick: 50 };
    const firstRaw = serializeSave(firstState);
    const wrote = await manager1.writeSlot(1, firstRaw, {
      tick: firstState.tick,
      hash: stableHash(firstState),
    });
    expect(wrote).toBe(true);
    expect(map.get(slotStorageKey(1))).toBe(firstRaw);
    expect(map.get(LEGACY_SAVE_KEY)).toBe(firstRaw);
    await manager1.setActiveSlot(2);
    expect(map.get(ACTIVE_SLOT_KEY)).toBe("2");

    // External tool updates cloverhollow-save directly (e.g. QA harness / import).
    const externalState: State = { ...fresh, area: "hills", tick: 444, stickers: ["pond-pup"] };
    const externalRaw = serializeSave(externalState);
    map.set(LEGACY_SAVE_KEY, externalRaw);

    clock += 10_000;
    const manager2 = createSaveSlotManager({ adapter, parse: parseReal, now: () => clock });
    const boot = await manager2.bootLoad();

    expect(boot.migrated).toBe(true);
    expect(boot.activeSlot).toBe(1);
    expect(stableHash(boot.slots[1])).toBe(stableHash(externalState));
    expect(map.get(slotStorageKey(1))).toBe(externalRaw);
  });

  it("removes both Slot 1 and legacy mirror on eraseSlot(1) so reload stays empty", async () => {
    const { map, adapter } = makeMemoryStorage();
    const manager1 = createSaveSlotManager({ adapter, parse: parseReal });
    await manager1.bootLoad();

    const state1: State = { ...fresh, area: "bay", tick: 88 };
    await manager1.writeSlot(1, serializeSave(state1), {
      tick: state1.tick,
      hash: stableHash(state1),
    });
    expect(map.has(slotStorageKey(1))).toBe(true);
    expect(map.has(LEGACY_SAVE_KEY)).toBe(true);

    await manager1.eraseSlot(1);
    expect(manager1.getState(1)).toBeNull();
    expect(manager1.getRaw(1)).toBeNull();
    expect(manager1.getSavedAt(1)).toBeNull();
    expect(map.has(slotStorageKey(1))).toBe(false);
    expect(map.has(LEGACY_SAVE_KEY)).toBe(false);

    const manager2 = createSaveSlotManager({ adapter, parse: parseReal });
    const boot = await manager2.bootLoad();
    expect(boot.migrated).toBe(false);
    expect(boot.slots[1]).toBeNull();
  });

  it("isolates writes per slot and persists activeSlot across reloads", async () => {
    const { map, adapter } = makeMemoryStorage();
    let clock = Date.UTC(2026, 10, 28, 10, 0, 0);
    const manager1 = createSaveSlotManager({ adapter, parse: parseReal, now: () => clock });
    await manager1.bootLoad();

    const state1: State = { ...fresh, area: "plaza", tick: 120, stickers: ["fountain-frog"] };
    const raw1 = serializeSave(state1);
    await manager1.writeSlot(1, raw1, { tick: state1.tick, hash: stableHash(state1) });

    clock += 60_000;
    expect(await manager1.setActiveSlot(2)).toBe(true);
    expect(manager1.activeSlot()).toBe(2);
    expect(map.get(ACTIVE_SLOT_KEY)).toBe("2");

    const state2: State = { ...fresh, area: "bay", tick: 340, stickers: ["pond-pup"] };
    const raw2 = serializeSave(state2);
    const store = manager1.asSaveStore();
    expect(await store.write(raw2, { tick: state2.tick, hash: stableHash(state2) })).toBe(true);

    // Slot 2 write must NEVER touch Slot 1 or LEGACY_SAVE_KEY.
    expect(map.get(slotStorageKey(2))).toBe(raw2);
    expect(map.get(slotStorageKey(1))).toBe(raw1);
    expect(map.get(LEGACY_SAVE_KEY)).toBe(raw1);

    // Reload into a brand-new manager instance.
    const manager2 = createSaveSlotManager({ adapter, parse: parseReal, now: () => clock });
    const boot = await manager2.bootLoad();
    expect(boot.activeSlot).toBe(2);
    expect(manager2.activeSlot()).toBe(2);
    expect(stableHash(boot.slots[1])).toBe(stableHash(state1));
    expect(stableHash(boot.slots[2])).toBe(stableHash(state2));
    expect(boot.slots[3]).toBeNull();
    expect(manager2.asSaveStore().loaded()).toEqual({
      tick: state2.tick,
      hash: stableHash(state2),
    });
    expect(await manager2.asSaveStore().load()).toBe(raw2);
  });

  it(
    "copies slots without mutating source and refuses self-copy or empty-source copy",
    async () => {
    const { adapter } = makeMemoryStorage();
    const manager = createSaveSlotManager({ adapter, parse: parseReal });
    await manager.bootLoad();

    // Empty source copy fails.
    expect(await manager.copySlot(1, 2)).toBe(false);

    const state1: State = { ...fresh, area: "pass", tick: 210, stickers: ["fountain-frog"] };
    const hash1 = stableHash(state1);
    await manager.writeSlot(1, serializeSave(state1), { tick: state1.tick, hash: hash1 });

    // Self-copy fails.
    expect(await manager.copySlot(1, 1)).toBe(false);

    // Copy 1 -> 2 and 2 -> 3.
    expect(await manager.copySlot(1, 2)).toBe(true);
    expect(await manager.copySlot(2, 3)).toBe(true);
    expect(stableHash(manager.getState(1))).toBe(hash1);
    expect(stableHash(manager.getState(2))).toBe(hash1);
    expect(stableHash(manager.getState(3))).toBe(hash1);
    expect(manager.occupiedFlags()).toEqual([true, true, true]);
    expect(manager.occupiedCount()).toBe(3);

    // Erasing Slot 2 leaves Slot 1 and Slot 3 intact.
    await manager.eraseSlot(2);
    expect(manager.getState(2)).toBeNull();
    expect(stableHash(manager.getState(1))).toBe(hash1);
    expect(stableHash(manager.getState(3))).toBe(hash1);
    expect(manager.occupiedFlags()).toEqual([true, false, true]);
    expect(manager.occupiedCount()).toBe(2);
  });

  it("recovers cleanly from rejected FIFO writes without corrupting prior last()", async () => {
    const stored = new Map<string, string>();
    const order: string[] = [];
    const pending: { key: string; resolve: () => void; reject: (err: Error) => void }[] = [];

    const adapter: SaveStorageAdapter = {
      get: async (key) => stored.get(key) ?? null,
      set: (key, value) => {
        if (key === SLOT_META_KEY || key === ACTIVE_SLOT_KEY) {
          stored.set(key, value);
          return Promise.resolve();
        }
        order.push(`start:${key}`);
        return new Promise<void>((resolve, reject) => {
          pending.push({
            key,
            resolve: () => {
              stored.set(key, value);
              order.push(`done:${key}`);
              resolve();
            },
            reject: (err) => {
              order.push(`fail:${key}`);
              reject(err);
            },
          });
        });
      },
      remove: async (key) => {
        stored.delete(key);
      },
    };

    const manager = createSaveSlotManager({ adapter, parse: parseReal });
    await manager.bootLoad();
    await manager.setActiveSlot(2);

    const baseState: State = { ...fresh, area: "plaza", tick: 15 };
    const baseRaw = serializeSave(baseState);
    const baseMeta = { tick: baseState.tick, hash: stableHash(baseState) };
    const store = manager.asSaveStore();
    store.setLoaded(baseMeta, baseRaw);
    expect(store.last()).toEqual(baseMeta);

    const failState: State = { ...fresh, area: "bay", tick: 25 };
    const okState: State = { ...fresh, area: "hills", tick: 35 };
    const failMeta = { tick: failState.tick, hash: stableHash(failState) };
    const okMeta = { tick: okState.tick, hash: stableHash(okState) };

    const w1 = manager.writeSlot(2, serializeSave(failState), failMeta);
    const w2 = manager.writeSlot(2, serializeSave(okState), okMeta);

    await Promise.resolve();
    expect(order).toEqual([`start:${slotStorageKey(2)}`]);

    // Reject first write: must return false and preserve prior last() & cached state.
    pending[0]?.reject(new Error("QuotaExceededError"));
    expect(await w1).toBe(false);
    expect(store.last()).toEqual(baseMeta);
    expect(stableHash(manager.getState(2))).toBe(baseMeta.hash);

    // Second write runs next in FIFO order and succeeds cleanly.
    await Promise.resolve();
    expect(order).toEqual([
      `start:${slotStorageKey(2)}`,
      `fail:${slotStorageKey(2)}`,
      `start:${slotStorageKey(2)}`,
    ]);
    pending[1]?.resolve();
    expect(await w2).toBe(true);
    expect(store.last()).toEqual(okMeta);
    expect(stableHash(manager.getState(2))).toBe(okMeta.hash);
    expect(store.loaded()).toEqual(baseMeta);
  });

  it("survives malformed slot metadata JSON and produces summaries for all 3 slots", async () => {
    const state1: State = { ...fresh, area: "bay", tick: 40 };
    const { adapter } = makeMemoryStorage({
      [SLOT_META_KEY]: "{not valid json",
      [slotStorageKey(1)]: serializeSave(state1),
    });

    const now = Date.UTC(2026, 10, 28, 14, 0, 0);
    const manager = createSaveSlotManager({ adapter, parse: parseReal, now: () => now });
    const boot = await manager.bootLoad();
    expect(boot.slots[1]).not.toBeNull();

    const [s1, s2, s3] = manager.summaries(world);
    expect(s1.slot).toBe(1);
    expect(s1.occupied).toBe(true);
    expect(s1.areaId).toBe("bay");
    expect(s1.savedAt).toBeNull();
    expect(s2.slot).toBe(2);
    expect(s2.occupied).toBe(false);
    expect(s3.slot).toBe(3);
    expect(s3.occupied).toBe(false);
  });
});
