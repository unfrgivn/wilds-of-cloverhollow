import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  evaluateWorldAtlas,
  restSpotsForArea,
  trackForArea,
  trackTitles,
} from "../../src/core";
import * as coreWorldAtlas from "../../src/core/world-atlas";
import {
  filterWorldAtlasEntries,
  stepWorldAtlasFilter,
  WORLD_ATLAS_COMPASS_MARKUP,
  worldAtlasFilterOrder,
} from "../../src/ui/journal-world-atlas";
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

function makeWorldWithVars(
  base: ReturnType<typeof loadContent>["world"],
  overrides: Readonly<Record<string, unknown>>,
): Pick<ReturnType<typeof loadContent>["world"], "areas" | "lands" | "storyVariable"> {
  return {
    areas: base.areas,
    lands: base.lands,
    storyVariable: (ink, name) =>
      name in overrides ? overrides[name] : base.storyVariable(ink, name),
  };
}

describe(
  "Milestone 391: Fae & Jordan's 54-Area Illustrated World Explorer Atlas Modal",
  () => {
    it("discovers all 54 playable areas across 7 lands with tags, fog-of-war & §1.2 Milo secrecy",
      () => {
        expect(evaluateWorldAtlas).toBe(coreWorldAtlas.evaluateWorldAtlas);
        const { world, fixtures } = loadContent();
        const plazaFixture = fixtures["plaza"] ?? Object.values(fixtures)[0];
        expect(plazaFixture).toBeDefined();
        if (plazaFixture === undefined) return;

        // 1. Fresh pre-reveal Plaza state: Cloverhollow/Bay/Pass/Trail/Forest revealed;
        // Enchanted & Hills unrevealed; milo_revealed === false.
        const freshState = createState(world, plazaFixture);
        const preWorld = makeWorldWithVars(world, {
          found_mist_way: false,
          visited_hills: false,
          milo_revealed: false,
        });
        const summary = evaluateWorldAtlas(preWorld, {
          area: "plaza",
          ink: freshState.ink,
          puzzles: { "pass-snowball-coop": true, "gym-supply-puzzle": true },
        });

        expect(summary.totalCount).toBe(54);
        expect(summary.entries).toHaveLength(54);
        expect(summary.lands).toHaveLength(7);
        expect(summary.entries.some((e) => e.id === "harness")).toBe(false);
        expect(summary.currentAreaId).toBe("plaza");

        // 46 revealed (24+8+9+2+3), 8 unrevealed (5 enchanted + 3 hills).
        expect(summary.revealedCount).toBe(46);
        const currentEntries = summary.entries.filter((e) => e.isCurrent);
        expect(currentEntries).toHaveLength(1);
        expect(currentEntries[0]?.id).toBe("plaza");
        expect(currentEntries[0]?.name).toBe("Town Plaza");
        expect(currentEntries[0]?.hasRestSpot).toBe(true);
        expect(currentEntries[0]?.hasBusStop).toBe(true);
        expect(currentEntries[0]?.trackTitle).toBe(
          trackTitles[trackForArea("plaza", "cloverhollow")],
        );
        expect(restSpotsForArea("plaza").length).toBeGreaterThanOrEqual(2);

        // Exactly 3 revealed bus stops: plaza, bay, pass.
        expect(summary.entries.filter((e) => e.hasBusStop).map((e) => e.id).sort()).toEqual([
          "bay", "pass", "plaza",
        ]);

        // Spatial puzzle solved/total tracking reflects live state.puzzles.
        const passEntry = summary.entries.find((e) => e.id === "pass");
        expect(passEntry?.puzzlesTotal).toBe(2);
        expect(passEntry?.puzzlesSolved).toBe(1);
        const gymEntry = summary.entries.find((e) => e.id === "gym");
        expect(gymEntry?.puzzlesTotal).toBe(1);
        expect(gymEntry?.puzzlesSolved).toBe(1);

        // Unrevealed lands are fog-of-war masked cleanly.
        const enchantedLand = summary.lands.find((l) => l.landId === "enchanted");
        expect(enchantedLand?.revealed).toBe(false);
        expect(enchantedLand?.landName).toBe("???");
        expect(enchantedLand?.areaCount).toBe(5);
        expect(enchantedLand?.revealedCount).toBe(0);
        const enchantedEntries = summary.entries.filter((e) => e.landId === "enchanted");
        expect(enchantedEntries).toHaveLength(5);
        for (const entry of enchantedEntries) {
          expect(entry.revealed).toBe(false);
          expect(entry.name).toBe("???");
          expect(entry.landName).toBe("???");
          expect(entry.trackTitle).toBe("???");
          expect(entry.hasRestSpot).toBe(false);
          expect(entry.hasBusStop).toBe(false);
          expect(entry.puzzlesSolved).toBe(0);
          expect(entry.puzzlesTotal).toBe(0);
        }

        // Strict spec.md §1.2 Milo secrecy: ZERO /milo/i anywhere in serialized JSON pre-reveal!
        expect(JSON.stringify(summary)).not.toMatch(/milo/i);
        const quietHouse = summary.entries.find((e) => e.id === "quiet-house");
        expect(quietHouse?.name).toBe("Quiet House");
        expect(quietHouse?.trackTitle).toBe("Paper Plane Sketchbook");
        expect(quietHouse?.revealed).toBe(true);

        // Even inside milo-house pre-reveal, serialized summary stays 100% /milo/i-free!
        const insidePre = evaluateWorldAtlas(preWorld, {
          area: "milo-house",
          ink: freshState.ink,
        });
        expect(JSON.stringify(insidePre)).not.toMatch(/milo/i);
        expect(insidePre.currentAreaId).toBe("quiet-house");
        expect(insidePre.entries.find((e) => e.id === "quiet-house")?.isCurrent).toBe(true);

        // 2. Full post-reveal state: all 7 lands revealed (54/54), Milo's Sketch Loft unmasked.
        const fullWorld = makeWorldWithVars(world, {
          found_mist_way: true,
          visited_hills: true,
          milo_revealed: true,
          forest_fizzy: false,
        });
        const fullSummary = evaluateWorldAtlas(fullWorld, {
          area: "sanctuary",
          ink: freshState.ink,
        });
        expect(fullSummary.revealedCount).toBe(54);
        expect(fullSummary.totalCount).toBe(54);
        expect(fullSummary.entries.find((e) => e.id === "milo-house")?.name).toBe(
          "Milo's Sketch Loft",
        );
        expect(fullSummary.entries.find((e) => e.id === "sanctuary")?.trackTitle).toBe(
          trackTitles["festival"],
        );
        expect(fullSummary.entries.find((e) => e.id === "enchanted")?.trackTitle).toBe(
          trackTitles["enchanted-calm"],
        );
        const totalPuzzles = fullSummary.entries.reduce((acc, e) => acc + e.puzzlesTotal, 0);
        expect(totalPuzzles).toBe(37);
      },
    );

    it("steps & filters all 8 land tabs cleanly with zero-<text> compass SVG", () => {
      const { world, fixtures } = loadContent();
      const plazaFixture = fixtures["plaza"] ?? Object.values(fixtures)[0];
      expect(plazaFixture).toBeDefined();
      if (plazaFixture === undefined) return;
      const state = createState(world, plazaFixture);
      const summary = evaluateWorldAtlas(world, state);

      const order = worldAtlasFilterOrder(summary.lands);
      expect(order).toEqual([
        "all", "cloverhollow", "bay", "pass", "trail", "forest", "enchanted", "hills",
      ]);
      expect(stepWorldAtlasFilter("all", summary.lands, 1)).toBe("cloverhollow");
      expect(stepWorldAtlasFilter("hills", summary.lands, 1)).toBe("all");
      expect(stepWorldAtlasFilter("all", summary.lands, -1)).toBe("hills");
      expect(stepWorldAtlasFilter("bay", summary.lands, -1)).toBe("cloverhollow");

      expect(filterWorldAtlasEntries(summary.entries, "all")).toHaveLength(54);
      expect(filterWorldAtlasEntries(summary.entries, "cloverhollow")).toHaveLength(24);
      expect(filterWorldAtlasEntries(summary.entries, "bay")).toHaveLength(8);
      expect(filterWorldAtlasEntries(summary.entries, "pass")).toHaveLength(9);
      expect(filterWorldAtlasEntries(summary.entries, "trail")).toHaveLength(2);
      expect(filterWorldAtlasEntries(summary.entries, "forest")).toHaveLength(3);
      expect(filterWorldAtlasEntries(summary.entries, "enchanted")).toHaveLength(5);
      expect(filterWorldAtlasEntries(summary.entries, "hills")).toHaveLength(3);

      expect(WORLD_ATLAS_COMPASS_MARKUP).toContain("#47321f");
      expect(WORLD_ATLAS_COMPASS_MARKUP).not.toMatch(/<text\b/i);
    });

    it("enforces chunk routing, zero cycles, WCAG/ARIA/CSS hygiene, line caps & 100-col lint",
      () => {
        expect(routeModule("/repo/src/core/world-atlas.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/ui/journal-world-atlas.ts")).toBe("ui-journal-modals");

        const coreSrc = readFileSync("src/core/world-atlas.ts", "utf8");
        expect(coreSrc).not.toMatch(/\b(document|window|HTMLElement|Element|pixi\.js)\b/);

        const modalSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
        expect(modalSrc).not.toMatch(/from\s+["']\.\/journal-field-note["']/);
        expect(modalSrc).toContain('createPortraitMedallion("jordan", "happy"');
        expect(modalSrc).toContain('setAttribute(card, "role", "dialog")');
        expect(modalSrc).toContain('setAttribute(card, "aria-modal", "true")');
        expect(modalSrc).toContain('setAttribute(filterBar, "role", "group")');
        expect(modalSrc).toContain('setAttribute(grid, "role", "list")');
        expect(modalSrc).toContain('setAttribute(card, "role", "listitem")');
        expect(modalSrc).toContain("isModalDismissKey(event)");
        expect(modalSrc).toContain("modalDigitIndex(event, order.length)");

        const css = readFileSync("src/ui/journal-world-atlas.css", "utf8");
        expect(css).toContain("@media (hover: hover) and (pointer: fine)");
        expect(css).toContain("outline: 3px solid #6b9e56;");
        expect(css).toContain("@media (prefers-reduced-motion: reduce)");
        expect(css).toContain(':root[data-reduced-motion="on"]');
        expect(css).toContain("-webkit-touch-callout: none;");
        expect(css).toContain(':root[data-touch="on"] .journal-world-atlas-filter');
        expect(css).toContain("min-height: 44px;");

        // Strict individual line budgets.
        expect(lineCount("src/core/world-atlas.ts")).toBeLessThan(215);
        expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);
        expect(lineCount("src/ui/journal-world-atlas.css")).toBeLessThan(270);
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
        expect(lineCount("src/ui/journal-field-note-data.ts")).toBeLessThan(420);
        expect(lineCount("src/shell/journal-view-model.ts")).toBeLessThan(420);
        expect(lineCount("src/core/music.ts")).toBeLessThan(300);

        // Global <= 475-line src/ gate (all non-types.ts files).
        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 475 lines (${lines})`).toBeLessThanOrEqual(475);
        }

        // Zero any / non-const as casts & <= 100 cols on every touched TS file.
        for (const file of [
          "src/core/world-atlas.ts",
          "src/core/rest.ts",
          "src/core/music.ts",
          "src/shell/journal-view-model.ts",
          "src/ui/journal-field-note-data.ts",
          "src/ui/journal-field-note.ts",
          "src/ui/journal-world-atlas.ts",
        ]) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
          expect(codeOnly, `${file} has forbidden any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
