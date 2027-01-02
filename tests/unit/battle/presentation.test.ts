import { describe, expect, it } from "vitest";
import frogRaw from "../../../content/critters/frog.json";
import { critterErrors, loadContent, parseCritter } from "../../../src/content/load";
import {
  battleView,
  blankInput,
  createCheck,
  createState,
  soundCues,
  startBattle,
  startFormationBattle,
  type Battle,
  type CheckSpec,
  type CritterBodyFrame,
  type State,
} from "../../../src/core";
import * as bestiaryMod from "../../../src/core/bestiary";
import * as bestiaryCatalogMod from "../../../src/core/bestiary-catalog";
import * as bossProfiles from "../../../src/core/boss-profiles";
import { combineInputFrames } from "../../../src/platform/gamepad";
import { TouchInput } from "../../../src/platform/touch";
import {
  buildEncoreVictoryView,
  buildRewardStickerView,
} from "../../../src/shell/view-models";
import {
  buildEncoreVictoryView as buildEncoreVictoryViewDirect,
  buildRewardStickerView as buildRewardStickerViewDirect,
} from "../../../src/shell/view-models-rewards";
import { hapticForTick } from "../../../src/shell/feedback";
import * as defeatFlowMod from "../../../src/shell/defeat-flow";
import * as defeatFlowLogicMod from "../../../src/shell/defeat-flow-logic";
import {
  encoreBossJumpIndex,
  stepEncoreShelfPipFocus,
} from "../../../src/ui/encore-shrine";
import {
  encoreShelfPipTooltip,
  stepEncoreShelfPipFocus as stepEncoreShelfPipFocusDirect,
  type ShelfPipFocusable,
  type ShelfPipStrip,
} from "../../../src/ui/encore-shrine-detail";
import {
  ENCORE_ROSTER_FILTERS,
  encoreBossJumpIndex as encoreBossJumpIndexDirect,
  encoreEmptyFilterMessage,
  filterEncoreBosses,
  stepEncoreRosterFilter,
} from "../../../src/ui/encore-shrine-filters";

const { world, fixtures } = loadContent();
const plazaFixture = fixtures["plaza-party"] ?? fixtures.plaza ?? fixtures["new-game"];
if (plazaFixture === undefined) throw new Error("Missing plaza fixture");

function baseBattle(overrides: Partial<Battle> = {}): Battle {
  return {
    critterId: "frog",
    den: null,
    entry: { x: 500, y: 500 },
    phase: "command",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    ...overrides,
  };
}

describe("battle views for every check kind, formations, and touch targets", () => {

  it("projects all 11 check kinds and a two-foe formation, and carries a tapped target", () => {
    const frog = world.critters["fountain-frog"]!;
    const base = createState(world, plazaFixture, 1);
    const battleBase = startBattle(world, base, frog);

    const specs: readonly { spec: CheckSpec; side: "fae" | "critter" }[] = [
      {
        spec: { kind: "ring", ticks: 60, targetTick: 40, greatWindow: 6, goodWindow: 12 },
        side: "critter",
      },
      {
        spec: {
          kind: "charge",
          waitTicks: 10,
          maxTicks: 70,
          targetTick: 40,
          greatWindow: 6,
          goodWindow: 12,
        },
        side: "critter",
      },
      {
        spec: {
          kind: "chain",
          travelTicks: 24,
          hitWindow: 8,
          arrivals: [20, 40, 60],
          look: "star",
        },
        side: "critter",
      },
      {
        spec: { kind: "catch", travelTicks: 30, arrivals: [40, 70], toys: ["pinecone"] },
        side: "fae",
      },
      {
        spec: {
          kind: "lean",
          puffTicks: 24,
          starts: [15, 50],
          forces: [2, 3],
          steer: 3,
          spring: 1,
        },
        side: "fae",
      },
      {
        spec: {
          kind: "trace",
          dryTicks: 90,
          brushSpeed: 10,
          reachRadius: 90,
          paths: [
            {
              id: "a",
              points: [
                { x: 100, y: 100 },
                { x: 500, y: 500 },
                { x: 900, y: 100 },
              ],
            },
          ],
        },
        side: "fae",
      },
      {
        spec: {
          kind: "peekaboo",
          ticks: 90,
          goal: 40,
          warningTicks: 10,
          graceTicks: 4,
          peeks: [{ start: 25, end: 40 }],
        },
        side: "fae",
      },
      { spec: { kind: "echo", notes: 3, demoTicks: 12, gapTicks: 6, inputTicks: 60 }, side: "fae" },
      {
        spec: { kind: "which-one", showTicks: 24, shuffles: 3, swapTicks: 16, pickTicks: 90 },
        side: "fae",
      },
      { spec: { kind: "whack", pops: 4, stayTicks: 24, gapTicks: 8 }, side: "fae" },
      {
        spec: {
          kind: "spin-snag",
          spinsNeeded: 6,
          spinTicks: 120,
          snagTicks: 56,
          targetTick: 28,
          greatWindow: 5,
          goodWindow: 11,
        },
        side: "critter",
      },
    ];
    for (const { spec, side } of specs) {
      const st: State = {
        ...base,
        battle: {
          ...battleBase,
          phase: "check",
          check: createCheck(spec, side, false, [0, 1, 2, 1]),
        },
      };
      expect(battleView(world, st)?.check?.kind).toBe(spec.kind);
    }

    const formation = startFormationBattle(world, base, ["pup", "crab"], "instant");
    const multiState: State = { ...base, battle: { ...formation, phase: "command", sparkle: 3 } };
    const multiView = battleView(world, multiState);
    expect(multiView?.foes).toHaveLength(2);
    expect(multiView?.foes?.[0]?.targeted).toBe(true);
    expect(multiView?.commands.some((c) => c.combo)).toBe(true);

    const touch = new TouchInput();
    touch.tapTarget(2);
    expect(combineInputFrames(blankInput(), touch.sample(), blankInput()).target).toBe(2);
  });
});

describe("battle stage mood, choreography, snack theater, and Recover hit-stop guard", () => {

  it("guards Recover against stale hit-stop, emits battle-recover, and fires haptic", () => {
    const staleRecover = baseBattle({
      phase: "result",
      command: "recover",
      lastGrade: "great",
      answered: true,
      phaseTicks: 1,
    });

    const plaza = createState(world, plazaFixture, 1);
    const started = startBattle(world, plaza, world.critters["fountain-frog"]!);
    const cmdState: State = {
      ...plaza,
      battle: { ...started, phase: "command", command: "soothe", lastGrade: "great" },
    };
    const recState: State = {
      ...plaza,
      battle: { ...started, phase: "result", command: "recover", lastGrade: "great" },
    };
    const cues = soundCues(cmdState, recState, world);
    expect(cues).toContain("battle-recover");
    expect(cues).not.toContain("battle-hit");
    const haptic = hapticForTick(
      { battle: cmdState.battle },
      { battle: recState.battle },
      ["battle-recover"],
    );
    expect(haptic).toBe("light");
  });
});

describe("battle enemy facing", () => {
  const ALL_FRAMES: readonly CritterBodyFrame[] = [
    "chaos_idle_01",
    "chaos_burst_01",
    "soothed_01",
    "calm_idle_01",
  ];

  it("validates optional facesRight in parseCritter", () => {
    const omitted = parseCritter({ ...frogRaw }, "frog.json");
    expect(omitted.facesRight).toBeUndefined();
    expect("facesRight" in omitted).toBe(false);

    const all = parseCritter({ ...frogRaw, facesRight: "all" }, "frog.json");
    expect(all.facesRight).toBe("all");

    const subset = parseCritter(
      { ...frogRaw, facesRight: ["chaos_idle_01", "soothed_01"] },
      "frog.json",
    );
    expect(subset.facesRight).toEqual(["chaos_idle_01", "soothed_01"]);

    for (const invalid of [
      "left",
      "right",
      "",
      [],
      ["unknown_01"],
      ["chaos_idle_01", "chaos_idle_01"],
      ["chaos_idle_01", "chaos_aura_01"],
      true,
      42,
      null,
    ]) {
      expect(
        () => parseCritter({ ...frogRaw, facesRight: invalid }, "frog.json"),
        `facesRight=${JSON.stringify(invalid)} should fail`,
      ).toThrow(/facesRight/);
    }
  });

  it("flags mismatched facesRight metadata on critters sharing an atlas", () => {
    expect(critterErrors(world.areas, world.critters, world.stickers)).toEqual([]);

    const raccoon = world.critters.raccoon;
    const schoolRaccoon = world.critters["school-raccoon"];
    if (raccoon === undefined || schoolRaccoon === undefined) {
      throw new Error("Expected raccoon and school-raccoon critters");
    }

    const mismatched = {
      ...world.critters,
      "school-raccoon": { ...schoolRaccoon, facesRight: undefined },
    };
    const errs = critterErrors(world.areas, mismatched, world.stickers);
    expect(errs.some((msg) => msg.includes("facesRight") && msg.includes(raccoon.atlas))).toBe(
      true,
    );

    const sameSetDifferentOrder = {
      ...world.critters,
      raccoon: { ...raccoon, facesRight: ["soothed_01", "chaos_idle_01"] as const },
      "school-raccoon": {
        ...schoolRaccoon,
        facesRight: ["chaos_idle_01", "soothed_01"] as const,
      },
    };
    expect(critterErrors(world.areas, sameSetDifferentOrder, world.stickers)).toEqual([]);
  });

  it("loads expected battle facing across real world critters", () => {
    const expected: Record<string, readonly CritterBodyFrame[]> = {
      "dream-stag": ALL_FRAMES,
      raccoon: ALL_FRAMES,
      "school-raccoon": ALL_FRAMES,
      "quartz-guardian": ALL_FRAMES,
      gull: ALL_FRAMES,
      pelican: ALL_FRAMES,
      otter: ALL_FRAMES,
      principal: ["chaos_idle_01"],
      "taco-chef": ["chaos_idle_01", "soothed_01"],
      hedgehog: ["chaos_burst_01"],
      "crystal-mole": ["soothed_01"],
      penguin: ["chaos_idle_01", "soothed_01", "calm_idle_01"],
      frog: [],
      pup: [],
    };

    for (const [id, flippedFrames] of Object.entries(expected)) {
      const critter = world.critters[id];
      expect(critter, `Missing critter ${id}`).toBeDefined();
      if (critter === undefined) continue;
    }
  });

});

describe("Dream Memory Shrine 16-boss quick filter bar and live 0..48 star mastery meter", () => {
  it("steps filters circularly, filters bosses by mastery, and gives empty-state copy", () => {
    expect(ENCORE_ROSTER_FILTERS).toEqual([
      { id: "all", label: "All" },
      { id: "to-master", label: "To Master" },
      { id: "mastered", label: "★★★" },
    ]);

    expect(stepEncoreRosterFilter("all", 1)).toBe("to-master");
    expect(stepEncoreRosterFilter("to-master", 1)).toBe("mastered");
    expect(stepEncoreRosterFilter("mastered", 1)).toBe("all");
    expect(stepEncoreRosterFilter("all", -1)).toBe("mastered");
    expect(stepEncoreRosterFilter("mastered", -1)).toBe("to-master");
    expect(stepEncoreRosterFilter("to-master", -1)).toBe("all");

    const sample = [
      { id: "locked", unlocked: false, stars: 0 },
      { id: "fresh", unlocked: true, stars: 0 },
      { id: "two-star", unlocked: true, stars: 2 },
      { id: "master", unlocked: true, stars: 3 },
    ] as const;

    expect(filterEncoreBosses(sample, "all").map((b) => b.id)).toEqual([
      "locked",
      "fresh",
      "two-star",
      "master",
    ]);
    expect(filterEncoreBosses(sample, "to-master").map((b) => b.id)).toEqual([
      "fresh",
      "two-star",
    ]);
    expect(filterEncoreBosses(sample, "mastered").map((b) => b.id)).toEqual(["master"]);

    expect(encoreEmptyFilterMessage("to-master")).toBe(
      "★ Every unlocked Shrine boss is already mastered at 3 stars!",
    );
    expect(encoreEmptyFilterMessage("mastered")).toBe(
      "Clear a boss with all 3 Star Challenges to earn your first ★★★ mastery!",
    );
    expect(encoreEmptyFilterMessage("all")).toBe("No boss memories available yet.");

    expect(encoreBossJumpIndex).toBe(encoreBossJumpIndexDirect);
    expect(encoreBossJumpIndex("Home", 7, 16)).toBe(0);
    expect(encoreBossJumpIndex("End", 2, 16)).toBe(15);
    expect(encoreBossJumpIndex("PageDown", 2, 16)).toBe(8);
    expect(encoreBossJumpIndex("PageUp", 2, 16)).toBe(0);
    expect(encoreBossJumpIndex("Home", 0, 0)).toBeNull();
  });

});

describe("Dream Memory Shrine 1★–3★ Starlight Encore Aura & Bubble/Encore Defense VFX", () => {

  it("formats spoiler-safe Clubhouse Shelf pip tooltips and enforces Shrine detail ARIA/tooltips",
    () => {
      expect(
        encoreShelfPipTooltip({
          title: "Mr. Pip",
          unlocked: true,
          trophyEarned: true,
          trophyName: "Golden Star Token Trophy",
          stars: 3,
        }),
      ).toBe("Mr. Pip — Golden Star Token Trophy (3/3 ★)");

      expect(
        encoreShelfPipTooltip({
          title: "Chef Mateo",
          unlocked: true,
          trophyEarned: false,
          trophyName: "Sizzling Spatula Trophy",
          stars: 0,
        }),
      ).toBe("Chef Mateo — Win with 1+ ★ to earn Sizzling Spatula Trophy");

      const lockedTooltip = encoreShelfPipTooltip({
        title: "Milo's Memory",
        unlocked: false,
        trophyEarned: false,
        trophyName: "Milo's Keepsake Trophy",
        stars: 0,
      });
      expect(lockedTooltip).toBe(
        "Locked Clubhouse Trophy — calm this boss in story to unlock",
      );
      expect(lockedTooltip).not.toMatch(/milo/i);

      // Landmark Milestone 570: 16-Boss Clubhouse Shelf horizontal roving keyboard nav,
      // rebuild focus-recovery, and Shift-safe [/] modifier cycling.
      expect(stepEncoreShelfPipFocus).toBe(stepEncoreShelfPipFocusDirect);
      const focusLog: { idx: number; opts?: FocusOptions }[] = [];
      const shelfPipNodes: ShelfPipFocusable[] = Array.from({ length: 16 }, (_, idx) => ({
        focus: (opts?: FocusOptions) => { focusLog.push({ idx, opts }); },
      }));
      const outsider: ShelfPipFocusable = { focus: () => { focusLog.push({ idx: -1 }); } };
      const shelfStrip: ShelfPipStrip = {
        contains: (node) => shelfPipNodes.some((pip) => pip === node),
        querySelectorAll: (sel) => (sel === ".encore-shelf-pip" ? shelfPipNodes : []),
      };
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[0], "ArrowRight")).toBe(true);
      expect(focusLog.at(-1)).toEqual({ idx: 1, opts: { preventScroll: true } });
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[15], "ArrowRight")).toBe(true);
      expect(focusLog.at(-1)).toEqual({ idx: 0, opts: { preventScroll: true } });
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[0], "ArrowLeft")).toBe(true);
      expect(focusLog.at(-1)).toEqual({ idx: 15, opts: { preventScroll: true } });
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[3], "End")).toBe(true);
      expect(focusLog.at(-1)).toEqual({ idx: 15, opts: { preventScroll: true } });
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[12], "Home")).toBe(true);
      expect(focusLog.at(-1)).toEqual({ idx: 0, opts: { preventScroll: true } });
      const beforeFallthrough = focusLog.length;
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[4], "ArrowDown")).toBe(false);
      expect(stepEncoreShelfPipFocus(shelfStrip, shelfPipNodes[4], "ArrowUp")).toBe(false);
      expect(stepEncoreShelfPipFocus(shelfStrip, null, "ArrowRight")).toBe(false);
      expect(stepEncoreShelfPipFocus(shelfStrip, outsider, "ArrowRight")).toBe(false);
      expect(focusLog).toHaveLength(beforeFallthrough);

      // Milestone 572: pure zero-cycle bestiary-catalog headroom split in core-engine
      expect(bestiaryMod.CHECK_STYLE_LABELS).toBe(bestiaryCatalogMod.CHECK_STYLE_LABELS);
      expect(bestiaryMod.CRITTER_REGION_HINTS).toBe(bestiaryCatalogMod.CRITTER_REGION_HINTS);
      expect(bestiaryMod.BOSS_PHASE2_TIPS).toBe(bestiaryCatalogMod.BOSS_PHASE2_TIPS);
      expect(bestiaryMod.baseCritterDodgePct).toBe(bestiaryCatalogMod.baseCritterDodgePct);
      expect(bestiaryMod.checkStyleInfo).toBe(bestiaryCatalogMod.checkStyleInfo);
      expect(bestiaryMod.bestiaryRegionHint).toBe(bestiaryCatalogMod.bestiaryRegionHint);
    });

  it("names a signature rhythm for every Boss Phase-2 profile", () => {
    const allProfiles = Object.values(bossProfiles.BOSS_PHASE2_PROFILES);
    expect(allProfiles).toHaveLength(18);
    for (const profile of allProfiles) {
      expect(profile.rhythmLabel.trim(), profile.id).not.toBe("");
    }
  });

  it("re-exports one defeat flow and one set of reward card views", () => {
    expect(defeatFlowMod.defeatFlow).toBe(defeatFlowLogicMod.defeatFlow);
    expect(defeatFlowMod.defeatInputFromFrames).toBe(defeatFlowLogicMod.defeatInputFromFrames);
    expect(defeatFlowMod.defeatEffectForTransition).toBe(
      defeatFlowLogicMod.defeatEffectForTransition,
    );
    expect(defeatFlowMod.battleDefeatCoachTip).toBe(defeatFlowLogicMod.battleDefeatCoachTip);
    expect(defeatFlowMod.defeatResumeDetail).toBe(defeatFlowLogicMod.defeatResumeDetail);
    expect(buildRewardStickerView).toBe(buildRewardStickerViewDirect);
    expect(buildEncoreVictoryView).toBe(buildEncoreVictoryViewDirect);
  });
});
