import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { RAW_AREAS, RAW_FIXTURES, RAW_WORLD_BUNDLE } from "../../src/content/raw-bundle";
import { createState } from "../../src/core";
import * as battleOutcomes from "../../src/core/battle-outcomes";
import * as battleView from "../../src/core/battle-view";
import { modalDigitIndex } from "../../src/ui/journal-nav";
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
  "Milestone 341: Universal Digit1-N Modal Parity & battle-outcomes/raw-bundle Splits (E19BW)",
  () => {
    it("parses unmodified Digit1-N / '1'-'9' keys and ignores modifiers or out-of-range", () => {
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 4)).toBe(0);
      expect(modalDigitIndex({ code: "Digit4", key: "4" }, 4)).toBe(3);
      expect(modalDigitIndex({ code: "Digit8", key: "8" }, 8)).toBe(7);
      expect(modalDigitIndex({ code: "", key: "2" }, 4)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3", key: "" }, 3)).toBe(2);

      // Out-of-range, zero, non-digits, and modified shortcuts return -1.
      expect(modalDigitIndex({ code: "Digit0", key: "0" }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit5", key: "5" }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 0)).toBe(-1);
      expect(modalDigitIndex({ code: "KeyA", key: "a" }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", ctrlKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", metaKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", altKey: true }, 4)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "@", shiftKey: true }, 4)).toBe(-1);
    });

    it("wires Digit1-N instant jumps across all 6 remaining tabbed modals within line caps", () => {
      const chronicleSrc = readFileSync("src/ui/journal-chronicle.ts", "utf8");
      expect(chronicleSrc).toContain("modalDigitIndex(event, tabBtns.length)");
      expect(chronicleSrc).toContain("selectTab(digitTab.id)");
      expect(chronicleSrc).toContain("if (changed) digitTab.btn.focus({ preventScroll: true })");
      expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);

      const skillBookSrc = readFileSync("src/ui/journal-skill-book.ts", "utf8");
      expect(skillBookSrc).toContain("modalDigitIndex(event, latestSummary?.actors.length ?? 0)");
      expect(skillBookSrc).toContain("selectActor(digitActor.id)");
      expect(lineCount("src/ui/journal-skill-book.ts")).toBeLessThan(340);

      const badgesSrc = readFileSync("src/ui/journal-badges.ts", "utf8");
      expect(badgesSrc).toContain("modalDigitIndex(event, FILTER_ORDER.length)");
      expect(badgesSrc).toContain("focusFilter(digitFilter)");
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);

      const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
      expect(postcardsSrc).toContain("modalDigitIndex(event, POSTCARD_FRAME_IDS.length)");
      expect(postcardsSrc).toContain("focusFrame(setPostcardFrame(digitFrame))");
      expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);

      const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
      expect(jukeboxSrc).toContain("modalDigitIndex(event, filterBtns.length)");
      expect(jukeboxSrc).toContain("applyFilter(digitTarget.id, true)");
      expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);

      const workbenchSrc = readFileSync("src/ui/workbench.ts", "utf8");
      expect(workbenchSrc).toContain("modalDigitIndex(event, WORKBENCH_TABS.length)");
      expect(workbenchSrc).toContain("selectTab(digitTab)");
      expect(lineCount("src/ui/workbench.ts")).toBeLessThan(460);
    });

    it("preserves === battle-outcomes & raw-bundle splits, zero cycles & strict line caps", () => {
      // 1. Reference-identical re-exports between battle-outcomes.ts and battle-view.ts.
      expect(battleView.resolveCritterCheck).toBe(battleOutcomes.resolveCritterCheck);
      expect(battleView.battleCalmXp).toBe(battleOutcomes.battleCalmXp);
      expect(battleView.nextSparkle).toBe(battleOutcomes.nextSparkle);
      expect(battleView.widenBattleCheck).toBe(battleOutcomes.widenBattleCheck);
      expect(battleView.resolveEncoreSparkle).toBe(battleOutcomes.resolveEncoreSparkle);
      expect(battleView.applyCritterCommandStatuses).toBe(
        battleOutcomes.applyCritterCommandStatuses,
      );
      expect(battleView.resolveBurstDefense).toBe(battleOutcomes.resolveBurstDefense);
      expect(battleView.togetherCalm).toBe(battleOutcomes.togetherCalm);
      expect(battleView.answerFeeling).toBe(battleOutcomes.answerFeeling);

      // 2. Pure runtime sanity checks on extracted battle-outcomes and raw-bundle tables.
      expect(RAW_WORLD_BUNDLE.areas).toBe(RAW_AREAS);
      expect(RAW_WORLD_BUNDLE.fixtures).toBe(RAW_FIXTURES);
      expect(RAW_AREAS).toHaveLength(45);
      expect(RAW_FIXTURES).toHaveLength(41);

      const { world, fixtures } = loadContent();
      expect(Object.keys(world.areas)).toHaveLength(45);
      expect(Object.keys(fixtures)).toHaveLength(41);
      expect(world.areas.bay?.spawns["bus-stop"]).toEqual({ x: 355, y: 545, facing: "down" });

      const plaza = fixtures.plaza;
      const frog = world.critters.frog;
      expect(plaza).toBeDefined();
      expect(frog).toBeDefined();
      if (plaza !== undefined && frog !== undefined) {
        const state = createState(world, plaza);
        expect(battleOutcomes.battleCalmXp(world, frog)).toBeGreaterThan(0);
        expect(battleOutcomes.togetherCalm(world, state, "great")).toBeGreaterThan(0);
      }

      // 3. Zero circular imports & clean Vite chunk routing.
      const outcomesSrc = readFileSync("src/core/battle-outcomes.ts", "utf8");
      expect(outcomesSrc).not.toMatch(/from\s+["']\.\/battle-(?:view|resolve)["']/);
      expect(outcomesSrc).not.toMatch(/from\s+["']\.\/battle["']/);

      const rawBundleSrc = readFileSync("src/content/raw-bundle.ts", "utf8");
      expect(rawBundleSrc).not.toMatch(/from\s+["']\.\/load["']/);

      expect(routeModule("/repo/src/core/battle-outcomes.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/content/raw-bundle.ts")).toBe("world-content");

      // 4. Strict line budgets.
      expect(lineCount("src/core/battle-view.ts")).toBeLessThan(240);
      expect(lineCount("src/core/battle-outcomes.ts")).toBeLessThan(400);
      expect(lineCount("src/core/battle-resolve.ts")).toBeLessThan(360);
      expect(lineCount("src/content/load.ts")).toBeLessThan(370);
      expect(lineCount("src/content/raw-bundle.ts")).toBeLessThan(260);

      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
