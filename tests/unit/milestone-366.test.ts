import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { POSTCARD_FRAME_IDS } from "../../src/platform/postcard-frames";
import * as lifecycle from "../../src/shell/lifecycle";
import * as shellBoot from "../../src/shell/shell-boot";
import { titleEffectForTransition, titleFlow } from "../../src/shell/title-flow";
import * as journalCamp from "../../src/ui/journal-camp";
import * as journalCampFormat from "../../src/ui/journal-camp-format";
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
  "Milestone 366: Title Confirm KeyB & Digit1/2, Credits Digit1–4 & S, & Headroom Splits (E19CL)",
  () => {
    it("wires Title Screen Confirm KeyB cancel & Digit1/Digit2 quick-pick in title-flow.ts", () => {
      // Pure titleFlow transitions: Digit2 -> confirm -> KeyB cancel -> Digit1 continue.
      const toConfirm = titleFlow("continue", "continue", {
        up: false, down: false, left: false, right: false,
        confirm: false, cancel: false, choose: "new-game",
      });
      expect(toConfirm).toEqual({ mode: "confirm", selected: "confirm-no", action: null });
      expect(
        titleEffectForTransition({ mode: "continue", selected: "continue" }, toConfirm),
      ).toBe("card-open");

      const cancelled = titleFlow("confirm", "confirm-no", {
        up: false, down: false, left: false, right: false, confirm: false, cancel: true,
      });
      expect(cancelled).toEqual({ mode: "continue", selected: "continue", action: null });
      expect(
        titleEffectForTransition({ mode: "confirm", selected: "confirm-no" }, cancelled),
      ).toBe("card-close");

      const continued = titleFlow("continue", "continue", {
        up: false, down: false, left: false, right: false,
        confirm: false, cancel: false, choose: "continue",
      });
      expect(continued).toEqual({ mode: null, selected: "continue", action: "continue" });

      const freshStart = titleFlow("fresh", "new-game", {
        up: false, down: false, left: false, right: false,
        confirm: false, cancel: false, choose: "new-game",
      });
      expect(freshStart).toEqual({ mode: null, selected: "new-game", action: "new-game" });

      const titleSrc = readFileSync("src/shell/title-flow.ts", "utf8");
      expect(titleSrc).toContain('import { modalDigitIndex } from "../ui/journal-nav";');
      expect(titleSrc).toContain('if (event.code === "KeyB")');
      expect(titleSrc).toContain('if (mode === "confirm")');
      expect(titleSrc).toContain("cancel: true");
      expect(titleSrc).toContain("openBookmarks()");
      expect(titleSrc).toContain('if (mode === "continue")');
      expect(titleSrc).toContain("modalDigitIndex(event, 2)");
      expect(titleSrc).toContain('chooseTitle(idx === 0 ? "continue" : "new-game")');
      expect(titleSrc).toContain('if (mode === "fresh" && modalDigitIndex(event, 1) === 0)');
      expect(titleSrc).toContain('chooseTitle("new-game")');
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThanOrEqual(496);
    });

    it("wires Ending Credits Digit1–Digit4 instant frame jump & S Save PNG in credits.ts", () => {
      expect(POSTCARD_FRAME_IDS).toEqual(["classic", "meadow", "starlight", "seaside"]);
      expect(modalDigitIndex({ code: "Digit1" }, POSTCARD_FRAME_IDS.length)).toBe(0);
      expect(modalDigitIndex({ code: "Digit2" }, POSTCARD_FRAME_IDS.length)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3" }, POSTCARD_FRAME_IDS.length)).toBe(2);
      expect(modalDigitIndex({ code: "Digit4" }, POSTCARD_FRAME_IDS.length)).toBe(3);
      expect(modalDigitIndex({ code: "Digit5" }, POSTCARD_FRAME_IDS.length)).toBe(-1);
      expect(
        modalDigitIndex({ code: "Digit3", shiftKey: true }, POSTCARD_FRAME_IDS.length),
      ).toBe(-1);

      const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
      expect(creditsSrc).toContain("POSTCARD_FRAME_IDS");
      expect(creditsSrc).toContain("setPostcardFrame");
      expect(creditsSrc).toMatch(
        /import \{[^}]*\bmodalDigitIndex\b[^}]*\} from "\.\/journal-nav";/,
      );
      expect(creditsSrc).toContain('event.key === "s" || event.key === "S"');
      expect(creditsSrc).toContain("modalDigitIndex(event, POSTCARD_FRAME_IDS.length)");
      expect(creditsSrc).toContain("setPostcardFrame(targetFrame);");
      expect(creditsSrc).toContain("frameStepHandler();");
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);
    });

    it("re-exports journal-camp-format identically from journal-camp with zero cycles", () => {
      expect(journalCamp.campLeafMarkup).toBe(journalCampFormat.campLeafMarkup);
      expect(journalCamp.campEnergyMarkup).toBe(journalCampFormat.campEnergyMarkup);
      expect(journalCamp.campMagicMarkup).toBe(journalCampFormat.campMagicMarkup);
      expect(journalCamp.isPartyCastId).toBe(journalCampFormat.isPartyCastId);
      expect(journalCamp.campTargetPortraitExpression).toBe(
        journalCampFormat.campTargetPortraitExpression,
      );
      expect(journalCamp.formatCampTargetLabel).toBe(journalCampFormat.formatCampTargetLabel);
      expect(journalCamp.shareHalf).toBe(journalCampFormat.shareHalf);
      expect(journalCamp.memberNeedsVital).toBe(journalCampFormat.memberNeedsVital);
      expect(journalCamp.sumPartyVitals).toBe(journalCampFormat.sumPartyVitals);
      expect(journalCamp.computeCampSummary).toBe(journalCampFormat.computeCampSummary);
      expect(journalCamp.formatCampTreatPresentation).toBe(
        journalCampFormat.formatCampTreatPresentation,
      );

      const summary = journalCampFormat.computeCampSummary(
        {
          life: 4, lifeMax: 6, energy: 5, energyMax: 6, magic: 3, magicMax: 4,
          members: [
            { id: "fae", name: "Fae", level: 2, life: 4, lifeMax: 6,
              energy: 5, energyMax: 6, magic: 3, magicMax: 4 },
            { id: "maddie", name: "Maddie", level: 2, life: 6, lifeMax: 6,
              energy: 4, energyMax: 6, magic: 2, magicMax: 2 },
          ],
          recoverHeal: 4, recoverCost: 2, recoverAllHeal: 2, recoverAllCost: 3,
          snackLife: 2, snackEnergy: 2, snackMagic: 1,
        },
        2,
        "all",
        true,
      );
      expect(summary.targetLabel).toBe("everyone");
      expect(summary.pills.life).toBe(10);
      expect(summary.pills.lifeMax).toBe(12);
      expect(summary.recoverLabel).toBe("Recover All");
      expect(summary.recoverDetail).toBe("+2 each · 3 MP");
      expect(summary.snackDetail).toBe("Shared · +1/+1/+1");

      const formatSrc = readFileSync("src/ui/journal-camp-format.ts", "utf8");
      expect(formatSrc).not.toMatch(/from\s+["']\.\/journal-camp["']/);
      expect(routeModule("/repo/src/ui/journal-camp-format.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-camp.ts")).toBe("ui-journal-modals");
    });

    it("re-exports shell-boot identically from lifecycle with zero cycles", () => {
      expect(lifecycle.mountOverworldInput).toBe(shellBoot.mountOverworldInput);
      expect(lifecycle.createBattlePeekController).toBe(shellBoot.createBattlePeekController);
      expect(lifecycle.createShellResetController).toBe(shellBoot.createShellResetController);

      const bootSrc = readFileSync("src/shell/shell-boot.ts", "utf8");
      expect(bootSrc).not.toMatch(/from\s+["']\.\/lifecycle["']/);
      expect(bootSrc).not.toMatch(/from\s+["']\.\.\/main["']/);
    });

    it("enforces headroom line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/ui/journal-camp.ts")).toBeLessThan(380);
      expect(lineCount("src/ui/journal-camp-format.ts")).toBeLessThan(160);
      expect(lineCount("src/shell/lifecycle.ts")).toBeLessThan(360);
      expect(lineCount("src/shell/shell-boot.ts")).toBeLessThan(195);
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThanOrEqual(496);
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

      for (const file of [
        "src/shell/title-flow.ts",
        "src/ui/credits.ts",
        "src/ui/journal-camp.ts",
        "src/ui/journal-camp-format.ts",
        "src/shell/lifecycle.ts",
        "src/shell/shell-boot.ts",
      ]) {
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

      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allFiles.length).toBeGreaterThanOrEqual(431);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
