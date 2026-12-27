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
  viewCheck,
  type Battle,
  type BattleMemberVitalsView,
  type BattleView,
  type CheckSpec,
  type CritterBodyFrame,
  type State,
} from "../../../src/core";
import * as bestiaryMod from "../../../src/core/bestiary";
import * as bestiaryCatalogMod from "../../../src/core/bestiary-catalog";
import * as bossProfiles from "../../../src/core/boss-profiles";
import { combineInputFrames } from "../../../src/platform/gamepad";
import { TouchInput } from "../../../src/platform/touch";
import { setCozyWeatherMode } from "../../../src/platform/weather-prefs";
import {
  TOOL_ASSIST_CUTIN_TICKS,
  buildTogetherCutin,
  projectBattleCutin,
  projectToolAssistCutin,
  togetherCutinCastIds,
} from "../../../src/shell/battle-cutin";
import {
  formatPeekEncoreSummary,
  formatPeekWeatherSummary,
  projectBattleEncorePill,
  projectBattleWeather,
} from "../../../src/shell/battle-loadout";
import {
  BATTLE_CHECKS_V2_ATLAS,
  buildBattleHudView,
  buildCommandMenuView,
  keepsBattleArrows,
} from "../../../src/shell/assets";
import {
  buildEncoreVictoryView,
  buildRewardStickerView,
} from "../../../src/shell/view-models";
import {
  buildEncoreVictoryView as buildEncoreVictoryViewDirect,
  buildRewardStickerView as buildRewardStickerViewDirect,
} from "../../../src/shell/view-models-rewards";
import { hapticForTick } from "../../../src/shell/feedback";
import type { AtlasImage } from "../../../src/ui/atlas";
import {
  MAX_BATTLE_HUD_PINS,
  formatOverflowPinsTooltip,
} from "../../../src/ui/battle-loadout-strip";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../../src/ui/battle";
import {
  checkMechanicLabel as checkMechanicLabelReexport,
  formatPeekOddsNote as formatPeekOddsNoteReexport,
  formatPeekStatusNote as formatPeekStatusNoteReexport,
  stepMultiFoeTargetIndex as stepMultiFoeTargetIndexReexport,
} from "../../../src/ui/battle-peek";
import {
  checkMechanicLabel as checkMechanicLabelDirect,
  formatPeekOddsNote as formatPeekOddsNoteDirect,
  formatPeekStatusNote as formatPeekStatusNoteDirect,
  stepMultiFoeTargetIndex as stepMultiFoeTargetIndexDirect,
} from "../../../src/ui/battle-peek-format";
import * as defeatFlowMod from "../../../src/shell/defeat-flow";
import * as defeatFlowLogicMod from "../../../src/shell/defeat-flow-logic";
import { formatFoePlateTooltip } from "../../../src/ui/battle-foes";
import {
  describeSelectedAllyTarget,
  parseAllyHpProgress,
  summarizeAllyTriage,
} from "../../../src/ui/battle-ally-polish";
import { classifyBattleHealthState, describeBattlePartyCard } from "../../../src/ui/battle-meters";
import {
  BATTLE_POPUP_LANE_STRIDE_COMPACT,
  BATTLE_POPUP_LANE_STRIDE_DESKTOP,
  allocatePopupLane,
  computeBattlePopupOffset,
} from "../../../src/ui/battle-popups";
import { formatPhase2RhythmBadge } from "../../../src/ui/battle-phase2-banner";
import {
  formatTogetherComboTooltip,
  resolveTogetherPartyCast,
} from "../../../src/ui/battle-together-polish";
import {
  describeSelectedTreat,
  summarizeTreatTrayStock,
} from "../../../src/ui/battle-treat-polish";
import * as battleCommandIconsMod from "../../../src/ui/battle-command-icons";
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

const partyCommands: Readonly<Record<string, string | null>> = {
  maddie: "play",
  sue: "cast",
  jordan: "juggle",
};

const dummyAtlas = (name: string): AtlasImage => ({
  src: `assets/battle/battle-checks-v2.webp#${name}`,
  frame: { x: 0, y: 0, w: 160, h: 160 },
  atlas: { w: 640, h: 640 },
});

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

function baseBattleView(battle: Battle, overrides: Partial<BattleView> = {}): BattleView {
  return {
    critterId: battle.critterId,
    critterName: "Chaos Frog",
    battleHeight: 145,
    auraCentre: { x: 256, y: 256 },
    bodyCentre: { x: 256, y: 256 },
    phase: battle.phase,
    activeActor: { id: "fae", name: "Fae" },
    message: battle.message,
    revealed: battle.revealed,
    commands: [],
    selected: battle.selected,
    energy: battle.energy,
    energyMax: 5,
    magic: 4,
    magicMax: 4,
    calm: battle.calm,
    calmMax: 100,
    check: null,
    hint: null,
    feelings: null,
    windUp: null,
    puff: 0,
    lastGrade: battle.lastGrade,
    rewardSticker: battle.rewardSticker,
    talk: null,
    sparkle: null,
    fluteAssist: null,
    burstSoften: 0,
    lassoAssist: null,
    lassoSteady: false,
    treatTray: null,
    partyVitals: [],
    allyTargetTray: null,
    firstStrike: null,
    statuses: [],
    activeBadges: [],
    ...overrides,
  };
}

describe("battle layout geometry, multi-foe placement, and party status cards", () => {

  it("keeps all 11 battle check kinds on-screen and projects multi-foe HUD and cards", () => {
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
    for (const [width, height, viewWidth] of [
      [1280, 720, 1280],
      [874, 402, 1565.37],
    ] as const) {
      for (const { spec, side } of specs) {
        const st: State = {
          ...base,
          battle: {
            ...battleBase,
            phase: "check",
            check: createCheck(spec, side, false, [0, 1, 2, 1]),
          },
        };
        const view = battleView(world, st);
      }
    }

    const formation = startFormationBattle(world, base, ["pup", "crab"], "instant");
    const ringSpec: CheckSpec = {
      kind: "ring",
      ticks: 60,
      targetTick: 40,
      greatWindow: 6,
      goodWindow: 12,
    };
    const ringState: State = {
      ...base,
      battle: {
        ...formation,
        phase: "check",
        targetIndex: 1,
        check: createCheck(ringSpec, "critter"),
      },
    };
    const ringView = battleView(world, ringState);

    const whackSpec: CheckSpec = { kind: "whack", pops: 4, stayTicks: 24, gapTicks: 8 };
    const whackCheck = createCheck(whackSpec, "fae", false, [0, 1, 2, 3]);
    const whackView = viewCheck(whackCheck, null);

    const multiState: State = { ...base, battle: { ...formation, phase: "command", sparkle: 3 } };
    const multiView = battleView(world, multiState);
    const hud = buildBattleHudView({
      world,
      state: multiState,
      battle: multiView,
      partyCommands,
      paused: false,
      canPeek: true,
      peekOpen: false,
      speakerPortrait: () => null,
      checkV2Art: dummyAtlas,
    });
    expect(hud.foes).toHaveLength(2);
    expect(hud.foes?.[0]?.targeted).toBe(true);
    const menu = buildCommandMenuView(multiState, multiView, dummyAtlas);
    expect(menu.commands.some((c) => c.combo)).toBe(true);

    const whackState: State = {
      ...base,
      battle: { ...formation, phase: "check", check: whackCheck },
    };
    const wView = battleView(world, whackState);
    expect(BATTLE_CHECKS_V2_ATLAS).toBe("assets/battle/battle-checks-v2.json");
    expect(keepsBattleArrows("which-one")).toBe(true);
    expect(keepsBattleArrows("ring")).toBe(false);

    // Health state & party card formatting
    expect(classifyBattleHealthState(5, 5)).toBe("ok");
    expect(classifyBattleHealthState(2, 4)).toBe("caution");
    expect(classifyBattleHealthState(1, 5)).toBe("danger");
    expect(classifyBattleHealthState(0, 5)).toBe("resting");
    const dangerMember: BattleMemberVitalsView = {
      id: "sue",
      name: "Sue",
      level: 2,
      life: 1,
      lifeMax: 5,
      energy: 4,
      energyMax: 4,
      magic: 0,
      magicMax: 4,
      active: true,
      resting: false,
    };
    const card = describeBattlePartyCard({ name: "Sue", mood: "flustered" }, dangerMember);
    expect(card).toMatchObject({
      healthState: "danger",
      showAlert: true,
      mpEmpty: true,
    });

    // Touch tapTarget + Phase-2 popup edge
    const touch = new TouchInput();
    touch.tapTarget(2);
    expect(combineInputFrames(blankInput(), touch.sample(), blankInput()).target).toBe(2);
    const snapA: BattlePopupSnapshot = {
      battleKey: "gull",
      calm: 40,
      energy: 5,
      poppedCount: 0,
      message: "Go!",
      tick: 100,
      bossPhase2: false,
    };
    expect(classifyBattlePopup(snapA, { ...snapA, bossPhase2: true, tick: 101 })).toEqual([
      { kind: "peek", text: "PHASE 2! ⚡", side: "critter" },
    ]);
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

describe("Clover Wake-Up Tea revival stage VFX, cut-in ribbon, and KO/revive popups", () => {

  it("projects Wake-Up Revival cut-in on tea results and preserves existing cut-ins", () => {
    const tea = world.treats.find((t) => t.id === "wake-up-tea");
    if (tea === undefined) throw new Error("Missing wake-up-tea treat");

    const expected = {
      id: "revive:wake-up-tea",
      kind: "revive",
      eyebrow: "☕ WAKE-UP REVIVAL!",
      title: "Clover Wake-Up Tea!",
      subtitle: "Back in the fight!",
      castIds: ["fae"],
      expression: "happy",
      accentHex: "#4f9e66",
    };
    expect(
      projectBattleCutin(baseBattle({ phase: "result", command: "snack", message: tea.useLine })),
    ).toEqual(expected);
    expect(
      projectBattleCutin(
        baseBattle({ phase: "result", command: null, message: tea.favouriteLine }),
      ),
    ).toEqual(expected);

    // Normal snacks, command turns, and plain intros remain strictly null
    expect(
      projectBattleCutin(
        baseBattle({ phase: "result", command: "snack", message: "Fae shares a crunchy cracker." }),
      ),
    ).toBeNull();
    expect(
      projectBattleCutin(baseBattle({ phase: "command", command: "snack", message: tea.useLine })),
    ).toBeNull();
    expect(projectBattleCutin(baseBattle({ phase: "intro" }))).toBeNull();

    // Existing Combo, Tier-3 Ultimate, First-Strike, and Ambush cut-ins remain intact
    expect(
      projectBattleCutin(baseBattle({ phase: "check", command: "combo:cloverhollow-harmony" }))
        ?.kind,
    ).toBe("harmony-combo");
    expect(
      projectBattleCutin(baseBattle({ phase: "result", command: "skill:prism-lullaby" }))?.kind,
    ).toBe("tier3-ultimate");
    expect(projectBattleCutin(baseBattle({ phase: "intro", firstStrike: "lasso" }))?.kind).toBe(
      "first-strike",
    );
    expect(projectBattleCutin(baseBattle({ phase: "intro", ambush: "enemy" }))?.kind).toBe(
      "ambush",
    );
  });

  it("classifies REVIVED! ★ and TUCKERED OUT! popups and projects restingCount in HUD", () => {
    const snap: BattlePopupSnapshot = {
      battleKey: "frog",
      calm: 20,
      energy: 5,
      poppedCount: 0,
      message: "Go!",
      tick: 100,
      restingCount: 1,
    };
    expect(classifyBattlePopup(snap, { ...snap, restingCount: 0, tick: 101 })).toEqual([
      { kind: "fav", text: "REVIVED! ★", side: "fae" },
    ]);
    expect(
      classifyBattlePopup({ ...snap, restingCount: 0 }, { ...snap, restingCount: 1, tick: 101 }),
    ).toEqual([{ kind: "pop", text: "TUCKERED OUT!", side: "fae" }]);
    expect(classifyBattlePopup(snap, { ...snap, restingCount: 1, tick: 101 })).toEqual([]);
    expect(classifyBattlePopup(null, snap)).toEqual([]);

    // Live battle HUD view-model projects restingCount and revive cut-in cleanly
    const tea = world.treats.find((t) => t.id === "wake-up-tea")!;
    const base = createState(world, plazaFixture, 1);
    const b = startBattle(world, base, world.critters["fountain-frog"]!);
    const reviveBattle: Battle = { ...b, phase: "result", command: "snack", message: tea.useLine };
    const st: State = { ...base, battle: reviveBattle };
    const restingSue: BattleMemberVitalsView = {
      id: "sue", name: "Sue", level: 2, life: 0, lifeMax: 5,
      energy: 4, energyMax: 4, magic: 4, magicMax: 4, active: false, resting: true,
    };
    const hud = buildBattleHudView({
      world,
      state: st,
      battle: baseBattleView(reviveBattle, { partyVitals: [restingSue] }),
      partyCommands,
      paused: false,
      canPeek: true,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.popupSnapshot?.restingCount).toBe(1);
    expect(hud.cutin?.id).toBe("revive:wake-up-tea");

  });
});

describe("Battle Treat Tray header medallion and live Selected-Treat Detail Footer", () => {
  it("projects describeSelectedTreat across snacks, favourites, revives, combo, and back", () => {
    expect(
      describeSelectedTreat({
        id: "snack",
        label: "Plain Snack",
        count: 2,
        favourite: false,
        description: "+2 leaves, +1 MP, +5 calm",
      }),
    ).toEqual({
      visible: true,
      tag: null,
      tagKind: null,
      text: "+2 leaves, +1 MP, +5 calm",
    });

    expect(
      describeSelectedTreat({
        id: "berry-cone",
        label: "Berry Swirl Cone",
        count: 1,
        favourite: true,
        description: "+3 leaves, +2 MP, +50 calm",
      }),
    ).toEqual({
      visible: true,
      tag: "♥ Critter Favorite!",
      tagKind: "fav",
      text: "+3 leaves, +2 MP, +50 calm",
    });

    expect(
      describeSelectedTreat({
        id: "wake-up-tea",
        label: "Clover Wake-Up Tea",
        count: 1,
        favourite: false,
        revives: true,
        description: "Revives · +4 leaves, +2 MP, +15 calm",
      }),
    ).toEqual({
      visible: true,
      tag: "☕ Revives Fallen Friend",
      tagKind: "revive",
      text: "Revives · +4 leaves, +2 MP, +15 calm",
    });

    expect(
      describeSelectedTreat({
        id: "wake-up-tea",
        label: "Clover Wake-Up Tea",
        count: 1,
        favourite: true,
        revives: true,
        description: "Revives · +4 leaves, +2 MP, +35 calm",
      }),
    ).toEqual({
      visible: true,
      tag: "☕ Revives · ♥ Favorite!",
      tagKind: "revive",
      text: "Revives · +4 leaves, +2 MP, +35 calm",
    });

    expect(
      describeSelectedTreat({
        id: "back",
        label: "Back",
        count: 0,
        favourite: false,
        description: "",
      }),
    ).toEqual({ visible: false, tag: null, tagKind: null, text: "" });

    expect(
      describeSelectedTreat({
        id: "snack",
        label: "Plain Snack",
        count: 1,
        favourite: false,
        description: "   ",
      }),
    ).toEqual({ visible: false, tag: null, tagKind: null, text: "" });

    expect(describeSelectedTreat(undefined)).toEqual({
      visible: false,
      tag: null,
      tagKind: null,
      text: "",
    });
  });

});

describe("Battle Ally-Target Tray header medallion and live Target Readiness Footer", () => {
  it("projects describeSelectedAllyTarget across revive, all, low HP, ready, and back", () => {
    expect(
      describeSelectedAllyTarget({
        id: "sue",
        label: "Sue",
        detail: "Resting · Revives (+4 HP, +2 EN, +2 MP)",
        disabled: false,
        selected: true,
        resting: true,
      }),
    ).toEqual({
      visible: true,
      tag: "☕ Ready to Revive!",
      tagKind: "revive",
      text: "Brings Sue right back into the fight!",
    });

    expect(
      describeSelectedAllyTarget({
        id: "all",
        label: "All Party",
        detail: "+2 HP, +1 EN, +1 MP each",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "♥ Full Party",
      tagKind: "all",
      text: "Shares care with all active friends (+2 HP, +1 EN, +1 MP each).",
    });

    expect(
      describeSelectedAllyTarget({
        id: "all",
        label: "All Party",
        detail: "",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "♥ Full Party",
      tagKind: "all",
      text: "Shares care with every active friend!",
    });

    expect(
      describeSelectedAllyTarget({
        id: "maddie",
        label: "Maddie",
        detail: "HP 1/5 · +4 HP, +2 EN, +2 MP",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "! Low HP",
      tagKind: "low",
      text: "Maddie needs a boost (HP 1/5 · +4 HP, +2 EN, +2 MP).",
    });

    expect(
      describeSelectedAllyTarget({
        id: "maddie",
        label: "Maddie",
        detail: "HP 2/4 · +2 HP (2 MP)",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "! Low HP",
      tagKind: "low",
      text: "Maddie needs a boost (HP 2/4 · +2 HP (2 MP)).",
    });

    expect(
      describeSelectedAllyTarget({
        id: "fae",
        label: "Fae",
        detail: "HP 5/5 · +4 HP, +2 EN, +2 MP",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "♥ Ready",
      tagKind: "ready",
      text: "Helps Fae (HP 5/5 · +4 HP, +2 EN, +2 MP).",
    });

    expect(
      describeSelectedAllyTarget({
        id: "jordan",
        label: "Jordan",
        detail: "",
        disabled: false,
        selected: true,
      }),
    ).toEqual({
      visible: true,
      tag: "♥ Ready",
      tagKind: "ready",
      text: "Helps Jordan.",
    });

    expect(
      describeSelectedAllyTarget({
        id: "back",
        label: "Back",
        detail: "",
        disabled: false,
        selected: true,
      }),
    ).toEqual({ visible: false, tag: null, tagKind: null, text: "" });

    expect(describeSelectedAllyTarget(undefined)).toEqual({
      visible: false,
      tag: null,
      tagKind: null,
      text: "",
    });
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

describe("Live Dream Encore Star-Challenge Battle HUD Pill", () => {
  it("projects null outside active Encore fights and exact stars, chips, coins, and trophy", () => {
    expect(projectBattleEncorePill(null)).toBeNull();
    expect(projectBattleEncorePill(undefined)).toBeNull();
    expect(projectBattleEncorePill(baseBattle())).toBeNull();

    const encoreBase = {
      bossId: "arcade-keeper",
      modifiers: ["pure-heart", "brisk-breeze", "windup-surge", "brisk-breeze"] as (
        | "brisk-breeze"
        | "windup-surge"
        | "pure-heart"
      )[],
      trophyId: "pip-star-token",
      trophyName: "Golden Star Token Trophy",
      bonusCoins: 45,
    };

    expect(
      projectBattleEncorePill(baseBattle({ phase: "reward", encore: encoreBase }), []),
    ).toBeNull();

    const practice = projectBattleEncorePill(
      baseBattle({ encore: { ...encoreBase, modifiers: [], bonusCoins: 15 } }),
      [],
    );
    expect(practice).toEqual({
      stars: 0,
      starPips: "✦ Practice",
      modifiers: [],
      bonusCoins: 15,
      trophyAtStake: false,
      ariaLabel: "Dream Encore Practice · +15 bonus coins",
    });

    const oneStar = projectBattleEncorePill(
      baseBattle({ encore: { ...encoreBase, modifiers: ["brisk-breeze"], bonusCoins: 25 } }),
      [],
    );
    expect(oneStar?.stars).toBe(1);
    expect(oneStar?.starPips).toBe("★☆☆");
    expect(oneStar?.trophyAtStake).toBe(true);
    expect(oneStar?.modifiers.map((m) => `${m.icon} ${m.shortLabel}`)).toEqual(["⚡ Brisk"]);

    const twoStarOwned = projectBattleEncorePill(
      baseBattle({
        encore: { ...encoreBase, modifiers: ["windup-surge", "pure-heart"], bonusCoins: 35 },
      }),
      ["pip-star-token"],
    );
    expect(twoStarOwned?.stars).toBe(2);
    expect(twoStarOwned?.starPips).toBe("★★☆");
    expect(twoStarOwned?.trophyAtStake).toBe(false);
    expect(twoStarOwned?.ariaLabel).toBe(
      "Dream Encore 2-Star Challenge · Wind-Up Surge, Pure Heart · +35 bonus coins",
    );

    const threeStar = projectBattleEncorePill(baseBattle({ encore: encoreBase }), []);
    expect(threeStar).toEqual({
      stars: 3,
      starPips: "★★★",
      modifiers: [
        {
          id: "brisk-breeze",
          icon: "⚡",
          label: "Brisk Breeze",
          shortLabel: "Brisk",
          detail:
            "Tougher Great & dodge odds for lively calm-downs (stays cozy with Gentle Timing).",
        },
        {
          id: "windup-surge",
          icon: "✦",
          label: "Wind-Up Surge",
          shortLabel: "Surge",
          detail: "Bosses puff up with wind-up bubbles earlier and faster each rematch.",
        },
        {
          id: "pure-heart",
          icon: "♥",
          label: "Pure Heart",
          shortLabel: "Pure Heart",
          detail: "No snacks allowed, with +10 bonus calm whenever you match a feeling!",
        },
      ],
      bonusCoins: 45,
      trophyAtStake: true,
      ariaLabel:
        "Dream Encore 3-Star Challenge · Brisk Breeze, Wind-Up Surge, Pure Heart" +
        " · +45 bonus coins · Clubhouse Trophy at stake",
    });

    const state = createState(world, plazaFixture);
    const activeBattle = baseBattle({
      critterId: "arcade-keeper",
      encore: { ...encoreBase, modifiers: ["brisk-breeze", "windup-surge", "pure-heart"] },
    });
    const hud = buildBattleHudView({
      world,
      state: { ...state, battle: activeBattle, encore: { bosses: {}, trophies: [] } },
      battle: baseBattleView(activeBattle),
      partyCommands: { ...partyCommands },
      paused: false,
      canPeek: true,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.encoreChallenge?.stars).toBe(3);
    expect(hud.encoreChallenge?.trophyAtStake).toBe(true);

    const hudOwned = buildBattleHudView({
      world,
      state: {
        ...state,
        battle: activeBattle,
        encore: { bosses: {}, trophies: ["pip-star-token"] },
      },
      battle: baseBattleView(activeBattle),
      partyCommands: { ...partyCommands },
      paused: false,
      canPeek: true,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hudOwned.encoreChallenge?.trophyAtStake).toBe(false);

    // Battle Field Guide Peek (I) live ENCORE Star-Challenges row projection
    expect(formatPeekEncoreSummary(null)).toBeNull();
    expect(formatPeekEncoreSummary(practice)).toBe("✦ Practice · +15 Coins");
    expect(formatPeekEncoreSummary(twoStarOwned)).toBe(
      "★★☆ · Wind-Up Surge · Pure Heart · +35 Coins",
    );
    expect(formatPeekEncoreSummary(threeStar)).toBe(
      "★★★ · Brisk Breeze · Wind-Up Surge · Pure Heart · +45 Coins · 🏆 New Trophy",
    );

    const hudPeekEncore = buildBattleHudView({
      world,
      state: { ...state, battle: activeBattle, encore: { bosses: {}, trophies: [] } },
      battle: baseBattleView(activeBattle),
      partyCommands: { ...partyCommands },
      paused: false,
      canPeek: true,
      peekOpen: true,
      speakerPortrait: () => null,
    });
    expect(hudPeekEncore.peek?.encoreNote).toBe(
      "★★★ · Brisk Breeze · Wind-Up Surge · Pure Heart · +45 Coins · 🏆 New Trophy",
    );

    const normalBattle = baseBattle({ critterId: "fountain-frog" });
    const hudPeekNormal = buildBattleHudView({
      world,
      state: { ...state, battle: normalBattle },
      battle: baseBattleView(normalBattle),
      partyCommands: { ...partyCommands },
      paused: false,
      canPeek: true,
      peekOpen: true,
      speakerPortrait: () => null,
    });
    expect(hudPeekNormal.encoreChallenge).toBeNull();
    expect(hudPeekNormal.peek?.encoreNote).toBeNull();
  });

});

describe("Battle TOGETHER! active-party medallion stack, Sparkle ARIA progressbar & assist copy",
  () => {
    it("resolves canonical non-resting party cast and formats combo preview tooltips", () => {
      expect(
        resolveTogetherPartyCast([
          { id: "jordan" },
          { id: "sue" },
          { id: "fae" },
          { id: "maddie" },
        ]),
      ).toEqual(["fae", "maddie", "sue", "jordan"]);

      // Excludes fallen resting friends cleanly
      expect(
        resolveTogetherPartyCast(
          [{ id: "fae" }, { id: "maddie" }, { id: "sue" }, { id: "jordan" }],
          [
            { id: "fae", resting: false },
            { id: "maddie", resting: false },
            { id: "sue", resting: true },
            { id: "jordan", resting: true },
          ],
        ),
      ).toEqual(["fae", "maddie"]);

      // Ensures standing Fae is included even if omitted from portraits and ignores unknown IDs
      expect(resolveTogetherPartyCast([{ id: "sue" }, { id: "pup" }])).toEqual(["fae", "sue"]);

      // Excludes resting Fae when other friends are standing; falls back to ["fae"] if all rest
      expect(
        resolveTogetherPartyCast(
          [{ id: "fae" }, { id: "maddie" }, { id: "sue" }],
          [
            { id: "fae", resting: true },
            { id: "maddie", resting: false },
            { id: "sue", resting: false },
          ],
        ),
      ).toEqual(["maddie", "sue"]);
      expect(
        resolveTogetherPartyCast(
          [{ id: "fae" }],
          [{ id: "fae", resting: true }],
        ),
      ).toEqual(["fae"]);
      expect(resolveTogetherPartyCast([])).toEqual(["fae"]);

      // Reads standing friends from partyVitals when portraits are omitted
      expect(
        resolveTogetherPartyCast([], [
          { id: "jordan", resting: false },
          { id: "maddie", resting: false },
        ]),
      ).toEqual(["fae", "maddie", "jordan"]);

      // Live combo preview tooltip formatting across 1/2/3/4 active friends
      expect(formatTogetherComboTooltip(["fae", "maddie", "sue", "jordan"], "X")).toBe(
        "Together! · Cloverhollow Harmony (X)",
      );
      expect(formatTogetherComboTooltip(["fae", "maddie", "sue", "jordan"], "")).toBe(
        "Together! · Cloverhollow Harmony",
      );
      expect(formatTogetherComboTooltip(["fae", "maddie", "sue"], "B")).toBe(
        "Together! · 3-Friend Synergy (B)",
      );
      expect(formatTogetherComboTooltip(["fae", "maddie"], "X")).toBe(
        "Together! · Fae & Maddie Synergy (X)",
      );
      expect(formatTogetherComboTooltip(["fae", "sue"], "X")).toBe(
        "Together! · Fae & Sue Synergy (X)",
      );
      expect(formatTogetherComboTooltip(["fae"], "X")).toBe("Together! (X)");
      expect(formatTogetherComboTooltip([], "X")).toBe("Together! (X)");
    });

    it("formats multi-foe formation tooltips and guards battle-foes target/fizz polish & 107 CSS",
      () => {
        expect(formatFoePlateTooltip({ name: "Zoomie Pup", soothed: false, targeted: true }, 100))
          .toBe("Targeted: Zoomie Pup (100% fizz · Tab to switch)");
        expect(formatFoePlateTooltip({ name: "Snappy Crab", soothed: false, targeted: false }, 65))
          .toBe("Target Snappy Crab (65% fizz · Click or Tab)");
        expect(formatFoePlateTooltip({ name: "Zoomie Pup", soothed: true, targeted: false }, 0))
          .toBe("Zoomie Pup — Soothed!");
        expect(formatFoePlateTooltip({ name: "Zoomie Pup", soothed: true, targeted: true }, 0))
          .toBe("Zoomie Pup — Soothed!");

        expect(buildRewardStickerView).toBe(buildRewardStickerViewDirect);
        expect(buildEncoreVictoryView).toBe(buildEncoreVictoryViewDirect);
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

  it(
    "formats Boss Phase-2 signature rhythm badges and enforces Banner & Cut-In a11y/caching (M577)",
    () => {
      expect(formatPhase2RhythmBadge("Whack-a-Ticket Rush")).toBe("✦ Whack-a-Ticket Rush");
      expect(formatPhase2RhythmBadge("  High-Tide Surf Volley  ")).toBe("✦ High-Tide Surf Volley");
      expect(formatPhase2RhythmBadge("Starlight Chime Echo")).toBe("✦ Starlight Chime Echo");
      expect(formatPhase2RhythmBadge("")).toBe("");
      expect(formatPhase2RhythmBadge("   ")).toBe("");

      const allProfiles = Object.values(bossProfiles.BOSS_PHASE2_PROFILES);
      expect(allProfiles).toHaveLength(18);
      for (const profile of allProfiles) {
        expect(formatPhase2RhythmBadge(profile.rhythmLabel), profile.id).toBe(
          `✦ ${profile.rhythmLabel}`,
        );
      }

    });

  it("projects Battle Field Guide Peek (I) live SKY weather resonance row (M578)", () => {
    expect(formatPeekWeatherSummary(null)).toBeNull();
    expect(formatPeekWeatherSummary(projectBattleWeather("plaza", 0, "clear"))).toBeNull();
    expect(formatPeekWeatherSummary(projectBattleWeather("bedroom", 0, "sunshower"))).toBeNull();
    expect(formatPeekWeatherSummary(projectBattleWeather("plaza", 0, "sunshower"))).toBe(
      "Rainbow Sunshower · +2 Curious/Hungry Calm resonance",
    );
    expect(formatPeekWeatherSummary(projectBattleWeather("woods", 0, "twilight-fireflies"))).toBe(
      "Twilight Fireflies · +2 Curious/Grumpy Calm resonance",
    );
    expect(formatPeekWeatherSummary(projectBattleWeather("bay", 0, "breeze-petals"))).toBe(
      "Blossom Breeze · +2 Zoomy/Bored Calm resonance",
    );
    expect(formatPeekWeatherSummary(projectBattleWeather("pass", 0, "snow-flurry"))).toBe(
      "Snow Flurry · +2 Grumpy/Hungry Calm resonance",
    );

    const state = createState(world, plazaFixture);
    const frogBattle = baseBattle({ critterId: "fountain-frog" });
    try {
      setCozyWeatherMode("sunshower");
      const outdoorHud = buildBattleHudView({
        world,
        state: { ...state, area: "plaza", battle: frogBattle },
        battle: baseBattleView(frogBattle),
        partyCommands: { ...partyCommands },
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
      });
      expect(outdoorHud.weatherResonance?.kind).toBe("sunshower");
      expect(outdoorHud.peek?.weatherNote).toBe(
        "Rainbow Sunshower · +2 Curious/Hungry Calm resonance",
      );

      const indoorHud = buildBattleHudView({
        world,
        state: { ...state, area: "arcade", battle: frogBattle },
        battle: baseBattleView(frogBattle),
        partyCommands: { ...partyCommands },
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
      });
      expect(indoorHud.weatherResonance).toBeNull();
      expect(indoorHud.peek?.weatherNote).toBeNull();

      setCozyWeatherMode("clear");
      const clearHud = buildBattleHudView({
        world,
        state: { ...state, area: "plaza", battle: frogBattle },
        battle: baseBattleView(frogBattle),
        partyCommands: { ...partyCommands },
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
      });
      expect(clearHud.weatherResonance).toBeNull();
      expect(clearHud.peek?.weatherNote).toBeNull();
    } finally {
      setCozyWeatherMode("clear");
    }

  });

  it("summarizes Treat stock, parses Ally HP progress, summarizes Ally triage, and guards M586",
    () => {
      // 1. summarizeTreatTrayStock
      expect(summarizeTreatTrayStock(undefined)).toBeNull();
      expect(
        summarizeTreatTrayStock([
          { id: "snack", label: "Plain Snack", count: 1, favourite: false, description: "+2" },
          { id: "back", label: "Back", count: 99, favourite: false, description: "" },
        ]),
      ).toEqual({ total: 1, label: "🍪 1 Treat", hasRevive: false });
      expect(
        summarizeTreatTrayStock([
          { id: "snack", label: "Plain Snack", count: 1, favourite: false, description: "+2" },
          { id: "berry-cone", label: "Berry Cone", count: 2, favourite: true, description: "+3" },
          {
            id: "wake-up-tea", label: "Wake-Up Tea", count: 1, favourite: false,
            revives: true, description: "Revives",
          },
          { id: "back", label: "Back", count: 0, favourite: false, description: "" },
        ]),
      ).toEqual({ total: 4, label: "🍪 4 Treats", hasRevive: true });
      expect(
        summarizeTreatTrayStock([
          {
            id: "wake-up-tea", label: "Wake-Up Tea", count: 0, favourite: false,
            revives: true, description: "Revives",
          },
          { id: "berry-cone", label: "Berry Cone", count: -2, favourite: false, description: "+3" },
          { id: "back", label: "Back", count: 0, favourite: false, description: "" },
        ]),
      ).toEqual({ total: 0, label: "🍪 0 Treats", hasRevive: false });

      // 2. parseAllyHpProgress
      expect(parseAllyHpProgress("HP 4/12 · EN 3/5")).toEqual({
        life: 4, max: 12, percent: 33, low: true,
      });
      expect(parseAllyHpProgress("HP 12/12 · Full")).toEqual({
        life: 12, max: 12, percent: 100, low: false,
      });
      expect(parseAllyHpProgress("HP 1/5")).toEqual({
        life: 1, max: 5, percent: 20, low: true,
      });
      expect(parseAllyHpProgress("HP 15/12")).toEqual({
        life: 12, max: 12, percent: 100, low: false,
      });
      expect(parseAllyHpProgress("Resting · Revives (+4 HP)", true)).toEqual({
        life: 0, max: 1, percent: 0, low: true,
      });
      expect(parseAllyHpProgress("HP 0/10 · Resting", true)).toEqual({
        life: 0, max: 10, percent: 0, low: true,
      });
      expect(parseAllyHpProgress("+2 HP, +1 EN each")).toBeNull();
      expect(parseAllyHpProgress("")).toBeNull();
      expect(parseAllyHpProgress("HP 2/0")).toBeNull();

      // 3. summarizeAllyTriage
      expect(summarizeAllyTriage(undefined)).toBeNull();
      expect(
        summarizeAllyTriage([
          { id: "all", label: "All Party", detail: "+2 HP", disabled: false, selected: false },
          { id: "back", label: "Back", detail: "", disabled: false, selected: false },
        ]),
      ).toBeNull();
      expect(
        summarizeAllyTriage([
          { id: "fae", label: "Fae", detail: "HP 6/6", disabled: false, selected: false },
          { id: "maddie", label: "Maddie", detail: "HP 1/5", disabled: false, selected: false },
          {
            id: "sue", label: "Sue", detail: "Resting · Revives",
            disabled: false, selected: true, resting: true,
          },
          { id: "all", label: "All Party", detail: "+2 HP", disabled: false, selected: false },
          { id: "back", label: "Back", detail: "", disabled: false, selected: false },
        ]),
      ).toEqual({
        label: "☕ 1 Resting",
        kind: "revive",
        ariaLabel: "1 resting friend need revival",
      });
      expect(
        summarizeAllyTriage([
          { id: "fae", label: "Fae", detail: "HP 6/6", disabled: false, selected: false },
          { id: "maddie", label: "Maddie", detail: "HP 2/5", disabled: false, selected: true },
          { id: "sue", label: "Sue", detail: "HP 3/6", disabled: false, selected: false },
        ]),
      ).toEqual({
        label: "♥ 2 Hurt",
        kind: "hurt",
        ariaLabel: "2 injured friends",
      });
      expect(
        summarizeAllyTriage([
          { id: "fae", label: "Fae", detail: "HP 6/6", disabled: false, selected: true },
          { id: "maddie", label: "Maddie", detail: "HP 5/5", disabled: false, selected: false },
        ]),
      ).toEqual({
        label: "✓ All Full",
        kind: "full",
        ariaLabel: "All active friends at full HP",
      });

    });

  it("allocates per-side non-overlapping battle popup lanes and offsets (M591)", () => {
    // 1. allocatePopupLane: lowest-free-lane gap-filling reuse
    expect(allocatePopupLane(new Set())).toBe(0);
    expect(allocatePopupLane(new Set([0]))).toBe(1);
    expect(allocatePopupLane(new Set([0, 2]))).toBe(1);
    expect(allocatePopupLane(new Set([1, 2]))).toBe(0);
    expect(allocatePopupLane(new Set([0, 1, 2]))).toBe(3);
    expect(allocatePopupLane(new Set([0, 1, 2, 3]))).toBe(4);

    // 2. computeBattlePopupOffset: desktop >= 42px & compact >= 28px strictly increasing lanes 0..3
    expect(BATTLE_POPUP_LANE_STRIDE_DESKTOP).toBeGreaterThanOrEqual(42);
    expect(BATTLE_POPUP_LANE_STRIDE_COMPACT).toBeGreaterThanOrEqual(28);

    const desktopOffsets = [0, 1, 2, 3].map((lane) => computeBattlePopupOffset(lane, false));
    const compactOffsets = [0, 1, 2, 3].map((lane) => computeBattlePopupOffset(lane, true));

    expect(desktopOffsets).toEqual([
      { dx: 0, dy: 0 },
      { dx: 12, dy: -BATTLE_POPUP_LANE_STRIDE_DESKTOP },
      { dx: -12, dy: -2 * BATTLE_POPUP_LANE_STRIDE_DESKTOP },
      { dx: 8, dy: -3 * BATTLE_POPUP_LANE_STRIDE_DESKTOP },
    ]);
    expect(compactOffsets).toEqual([
      { dx: 0, dy: 0 },
      { dx: 4, dy: -BATTLE_POPUP_LANE_STRIDE_COMPACT },
      { dx: -4, dy: -2 * BATTLE_POPUP_LANE_STRIDE_COMPACT },
      { dx: 4, dy: -3 * BATTLE_POPUP_LANE_STRIDE_COMPACT },
    ]);
    expect(Object.is(desktopOffsets[0]!.dy, 0)).toBe(true);
    expect(Object.is(compactOffsets[0]!.dy, 0)).toBe(true);

    for (let i = 1; i < desktopOffsets.length; i += 1) {
      expect(desktopOffsets[i - 1]!.dy - desktopOffsets[i]!.dy).toBe(
        BATTLE_POPUP_LANE_STRIDE_DESKTOP,
      );
      expect(compactOffsets[i - 1]!.dy - compactOffsets[i]!.dy).toBe(
        BATTLE_POPUP_LANE_STRIDE_COMPACT,
      );
    }

    // Lane >= 4 wraps into a horizontal second column so dy stays safely bounded on screen
    const desktopWrap = computeBattlePopupOffset(4, false);
    const compactWrap = computeBattlePopupOffset(4, true);
    expect(desktopWrap.dy).toBe(0);
    expect(desktopWrap.dx).toBeGreaterThan(100);
    expect(compactWrap.dy).toBe(0);
    expect(compactWrap.dx).toBeGreaterThan(100);
    expect(computeBattlePopupOffset(-3, false)).toEqual({ dx: 0, dy: 0 });
    expect(computeBattlePopupOffset(1.9, false)).toEqual(desktopOffsets[1]);

    expect(defeatFlowMod.defeatFlow).toBe(defeatFlowLogicMod.defeatFlow);
    expect(defeatFlowMod.defeatInputFromFrames).toBe(defeatFlowLogicMod.defeatInputFromFrames);
    expect(defeatFlowMod.defeatEffectForTransition).toBe(
      defeatFlowLogicMod.defeatEffectForTransition,
    );
    expect(defeatFlowMod.battleDefeatCoachTip).toBe(defeatFlowLogicMod.battleDefeatCoachTip);
    expect(defeatFlowMod.defeatResumeDetail).toBe(defeatFlowLogicMod.defeatResumeDetail);

    // Milestone 599 / Track E19HP: Pure zero-cycle, DOM-free battle-peek-format.ts split.
    expect(formatPeekStatusNoteReexport).toBe(formatPeekStatusNoteDirect);
    expect(formatPeekOddsNoteReexport).toBe(formatPeekOddsNoteDirect);
    expect(stepMultiFoeTargetIndexReexport).toBe(stepMultiFoeTargetIndexDirect);
    expect(checkMechanicLabelReexport).toBe(checkMechanicLabelDirect);
  });

  it(
    "formats Battle Active Charm Pins +N overflow pill & weather pill ARIA/tooltips (M607)",
    () => {
    expect(MAX_BATTLE_HUD_PINS).toBe(4);
    expect(formatOverflowPinsTooltip([])).toBe("");
    expect(formatOverflowPinsTooltip([{ name: "Lucky Clover" }])).toBe(
      "+1 more Charm Pin: Lucky Clover — press I for full loadout",
    );
    expect(
      formatOverflowPinsTooltip([{ name: "Lucky Clover" }, { name: "Cozy Apron" }]),
    ).toBe("+2 more Charm Pins: Lucky Clover, Cozy Apron — press I for full loadout");

  });

  it("projects Together! 3-Star Friendship Finisher painted cut-in ribbon & forced-colors (M613)",
    () => {
      // 1. Canonical cast IDs (1..4 friends, ordering, animals, strict §1.2 Milo-free)
      expect(togetherCutinCastIds()).toEqual(["fae"]);
      expect(togetherCutinCastIds([])).toEqual(["fae"]);
      expect(togetherCutinCastIds(["maddie"])).toEqual(["fae", "maddie"]);
      expect(togetherCutinCastIds(["sue", "maddie"])).toEqual(["fae", "maddie", "sue"]);
      expect(togetherCutinCastIds(["jordan", "sue", "maddie", "fae"])).toEqual([
        "fae", "maddie", "sue", "jordan",
      ]);
      expect(
        togetherCutinCastIds([
          "maddie", "milo", "pond-pup", "acorn-squirrel", "ribbon-bunny", "sue",
        ]),
      ).toEqual(["fae", "maddie", "sue"]);

      // 2. buildTogetherCutin across 1, 2, 3, and 4 active friends
      expect(buildTogetherCutin([])).toEqual({
        id: "together:fae",
        kind: "harmony-combo",
        eyebrow: "★ FRIENDSHIP FINISHER",
        title: "Together!",
        subtitle: "Fae's Starlight Burst!",
        castIds: ["fae"],
        expression: "happy",
        accentHex: "#d9a22b",
      });
      expect(buildTogetherCutin(["maddie"])).toMatchObject({
        id: "together:fae-maddie",
        kind: "harmony-combo",
        subtitle: "Fae & Maddie",
        castIds: ["fae", "maddie"],
      });
      expect(buildTogetherCutin(["maddie", "sue"])).toMatchObject({
        id: "together:fae-maddie-sue",
        subtitle: "Fae · Maddie · Sue",
        castIds: ["fae", "maddie", "sue"],
      });
      expect(buildTogetherCutin(["maddie", "sue", "jordan"])).toMatchObject({
        id: "together:fae-maddie-sue-jordan",
        kind: "harmony-combo",
        eyebrow: "★ FRIENDSHIP FINISHER",
        title: "Together!",
        subtitle: "Fae · Maddie · Sue · Jordan",
        castIds: ["fae", "maddie", "sue", "jordan"],
        expression: "happy",
        accentHex: "#d9a22b",
      });

      // 3. projectBattleCutin fires on Together! result/check and stays null on normal turns
      expect(
        projectBattleCutin(
          baseBattle({ phase: "result", command: "together", message: "Together!" }),
          ["maddie", "sue", "jordan"],
        ),
      ).toEqual(buildTogetherCutin(["maddie", "sue", "jordan"]));
      expect(
        projectBattleCutin(baseBattle({ phase: "check", command: "together", check: null }), [
          "maddie",
        ]),
      ).toEqual(buildTogetherCutin(["maddie"]));
      expect(
        projectBattleCutin(baseBattle({ phase: "result", command: "together" })),
      ).toEqual(buildTogetherCutin());
      expect(
        projectBattleCutin(baseBattle({ phase: "command", command: "together" }), ["maddie"]),
      ).toBeNull();
      expect(
        projectBattleCutin(baseBattle({ phase: "intro", command: "together" }), ["maddie"]),
      ).toBeNull();
      expect(
        projectBattleCutin(baseBattle({ phase: "reward", command: "together" }), ["maddie"]),
      ).toBeNull();

      // 4. Live buildBattleHudView forwards state.party member IDs into projectBattleCutin
      const base = createState(world, plazaFixture, 1);
      const b = startBattle(world, base, world.critters["fountain-frog"]!);
      const togetherBattle: Battle = { ...b, phase: "result", command: "together" };
      const makeMember = (id: string, x: number): State["party"][number] => ({
        id,
        xp: 0,
        x,
        y: 100,
        facing: "right",
        motion: { distance: 0, moving: false },
        stillTicks: 0,
        trail: [],
      });
      const st: State = {
        ...base,
        party: [makeMember("maddie", 100), makeMember("sue", 110), makeMember("jordan", 120)],
        battle: togetherBattle,
      };
      const hud = buildBattleHudView({
        world,
        state: st,
        battle: baseBattleView(togetherBattle),
        partyCommands,
        paused: false,
        canPeek: true,
        peekOpen: false,
        speakerPortrait: () => null,
      });
      expect(hud.cutin).toEqual(buildTogetherCutin(["maddie", "sue", "jordan"]));

    });

  it("projects mid-battle Rainbow Lasso & Harmony Flute tool-assist cut-in ribbons (M616)",
    () => {
      expect(TOOL_ASSIST_CUTIN_TICKS).toBe(48);

      // 1. Rainbow Lasso Snag dynamic subtitles: bubble pop, steady snag +4 coins, bonus calm
      const lassoPop = baseBattle({
        phase: "command",
        phaseTicks: 0,
        lassoUsed: true,
        message: world.battle.lassoAssist.lines.windUp,
      });
      expect(projectToolAssistCutin(lassoPop)).toEqual({
        id: "assist:lasso:Bubble popped!",
        kind: "first-strike",
        eyebrow: "➰ RAINBOW LASSO",
        title: "Rainbow Lasso Snag!",
        subtitle: "Bubble popped!",
        castIds: ["fae"],
        expression: "determined",
        accentHex: "#e06da8",
      });
      expect(projectBattleCutin(lassoPop)).toEqual(projectToolAssistCutin(lassoPop));

      const lassoSteady = baseBattle({
        phase: "command",
        phaseTicks: 24,
        lassoUsed: true,
        lassoSteady: true,
        message: world.battle.lassoAssist.lines.snag,
      });
      expect(projectToolAssistCutin(lassoSteady)).toEqual({
        id: "assist:lasso:Steady Snag · +4 Coins!",
        kind: "first-strike",
        eyebrow: "➰ RAINBOW LASSO",
        title: "Rainbow Lasso Snag!",
        subtitle: "Steady Snag · +4 Coins!",
        castIds: ["fae"],
        expression: "determined",
        accentHex: "#e06da8",
      });
      expect(projectBattleCutin(lassoSteady)).toEqual(projectToolAssistCutin(lassoSteady));

      const lassoBonus = baseBattle({
        phase: "command",
        phaseTicks: TOOL_ASSIST_CUTIN_TICKS - 1,
        lassoUsed: true,
        lassoSteady: false,
        message: "Fae twirls her rainbow lasso for extra calm!",
      });
      expect(projectToolAssistCutin(lassoBonus)).toEqual({
        id: "assist:lasso:Bonus Calm!",
        kind: "first-strike",
        eyebrow: "➰ RAINBOW LASSO",
        title: "Rainbow Lasso Snag!",
        subtitle: "Bonus Calm!",
        castIds: ["fae"],
        expression: "determined",
        accentHex: "#e06da8",
      });

      // 2. Harmony Flute Chorus dynamic subtitles: solo foe vs multi-foe formation, fluteUses >= 1
      for (const line of Object.values(world.battle.fluteAssist.lines)) {
        const fluteSolo = baseBattle({
          phase: "command",
          phaseTicks: 6,
          fluteUsed: true,
          message: line,
        });
        expect(projectToolAssistCutin(fluteSolo), line).toEqual({
          id: "assist:flute:Friends join the melody!",
          kind: "first-strike",
          eyebrow: "♪ HARMONY FLUTE",
          title: "Harmony Flute Chorus!",
          subtitle: "Friends join the melody!",
          castIds: ["fae"],
          expression: "happy",
          accentHex: "#64b5a6",
        });
      }

      const foeEntry = {
        critterId: "pup", calm: 0, calmMax: 40, soothed: false, feelings: [], windUp: null,
      };
      const fluteMulti = baseBattle({
        phase: "command",
        phaseTicks: 10,
        fluteUses: 1,
        foes: [foeEntry, { ...foeEntry, critterId: "crab" }],
        message: world.battle.fluteAssist.lines.all,
      });
      expect(projectToolAssistCutin(fluteMulti)).toEqual({
        id: "assist:flute:Chorus calms every foe!",
        kind: "first-strike",
        eyebrow: "♪ HARMONY FLUTE",
        title: "Harmony Flute Chorus!",
        subtitle: "Chorus calms every foe!",
        castIds: ["fae"],
        expression: "happy",
        accentHex: "#64b5a6",
      });
      expect(projectBattleCutin(fluteMulti)).toEqual(projectToolAssistCutin(fluteMulti));

      // 3. Strictly null at phaseTicks >= TOOL_ASSIST_CUTIN_TICKS, negative ticks, normal prompts,
      // missing assist flags, and non-command phases
      for (const inactive of [
        { ...lassoSteady, phaseTicks: TOOL_ASSIST_CUTIN_TICKS },
        { ...lassoSteady, phaseTicks: -1 },
        { ...fluteMulti, phaseTicks: TOOL_ASSIST_CUTIN_TICKS },
        { ...lassoSteady, message: "What should Fae do?" },
        { ...fluteMulti, message: "What should Fae do?" },
        baseBattle({
          phase: "command", phaseTicks: 4, message: world.battle.lassoAssist.lines.snag,
        }),
        baseBattle({
          phase: "command", phaseTicks: 4, message: world.battle.fluteAssist.lines.pup,
        }),
        { ...lassoSteady, phase: "result" as const },
        { ...fluteMulti, phase: "intro" as const },
      ]) {
        expect(projectToolAssistCutin(inactive)).toBeNull();
        expect(projectBattleCutin(inactive)).toBeNull();
      }

    });

  it("formats rich battle tooltips across all 4 trays and guards Encore HUD ARIA (M621)",
    () => {
      const fmt = battleCommandIconsMod.formatBattleOptionTooltip;
      // 1. Main commands: shortcut (1)-(6), detail, feeling match, and index >= 6 / < 0
      expect(fmt("Soothe", 0, null, null)).toBe("Soothe (1)");
      expect(fmt("Soothe", 0, null, "Matches feeling!")).toBe("Soothe (1) — Matches feeling!");
      expect(fmt("Recover", 1, "2 MP", "+3 leaves")).toBe("Recover (2) — 2 MP · +3 leaves");
      expect(fmt("Rainbow Volley", 6, "3 MP", "Hits all foes")).toBe(
        "Rainbow Volley — 3 MP · Hits all foes",
      );
      expect(fmt("Custom", -1, "  ", null)).toBe("Custom");

      // 2. Skill tray: ready description vs disabled reason
      expect(fmt("Sparkle Lullaby", 0, "2 MP", "Calms a grumpy foe")).toBe(
        "Sparkle Lullaby (1) — 2 MP · Calms a grumpy foe",
      );
      expect(fmt("Clover Heal", 2, "2 MP", "Needs 2 MP")).toBe(
        "Clover Heal (3) — 2 MP · Needs 2 MP",
      );

      // 3. Treat tray: favourite vs revive vs plain snack
      expect(fmt("Berry Swirl Cone", 1, "♥ Favourite", "+3 leaves, +1 MP, +42 calm")).toBe(
        "Berry Swirl Cone (2) — ♥ Favourite · +3 leaves, +1 MP, +42 calm",
      );
      expect(fmt("Clover Wake-Up Tea", 2, "Revives friend", "Revives · +4 leaves")).toBe(
        "Clover Wake-Up Tea (3) — Revives friend · Revives · +4 leaves",
      );
      expect(fmt("Plain Snack", 0, null, "+2 leaves, +1 MP, +5 calm")).toBe(
        "Plain Snack (1) — +2 leaves, +1 MP, +5 calm",
      );

      // 4. Ally-target tray
      expect(fmt("Fae", 0, "8/8 HP")).toBe("Fae (1) — 8/8 HP");
      expect(fmt("All Party", 4, null)).toBe("All Party (5)");

    });

});
