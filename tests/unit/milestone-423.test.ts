import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { titleEffectForTransition, titleFlow } from "../../src/shell/title-flow";
import { modalDigitIndex } from "../../src/ui/journal-nav";
import { importErrors, stripComments } from "../../tools/purity";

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

describe(
  "Milestone 423: 100% CSS :focus-visible, Title Backspace/Digit1-3 & Global <= 440 Gate (E19DV)",
  () => {
    it(
      "enforces 100% interactive CSS WCAG 2.4.7 :focus-visible coverage across src/ui/*.css",
      () => {
      const cssDir = "src/ui";
      const cssFiles = readdirSync(cssDir)
        .filter((file) => file.endsWith(".css"))
        .sort();
      expect(cssFiles.length).toBeGreaterThanOrEqual(75);

      const interactiveFiles = cssFiles.filter((file) => {
        const content = readFileSync(join(cssDir, file), "utf8");
        return /\bbutton\b|-btn\b|cursor:\s*pointer/.test(content);
      });
      expect(interactiveFiles.length).toBeGreaterThanOrEqual(50);

      const missingFocusVisible = interactiveFiles.filter(
        (file) => !readFileSync(join(cssDir, file), "utf8").includes(":focus-visible"),
      );
      expect(missingFocusVisible).toEqual([]);

      const clawCss = readFileSync("src/ui/claw.css", "utf8");
      expect(clawCss).toContain(".claw-cabinet:focus-visible");
      expect(clawCss).toContain("outline: 3px solid #6b9e56;");

      const cometCss = readFileSync("src/ui/comet.css", "utf8");
      expect(cometCss).toContain(".comet-machine:focus-visible");
      expect(cometCss).toContain(".comet-lane:focus-visible");
      expect(cometCss).toContain("outline: 3px solid #6b9e56;");

      const cookCss = readFileSync("src/ui/cook.css", "utf8");
      expect(cookCss).toContain(".cook-machine:focus-visible");
      expect(cookCss).toContain(".cook-button:focus-visible");
      expect(cookCss).toContain("outline: 3px solid #6b9e56;");

      const skeeCss = readFileSync("src/ui/skee.css", "utf8");
      expect(skeeCss).toContain(".skee-cabinet:focus-visible");
      expect(skeeCss).toContain("outline: 3px solid #6b9e56;");
    });

    it(
      "wires Title Confirm Backspace cancel & Digit1-Digit3 Save Bookmarks in title-flow.ts",
      () => {
      expect(modalDigitIndex({ code: "Digit1", key: "1" }, 3)).toBe(0);
      expect(modalDigitIndex({ code: "Digit2", key: "2" }, 3)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3", key: "3" }, 3)).toBe(2);
      expect(modalDigitIndex({ code: "Digit4", key: "4" }, 3)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit2", key: "2" }, 2)).toBe(1);
      expect(modalDigitIndex({ code: "Digit3", key: "3" }, 2)).toBe(-1);
      expect(modalDigitIndex({ code: "Digit3", key: "3", ctrlKey: true }, 3)).toBe(-1);

      const cancelled = titleFlow("confirm", "confirm-no", {
        up: false, down: false, left: false, right: false, confirm: false, cancel: true,
      });
      expect(cancelled).toEqual({ mode: "continue", selected: "continue", action: null });
      expect(
        titleEffectForTransition({ mode: "confirm", selected: "confirm-no" }, cancelled),
      ).toBe("card-close");

      const titleSrc = readFileSync("src/shell/title-flow.ts", "utf8");
      expect(titleSrc).toContain(
        'if (mode === "confirm" && event.code === "Backspace" && !event.shiftKey)',
      );
      expect(titleSrc).toContain("const idx = modalDigitIndex(event, 3);");
      expect(titleSrc).toContain("if (idx === 2) openBookmarks();");
      expect(titleSrc).toContain('if (mode === "fresh" && modalDigitIndex(event, 2) === 1)');
      expect(lineCount("src/shell/title-flow.ts")).toBeLessThanOrEqual(345);
    });

    it(
      "enforces historic 100% global <= 440-line src/ gate & <= 438-line trims with 0 casts",
      () => {
      const trimmedFiles = [
        "src/platform/scores-wave3.ts",
        "src/platform/scores-expansion.ts",
        "src/core/battle-formations-data.ts",
        "src/platform/music.ts",
        "src/core/npc-context.ts",
        "src/ui/journal-field-note.ts",
        "src/platform/scores-town.ts",
        "src/main.ts",
        "src/core/sim.ts",
        "src/render/npc-life.ts",
      ] as const;

      for (const file of trimmedFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 438 lines (got ${lines})`).toBeLessThanOrEqual(438);
      }

      // Pure src/core trims must remain 100% pure with zero forbidden imports.
      for (const coreFile of [
        "src/core/battle-formations-data.ts",
        "src/core/npc-context.ts",
        "src/core/sim.ts",
      ]) {
        const raw = readFileSync(coreFile, "utf8");
        expect(importErrors(coreFile, stripComments(raw))).toEqual([]);
      }

      // Enforce <= 100-col lint & zero any/non-const as casts on every touched TS file.
      for (const file of [...trimmedFiles, "src/shell/title-flow.ts"]) {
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

      // Historic 100% global <= 440-line architecture gate across ALL non-types.ts files in src/.
      const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allFiles.length).toBeGreaterThanOrEqual(508);
      for (const file of allFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 440 lines (got ${lines})`).toBeLessThanOrEqual(440);
      }
    });
  },
);
