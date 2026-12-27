import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import frogRaw from "../../../content/critters/frog.json";
import { critterErrors, loadContent, parseCritter } from "../../../src/content/load";
import {
  DUAL_COMBOS,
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
import * as bossProfilesExpansion from "../../../src/core/boss-profiles-expansion";
import * as encoreMod from "../../../src/core/encore";
import * as encoreOutcomesMod from "../../../src/core/encore-outcomes";
import * as encoreViewMod from "../../../src/core/encore-view";
import * as encoreTypesMod from "../../../src/core/encore-types";
import { combineInputFrames } from "../../../src/platform/gamepad";
import { TouchInput } from "../../../src/platform/touch";
import { setCozyWeatherMode } from "../../../src/platform/weather-prefs";
import { critterFrameFacesRight } from "../../../src/render/animation";
import * as battleCheckChoreography from "../../../src/render/battle-check-choreography";
import * as battleCheckSkills from "../../../src/render/battle-check-choreography-skills";
import * as battleDefeat from "../../../src/render/battle-defeat";
import * as battleDefeatMath from "../../../src/render/battle-defeat-math";
import * as battleSkillVfx from "../../../src/render/battle-skill-vfx";
import * as battleSkillVfxEmit from "../../../src/render/battle-skill-vfx-emit";
import { evaluateFluteCameo } from "../../../src/render/battle-stage";
import * as battleStageLayers from "../../../src/render/battle-stage-layers";
import * as battleStageRender from "../../../src/render/battle-stage-render";
import {
  battleStageMood,
  classifySnackTheater,
  computeBattleChoreography,
  isDualComboActive,
} from "../../../src/render/battle-choreography";
import { applySnackTheater, radialBurst } from "../../../src/render/battle-theater-snack";
import {
  battleLayout,
  computeBattleCheckGeometry,
  computeBattleCheckGeometryV2,
  formationFoeLayouts,
  partyFormationSlots,
} from "../../../src/render/battle-layout";
import type { BattleVfxParticle } from "../../../src/render/battle-vfx";
import { emitSoothedConfettiVfx } from "../../../src/render/battle-vfx-confetti";
import {
  ENCORE_STAGE_AURA_TINTS,
  emitBossPhase2AuraVfx,
  emitEncoreStageAuraVfx,
} from "../../../src/render/battle-vfx-boss-phase2";
import {
  DEFENSE_VFX_TINTS,
  classifyDefenseVfx,
  emitBattleDefenseVfx,
} from "../../../src/render/battle-vfx-defense";
import * as battleVfxDefenseTints from "../../../src/render/battle-vfx-defense-tints";
import { areaEntityAtlases } from "../../../src/render/overworld-render";
import { computeOverworldHealBurst } from "../../../src/render/overworld-heal-vfx";
import { TOOL_BURST_TINTS } from "../../../src/render/overworld-tool-vfx";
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
  battleCheckOverlay,
  buildBattleHudView,
  buildCommandMenuView,
  keepsBattleArrows,
} from "../../../src/shell/assets";
import {
  buildEncoreVictoryView,
  buildRewardStickerView,
} from "../../../src/shell/view-models";
import * as battleViewModelMod from "../../../src/shell/battle-view-model";
import * as dialogueViewModelMod from "../../../src/shell/dialogue-view-model";
import {
  buildEncoreVictoryView as buildEncoreVictoryViewDirect,
  buildRewardStickerView as buildRewardStickerViewDirect,
} from "../../../src/shell/view-models-rewards";
import { battleDramaEffectForTick, hapticForBattleDrama } from "../../../src/shell/audio-sync";
import { hapticForTick } from "../../../src/shell/feedback";
import type { AtlasImage } from "../../../src/ui/atlas";
import {
  MAX_BATTLE_HUD_PINS,
  formatOverflowPinsTooltip,
} from "../../../src/ui/battle-loadout-strip";
import {
  battleActionKeys,
  battleCommandPreview,
  battleMeterRemaining,
  battlePathIcon,
  battleTalkDialogueView,
  classifyBattlePopup,
  fluteNoteIcon,
  talkChoicesShown,
  type BattleCommand,
  type BattlePopupSnapshot,
} from "../../../src/ui/battle";
import {
  battleActionKeys as battleActionKeysDirect,
  battleMeterRemaining as battleMeterRemainingDirect,
  battlePathIcon as battlePathIconDirect,
  battleTalkDialogueView as battleTalkDialogueViewDirect,
  fluteNoteIcon as fluteNoteIconDirect,
  talkChoicesShown as talkChoicesShownDirect,
} from "../../../src/ui/battle-hud-icons";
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
import { createBattlePeekCard, formatFoePlateTooltip } from "../../../src/ui/battle-foes";
import {
  createBattlePeekCard as createBattlePeekCardDirect,
} from "../../../src/ui/battle-peek-card";
import {
  describeSelectedAllyTarget,
  parseAllyHpProgress,
  summarizeAllyTriage,
} from "../../../src/ui/battle-ally-polish";
import {
  classifyBattleHealthState,
  createBattleEnergyMeter,
  describeBattlePartyCard,
} from "../../../src/ui/battle-meters";
import {
  createBattleEnergyMeter as createBattleEnergyMeterDirect,
} from "../../../src/ui/battle-energy-meter";
import {
  BATTLE_POPUP_LANE_STRIDE_COMPACT,
  BATTLE_POPUP_LANE_STRIDE_DESKTOP,
  allocatePopupLane,
  classifyBattlePopup as classifyBattlePopupReexport,
  computeBattlePopupOffset,
  createBattlePopupsLayer,
  isBattlePopupClearPhase,
} from "../../../src/ui/battle-popups";
import {
  classifyBattlePopup as classifyBattlePopupDirect,
} from "../../../src/ui/battle-popups-classify";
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
import * as battleSkillsMod from "../../../src/ui/battle-skills";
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
import * as encoreShrineIconsMod from "../../../src/ui/encore-shrine-icons";
import * as encoreShrineSessionMod from "../../../src/ui/encore-shrine-session";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();
const plazaFixture = fixtures["plaza-party"] ?? fixtures.plaza ?? fixtures["new-game"];
if (plazaFixture === undefined) throw new Error("Missing plaza fixture");

const partyIds = ["maddie", "sue", "jordan"] as const;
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
  it("spreads 1..6 party members and 1..3 foes cleanly across desktop and phone viewports", () => {
    for (const [width, height, viewWidth] of [
      [1280, 720, 1280],
      [874, 402, 1565.37],
    ] as const) {
      const scale = Math.min(width / viewWidth, height / 720);
      expect(partyFormationSlots(width, height, scale, 1)).toEqual([
        { x: width * 0.27, y: height * 0.59 },
      ]);

      for (const total of [2, 3, 4]) {
        const layout = battleLayout(width, height, viewWidth, 720, 145, 156, total - 1);
        const slots = [{ x: layout.fae.x, y: layout.fae.baseline }, ...layout.party];
        expect(slots).toHaveLength(total);
        for (let i = 1; i < slots.length; i += 1) {
          expect(slots[i]!.y).toBeGreaterThan(slots[i - 1]!.y + 20 * scale);
          expect(slots[i]!.x).toBeLessThan(slots[i - 1]!.x);
        }
      }

      // 5..6 splits into 2 columns with pairwise separation
      for (const total of [5, 6]) {
        const layout = battleLayout(width, height, viewWidth, 720, 145, 156, total - 1);
        const slots = [{ x: layout.fae.x, y: layout.fae.baseline }, ...layout.party];
        expect(slots).toHaveLength(total);
        for (let i = 0; i < slots.length; i += 1) {
          for (let j = i + 1; j < slots.length; j += 1) {
            const d = Math.hypot(slots[i]!.x - slots[j]!.x, slots[i]!.y - slots[j]!.y);
            expect(d).toBeGreaterThan(45 * scale);
          }
        }
      }
    }

    // Multi-foe formation slots & partner atlas loading
    const single = battleLayout(1280, 720, 1280, 720, 145, 156, 3);
    expect(formationFoeLayouts(1280, 720, single.scale, [{ battleHeight: 145 }])).toEqual([
      single.critter,
    ]);
    const f2 = formationFoeLayouts(1280, 720, 1, [{ battleHeight: 140 }, { battleHeight: 130 }]);
    expect(f2[0]?.x).toBeCloseTo(1280 * 0.48, 2);
    expect(f2[1]?.x).toBeCloseTo(1280 * 0.64, 2);
    const f3 = formationFoeLayouts(874, 402, 0.56, [
      { battleHeight: 140 },
      { battleHeight: 130 },
      { battleHeight: 120 },
    ]);
    expect(f3.map((slot) => Math.round(slot.x))).toEqual([
      Math.round(874 * 0.42),
      Math.round(874 * 0.53),
      Math.round(874 * 0.64),
    ]);

    const bayAliases = areaEntityAtlases(world, world.areas.bay!).map((a) => a.alias);
    expect(bayAliases).toContain(world.critters.crab?.atlas);
  });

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
      const layout = battleLayout(width, height, viewWidth, 720, frog.battleHeight, 156, 3);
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
        const geo = computeBattleCheckGeometry(world, st, view, layout, width, height);
        expect(geo, `${spec.kind} ${width}x${height}`).not.toBeNull();
        if (geo) {
          expect(geo.hintAt.x).toBeGreaterThan(0);
          expect(geo.hintAt.x).toBeLessThan(width);
          expect(geo.hintAt.y).toBeGreaterThan(0);
          expect(geo.hintAt.y).toBeLessThan(height);
          if (geo.kind === "peekaboo") expect(geo.track.y).toBeGreaterThanOrEqual(158);
        }
      }
    }

    // Ring centers on targeted foe in multi-foe battle + v2 overlay & HUD views
    const layout = battleLayout(1280, 720, 1280, 720, 145, 156, 3);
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
    const ringGeo = computeBattleCheckGeometry(world, ringState, ringView, layout, 1280, 720);
    if (ringGeo?.kind === "ring") expect(ringGeo.x).toBeCloseTo(1280 * 0.64, 1);

    const whackSpec: CheckSpec = { kind: "whack", pops: 4, stayTicks: 24, gapTicks: 8 };
    const whackCheck = createCheck(whackSpec, "fae", false, [0, 1, 2, 3]);
    const whackView = viewCheck(whackCheck, null);
    expect(computeBattleCheckGeometryV2(whackView, layout, 874, 402)?.kind).toBe("whack");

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
    const wGeo = computeBattleCheckGeometry(world, whackState, wView, layout, 1280, 720);
    expect(battleCheckOverlay(wView, wGeo, dummyAtlas, dummyAtlas)?.kind).toBe("whack");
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
  it("classifies stage moods, choreographs Together!/Combos/hit-stop, and previews", () => {
    expect(battleStageMood(baseBattle(), baseBattleView(baseBattle()))).toBe("calm-normal");
    const windup = baseBattle({ windUp: { feelings: ["grumpy"], popped: [false], left: 1 } });
    expect(battleStageMood(windup, baseBattleView(windup, { puff: 2 }))).toBe("windup");
    const ready = baseBattle({ sparkle: 3 });
    expect(
      battleStageMood(ready, baseBattleView(ready, { sparkle: { count: 3, max: 3, ready: true } })),
    ).toBe("together-ready");
    expect(battleStageMood(baseBattle({ phase: "check", command: "together" }), null)).toBe(
      "together-active",
    );
    expect(battleStageMood(baseBattle({ phase: "soothed" }), null)).toBe("soothed");

    // Together! active hops & VFX; Dual Combos VFX with reducedMotion parity
    const active = computeBattleChoreography(
      baseBattle({ phase: "check", command: "together", phaseTicks: 10 }),
      null,
      10,
      partyIds,
      partyCommands,
    );
    expect(active.fae.offsetY).toBeLessThan(-4);
    expect(active.vfx.some((p) => p.texture === "energyRing")).toBe(true);

    for (const combo of DUAL_COMBOS) {
      const b = baseBattle({ phase: "check", command: combo.id, phaseTicks: 10 });
      expect(isDualComboActive(b)).toBe(true);
      const rm = computeBattleChoreography(b, null, 24, partyIds, partyCommands, true);
      expect(rm.vfx.length).toBeGreaterThanOrEqual(8);
      expect(rm.vfx.every((p) => p.rotation === 0)).toBe(true);
    }

    // 3-tick hit-stop squash & shake on GREAT, none on miss or after tick 3
    const great = computeBattleChoreography(
      baseBattle({ phase: "result", command: "soothe", lastGrade: "great", phaseTicks: 2 }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    expect(great.hitStop).toBe(true);
    expect(great.critter.scaleX).toBeCloseTo(1.12, 3);
    expect(
      computeBattleChoreography(
        baseBattle({ phase: "result", command: "soothe", lastGrade: "miss", phaseTicks: 1 }),
        null,
        20,
        partyIds,
        partyCommands,
      ).hitStop,
    ).toBe(false);

    // Relief Bloom petals + whole-stage critter & Fae/party soothed victory confetti petals
    const soothed = computeBattleChoreography(
      baseBattle({ phase: "soothed", phaseTicks: 8 }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    expect(soothed.vfx.filter((p) => p.texture === "petal")).toHaveLength(16);

    // Command previews
    const cmd: BattleCommand = {
      id: "cast",
      label: "Cast",
      detail: null,
      disabled: false,
      feeling: null,
    };
    expect(battleCommandPreview(cmd, "Pup", null, true)).toContain("Splashes adjacent foes!");
    expect(
      battleCommandPreview({ ...cmd, id: "snack", disabled: true, detail: "×0" }, "Frog", null),
    ).toBe("No snacks or treats left right now.");
  });

  it("choreographs snack, specialty treat, and favourite treat sharing theater", () => {
    for (const critter of Object.values(world.critters)) {
      const b = baseBattle({ phase: "result", command: "snack", message: critter.lines.snack });
      expect(classifySnackTheater(b)).toBe("snack");
    }
    for (const treat of world.treats) {
      const b = baseBattle({ phase: "result", command: "snack", message: treat.favouriteLine });
      expect(classifySnackTheater(b)).toBe("favourite");
    }

    const idle = computeBattleChoreography(
      baseBattle({ phase: "command" }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    const snack = computeBattleChoreography(
      baseBattle({
        phase: "result",
        command: "snack",
        phaseTicks: 10,
        message: "Fae shares a crunchy cracker.",
      }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    const treat = computeBattleChoreography(
      baseBattle({
        phase: "result",
        command: "snack",
        phaseTicks: 10,
        message: "Fae shares a chilly Berry Swirl Cone.",
      }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    const fav = computeBattleChoreography(
      baseBattle({
        phase: "result",
        command: "snack",
        phaseTicks: 10,
        message: "Crunchy Fish Crackers! Their favourite!",
      }),
      null,
      20,
      partyIds,
      partyCommands,
    );
    expect(snack.fae.offsetY).toBeLessThan(idle.fae.offsetY - 5);
    expect(treat.vfx.filter((p) => p.anchor === "between")).toHaveLength(4);
    expect(fav.vfx.filter((p) => p.anchor === "between")).toHaveLength(7);

    // Reduced motion keeps steady glow without bounce jitter
    const rmFav = computeBattleChoreography(
      baseBattle({
        phase: "result",
        command: "snack",
        phaseTicks: 10,
        message: "Their favourite!",
      }),
      null,
      20,
      partyIds,
      partyCommands,
      true,
    );
    expect(rmFav.fae.offsetY).toBeCloseTo(idle.fae.offsetY, 5);
    expect(rmFav.vfx.every((p) => p.rotation === 0)).toBe(true);
  });

  it("guards Recover against stale hit-stop, emits battle-recover, and fires haptic", () => {
    const staleRecover = baseBattle({
      phase: "result",
      command: "recover",
      lastGrade: "great",
      answered: true,
      phaseTicks: 1,
    });
    const baseline = computeBattleChoreography(
      baseBattle({ phase: "command" }),
      null,
      42,
      partyIds,
      partyCommands,
    );
    const recoverChoreo = computeBattleChoreography(
      staleRecover,
      baseBattleView(staleRecover, { activeActor: { id: "sue", name: "Sue" } }),
      42,
      partyIds,
      partyCommands,
    );
    expect(recoverChoreo.hitStop).toBe(false);
    expect(recoverChoreo.stageShake).toEqual({ x: 0, y: 0 });
    expect(recoverChoreo.critter).toEqual(baseline.critter);
    expect(recoverChoreo.vfx.some((p) => p.anchor === "critter")).toBe(false);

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

  it("resolves critterFrameFacesRight for all, frame arrays, and undefined", () => {
    for (const frame of ALL_FRAMES) {
      expect(critterFrameFacesRight({ facesRight: "all" }, frame)).toBe(true);
      expect(critterFrameFacesRight({}, frame)).toBe(false);
    }

    const mixed = { facesRight: ["chaos_idle_01", "soothed_01"] as const };
    expect(critterFrameFacesRight(mixed, "chaos_idle_01")).toBe(true);
    expect(critterFrameFacesRight(mixed, "chaos_burst_01")).toBe(false);
    expect(critterFrameFacesRight(mixed, "soothed_01")).toBe(true);
    expect(critterFrameFacesRight(mixed, "calm_idle_01")).toBe(false);
    expect(critterFrameFacesRight(mixed, "unknown_frame")).toBe(false);
  });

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
      for (const frame of ALL_FRAMES) {
        expect(critterFrameFacesRight(critter, frame), `${id} frame ${frame}`).toBe(
          flippedFrames.includes(frame),
        );
      }
    }
  });

  it("re-exports battle-stage-layers & check-choreography-skills helpers identically", () => {
    expect(battleStageRender.createBattleUnderlayLayers).toBe(
      battleStageLayers.createBattleUnderlayLayers,
    );
    expect(battleStageRender.createBattleShadowLayers).toBe(
      battleStageLayers.createBattleShadowLayers,
    );
    expect(battleStageRender.syncBattleBackdropLayer).toBe(
      battleStageLayers.syncBattleBackdropLayer,
    );
    expect(battleStageRender.syncBattleLightingLayers).toBe(
      battleStageLayers.syncBattleLightingLayers,
    );
    expect(battleStageRender.paintFluteCameoActors).toBe(battleStageLayers.paintFluteCameoActors);
    expect(battleCheckChoreography.applyPartySkillChoreography).toBe(
      battleCheckSkills.applyPartySkillChoreography,
    );

    expect(battleSkillVfx.SKILL_VFX_PALETTES).toBe(battleSkillVfxEmit.SKILL_VFX_PALETTES);
    const skillVfxSrc = readFileSync("src/render/battle-skill-vfx.ts", "utf8");
    const skillEmitSrc = readFileSync("src/render/battle-skill-vfx-emit.ts", "utf8");
    expect(skillVfxSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(skillEmitSrc.trimEnd().split("\n").length).toBeLessThan(240);
    expect(skillEmitSrc).not.toMatch(/from\s+["']\.\/battle-skill-vfx["']/);
    expect(skillEmitSrc).not.toMatch(/pixi\.js/);
    const matchedVfx = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-skill-vfx-emit.ts"));
    expect(matchedVfx?.name).toBe("render-engine");
  });
});

describe("Clover Wake-Up Tea revival stage VFX, cut-in ribbon, and KO/revive popups", () => {
  it("classifies and emits emerald-gold revival VFX with strict reducedMotion parity", () => {
    const tea = world.treats.find((t) => t.id === "wake-up-tea");
    if (tea === undefined) throw new Error("Missing wake-up-tea treat in content/treats.json");

    for (const line of [tea.useLine, tea.favouriteLine]) {
      const battle = baseBattle({
        phase: "result",
        command: "snack",
        phaseTicks: 6,
        message: line,
      });
      expect(classifyDefenseVfx(battle)).toEqual(["revive"]);
      const vfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(vfx, battle, 24, false);
      expect(vfx).toHaveLength(9);
      expect(vfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(vfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(vfx.filter((p) => p.texture === "energyRing")).toHaveLength(2);
      expect(vfx.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      expect(vfx.filter((p) => p.texture === "heart")).toHaveLength(2);
      for (const p of vfx) expect(DEFENSE_VFX_TINTS.revive).toContain(p.tint);
    }

    // Coexists cleanly with Treat Saver when both trigger on the same turn
    expect(
      classifyDefenseVfx(
        baseBattle({
          phase: "result",
          phaseTicks: 4,
          message: `${tea.useLine} (Treat Saver kept it!)`,
        }),
      ),
    ).toEqual(["treat-saver", "revive"]);

    // 8-tick tail fade (20..27) and 0 particles outside [0, 28) or on normal snacks/phases
    const earlyVfx: BattleVfxParticle[] = [];
    const lateVfx: BattleVfxParticle[] = [];
    emitBattleDefenseVfx(
      earlyVfx,
      baseBattle({ phase: "result", phaseTicks: 10, message: tea.useLine }),
      20,
    );
    emitBattleDefenseVfx(
      lateVfx,
      baseBattle({ phase: "result", phaseTicks: 25, message: tea.useLine }),
      35,
    );
    expect(lateVfx[0]!.alpha).toBeLessThan(earlyVfx[0]!.alpha);

    for (const inactive of [
      baseBattle({ phase: "result", phaseTicks: -1, message: tea.useLine }),
      baseBattle({ phase: "result", phaseTicks: 28, message: tea.useLine }),
      baseBattle({ phase: "command", phaseTicks: 4, message: tea.useLine }),
      baseBattle({
        phase: "result",
        phaseTicks: 4,
        message: "Fae shares a chilly Berry Swirl Cone.",
      }),
    ]) {
      const none: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(none, inactive, 12);
      expect(none).toEqual([]);
    }

    // Reduced motion keeps rotation === 0 and static tick-invariant coordinates
    const rmA: BattleVfxParticle[] = [];
    const rmB: BattleVfxParticle[] = [];
    const revBattle = baseBattle({ phase: "result", phaseTicks: 8, message: tea.useLine });
    emitBattleDefenseVfx(rmA, revBattle, 10, true);
    emitBattleDefenseVfx(rmB, revBattle, 55, true);
    expect(rmA).toHaveLength(9);
    expect(rmA.every((p) => p.rotation === 0)).toBe(true);
    expect(rmA).toEqual(rmB);

    // Existing defense VFX classifications stay intact
    expect(
      classifyDefenseVfx(
        baseBattle({
          phase: "burstResult",
          lastGrade: "great",
          phaseTicks: 5,
          message: "Counter Bell rings back!",
        }),
      ),
    ).toEqual(["lucky-dodge", "counter-bell"]);
  });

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

    // Line-count & CSS invariants
    const vmLines = readFileSync("src/shell/battle-view-model.ts", "utf8").trimEnd().split("\n");
    expect(vmLines.length).toBeLessThan(270);
    const cutinCss = readFileSync("src/ui/battle-cutin-ribbon.css", "utf8");
    expect(cutinCss).toContain('[data-cutin-kind="revive"]');
    expect(cutinCss).toContain("#6ec485");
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

  it("routes battle-treat-polish into ui-overlays and enforces CSS, a11y, and line gates", () => {
    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-treat-polish.ts"));
    expect(matched?.name).toBe("ui-overlays");

    const tsSrc = readFileSync("src/ui/battle-treat-polish.ts", "utf8");
    const cssSrc = readFileSync("src/ui/battle-treat-polish.css", "utf8");
    const menuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(cssSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(menuSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(205);

    expect(tsSrc).toContain('"aria-hidden", "true"');
    expect(tsSrc).toContain('"aria-live", "polite"');
    expect(tsSrc).toContain('"aria-atomic", "true"');
    expect(tsSrc).toContain('createPortraitMedallion(castId, "happy"');

    expect(cssSrc).toContain("@media (hover: hover) and (pointer: fine)");
    expect(cssSrc).toContain(":focus-visible");
    expect(cssSrc).toContain("#6b9e56");
    expect(cssSrc).toContain("@media (prefers-reduced-motion: reduce)");
    expect(cssSrc).toContain(':root[data-reduced-motion="on"]');
    expect(cssSrc).toContain("-webkit-touch-callout: none");
    expect(cssSrc).not.toMatch(/\bscale\s*\(/i);
  });

  it("re-exports defeat cutscene math identically from zero-cycle battle-defeat-math.ts", () => {
    expect(battleDefeat.DEFEAT_OPTIONS_TICK).toBe(battleDefeatMath.DEFEAT_OPTIONS_TICK);
    expect(battleDefeat.defeatOptionsReady).toBe(battleDefeatMath.defeatOptionsReady);

    const defeatSrc = readFileSync("src/render/battle-defeat.ts", "utf8");
    const mathSrc = readFileSync("src/render/battle-defeat-math.ts", "utf8");
    expect(defeatSrc.trimEnd().split("\n").length).toBeLessThan(245);
    expect(mathSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(mathSrc).not.toMatch(/from\s+["']\.\/battle-defeat["']/);
    expect(mathSrc).not.toMatch(/pixi\.js/);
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

  it("routes battle-ally-polish into ui-overlays and enforces CSS, a11y, and line gates", () => {
    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-ally-polish.ts"));
    expect(matched?.name).toBe("ui-overlays");

    const tsSrc = readFileSync("src/ui/battle-ally-polish.ts", "utf8");
    const cssSrc = readFileSync("src/ui/battle-ally-polish.css", "utf8");
    const menuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(cssSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(menuSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(205);

    expect(tsSrc).toContain('"aria-hidden", "true"');
    expect(tsSrc).toContain('"aria-live", "polite"');
    expect(tsSrc).toContain('"aria-atomic", "true"');
    expect(tsSrc).toContain('createPortraitMedallion(castId, "happy"');

    expect(cssSrc).toContain("@media (hover: hover) and (pointer: fine)");
    expect(cssSrc).toContain(":focus-visible");
    expect(cssSrc).toContain("#6b9e56");
    expect(cssSrc).toContain("@media (prefers-reduced-motion: reduce)");
    expect(cssSrc).toContain(':root[data-reduced-motion="on"]');
    expect(cssSrc).toContain("-webkit-touch-callout: none");
    expect(cssSrc).not.toMatch(/\bscale\s*\(/i);
  });

  it("re-exports battle-hud-icons reference-identically with zero cycles and line headroom", () => {
    expect(battleActionKeys).toBe(battleActionKeysDirect);
    expect(battleTalkDialogueView).toBe(battleTalkDialogueViewDirect);
    expect(talkChoicesShown).toBe(talkChoicesShownDirect);
    expect(battleMeterRemaining).toBe(battleMeterRemainingDirect);
    expect(battlePathIcon).toBe(battlePathIconDirect);
    expect(fluteNoteIcon).toBe(fluteNoteIconDirect);

    const battleSrc = readFileSync("src/ui/battle.ts", "utf8");
    const iconsSrc = readFileSync("src/ui/battle-hud-icons.ts", "utf8");
    expect(battleSrc.trimEnd().split("\n").length).toBeLessThan(295);
    expect(iconsSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(iconsSrc).not.toContain('./battle"');
    expect(iconsSrc).not.toContain("./battle'");
    expect(iconsSrc).toContain('svg.setAttribute("aria-hidden", "true")');
    expect(iconsSrc).not.toContain("<text");

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-hud-icons.ts"));
    expect(matched?.name).toBe("ui-overlays");

    expect(createBattlePeekCard).toBe(createBattlePeekCardDirect);
    const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
    const peekCardSrc = readFileSync("src/ui/battle-peek-card.ts", "utf8");
    expect(foesSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(peekCardSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(peekCardSrc).not.toContain('./battle-foes"');
    expect(peekCardSrc).not.toContain("./battle-foes'");
    expect(peekCardSrc).toContain('close.title = "Close Field Guide (Esc / I)";');
    const matchedPeek = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-peek-card.ts"));
    expect(matchedPeek?.name).toBe("ui-overlays");

    const cmdMenuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    const cmdRowsSrc = readFileSync("src/ui/battle-command-rows.ts", "utf8");
    expect(cmdMenuSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(cmdRowsSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(cmdRowsSrc).not.toMatch(/from\s+["']\.\/battle-command-menu["']/);
    expect(cmdMenuSrc).toContain('from "./battle-command-rows"');
    expect(cmdRowsSrc).toContain('button.type = "button"');
    const matchedRows = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-command-rows.ts"));
    expect(matchedRows?.name).toBe("ui-overlays");

    expect(createBattleEnergyMeter).toBe(createBattleEnergyMeterDirect);
    const metersSrc = readFileSync("src/ui/battle-meters.ts", "utf8");
    const energyMeterSrc = readFileSync("src/ui/battle-energy-meter.ts", "utf8");
    expect(metersSrc.trimEnd().split("\n").length).toBeLessThan(250);
    expect(metersSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(315);
    expect(energyMeterSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(105);
    expect(energyMeterSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(energyMeterSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
    expect(energyMeterSrc).toContain(
      'setAttribute(energyRow, "aria-valuetext", `${life.current}/${life.max}`);',
    );
    expect(energyMeterSrc).toContain(
      'setAttribute(staminaRow, "aria-valuetext", `${stamina.current}/${stamina.max}`);',
    );
    expect(energyMeterSrc).toContain(
      'setAttribute(magicRow, "aria-valuetext", `${magic.current}/${magic.max}`);',
    );
    expect(energyMeterSrc).toContain('setAttribute(energy, "aria-label", summaryLabel);');
    expect(energyMeterSrc).toContain('setAttribute(energy, "title", summaryLabel);');
    expect(energyMeterSrc).not.toMatch(/from\s+["']\.\/battle-meters["']/);
    expect(metersSrc).toContain('from "./battle-energy-meter"');
    const matchedEnergyMeter = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-energy-meter.ts"));
    expect(matchedEnergyMeter?.name).toBe("ui-overlays");

    expect(classifyBattlePopupReexport).toBe(classifyBattlePopupDirect);
    expect(classifyBattlePopup).toBe(classifyBattlePopupDirect);
    const popupsSrc = readFileSync("src/ui/battle-popups.ts", "utf8");
    const popupsClassifySrc = readFileSync("src/ui/battle-popups-classify.ts", "utf8");
    expect(popupsSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(popupsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(popupsClassifySrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(popupsClassifySrc).not.toMatch(/from\s+["']\.\/battle-popups["']/);
    expect(popupsClassifySrc).not.toMatch(/from\s+["']\.\/dom["']/);
    expect(popupsClassifySrc).not.toContain("document.");
    expect(popupsClassifySrc).not.toContain("window.");
    expect(popupsSrc).toContain('from "./battle-popups-classify"');
    const matchedPopupsClassify = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-popups-classify.ts"));
    expect(matchedPopupsClassify?.name).toBe("ui-overlays");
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

  it("routes encore-shrine-filters into ui-overlays with zero cycles and a11y/line gates", () => {
    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/encore-shrine-filters.ts"));
    expect(matched?.name).toBe("ui-overlays");

    const filtersTs = readFileSync("src/ui/encore-shrine-filters.ts", "utf8");
    const filtersCss = readFileSync("src/ui/encore-shrine-filters.css", "utf8");
    const shrineTs = readFileSync("src/ui/encore-shrine.ts", "utf8");

    expect(filtersTs.trimEnd().split("\n").length).toBeLessThan(155);
    expect(filtersCss.trimEnd().split("\n").length).toBeLessThan(125);
    expect(shrineTs.trimEnd().split("\n").length).toBeLessThanOrEqual(360);
    expect(filtersTs).not.toMatch(/from\s+["']\.\/encore-shrine["']/);

    expect(filtersTs).toContain('"role", "progressbar"');
    expect(filtersTs).toContain('"aria-valuemin", "0"');
    expect(filtersTs).toContain('"aria-valuemax"');
    expect(filtersTs).toContain('"aria-valuenow"');
    expect(filtersTs).toContain('"aria-label"');
    expect(filtersTs).toContain('btn.type = "button"');
    expect(shrineTs).toContain('code === "KeyF"');
    expect(shrineTs).toContain('activeFilter = "all"');

    expect(filtersCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(filtersCss).toContain(":focus-visible");
    expect(filtersCss).toContain("#6b9e56");
    expect(filtersCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(filtersCss).toContain(':root[data-reduced-motion="on"]');
    expect(filtersCss).toContain("-webkit-touch-callout: none");
    expect(filtersCss).not.toMatch(/\bscale\s*\(/i);

    const compactIdx = filtersCss.indexOf("@media (max-height: 500px)");
    const touchIdx = filtersCss.indexOf(':root[data-touch="on"] .encore-filter-pill');
    expect(compactIdx).toBeGreaterThan(-1);
    expect(touchIdx).toBeGreaterThan(compactIdx);
  });

  it("splits boss-profiles-expansion with zero cycles and preserves all 17 boss Phase-2 profiles",
    () => {
      const profilesSrc = readFileSync("src/core/boss-profiles.ts", "utf8");
      const expansionSrc = readFileSync("src/core/boss-profiles-expansion.ts", "utf8");
      expect(profilesSrc.trimEnd().split("\n").length).toBeLessThan(205);
      expect(expansionSrc.trimEnd().split("\n").length).toBeLessThan(200);
      expect(expansionSrc).not.toMatch(/from\s+["']\.\/boss-profiles["']/);

      const matched = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/core/boss-profiles-expansion.ts"));
      expect(matched?.name).toBe("core-engine");

      const allProfiles = bossProfiles.BOSS_PHASE2_PROFILES;
      const expectedKeys = [
        "gull", "arcade-keeper", "gym-pup", "coach", "art-teacher", "lodge-keeper",
        "lifeguard", "principal", "taco-chef", "hooded-kid", "moon-owl", "dream-stag",
        "custodian", "mill-keeper", "quartz-guardian", "ski-captain", "harbor-master",
        "glass-sculptor",
      ];
      expect(Object.keys(allProfiles)).toEqual(expectedKeys);
      expect(new Set(Object.values(allProfiles).map((p) => p.id)).size).toBe(17);
      expect(allProfiles.coach).toBe(allProfiles["gym-pup"]);
      for (const [id, profile] of Object.entries(
        bossProfilesExpansion.EXPANSION_BOSS_PHASE2_PROFILES,
      )) {
        expect(allProfiles[id], `expansion profile ${id}`).toBe(profile);
      }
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

  it("routes battle-encore-pill into ui-overlays with zero cycles, 102 CSS floor & line gates",
    () => {
      const matched = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/ui/battle-encore-pill.ts"));
      expect(matched?.name).toBe("ui-overlays");

      const cssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css"));
      expect(cssFiles.length).toBeGreaterThanOrEqual(102);

      const pillTs = readFileSync("src/ui/battle-encore-pill.ts", "utf8");
      const pillCss = readFileSync("src/ui/battle-encore-pill.css", "utf8");
      const loadoutTs = readFileSync("src/shell/battle-loadout.ts", "utf8");
      const vmTs = readFileSync("src/shell/battle-view-model.ts", "utf8");
      const battleTs = readFileSync("src/ui/battle.ts", "utf8");
      const peekTs = readFileSync("src/ui/battle-peek.ts", "utf8");
      const peekCardTs = readFileSync("src/ui/battle-peek-card.ts", "utf8");

      expect(pillTs.trimEnd().split("\n").length).toBeLessThan(95);
      expect(pillCss.trimEnd().split("\n").length).toBeLessThan(140);
      expect(loadoutTs.trimEnd().split("\n").length).toBeLessThan(145);
      expect(vmTs.trimEnd().split("\n").length).toBeLessThan(270);
      expect(battleTs.trimEnd().split("\n").length).toBeLessThan(295);
      expect(peekTs.trimEnd().split("\n").length).toBeLessThan(295);
      expect(peekCardTs.trimEnd().split("\n").length).toBeLessThan(220);
      expect(pillTs).not.toMatch(/from\s+["']\.\/battle["']/);

      expect(pillTs).toContain('"role", "status"');
      expect(pillTs).toContain('"aria-live", "polite"');
      expect(pillTs).toContain('"aria-atomic", "true"');
      expect(pillTs).toContain('"data-encore-mod"');

      expect(peekCardTs).toContain('"battle-peek-row is-encore", "ENCORE"');
      expect(peekCardTs).toContain('"battle-peek-encore-text"');
      expect(peekCardTs).toContain('"battle-peek-encore-item"');

      expect(pillCss).toContain(":focus-visible");
      expect(pillCss).toContain("#6b9e56");
      expect(pillCss).toContain("@media (forced-colors: active)");
      expect(pillCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(pillCss).toContain(':root[data-reduced-motion="on"]');
      expect(pillCss).toContain("-webkit-touch-callout: none");
      expect(pillCss).toContain('[data-shown~="battle-peek-card"]');
      expect(pillCss).toContain(".battle-cutin-ribbon:not([hidden])");
      expect(pillCss).toContain(".battle-phase2-banner:not([hidden])");
      expect(pillCss).toContain(".battle-peek-row.is-encore[hidden]");
      expect(pillCss).toContain(".battle-peek-encore-text");
      expect(pillCss).toContain(".battle-peek-encore-item");
      expect(pillCss).toContain("#5a3b8c");
      expect(pillCss).toContain("@keyframes battle-encore-in");
      expect(pillCss).not.toMatch(/\bscale\s*\(/i);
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

    it("routes battle-together-polish into ui-overlays with zero cycles, 106 CSS floor & ARIA",
      () => {
        const matched = [...chunkGroups]
          .sort((a, b) => b.priority - a.priority)
          .find((g) => g.test.test("/src/ui/battle-together-polish.ts"));
        expect(matched?.name).toBe("ui-overlays");

        const cssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css"));
        expect(cssFiles.length).toBeGreaterThanOrEqual(106);

        const tsSrc = readFileSync("src/ui/battle-together-polish.ts", "utf8");
        const cssSrc = readFileSync("src/ui/battle-together-polish.css", "utf8");
        const battleSrc = readFileSync("src/ui/battle.ts", "utf8");

        expect(tsSrc.trimEnd().split("\n").length).toBeLessThan(95);
        expect(cssSrc.trimEnd().split("\n").length).toBeLessThan(80);
        expect(battleSrc.trimEnd().split("\n").length).toBeLessThan(295);
        expect(battleSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
        expect(tsSrc).not.toMatch(/from\s+["']\.\/battle["']/);

        expect(tsSrc).toContain('"aria-hidden", "true"');
        expect(tsSrc).toContain("preloadPortraitMedallions()");
        expect(tsSrc).toContain('createPortraitMedallionStack(castIds, "happy"');
        expect(tsSrc).toContain('"is-synergy-ready"');
        expect(tsSrc).toContain('"is-quad-harmony"');
        expect(tsSrc).toContain('"data-together-cast"');

        expect(battleSrc).toContain('sparklePill.setAttribute("role", "progressbar")');
        expect(battleSrc).toContain('sparklePill.setAttribute("aria-valuemin", "0")');
        expect(battleSrc).toContain('setAttribute(sparklePill, "aria-valuemax"');
        expect(battleSrc).toContain('setAttribute(sparklePill, "aria-valuenow"');
        expect(battleSrc).toContain('"aria-valuetext"');
        expect(battleSrc).toContain('track.setAttribute("aria-valuetext", "100% fizz");');
        expect(battleSrc).toContain('setAttribute(track, "aria-valuetext", `${fizzPct}% fizz`);');
        expect(battleSrc).toContain('setStyle(fill, "width", `${remainingFraction * 100}%`);');
        expect(battleSrc).not.toContain("fill.style.width =");
        expect(battleSrc).toContain('softenPill.setAttribute("role", "status");');
        expect(battleSrc).toContain('softenPill.setAttribute("aria-live", "polite");');
        expect(battleSrc).toContain('softenPill.setAttribute("aria-atomic", "true");');
        expect(battleSrc).toContain(
          'softenPill.title = "Harmony Flute softens the next enemy burst";',
        );
        expect(battleSrc).toContain('steadyPill.setAttribute("aria-live", "polite");');
        expect(battleSrc).toContain('steadyPill.setAttribute("aria-atomic", "true");');
        expect(battleSrc).toContain(
          'steadyPill.title = "Rainbow Lasso steadies your next dodge timing";',
        );
        expect(battleSrc).toContain("createTogetherButtonPolish(togetherBtn)");
        expect(battleSrc).toContain("Rainbow Lasso Snag · Bonus Calm & Tangled");
        expect(battleSrc).toContain("Harmony Flute Chime · Bonus Calm & Sparkle");

        expect(cssSrc).toContain("@media (hover: hover) and (pointer: fine)");
        expect(cssSrc).toContain(":focus-visible");
        expect(cssSrc).toContain("#6b9e56");
        expect(cssSrc).toContain("@media (forced-colors: active)");
        expect(cssSrc).toContain("@media (prefers-reduced-motion: reduce)");
        expect(cssSrc).toContain(':root[data-reduced-motion="on"]');
        expect(cssSrc).toContain("-webkit-touch-callout: none");
        expect(cssSrc).toContain("@media (max-height: 500px)");
        expect(cssSrc).not.toMatch(/\bscale\s*\(/i);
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

        const cssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css"));
        expect(cssFiles.length).toBeGreaterThanOrEqual(107);

        const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
        const polishCss = readFileSync("src/ui/battle-foes-polish.css", "utf8");
        const shortcutsSrc = readFileSync("src/shell/input-shortcuts.ts", "utf8");

        expect(foesSrc.trimEnd().split("\n").length).toBeLessThan(160);
        expect(foesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(315);
        expect(polishCss.trimEnd().split("\n").length).toBeLessThan(65);
        expect(shortcutsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(315);

        expect(foesSrc).toContain('import "./battle-foes-polish.css";');
        expect(foesSrc).toContain("battle-foe-target-badge");
        expect(foesSrc).toContain("battle-foe-pct");
        expect(foesSrc).toContain('targetBadge.setAttribute("aria-hidden", "true")');
        expect(foesSrc).toContain('pctBadge.setAttribute("aria-hidden", "true")');
        expect(foesSrc).toContain('setAttribute(plate.button, "title", formatFoePlateTooltip(');
        expect(shortcutsSrc).toContain('event.code === "Tab" && canBattlePeek(ctx)');

        expect(polishCss).toContain(".battle-foe-target-badge");
        expect(polishCss).toContain(".battle-foe-pct");
        expect(polishCss).toContain("font-variant-numeric: tabular-nums");
        expect(polishCss).toContain("@media (hover: hover) and (pointer: fine)");
        expect(polishCss).toContain(":focus-visible");
        expect(polishCss).toContain("#6b9e56");
        expect(polishCss).toContain("@media (forced-colors: active)");
        expect(polishCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(polishCss).toContain(':root[data-reduced-motion="on"]');
        expect(polishCss).toContain("-webkit-touch-callout: none");
        expect(polishCss).toContain("@media (max-height: 500px)");
        expect(polishCss).not.toMatch(/\bscale\s*\(/i);

        expect(buildRewardStickerView).toBe(buildRewardStickerViewDirect);
        expect(buildEncoreVictoryView).toBe(buildEncoreVictoryViewDirect);
        const viewModelsSrc = readFileSync("src/shell/view-models.ts", "utf8");
        const viewModelsRewardsSrc = readFileSync("src/shell/view-models-rewards.ts", "utf8");
        expect(viewModelsSrc.trimEnd().split("\n").length).toBeLessThan(230);
        expect(viewModelsRewardsSrc.trimEnd().split("\n").length).toBeLessThan(120);
        expect(viewModelsRewardsSrc).not.toMatch(/from\s+["']\.\/view-models["']/);
        expect(viewModelsSrc).toContain('from "./view-models-rewards"');
      });

    it("exposes ARIA 1.2 role=progressbar on party HP/MP bars & live vitals card tooltips", () => {
      const metersSrc = readFileSync("src/ui/battle-meters.ts", "utf8");
      expect(metersSrc.trimEnd().split("\n").length).toBeLessThan(250);
      expect(metersSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(315);

      expect(metersSrc).toContain('setAttribute(hpBar, "role", "progressbar")');
      expect(metersSrc).toContain('setAttribute(hpBar, "aria-valuemin", "0")');
      expect(metersSrc).toContain('setAttribute(mpBar, "role", "progressbar")');
      expect(metersSrc).toContain('setAttribute(mpBar, "aria-valuemin", "0")');
      expect(metersSrc).not.toContain('hpBar.setAttribute("aria-hidden"');
      expect(metersSrc).not.toContain('mpBar.setAttribute("aria-hidden"');
      expect(metersSrc).toContain('setAttribute(slot.hpBar, "aria-valuemax"');
      expect(metersSrc).toContain('setAttribute(slot.hpBar, "aria-valuenow"');
      expect(metersSrc).toContain('setAttribute(slot.hpBar, "aria-valuetext"');
      expect(metersSrc).toContain('setAttribute(slot.mpBar, "aria-valuemax"');
      expect(metersSrc).toContain('setAttribute(slot.mpBar, "aria-valuenow"');
      expect(metersSrc).toContain('setAttribute(slot.mpBar, "aria-valuetext"');
      expect(metersSrc).toContain('setAttribute(slot.card, "title", cardView.ariaLabel)');
    });
  });

describe("Dream Memory Shrine 1★–3★ Starlight Encore Aura & Bubble/Encore Defense VFX", () => {
  it("scales Dream Encore stage aura across 1★..3★, yields to Phase 2, and guards reducedMotion",
    () => {
      const makeEncore = (
        modifiers: ("brisk-breeze" | "windup-surge" | "pure-heart")[],
      ): NonNullable<Battle["encore"]> => ({
        bossId: "arcade-keeper",
        modifiers,
        trophyId: "pip-star-token",
        trophyName: "Golden Star Token Trophy",
        bonusCoins: 15 + modifiers.length * 10,
      });

      // 0 particles for non-Encore, 0-star Practice, and settled/exit/defeat phases
      for (const inactive of [
        baseBattle({ phase: "command" }),
        baseBattle({ phase: "command", encore: makeEncore([]) }),
        baseBattle({ phase: "soothed", encore: makeEncore(["brisk-breeze"]) }),
        baseBattle({ phase: "reward", encore: makeEncore(["brisk-breeze", "windup-surge"]) }),
        baseBattle({ phase: "rest", encore: makeEncore(["brisk-breeze", "pure-heart"]) }),
        baseBattle({
          phase: "run",
          encore: makeEncore(["brisk-breeze", "windup-surge", "pure-heart"]),
        }),
      ]) {
        const none: BattleVfxParticle[] = [];
        emitEncoreStageAuraVfx(none, inactive, 24, false);
        expect(none).toEqual([]);
      }

      // 1★ -> 3 sprites (1 softGlow + 2 flank sparkles)
      const b1 = baseBattle({ phase: "command", encore: makeEncore(["brisk-breeze"]) });
      const vfx1: BattleVfxParticle[] = [];
      emitEncoreStageAuraVfx(vfx1, b1, 18, false);
      expect(vfx1).toHaveLength(3);
      expect(vfx1.every((p) => p.anchor === "critter")).toBe(true);
      expect(vfx1.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(vfx1.filter((p) => p.texture === "sparkle")).toHaveLength(2);
      for (const p of vfx1) expect(ENCORE_STAGE_AURA_TINTS).toContain(p.tint);

      // 2★ -> 6 sprites (1 softGlow + 1 lavender energyRing + 4 flank sparkles)
      const b2 = baseBattle({
        phase: "command",
        encore: makeEncore(["brisk-breeze", "windup-surge"]),
      });
      const vfx2: BattleVfxParticle[] = [];
      emitEncoreStageAuraVfx(vfx2, b2, 18, false);
      expect(vfx2).toHaveLength(6);
      expect(vfx2.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(vfx2.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(vfx2.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      for (const p of vfx2) expect(ENCORE_STAGE_AURA_TINTS).toContain(p.tint);

      // 3★ Grand Encore -> 9 sprites (1 softGlow + 2 concentric rings + 6 orbiting sparkles)
      const b3 = baseBattle({
        phase: "command",
        encore: makeEncore(["brisk-breeze", "windup-surge", "pure-heart"]),
      });
      const vfx3: BattleVfxParticle[] = [];
      emitEncoreStageAuraVfx(vfx3, b3, 18, false);
      expect(vfx3).toHaveLength(9);
      const rings3 = vfx3.filter((p) => p.texture === "energyRing");
      expect(rings3).toHaveLength(2);
      expect(rings3[0]!.tint).toBe(ENCORE_STAGE_AURA_TINTS[0]);
      expect(rings3[1]!.tint).toBe(ENCORE_STAGE_AURA_TINTS[1]);
      expect(rings3[0]!.rotation).toBe(-rings3[1]!.rotation);
      expect(vfx3.filter((p) => p.texture === "sparkle")).toHaveLength(6);
      for (const p of vfx3) expect(ENCORE_STAGE_AURA_TINTS).toContain(p.tint);

      // Strict Reduced Motion: rotation === 0 and tick-invariant across all star tiers
      for (const [battle, expectedLen] of [[b1, 3], [b2, 6], [b3, 9]] as const) {
        const rmA: BattleVfxParticle[] = [];
        const rmB: BattleVfxParticle[] = [];
        emitEncoreStageAuraVfx(rmA, battle, 10, true);
        emitEncoreStageAuraVfx(rmB, battle, 77, true);
        expect(rmA).toHaveLength(expectedLen);
        expect(rmA.every((p) => p.rotation === 0)).toBe(true);
        expect(rmA).toEqual(rmB);
      }

      // Delegation in emitBossPhase2AuraVfx: Phase 1 emits Encore aura; Phase 2 keeps bespoke aura
      const phase1: BattleVfxParticle[] = [];
      emitBossPhase2AuraVfx(phase1, b3, { bossPhase2: null }, 18, false);
      expect(phase1).toEqual(vfx3);

      const phase2: BattleVfxParticle[] = [];
      const pipPhase2 = {
        bossId: "arcade-keeper",
        bossName: "Mr. Pip",
        phaseTitle: "Jackpot Fever!",
        signatureLine: "Bonus round!",
        moodTint: 0xffe478,
        waveATint: 0xff9ec4,
        waveBTint: 0xffe066,
        spotlightTint: 0xfff5c4,
        accentHex: "#f4b942",
        rhythmLabel: "Fast",
      };
      emitBossPhase2AuraVfx(phase2, b3, { bossPhase2: pipPhase2 }, 18, false);
      expect(phase2).toHaveLength(6);
      expect(phase2[0]?.tint).toBe(pipPhase2.spotlightTint);
    });

  it("classifies and emits Bubble Block & Encore Ribbon Sparkle VFX with reducedMotion parity",
    () => {
      // Bubble Block during burstResult via active Bubbled shield or Bubble Shield/Guard message
      const bubbleStatusBattle = baseBattle({
        phase: "burstResult",
        lastGrade: "good",
        phaseTicks: 6,
        statuses: { bubbled: 2 },
        message: "Fae catches most of the tokens!",
      });
      const bubbleMsgBattle = baseBattle({
        phase: "burstResult",
        lastGrade: "good",
        phaseTicks: 6,
        message: "Bubble Shield pops and blocks 1 leaf!",
      });
      expect(classifyDefenseVfx(bubbleStatusBattle)).toEqual(["bubble-block"]);
      expect(classifyDefenseVfx(bubbleMsgBattle)).toEqual(["bubble-block"]);

      const bubbleVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(bubbleVfx, bubbleStatusBattle, 20, false);
      expect(bubbleVfx).toHaveLength(6);
      expect(bubbleVfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(bubbleVfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(bubbleVfx.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(bubbleVfx.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      for (const p of bubbleVfx) expect(DEFENSE_VFX_TINTS["bubble-block"]).toContain(p.tint);

      // Normal critter bubble lines (Frog/Crab/Otter) without Bubbled status do NOT false-trigger
      expect(
        classifyDefenseVfx(
          baseBattle({
            phase: "burstResult",
            lastGrade: "miss",
            phaseTicks: 6,
            message: "Splish! The bubbles fizz all over Fae.",
          }),
        ),
      ).toEqual([]);

      // Encore Ribbon Sparkle on result & burstResult via greatStreak or Encore message
      const encoreResult = baseBattle({
        phase: "result",
        lastGrade: "great",
        greatStreak: 1,
        phaseTicks: 6,
        message: "Fae hums a bright melody!",
      });
      const encoreBurst = baseBattle({
        phase: "burstResult",
        lastGrade: "great",
        greatStreak: 1,
        phaseTicks: 6,
        message: "Fae dodges every ticket!",
      });
      const encoreMsg = baseBattle({
        phase: "result",
        lastGrade: "great",
        phaseTicks: 6,
        message: "Encore Ribbon grants +1 Sparkle!",
      });
      expect(classifyDefenseVfx(encoreResult)).toEqual(["encore-sparkle"]);
      expect(classifyDefenseVfx(encoreBurst)).toEqual(["lucky-dodge", "encore-sparkle"]);
      expect(classifyDefenseVfx(encoreMsg)).toEqual(["encore-sparkle"]);

      const encoreVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(encoreVfx, encoreResult, 20, false);
      expect(encoreVfx).toHaveLength(7);
      expect(encoreVfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(encoreVfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(encoreVfx.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(encoreVfx.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      expect(encoreVfx.filter((p) => p.texture === "heart")).toHaveLength(1);
      for (const p of encoreVfx) expect(DEFENSE_VFX_TINTS["encore-sparkle"]).toContain(p.tint);

      // 8-tick tail fade and 0 particles outside [0, 28)
      const lateBubble: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(lateBubble, { ...bubbleStatusBattle, phaseTicks: 25 }, 39, false);
      expect(lateBubble[0]!.alpha).toBeLessThan(bubbleVfx[0]!.alpha);

      for (const inactive of [
        { ...bubbleStatusBattle, phaseTicks: -1 },
        { ...bubbleStatusBattle, phaseTicks: 28 },
        { ...bubbleStatusBattle, phase: "command" as const },
        { ...encoreResult, phaseTicks: -1 },
        { ...encoreResult, phaseTicks: 28 },
        { ...encoreResult, phase: "command" as const },
      ]) {
        const empty: BattleVfxParticle[] = [];
        emitBattleDefenseVfx(empty, inactive, 12, false);
        expect(empty).toEqual([]);
      }

      // Reduced motion keeps rotation === 0 and tick-invariant coordinates
      for (const [b, len] of [[bubbleStatusBattle, 6], [encoreResult, 7]] as const) {
        const rmA: BattleVfxParticle[] = [];
        const rmB: BattleVfxParticle[] = [];
        emitBattleDefenseVfx(rmA, b, 10, true);
        emitBattleDefenseVfx(rmB, b, 64, true);
        expect(rmA).toHaveLength(len);
        expect(rmA.every((p) => p.rotation === 0)).toBe(true);
        expect(rmA).toEqual(rmB);
      }

      // Milestone 590: Battle "shield-up" emerald-aqua dome VFX for Clover Shield & shieldActive
      const shieldTints = [0x8ee0a8, 0x9fd8ff, 0xffe478, 0xd8fff0];
      expect(DEFENSE_VFX_TINTS["shield-up"]).toEqual(shieldTints);
      const cloverShieldBattle = baseBattle({
        phase: "result",
        command: "skill:clover-shield",
        phaseTicks: 6,
        statuses: { bubbled: 2 },
        burstSoften: 1,
        message: "Fae rings the party in clover petals! Everyone heals up, gains a Bubble!",
      });
      const shieldActiveBattle = {
        ...baseBattle({
          phase: "result",
          phaseTicks: 6,
          message: "Fae raises a shimmering Clover Shield!",
        }),
        shieldActive: true,
      };
      expect(classifyDefenseVfx(cloverShieldBattle)).toEqual(["shield-up"]);
      expect(classifyDefenseVfx(shieldActiveBattle)).toEqual(["shield-up"]);
      expect(
        classifyDefenseVfx(
          baseBattle({ phase: "result", phaseTicks: 6, message: "A cardboard shield wobbles!" }),
        ),
      ).toEqual([]);
      expect(
        classifyDefenseVfx({
          ...baseBattle({ phase: "result", phaseTicks: 6, message: "Fae waves cheerfully!" }),
          shieldActive: true,
        }),
      ).toEqual([]);

      const shieldVfx: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(shieldVfx, cloverShieldBattle, 20, false);
      expect(shieldVfx).toHaveLength(6);
      expect(shieldVfx.every((p) => p.anchor === "fae")).toBe(true);
      expect(shieldVfx.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(shieldVfx.filter((p) => p.texture === "energyRing")).toHaveLength(1);
      expect(shieldVfx.filter((p) => p.texture === "sparkle")).toHaveLength(4);
      for (const p of shieldVfx) expect(shieldTints).toContain(p.tint);

      const lateShield: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(lateShield, { ...cloverShieldBattle, phaseTicks: 25 }, 39, false);
      expect(lateShield[0]!.alpha).toBeLessThan(shieldVfx[0]!.alpha);

      for (const inactive of [
        { ...cloverShieldBattle, phaseTicks: -1 },
        { ...cloverShieldBattle, phaseTicks: 28 },
        { ...cloverShieldBattle, phase: "command" as const },
        { ...shieldActiveBattle, phaseTicks: 28 },
      ]) {
        const empty: BattleVfxParticle[] = [];
        emitBattleDefenseVfx(empty, inactive, 12, false);
        expect(empty).toEqual([]);
      }

      const shieldRmA: BattleVfxParticle[] = [];
      const shieldRmB: BattleVfxParticle[] = [];
      emitBattleDefenseVfx(shieldRmA, cloverShieldBattle, 10, true);
      emitBattleDefenseVfx(shieldRmB, cloverShieldBattle, 64, true);
      expect(shieldRmA).toHaveLength(6);
      expect(shieldRmA.every((p) => p.rotation === 0)).toBe(true);
      expect(shieldRmA).toEqual(shieldRmB);
    });

  it("enforces zero-Pixi/zero-DOM purity, render-engine chunking, and <=305-line gates", () => {
    const auraSrc = readFileSync("src/render/battle-vfx-boss-phase2.ts", "utf8");
    const defSrc = readFileSync("src/render/battle-vfx-defense.ts", "utf8");
    const choreoSrc = readFileSync("src/render/battle-choreography.ts", "utf8");

    expect(auraSrc.trimEnd().split("\n").length).toBeLessThan(235);
    expect(defSrc.trimEnd().split("\n").length).toBeLessThan(260);
    expect(defSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(choreoSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(305);

    for (const src of [auraSrc, defSrc]) {
      expect(src).not.toMatch(/pixi\.js/);
      expect(src).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
    }

    const resolveChunk = (filePath: string): string | undefined =>
      [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test(filePath))?.name;
    expect(resolveChunk("/src/render/battle-vfx-boss-phase2.ts")).toBe("render-engine");
    expect(resolveChunk("/src/render/battle-vfx-defense.ts")).toBe("render-engine");
  });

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

      const detailSrc = readFileSync("src/ui/encore-shrine-detail.ts", "utf8");
      expect(detailSrc.trimEnd().split("\n").length).toBeLessThan(215);
      expect(detailSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(300);
      expect(detailSrc).toContain('shelfPips.setAttribute("role", "progressbar")');
      expect(detailSrc).toContain('shelfPips.setAttribute("aria-valuemin", "0")');
      expect(detailSrc).toContain('shelfPips.setAttribute("aria-valuemax"');
      expect(detailSrc).toContain('shelfPips.setAttribute("aria-valuenow"');
      expect(detailSrc).toContain("Clubhouse trophies earned:");
      expect(detailSrc).toContain("pip.title = encoreShelfPipTooltip(boss)");
      expect(detailSrc).toContain("btn.title = boss.unlocked");
      expect(detailSrc).toContain("pill.title = keyText");
      expect(detailSrc).toContain("launchBtn.title = launchBoss !== null");

      // Milestone 567: Interactive 16-Boss Clubhouse Trophy Shelf Jump-Bar
      expect(detailSrc).toContain('const pip = element("button", classes, shelfPips);');
      expect(detailSrc).toContain('pip.type = "button";');
      expect(detailSrc).toContain('pip.setAttribute("data-shelf-boss", boss.critterId);');
      expect(detailSrc).toContain('pip.setAttribute("aria-pressed", String(selected));');
      expect(detailSrc).toContain('pip.setAttribute("aria-label", pip.title);');
      expect(detailSrc).toContain('boss.unlocked ? "is-unlocked" : ""');
      expect(detailSrc).toContain('selected ? "is-selected" : ""');
      expect(detailSrc).toContain(
        'pip.addEventListener("click", () => onSelectBoss?.(boss.critterId));',
      );

      const shrineSrc = readFileSync("src/ui/encore-shrine.ts", "utf8");
      const shrineCss = readFileSync("src/ui/encore-shrine.css", "utf8");
      expect(shrineSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
      expect(shrineSrc).toContain(
        "renderEncoreShelfPips(shelfLabel, shelfPips, view, makeTrophyImg, selectedId, jumpToBoss)",
      );
      expect(shrineSrc).toContain(
        'if (!visibleBosses().some((item) => item.critterId === bossId)) activeFilter = "all";',
      );
      expect(shrineSrc).toContain('scrollIntoView?.({ block: "nearest" })');
      expect(shrineCss).toContain("button.encore-shelf-pip");
      expect(shrineCss).toContain(".encore-shelf-pip.is-selected");
      expect(shrineCss).toContain("button.encore-shelf-pip:focus-visible");
      expect(shrineCss).toContain("#6b9e56");
      expect(shrineCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(shrineCss).toContain(':root[data-touch="on"] button.encore-shelf-pip');
      expect(shrineCss).toContain(':root[data-reduced-motion="on"] button.encore-shelf-pip');
      expect(shrineCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(shrineCss).toContain("@media (forced-colors: active)");
      expect(shrineCss).toContain("-webkit-touch-callout: none");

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

      const captureIdx = detailSrc.indexOf("const activePipId =");
      const clearIdx = detailSrc.indexOf("shelfPips.replaceChildren();");
      const refocusIdx = detailSrc.indexOf("refocusPip?.focus({ preventScroll: true });");
      expect(captureIdx).toBeGreaterThan(-1);
      expect(clearIdx).toBeGreaterThan(captureIdx);
      expect(refocusIdx).toBeGreaterThan(clearIdx);
      expect(detailSrc).toContain('document.activeElement.getAttribute("data-shelf-boss")');
      expect(detailSrc).toContain("if (activePipId !== null && boss.critterId === activePipId)");
      expect(shrineSrc).toContain(
        'if (!event.shiftKey && (code === "BracketLeft" || code === "BracketRight"))',
      );
      expect(shrineSrc).toContain(
        "if (!event.shiftKey && stepEncoreShelfPipFocus(shelfPips, document.activeElement, code))",
      );

      // Milestone 572: pure zero-cycle bestiary-catalog headroom split in core-engine
      expect(bestiaryMod.CHECK_STYLE_LABELS).toBe(bestiaryCatalogMod.CHECK_STYLE_LABELS);
      expect(bestiaryMod.CRITTER_REGION_HINTS).toBe(bestiaryCatalogMod.CRITTER_REGION_HINTS);
      expect(bestiaryMod.BOSS_PHASE2_TIPS).toBe(bestiaryCatalogMod.BOSS_PHASE2_TIPS);
      expect(bestiaryMod.baseCritterDodgePct).toBe(bestiaryCatalogMod.baseCritterDodgePct);
      expect(bestiaryMod.checkStyleInfo).toBe(bestiaryCatalogMod.checkStyleInfo);
      expect(bestiaryMod.bestiaryRegionHint).toBe(bestiaryCatalogMod.bestiaryRegionHint);
      const bestiarySrc = readFileSync("src/core/bestiary.ts", "utf8");
      const bestiaryCatalogSrc = readFileSync("src/core/bestiary-catalog.ts", "utf8");
      expect(bestiarySrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(bestiaryCatalogSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(bestiaryCatalogSrc).not.toMatch(/from\s+["']\.\/bestiary["']/);
      const matchedBestiaryCatalog = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/core/bestiary-catalog.ts"));
      expect(matchedBestiaryCatalog?.name).toBe("core-engine");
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

      const bannerTs = readFileSync("src/ui/battle-phase2-banner.ts", "utf8");
      const bannerCss = readFileSync("src/ui/battle-phase2-banner.css", "utf8");
      const cutinTs = readFileSync("src/ui/battle-cutin-ribbon.ts", "utf8");

      expect(bannerTs.trimEnd().split("\n").length).toBeLessThan(105);
      expect(bannerCss.trimEnd().split("\n").length).toBeLessThan(95);
      expect(cutinTs.trimEnd().split("\n").length).toBeLessThan(75);

      expect(bannerTs).toContain("let lastKey = \"\";");
      expect(bannerTs).toContain("if (key === lastKey) return;");
      expect(bannerTs).toContain('element("div", "battle-phase2-rhythm")');
      expect(bannerTs).toContain("copy.append(crest, line, rhythm);");
      expect(bannerTs).toContain("formatPhase2RhythmBadge(view.rhythmLabel)");
      expect(bannerTs).toContain('banner.removeAttribute("aria-label")');
      expect(bannerTs).toContain('setAttribute(banner, "aria-label"');
      expect(bannerTs).toContain("encoreBossPortraitCast(view.bossId, false)");

      expect(bannerCss).toContain(".battle-phase2-rhythm[hidden]");
      expect(bannerCss).toContain(".battle-phase2-rhythm {");
      expect(bannerCss).toContain("@media (max-height: 500px)");
      expect(bannerCss).toContain("@media (forced-colors: active)");
      expect(bannerCss).toContain(".battle-phase2-banner:focus-visible");
      expect(bannerCss).toContain("#6b9e56");
      expect(bannerCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(bannerCss).toContain(':root[data-reduced-motion="on"]');
      expect(bannerCss).toContain("-webkit-touch-callout: none");
      expect(bannerCss).not.toMatch(/\bscale\s*\(/i);

      expect(cutinTs).toContain('root.removeAttribute("aria-label")');
      expect(cutinTs).toContain(
        'setAttribute(root, "aria-label", `${cutin.eyebrow} ${cutin.title}: ${cutin.subtitle}`);',
      );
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

    const loadoutTs = readFileSync("src/shell/battle-loadout.ts", "utf8");
    const vmTs = readFileSync("src/shell/battle-view-model.ts", "utf8");
    const peekTs = readFileSync("src/ui/battle-peek.ts", "utf8");
    const peekCardTs = readFileSync("src/ui/battle-peek-card.ts", "utf8");
    const weatherCss = readFileSync("src/ui/battle-weather-pill.css", "utf8");

    expect(loadoutTs.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
    expect(vmTs.trimEnd().split("\n").length).toBeLessThan(270);
    expect(peekTs.trimEnd().split("\n").length).toBeLessThanOrEqual(290);
    expect(peekCardTs.trimEnd().split("\n").length).toBeLessThan(220);
    expect(weatherCss.trimEnd().split("\n").length).toBeLessThan(105);

    expect(peekCardTs).toContain(
      'const skyRow = makePeekRow("battle-peek-row is-sky", "SKY", "battle-peek-sky-text");',
    );
    expect(peekCardTs).toContain("peekOdds.row, skyRow.row,");
    expect(weatherCss).toContain(".battle-peek-row.is-sky[hidden]");
    expect(weatherCss).toContain(
      ':root[data-shown][data-shown~="battle-peek-card"] .battle-weather-pill',
    );
    expect(weatherCss).toContain(".battle-peek-row.is-sky .battle-peek-label { color: #2c6b8e; }");
    expect(weatherCss).toContain(".battle-peek-sky-text");
    expect(weatherCss).toContain("@media (forced-colors: active)");
    expect(weatherCss).toContain(":focus-visible");
    expect(weatherCss).toContain("#6b9e56");
    expect(weatherCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(weatherCss).toContain(':root[data-reduced-motion="on"]');
    expect(weatherCss).toContain("-webkit-touch-callout: none");
    expect(weatherCss).not.toMatch(/\bscale\s*\(/i);
  });

  it("re-exports encore-types helpers identically from zero-cycle encore-types.ts", () => {
    expect(encoreViewMod.ENCORE_MODIFIER_IDS).toBe(encoreTypesMod.ENCORE_MODIFIER_IDS);
    expect(encoreViewMod.isEncoreModifierId).toBe(encoreTypesMod.isEncoreModifierId);
    expect(encoreViewMod.normalizeEncoreModifiers).toBe(encoreTypesMod.normalizeEncoreModifiers);
    expect(encoreViewMod.hasEncoreModifier).toBe(encoreTypesMod.hasEncoreModifier);
    expect(encoreViewMod.encoreBossById).toBe(encoreTypesMod.encoreBossById);

    const viewSrc = readFileSync("src/core/encore-view.ts", "utf8");
    const typesSrc = readFileSync("src/core/encore-types.ts", "utf8");
    expect(viewSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(typesSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(typesSrc).not.toMatch(/from\s+["']\.\/encore-view["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/encore-types.ts"));
    expect(matched?.name).toBe("core-engine");

    // Milestone 585: pure zero-cycle encore-outcomes.ts headroom split in core-engine.
    expect(encoreMod.computeEncoreCoins).toBe(encoreOutcomesMod.computeEncoreCoins);
    expect(encoreMod.encoreFeelingBonus).toBe(encoreOutcomesMod.encoreFeelingBonus);
    expect(encoreMod.encoreWindUpSpec).toBe(encoreOutcomesMod.encoreWindUpSpec);
    expect(encoreMod.recordEncoreVictory).toBe(encoreOutcomesMod.recordEncoreVictory);
    expect(encoreMod.formatEncoreRewardLine).toBe(encoreOutcomesMod.formatEncoreRewardLine);
    expect(encoreMod.withEncoreTalkInk).toBe(encoreOutcomesMod.withEncoreTalkInk);
    expect(encoreMod.encoreSoothedBattle).toBe(encoreOutcomesMod.encoreSoothedBattle);
    expect(encoreMod.encoreVictoryState).toBe(encoreOutcomesMod.encoreVictoryState);
    expect(encoreMod.encoreExitState).toBe(encoreOutcomesMod.encoreExitState);
    const encoreSrc = readFileSync("src/core/encore.ts", "utf8");
    const encoreOutcomesSrc = readFileSync("src/core/encore-outcomes.ts", "utf8");
    expect(encoreSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(encoreOutcomesSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(encoreOutcomesSrc).not.toMatch(/from\s+["']\.\/encore["']/);
    expect(encoreSrc).toContain('from "./encore-outcomes"');
    const matchedOutcomes = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/encore-outcomes.ts"));
    expect(matchedOutcomes?.name).toBe("core-engine");
  });

  it(
    "formats Skill Tray MP pill, projects active MP, and keeps battle-command-icons zero-cycle",
    () => {
    expect(battleSkillsMod.formatSkillTrayMpPill(6, 8)).toBe("✦ 6/8 MP");
    expect(battleSkillsMod.formatSkillTrayMpPill(0, 8)).toBe("✦ 0/8 MP");
    expect(battleSkillsMod.formatSkillTrayMpPill(-3, 8)).toBe("✦ 0/8 MP");
    expect(battleSkillsMod.formatSkillTrayMpPill(14, 8)).toBe("✦ 8/8 MP");
    expect(battleSkillsMod.formatSkillTrayMpPill(5.9, 8.7)).toBe("✦ 5/8 MP");
    expect(battleSkillsMod.formatSkillTrayMpPill(undefined, 8)).toBeNull();
    expect(battleSkillsMod.formatSkillTrayMpPill(4, undefined)).toBeNull();
    expect(battleSkillsMod.formatSkillTrayMpPill(4, 0)).toBeNull();
    expect(battleSkillsMod.formatSkillTrayMpPill(4, -2)).toBeNull();
    expect(battleSkillsMod.formatSkillTrayMpPill(Number.NaN, 8)).toBeNull();

    // Reference-identical re-exports from zero-cycle battle-command-icons.ts
    expect(battleSkillsMod.commandIcon).toBe(battleCommandIconsMod.commandIcon);
    expect(battleSkillsMod.commandIconMarkup).toBe(battleCommandIconsMod.commandIconMarkup);
    expect(battleSkillsMod.skillsCommandIconMarkup).toBe(
      battleCommandIconsMod.skillsCommandIconMarkup,
    );

    const frogBattle = baseBattle({ critterId: "fountain-frog" });
    const activeSue: BattleMemberVitalsView = {
      id: "sue", name: "Sue", level: 4, life: 5, lifeMax: 5,
      energy: 4, energyMax: 4, magic: 6, magicMax: 8, active: true, resting: false,
    };
    const menuView = buildCommandMenuView(
      { battle: frogBattle },
      baseBattleView(frogBattle, {
        activeActor: { id: "sue", name: "Sue" },
        partyVitals: [activeSue],
        skillTray: { items: [], selected: 0 },
      }),
      () => null,
    );
    expect(menuView.skillTray?.actorMp).toBe(6);
    expect(menuView.skillTray?.actorMpMax).toBe(8);

    // Zero-cycle, line-cap, chunk routing & ARIA/CSS parity guards
    const iconsSrc = readFileSync("src/ui/battle-command-icons.ts", "utf8");
    const skillsSrc = readFileSync("src/ui/battle-skills.ts", "utf8");
    const cmdMenuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    const vmSrc = readFileSync("src/shell/battle-view-model.ts", "utf8");
    const viewModelsSrc = readFileSync("src/shell/view-models.ts", "utf8");
    const polishCss = readFileSync("src/ui/battle-skill-polish.css", "utf8");

    expect(iconsSrc).not.toMatch(/from\s+["']\.\/battle-skills["']/);
    expect(iconsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(skillsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(220);
    expect(cmdMenuSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(vmSrc.trimEnd().split("\n").length).toBeLessThan(270);
    expect(viewModelsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);

    const iconsChunk = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-command-icons.ts"));
    expect(iconsChunk?.name).toBe("ui-overlays");

    expect(skillsSrc).toContain('element("span", "battle-skill-mp-pill")');
    expect(skillsSrc).toContain('setAttribute(mpPill, "role", "meter")');
    expect(skillsSrc).toContain('setAttribute(mpPill, "aria-valuemin", "0")');
    expect(skillsSrc).toContain(
      'setAttribute(mpPill, "aria-valuetext", `${safeMp}/${safeMax} MP`)',
    );
    expect(skillsSrc).toContain('mpPill.classList.toggle("is-low", safeMp === 0)');

    expect(polishCss).toContain(".battle-skill-mp-pill[hidden]");
    expect(polishCss).toContain(".battle-skill-mp-pill {");
    expect(polishCss).toContain(".battle-skill-mp-pill.is-low");
    expect(polishCss).toContain("@media (forced-colors: active)");
    expect(polishCss).toContain(":focus-visible");
    expect(polishCss).toContain("#6b9e56");
    expect(polishCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(polishCss).toContain(':root[data-reduced-motion="on"]');
    expect(polishCss).toContain("-webkit-touch-callout: none");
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

      // 4. Source, ARIA 1.2, forced-colors, zero-cycle & <=285-line gates
      const treatTs = readFileSync("src/ui/battle-treat-polish.ts", "utf8");
      const treatCss = readFileSync("src/ui/battle-treat-polish.css", "utf8");
      const allyTs = readFileSync("src/ui/battle-ally-polish.ts", "utf8");
      const allyCss = readFileSync("src/ui/battle-ally-polish.css", "utf8");
      const rowsTs = readFileSync("src/ui/battle-command-rows.ts", "utf8");
      const menuTs = readFileSync("src/ui/battle-command-menu.ts", "utf8");

      for (const [label, src, max] of [
        ["battle-treat-polish.ts", treatTs, 145],
        ["battle-ally-polish.ts", allyTs, 155],
        ["battle-command-rows.ts", rowsTs, 180],
        ["battle-command-menu.ts", menuTs, 205],
      ] as const) {
        const lines = src.trimEnd().split("\n").length;
        expect(lines, label).toBeLessThan(max);
        expect(lines, `${label} global cap`).toBeLessThanOrEqual(285);
      }
      expect(allyTs).not.toMatch(/from\s+["']\.\/battle-command-rows["']/);
      expect(treatTs).toContain('element("span", "battle-treat-stock-pill")');
      expect(treatTs).toContain('setAttribute(stockPill, "role", "status")');
      expect(treatTs).toContain('stockPill.classList.toggle("has-revive", stock.hasRevive)');
      expect(allyTs).toContain('element("span", "battle-ally-triage-pill")');
      expect(allyTs).toContain('setAttribute(triagePill, "role", "status")');
      expect(rowsTs).toContain('element("span", "battle-ally-hp-bar")');
      expect(rowsTs).toContain('setAttribute(hpBar, "role", "progressbar")');
      expect(rowsTs).toContain('setAttribute(hpBar, "aria-valuemin", "0")');
      expect(rowsTs).toContain(
        'setAttribute(entry.hpBar, "aria-valuetext", `${hp.life}/${hp.max} HP`)',
      );
      expect(rowsTs).toContain(
        'setAttribute(entry.hpBar, "aria-label", `${item.label} HP: ${hp.life} of ${hp.max}`)',
      );
      expect(menuTs).toContain(
        "treatPolish.sync(view.activeActor, trayView.items[trayView.selected], trayView.items)",
      );
      expect(menuTs).toContain(
        "allyPolish.sync(view.activeActor, allyView.find((item) => item.selected), allyView)",
      );

      for (const css of [treatCss, allyCss]) {
        expect(css).toContain("@media (forced-colors: active)");
        expect(css).toContain(":focus-visible");
        expect(css).toContain("#6b9e56");
        expect(css).toContain("@media (prefers-reduced-motion: reduce)");
        expect(css).toContain(':root[data-reduced-motion="on"]');
        expect(css).toContain("-webkit-touch-callout: none");
        expect(css).not.toMatch(/\bscale\s*\(/i);
      }
      expect(treatCss).toContain(".battle-treat-stock-pill");
      expect(treatCss).toContain(".battle-treat-stock-pill.has-revive");
      expect(allyCss).toContain(".battle-ally-triage-pill");
      expect(allyCss).toContain(".battle-ally-hp-bar");
      expect(allyCss).toContain(".battle-ally-hp-fill");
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

    // 3. Per-side isolation, rising-lane cross-tick guard, chunk routing & <=160<=285 line gate
    const popupsSrc = readFileSync("src/ui/battle-popups.ts", "utf8");
    const lines = popupsSrc.trimEnd().split("\n").length;
    expect(lines).toBeLessThanOrEqual(160);
    expect(lines).toBeLessThanOrEqual(285);
    expect(popupsSrc).toContain("if (active.side !== spec.side) continue;");
    expect(popupsSrc).toContain("active.burstId !== burstId");
    expect(popupsSrc).toContain("node.dataset.popupLane = String(lane);");
    expect(popupsSrc).toContain('setStyle(node, "--popup-dx", `${dx}px`);');
    expect(popupsSrc).toContain('setStyle(node, "--popup-dy", `${dy}px`);');
    const matchedPopups = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-popups.ts"));
    expect(matchedPopups?.name).toBe("ui-overlays");

    // Milestone 598 + 630: Battle Reward Sticker ARIA, keyboard focus & OS-modifier/repeat-safe
    // Enter/Space confirm parity with Dream Encore Victory Card + Multi-Foe Fizz Meter ARIA.
    const rewardSrc = readFileSync("src/ui/battle-status-reward.ts", "utf8");
    const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
    expect(rewardSrc.trimEnd().split("\n").length).toBeLessThan(152);
    expect(rewardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(foesSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(foesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(rewardSrc).toContain("card.tabIndex = 0;");
    expect(rewardSrc).toContain('card.addEventListener("keydown", (event) => {');
    expect(rewardSrc).toContain(
      "if (card.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;",
    );
    expect(rewardSrc).toContain('if (event.key === "Enter" || event.key === " ") {');
    expect(rewardSrc).toContain(
      "event.preventDefault(); event.stopPropagation(); confirmHandler();",
    );
    expect(rewardSrc).toContain('setAttribute(card, "aria-label", label);');
    expect(rewardSrc).toContain(
      'setAttribute(card, "title", `${label} — Click or press Enter to continue`);',
    );
    expect(rewardSrc).toContain(
      'if (card.hasAttribute("aria-label")) card.removeAttribute("aria-label");',
    );
    expect(rewardSrc).toContain('if (card.hasAttribute("title")) card.removeAttribute("title");');
    expect(foesSrc).toContain('track.setAttribute("aria-valuetext", "100% fizz");');
    expect(foesSrc).toContain('setAttribute(plate.track, "aria-valuetext", `${fizzPct}% fizz`);');
    // Milestone 638 / Track E19IG: Zero-churn multi-foe battle fizz setStyle + defeat-flow-logic.
    expect(foesSrc).toContain('import { element, setAttribute, setStyle, setText } from "./dom";');
    expect(foesSrc).toContain('setStyle(plate.fill, "width", `${remaining * 100}%`);');
    expect(foesSrc).not.toContain(".style.");

    expect(defeatFlowMod.defeatFlow).toBe(defeatFlowLogicMod.defeatFlow);
    expect(defeatFlowMod.defeatInputFromFrames).toBe(defeatFlowLogicMod.defeatInputFromFrames);
    expect(defeatFlowMod.defeatEffectForTransition).toBe(
      defeatFlowLogicMod.defeatEffectForTransition,
    );
    expect(defeatFlowMod.battleDefeatCoachTip).toBe(defeatFlowLogicMod.battleDefeatCoachTip);
    expect(defeatFlowMod.defeatResumeDetail).toBe(defeatFlowLogicMod.defeatResumeDetail);
    const defeatFlowSrc = readFileSync("src/shell/defeat-flow.ts", "utf8");
    const defeatLogicSrc = readFileSync("src/shell/defeat-flow-logic.ts", "utf8");
    expect(defeatFlowSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(defeatLogicSrc.trimEnd().split("\n").length).toBeLessThan(110);
    expect(defeatLogicSrc).not.toMatch(/from\s+["']\.\/defeat-flow["']/);
    expect(defeatLogicSrc).not.toMatch(/\b(?:window|document|HTMLElement|Element)\b/);
    expect(defeatFlowSrc).toContain('from "./defeat-flow-logic"');

    // Milestone 599 / Track E19HP: Pure zero-cycle, DOM-free battle-peek-format.ts split.
    expect(formatPeekStatusNoteReexport).toBe(formatPeekStatusNoteDirect);
    expect(formatPeekOddsNoteReexport).toBe(formatPeekOddsNoteDirect);
    expect(stepMultiFoeTargetIndexReexport).toBe(stepMultiFoeTargetIndexDirect);
    expect(checkMechanicLabelReexport).toBe(checkMechanicLabelDirect);
    const peekModSrc = readFileSync("src/ui/battle-peek.ts", "utf8");
    const peekFormatSrc = readFileSync("src/ui/battle-peek-format.ts", "utf8");
    expect(peekModSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(peekFormatSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(peekFormatSrc).not.toMatch(/from\s+["']\.\/battle-peek["']/);
    expect(peekFormatSrc).not.toMatch(/\b(?:window|document|HTMLElement|Element)\b/);
    expect(peekModSrc).toContain('from "./battle-peek-format"');
    const matchedPeekFormat = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/battle-peek-format.ts"));
    expect(matchedPeekFormat?.name).toBe("ui-overlays");
  });

  it("classifies 12-of-12 specialty treats & crafted snacks for theater VFX and fav popups (M604)",
    () => {
      const treatsRaw: unknown = JSON.parse(readFileSync("content/treats.json", "utf8"));
      const gardenRaw: unknown = JSON.parse(readFileSync("content/garden.json", "utf8"));
      const isTreatEntry = (
        value: unknown,
      ): value is { id: string; useLine: string; favouriteLine: string } =>
        typeof value === "object" &&
        value !== null &&
        "id" in value &&
        typeof value.id === "string" &&
        "useLine" in value &&
        typeof value.useLine === "string" &&
        "favouriteLine" in value &&
        typeof value.favouriteLine === "string";

      const storeTreats =
        typeof treatsRaw === "object" &&
        treatsRaw !== null &&
        "treats" in treatsRaw &&
        Array.isArray(treatsRaw.treats)
          ? treatsRaw.treats.filter(isTreatEntry)
          : [];
      const craftedSnacks =
        typeof gardenRaw === "object" &&
        gardenRaw !== null &&
        "snacks" in gardenRaw &&
        Array.isArray(gardenRaw.snacks)
          ? gardenRaw.snacks.filter(isTreatEntry)
          : [];

      expect(storeTreats).toHaveLength(8);
      expect(craftedSnacks).toHaveLength(4);
      const allTwelve = [...storeTreats, ...craftedSnacks];
      expect(allTwelve).toHaveLength(12);

      // 1 & 2. Permanent data-driven 12-of-12 gate over content/treats.json + content/garden.json
      for (const item of allTwelve) {
        const useKind = classifySnackTheater(
          baseBattle({ phase: "result", command: null, lastGrade: null, message: item.useLine }),
        );
        expect(
          useKind === "treat" || useKind === "favourite",
          `${item.id} useLine should classify as treat/favourite, got ${useKind}`,
        ).toBe(true);

        const favKind = classifySnackTheater(
          baseBattle({
            phase: "result",
            command: null,
            lastGrade: null,
            message: item.favouriteLine,
          }),
        );
        expect(favKind, `${item.id} favouriteLine theater`).toBe("favourite");

        const prevSnap: BattlePopupSnapshot = {
          battleKey: "fountain-frog",
          calm: 88,
          energy: 5,
          poppedCount: 0,
          message: "What should Fae do?",
          tick: 100,
          phase: "command",
        };
        const nextSnap: BattlePopupSnapshot = {
          ...prevSnap,
          calm: 100,
          message: item.favouriteLine,
          tick: 101,
          phase: "result",
        };
        expect(classifyBattlePopup(prevSnap, nextSnap), `${item.id} fav popup (<45 calm)`).toEqual([
          { kind: "fav", text: "+12 ♥", side: "critter" },
        ]);
      }

      // Plain snacks & non-snack commands remain strictly isolated
      expect(
        classifySnackTheater(
          baseBattle({
            phase: "result",
            command: "snack",
            lastGrade: null,
            message: "Fae shares a snack. Energy up!",
          }),
        ),
      ).toBe("snack");
      expect(
        classifySnackTheater(
          baseBattle({
            phase: "result",
            command: "recover",
            lastGrade: null,
            message: "Fae shares Golden Dino Nuggets!",
          }),
        ),
      ).toBe("none");
      expect(
        classifySnackTheater(
          baseBattle({
            phase: "result",
            command: "skill:clover-shield",
            lastGrade: null,
            message: "Their favourite!",
          }),
        ),
      ).toBe("none");
      expect(
        classifySnackTheater(
          baseBattle({
            phase: "command",
            command: "snack",
            lastGrade: null,
            message: "Golden Dino Nuggets! A legendary clubhouse feast!",
          }),
        ),
      ).toBe("none");

      // 3. applySnackTheater("favourite", ...) emits >= 6 rainbow heart/sparkle particles
      // with strict rotation: 0 static Reduced-Motion parity
      const zeroPose = { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 };
      const liveVfx: BattleVfxParticle[] = [];
      applySnackTheater("favourite", 8, false, zeroPose, zeroPose, liveVfx);
      expect(liveVfx.length).toBeGreaterThanOrEqual(14);
      expect(
        liveVfx.filter((p) => p.texture === "heart" || p.texture === "sparkle").length,
      ).toBeGreaterThanOrEqual(12);

      const rmA: BattleVfxParticle[] = [];
      const rmB: BattleVfxParticle[] = [];
      applySnackTheater("favourite", 4, true, zeroPose, zeroPose, rmA);
      applySnackTheater("favourite", 20, true, zeroPose, zeroPose, rmB);
      expect(
        rmA.filter((p) => p.texture === "heart" || p.texture === "sparkle").length,
      ).toBeGreaterThanOrEqual(6);
      expect(rmA.every((p) => p.rotation === 0)).toBe(true);
      expect(rmA).toEqual(rmB);

      // 4. All modified battle theater / popup files stay strictly <= 275 lines
      const snackTheaterSrc = readFileSync("src/render/battle-theater-snack.ts", "utf8");
      const popupsClassifyM604 = readFileSync("src/ui/battle-popups-classify.ts", "utf8");
      expect(snackTheaterSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
      expect(popupsClassifyM604.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    });

  it("enforces 100% WCAG 2.3.3 Reduced-Motion rotation: 0 & zero-shake across battle stage (M606)",
    () => {
      const ringCheck = createCheck(
        { kind: "ring", ticks: 60, targetTick: 40, greatWindow: 6, goodWindow: 12 },
        "critter",
      );
      const chargeCheck = {
        ...createCheck(
          {
            kind: "charge",
            waitTicks: 8,
            maxTicks: 60,
            targetTick: 36,
            greatWindow: 6,
            goodWindow: 12,
          },
          "critter",
        ),
        held: 30,
      };
      const chainCheck = createCheck(
        { kind: "chain", travelTicks: 24, hitWindow: 8, arrivals: [12, 30, 48], look: "star" },
        "critter",
      );

      const scenarios: readonly { label: string; battle: Battle; expectVfx?: boolean }[] = [
        {
          label: "soothe great hit-stop tick 1",
          battle: baseBattle({
            phase: "result",
            command: "soothe",
            lastGrade: "great",
            answered: true,
            phaseTicks: 1,
          }),
          expectVfx: true,
        },
        {
          label: "soothe great result tick 10",
          battle: baseBattle({
            phase: "result",
            command: "soothe",
            lastGrade: "great",
            answered: true,
            phaseTicks: 10,
          }),
          expectVfx: true,
        },
        {
          label: "soothe good result",
          battle: baseBattle({
            phase: "result",
            command: "soothe",
            lastGrade: "good",
            answered: true,
            phaseTicks: 8,
          }),
          expectVfx: true,
        },
        {
          label: "soothe miss result",
          battle: baseBattle({
            phase: "result",
            command: "soothe",
            lastGrade: "miss",
            phaseTicks: 6,
          }),
          expectVfx: true,
        },
        {
          label: "play check",
          battle: baseBattle({
            phase: "check",
            command: "play",
            check: ringCheck,
            phaseTicks: 8,
          }),
        },
        {
          label: "play result",
          battle: baseBattle({
            phase: "result",
            command: "play",
            lastGrade: "great",
            phaseTicks: 7,
          }),
          expectVfx: true,
        },
        {
          label: "cast check",
          battle: baseBattle({
            phase: "check",
            command: "cast",
            check: chargeCheck,
            phaseTicks: 10,
          }),
        },
        {
          label: "cast result",
          battle: baseBattle({
            phase: "result",
            command: "cast",
            lastGrade: "great",
            phaseTicks: 8,
          }),
          expectVfx: true,
        },
        {
          label: "juggle check",
          battle: baseBattle({
            phase: "check",
            command: "juggle",
            check: chainCheck,
            phaseTicks: 12,
          }),
        },
        {
          label: "juggle result",
          battle: baseBattle({
            phase: "result",
            command: "juggle",
            lastGrade: "good",
            phaseTicks: 8,
          }),
          expectVfx: true,
        },
        {
          label: "plain snack",
          battle: baseBattle({
            phase: "result",
            command: "snack",
            phaseTicks: 8,
            message: "Fae shares a snack. Energy up!",
          }),
          expectVfx: true,
        },
        {
          label: "specialty treat",
          battle: baseBattle({
            phase: "result",
            command: "snack",
            phaseTicks: 8,
            message: "Fae shares a chilly Berry Swirl Cone.",
          }),
          expectVfx: true,
        },
        {
          label: "favourite treat",
          battle: baseBattle({
            phase: "result",
            command: "snack",
            phaseTicks: 8,
            message: "Crunchy Fish Crackers! Their favourite!",
          }),
          expectVfx: true,
        },
        {
          label: "recover",
          battle: baseBattle({
            phase: "result",
            command: "recover",
            phaseTicks: 8,
          }),
          expectVfx: true,
        },
        {
          label: "soothed",
          battle: baseBattle({ phase: "soothed", phaseTicks: 8 }),
          expectVfx: true,
        },
        {
          label: "together check",
          battle: baseBattle({ phase: "check", command: "together", phaseTicks: 10 }),
          expectVfx: true,
        },
        {
          label: "together result",
          battle: baseBattle({
            phase: "result",
            command: "together",
            lastGrade: "great",
            phaseTicks: 6,
          }),
          expectVfx: true,
        },
        {
          label: "combo:cloverhollow-harmony check",
          battle: baseBattle({
            phase: "check",
            command: "combo:cloverhollow-harmony",
            phaseTicks: 10,
          }),
          expectVfx: true,
        },
        {
          label: "combo:cloverhollow-harmony result",
          battle: baseBattle({
            phase: "result",
            command: "combo:cloverhollow-harmony",
            lastGrade: "great",
            phaseTicks: 6,
          }),
          expectVfx: true,
        },
        {
          label: "burstResult great dodge",
          battle: baseBattle({ phase: "burstResult", lastGrade: "great", phaseTicks: 6 }),
          expectVfx: true,
        },
        {
          label: "burstResult miss recoil",
          battle: baseBattle({ phase: "burstResult", lastGrade: "miss", phaseTicks: 5 }),
          expectVfx: true,
        },
      ];

      for (const { label, battle, expectVfx } of scenarios) {
        const choreo = computeBattleChoreography(battle, null, 24, partyIds, partyCommands, true);
        if (expectVfx === true) {
          expect(choreo.vfx.length, `${label} emits VFX`).toBeGreaterThan(0);
        }
        expect(choreo.fae.rotation, `${label} fae.rotation`).toBe(0);
        expect(choreo.critter.rotation, `${label} critter.rotation`).toBe(0);
        for (const [id, pose] of Object.entries(choreo.party)) {
          expect(pose.rotation, `${label} party.${id}.rotation`).toBe(0);
        }
        expect(choreo.stageShake, `${label} stageShake`).toEqual({ x: 0, y: 0 });
        for (const [idx, particle] of choreo.vfx.entries()) {
          expect(particle.rotation, `${label} vfx[${idx}] (${particle.texture})`).toBe(0);
        }
      }

      // Non-reduced-motion preserves lively rotations & wobble intact
      const liveHitStop = computeBattleChoreography(
        baseBattle({ phase: "result", command: "soothe", lastGrade: "great", phaseTicks: 2 }),
        null, 24, partyIds, partyCommands, false,
      );
      expect(liveHitStop.vfx.some((p) => p.rotation !== 0)).toBe(true);
      const liveMiss = computeBattleChoreography(
        baseBattle({ phase: "result", command: "soothe", lastGrade: "miss", phaseTicks: 5 }),
        null, 24, partyIds, partyCommands, false,
      );
      expect(liveMiss.critter.rotation).not.toBe(0);
      const liveCast = computeBattleChoreography(
        baseBattle({ phase: "check", command: "cast", check: chargeCheck, phaseTicks: 10 }),
        null, 24, partyIds, partyCommands, false,
      );
      expect(liveCast.party.sue?.rotation).not.toBe(0);

      // radialBurst reducedMotion static parity vs normal motion
      const burstRmA: BattleVfxParticle[] = [];
      const burstRmB: BattleVfxParticle[] = [];
      radialBurst(burstRmA, "critter", 2, 5, 5, 84, 32, true);
      radialBurst(burstRmB, "critter", 20, 5, 5, 84, 32, true);
      expect(burstRmA).toHaveLength(10);
      expect(burstRmA.every((p) => p.rotation === 0)).toBe(true);
      expect(burstRmA).toEqual(burstRmB);

      const burstLive: BattleVfxParticle[] = [];
      radialBurst(burstLive, "critter", 8, 5, 5, 84, 32, false);
      expect(burstLive).toHaveLength(10);
      expect(burstLive.some((p) => p.rotation !== 0)).toBe(true);

      // evaluateFluteCameo reducedMotion static parity (tick 10 vs tick 45) vs normal motion
      const cameoBase = {
        ids: ["pond-pup", "acorn-squirrel", "ribbon-bunny"],
        showingFluteLine: true,
        cameoElapsed: 4,
        faeX: 320,
        faeY: 420,
        party: world.party,
      };
      const cameoRmA = evaluateFluteCameo({ ...cameoBase, tick: 10, reducedMotion: true });
      const cameoRmB = evaluateFluteCameo({ ...cameoBase, tick: 45, reducedMotion: true });
      expect(cameoRmA.actors.length).toBeGreaterThan(0);
      expect(cameoRmA.sparkles.length).toBeGreaterThan(0);
      expect(cameoRmA.actors.every((a) => a.hopY === 0 && a.rotation === 0)).toBe(true);
      expect(cameoRmA.sparkles.every((s) => s.rotation === 0)).toBe(true);
      expect(cameoRmA).toEqual(cameoRmB);

      const cameoLive = evaluateFluteCameo({ ...cameoBase, tick: 10, reducedMotion: false });
      expect(cameoLive.actors.some((a) => a.hopY !== 0 && a.rotation !== 0)).toBe(true);
      expect(cameoLive.sparkles.some((s) => s.rotation !== 0)).toBe(true);

      // All modified battle render modules stay strictly <= 275 lines
      for (const file of [
        "src/render/battle-theater-snack.ts",
        "src/render/battle-theater.ts",
        "src/render/battle-choreography.ts",
        "src/render/battle-choreography-actors.ts",
        "src/render/battle-check-choreography-skills.ts",
        "src/render/battle-stage.ts",
        "src/render/battle-stage-render.ts",
        "src/render/battle-view.ts",
      ]) {
        const lines = readFileSync(file, "utf8").trimEnd().split("\n").length;
        expect(lines, `${file} <= 275 lines`).toBeLessThanOrEqual(275);
      }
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

    const stripTs = readFileSync("src/ui/battle-loadout-strip.ts", "utf8");
    const stripCss = readFileSync("src/ui/battle-loadout-strip.css", "utf8");
    const weatherPillTs = readFileSync("src/ui/battle-weather-pill.ts", "utf8");

    expect(stripTs.trimEnd().split("\n").length).toBeLessThan(105);
    expect(stripTs.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(stripTs).toContain("battle-pin-more");
    expect(stripTs).toContain('"data-pin-overflow"');
    expect(stripTs).toContain('extra.map((pin) => pin.id).join(",")');
    expect(stripTs).toContain("formatOverflowPinsTooltip(extra)");

    expect(stripCss).toContain(".battle-pin-pill.battle-pin-more");
    expect(stripCss).toContain("@media (forced-colors: active)");
    expect(stripCss).toContain("#6b9e56");
    expect(stripCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(stripCss).toContain("prefers-reduced-motion: reduce");
    expect(stripCss).toContain('data-reduced-motion="on"');
    expect(stripCss).toContain("-webkit-touch-callout: none");

    expect(weatherPillTs.trimEnd().split("\n").length).toBeLessThan(62);
    expect(weatherPillTs.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(weatherPillTs).toContain(
      "const summary = `${weather.label}: ${weather.summary} Calm resonance`;",
    );
    expect(weatherPillTs).toContain('setAttribute(root, "aria-label", summary);');
    expect(weatherPillTs).toContain('setAttribute(root, "title", summary);');
    expect(weatherPillTs).toContain('root.removeAttribute(\"title\");');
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

      // 5. Line-count & forced-colors CSS invariants
      const vmLines = readFileSync("src/shell/battle-view-model.ts", "utf8").trimEnd().split("\n");
      const cutinLines = readFileSync("src/shell/battle-cutin.ts", "utf8").trimEnd().split("\n");
      expect(vmLines.length).toBeLessThan(270);
      expect(cutinLines.length).toBeLessThan(175);
      expect(cutinLines.length).toBeLessThanOrEqual(265);
      const cutinCss = readFileSync("src/ui/battle-cutin-ribbon.css", "utf8");
      expect(cutinCss).toContain("@media (forced-colors: active)");
      expect(cutinCss).toContain("forced-color-adjust: auto");
      expect(cutinCss).toContain("Canvas");
      expect(cutinCss).toContain("CanvasText");
      expect(cutinCss).toContain("Highlight");
    });

  it("re-exports dialogue view-model helpers identically from zero-cycle dialogue-view-model.ts",
    () => {
      expect(battleViewModelMod.extractInkCurrentTags).toBe(
        dialogueViewModelMod.extractInkCurrentTags,
      );
      expect(battleViewModelMod.extractInkExpression).toBe(
        dialogueViewModelMod.extractInkExpression,
      );
      expect(battleViewModelMod.levelUpNoticeMember).toBe(
        dialogueViewModelMod.levelUpNoticeMember,
      );
      expect(battleViewModelMod.resolveDialogueSpeakerSide).toBe(
        dialogueViewModelMod.resolveDialogueSpeakerSide,
      );
      expect(battleViewModelMod.localizeBattleActorPrompt).toBe(
        dialogueViewModelMod.localizeBattleActorPrompt,
      );
      expect(battleViewModelMod.buildDialogueView).toBe(dialogueViewModelMod.buildDialogueView);
      const battleVmSrc = readFileSync("src/shell/battle-view-model.ts", "utf8");
      const dialogueVmSrc = readFileSync("src/shell/dialogue-view-model.ts", "utf8");
      expect(battleVmSrc.trimEnd().split("\n").length).toBeLessThan(130);
      expect(dialogueVmSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(dialogueVmSrc).not.toMatch(/from\s+["']\.\/battle-view-model["']/);
      expect(dialogueVmSrc).not.toMatch(/\b(?:document|window)\b|from\s+["'][^"']*\/dom["']/);
      expect(battleVmSrc).toContain('from "./dialogue-view-model"');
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

      // 4. Line cap invariant (<= 180 <= 265)
      const cutinSrc = readFileSync("src/shell/battle-cutin.ts", "utf8");
      const cutinLines = cutinSrc.trimEnd().split("\n").length;
      expect(cutinLines).toBeLessThanOrEqual(180);
      expect(cutinLines).toBeLessThanOrEqual(265);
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

      // 5. Dream Encore Battle HUD Pill ARIA 1.2 progressbar, hover tooltips & hide cleanup
      const encorePillSrc = readFileSync("src/ui/battle-encore-pill.ts", "utf8");
      expect(encorePillSrc.trimEnd().split("\n").length).toBeLessThan(95);
      expect(encorePillSrc).toContain('setAttribute(rank, "role", "progressbar")');
      expect(encorePillSrc).toContain('setAttribute(rank, "aria-valuemin", "0")');
      expect(encorePillSrc).toContain('setAttribute(rank, "aria-valuemax", "3")');
      expect(encorePillSrc).toContain('setAttribute(rank, "aria-valuenow", "0")');
      expect(encorePillSrc).toContain(
        'setAttribute(rank, "aria-label", "Dream Encore challenge rank")',
      );
      expect(encorePillSrc).toContain('setAttribute(rank, "aria-valuenow", starAttr)');
      expect(encorePillSrc).toContain(
        'setAttribute(rank, "aria-valuetext", `${view.stars}/3 stars`)',
      );
      expect(encorePillSrc).toContain(
        'setAttribute(rank, "aria-label", ' +
          '`Dream Encore challenge rank: ${view.stars} of 3 stars`)',
      );
      expect(encorePillSrc).toContain('setAttribute(root, "title", view.ariaLabel)');
      expect(encorePillSrc).toContain('root.removeAttribute("title")');
      expect(encorePillSrc).toContain(
        'setAttribute(coins, "title", `+${view.bonusCoins} bonus coins on victory`)',
      );
      expect(encorePillSrc).toContain('coins.removeAttribute("title")');
      expect(encorePillSrc).toContain(
        'setAttribute(trophy, "title", ' +
          '"Win this Dream Encore rematch to earn the Clubhouse Trophy!")',
      );

      // 6. All 5 battle files strictly <= 265 lines and cleanly wired
      for (const file of [
        "src/ui/battle-encore-pill.ts",
        "src/ui/battle-command-icons.ts",
        "src/ui/battle-command-menu.ts",
        "src/ui/battle-command-rows.ts",
        "src/ui/battle-skills.ts",
      ]) {
        const lines = readFileSync(file, "utf8").trimEnd().split("\n").length;
        expect(lines, `${file} <= 265`).toBeLessThanOrEqual(265);
      }
      expect(readFileSync("src/ui/battle-command-icons.ts", "utf8").trimEnd().split("\n").length)
        .toBeLessThan(256);
    });

  it("detects all 4 Battle Drama audio fanfares with strict priority & null guards (M624)",
    () => {
      const vitals = (faeLife: number, sueLife: number): NonNullable<Battle["partyVitals"]> => ({
        fae: { life: faeLife, energy: 4, magic: 4 },
        sue: { life: sueLife, energy: 4, magic: 4 },
      });

      // 1. Strictly null on battle open, close, critter swap, or idle ticks
      const baseChef = baseBattle({
        critterId: "taco-chef",
        calm: 70,
        partyVitals: vitals(5, 0),
        statuses: { bubbled: 2 },
      });
      const phase2Chef = baseBattle({
        critterId: "taco-chef",
        calm: 85,
        phase: "result",
        command: "skill:clover-shield",
        partyVitals: vitals(5, 4),
      });
      expect(battleDramaEffectForTick({ battle: null }, { battle: phase2Chef }, world)).toBeNull();
      expect(battleDramaEffectForTick({ battle: baseChef }, { battle: null }, world)).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ critterId: "pup", calm: 0 }) },
          { battle: phase2Chef },
          world,
        ),
      ).toBeNull();
      expect(battleDramaEffectForTick({ battle: baseChef }, { battle: baseChef }, world))
        .toBeNull();

      // 2. Boss Phase-2 Awakening (single-foe & multi-foe, once only — never re-fires steady)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ critterId: "taco-chef", calm: 75, phase: "command" }) },
          { battle: baseBattle({ critterId: "taco-chef", calm: 80, phase: "result" }) },
          world,
        ),
      ).toBe("boss-phase2");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ critterId: "taco-chef", calm: 80, phase: "result" }) },
          { battle: baseBattle({ critterId: "taco-chef", calm: 95, phase: "burst" }) },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ critterId: "taco-chef", calm: 75, phase: "command" }) },
          { battle: baseBattle({ critterId: "taco-chef", calm: 160, phase: "soothed" }) },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          {
            battle: baseBattle({
              critterId: "gull",
              foes: [
                {
                  critterId: "gull", calm: 50, calmMax: 120,
                  soothed: false, feelings: [], windUp: null,
                },
              ],
            }),
          },
          {
            battle: baseBattle({
              critterId: "gull",
              phase: "result",
              foes: [
                {
                  critterId: "gull", calm: 65, calmMax: 120,
                  soothed: false, feelings: [], windUp: null,
                },
              ],
            }),
          },
        ),
      ).toBe("boss-phase2");

      // 3. Clover Wake-Up Tea Revival (resting count drops; KO or steady standing stays null)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ partyVitals: vitals(5, 0) }) },
          { battle: baseBattle({ phase: "result", command: "snack", partyVitals: vitals(5, 4) }) },
          world,
        ),
      ).toBe("ally-revive");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ partyVitals: vitals(5, 2) }) },
          { battle: baseBattle({ phase: "result", command: "snack", partyVitals: vitals(5, 5) }) },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ partyVitals: vitals(5, 1) }) },
          { battle: baseBattle({ phase: "burstResult", partyVitals: vitals(5, 0) }) },
          world,
        ),
      ).toBeNull();

      // 4. Bubble Block Absorption (burstResult consumes bubbled > 0 -> 0; kept bubble stays null)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burst", statuses: { bubbled: 2 } }) },
          { battle: baseBattle({ phase: "burstResult" }) },
          world,
        ),
      ).toBe("bubble-block");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burst", statuses: { bubbled: 2 } }) },
          { battle: baseBattle({ phase: "burstResult", statuses: { bubbled: 2 } }) },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burstResult", statuses: { bubbled: 1 } }) },
          { battle: baseBattle({ phase: "burstResult" }) },
          world,
        ),
      ).toBeNull();

      // 5. Clover Shield Ward (command -> result with skill:clover-shield; steady result is null)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "command" }) },
          { battle: baseBattle({ phase: "result", command: "skill:clover-shield" }) },
          world,
        ),
      ).toBe("shield-up");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "result", command: "skill:clover-shield" }) },
          {
            battle: baseBattle({
              phase: "result", command: "skill:clover-shield", phaseTicks: 1,
            }),
          },
          world,
        ),
      ).toBeNull();

      // 6. Strict priority order: boss-phase2 > ally-revive > bubble-block > shield-up
      expect(battleDramaEffectForTick({ battle: baseChef }, { battle: phase2Chef }, world))
        .toBe("boss-phase2");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "command", partyVitals: vitals(5, 0) }) },
          {
            battle: baseBattle({
              phase: "result", command: "skill:clover-shield", partyVitals: vitals(5, 4),
            }),
          },
          world,
        ),
      ).toBe("ally-revive");
      expect(
        battleDramaEffectForTick(
          {
            battle: baseBattle({
              phase: "burst", partyVitals: vitals(5, 0), statuses: { bubbled: 2 },
            }),
          },
          { battle: baseBattle({ phase: "burstResult", partyVitals: vitals(5, 4) }) },
          world,
        ),
      ).toBe("ally-revive");

      // 7. Charm-Pin battle procs (counter-bell, encore-sparkle, treat-saver) & priority (M625)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burst" }) },
          {
            battle: baseBattle({
              phase: "burstResult",
              message: "Fae dodges! Counter Bell chimes for +8 Calm!",
            }),
          },
          world,
        ),
      ).toBe("counter-bell");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burstResult" }) },
          {
            battle: baseBattle({
              phase: "burstResult",
              phaseTicks: 1,
              message: "Counter Bell chimes for +8 Calm!",
            }),
          },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "check" }) },
          {
            battle: baseBattle({
              phase: "result",
              message: "Encore Ribbon chimes for +1 Sparkle!",
            }),
          },
          world,
        ),
      ).toBe("encore-sparkle");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "result" }) },
          {
            battle: baseBattle({
              phase: "result",
              phaseTicks: 1,
              message: "Encore Ribbon chimes for +1 Sparkle!",
            }),
          },
          world,
        ),
      ).toBeNull();
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "command" }) },
          {
            battle: baseBattle({
              phase: "result",
              command: "snack",
              message: "Fae shares a snack. (Treat Saver kept it!)",
            }),
          },
          world,
        ),
      ).toBe("treat-saver");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "result" }) },
          {
            battle: baseBattle({
              phase: "result",
              phaseTicks: 1,
              message: "Fae shares a snack. (Treat Saver kept it!)",
            }),
          },
          world,
        ),
      ).toBeNull();

      // Priority: bubble-block > counter-bell; shield-up > encore-sparkle > treat-saver
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "burst", statuses: { bubbled: 1 } }) },
          {
            battle: baseBattle({
              phase: "burstResult",
              message: "Counter Bell chimes for +8 Calm!",
            }),
          },
          world,
        ),
      ).toBe("bubble-block");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "command" }) },
          {
            battle: baseBattle({
              phase: "result",
              command: "skill:clover-shield",
              message: "Encore Ribbon! (Treat Saver kept it!)",
            }),
          },
          world,
        ),
      ).toBe("shield-up");
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "command" }) },
          {
            battle: baseBattle({
              phase: "result",
              message: "Encore Ribbon! (Treat Saver kept it!)",
            }),
          },
          world,
        ),
      ).toBe("encore-sparkle");

      // 8. Battle Drama haptic parity mapping (M625 + M627)
      expect(hapticForBattleDrama("encore-trophy")).toBe("celebrate");
      expect(hapticForBattleDrama("boss-phase2")).toBe("celebrate");
      expect(hapticForBattleDrama("ally-revive")).toBe("celebrate");
      expect(hapticForBattleDrama("encore-sparkle")).toBe("celebrate");
      expect(hapticForBattleDrama("counter-bell")).toBe("medium");
      expect(hapticForBattleDrama("bubble-block")).toBe("light");
      expect(hapticForBattleDrama("shield-up")).toBe("light");
      expect(hapticForBattleDrama("treat-saver")).toBe("light");
      expect(hapticForBattleDrama("arcade-best")).toBeNull();
      expect(hapticForBattleDrama("gem-found")).toBeNull();
      expect(hapticForBattleDrama("pet-cat")).toBeNull();
      expect(hapticForBattleDrama(null)).toBeNull();

      // 9. Dream Encore Trophy audio trigger (top priority, reward -> battle:null & steady null)
      // and Dream Encore Victory Card ARIA 1.2 progressbar, tooltip, continue prompt & kbd (M627)
      expect(
        battleDramaEffectForTick(
          { battle: baseBattle({ phase: "reward" }), encore: { bosses: {}, trophies: [] } },
          { battle: null, encore: { bosses: {}, trophies: ["pip-star-token"] } },
          world,
        ),
      ).toBe("encore-trophy");
      expect(
        battleDramaEffectForTick(
          { battle: baseChef, encore: { bosses: {}, trophies: [] } },
          { battle: phase2Chef, encore: { bosses: {}, trophies: ["pip-star-token"] } },
          world,
        ),
      ).toBe("encore-trophy");
      expect(
        battleDramaEffectForTick(
          { battle: null, encore: { bosses: {}, trophies: ["pip-star-token"] } },
          { battle: null, encore: { bosses: {}, trophies: ["pip-star-token"] } },
          world,
        ),
      ).toBeNull();

      const encoreVictoryTs = readFileSync("src/ui/encore-victory.ts", "utf8");
      const encoreVictoryCss = readFileSync("src/ui/encore-victory.css", "utf8");
      expect(encoreVictoryTs.trimEnd().split("\n").length).toBeLessThan(180);
      expect(encoreVictoryTs.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
      expect(encoreVictoryTs).toContain("card.tabIndex = 0;");
      expect(encoreVictoryTs).toContain('setAttribute(starsEl, "role", "progressbar");');
      expect(encoreVictoryTs).toContain('setAttribute(starsEl, "aria-valuemin", "0");');
      expect(encoreVictoryTs).toContain('setAttribute(starsEl, "aria-valuemax", "3");');
      expect(encoreVictoryTs).toContain('setAttribute(starsEl, "aria-valuenow", "0");');
      expect(encoreVictoryTs).toContain(
        'setAttribute(starsEl, "aria-label", "Dream Encore stars earned");',
      );
      expect(encoreVictoryTs).toContain(
        'setAttribute(starsEl, "aria-valuenow", String(view.stars));',
      );
      expect(encoreVictoryTs).toContain(
        'setAttribute(starsEl, "aria-valuetext", `${view.stars}/3 stars`);',
      );
      expect(encoreVictoryTs).toContain(
        "`${encoreVictoryAriaLabel(view)} — Click or press Enter to continue`",
      );
      expect(encoreVictoryTs).toContain('card.removeAttribute("title");');
      expect(encoreVictoryTs).toContain('element("div", "encore-victory-continue", card)');
      expect(encoreVictoryTs).toContain(
        'setText(continueKbd, "Press Enter or Click to continue");',
      );
      expect(encoreVictoryTs).toContain('setText(continueTouch, "Tap to continue");');
      expect(encoreVictoryTs).toContain('card.addEventListener("keydown"');
      expect(encoreVictoryTs).toContain('event.key === "Enter" || event.key === " "');
      expect(encoreVictoryCss).toContain(".encore-victory-continue {");
      expect(encoreVictoryCss).toContain(':root[data-touch="on"] .encore-victory-continue-kbd');
      expect(encoreVictoryCss).toContain(':root[data-touch="on"] .encore-victory-continue-touch');
      expect(encoreVictoryCss).toContain("@media (max-height: 500px)");
      expect(encoreVictoryCss).toContain("@media (forced-colors: active)");
      expect(encoreVictoryCss).toContain("#6b9e56");
      expect(encoreVictoryCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(encoreVictoryCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(encoreVictoryCss).toContain(':root[data-reduced-motion="on"]');
      expect(encoreVictoryCss).toContain("-webkit-touch-callout: none");
      expect(encoreVictoryCss).not.toMatch(/\bscale\s*\(/i);

      // 10. Line-count & wiring gates: audio-sync.ts < 175 <= 265, tick-effects.ts <= 258 <= 265
      const audioSyncSrc = readFileSync("src/shell/audio-sync.ts", "utf8");
      const audioSyncLines = audioSyncSrc.trimEnd().split("\n").length;
      expect(audioSyncLines).toBeLessThan(175);
      expect(audioSyncLines).toBeLessThanOrEqual(265);
      expect(audioSyncSrc).toContain("hapticForBattleDrama(drama)");

      const tickEffectsSrc = readFileSync("src/shell/tick-effects.ts", "utf8");
      const tickEffectsLines = tickEffectsSrc.trimEnd().split("\n").length;
      expect(tickEffectsLines).toBeLessThanOrEqual(258);
      expect(tickEffectsLines).toBeLessThanOrEqual(265);
      expect(tickEffectsSrc).toContain('view.triggerHealBurst("arcade-best")');
      expect(tickEffectsSrc).toContain('playEffect("arcade-best")');
      expect(tickEffectsSrc).toContain("audioSync.celebrateHaptic()");

      // 11. Milestone 629: encore-trophy audio + haptic + Sanctuary overworld VFX trinity symmetry.
      expect(TOOL_BURST_TINTS["encore-trophy"]).toEqual([
        0xc8a4ff, 0xffe478, 0xf2b8e8, 0x9fd8ff, 0xfff5c4,
      ]);
      const sanctuaryBurst = computeOverworldHealBurst([{ x: 768, y: 440 }], 6, "encore-trophy");
      expect(sanctuaryBurst).toHaveLength(10);
      expect(sanctuaryBurst.filter((p) => p.sprite === "energyRing").map((r) => r.tint)).toEqual([
        0xc8a4ff, 0xffe478,
      ]);
      expect(tickEffectsSrc).toContain("pendingEncoreTrophy");
      expect(tickEffectsSrc).toContain('view.triggerHealBurst("encore-trophy")');

      // 12. Milestone 642: Battle Defeat dynamic save-detail Resume hover tooltip parity.
      const battleDefeatUiSrc = readFileSync("src/ui/battle-defeat.ts", "utf8");
      const battleDefeatUiLines = battleDefeatUiSrc.trimEnd().split("\n").length;
      expect(battleDefeatUiLines).toBeLessThan(136);
      expect(battleDefeatUiLines).toBeLessThanOrEqual(255);
      expect(battleDefeatUiSrc).toContain('"title",');
      expect(battleDefeatUiSrc).toContain("`Resume from last save: ${view.resumeDetail} (1)`");
      expect(battleDefeatUiSrc).toContain('"Resume from last save (1)"');

      // 13. Milestone 643: 100% (11-of-11) Battle Action-Checks aria-valuetext & tooltip closure.
      const modesSrc = readFileSync("src/ui/battle-checks-modes.ts", "utf8");
      const midSrc = readFileSync("src/ui/battle-checks-mid.ts", "utf8");
      const v2Src = readFileSync("src/ui/battle-checks-v2.ts", "utf8");
      const v2RenderSrc = readFileSync("src/ui/battle-checks-v2-render.ts", "utf8");
      expect(modesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(252);
      expect(midSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(200);
      expect(v2Src.trimEnd().split("\n").length).toBeLessThan(225);
      expect(v2RenderSrc.trimEnd().split("\n").length).toBeLessThan(180);
      for (const [label, src] of [
        ["battle-checks-modes.ts", modesSrc],
        ["battle-checks-mid.ts", midSrc],
        ["battle-checks-v2.ts", v2Src],
        ["battle-checks-v2-render.ts", v2RenderSrc],
      ] as const) {
        expect(src.trimEnd().split("\n").length, `${label} <= 255`).toBeLessThanOrEqual(255);
        expect(src, `${label} aria-valuetext`).toContain('"aria-valuetext"');
      }
      expect(modesSrc).toContain("const syncProgress =");
      expect(modesSrc).toContain('meter.setAttribute("aria-valuetext", "0% charged")');
      expect(modesSrc).toContain("`${pct}% charged`");
      expect(modesSrc).toContain('puffDots.setAttribute("aria-valuetext", "0 of 1 gusts held")');
      expect(modesSrc).toContain("`${held} of ${puffTotal} gusts held`");
      expect(modesSrc).toContain('beats.setAttribute("aria-valuetext", "0 of 1 beats hit")');
      expect(modesSrc).toContain("`${hits} of ${beatTotal} beats hit`");
      expect(midSrc).toContain('node.setAttribute("aria-valuetext", text)');
      expect(midSrc).toContain('"0 of 1 points traced"');
      expect(midSrc).toContain('"0% sneaked"');
      expect(midSrc).toContain('"0 of 1 notes matched"');
      expect(midSrc).toContain('"100% time left"');
      expect(midSrc).toContain(
        'setAttribute(peekabooTrack, "aria-valuetext", `${peekPct}% sneaked`)',
      );
      expect(midSrc).toContain(
        'setAttribute(echoTimer, "aria-valuetext", `${timePct}% time left`)',
      );
      expect(v2Src).toContain('whichTimer.setAttribute("aria-valuetext", "100% time left")');
      expect(v2Src).toContain(
        'setAttribute(whichTimer, "aria-valuetext", `${Math.round(timeRatio * 100)}% time left`)',
      );
      expect(v2Src).toContain('whackDots.setAttribute("aria-valuetext", "0 of 1 targets booped")');
      expect(v2Src).toContain("`${hits} of ${view.results.length} targets booped`");
      expect(v2Src).toContain("button.title = `Cup ${cupIdx + 1}`;");
      expect(v2Src).toContain("button.title = `${meta.label} (${whackKeyCap(meta.slot)})`;");
      expect(v2RenderSrc).toContain('spinBeads.setAttribute("aria-valuetext", "0 of 1 spins")');
      expect(v2RenderSrc).toContain(
        'setAttribute(spinBeads, "aria-valuetext", `${spinProgress} of ${view.spinsNeeded} spins`)',
      );
      expect(v2RenderSrc).toContain('spinTimer.setAttribute("aria-valuetext", "100% time left")');
      expect(v2RenderSrc).toContain(
        'setAttribute(spinTimer, "aria-valuetext", `${Math.round(spinRatio * 100)}% time left`)',
      );

      // 14. Milestone 645: Dream Memory Shrine mastery meter & Clubhouse Shelf aria-valuetext,
      // hover tooltips, and zero-churn setStyle closure (<= 255 lines).
      const filtersM645 = readFileSync("src/ui/encore-shrine-filters.ts", "utf8");
      const detailM645 = readFileSync("src/ui/encore-shrine-detail.ts", "utf8");
      expect(filtersM645.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
      expect(detailM645.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
      expect(filtersM645).toContain('setAttribute(meter, "aria-valuetext", "0 of 48 stars (0%)");');
      expect(filtersM645).toContain(
        'setAttribute(meter, "aria-valuetext", `${starsOf} (${pct}%)`);',
      );
      expect(filtersM645).toContain(
        'setAttribute(meter, "title", `Dream Memory Shrine mastery: ${starsOf} (${pct}%)`);',
      );
      expect(filtersM645).toContain('setStyle(fill, "width", `${pct}%`);');
      expect(filtersM645).not.toContain(".style.");
      expect(detailM645).toContain(
        'setAttribute(shelfPips, "aria-valuetext", `${trophiesOf} Clubhouse trophies`);',
      );
      expect(detailM645).toContain('shelfPips, "title",');

      // 15. Milestone 647 / Track E19IK: 8-File Hot-Path Atlas, Battle HUD, Trophy & Plaque
      // zero-churn setStyle optimization (0 direct .style. mutations across all 8 files).
      for (const file of [
        "src/ui/atlas.ts",
        "src/ui/battle-meters.ts",
        "src/ui/battle-cutin-ribbon.ts",
        "src/ui/battle-phase2-banner.ts",
        "src/ui/battle-loadout-strip.ts",
        "src/ui/arcade-trophy.ts",
        "src/ui/playground-plaque.ts",
        "src/ui/map-fullscreen-polish.ts",
      ] as const) {
        const src = readFileSync(file, "utf8");
        expect(src.trimEnd().split("\n").length, `${file} <= 255`).toBeLessThanOrEqual(255);
        expect(src, `${file} uses setStyle(`).toContain("setStyle(");
        expect(src, `${file} zero direct .style.`).not.toContain(".style.");
      }

      // 16. Milestone 657 / Track E19IP: pure zero-cycle battle-vfx-defense-tints.ts split.
      expect(DEFENSE_VFX_TINTS).toBe(battleVfxDefenseTints.DEFENSE_VFX_TINTS);
      expect(classifyDefenseVfx).toBe(battleVfxDefenseTints.classifyDefenseVfx);
      const defMainSrc = readFileSync("src/render/battle-vfx-defense.ts", "utf8");
      const defTintsSrc = readFileSync("src/render/battle-vfx-defense-tints.ts", "utf8");
      expect(defMainSrc.trimEnd().split("\n").length).toBeLessThan(155);
      expect(defTintsSrc.trimEnd().split("\n").length).toBeLessThan(130);
      expect(defTintsSrc).not.toMatch(/from\s+["']\.\/battle-vfx-defense["']/);
      expect(defTintsSrc).not.toMatch(/pixi\.js|\b(?:document|window|HTMLElement)\b/);
      expect(defMainSrc).toContain('from "./battle-vfx-defense-tints"');
      const matchedDefTints = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/battle-vfx-defense-tints.ts"));
      expect(matchedDefTints?.name).toBe("render-engine");

      // 17. Landmark Milestone 660: Whole-Stage Battle "soothed" Victory Confetti Shower —
      // BOTH critter side (11) & cheering Fae/party side (6) = 17 total, strict rotation === 0
      // static Reduced-Motion parity, untouched "reward" phase, and < 70 lines.
      const confettiLive: BattleVfxParticle[] = [];
      emitSoothedConfettiVfx(confettiLive, 12, false);
      expect(confettiLive).toHaveLength(17);
      const critterConfetti = confettiLive.filter((p) => p.anchor === "critter");
      const faeConfetti = confettiLive.filter((p) => p.anchor === "fae");
      expect(critterConfetti).toHaveLength(11);
      expect(faeConfetti).toHaveLength(6);
      expect(faeConfetti.filter((p) => p.texture === "softGlow")).toHaveLength(1);
      expect(faeConfetti.filter((p) => p.texture === "petal")).toHaveLength(3);
      expect(faeConfetti.filter((p) => p.texture === "sparkle")).toHaveLength(2);
      for (const p of faeConfetti) {
        if (p.texture === "softGlow") {
          expect(p.offsetX).toBe(0);
          expect(p.offsetY).toBe(-18);
          expect(p.tint).toBe(0xffe07d);
        } else {
          expect(Math.abs(p.offsetX)).toBeGreaterThanOrEqual(50);
        }
      }

      const confettiRmA: BattleVfxParticle[] = [];
      const confettiRmB: BattleVfxParticle[] = [];
      emitSoothedConfettiVfx(confettiRmA, 8, true);
      emitSoothedConfettiVfx(confettiRmB, 31, true);
      expect(confettiRmA).toHaveLength(17);
      expect(confettiRmA).toEqual(confettiRmB);
      for (const [idx, p] of confettiRmA.entries()) {
        expect(p.rotation, `confettiRm[${idx}] (${p.anchor}/${p.texture})`).toBe(0);
      }

      const rewardOnly = computeBattleChoreography(
        baseBattle({ phase: "reward", phaseTicks: 8 }),
        null,
        20,
        partyIds,
        partyCommands,
      );
      expect(rewardOnly.vfx.filter((p) => p.anchor === "fae")).toHaveLength(0);
      expect(rewardOnly.vfx.filter((p) => p.texture === "petal")).toHaveLength(8);

      const confettiSrc = readFileSync("src/render/battle-vfx-confetti.ts", "utf8");
      const confettiLines = confettiSrc.trimEnd().split("\n").length;
      expect(confettiLines).toBeLessThanOrEqual(66);
      expect(confettiLines).toBeLessThan(70);

      // 18. Milestone 661: Terminal-phase popup auto-clear + unobstructed critter-face &
      // party-spanning victory confetti framing.
      for (const terminal of ["soothed", "reward", "rest"] as const) {
        expect(isBattlePopupClearPhase(terminal), terminal).toBe(true);
      }
      for (const activePhase of [
        "intro",
        "command",
        "check",
        "result",
        "burst",
        "burstResult",
        "fizzle",
        "run",
        "talk",
        undefined,
      ] as const) {
        expect(isBattlePopupClearPhase(activePhase), String(activePhase)).toBe(false);
      }

      // Sweep all 44 ticks + Reduced Motion for unobstructed critter perimeter & party spread.
      for (let t = 0; t < 44; t += 1) {
        const frameVfx: BattleVfxParticle[] = [];
        emitSoothedConfettiVfx(frameVfx, t, false);
        expect(frameVfx).toHaveLength(17);
        const critterPieces = frameVfx.filter(
          (p) => p.anchor === "critter" && p.texture !== "softGlow",
        );
        expect(critterPieces).toHaveLength(10);
        for (const p of critterPieces) {
          expect(Math.abs(p.offsetX), `critter tick=${t}`).toBeGreaterThanOrEqual(98);
        }
        const faePieces = frameVfx.filter((p) => p.anchor === "fae" && p.texture !== "softGlow");
        expect(faePieces).toHaveLength(5);
        expect(Math.min(...faePieces.map((p) => p.offsetX)), `fae minX tick=${t}`)
          .toBeLessThanOrEqual(-90);
      }
      const critterRmPieces = confettiRmA.filter(
        (p) => p.anchor === "critter" && p.texture !== "softGlow",
      );
      for (const p of critterRmPieces) expect(Math.abs(p.offsetX)).toBeGreaterThanOrEqual(98);
      const faeRmPieces = confettiRmA.filter(
        (p) => p.anchor === "fae" && p.texture !== "softGlow",
      );
      expect(Math.min(...faeRmPieces.map((p) => p.offsetX))).toBeLessThanOrEqual(-90);

      // Whole-stage "soothed" choreography keeps ALL critter petals, hearts & sparkles outside
      // the calmed critter's smiling face (hypot >= 98) across live ticks & Reduced Motion.
      for (const reduced of [false, true]) {
        for (const t of [0, 2, 8, 20, 32]) {
          const choreoSoothed = computeBattleChoreography(
            baseBattle({ phase: "soothed", phaseTicks: t }),
            null,
            t + 20,
            partyIds,
            partyCommands,
            reduced,
          );
          const critterNonGlow = choreoSoothed.vfx.filter(
            (p) => p.anchor === "critter" && p.texture !== "softGlow",
          );
          expect(critterNonGlow.length).toBeGreaterThanOrEqual(18);
          for (const p of critterNonGlow) {
            expect(
              Math.hypot(p.offsetX, p.offsetY),
              `soothed critter ${p.texture} tick=${t} rm=${String(reduced)}`,
            ).toBeGreaterThanOrEqual(98);
          }
        }
      }

      // Runtime createBattlePopupsLayer sweeps stale pills on soothed / reward / rest while
      // preserving active pills across normal command/result turns.
      class PopupStubNode {
        className = "";
        textContent = "";
        dataset: Record<string, string> = {};
        readonly children: PopupStubNode[] = [];
        parent: PopupStubNode | null = null;
        private readonly attrs = new Map<string, string>();
        private readonly styles = new Map<string, string>();
        readonly style = {
          setProperty: (name: string, value: string): void => {
            this.styles.set(name, value);
          },
          getPropertyValue: (name: string): string => this.styles.get(name) ?? "",
          removeProperty: (name: string): string => {
            const prev = this.styles.get(name) ?? "";
            this.styles.delete(name);
            return prev;
          },
        };
        setAttribute(name: string, value: string): void {
          this.attrs.set(name, value);
        }
        getAttribute(name: string): string | null {
          return this.attrs.get(name) ?? null;
        }
        append(...nodes: PopupStubNode[]): void {
          for (const node of nodes) {
            node.parent = this;
            this.children.push(node);
          }
        }
        remove(): void {
          if (this.parent === null) return;
          const idx = this.parent.children.indexOf(this);
          if (idx >= 0) this.parent.children.splice(idx, 1);
          this.parent = null;
        }
        addEventListener(): void {
          /* no-op */
        }
      }

      const prevDoc = globalThis.document;
      const prevWin = globalThis.window;
      let nextTimerId = 1;
      const activeTimers = new Set<number>();
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          documentElement: { dataset: {} },
          createElement: () => new PopupStubNode(),
        },
      });
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          innerHeight: 720,
          setTimeout: () => {
            const id = nextTimerId;
            nextTimerId += 1;
            activeTimers.add(id);
            return id;
          },
          clearTimeout: (id: number) => {
            activeTimers.delete(id);
          },
        },
      });
      try {
        const parent = document.createElement("div");
        const layer = createBattlePopupsLayer(parent);
        const snapBase: BattlePopupSnapshot = {
          battleKey: "fountain-frog",
          calm: 40,
          energy: 4,
          magic: 2,
          poppedCount: 0,
          message: "Go!",
          tick: 100,
          phase: "command",
          lastGrade: null,
        };
        layer.sync(snapBase);
        expect(layer.root.children.length).toBe(0);

        // Normal combat turn spawns calm + GREAT! pills.
        const resultSnap: BattlePopupSnapshot = {
          ...snapBase,
          calm: 75,
          tick: 110,
          phase: "result",
          lastGrade: "great",
        };
        layer.sync(resultSnap);
        expect(layer.root.children.length).toBeGreaterThanOrEqual(2);
        expect(activeTimers.size).toBe(layer.root.children.length);

        // Returning to command preserves active pills.
        const nextCmdSnap: BattlePopupSnapshot = {
          ...resultSnap,
          tick: 115,
          phase: "command",
        };
        layer.sync(nextCmdSnap);
        expect(layer.root.children.length).toBeGreaterThanOrEqual(2);

        // Entering "soothed" sweeps every stale pill & timer cleanly.
        const soothedSnap: BattlePopupSnapshot = {
          ...nextCmdSnap,
          tick: 120,
          phase: "soothed",
        };
        layer.sync(soothedSnap);
        expect(layer.root.children.length).toBe(0);
        expect(activeTimers.size).toBe(0);

        // Direct calm gain on "soothed" (e.g. Flute finish) is swept cleanly upon "reward".
        const directFinishSnap: BattlePopupSnapshot = {
          ...soothedSnap,
          battleKey: "fountain-frog-2",
          calm: 80,
          tick: 200,
          phase: "command",
        };
        layer.sync(directFinishSnap);
        layer.sync({
          ...directFinishSnap,
          calm: 100,
          fluteUsed: true,
          tick: 205,
          phase: "soothed",
        });
        expect(layer.root.children.length).toBeGreaterThanOrEqual(1);
        layer.sync({
          ...directFinishSnap,
          calm: 100,
          fluteUsed: true,
          tick: 210,
          phase: "reward",
        });
        expect(layer.root.children.length).toBe(0);
        expect(activeTimers.size).toBe(0);

        // Entering "rest" (defeat) sweeps BIG HIT! / TUCKERED OUT! cleanly.
        const defeatBase: BattlePopupSnapshot = {
          ...snapBase,
          battleKey: "fountain-frog-3",
          tick: 300,
          phase: "burst",
          restingCount: 1,
        };
        layer.sync(defeatBase);
        layer.sync({
          ...defeatBase,
          tick: 305,
          phase: "burstResult",
          lastGrade: "miss",
          restingCount: 2,
        });
        expect(layer.root.children.length).toBeGreaterThanOrEqual(2);
        layer.sync({
          ...defeatBase,
          tick: 310,
          phase: "rest",
          lastGrade: "miss",
          restingCount: 2,
        });
        expect(layer.root.children.length).toBe(0);
        expect(activeTimers.size).toBe(0);
      } finally {
        Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
        Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
      }

      const popupsM661Src = readFileSync("src/ui/battle-popups.ts", "utf8");
      expect(popupsM661Src.trimEnd().split("\n").length).toBeLessThanOrEqual(250);
      expect(popupsM661Src).not.toMatch(/\.style\b/);

      // 19. Milestone 663 / Track E19IR: Pure zero-cycle encore-shrine-icons.ts headroom split
      // off encore-shrine-session.ts with reference-identical re-exports and ui-overlays routing.
      expect(encoreShrineSessionMod.MODIFIER_SHORT_NAMES).toBe(
        encoreShrineIconsMod.MODIFIER_SHORT_NAMES,
      );
      expect(encoreShrineSessionMod.encoreFooterHint).toBe(encoreShrineIconsMod.encoreFooterHint);
      expect(encoreShrineSessionMod.makeEncoreSvg).toBe(encoreShrineIconsMod.makeEncoreSvg);
      expect(encoreShrineSessionMod.starSvg).toBe(encoreShrineIconsMod.starSvg);
      expect(encoreShrineSessionMod.bossCrestSvg).toBe(encoreShrineIconsMod.bossCrestSvg);
      expect(encoreShrineSessionMod.makeTrophyImg).toBe(encoreShrineIconsMod.makeTrophyImg);
      const shrineSessionSrc = readFileSync("src/ui/encore-shrine-session.ts", "utf8");
      const shrineIconsSrc = readFileSync("src/ui/encore-shrine-icons.ts", "utf8");
      expect(shrineSessionSrc.trimEnd().split("\n").length).toBeLessThan(165);
      expect(shrineIconsSrc.trimEnd().split("\n").length).toBeLessThan(110);
      expect(shrineIconsSrc).not.toMatch(/from\s+["']\.\/encore-shrine-session["']/);
      expect(shrineIconsSrc).not.toContain(".style.");
      expect(shrineIconsSrc).not.toMatch(/\.innerHTML\s*=\s*["']["']/);
      expect(shrineIconsSrc).not.toContain("<text");
      expect(shrineIconsSrc).toContain('svg.setAttribute("aria-hidden", "true")');
      expect(shrineSessionSrc).toContain('from "./encore-shrine-icons"');
      const matchedShrineIcons = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/ui/encore-shrine-icons.ts"));
      expect(matchedShrineIcons?.name).toBe("ui-overlays");
    });
});
