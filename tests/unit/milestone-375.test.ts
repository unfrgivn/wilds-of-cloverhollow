import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  attackGradeOdds,
  burstDefenseOdds,
  createState,
  setInkVariables,
  startBattle,
  type Critter,
  type State,
} from "../../src/core";
import { buildJournalView } from "../../src/shell/journal-view-model";
import * as journalBestiary from "../../src/ui/journal-bestiary";
import * as bestiaryDetail from "../../src/ui/journal-bestiary-detail";
import { stripComments } from "../../tools/purity";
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
  "Milestone 373: Strategy Bestiary Matchup Odds, Dream Encore Badges & Headroom Split",
  () => {
    it("matches real attackGradeOdds & burstDefenseOdds across Levels 1..12 and Charm Pins", () => {
      const { world, fixtures } = loadContent();
      const baseFixture = fixtures["new-game"];
      expect(baseFixture).toBeDefined();
      if (baseFixture === undefined) return;
      const base = createState(world, baseFixture);
      const sampleCritter = world.critters["fountain-frog"];
      expect(sampleCritter).toBeDefined();
      if (sampleCritter === undefined) return;

      const levels = [1, 2, 5, 7, 10, 12] as const;
      const combos: readonly { pins: readonly string[]; gentle: boolean; boosted: boolean }[] = [
        { pins: [], gentle: false, boosted: false },
        { pins: ["steady-star"], gentle: false, boosted: true },
        { pins: ["lucky-clover"], gentle: false, boosted: true },
        { pins: ["steady-star", "lucky-clover"], gentle: false, boosted: true },
        { pins: [], gentle: true, boosted: true },
        { pins: ["steady-star", "lucky-clover"], gentle: true, boosted: true },
      ];

      for (const level of levels) {
        const critter: Critter = { ...sampleCritter, level };
        for (const { pins, gentle, boosted } of combos) {
          const state: State = {
            ...base,
            badges: [...pins],
            equippedBadges: [...pins],
          };
          const battle = startBattle(world, state, critter);
          const atk = attackGradeOdds(world, state, battle, gentle);
          const def = burstDefenseOdds(world, state, battle, critter, gentle);
          const preview = bestiaryDetail.previewBestiaryMatchupOdds(level, pins, gentle);

          expect(preview.level, `Lv ${level}`).toBe(level);
          expect(preview.greatPct, `Lv ${level} ${pins.join("+")} g=${gentle} great`).toBe(
            Math.round(atk.great * 100),
          );
          expect(preview.missPct, `Lv ${level} ${pins.join("+")} g=${gentle} miss`).toBe(
            Math.round(atk.miss * 100),
          );
          expect(preview.dodgePct, `Lv ${level} ${pins.join("+")} g=${gentle} dodge`).toBe(
            Math.round(def.great * 100),
          );
          expect(preview.boosted).toBe(boosted);
          expect(preview.gentleTiming).toBe(gentle);
          expect(preview.summary).toBe(
            `Great ${preview.greatPct}% · Miss ${preview.missPct}% · Dodge ${preview.dodgePct}%`,
          );
        }
      }

      // Clamps sub-1 or fractional levels cleanly to Lv 1.
      const clamped = bestiaryDetail.previewBestiaryMatchupOdds(0, [], false);
      expect(clamped.level).toBe(1);
      expect(clamped.summary).toBe("Great 20% · Miss 5% · Dodge 30%");

      // Spot-check Lv 2 Fizzy Frog with both luck pins (Great 36% · Miss 3% · Dodge 45%).
      const frogBoosted = bestiaryDetail.previewBestiaryMatchupOdds(
        2,
        ["steady-star", "lucky-clover"],
        false,
      );
      expect(frogBoosted.summary).toBe("Great 36% · Miss 3% · Dodge 45%");
    });

    it("formats Dream Encore trophy badges cleanly across won, ready, locked, and wild", () => {
      expect(
        bestiaryDetail.formatBestiaryEncoreBadge({ won: true, bestStars: 3 }, true),
      ).toEqual({ text: "★ Encore · 3/3 ★", won: true });
      expect(
        bestiaryDetail.formatBestiaryEncoreBadge({ won: true, bestStars: 1 }, false),
      ).toEqual({ text: "★ Encore · 1/3 ★", won: true });
      expect(
        bestiaryDetail.formatBestiaryEncoreBadge({ won: false, bestStars: 0 }, true),
      ).toEqual({ text: "Encore Rematch Ready", won: false });
      expect(
        bestiaryDetail.formatBestiaryEncoreBadge({ won: false, bestStars: 0 }, false),
      ).toBeNull();
      expect(bestiaryDetail.formatBestiaryEncoreBadge(undefined, true)).toBeNull();
      expect(bestiaryDetail.formatBestiaryEncoreBadge(undefined, false)).toBeNull();
    });

    it("projects equippedBadgeIds & encoreByCritter into JournalBestiaryRenderView", () => {
      const { world, fixtures } = loadContent();
      const plaza = fixtures.plaza;
      expect(plaza).toBeDefined();
      if (plaza === undefined) return;
      const base = createState(world, plaza);
      const ink = setInkVariables(base.ink, { milo_revealed: true });
      const state: State = {
        ...base,
        journalOpen: true,
        ink,
        badges: ["steady-star", "lucky-clover"],
        equippedBadges: ["steady-star", "lucky-clover"],
        encore: {
          bosses: {
            "arcade-keeper": {
              clears: 1,
              bestStars: 3,
              modifiersCleared: ["brisk-breeze", "windup-surge", "pure-heart"],
            },
          },
          trophies: ["pip-star-token"],
        },
      };
      const view = buildJournalView({
        world,
        state,
        notes: [],
        mapCentres: {},
        art: { stickerArt: () => null, prizeArt: () => null, fishArt: () => null },
        muted: false,
        level: 1,
        musicMuted: false,
        musicLevel: 1,
        ambienceMuted: false,
        nowPlaying: "",
        gentleTiming: false,
        keyHints: true,
        textSpeed: "instant",
        reducedMotion: false,
        hasLantern: false,
        hasFlute: false,
        hasLasso: false,
      });
      expect(view.bestiary?.equippedBadgeIds).toEqual(["steady-star", "lucky-clover"]);
      expect(view.bestiary?.encoreUnlocked).toBe(true);
      expect(view.bestiary?.encoreByCritter?.["arcade-keeper"]).toEqual({
        won: true,
        bestStars: 3,
      });
      expect(view.bestiary?.encoreByCritter?.["dream-stag"]).toEqual({
        won: false,
        bestStars: 0,
      });
      expect(view.bestiary?.encoreByCritter?.["fountain-frog"]).toBeUndefined();
    });

    it("enforces zero cycles, chunk routing, preserved contracts, CSS & strict line caps", () => {
      expect(journalBestiary.previewBestiaryMatchupOdds).toBe(
        bestiaryDetail.previewBestiaryMatchupOdds,
      );
      expect(journalBestiary.formatBestiaryEncoreBadge).toBe(
        bestiaryDetail.formatBestiaryEncoreBadge,
      );

      expect(routeModule("/repo/src/ui/journal-bestiary.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-bestiary-detail.ts")).toBe("ui-journal-modals");

      const detailSrc = readFileSync("src/ui/journal-bestiary-detail.ts", "utf8");
      const bestiarySrc = readFileSync("src/ui/journal-bestiary.ts", "utf8");
      const oddsCss = readFileSync("src/ui/journal-bestiary-odds.css", "utf8");

      expect(detailSrc).not.toMatch(/from\s+["']\.\/journal-bestiary["']/);
      expect(stripComments(detailSrc)).not.toMatch(/<text\b/i);
      expect(stripComments(bestiarySrc)).not.toMatch(/<text\b/i);

      // Preserved Milestone 281 & 268 contracts on src/ui/journal-bestiary.ts.
      expect(bestiarySrc).toContain("journal-bestiary-bust");
      expect(bestiarySrc).toContain('key === "b" || key === "B"');

      // CSS hygiene: focus-visible, zero-sticky-hover, reduced-motion, touch-callout, compact.
      expect(oddsCss).toContain(".journal-bestiary-odds:focus-visible");
      expect(oddsCss).toContain("outline: 3px solid #6b9e56;");
      expect(oddsCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(oddsCss).toContain(':root[data-reduced-motion="on"]');
      expect(oddsCss).toContain("-webkit-touch-callout: none;");
      expect(oddsCss).toContain("@media (max-height: 500px)");
      expect(oddsCss).not.toContain(":hover");

      // Strict line caps, <= 100-col lint, zero any / non-const as casts.
      expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(380);
      expect(lineCount("src/ui/journal-bestiary-detail.ts")).toBeLessThan(250);
      expect(lineCount("src/ui/journal-bestiary-odds.css")).toBeLessThan(95);
      expect(lineCount("src/shell/journal-view-model.ts")).toBeLessThanOrEqual(500);

      for (const file of [
        "src/ui/journal-bestiary.ts",
        "src/ui/journal-bestiary-detail.ts",
        "src/shell/journal-view-model.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
          .replace(/\b(?:import|export)\b[^;]*/g, "");
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
