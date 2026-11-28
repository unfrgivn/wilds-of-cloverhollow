import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as CoreIndex from "../../src/core";
import * as Battle from "../../src/core/battle";
import * as BattleFormations from "../../src/core/battle-formations";
import * as BattleFormationsData from "../../src/core/battle-formations-data";
import * as BattleResolve from "../../src/core/battle-resolve";
import * as Sim from "../../src/core/sim";
import { JOURNAL_NOTES_HORIZONTAL_SELECTOR } from "../../src/ui/journal-nav";

function collectTsFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) return collectTsFiles(full);
    return full.endsWith(".ts") ? [full] : [];
  });
}

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 267: Bestiary B-Close, NOTES Arrow/ARIA Parity & Core Battle Splits (E19AH)",
  () => {
    it("wires Strategy Bestiary banner in NOTES selector, B-close, and live counter ARIA", () => {
      const expectedSelectors = [
        ".journal-slot.is-inspectable",
        ".journal-camp-btn",
        ".journal-treat-pill",
        "button.journal-gems",
        "button.journal-bestiary-banner",
        "button.journal-ribbons-banner",
        "button.journal-pins-banner",
      ];
      for (const selector of expectedSelectors) {
        expect(JOURNAL_NOTES_HORIZONTAL_SELECTOR).toContain(selector);
      }

      const bestiarySrc = readFileSync("src/ui/journal-bestiary.ts", "utf8");
      expect(bestiarySrc).toContain('key === "b" || key === "B"');
      expect(bestiarySrc).toContain('"aria-live": "polite"');
      expect(bestiarySrc).toContain('"aria-atomic": "true"');
    });

    it("re-exports battle-formations-data.ts symbols identically from battle-formations.ts", () => {
      expect(BattleFormations.BIOME_FORMATIONS).toBe(BattleFormationsData.BIOME_FORMATIONS);
      expect(BattleFormations.formationById).toBe(BattleFormationsData.formationById);
      expect(BattleFormations.allFormations).toBe(BattleFormationsData.allFormations);
      expect(BattleFormations.formationPartnersForArea).toBe(
        BattleFormationsData.formationPartnersForArea,
      );
      expect(BattleFormations.resolveBiomeFormation).toBe(
        BattleFormationsData.resolveBiomeFormation,
      );
      expect(BattleFormations.battleFoes).toBe(BattleFormationsData.battleFoes);
      expect(BattleFormations.activeFoeIndices).toBe(BattleFormationsData.activeFoeIndices);
      expect(BattleFormations.activeTargetIndex).toBe(BattleFormationsData.activeTargetIndex);
      expect(BattleFormations.cycleTargetIndex).toBe(BattleFormationsData.cycleTargetIndex);
      expect(BattleFormations.allFoesSoothed).toBe(BattleFormationsData.allFoesSoothed);
      expect(BattleFormations.commandTargetScope).toBe(BattleFormationsData.commandTargetScope);
      expect(BattleFormations.applySkillToFoes).toBe(BattleFormationsData.applySkillToFoes);
      expect(BattleFormations.applyFluteChorusToFoes).toBe(
        BattleFormationsData.applyFluteChorusToFoes,
      );
      expect(BattleFormations.formationRewards).toBe(BattleFormationsData.formationRewards);
      expect(BattleFormations.battleEnergyMax).toBe(BattleFormationsData.battleEnergyMax);
      expect(BattleFormations.buildFormationBattle).toBe(
        BattleFormationsData.buildFormationBattle,
      );
      expect(CoreIndex.BIOME_FORMATIONS).toBe(BattleFormationsData.BIOME_FORMATIONS);
      expect(CoreIndex.buildFormationBattle).toBe(BattleFormationsData.buildFormationBattle);

      const dataSrc = readFileSync("src/core/battle-formations-data.ts", "utf8");
      expect(dataSrc).not.toMatch(/from\s+["']\.\/battle-formations["']/);
    });

    it("re-exports battle-resolve.ts symbols identically from battle.ts, sim.ts, and index", () => {
      expect(Battle.CALM_HOOK).toBe(BattleResolve.CALM_HOOK);
      expect(Battle.afterCalm).toBe(BattleResolve.afterCalm);
      expect(Battle.startFormationBattle).toBe(BattleResolve.startFormationBattle);
      expect(Battle.startBattle).toBe(BattleResolve.startBattle);
      expect(Battle.resolveSoothedPhase).toBe(BattleResolve.resolveSoothedPhase);
      expect(Battle.resolveRewardPhase).toBe(BattleResolve.resolveRewardPhase);
      expect(Battle.resolveRunPhase).toBe(BattleResolve.resolveRunPhase);
      expect(Battle.resolveRestPhase).toBe(BattleResolve.resolveRestPhase);
      expect(Battle.resolveBurstCheckDefense).toBe(BattleResolve.resolveBurstCheckDefense);
      expect(Battle.tryToolFirstStrike).toBe(BattleResolve.tryToolFirstStrike);
      expect(Battle.startFirstStrike).toBe(BattleResolve.startFirstStrike);

      expect(Sim.CALM_HOOK).toBe(BattleResolve.CALM_HOOK);
      expect(Sim.startBattle).toBe(BattleResolve.startBattle);
      expect(CoreIndex.startBattle).toBe(BattleResolve.startBattle);
      expect(CoreIndex.startFormationBattle).toBe(BattleResolve.startFormationBattle);
      expect(CoreIndex.tryToolFirstStrike).toBe(BattleResolve.tryToolFirstStrike);
      expect(CoreIndex.startFirstStrike).toBe(BattleResolve.startFirstStrike);

      const resolveSrc = readFileSync("src/core/battle-resolve.ts", "utf8");
      expect(resolveSrc).not.toMatch(/from\s+["']\.\/battle["']/);
    });

    it("enforces the global < 960-line src/ budget and extracted battle module budgets", () => {
      expect(lineCount("src/core/battle.ts")).toBeLessThan(680);
      expect(lineCount("src/core/battle-resolve.ts")).toBeLessThan(360);
      expect(lineCount("src/core/battle-formations.ts")).toBeLessThan(500);
      expect(lineCount("src/core/battle-formations-data.ts")).toBeLessThan(520);

      const files = collectTsFiles("src").filter((file) => file !== "src/core/types.ts");
      const overLimit = files
        .map((file) => ({ file, lines: lineCount(file) }))
        .filter(({ lines }) => lines >= 960);
      expect(overLimit).toEqual([]);
    });
  },
);
