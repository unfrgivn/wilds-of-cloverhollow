import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as qa from "../../src/dev/qa";
import * as qaCheatsTab from "../../src/dev/qa-cheats-tab";
import * as qaConsoleUi from "../../src/dev/qa-console-ui";
import { modalDigitIndex, stepGridCardIndex } from "../../src/ui/journal-nav";
import * as workbench from "../../src/ui/workbench";
import * as workbenchChrome from "../../src/ui/workbench-chrome";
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
  "Milestone 414: Charm Pins L/S/C Hotkeys, Sky Almanac 2D Grid & Headroom Splits (E19DP)",
  () => {
    it("wires unmodified non-repeating L/S/C preset hotkeys beside U in journal-badges.ts", () => {
      const src = readFileSync("src/ui/journal-badges.ts", "utf8");
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThanOrEqual(360);

      expect(src).toContain('if (noMod && (key === "u" || key === "U"))');
      expect(src).toContain('overlay.querySelector<HTMLButtonElement>(".journal-pins-clear-btn")');
      expect(src).toContain("if (!event.repeat) clearBtn.click()");
      expect(src).toContain(
        'low === "l" ? "lucky" : low === "s" ? "sparkle" : low === "c" ? "cozy"',
      );
      expect(src).toContain(
        'overlay.querySelector<HTMLButtonElement>(`[data-pins-preset="${preset}"]`)',
      );
      expect(src).toContain("if (btn !== null && !btn.disabled && !btn.hidden)");
    });

    it("unifies 11-of-11 card-grid modals onto stepGridCardIndex incl. journal-weather.ts", () => {
      const weatherSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
      expect(lineCount("src/ui/journal-weather.ts")).toBeLessThan(260);
      expect(lineCount("src/ui/journal-weather.ts")).toBeLessThanOrEqual(190);

      expect(weatherSrc).toContain(
        'import { isModalDismissKey, modalDigitIndex, stepGridCardIndex } from "./journal-nav";',
      );
      expect(weatherSrc).toContain("modalDigitIndex(event, COZY_WEATHER_MODES.length)");
      expect(weatherSrc).toContain("if (!event.repeat) selectMode(target)");
      expect(weatherSrc).toContain('if (!event.repeat && (key === "Enter" || key === " ")');
      expect(weatherSrc).toContain("stepGridCardIndex(idx, modeButtons.length, key, cols)");
      expect(weatherSrc).toContain("window.innerWidth <= 900 ? 2 : 3");

      // True 3x2 desktop & 2x3 phone vertical/horizontal wrap math across 6 weather cards.
      expect(stepGridCardIndex(0, 6, "ArrowDown", 3)).toBe(3);
      expect(stepGridCardIndex(3, 6, "ArrowUp", 3)).toBe(0);
      expect(stepGridCardIndex(1, 6, "ArrowDown", 3)).toBe(4);
      expect(stepGridCardIndex(2, 6, "ArrowDown", 3)).toBe(5);
      expect(stepGridCardIndex(0, 6, "ArrowDown", 2)).toBe(2);
      expect(stepGridCardIndex(2, 6, "ArrowUp", 2)).toBe(0);
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 6)).toBe(0);
      expect(modalDigitIndex({ code: "Digit6", key: "6" }, 6)).toBe(5);
      expect(modalDigitIndex({ code: "Digit7", key: "7" }, 6)).toBe(-1);

      const allElevenCardGrids: readonly string[] = [
        "src/ui/journal-chronicle.ts",
        "src/ui/journal-encore.ts",
        "src/ui/journal-ribbons.ts",
        "src/ui/journal-hearts.ts",
        "src/ui/journal-gems-ledger.ts",
        "src/ui/journal-arcade.ts",
        "src/ui/journal-world-atlas.ts",
        "src/ui/journal-postcards.ts",
        "src/ui/journal-jukebox.ts",
        "src/ui/journal-skill-book.ts",
        "src/ui/journal-weather.ts",
      ];
      expect(allElevenCardGrids).toHaveLength(11);
      for (const file of allElevenCardGrids) {
        const src = readFileSync(file, "utf8");
        expect(src, `${file} must use stepGridCardIndex`).toMatch(/stepGridCardIndex\(/);
      }
    });

    it("preserves zero-cycle === re-exports, chunk routing, & strict line/hygiene gates", () => {
      // 1. workbench-chrome.ts -> workbench.ts reference-identical exports & zero cycles.
      expect(workbench.WORKBENCH_TABS).toBe(workbenchChrome.WORKBENCH_TABS);
      expect(workbench.stepWorkbenchTab).toBe(workbenchChrome.stepWorkbenchTab);
      expect(workbench.workbenchFeedbackEffect).toBe(workbenchChrome.workbenchFeedbackEffect);
      expect(workbench.workbenchHapticKind).toBe(workbenchChrome.workbenchHapticKind);
      expect(workbench.stepWorkbenchTab("garden", 1)).toBe("snacks");
      expect(workbench.stepWorkbenchTab("garden", -1)).toBe("upgrades");
      expect(workbench.workbenchFeedbackEffect("craft")).toBe("workbench-craft");
      expect(workbench.workbenchHapticKind("upgrade")).toBe("celebrate");

      const wbChromeSrc = readFileSync("src/ui/workbench-chrome.ts", "utf8");
      expect(wbChromeSrc).not.toMatch(/from\s+["']\.\/workbench["']/);
      expect(routeModule("/repo/src/ui/workbench-chrome.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/workbench.ts")).toBe("ui-overlays");

      // 2. qa-cheats-tab.ts & qa-console-ui.ts -> qa.ts === exports, zero cycles, strictly src/dev.
      expect(qa.buildCheatsTab).toBe(qaCheatsTab.buildCheatsTab);
      expect(qa.TOOL_BUTTONS).toBe(qaCheatsTab.TOOL_BUTTONS);
      expect(qa.SUPPLY_SLIDERS).toBe(qaCheatsTab.SUPPLY_SLIDERS);
      expect(qa.ACTION_BUTTONS).toBe(qaCheatsTab.ACTION_BUTTONS);
      expect(qa.buildSavesTab).toBe(qaConsoleUi.buildSavesTab);
      expect(qa.buildSettingsTab).toBe(qaConsoleUi.buildSettingsTab);
      expect(qa.QA_SETTING_TOGGLES).toBe(qaConsoleUi.QA_SETTING_TOGGLES);
      expect(qa.qaSettingPressed).toBe(qaConsoleUi.qaSettingPressed);

      const qaCheatsSrc = readFileSync("src/dev/qa-cheats-tab.ts", "utf8");
      const qaUiSrc = readFileSync("src/dev/qa-console-ui.ts", "utf8");
      expect(qaCheatsSrc).not.toMatch(/from\s+["']\.\/qa["']/);
      expect(qaUiSrc).not.toMatch(/from\s+["']\.\/qa["']/);

      // 3. Strict line budgets.
      expect(lineCount("src/ui/workbench.ts")).toBeLessThan(355);
      expect(lineCount("src/ui/workbench-chrome.ts")).toBeLessThan(145);
      expect(lineCount("src/dev/qa.ts")).toBeLessThan(335);
      expect(lineCount("src/dev/qa-cheats-tab.ts")).toBeLessThan(215);
      expect(lineCount("src/dev/qa-console-ui.ts")).toBeLessThan(220);

      // 4. Zero any / non-const as casts & <= 100-col lint on every touched file.
      const touched = [
        "src/ui/journal-badges.ts",
        "src/ui/journal-weather.ts",
        "src/ui/workbench.ts",
        "src/ui/workbench-chrome.ts",
        "src/dev/qa.ts",
        "src/dev/qa-cheats-tab.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      // 5. Global <= 450-line gate across ALL non-types.ts files in src/.
      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }
    });
  },
);
