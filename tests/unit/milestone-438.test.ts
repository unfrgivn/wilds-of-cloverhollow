import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as battleSkills from "../../src/core/battle-skills";
import * as battleSkillsCatalog from "../../src/core/battle-skills-catalog";
import { stripComments } from "../../tools/purity";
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
  "Milestone 438: Docked Journal MAP KeyC Focus-Current-Land Parity & Repeat-Safe KeyH + " +
    "battle-skills-catalog Split & Historic 100% Global <= 420-Line src/ Gate (E19EE)",
  () => {
    it("wires focusCurrentLand on Journal MAP & repeat/shift-safe KeyC / KeyH in nav", () => {
      const mapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
      expect(lineCount("src/ui/journal-map.ts")).toBeLessThanOrEqual(420);
      expect(mapSrc).toContain("focusCurrentLand: () => boolean;");
      expect(mapSrc).toContain("const landId = latestView?.currentLand ?? null;");
      expect(mapSrc).toContain("pin.focus({ preventScroll: true });");

      const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
      expect(lineCount("src/ui/journal-nav.ts")).toBeLessThan(280);
      expect(navSrc).toContain("focusCurrentLand?: () => boolean;");
      expect(navSrc).toContain("const freshUnshifted = !event.repeat && !event.shiftKey;");
      expect(navSrc).toContain(
        'freshUnshifted && event.code === "KeyH" && host.focusStoryObjectiveLand?.() === true',
      );
      expect(navSrc).toContain(
        'freshUnshifted && event.code === "KeyC" && host.focusCurrentLand?.() === true',
      );

      const journalSrc = readFileSync("src/ui/journal.ts", "utf8");
      expect(lineCount("src/ui/journal.ts")).toBeLessThanOrEqual(418);
      expect(journalSrc).toContain("focusCurrentLand: mapPage.focusCurrentLand,");
    });

    it("verifies === re-exports, zero cycles, purity & routing for battle-skills-catalog", () => {
      const symbols = [
        "calmLimitFor",
        "skillBattleMessage",
        "moveOnSkill",
        "answerSkillFeeling",
        "resolveSkillEncoreSparkle",
        "resolveSkillCheck",
      ] as const;
      for (const key of symbols) {
        expect(battleSkills[key], `battle-skills.${key}`).toBe(battleSkillsCatalog[key]);
      }

      // Pure helper behavioral check on real game critters (zero mocks).
      const { world } = loadContent();
      const critters = Object.values(world.critters);
      const nonTalk = critters.find((critter) => critter.talk === null);
      const talkBoss = critters.find((critter) => critter.talk !== null);
      expect(nonTalk).toBeDefined();
      expect(talkBoss).toBeDefined();
      if (nonTalk !== undefined) {
        expect(battleSkillsCatalog.calmLimitFor(nonTalk)).toBe(nonTalk.calmMax);
      }
      if (talkBoss !== undefined) {
        expect(battleSkillsCatalog.calmLimitFor(talkBoss)).toBe(talkBoss.calmMax - 1);
      }

      const catalogSrc = readFileSync("src/core/battle-skills-catalog.ts", "utf8");
      expect(catalogSrc).not.toMatch(/from\s+["']\.\/battle-skills["']/);
      expect(catalogSrc).not.toMatch(/from\s+["']pixi\.js["']/);
      expect(catalogSrc).not.toMatch(/\b(document|window|HTMLElement|Date|Math\.random)\b/);
      expect(routeModule("/repo/src/core/battle-skills-catalog.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/battle-skills.ts")).toBe("core-engine");
      expect(lineCount("src/core/battle-skills-catalog.ts")).toBeLessThan(230);
      expect(lineCount("src/core/battle-skills.ts")).toBeLessThan(235);
    });

    it("enforces historic 100% global <= 420-line gate across all 527 non-types.ts files", () => {
      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      expect(allNonTypes.length).toBeGreaterThanOrEqual(527);
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
      }

      const trimmed12 = [
        "src/platform/scores-town.ts",
        "src/platform/music.ts",
        "src/main.ts",
        "src/ui/journal.ts",
        "src/render/npc-life.ts",
        "src/render/ground-reactivity-math.ts",
        "src/platform/scores-interiors.ts",
        "src/platform/scores-expansion.ts",
        "src/platform/audio.ts",
        "src/ui/battle-foes.ts",
        "src/render/view.ts",
        "src/platform/scores-village.ts",
      ];
      for (const file of trimmed12) {
        expect(lineCount(file), `${file} trimmed <= 418`).toBeLessThanOrEqual(418);
      }

      const touched = [
        ...trimmed12,
        "src/ui/journal-map.ts",
        "src/ui/journal-nav.ts",
        "src/core/battle-skills.ts",
        "src/core/battle-skills-catalog.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
