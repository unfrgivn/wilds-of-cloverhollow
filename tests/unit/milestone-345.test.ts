import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, evaluatePuzzleLedger, type State } from "../../src/core";
import {
  evaluateStoryChronicle,
  evaluateStoryChronicleWithHint,
} from "../../src/core/story-chronicle";
import { CHRONICLE_TABS, describeChronicleTab } from "../../src/ui/journal-chronicle-acts";
import { describePuzzlesTab, puzzlesSignature } from "../../src/ui/journal-chronicle-puzzles";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const loadedFixture = fixtures["new-game"];
if (loadedFixture === undefined) throw new Error("new-game fixture missing");
const newGameFixture = loadedFixture;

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

describe("Milestone 343: Dynamic Valley Spatial Puzzles Ledger Tab in Valley Chronicle", () => {
  it("dynamically discovers all 19 spatial puzzles across 12 areas with tags & rewards", () => {
    const empty = evaluatePuzzleLedger(world, {});
    expect(empty.totalCount).toBe(19);
    expect(empty.solvedCount).toBe(0);
    expect(empty.complete).toBe(false);
    expect(empty.entries).toHaveLength(19);

    const areas = new Set(empty.entries.map((entry) => entry.areaId));
    expect(areas.size).toBe(12);
    expect(areas.has("harness")).toBe(false);

    // Every entry carries non-empty derived mechanics, areaName, accent, rewardLabel, zero Milo.
    for (const entry of empty.entries) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.areaName.length).toBeGreaterThan(0);
      expect(entry.mechanics.length).toBeGreaterThan(0);
      expect(entry.rewardLabel.length).toBeGreaterThan(0);
      expect(entry.accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(JSON.stringify(empty)).not.toMatch(/milo/i);

    const byId = new Map(empty.entries.map((entry) => [entry.id, entry]));

    // Verify all 6 PR #73 Bonus Biome Multi-Step Puzzles with Coins + Star Scraps + Snacks.
    const baySolar = byId.get("bay-solar-cache");
    expect(baySolar?.mechanics).toContain("Sunlight Prism");
    expect(baySolar?.mechanics).toContain("Sue Co-op");
    expect(baySolar?.rewardLabel).toBe("15 coins · 2 Star Scraps · 1 snack");

    const cavernVault = byId.get("cavern-geode-vault");
    expect(cavernVault?.mechanics).toContain("UV Prism");
    expect(cavernVault?.mechanics).toContain("Harmony Flute");
    expect(cavernVault?.rewardLabel).toBe("18 coins · 2 Star Scraps · 1 snack");

    const woodsCache = byId.get("woods-sunbeam-cache");
    expect(woodsCache?.mechanics).toContain("Maddie Co-op");
    expect(woodsCache?.mechanics).toContain("Jordan Co-op");
    expect(woodsCache?.mechanics).toContain("Rainbow Lasso");
    expect(woodsCache?.rewardLabel).toBe("16 coins · 2 Star Scraps · 1 snack");

    const passFrost = byId.get("pass-frost-prism-cache");
    expect(passFrost?.mechanics).toContain("UV Prism");
    expect(passFrost?.mechanics).toContain("Harmony Flute");
    expect(passFrost?.rewardLabel).toBe("16 coins · 2 Star Scraps · 1 snack");

    const hillsPrism = byId.get("hills-meadow-prism");
    expect(hillsPrism?.mechanics).toContain("Sunlight Prism");
    expect(hillsPrism?.mechanics).toContain("Maddie Co-op");
    expect(hillsPrism?.rewardLabel).toBe("14 coins · 1 Star Scrap · 1 snack");

    const islandBeacon = byId.get("island-starlight-beacon");
    expect(islandBeacon?.mechanics).toContain("Sunlight Prism");
    expect(islandBeacon?.mechanics).toContain("Sue Co-op");
    expect(islandBeacon?.mechanics).toContain("Rainbow Lasso");
    expect(islandBeacon?.rewardLabel).toBe("20 coins · 3 Star Scraps · 2 snacks");

    // Verify core mechanics across classic puzzles: Pushables, Vine Bridge, Story Milestone.
    const gym = byId.get("gym-supply-puzzle");
    expect(gym?.title).toBe("Gym Supply Vault");
    expect(gym?.mechanics).toContain("Pushables");
    expect(gym?.mechanics).toContain("Floor Plate");
    expect(gym?.mechanics).toContain("Rainbow Lasso");

    const vine = byId.get("woods-vine-harmony");
    expect(vine?.mechanics).toContain("Harmony Flute");
    expect(vine?.mechanics).toContain("Vine Bridge");

    const seal = byId.get("mist-forest-seal");
    expect(seal?.title).toBe("Enchanted Forest Seal");
    expect(seal?.mechanics).toEqual(["UV Lantern", "Rainbow Lasso", "Harmony Flute"]);
    expect(seal?.rewardLabel).toBe("Story Milestone");

    // Partial solved (4/19) & Full completion (19/19).
    const partial = evaluatePuzzleLedger(world, {
      puzzles: {
        "gym-supply-puzzle": true,
        "bay-solar-cache": true,
        "cavern-geode-vault": true,
        "woods-sunbeam-cache": true,
      },
    });
    expect(partial.solvedCount).toBe(4);
    expect(partial.totalCount).toBe(19);
    expect(partial.complete).toBe(false);
    expect(puzzlesSignature(partial)).not.toBe(puzzlesSignature(empty));

    const allSolvedFlags: Record<string, boolean> = Object.fromEntries(
      empty.entries.map((entry) => [entry.id, true]),
    );
    const full = evaluatePuzzleLedger(world, { puzzles: allSolvedFlags });
    expect(full.solvedCount).toBe(19);
    expect(full.totalCount).toBe(19);
    expect(full.complete).toBe(true);
    expect(describePuzzlesTab(full).countText).toBe("★ 19/19 Solved!");

    // Future expansion puzzle auto-discovered with automatic Title-Case fallback (no hardcoding).
    const baseGym = world.areas.gym;
    expect(baseGym).toBeDefined();
    if (baseGym !== undefined) {
      const expanded = evaluatePuzzleLedger(
        {
          areas: {
            ...world.areas,
            "star-vault": {
              ...baseGym,
              id: "star-vault",
              name: "Starlight Vault",
              land: "enchanted",
              puzzles: {
                bells: [{ id: "vault-chime", x: 100, y: 100, sequence: ["up"] }],
                goals: [{ id: "star-vault-crystal-lock", requireBells: ["vault-chime"] }],
              },
            },
          },
        },
        {},
      );
      expect(expanded.totalCount).toBe(20);
      const custom = expanded.entries.find((e) => e.id === "star-vault-crystal-lock");
      expect(custom?.title).toBe("Star Vault Crystal Lock");
      expect(custom?.mechanics).toEqual(["Harmony Flute"]);
      expect(custom?.rewardLabel).toBe("Story Milestone");
    }
  });

  it("wires puzzles onto evaluateStoryChronicleWithHint while keeping evaluateStoryChronicle pure",
    () => {
      const minimal = evaluateStoryChronicle(
        { storyVariable: () => false },
        { ink: "", cutscenesSeen: [] },
      );
      expect(minimal.puzzles).toBeUndefined();
      expect(puzzlesSignature(minimal.puzzles)).toBe("none");

      const base: State = createState(world, newGameFixture);
      const seeded: State = {
        ...base,
        puzzles: {
          "gym-supply-puzzle": true,
          "bay-solar-cache": true,
          "cavern-geode-vault": true,
          "woods-sunbeam-cache": true,
        },
      };
      const chronicle = evaluateStoryChronicleWithHint(world, seeded);
      expect(chronicle.puzzles?.solvedCount).toBe(4);
      expect(chronicle.puzzles?.totalCount).toBe(19);
      expect(CHRONICLE_TABS).toEqual(["quests", "clues", "scenes", "campaign", "puzzles"]);

      const copy = describeChronicleTab("puzzles", chronicle);
      expect(copy.tabLabels.puzzles).toBe("Puzzles · 4/19");
      expect(copy.gridLabel).toBe("Valley spatial puzzles");
      expect(copy.countText).toBe("4/19 Solved");
      expect(copy.complete).toBe(false);
      expect(copy.footerText).toContain("Lantern, Lasso, Flute");
      expect(JSON.stringify(copy)).not.toMatch(/milo/i);
    },
  );

  it("enforces line caps, chunk routing, CSS hygiene & global <560-line src/ gate", () => {
    expect(routeModule("/repo/src/core/puzzle-ledger.ts")).toBe("core-engine");
    expect(routeModule("/repo/src/ui/journal-chronicle-puzzles.ts")).toBe("ui-journal-modals");

    expect(lineCount("src/core/puzzle-ledger.ts")).toBeLessThan(210);
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
    expect(lineCount("src/ui/journal-chronicle-acts.ts")).toBeLessThan(140);
    expect(lineCount("src/ui/journal-chronicle-puzzles.ts")).toBeLessThan(120);
    expect(lineCount("src/ui/journal-chronicle-puzzles.css")).toBeLessThan(160);

    const puzCss = readFileSync("src/ui/journal-chronicle-puzzles.css", "utf8");
    expect(puzCss).toContain("-webkit-touch-callout: none;");
    expect(puzCss).toContain(".journal-puzzle-card:focus-visible");
    expect(puzCss).toContain("outline: 3px solid #6b9e56;");
    expect(puzCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(puzCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(puzCss).toContain(':root[data-reduced-motion="on"]');

    const puzTs = readFileSync("src/ui/journal-chronicle-puzzles.ts", "utf8");
    expect(puzTs).not.toMatch(/<text\b/i);
    expect(puzTs).toContain('setAttribute(card, "role", "listitem")');

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
