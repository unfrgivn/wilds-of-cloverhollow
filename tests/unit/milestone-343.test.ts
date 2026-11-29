import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type PartyMember, type State } from "../../src/core";
import * as checks from "../../src/core/checks";
import * as checksSteps from "../../src/core/checks-steps";
import * as decor from "../../src/core/decor";
import * as decorVisitors from "../../src/core/decor-visitors";
import { evaluatePartySkillBook } from "../../src/core/skills";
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
  "Milestone 343: Tier-3 20-Skill E2E Restoration & decor-visitors/checks-steps Splits (E19BX)",
  () => {
    it("preserves === re-exports & zero cycles for decor-visitors.ts and checks-steps.ts", () => {
      // 1. Reference-identical re-exports between decor-visitors.ts and decor.ts.
      expect(decor.CLUBHOUSE_VISITOR_POINT).toBe(decorVisitors.CLUBHOUSE_VISITOR_POINT);
      expect(decor.CLUBHOUSE_VISITOR_FOOTPRINT).toBe(decorVisitors.CLUBHOUSE_VISITOR_FOOTPRINT);
      expect(decor.CLUBHOUSE_VISITORS).toBe(decorVisitors.CLUBHOUSE_VISITORS);
      expect(decor.activeClubhouseSwatch).toBe(decorVisitors.activeClubhouseSwatch);
      expect(decor.isSwatchUnlocked).toBe(decorVisitors.isSwatchUnlocked);
      expect(decor.hasPlushPedestals).toBe(decorVisitors.hasPlushPedestals);
      expect(decor.bedroomShelfCapacity).toBe(decorVisitors.bedroomShelfCapacity);
      expect(decor.resolvedBedroomShelfPrizes).toBe(decorVisitors.resolvedBedroomShelfPrizes);
      expect(decor.eligibleClubhouseVisitors).toBe(decorVisitors.eligibleClubhouseVisitors);
      expect(decor.activeClubhouseVisitor).toBe(decorVisitors.activeClubhouseVisitor);
      expect(decor.clubhouseVisitorNpc).toBe(decorVisitors.clubhouseVisitorNpc);
      expect(decor.effectiveAreaNpcs).toBe(decorVisitors.effectiveAreaNpcs);
      expect(decor.totalCaughtFishCount).toBe(decorVisitors.totalCaughtFishCount);
      expect(decor.availableFishToTrade).toBe(decorVisitors.availableFishToTrade);
      expect(decor.purchaseTreatBasket).toBe(decorVisitors.purchaseTreatBasket);
      expect(decor.exchangeCoinsForTickets).toBe(decorVisitors.exchangeCoinsForTickets);

      // 2. Reference-identical re-exports between checks-steps.ts and checks.ts.
      expect(checks.stepPeekaboo).toBe(checksSteps.stepPeekaboo);
      expect(checks.stepEcho).toBe(checksSteps.stepEcho);
      expect(checks.stepTrace).toBe(checksSteps.stepTrace);
      expect(checks.stepCharge).toBe(checksSteps.stepCharge);
      expect(checks.stepChain).toBe(checksSteps.stepChain);
      expect(checks.stepCatch).toBe(checksSteps.stepCatch);
      expect(checks.stepLean).toBe(checksSteps.stepLean);
      expect(checks.gradeAim).toBe(checksSteps.gradeAim);

      // 3. Zero circular imports & clean core-engine Vite chunk routing.
      const decorVisitorsSrc = readFileSync("src/core/decor-visitors.ts", "utf8");
      expect(decorVisitorsSrc).not.toMatch(/from\s+["']\.\/decor["']/);
      const checksStepsSrc = readFileSync("src/core/checks-steps.ts", "utf8");
      expect(checksStepsSrc).not.toMatch(/from\s+["']\.\/checks["']/);

      expect(routeModule("/repo/src/core/decor-visitors.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/checks-steps.ts")).toBe("core-engine");

      // 4. Runtime sanity checks on extracted pure helpers.
      const { world, fixtures } = loadContent();
      const plaza = fixtures.plaza;
      expect(plaza).toBeDefined();
      if (plaza !== undefined) {
        const state = createState(world, plaza);
        expect(decorVisitors.activeClubhouseSwatch(state)).toBe("classic");
        expect(decorVisitors.bedroomShelfCapacity(state)).toBe(4);
        expect(decorVisitors.totalCaughtFishCount(state)).toBe(0);
      }
      expect(checksSteps.gradeAim(0, 5, 11)).toBe("great");
      expect(checksSteps.gradeAim(8, 5, 11)).toBe("good");
      expect(checksSteps.gradeAim(15, 5, 11)).toBe("miss");
    });

    it("enforces strict line budgets on split modules and global < 560 cap across src/", () => {
      expect(lineCount("src/core/decor.ts")).toBeLessThan(350);
      expect(lineCount("src/core/decor-visitors.ts")).toBeLessThan(250);
      expect(lineCount("src/core/checks.ts")).toBeLessThan(300);
      expect(lineCount("src/core/checks-steps.ts")).toBeLessThan(310);

      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
        if (file.startsWith("src/core/")) {
          expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
        }
      }
    });

    it(
      "verifies all 4 party actors have 5 skills (20 total) matching Skill Book & e2e specs",
      () => {
      const { world } = loadContent();
      expect(world.skills?.skills).toHaveLength(20);

      const expectedByActor: Readonly<Record<string, readonly string[]>> = {
        fae: [
          "skill:lullaby-glow",
          "skill:brush-flurry",
          "skill:clover-shield",
          "skill:starlight-chorus",
          "skill:prism-lullaby",
        ],
        maddie: [
          "skill:double-pounce",
          "skill:cozy-purr",
          "skill:yarn-whirl",
          "skill:moonbeam-nap",
          "skill:sunbeam-nap",
        ],
        sue: [
          "skill:bubble-dome",
          "skill:skip-stone",
          "skill:tide-wave",
          "skill:rainbow-net",
          "skill:bubble-reef-chorus",
        ],
        jordan: [
          "skill:acorn-lob",
          "skill:pine-breeze",
          "skill:campfire-glow",
          "skill:comet-toss",
          "skill:trailblazer-campfire",
        ],
      };

      const xpAt = (level: number): number => world.levels.thresholds[level - 1] ?? 0;
      const member = (id: string, level: number): PartyMember => ({
        id,
        x: 0,
        y: 0,
        facing: "down",
        motion: { distance: 0, moving: false },
        stillTicks: 0,
        trail: [],
        xp: xpAt(level),
      });
      const partyState = (level: number): Pick<State, "xp" | "party"> => ({
        xp: xpAt(level),
        party: [member("maddie", level), member("sue", level), member("jordan", level)],
      });

      const lv7 = evaluatePartySkillBook(world, partyState(7));
      expect(lv7.totalSkills).toBe(20);
      expect(lv7.learnedTotal).toBe(9);
      for (const actor of lv7.actors) {
        expect(actor.totalCount).toBe(5);
        expect(actor.skills.map((s) => s.id)).toEqual(expectedByActor[actor.id]);
      }

      const lv11 = evaluatePartySkillBook(world, partyState(11));
      expect(lv11.learnedTotal).toBe(19);
      expect(lv11.actors.map((a) => [a.id, a.learnedCount])).toEqual([
        ["fae", 5],
        ["maddie", 5],
        ["sue", 5],
        ["jordan", 4],
      ]);

      const lv12 = evaluatePartySkillBook(world, partyState(12));
      expect(lv12.learnedTotal).toBe(20);
      expect(lv12.actors.every((a) => a.learnedCount === 5)).toBe(true);

      const m292E2e = readFileSync("tests/e2e/milestone-292.spec.ts", "utf8");
      expect(m292E2e).toContain("✨ Skills · 9/20");
      expect(m292E2e).toContain("9/20 Learned");
      expect(m292E2e).toContain("Prism Lullaby");
      const skillsE2e = readFileSync("tests/e2e/skills.spec.ts", "utf8");
      expect(skillsE2e).toContain("Prism Lullaby");
      expect(skillsE2e).toContain("Bubble Reef Chorus");
      expect(skillsE2e).toContain("Sunbeam Nap");
      expect(skillsE2e).toContain("Next Lv 12: Trailblazer Campfire");
    });
  },
);
