import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scores } from "../../src/platform/scores";
import {
  expansionScores,
  sanctuaryScores as reexportedSanctuary,
} from "../../src/platform/scores-expansion";
import { sanctuaryScores } from "../../src/platform/scores-sanctuary";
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

describe("Milestone 296: Universal [/] Modal Cycling, List/Live ARIA & <880 src/ Gate", () => {
  it("wires [/] filter cycling, aria-atomic, and list/listitem ARIA in Soundtrack Album", () => {
    const jukeboxSrc = readFileSync("src/ui/journal-jukebox.ts", "utf8");
    const cardSrc = readFileSync("src/ui/journal-jukebox-card.ts", "utf8");

    expect(jukeboxSrc).toContain('countPill.setAttribute("aria-live", "polite");');
    expect(jukeboxSrc).toContain('countPill.setAttribute("aria-atomic", "true");');
    expect(jukeboxSrc).toContain('grid.setAttribute("role", "list");');
    expect(cardSrc).toContain('setAttribute(btn, "role", "listitem");');

    expect(jukeboxSrc).toContain('key === "[" || event.code === "BracketLeft"');
    expect(jukeboxSrc).toContain('key === "]" || event.code === "BracketRight"');
    expect(jukeboxSrc).toContain("applyFilter(target.id, true);");
    expect(jukeboxSrc).toContain("target.btn.focus({ preventScroll: true });");

    expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
  });

  it("wires [/] frame cycling, aria-atomic, and list/listitem ARIA in Postcard Scrapbook", () => {
    const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");

    expect(postcardsSrc).toContain(
      'import { stepPostcardFrame } from "../platform/postcard-frames";',
    );
    expect(postcardsSrc).toContain('countPill.setAttribute("aria-live", "polite");');
    expect(postcardsSrc).toContain('countPill.setAttribute("aria-atomic", "true");');
    expect(postcardsSrc).toContain('setAttribute(grid, "role", "list");');
    expect(postcardsSrc).toContain('setAttribute(lbPos, "aria-live", "polite");');
    expect(postcardsSrc).toContain('setAttribute(lbPos, "aria-atomic", "true");');
    expect(postcardsSrc).toContain('setAttribute(lbStatus, "aria-live", "polite");');
    expect(postcardsSrc).toContain('setAttribute(lbStatus, "aria-atomic", "true");');
    expect(postcardsSrc).toContain('setAttribute(btn, "role", "listitem");');

    expect(postcardsSrc).toContain('key === "[" || event.code === "BracketLeft"');
    expect(postcardsSrc).toContain('key === "]" || event.code === "BracketRight"');
    expect(postcardsSrc).toContain("stepTab(frameDelta)");
    expect(postcardsSrc).toContain("stepPostcardFrame(d)");
    expect(postcardsSrc).toContain("if (selectedId === null)");
    expect(postcardsSrc).toContain(".journal-frame-btn[data-frame-id=");

    expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);
  });

  it("re-exports scores-sanctuary identically, routes audio-scores, & keeps <880 src/ gate", () => {
    expect(reexportedSanctuary).toBe(sanctuaryScores);
    expect(expansionScores.summit).toBe(sanctuaryScores.summit);
    expect(expansionScores.taco).toBe(sanctuaryScores.taco);
    expect(expansionScores.festival).toBe(sanctuaryScores.festival);
    expect(scores.summit).toBe(sanctuaryScores.summit);
    expect(scores.taco).toBe(sanctuaryScores.taco);
    expect(scores.festival).toBe(sanctuaryScores.festival);
    expect(Object.keys(expansionScores)).toHaveLength(7);
    expect(Object.keys(sanctuaryScores)).toEqual(["summit", "taco", "festival"]);

    const sanctuarySrc = readFileSync("src/platform/scores-sanctuary.ts", "utf8");
    expect(sanctuarySrc).not.toMatch(/from\s+["']\.\/scores-expansion["']/);
    expect(routeModule("/repo/src/platform/scores-sanctuary.ts")).toBe("audio-scores");
    expect(routeModule("/repo/src/platform/scores-expansion.ts")).toBe("audio-scores");

    expect(lineCount("src/platform/scores-expansion.ts")).toBeLessThan(480);
    expect(lineCount("src/platform/scores-sanctuary.ts")).toBeLessThan(460);

    const overLimit = collectTsFiles("src")
      .filter((file) => file !== "src/core/types.ts")
      .map((file) => ({ file, lines: lineCount(file) }))
      .filter(({ lines }) => lines >= 880);
    expect(overLimit).toEqual([]);
  });
});
