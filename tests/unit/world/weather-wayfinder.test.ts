import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chunkGroups } from "../../../vite.config";
import {
  formatRestPartySubtitle,
  restPartyCastIds,
} from "../../../src/ui/rest-plaque";
import { loadContent } from "../../../src/content/load";
import {
  STAR_GEM_VARIABLES,
  arcadeView,
  battleWeatherResonance,
  bedStage,
  blankInput,
  claimStarterSeeds,
  createState,
  critterFieldNote,
  evaluateWorldAtlas,
  fishWeatherBonus,
  gardenBeds,
  gardenDewBonusForWeather,
  landAtlasSummaries,
  newFish,
  pickFishCatch,
  plantSeed,
  restSpotsForArea,
  setInkVariables,
  startBattle,
  stepArcade,
  stepFish,
  trackForArea,
  trackTitles,
  waterBed,
  type Battle,
  type FishGame,
  type State,
} from "../../../src/core";
import { applyPlainSnack } from "../../../src/core/battle-assists";
import { resolveCritterCheck } from "../../../src/core/battle-view";
import { newClaw } from "../../../src/core/claw";
import { MAP_LANDMARK_SPECS, resolveMapLandmarks } from "../../../src/core/map-landmarks";
import {
  MAP_MAX_ZOOM,
  MAP_WORLD_HEIGHT,
  MAP_WORLD_WIDTH,
  centerMapViewportOn,
  clampMapViewport,
  fitMapViewport,
  minMapZoom,
  panMapViewport,
  pinchZoomFactor,
  pointerDistance,
  zoomMapViewportAt,
} from "../../../src/core/map-viewport";
import {
  areaWayfinderEdges,
  findAreaRoute,
  polygonCentroid,
  resolveWayfinder,
  resolveWayfinderObjective,
} from "../../../src/core/wayfinder";
import * as wayfinderAnchorsMod from "../../../src/core/wayfinder-anchors";
import * as wayfinderGraphMod from "../../../src/core/wayfinder-graph";
import {
  COZY_WEATHER_MODES,
  PHOTO_WEATHER_CYCLE,
  WEATHER_CYCLE_TICKS,
  isCozyWeatherMode,
  weatherBiomeForArea,
  weatherForArea,
  weatherLabel,
  type CozyWeatherKind,
  type CozyWeatherMode,
} from "../../../src/core/weather";
import {
  COZY_WEATHER_MODES as COZY_WEATHER_MODES_DIRECT,
  PHOTO_WEATHER_CYCLE as PHOTO_WEATHER_CYCLE_DIRECT,
  WEATHER_CYCLE_TICKS as WEATHER_CYCLE_TICKS_DIRECT,
} from "../../../src/core/weather-specs";
import {
  gamepadFrame,
  gamepadWayfinderPressed,
  type StandardGamepad,
} from "../../../src/platform/gamepad";
import type { PreferenceAdapter } from "../../../src/platform/preference-store";
import {
  WAYFINDER_PREF_KEY,
  createWayfinderPrefController,
  parseWayfinderPref,
  serializeWayfinderPref,
  type WayfinderPreference,
} from "../../../src/platform/wayfinder-pref";
import {
  WEATHER_PREF_KEY,
  createWeatherPrefsController,
  parseCozyWeatherMode,
  serializeCozyWeatherMode,
} from "../../../src/platform/weather-prefs";
import { evaluateAtmosphere } from "../../../src/render/atmosphere-recipes";
import {
  SKY_PLAY_CYCLE_TICKS,
  SKY_PLAY_WINDOW_TICKS,
  companionSkyReactionKind,
  companionWeatherIdleReaction,
  resolveCompanionSkyWeather,
} from "../../../src/render/companion-weather-idle";
import {
  GUIDING_BUTTERFLY_DURATION_MS,
  GUIDING_BUTTERFLY_MAX_REACH,
  GUIDING_BUTTERFLY_REDUCED_REACH,
  computeButterflyDestination,
  sampleGuidingButterfly,
  type GuidingButterflyFlight,
} from "../../../src/render/guiding-butterfly";
import {
  HEAL_BURST_TINTS,
  computeOverworldHealBurst,
  type HealBurstParticle,
} from "../../../src/render/overworld-heal-vfx";
import {
  TOOL_BURST_TICKS,
  TOOL_BURST_TINTS,
  emitToolBurst,
  isToolBurstKind,
} from "../../../src/render/overworld-tool-vfx";
import { storyTimeOfDay } from "../../../src/render/time-of-day";
import { RAINBOW_ARC_TINTS, evaluateWeatherParticles } from "../../../src/render/weather-particles";
import {
  RAINBOW_ARC_TINTS as RAINBOW_ARC_TINTS_DIRECT,
} from "../../../src/render/weather-particles-rain";
import { evaluateBattleWeather } from "../../../src/render/battle-weather";
import {
  addBattleSunshower,
  type BattleWeatherParticle,
} from "../../../src/render/battle-weather-rain";
import {
  VISITED_AREAS_STORAGE_KEY,
  createVisitedAreasController,
  readVisitedAreas,
  recordVisitedArea,
  resetVisitedAreas,
  writeVisitedAreas,
  type VisitedAreasStorage,
} from "../../../src/platform/visited-areas";
import { PETTABLE_IDS } from "../../../src/core/rest";
import { performOverworldConfirm } from "../../../src/shell/feedback";
import { createAreaBannerTracker } from "../../../src/shell/overworld-postcards";
import { createAreaBanner, formatAreaFirstVisitLabel } from "../../../src/ui/area-banner";
import {
  AREA_STAR_GEM_VARS,
  areaBannerTagTooltip,
  areaBannerTheme,
  areaCritterMastery,
} from "../../../src/ui/area-banner-theme";
import { hudHintKeys } from "../../../src/ui/hud-hints";
import { fieldNoteBlurb } from "../../../src/ui/journal-field-note-data";
import {
  weatherEmblemMarkup,
  weatherFishForecastNote,
} from "../../../src/ui/journal-weather";
import {
  weatherFishForecastNote as weatherFishForecastNoteDirect,
} from "../../../src/ui/journal-weather-art";
import {
  WORLD_ATLAS_COMPASS_MARKUP,
  filterWorldAtlasEntries,
  formatExploredAtlasCount,
  stepWorldAtlasFilter,
  worldAtlasFilterOrder,
} from "../../../src/ui/journal-world-atlas";
import {
  formatMaddieRouteStopsBadge as formatMaddieRouteStopsBadgeDirect,
  maddieHintPortraitExpression as maddieHintPortraitExpressionDirect,
} from "../../../src/ui/maddie-hint-icons";
import {
  formatMaddieRouteStopsBadge,
  maddieHintPortraitExpression,
} from "../../../src/ui/maddie-hint";
import {
  formatLandPinAriaLabel,
  formatLandmarkPinAriaLabel,
} from "../../../src/ui/map-fullscreen-layers";
import {
  createInspectorExploreStatus,
  evaluateLandExploration,
  formatFullscreenExploredChip,
  resolveLandmarkVisitStatus,
} from "../../../src/ui/map-fullscreen-polish";

const { world, fixtures } = loadContent();
const rawNewGame = fixtures["new-game"];
if (rawNewGame === undefined) throw new Error("new-game fixture missing");
const newGameFixture = rawNewGame;

function makeState(options?: {
  area?: string;
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  finale?: State["finale"];
}): State {
  const base = createState(world, newGameFixture);
  const area = options?.area ?? base.area;
  const targetArea = world.areas[area];
  const firstSpawn = targetArea !== undefined ? Object.values(targetArea.spawns)[0] : undefined;
  const player = firstSpawn !== undefined ? { x: firstSpawn.x, y: firstSpawn.y } : base.player;
  const ink =
    options?.variables !== undefined ? setInkVariables(base.ink, options.variables) : base.ink;
  const critters: State["critters"] = { ...base.critters };
  if (options?.critters !== undefined) {
    for (const [id, mood] of Object.entries(options.critters)) {
      if (mood !== undefined) critters[id] = mood;
    }
  }
  return { ...base, area, player, ink, critters, finale: options?.finale ?? null };
}

describe("wayfinder routing, objective progression, and guiding butterfly", () => {
  it("computes centroids, gated door/transit edges, and shortest BFS routes", () => {
    expect(polygonCentroid([])).toEqual({ x: 0, y: 0 });
    expect(
      polygonCentroid([
        [0, 0],
        [100, 0],
        [100, 60],
        [0, 60],
      ]),
    ).toEqual({ x: 50, y: 30 });

    const freshPlaza = makeState({ area: "plaza" });
    const freshTargets = areaWayfinderEdges(world, freshPlaza, "plaza").map((e) => e.to);
    expect(freshTargets).not.toContain("lane");
    expect(freshTargets).not.toContain("arcade");
    expect(findAreaRoute(world, freshPlaza, "plaza", "bay")).toBeNull();
    expect(findAreaRoute(world, freshPlaza, "plaza", "enchanted")).toBeNull();

    const onFoot = findAreaRoute(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true } }),
      "plaza",
      "bay",
    );
    expect(onFoot?.path).toEqual(["plaza", "lane", "crossing", "boardwalk", "bay"]);
    expect(onFoot?.firstEdge?.kind).toBe("door");

    const byBus = findAreaRoute(
      world,
      makeState({ area: "plaza", variables: { bay_road_open: true, visited_bay: true } }),
      "plaza",
      "bay",
    );
    expect(byBus?.path).toEqual(["plaza", "bay"]);
    expect(byBus?.firstEdge?.kind).toBe("transit");

    // All 54 playable areas route to and from plaza when story flags unlock
    const playable = Object.keys(world.areas).filter((id) => id !== "harness");
    expect(playable).toHaveLength(54);
    const unlocked = makeState({
      area: "plaza",
      variables: {
        dreaming: true,
        hall_pass: true,
        club_open: true,
        bay_road_open: true,
        visited_bay: true,
        sue_joined: true,
        bluebird_calmed: true,
        bay_trail_open: true,
        gull_calmed: true,
        visited_pass: true,
        rode_bus: true,
        has_lantern: true,
        found_old_trail: true,
        lodge_open: true,
        jordan_joined: true,
        clubhouse_claimed: true,
        story_time: true,
        pe_time: true,
        music_time: true,
        art_open: true,
        recess: true,
        stash_found: true,
        seal_open: true,
        mill_gears_solved: true,
        root_labyrinth_solved: true,
        canopy_lock_solved: true,
        starlight_nexus_cleared: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
        island_shells_solved: true,
        grotto_entry_solved: true,
        grotto_vault_solved: true,
      },
      critters: { "lodge-keeper": "calm" },
    });
    for (const id of playable) {
      expect(findAreaRoute(world, unlocked, "plaza", id), `plaza->${id}`).not.toBeNull();
      expect(findAreaRoute(world, unlocked, id, "plaza"), `${id}->plaza`).not.toBeNull();
    }
  });

  it("resolves story milestones, nearest post-finale gem, completion, and Milo secrecy", () => {
    const stages: readonly {
      label: string;
      state: State;
      area: string;
      hint: string;
      preReveal: boolean;
    }[] = [
      {
        label: "bedroom",
        state: makeState({ area: "bedroom" }),
        area: "kitchen",
        hint: "pancakes",
        preReveal: true,
      },
      {
        label: "fountain",
        state: makeState({ area: "kitchen", variables: { ate_breakfast: true } }),
        area: "plaza",
        hint: "fountain",
        preReveal: true,
      },
      {
        label: "school",
        state: makeState({
          area: "plaza",
          variables: { ate_breakfast: true },
          critters: { "fountain-frog": "calm" },
        }),
        area: "school",
        hint: "school hallway",
        preReveal: true,
      },
      {
        label: "bay",
        state: makeState({ area: "plaza", variables: { bay_road_open: true } }),
        area: "bay",
        hint: "Bubblegum Bay",
        preReveal: true,
      },
      {
        label: "trail",
        state: makeState({ area: "bay", variables: { bay_trail_open: true } }),
        area: "trail",
        hint: "Lookout Gull",
        preReveal: true,
      },
      {
        label: "pass",
        state: makeState({ area: "pass", variables: { visited_pass: true, jordan_joined: true } }),
        area: "pass",
        hint: "Hiker Hamster",
        preReveal: true,
      },
      {
        label: "woods",
        state: makeState({ area: "pass", variables: { has_lantern: true, found_old_trail: true } }),
        area: "woods",
        hint: "Whispering Woods",
        preReveal: true,
      },
      {
        label: "mist",
        state: makeState({
          area: "mist",
          variables: { recess: true, stash_found: true, found_mist_way: true },
        }),
        area: "mist",
        hint: "unseal",
        preReveal: true,
      },
      {
        label: "enchanted",
        state: makeState({ area: "enchanted", variables: { seal_open: true, heard_wish: true } }),
        area: "enchanted",
        hint: "Ancient Tree",
        preReveal: true,
      },
      {
        label: "sanctuary",
        state: makeState({
          area: "enchanted",
          variables: { heard_wish: true, milo_revealed: true },
        }),
        area: "sanctuary",
        hint: "Wildlife Sanctuary",
        preReveal: false,
      },
      {
        label: "morning",
        state: makeState({ area: "kitchen", finale: "morning" }),
        area: "kitchen",
        hint: "Milo",
        preReveal: false,
      },
    ];
    for (const stage of stages) {
      const obj = resolveWayfinderObjective(world, stage.state);
      expect(obj.area, stage.label).toBe(stage.area);
      expect(obj.maddieHint, stage.label).toContain(stage.hint);
      if (stage.preReveal) {
        expect(obj.maddieHint.toLowerCase(), stage.label).not.toContain("milo");
        expect(obj.label.toLowerCase(), stage.label).not.toContain("milo");
      }
    }

    // Nearest reachable Star Gem tie-breaking
    const inPassTie = makeState({
      area: "pass",
      variables: { festival_toast_done: true, has_lantern: true, gem_pass: true },
    });
    expect(resolveWayfinderObjective(world, inPassTie).area).toBe("trail");

    // 100% Complete
    const allGems = Object.fromEntries(STAR_GEM_VARIABLES.map((g) => [g, true]));
    const done = resolveWayfinder(
      world,
      makeState({
        area: "cafe",
        variables: { festival_toast_done: true, gem_reward_all: true, ...allGems },
      }),
    );
    expect(done.complete).toBe(true);
    expect(done.via).toBe("complete");

    // Unreachable degrades cleanly
    const stuck = resolveWayfinder(
      world,
      makeState({ area: "school", variables: { ate_breakfast: true } }),
    );
    expect(stuck.via).toBe("unreachable");
    expect(stuck.reachable).toBe(false);
  });

  it("samples guiding butterfly arcs, persists prefs, and handles gamepad chords", async () => {
    const flight: GuidingButterflyFlight = {
      origin: { x: 100, y: 400 },
      target: { x: 900, y: 400 },
      area: "plaza",
      targetArea: "bay",
      complete: false,
      startMs: 1000,
      durationMs: GUIDING_BUTTERFLY_DURATION_MS,
    };
    expect(computeButterflyDestination(flight.origin, flight.target, false).x).toBeCloseTo(
      100 + GUIDING_BUTTERFLY_MAX_REACH,
      5,
    );
    expect(sampleGuidingButterfly(flight, 999, false).active).toBe(false);
    const mid = sampleGuidingButterfly(flight, 2160, false);
    expect(mid.active).toBe(true);
    expect(mid.y).toBeLessThan(380);

    const rmA = sampleGuidingButterfly(flight, 1400, true);
    const rmB = sampleGuidingButterfly(flight, 3200, true);
    expect(rmA.x).toBeCloseTo(100 + GUIDING_BUTTERFLY_REDUCED_REACH, 5);
    expect(rmA.x).toBe(rmB.x);
    expect(rmA.wingScaleX).toBe(1);

    // Persisted wayfinder preference
    expect(WAYFINDER_PREF_KEY).toBe("cloverhollow-wayfinder");
    expect(parseWayfinderPref(null)).toBe("on");
    expect(parseWayfinderPref(serializeWayfinderPref("off"))).toBe("off");
    const backing = new Map<string, string>();
    const adapter: PreferenceAdapter = {
      get: async (k) => backing.get(k) ?? null,
      set: async (k, v) => {
        backing.set(k, v);
      },
    };
    const ctrl = createWayfinderPrefController(adapter, { syncDom: false });
    await ctrl.ready;
    const seen: WayfinderPreference[] = [];
    ctrl.subscribe((p) => seen.push(p));
    expect(ctrl.toggle()).toBe("off");
    expect(seen).toEqual(["off"]);

    // Gamepad chord LB+Y suppresses menu/lasso while triggering wayfinder
    const makePad = (pressed: readonly number[]): StandardGamepad => ({
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: pressed.includes(i),
        value: pressed.includes(i) ? 1 : 0,
      })),
    });
    expect(gamepadWayfinderPressed([makePad([11])])).toBe(true);
    expect(gamepadWayfinderPressed([makePad([4, 3])])).toBe(true);
    const chord = gamepadFrame([makePad([4, 3])]);
    expect(chord.menu).toBe(false);
    expect(chord.lasso).toBeUndefined();
    expect(hudHintKeys("keyboard").askMaddie).toBe("H");
    expect(hudHintKeys("gamepad").askMaddie).toBe("R3");
  });

  it(
    "evaluates Ask Maddie wayfinder-ping VFX, expression, route stops, and hover pause",
    () => {
    // Reference-identical re-exports from maddie-hint-icons -> maddie-hint
    expect(maddieHintPortraitExpression).toBe(maddieHintPortraitExpressionDirect);
    expect(formatMaddieRouteStopsBadge).toBe(formatMaddieRouteStopsBadgeDirect);

    // Expression-reactive Maddie medallion: determined on 2+ stops, happy nearby or complete
    expect(maddieHintPortraitExpression(undefined)).toBe("happy");
    expect(maddieHintPortraitExpression([])).toBe("happy");
    expect(maddieHintPortraitExpression(["Cloverhollow Plaza"])).toBe("happy");
    expect(maddieHintPortraitExpression(["Cloverhollow Plaza", "   "])).toBe("happy");
    expect(maddieHintPortraitExpression(["Bedroom", "Kitchen"])).toBe("determined");
    expect(maddieHintPortraitExpression(["Plaza", "Lane", "Crossing", "Bay"])).toBe("determined");
    expect(maddieHintPortraitExpression(["Bedroom", "Kitchen"], true)).toBe("happy");

    // Route distance badge formatting
    expect(formatMaddieRouteStopsBadge(undefined)).toBe("★ Right Here");
    expect(formatMaddieRouteStopsBadge(["Cloverhollow Plaza"])).toBe("★ Right Here");
    expect(formatMaddieRouteStopsBadge(["Bedroom", "Kitchen"])).toBe("1 Stop");
    expect(formatMaddieRouteStopsBadge(["Plaza", "Lane", "Crossing", "Bay"])).toBe("3 Stops");
    expect(formatMaddieRouteStopsBadge(["Bedroom", "Kitchen"], true)).toBe("★ All Done!");
    expect(formatMaddieRouteStopsBadge(undefined, true)).toBe("★ All Done!");

    // Golden butterfly-dust "wayfinder-ping" pooled watercolor burst VFX
    expect(isToolBurstKind("wayfinder-ping")).toBe(true);
    expect(TOOL_BURST_TINTS["wayfinder-ping"]).toEqual([
      0xffe478, 0xffd084, 0x9fd8ff, 0x9be8be, 0xfff5c4,
    ]);
    expect(HEAL_BURST_TINTS["wayfinder-ping"]).toEqual(TOOL_BURST_TINTS["wayfinder-ping"]);

    const anchor = { x: 520, y: 380 };
    const direct: HealBurstParticle[] = [];
    emitToolBurst(direct, anchor, 8, "wayfinder-ping", false);
    const viaHeal = computeOverworldHealBurst([anchor], 8, "wayfinder-ping", false);
    expect(viaHeal).toEqual(direct);
    expect(viaHeal).toHaveLength(8);
    expect(viaHeal.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
    expect(viaHeal.filter((p) => p.sprite === "energyRing")).toHaveLength(1);
    expect(viaHeal.filter((p) => p.sprite === "sparkle")).toHaveLength(5);
    expect(viaHeal.filter((p) => p.sprite === "heart")).toHaveLength(1);

    // Out-of-range ticks emit 0 particles; Reduced Motion stays static & rotation === 0
    expect(computeOverworldHealBurst([anchor], -1, "wayfinder-ping", false)).toEqual([]);
    expect(computeOverworldHealBurst([anchor], TOOL_BURST_TICKS, "wayfinder-ping", false)).toEqual(
      [],
    );
    const rmEarly = computeOverworldHealBurst([anchor], 4, "wayfinder-ping", true);
    const rmMid = computeOverworldHealBurst([anchor], 16, "wayfinder-ping", true);
    expect(rmEarly).toHaveLength(8);
    expect(rmEarly.every((p) => p.rotation === 0)).toBe(true);
    expect(rmEarly.map((p) => [p.sprite, p.x, p.y, p.scale])).toEqual(
      rmMid.map((p) => [p.sprite, p.x, p.y, p.scale]),
    );

    // Purity, line-count budgets, controller wiring, and CSS WCAG 2.2.1 / forced-colors gates
    const toolVfxSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
    const healVfxSrc = readFileSync("src/render/overworld-heal-vfx.ts", "utf8");
    const iconsSrc = readFileSync("src/ui/maddie-hint-icons.ts", "utf8");
    const hintSrc = readFileSync("src/ui/maddie-hint.ts", "utf8");
    const ctrlSrc = readFileSync("src/ui/maddie-hint-controller.ts", "utf8");
    const hintCss = readFileSync("src/ui/maddie-hint.css", "utf8");
    expect(toolVfxSrc).not.toContain("pixi.js");
    expect(toolVfxSrc).not.toContain("document");
    expect(toolVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(180);
    expect(healVfxSrc.trimEnd().split("\n").length).toBeLessThan(265);
    expect(iconsSrc.trimEnd().split("\n").length).toBeLessThan(195);
    expect(hintSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(325);
    expect(ctrlSrc).toContain('deps.view.triggerHealBurst?.("wayfinder-ping", burstAnchor)');
    expect(ctrlSrc).toContain("complete: result.complete");
    expect(hintSrc).toContain('bubble.addEventListener("mouseenter"');
    expect(hintSrc).toContain('bubble.addEventListener("mouseleave"');
    expect(hintSrc).toContain('bubble.addEventListener("focusin"');
    expect(hintSrc).toContain('bubble.addEventListener("focusout"');
    expect(hintCss).toContain(".maddie-hint-stops");
    expect(hintCss).toContain(".maddie-hint-stops.is-here");
    expect(hintCss).toContain(".maddie-hint.is-paused .maddie-hint-timer-fill");
    expect(hintCss).toContain("animation-play-state: paused");
    expect(hintCss).toContain("@media (forced-colors: active)");
    expect(hintCss).toContain("#6b9e56");
    expect(hintCss).toContain("-webkit-touch-callout: none");
    expect(hintCss).toContain("prefers-reduced-motion: reduce");
    expect(hintCss).toContain('data-reduced-motion="on"');
  });
});

describe("cozy weather schedules, time-of-day lighting, and gameplay synergies", () => {
  it("shelters interiors, runs biome cycles, evaluates particles, and persists prefs", async () => {
    expect(WEATHER_CYCLE_TICKS).toBe(3600);
    expect(weatherBiomeForArea("plaza")).toBe("town");
    expect(weatherBiomeForArea("bay")).toBe("coast");
    expect(weatherBiomeForArea("pass")).toBe("alpine");
    expect(weatherBiomeForArea("woods")).toBe("woods");
    expect(weatherBiomeForArea("enchanted")).toBe("enchanted");
    expect(weatherBiomeForArea("bedroom")).toBe("indoor");
    expect(weatherBiomeForArea("harness")).toBe("indoor");

    for (const mode of COZY_WEATHER_MODES) {
      const indoor = weatherForArea("bedroom", WEATHER_CYCLE_TICKS, mode);
      expect(indoor.kind).toBe("clear");
      expect(indoor.hasRainbow).toBe(false);
      expect(weatherEmblemMarkup(mode)).not.toContain("<text");
    }

    const cycleAt = (area: string, idx: number): CozyWeatherKind =>
      weatherForArea(area, idx * WEATHER_CYCLE_TICKS + 12, "auto").kind;
    expect([0, 1, 2, 3].map((i) => cycleAt("plaza", i))).toEqual([
      "clear",
      "breeze-petals",
      "sunshower",
      "twilight-fireflies",
    ]);
    expect([0, 1, 2, 3].map((i) => cycleAt("pass", i))).toEqual([
      "clear",
      "snow-flurry",
      "breeze-petals",
      "twilight-fireflies",
    ]);
    expect(weatherLabel("sunshower")).toBe("Rainbow Sunshower");
    expect(isCozyWeatherMode("sunshower")).toBe(true);
    expect(isCozyWeatherMode("hurricane")).toBe(false);

    // Weather particles & reducedMotion tick-invariance
    const sunshower = evaluateWeatherParticles("sunshower", 1750, 1100, 120, false);
    expect(sunshower).toHaveLength(42);
    expect(
      new Set(sunshower.filter((p) => p.layer === "emissive").map((p) => p.tint)),
    ).toEqual(new Set(RAINBOW_ARC_TINTS));
    const rmA = evaluateWeatherParticles("snow-flurry", 1750, 1100, 0, true);
    const rmB = evaluateWeatherParticles("snow-flurry", 1750, 1100, 720, true);
    expect(rmA).toEqual(rmB);
    expect(rmA.every((p) => p.rotation === 0)).toBe(true);
    const baseAtm = evaluateAtmosphere("plaza", 1750, 1100, 60);
    expect(evaluateAtmosphere("plaza", 1750, 1100, 60, { weather: "sunshower" })).toHaveLength(
      baseAtm.length + 42,
    );

    // Weather prefs controller
    expect(parseCozyWeatherMode(null)).toBe("clear");
    expect(parseCozyWeatherMode(serializeCozyWeatherMode("snow-flurry"))).toBe("snow-flurry");
    const store = new Map<string, string>();
    const ctrl = createWeatherPrefsController(
      {
        get: async (k) => store.get(k) ?? null,
        set: async (k, v) => {
          store.set(k, v);
        },
      },
      { syncDom: false },
    );
    await ctrl.ready;
    const seen: CozyWeatherMode[] = [];
    ctrl.subscribe((m) => seen.push(m));
    ctrl.set("sunshower");
    await new Promise((r) => setTimeout(r, 0));
    expect(seen).toEqual(["sunshower"]);
    expect(store.get(WEATHER_PREF_KEY)).toBe(serializeCozyWeatherMode("sunshower"));
  });

  it("drives storyTimeOfDay across morning, day, golden-hour, twilight, and sunrise", () => {
    expect(storyTimeOfDay(world, makeState({ area: "bedroom" })).phase).toBe("morning");
    expect(storyTimeOfDay(world, makeState({ area: "plaza" })).phase).toBe("day");
    const lanternPlaza: State = {
      ...makeState({ area: "plaza", variables: { has_lantern: true } }),
      lantern: true,
    };
    expect(storyTimeOfDay(world, lanternPlaza).phase).toBe("day");
    const clawArcade: State = {
      ...makeState({ area: "arcade", variables: { has_lantern: true } }),
      arcade: newClaw(world.arcade.claw),
    };
    expect(storyTimeOfDay(world, clawArcade).phase).toBe("day");
    expect(
      storyTimeOfDay(world, makeState({ area: "plaza", variables: { has_lantern: true } })).phase,
    ).toBe("golden-hour");
    expect(
      storyTimeOfDay(world, makeState({ area: "mist", variables: { has_lantern: true } })).phase,
    ).toBe("enchanted-twilight");
    expect(
      storyTimeOfDay(
        world,
        makeState({ area: "enchanted", variables: { has_lantern: true, forest_fizzy: false } }),
      ).phase,
    ).toBe("golden-meadow");
    expect(
      storyTimeOfDay(world, makeState({ area: "bedroom", finale: "morning" })).phase,
    ).toBe("sunrise");
  });

  it("wires weather bonuses into fishing, garden growth, and battle mood resonance", () => {
    // Fishing weather bonuses
    expect(fishWeatherBonus("bay", 0, "clear").fishBiteBonus).toBe(0);
    expect(fishWeatherBonus("bedroom", 0, "sunshower").fishBiteBonus).toBe(0);
    const sunFish = fishWeatherBonus("bay", 0, "sunshower");
    expect(sunFish.fishBiteBonus).toBe(0.15);
    expect(sunFish.zoneHalfBonus).toBe(0.03);
    const clearCounts = new Map<string, number>();
    const sunCounts = new Map<string, number>();
    const clearBonus = fishWeatherBonus("bay", 0, "clear");
    for (let i = 0; i < 400; i += 1) {
      const r = (i + 0.5) / 400;
      const c = pickFishCatch(world.arcade.fish.catches, 0.9, r, clearBonus);
      const s = pickFishCatch(world.arcade.fish.catches, 0.9, r, sunFish);
      clearCounts.set(c.id, (clearCounts.get(c.id) ?? 0) + 1);
      sunCounts.set(s.id, (sunCounts.get(s.id) ?? 0) + 1);
    }
    expect(sunCounts.get("koi") ?? 0).toBeGreaterThan(clearCounts.get("koi") ?? 0);

    const fish = world.arcade.fish;
    const fishBase: State = { ...makeState({ area: "bay" }), arcade: newFish(fish) };
    const expiredClear = stepFish(
      world,
      fishBase,
      { ...newFish(fish), phase: "bite", phaseTicks: 47, fishId: "koi" },
      blankInput(),
      false,
      "clear",
    );
    const stillBitingSun = stepArcade(
      world,
      { ...fishBase, arcade: { ...newFish(fish), phase: "bite", phaseTicks: 53, fishId: "koi" } },
      blankInput(),
      false,
      "sunshower",
    );
    if (expiredClear.arcade?.game === "fish") expect(expiredClear.arcade.phase).toBe("result");
    if (stillBitingSun.arcade?.game === "fish") expect(stillBitingSun.arcade.phase).toBe("bite");
    const reelGame: FishGame = { ...newFish(fish), phase: "reeling", fishId: "koi" };
    const sunView = arcadeView(world, { ...fishBase, arcade: reelGame }, false, "sunshower");
    if (sunView?.game === "fish") expect(sunView.zoneHalf).toBeCloseTo(fish.zoneHalf + 0.03, 5);

    // Garden Sunshower Dew bonus + Atlas pin
    expect(gardenDewBonusForWeather(0, "sunshower")).toBe(1);
    expect(gardenDewBonusForWeather(0, "clear")).toBe(0);
    let club = createState(world, fixtures.clubhouse!);
    club = plantSeed(world, claimStarterSeeds(world, club), 0, "sunberry");
    const wateredBed = gardenBeds(waterBed(world.garden, club, 0, 0))[0]!;
    expect(bedStage(world.garden, wateredBed)).toBe("sprout");
    const bloomed = waterBed(world.garden, club, 0, 1);
    expect(bedStage(world.garden, gardenBeds(bloomed)[0]!)).toBe("blooming");
    const forestPin = landAtlasSummaries(world, bloomed).find((l) => l.landId === "forest");
    expect(forestPin?.gardenReady).toBe(true);
    expect(forestPin?.gardenNote).toBe("Garden ready · 1 bloom!");

    // Battle weather resonance (+2 Calm on answered feeling + field note hint)
    expect(battleWeatherResonance("plaza", 0, "clear", "curious").feelingBonus).toBe(0);
    expect(battleWeatherResonance("bedroom", 0, "sunshower", "curious").feelingBonus).toBe(0);
    expect(battleWeatherResonance("plaza", 0, "sunshower", "bored").feelingBonus).toBe(2);
    expect(battleWeatherResonance("pass", 0, "snow-flurry", "grumpy").feelingBonus).toBe(2);

    const frog = world.critters.frog;
    if (!frog) throw new Error("frog missing");
    const bState: State = {
      ...makeState({ area: "plaza" }),
      snacks: 2,
      stickers: ["fountain-frog"],
      calms: { frog: 1 },
    };
    const started = startBattle(world, bState, frog, undefined, bState.player, "instant");
    const checkBattle: Battle = {
      ...started,
      phase: "check",
      command: "soothe",
      feelings: ["grumpy"],
      windUp: null,
      calm: 0,
    };
    const clearCalm = resolveCritterCheck(
      world,
      bState,
      bState,
      checkBattle,
      checkBattle,
      frog,
      "great",
      "clear",
    );
    const sunCalm = resolveCritterCheck(
      world,
      bState,
      bState,
      checkBattle,
      checkBattle,
      frog,
      "great",
      "sunshower",
    );
    expect((sunCalm.battle?.calm ?? 0) - (clearCalm.battle?.calm ?? 0)).toBe(2);

    const hungryBattle: Battle = { ...started, feelings: ["hungry"], calm: 0 };
    const snackClear = applyPlainSnack(
      world,
      bState,
      bState,
      hungryBattle,
      frog,
      true,
      null,
      "hungry",
      "clear",
    );
    const snackSun = applyPlainSnack(
      world,
      bState,
      bState,
      hungryBattle,
      frog,
      true,
      null,
      "hungry",
      "sunshower",
    );
    expect((snackSun.battle?.calm ?? 0) - (snackClear.battle?.calm ?? 0)).toBe(2);

    const sunNote = critterFieldNote(world, bState, "fountain-frog", "sunshower");
    expect(sunNote?.weatherHint).toContain("Rainbow Sunshower resonance: +2 Calm");
    if (sunNote) expect(fieldNoteBlurb(sunNote)).toContain("Rainbow Sunshower");

    // Valley Sky Almanac signature fish catch boosts & one-tap ↺ Auto reset chip (Milestone 542)
    expect(weatherFishForecastNote).toBe(weatherFishForecastNoteDirect);
    expect(weatherFishForecastNote("auto")).toBe(
      "Rotates every 60s across Town, Woods, Coast, Alpine & Enchanted " +
        "(active skies boost rare Bay fish!).",
    );
    expect(weatherFishForecastNote("clear")).toBe(
      "Calm sunny ripples bring steady bites along Bubblegum Bay dock.",
    );
    expect(weatherFishForecastNote("sunshower")).toContain(
      "★ +50% Koi & Starfish in Bubblegum Bay!",
    );
    expect(weatherFishForecastNote("twilight-fireflies")).toContain(
      "★ +55% Jelly & Starfish in Bubblegum Bay!",
    );
    expect(weatherFishForecastNote("breeze-petals")).toContain(
      "★ +30% Koi & Shell in Bubblegum Bay!",
    );
    expect(weatherFishForecastNote("snow-flurry")).toContain(
      "★ +25% Shell & Jelly in Bubblegum Bay!",
    );
    const weatherUiSrc = readFileSync("src/ui/journal-weather.ts", "utf8");
    const weatherArtSrc = readFileSync("src/ui/journal-weather-art.ts", "utf8");
    const weatherCss = readFileSync("src/ui/journal-weather.css", "utf8");
    expect(weatherUiSrc.trimEnd().split("\n").length).toBeLessThan(260);
    expect(weatherArtSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(weatherUiSrc).toContain('"journal-weather-reset"');
    expect(weatherUiSrc).toContain('"↺ Auto"');
    expect(weatherUiSrc).toContain(
      'resetBtn.title = "Reset sky weather to Auto biome schedule (R)"',
    );
    expect(weatherUiSrc).toContain('resetBtn.hidden = active === "auto"');
    expect(weatherUiSrc).toContain("setText(fishVal, weatherFishForecastNote(active))");
    expect(weatherCss).toContain(".journal-weather-reset");
    expect(weatherCss).toContain(".journal-weather-reset:focus-visible");
    expect(weatherCss).toContain("@media (forced-colors: active)");
    expect(weatherCss).toContain(':root[data-touch="on"] .journal-weather-reset');
    expect(weatherCss.indexOf(':root[data-touch="on"] .journal-weather-reset')).toBeGreaterThan(
      weatherCss.indexOf("@media (max-height: 500px)"),
    );
  });
});

describe("fullscreen map pan/zoom math, landmarks, and world atlas", () => {
  it("clamps pan/zoom, preserves focal world point on zoom, and computes pinch ratios", () => {
    const desktopMin = minMapZoom(1280, 720);
    expect(desktopMin).toBeCloseTo(720 / MAP_WORLD_HEIGHT, 6);
    const fit = fitMapViewport(1280, 720);
    expect(fit.zoom).toBeCloseTo(desktopMin, 6);
    expect(fit.x).toBeCloseTo((1280 - MAP_WORLD_WIDTH * desktopMin) / 2, 5);

    const clampedMax = clampMapViewport({ x: 500, y: 500, zoom: 9 }, 1280, 720);
    expect(clampedMax.zoom).toBe(MAP_MAX_ZOOM);
    expect(clampedMax.x).toBe(0);
    expect(clampedMax.y).toBe(0);
    expect(panMapViewport({ x: -500, y: -400, zoom: 1.5 }, -120, 80, 1280, 720)).toEqual({
      x: -620,
      y: -320,
      zoom: 1.5,
    });

    const start = clampMapViewport({ x: -700, y: -450, zoom: 1.2 }, 1280, 720);
    const fx = 840;
    const fy = 410;
    const beforeX = (fx - start.x) / start.zoom;
    const beforeY = (fy - start.y) / start.zoom;
    const zoomed = zoomMapViewportAt(start, 1.9, fx, fy, 1280, 720);
    expect((fx - zoomed.x) / zoomed.zoom).toBeCloseTo(beforeX, 5);
    expect((fy - zoomed.y) / zoomed.zoom).toBeCloseTo(beforeY, 5);

    const centered = centerMapViewportOn(fit, 1200, 805, 1280, 720);
    expect(centered.zoom).toBeCloseTo(1.35, 6);
    expect(centered.x + 1200 * centered.zoom).toBeCloseTo(640, 5);

    expect(pointerDistance(0, 0, 3, 4)).toBe(5);
    expect(pinchZoomFactor(100, 200)).toBe(2);
    expect(pinchZoomFactor(0, 100)).toBe(1);
  });

  it("gates map landmarks & 54-area World Atlas with fog-of-war and Milo secrecy", () => {
    expect(MAP_LANDMARK_SPECS.length).toBeGreaterThanOrEqual(22);
    for (const spec of MAP_LANDMARK_SPECS) {
      expect(world.areas[spec.areaId], spec.areaId).toBeDefined();
      expect(spec.x).toBeGreaterThan(0);
      expect(spec.x).toBeLessThan(MAP_WORLD_WIDTH);
      expect(spec.y).toBeGreaterThan(0);
      expect(spec.y).toBeLessThan(MAP_WORLD_HEIGHT);
    }

    const preMilo = makeState({ area: "milo-house", variables: { milo_revealed: false } });
    for (const lm of resolveMapLandmarks(world, preMilo)) {
      expect(`${lm.id} ${lm.name} ${lm.summary}`).not.toMatch(/milo/i);
    }

    // World Explorer Atlas: fog-of-war + Milo secrecy pre-reveal, full unmask post-reveal
    const preWorld = {
      areas: world.areas,
      lands: world.lands,
      storyVariable: (ink: string, name: string): unknown =>
        name === "found_mist_way" || name === "visited_hills" || name === "milo_revealed"
          ? false
          : world.storyVariable(ink, name),
    };
    const plaza = createState(world, fixtures.plaza!);
    const preSummary = evaluateWorldAtlas(preWorld, {
      area: "plaza",
      ink: plaza.ink,
      puzzles: { "pass-snowball-coop": true },
    });
    expect(preSummary.totalCount).toBe(54);
    expect(preSummary.revealedCount).toBe(46);
    expect(preSummary.lands).toHaveLength(7);
    expect(JSON.stringify(preSummary)).not.toMatch(/milo/i);
    expect(preSummary.entries.find((e) => e.id === "quiet-house")?.name).toBe("Quiet House");
    expect(preSummary.entries.find((e) => e.id === "plaza")?.trackTitle).toBe(
      trackTitles[trackForArea("plaza", "cloverhollow")],
    );
    expect(restSpotsForArea("plaza").length).toBeGreaterThanOrEqual(2);
    expect(preSummary.lands.find((l) => l.landId === "enchanted")?.landName).toBe("???");

    const insidePre = evaluateWorldAtlas(preWorld, { area: "milo-house", ink: plaza.ink });
    expect(JSON.stringify(insidePre)).not.toMatch(/milo/i);
    expect(insidePre.currentAreaId).toBe("quiet-house");

    const postWorld = {
      areas: world.areas,
      lands: world.lands,
      storyVariable: (ink: string, name: string): unknown =>
        name === "found_mist_way" || name === "visited_hills" || name === "milo_revealed"
          ? true
          : world.storyVariable(ink, name),
    };
    const postSummary = evaluateWorldAtlas(postWorld, { area: "sanctuary", ink: plaza.ink });
    expect(postSummary.revealedCount).toBe(54);
    expect(postSummary.entries.find((e) => e.id === "milo-house")?.name).toBe("Milo's Sketch Loft");

    const order = worldAtlasFilterOrder(postSummary.lands);
    expect(order).toEqual([
      "all",
      "cloverhollow",
      "bay",
      "pass",
      "trail",
      "forest",
      "enchanted",
      "hills",
    ]);
    expect(stepWorldAtlasFilter("all", postSummary.lands, -1)).toBe("hills");
    expect(filterWorldAtlasEntries(postSummary.entries, "all")).toHaveLength(54);
    expect(WORLD_ATLAS_COMPASS_MARKUP).not.toMatch(/<text\b/i);
  });

  it("persists explorer stamps, gates first-visit banners, and formats Atlas counts", () => {
    expect(VISITED_AREAS_STORAGE_KEY).toBe("cloverhollow-visited-areas");
    expect(readVisitedAreas(null)).toEqual([]);
    expect(readVisitedAreas("not-json")).toEqual([]);
    expect(readVisitedAreas('{"bad":true}')).toEqual([]);
    expect(
      readVisitedAreas(JSON.stringify(["park", "harness", "  plaza ", "park", "", 42])),
    ).toEqual(["park", "plaza"]);
    expect(writeVisitedAreas(["plaza", "harness", "park", "plaza", ""])).toBe('["park","plaza"]');

    const ignoredHarness = recordVisitedArea(["plaza"], "harness");
    expect(ignoredHarness).toEqual({ areas: ["plaza"], isNew: false });
    expect(recordVisitedArea(["plaza"], "   ")).toEqual({ areas: ["plaza"], isNew: false });
    const firstPark = recordVisitedArea(["plaza"], "park");
    expect(firstPark).toEqual({ areas: ["park", "plaza"], isNew: true });
    const repeatPark = recordVisitedArea(firstPark.areas, "park");
    expect(repeatPark).toEqual({ areas: ["park", "plaza"], isNew: false });

    // Controller persistence, subscriber notification, and external storage clear sync
    const backing = new Map<string, string>();
    const storage: VisitedAreasStorage = {
      getItem: (k) => backing.get(k) ?? null,
      setItem: (k, v) => { backing.set(k, v); },
      removeItem: (k) => { backing.delete(k); },
    };
    const ctrl = createVisitedAreasController(storage);
    let notifications = 0;
    const unsub = ctrl.subscribe(() => { notifications += 1; });
    expect(ctrl.mark("harness")).toEqual({ isNew: false, count: 0 });
    expect(ctrl.mark("plaza")).toEqual({ isNew: true, count: 1 });
    expect(ctrl.mark("park")).toEqual({ isNew: true, count: 2 });
    expect(ctrl.mark("park")).toEqual({ isNew: false, count: 2 });
    expect(ctrl.has("park")).toBe(true);
    expect(ctrl.has("harness")).toBe(false);
    expect(ctrl.list()).toEqual(["park", "plaza"]);
    expect(notifications).toBe(2);
    expect(backing.get(VISITED_AREAS_STORAGE_KEY)).toBe('["park","plaza"]');
    backing.delete(VISITED_AREAS_STORAGE_KEY);
    expect(ctrl.list()).toEqual([]);
    expect(ctrl.mark("park")).toEqual({ isNew: true, count: 1 });
    ctrl.reset();
    expect(ctrl.list()).toEqual([]);
    expect(backing.has(VISITED_AREAS_STORAGE_KEY)).toBe(false);
    unsub();

    // Formatting helpers
    expect(formatAreaFirstVisitLabel(2, 54)).toBe("★ FIRST VISIT · 2/54");
    expect(formatAreaFirstVisitLabel(54, 54)).toBe("★ ALL 54 AREAS EXPLORED!");
    expect(formatExploredAtlasCount(5, 54)).toBe("Explored · 5/54");
    expect(formatExploredAtlasCount(54, 54)).toBe("★ 54/54 Explored!");

    // Area banner tracker emits firstVisit strictly on first visit and null on revisit
    resetVisitedAreas();
    try {
      const tracker = createAreaBannerTracker(150);
      const plaza0 = { ...makeState({ area: "plaza" }), tick: 10, transition: null };
      const park1 = { ...makeState({ area: "park" }), tick: 11, transition: null };
      tracker.update(world, plaza0, park1);
      const firstView = tracker.view(world, { ...park1, tick: 20 }, true, false);
      expect(firstView.visible).toBe(true);
      expect(firstView.title).toBe("Meadow Park");
      expect(firstView.firstVisit).toEqual({ count: 2, total: 54 });

      const plaza2 = { ...makeState({ area: "plaza" }), tick: 30, transition: null };
      tracker.update(world, { ...park1, tick: 29 }, plaza2);
      const backView = tracker.view(world, { ...plaza2, tick: 36 }, true, false);
      expect(backView.visible).toBe(true);
      expect(backView.firstVisit).toBeNull();

      const park3 = { ...makeState({ area: "park" }), tick: 50, transition: null };
      tracker.update(world, { ...plaza2, tick: 49 }, park3);
      const revisitView = tracker.view(world, { ...park3, tick: 56 }, true, false);
      expect(revisitView.visible).toBe(true);
      expect(revisitView.title).toBe("Meadow Park");
      expect(revisitView.firstVisit).toBeNull();
    } finally {
      resetVisitedAreas();
    }

    // Chunk routing, CSS a11y, and line-count budgets
    const audioChunk = chunkGroups.find((g) => g.name === "audio-scores");
    expect(audioChunk?.test.test("/src/platform/visited-areas.ts")).toBe(true);
    const bannerCss = readFileSync("src/ui/area-banner-theme.css", "utf8");
    const atlasCss = readFileSync("src/ui/journal-world-atlas.css", "utf8");
    for (const css of [bannerCss, atlasCss]) {
      expect(css).toContain("-webkit-touch-callout: none");
      expect(css).toContain(":focus-visible");
      expect(css).toContain("prefers-reduced-motion: reduce");
      expect(css).toContain('data-reduced-motion="on"');
    }
    expect(bannerCss).toContain(".area-banner-discovery");
    expect(atlasCss).toContain(".journal-world-atlas-explored");
    expect(atlasCss).toContain(".journal-world-atlas-visited");
    const atlasSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
    expect(atlasSrc).toContain('!event.repeat && noMod && (key === "h" || key === "H")');
    expect(atlasSrc).toContain('cur?.focus({ preventScroll: true })');
    expect(atlasSrc).toContain('!event.repeat && noMod && (key === "u" || key === "U")');
    expect(atlasSrc).toContain('selectFilter("all", false)');
    for (const file of [
      "src/platform/visited-areas.ts",
      "src/ui/area-banner.ts",
      "src/shell/overworld-postcards.ts",
      "src/ui/journal-world-atlas.ts",
      "src/ui/journal-world-atlas-detail.ts",
    ]) {
      const lines = readFileSync(file, "utf8").trimEnd().split("\n").length;
      expect(lines, file).toBeLessThanOrEqual(370);
    }

    // Fullscreen Valley Map Explored Stamp Chip formatting & architecture gates
    expect(formatFullscreenExploredChip([], "plaza")).toEqual({
      count: 1,
      total: 54,
      text: "Explored 1/54",
      complete: false,
    });
    expect(formatFullscreenExploredChip(["plaza", "park", "plaza"], "park")).toEqual({
      count: 2,
      total: 54,
      text: "Explored 2/54",
      complete: false,
    });
    expect(formatFullscreenExploredChip(["harness", "  ", "plaza"], "harness")).toEqual({
      count: 1,
      total: 54,
      text: "Explored 1/54",
      complete: false,
    });
    expect(formatFullscreenExploredChip(["milo-house"], "quiet-house")).toEqual({
      count: 1,
      total: 54,
      text: "Explored 1/54",
      complete: false,
    });
    const allPlayable = Object.keys(world.areas).filter((id) => id !== "harness");
    expect(formatFullscreenExploredChip(allPlayable, "plaza", 54)).toEqual({
      count: 54,
      total: 54,
      text: "★ 54/54",
      complete: true,
    });
    const mapHudSrc = readFileSync("src/ui/map-fullscreen-hud.ts", "utf8");
    const mapInspectorSrc = readFileSync("src/ui/map-fullscreen-inspector.ts", "utf8");
    const mapLayersSrc = readFileSync("src/ui/map-fullscreen-layers.ts", "utf8");
    const mapPolishSrc = readFileSync("src/ui/map-fullscreen-polish.ts", "utf8");
    const mapPolishCss = readFileSync("src/ui/map-fullscreen-polish.css", "utf8");
    expect(mapHudSrc.trimEnd().split("\n").length).toBeLessThan(222);
    expect(mapHudSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(mapInspectorSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(mapInspectorSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(mapLayersSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(mapLayersSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(mapPolishSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(mapPolishSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(mapPolishCss.trimEnd().split("\n").length).toBeLessThan(225);
    expect(mapHudSrc).toContain("map-fs-explored-pill");
    expect(mapHudSrc).toContain("createFullscreenInspector");
    expect(mapInspectorSrc).toContain("createInspectorExploreStatus");
    // Milestone 642: Fullscreen Map Explored N/54 ARIA 1.2 progressbar & complete hover tooltips
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "role", "progressbar")');
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "aria-valuemin", "0")');
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "aria-valuemax", String(exp.total))');
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "aria-valuenow", String(exp.count))');
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "aria-valuetext", expText)');
    expect(mapHudSrc).toContain('setAttribute(exploredPill, "title", expText)');
    expect(mapHudSrc).toContain("map-fs-explored-text");
    expect(mapHudSrc).toContain("map-fs-explored-track");
    expect(mapHudSrc).toContain('setAttribute(exploredTrack, "aria-hidden", "true")');
    expect(mapHudSrc).toContain("map-fs-explored-fill");
    expect(mapHudSrc).toContain('setStyle(exploredFill, "width", `${pct}%`)');
    expect(mapHudSrc).toContain(
      'setAttribute(storyPill, "title", `${view.storySoFar.chapter} — ${view.storySoFar.goal}`)',
    );
    expect(mapHudSrc).toContain(
      'setAttribute(entry.btn, "title", `${entry.title} (${n}) (${entry.keyNum})`)',
    );
    expect(mapHudSrc).toContain(
      'setAttribute(entry.btn, "title", `${entry.title} (${entry.keyNum})`)',
    );
    expect(mapInspectorSrc).toContain('tourPrevBtn.title = "Previous revealed landmark (Shift+P)"');
    expect(mapInspectorSrc).toContain('tourNextBtn.title = "Next revealed landmark (P)"');
    expect(mapInspectorSrc).toContain('inspectorToggleBtn.title = "Collapse map inspector"');
    expect(mapInspectorSrc).toContain('setAttribute(inspectorToggleBtn, "title", toggleLabel)');
    expect(mapInspectorSrc).toContain('setAttribute(tourPosNode, "role", "status")');
    expect(mapInspectorSrc).toContain(
      'setAttribute(tourPosNode, "title", `Landmark tour position: ${posText} revealed`)',
    );
    expect(mapInspectorSrc).toContain(
      'setAttribute(statNode, "title", `${content.title}: ${content.stat}`)',
    );
    expect(mapPolishCss).toContain(".map-fs-explored-track");
    expect(mapPolishCss).toContain(".map-fs-explored-fill");
    expect(mapPolishCss).toContain(".map-fs-explored-pill.is-complete .map-fs-explored-fill");
    expect(mapPolishCss).toContain(".map-fs-explored-track { width: 26px; height: 5px; }");
    expect(mapPolishCss).toContain(
      ".map-fs-explored-fill { forced-color-adjust: none; background: Highlight; }",
    );
    expect(mapPolishCss).toContain(':root[data-reduced-motion="on"] .map-fs-explored-fill');
    for (const tooltip of [
      'zoomOutBtn.title = "Zoom out (- / [)"',
      'zoomPctBtn.title = "Fit entire valley map (0 / R)"',
      'zoomInBtn.title = "Zoom in (+ / ])"',
      'centerMeBtn.title = "Center map on Fae (C / Home)"',
      'centerGoalBtn.title = "Center map on story objective (H / End)"',
      'landmarksBtn.title = "Toggle landmark labels (L)"',
      'closeBtn.title = "Close fullscreen map (Esc / M)"',
    ]) {
      expect(mapHudSrc).toContain(tooltip);
    }
    expect(mapHudSrc).toContain('setAttribute(key, "aria-hidden", "true")');
    expect(mapHudSrc).toContain('setAttribute(landmarksKey, "aria-hidden", "true")');
    expect(mapHudSrc).toContain('setAttribute(closeKey, "aria-hidden", "true")');
    expect(mapPolishCss).toContain(".map-fs-explored-pill");
    expect(mapPolishCss).toContain(".map-fs-explored-pill:focus-visible");
    expect(mapPolishCss).toContain(".map-fs-visit-badge");
    expect(mapPolishCss).toContain(".map-fs-land-progress");
    expect(mapPolishCss).toContain(".map-fs-land-progress-track:focus-visible");
    expect(mapPolishCss).toContain("#6b9e56");
    expect(mapPolishCss).toContain("-webkit-touch-callout: none");
    expect(mapPolishCss).toContain("prefers-reduced-motion: reduce");
    expect(mapPolishCss).toContain('data-reduced-motion="on"');

    // Landmark visit-status badge & per-Land revealed landmarks progress (Milestone 503)
    expect(resolveLandmarkVisitStatus({ areaId: "park", isCurrent: true }, [])).toEqual({
      kind: "here",
      label: "★ Here",
    });
    expect(resolveLandmarkVisitStatus({ areaId: "plaza", isCurrent: false }, ["plaza"])).toEqual({
      kind: "visited",
      label: "✓ Visited",
    });
    expect(resolveLandmarkVisitStatus({ areaId: "school", isCurrent: false }, ["plaza"])).toEqual({
      kind: "unvisited",
      label: "◇ Unvisited",
    });

    const sampleLandmarks = [
      { landId: "cloverhollow", areaId: "plaza", revealed: true, isCurrent: false },
      { landId: "cloverhollow", areaId: "park", revealed: true, isCurrent: true },
      { landId: "cloverhollow", areaId: "school", revealed: true, isCurrent: false },
      { landId: "cloverhollow", areaId: "lane", revealed: true, isCurrent: false },
      { landId: "cloverhollow", areaId: "arcade", revealed: true, isCurrent: false },
      { landId: "cloverhollow", areaId: "mill-yard", revealed: false, isCurrent: false },
      { landId: "bay", areaId: "bay", revealed: false, isCurrent: false },
    ];
    expect(evaluateLandExploration("bay", sampleLandmarks, ["bay"])).toBeNull();
    expect(evaluateLandExploration("cloverhollow", sampleLandmarks, ["plaza"])).toEqual({
      visited: 2,
      total: 5,
      percent: 40,
      complete: false,
      text: "Explored 2/5 Landmarks",
    });
    expect(
      evaluateLandExploration(
        "cloverhollow",
        sampleLandmarks,
        ["plaza", "park", "school", "lane", "arcade"],
      ),
    ).toEqual({
      visited: 5,
      total: 5,
      percent: 100,
      complete: true,
      text: "★ 5/5 Landmarks Explored!",
    });
    expect(typeof createInspectorExploreStatus).toBe("function");
    expect(mapPolishSrc).toContain('"role", "progressbar"');
    expect(mapPolishSrc).toContain('"aria-valuemin", "0"');
    expect(mapPolishSrc).toContain('"aria-valuemax"');
    expect(mapPolishSrc).toContain('"aria-valuenow"');
    expect(mapPolishSrc).toContain('"aria-valuetext"');
    expect(mapPolishSrc).toContain('"aria-label"');
    expect(mapPolishSrc).toContain('"title", `${progressLabel} (${p.percent}%)`');
    expect(mapPolishSrc).toContain('"Fae is currently here"');
    expect(mapPolishSrc).toContain('"Area explored & stamped in your Explorer Book"');
    expect(mapPolishSrc).toContain('"Not yet visited — explore to stamp!"');
    expect(mapPolishSrc).toContain('"aria-hidden", "true"');

    // Fullscreen Valley Map land/landmark pin tooltips & VoiceOver labels (M506 + M571)
    expect(
      formatLandPinAriaLabel({ name: "Cloverhollow", busStop: true }, { busStop: "unlocked" }),
    ).toBe("Cloverhollow (Bus stop unlocked)");
    expect(
      formatLandPinAriaLabel({ name: "Bubblegum Bay", busStop: true }, { busStop: "on-foot" }),
    ).toBe("Bubblegum Bay (Bus stop on foot)");
    expect(formatLandPinAriaLabel({ name: "Pinecone Pass", busStop: true })).toBe(
      "Pinecone Pass (Bus stop unlocked)",
    );
    expect(formatLandPinAriaLabel({ name: "Whispering Woods", busStop: false })).toBe(
      "Inspect Whispering Woods",
    );
    expect(mapLayersSrc).toContain('setAttribute(btn, "aria-label", landLabel)');
    expect(mapLayersSrc).toContain('setAttribute(btn, "title", landLabel)');
    expect(mapLayersSrc).toContain('setAttribute(btn, "aria-label", landmarkLabel)');
    expect(mapLayersSrc).toContain('setAttribute(btn, "title", landmarkLabel)');
    expect(
      formatLandmarkPinAriaLabel(
        { name: "Meadow Park", isCurrent: true, hasActiveBoss: false, hasUnfoundGem: true },
        true,
      ),
    ).toBe("Meadow Park (Fae is here, hidden gem)");
    expect(
      formatLandmarkPinAriaLabel(
        {
          name: "Cloverhollow Plaza",
          isCurrent: false,
          hasActiveBoss: false,
          hasUnfoundGem: false,
        },
        true,
      ),
    ).toBe("Cloverhollow Plaza (Visited)");
    expect(
      formatLandmarkPinAriaLabel(
        {
          name: "Cloverhollow School",
          isCurrent: false,
          hasActiveBoss: true,
          hasUnfoundGem: false,
        },
        false,
      ),
    ).toBe("Cloverhollow School (Unvisited, active boss)");
    expect(
      formatLandmarkPinAriaLabel(
        { name: "Crystal Cavern", isCurrent: false, hasActiveBoss: true, hasUnfoundGem: true },
        true,
      ),
    ).toBe("Crystal Cavern (Visited, active boss, hidden gem)");
    expect(mapLayersSrc).toContain('from "../platform/visited-areas"');
    expect(mapLayersSrc).toContain('"data-visited"');
    expect(mapLayersSrc).toContain("map-fs-landmark-check");
    expect(mapLayersSrc).toContain('"aria-hidden", "true"');
    expect(mapPolishCss).toContain(".map-fs-landmark-check");
    expect(mapPolishCss).toContain(
      ".map-fs-landmark.is-visited:not(.is-current):not(.is-selected)",
    );
    expect(mapPolishCss).toContain("@media (forced-colors: active)");

    // World Explorer Atlas composable Unvisited Only toggle (V) & CSS a11y (Milestone 508)
    const atlasState = makeState({
      area: "park",
      variables: {
        dreaming: true,
        hall_pass: true,
        club_open: true,
        bay_road_open: true,
        visited_bay: true,
        visited_pass: true,
      },
    });
    const atlasSummary = evaluateWorldAtlas(world, atlasState);
    const fullOrder = worldAtlasFilterOrder(atlasSummary.lands);
    expect(fullOrder[0]).toBe("all");
    expect(stepWorldAtlasFilter("all", atlasSummary.lands, 1)).toBe(fullOrder[1]);
    expect(stepWorldAtlasFilter("all", atlasSummary.lands, -1)).toBe(
      fullOrder[fullOrder.length - 1],
    );

    const visitedSample = new Set<string>(["plaza", "milo-house"]);
    const allUnvisited = filterWorldAtlasEntries(
      atlasSummary.entries,
      "all",
      true,
      visitedSample,
    );
    expect(allUnvisited.length).toBeGreaterThan(0);
    expect(allUnvisited.every((entry) => entry.revealed)).toBe(true);
    expect(allUnvisited.some((entry) => entry.id === "plaza")).toBe(false);
    expect(allUnvisited.some((entry) => entry.id === "park")).toBe(false);
    expect(allUnvisited.some((entry) => entry.id === "quiet-house")).toBe(false);

    const bayRevealed = filterWorldAtlasEntries(atlasSummary.entries, "bay").filter(
      (entry) => entry.revealed,
    );
    expect(bayRevealed.length).toBeGreaterThan(0);
    const bayUnvisited = filterWorldAtlasEntries(
      atlasSummary.entries,
      "bay",
      true,
      visitedSample,
    );
    expect(bayUnvisited.map((entry) => entry.id)).toEqual(bayRevealed.map((entry) => entry.id));
    const bayAllVisited = new Set<string>([
      ...visitedSample,
      ...bayRevealed.map((entry) => entry.id),
    ]);
    expect(filterWorldAtlasEntries(atlasSummary.entries, "bay", true, bayAllVisited)).toEqual([]);

    const atlasCardSrc = readFileSync("src/ui/journal-world-atlas-card.ts", "utf8");
    const atlasModalSrc = readFileSync("src/ui/journal-world-atlas.ts", "utf8");
    const atlasStyleCss = readFileSync("src/ui/journal-world-atlas.css", "utf8");
    for (const file of [
      "src/platform/minigame-ledger.ts",
      "src/ui/arcade-trophy.ts",
      "src/ui/arcade.ts",
      "src/shell/assets.ts",
      "src/ui/journal-world-atlas-card.ts",
      "src/ui/journal-world-atlas.ts",
    ]) {
      expect(readFileSync(file, "utf8").trimEnd().split("\n").length, file).toBeLessThanOrEqual(
        355,
      );
    }
    expect(atlasCardSrc).toContain('data-atlas-unvisited');
    expect(atlasCardSrc).toContain('unvisitedBtn.title = "Show only unvisited areas (V)";');
    expect(atlasCardSrc).toContain('closeBtn.title = "Close World Explorer Atlas (Esc)";');
    expect(atlasCardSrc).toContain("★ Every revealed area in this region has been explored!");
    expect(atlasModalSrc).toContain('code === "KeyV"');
    const spotHIdx = atlasModalSrc.indexOf("e.isCurrent && e.revealed");
    expect(spotHIdx).toBeGreaterThan(-1);
    const spotHBlock = atlasModalSrc.slice(spotHIdx, spotHIdx + 220);
    expect(spotHBlock).toContain("if (unvisitedOnly) unvisitedOnly = false;");
    expect(spotHBlock.indexOf("if (unvisitedOnly) unvisitedOnly = false;")).toBeLessThan(
      spotHBlock.indexOf("openSpotlight(here)"),
    );
    expect(atlasStyleCss).toContain(".journal-world-atlas-unvisited-btn");
    expect(atlasStyleCss).toContain(".journal-world-atlas-unvisited-btn:focus-visible");
    expect(atlasStyleCss).toContain(".journal-world-atlas-empty");
    expect(atlasStyleCss).toContain(':root[data-touch="on"] .journal-world-atlas-unvisited-btn');
    expect(atlasStyleCss.indexOf(':root[data-touch="on"] .journal-world-atlas-unvisited-btn'))
      .toBeGreaterThan(atlasStyleCss.indexOf("@media (max-height: 500px)"));

    // Cozy Rest Plaque live party companion portrait stack & §1.2 secrecy (Milestone 547)
    expect(restPartyCastIds()).toEqual(["fae"]);
    expect(restPartyCastIds([])).toEqual(["fae"]);
    expect(restPartyCastIds(["jordan", "maddie", "fae", "maddie"])).toEqual([
      "fae", "maddie", "jordan",
    ]);
    expect(restPartyCastIds(["jordan", "sue", "maddie", "milo", "hooded-kid"])).toEqual([
      "fae", "maddie", "sue", "jordan",
    ]);
    expect(formatRestPartySubtitle(["fae"], "Cloverhollow Plaza")).toBe(
      "Cloverhollow Plaza · Resting peacefully",
    );
    expect(formatRestPartySubtitle(["fae"], "  ")).toBe("Resting peacefully");
    expect(formatRestPartySubtitle(["fae"])).toBe("Resting peacefully");
    expect(formatRestPartySubtitle(["fae", "maddie"])).toBe("Resting together · Fae & Maddie");
    expect(formatRestPartySubtitle(["fae", "maddie", "sue"])).toBe(
      "Resting together · Fae, Maddie & Sue",
    );
    expect(formatRestPartySubtitle(["fae", "maddie", "sue", "jordan"], "Cloverhollow Plaza")).toBe(
      "Resting together · Fae, Maddie, Sue & Jordan",
    );

    const restTs = readFileSync("src/ui/rest-plaque.ts", "utf8");
    const restCss = readFileSync("src/ui/rest-plaque.css", "utf8");
    const vitalsSrc = readFileSync("src/shell/vitals-flow.ts", "utf8");
    expect(restTs.trimEnd().split("\n").length).toBeLessThan(160);
    expect(restTs.trimEnd().split("\n").length).toBeLessThanOrEqual(315);
    expect(restCss.trimEnd().split("\n").length).toBeLessThan(115);
    expect(vitalsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(314);
    expect(restTs).toContain("createPortraitMedallionStack(castIds");
    expect(restTs).toContain("lastCastKey");
    expect(restTs).toContain('"data-party-count"');
    expect(vitalsSrc).toContain("partyIds: showRest ? state.party.map((m) => m.id) : undefined");
    expect(restCss).toContain(".rest-plaque-stack");
    expect(restCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(restCss).toContain(":focus-visible");
    expect(restCss).toContain("#6b9e56");
    expect(restCss).toContain("@media (forced-colors: active)");
    expect(restCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(restCss).toContain(':root[data-reduced-motion="on"]');
    expect(restCss).toContain("-webkit-touch-callout: none");
  });

  it(
    "resolves Area Arrival Banner Star Gem & Wild Critters discovery chips with Milo secrecy",
    () => {
    expect(Object.keys(AREA_STAR_GEM_VARS).sort()).toEqual([
      "bay", "cavern", "hills", "park", "pass", "trail", "woods",
    ]);
    expect(new Set(Object.values(AREA_STAR_GEM_VARS))).toEqual(new Set(STAR_GEM_VARIABLES));

    // Clover Pass: unfound Star Gem + 1/2 calmed critters -> all 5 live chips
    const passUnfound: State = {
      ...makeState({ area: "pass", variables: { gem_pass: false } }),
      stickers: ["lodge-keeper"],
    };
    expect(areaCritterMastery(world, passUnfound, "pass")).toEqual({ calmed: 1, total: 2 });
    const passTheme = areaBannerTheme(world, passUnfound, "pass");
    expect(passTheme?.biome).toBe("alpine");
    expect(passTheme?.tags).toEqual([
      { kind: "rest", label: "☕ Rest" },
      { kind: "bus", label: "🚌 Bus" },
      { kind: "puzzles", label: "🧩 0/1", done: false },
      { kind: "critters", label: "🐾 1/2 Critters", done: false },
      { kind: "gem", label: "💎 Star Gem" },
    ]);

    // Clover Pass after collecting Star Gem & calming both species (puzzle still unsolved):
    // gem vanishes, critters done, NOT yet 100% mastered.
    const passCalmed: State = {
      ...makeState({ area: "pass", variables: { gem_pass: true } }),
      stickers: ["lodge-keeper", "hiker-hamster"],
    };
    expect(areaCritterMastery(world, passCalmed, "pass")).toEqual({ calmed: 2, total: 2 });
    const passDoneTheme = areaBannerTheme(world, passCalmed, "pass");
    expect(passDoneTheme?.tags.find((t) => t.kind === "gem")).toBeUndefined();
    expect(passDoneTheme?.tags.find((t) => t.kind === "mastered")).toBeUndefined();
    expect(passDoneTheme?.tags.find((t) => t.kind === "critters")).toEqual({
      kind: "critters",
      label: "✓ 2/2 Critters",
      done: true,
    });

    // Clover Pass 100% mastered (puzzle solved + both critters calmed + Star Gem found):
    // appends golden ★ Area Mastered chip!
    const passFullMastery: State = {
      ...passCalmed,
      puzzles: { ...passCalmed.puzzles, "pass-snowball-coop": true },
    };
    const passFullTheme = areaBannerTheme(world, passFullMastery, "pass");
    expect(passFullTheme?.tags).toEqual([
      { kind: "rest", label: "☕ Rest" },
      { kind: "bus", label: "🚌 Bus" },
      { kind: "puzzles", label: "✓ 1/1 Puzzles", done: true },
      { kind: "critters", label: "✓ 2/2 Critters", done: true },
      { kind: "mastered", label: "★ Area Mastered", done: true },
    ]);

    // Peaceful zero-critter areas emit NO critters, gem, or mastered chips; harness & unknown null
    for (const peaceful of ["bedroom", "kitchen", "clubhouse", "cafe"]) {
      const st = makeState({ area: peaceful });
      expect(areaCritterMastery(world, st, peaceful), peaceful).toBeNull();
      const t = areaBannerTheme(world, st, peaceful);
      expect(t?.tags.some((tag) => tag.kind === "critters"), peaceful).toBe(false);
      expect(t?.tags.some((tag) => tag.kind === "gem"), peaceful).toBe(false);
      expect(t?.tags.some((tag) => tag.kind === "mastered"), peaceful).toBe(false);
    }
    expect(areaCritterMastery(world, makeState({ area: "plaza" }), "harness")).toBeNull();
    expect(areaCritterMastery(world, makeState({ area: "plaza" }), "no-such-area")).toBeNull();

    // Town Plaza has 2 local critters and no Star Gem: mastered only once both critters are calmed
    const plazaTheme = areaBannerTheme(world, makeState({ area: "plaza" }), "plaza");
    expect(plazaTheme?.tags.find((t) => t.kind === "critters")).toEqual({
      kind: "critters",
      label: "🐾 0/2 Critters",
      done: false,
    });
    expect(plazaTheme?.tags.find((t) => t.kind === "gem")).toBeUndefined();
    expect(plazaTheme?.tags.find((t) => t.kind === "mastered")).toBeUndefined();
    const plazaFullTheme = areaBannerTheme(
      world,
      { ...makeState({ area: "plaza" }), stickers: ["fountain-frog", "ringtail-raccoon"] },
      "plaza",
    );
    expect(plazaFullTheme?.tags.find((t) => t.kind === "mastered")).toEqual({
      kind: "mastered",
      label: "★ Area Mastered",
      done: true,
    });

    // Strict spec.md §1.2 Milo secrecy in Enchanted Forest pre-reveal & post-reveal
    const preMilo: State = {
      ...makeState({ area: "enchanted", variables: { milo_revealed: false } }),
      stickers: ["hooded-kid"],
    };
    expect(areaCritterMastery(world, preMilo, "enchanted")).toEqual({ calmed: 0, total: 1 });
    const preTheme = areaBannerTheme(world, preMilo, "enchanted");
    expect(JSON.stringify(preTheme)).not.toMatch(/milo/i);
    expect(preTheme?.tags.find((t) => t.kind === "critters")).toEqual({
      kind: "critters",
      label: "🐾 0/1 Critters",
      done: false,
    });
    expect(preTheme?.tags.find((t) => t.kind === "mastered")).toBeUndefined();
    const postMilo: State = {
      ...makeState({ area: "enchanted", variables: { milo_revealed: true } }),
      stickers: ["hooded-kid"],
    };
    expect(areaCritterMastery(world, postMilo, "enchanted")).toEqual({ calmed: 1, total: 1 });
    const postTheme = areaBannerTheme(world, postMilo, "enchanted");
    expect(JSON.stringify(postTheme)).not.toMatch(/milo/i);
    expect(postTheme?.tags.find((t) => t.kind === "critters")).toEqual({
      kind: "critters",
      label: "✓ 1/1 Critters",
      done: true,
    });
    expect(postTheme?.tags.find((t) => t.kind === "mastered")).toEqual({
      kind: "mastered",
      label: "★ Area Mastered",
      done: true,
    });

    // Backwards compatibility with minimal Pick<World, "areas"> callers
    const minimalPark = areaBannerTheme({ areas: world.areas }, {}, "park");
    expect(minimalPark?.tags.find((t) => t.kind === "critters")?.label).toBe("🐾 0/3 Critters");
    expect(minimalPark?.tags.find((t) => t.kind === "gem")).toBeUndefined();
    expect(minimalPark?.tags.find((t) => t.kind === "mastered")).toBeUndefined();

    // Informative hover tooltips across all 6 feature chip kinds (including done true/false)
    expect(areaBannerTagTooltip({ kind: "rest", label: "☕ Rest" })).toBe(
      "Cozy Rest Spot — press Z or Enter to sit & refresh",
    );
    expect(areaBannerTagTooltip({ kind: "bus", label: "🚌 Bus" })).toBe(
      "Star-Line Bus Stop — fast travel across Cloverhollow",
    );
    expect(areaBannerTagTooltip({ kind: "puzzles", label: "🧩 0/1", done: false })).toBe(
      "Spatial puzzles to solve in this area",
    );
    expect(areaBannerTagTooltip({ kind: "puzzles", label: "✓ 1/1 Puzzles", done: true })).toBe(
      "All spatial puzzles solved in this area!",
    );
    expect(areaBannerTagTooltip({ kind: "critters", label: "🐾 1/3 Critters", done: false })).toBe(
      "Wild critters to calm in this area",
    );
    expect(areaBannerTagTooltip({ kind: "critters", label: "✓ 3/3 Critters", done: true })).toBe(
      "All wild critters calmed in this area!",
    );
    expect(areaBannerTagTooltip({ kind: "gem", label: "💎 Star Gem" })).toBe(
      "Hidden Rainbow Star Gem in this area — explore to find it!",
    );
    expect(
      areaBannerTagTooltip({ kind: "mastered", label: "★ Area Mastered", done: true }),
    ).toBe("100% mastered! Every puzzle, critter & Star Gem in this area is complete.");

    // Runtime createAreaBanner ARIA role="status", zero-churn aria-label, and chip title sync
    class BannerNode {
      className = "";
      hidden = false;
      textContent: string | null = "";
      dataset: Record<string, string> = {};
      private readonly attrs = new Map<string, string>();
      private readonly styles = new Map<string, string>();
      private readonly classes = new Set<string>();
      readonly children: BannerNode[] = [];
      readonly style = {
        getPropertyValue: (name: string) => this.styles.get(name) ?? "",
        setProperty: (name: string, value: string) => { this.styles.set(name, value); },
      };
      readonly classList = {
        add: (...names: string[]) => { for (const n of names) this.classes.add(n); },
        remove: (...names: string[]) => { for (const n of names) this.classes.delete(n); },
        toggle: (name: string, force?: boolean) => {
          const next = force ?? !this.classes.has(name);
          if (next) this.classes.add(name);
          else this.classes.delete(name);
          return next;
        },
      };
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      hasAttribute(name: string): boolean { return this.attrs.has(name); }
      append(...items: BannerNode[]): void { this.children.push(...items); }
      replaceChildren(): void { this.children.length = 0; }
    }
    const created: BannerNode[] = [];
    const docEl = new BannerNode();
    const prevDoc = globalThis.document;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        documentElement: docEl,
        createElement: () => {
          const node = new BannerNode();
          created.push(node);
          return node;
        },
        createElementNS: () => new BannerNode(),
      },
    });
    try {
      const root = document.createElement("div");
      const bannerUi = createAreaBanner(root);
      const bannerNode = created.find((n) => n.className.includes("area-banner"));
      const tagsNode = created.find((n) => n.className === "area-banner-tags");
      if (bannerNode === undefined || tagsNode === undefined) {
        throw new Error("Missing area banner nodes");
      }
      expect(bannerNode.getAttribute("role")).toBe("status");
      expect(bannerNode.getAttribute("aria-live")).toBe("polite");
      expect(bannerNode.hasAttribute("aria-label")).toBe(false);

      bannerUi.render({
        visible: true,
        title: "Bubblegum Bay",
        region: "Coast",
        progress: 0.5,
        biome: "coast",
        tags: passFullTheme?.tags,
      });
      expect(bannerNode.getAttribute("aria-label")).toBe("Coast: Bubblegum Bay");
      expect(tagsNode.children).toHaveLength(5);
      expect(tagsNode.children[4]?.getAttribute("data-tag-kind")).toBe("mastered");
      expect(tagsNode.children[4]?.getAttribute("title")).toBe(
        "100% mastered! Every puzzle, critter & Star Gem in this area is complete.",
      );
      expect(tagsNode.children[0]?.getAttribute("title")).toBe(
        "Cozy Rest Spot — press Z or Enter to sit & refresh",
      );

      bannerUi.render({
        visible: true,
        title: "Bubblegum Bay",
        region: null,
        progress: 0.5,
        biome: "coast",
        tags: passFullTheme?.tags,
      });
      expect(bannerNode.getAttribute("aria-label")).toBe("Bubblegum Bay");

      bannerUi.render({
        visible: false,
        title: "Bubblegum Bay",
        region: "Coast",
        progress: 0,
      });
      expect(bannerNode.hidden).toBe(true);
      expect(bannerNode.hasAttribute("aria-label")).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
    }

    // Line-count, zero .style., & CSS accessibility/wrap/forced-colors gates
    const themeTs = readFileSync("src/ui/area-banner-theme.ts", "utf8");
    const bannerTs = readFileSync("src/ui/area-banner.ts", "utf8");
    const themeCss = readFileSync("src/ui/area-banner-theme.css", "utf8");
    expect(themeTs.trimEnd().split("\n").length).toBeLessThan(188);
    expect(themeTs.trimEnd().split("\n").length).toBeLessThanOrEqual(250);
    expect(bannerTs.trimEnd().split("\n").length).toBeLessThanOrEqual(246);
    expect(bannerTs.trimEnd().split("\n").length).toBeLessThanOrEqual(250);
    expect(themeTs).not.toContain(".style.");
    expect(bannerTs).not.toContain(".style.");
    expect(bannerTs).toContain('setAttribute("role", "status")');
    expect(bannerTs).toContain('setAttribute(chip, "title", areaBannerTagTooltip(tag))');
    expect(themeCss).toContain("flex-wrap: wrap");
    expect(themeCss).toContain('.area-banner-tag[data-tag-kind="critters"]');
    expect(themeCss).toContain('.area-banner-tag[data-tag-kind="gem"]');
    expect(themeCss).toContain('.area-banner-tag[data-tag-kind="mastered"]');
    expect(themeCss).toContain("@media (forced-colors: active)");
    expect(themeCss).toContain("forced-color-adjust: none");
    expect(themeCss).toContain("#6b9e56");
    expect(themeCss).toContain("prefers-reduced-motion: reduce");
    expect(themeCss).toContain('data-reduced-motion="on"');
    expect(themeCss).toContain("-webkit-touch-callout: none");
    expect(themeCss.indexOf(".area-banner-tag.is-done")).toBeGreaterThan(
      themeCss.indexOf('.area-banner-tag[data-tag-kind="gem"]'),
    );
    expect(themeCss.indexOf('.area-banner-tag[data-tag-kind="mastered"]')).toBeGreaterThan(
      themeCss.indexOf(".area-banner-tag.is-done"),
    );
  });

  it("fires maddie-pet for Maddie and sanctuary-pet for all 3 befriended animal companions (M576)",
    () => {
      expect([...PETTABLE_IDS]).toEqual([
        "maddie", "pond-pup", "acorn-squirrel", "ribbon-bunny",
      ]);
      const base = makeState({ area: "plaza" });
      for (const companionId of PETTABLE_IDS) {
        const companionPt = { x: 896, y: 740 };
        const st: State = {
          ...base,
          player: { x: 860, y: 740 },
          facing: "right",
          party: [
            {
              id: companionId,
              xp: 0,
              x: companionPt.x,
              y: companionPt.y,
              facing: "left",
              motion: { distance: 0, moving: false },
              stillTicks: 0,
              trail: [],
            },
          ],
        };
        const petted: string[] = [];
        const bursts: { kind: string; pt: { x: number; y: number } }[] = [];
        performOverworldConfirm(world, st, {
          isResting: () => false,
          setResting: () => undefined,
          triggerPet: (id) => {
            petted.push(id);
            const pt = st.party.find((m) => m.id === id) ?? st.player;
            bursts.push({
              kind: id === "maddie" ? "maddie-pet" : "sanctuary-pet",
              pt: { x: pt.x, y: pt.y },
            });
          },
          playEffect: () => undefined,
          lightHaptic: () => undefined,
        });
        expect(petted, companionId).toEqual([companionId]);
        expect(bursts, companionId).toEqual([
          {
            kind: companionId === "maddie" ? "maddie-pet" : "sanctuary-pet",
            pt: companionPt,
          },
        ]);
        const sprites = computeOverworldHealBurst(
          [companionPt],
          6,
          companionId === "maddie" ? "maddie-pet" : "sanctuary-pet",
          false,
        );
        expect(sprites.length, `${companionId} burst particles`).toBeGreaterThanOrEqual(7);
        expect(sprites.some((p) => p.sprite === "heart"), `${companionId} heart`).toBe(true);
      }

      const tickEffectsSrc = readFileSync("src/shell/tick-effects.ts", "utf8");
      const lineCount = tickEffectsSrc.trimEnd().split("\n").length;
      expect(lineCount).toBeLessThan(255);
      expect(lineCount).toBeLessThanOrEqual(290);
      expect(tickEffectsSrc).not.toContain('if (id !== "maddie") return;');
      expect(tickEffectsSrc).toContain("state.party.find((m) => m.id === id) ?? state.player");
      expect(tickEffectsSrc).toContain('id === "maddie" ? "maddie-pet" : "sanctuary-pet"');
      expect(tickEffectsSrc).toContain("view.triggerHealBurst(kind, { x: pt.x, y: pt.y });");
    });

  it("exposes Travel Vignette aria-valuetext and party/weather pill tooltips within <=290 lines",
    () => {
      const travelSrc = readFileSync("src/ui/travel-overlay.ts", "utf8");
      const lines = travelSrc.trimEnd().split("\n").length;
      expect(lines).toBeLessThanOrEqual(290);
      expect(travelSrc).toContain('track.setAttribute("aria-valuetext", "0%")');
      expect(travelSrc).toContain('setAttribute(track, "aria-valuetext", `${pctRound}%`)');
      expect(travelSrc).toContain('setAttribute(partyStrip, "title", partyLabel)');
      expect(travelSrc).toContain(
        'setAttribute(weatherPill, "title", `${wLabel} weather along route`)',
      );
      expect(travelSrc).toContain('weatherPill.removeAttribute("title")');
    });

  it("re-exports wayfinder anchors identically from zero-cycle wayfinder-anchors.ts", () => {
    expect(wayfinderGraphMod.STAR_GEM_ANCHORS).toBe(wayfinderAnchorsMod.STAR_GEM_ANCHORS);
    expect(wayfinderGraphMod.polygonCentroid).toBe(wayfinderAnchorsMod.polygonCentroid);
    expect(wayfinderGraphMod.npcPoint).toBe(wayfinderAnchorsMod.npcPoint);
    expect(wayfinderGraphMod.interactablePoint).toBe(wayfinderAnchorsMod.interactablePoint);
    expect(wayfinderGraphMod.critterPoint).toBe(wayfinderAnchorsMod.critterPoint);
    expect(wayfinderGraphMod.glowPoint).toBe(wayfinderAnchorsMod.glowPoint);
    expect(wayfinderGraphMod.lookupAnchor).toBe(wayfinderAnchorsMod.lookupAnchor);
    const graphSrc = readFileSync("src/core/wayfinder-graph.ts", "utf8");
    const anchorsSrc = readFileSync("src/core/wayfinder-anchors.ts", "utf8");
    expect(graphSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(anchorsSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(anchorsSrc).not.toMatch(/from\s+["']\.\/wayfinder-graph["']/);
    expect(graphSrc).toContain('from "./wayfinder-anchors"');
    const matchedAnchors = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/wayfinder-anchors.ts"));
    expect(matchedAnchors?.name).toBe("core-engine");
  });

  it("syncs Ask Maddie route stops badge hover tooltips with Chronicle parity (M621)", () => {
    const hintSrc = readFileSync("src/ui/maddie-hint.ts", "utf8");
    const lines = hintSrc.trimEnd().split("\n").length;
    expect(lines).toBeLessThan(232);
    expect(lines).toBeLessThanOrEqual(265);
    expect(hintSrc).toContain('complete ? "Main story complete!"');
    expect(hintSrc).toContain(
      'stopsText.startsWith("★") ? "Objective is right here in this area!"',
    );
    expect(hintSrc).toContain("`${stopsText} away along Fae's route`");
    expect(hintSrc).toContain('setAttribute(stopsNode, "title", stopsTitle)');
    expect(hintSrc).toContain('stopsNode.removeAttribute("title")');
  });

  it("re-exports weather specs & rain particle tables from zero-cycle splits (M630)", () => {
    expect(WEATHER_CYCLE_TICKS).toBe(WEATHER_CYCLE_TICKS_DIRECT);
    expect(COZY_WEATHER_MODES).toBe(COZY_WEATHER_MODES_DIRECT);
    expect(PHOTO_WEATHER_CYCLE).toBe(PHOTO_WEATHER_CYCLE_DIRECT);
    const weatherSrc = readFileSync("src/core/weather.ts", "utf8");
    const weatherSpecsSrc = readFileSync("src/core/weather-specs.ts", "utf8");
    expect(weatherSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(weatherSpecsSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(weatherSpecsSrc).not.toMatch(/from\s+["']\.\/weather["']/);
    expect(weatherSrc).toContain('from "./weather-specs"');
    const matchedWeatherSpecs = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/weather-specs.ts"));
    expect(matchedWeatherSpecs?.name).toBe("core-engine");

    expect(RAINBOW_ARC_TINTS).toBe(RAINBOW_ARC_TINTS_DIRECT);
    const particlesSrc = readFileSync("src/render/weather-particles.ts", "utf8");
    const particlesRainSrc = readFileSync("src/render/weather-particles-rain.ts", "utf8");
    expect(particlesSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(particlesRainSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(particlesRainSrc).not.toMatch(/from\s+["']\.\/weather-particles["']/);
    expect(particlesRainSrc).not.toMatch(/pixi\.js|\b(?:window|document|HTMLElement|Element)\b/);
    expect(particlesSrc).toContain('from "./weather-particles-rain"');
    const matchedRain = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/weather-particles-rain.ts"));
    expect(matchedRain?.name).toBe("render-engine");
  });

  it(
    "evaluates Enchanted starlight-gaze sky play & 6-way staggered companion offsets (M637)",
    () => {
    for (const enchantedArea of [
      "mist", "root-entry", "canopy-bridges", "starlight-nexus", "enchanted",
    ]) {
      expect(resolveCompanionSkyWeather(enchantedArea, "clear"), enchantedArea).toBe("enchanted");
      expect(resolveCompanionSkyWeather(enchantedArea, "sunshower"), enchantedArea).toBe(
        "sunshower",
      );
      expect(resolveCompanionSkyWeather(enchantedArea, "breeze-petals"), enchantedArea).toBe(
        "breeze-petals",
      );
    }
    for (const regularArea of ["plaza", "bay", "pass", "woods", "bedroom", "harness"]) {
      expect(resolveCompanionSkyWeather(regularArea, "clear"), regularArea).toBe("clear");
      expect(resolveCompanionSkyWeather(regularArea, "snow-flurry"), regularArea).toBe(
        "snow-flurry",
      );
    }

    expect(companionSkyReactionKind("maddie", "breeze-petals")).toBe("petal-swat");
    expect(companionSkyReactionKind("sue", "twilight-fireflies")).toBe("firefly-chase");
    expect(companionSkyReactionKind("jordan", "sunshower")).toBe("puddle-tap");
    expect(companionSkyReactionKind("pond-pup", "snow-flurry")).toBe("snow-catch");
    expect(companionSkyReactionKind("ribbon-bunny", "enchanted")).toBe("starlight-gaze");
    expect(companionSkyReactionKind("maddie", "clear")).toBeNull();
    expect(companionSkyReactionKind("", "enchanted")).toBeNull();

    const sixMembers: readonly [string, number][] = [
      ["maddie", 0],
      ["pond-pup", 24],
      ["sue", 48],
      ["acorn-squirrel", 72],
      ["jordan", 96],
      ["ribbon-bunny", 120],
    ];
    for (const [id, offset] of sixMembers) {
      const midTick = offset + Math.floor(SKY_PLAY_WINDOW_TICKS / 2);
      const activeIds = sixMembers
        .map(([otherId]) => otherId)
        .filter(
          (otherId) =>
            companionWeatherIdleReaction(otherId, "enchanted", false, midTick, false) !== null,
        );
      expect(activeIds, `midpoint tick ${midTick} for ${id}`).toEqual([id]);

      const reaction = companionWeatherIdleReaction(id, "enchanted", false, midTick, false);
      expect(reaction).not.toBeNull();
      expect(reaction?.kind).toBe("starlight-gaze");
      expect(reaction?.glintTint).toBe(0xd8b8ff);
      expect(reaction?.pose.offsetY ?? 0).toBeLessThan(0);
      expect(reaction?.pose.scaleY ?? 1).toBeGreaterThan(1);
      expect(reaction?.pose.scaleX ?? 1).toBeLessThan(1);
      expect(reaction?.pose.rotation ?? 0).toBeGreaterThan(0);
      expect(reaction?.glintAlpha ?? 0).toBeGreaterThan(0.8);
      expect(reaction?.glintAlpha ?? 2).toBeLessThanOrEqual(0.94);

      // Strict null while moving, under Reduced Motion, or under clear skies
      expect(companionWeatherIdleReaction(id, "enchanted", true, midTick, false)).toBeNull();
      expect(companionWeatherIdleReaction(id, "enchanted", false, midTick, true)).toBeNull();
      expect(companionWeatherIdleReaction(id, "clear", false, midTick, false)).toBeNull();
    }

    // Across the full 144-tick cycle, at most 2 of 6 companions overlap (<= 3 pooled glints)
    let maxConcurrent = 0;
    for (let tick = 0; tick < SKY_PLAY_CYCLE_TICKS; tick += 1) {
      const count = sixMembers.filter(
        ([id]) => companionWeatherIdleReaction(id, "enchanted", false, tick, false) !== null,
      ).length;
      if (count > maxConcurrent) maxConcurrent = count;
    }
    expect(maxConcurrent).toBeLessThanOrEqual(3);

    const idleSrc = readFileSync("src/render/companion-weather-idle.ts", "utf8");
    const partyRenderSrc = readFileSync("src/render/entity-party-render.ts", "utf8");
    expect(idleSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(idleSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(idleSrc).not.toMatch(/pixi\.js|\b(?:window|document|HTMLElement|Element)\b/);
    expect(partyRenderSrc.trimEnd().split("\n").length).toBeLessThan(144);
    expect(partyRenderSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(partyRenderSrc).toContain("resolveCompanionSkyWeather(state.area, weather)");

    // Milestone 662 / Track E19IR: Pure zero-cycle, Pixi-free & DOM-free battle-weather-rain.ts
    // headroom split off battle-weather.ts with render-engine routing & WCAG 2.3.3 parity.
    const bwMainSrc = readFileSync("src/render/battle-weather.ts", "utf8");
    const bwRainSrc = readFileSync("src/render/battle-weather-rain.ts", "utf8");
    expect(bwMainSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(bwRainSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(bwRainSrc).not.toMatch(/from\s+["']\.\/battle-weather["']/);
    expect(bwRainSrc).not.toMatch(/pixi\.js|\b(?:window|document|HTMLElement|Element)\b/);
    expect(bwMainSrc).toContain('from "./battle-weather-rain"');
    const matchedBwRain = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/battle-weather-rain.ts"));
    expect(matchedBwRain?.name).toBe("render-engine");

    const directRain: BattleWeatherParticle[] = [];
    addBattleSunshower(directRain, 1280, 720, 40, false);
    const frameRain = evaluateBattleWeather("plaza", 1280, 720, 40, "sunshower", false);
    expect(frameRain.kind).toBe("sunshower");
    expect(frameRain.particles).toHaveLength(28);
    expect(frameRain.particles).toEqual(directRain);

    const rmRainA = evaluateBattleWeather("plaza", 1280, 720, 12, "sunshower", true);
    const rmRainB = evaluateBattleWeather("plaza", 1280, 720, 99, "sunshower", true);
    expect(rmRainA.particles).toHaveLength(28);
    expect(rmRainA.particles).toEqual(rmRainB.particles);
    for (const p of rmRainA.particles) expect(p.rotation).toBe(0);
  });
});
