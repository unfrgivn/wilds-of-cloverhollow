import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, STAR_GEM_VARIABLES } from "../../src/core";
import { buildJournalView, type JournalViewParams } from "../../src/shell/journal-view-model";
import * as mapHelpers from "../../src/ui/journal-map-helpers";
import * as mapObjective from "../../src/ui/journal-map-objective";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listAllTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listAllTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

const SAMPLE_LANDS: readonly mapHelpers.JournalMapLand[] = [
  { id: "cloverhollow", name: "Cloverhollow", busStop: true, x: 1200, y: 1250 },
  { id: "bay", name: "Bubblegum Bay", busStop: true, x: 1850, y: 980 },
  { id: "enchanted", name: "???", busStop: false, x: 1180, y: 760 },
];

const SAMPLE_OBJECTIVE: mapHelpers.MapStoryObjective = {
  landId: "cloverhollow",
  chapter: "Act 1",
  whereNext: "Right here in Town Plaza",
  whatToDo: "Inspect the fizzing pink fountain in town plaza.",
};

describe("Milestone 332: Valley Map Guiding Butterfly Beacon & Atlas Next-Step Callout", () => {
  it("resolves revealed story objective lands and hides fog-of-war or absent objectives", () => {
    expect(mapHelpers.resolveMapStoryObjectiveLand({ lands: SAMPLE_LANDS })).toBeNull();
    expect(
      mapHelpers.resolveMapStoryObjectiveLand({ lands: SAMPLE_LANDS, storyObjective: null }),
    ).toBeNull();

    const matched = mapHelpers.resolveMapStoryObjectiveLand({
      lands: SAMPLE_LANDS,
      storyObjective: SAMPLE_OBJECTIVE,
    });
    expect(matched).toEqual({ land: SAMPLE_LANDS[0], objective: SAMPLE_OBJECTIVE });

    // Fog-of-war unrevealed land ("???") must never leak a map beacon.
    expect(
      mapHelpers.resolveMapStoryObjectiveLand({
        lands: SAMPLE_LANDS,
        storyObjective: { ...SAMPLE_OBJECTIVE, landId: "enchanted" },
      }),
    ).toBeNull();

    // Missing land id returns null cleanly.
    expect(
      mapHelpers.resolveMapStoryObjectiveLand({
        lands: SAMPLE_LANDS,
        storyObjective: { ...SAMPLE_OBJECTIVE, landId: "unknown-land" },
      }),
    ).toBeNull();
  });

  it("prepends '★ Next Story:' strictly on the matching revealed land in resolveAtlasPins", () => {
    const baseView: mapHelpers.JournalMapView = {
      lands: SAMPLE_LANDS,
      currentLand: "cloverhollow",
      landProgress: {
        cloverhollow: { owned: 0, total: 10 },
        bay: { owned: 0, total: 5 },
      },
      busRoutes: [],
      storyObjective: SAMPLE_OBJECTIVE,
      stickersOwned: 0,
      stickersTotal: 24,
      prizesOwned: 0,
      prizesTotal: 13,
    };

    // Fallback path (no precomputed atlasPins).
    const fallbackPins = mapHelpers.resolveAtlasPins(baseView);
    const townPin = fallbackPins.get("cloverhollow");
    const bayPin = fallbackPins.get("bay");
    const enchantedPin = fallbackPins.get("enchanted");
    expect(townPin?.objectives[0]).toBe("★ Next Story: Right here in Town Plaza");
    expect(bayPin?.objectives.some((line) => line.startsWith("★ Next Story:"))).toBe(false);
    expect(enchantedPin?.objectives).toEqual([]);
    if (townPin !== undefined) {
      expect(mapHelpers.classifyObjective(townPin.objectives[0] ?? "", townPin)).toBe("story");
    }

    // Precomputed atlasPins path must not mutate the input array.
    const originalObjectives = ["1 Star Gem hidden", "Bus stop unlocked"];
    const precomputedPins = mapHelpers.resolveAtlasPins({
      ...baseView,
      atlasPins: [
        {
          landId: "cloverhollow",
          name: "Cloverhollow",
          revealed: true,
          isCurrent: true,
          stickers: { owned: 0, total: 10 },
          gemsFound: 0,
          gemsTotal: 1,
          gemsRemaining: 1,
          activeBosses: [],
          hasUncalmedBoss: false,
          busStop: "unlocked",
          gardenNote: null,
          gardenReady: false,
          stickersComplete: false,
          landComplete: false,
          objectives: originalObjectives,
        },
      ],
    });
    expect(precomputedPins.get("cloverhollow")?.objectives).toEqual([
      "★ Next Story: Right here in Town Plaza",
      "1 Star Gem hidden",
      "Bus stop unlocked",
    ]);
    expect(originalObjectives).toEqual(["1 Star Gem hidden", "Bus stop unlocked"]);

    // Unrevealed fog-of-war land must not receive a Next Story bullet.
    const fogPins = mapHelpers.resolveAtlasPins({
      ...baseView,
      storyObjective: { ...SAMPLE_OBJECTIVE, landId: "enchanted" },
    });
    expect(fogPins.get("enchanted")?.objectives).toEqual([]);
  });

  it("wires buildJournalView storyObjective with wayfinder toggle, completion, & §1.2 secrecy",
    () => {
      const { world, fixtures } = loadContent();
      const plazaFixture = fixtures["plaza"];
      expect(plazaFixture).toBeDefined();
      if (plazaFixture === undefined) return;

      const openState = { ...createState(world, plazaFixture), journalOpen: true };
      const shared: JournalViewParams = {
        world,
        state: openState,
        notes: [],
        mapCentres: {},
        art: { stickerArt: () => null, prizeArt: () => null, fishArt: () => null },
        muted: false,
        level: 1,
        musicMuted: false,
        musicLevel: 0.75,
        ambienceMuted: false,
        nowPlaying: "Cloverhollow",
        gentleTiming: false,
        keyHints: true,
        textSpeed: "cozy",
        reducedMotion: false,
        hasLantern: false,
        hasFlute: false,
        hasLasso: false,
      };

      const defaultOn = buildJournalView(shared);
      expect(defaultOn.storyObjective).not.toBeNull();
      expect(defaultOn.storyObjective?.landId).toBe("cloverhollow");
      expect(defaultOn.storyObjective?.whereNext.length).toBeGreaterThan(0);
      // §1.2 Milo secrecy pre-reveal.
      expect(JSON.stringify(defaultOn.storyObjective)).not.toMatch(/milo/i);

      const explicitOn = buildJournalView({ ...shared, wayfinderEnabled: true });
      expect(explicitOn.storyObjective).toEqual(defaultOn.storyObjective);

      // Toggling Guiding Butterfly OFF immediately clears the map story objective.
      const wayfinderOff = buildJournalView({ ...shared, wayfinderEnabled: false });
      expect(wayfinderOff.storyObjective).toBeNull();

      // Closed journal skips projecting map story objective.
      const closed = buildJournalView({
        ...shared,
        state: { ...openState, journalOpen: false },
      });
      expect(closed.storyObjective).toBeNull();

      // Completed story + all Star Gems + Barnaby rewarded -> storyObjective is null.
      const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((v) => [v, true]));
      const completedState = {
        ...createState(world, {
          ...plazaFixture,
          variables: {
            ...(plazaFixture.variables ?? {}),
            festival_toast_done: true,
            gem_reward_all: true,
            ...allGems,
          },
        }),
        journalOpen: true,
      };
      const completeView = buildJournalView({ ...shared, state: completedState });
      expect(completeView.chronicle?.storyHint?.complete).toBe(true);
      expect(completeView.storyObjective).toBeNull();
    },
  );

  it("enforces zero-<text> SVG, chunk routing, <560 map gate, & global <=600 src/ gate", () => {
    expect(mapHelpers.resolveMapStoryObjectiveLand).toBe(mapObjective.resolveMapStoryObjectiveLand);
    expect(mapHelpers.createMapStoryBeacon).toBe(mapObjective.createMapStoryBeacon);
    expect(routeModule("/repo/src/ui/journal-map-objective.ts")).toBe("ui-journal-modals");

    const objSrc = readFileSync("src/ui/journal-map-objective.ts", "utf8");
    const helpersSrc = readFileSync("src/ui/journal-map-helpers.ts", "utf8");
    const mapSrc = readFileSync("src/ui/journal-map.ts", "utf8");
    expect(objSrc).not.toMatch(/from\s+["']\.\/journal-map(?:-helpers)?["']/);
    expect(objSrc).not.toMatch(/<text\b/i);
    expect(helpersSrc).not.toMatch(/<text\b/i);
    expect(mapSrc).not.toMatch(/<text\b/i);

    expect(lineCount("src/ui/journal-map.ts")).toBeLessThan(560);
    expect(lineCount("src/ui/journal-map.ts")).toBeLessThanOrEqual(555);
    expect(lineCount("src/ui/journal-map-helpers.ts")).toBeLessThan(290);
    expect(lineCount("src/ui/journal-map-objective.css")).toBeLessThan(100);
    expect(lineCount("src/shell/journal-view-model.ts")).toBeLessThan(420);

    for (const file of listAllTsFiles("src")) {
      if (file === "src/core/types.ts" || file === "src/main.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 600 lines (got ${lines})`).toBeLessThanOrEqual(600);
    }
  });
});
