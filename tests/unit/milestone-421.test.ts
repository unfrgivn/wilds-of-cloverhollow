import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as garden from "../../src/core/garden";
import * as gardenNormalize from "../../src/core/garden-normalize";
import * as battleChoreography from "../../src/render/battle-choreography";
import * as battleChoreographyActors from "../../src/render/battle-choreography-actors";
import { NEUTRAL_POSE } from "../../src/render/motion";
import { modalDigitIndex } from "../../src/ui/journal-nav";
import { importErrors, stripComments } from "../../tools/purity";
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
  const sorted = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  for (const group of sorted) {
    if (group.test.test(modulePath)) return group.name;
  }
  return null;
}

describe(
  "Milestone 421: Decor Picker Digit1-5 & PageUp/PageDown + Garden & Choreo Splits (E19DU)",
  () => {
    it("wires Digit1-5 section jump & PageUp/PageDown scrolling in decor-picker.ts < 380", () => {
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 5)).toBe(0);
      expect(modalDigitIndex({ code: "Digit3", key: "3" }, 5)).toBe(2);
      expect(modalDigitIndex({ code: "Digit5", key: "5" }, 5)).toBe(4);
      expect(modalDigitIndex({ code: "Digit6", key: "6" }, 5)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2", ctrlKey: true }, 5)).toBe(-1);

      const pickerSrc = readFileSync("src/ui/decor-picker.ts", "utf8");
      expect(pickerSrc).toContain(
        'import { applyModalScrollKey, modalDigitIndex } from "./journal-nav";',
      );
      expect(pickerSrc).toContain("const focusSection = (index: number): boolean => {");
      expect(pickerSrc).toContain('code === "PageUp" || code === "PageDown"');
      expect(pickerSrc).toContain("applyModalScrollKey([bodyEl, modal],");
      expect(pickerSrc).toContain("modalDigitIndex(event, 5)");
      expect(pickerSrc).toContain(
        "if (digitIdx !== -1 && focusSection(digitIdx)) return consume();",
      );
      expect(lineCount("src/ui/decor-picker.ts")).toBeLessThan(380);
    });

    it(
      "splits pure garden-normalize.ts & battle-choreography-actors.ts with === & 0 cycles",
      () => {
      // 1. Pure zero-cycle garden-normalize.ts -> garden.ts (core-engine).
      const normRaw = readFileSync("src/core/garden-normalize.ts", "utf8");
      const normCode = stripComments(normRaw);
      expect(importErrors("src/core/garden-normalize.ts", normCode)).toEqual([]);
      expect(normRaw).not.toMatch(/from\s+["']\.\/garden["']/);
      expect(normCode).not.toMatch(/\b(Date|window|document|HTMLElement|setTimeout|performance)\b/);
      expect(normCode).not.toMatch(/Math\.(random|sin|cos|tan|atan2|pow|exp|log|hypot)/);
      expect(routeModule("/repo/src/core/garden-normalize.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/garden.ts")).toBe("core-engine");

      expect(garden.normalizeSeedPouch).toBe(gardenNormalize.normalizeSeedPouch);
      expect(garden.withSeedPouch).toBe(gardenNormalize.withSeedPouch);
      expect(garden.normalizeGarden).toBe(gardenNormalize.normalizeGarden);
      expect(garden.withGarden).toBe(gardenNormalize.withGarden);
      expect(garden.validSeedPouch).toBe(gardenNormalize.validSeedPouch);
      expect(garden.validGardenState).toBe(gardenNormalize.validGardenState);
      expect(core.normalizeGarden).toBe(gardenNormalize.normalizeGarden);
      expect(core.validGardenState).toBe(gardenNormalize.validGardenState);
      expect(core.validSeedPouch).toBe(gardenNormalize.validSeedPouch);

      // Quick functional verification on normalize/validate helpers.
      expect(garden.normalizeSeedPouch({ sunberry: 120, bad: 5 })).toEqual({ sunberry: 99 });
      expect(garden.normalizeGarden(undefined)).toBeUndefined();
      expect(garden.validSeedPouch({ sunberry: 3 })).toBe(true);
      expect(garden.validSeedPouch({ sunberry: 0 })).toBe(false);

      // 2. Pixi-free zero-cycle battle-choreography-actors.ts -> battle-choreography.ts.
      const actorsRaw = readFileSync("src/render/battle-choreography-actors.ts", "utf8");
      const actorsCode = stripComments(actorsRaw);
      expect(actorsRaw).not.toMatch(/from\s+["']\.\/battle-choreography["']/);
      expect(actorsCode).not.toMatch(/\bpixi\.js\b/);
      expect(actorsCode).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
      expect(routeModule("/repo/src/render/battle-choreography-actors.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/battle-choreography.ts")).toBe("render-engine");

      expect(battleChoreography.puffLevel).toBe(battleChoreographyActors.puffLevel);
      expect(battleChoreography.battleStageMood).toBe(battleChoreographyActors.battleStageMood);
      expect(battleChoreography.applyCommandStepForward).toBe(
        battleChoreographyActors.applyCommandStepForward,
      );
      expect(battleChoreography.applyLassoThrowChoreography).toBe(
        battleChoreographyActors.applyLassoThrowChoreography,
      );
      expect(battleChoreography.applyCritterBurstLunge).toBe(
        battleChoreographyActors.applyCritterBurstLunge,
      );
      expect(battleChoreography.applyFaeBurstReaction).toBe(
        battleChoreographyActors.applyFaeBurstReaction,
      );

      // Quick functional verification on extracted actor choreography helpers.
      const { world, fixtures } = loadContent();
      const plaza = fixtures["plaza"];
      const frog = world.critters["fountain-frog"];
      if (plaza === undefined || frog === undefined) throw new Error("Missing plaza/frog fixture");
      const baseState = core.createState(world, plaza);
      const battle = core.startBattle(world, baseState, frog);
      const cmdBattle = { ...battle, phase: "command" as const };
      expect(battleChoreography.battleStageMood(cmdBattle, null)).toBe("calm-normal");
      const burstBattle = { ...battle, phase: "burst" as const, phaseTicks: 14 };
      const lunged = battleChoreography.applyCritterBurstLunge(burstBattle, NEUTRAL_POSE);
      expect(lunged.offsetX).toBeLessThan(0);
    });

    it("enforces strict line budgets, zero casts, <= 100 cols & global <= 445-line gate", () => {
      expect(lineCount("src/core/garden.ts")).toBeLessThan(230);
      expect(lineCount("src/core/garden-normalize.ts")).toBeLessThan(240);
      expect(lineCount("src/render/battle-choreography.ts")).toBeLessThan(325);
      expect(lineCount("src/render/battle-choreography-actors.ts")).toBeLessThan(170);
      expect(lineCount("src/ui/decor-picker.ts")).toBeLessThan(380);

      const touched = [
        "src/core/garden.ts",
        "src/core/garden-normalize.ts",
        "src/render/battle-choreography.ts",
        "src/render/battle-choreography-actors.ts",
        "src/ui/decor-picker.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 445 lines (got ${lines})`).toBeLessThanOrEqual(445);
      }
    });
  },
);
