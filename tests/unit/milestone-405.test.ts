import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import * as roam from "../../src/core/roam";
import * as roamInteract from "../../src/core/roam-interact";
import { stepGridCardIndex } from "../../src/ui/journal-nav";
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
  "Milestone 405: Filtered-Grid ArrowUp Fix via stepGridCardIndex & <=450 Core/UI Gates (E19DK)",
  () => {
    it("never returns a negative index when count < cols across ArrowUp & all grid keys", () => {
      const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"] as const;

      // Exhaustive regression matrix for count < cols across 2..5 column grids.
      for (const cols of [2, 3, 4, 5]) {
        for (let count = 1; count < cols; count += 1) {
          for (let cur = -1; cur < count; cur += 1) {
            for (const key of keys) {
              const next = stepGridCardIndex(cur, count, key, cols);
              expect(next, `cur=${cur} count=${count} cols=${cols} key=${key}`).not.toBeNull();
              expect(next).toBeGreaterThanOrEqual(0);
              expect(next).toBeLessThan(count);
              expect(Object.is(next, -0)).toBe(false);
            }
          }
        }
      }

      // Specific filtered-grid ArrowUp cases that previously yielded negative indices:
      // Merit Ribbons (cols = 5): count = 1..4 from card 0.
      expect(stepGridCardIndex(0, 1, "ArrowUp", 5)).toBe(0);
      expect(stepGridCardIndex(0, 2, "ArrowUp", 5)).toBe(1);
      expect(stepGridCardIndex(0, 3, "ArrowUp", 5)).toBe(1);
      expect(stepGridCardIndex(0, 4, "ArrowUp", 5)).toBe(3);

      // Dream Encore (cols = 4): count = 1..3 from card 0.
      expect(stepGridCardIndex(0, 1, "ArrowUp", 4)).toBe(0);
      expect(stepGridCardIndex(0, 2, "ArrowUp", 4)).toBe(0);
      expect(stepGridCardIndex(0, 3, "ArrowUp", 4)).toBe(2);

      // Chronicle Scenes (cols = 3): count = 1..2 from card 0.
      expect(stepGridCardIndex(0, 1, "ArrowUp", 3)).toBe(0);
      expect(stepGridCardIndex(0, 2, "ArrowUp", 3)).toBe(1);

      // Heart-to-Heart / Star Gems / Valley Games / Atlas (cols = 2): count = 1 from card 0.
      expect(stepGridCardIndex(0, 1, "ArrowUp", 2)).toBe(0);
    });

    it("unifies all 7 Journal 2D grid modals onto stepGridCardIndex with zero legacy math", () => {
      const modals: readonly [string, number][] = [
        ["src/ui/journal-chronicle.ts", 339],
        ["src/ui/journal-encore.ts", 264],
        ["src/ui/journal-ribbons.ts", 319],
        ["src/ui/journal-hearts.ts", 259],
        ["src/ui/journal-gems-ledger.ts", 309],
        ["src/ui/journal-arcade.ts", 299],
        ["src/ui/journal-world-atlas.ts", 319],
      ];

      for (const [file, maxLines] of modals) {
        const src = readFileSync(file, "utf8");
        expect(lineCount(file), `${file} exceeds ${maxLines}`).toBeLessThanOrEqual(maxLines);
        expect(src, `${file} must import stepGridCardIndex from ./journal-nav`).toContain(
          "stepGridCardIndex",
        );
        expect(src, `${file} must invoke stepGridCardIndex(`).toMatch(/stepGridCardIndex\(/);
        expect(src, `${file} must not retain buggy negative-modulo ArrowUp`).not.toMatch(
          /\(\s*idx\s*-\s*(?:cols|stepCols|2)\s*\+\s*len\s*\)\s*%\s*len/,
        );
      }

      const arcadeHelpersSrc = readFileSync("src/ui/journal-arcade-helpers.ts", "utf8");
      expect(arcadeHelpersSrc).not.toContain("stepArcadeCardIndex");
      expect(lineCount("src/ui/journal-arcade-helpers.ts")).toBeLessThan(100);
    });

    it("preserves === re-exports, purity, zero cycles & chunk routing for roam-interact", () => {
      expect(roam.setPieceOut).toBe(roamInteract.setPieceOut);
      expect(roam.presentCritters).toBe(roamInteract.presentCritters);
      expect(roam.battleFoe).toBe(roamInteract.battleFoe);
      expect(roam.touchingCritter).toBe(roamInteract.touchingCritter);
      expect(roam.targetInteractable).toBe(roamInteract.targetInteractable);

      expect(routeModule("/repo/src/core/roam-interact.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/roam.ts")).toBe("core-engine");

      const interactSrc = readFileSync("src/core/roam-interact.ts", "utf8");
      for (const forbidden of [
        /from\s+["']\.\/roam["']/,
        /\bwindow\b/,
        /\bdocument\b/,
        /from\s+["']pixi\.js["']/,
        /\bsetTimeout\b/,
        /\bsetInterval\b/,
        /\bDate\b/,
        /Math\.random/,
      ]) {
        expect(interactSrc, `roam-interact.ts must not match ${forbidden}`).not.toMatch(forbidden);
      }

      // Pure runtime sanity checks on extracted roam-interact functions.
      const { world, fixtures } = loadContent();
      const plaza = fixtures["plaza"] ?? Object.values(fixtures)[0];
      expect(plaza).toBeDefined();
      if (plaza !== undefined) {
        const state = createState(world, plaza);
        expect(Array.isArray(roamInteract.presentCritters(world, state))).toBe(true);
        expect(roamInteract.battleFoe(world, state)).toBeUndefined();
        expect(
          roamInteract.touchingCritter(world, state, state.wild, state.player),
        ).toBeUndefined();
        expect(roamInteract.targetInteractable(world, state)).toBe(
          roam.targetInteractable(world, state),
        );
        const area = world.areas[state.area];
        const firstPiece = area?.critters[0];
        if (firstPiece !== undefined) {
          expect(roamInteract.setPieceOut(world, state, firstPiece)).toBe(
            roam.setPieceOut(world, state, firstPiece),
          );
        }
      }
    });

    it("enforces permanent <=450-line src/core/ & src/ui/ gates + <=455 global src/ gate", () => {
      expect(lineCount("src/core/roam.ts")).toBeLessThan(340);
      expect(lineCount("src/core/roam-interact.ts")).toBeLessThan(150);
      expect(lineCount("src/core/sim.ts")).toBeLessThanOrEqual(450);
      expect(lineCount("src/ui/journal.ts")).toBeLessThanOrEqual(445);

      const coreFiles = listTsFiles("src/core").filter((file) => file !== "src/core/types.ts");
      expect(coreFiles.length).toBeGreaterThanOrEqual(70);
      for (const file of coreFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }

      const uiFiles = listTsFiles("src/ui");
      expect(uiFiles.length).toBeGreaterThanOrEqual(90);
      for (const file of uiFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(480);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
      }

      const touchedFiles = [
        "src/core/roam.ts",
        "src/core/roam-interact.ts",
        "src/core/sim.ts",
        "src/ui/journal.ts",
        "src/ui/journal-chronicle.ts",
        "src/ui/journal-encore.ts",
        "src/ui/journal-encore-art.ts",
        "src/ui/journal-ribbons.ts",
        "src/ui/journal-hearts.ts",
        "src/ui/journal-gems-ledger.ts",
        "src/ui/journal-arcade.ts",
        "src/ui/journal-arcade-helpers.ts",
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
