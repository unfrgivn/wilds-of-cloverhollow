import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  evaluatePuzzleLedger,
  setInkVariables,
  STAR_GEM_VARIABLES,
  type PartyMember,
  type State,
} from "../../src/core";
import {
  defaultMinigameRecords,
  type MinigameRecords,
} from "../../src/platform/minigame-records";
import { evaluateSlotMastery } from "../../src/shell/save-slots-mastery";
import { summarizeSlot } from "../../src/shell/save-slots-summary";
import {
  createBookmarkKeycap,
  createBookmarkMasteryNodes,
  formatSlotMasteryAriaSuffix,
  syncBookmarkMasteryNodes,
} from "../../src/ui/save-bookmarks-mastery";
import { stripComments } from "../../tools/purity";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing required new-game fixture");
const freshState = createState(world, newGameFixture, 1);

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

function makeMember(id: string, xp: number): PartyMember {
  return {
    id,
    xp,
    x: 0,
    y: 0,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  };
}

const ALL_KEEPSAKE_VARS: Record<string, boolean> = {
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
};

const ALL_HEART_VARS: Record<string, boolean> = {
  h2h_fae_maddie_done: true,
  h2h_fae_sue_done: true,
  h2h_fae_jordan_done: true,
  h2h_sue_jordan_done: true,
  h2h_clubhouse_trio_done: true,
  h2h_sanctuary_encore_done: true,
};

const ALL_EXPANSION_VARS: Record<string, boolean> = {
  basement_valve_closed: true,
  mill_wheel_restored: true,
  kelp_tide_solved: true,
  grotto_cleared: true,
  springs_vents_cooled: true,
  hollow_cleared: true,
  milo_revealed: true,
};

describe("Milestone 388: 3-Slot Save Bookmarks Live Valley Mastery, Party Level & Keycaps", () => {
  it("projects empty, fresh Act 1, mid-journey, and 100% complete slots accurately", () => {
    expect(typeof createBookmarkKeycap).toBe("function");
    expect(typeof createBookmarkMasteryNodes).toBe("function");
    expect(typeof syncBookmarkMasteryNodes).toBe("function");

    // 1. Empty slot omits partyLevel & masteryPercent cleanly.
    const empty = summarizeSlot(world, 3, null);
    expect(empty.partyLevel).toBeUndefined();
    expect(empty.masteryPercent).toBeUndefined();
    expect(formatSlotMasteryAriaSuffix(empty)).toBe("");

    // 2. Fresh Act 1 save: Lv 1, low %, Encore strictly excluded pre-finale!
    const act1State: State = { ...freshState, area: "kitchen", xp: 0 };
    const act1 = summarizeSlot(world, 1, act1State);
    const act1Eval = evaluateSlotMastery(world, act1State, {
      stickersOwned: act1.stickerCount,
      stickersTotal: act1.stickerTotal,
      gemsFound: act1.gemCount,
      gemsTotal: act1.gemTotal,
      ribbonsEarned: act1.ribbonCount,
      ribbonsTotal: act1.ribbonTotal,
    });
    expect(act1.partyLevel).toBe(1);
    expect(act1.masteryPercent).toBe(act1Eval.masteryPercent);
    expect(act1Eval.masteryTotal).toBe(
      act1.stickerTotal + act1.gemTotal + act1.ribbonTotal + 20 +
        evaluatePuzzleLedger(world, act1State).totalCount,
    );
    expect(act1.masteryPercent).toBeGreaterThanOrEqual(0);
    expect(act1.masteryPercent).toBeLessThan(15);
    expect(formatSlotMasteryAriaSuffix(act1)).toBe(
      `, Level 1, ${act1.masteryPercent}% Valley Mastery`,
    );

    // 3. Mid-journey Act 2 save: Lv 5 (xp 339), higher mastery than Act 1, Encore still excluded.
    const midState: State = {
      ...freshState,
      area: "bay",
      xp: 339,
      stickers: world.stickers.catalogue.slice(0, 10).map((s) => s.id),
      party: [makeMember("maddie", 339), makeMember("sue", 339)],
      puzzles: {
        "gym-supply-puzzle": true,
        "bay-solar-cache": true,
        "trail-crossing": true,
      },
      ink: setInkVariables(freshState.ink, {
        club_open: true,
        story_time: true,
        has_lasso: true,
        has_flute: true,
        bay_road_open: true,
        sue_joined: true,
        gem_park: true,
        gem_bay: true,
        milo_revealed: false,
      }),
    };
    const mid = summarizeSlot(world, 2, midState);
    expect(mid.partyLevel).toBe(5);
    expect(mid.masteryPercent).toBeGreaterThan(act1.masteryPercent ?? 0);
    expect(mid.masteryPercent).toBeLessThan(100);
    expect(formatSlotMasteryAriaSuffix(mid)).toBe(
      `, Level 5, ${mid.masteryPercent}% Valley Mastery`,
    );

    // 4. Post-finale 100% Valley Legend save: Encore included & hits exact 100%!
    const allPuzzles = Object.fromEntries(
      evaluatePuzzleLedger(world, freshState).entries.map((entry) => [entry.id, true]),
    );
    const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((gem) => [gem, true]));
    const allFish = Object.fromEntries(world.arcade.fish.catches.map((item) => [item.id, 1]));
    const allTrophies = (world.encore?.bosses ?? []).map((boss) => boss.trophyId);
    const completeState: State = {
      ...freshState,
      area: "clubhouse",
      xp: 3578,
      stickers: world.stickers.catalogue.map((s) => s.id),
      prizes: world.arcade.prizes.map((p) => p.id),
      caughtFish: allFish,
      party: [makeMember("maddie", 3578), makeMember("sue", 3578), makeMember("jordan", 3578)],
      puzzles: allPuzzles,
      encore: { bosses: {}, trophies: allTrophies },
      decor: { swatch: "starlight-cozy", unlockedSwatches: ["starlight-cozy"] },
      ink: setInkVariables(freshState.ink, {
        ...ALL_KEEPSAKE_VARS,
        ...ALL_HEART_VARS,
        ...ALL_EXPANSION_VARS,
        ...allGems,
      }),
    };
    const tacoRecords: MinigameRecords = { ...defaultMinigameRecords(), taco: 600 };
    const complete = summarizeSlot(world, 1, completeState, { records: tacoRecords });
    const completeEval = evaluateSlotMastery(world, completeState, {
      stickersOwned: complete.stickerCount,
      stickersTotal: complete.stickerTotal,
      gemsFound: complete.gemCount,
      gemsTotal: complete.gemTotal,
      ribbonsEarned: complete.ribbonCount,
      ribbonsTotal: complete.ribbonTotal,
    });
    expect(complete.partyLevel).toBe(12);
    expect(complete.crown).toBe("legend");
    expect(complete.masteryPercent).toBe(100);
    expect(completeEval.masteryOwned).toBe(completeEval.masteryTotal);
    expect(completeEval.masteryTotal).toBe(
      complete.stickerTotal + complete.gemTotal + complete.ribbonTotal + 20 +
        Object.keys(allPuzzles).length + allTrophies.length,
    );
    expect(formatSlotMasteryAriaSuffix(complete)).toBe(", Level 12, 100% Valley Mastery");
  });

  it("enforces zero cycles, ui-overlays routing, ARIA 1.2, CSS, col & line gates", () => {
    expect(routeModule("/repo/src/ui/save-bookmarks-mastery.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/save-bookmarks-card.ts")).toBe("ui-overlays");

    const shellMasterySrc = readFileSync("src/shell/save-slots-mastery.ts", "utf8");
    const summarySrc = readFileSync("src/shell/save-slots-summary.ts", "utf8");
    const uiMasterySrc = readFileSync("src/ui/save-bookmarks-mastery.ts", "utf8");
    const uiMasteryCss = readFileSync("src/ui/save-bookmarks-mastery.css", "utf8");
    const cardSrc = readFileSync("src/ui/save-bookmarks-card.ts", "utf8");

    expect(shellMasterySrc).not.toMatch(/from\s+["']\.\/save-slots/);
    expect(uiMasterySrc).not.toMatch(/from\s+["']\.\/save-bookmarks(?:-card)?["']/);
    expect(summarySrc).toContain('import { evaluateSlotMastery } from "./save-slots-mastery";');

    expect(uiMasterySrc).toContain('setAttribute(key, "aria-hidden", "true");');
    expect(uiMasterySrc).toContain('setAttribute(track, "role", "progressbar");');
    expect(uiMasterySrc).toContain('setAttribute(track, "aria-valuemin", "0");');
    expect(uiMasterySrc).toContain('setAttribute(track, "aria-valuemax", "100");');
    expect(uiMasterySrc).toContain('setAttribute(nodes.track, "aria-valuenow", String(pct));');
    expect(uiMasterySrc).toContain("★ 100%");
    expect(stripComments(uiMasterySrc).toLowerCase()).not.toContain("<text");

    expect(cardSrc).toContain('from "./save-bookmarks-mastery";');
    expect(cardSrc).toContain("ribbon.append(createBookmarkKeycap(slot));");
    expect(cardSrc).toContain("meta.append(mastery.level);");
    expect(cardSrc).toContain("occupied.append(mastery.mastery);");
    expect(cardSrc).toContain("syncBookmarkMasteryNodes(nodes.mastery, s);");
    expect(cardSrc).toContain("formatSlotMasteryAriaSuffix(s)");

    expect(uiMasteryCss).toContain('.save-bookmark-level[hidden]');
    expect(uiMasteryCss).toContain('.save-bookmark-mastery[hidden]');
    expect(uiMasteryCss).toContain(':root[data-touch="on"] .save-bookmark-key');
    expect(uiMasteryCss).toContain(".save-bookmark-mastery.is-complete");
    expect(uiMasteryCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(uiMasteryCss).toContain(":focus-visible");
    expect(uiMasteryCss).toContain("#6b9e56");
    expect(uiMasteryCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(uiMasteryCss).toContain(':root[data-reduced-motion="on"]');
    expect(uiMasteryCss).toContain("-webkit-touch-callout: none;");
    expect(uiMasteryCss).toContain("@media (max-height: 500px)");

    for (const file of [
      "src/shell/save-slots-mastery.ts",
      "src/shell/save-slots-summary.ts",
      "src/ui/save-bookmarks-mastery.ts",
      "src/ui/save-bookmarks-card.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} has any or non-const as`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      for (const [idx, line] of src.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    expect(lineCount("src/shell/save-slots-mastery.ts")).toBeLessThan(90);
    expect(lineCount("src/shell/save-slots-summary.ts")).toBeLessThan(290);
    expect(lineCount("src/ui/save-bookmarks-mastery.ts")).toBeLessThan(105);
    expect(lineCount("src/ui/save-bookmarks-mastery.css")).toBeLessThan(100);
    expect(lineCount("src/ui/save-bookmarks-card.ts")).toBeLessThan(260);

    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
    }
    for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
    }
  });
});
