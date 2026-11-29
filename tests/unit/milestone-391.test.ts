import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as puzzles from "../../src/core/puzzles";
import * as puzzlesGoals from "../../src/core/puzzles-goals";
import * as puzzlesQueries from "../../src/core/puzzles-queries";
import * as richText from "../../src/ui/rich-text";
import * as richTextParser from "../../src/ui/rich-text-parser";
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
  "Milestone 391: Field Treasures Digit1-Digit9 + rich-text-parser & puzzles-goals (E19DB)",
  () => {
    it("wires Digit1-Digit9 shelf album launch & OS-modifier [/] safety in journal-treasures-card",
      () => {
        const cardSrc = readFileSync("src/ui/journal-treasures-card.ts", "utf8");
        expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
        expect(cardSrc).toMatch(
          /import\s+\{[^}]*\bmodalDigitIndex\b[^}]*\}\s+from\s+"\.\/journal-nav"/,
        );
        expect(cardSrc).toContain(
          "const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;",
        );
        expect(cardSrc).toContain("const digitIdx = modalDigitIndex(event, 9);");
        expect(cardSrc).toContain("const target = shelfLaunchers(shelf)[digitIdx];");
        expect(cardSrc).toContain(
          'key === "ArrowLeft" || (noMod && (key === "[" || event.code === "BracketLeft"))',
        );
        expect(cardSrc).toContain(
          'key === "ArrowRight" || (noMod && (key === "]" || event.code === "BracketRight"))',
        );
      },
    );

    it("extracts pure DOM-free zero-cycle rich-text-parser.ts with === re-exports & ui-overlays",
      () => {
        const parserSrc = readFileSync("src/ui/rich-text-parser.ts", "utf8");
        const parserCode = stripComments(parserSrc);

        // Zero circular imports & zero DOM globals/imports.
        expect(parserSrc).not.toMatch(/from\s+["']\.\/rich-text["']/);
        expect(parserCode).not.toMatch(/\b(document|window|HTMLElement|HTMLSpanElement)\b/);
        expect(parserSrc).not.toMatch(/\.innerHTML\b|insertAdjacentHTML/);
        expect(routeModule("/repo/src/ui/rich-text-parser.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/ui/rich-text.ts")).toBe("ui-overlays");

        // Reference-identical === re-exports from rich-text.ts.
        expect(richText.MAX_PAUSE_BEATS).toBe(richTextParser.MAX_PAUSE_BEATS);
        expect(richText.isRichTextColor).toBe(richTextParser.isRichTextColor);
        expect(richText.parseRichText).toBe(richTextParser.parseRichText);
        expect(richText.stripRichText).toBe(richTextParser.stripRichText);
        expect(richText.resolveRichTextProgress).toBe(richTextParser.resolveRichTextProgress);

        // Functional smoke check of parser & progress directly from rich-text-parser.ts.
        const parsed = richTextParser.parseRichText(
          "{color:gold}Hi!{pause:4}{/color} {pop}Yo{/pop}",
        );
        expect(parsed.hasMarkup).toBe(true);
        expect(parsed.plain).toBe("Hi! Yo");
        expect(richTextParser.stripRichText(parsed.raw)).toBe("Hi! Yo");
        expect(richTextParser.isRichTextColor("gold")).toBe(true);
        expect(richTextParser.isRichTextColor("neon")).toBe(false);
        expect(richTextParser.resolveRichTextProgress(parsed, parsed.raw.length)).toEqual({
          visibleChars: 6,
          inPause: false,
          complete: true,
        });
      },
    );

    it("extracts 100% pure zero-cycle puzzles-goals.ts with === re-exports & core-engine chunk",
      () => {
        const goalsSrc = readFileSync("src/core/puzzles-goals.ts", "utf8");
        const goalsCode = stripComments(goalsSrc);

        // Zero circular imports & pure core chunk routing.
        expect(goalsSrc).not.toMatch(/from\s+["']\.\/puzzles-queries["']/);
        expect(goalsSrc).not.toMatch(/from\s+["']\.\/puzzles["']/);
        expect(goalsSrc).not.toMatch(/from\s+["']\.\/puzzles-lasso["']/);
        expect(goalsCode).not.toMatch(/\b(document|window|Math\.random|Date\b|setTimeout)\b/);
        expect(routeModule("/repo/src/core/puzzles-goals.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/puzzles-queries.ts")).toBe("core-engine");

        // Reference-identical === re-exports through puzzles-queries.ts and puzzles.ts.
        expect(puzzlesQueries.DEFAULT_PLATE_RADIUS).toBe(puzzlesGoals.DEFAULT_PLATE_RADIUS);
        expect(puzzlesQueries.isPuzzleSolved).toBe(puzzlesGoals.isPuzzleSolved);
        expect(puzzlesQueries.isPressurePlateActive).toBe(puzzlesGoals.isPressurePlateActive);
        expect(puzzlesQueries.clearPuzzleArea).toBe(puzzlesGoals.clearPuzzleArea);
        expect(puzzlesQueries.resolveOverworldMove).toBe(puzzlesGoals.resolveOverworldMove);
        expect(puzzlesQueries.pruneAreaState).toBe(puzzlesGoals.pruneAreaState);
        expect(puzzlesQueries.evaluatePuzzleGoals).toBe(puzzlesGoals.evaluatePuzzleGoals);
        expect(puzzles.evaluatePuzzleGoals).toBe(puzzlesGoals.evaluatePuzzleGoals);
        expect(puzzles.isPuzzleSolved).toBe(puzzlesGoals.isPuzzleSolved);

        // Direct functional sanity check on pure helper.
        expect(puzzlesGoals.pruneAreaState({})).toBeUndefined();
        expect(puzzlesGoals.pruneAreaState({ pulledLevers: ["l1"] })).toEqual({
          pulledLevers: ["l1"],
        });
      },
    );

    it("enforces strict line budgets, global <= 475-line src/ gate, lint & zero any/as casts",
      () => {
        expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
        expect(lineCount("src/ui/rich-text.ts")).toBeLessThan(210);
        expect(lineCount("src/ui/rich-text-parser.ts")).toBeLessThan(320);
        expect(lineCount("src/core/puzzles-queries.ts")).toBeLessThan(345);
        expect(lineCount("src/core/puzzles-goals.ts")).toBeLessThan(220);

        const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allFiles.length).toBeGreaterThanOrEqual(462);
        for (const file of allFiles) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }

        for (const file of [
          "src/ui/journal-treasures-card.ts",
          "src/ui/rich-text.ts",
          "src/ui/rich-text-parser.ts",
          "src/core/puzzles-queries.ts",
          "src/core/puzzles-goals.ts",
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
      },
    );
  },
);
