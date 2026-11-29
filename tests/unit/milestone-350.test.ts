import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as scoresStingers from "../../src/platform/scores-stingers";
import * as stingers from "../../src/platform/stingers";
import * as overworldRender from "../../src/render/overworld-render";
import * as overworldScenery from "../../src/render/overworld-scenery";
import { createBattlePeekController } from "../../src/shell/lifecycle";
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

describe("Milestone 350: Final 3 Zero-Cycle Splits & Global <= 520-Line src/ Gate (E19CB)", () => {
  it("re-exports scores-stingers identically from stingers with zero cycles & audio-scores routing",
    () => {
      expect(stingers.STINGER_IDS).toBe(scoresStingers.STINGER_IDS);
      expect(stingers.STINGER_ARRANGEMENTS).toBe(scoresStingers.STINGER_ARRANGEMENTS);

      for (const id of scoresStingers.STINGER_IDS) {
        const arrangement = scoresStingers.STINGER_ARRANGEMENTS[id];
        expect(stingers.stingerDuration(id)).toBe(arrangement.durationSec);
        expect(arrangement.notes.length).toBeGreaterThanOrEqual(11);
        expect(stingers.stingerInstrumentLabel(id).length).toBeGreaterThan(0);
      }
      expect(stingers.STINGER_ALBUM).toHaveLength(scoresStingers.STINGER_IDS.length);

      const scoresStingersSrc = readFileSync("src/platform/scores-stingers.ts", "utf8");
      expect(scoresStingersSrc).not.toMatch(/from\s+["']\.\/stingers["']/);
      expect(routeModule("/repo/src/platform/scores-stingers.ts")).toBe("audio-scores");
      expect(routeModule("/repo/src/platform/stingers.ts")).toBe("audio-scores");
    },
  );

  it("re-exports overworld-scenery identically from overworld-render (Pixi-free & zero-cycle)",
    () => {
      expect(overworldRender.INDOOR_AREAS).toBe(overworldScenery.INDOOR_AREAS);
      expect(overworldRender.ADULT_NPCS).toBe(overworldScenery.ADULT_NPCS);
      expect(overworldRender.computeFlyerVisual).toBe(overworldScenery.computeFlyerVisual);
      expect(overworldRender.liftShadowScale).toBe(overworldScenery.liftShadowScale);
      expect(overworldRender.warmFlashTint).toBe(overworldScenery.warmFlashTint);
      expect(overworldRender.areaEntityAtlases).toBe(overworldScenery.areaEntityAtlases);

      expect(overworldScenery.liftShadowScale(-10)).toBeCloseTo(0.8, 6);
      expect(overworldScenery.warmFlashTint(0)).toBe(0xffffff);
      expect(overworldScenery.warmFlashTint(1)).toBe(0xffb4a2);
      expect(
        overworldScenery.computeFlyerVisual(
          { id: "moth", animation: "butterfly_blue", size: 20 },
          { x: 100, y: 200 },
          10,
          false,
        ).shadow?.y,
      ).toBe(218);

      const scenerySrc = readFileSync("src/render/overworld-scenery.ts", "utf8");
      expect(scenerySrc).not.toContain("pixi.js");
      expect(scenerySrc).not.toMatch(/from\s+["']\.\/overworld-render["']/);
      expect(routeModule("/repo/src/render/overworld-scenery.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/overworld-render.ts")).toBe("render-engine");
    },
  );

  it("keeps src/shell/lifecycle.ts zero-cycle and toggles battle peek with audio/haptics", () => {
    const lifecycleSrc = readFileSync("src/shell/lifecycle.ts", "utf8");
    expect(lifecycleSrc).not.toMatch(/from\s+["']\.\.\/main["']/);

    let allowed = true;
    const effects: string[] = [];
    let haptics = 0;
    let invalidations = 0;
    const peek = createBattlePeekController({
      inBattle: () => true,
      canPeek: () => allowed,
      playEffect: (effect) => effects.push(effect),
      lightHaptic: () => {
        haptics += 1;
      },
      invalidate: () => {
        invalidations += 1;
      },
    });

    expect(peek.isOpen()).toBe(false);
    peek.set(true);
    expect(peek.isOpen()).toBe(true);
    expect(effects).toEqual(["card-open"]);
    expect(haptics).toBe(1);
    expect(invalidations).toBe(1);

    peek.set(false);
    expect(peek.isOpen()).toBe(false);
    expect(effects).toEqual(["card-open", "card-close"]);
    expect(haptics).toBe(1);
    expect(invalidations).toBe(2);

    peek.set(true);
    allowed = false;
    peek.sync(false);
    expect(peek.isOpen()).toBe(false);
    peek.set(true);
    expect(peek.isOpen()).toBe(false);
  });

  it("enforces the 100% global <= 520-line src/ architecture gate across all non-types.ts files",
    () => {
      expect(lineCount("src/platform/scores-stingers.ts")).toBeLessThan(295);
      expect(lineCount("src/platform/stingers.ts")).toBeLessThan(270);
      expect(lineCount("src/render/overworld-scenery.ts")).toBeLessThan(200);
      expect(lineCount("src/render/overworld-render.ts")).toBeLessThan(420);
      expect(lineCount("src/shell/lifecycle.ts")).toBeLessThanOrEqual(520);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(520);

      const allSrcTs = listTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThan(400);

      for (const file of allSrcTs) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
      }
    },
  );
});
