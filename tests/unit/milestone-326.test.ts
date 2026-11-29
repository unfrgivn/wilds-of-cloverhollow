import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as garden from "../../src/core/garden";
import * as gardenCatalog from "../../src/core/garden-catalog";
import * as nav from "../../src/core/nav";
import * as navGeom from "../../src/core/nav-geom";
import type { JournalWeatherAlmanac } from "../../src/ui/journal-weather";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe(
  "Milestone 326: Valley Sky Almanac [/]/Digit/LB-RB Cycling + nav-geom & garden-catalog Splits",
  () => {
    it("wires stepTab, [/], and Digit1-6 into journal-weather.ts within the <260-line cap", () => {
      const weatherSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
      const navKeysSrc = readFileSync("src/ui/journal-nav-keys.ts", "utf8");
      const verifyAlmanac = (almanac: JournalWeatherAlmanac): boolean => almanac.stepTab(1);
      expect(typeof verifyAlmanac).toBe("function");

      expect(weatherSrc).toContain("stepTab: (delta: -1 | 1) => boolean;");
      expect(weatherSrc).toContain('key === "[" || code === "BracketLeft"');
      expect(weatherSrc).toContain('key === "]" || code === "BracketRight"');
      expect(weatherSrc).toContain("modalDigitIndex(event, COZY_WEATHER_MODES.length)");
      expect(navKeysSrc).toContain('code.startsWith("Digit")');
      expect(weatherSrc).toContain("selectMode(target)");
      expect(weatherSrc).toContain("stepTab, handleKeydown");

      // Strict raw newline-split gate matching milestone-324.test.ts:120.
      expect(weatherSrc.split("\n").length).toBeLessThan(260);
    });

    it("extracts pure zero-cycle nav-geom.ts with === re-exports and strict line caps", () => {
      const geomSrc = readFileSync("src/core/nav-geom.ts", "utf8");
      expect(geomSrc).not.toMatch(/from\s+["']\.\/nav["']/);
      expect(routeModule("/repo/src/core/nav-geom.ts")).toBe("core-engine");

      expect(nav.NAV_CELL_SIZE).toBe(navGeom.NAV_CELL_SIZE);
      expect(nav.clearanceAt).toBe(navGeom.clearanceAt);
      expect(nav.gradientAt).toBe(navGeom.gradientAt);
      expect(nav.nearestWalkablePoint).toBe(navGeom.nearestWalkablePoint);
      expect(nav.segmentWalkable).toBe(navGeom.segmentWalkable);
      expect(core.NAV_CELL_SIZE).toBe(navGeom.NAV_CELL_SIZE);
      expect(core.clearanceAt).toBe(navGeom.clearanceAt);
      expect(core.gradientAt).toBe(navGeom.gradientAt);
      expect(core.nearestWalkablePoint).toBe(navGeom.nearestWalkablePoint);
      expect(core.segmentWalkable).toBe(navGeom.segmentWalkable);

      expect(lineCount("src/core/nav.ts")).toBeLessThan(420);
      expect(lineCount("src/core/nav-geom.ts")).toBeLessThan(260);
    });

    it("extracts pure zero-cycle garden-catalog.ts with === re-exports and <=620 core gate", () => {
      const catalogSrc = readFileSync("src/core/garden-catalog.ts", "utf8");
      expect(catalogSrc).not.toMatch(/from\s+["']\.\/garden["']/);
      expect(routeModule("/repo/src/core/garden-catalog.ts")).toBe("core-engine");

      expect(garden.GARDEN_BED_COUNT).toBe(gardenCatalog.GARDEN_BED_COUNT);
      expect(garden.SEED_IDS).toBe(gardenCatalog.SEED_IDS);
      expect(garden.BLOOM_IDS).toBe(gardenCatalog.BLOOM_IDS);
      expect(garden.CHAPTER_MILESTONE_VARS).toBe(gardenCatalog.CHAPTER_MILESTONE_VARS);
      expect(garden.isSeedId).toBe(gardenCatalog.isSeedId);
      expect(garden.isBloomId).toBe(gardenCatalog.isBloomId);
      expect(garden.emptyGardenBed).toBe(gardenCatalog.emptyGardenBed);
      expect(garden.emptyGardenBeds).toBe(gardenCatalog.emptyGardenBeds);
      expect(garden.seedSpecFor).toBe(gardenCatalog.seedSpecFor);
      expect(garden.gardenBeds).toBe(gardenCatalog.gardenBeds);
      expect(garden.bedStage).toBe(gardenCatalog.bedStage);
      expect(garden.bedSpriteFrame).toBe(gardenCatalog.bedSpriteFrame);
      expect(garden.seedCount).toBe(gardenCatalog.seedCount);
      expect(garden.bloomCount).toBe(gardenCatalog.bloomCount);
      expect(garden.bloomingBedCount).toBe(gardenCatalog.bloomingBedCount);
      expect(garden.totalCalmsCount).toBe(gardenCatalog.totalCalmsCount);
      expect(garden.totalCaughtFish).toBe(gardenCatalog.totalCaughtFish);
      expect(garden.availableStarScraps).toBe(gardenCatalog.availableStarScraps);
      expect(garden.storyChapterCount).toBe(gardenCatalog.storyChapterCount);

      expect(core.GARDEN_BED_COUNT).toBe(gardenCatalog.GARDEN_BED_COUNT);
      expect(core.SEED_IDS).toBe(gardenCatalog.SEED_IDS);
      expect(core.BLOOM_IDS).toBe(gardenCatalog.BLOOM_IDS);
      expect(core.availableStarScraps).toBe(gardenCatalog.availableStarScraps);
      expect(core.storyChapterCount).toBe(gardenCatalog.storyChapterCount);

      expect(lineCount("src/core/garden.ts")).toBeLessThan(460);
      expect(lineCount("src/core/garden-catalog.ts")).toBeLessThan(240);

      // Permanent src/core <= 620-line gate across every non-types.ts file.
      const coreFiles = listTsFiles("src/core");
      expect(coreFiles.length).toBeGreaterThan(50);
      for (const file of coreFiles) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(
          lines,
          `${file} must stay <= 620 lines (got ${lines})`,
        ).toBeLessThanOrEqual(620);
      }

      for (const file of [
        "src/ui/journal-weather.ts",
        "src/core/nav.ts",
        "src/core/nav-geom.ts",
        "src/core/garden.ts",
        "src/core/garden-catalog.ts",
      ]) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (const [idx, line] of lines.entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
