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
  "Milestone 404: Atlas 2D Grid Keyboard Navigation & 100% Global <=455-Line src/ Gate (E19DJ)",
  () => {
    it("steps 2D grid indices cleanly across 2-col and 3-col grids, edges, and empty sets", () => {
      // Empty / invalid counts and unknown keys return null.
      expect(stepGridCardIndex(-1, 0, "ArrowRight", 2)).toBeNull();
      expect(stepGridCardIndex(0, 0, "Home", 2)).toBeNull();
      expect(stepGridCardIndex(0, -3, "End", 2)).toBeNull();
      expect(stepGridCardIndex(0, 6, "Enter", 2)).toBeNull();
      expect(stepGridCardIndex(0, 6, "PageDown", 2)).toBeNull();

      // Home and End jump directly to first and last card.
      expect(stepGridCardIndex(-1, 8, "Home", 2)).toBe(0);
      expect(stepGridCardIndex(5, 8, "Home", 2)).toBe(0);
      expect(stepGridCardIndex(-1, 8, "End", 2)).toBe(7);
      expect(stepGridCardIndex(2, 8, "End", 2)).toBe(7);

      // Initial -1 start semantics.
      expect(stepGridCardIndex(-1, 6, "ArrowRight", 2)).toBe(0);
      expect(stepGridCardIndex(-1, 6, "ArrowDown", 2)).toBe(0);
      expect(stepGridCardIndex(-1, 6, "ArrowLeft", 2)).toBe(5);
      expect(stepGridCardIndex(-1, 6, "ArrowUp", 2)).toBe(5);

      // 2-column grid wrap-around (6 items: rows [0,1], [2,3], [4,5]).
      expect(stepGridCardIndex(0, 6, "ArrowRight", 2)).toBe(1);
      expect(stepGridCardIndex(5, 6, "ArrowRight", 2)).toBe(0);
      expect(stepGridCardIndex(0, 6, "ArrowLeft", 2)).toBe(5);
      expect(stepGridCardIndex(3, 6, "ArrowLeft", 2)).toBe(2);
      expect(stepGridCardIndex(1, 6, "ArrowDown", 2)).toBe(3);
      expect(stepGridCardIndex(4, 6, "ArrowDown", 2)).toBe(0);
      expect(stepGridCardIndex(5, 6, "ArrowDown", 2)).toBe(1);
      expect(stepGridCardIndex(3, 6, "ArrowUp", 2)).toBe(1);
      expect(stepGridCardIndex(0, 6, "ArrowUp", 2)).toBe(4);
      expect(stepGridCardIndex(1, 6, "ArrowUp", 2)).toBe(5);

      // 3-column grid wrap-around (7 items) and small count where cols > count.
      expect(stepGridCardIndex(1, 7, "ArrowDown", 3)).toBe(4);
      expect(stepGridCardIndex(5, 7, "ArrowDown", 3)).toBe(1);
      expect(stepGridCardIndex(4, 7, "ArrowUp", 3)).toBe(1);
      expect(stepGridCardIndex(1, 7, "ArrowUp", 3)).toBe(5);
      expect(stepGridCardIndex(0, 1, "ArrowUp", 2)).toBe(0);
      expect(stepGridCardIndex(0, 2, "ArrowUp", 3)).toBe(1);
    });

    it("wires stepGridCardIndex into World Explorer Atlas Grid mode under <320 lines", () => {
      const atlasSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
      expect(lineCount("src/ui/journal-world-atlas.ts")).toBeLessThan(320);
      expect(lineCount("src/ui/journal-nav.ts")).toBeLessThanOrEqual(455);

      expect(atlasSrc).toContain("stepGridCardIndex");
      const gridIdx = atlasSrc.indexOf("if (isModalDismissKey(event)) { stop(); close();");
      expect(gridIdx).toBeGreaterThan(-1);
      const gridBlock = atlasSrc.slice(gridIdx);
      expect(gridBlock).toContain(
        '["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)',
      );
      expect(gridBlock).toContain(
        '.journal-world-atlas-item[data-revealed="true"][tabindex="0"]',
      );
      expect(gridBlock).toContain("stepGridCardIndex(cur, cards.length, key, 2)");
    });

    it("enforces permanent 100% global <=455-line src/ architecture gate & lint hygiene", () => {
      const nonTypesFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(nonTypesFiles.length).toBeGreaterThanOrEqual(479);
      for (const file of nonTypesFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
      }

      const trimmedBudgets: readonly [string, number][] = [
        ["src/platform/scores-town.ts", 452],
        ["src/shell/title-flow.ts", 452],
        ["src/platform/scores-expansion.ts", 452],
        ["src/main.ts", 452],
        ["src/core/battle-formations-data.ts", 452],
        ["src/ui/journal-nav.ts", 452],
        ["src/ui/journal-world-atlas.ts", 319],
      ];
      for (const [file, maxLines] of trimmedBudgets) {
        expect(lineCount(file), `${file} exceeds ${maxLines}`).toBeLessThanOrEqual(maxLines);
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
