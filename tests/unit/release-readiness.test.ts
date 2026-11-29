import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  MAX_AREA_OWN_RGBA_MB,
  MAX_PEAK_RESIDENT_RGBA_MB,
  MAX_SINGLE_ASSET_BYTES,
  MAX_TOTAL_ASSETS_BYTES,
  auditAccessibilityContracts,
  auditBattleEnvelopes,
  auditProductionDist,
  auditRuntimeAssets,
  auditStoryAndWorld,
  readImageDimensions,
} from "../../tools/audit-elevation";
import { MAX_APP_CHUNK_BYTES } from "../../tools/check-dist";

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "cloverhollow-e19-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("Elevation Track E19: Full-Game Release Readiness Audit", () => {
  const { world } = loadContent();

  it("keeps all 41 critters, mini-bosses, finale, 30 formations, and Levels 1-15 balanced", () => {
    const report = auditBattleEnvelopes(world);
    expect(report.errors).toEqual([]);
    expect(report.encounters.length).toBeGreaterThanOrEqual(41);
    expect(report.formations.length).toBeGreaterThanOrEqual(30);
    expect(report.levelScaling).toHaveLength(15);

    for (const encounter of report.encounters) {
      expect(encounter.standardWinRate, `${encounter.id} std win`).toBeGreaterThanOrEqual(0.75);
      expect(encounter.gentleWinRate, `${encounter.id} gentle win`).toBeGreaterThanOrEqual(0.9);
      expect(encounter.gentleWinRate, `${encounter.id} gentle >= std`).toBeGreaterThanOrEqual(
        encounter.standardWinRate,
      );
      expect(encounter.standardMaxTurns, `${encounter.id} std max turns`).toBeLessThanOrEqual(14);
      expect(encounter.gentleMaxTurns, `${encounter.id} gentle max turns`).toBeLessThanOrEqual(14);
    }

    const finale = report.encounters.find((entry) => entry.id === "hooded-kid");
    expect(finale?.kind).toBe("finale");
    expect(finale?.gentleWinRate).toBeGreaterThanOrEqual(0.9);

    for (const check of report.gentleReliefChecks) {
      expect(check.gentleWinRate, `${check.id} novice relief`).toBeGreaterThanOrEqual(
        check.standardWinRate,
      );
    }
  }, 90_000);

  it("audits runtime asset weight and per-area decoded GPU RAM within iPhone/iPad budgets", () => {
    const report = auditRuntimeAssets(world);
    expect(report.errors).toEqual([]);
    expect(report.totalBytes).toBeLessThan(MAX_TOTAL_ASSETS_BYTES);
    expect(report.largestAsset.bytes).toBeLessThan(MAX_SINGLE_ASSET_BYTES);
    expect(report.webpCount).toBeGreaterThan(200);
    expect(report.peakArea.areaOwnMb).toBeLessThan(MAX_AREA_OWN_RGBA_MB);
    expect(report.peakArea.totalResidentMb).toBeLessThan(MAX_PEAK_RESIDENT_RGBA_MB);
    expect(report.topAreas.length).toBe(5);
  });

  it("parses PNG and WebP image headers accurately and rejects invalid headers", () => {
    // Minimal PNG header carrying 640x480 IHDR dimensions.
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const pngView = new DataView(png.buffer);
    pngView.setUint32(16, 640, false);
    pngView.setUint32(20, 480, false);
    expect(readImageDimensions(png, "sample.png")).toEqual({ width: 640, height: 480 });

    // Minimal WebP VP8X header carrying 1280x720 canvas dimensions (stored as dim - 1).
    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
    webp.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
    webp.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
    const wMinus1 = 1280 - 1;
    const hMinus1 = 720 - 1;
    webp[24] = wMinus1 & 0xff;
    webp[25] = (wMinus1 >> 8) & 0xff;
    webp[26] = (wMinus1 >> 16) & 0xff;
    webp[27] = hMinus1 & 0xff;
    webp[28] = (hMinus1 >> 8) & 0xff;
    webp[29] = (hMinus1 >> 16) & 0xff;
    expect(readImageDimensions(webp, "sample.webp")).toEqual({ width: 1280, height: 720 });

    expect(readImageDimensions(new Uint8Array([1, 2, 3]), "bad.webp")).toBeNull();
    expect(readImageDimensions(new Uint8Array(24), "bad.png")).toBeNull();
  });

  it("enforces <500 kB non-vendor dist chunks and catches dev-hook leaks", () => {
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
      writeFileSync(join(dir, "assets", "index-clean.js"), "console.log('cloverhollow');");
      writeFileSync(
        join(dir, "assets", "vendor-pixi.js"),
        "x".repeat(MAX_APP_CHUNK_BYTES + 2048),
      );

      const clean = auditProductionDist(dir);
      expect(clean.checked).toBe(true);
      expect(clean.errors).toEqual([]);
      expect(clean.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);

      // Inject an oversized app chunk and a dev-hook leak and confirm both are caught.
      writeFileSync(
        join(dir, "assets", "bloated-app.js"),
        `window.__cloverhollow = {}; ${"a".repeat(MAX_APP_CHUNK_BYTES + 1024)}`,
      );
      const bad = auditProductionDist(dir);
      expect(bad.errors.some((e) => e.includes("exceed 500 kB"))).toBe(true);
      expect(bad.errors.some((e) => e.includes("dev hook leaked"))).toBe(true);
    });

    if (existsSync("dist/assets")) {
      const liveDist = auditProductionDist("dist");
      expect(liveDist.checked).toBe(true);
      expect(liveDist.errors).toEqual([]);
      expect(liveDist.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);
    }
  });

  it("verifies Reduced Motion CSS guards, TextSpeed ordering, and Gentle Timing parity", () => {
    const report = auditAccessibilityContracts(world);
    expect(report.errors).toEqual([]);
    expect(report.cssFilesChecked).toBeGreaterThanOrEqual(30);
    expect(report.checkKindsVerified).toHaveLength(11);
    expect(report.minigamesVerified).toHaveLength(7);
  });

  it(
    "verifies all Ink knots, area connections, QA saves, and §1.2 Milo secrecy invariants",
    () => {
      const report = auditStoryAndWorld(world);
      expect(report.errors).toEqual([]);
      expect(report.playableAreas).toBeGreaterThanOrEqual(54);
      expect(report.dialogueKnotsChecked).toBeGreaterThanOrEqual(400);
      expect(report.qaPacksVerified).toBeGreaterThanOrEqual(24);
    },
    120_000,
  );
});
