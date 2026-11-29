import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  encoreJournalSummary,
  evaluatePartySkillBook,
  heartToHeartSummary,
  journalKeepsakes,
  starGemsFound,
  treasuresSummary,
} from "../../src/core";
import { evaluateExpansionMastery } from "../../src/core/ribbons";
import { evaluateStoryChronicleWithHint } from "../../src/core/story-chronicle";
import type { JournalFieldNoteSource } from "../../src/ui/journal-field-note-data";
import {
  createTreasuresMasteryBar,
  evaluateTreasuresMastery,
} from "../../src/ui/journal-treasures-mastery";
import { stripComments } from "../../tools/purity";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const festivalFixture = fixtures["festival"];
if (festivalFixture === undefined) {
  throw new Error("Missing required festival fixture");
}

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

function makeStickers(ownedCount: number, totalCount: number): JournalFieldNoteSource["stickers"] {
  return Array.from({ length: totalCount }, (_, index) => ({
    id: `sticker-${index}`,
    name: `Sticker ${index}`,
    owned: index < ownedCount,
    image: null,
  }));
}

describe("Milestone 386: Field Treasures Live Valley Completion Passport Mastery Bar", () => {
  it("returns null on empty minimal fixtures and hides Encore pre-finale", () => {
    expect(typeof createTreasuresMasteryBar).toBe("function");
    expect(evaluateTreasuresMastery({ stickers: [] })).toBeNull();
    expect(
      evaluateTreasuresMastery({
        stickers: [],
        encoreSummary: { unlocked: false, earned: 0, total: 16, entries: [] },
      }),
    ).toBeNull();

    const preFinaleView: JournalFieldNoteSource = {
      stickers: makeStickers(10, 36),
      stickersOwned: 10,
      stickersTotal: 36,
      gems: { found: 3, total: 7 },
      members: [{ id: "fae" }, { id: "maddie" }, { id: "sue" }, { id: "jordan" }],
      keepsakes: [
        {
          id: "star-whistle",
          name: "Golden Whistle",
          source: "Star-Line Bus",
          displaySpot: "Desk",
          memory: "Earned on the bus.",
          owned: true,
        },
      ],
      skillBook: { learnedTotal: 9, totalSkills: 20, actors: [] },
      chronicle: {
        questsDone: 2,
        questsTotal: 8,
        cluesFound: 2,
        cluesTotal: 5,
        mysterySolved: false,
        scenesSeen: 5,
        scenesTotal: 26,
        quests: [],
        clues: [],
        scenes: [],
        puzzles: { solvedCount: 4, totalCount: 37, complete: false, entries: [] },
      },
      puzzlesSolved: 4,
      encoreSummary: { unlocked: false, earned: 0, total: 16, entries: [] },
    };

    const summary = evaluateTreasuresMastery(preFinaleView);
    expect(summary).not.toBeNull();
    expect(summary?.pillars.map((p) => p.id)).toEqual([
      "stickers",
      "gems",
      "ribbons",
      "skills",
      "puzzles",
    ]);
    // Ribbons earned: first-friend (10 stickers), party-reunited (sue+jordan),
    // star-line-explorer (star-whistle), puzzle-solver (4 puzzles) = 4/20.
    expect(summary?.pillars).toEqual([
      { id: "stickers", label: "Stickers", owned: 10, total: 36, complete: false },
      { id: "gems", label: "Star Gems", owned: 3, total: 7, complete: false },
      { id: "ribbons", label: "Ribbons", owned: 4, total: 20, complete: false },
      { id: "skills", label: "Skills", owned: 9, total: 20, complete: false },
      { id: "puzzles", label: "Puzzles", owned: 4, total: 37, complete: false },
    ]);
    // 10 + 3 + 4 + 9 + 4 = 30 of 36 + 7 + 20 + 20 + 37 = 120 => exact 25%.
    expect(summary?.owned).toBe(30);
    expect(summary?.total).toBe(120);
    expect(summary?.percent).toBe(25);
    expect(summary?.complete).toBe(false);
  });

  it("includes Encore post-finale and reaches 100% Valley Legend on all 6 pillars", () => {
    const allKeepsakeIds = [
      "star-whistle",
      "clover-wreath",
      "loft-sketch",
      "aurora-rubbing",
      "shell-shard",
    ] as const;
    const fullView: JournalFieldNoteSource = {
      stickers: makeStickers(36, 36),
      stickersOwned: 36,
      stickersTotal: 36,
      prizesOwned: 13,
      prizesTotal: 13,
      fish: Array.from({ length: 6 }, (_, i) => ({
        id: `fish-${i}`,
        name: `Fish ${i}`,
        image: null,
        owned: true,
        rare: false,
        coins: 5,
        snacks: 0,
        blurb: "",
      })),
      keepsakes: allKeepsakeIds.map((id) => ({
        id,
        name: id,
        source: "Valley",
        displaySpot: "Shelf",
        memory: "Memory",
        owned: true,
      })),
      gems: { found: 7, total: 7 },
      members: [{ id: "fae" }, { id: "maddie" }, { id: "sue" }, { id: "jordan" }],
      arcadeRecords: { taco: 25 },
      heartToHeartsCompleted: 6,
      encoreTrophies: 16,
      decorCount: 2,
      puzzlesSolved: 37,
      expansionMastery: { act1: 2, act2: 2, act3: 2, act4: true },
      valleyComplete: true,
      skillBook: { learnedTotal: 20, totalSkills: 20, actors: [] },
      chronicle: {
        questsDone: 8,
        questsTotal: 8,
        cluesFound: 5,
        cluesTotal: 5,
        mysterySolved: true,
        scenesSeen: 26,
        scenesTotal: 26,
        quests: [],
        clues: [],
        scenes: [],
        puzzles: { solvedCount: 37, totalCount: 37, complete: true, entries: [] },
      },
      encoreSummary: { unlocked: true, earned: 16, total: 16, entries: [] },
    };

    const full = evaluateTreasuresMastery(fullView);
    expect(full).not.toBeNull();
    expect(full?.pillars.map((p) => p.id)).toEqual([
      "stickers",
      "gems",
      "ribbons",
      "skills",
      "puzzles",
      "encore",
    ]);
    expect(full?.pillars.every((p) => p.complete)).toBe(true);
    expect(full?.owned).toBe(36 + 7 + 20 + 20 + 37 + 16);
    expect(full?.total).toBe(36 + 7 + 20 + 20 + 37 + 16);
    expect(full?.percent).toBe(100);
    expect(full?.complete).toBe(true);

    // Also evaluate directly against live core state (festival fixture).
    const festivalState = createState(world, festivalFixture);
    const liveView: JournalFieldNoteSource = {
      stickers: world.stickers.catalogue.map((entry) => ({
        id: entry.id,
        name: entry.name,
        owned: festivalState.stickers.includes(entry.id),
        image: null,
      })),
      stickersOwned: festivalState.stickers.length,
      stickersTotal: world.stickers.catalogue.length,
      keepsakes: journalKeepsakes(world, festivalState),
      gems: starGemsFound(world, festivalState),
      treasures: treasuresSummary(world, festivalState),
      chronicle: evaluateStoryChronicleWithHint(world, festivalState),
      skillBook: evaluatePartySkillBook(world, festivalState),
      heartToHearts: heartToHeartSummary(world, festivalState),
      encoreSummary: encoreJournalSummary(world, festivalState),
      expansionMastery: evaluateExpansionMastery(world, festivalState),
      members: [{ id: "fae" }, ...festivalState.party.map((m) => ({ id: m.id }))],
    };
    const liveSummary = evaluateTreasuresMastery(liveView);
    expect(liveSummary).not.toBeNull();
    expect(liveSummary?.pillars.length).toBe(6);
    expect(liveSummary?.percent).toBeGreaterThan(0);
    expect(liveSummary?.percent).toBeLessThan(100);
    expect(liveSummary?.complete).toBe(false);
  });

  it("enforces zero cycles, ui-journal-modals chunk, ARIA 1.2, CSS, col & line gates", () => {
    expect(routeModule("/repo/src/ui/journal-treasures-mastery.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-treasures-card.ts")).toBe("ui-journal-modals");

    const masteryTs = readFileSync("src/ui/journal-treasures-mastery.ts", "utf8");
    const masteryCss = readFileSync("src/ui/journal-treasures-mastery.css", "utf8");
    const cardTs = readFileSync("src/ui/journal-treasures-card.ts", "utf8");

    expect(masteryTs).not.toMatch(/from\s+["']\.\/journal-treasures-card["']/);
    expect(masteryTs).not.toMatch(/from\s+["']\.\/journal-field-note["']/);
    expect(masteryTs).toContain('setAttribute(track, "role", "progressbar");');
    expect(masteryTs).toContain('setAttribute(pct, "aria-live", "polite");');
    expect(masteryTs).toContain('setAttribute(pct, "aria-atomic", "true");');
    expect(masteryTs).toContain('setAttribute(pillarsRow, "role", "list");');
    expect(masteryTs).toContain('setAttribute(chip, "role", "listitem");');
    expect(masteryTs).toContain("★ 100% VALLEY LEGEND!");
    expect(masteryTs).toContain("preloadPortraitMedallions");
    expect(stripComments(masteryTs).toLowerCase()).not.toContain("<text");

    expect(cardTs).toContain(
      'import { createTreasuresMasteryBar } from "./journal-treasures-mastery";',
    );
    expect(cardTs).toContain("masteryBar.sync(view);");

    for (const file of [
      "src/ui/journal-treasures-mastery.ts",
      "src/ui/journal-treasures-card.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} has any or non-const as`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of src.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    expect(masteryCss).toContain(".journal-treasures-mastery");
    expect(masteryCss).toContain(".journal-treasures-mastery.is-complete");
    expect(masteryCss).toContain(".journal-mastery-fill");
    expect(masteryCss).toContain(".journal-mastery-pillars");
    expect(masteryCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(masteryCss).toContain(":focus-visible");
    expect(masteryCss).toContain("#6b9e56");
    expect(masteryCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(masteryCss).toContain(':root[data-reduced-motion="on"]');
    expect(masteryCss).toContain("-webkit-touch-callout: none;");
    expect(masteryCss).toContain("@media (max-height: 500px)");

    expect(lineCount("src/ui/journal-treasures-mastery.ts")).toBeLessThan(170);
    expect(lineCount("src/ui/journal-treasures-mastery.css")).toBeLessThan(120);
    expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);

    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 480 lines (got ${lines})`).toBeLessThanOrEqual(480);
    }
    for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
    }
  });
});
