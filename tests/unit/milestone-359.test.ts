import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import {
  encoreJournalSummary,
  recordEncoreVictory,
  type EncoreRecord,
} from "../../src/core/encore";
import { setInkVariables } from "../../src/core/ink";
import * as journalEncore from "../../src/ui/journal-encore";
import * as journalEncoreArt from "../../src/ui/journal-encore-art";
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

describe("Milestone 357: 16-Boss 4x4 Dream Encore Trophy Gallery & Filter Pills", () => {
  it("steps EncoreCaseFilter circularly forward and backward across all 3 pills", () => {
    expect(journalEncore.ENCORE_CASE_FILTERS).toEqual(["all", "earned", "unclaimed"]);

    expect(journalEncore.stepEncoreCaseFilter("all", 1)).toBe("earned");
    expect(journalEncore.stepEncoreCaseFilter("earned", 1)).toBe("unclaimed");
    expect(journalEncore.stepEncoreCaseFilter("unclaimed", 1)).toBe("all");

    expect(journalEncore.stepEncoreCaseFilter("all", -1)).toBe("unclaimed");
    expect(journalEncore.stepEncoreCaseFilter("unclaimed", -1)).toBe("earned");
    expect(journalEncore.stepEncoreCaseFilter("earned", -1)).toBe("all");
  });

  it("filters all 16 content/encore.json bosses across 0 earned, 5 earned, and 16/16", () => {
    const { world, fixtures } = loadContent();
    const bosses = world.encore?.bosses ?? [];
    expect(bosses).toHaveLength(16);

    const fixture = fixtures.plaza;
    if (fixture === undefined) throw new Error("Missing plaza fixture");
    const base = createState(world, fixture, 1);
    const revealedInk = setInkVariables(base.ink, { milo_revealed: true });

    // 0 earned
    const emptySummary = encoreJournalSummary(world, { ...base, ink: revealedInk });
    expect(emptySummary.entries).toHaveLength(16);
    expect(journalEncore.filterEncoreCaseBosses(emptySummary.entries, "all")).toHaveLength(16);
    expect(journalEncore.filterEncoreCaseBosses(emptySummary.entries, "earned")).toHaveLength(0);
    expect(journalEncore.filterEncoreCaseBosses(emptySummary.entries, "unclaimed")).toHaveLength(
      16,
    );

    // Partial: 5 earned
    const earnedIds = [
      "arcade-keeper",
      "lifeguard",
      "lodge-keeper",
      "mill-keeper",
      "dream-stag",
    ] as const;
    let partialRecord: EncoreRecord | undefined;
    for (const id of earnedIds) {
      const boss = bosses.find((entry) => entry.critterId === id);
      if (boss !== undefined) {
        partialRecord = recordEncoreVictory(partialRecord, boss, ["brisk-breeze", "pure-heart"]);
      }
    }
    const partialSummary = encoreJournalSummary(world, {
      ...base,
      ink: revealedInk,
      encore: partialRecord,
    });
    const partialAll = journalEncore.filterEncoreCaseBosses(partialSummary.entries, "all");
    const partialEarned = journalEncore.filterEncoreCaseBosses(partialSummary.entries, "earned");
    const partialOpen = journalEncore.filterEncoreCaseBosses(partialSummary.entries, "unclaimed");
    expect(partialAll).toHaveLength(16);
    expect(partialAll).not.toBe(partialSummary.entries);
    expect(partialEarned.map((entry) => entry.id)).toEqual([...earnedIds]);
    expect(partialOpen).toHaveLength(11);
    expect(partialOpen.every((entry) => !entry.won)).toBe(true);

    // 16/16 complete
    let fullRecord: EncoreRecord | undefined;
    for (const boss of bosses) {
      fullRecord = recordEncoreVictory(fullRecord, boss, [
        "brisk-breeze",
        "windup-surge",
        "pure-heart",
      ]);
    }
    const fullSummary = encoreJournalSummary(world, {
      ...base,
      ink: revealedInk,
      encore: fullRecord,
    });
    expect(journalEncore.filterEncoreCaseBosses(fullSummary.entries, "all")).toHaveLength(16);
    expect(journalEncore.filterEncoreCaseBosses(fullSummary.entries, "earned")).toHaveLength(16);
    expect(journalEncore.filterEncoreCaseBosses(fullSummary.entries, "unclaimed")).toHaveLength(0);

    // Also accepts `{ trophyWon: boolean }` shape directly.
    const trophyViewSample = [
      { id: "a", trophyWon: true },
      { id: "b", trophyWon: false },
      { id: "c", trophyWon: true },
    ];
    expect(journalEncore.filterEncoreCaseBosses(trophyViewSample, "earned")).toEqual([
      { id: "a", trophyWon: true },
      { id: "c", trophyWon: true },
    ]);
    expect(journalEncore.filterEncoreCaseBosses(trophyViewSample, "unclaimed")).toEqual([
      { id: "b", trophyWon: false },
    ]);
  });

  it("enforces zero-cycle art split, ARIA 1.2, zero-sticky-hover & <=520 line caps", () => {
    // Reference-identical re-exports and zero circular imports.
    expect(journalEncore.HEADER_TROPHY_MARKUP).toBe(journalEncoreArt.HEADER_TROPHY_MARKUP);
    expect(journalEncore.trophyEmblemMarkup).toBe(journalEncoreArt.trophyEmblemMarkup);
    expect(journalEncore.stepEncoreCaseFilter).toBe(journalEncoreArt.stepEncoreCaseFilter);
    expect(journalEncore.filterEncoreCaseBosses).toBe(journalEncoreArt.filterEncoreCaseBosses);

    const artSrc = readFileSync("src/ui/journal-encore-art.ts", "utf8");
    expect(artSrc).not.toMatch(/from\s+["']\.\/journal-encore["']/);
    expect(artSrc).not.toMatch(/<text\b/i);

    const encoreSrc = readFileSync("src/ui/journal-encore.ts", "utf8");
    expect(encoreSrc).toContain('setAttribute(filterBar, "role", "group")');
    expect(encoreSrc).toContain(
      'setAttribute(filterBar, "aria-label", "Filter Encore trophies")',
    );
    expect(encoreSrc).toContain('setAttribute(filterBtns[key], "data-encore-filter", key)');
    expect(encoreSrc).toContain('setAttribute(filterBtns[key], "aria-pressed"');
    expect(encoreSrc).toContain("modalDigitIndex(event, ENCORE_CASE_FILTERS.length)");
    expect(encoreSrc).toContain("BracketLeft");
    expect(encoreSrc).toContain("BracketRight");
    expect(encoreSrc).not.toMatch(/<text\b/i);

    const encoreCss = readFileSync("src/ui/journal-encore.css", "utf8");
    expect(encoreCss).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(encoreCss).toContain(".journal-encore-filter:focus-visible");
    expect(encoreCss).toContain("outline: 3px solid #6b9e56;");
    expect(encoreCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(encoreCss).toContain(":root[data-touch=\"on\"] .journal-encore-filter");
    expect(encoreCss).toContain("min-height: 44px;");

    // Vite chunk routing.
    expect(routeModule("/repo/src/ui/journal-encore.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-encore-art.ts")).toBe("ui-journal-modals");

    // Line budgets.
    expect(lineCount("src/ui/journal-encore.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-encore-art.ts")).toBeLessThan(140);
    expect(lineCount("src/ui/journal-encore.css")).toBeLessThan(420);

    for (const file of listTsFiles("src")) {
      if (file.endsWith("types.ts")) continue;
      const lines = lineCount(file);
      expect(lines, `${file} exceeds <=520 line cap (${lines})`).toBeLessThanOrEqual(520);
    }
  });
});
