import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  journalStarGems,
  setInkVariables,
  STAR_GEM_VARIABLES,
  type State,
} from "../../src/core";
import { evaluateMinigameLedger } from "../../src/platform/minigame-ledger";
import * as journalArcade from "../../src/ui/journal-arcade";
import * as journalArcadeHelpers from "../../src/ui/journal-arcade-helpers";
import {
  emptyGemFilterMessage,
  filterStarGems,
  GEM_LEDGER_FILTERS,
  stepGemLedgerFilter,
} from "../../src/ui/journal-gems-ledger";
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
  "Milestone 382: Star Gem Geode Strip & Filter Pills + Valley Games 21-Star Bar & Filter Pills",
  () => {
    const { world, fixtures } = loadContent();
    const baseState = createState(world, fixtures["new-game"]!);
    const withVars = (state: State, vars: Record<string, boolean>): State => ({
      ...state,
      ink: setInkVariables(state.ink, vars),
    });

    it("steps & filters Star Gems across 0/7, 3/7, and 7/7 states with cozy empty messages", () => {
      expect(GEM_LEDGER_FILTERS).toEqual(["all", "found", "hidden"]);
      expect(stepGemLedgerFilter("all", 1)).toBe("found");
      expect(stepGemLedgerFilter("found", 1)).toBe("hidden");
      expect(stepGemLedgerFilter("hidden", 1)).toBe("all");
      expect(stepGemLedgerFilter("all", -1)).toBe("hidden");
      expect(stepGemLedgerFilter("hidden", -1)).toBe("found");
      expect(stepGemLedgerFilter("found", -1)).toBe("all");

      // 0/7 Star Gems
      const none = journalStarGems(world, baseState);
      expect(filterStarGems(none, "all")).toHaveLength(7);
      expect(filterStarGems(none, "found")).toHaveLength(0);
      expect(filterStarGems(none, "hidden")).toHaveLength(7);

      // 3/7 Star Gems
      const three = journalStarGems(
        world,
        withVars(baseState, { gem_park: true, gem_bay: true, gem_pass: true }),
      );
      expect(filterStarGems(three, "all")).toHaveLength(7);
      expect(filterStarGems(three, "found").map((g) => g.id)).toEqual([
        "gem_park",
        "gem_bay",
        "gem_pass",
      ]);
      expect(filterStarGems(three, "hidden")).toHaveLength(4);
      expect(filterStarGems(three, "hidden").every((g) => !g.found)).toBe(true);

      // 7/7 Star Gems
      const allSeven = journalStarGems(
        world,
        withVars(baseState, Object.fromEntries(STAR_GEM_VARIABLES.map((id) => [id, true]))),
      );
      expect(filterStarGems(allSeven, "all")).toHaveLength(7);
      expect(filterStarGems(allSeven, "found")).toHaveLength(7);
      expect(filterStarGems(allSeven, "hidden")).toHaveLength(0);

      expect(emptyGemFilterMessage("found")).toContain("No Star Gems found yet");
      expect(emptyGemFilterMessage("hidden")).toContain("All 7 Valley Star Gems found");
      expect(emptyGemFilterMessage("all").length).toBeGreaterThan(10);
    });

    it("steps & filters Valley Games across 0, 3, and 7 Champion games with cozy empty copy",
      () => {
      expect(journalArcade.ARCADE_LEDGER_FILTERS).toBe(
        journalArcadeHelpers.ARCADE_LEDGER_FILTERS,
      );
      expect(journalArcade.stepArcadeLedgerFilter).toBe(
        journalArcadeHelpers.stepArcadeLedgerFilter,
      );
      expect(journalArcade.filterValleyGames).toBe(journalArcadeHelpers.filterValleyGames);
      expect(journalArcade.emptyArcadeFilterMessage).toBe(
        journalArcadeHelpers.emptyArcadeFilterMessage,
      );
      expect(journalArcade.HEADER_ARCADE_MARKUP).toBe(journalArcadeHelpers.HEADER_ARCADE_MARKUP);

      expect(journalArcade.ARCADE_LEDGER_FILTERS).toEqual(["all", "champion", "progress"]);
      expect(journalArcade.stepArcadeLedgerFilter("all", 1)).toBe("champion");
      expect(journalArcade.stepArcadeLedgerFilter("champion", 1)).toBe("progress");
      expect(journalArcade.stepArcadeLedgerFilter("progress", 1)).toBe("all");
      expect(journalArcade.stepArcadeLedgerFilter("all", -1)).toBe("progress");
      expect(journalArcade.stepArcadeLedgerFilter("progress", -1)).toBe("champion");
      expect(journalArcade.stepArcadeLedgerFilter("champion", -1)).toBe("all");

      // 0 Champions
      const empty = evaluateMinigameLedger({});
      expect(journalArcade.filterValleyGames(empty.games, "all")).toHaveLength(7);
      expect(journalArcade.filterValleyGames(empty.games, "champion")).toHaveLength(0);
      expect(journalArcade.filterValleyGames(empty.games, "progress")).toHaveLength(7);

      // 3 Champions + 4 To Master (16/21 stars)
      const mixed = evaluateMinigameLedger({
        records: { skee: 260, mole: 14, comet: 7, cook: 5, fish: 3, taco: 520 },
        prizesOwned: 8,
        prizesTotal: 13,
      });
      expect(mixed.starsEarned).toBe(16);
      expect(journalArcade.filterValleyGames(mixed.games, "all")).toHaveLength(7);
      expect(journalArcade.filterValleyGames(mixed.games, "champion").map((g) => g.id)).toEqual([
        "skee",
        "cook",
        "taco",
      ]);
      expect(journalArcade.filterValleyGames(mixed.games, "progress").map((g) => g.id)).toEqual([
        "claw",
        "mole",
        "comet",
        "fish",
      ]);

      // 7 Champions (21/21 stars)
      const champ = evaluateMinigameLedger({
        records: { skee: 300, mole: 22, comet: 28, cook: 6, fish: 7, taco: 600 },
        prizesOwned: 13,
        prizesTotal: 13,
      });
      expect(champ.starsEarned).toBe(21);
      expect(journalArcade.filterValleyGames(champ.games, "all")).toHaveLength(7);
      expect(journalArcade.filterValleyGames(champ.games, "champion")).toHaveLength(7);
      expect(journalArcade.filterValleyGames(champ.games, "progress")).toHaveLength(0);

      expect(journalArcade.emptyArcadeFilterMessage("champion")).toContain(
        "No 3-star Champion trophies yet",
      );
      expect(journalArcade.emptyArcadeFilterMessage("progress")).toContain(
        "All 7 Valley Games mastered",
      );
      expect(journalArcade.emptyArcadeFilterMessage("all").length).toBeGreaterThan(10);
    });

    it("enforces ARIA 1.2, zero <text>, zero-sticky-hover, chunk routing, casts & line gates",
      () => {
      expect(routeModule("/repo/src/ui/journal-gems-ledger.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-arcade.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-arcade-helpers.ts")).toBe("ui-journal-modals");

      const helpersSrc = readFileSync("src/ui/journal-arcade-helpers.ts", "utf8");
      expect(helpersSrc).not.toMatch(/from\s+["']\.\/journal-arcade["']/);

      const gemsSrc = readFileSync("src/ui/journal-gems-ledger.ts", "utf8");
      expect(gemsSrc).toContain('import "./journal-gems-filters.css";');
      expect(gemsSrc).toContain('setAttribute(count, "aria-live", "polite");');
      expect(gemsSrc).toContain('setAttribute(count, "aria-atomic", "true");');
      expect(gemsSrc).toContain('setAttribute(filterGroup, "role", "group");');
      expect(gemsSrc).toContain('setAttribute(geode, "role", "progressbar");');
      expect(gemsSrc).toContain("stepTab,");

      const arcadeSrc = readFileSync("src/ui/journal-arcade.ts", "utf8");
      expect(arcadeSrc).toContain('setAttribute(filterGroup, "role", "group");');
      expect(arcadeSrc).toContain('setAttribute(meter, "role", "progressbar");');
      expect(arcadeSrc).toContain("stepTab,");

      for (const cssFile of ["src/ui/journal-gems-filters.css", "src/ui/journal-arcade.css"]) {
        const css = readFileSync(cssFile, "utf8");
        expect(css.toLowerCase()).not.toContain("<text");
        expect(css).toContain("@media (hover: hover) and (pointer: fine)");
        expect(css).toContain(":focus-visible");
        expect(css).toContain("#6b9e56");
        expect(css).toContain("@media (prefers-reduced-motion: reduce)");
        expect(css).toContain(':root[data-reduced-motion="on"]');
        expect(css).toContain("-webkit-touch-callout: none");
        const maxHIdx = css.lastIndexOf("@media (max-height: 500px)");
        const touchIdx = css.lastIndexOf(':root[data-touch="on"]');
        expect(maxHIdx, `${cssFile} must have @media (max-height: 500px)`).toBeGreaterThan(-1);
        expect(touchIdx, `${cssFile} touch override must come after max-height`).toBeGreaterThan(
          maxHIdx,
        );
      }

      expect(lineCount("src/ui/journal-gems-ledger.ts")).toBeLessThan(310);
      expect(lineCount("src/ui/journal-gems-filters.css")).toBeLessThan(140);
      expect(lineCount("src/ui/journal-arcade.ts")).toBeLessThan(300);
      expect(lineCount("src/ui/journal-arcade-helpers.ts")).toBeLessThan(100);
      expect(lineCount("src/ui/journal-arcade.css")).toBeLessThan(340);

      for (const file of [
        "src/ui/journal-gems-ledger.ts",
        "src/ui/journal-arcade.ts",
        "src/ui/journal-arcade-helpers.ts",
      ]) {
        const src = readFileSync(file, "utf8");
        expect(stripComments(src).toLowerCase(), `${file} must have zero <text>`).not.toContain(
          "<text",
        );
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
