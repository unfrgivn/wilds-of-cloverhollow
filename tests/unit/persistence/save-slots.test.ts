import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import {
  blankInput,
  createState,
  evaluatePuzzleLedger,
  parseSave,
  serializeSave,
  setInkVariables,
  stableHash,
  STAR_GEM_VARIABLES,
  step,
  type PartyMember,
  type State,
} from "../../../src/core";
import { MERIT_RIBBON_IDS } from "../../../src/core/ribbons";
import {
  defaultMinigameRecords,
  type MinigameRecords,
} from "../../../src/platform/minigame-records";
import {
  createPreferenceStore,
  type PreferenceAdapter,
} from "../../../src/platform/preference-store";
import {
  dismissBootLoader,
  renderBootError,
  type BootErrorElement,
  type BootErrorRoot,
} from "../../../src/shell/lifecycle";
import {
  formatSaveBackup,
  parseSaveBackup,
  saveBackupFilename,
} from "../../../src/shell/save-backup";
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
} from "../../../src/shell/save-slots";
import { evaluateSlotMastery } from "../../../src/shell/save-slots-mastery";
import {
  ACTIVE_SLOT_KEY as ACTIVE_SLOT_KEY_SUMMARY,
  formatSavedTimestamp as formatSavedTimestampSummary,
  isSlotIndex as isSlotIndexSummary,
  landAccentColor as landAccentColorSummary,
  LEGACY_SAVE_KEY as LEGACY_SAVE_KEY_SUMMARY,
  parseSlotIndex as parseSlotIndexSummary,
  SLOT_INDICES as SLOT_INDICES_SUMMARY,
  SLOT_META_KEY as SLOT_META_KEY_SUMMARY,
  SLOT_THEMES as SLOT_THEMES_SUMMARY,
  slotStorageKey as slotStorageKeySummary,
} from "../../../src/shell/save-slots-summary";
import {
  ACTIVE_SLOT_KEY as ACTIVE_SLOT_KEY_DIRECT,
  formatSavedTimestamp as formatSavedTimestampDirect,
  isSlotIndex as isSlotIndexDirect,
  landAccentColor as landAccentColorDirect,
  LEGACY_SAVE_KEY as LEGACY_SAVE_KEY_DIRECT,
  parseSlotIndex as parseSlotIndexDirect,
  SLOT_INDICES as SLOT_INDICES_DIRECT,
  SLOT_META_KEY as SLOT_META_KEY_DIRECT,
  SLOT_THEMES as SLOT_THEMES_DIRECT,
  slotStorageKey as slotStorageKeyDirect,
} from "../../../src/shell/save-slots-themes";
import {
  buildSpeciesXp,
  createSaveStore,
  defaultSaveStorageAdapter,
  shouldShowSaveToast,
  type SaveStorageAdapter,
} from "../../../src/shell/save-storage";
import {
  createSaveStore as createSaveStoreDirect,
  defaultSaveStorageAdapter as defaultSaveStorageAdapterDirect,
} from "../../../src/shell/save-store";
import {
  continueDetail,
  titleFlow,
  type TitleInput,
  type TitleMode,
} from "../../../src/shell/title-flow";
import {
  attrs,
  hiddenEl,
  iconSvg,
  saveBookmarkFeedbackEffect,
  saveBookmarksFooterHint,
  viewSignature,
} from "../../../src/ui/save-bookmarks-card";
import {
  attrs as attrsDirect,
  hiddenEl as hiddenElDirect,
  iconSvg as iconSvgDirect,
  saveBookmarkFeedbackEffect as saveBookmarkFeedbackEffectDirect,
  saveBookmarksFooterHint as saveBookmarksFooterHintDirect,
  viewSignature as viewSignatureDirect,
} from "../../../src/ui/save-bookmarks-icons";
import { formatSlotMasteryAriaSuffix } from "../../../src/ui/save-bookmarks-mastery";
import type { TitleChoiceId } from "../../../src/ui/title";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");
const fresh: State = createState(world, newGameFixture, 1);
const speciesXp = buildSpeciesXp(world);

function parseReal(raw: string): State | null {
  return parseSave(raw, fresh, speciesXp, world.levels.thresholds);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

function makeMember(id: string, xp = 0): PartyMember {
  return {
    id,
    xp,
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

const ALL_EXPANSION_VARS: Record<string, boolean> = {
  basement_valve_closed: true,
  mill_wheel_restored: true,
  kelp_tide_solved: true,
  grotto_cleared: true,
  springs_vents_cooled: true,
  hollow_cleared: true,
  milo_revealed: true,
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

describe("save format serialization and version migrations", () => {
  it("round-trips states with identical hashes across optional input fields", () => {
    const withChoose: State = {
      ...fresh,
      tick: 42,
      previousInput: { ...fresh.previousInput, choose: undefined },
    };
    const restored = parseSave(serializeSave(withChoose), fresh);
    expect(restored).not.toBeNull();
    expect(stableHash(restored)).toBe(stableHash(withChoose));

    const keys: State["previousInput"] = {
      move: { x: 1, y: 0 },
      confirm: false,
      cancel: false,
      menu: false,
    };
    for (const previousInput of [keys, { ...keys, lantern: true }]) {
      const state: State = { ...fresh, tick: 7, previousInput };
      expect(parseSave(serializeSave(state), fresh)).toEqual(state);
    }
  });

  it(
    "rejects unsupported versions, broken JSON, malformed shapes, and active battles/arcade",
    () => {
    for (const version of [1, 2, 3, 4, 12])
      expect(parseSave(JSON.stringify({ version, state: fresh }), fresh)).toBeNull();
    expect(parseSave("not json", fresh)).toBeNull();
    expect(parseSave(JSON.stringify({ version: 5, state: { tick: 1 } }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({ version: 5, state: { ...fresh, tick: "1" } }), fresh))
      .toBeNull();
    expect(
      parseSave(JSON.stringify({ version: 5, state: { ...fresh, motion: { distance: 0 } } }),
        fresh),
    ).toBeNull();
    const partyWithoutMotion = {
      ...fresh,
      party: fresh.party.map(({ motion: _motion, ...member }) => member),
    };
    expect(parseSave(JSON.stringify({ version: 5, state: partyWithoutMotion }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({ version: 5, state: { ...fresh, party: [] } }), fresh))
      .not.toBeNull();

    const activeArcade: State = {
      ...fresh,
      arcade: {
        game: "claw",
        phase: "sliding",
        phaseTicks: 1,
        triesLeft: 3,
        x: 64,
        z: 40,
        target: null,
        outcome: null,
        message: "",
        revealed: 0,
      },
    };
    expect(parseSave(serializeSave(activeArcade), fresh)).toBeNull();

    const busy = {
      ...fresh,
      dialogue: {
        knot: "window",
        speaker: "Fae",
        text: "Hi",
        revealed: 1,
        choices: [],
        selected: 0,
        ended: false,
      },
    };
    expect(parseSave(serializeSave({ ...busy, battle: null }), fresh))
      .toEqual({ ...busy, battle: null });
    const inBattle = serializeSave(busy).replace('"battle":null', '"battle":{"phase":"command"}');
    expect(parseSave(inBattle, fresh)).toBeNull();
  });

  it("upgrades v5, v6, v7, and v10 saves, validates v11 badges, and checks wild critters", () => {
    const v5State: unknown = JSON.parse(JSON.stringify(fresh));
    if (!isRecord(v5State)) throw new Error("expected object");
    delete v5State.arcade;
    delete v5State.prizes;
    delete v5State.tickets;
    const r5 = parseSave(JSON.stringify({ version: 5, state: v5State }), fresh);
    expect(r5).toMatchObject({ arcade: null, prizes: [], tickets: 0 });

    const v6State: unknown = JSON.parse(JSON.stringify({ ...fresh, prizes: ["pup-plush"] }));
    if (!isRecord(v6State)) throw new Error("expected object");
    delete v6State.tickets;
    expect(parseSave(JSON.stringify({ version: 6, state: v6State }), fresh))
      .toMatchObject({ prizes: ["pup-plush"], tickets: 0 });

    const wildOut: State["wild"][number] = {
      kind: "pup",
      den: 1,
      mood: "chaos",
      x: 900,
      y: 600,
      target: { x: 880, y: 600 },
      pauseTicks: 3,
      cooldownTicks: 0,
      facing: "left",
      moving: false,
      notice: 12,
    };
    const { notice: _n, ...unaware } = wildOut;
    const { calms: _c, ...older } = { ...fresh, area: "park", wild: [unaware] };
    const r7 = parseSave(JSON.stringify({ version: 7, state: older }), fresh);
    expect(r7?.calms).toEqual({});
    expect(r7?.wild).toEqual([{ ...wildOut, notice: 0 }]);

    expect(parseSave(JSON.stringify({ version: 10, state: fresh }), fresh)).toEqual(fresh);

    const rich: State = {
      ...fresh,
      tickets: 12,
      prizes: ["pinwheel"],
      badges: ["steady-star", "swift-sneakers"],
      equippedBadges: ["steady-star"],
    };
    expect(parseSave(serializeSave(rich), fresh)).toEqual(rich);
    expect(
      parseSave(
        JSON.stringify({ version: 11, state: { ...fresh, equippedBadges: ["steady-star"] } }),
        fresh,
      ),
    ).toBeNull();
    expect(
      parseSave(
        JSON.stringify({
          version: 11,
          state: { ...fresh, badges: ["steady-star", "steady-star"] },
        }),
        fresh,
      ),
    ).toBeNull();
    expect(
      parseSave(JSON.stringify({ version: 11, state: { ...fresh, badges: ["BAD_ID!"] } }), fresh),
    ).toBeNull();

    const withHome: State["wild"][number] = { ...wildOut, home: { x: 700, y: 540 } };
    expect(parseSave(serializeSave({ ...fresh, area: "park", wild: [withHome] }), fresh))
      .toEqual({ ...fresh, area: "park", wild: [withHome] });
    for (const badHome of [null, [], { x: "700", y: 540 }, { x: 700 }]) {
      expect(
        parseSave(
          JSON.stringify({
            version: 10,
            state: { ...fresh, area: "park", wild: [{ ...wildOut, home: badHome }] },
          }),
          fresh,
        ),
      ).toBeNull();
    }

    const olderCritters: State["critters"] = { ...fresh.critters, "fountain-frog": "calm" };
    delete olderCritters.gull;
    const restoredCritters = parseSave(
      JSON.stringify({ version: 5, state: { ...fresh, critters: olderCritters } }),
      fresh,
    );
    expect(restoredCritters?.critters.gull).toBe("chaos");
  });
});

describe("save slot manager, themes, mastery summaries, and isolation", () => {
  it("validates slot indices, keys, palettes, timestamps, digests, and party order", () => {
    expect(SLOT_INDICES).toEqual([1, 2, 3]);
    expect(slotStorageKey(1)).toBe("cloverhollow-save-slot-1");
    expect(isSlotIndex(2)).toBe(true);
    expect(isSlotIndex(0)).toBe(false);
    expect(isSlotIndex("1")).toBe(false);
    expect(parseSlotIndex("3")).toBe(3);
    expect(parseSlotIndex("4")).toBeNull();
    expect(parseSlotIndex(null)).toBeNull();

    expect(SLOT_THEMES[1].paletteName).toBe("Clover Mint");
    expect(SLOT_THEMES[2].paletteName).toBe("Bubblegum Rose");
    expect(SLOT_THEMES[3].paletteName).toBe("Starlight Butter");
    expect(landAccentColor("cloverhollow")).toBe("#a2ce8f");
    expect(landAccentColor("bay")).toBe("#f3b8cb");
    expect(landAccentColor("unknown")).toBe("#d9caa8");

    const nov28 = Date.UTC(2026, 10, 28, 12, 0, 0);
    expect(formatSavedTimestamp(null, nov28)).toBeNull();
    expect(formatSavedTimestamp(nov28 - 15_000, nov28)).toBe("Just now");
    expect(formatSavedTimestamp(nov28 - 5 * 60_000, nov28)).toBe("5m ago");
    expect(formatSavedTimestamp(nov28 - 2 * 3_600_000, nov28)).toBe("2h ago");
    expect(formatSavedTimestamp(nov28 - 3 * 86_400_000, nov28)).toBe("3d ago");
    expect(formatSavedTimestamp(nov28, nov28 + 10 * 86_400_000)).toBe("Nov 28");

    expect(rawDigest("hello")).toBe(rawDigest("hello"));
    expect(rawDigest("hello")).not.toBe(rawDigest("world"));
    expect(rawDigest("hello")).toMatch(/^[0-9a-f]{8}$/);

    const mixedParty: State = {
      ...fresh,
      party: [makeMember("maddie"), makeMember("fae"), makeMember("sue"), makeMember("maddie")],
    };
    expect(partyIdsForSlot(mixedParty)).toEqual(["fae", "maddie", "sue"]);
  });

  it("summarizes empty, mid-journey, Explorer, Legend, and mastery percentages accurately", () => {
    const empty = summarizeSlot(world, 2, null);
    expect(empty).toMatchObject({
      slot: 2,
      occupied: false,
      areaLabel: "Empty Bookmark",
      ribbonTotal: MERIT_RIBBON_IDS.length,
      crown: "none",
    });
    expect(empty.partyLevel).toBeUndefined();
    expect(empty.masteryPercent).toBeUndefined();
    expect(formatSlotMasteryAriaSuffix(empty)).toBe("");

    const now = Date.UTC(2026, 10, 28, 15, 0, 0);
    const savedAt = now - 5 * 60_000;
    const midState: State = {
      ...fresh,
      area: "bay",
      tick: 321,
      xp: 339,
      stickers: ["fountain-frog", "pond-pup"],
      party: [makeMember("maddie", 339), makeMember("sue", 339), makeMember("jordan", 339)],
      ink: setInkVariables(fresh.ink, { gem_bay: true, gem_park: true }),
    };
    const mid = summarizeSlot(world, 1, midState, { savedAt, now });
    expect(mid).toMatchObject({
      occupied: true,
      areaId: "bay",
      landName: "Bubblegum Bay",
      stickerCount: 2,
      gemCount: 2,
      ribbonCount: 2,
      partyLevel: 5,
      savedLabel: "5m ago",
      detailLine: "Bubblegum Bay · 2 stickers · 2/7 gems",
      hash: stableHash(midState),
    });
    expect(formatSlotMasteryAriaSuffix(mid)).toBe(
      `, Level 5, ${mid.masteryPercent}% Valley Mastery`,
    );

    const explorer = summarizeSlot(world, 1, buildValleyCompleteState());
    expect(explorer.crown).toBe("explorer");
    expect(explorer.detailLine).toBe("Clubhouse · ★ 100% Valley Explorer");

    const allPuzzles = Object.fromEntries(
      evaluatePuzzleLedger(world, fresh).entries.map((entry) => [entry.id, true]),
    );
    const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((gem) => [gem, true]));
    const allFish = Object.fromEntries(world.arcade.fish.catches.map((item) => [item.id, 1]));
    const allTrophies = (world.encore?.bosses ?? []).map((boss) => boss.trophyId);
    const completeState: State = {
      ...buildFullLegendState(),
      xp: 3578,
      caughtFish: allFish,
      party: [makeMember("maddie", 3578), makeMember("sue", 3578), makeMember("jordan", 3578)],
      puzzles: allPuzzles,
      encore: { bosses: {}, trophies: allTrophies },
      ink: setInkVariables(fresh.ink, {
        ...ALL_KEEPSAKE_VARS,
        ...ALL_HEART_VARS,
        ...ALL_EXPANSION_VARS,
        ...allGems,
      }),
    };
    const tacoRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 600 };
    const complete = summarizeSlot(world, 3, completeState, { records: tacoRecords });
    const completeEval = evaluateSlotMastery(world, completeState, {
      stickersOwned: complete.stickerCount,
      stickersTotal: complete.stickerTotal,
      gemsFound: complete.gemCount,
      gemsTotal: complete.gemTotal,
      ribbonsEarned: complete.ribbonCount,
      ribbonsTotal: complete.ribbonTotal,
    });
    expect(complete).toMatchObject({
      partyLevel: 12,
      crown: "legend",
      masteryPercent: 100,
      ribbonCount: 20,
      detailLine: "Clubhouse · ★ 20/20 Valley Legend",
    });
    expect(completeEval.masteryOwned).toBe(completeEval.masteryTotal);
    expect(formatSlotMasteryAriaSuffix(complete)).toBe(", Level 12, 100% Valley Mastery");
  });

  it("migrates legacy saves, preserves Slot 1 precedence, isolates slots, and copies/erases",
    async () => {
      const legacyState: State = { ...fresh, area: "plaza", tick: 77, stickers: ["fountain-frog"] };
      const legacyRaw = serializeSave(legacyState);
      const { map, adapter } = makeMemoryStorage({ [LEGACY_SAVE_KEY]: legacyRaw });
      const manager = createSaveSlotManager({ adapter, parse: parseReal });
      const boot = await manager.bootLoad();
      expect(boot.migrated).toBe(true);
      expect(boot.activeSlot).toBe(1);
      expect(stableHash(boot.slots[1])).toBe(stableHash(legacyState));
      expect(map.get(slotStorageKey(1))).toBe(legacyRaw);

      // Does not clobber populated Slot 1 when older legacy exists.
      const newerSlot1: State = { ...fresh, area: "bay", tick: 250 };
      const keepMem = makeMemoryStorage({
        [LEGACY_SAVE_KEY]: legacyRaw,
        [slotStorageKey(1)]: serializeSave(newerSlot1),
      });
      const keepBoot = await createSaveSlotManager({
        adapter: keepMem.adapter,
        parse: parseReal,
      }).bootLoad();
      expect(keepBoot.migrated).toBe(false);
      expect(stableHash(keepBoot.slots[1])).toBe(stableHash(newerSlot1));

      // Ignores invalid legacy sentinel without touching it.
      const sentinelMem = makeMemoryStorage({ [LEGACY_SAVE_KEY]: "player-save-sentinel" });
      const sentinelBoot = await createSaveSlotManager({
        adapter: sentinelMem.adapter,
        parse: parseReal,
      }).bootLoad();
      expect(sentinelBoot.slots[1]).toBeNull();
      expect(sentinelMem.map.get(LEGACY_SAVE_KEY)).toBe("player-save-sentinel");

      // Slot isolation, copy, and erase.
      expect(await manager.copySlot(1, 1)).toBe(false);
      expect(await manager.copySlot(2, 3)).toBe(false);
      expect(await manager.copySlot(1, 2)).toBe(true);
      expect(await manager.setActiveSlot(2)).toBe(true);
      expect(map.get(ACTIVE_SLOT_KEY)).toBe("2");

      const state2: State = { ...fresh, area: "hills", tick: 444 };
      const raw2 = serializeSave(state2);
      expect(
        await manager.asSaveStore().write(raw2, { tick: state2.tick, hash: stableHash(state2) }),
      ).toBe(true);
      expect(map.get(slotStorageKey(2))).toBe(raw2);
      expect(map.get(slotStorageKey(1))).toBe(legacyRaw);
      expect(map.get(LEGACY_SAVE_KEY)).toBe(legacyRaw);

      await manager.eraseSlot(1);
      expect(map.has(slotStorageKey(1))).toBe(false);
      expect(map.has(LEGACY_SAVE_KEY)).toBe(false);
      expect(manager.occupiedFlags()).toEqual([false, true, false]);
    },
  );

  it("recovers from rejected FIFO writes and malformed slot metadata JSON", async () => {
    const stored = new Map<string, string>();
    const order: string[] = [];
    const pending: { resolve: () => void; reject: (err: Error) => void }[] = [];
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
    const baseMeta = { tick: 15, hash: stableHash(baseState) };
    manager.asSaveStore().setLoaded(baseMeta, serializeSave(baseState));

    const sFail: State = { ...fresh, area: "bay", tick: 25 };
    const sOk: State = { ...fresh, area: "hills", tick: 35 };
    const w1 = manager.writeSlot(2, serializeSave(sFail), { tick: 25, hash: stableHash(sFail) });
    const w2 = manager.writeSlot(2, serializeSave(sOk), { tick: 35, hash: stableHash(sOk) });

    await Promise.resolve();
    pending[0]?.reject(new Error("QuotaExceededError"));
    expect(await w1).toBe(false);
    expect(manager.asSaveStore().last()).toEqual(baseMeta);

    await Promise.resolve();
    pending[1]?.resolve();
    expect(await w2).toBe(true);
    expect(manager.asSaveStore().last()).toEqual({ tick: 35, hash: stableHash(sOk) });

    const corruptMem = makeMemoryStorage({
      [SLOT_META_KEY]: "{not valid json",
      [slotStorageKey(1)]: serializeSave({ ...fresh, area: "bay", tick: 40 }),
    });
    const m2 = createSaveSlotManager({ adapter: corruptMem.adapter, parse: parseReal });
    await m2.bootLoad();
    const [s1, s2, s3] = m2.summaries(world);
    expect([s1.occupied, s2.occupied, s3.occupied]).toEqual([true, false, false]);
  });
});

describe("title flow and boot loader state machine", () => {
  const none: TitleInput = {
    up: false,
    down: false,
    left: false,
    right: false,
    confirm: false,
    cancel: false,
  };

  type Case = [
    string,
    TitleMode,
    TitleChoiceId,
    Partial<TitleInput>,
    { mode: TitleMode | null; selected?: TitleChoiceId; action: "continue" | "new-game" | null },
  ];

  const cases: Case[] = [
    ["fresh: directions stay on New game", "fresh", "new-game", { down: true },
      { mode: "fresh", selected: "new-game", action: null }],
    ["fresh: confirm starts a new game", "fresh", "new-game", { confirm: true },
      { mode: null, action: "new-game" }],
    ["fresh: ignores Continue tap", "fresh", "new-game", { choose: "continue" },
      { mode: "fresh", selected: "new-game", action: null }],
    ["continue: down moves to New game", "continue", "continue", { down: true },
      { mode: "continue", selected: "new-game", action: null }],
    ["continue: confirm on Continue resumes", "continue", "continue", { confirm: true },
      { mode: null, action: "continue" }],
    ["continue: confirm on New game asks first, No selected", "continue", "new-game",
      { confirm: true }, { mode: "confirm", selected: "confirm-no", action: null }],
    ["confirm: left picks Yes", "confirm", "confirm-no", { left: true },
      { mode: "confirm", selected: "confirm-yes", action: null }],
    ["confirm: Yes starts a new game", "confirm", "confirm-yes", { confirm: true },
      { mode: null, action: "new-game" }],
    ["confirm: cancel goes back to Continue", "confirm", "confirm-yes", { cancel: true },
      { mode: "continue", selected: "continue", action: null }],
  ];

  it("handles fresh, continue, and confirm navigation transitions and continueDetail", () => {
    for (const [label, mode, selected, input, expected] of cases) {
      expect(titleFlow(mode, selected, { ...none, ...input }), label).toMatchObject(expected);
    }
    const plaza = fixtures.plaza;
    if (plaza === undefined) throw new Error("plaza fixture missing");
    const state = createState(world, plaza);
    expect(continueDetail(world, state)).toBe("Town plaza · 0 stickers");
    expect(continueDetail(world, { ...state, stickers: ["fountain-frog"] }))
      .toBe("Town plaza · 1 sticker");
    expect(continueDetail(world, { ...state, stickers: ["a", "b"] }))
      .toBe("Town plaza · 2 stickers");
  });

  it("dismisses #boot-loader idempotently and clears loader before mounting boot error", () => {
    type TestNode = BootErrorElement & {
      tag: string;
      id: string;
      attributes: Record<string, string>;
      children: BootErrorElement[];
      removed: boolean;
      replaceChildren(...nodes: BootErrorElement[]): void;
      remove(): void;
    };
    const makeNode = (tag: string, id = ""): TestNode => {
      const node: TestNode = {
        tag,
        id,
        className: "",
        textContent: null,
        style: { cssText: "" },
        attributes: {},
        children: [],
        removed: false,
        setAttribute(name, value) {
          node.attributes[name] = value;
        },
        addEventListener() {
          return undefined;
        },
        append(...nodes) {
          node.children.push(...nodes);
        },
        replaceChildren(...nodes) {
          node.children = [...nodes];
        },
        remove() {
          node.removed = true;
        },
      };
      return node;
    };

    let loader: TestNode | null = makeNode("div", "boot-loader");
    let removeCalls = 0;
    loader.remove = () => {
      removeCalls += 1;
      loader = null;
    };
    const doc = { getElementById: (id: string) => (id === "boot-loader" ? loader : null) };
    dismissBootLoader(doc);
    dismissBootLoader(doc);
    dismissBootLoader(null);
    expect(loader).toBeNull();
    expect(removeCalls).toBe(1);

    const events: string[] = [];
    let loaderPresent = true;
    const errLoader = makeNode("div", "boot-loader");
    errLoader.remove = () => {
      loaderPresent = false;
      events.push("dismiss-loader");
    };
    const app = makeNode("div", "app");
    app.replaceChildren = (...nodes) => {
      expect(loaderPresent).toBe(false);
      events.push("mount-error");
      app.children = [...nodes];
    };
    const created: TestNode[] = [];
    const root: BootErrorRoot = {
      ownerDocument: {
        getElementById: (id) => (id === "boot-loader" && loaderPresent ? errLoader : null),
        createElement: (tag: string) => {
          const n = makeNode(tag);
          created.push(n);
          return n;
        },
      },
      replaceChildren: app.replaceChildren,
    };
    renderBootError(root, new Error("Atlas decode failed"));
    expect(events).toEqual(["dismiss-loader", "mount-error"]);
    expect(created[0]?.className).toBe("boot-error-wrap");
    expect(created[0]?.attributes.role).toBe("alert");
  });
});

describe("resilient save queue, preference store, and portable save backup", () => {
  it(
    "recovers createSaveStore from rejected writes in FIFO order and gates saveToast",
    async () => {
    const order: string[] = [];
    const stored = new Map<string, string>();
    const pending: { resolve: () => void; reject: (err: Error) => void }[] = [];
    const adapter: SaveStorageAdapter = {
      get: async (key) => stored.get(key) ?? null,
      set: (key, value) => {
        order.push(`start:${value}`);
        return new Promise<void>((resolve, reject) => {
          pending.push({
            resolve: () => {
              stored.set(key, value);
              order.push(`done:${value}`);
              resolve();
            },
            reject: (err) => {
              order.push(`fail:${value}`);
              reject(err);
            },
          });
        });
      },
      remove: async (key) => {
        stored.delete(key);
      },
    };
    const store = createSaveStore("cloverhollow-save", adapter);
    store.setLoaded({ tick: 10, hash: "boot-hash" });

    const w1 = store.write("p1", { tick: 20, hash: "h1" });
    const w2 = store.write("p2", { tick: 30, hash: "h2" });
    await Promise.resolve();
    expect(order).toEqual(["start:p1"]);
    pending[0]?.reject(new Error("QuotaExceededError"));
    expect(await w1).toBe(false);
    expect(store.last()).toEqual({ tick: 10, hash: "boot-hash" });
    await Promise.resolve();
    pending[1]?.resolve();
    expect(await w2).toBe(true);
    expect(store.last()).toEqual({ tick: 30, hash: "h2" });

    const toastBase = {
      wrote: true,
      silent: false,
      documentHidden: false,
      paused: false,
      harnessStepping: false,
      qaActive: false,
      titleOpen: false,
      area: "plaza",
      photoMode: false,
      inBattle: false,
      journalOpen: false,
      inFinale: false,
    };
    expect(shouldShowSaveToast(toastBase)).toBe(true);
    expect(shouldShowSaveToast({ ...toastBase, wrote: false })).toBe(false);
    expect(shouldShowSaveToast({ ...toastBase, silent: true })).toBe(false);
    expect(shouldShowSaveToast({ ...toastBase, documentHidden: true })).toBe(false);
    expect(shouldShowSaveToast({ ...toastBase, area: "harness" })).toBe(false);
    expect(shouldShowSaveToast({ ...toastBase, inBattle: true })).toBe(false);
  });

  it("recovers createPreferenceStore from rejected reads/writes and tracks markDirty", async () => {
    const order: string[] = [];
    const stored = new Map<string, string>();
    const pending: { resolve: () => void; reject: (err: Error) => void }[] = [];
    const adapter: PreferenceAdapter = {
      get: async (key) => stored.get(key) ?? null,
      set: (key, value) => {
        order.push(`start:${value}`);
        return new Promise<void>((resolve, reject) => {
          pending.push({
            resolve: () => {
              stored.set(key, value);
              order.push(`done:${value}`);
              resolve();
            },
            reject: (err) => {
              order.push(`fail:${value}`);
              reject(err);
            },
          });
        });
      },
    };
    const store = createPreferenceStore("cloverhollow-audio", adapter);
    const w1 = store.save("v1");
    const w2 = store.save("v2");
    await Promise.resolve();
    pending[0]?.reject(new Error("QuotaExceededError"));
    expect(await w1).toBe(false);
    await Promise.resolve();
    pending[1]?.resolve();
    expect(await w2).toBe(true);
    expect(stored.get("cloverhollow-audio")).toBe("v2");

    const failingStore = createPreferenceStore("cloverhollow-settings", {
      get: () => Promise.reject(new Error("SecurityError")),
      set: () => Promise.reject(new Error("QuotaExceededError")),
    });
    let loadedRaw: string | null | undefined;
    await failingStore.load((raw) => {
      loadedRaw = raw;
    });
    expect(loadedRaw).toBeNull();
    expect(failingStore.isLoaded()).toBe(true);
    failingStore.markDirty();
    expect(failingStore.isDirty()).toBe(true);
    expect(await failingStore.save("{}")).toBe(false);
  });

  it("sanitizes portable backup filenames and round-trips backup envelopes", () => {
    expect(saveBackupFilename("plaza", 420)).toBe("cloverhollow-save-plaza-420.json");
    expect(saveBackupFilename("Pinecone Pass! / #2", 123.9))
      .toBe("cloverhollow-save-pinecone-pass-2-123.json");
    expect(saveBackupFilename("   ///   ", -15)).toBe("cloverhollow-save-cloverhollow-0.json");
    expect(saveBackupFilename("market", Number.NaN)).toBe("cloverhollow-save-market-0.json");

    let progressed: State = {
      ...fresh,
      area: "plaza",
      player: { x: 706, y: 398 },
      stickers: ["fountain-frog"],
    };
    for (let tick = 0; tick < 8; tick += 1) {
      progressed = step(world, progressed, { ...blankInput(), move: { x: 1, y: 0 } }).state;
    }
    const exportedAt = "2026-11-27T12:00:00.000Z";
    const backup = formatSaveBackup(progressed, world, exportedAt);
    expect(JSON.parse(backup)).toEqual({
      app: "wilds-of-cloverhollow",
      format: 1,
      exportedAt,
      area: "plaza",
      areaName: "Town plaza",
      stickers: 1,
      save: serializeSave(progressed),
    });

    const restored = parseSaveBackup(backup, fresh, speciesXp, world.levels.thresholds);
    expect(restored).not.toBeNull();
    if (restored !== null) expect(stableHash(restored)).toBe(stableHash(progressed));

    const rawSave = serializeSave(progressed);
    const fromRaw = parseSaveBackup(rawSave, fresh, speciesXp, world.levels.thresholds);
    expect(fromRaw).not.toBeNull();
    if (fromRaw !== null) expect(stableHash(fromRaw)).toBe(stableHash(progressed));

    for (const bad of [
      "",
      "{not-json",
      "null",
      JSON.stringify({ app: "other-game", format: 1, save: rawSave }),
      JSON.stringify({ app: "wilds-of-cloverhollow", format: 2, save: rawSave }),
      JSON.stringify({ app: "wilds-of-cloverhollow", format: 1, save: "{corrupted" }),
    ]) {
      expect(parseSaveBackup(bad, fresh, speciesXp, world.levels.thresholds)).toBeNull();
    }
  });

  it("guards save-bookmarks WASD navigation, modifier-safe Escape, and Shift-safe brackets", () => {
    const src = readFileSync("src/ui/save-bookmarks.ts", "utf8");
    expect(src.trimEnd().split("\n").length).toBeLessThanOrEqual(360);
    const keyStart = src.indexOf("handleKeydown: (event) =>");
    const keyEnd = src.indexOf("stepGamepad:", keyStart);
    expect(keyStart).toBeGreaterThan(-1);
    expect(keyEnd).toBeGreaterThan(keyStart);
    const block = src.slice(keyStart, keyEnd);
    expect(block).toContain(
      '((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape")',
    );
    expect(block).toContain('KeyW: "up"');
    expect(block).toContain('KeyS: "down"');
    expect(block).toContain('KeyA: "left"');
    expect(block).toContain('KeyD: "right"');
    expect(block).toContain('BracketLeft: "up"');
    expect(block).toContain('BracketRight: "down"');
    expect(block).toContain("!event.shiftKey ? unshiftedNav[event.code] : undefined");

    const cardSrc = readFileSync("src/ui/save-bookmarks-card.ts", "utf8");
    expect(cardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(256);
    expect(cardSrc).not.toContain("16/16 Valley Legend");
    expect(cardSrc).toContain("`${s.ribbonTotal}/${s.ribbonTotal} Valley Legend`");

    // Milestone 609 / Track E19HT: Pure zero-cycle save-validate.ts & save-store.ts splits.
    const saveSrc = readFileSync("src/core/save.ts", "utf8");
    const saveValidateSrc = readFileSync("src/core/save-validate.ts", "utf8");
    expect(saveSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(saveValidateSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(saveValidateSrc).not.toMatch(/from\s+["']\.\/save["']/);
    expect(saveSrc).toContain('from "./save-validate"');
    const matchedSaveValidate = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/save-validate.ts"));
    expect(matchedSaveValidate?.name).toBe("core-engine");

    expect(defaultSaveStorageAdapter).toBe(defaultSaveStorageAdapterDirect);
    expect(createSaveStore).toBe(createSaveStoreDirect);
    const saveStorageSrc = readFileSync("src/shell/save-storage.ts", "utf8");
    const saveStoreSrc = readFileSync("src/shell/save-store.ts", "utf8");
    expect(saveStorageSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(saveStoreSrc.trimEnd().split("\n").length).toBeLessThan(115);
    expect(saveStoreSrc).not.toMatch(/from\s+["']\.\/save-storage["']/);
    expect(saveStorageSrc).toContain('from "./save-store"');

    // Milestone 626 / Track E19IA: Pure zero-cycle DOM-free save-slots-themes.ts headroom split.
    expect(SLOT_INDICES_SUMMARY).toBe(SLOT_INDICES_DIRECT);
    expect(LEGACY_SAVE_KEY_SUMMARY).toBe(LEGACY_SAVE_KEY_DIRECT);
    expect(ACTIVE_SLOT_KEY_SUMMARY).toBe(ACTIVE_SLOT_KEY_DIRECT);
    expect(SLOT_META_KEY_SUMMARY).toBe(SLOT_META_KEY_DIRECT);
    expect(SLOT_THEMES_SUMMARY).toBe(SLOT_THEMES_DIRECT);
    expect(slotStorageKeySummary).toBe(slotStorageKeyDirect);
    expect(isSlotIndexSummary).toBe(isSlotIndexDirect);
    expect(parseSlotIndexSummary).toBe(parseSlotIndexDirect);
    expect(landAccentColorSummary).toBe(landAccentColorDirect);
    expect(formatSavedTimestampSummary).toBe(formatSavedTimestampDirect);
    const saveSummarySrc = readFileSync("src/shell/save-slots-summary.ts", "utf8");
    const saveThemesSrc = readFileSync("src/shell/save-slots-themes.ts", "utf8");
    expect(saveSummarySrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(saveThemesSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(saveThemesSrc).not.toMatch(/from\s+["']\.\/save-slots-summary["']/);
    expect(saveThemesSrc).not.toMatch(/\b(?:document|window|HTMLElement|localStorage)\b/);
    expect(saveSummarySrc).toContain('from "./save-slots-themes"');

    // Milestone 641 / Track E19II: Zero-cycle save-bookmarks-icons.ts headroom split.
    expect(saveBookmarkFeedbackEffect).toBe(saveBookmarkFeedbackEffectDirect);
    expect(saveBookmarksFooterHint).toBe(saveBookmarksFooterHintDirect);
    expect(attrs).toBe(attrsDirect);
    expect(hiddenEl).toBe(hiddenElDirect);
    expect(iconSvg).toBe(iconSvgDirect);
    expect(viewSignature).toBe(viewSignatureDirect);
    const saveIconsSrc = readFileSync("src/ui/save-bookmarks-icons.ts", "utf8");
    expect(cardSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(saveIconsSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(saveIconsSrc).not.toMatch(/from\s+["']\.\/save-bookmarks-card["']/);
    expect(saveIconsSrc).toContain('"aria-hidden": "true"');
    expect(saveIconsSrc).not.toContain("<text");
    expect(cardSrc).toContain('from "./save-bookmarks-icons"');
    const matchedSaveIcons = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/save-bookmarks-icons.ts"));
    expect(matchedSaveIcons?.name).toBe("ui-overlays");

    // Milestone 647 / Track E19IK: Zero-cycle save-bookmarks-shell.ts headroom split.
    const saveShellSrc = readFileSync("src/ui/save-bookmarks-shell.ts", "utf8");
    expect(src.trimEnd().split("\n").length).toBeLessThan(190);
    expect(saveShellSrc.trimEnd().split("\n").length).toBeLessThan(105);
    expect(saveShellSrc).not.toMatch(/from\s+["']\.\/save-bookmarks["']/);
    expect(src).toContain('from "./save-bookmarks-shell"');
    expect(saveShellSrc).toContain('role: "dialog"');
    expect(saveShellSrc).toContain('"aria-modal": "true"');
    expect(saveShellSrc).toContain('role: "alertdialog"');
    const matchedSaveShell = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/save-bookmarks-shell.ts"));
    expect(matchedSaveShell?.name).toBe("ui-overlays");
  });
});
