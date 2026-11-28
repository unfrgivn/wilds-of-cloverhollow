import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isLowBattleLife } from "../../src/ui/battle-meters";
import * as BattleOverlays from "../../src/ui/battle-overlays";
import * as BattleStatusReward from "../../src/ui/battle-status-reward";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 259: Unified Battle/Journal Low-Life Cues & battle-status-reward.ts Split (E19AF)",
  () => {
    it("evaluates isLowBattleLife across edge cases cleanly", () => {
      expect(isLowBattleLife(1, 5)).toBe(true);
      expect(isLowBattleLife(1, 12)).toBe(true);
      expect(isLowBattleLife(1, 1)).toBe(true);
      expect(isLowBattleLife(0, 5)).toBe(false);
      expect(isLowBattleLife(2, 5)).toBe(false);
      expect(isLowBattleLife(5, 5)).toBe(false);
      expect(isLowBattleLife(0, 0)).toBe(false);
      expect(isLowBattleLife(-1, 5)).toBe(false);
      expect(isLowBattleLife(1, -3)).toBe(false);
    });

    it("styles battle & journal [data-low-life='on'] with Reduced-Motion parity", () => {
      const battleCss = readFileSync("src/ui/battle.css", "utf8");
      expect(battleCss).toContain('.battle-energy[data-low-life="on"]');
      expect(battleCss).toContain(
        '.battle-energy[data-low-life="on"] .battle-leaf.is-full .battle-leaf-path',
      );
      expect(battleCss).toContain("#e87d7d");
      expect(battleCss).toContain("@keyframes battle-low-life-pulse");

      const mediaReduced =
        battleCss.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/)?.[0] ??
        "";
      expect(mediaReduced).toContain(
        '.battle-energy[data-low-life="on"] .battle-leaf.is-full',
      );
      expect(mediaReduced).toContain("animation: none;");

      expect(battleCss).toContain(
        ':root[data-reduced-motion="on"] .battle-energy[data-low-life="on"] .battle-leaf.is-full',
      );

      const journalCss = readFileSync("src/ui/journal.css", "utf8");
      expect(journalCss).toContain('.journal-camp-life[data-low-life="on"]');
      expect(journalCss).toContain("border-color: #b84a4a;");
      expect(journalCss).toContain("background: #fde6e2;");

      const metersSrc = readFileSync("src/ui/battle-meters.ts", "utf8");
      expect(metersSrc).toContain('setAttribute(energy, "data-low-life", low ? "on" : "off")');
      expect(metersSrc).toContain("low life — use Recover or Snack");

      const campSrc = readFileSync("src/ui/journal-camp.ts", "utf8");
      expect(campSrc).toContain('import { isLowOverworldLife } from "./overworld-vitals";');
      expect(campSrc).toContain('"data-low-life"');
    });

    it("re-exports battle-status-reward identically and obeys strict src/ui/ line budgets", () => {
      expect(BattleOverlays.statusIconMarkup).toBe(BattleStatusReward.statusIconMarkup);
      expect(BattleOverlays.createRewardSticker).toBe(BattleStatusReward.createRewardSticker);
      expect(BattleOverlays.createStatusPills).toBe(BattleStatusReward.createStatusPills);

      expect(lineCount("src/ui/battle-overlays.ts")).toBeLessThan(440);
      expect(lineCount("src/ui/battle-status-reward.ts")).toBeLessThan(190);

      const uiFiles = readdirSync("src/ui")
        .filter((name) => name.endsWith(".ts"))
        .sort()
        .map((name) => join("src/ui", name));
      expect(uiFiles.length).toBeGreaterThan(25);
      for (const file of uiFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay < 590 lines (got ${lines})`).toBeLessThan(590);
      }
    });
  },
);
