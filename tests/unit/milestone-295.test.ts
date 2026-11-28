import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scores } from "../../src/platform/scores";
import { townScores, villageScores as reexportedVillage } from "../../src/platform/scores-town";
import { villageScores } from "../../src/platform/scores-village";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...collectTsFiles(full));
    else if (full.endsWith(".ts")) results.push(full);
  }
  return results;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 295: Playground E2E, Touch Skill-Tray RM/Detail, VO & scores-village", () => {
  it("flattens touch .battle-skill-item:active in RM and hides touch .battle-skill-detail", () => {
    const battleCss = readFileSync("src/ui/battle.css", "utf8");
    const mediaRmIdx = battleCss.lastIndexOf("@media (prefers-reduced-motion: reduce)");
    expect(mediaRmIdx).toBeGreaterThan(-1);
    const tailCss = battleCss.slice(mediaRmIdx);

    const mediaBlockMatch =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(tailCss);
    expect(mediaBlockMatch).not.toBeNull();
    const mediaBlock = mediaBlockMatch?.[1] ?? "";
    expect(mediaBlock).toContain(
      ':root[data-touch="on"] .battle-skill-item:active:not([aria-disabled="true"])',
    );
    const mediaTransformRegex = new RegExp(
      ':root\\[data-touch="on"\\] \\.battle-skill-item:active:not\\(\\[aria-disabled="true"\\]\\)' +
        "\\s*\\{\\s*transform:\\s*none;\\s*\\}",
    );
    expect(mediaBlock).toMatch(mediaTransformRegex);

    const afterMedia = tailCss.slice(mediaBlockMatch?.[0].length ?? 0);
    expect(afterMedia).toContain(
      ':root[data-reduced-motion="on"][data-touch="on"]' +
        ' .battle-skill-item:active:not([aria-disabled="true"])',
    );
    const attrTransformRegex = new RegExp(
      ':root\\[data-reduced-motion="on"\\]\\[data-touch="on"\\] ' +
        '\\.battle-skill-item:active:not\\(\\[aria-disabled="true"\\]\\)' +
        "\\s*\\{\\s*transform:\\s*none;\\s*\\}",
    );
    expect(afterMedia).toMatch(attrTransformRegex);

    const polishCss = readFileSync("src/ui/battle-skill-polish.css", "utf8");
    expect(polishCss).toMatch(
      /:root\[data-touch="on"\] \.battle-skill-detail\s*\{\s*display:\s*none;\s*\}/,
    );
  });

  it("enforces Party Skill Book aria-atomic live regions and capitalized actor tab labels", () => {
    const bookSrc = readFileSync("src/ui/journal-skill-book.ts", "utf8");
    expect(bookSrc).toContain('countPill.setAttribute("aria-live", "polite");');
    expect(bookSrc).toContain('countPill.setAttribute("aria-atomic", "true");');
    expect(bookSrc).toContain('footer.setAttribute("aria-live", "polite");');
    expect(bookSrc).toContain('footer.setAttribute("aria-atomic", "true");');
    expect(bookSrc).toContain("Show ${ACTOR_LABELS[id]}'s skills");
    expect(bookSrc).not.toContain("Show ${id} skills");
    for (const [id, label] of [
      ["fae", "Fae"],
      ["maddie", "Maddie"],
      ["sue", "Sue"],
      ["jordan", "Jordan"],
    ] as const) {
      expect(bookSrc).toContain(`${id}: "${label}"`);
    }
  });

  it("re-exports scores-village identically, routes audio-scores, & keeps <=895 headroom", () => {
    expect(reexportedVillage).toBe(villageScores);
    expect(townScores.fishing).toBe(villageScores.fishing);
    expect(townScores.lodge).toBe(villageScores.lodge);
    expect(townScores.clubhouse).toBe(villageScores.clubhouse);
    expect(scores.fishing).toBe(villageScores.fishing);
    expect(scores.lodge).toBe(villageScores.lodge);
    expect(scores.clubhouse).toBe(villageScores.clubhouse);
    expect(Object.keys(townScores)).toHaveLength(10);
    expect(Object.keys(villageScores)).toEqual(["fishing", "lodge", "clubhouse"]);

    const villageSrc = readFileSync("src/platform/scores-village.ts", "utf8");
    expect(villageSrc).not.toMatch(/from\s+["']\.\/scores-town["']/);
    expect(routeModule("/repo/src/platform/scores-village.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/platform/scores-town.ts")).toBe("audio-scores");

    expect(lineCount("src/platform/scores-town.ts")).toBeLessThan(500);
    expect(lineCount("src/platform/scores-village.ts")).toBeLessThan(480);

    const overLimit = collectTsFiles("src")
      .filter((file) => file !== "src/core/types.ts")
      .map((file) => ({ file, lines: lineCount(file) }))
      .filter(({ lines }) => lines > 895);
    expect(overLimit).toEqual([]);
  });
});
