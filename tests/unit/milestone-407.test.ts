import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stepGridCardIndex } from "../../src/ui/journal-nav";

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
  "Milestone 407: 100% 10-of-10 Journal 2D Grid stepGridCardIndex & Global <=450 src/ Gate (E19DL)",
  () => {
    it("unifies 100% (10 of 10) Journal 2D card-grid modals onto stepGridCardIndex", () => {
      const modals: readonly [string, number][] = [
        ["src/ui/journal-chronicle.ts", 339],
        ["src/ui/journal-encore.ts", 264],
        ["src/ui/journal-ribbons.ts", 319],
        ["src/ui/journal-hearts.ts", 259],
        ["src/ui/journal-gems-ledger.ts", 309],
        ["src/ui/journal-arcade.ts", 299],
        ["src/ui/journal-world-atlas.ts", 319],
        ["src/ui/journal-postcards.ts", 344],
        ["src/ui/journal-jukebox.ts", 359],
        ["src/ui/journal-skill-book.ts", 339],
      ];

      expect(modals).toHaveLength(10);
      for (const [file, maxLines] of modals) {
        const src = readFileSync(file, "utf8");
        expect(lineCount(file), `${file} exceeds ${maxLines}`).toBeLessThanOrEqual(maxLines);
        expect(src, `${file} must import stepGridCardIndex from ./journal-nav`).toContain(
          "stepGridCardIndex",
        );
        expect(src, `${file} must invoke stepGridCardIndex(`).toMatch(/stepGridCardIndex\(/);
        expect(src, `${file} must not retain negative-modulo ArrowUp ternaries`).not.toMatch(
          /\(\s*idx\s*-\s*(?:cols|stepCols|2|3|4|5)\s*\+\s*len\s*\)\s*%\s*len/,
        );
      }

      // Direct regression checks for Postcard Scrapbook (3-col, 1–2 postcards) &
      // Soundtrack Album Favorites / Skill Book (2-col, 1 card) ArrowUp wrap-around:
      expect(stepGridCardIndex(0, 2, "ArrowUp", 3)).toBe(1);
      expect(stepGridCardIndex(1, 2, "ArrowUp", 3)).toBe(0);
      expect(stepGridCardIndex(0, 1, "ArrowUp", 3)).toBe(0);
      expect(Object.is(stepGridCardIndex(0, 1, "ArrowUp", 2), 0)).toBe(true);
      expect(stepGridCardIndex(0, 1, "ArrowDown", 2)).toBe(0);
    });

    it("enforces historic 100% global <=450-line src/ architecture gate across all modules", () => {
      expect(lineCount("src/render/battle-choreography.ts")).toBeLessThanOrEqual(448);
      expect(lineCount("src/platform/music.ts")).toBeLessThanOrEqual(448);
      expect(lineCount("src/render/npc-life.ts")).toBeLessThanOrEqual(448);
      expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
      expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
      expect(lineCount("src/ui/journal-skill-book.ts")).toBeLessThan(340);

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(480);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }

      const touchedFiles = [
        "src/ui/journal-postcards.ts",
        "src/ui/journal-jukebox.ts",
        "src/ui/journal-skill-book.ts",
        "src/render/battle-choreography.ts",
        "src/platform/music.ts",
        "src/render/npc-life.ts",
      ];
      for (const file of touchedFiles) {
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
    });
  },
);
