import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as puzzles from "../../src/core/puzzles";
import * as puzzlesPrism from "../../src/core/puzzles-prism";
import * as puzzlesQueries from "../../src/core/puzzles-queries";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 317: W3C ARIA 1.2 Valid-Role Closure & Pure puzzles-prism.ts Split", () => {
  it("enforces explicit ARIA role on every generic div/span carrying aria-label in src/ui/", () => {
    const uiFiles = readdirSync("src/ui")
      .filter((file) => file.endsWith(".ts"))
      .sort();
    const missingRole: string[] = [];

    for (const file of uiFiles) {
      const fullPath = join("src/ui", file);
      const src = readFileSync(fullPath, "utf8");
      const declRe = new RegExp(
        '(?:const|let)\\s+(\\w+)\\s*=\\s*' +
          '(?:document\\.createElement|element|hiddenEl)\\(\\s*"(div|span)"',
        "g",
      );
      const genericVars = new Map<string, { tag: string; line: number }>();
      for (const match of src.matchAll(declRe)) {
        const name = match[1];
        const tag = match[2];
        if (name === undefined || tag === undefined || match.index === undefined) continue;
        const line = src.slice(0, match.index).split("\n").length;
        genericVars.set(name, { tag, line });
      }

      for (const [name, info] of genericVars) {
        const ariaRe = new RegExp(
          `(?:\\b${name}\\.setAttribute\\(\\s*"aria-label"|` +
            `setAttribute\\(\\s*(?:\\w+\\.)?${name}\\s*,\\s*"aria-label")`,
        );
        if (!ariaRe.test(src)) continue;
        const roleRe = new RegExp(
          `(?:\\b${name}\\.setAttribute\\(\\s*"role"|` +
            `setAttribute\\(\\s*(?:\\w+\\.)?${name}\\s*,\\s*"role"|` +
            `setAttrs\\(\\s*${name}\\s*,\\s*\\{[^}]*role:)`,
        );
        if (!roleRe.test(src)) {
          missingRole.push(`${fullPath}:${info.line} <${info.tag}> ${name}`);
        }
      }
    }

    expect(missingRole).toEqual([]);
  });

  it("sets explicit W3C ARIA 1.2 roles across all closed generic UI badges & groups", () => {
    const expectedSnippets: readonly [string, string][] = [
      ["src/ui/battle-meters.ts", 'setAttribute(portraits, "role", "group");'],
      ["src/ui/battle-meters.ts", 'setAttribute(card, "role", "group");'],
      ["src/ui/battle-status-reward.ts", 'pill.setAttribute("role", "status");'],
      ["src/ui/claw.ts", 'box.setAttribute("role", "img");'],
      ["src/ui/encore-shrine.ts", 'starsRow.setAttribute("role", "img");'],
      ["src/ui/flute-wheel.ts", 'clue.setAttribute("role", "img");'],
      ["src/ui/journal-arcade.ts", 'setAttribute(stars, "role", "img");'],
      ["src/ui/journal-camp.ts", 'treatsStrip.setAttribute("role", "group");'],
      ["src/ui/journal-jukebox-card.ts", 'setAttribute(favTag, "role", "img");'],
      ["src/ui/journal-map-helpers.ts", 'badge.setAttribute("role", "img");'],
      ["src/ui/journal-map.ts", 'star.setAttribute("role", "img");'],
      ["src/ui/journal-map.ts", 'setAttribute(stop, "role", "img");'],
      ["src/ui/journal-shelves.ts", 'unknown.setAttribute("role", "img");'],
      ["src/ui/save-bookmarks-card.ts", 'setAttribute(party, "role", "group");'],
      ["src/ui/save-bookmarks-card.ts", 'setAttribute(wrap, "role", "img");'],
      ["src/ui/skee.ts", 'balls.setAttribute("role", "img");'],
      ["src/ui/sticker.ts", 'advance.setAttribute("role", "img");'],
      ["src/ui/touch-controls.ts", 'root.setAttribute("role", "group");'],
    ];

    for (const [file, snippet] of expectedSnippets) {
      expect(readFileSync(file, "utf8")).toContain(snippet);
    }
  });

  it("extracts pure zero-cycle puzzles-prism.ts with identical re-exports and line budgets", () => {
    const prismSrc = readFileSync("src/core/puzzles-prism.ts", "utf8");
    expect(prismSrc).not.toMatch(/from\s+["']\.\/puzzles-queries["']/);
    expect(prismSrc).not.toMatch(/from\s+["']\.\/puzzles["']/);
    expect(prismSrc).not.toMatch(/from\s+["']\.\/puzzles-lasso["']/);

    expect(puzzlesQueries.directionVector).toBe(puzzlesPrism.directionVector);
    expect(puzzlesQueries.facingBetween).toBe(puzzlesPrism.facingBetween);
    expect(puzzlesQueries.rotateOrientation).toBe(puzzlesPrism.rotateOrientation);
    expect(puzzlesQueries.reflectDirection).toBe(puzzlesPrism.reflectDirection);
    expect(puzzlesQueries.pushablePosition).toBe(puzzlesPrism.pushablePosition);
    expect(puzzlesQueries.mirrorOrientation).toBe(puzzlesPrism.mirrorOrientation);
    expect(puzzlesQueries.tracePrismBeams).toBe(puzzlesPrism.tracePrismBeams);
    expect(puzzlesQueries.DEFAULT_PUSHABLE_RADIUS).toBe(puzzlesPrism.DEFAULT_PUSHABLE_RADIUS);
    expect(puzzlesQueries.DEFAULT_LANTERN_RANGE).toBe(puzzlesPrism.DEFAULT_LANTERN_RANGE);
    expect(puzzles.tracePrismBeams).toBe(puzzlesPrism.tracePrismBeams);

    expect(lineCount("src/core/puzzles-queries.ts")).toBeLessThan(510);
    expect(lineCount("src/core/puzzles-prism.ts")).toBeLessThan(360);
  });
});
