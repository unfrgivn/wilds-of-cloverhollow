import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  isBellStyle,
  isBridgeStyle,
  isGrappleKind,
  isPrismOrientation,
  isPushableKind,
  optionalBoolean,
  optionalNonEmptyString,
  optionalPositive,
  optionalStringList,
  parseEmitters,
  parseMirrors,
  parsePlates,
  parsePushables,
  parseReceivers,
  parseUniqueIds,
} from "../../src/content/puzzle-element-parsers";
import { parseAreaPuzzles } from "../../src/content/puzzle-parsers";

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

describe(
  "Milestone 344: Zero-Cycle puzzle-element-parsers Split & Bonus-Biome Puzzle Integrity (E19BY)",
  () => {
    it("keeps puzzle-element-parsers.ts zero-cycle and enforces strict line budgets", () => {
      const elementSrc = readFileSync("src/content/puzzle-element-parsers.ts", "utf8");
      expect(elementSrc).not.toMatch(/from\s+["']\.\/puzzle-parsers["']/);

      expect(lineCount("src/content/puzzle-parsers.ts")).toBeLessThan(350);
      expect(lineCount("src/content/puzzle-element-parsers.ts")).toBeLessThan(245);

      for (const file of listTsFiles("src/content")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 520 lines (got ${lines})`).toBeLessThanOrEqual(520);
      }
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        const lines = lineCount(file);
        expect(lines, `${file} must stay < 560 lines (got ${lines})`).toBeLessThan(560);
      }

      // Direct pure guard/helper sanity checks on extracted primitives.
      expect(isPushableKind("rock")).toBe(true);
      expect(isPushableKind("crate")).toBe(true);
      expect(isPushableKind("snowball")).toBe(true);
      expect(isPushableKind("pillow")).toBe(false);
      expect(isPrismOrientation("ne")).toBe(true);
      expect(isPrismOrientation("up")).toBe(false);
      expect(isBellStyle("shrine")).toBe(true);
      expect(isGrappleKind("lever")).toBe(true);
      expect(isBridgeStyle("vine")).toBe(true);
      expect(optionalPositive({ r: 28 }, "r", "test.json", "r")).toBe(28);
      expect(optionalBoolean({ ok: false }, "ok", "test.json", "ok")).toBe(false);
      expect(optionalNonEmptyString({ who: "sue" }, "who", "test.json", "who")).toBe("sue");
      expect(optionalStringList({ ids: ["a", "b"] }, "ids", "test.json", "ids")).toEqual([
        "a",
        "b",
      ]);
      expect(parseUniqueIds(["a", "b"], "test.json", "puzzles.goals").size).toBe(2);
      expect(parsePushables(undefined, "test.json")).toBeUndefined();
      expect(parseMirrors(undefined, "test.json")).toBeUndefined();
      expect(parseReceivers(undefined, "test.json")).toBeUndefined();
    });

    it("parses all 6 PR #73 bonus biome puzzles & requiredCompanion/sunlight/reward fields", () => {
      const { world } = loadContent();

      const expectedBonusGoals = [
        {
          area: "cavern",
          goalId: "cavern-geode-vault",
          emitterId: "cavern-bonus-emitter",
          requiresLantern: true,
          plateId: undefined,
          preferredCompanion: undefined,
          rewardCoins: 18,
          rewardSnacks: 1,
          rewardScraps: 2,
        },
        {
          area: "woods",
          goalId: "woods-sunbeam-cache",
          emitterId: undefined,
          requiresLantern: undefined,
          plateId: "woods-plate-left",
          preferredCompanion: "maddie",
          rewardCoins: 16,
          rewardSnacks: 1,
          rewardScraps: 2,
        },
        {
          area: "bay",
          goalId: "bay-solar-cache",
          emitterId: "bay-solar-emitter",
          requiresLantern: false,
          plateId: "bay-tide-plate",
          preferredCompanion: "sue",
          rewardCoins: 15,
          rewardSnacks: 1,
          rewardScraps: 2,
        },
        {
          area: "pass",
          goalId: "pass-frost-prism-cache",
          emitterId: "pass-frost-emitter",
          requiresLantern: true,
          plateId: undefined,
          preferredCompanion: undefined,
          rewardCoins: 16,
          rewardSnacks: 1,
          rewardScraps: 2,
        },
        {
          area: "hills",
          goalId: "hills-meadow-prism",
          emitterId: "hills-sun-emitter",
          requiresLantern: false,
          plateId: "hills-clover-plate",
          preferredCompanion: "maddie",
          rewardCoins: 14,
          rewardSnacks: 1,
          rewardScraps: 1,
        },
        {
          area: "island",
          goalId: "island-starlight-beacon",
          emitterId: "island-beacon-emitter",
          requiresLantern: false,
          plateId: "island-beacon-plate",
          preferredCompanion: "sue",
          rewardCoins: 20,
          rewardSnacks: 2,
          rewardScraps: 3,
        },
      ] as const;

      for (const spec of expectedBonusGoals) {
        const area = world.areas[spec.area];
        expect(area, `missing area ${spec.area}`).toBeDefined();
        const puzzles = area?.puzzles;
        expect(puzzles, `missing puzzles in ${spec.area}`).toBeDefined();

        const goal = puzzles?.goals?.find((entry) => entry.id === spec.goalId);
        expect(goal, `missing goal ${spec.goalId}`).toBeDefined();
        expect(goal?.rewardCoins).toBe(spec.rewardCoins);
        expect(goal?.rewardSnacks).toBe(spec.rewardSnacks);
        expect(goal?.rewardScraps).toBe(spec.rewardScraps);

        if (spec.emitterId !== undefined) {
          const emitter = puzzles?.emitters?.find((entry) => entry.id === spec.emitterId);
          expect(emitter, `missing emitter ${spec.emitterId}`).toBeDefined();
          expect(emitter?.requiresLantern).toBe(spec.requiresLantern);
        }
        if (spec.plateId !== undefined) {
          const plate = puzzles?.plates?.find((entry) => entry.id === spec.plateId);
          expect(plate, `missing plate ${spec.plateId}`).toBeDefined();
          expect(plate?.companionHold).toBe(true);
          expect(plate?.preferredCompanion).toBe(spec.preferredCompanion);
        }
      }

      // Verify strict requiredCompanion + sunlight emitter parsing via extracted parsers.
      const plates = parsePlates(
        [
          {
            id: "sue-only-plate",
            x: 240,
            y: 360,
            radius: 28,
            companionHold: true,
            requiredCompanion: "sue",
          },
        ],
        "m344.json",
      );
      expect(plates?.[0]?.requiredCompanion).toBe("sue");

      const emitters = parseEmitters(
        [{ id: "sun-beam", x: 120, y: 360, direction: "right", requiresLantern: false }],
        "m344.json",
      );
      expect(emitters?.[0]?.requiresLantern).toBe(false);

      const parsed = parseAreaPuzzles(
        {
          plates: [
            {
              id: "sue-only-plate",
              x: 240,
              y: 360,
              companionHold: true,
              requiredCompanion: "sue",
            },
          ],
          emitters: [
            { id: "sun-beam", x: 120, y: 360, direction: "right", requiresLantern: false },
          ],
          receivers: [{ id: "sun-recv", x: 320, y: 360 }],
          goals: [
            {
              id: "sun-goal",
              requirePlates: ["sue-only-plate"],
              requireReceivers: ["sun-recv"],
              rewardCoins: 10,
              rewardSnacks: 2,
              rewardScraps: 3,
            },
          ],
        },
        "m344.json",
      );
      expect(parsed?.plates?.[0]?.requiredCompanion).toBe("sue");
      expect(parsed?.emitters?.[0]?.requiresLantern).toBe(false);
      expect(parsed?.goals?.[0]?.rewardSnacks).toBe(2);
      expect(parsed?.goals?.[0]?.rewardScraps).toBe(3);

      expect(() =>
        parseAreaPuzzles(
          {
            plates: [{ id: "p1", x: 10, y: 10 }],
            goals: [{ id: "g1", requirePlates: ["p1"], rewardScraps: -1 }],
          },
          "m344.json",
        ),
      ).toThrow(/puzzles\.goals\[0\]\.rewardScraps/);
    });
  },
);
