import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import type { PartyMember, State } from "../../src/core";
import { evaluatePartySkillBook } from "../../src/core/skills";
import { isTier3SignatureSkill } from "../../src/ui/journal-skill-book";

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

function fullPartyAtLevel(level: number): Pick<State, "xp" | "party"> {
  return {
    xp: xpForLevel(level),
    party: [
      makeMember("maddie", level),
      makeMember("sue", level),
      makeMember("jordan", level),
    ],
  };
}

describe(
  "Milestone 341: Party Skill Book 20-Skill Tier-3 Signature Showcase Card & M292 Restoration",
  () => {
    it("identifies only the 5th Tier-3 Signature skill via isTier3SignatureSkill", () => {
      // Standard 5-skill fighters: indices 0..3 false, index 4 true.
      expect(isTier3SignatureSkill(0, 5)).toBe(false);
      expect(isTier3SignatureSkill(1, 5)).toBe(false);
      expect(isTier3SignatureSkill(2, 5)).toBe(false);
      expect(isTier3SignatureSkill(3, 5)).toBe(false);
      expect(isTier3SignatureSkill(4, 5)).toBe(true);

      // Out-of-bounds or < 5 skill actors never promote a Tier-3 showcase card.
      expect(isTier3SignatureSkill(-1, 5)).toBe(false);
      expect(isTier3SignatureSkill(5, 5)).toBe(false);
      expect(isTier3SignatureSkill(0, 4)).toBe(false);
      expect(isTier3SignatureSkill(3, 4)).toBe(false);
      expect(isTier3SignatureSkill(0, 0)).toBe(false);
      expect(isTier3SignatureSkill(5, 6)).toBe(true);
    });

    it("places all 4 PR #69 Tier-3 Signature skills at index 4 across the 20-skill roster", () => {
      const book = evaluatePartySkillBook(world, fullPartyAtLevel(12));
      expect(book.totalSkills).toBe(20);
      expect(book.learnedTotal).toBe(20);
      expect(book.actors).toHaveLength(4);

      const expectedTier3 = [
        ["fae", "skill:prism-lullaby", "Prism Lullaby", 9],
        ["maddie", "skill:sunbeam-nap", "Sunbeam Nap", 10],
        ["sue", "skill:bubble-reef-chorus", "Bubble Reef Chorus", 11],
        ["jordan", "skill:trailblazer-campfire", "Trailblazer Campfire", 12],
      ] as const;

      for (const [actorId, skillId, label, unlockLevel] of expectedTier3) {
        const actor = book.actors.find((entry) => entry.id === actorId);
        expect(actor, `actor ${actorId}`).toBeDefined();
        if (actor === undefined) continue;
        expect(actor.totalCount).toBe(5);
        expect(actor.learnedCount).toBe(5);
        expect(actor.skills).toHaveLength(5);

        const sigIndices = actor.skills
          .map((_, idx) => idx)
          .filter((idx) => isTier3SignatureSkill(idx, actor.skills.length));
        expect(sigIndices).toEqual([4]);

        expect(actor.skills[4]).toMatchObject({
          id: skillId,
          label,
          unlockLevel,
          learned: true,
        });
      }
    });

    it("enforces Tier-3 full-width CSS, zero-sticky-hover, RM, zero any/as & line caps", () => {
      const ts = readFileSync("src/ui/journal-skill-book.ts", "utf8");
      expect(ts).toContain("export function isTier3SignatureSkill");
      expect(ts).toContain('setAttribute(card, "data-tier", "3")');
      expect(ts).toContain("journal-skill-tier-pill");
      expect(ts).toContain("★ Tier-3");
      expect(ts).toContain("${summary.totalSkills} Party Skills Mastered");
      expect(ts).toContain("unlock all ${actor.totalCount} skills");
      expect(ts).not.toContain("All 16 Party Skills Mastered");
      expect(ts).not.toContain("unlock all 4 skills");
      expect(ts).not.toMatch(/<text\b/i);
      expect(ts).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);

      const css = readFileSync("src/ui/journal-skill-book.css", "utf8");
      expect(css).toContain(".journal-skill-card.is-signature");
      expect(css).toMatch(
        /\.journal-skill-card\.is-signature\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/,
      );
      expect(css).toContain(".journal-skill-card.is-signature.is-learned");
      expect(css).toContain(".journal-skill-card.is-signature.is-locked");
      expect(css).toContain(".journal-skill-tier-pill");
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("#6b9e56");
      expect(css).toContain("-webkit-touch-callout: none;");
      expect(css).toContain("min-height: 44px;");

      // Strict < 340 line cap on journal-skill-book.ts & global < 560 cap on src/.
      expect(lineCount("src/ui/journal-skill-book.ts")).toBeLessThan(340);
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
