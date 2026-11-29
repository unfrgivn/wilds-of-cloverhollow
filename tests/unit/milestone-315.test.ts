import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scores } from "../../src/platform/scores";
import { frontierScores } from "../../src/platform/scores-frontier";
import {
  frontierScores as reexportedFrontier,
  wildsScores,
} from "../../src/platform/scores-wilds";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 315: scores-frontier.ts Split & PR #60 Seeded-RNG E2E Closure", () => {
  it("re-exports all 5 frontier tracks identically across frontier, wilds, and scores", () => {
    expect(reexportedFrontier).toBe(frontierScores);
    expect(Object.keys(frontierScores)).toEqual(["hills", "sanctuary", "bay", "pass", "cavern"]);
    expect(Object.keys(wildsScores)).toHaveLength(10);

    for (const key of ["hills", "sanctuary", "bay", "pass", "cavern"] as const) {
      expect(wildsScores[key]).toBe(frontierScores[key]);
      expect(scores[key]).toBe(frontierScores[key]);
    }
    for (const key of ["woods", "enchanted", "enchanted-calm", "battle", "boss"] as const) {
      expect(scores[key]).toBe(wildsScores[key]);
    }
  });

  it("keeps zero circular imports, routes to audio-scores, and meets line budgets", () => {
    const frontierSrc = readFileSync("src/platform/scores-frontier.ts", "utf8");
    expect(frontierSrc).not.toMatch(/from\s+["']\.\/scores-wilds["']/);
    expect(frontierSrc).not.toMatch(/from\s+["']\.\/scores["']/);

    expect(routeModule("/repo/src/platform/scores-frontier.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/platform/scores-wilds.ts")).toBe("audio-scores");

    expect(lineCount("src/platform/scores-wilds.ts")).toBeLessThan(420);
    expect(lineCount("src/platform/scores-frontier.ts")).toBeLessThan(410);
  });
});
