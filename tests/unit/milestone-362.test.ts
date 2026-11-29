import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  setInkVariables,
  STAR_GEM_VARIABLES,
  type PartyMember,
  type State,
} from "../../src/core";
import { evaluateMeritRibbons, MERIT_RIBBON_IDS } from "../../src/core/ribbons";
import { defaultMinigameRecords, type MinigameRecords } from "../../src/platform/minigame-records";
import * as journalRibbons from "../../src/ui/journal-ribbons";
import * as journalRibbonsArt from "../../src/ui/journal-ribbons-art";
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

describe("Milestone 360: 20-Ribbon 5x4 Valley Merit Ribbons Tapestry & Filter Pills", () => {
  it("steps RibbonTapestryFilter circularly forward and backward across all 3 pills", () => {
    expect(journalRibbons.RIBBON_TAPESTRY_FILTERS).toEqual(["all", "earned", "unearned"]);

    expect(journalRibbons.stepRibbonTapestryFilter("all", 1)).toBe("earned");
    expect(journalRibbons.stepRibbonTapestryFilter("earned", 1)).toBe("unearned");
    expect(journalRibbons.stepRibbonTapestryFilter("unearned", 1)).toBe("all");

    expect(journalRibbons.stepRibbonTapestryFilter("all", -1)).toBe("unearned");
    expect(journalRibbons.stepRibbonTapestryFilter("unearned", -1)).toBe("earned");
    expect(journalRibbons.stepRibbonTapestryFilter("earned", -1)).toBe("all");

    expect(journalRibbons.ribbonGridColumnCount(1280)).toBe(5);
    expect(journalRibbons.ribbonGridColumnCount(874)).toBe(5);
    expect(journalRibbons.ribbonGridColumnCount(720)).toBe(2);
    expect(journalRibbons.ribbonGridColumnCount(667)).toBe(2);
    expect(journalRibbons.emptyRibbonFilterMessage("earned")).toContain("No Merit Ribbons");
    expect(journalRibbons.emptyRibbonFilterMessage("unearned")).toContain("Legend");
  });

  it("filters all 20 MERIT_RIBBON_IDS across 0 earned, 8 earned, and 20/20 Valley Legend", () => {
    const { world, fixtures } = loadContent();
    const baseFixture = fixtures["new-game"];
    if (baseFixture === undefined) throw new Error("Missing new-game fixture");
    const baseState = createState(world, baseFixture);

    const makeMember = (id: string): PartyMember => ({
      id,
      xp: 0,
      x: 0,
      y: 0,
      facing: "down",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    const withVars = (state: State, vars: Record<string, boolean>): State => ({
      ...state,
      ink: setInkVariables(state.ink, vars),
    });

    expect(MERIT_RIBBON_IDS).toHaveLength(20);

    // 1. 0/20 fresh save
    const emptySummary = evaluateMeritRibbons(world, baseState);
    expect(emptySummary.ribbons).toHaveLength(20);
    expect(journalRibbons.filterMeritRibbons(emptySummary.ribbons, "all")).toHaveLength(20);
    expect(journalRibbons.filterMeritRibbons(emptySummary.ribbons, "earned")).toHaveLength(0);
    expect(journalRibbons.filterMeritRibbons(emptySummary.ribbons, "unearned")).toHaveLength(20);

    // 2. 8/20 mid-journey
    const midState: State = withVars(
      {
        ...baseState,
        stickers: ["fountain-frog", "pond-pup", "ribbon-bunny"],
        prizes: world.arcade.prizes.slice(0, 4).map((p) => p.id),
        caughtFish: { minnow: 2, perch: 1 },
        party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
        decor: { swatch: "sunlit-meadow", unlockedSwatches: ["sunlit-meadow"] },
        puzzles: { "cavern-prism": true },
      },
      {
        buster_reward: true,
        summit_aurora_read: true,
        sanctuary_reward_14: true,
        gem_park: true,
        gem_bay: true,
        gem_pass: true,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
      },
    );
    const midRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 450 };
    const midSummary = evaluateMeritRibbons(world, midState, midRecords);
    const midAll = journalRibbons.filterMeritRibbons(midSummary.ribbons, "all");
    const midEarned = journalRibbons.filterMeritRibbons(midSummary.ribbons, "earned");
    const midUnearned = journalRibbons.filterMeritRibbons(midSummary.ribbons, "unearned");
    expect(midAll).toHaveLength(20);
    expect(midAll).not.toBe(midSummary.ribbons);
    expect(midEarned).toHaveLength(8);
    expect(midEarned.every((r) => r.earned)).toBe(true);
    expect(midUnearned).toHaveLength(12);
    expect(midUnearned.every((r) => !r.earned)).toBe(true);

    // 3. 20/20 Valley Legend
    const allFish = Object.fromEntries(world.arcade.fish.catches.map((item) => [item.id, 1]));
    const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((id) => [id, true]));
    const fullState: State = withVars(
      {
        ...baseState,
        stickers: world.stickers.catalogue.map((s) => s.id),
        prizes: world.arcade.prizes.map((p) => p.id),
        caughtFish: allFish,
        party: [makeMember("maddie"), makeMember("sue"), makeMember("jordan")],
        encore: { bosses: {}, trophies: ["trophy-gull"] },
        decor: { swatch: "starlight-cozy", unlockedSwatches: ["starlight-cozy"] },
        puzzles: { "cavern-prism": true },
      },
      {
        cavern_chime_rung: true,
        spice_returned: true,
        gem_reward_all: true,
        sanctuary_reward_14: true,
        sue_compass: true,
        jordan_clover: true,
        buster_reward: true,
        milo_loft_visited: true,
        rosie_cottage_visited: true,
        summit_aurora_read: true,
        island_shells_solved: true,
        festival_toast_done: true,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
        h2h_sue_jordan_done: true,
        h2h_clubhouse_trio_done: true,
        h2h_sanctuary_encore_done: true,
        ...allGems,
      },
    );
    const fullRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 620 };
    const fullSummary = evaluateMeritRibbons(world, fullState, fullRecords);
    expect(journalRibbons.filterMeritRibbons(fullSummary.ribbons, "all")).toHaveLength(20);
    expect(journalRibbons.filterMeritRibbons(fullSummary.ribbons, "earned")).toHaveLength(20);
    expect(journalRibbons.filterMeritRibbons(fullSummary.ribbons, "unearned")).toHaveLength(0);
  });

  it("enforces zero-cycle art split, ARIA 1.2, zero-sticky-hover & strict line caps", () => {
    // Reference-identical re-exports and zero circular imports.
    expect(journalRibbons.createHeaderRibbonEmblem).toBe(
      journalRibbonsArt.createHeaderRibbonEmblem,
    );
    expect(journalRibbons.createMeritRibbonEmblem).toBe(journalRibbonsArt.createMeritRibbonEmblem);
    expect(journalRibbons.meritRibbonEmblemMarkup).toBe(journalRibbonsArt.meritRibbonEmblemMarkup);
    expect(journalRibbons.RIBBON_TAPESTRY_FILTERS).toBe(journalRibbonsArt.RIBBON_TAPESTRY_FILTERS);
    expect(journalRibbons.stepRibbonTapestryFilter).toBe(
      journalRibbonsArt.stepRibbonTapestryFilter,
    );
    expect(journalRibbons.filterMeritRibbons).toBe(journalRibbonsArt.filterMeritRibbons);
    expect(journalRibbons.emptyRibbonFilterMessage).toBe(
      journalRibbonsArt.emptyRibbonFilterMessage,
    );
    expect(journalRibbons.ribbonGridColumnCount).toBe(journalRibbonsArt.ribbonGridColumnCount);

    const artSrc = readFileSync("src/ui/journal-ribbons-art.ts", "utf8");
    expect(artSrc).not.toMatch(/from\s+["']\.\/journal-ribbons["']/);
    expect(artSrc).not.toMatch(/<text\b/i);

    const ribbonsSrc = readFileSync("src/ui/journal-ribbons.ts", "utf8");
    expect(ribbonsSrc).toContain('setAttribute(filterBar, "role", "group")');
    expect(ribbonsSrc).toContain(
      'setAttribute(filterBar, "aria-label", "Filter Valley Merit Ribbons")',
    );
    expect(ribbonsSrc).toContain('setAttribute(filterBtns[key], "data-ribbon-filter", key)');
    expect(ribbonsSrc).toContain('setAttribute(filterBtns[key], "aria-pressed"');
    expect(ribbonsSrc).toContain("modalDigitIndex(event, RIBBON_TAPESTRY_FILTERS.length)");
    expect(ribbonsSrc).toContain("BracketLeft");
    expect(ribbonsSrc).toContain("BracketRight");
    expect(ribbonsSrc).toContain("stepTab");
    expect(ribbonsSrc).not.toMatch(/<text\b/i);

    const ribbonsCss = readFileSync("src/ui/journal-ribbons.css", "utf8");
    expect(ribbonsCss).toContain("width: min(880px, calc(100% - 10px));");
    expect(ribbonsCss).toContain("grid-template-columns: repeat(5, minmax(0, 1fr));");
    expect(ribbonsCss).toContain(".journal-ribbons-filter:focus-visible");
    expect(ribbonsCss).toContain("outline: 3px solid #6b9e56;");
    expect(ribbonsCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(ribbonsCss).toContain(':root[data-touch="on"] .journal-ribbons-filter');
    expect(ribbonsCss).toContain("min-height: 44px;");

    // Vite chunk routing.
    expect(routeModule("/repo/src/ui/journal-ribbons.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/ui/journal-ribbons-art.ts")).toBe("ui-journal-modals");

    // Line budgets.
    expect(lineCount("src/ui/journal-ribbons.ts")).toBeLessThan(320);
    expect(lineCount("src/ui/journal-ribbons.ts")).toBeLessThan(280);
    expect(lineCount("src/ui/journal-ribbons-art.ts")).toBeLessThan(175);

    for (const file of listTsFiles("src")) {
      if (file.endsWith("types.ts")) continue;
      const lines = lineCount(file);
      expect(lines, `${file} exceeds <=520 line cap (${lines})`).toBeLessThanOrEqual(520);
    }
  });
});
