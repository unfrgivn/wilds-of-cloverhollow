import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CozyWeatherKind } from "../../src/core/weather";
import {
  companionSkyReactionKind,
  companionWeatherIdleReaction,
  SKY_PLAY_CYCLE_TICKS,
  SKY_PLAY_WINDOW_TICKS,
  type CompanionSkyReactionKind,
} from "../../src/render/companion-weather-idle";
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
  "Milestone 379: Weather-Reactive Companion Sky Play & Credits Postcard Stamp Cycling",
  () => {
    it("evaluates staggered companion sky play across all 4 active weathers & guards", () => {
    expect(SKY_PLAY_CYCLE_TICKS).toBe(144);
    expect(SKY_PLAY_WINDOW_TICKS).toBe(28);

    const expectedKinds: readonly [CozyWeatherKind, CompanionSkyReactionKind, number][] = [
      ["breeze-petals", "petal-swat", 0xffb3d1],
      ["twilight-fireflies", "firefly-chase", 0xffe478],
      ["sunshower", "puddle-tap", 0x8be2f7],
      ["snow-flurry", "snow-catch", 0xd6ecff],
    ];
    const memberStarts: readonly [string, number][] = [
      ["maddie", 0],
      ["sue", 48],
      ["jordan", 96],
      ["pond-pup", 24],
    ];

    for (const [weather, expectedKind, expectedTint] of expectedKinds) {
      for (const [memberId, startTick] of memberStarts) {
        expect(companionSkyReactionKind(memberId, weather)).toBe(expectedKind);

        const active = companionWeatherIdleReaction(memberId, weather, false, startTick + 7, false);
        expect(active).not.toBeNull();
        expect(active?.memberId).toBe(memberId);
        expect(active?.kind).toBe(expectedKind);
        expect(active?.glintTint).toBe(expectedTint);
        expect(active?.glintAlpha ?? 0).toBeGreaterThan(0.5);
        expect(active?.glintOffsetY ?? 0).toBeLessThan(-10);
        expect(active?.pose.offsetY ?? 0).toBeLessThan(-2);

        // First & last ticks inside the 28-tick window stay active; tick 28 is outside.
        expect(companionWeatherIdleReaction(memberId, weather, false, startTick, false))
          .not.toBeNull();
        expect(
          companionWeatherIdleReaction(
            memberId, weather, false, startTick + SKY_PLAY_WINDOW_TICKS - 1, false,
          ),
        ).not.toBeNull();
        expect(
          companionWeatherIdleReaction(
            memberId, weather, false, startTick + SKY_PLAY_WINDOW_TICKS, false,
          ),
        ).toBeNull();

        // Cycle wraps seamlessly after 144 ticks.
        expect(
          companionWeatherIdleReaction(
            memberId, weather, false, startTick + SKY_PLAY_CYCLE_TICKS + 7, false,
          ),
        ).toEqual(active);

        // Moving or Reduced Motion strictly suppresses sky play.
        expect(companionWeatherIdleReaction(memberId, weather, true, startTick + 7, false))
          .toBeNull();
        expect(companionWeatherIdleReaction(memberId, weather, false, startTick + 7, true))
          .toBeNull();
      }
    }

    // Distinct staggered windows: while Maddie plays at tick 7, Sue & Jordan rest calmly.
      expect(
        companionWeatherIdleReaction("maddie", "breeze-petals", false, 7, false),
      ).not.toBeNull();
    expect(companionWeatherIdleReaction("sue", "breeze-petals", false, 7, false)).toBeNull();
    expect(companionWeatherIdleReaction("jordan", "breeze-petals", false, 7, false)).toBeNull();

    // Clear weather, enchanted, and empty member ID are strict 0-ops.
    expect(companionSkyReactionKind("maddie", "clear")).toBeNull();
    expect(companionSkyReactionKind("maddie", "enchanted")).toBeNull();
    expect(companionSkyReactionKind("", "breeze-petals")).toBeNull();
    expect(companionWeatherIdleReaction("maddie", "clear", false, 7, false)).toBeNull();
    expect(companionWeatherIdleReaction("maddie", "enchanted", false, 7, false)).toBeNull();
  });

    it("enforces zero-Pixi/zero-DOM purity, chunk routing, <= 100 cols, casts, & line caps",
      () => {
    const skySrc = readFileSync("src/render/companion-weather-idle.ts", "utf8");
    const skyCode = skySrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(skySrc).not.toContain("pixi.js");
    expect(skyCode).not.toMatch(
      /\b(window|document|HTMLElement|navigator|localStorage|Math\.random|Date)\b/,
    );

    expect(routeModule("/repo/src/render/companion-weather-idle.ts")).toBe("render-engine");
    expect(routeModule("/repo/src/ui/credits.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/platform/postcard-stamps.ts")).toBe("ui-overlays");

    expect(lineCount("src/render/companion-weather-idle.ts")).toBeLessThan(140);
    expect(lineCount("src/render/entity-layer.ts")).toBeLessThan(420);
    expect(lineCount("src/render/view.ts")).toBeLessThan(440);
    expect(lineCount("src/render/view-diagnostics.ts")).toBeLessThan(120);
    expect(lineCount("src/render/micro-delights-render.ts")).toBeLessThan(240);
    expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

    const touched = [
      "src/render/companion-weather-idle.ts",
      "src/render/entity-layer.ts",
      "src/render/view.ts",
      "src/render/view-diagnostics.ts",
      "src/render/micro-delights-render.ts",
      "src/ui/credits.ts",
    ];
    for (const file of touched) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of src.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 485 lines (got ${lines})`).toBeLessThanOrEqual(485);
    }
    for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
    }
    });
  },
);
