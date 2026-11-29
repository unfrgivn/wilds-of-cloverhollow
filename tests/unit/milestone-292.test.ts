import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import type { PartyMember, State } from "../../src/core";
import { evaluatePartySkillBook } from "../../src/core/skills";
import { HEADER_SKILL_BOOK_MARKUP } from "../../src/ui/journal-skill-book";

const { world } = loadContent();

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function xpForLevel(level: number): number {
  return world.levels.thresholds[level - 1] ?? 0;
}

function makeMember(id: string, level: number): PartyMember {
  return {
    id,
    x: 0,
    y: 0,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
    xp: xpForLevel(level),
  };
}

function stateAtLevels(
  levels: { fae: number; maddie?: number; sue?: number; jordan?: number },
): Pick<State, "xp" | "party"> {
  const party: PartyMember[] = [];
  if (levels.maddie !== undefined) party.push(makeMember("maddie", levels.maddie));
  if (levels.sue !== undefined) party.push(makeMember("sue", levels.sue));
  if (levels.jordan !== undefined) party.push(makeMember("jordan", levels.jordan));
  return { xp: xpForLevel(levels.fae), party };
}

describe("Milestone 289: Party Skill Book Modal & Battle Skill Tray Polish", () => {
  it("evaluates evaluatePartySkillBook across Lv 1, unjoined, Lv 6, Lv 7 & Lv 12", () => {
    const fresh = evaluatePartySkillBook(world, stateAtLevels({ fae: 1, maddie: 1 }));
    expect(fresh.learnedTotal).toBe(0);
    expect(fresh.totalSkills).toBe(20);
    expect(
      fresh.actors.map((a) => [a.id, a.joined, a.level, a.learnedCount, a.totalCount]),
    ).toEqual([
      ["fae", true, 1, 0, 5],
      ["maddie", true, 1, 0, 5],
      ["sue", false, 1, 0, 5],
      ["jordan", false, 1, 0, 5],
    ]);
    for (const actor of fresh.actors) {
      expect(actor.skills.every((s) => !s.learned)).toBe(true);
    }

    // Even when Fae & Maddie are Lv 11, unjoined Sue/Jordan remain joined=false and learned=false.
    const duoMax = evaluatePartySkillBook(world, stateAtLevels({ fae: 11, maddie: 11 }));
    expect(duoMax.learnedTotal).toBe(10);
    expect(duoMax.actors.find((a) => a.id === "sue")?.joined).toBe(false);
    expect(duoMax.actors.find((a) => a.id === "sue")?.learnedCount).toBe(0);
    expect(duoMax.actors.find((a) => a.id === "jordan")?.joined).toBe(false);
    expect(duoMax.actors.find((a) => a.id === "jordan")?.learnedCount).toBe(0);

    // Mid-game Lv 6 full 4-friend party: Fae 2/5, Maddie 2/5, Sue 2/5, Jordan 1/5 = 7/20.
    const mid = evaluatePartySkillBook(
      world,
      stateAtLevels({ fae: 6, maddie: 6, sue: 6, jordan: 6 }),
    );
    expect(mid.learnedTotal).toBe(7);
    expect(mid.totalSkills).toBe(20);
    expect(mid.actors.map((a) => [a.id, a.joined, a.level, a.learnedCount])).toEqual([
      ["fae", true, 6, 2],
      ["maddie", true, 6, 2],
      ["sue", true, 6, 2],
      ["jordan", true, 6, 1],
    ]);

    // Lv 7 full party: Fae 3/5 (upcoming Lv 9 Starlight Chorus & Prism Lullaby), others 2/5 = 9/20.
    const lv7 = evaluatePartySkillBook(
      world,
      stateAtLevels({ fae: 7, maddie: 7, sue: 7, jordan: 7 }),
    );
    expect(lv7.learnedTotal).toBe(9);
    const fae7 = lv7.actors[0];
    expect(fae7?.learnedCount).toBe(3);
    expect(fae7?.skills[3]).toMatchObject({
      id: "skill:starlight-chorus",
      label: "Starlight Chorus",
      unlockLevel: 9,
      learned: false,
    });

    // Lv 12 max full party: 20/20 mastered.
    const max = evaluatePartySkillBook(
      world,
      stateAtLevels({ fae: 12, maddie: 12, sue: 12, jordan: 12 }),
    );
    expect(max.learnedTotal).toBe(20);
    expect(max.totalSkills).toBe(20);
    expect(max.actors.every((a) => a.joined && a.learnedCount === 5)).toBe(true);
  });

  it("verifies battle-skill-polish.css hover & Reduced Motion rules for .battle-skill-item", () => {
    const css = readFileSync("src/ui/battle-skill-polish.css", "utf8");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
    expect(css).toContain(
      '.battle-skill-item:not([aria-disabled="true"]):not([aria-selected="true"]):hover',
    );
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"] .battle-skill-item');
    expect(css).toContain(
      ':root[data-reduced-motion="on"] .battle-skill-item[aria-selected="true"]',
    );
    expect(css).toMatch(/\[aria-selected="true"\][\s\S]*?transform:\s*none;/);
  });

  it("enforces zero <text> SVG nodes, touch parity, and strict src/ui/ line budgets", () => {
    const bookTs = readFileSync("src/ui/journal-skill-book.ts", "utf8");
    expect(HEADER_SKILL_BOOK_MARKUP).not.toMatch(/<text\b/i);
    expect(bookTs).not.toMatch(/<text\b/i);

    const bookCss = readFileSync("src/ui/journal-skill-book.css", "utf8");
    const compactIdx = bookCss.indexOf("@media (max-height: 500px)");
    const touchIdx = bookCss.indexOf(':root[data-touch="on"] .journal-skill-book-btn');
    expect(compactIdx).toBeGreaterThan(-1);
    expect(touchIdx).toBeGreaterThan(compactIdx);
    expect(bookCss).toContain("min-height: 44px;");
    expect(bookCss).toContain("-webkit-touch-callout: none;");

    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
    expect(lineCount("src/ui/journal-skill-book.ts")).toBeLessThan(340);
    expect(lineCount("src/ui/battle-skills.ts")).toBeLessThan(360);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
