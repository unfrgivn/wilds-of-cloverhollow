import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, setInkVariables, type State } from "../../src/core";
import {
  encoreBossTactics,
  previewEncoreRematchOdds,
} from "../../src/ui/encore-shrine-odds";
import { stripComments } from "../../tools/purity";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
const festivalFixture = fixtures["festival"];
if (newGameFixture === undefined || festivalFixture === undefined) {
  throw new Error("Missing required new-game or festival fixture");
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

describe(
  "Milestone 384: Dream Memory Shrine Live Boss Tactical Scout Strip & Pure Heart Reactivity",
  () => {
    it("projects canonical Feelings counters & Favorite Treats across all 16 Encore bosses", () => {
      expect(encoreBossTactics(world, "not-a-boss", [])).toBeNull();

      const pipBase = encoreBossTactics(world, "arcade-keeper", []);
      expect(pipBase).toEqual({
        feelings: [
          { id: "bored", label: "Bored", answerLabel: "Juggle" },
          { id: "grumpy", label: "Grumpy", answerLabel: "Soothe" },
          { id: "curious", label: "Curious", answerLabel: "Cast" },
        ],
        favoriteTreats: ["Berry Swirl Cone"],
        pureHeart: false,
      });

      const pipPure = encoreBossTactics(world, "arcade-keeper", ["brisk-breeze", "pure-heart"]);
      expect(pipPure).not.toBeNull();
      expect(pipPure?.pureHeart).toBe(true);
      expect(pipPure?.feelings).toEqual(pipBase?.feelings);
      expect(pipPure?.favoriteTreats).toEqual(["Berry Swirl Cone"]);

      const coral = encoreBossTactics(world, "lifeguard", []);
      expect(coral).toEqual({
        feelings: [
          { id: "grumpy", label: "Grumpy", answerLabel: "Soothe" },
          { id: "hungry", label: "Hungry", answerLabel: "Snack" },
          { id: "curious", label: "Curious", answerLabel: "Cast" },
        ],
        favoriteTreats: ["Berry Swirl Cone", "Sea-Salt Taffy"],
        pureHeart: false,
      });

      const stag = encoreBossTactics(world, "dream-stag", ["pure-heart"]);
      expect(stag).toEqual({
        feelings: [
          { id: "curious", label: "Curious", answerLabel: "Cast" },
          { id: "grumpy", label: "Grumpy", answerLabel: "Soothe" },
          { id: "bored", label: "Bored", answerLabel: "Juggle" },
        ],
        favoriteTreats: ["Cozy Cocoa Sundae", "Golden Sunberry"],
        pureHeart: true,
      });

      const bosses = world.encore?.bosses ?? [];
      expect(bosses.length).toBe(16);
      for (const boss of bosses) {
        const tactics = encoreBossTactics(world, boss.critterId, []);
        expect(tactics, `${boss.critterId} must have tactics`).not.toBeNull();
        if (tactics === null) continue;
        expect(tactics.feelings.length).toBeGreaterThanOrEqual(1);
        expect(tactics.feelings.length).toBeLessThanOrEqual(3);
        expect(tactics.favoriteTreats.length).toBeGreaterThanOrEqual(1);
        expect(tactics.favoriteTreats.length).toBeLessThanOrEqual(2);
        expect(tactics.pureHeart).toBe(false);
        for (const f of tactics.feelings) {
          expect(f.label.length).toBeGreaterThan(0);
          expect(f.answerLabel.length).toBeGreaterThan(0);
        }
      }
    });

    it("guards locked bosses with tactics: null and populates tactics for unlocked bosses", () => {
      const freshState = createState(world, newGameFixture);

      // Fresh new-game state: locked bosses (especially hooded-kid!) return tactics: null.
      const lockedPip = previewEncoreRematchOdds(world, freshState, "arcade-keeper", [], false);
      const lockedCoral = previewEncoreRematchOdds(world, freshState, "lifeguard", [], false);
      const lockedFinale = previewEncoreRematchOdds(
        world,
        freshState,
        "hooded-kid",
        ["pure-heart"],
        false,
      );
      expect(lockedPip).not.toBeNull();
      expect(lockedCoral).not.toBeNull();
      expect(lockedFinale).not.toBeNull();
      expect(lockedPip?.tactics).toBeNull();
      expect(lockedCoral?.tactics).toBeNull();
      expect(lockedFinale?.tactics).toBeNull();

      // Calming Mr. Pip unlocks ONLY Mr. Pip's scout strip; hooded-kid & lifeguard stay locked.
      const pipCalmedState: State = {
        ...freshState,
        critters: { ...freshState.critters, "arcade-keeper": "calm" },
      };
      const unlockedPip = previewEncoreRematchOdds(
        world,
        pipCalmedState,
        "arcade-keeper",
        [],
        false,
      );
      const unlockedPipPure = previewEncoreRematchOdds(
        world,
        pipCalmedState,
        "arcade-keeper",
        ["pure-heart"],
        false,
      );
      expect(unlockedPip?.tactics?.pureHeart).toBe(false);
      expect(unlockedPip?.tactics?.feelings.map((f) => `${f.label} → ${f.answerLabel}`)).toEqual([
        "Bored → Juggle",
        "Grumpy → Soothe",
        "Curious → Cast",
      ]);
      expect(unlockedPip?.tactics?.favoriteTreats).toEqual(["Berry Swirl Cone"]);
      expect(unlockedPipPure?.tactics?.pureHeart).toBe(true);
      expect(
        previewEncoreRematchOdds(world, pipCalmedState, "lifeguard", [], false)?.tactics,
      ).toBeNull();
      expect(
        previewEncoreRematchOdds(world, pipCalmedState, "hooded-kid", [], false)?.tactics,
      ).toBeNull();

      // Post-finale (milo_revealed === true / festival fixture): all 16 bosses unlock tactics.
      const postFinaleState: State = {
        ...freshState,
        ink: setInkVariables(freshState.ink, { milo_revealed: true }),
      };
      const unlockedFinale = previewEncoreRematchOdds(
        world,
        postFinaleState,
        "hooded-kid",
        ["pure-heart"],
        false,
      );
      expect(unlockedFinale?.tactics).not.toBeNull();
      expect(unlockedFinale?.tactics?.pureHeart).toBe(true);
      expect(unlockedFinale?.tactics?.feelings.length).toBe(3);

      const festivalState = createState(world, festivalFixture);
      for (const boss of world.encore?.bosses ?? []) {
        const summary = previewEncoreRematchOdds(world, festivalState, boss.critterId, [], false);
        expect(summary?.tactics, `${boss.critterId} unlocked in festival`).not.toBeNull();
      }
    });

    it("enforces ARIA 1.2, zero-sticky-hover, zero any/as, 100-col & line gates", () => {
      expect(routeModule("/repo/src/ui/encore-shrine-odds.ts")).toBe("ui-overlays");

      const oddsTs = readFileSync("src/ui/encore-shrine-odds.ts", "utf8");
      const oddsCss = readFileSync("src/ui/encore-shrine-odds.css", "utf8");

      expect(oddsTs).not.toMatch(/from\s+["']\.\/encore-shrine(?:-session)?["']/);
      expect(oddsTs).toContain('tacticsChips.setAttribute("role", "list");');
      expect(oddsTs).toContain('chip.setAttribute("role", "listitem");');
      expect(oddsTs).toContain("(+10 Calm with Pure Heart)");
      expect(oddsTs).toContain("disabled under Pure Heart");
      expect(stripComments(oddsTs).toLowerCase()).not.toContain("<text");

      const codeOnly = oddsTs
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly).not.toMatch(/:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/);

      for (const [idx, line] of oddsTs.split("\n").entries()) {
        expect(
          line.length,
          `src/ui/encore-shrine-odds.ts:${idx + 1} exceeds 100 cols`,
        ).toBeLessThanOrEqual(100);
      }

      expect(oddsCss).toContain(".encore-tactics-row");
      expect(oddsCss).toContain(".encore-tactic-chip.is-feeling");
      expect(oddsCss).toContain(".encore-tactic-chip.is-feeling.is-boosted");
      expect(oddsCss).toContain(".encore-tactic-chip.is-treat");
      expect(oddsCss).toContain(".encore-tactic-chip.is-treat.is-blocked");
      expect(oddsCss).toContain("text-decoration: line-through;");
      expect(oddsCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(oddsCss).toContain(":focus-visible");
      expect(oddsCss).toContain("#6b9e56");
      expect(oddsCss).toContain(':root[data-reduced-motion="on"] .encore-odds-strip');
      expect(oddsCss).toContain(':root[data-reduced-motion="on"] .encore-tactic-chip');
      expect(oddsCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(oddsCss).toContain("-webkit-touch-callout: none;");

      expect(lineCount("src/ui/encore-shrine-odds.ts")).toBeLessThan(240);
      expect(lineCount("src/ui/encore-shrine-odds.css")).toBeLessThan(160);

      for (const file of listTsFiles("src/ui")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 480 lines (got ${lines})`).toBeLessThanOrEqual(480);
      }
      for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);
