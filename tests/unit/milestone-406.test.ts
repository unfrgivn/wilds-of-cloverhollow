import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as CoreIndex from "../../src/core";
import { xpProgressForXp } from "../../src/core/levels";
import { evaluatePartySkillBook } from "../../src/core/skills";
import type { PartyMember, State } from "../../src/core/types";
import * as SkillBook from "../../src/ui/journal-skill-book";
import * as SkillBookStatus from "../../src/ui/journal-skill-book-status";
import { chunkGroups } from "../../vite.config";

const { world } = loadContent();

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

function makeMember(id: string, xp: number): PartyMember {
  return {
    id,
    x: 0,
    y: 0,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
    xp,
  };
}

describe(
  "Milestone 404: Party Skill Book Live Character Status Sheet & XP Progress Bar",
  () => {
    it("computes xpProgressForXp across 0 XP, mid-level, exact boundary & max level", () => {
      // Re-exported cleanly from src/core/index.ts.
      expect(CoreIndex.xpProgressForXp).toBe(xpProgressForXp);

      // 0 XP -> Lv 1, 0%.
      expect(xpProgressForXp(world.levels, 0)).toEqual({
        level: 1,
        xp: 0,
        currentFloor: 0,
        nextThreshold: 20,
        xpIntoLevel: 0,
        xpSpan: 20,
        xpToNext: 20,
        percent: 0,
        isMaxLevel: false,
      });

      // Negative & fractional XP clamp safely.
      expect(xpProgressForXp(world.levels, -15)).toEqual(xpProgressForXp(world.levels, 0));

      // Mid-level Lv 5 (floor 339, next 562, span 223): 480 XP -> 141/223 (63%), 82 to Lv 6.
      const midLv5 = xpProgressForXp(world.levels, 480.9);
      expect(midLv5).toEqual({
        level: 5,
        xp: 480,
        currentFloor: 339,
        nextThreshold: 562,
        xpIntoLevel: 141,
        xpSpan: 223,
        xpToNext: 82,
        percent: 63,
        isMaxLevel: false,
      });
      expect(SkillBookStatus.formatXpProgressReadout(midLv5)).toBe("141/223 XP · 82 to Lv 6");

      // Exact level boundary (Lv 6 floor = 562, next Lv 7 = 855, span = 293): 0% into new level.
      const exactLv6 = xpProgressForXp(world.levels, 562);
      expect(exactLv6).toEqual({
        level: 6,
        xp: 562,
        currentFloor: 562,
        nextThreshold: 855,
        xpIntoLevel: 0,
        xpSpan: 293,
        xpToNext: 293,
        percent: 0,
        isMaxLevel: false,
      });

      // Max level (Lv 99 floor = 770280) -> isMaxLevel: true, percent: 100, xpToNext: 0.
      const maxFloor = world.levels.thresholds[world.levels.thresholds.length - 1] ?? 0;
      const atMax = xpProgressForXp(world.levels, maxFloor + 50);
      expect(atMax).toEqual({
        level: 99,
        xp: maxFloor + 50,
        currentFloor: maxFloor,
        nextThreshold: null,
        xpIntoLevel: 50,
        xpSpan: 0,
        xpToNext: 0,
        percent: 100,
        isMaxLevel: true,
      });
      expect(SkillBookStatus.formatXpProgressReadout(atMax)).toBe("★ MAX LEVEL");
    });

    it(
      "projects live xpProgress & battle stats for joined actors and omits them for unjoined",
      () => {
      const fullState: Pick<State, "xp" | "party"> = {
        xp: 480, // Fae Lv 5 (63% to Lv 6)
        party: [
          makeMember("maddie", 259), // Maddie Lv 4 (50% to Lv 5)
          makeMember("sue", 410), // Sue Lv 5 (32% to Lv 6)
          makeMember("jordan", 100), // Jordan Lv 3 (23% to Lv 4)
        ],
      };
      const fullBook = evaluatePartySkillBook(world, fullState);
      const byId = new Map(fullBook.actors.map((actor) => [actor.id, actor]));

      expect(byId.get("fae")?.xpProgress).toMatchObject({
        level: 5, xpIntoLevel: 141, xpSpan: 223, xpToNext: 82, percent: 63, isMaxLevel: false,
      });
      expect(byId.get("fae")?.stats).toEqual({
        lifeMax: 6, energyMax: 6, magicMax: 6, power: 28, magic: 2, guard: 0,
      });

      expect(byId.get("maddie")?.xpProgress).toMatchObject({
        level: 4, xpIntoLevel: 80, xpSpan: 160, xpToNext: 80, percent: 50, isMaxLevel: false,
      });
      expect(byId.get("maddie")?.stats).toEqual({
        lifeMax: 5, energyMax: 7, magicMax: 2, power: 31, magic: 1, guard: 0,
      });

      expect(byId.get("sue")?.xpProgress).toMatchObject({
        level: 5, xpIntoLevel: 71, xpSpan: 223, xpToNext: 152, percent: 32, isMaxLevel: false,
      });
      expect(byId.get("sue")?.stats).toEqual({
        lifeMax: 6, energyMax: 5, magicMax: 7, power: 42, magic: 2, guard: 0,
      });

      expect(byId.get("jordan")?.xpProgress).toMatchObject({
        level: 3, xpIntoLevel: 24, xpSpan: 103, xpToNext: 79, percent: 23, isMaxLevel: false,
      });
      expect(byId.get("jordan")?.stats).toEqual({
        lifeMax: 7, energyMax: 6, magicMax: 3, power: 36, magic: 1, guard: 0,
      });

      // Unjoined companions omit xpProgress & stats cleanly.
      const act1State: Pick<State, "xp" | "party"> = {
        xp: 10,
        party: [makeMember("maddie", 10)],
      };
      const act1Book = evaluatePartySkillBook(world, act1State);
      const act1ById = new Map(act1Book.actors.map((actor) => [actor.id, actor]));
      expect(act1ById.get("fae")?.xpProgress?.percent).toBe(50);
      expect(act1ById.get("maddie")?.stats).toBeDefined();
      expect(act1ById.get("sue")?.joined).toBe(false);
      expect(act1ById.get("sue")?.xpProgress).toBeUndefined();
      expect(act1ById.get("sue")?.stats).toBeUndefined();
      expect(act1ById.get("jordan")?.joined).toBe(false);
      expect(act1ById.get("jordan")?.xpProgress).toBeUndefined();
      expect(act1ById.get("jordan")?.stats).toBeUndefined();
    });

    it("enforces === re-export, zero cycles, chunk routing, ARIA 1.2, CSS, hygiene & caps", () => {
      // Reference-identical re-export of HEADER_SKILL_BOOK_MARKUP.
      expect(SkillBook.HEADER_SKILL_BOOK_MARKUP).toBe(SkillBookStatus.HEADER_SKILL_BOOK_MARKUP);
      expect(SkillBookStatus.HEADER_SKILL_BOOK_MARKUP).not.toMatch(/<text\b/i);

      // Zero circular imports & Vite ui-journal-modals chunk routing.
      const statusTs = readFileSync("src/ui/journal-skill-book-status.ts", "utf8");
      expect(statusTs).not.toMatch(/from\s+["']\.\/journal-skill-book["']/);
      expect(routeModule("/repo/src/ui/journal-skill-book-status.ts")).toBe("ui-journal-modals");
      expect(routeModule("/repo/src/ui/journal-skill-book.ts")).toBe("ui-journal-modals");

      // ARIA 1.2 progressbar, list/listitem & polite atomic live region.
      expect(statusTs).toContain('setAttribute(xpTrack, "role", "progressbar")');
      expect(statusTs).toContain('setAttribute(xpTrack, "aria-valuemin", "0")');
      expect(statusTs).toContain('setAttribute(xpTrack, "aria-valuemax", "100")');
      expect(statusTs).toContain('setAttribute(xpTrack, "aria-valuenow"');
      expect(statusTs).toContain('setAttribute(statsList, "role", "list")');
      expect(statusTs).toContain('setAttribute(chip, "role", "listitem")');
      expect(statusTs).toContain('xpText.setAttribute("aria-live", "polite")');
      expect(statusTs).toContain('xpText.setAttribute("aria-atomic", "true")');

      // Zero-sticky-hover, #6b9e56 focus ring, dual Reduced Motion & Safari tap hygiene.
      const statusCss = readFileSync("src/ui/journal-skill-book-status.css", "utf8");
      expect(statusCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(statusCss).toContain(":focus-visible");
      expect(statusCss).toContain("#6b9e56");
      expect(statusCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(statusCss).toContain(':root[data-reduced-motion="on"]');
      expect(statusCss).toContain("-webkit-touch-callout: none;");
      expect(lineCount("src/ui/journal-skill-book-status.css")).toBeLessThan(115);

      // Strict file line caps & global src/ architectural ceilings.
      expect(lineCount("src/ui/journal-skill-book.ts")).toBeLessThan(340);
      expect(lineCount("src/ui/journal-skill-book-status.ts")).toBeLessThan(170);
      expect(lineCount("src/core/skills.ts")).toBeLessThan(385);

      for (const file of [
        "src/core/levels.ts",
        "src/core/skills.ts",
        "src/ui/journal-skill-book.ts",
        "src/ui/journal-skill-book-status.ts",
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

      for (const file of listTsFiles("src/ui")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 455 lines (got ${lines})`).toBeLessThanOrEqual(455);
      }
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 460 lines (got ${lines})`).toBeLessThanOrEqual(460);
      }
    });
  },
);
