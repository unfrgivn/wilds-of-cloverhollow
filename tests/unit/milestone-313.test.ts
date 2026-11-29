import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  baseCritterDodgePct,
  BOSS_PHASE2_TIPS,
  buildBestiaryEntry,
  buildBestiarySummary,
  burstDefenseOdds,
  CHECK_STYLE_LABELS,
  createState,
  KEEPSAKE_BLESSING_IDS,
  KEEPSAKE_BLESSINGS,
  startBattle,
  type CheckSpec,
  type State,
} from "../../src/core";
import { battlePeekData, checkMechanicLabel } from "../../src/ui/battle-peek";

const content = loadContent();
const world = content.world;
const rawNewGame = content.fixtures["new-game"];
if (rawNewGame === undefined) throw new Error("Missing new-game fixture");
const newGameFixture = rawNewGame;
const rawPlaza = content.fixtures["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const plazaFixture = rawPlaza;

const STALE_TIMING_COPY = new RegExp(
  [
    "shrinking ring",
    "green sweet spot",
    "bouncing beat",
    "intercept every flying toy",
    "lean right into",
    "glowing dot",
    "freeze the moment",
    "replay each note",
    "hiding cup",
    "popping target",
    "circle directions",
    "7 swift spins",
    "Hold confirm",
    "green band",
    "dashed circle",
    "Smoother brush trace",
    "Peekaboo grace",
    "Clearer harmonic echoes",
  ].join("|"),
  "i",
);

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function battleStateFor(critterId: string): State {
  const base = createState(world, plazaFixture);
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`Missing critter ${critterId}`);
  return {
    ...base,
    battle: { ...startBattle(world, base, critter), phase: "command" },
  };
}

describe(
  "Milestone 312: Seeded-RNG Strategy Bestiary, Battle Peek & Keepsake Blessing Modernization",
  () => {
    it("computes exact baseCritterDodgePct across Levels 1..10 and populates Bestiary", () => {
      const expectedByLevel: readonly [number, number][] = [
        [0, 30],
        [1, 30],
        [2, 28],
        [3, 27],
        [4, 26],
        [5, 24],
        [6, 22],
        [7, 21],
        [8, 20],
        [9, 18],
        [10, 16],
        [15, 12],
      ];
      for (const [level, expected] of expectedByLevel) {
        expect(baseCritterDodgePct(world, level), `Lv ${level}`).toBe(expected);
      }

      // Verify 1-to-1 parity with live burstDefenseOdds across all 29 critters (clean state).
      const cleanBase = createState(world, plazaFixture);
      for (const critter of Object.values(world.critters)) {
        const battle = startBattle(world, cleanBase, critter);
        const liveOdds = burstDefenseOdds(world, cleanBase, battle, critter, false);
        expect(
          baseCritterDodgePct(world, critter.level),
          `${critter.id} (Lv ${critter.level})`,
        ).toBe(Math.round(liveOdds.great * 100));
      }

      // Uncalmed silhouettes keep baseDodgePct strictly null.
      const fresh = createState(world, newGameFixture);
      const freshSummary = buildBestiarySummary(world, fresh);
      expect(freshSummary.entries.every((entry) => entry.baseDodgePct === null)).toBe(true);

      // Calmed critters expose exact Base Dodge % in BestiaryEntry.
      const calmedState: State = {
        ...fresh,
        stickers: ["fountain-frog", "arcade-keeper", "hooded-kid"],
        calms: { frog: 1, "arcade-keeper": 1, "hooded-kid": 1 },
      };
      expect(buildBestiaryEntry(world, calmedState, "fountain-frog")?.baseDodgePct).toBe(28);
      expect(buildBestiaryEntry(world, calmedState, "arcade-keeper")?.baseDodgePct).toBe(24);
      expect(buildBestiaryEntry(world, calmedState, "hooded-kid")?.baseDodgePct).toBe(16);
      expect(buildBestiaryEntry(world, calmedState, "sandy-crab")?.baseDodgePct).toBeNull();
    });

    it(
      "eliminates all stale timing-mini-game instructions across Bestiary, Peek & Blessings",
      () => {
      const expectedLabels: Record<CheckSpec["kind"], string> = {
        ring: "Pulse Ring",
        charge: "Ribbon Charge",
        chain: "Rhythm Chain",
        catch: "Lane Catch",
        lean: "Gust Balance",
        trace: "Brush Trace",
        peekaboo: "Peekaboo Tiptoe",
        echo: "Chime Echo",
        "which-one": "Shell Shuffle",
        whack: "Pop-Up Whack",
        "spin-snag": "Lasso Spin-Snag",
      };

      for (const [kind, expectedLabel] of Object.entries(expectedLabels) as [
        CheckSpec["kind"],
        string,
      ][]) {
        const info = CHECK_STYLE_LABELS[kind];
        expect(info.label).toBe(expectedLabel);
        expect(info.tip.length).toBeGreaterThan(20);
        expect(info.tip, `CHECK_STYLE_LABELS.${kind}`).not.toMatch(STALE_TIMING_COPY);
        expect(checkMechanicLabel(kind).length).toBeGreaterThan(2);
      }

      for (const [bossId, tip] of Object.entries(BOSS_PHASE2_TIPS)) {
        expect(tip.length).toBeGreaterThan(20);
        expect(tip, `BOSS_PHASE2_TIPS.${bossId}`).not.toMatch(STALE_TIMING_COPY);
      }
      expect(BOSS_PHASE2_TIPS["hooded-kid"]?.toLowerCase()).not.toContain("milo");

      const allCritters = Object.values(world.critters);
      expect(allCritters).toHaveLength(41);
      for (const critter of allCritters) {
        const kb = battlePeekData(world, battleStateFor(critter.id), { inputMode: "keyboard" });
        const pad = battlePeekData(world, battleStateFor(critter.id), { inputMode: "gamepad" });
        if (kb === null || pad === null) throw new Error(`Missing peek for ${critter.id}`);
        expect(kb.tip.length, `${critter.id} <= 72 chars`).toBeLessThanOrEqual(72);
        expect(kb.tip, `${critter.id} keyboard tip`).not.toMatch(STALE_TIMING_COPY);
        expect(pad.tip, `${critter.id} gamepad tip`).not.toMatch(STALE_TIMING_COPY);
      }

      // Keepsake Dream Blessings: Coastal Harmony reflects live +4% Great/Dodge & +4 Flute Calm.
      expect(KEEPSAKE_BLESSINGS["shell-shard"].title).toBe("Coastal Harmony");
      expect(KEEPSAKE_BLESSINGS["shell-shard"].effectNote).toBe("+4% Great/Dodge & +4 Flute Calm");
      for (const id of KEEPSAKE_BLESSING_IDS) {
        const spec = KEEPSAKE_BLESSINGS[id];
        expect(spec.summary, `blessing ${id} summary`).not.toMatch(STALE_TIMING_COPY);
        expect(spec.effectNote, `blessing ${id} effectNote`).not.toMatch(STALE_TIMING_COPY);
      }
    });

    it(
      "preserves clean Gamepad confirm -> A adaptation on chain critters in battlePeekData",
      () => {
      for (const critterId of ["fountain-frog", "crab"] as const) {
        const kb = battlePeekData(world, battleStateFor(critterId), { inputMode: "keyboard" });
        const pad = battlePeekData(world, battleStateFor(critterId), { inputMode: "gamepad" });
        expect(kb?.tip).toContain("press confirm for big Calm");
        expect(pad?.tip).toContain("press A for big Calm");
        expect(pad?.tip).not.toContain("confirm");
      }
    });

    it("enforces strict line caps and <= 100-column formatting across touched modules", () => {
      expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(480);
      expect(lineCount("src/ui/battle-peek.ts")).toBeLessThan(310);

      const uiFiles = readdirSync("src/ui")
        .filter((name) => name.endsWith(".ts"))
        .sort();
      for (const file of uiFiles) {
        const count = lineCount(join("src/ui", file));
        expect(count, `src/ui/${file} must stay < 560 lines (got ${count})`).toBeLessThan(560);
      }

      for (const file of [
        "src/core/bestiary.ts",
        "src/core/blessings.ts",
        "src/ui/battle-peek.ts",
        "src/ui/journal-bestiary.ts",
      ]) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (const [idx, line] of lines.entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);
