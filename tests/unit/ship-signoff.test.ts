import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { propBlockerErrors, propDrawingErrors } from "../../src/content/area-checks";
import {
  areaConnectionErrors,
  navigationQualityErrors,
} from "../../src/content/area-connection-checks";
import { loadContent } from "../../src/content/load";
import { endingContentErrors, miloArcIntegrityErrors } from "../../src/content/story-checks";
import {
  blankInput,
  createInkState,
  createState,
  parseSave,
  serializeSave,
  stableHash,
  step,
  type State,
} from "../../src/core";
import {
  LEGACY_SAVE_KEY,
  createSaveSlotManager,
} from "../../src/shell/save-slots";
import type { SaveStorageAdapter } from "../../src/shell/save-storage";
import {
  MAX_AREA_OWN_RGBA_MB,
  MAX_ATLAS_DIMENSION,
  MAX_INDEX_CHUNK_BYTES,
  MAX_PEAK_RESIDENT_RGBA_MB,
  MAX_SINGLE_ASSET_BYTES,
  MAX_TOTAL_ASSETS_BYTES,
  auditAccessibilityContracts,
  auditCrossTrackCohesion,
  auditProductionDist,
  auditRuntimeAssets,
} from "../../tools/audit-elevation";
import { MAX_APP_CHUNK_BYTES } from "../../tools/check-dist";

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "cloverhollow-e29-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function makePngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function memoryAdapter(initial: Record<string, string> = {}): SaveStorageAdapter {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    async get(key: string): Promise<string | null> {
      return map.get(key) ?? null;
    },
    async set(key: string, value: string): Promise<void> {
      map.set(key, value);
    },
    async remove(key: string): Promise<void> {
      map.delete(key);
    },
  };
}

describe("Elevation Track E29: Final Ship Sign-Off & Cross-Track Audit", () => {
  const { world, fixtures } = loadContent();

  it("enforces <500 kB app chunks, <360 kB index chunk, and zero dev-hook leaks", () => {
    withTempDir((dir) => {
      mkdirSync(join(dir, "assets", "story"), { recursive: true });
      writeFileSync(
        join(dir, "index.html"),
        '<link rel="stylesheet" href="./assets/app.css">',
      );
      writeFileSync(
        join(dir, "assets", "app.css"),
        ".sticker-dialogue{} .sticker-speaker{} .touch-stick{}",
      );
      writeFileSync(
        join(dir, "assets", "story", "main.ink.json"),
        JSON.stringify({ inkVersion: 21, root: [] }),
      );
      writeFileSync(join(dir, "assets", "index-clean.js"), "a".repeat(200 * 1024));
      writeFileSync(join(dir, "assets", "ui-overlays-clean.js"), "b".repeat(420 * 1024));
      writeFileSync(join(dir, "assets", "vendor-pixi-clean.js"), "v".repeat(620 * 1024));

      const clean = auditProductionDist(dir);
      expect(clean.checked).toBe(true);
      expect(clean.errors).toEqual([]);
      expect(clean.indexChunkBytes).toBeLessThan(MAX_INDEX_CHUNK_BYTES);
      expect(clean.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);

      // Push index over 360 kB (still under 500 kB) and confirm E29 catches it explicitly.
      writeFileSync(
        join(dir, "assets", "index-clean.js"),
        "a".repeat(MAX_INDEX_CHUNK_BYTES + 2048),
      );
      const bloatedIndex = auditProductionDist(dir);
      expect(bloatedIndex.errors.some((e) => e.includes("index chunk exceeds 360 kB"))).toBe(
        true,
      );
    });

    if (existsSync("dist/assets")) {
      const live = auditProductionDist("dist");
      expect(live.checked).toBe(true);
      expect(live.errors).toEqual([]);
      expect(live.indexChunkBytes).toBeGreaterThan(0);
      expect(live.indexChunkBytes).toBeLessThan(MAX_INDEX_CHUNK_BYTES);
      expect(live.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);
    }
  });

  it("keeps every individual atlas <= 2048x2048 and iOS GPU texture residency lean", () => {
    const report = auditRuntimeAssets(world);
    expect(report.errors).toEqual([]);
    expect(report.oversizedAtlases).toEqual([]);
    expect(report.atlasCount).toBeGreaterThanOrEqual(145);
    expect(report.maxAtlasDimension).toBeLessThanOrEqual(MAX_ATLAS_DIMENSION);
    expect(report.totalBytes).toBeLessThan(MAX_TOTAL_ASSETS_BYTES);
    expect(report.largestAsset.bytes).toBeLessThan(MAX_SINGLE_ASSET_BYTES);
    expect(report.totalDecodedRgbaMb).toBeGreaterThan(0);
    expect(report.peakArea.areaOwnMb).toBeLessThan(MAX_AREA_OWN_RGBA_MB);
    expect(report.peakArea.totalResidentMb).toBeLessThan(MAX_PEAK_RESIDENT_RGBA_MB);

    // Confirm the atlas dimension guard rejects any spritesheet atlas > 2048px.
    withTempDir((assetsDir) => {
      mkdirSync(join(assetsDir, "sprites"), { recursive: true });
      writeFileSync(
        join(assetsDir, "sprites", "huge.png"),
        makePngHeader(MAX_ATLAS_DIMENSION + 1, 128),
      );
      writeFileSync(
        join(assetsDir, "sprites", "huge.json"),
        JSON.stringify({ frames: {}, meta: { image: "huge.png" } }),
      );
      const bad = auditRuntimeAssets(world, assetsDir);
      expect(bad.oversizedAtlases).toHaveLength(1);
      expect(bad.errors.some((e) => e.includes("exceeds 2048px"))).toBe(true);
    });
  });

  it("verifies full Wave 3 cross-track cohesion: OST, stingers, footsteps, bosses, weather", () => {
    const report = auditCrossTrackCohesion(world);
    expect(report.errors).toEqual([]);
    expect(report.ostTracksVerified).toBe(40);
    expect(report.stingersVerified).toBe(5);
    expect(report.footstepSurfacesVerified).toBe(7);
    expect(report.bossPhase2Verified).toBeGreaterThanOrEqual(17);
    expect(report.encoreBossesVerified).toBe(16);
    expect(report.spatialPuzzlesVerified).toBeGreaterThanOrEqual(37);
    expect(report.expressionPortraitsVerified).toBe(110);
    expect(report.miloPosesVerified).toBe(6);
    expect(report.playgroundAreasVerified).toBe(3);
    expect(report.eastRoadPuzzlesVerified).toBe(3);
    expect(report.discoveriesVerified).toBe(7);
    expect(report.wayfinderStagesVerified).toBe(4);
    expect(report.formationsVerified).toBeGreaterThanOrEqual(30);
    expect(report.cutscenesVerified).toBeGreaterThanOrEqual(23);
    expect(report.weatherSynergiesVerified).toEqual(["fishing", "garden", "battle"]);
    expect(report.srcFilesChecked).toBeGreaterThan(100);
  });

  it("verifies all 54 playable areas pass connection, nav, prop-blocker, and §1.2 checks", () => {
    const playable = Object.values(world.areas).filter((area) => area.id !== "harness");
    expect(playable.length).toBeGreaterThanOrEqual(54);
    for (const area of playable) {
      expect(propBlockerErrors(area), `area:${area.id} prop blockers`).toEqual([]);
      expect(propDrawingErrors(area), `area:${area.id} prop drawing`).toEqual([]);
    }
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);
    expect(endingContentErrors(world.story, world.areas)).toEqual([]);
    expect(miloArcIntegrityErrors(world.story, createInkState(world.story, 1))).toEqual([]);
  }, 60_000);

  it("verifies accessibility contracts across all CSS, 11 checks, and 7 minigames", () => {
    const a11y = auditAccessibilityContracts(world);
    expect(a11y.errors).toEqual([]);
    expect(a11y.checkKindsVerified).toHaveLength(11);
    expect(a11y.minigamesVerified).toHaveLength(7);
  });

  it("plays live dawn-wakeup on new-game without freezing and preserves control afterward", () => {
    const newGame = fixtures["new-game"];
    if (newGame === undefined) throw new Error("Missing new-game fixture");
    let state = createState(world, newGame, 1);
    const blank = blankInput();

    // Tick 1 with live cutscenes enabled triggers dawn-wakeup naturally.
    state = step(world, state, blank, { cutscenes: true }).state;
    expect(state.cutscene?.id).toBe("dawn-wakeup");

    let ticks = 1;
    while (state.cutscene !== undefined && ticks < 300) {
      state = step(world, state, blank, { cutscenes: true }).state;
      ticks += 1;
    }
    expect(state.cutscene).toBeUndefined();
    expect(ticks).toBeLessThan(250);
    expect(state.cutscenesSeen).toContain("dawn-wakeup");

    // Player can immediately walk freely right after dawn-wakeup completes.
    const startX = state.player.x;
    for (let i = 0; i < 15; i += 1) {
      state = step(world, state, { ...blank, move: { x: 1, y: 0 } }, { cutscenes: true }).state;
    }
    expect(state.player.x).toBeGreaterThan(startX + 10);
  });

  it("isolates 3-slot saves with exact hashes, legacy migration, copy, and erase", async () => {
    const newGame = fixtures["new-game"];
    const kitchenFixture = fixtures.kitchen;
    const plazaFixture = fixtures.plaza;
    if (!newGame || !kitchenFixture || !plazaFixture) {
      throw new Error("Missing core onboarding fixtures");
    }
    const freshTemplate = createState(world, newGame, 1);
    const parse = (raw: string): State | null => parseSave(raw, freshTemplate);

    const bedroomState = createState(world, newGame, 7);
    const kitchenState = createState(world, kitchenFixture, 11);
    const plazaState = createState(world, plazaFixture, 19);

    const bedroomRaw = serializeSave(bedroomState);
    const kitchenRaw = serializeSave(kitchenState);
    const plazaRaw = serializeSave(plazaState);

    // Boot with legacy save only -> migrates into Slot 1 cleanly.
    const adapter = memoryAdapter({ [LEGACY_SAVE_KEY]: bedroomRaw });
    let clock = 1_700_000_000_000;
    const manager = createSaveSlotManager({ adapter, parse, now: () => (clock += 1000) });
    const booted = await manager.bootLoad();
    expect(booted.migrated).toBe(true);
    expect(booted.activeSlot).toBe(1);
    expect(booted.slots[1]?.area).toBe("bedroom");
    expect(booted.slots[2]).toBeNull();
    expect(booted.slots[3]).toBeNull();

    // Write distinct saves to Slot 2 (kitchen) and Slot 3 (plaza) and verify zero cross-talk.
    await manager.writeSlot(2, kitchenRaw, {
      tick: kitchenState.tick,
      hash: stableHash(kitchenState),
    });
    await manager.writeSlot(3, plazaRaw, {
      tick: plazaState.tick,
      hash: stableHash(plazaState),
    });

    const reloaded = createSaveSlotManager({ adapter, parse, now: () => (clock += 1000) });
    const secondBoot = await reloaded.bootLoad();
    expect(secondBoot.slots[1] && stableHash(secondBoot.slots[1])).toBe(
      stableHash(bedroomState),
    );
    expect(secondBoot.slots[2] && stableHash(secondBoot.slots[2])).toBe(
      stableHash(kitchenState),
    );
    expect(secondBoot.slots[3] && stableHash(secondBoot.slots[3])).toBe(
      stableHash(plazaState),
    );

    // Copy Slot 3 into Slot 2, erase Slot 1, and confirm Slot 2 & 3 stay intact.
    expect(await reloaded.copySlot(3, 2)).toBe(true);
    await reloaded.eraseSlot(1);
    expect(reloaded.getState(1)).toBeNull();
    expect(reloaded.getState(2)?.area).toBe("plaza");
    expect(reloaded.getState(3)?.area).toBe("plaza");
    const slot2After = reloaded.getState(2);
    expect(slot2After).not.toBeNull();
    if (slot2After !== null) {
      expect(stableHash(slot2After)).toBe(stableHash(plazaState));
    }
  });
});
