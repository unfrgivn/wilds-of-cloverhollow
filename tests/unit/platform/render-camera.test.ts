import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ambientFor, type AmbientFlyer } from "../../../src/content/ambient";
import { hiddenPositions } from "../../../src/content/area-checks";
import { loadContent, parseArea } from "../../../src/content/load";
import {
  createState,
  faeBox,
  propCovers,
  surfaceAt,
  type Area,
  type Battle,
  type BattleView,
  type Point,
  type Prop,
  type PropState,
  type State,
} from "../../../src/core";
import { flyerAt } from "../../../src/render/ambient";
import {
  CHARACTER_POSE_ATLASES,
  dialogueFacing,
  dialoguePartner,
  facingToward,
  selectFaeAnimation,
} from "../../../src/render/animation";
import {
  CHARACTER_POSE_ATLASES as CHARACTER_POSE_ATLASES_DIRECT,
  dialogueFacing as dialogueFacingDirect,
  dialoguePartner as dialoguePartnerDirect,
  facingToward as facingTowardDirect,
  selectFaeAnimation as selectFaeAnimationDirect,
} from "../../../src/render/animation-poses";
import {
  RESTORATION_ATLAS_ALIAS,
  RESTORATION_ATLAS_URL,
} from "../../../src/render/restoration";
import {
  advanceRestorationPulse,
  RESTORATION_PETAL_COUNT,
  RESTORATION_PULSE_TICKS,
} from "../../../src/render/restoration-math";
import {
  advanceRestorationPulse as advanceRestorationPulseDirect,
  RESTORATION_PETAL_COUNT as RESTORATION_PETAL_COUNT_DIRECT,
  RESTORATION_PULSE_TICKS as RESTORATION_PULSE_TICKS_DIRECT,
} from "../../../src/render/restoration-math-pulse";
import {
  buildRestorationRingBands,
  isDecalLayerVisible,
  RESTORATION_ATLAS_ALIAS as RESTORATION_ATLAS_ALIAS_DIRECT,
  RESTORATION_ATLAS_URL as RESTORATION_ATLAS_URL_DIRECT,
  scallopedRingPoints,
} from "../../../src/render/restoration-geometry";
import {
  evaluateWildsBiomeAtmosphere,
  WILDS_BIOME_AREAS,
} from "../../../src/render/atmosphere-biomes";
import { evaluateAlpineBiomeAtmosphere } from "../../../src/render/atmosphere-biomes-wilds";
import { computeBattleChoreography } from "../../../src/render/battle-choreography";
import {
  addCameraTrauma,
  CameraDirector,
  clampCameraToArea,
  clampZoomToArea,
  computeParallaxOffset,
  createCameraTraumaState,
  detectTraumaImpulse,
  DIALOGUE_ZOOM,
  extractInkCurrentTags,
  followCamera,
  interpolatePoint,
  MAX_CAMERA_ZOOM,
  MAX_SHAKE_X,
  MAX_SHAKE_Y,
  MIN_CAMERA_ZOOM,
  parseCameraTags,
  resolveDialogueFocus,
  screenToWorld,
  smoothFollowCamera,
  stepCameraTrauma,
  worldToScreen,
} from "../../../src/render/camera";
import {
  extractInkCurrentTags as extractInkCurrentTagsDirectives,
  MAX_CAMERA_ZOOM as MAX_CAMERA_ZOOM_DIRECTIVES,
  MIN_CAMERA_ZOOM as MIN_CAMERA_ZOOM_DIRECTIVES,
  parseCameraTags as parseCameraTagsDirectives,
  resolveDialogueFocus as resolveDialogueFocusDirectives,
} from "../../../src/render/camera-directives";
import {
  extractInkCurrentTags as extractInkCurrentTagsDirect,
  MAX_CAMERA_ZOOM as MAX_CAMERA_ZOOM_DIRECT,
  MIN_CAMERA_ZOOM as MIN_CAMERA_ZOOM_DIRECT,
  parseCameraTags as parseCameraTagsDirect,
  resolveDialogueFocus as resolveDialogueFocusDirect,
} from "../../../src/render/camera-tags";
import { evaluateClubhouseDisplay } from "../../../src/render/clubhouse-display";
import {
  ENCORE_TROPHY_PERCH,
  evaluateEncoreTrophySparkles,
  evaluateSunberryMotes,
  hasSunberryBloom,
} from "../../../src/render/clubhouse-decor-math";
import {
  ENCORE_TROPHY_PERCH as ENCORE_TROPHY_PERCH_DIRECT,
  evaluateEncoreTrophySparkles as evaluateEncoreTrophySparklesDirect,
  evaluateSunberryMotes as evaluateSunberryMotesDirect,
  hasSunberryBloom as hasSunberryBloomDirect,
} from "../../../src/render/clubhouse-decor-glow";
import {
  collectNpcEmoteEntries,
  evaluateOverworldEmotes,
  resolveDialoguePartner,
  type OverworldEmoteInput,
} from "../../../src/render/emotes";
import {
  collectNpcEmoteEntries as collectNpcEmoteEntriesDirect,
  resolveDialoguePartner as resolveDialoguePartnerDirect,
} from "../../../src/render/emotes-dialogue";
import { EMOTE_TEXTURE_KEYS } from "../../../src/render/emote-textures";
import {
  EMOTE_TEXTURE_KEYS as EMOTE_TEXTURE_KEYS_DIRECT,
} from "../../../src/render/emote-textures-bubble";
import {
  AREA_EXIT_LABELS,
  COAST_PATHWAY_AREAS,
  EXIT_DOOR_CUE_RANGE,
  formatExitLabel,
  isPathwayExit,
  MOUNTAIN_PATHWAY_AREAS,
  OUTDOOR_PATHWAY_TRIGGERS,
  pathwayBiomeForArea,
  SIGN_POS_OVERRIDES,
} from "../../../src/render/exit-markers";
import {
  AREA_EXIT_LABELS as AREA_EXIT_LABELS_DIRECT,
  COAST_PATHWAY_AREAS as COAST_PATHWAY_AREAS_DIRECT,
  EXIT_DOOR_CUE_RANGE as EXIT_DOOR_CUE_RANGE_DIRECT,
  formatExitLabel as formatExitLabelDirect,
  isPathwayExit as isPathwayExitDirect,
  MOUNTAIN_PATHWAY_AREAS as MOUNTAIN_PATHWAY_AREAS_DIRECT,
  OUTDOOR_PATHWAY_TRIGGERS as OUTDOOR_PATHWAY_TRIGGERS_DIRECT,
  pathwayBiomeForArea as pathwayBiomeForAreaDirect,
  SIGN_POS_OVERRIDES as SIGN_POS_OVERRIDES_DIRECT,
} from "../../../src/render/exit-markers-catalog";
import { fadeAlpha, transitionZoom } from "../../../src/render/fade";
import {
  buildKeepsakeCrystal,
  buildKeepsakeGeode,
  buildKeepsakePin,
  createKeepsakeTextures,
  KEEPSAKE_TEXTURE_KEYS,
} from "../../../src/render/keepsake-textures";
import {
  buildKeepsakeCrystal as buildKeepsakeCrystalDirect,
  buildKeepsakeGeode as buildKeepsakeGeodeDirect,
  buildKeepsakePin as buildKeepsakePinDirect,
} from "../../../src/render/keepsake-textures-core";
import {
  arrowBoardPoints,
  drawPathwayGround,
  pathwaySignature,
} from "../../../src/render/nav-signposts";
import {
  arrowBoardPoints as arrowBoardPointsDirect,
  drawPathwayGround as drawPathwayGroundDirect,
  pathwaySignature as pathwaySignatureDirect,
} from "../../../src/render/nav-signposts-ground";
import {
  HEAL_BURST_TINTS,
  OVERWORLD_HEAL_BURST_POOL_SIZE,
  OVERWORLD_HEAL_BURST_TICKS,
} from "../../../src/render/overworld-heal-vfx";
import {
  HEAL_BURST_TINTS as HEAL_BURST_TINTS_DIRECT,
  OVERWORLD_HEAL_BURST_POOL_SIZE as OVERWORLD_HEAL_BURST_POOL_SIZE_DIRECT,
  OVERWORLD_HEAL_BURST_TICKS as OVERWORLD_HEAL_BURST_TICKS_DIRECT,
} from "../../../src/render/overworld-heal-tints";
import {
  companionIdlePose,
  fairyHover,
  idleBreathing,
  roamerHop,
  sitSquash,
  walkPose,
} from "../../../src/render/motion";
import {
  classifyFootstepEffect,
  computeGrassTuftSway,
  FOOTSTEP_VFX_STYLES,
  GRASS_TUFT_POOL_SIZE,
  isNearWaterShore,
  sampleNearbyGrassTufts,
} from "../../../src/render/overworld-effects";
import {
  computeCompanionEmoteSpecs,
  computeCritterShadow,
  computeGlowTransform,
  computeLanternMote,
  computeNpcOverworldHeight,
  computeNpcPose,
  computeNpcShadow,
  computeRoamerBobAndFacing,
  LANTERN_MOTE_COUNT,
  resolveNpcTextureFrame,
  resolveNpcWalkOrIdleFrame,
} from "../../../src/render/overworld-render";
import { PETTABLE_IDS } from "../../../src/core/rest";
import { animalCompanionNapPose } from "../../../src/render/companion-weather-idle";
import {
  computeRestingAmbientMotes,
  MAX_REST_COMPANIONS,
  REST_AMBIENT_MOTE_COUNT,
  REST_COMPANION_MOTE_COUNT,
} from "../../../src/render/overworld-rest-vfx";
import { computeOverworldEmoteInputs } from "../../../src/render/overworld-vfx-glints";
import {
  computeLanternMote as computeLanternMoteMath,
  facingBackVector,
  LANTERN_MOTE_COUNT as LANTERN_MOTE_COUNT_MATH,
  LANTERN_MOTE_TINTS,
  PET_REACTION_DURATION,
  PET_SPARKLE_TINTS,
  spawnFootstepPuffs,
  spawnNpcFootstepPuff,
  SURFACE_PUFFS,
} from "../../../src/render/overworld-vfx-math";
import {
  computeLanternMote as computeLanternMoteDirect,
  facingBackVector as facingBackVectorDirect,
  LANTERN_MOTE_COUNT as LANTERN_MOTE_COUNT_DIRECT,
  LANTERN_MOTE_TINTS as LANTERN_MOTE_TINTS_DIRECT,
  PET_REACTION_DURATION as PET_REACTION_DURATION_DIRECT,
  PET_SPARKLE_TINTS as PET_SPARKLE_TINTS_DIRECT,
  spawnFootstepPuffs as spawnFootstepPuffsDirect,
  spawnNpcFootstepPuff as spawnNpcFootstepPuffDirect,
  SURFACE_PUFFS as SURFACE_PUFFS_DIRECT,
} from "../../../src/render/overworld-vfx-puffs";
import {
  computeCritterShadow as computeCritterShadowDirect,
  computeNpcOverworldHeight as computeNpcOverworldHeightDirect,
  computeNpcPose as computeNpcPoseDirect,
  computeNpcShadow as computeNpcShadowDirect,
  computeRoamerBobAndFacing as computeRoamerBobAndFacingDirect,
  resolveNpcTextureFrame as resolveNpcTextureFrameDirect,
  resolveNpcWalkOrIdleFrame as resolveNpcWalkOrIdleFrameDirect,
} from "../../../src/render/overworld-render-npc";
import {
  generateColdPressPaperGrainPixels,
  generateCssPaperGrainPixels,
  PAPER_GRAIN_LIVE_ALPHA,
  PAPER_GRAIN_PAUSED_ALPHA,
  PAPER_GRAIN_SIZE,
} from "../../../src/render/paper-grain";
import {
  generateColdPressPaperGrainPixels as generateColdPressPaperGrainPixelsDirect,
  generateCssPaperGrainPixels as generateCssPaperGrainPixelsDirect,
  PAPER_GRAIN_LIVE_ALPHA as PAPER_GRAIN_LIVE_ALPHA_DIRECT,
  PAPER_GRAIN_PAUSED_ALPHA as PAPER_GRAIN_PAUSED_ALPHA_DIRECT,
  PAPER_GRAIN_SIZE as PAPER_GRAIN_SIZE_DIRECT,
} from "../../../src/render/paper-grain-pixels";
import {
  computeDialogueRenderInfo,
  computeNoticeMarkViews,
  computeNpcChatterScreenAnchor,
  computeOverworldCameraFrame,
  computePromptScreenView,
} from "../../../src/render/view-projections";
import {
  computeDialogueRenderInfo as computeDialogueRenderInfoDirect,
  computeNoticeMarkViews as computeNoticeMarkViewsDirect,
  computeNpcChatterScreenAnchor as computeNpcChatterScreenAnchorDirect,
  computePromptScreenView as computePromptScreenViewDirect,
} from "../../../src/render/view-projections-hud";
import { areaBannerEnvelope, areaBannerInfo } from "../../../src/ui/area-banner";
import { clampPromptPosition } from "../../../src/ui/sticker";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();

function areaOf(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`missing area ${id}`);
  return area;
}

function stateFor(areaName: string): State {
  const fixture = fixtures[areaName];
  if (fixture !== undefined) return createState(world, fixture);
  const area = areaOf(areaName);
  const spawn = Object.keys(area.spawns)[0];
  if (spawn === undefined) throw new Error(`area ${areaName} has no spawns`);
  return createState(world, { area: areaName, spawn });
}

function makeBattle(overrides: Partial<Battle> = {}): Battle {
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

function makeBattleView(battle: Battle, overrides: Partial<BattleView> = {}): BattleView {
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
    commands: [
      { id: "soothe", label: "Soothe", detail: null, disabled: false, feeling: null },
      { id: "play", label: "Play", detail: null, disabled: false, feeling: null },
      { id: "cast", label: "Cast", detail: null, disabled: false, feeling: null },
      { id: "juggle", label: "Juggle", detail: null, disabled: false, feeling: null },
      { id: "snack", label: "Snack", detail: null, disabled: false, feeling: null },
      { id: "run", label: "Run", detail: null, disabled: false, feeling: null },
    ],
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

function makeDialogue(
  knot: string,
  text = "Hello there!",
  partnerPoint?: Point,
): NonNullable<State["dialogue"]> {
  return {
    knot,
    speaker: "Friend",
    text,
    revealed: text.length,
    choices: [],
    selected: 0,
    ended: false,
    ...(partnerPoint !== undefined ? { partnerPoint } : {}),
  };
}

describe("follow camera, 120Hz interpolation, procedural motion, and battle choreography", () => {
  const view = { width: 960, height: 720 };
  const area = { width: 2000, height: 1200 };
  const deadZone = { x: 80, y: 60 };

  it("centers, respects dead zone, clamps edges, maps screen coords, and interpolates", () => {
    expect(followCamera(undefined, { x: 1000, y: 600 }, view, area, deadZone))
      .toEqual({ x: 520, y: 240 });
    expect(followCamera({ x: 520, y: 240 }, { x: 1010, y: 605 }, view, area, deadZone))
      .toEqual({ x: 520, y: 240 });
    expect(followCamera(undefined, { x: 0, y: 0 }, view, area, deadZone)).toEqual({ x: 0, y: 0 });
    expect(followCamera(undefined, { x: 2000, y: 1200 }, view, area, deadZone))
      .toEqual({ x: 1040, y: 480 });
    expect(followCamera(undefined, { x: 100, y: 100 }, view, { width: 400, height: 300 }, deadZone))
      .toEqual({ x: -280, y: -210 });
    expect(worldToScreen({ x: 520, y: 240 }, { x: 0, y: 0 }, 960, 720, 1280, 720))
      .toEqual({ x: 680, y: 240 });

    const a = { x: 100, y: 200 };
    const b = { x: 140, y: 260 };
    expect(interpolatePoint(a, b, 0)).toEqual(a);
    expect(interpolatePoint(a, b, 0.5)).toEqual({ x: 120, y: 230 });
    expect(interpolatePoint(a, b, 1.5)).toEqual(b);

    const prev = { x: 520, y: 240 };
    const player = { x: 1080, y: 600 };
    expect(smoothFollowCamera(prev, player, "right", view, area, deadZone, true))
      .toEqual(followCamera(prev, player, view, area, deadZone));
    const target = followCamera(prev, { x: player.x + 22, y: player.y }, view, area, deadZone);
    const damped = smoothFollowCamera(prev, player, "right", view, area, deadZone, false);
    expect(damped.x).toBeCloseTo(prev.x + (target.x - prev.x) * 0.14, 5);
  });

  it("computes procedural overworld motion and battle choreography poses and VFX", () => {
    expect(walkPose(42, 126, false)).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
    });
    expect(walkPose(126 * 0.25, 126, true, false).offsetY).toBeCloseTo(-2.5, 4);
    expect(walkPose(72 * 0.25, 72, true, true).offsetY).toBeCloseTo(-7, 4);
    expect(idleBreathing(11 * Math.PI, 0, 0.015).scaleY).toBeCloseTo(1.015, 3);
    expect(fairyHover(0, 0).offsetY).toBeLessThan(0);
    expect(sitSquash(30, 30).scaleY).toBeCloseTo(0.9, 4);
    expect(sitSquash(37, 30).scaleY).toBe(1);
    expect(roamerHop(15, true, true, 50, 45, "left").offsetY).toBeCloseTo(-12, 3);

    const partyIds = ["maddie", "sue", "jordan"] as const;
    const partyCommands: Record<string, string | null> = {
      maddie: "play",
      sue: "cast",
      jordan: "juggle",
    };
    const faeTurn = makeBattle({ phase: "command", selected: 0, actorIndex: 0 });
    expect(
      computeBattleChoreography(faeTurn, makeBattleView(faeTurn), 10, partyIds, partyCommands)
        .fae.offsetX,
    ).toBe(16);

    const greatSoothe = makeBattle({
      phase: "result",
      command: "soothe",
      lastGrade: "great",
      phaseTicks: 6,
    });
    const choreo = computeBattleChoreography(greatSoothe, null, 20, partyIds, partyCommands);
    expect(choreo.vfx.some((p) => p.texture === "energyRing")).toBe(true);
    expect(choreo.vfx.some((p) => p.texture === "heart")).toBe(true);
    expect(choreo.vfx.some((p) => p.texture === "sparkle")).toBe(true);

    const missBurst = makeBattle({ phase: "burstResult", lastGrade: "miss", phaseTicks: 3 });
    const recoil = computeBattleChoreography(missBurst, null, 20, partyIds, partyCommands);
    expect(recoil.fae.offsetX).toBeLessThan(-5);
    expect(Math.hypot(recoil.stageShake.x, recoil.stageShake.y)).toBeGreaterThan(0);

    const soothed = makeBattle({ phase: "soothed", phaseTicks: 30 });
    expect(
      computeBattleChoreography(soothed, null, 34, partyIds, partyCommands).auraScaleBoost,
    ).toBeCloseTo(1.45, 4);
  });
});

describe("camera director, trauma shake, parallax, ground VFX, and paper grain", () => {
  it("frames dialogue partners, clamps zoom, parses Ink camera tags, and steps CameraDirector",
    () => {
      const plaza = areaOf("plaza");
      const bedroom = areaOf("bedroom");
      const base = stateFor("plaza");
      const player: Point = { x: 600, y: 600 };

      expect(resolveDialogueFocus(world, base, player)).toBeNull();
      const withPartnerState: State = {
        ...base,
        dialogue: makeDialogue("custom", "Hi!", { x: 700, y: 640 }),
      };
      const withPartner = resolveDialogueFocus(world, withPartnerState, player);
      expect(withPartner?.framing).toBe("dialogue");
      expect(withPartner?.focus.x).toBeCloseTo(600 * 0.55 + 700 * 0.45, 5);
      expect(resolveDialogueFocus(world, withPartnerState, player, { focus: { x: 875, y: 518 } }))
        .toEqual({ focus: { x: 875, y: 518 }, framing: "directive" });

      const view = { width: 960, height: 720 };
      expect(clampZoomToArea(0.85, view, bedroom)).toBe(1);
      expect(clampZoomToArea(1.8, view, bedroom)).toBe(MAX_CAMERA_ZOOM);
      expect(clampZoomToArea(0.5, view, plaza)).toBe(MIN_CAMERA_ZOOM);
      expect(clampCameraToArea({ x: -500, y: -500 }, view, plaza, 1)).toEqual({ x: 0, y: 0 });
      const sample: Point = { x: 615.5, y: 402.25 };
      const back = screenToWorld(
        worldToScreen(sample, { x: 240, y: 120 }, 960, 720, 1280, 720, 1.07),
        { x: 240, y: 120 },
        960,
        720,
        1280,
        720,
        1.07,
      );
      expect(back.x).toBeCloseTo(sample.x, 6);
      expect(back.y).toBeCloseTo(sample.y, 6);

      const modernInk = JSON.stringify({
        currentFlowName: "DEFAULT_FLOW",
        flows: {
          DEFAULT_FLOW: {
            outputStream: [
              "^Look!", "\n", "#", "^cam: 640, 420", "/#", "#", "^zoom: 1.12", "/#",
              "#", "^shake: 0.5", "/#",
            ],
          },
        },
      });
      expect(parseCameraTags(extractInkCurrentTags(modernInk))).toEqual({
        focus: { x: 640, y: 420 },
        zoom: 1.12,
        shake: 0.5,
      });

      const pausedFrame = new CameraDirector().step({
        world,
        area: plaza,
        state: base,
        previousState: undefined,
        width: 1280,
        height: 720,
        viewWidth: 1280,
        viewHeight: 720,
        resolution: 1,
        doorFadeTicks: world.tunables.doorFadeTicks,
        paused: true,
        reducedMotion: false,
        alpha: 1,
      });
      const baseline = computeOverworldCameraFrame({
        area: plaza,
        state: base,
        previousState: undefined,
        previousCamera: undefined,
        width: 1280,
        height: 720,
        viewWidth: 1280,
        viewHeight: 720,
        resolution: 1,
        doorFadeTicks: world.tunables.doorFadeTicks,
        paused: true,
        reducedMotion: false,
        alpha: 1,
      });
      expect(pausedFrame.zoom).toBe(1);
      expect(pausedFrame.zoomScale).toBe(baseline.zoomScale);

      const liveDirector = new CameraDirector();
      let last = pausedFrame;
      for (let i = 0; i < 40; i += 1) {
        last = liveDirector.step({
          world,
          area: plaza,
          state: {
            ...base,
            tick: i + 1,
            dialogue: makeDialogue("talk", "Hi!", { x: base.player.x + 90, y: base.player.y }),
          },
          previousState: undefined,
          width: 1280,
          height: 720,
          viewWidth: 1280,
          viewHeight: 720,
          resolution: 1,
          doorFadeTicks: world.tunables.doorFadeTicks,
          paused: false,
          reducedMotion: false,
          alpha: 1,
        });
      }
      expect(last.framing).toBe("dialogue");
      expect(last.zoom).toBeCloseTo(DIALOGUE_ZOOM, 2);
    },
  );

  it("handles camera trauma decay, parallax clamping, surface footstep VFX, tufts, and grain",
    () => {
      const base = stateFor("plaza");
      expect(detectTraumaImpulse(base, { ...base, battle: makeBattle() })).toBe(0.45);
      expect(
        detectTraumaImpulse(
          { ...base, battle: makeBattle({ phase: "check", command: "together" }) },
          {
            ...base,
            battle: makeBattle({ phase: "result", command: "together", lastGrade: "great" }),
          },
        ),
      ).toBe(0.72);

      let trauma = addCameraTrauma(createCameraTraumaState(), 0.8, 10);
      const first = stepCameraTrauma(trauma, 10, {
        reducedMotion: false,
        paused: false,
        areaId: "plaza",
      });
      expect(Math.abs(first.offset.x)).toBeLessThanOrEqual(MAX_SHAKE_X);
      expect(Math.abs(first.offset.y)).toBeLessThanOrEqual(MAX_SHAKE_Y);
      trauma = first.state;
      for (let t = 11; t <= 45; t += 1) {
        trauma = stepCameraTrauma(trauma, t, {
          reducedMotion: false,
          paused: false,
          areaId: "plaza",
        }).state;
      }
      expect(trauma.trauma).toBe(0);
      expect(
        stepCameraTrauma(addCameraTrauma(createCameraTraumaState(), 1, 20), 20, {
          reducedMotion: true,
          paused: false,
          areaId: "plaza",
        }).offset,
      ).toEqual({ x: 0, y: 0 });

      expect(
        computeParallaxOffset({ x: 5000, y: -5000 }, { width: 2000, height: 1200 },
          { width: 960, height: 720 }, 0.04, 12, true),
      ).toEqual({ x: -12, y: 12 });
      expect(
        computeParallaxOffset({ x: 1000, y: 400 }, { width: 2000, height: 1200 },
          { width: 960, height: 720 }, 0.04, 18, false),
      ).toEqual({ x: 0, y: 0 });

      const parkMap = world.surfaces.park;
      const parkArea = areaOf("park");
      if (parkMap === undefined) throw new Error("missing park surface");
      expect(classifyFootstepEffect(surfaceAt(parkMap, { x: 745, y: 585 }), "park",
        { x: 745, y: 585 })).toBe("grass-fleck");
      expect(isNearWaterShore("sanctuary", { x: 320, y: 340 }, "grass")).toBe(true);
      expect(isNearWaterShore("enchanted", { x: 875, y: 785 }, "grass")).toBe(true);
      expect(isNearWaterShore("enchanted", { x: 620, y: 675 }, "grass")).toBe(true);
      expect(isNearWaterShore("enchanted", { x: 1200, y: 760 }, "grass")).toBe(false);
      expect(isNearWaterShore("crossing", { x: 885, y: 685 }, "grass")).toBe(true);
      expect(isNearWaterShore("crossing", { x: 1450, y: 810 }, "grass")).toBe(true);
      expect(isNearWaterShore("crossing", { x: 500, y: 500 }, "grass")).toBe(false);
      expect(isNearWaterShore("tidal-market", { x: 520, y: 705 }, "wood")).toBe(true);
      expect(isNearWaterShore("tidal-market", { x: 1195, y: 700 }, "wood")).toBe(true);
      expect(isNearWaterShore("tidal-market", { x: 825, y: 920 }, "wood")).toBe(false);
      expect(isNearWaterShore("grotto-heart", { x: 1010, y: 600 }, "sand")).toBe(true);
      expect(isNearWaterShore("grotto-heart", { x: 560, y: 720 }, "sand")).toBe(false);
      expect(classifyFootstepEffect("grass", "crossing", { x: 885, y: 685 })).toBe("water-ripple");
      expect(classifyFootstepEffect("wood", "tidal-market", { x: 520, y: 705 })).toBe(
        "water-ripple",
      );
      expect(classifyFootstepEffect("sand", "grotto-heart", { x: 1010, y: 600 })).toBe(
        "water-ripple",
      );
      expect(Object.keys(FOOTSTEP_VFX_STYLES)).toHaveLength(5);

      const tufts = sampleNearbyGrassTufts(parkMap, parkArea, { x: 745, y: 585 });
      expect(tufts.length).toBeGreaterThan(0);
      expect(tufts.length).toBeLessThanOrEqual(GRASS_TUFT_POOL_SIZE);
      expect(
        computeGrassTuftSway({ x: 500, y: 500 }, [{ x: 485, y: 500, moving: true }], 12, 42, false)
          .bend,
      ).toBeGreaterThan(0);
      expect(
        computeGrassTuftSway({ x: 500, y: 500 }, [{ x: 485, y: 500, moving: true }], 12, 42, true),
      ).toEqual({ rotation: 0, scaleX: 1, scaleY: 1, bend: 0 });

      expect(PAPER_GRAIN_SIZE).toBe(256);
      expect(PAPER_GRAIN_LIVE_ALPHA).toBe(0.05);
      expect(PAPER_GRAIN_PAUSED_ALPHA).toBe(0.035);
      const grainA = generateColdPressPaperGrainPixels(32);
      const grainB = generateColdPressPaperGrainPixels(32);
      expect(Array.from(grainA)).toEqual(Array.from(grainB));
      const cssGrain = generateCssPaperGrainPixels(32);
      expect(cssGrain[0]).toBe(0x5a);
    },
  );
});

describe("animation, door fade, ambient flyers, canopies, and sticker prompt geometry", () => {
  it("selects Fae animations, door fades, transitionZoom, and clamped prompt positions", () => {
    expect(selectFaeAnimation("right", { distance: 40, moving: false }, 6, 120))
      .toEqual({ animation: "idle_left", frame: 0, mirror: true });
    expect(selectFaeAnimation("down", { distance: 20, moving: true }, 6, 120))
      .toEqual({ animation: "walk_down", frame: 1, mirror: false });

    expect(fadeAlpha(null, 18)).toBe(0);
    expect(fadeAlpha({ target: { area: "x", spawn: "y" }, phase: "out", elapsed: 9 }, 18))
      .toBe(0.5);
    expect(transitionZoom(null, 18)).toBe(1);
    expect(transitionZoom({ target: { area: "x", spawn: "y" }, phase: "out", elapsed: 18 }, 18))
      .toBeCloseTo(1.022, 5);
    expect(transitionZoom({ target: { area: "x", spawn: "y" }, phase: "in", elapsed: 0 }, 18))
      .toBeCloseTo(0.972, 5);

    const insets = { top: 8, right: 12, bottom: 10, left: 20 };
    expect(clampPromptPosition(0, 0, 100, 40, 874, 402, insets)).toEqual({ x: 70, y: 48 });
    expect(clampPromptPosition(900, 900, 100, 40, 874, 402, insets)).toEqual({ x: 812, y: 384 });
  });

  it("moves ambient flyers by arc length, validates definitions, and checks ambient atlas", () => {
    const flyer: AmbientFlyer = {
      id: "test",
      animation: "butterfly_pink",
      path: [[0, 0], [100, 0], [100, 100], [0, 100]],
      loopTicks: 200,
      phase: 0,
      frameTicks: 10,
      size: 20,
    };
    const start = flyerAt(flyer, 0);
    expect(flyerAt(flyer, 50)).toMatchObject({ x: 100, y: 4, flip: false });
    expect(flyerAt(flyer, 150).flip).toBe(true);
    expect(flyerAt(flyer, 200)).toEqual(start);

    expect(() =>
      parseArea(
        {
          id: "test",
          name: "Test",
          width: 200,
          height: 200,
          walkable: [[0, 0], [200, 0], [200, 200]],
          blockers: [],
          triggers: [],
          interactables: [],
          critters: [],
          npcs: [],
          spawns: {},
          ambient: [{ ...flyer, loopTicks: 119 }],
        },
        "ambient-short.json",
      ),
    ).toThrow();

    const atlasRaw: unknown = JSON.parse(readFileSync("public/assets/ambient/ambient.json",
      "utf8"));
    const animations = typeof atlasRaw === "object" && atlasRaw !== null && "animations" in atlasRaw
      ? atlasRaw.animations
      : {};
    for (const area of Object.values(world.areas)) {
      for (const f of ambientFor(area)) expect(animations).toHaveProperty(f.animation);
    }
  });

  it("handles canopy hiding exemption and Bubblegum Bay palm canopy coverage", () => {
    const harness = areaOf("harness");
    const radius = world.tunables.playerRadius;
    const xs = harness.walkable.map(([x]) => x);
    const ys = harness.walkable.map(([, y]) => y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const propState: PropState = {
      flat: false,
      hidden: false,
      frame: "shade",
      shadow: null,
      footprint: [],
      front: { left: x0, step: x1 - x0, ys: [y1 + 200] },
      silhouette: { left: x0, step: x1 - x0, columns: [[[y0, y1]]] },
    };
    const shade: Prop = {
      id: "shade",
      kind: "shade",
      x: 0,
      y: 0,
      flip: false,
      canopy: false,
      painted: false,
      state: "default",
      rules: [],
      states: { default: propState },
    };
    expect(hiddenPositions({ ...harness, props: [shade] }, radius).length).toBeGreaterThan(0);
    expect(hiddenPositions({ ...harness, props: [{ ...shade, canopy: true }] }, radius))
      .toEqual([]);

    const bay = areaOf("bay");
    const palm = bay.props.find((p) => p.id === "palm-top-left");
    const palmState = palm?.states.default;
    if (palm === undefined || palmState === undefined) throw new Error("missing palm-top-left");
    expect(palm.canopy).toBe(true);
    expect(propCovers(palmState, { x: 200, y: 250 }, faeBox)).toBeGreaterThan(0.25);
  }, 60_000);
});

describe("area banners, overworld emotes, companion idle poses, and reduced-motion parity", () => {
  it("formats area banners and eases banner envelope across fade-in, hold, and fade-out", () => {
    expect(areaBannerInfo(world, "harness")).toBeNull();
    expect(areaBannerInfo(world, "does-not-exist")).toBeNull();
    expect(areaBannerInfo(world, "bay")).toEqual({ title: "Bubblegum Bay", region: null });
    expect(areaBannerInfo(world, "cafe")).toEqual({
      title: "Bon Appetit Café",
      region: "Cloverhollow",
    });
    expect(areaBannerEnvelope(0).opacity).toBe(0);
    expect(areaBannerEnvelope(0.5)).toEqual({ opacity: 1, offsetY: 0 });
    expect(areaBannerEnvelope(1).opacity).toBe(0);
  });

  it("evaluates overworld emotes, companion idle poses, and holds steady under reducedMotion",
    () => {
      const sample = (tick: number, reducedMotion?: boolean): OverworldEmoteInput => ({
        areaId: "park",
        tick,
        player: { x: 400, y: 400 },
        dialogueOpen: false,
        roamers: [
          { x: 300, y: 360, height: 64, notice: 4, noticeTicks: 24, chasing: false },
          { x: 520, y: 380, height: 68, notice: 27, noticeTicks: 24, chasing: true },
        ],
        calmedCritters: [{ x: 440, y: 410, height: 58, index: 1 }],
        nappingMembers: [{ x: 360, y: 420, height: 50, stillTicks: 300, index: 0 }],
        recentTalk: { x: 460, y: 390, height: 114, elapsed: 12 },
        ...(reducedMotion === undefined ? {} : { reducedMotion }),
      });

      expect(evaluateOverworldEmotes({ ...sample(10), areaId: "harness" })).toEqual([]);
      expect(evaluateOverworldEmotes({ ...sample(10), dialogueOpen: true })).toEqual([]);

      const reduced10 = evaluateOverworldEmotes(sample(10, true));
      const reduced55 = evaluateOverworldEmotes(sample(55, true));
      expect(reduced10.map((e) => e.texture)).toEqual([
        "emoteQuestion",
        "emoteExclaim",
        "emoteNote",
        "emoteZzz",
        "emoteHeart",
      ]);
      expect(reduced10).toEqual(reduced55);
      for (const emote of reduced10) expect(emote.rotation).toBe(0);

      const live10 = evaluateOverworldEmotes(sample(10, false));
      expect(live10).toEqual(evaluateOverworldEmotes(sample(10)));
      expect(live10).not.toEqual(evaluateOverworldEmotes(sample(55, false)));

      for (let i = 0; i < LANTERN_MOTE_COUNT; i += 1) {
        const a = computeLanternMote(i, LANTERN_MOTE_COUNT, 500, 400, 10, 1, true);
        const b = computeLanternMote(i, LANTERN_MOTE_COUNT, 500, 400, 95, 1, true);
        expect(a).toEqual(b);
        expect(a.alpha).toBeCloseTo(0.42, 6);
      }

      const glow = { id: "g1", frame: "glow_arrow", point: { x: 540, y: 420 } };
      expect(computeGlowTransform(glow, { x: 500, y: 400 }, 10, 0, 1, true))
        .toEqual(computeGlowTransform(glow, { x: 500, y: 400 }, 65, 0, 1, true));

      const compA = computeCompanionEmoteSpecs({ x: 320, y: 410 }, 50, 20, { x: 360, y: 410 },
        15, true);
      const compB = computeCompanionEmoteSpecs({ x: 320, y: 410 }, 50, 26, { x: 360, y: 410 },
        62, true);
      expect(compA).toEqual(compB);
      for (const item of compA) expect(item.rotation).toBe(0);

      expect(companionIdlePose("maddie", 179, 55, 1)).toEqual(idleBreathing(55, 2.6));
      expect(companionIdlePose("maddie", 240, 20, 0).scaleX).toBeCloseTo(1.035, 4);
      expect(companionIdlePose("pond-pup", 240, 118, 0).offsetY).toBeLessThan(-4);
      expect(collectNpcEmoteEntries).toBe(collectNpcEmoteEntriesDirect);
      expect(resolveDialoguePartner).toBe(resolveDialoguePartnerDirect);
      expect(resolveDialoguePartner(world, stateFor("plaza"), areaOf("plaza"), [], false))
        .toBeNull();
      expect(EXIT_DOOR_CUE_RANGE).toBe(EXIT_DOOR_CUE_RANGE_DIRECT);
      expect(OUTDOOR_PATHWAY_TRIGGERS).toBe(OUTDOOR_PATHWAY_TRIGGERS_DIRECT);
      expect(COAST_PATHWAY_AREAS).toBe(COAST_PATHWAY_AREAS_DIRECT);
      expect(MOUNTAIN_PATHWAY_AREAS).toBe(MOUNTAIN_PATHWAY_AREAS_DIRECT);
      expect(AREA_EXIT_LABELS).toBe(AREA_EXIT_LABELS_DIRECT);
      expect(SIGN_POS_OVERRIDES).toBe(SIGN_POS_OVERRIDES_DIRECT);
      expect(isPathwayExit).toBe(isPathwayExitDirect);
      expect(pathwayBiomeForArea).toBe(pathwayBiomeForAreaDirect);
      expect(formatExitLabel).toBe(formatExitLabelDirect);
      expect(resolveNpcTextureFrame).toBe(resolveNpcTextureFrameDirect);
      expect(resolveNpcWalkOrIdleFrame).toBe(resolveNpcWalkOrIdleFrameDirect);
      expect(computeNpcOverworldHeight).toBe(computeNpcOverworldHeightDirect);
      expect(computeNpcPose).toBe(computeNpcPoseDirect);
      expect(computeNpcShadow).toBe(computeNpcShadowDirect);
      expect(computeRoamerBobAndFacing).toBe(computeRoamerBobAndFacingDirect);
      expect(computeCritterShadow).toBe(computeCritterShadowDirect);

      expect(buildKeepsakeCrystal).toBe(buildKeepsakeCrystalDirect);
      expect(buildKeepsakePin).toBe(buildKeepsakePinDirect);
      expect(buildKeepsakeGeode).toBe(buildKeepsakeGeodeDirect);
      const keepsakeSrc = readFileSync("src/render/keepsake-textures.ts", "utf8");
      const keepsakeCoreSrc = readFileSync("src/render/keepsake-textures-core.ts", "utf8");
      const keepsakeValleySrc = readFileSync("src/render/keepsake-textures-valley.ts", "utf8");
      const keepsakeExpSrc = readFileSync("src/render/keepsake-textures-expansion.ts", "utf8");
      const keepsakeAlpineSrc = readFileSync("src/render/keepsake-textures-alpine.ts", "utf8");
      expect(keepsakeCoreSrc).not.toContain("./keepsake-textures");
      expect(keepsakeAlpineSrc).not.toContain("./keepsake-textures-expansion");
      expect(keepsakeSrc.split("\n").length).toBeLessThan(205);
      expect(keepsakeCoreSrc.split("\n").length).toBeLessThan(220);
      expect(keepsakeExpSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(keepsakeAlpineSrc.trimEnd().split("\n").length).toBeLessThan(235);
      const renderEngineGroup = chunkGroups.find((group) => group.name === "render-engine");
      expect(renderEngineGroup?.test.test("/src/render/keepsake-textures-alpine.ts")).toBe(true);
      expect(typeof createKeepsakeTextures).toBe("function");
      expect(KEEPSAKE_TEXTURE_KEYS).toHaveLength(13);
      const combinedKeepsakeSrc = `${keepsakeSrc}\n${keepsakeValleySrc}\n${keepsakeExpSrc}`;
      for (const key of KEEPSAKE_TEXTURE_KEYS) {
        expect(combinedKeepsakeSrc).toContain(`${key}:`);
      }

      const biomesSrc = readFileSync("src/render/atmosphere-biomes.ts", "utf8");
      const biomesWildsSrc = readFileSync("src/render/atmosphere-biomes-wilds.ts", "utf8");
      expect(biomesWildsSrc).not.toContain("./atmosphere-biomes\"");
      expect(biomesWildsSrc).not.toContain("./atmosphere-biomes'");
      expect(biomesWildsSrc).not.toContain("pixi.js");
      expect(biomesSrc.trimEnd().split("\n").length).toBeLessThan(215);
      expect(biomesWildsSrc.trimEnd().split("\n").length).toBeLessThan(200);
      for (const id of ["pass", "summit", "mist", "enchanted", "cavern", "ancient-hollow"]) {
        expect(WILDS_BIOME_AREAS.has(id)).toBe(true);
        const particles = evaluateWildsBiomeAtmosphere(id, 1600, 1000, 42);
        expect(particles?.length ?? 0, id).toBeGreaterThan(0);
      }
      expect(evaluateWildsBiomeAtmosphere("plaza", 1600, 1000, 42)).toBeNull();
      expect(evaluateAlpineBiomeAtmosphere("pass", 1600, 1000, 42, 7, [])?.length ?? 0)
        .toBeGreaterThan(0);
      expect(evaluateAlpineBiomeAtmosphere("cavern", 1600, 1000, 42, 7, [])).toBeNull();

      expect(ENCORE_TROPHY_PERCH).toBe(ENCORE_TROPHY_PERCH_DIRECT);
      expect(evaluateEncoreTrophySparkles).toBe(evaluateEncoreTrophySparklesDirect);
      expect(hasSunberryBloom).toBe(hasSunberryBloomDirect);
      expect(evaluateSunberryMotes).toBe(evaluateSunberryMotesDirect);
      const decorMathSrc = readFileSync("src/render/clubhouse-decor-math.ts", "utf8");
      const decorGlowSrc = readFileSync("src/render/clubhouse-decor-glow.ts", "utf8");
      const clubhouseDisplaySrc = readFileSync("src/render/clubhouse-display.ts", "utf8");
      expect(decorGlowSrc).not.toContain("./clubhouse-decor-math");
      expect(decorGlowSrc).not.toContain("pixi.js");
      expect(decorGlowSrc.trimEnd().split("\n").length).toBeLessThan(160);
      expect(decorGlowSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
      expect(clubhouseDisplaySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
      expect(decorMathSrc.trimEnd().split("\n").length).toBeLessThan(225);
      expect(decorGlowSrc).toContain("complete (e.g. 16/16)");
      expect(decorGlowSrc).not.toContain("9/9");

      // Milestone 646: Clubhouse 16-Boss Trophy fallback parity when world.encore is omitted.
      const { encore: _omittedEncore, ...worldNoEncore } = world;
      const clubState = stateFor("clubhouse");
      const nineTrophies = Array.from({ length: 9 }, (_, i) => `boss-${i + 1}`);
      const sixteenTrophies = Array.from({ length: 16 }, (_, i) => `boss-${i + 1}`);
      const partialFallback = evaluateClubhouseDisplay(worldNoEncore, {
        ...clubState,
        encore: { bosses: {}, trophies: nineTrophies },
      });
      expect(partialFallback.encoreTrophy?.total).toBe(16);
      expect(partialFallback.encoreTrophy?.earned).toBe(9);
      expect(partialFallback.encoreTrophy?.complete).toBe(false);
      const fullFallback = evaluateClubhouseDisplay(worldNoEncore, {
        ...clubState,
        encore: { bosses: {}, trophies: sixteenTrophies },
      });
      expect(fullFallback.encoreTrophy?.total).toBe(16);
      expect(fullFallback.encoreTrophy?.earned).toBe(16);
      expect(fullFallback.encoreTrophy?.complete).toBe(true);
      if (fullFallback.encoreTrophy === null) throw new Error("expected encore trophy");
      const crownGlow = evaluateEncoreTrophySparkles(fullFallback.encoreTrophy, 24, true);
      expect(crownGlow.crownGlow).toBe(true);
      expect(crownGlow.sparkles).toHaveLength(6);
      for (const sp of crownGlow.sparkles) expect(sp.rotation).toBe(0);

      expect(extractInkCurrentTags).toBe(extractInkCurrentTagsDirectives);
      expect(extractInkCurrentTagsDirectives).toBe(extractInkCurrentTagsDirect);
      expect(parseCameraTags).toBe(parseCameraTagsDirectives);
      expect(parseCameraTagsDirectives).toBe(parseCameraTagsDirect);
      expect(resolveDialogueFocus).toBe(resolveDialogueFocusDirectives);
      expect(resolveDialogueFocusDirectives).toBe(resolveDialogueFocusDirect);
      expect(MIN_CAMERA_ZOOM).toBe(MIN_CAMERA_ZOOM_DIRECTIVES);
      expect(MIN_CAMERA_ZOOM_DIRECTIVES).toBe(MIN_CAMERA_ZOOM_DIRECT);
      expect(MAX_CAMERA_ZOOM).toBe(MAX_CAMERA_ZOOM_DIRECTIVES);
      expect(MAX_CAMERA_ZOOM_DIRECTIVES).toBe(MAX_CAMERA_ZOOM_DIRECT);
      const cameraDirSrc = readFileSync("src/render/camera-directives.ts", "utf8");
      const cameraTagsSrc = readFileSync("src/render/camera-tags.ts", "utf8");
      expect(cameraTagsSrc).not.toContain("./camera-directives");
      expect(cameraTagsSrc).not.toContain("pixi.js");
      expect(cameraTagsSrc.trimEnd().split("\n").length).toBeLessThan(175);
      expect(cameraDirSrc.trimEnd().split("\n").length).toBeLessThan(220);

      expect(PAPER_GRAIN_SIZE).toBe(PAPER_GRAIN_SIZE_DIRECT);
      expect(PAPER_GRAIN_LIVE_ALPHA).toBe(PAPER_GRAIN_LIVE_ALPHA_DIRECT);
      expect(PAPER_GRAIN_PAUSED_ALPHA).toBe(PAPER_GRAIN_PAUSED_ALPHA_DIRECT);
      expect(generateColdPressPaperGrainPixels).toBe(generateColdPressPaperGrainPixelsDirect);
      expect(generateCssPaperGrainPixels).toBe(generateCssPaperGrainPixelsDirect);
      const renderGroup = chunkGroups.find((group) => group.name === "render-engine");
      expect(renderGroup?.test.test("/src/render/paper-grain-pixels.ts")).toBe(true);
      const paperGrainSrc = readFileSync("src/render/paper-grain.ts", "utf8");
      const paperGrainPixelsSrc = readFileSync("src/render/paper-grain-pixels.ts", "utf8");
      expect(paperGrainSrc.trimEnd().split("\n").length).toBeLessThan(205);
      expect(paperGrainPixelsSrc.trimEnd().split("\n").length).toBeLessThan(180);
      expect(paperGrainPixelsSrc).not.toContain('./paper-grain"');
      expect(paperGrainPixelsSrc).not.toContain("./paper-grain'");
      expect(paperGrainPixelsSrc).not.toContain("pixi.js");

      const groundReactivitySrc = readFileSync("src/render/ground-reactivity.ts", "utf8");
      const groundTuftsSrc = readFileSync("src/render/ground-reactivity-tufts.ts", "utf8");
      expect(groundTuftsSrc.trimEnd().split("\n").length).toBeLessThan(155);
      expect(groundReactivitySrc.trimEnd().split("\n").length).toBeLessThan(220);
      expect(groundTuftsSrc).not.toMatch(/from\s+["']\.\/ground-reactivity["']/);
      expect(groundReactivitySrc).toContain('from "./ground-reactivity-tufts"');
      const matchedTufts = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/ground-reactivity-tufts.ts"));
      expect(matchedTufts?.name).toBe("render-engine");

      expect(CHARACTER_POSE_ATLASES).toBe(CHARACTER_POSE_ATLASES_DIRECT);
      expect(facingToward).toBe(facingTowardDirect);
      expect(dialoguePartner).toBe(dialoguePartnerDirect);
      expect(dialogueFacing).toBe(dialogueFacingDirect);
      expect(selectFaeAnimation).toBe(selectFaeAnimationDirect);
      const animationSrc = readFileSync("src/render/animation.ts", "utf8");
      const animationPosesSrc = readFileSync("src/render/animation-poses.ts", "utf8");
      expect(animationSrc.trimEnd().split("\n").length).toBeLessThan(250);
      expect(animationPosesSrc.trimEnd().split("\n").length).toBeLessThan(115);
      expect(animationPosesSrc).not.toMatch(/from\s+["']\.\/animation["']/);
      expect(animationPosesSrc).not.toContain("pixi.js");
      expect(animationPosesSrc).not.toMatch(/\b(?:document|window)\b/);
      const matchedAnimPoses = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/animation-poses.ts"));
      expect(matchedAnimPoses?.name).toBe("render-engine");

      expect(RESTORATION_ATLAS_ALIAS).toBe(RESTORATION_ATLAS_ALIAS_DIRECT);
      expect(RESTORATION_ATLAS_URL).toBe(RESTORATION_ATLAS_URL_DIRECT);
      expect(scallopedRingPoints(100, 80, 60, 0.5, 8)).toHaveLength(128);
      expect(
        buildRestorationRingBands(
          {
            visible: true, x: 100, y: 80, radius: 60, thickness: 24, alpha: 0.8,
            outerColor: 0xd2a4ef, innerColor: 0x8be2b0, glowRadius: 90, glowAlpha: 0.5,
          },
          0.4,
        ),
      ).toHaveLength(3);
      expect(isDecalLayerVisible(0.01, 0.5)).toBe(true);
      expect(isDecalLayerVisible(0.001, 0.5)).toBe(false);
      const restorationSrc = readFileSync("src/render/restoration.ts", "utf8");
      const restorationGeomSrc = readFileSync("src/render/restoration-geometry.ts", "utf8");
      expect(restorationSrc.trimEnd().split("\n").length).toBeLessThan(265);
      expect(restorationGeomSrc.trimEnd().split("\n").length).toBeLessThan(120);
      expect(restorationGeomSrc).not.toMatch(/from\s+["']\.\/restoration["']/);
      expect(restorationGeomSrc).not.toContain("pixi.js");
      expect(restorationGeomSrc).not.toMatch(/\b(?:document|window)\b/);
      const matchedRestGeom = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/restoration-geometry.ts"));
      expect(matchedRestGeom?.name).toBe("render-engine");

      expect(EMOTE_TEXTURE_KEYS).toBe(EMOTE_TEXTURE_KEYS_DIRECT);
      const emoteTexturesSrc = readFileSync("src/render/emote-textures.ts", "utf8");
      const emoteBubbleSrc = readFileSync("src/render/emote-textures-bubble.ts", "utf8");
      expect(emoteTexturesSrc.trimEnd().split("\n").length).toBeLessThan(180);
      expect(emoteBubbleSrc.trimEnd().split("\n").length).toBeLessThan(185);
      expect(emoteBubbleSrc).not.toMatch(/from\s+["']\.\/emote-textures["']/);
      const matchedEmoteBubble = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/emote-textures-bubble.ts"));
      expect(matchedEmoteBubble?.name).toBe("render-engine");

      expect(RESTORATION_PULSE_TICKS).toBe(RESTORATION_PULSE_TICKS_DIRECT);
      expect(RESTORATION_PETAL_COUNT).toBe(RESTORATION_PETAL_COUNT_DIRECT);
      expect(advanceRestorationPulse).toBe(advanceRestorationPulseDirect);
      const restorationMathSrc = readFileSync("src/render/restoration-math.ts", "utf8");
      const restorationPulseSrc = readFileSync("src/render/restoration-math-pulse.ts", "utf8");
      expect(restorationMathSrc.trimEnd().split("\n").length).toBeLessThan(175);
      expect(restorationPulseSrc.trimEnd().split("\n").length).toBeLessThan(175);
      expect(restorationPulseSrc).not.toMatch(/from\s+["']\.\/restoration-math["']/);
      expect(restorationPulseSrc).not.toContain("pixi.js");
      expect(restorationPulseSrc).not.toMatch(/\b(?:document|window)\b/);
      const matchedRestPulse = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/restoration-math-pulse.ts"));
      expect(matchedRestPulse?.name).toBe("render-engine");

      const entityLayerSrc = readFileSync("src/render/entity-layer.ts", "utf8");
      const entityPartySrc = readFileSync("src/render/entity-layer-party.ts", "utf8");
      expect(entityLayerSrc.trimEnd().split("\n").length).toBeLessThan(220);
      expect(entityPartySrc.trimEnd().split("\n").length).toBeLessThan(145);
      expect(entityPartySrc).not.toMatch(/from\s+["']\.\/entity-layer["']/);
      expect(entityLayerSrc).toContain('from "./entity-layer-party"');
      const matchedEntityParty = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/entity-layer-party.ts"));
      expect(matchedEntityParty?.name).toBe("render-engine");

      // Milestone 568: zero-cycle area-view-props.ts headroom split into render-engine.
      const areaViewSrc = readFileSync("src/render/area-view.ts", "utf8");
      const areaViewPropsSrc = readFileSync("src/render/area-view-props.ts", "utf8");
      expect(areaViewSrc.trimEnd().split("\n").length).toBeLessThan(210);
      expect(areaViewPropsSrc.trimEnd().split("\n").length).toBeLessThan(115);
      expect(areaViewPropsSrc).not.toMatch(/from\s+["']\.\/area-view["']/);
      expect(areaViewSrc).toContain('from "./area-view-props"');
      expect(areaViewSrc).toContain('export type { Rect } from "./area-view-props";');
      const matchedAreaViewProps = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/area-view-props.ts"));
      expect(matchedAreaViewProps?.name).toBe("render-engine");

      // Milestone 582: zero-cycle vfx-textures-ambient.ts headroom split into render-engine.
      const vfxTexturesSrc = readFileSync("src/render/vfx-textures.ts", "utf8");
      const vfxAmbientSrc = readFileSync("src/render/vfx-textures-ambient.ts", "utf8");
      expect(vfxTexturesSrc.trimEnd().split("\n").length).toBeLessThan(150);
      expect(vfxAmbientSrc.trimEnd().split("\n").length).toBeLessThan(165);
      expect(vfxAmbientSrc).not.toMatch(/from\s+["']\.\/vfx-textures["']/);
      expect(vfxTexturesSrc).toContain('from "./vfx-textures-ambient"');
      expect(vfxAmbientSrc).toContain("export function buildSunbeam(");
      expect(vfxAmbientSrc).toContain("export function buildSunburst(");
      expect(vfxAmbientSrc).toContain("export function buildPaperGrain(");
      const matchedVfxAmbient = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/vfx-textures-ambient.ts"));
      expect(matchedVfxAmbient?.name).toBe("render-engine");

      // Milestone 592 / Track E19HM: pure zero-cycle view-projections-hud.ts split.
      expect(computePromptScreenView).toBe(computePromptScreenViewDirect);
      expect(computeNpcChatterScreenAnchor).toBe(computeNpcChatterScreenAnchorDirect);
      expect(computeNoticeMarkViews).toBe(computeNoticeMarkViewsDirect);
      expect(computeDialogueRenderInfo).toBe(computeDialogueRenderInfoDirect);
      const viewProjSrc = readFileSync("src/render/view-projections.ts", "utf8");
      const viewProjHudSrc = readFileSync("src/render/view-projections-hud.ts", "utf8");
      expect(viewProjSrc.trimEnd().split("\n").length).toBeLessThan(195);
      expect(viewProjHudSrc.trimEnd().split("\n").length).toBeLessThan(125);
      expect(viewProjHudSrc).not.toMatch(/from\s+["']\.\/view-projections["']/);
      expect(viewProjHudSrc).not.toContain("pixi.js");
      expect(viewProjHudSrc).not.toMatch(/\b(?:document|window)\b/);
      expect(viewProjSrc).toContain('from "./view-projections-hud"');
      const matchedViewProjHud = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/view-projections-hud.ts"));
      expect(matchedViewProjHud?.name).toBe("render-engine");

      // Milestone 626 / Track E19IA: pure zero-cycle Pixi-free overworld-heal-tints.ts split.
      expect(OVERWORLD_HEAL_BURST_TICKS).toBe(OVERWORLD_HEAL_BURST_TICKS_DIRECT);
      expect(OVERWORLD_HEAL_BURST_POOL_SIZE).toBe(OVERWORLD_HEAL_BURST_POOL_SIZE_DIRECT);
      expect(HEAL_BURST_TINTS).toBe(HEAL_BURST_TINTS_DIRECT);
      const healVfxSrc = readFileSync("src/render/overworld-heal-vfx.ts", "utf8");
      const healTintsSrc = readFileSync("src/render/overworld-heal-tints.ts", "utf8");
      expect(healVfxSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(healTintsSrc.trimEnd().split("\n").length).toBeLessThan(145);
      expect(healTintsSrc).not.toMatch(/from\s+["']\.\/overworld-heal-vfx["']/);
      expect(healTintsSrc).not.toContain("pixi.js");
      expect(healTintsSrc).not.toMatch(/\b(?:document|window)\b/);
      expect(healVfxSrc).toContain('from "./overworld-heal-tints"');
      const matchedHealTints = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/overworld-heal-tints.ts"));
      expect(matchedHealTints?.name).toBe("render-engine");

      // Milestone 638 / Track E19IG: zero-cycle nav-overlay-heatmap.ts headroom split.
      const navOverlaySrc = readFileSync("src/render/nav-overlay.ts", "utf8");
      const navHeatmapSrc = readFileSync("src/render/nav-overlay-heatmap.ts", "utf8");
      expect(navOverlaySrc.trimEnd().split("\n").length).toBeLessThan(230);
      expect(navHeatmapSrc.trimEnd().split("\n").length).toBeLessThan(65);
      expect(navHeatmapSrc).not.toMatch(/from\s+["']\.\/nav-overlay["']/);
      expect(navHeatmapSrc).toContain("export function drawHeatmap(");
      expect(navOverlaySrc).toContain('from "./nav-overlay-heatmap"');
      const matchedNavHeatmap = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/nav-overlay-heatmap.ts"));
      expect(matchedNavHeatmap?.name).toBe("render-engine");

      // Milestone 641 / Track E19II: zero-cycle nav-signposts-ground.ts headroom split.
      expect(drawPathwayGround).toBe(drawPathwayGroundDirect);
      expect(arrowBoardPoints).toBe(arrowBoardPointsDirect);
      expect(pathwaySignature).toBe(pathwaySignatureDirect);
      const navSignpostsSrc = readFileSync("src/render/nav-signposts.ts", "utf8");
      const navSignpostsGroundSrc = readFileSync("src/render/nav-signposts-ground.ts", "utf8");
      expect(navSignpostsSrc.trimEnd().split("\n").length).toBeLessThan(160);
      expect(navSignpostsGroundSrc.trimEnd().split("\n").length).toBeLessThan(160);
      expect(navSignpostsGroundSrc).not.toMatch(/from\s+["']\.\/nav-signposts["']/);
      expect(navSignpostsSrc).toContain('from "./nav-signposts-ground"');
      const matchedNavGround = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/nav-signposts-ground.ts"));
      expect(matchedNavGround?.name).toBe("render-engine");

      // Milestone 644 / Track E19IJ: pure zero-cycle Pixi-free overworld-vfx-puffs.ts split.
      expect(PET_REACTION_DURATION).toBe(PET_REACTION_DURATION_DIRECT);
      expect(PET_SPARKLE_TINTS).toBe(PET_SPARKLE_TINTS_DIRECT);
      expect(LANTERN_MOTE_COUNT_MATH).toBe(LANTERN_MOTE_COUNT_DIRECT);
      expect(LANTERN_MOTE_TINTS).toBe(LANTERN_MOTE_TINTS_DIRECT);
      expect(SURFACE_PUFFS).toBe(SURFACE_PUFFS_DIRECT);
      expect(facingBackVector).toBe(facingBackVectorDirect);
      expect(spawnFootstepPuffs).toBe(spawnFootstepPuffsDirect);
      expect(spawnNpcFootstepPuff).toBe(spawnNpcFootstepPuffDirect);
      expect(computeLanternMoteMath).toBe(computeLanternMoteDirect);
      const vfxMathSrc = readFileSync("src/render/overworld-vfx-math.ts", "utf8");
      const vfxPuffsSrc = readFileSync("src/render/overworld-vfx-puffs.ts", "utf8");
      expect(vfxMathSrc.trimEnd().split("\n").length).toBeLessThan(135);
      expect(vfxPuffsSrc.trimEnd().split("\n").length).toBeLessThan(160);
      expect(vfxPuffsSrc).not.toMatch(/from\s+["']\.\/overworld-vfx-math["']/);
      expect(vfxPuffsSrc).not.toContain("pixi.js");
      expect(vfxPuffsSrc).not.toMatch(/\b(?:document|window|HTMLElement)\b/);
      expect(vfxMathSrc).toContain('from "./overworld-vfx-puffs"');
      const matchedVfxPuffs = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/render/overworld-vfx-puffs.ts"));
      expect(matchedVfxPuffs?.name).toBe("render-engine");
    },
  );

  it("includes all 4 pettable animal companions in staggered nap Zzz emotes & snooze poses", () => {
    const base = stateFor("park");
    const makeMember = (id: string, x: number, y: number, stillTicks: number) => ({
      id, xp: 0, x, y, facing: "down" as const,
      motion: { distance: 0, moving: false }, stillTicks, trail: [],
    });
    const fullPartyState: State = {
      ...base,
      tick: 320,
      party: [
        makeMember("maddie", 400, 420, 260),
        makeMember("sue", 450, 420, 260),
        makeMember("pond-pup", 500, 420, 260),
        makeMember("jordan", 550, 420, 260),
        makeMember("acorn-squirrel", 600, 420, 260),
        makeMember("ribbon-bunny", 650, 420, 260),
      ],
    };

    const inputs = computeOverworldEmoteInputs(world, fullPartyState, [], undefined, 1);
    const napIds = inputs.nappingMembers.map((m) => m.id);
    expect(napIds).toEqual(["maddie", "pond-pup", "acorn-squirrel", "ribbon-bunny"]);
    expect(napIds.every((id) => PETTABLE_IDS.has(id))).toBe(true);
    expect(napIds).not.toContain("sue");
    expect(napIds).not.toContain("jordan");

    const liveEmotes = evaluateOverworldEmotes({
      areaId: "park", tick: 320, player: fullPartyState.player, dialogueOpen: false,
      roamers: [], calmedCritters: [], nappingMembers: inputs.nappingMembers, reducedMotion: false,
    });
    expect(liveEmotes).toHaveLength(4);
    expect(liveEmotes.every((e) => e.texture === "emoteZzz")).toBe(true);
    // Distinct staggered bubble cycles across indices (rotations/scales differ across pets).
    expect(new Set(liveEmotes.map((e) => e.rotation.toFixed(4))).size).toBe(4);

    const rmEmotes = evaluateOverworldEmotes({
      areaId: "park", tick: 320, player: fullPartyState.player, dialogueOpen: false,
      roamers: [], calmedCritters: [], nappingMembers: inputs.nappingMembers, reducedMotion: true,
    });
    expect(rmEmotes).toHaveLength(4);
    for (const e of rmEmotes) {
      expect(e.texture).toBe("emoteZzz");
      expect(e.rotation).toBe(0);
      expect(e.scale).toBe(0.66);
      expect(e.alpha).toBe(0.85);
    }

    // Awake pets (< 240 ticks) emit zero nap Zzz bubbles.
    const awakeInputs = computeOverworldEmoteInputs(
      world,
      { ...fullPartyState, party: fullPartyState.party.map((m) => ({ ...m, stillTicks: 239 })) },
      [], undefined, 1,
    );
    expect(
      evaluateOverworldEmotes({
        areaId: "park", tick: 320, player: fullPartyState.player, dialogueOpen: false,
        roamers: [], calmedCritters: [], nappingMembers: awakeInputs.nappingMembers,
      }),
    ).toEqual([]);

    // Cozy snooze pose applies strictly to adopted Sanctuary pets at stillTicks >= 240.
    for (const id of ["pond-pup", "acorn-squirrel", "ribbon-bunny"]) {
      expect(animalCompanionNapPose(id, 239, 320, false)).toBeNull();
      const rmPose = animalCompanionNapPose(id, 240, 320, true);
      expect(rmPose).toEqual({ offsetX: 0, offsetY: 2.5, scaleX: 1.04, scaleY: 0.94, rotation: 0 });
      const livePoseA = animalCompanionNapPose(id, 260, 10, false);
      const livePoseB = animalCompanionNapPose(id, 260, 40, false);
      expect(livePoseA).not.toBeNull();
      expect(livePoseB).not.toBeNull();
      expect(livePoseA?.rotation).toBe(0);
      expect(livePoseB?.rotation).toBe(0);
      expect(livePoseA?.offsetY).not.toBe(livePoseB?.offsetY);
      expect(livePoseA?.scaleX).toBeGreaterThan(1);
      expect(livePoseA?.scaleY).toBeLessThan(1);
    }
    for (const excluded of ["maddie", "sue", "jordan", "unknown-pet"]) {
      expect(animalCompanionNapPose(excluded, 300, 320, false)).toBeNull();
      expect(animalCompanionNapPose(excluded, 300, 320, true)).toBeNull();
    }

    const glintsSrc = readFileSync("src/render/overworld-vfx-glints.ts", "utf8");
    const emotesSrc = readFileSync("src/render/overworld-emotes.ts", "utf8");
    const idleSrc = readFileSync("src/render/companion-weather-idle.ts", "utf8");
    const partySrc = readFileSync("src/render/entity-party-render.ts", "utf8");
    expect(glintsSrc.trimEnd().split("\n").length).toBeLessThan(228);
    expect(emotesSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(160);
    expect(idleSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(partySrc.trimEnd().split("\n").length).toBeLessThan(144);
    for (const src of [glintsSrc, emotesSrc, idleSrc, partySrc]) {
      expect(src.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    }
    expect(emotesSrc).toContain('member.id === "maddie" && member.stillTicks >= 240');
    expect(partySrc).toContain("animalCompanionNapPose(");
    expect(partySrc).toContain("napPose === null &&");
  });

  it("whole-party cozy rest ambient motes envelope Fae and up to 3 companions (M651)", () => {
    const fae = { x: 845, y: 555 };
    const companions = [
      { x: 803, y: 577 },
      { x: 887, y: 575 },
      { x: 925, y: 581 },
      { x: 960, y: 585 },
    ];

    expect(REST_AMBIENT_MOTE_COUNT).toBe(6);
    expect(REST_COMPANION_MOTE_COUNT).toBe(2);
    expect(MAX_REST_COMPANIONS).toBe(3);

    // Solo (omitted or empty) stays strictly 6 motes, bit-for-bit identical.
    const soloOmitted = computeRestingAmbientMotes(fae, "town", 48, false);
    const soloEmpty = computeRestingAmbientMotes(fae, "town", 48, false, []);
    expect(soloOmitted).toHaveLength(6);
    expect(soloEmpty).toEqual(soloOmitted);

    // 1..3 companions emit 6 + 2*N motes; >= 4 companions cap cleanly at 12 (<= 32 pool).
    const three = companions.slice(0, 3);
    expect(computeRestingAmbientMotes(fae, "town", 48, false, companions.slice(0, 1)))
      .toHaveLength(8);
    expect(computeRestingAmbientMotes(fae, "town", 48, false, companions.slice(0, 2)))
      .toHaveLength(10);
    const fullPartyTown = computeRestingAmbientMotes(fae, "town", 48, false, three);
    const overCapTown = computeRestingAmbientMotes(fae, "town", 48, false, companions);
    expect(fullPartyTown).toHaveLength(12);
    expect(overCapTown).toEqual(fullPartyTown);

    // Alpine biome emits steam mistWisps for both Fae and seated companions (no hearts).
    const alpineParty = computeRestingAmbientMotes(fae, "alpine", 48, false, three);
    expect(alpineParty).toHaveLength(12);
    expect(alpineParty.filter((m) => m.sprite === "mistWisp")).toHaveLength(5);
    expect(alpineParty.filter((m) => m.sprite === "sparkle")).toHaveLength(6);
    expect(alpineParty.filter((m) => m.sprite === "softGlow")).toHaveLength(1);
    expect(alpineParty.filter((m) => m.sprite === "heart")).toHaveLength(0);

    // Non-alpine biome emits warm hearts for both Fae and seated companions.
    expect(fullPartyTown.filter((m) => m.sprite === "heart")).toHaveLength(5);
    expect(fullPartyTown.filter((m) => m.sprite === "mistWisp")).toHaveLength(0);

    // Reduced Motion keeps strict rotation === 0 and tick-invariant coordinates for all 12 motes.
    const rmTickA = computeRestingAmbientMotes(fae, "alpine", 12, true, three);
    const rmTickB = computeRestingAmbientMotes(fae, "alpine", 240, true, three);
    expect(rmTickA).toHaveLength(12);
    expect(rmTickA).toEqual(rmTickB);
    for (const mote of rmTickA) {
      expect(mote.rotation).toBe(0);
    }

    // Companion motes stay centered around each companion's unobstructed perimeter (-28 / +28).
    const companionMotes = rmTickA.slice(6);
    expect(companionMotes).toHaveLength(6);
    for (let i = 0; i < 3; i += 1) {
      const c = companions[i];
      const sparkle = companionMotes[i * 2];
      const wisp = companionMotes[i * 2 + 1];
      expect(c).toBeDefined();
      expect(sparkle?.sprite).toBe("sparkle");
      expect(wisp?.sprite).toBe("mistWisp");
      expect(sparkle?.x).toBe((c?.x ?? 0) - 28);
      expect(wisp?.x).toBe((c?.x ?? 0) + 28);
    }

    const restVfxSrc = readFileSync("src/render/overworld-rest-vfx.ts", "utf8");
    const effectsSrc = readFileSync("src/render/overworld-effects.ts", "utf8");
    expect(restVfxSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(restVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(effectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(effectsSrc).toContain(
      "restingAnchor.point, restingAnchor.biome, state.tick, reducedMotion, state.party,",
    );
  });
});
