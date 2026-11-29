import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, evaluateWorldAtlas, setInkVariables } from "../../src/core";
import { createAreaBannerTracker } from "../../src/shell/feedback";
import { areaBannerInfo } from "../../src/ui/area-banner";
import {
  AREA_BANNER_BIOME_ACCENTS,
  areaBannerTheme,
  areaBannerThemeKey,
} from "../../src/ui/area-banner-theme";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();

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

describe("Milestone 431: Biome-Themed Area Arrival Banners & Landmark Micro-Chips", () => {
  it("resolves all 6 biome palettes and live Rest/Bus/Puzzle micro-chips accurately", () => {
    expect(areaBannerTheme(world, {}, "harness")).toBeNull();
    expect(areaBannerTheme(world, {}, "does-not-exist")).toBeNull();

    // All 6 canonical WeatherBiome palettes across representative areas.
    expect(areaBannerTheme(world, {}, "plaza")).toEqual({
      biome: "town",
      accent: AREA_BANNER_BIOME_ACCENTS.town,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "bus", label: "🚌 Bus" },
      ],
    });
    expect(areaBannerTheme(world, {}, "bay")).toEqual({
      biome: "coast",
      accent: AREA_BANNER_BIOME_ACCENTS.coast,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "bus", label: "🚌 Bus" },
        { kind: "puzzles", label: "🧩 0/1", done: false },
      ],
    });
    expect(areaBannerTheme(world, { puzzles: { "bay-solar-cache": true } }, "bay")).toEqual({
      biome: "coast",
      accent: AREA_BANNER_BIOME_ACCENTS.coast,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "bus", label: "🚌 Bus" },
        { kind: "puzzles", label: "✓ 1/1 Puzzles", done: true },
      ],
    });
    expect(areaBannerTheme(world, {}, "pass")).toEqual({
      biome: "alpine",
      accent: AREA_BANNER_BIOME_ACCENTS.alpine,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "bus", label: "🚌 Bus" },
        { kind: "puzzles", label: "🧩 0/2", done: false },
      ],
    });
    expect(areaBannerTheme(world, {}, "woods")).toEqual({
      biome: "woods",
      accent: AREA_BANNER_BIOME_ACCENTS.woods,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "puzzles", label: "🧩 0/2", done: false },
      ],
    });
    expect(areaBannerTheme(world, {}, "mist")).toEqual({
      biome: "enchanted",
      accent: AREA_BANNER_BIOME_ACCENTS.enchanted,
      tags: [
        { kind: "rest", label: "☕ Rest" },
        { kind: "puzzles", label: "🧩 0/4", done: false },
      ],
    });
    expect(areaBannerTheme(world, {}, "kitchen")).toEqual({
      biome: "indoor",
      accent: AREA_BANNER_BIOME_ACCENTS.indoor,
      tags: [{ kind: "rest", label: "☕ Rest" }],
    });

    // areaBannerInfo return shape stays 100% unchanged ({ title, region }).
    expect(areaBannerInfo(world, "bay")).toEqual({ title: "Bubblegum Bay", region: null });
    expect(areaBannerInfo(world, "mist")).toEqual({
      title: "Misty Path",
      region: "The Enchanted Forest",
    });
    expect(Object.keys(areaBannerInfo(world, "plaza") ?? {}).sort()).toEqual(["region", "title"]);
  });

  it(
    "matches World Atlas landmarks 1-to-1 across all 54 playable areas & threads via tracker",
    () => {
    const festivalFixture = fixtures.festival;
    const trailFixture = fixtures.trail;
    const bayFixture = fixtures.bay;
    if (!festivalFixture || !trailFixture || !bayFixture) {
      throw new Error("Missing festival, trail, or bay fixture");
    }
    const base = createState(world, festivalFixture);
    const revealedState = {
      ...base,
      ink: setInkVariables(base.ink, {
        found_mist_way: true,
        visited_hills: true,
        milo_revealed: true,
      }),
    };
    const atlas = evaluateWorldAtlas(world, revealedState);
    expect(atlas.entries.length).toBe(54);
    expect(atlas.revealedCount).toBe(54);

    for (const entry of atlas.entries) {
      const theme = areaBannerTheme(world, revealedState, entry.id);
      expect(theme, `theme for ${entry.id}`).not.toBeNull();
      if (theme === null) continue;
      expect(theme.biome).toBe(entry.biome);
      expect(theme.accent).toBe(AREA_BANNER_BIOME_ACCENTS[entry.biome]);
      expect(theme.tags.length).toBeLessThanOrEqual(3);
      expect(theme.tags.some((tag) => tag.kind === "rest")).toBe(entry.hasRestSpot);
      expect(theme.tags.some((tag) => tag.kind === "bus")).toBe(entry.hasBusStop);
      expect(theme.tags.some((tag) => tag.kind === "puzzles")).toBe(entry.puzzlesTotal > 0);
    }

    // Tracker attaches biome & tags on arrival and omits when hidden.
    const prev = createState(world, trailFixture);
    const arrived = { ...createState(world, bayFixture), tick: prev.tick + 24 };
    const tracker = createAreaBannerTracker(150);
    tracker.update(world, prev, arrived);
    const view = tracker.view(world, arrived, true, false);
    expect(view.visible).toBe(true);
    expect(view.title).toBe("Bubblegum Bay");
    expect(view.region).toBeNull();
    expect(view.biome).toBe("coast");
    expect(view.tags).toEqual([
      { kind: "rest", label: "☕ Rest" },
      { kind: "bus", label: "🚌 Bus" },
      { kind: "puzzles", label: "🧩 0/1", done: false },
    ]);

    const hidden = tracker.view(world, arrived, false, false);
    expect(hidden.visible).toBe(false);
    expect(hidden.biome).toBeUndefined();
    expect(hidden.tags).toBeUndefined();

    expect(areaBannerThemeKey("coast", view.tags)).not.toBe(areaBannerThemeKey("enchanted", []));
  });

  it(
    "enforces zero-DOM theme module, zero cycles, ARIA 1.2, CSS hygiene & <= 430-line gate",
    () => {
    const themeSrc = readFileSync("src/ui/area-banner-theme.ts", "utf8");
    expect(themeSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
    expect(themeSrc).not.toMatch(/from\s+["']\.\/area-banner["']/);
    expect(themeSrc).toContain('import "./area-banner-theme.css";');
    expect(routeModule("/repo/src/ui/area-banner-theme.ts")).toBe("ui-overlays");

    const bannerSrc = readFileSync("src/ui/area-banner.ts", "utf8");
    expect(bannerSrc).toContain('banner.setAttribute("aria-live", "polite");');
    expect(bannerSrc).toContain('banner.setAttribute("aria-atomic", "true");');
    expect(bannerSrc).toContain('setAttribute(tagsRow, "role", "list");');
    expect(bannerSrc).toContain('setAttribute(tagsRow, "aria-label", "Area features");');
    expect(bannerSrc).toContain('setAttribute(chip, "role", "listitem");');
    expect(bannerSrc).toContain('setAttribute(banner, "data-biome", view.biome)');

    const css = readFileSync("src/ui/area-banner-theme.css", "utf8");
    expect(css).toContain(".area-banner-tags[hidden]");
    expect(css).toContain("background-color: var(--sticker-paper);");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("outline: 3px solid #6b9e56;");
    expect(css).toContain("outline-offset: 2px;");
    expect(css).not.toMatch(/:hover\b/);
    expect(css).toContain("@media (max-height: 500px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"] .area-banner[data-biome]');
    expect(css).toContain("-webkit-touch-callout: none;");
    for (const biome of ["town", "coast", "alpine", "woods", "enchanted", "indoor"]) {
      expect(css).toContain(`.area-banner[data-biome="${biome}"]`);
    }

    // Strict per-file budgets & 100% global <= 430-line src/ gate.
    expect(lineCount("src/ui/area-banner-theme.ts")).toBeLessThan(115);
    expect(lineCount("src/ui/area-banner-theme.css")).toBeLessThan(105);
    expect(lineCount("src/ui/area-banner.ts")).toBeLessThanOrEqual(430);
    expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThanOrEqual(430);

    const touchedTs = [
      "src/ui/area-banner-theme.ts",
      "src/ui/area-banner.ts",
      "src/shell/overworld-feedback.ts",
    ];
    for (const file of touchedTs) {
      const raw = readFileSync(file, "utf8");
      const codeOnly = raw
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
        .replace(/\b(?:import|export)\b[^;]*/g, "");
      expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of raw.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
    for (const file of allNonTypes) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 430 lines (got ${lines})`).toBeLessThanOrEqual(430);
    }
  });
});
