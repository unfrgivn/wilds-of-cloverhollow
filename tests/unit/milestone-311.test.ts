import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  attackGradeOdds,
  BATTLE_STATUS_SPECS,
  battleView,
  burstDefenseOdds,
  createState,
  startBattle,
  type State,
} from "../../src/core";
import { createGameSettings, getGentleTiming } from "../../src/platform/game-settings";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import { DISCOVERY_CATALOG } from "../../src/shell/discovery-catalog";
import { battleCommandPreview } from "../../src/ui/battle-command-menu";
import { battlePeekData, formatPeekOddsNote } from "../../src/ui/battle-peek";

const content = loadContent();
const world = content.world;
const rawPlaza = content.fixtures["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const plazaFixture = rawPlaza;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function frogBattleState(overrides: Partial<State> = {}): State {
  const base = createState(world, plazaFixture);
  const frog = world.critters["fountain-frog"];
  if (frog === undefined) throw new Error("Missing fountain-frog");
  const merged: State = { ...base, ...overrides };
  return {
    ...merged,
    battle: { ...startBattle(world, merged, frog), phase: "command" },
  };
}

describe(
  "Milestone 310: Live Seeded-RNG Battle Peek Odds & Post-PR-#60 Copy Modernization",
  () => {
    it(
      "formats live RNG Great/Miss/Dodge odds and reacts to pins, statuses, Gentle & Encore",
      () => {
      expect(
        formatPeekOddsNote(
          { great: 0.2, good: 0.75, miss: 0.05 },
          { great: 0.285, good: 0.655, miss: 0.06 },
        ),
      ).toBe("Great 20% · Miss 5% · Dodge 28%");

      const outsideBattle = createState(world, plazaFixture);
      expect(battlePeekData(world, outsideBattle)).toBeNull();

      const base = frogBattleState();
      const basePeek = battlePeekData(world, base);
      if (basePeek === null || base.battle === null) throw new Error("Expected active battle");
      const frog = world.critters["fountain-frog"];
      if (frog === undefined) throw new Error("Missing fountain-frog");

      const baseAtk = attackGradeOdds(world, base, base.battle, false);
      const baseDef = burstDefenseOdds(world, base, base.battle, frog, false);
      expect(basePeek.oddsNote).toBe(formatPeekOddsNote(baseAtk, baseDef));
      expect(basePeek.oddsNote).toBe("Great 20% · Miss 5% · Dodge 28%");

      // Equipping Lucky Clover raises Great % and Dodge %.
      const cloverState = frogBattleState({
        badges: ["lucky-clover"],
        equippedBadges: ["lucky-clover"],
      });
      const cloverPeek = battlePeekData(world, cloverState);
      expect(cloverPeek?.oddsNote).toBe("Great 30% · Miss 5% · Dodge 39%");

      // Equipping Steady Star raises Great % & Dodge % while lowering Miss %.
      const steadyState = frogBattleState({
        badges: ["steady-star"],
        equippedBadges: ["steady-star"],
      });
      const steadyPeek = battlePeekData(world, steadyState);
      expect(steadyPeek?.oddsNote).toBe("Great 26% · Miss 3% · Dodge 35%");

      // Applying Distracted boosts Great % & Dodge % and lowers Miss %.
      const distractedState: State = {
        ...base,
        battle: { ...base.battle, statuses: { distracted: 2 } },
      };
      expect(battlePeekData(world, distractedState)?.oddsNote).toBe(
        "Great 28% · Miss 2% · Dodge 37%",
      );

      // Applying Tangled boosts Dodge % cleanly.
      const tangledState: State = {
        ...base,
        battle: { ...base.battle, statuses: { tangled: 2 } },
      };
      expect(battlePeekData(world, tangledState)?.oddsNote).toBe(
        "Great 20% · Miss 5% · Dodge 39%",
      );

      // Toggling Gentle Timing boosts Great % & Dodge % and lowers Miss %.
      expect(battlePeekData(world, base, { gentleTiming: true })?.oddsNote).toBe(
        "Great 30% · Miss 2% · Dodge 39%",
      );

      // Enabling Encore Brisk Breeze lowers Great % & Dodge % and raises Miss %.
      const briskState: State = {
        ...base,
        battle: {
          ...base.battle,
          encore: {
            bossId: "gull",
            modifiers: ["brisk-breeze"],
            trophyId: "gull-weathervane",
            trophyName: "Lookout Weathervane Trophy",
            bonusCoins: 25,
          },
        },
      };
      expect(battlePeekData(world, briskState)?.oddsNote).toBe(
        "Great 15% · Miss 8% · Dodge 24%",
      );

      // buildBattleHudView surfaces live Gentle Timing from game-settings without main.ts edits.
      const settings = createGameSettings();
      settings.setGentleTiming(true);
      expect(getGentleTiming()).toBe(true);
      const hudWithLiveGentle = buildBattleHudView({
        world,
        state: base,
        battle: battleView(world, base),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(hudWithLiveGentle.peek?.oddsNote).toBe("Great 30% · Miss 2% · Dodge 39%");
      settings.setGentleTiming(false);
      expect(getGentleTiming()).toBe(false);
    });

    it("modernizes all 5 player-facing surfaces with zero stale timing-check wording", () => {
      const castPreview = battleCommandPreview(
        { id: "cast", label: "Cast", detail: null, disabled: false, feeling: "curious" },
        "Fizzy Frog",
        "Curious",
        false,
      );
      expect(castPreview).toBe(
        "Sue casts a sparkling lure to soothe the critter. Matches Curious!",
      );

      const jugglePreview = battleCommandPreview(
        { id: "juggle", label: "Juggle", detail: null, disabled: false, feeling: null },
        "Fizzy Frog",
        null,
        false,
      );
      expect(jugglePreview).toBe("Jordan juggles glowing stars to dazzle the critter.");

      expect(BATTLE_STATUS_SPECS.tangled.description).toBe(
        "Skips burst at 2+ turns; softens burst & boosts dodge odds.",
      );
      expect(BATTLE_STATUS_SPECS.distracted.description).toBe(
        "Boosts Great-hit & dodge odds while lowering miss chance.",
      );

      const steadyStar = world.badges.badges.find((badge) => badge.id === "steady-star");
      const luckyClover = world.badges.badges.find((badge) => badge.id === "lucky-clover");
      const encoreRibbon = world.badges.badges.find((badge) => badge.id === "encore-ribbon");
      expect(steadyStar?.summary).toBe("Boosts GREAT & dodge odds and lowers miss chance");
      expect(luckyClover?.summary).toBe("Boosts GREAT-hit & lucky dodge odds");
      expect(encoreRibbon?.summary).toBe("2 GREAT turns in a row grant +1 Together! sparkle star");

      const brisk = world.encore?.modifiers.find((mod) => mod.id === "brisk-breeze");
      expect(brisk?.description).toBe(
        "Tougher Great & dodge odds for lively calm-downs (stays cozy with Gentle Timing).",
      );

      expect(DISCOVERY_CATALOG["charm-pins"].description).toBe(
        "Pin shiny charms in your Journal for luckier Great hits and cozy calm-down boosts!",
      );

      const modernizedFiles = [
        "src/ui/battle-command-menu.ts",
        "src/core/statuses.ts",
        "content/badges.json",
        "content/encore.json",
        "src/shell/discovery-catalog.ts",
      ];
      const stalePatterns = [
        /Hold to charge/i,
        /Tap on the beat/i,
        /Timing checks are wider/i,
        /widens defense/i,
        /timing windows/i,
        /GREAT checks/i,
      ];
      for (const file of modernizedFiles) {
        const text = readFileSync(file, "utf8");
        for (const pattern of stalePatterns) {
          expect(text, `${file} must not match stale ${String(pattern)}`).not.toMatch(pattern);
        }
      }
    });

    it(
      "enforces strict line budgets across battle-view-model.ts and every src/ui/*.ts module",
      () => {
      expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/battle-peek.ts")).toBeLessThan(310);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThan(470);

      const uiTsFiles = readdirSync("src/ui")
        .filter((name) => name.endsWith(".ts"))
        .sort();
      expect(uiTsFiles.length).toBeGreaterThan(20);
      for (const file of uiTsFiles) {
        const lines = lineCount(join("src/ui", file));
        expect(lines, `src/ui/${file} must stay < 560 lines (got ${lines})`).toBeLessThan(560);
      }
    });
  },
);
