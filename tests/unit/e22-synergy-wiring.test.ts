import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  advanceMultiFoeTurn,
  arcadeView,
  battleRewardCoins,
  battleWeatherResonance,
  bedStage,
  blankInput,
  claimStarterSeeds,
  computeEncoreCoins,
  createState,
  critterFieldNote,
  encoreFeelingBonus,
  firstStrikeRange,
  fishView,
  fishWeatherBonus,
  fluteTierBonuses,
  gardenBeds,
  gardenDewBonusForWeather,
  grantBadge,
  isSteppingStoneGroupLit,
  landAtlasSummaries,
  lanternTierBonuses,
  lassoTierBonuses,
  nearbyResonanceBell,
  newFish,
  openFluteWheel,
  pickFishCatch,
  plantSeed,
  startBattle,
  startEncoreBattle,
  startFormationBattle,
  step,
  stepArcade,
  stepBattle,
  stepFish,
  stepFluteWheel,
  syncBattleTarget,
  targetPuzzleAction,
  tracePrismBeams,
  triggerLasso,
  waterBed,
  type ActionFrame,
  type Area,
  type Battle,
  type CheckSpec,
  type Direction,
  type FishGame,
  type PrismOrientation,
  type State,
  type Wild,
} from "../../src/core";
import {
  applyPlainSnack,
  stepAllyTarget,
  stepLassoAssist,
  stepTreatMenu,
} from "../../src/core/battle-assists";
import {
  resolveBurstDefense,
  resolveCritterCheck,
  widenBattleCheck,
} from "../../src/core/battle-view";
import { WEATHER_CYCLE_TICKS, type CozyWeatherMode } from "../../src/core/weather";
import { fieldNoteBlurb, stickerFieldNote } from "../../src/ui/journal-field-note-data";

const { world, fixtures } = loadContent();

function requireFixture(name: string) {
  const fixture = fixtures[name];
  if (fixture === undefined) throw new Error(`Missing fixture: ${name}`);
  return fixture;
}

function requireArea(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area: ${id}`);
  return area;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function withInkVars(state: State, vars: Record<string, boolean | number>): State {
  const parsed: unknown = JSON.parse(state.ink);
  if (!isRecord(parsed) || !isRecord(parsed.variablesState)) {
    throw new Error("Invalid ink JSON payload");
  }
  return {
    ...state,
    ink: JSON.stringify({
      ...parsed,
      variablesState: { ...parsed.variablesState, ...vars },
    }),
  };
}

function withBadges(state: State, badgeIds: readonly string[]): State {
  let next: State = { ...state, xp: Math.max(state.xp, 500) };
  for (const id of badgeIds) next = grantBadge(world, next, id);
  return { ...next, equippedBadges: [...badgeIds] };
}

function runCalmBattle(
  start: State,
  critterId: string,
  weatherMode: CozyWeatherMode = "clear",
): State {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`Unknown critter: ${critterId}`);
  let state: State = {
    ...start,
    battle: startBattle(world, start, critter, undefined, start.player, "instant"),
  };
  const blank = blankInput();
  let ticks = 0;

  while (state.battle !== null && ticks < 2000) {
    const battle = state.battle;
    let frame: ActionFrame = blank;

    if (battle.phase === "check" && battle.check !== null) {
      const check = battle.check;
      if (check.kind === "ring") {
        if (check.tick === check.spec.targetTick - 1) frame = { ...blank, confirm: true };
      } else if (check.kind === "charge") {
        if (check.tick < check.spec.targetTick) frame = { ...blank, confirm: true };
      } else if (check.kind === "chain") {
        if (check.spec.arrivals.some((a) => check.tick === a - 1)) {
          frame = { ...blank, confirm: true };
        }
      } else if (check.kind === "catch") {
        const nextIdx = check.spec.arrivals.findIndex((a) => a >= check.tick);
        const lane = nextIdx >= 0 ? (check.lanes[nextIdx] ?? 1) : 1;
        frame = { ...blank, move: { x: 0, y: lane === 0 ? -1 : lane === 2 ? 1 : 0 } };
      }
    } else {
      frame = ticks % 2 === 0 ? { ...blank, confirm: true } : blank;
    }

    state = step(world, state, frame, { textSpeed: "instant", weatherMode }).state;
    ticks += 1;
  }

  if (state.battle !== null) {
    throw new Error(`Battle ${critterId} did not finish within 2000 ticks`);
  }
  return state;
}

function directionMove(dir: Direction): { x: number; y: number } {
  if (dir === "up") return { x: 0, y: -1 };
  if (dir === "down") return { x: 0, y: 1 };
  if (dir === "left") return { x: -1, y: 0 };
  return { x: 1, y: 0 };
}

function enterFluteNotes(area: Area, start: State, notes: readonly Direction[]): State {
  let state = start;
  for (const dir of notes) {
    state = stepFluteWheel(world, area, state, { ...blankInput(), move: directionMove(dir) });
    if (state.puzzleArea?.fluteWheel?.status === "listening") {
      state = stepFluteWheel(world, area, state, blankInput());
    }
  }
  return state;
}

function collectTsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return collectTsFiles(path);
    return path.endsWith(".ts") ? [path] : [];
  });
}

describe("Track E22: 1. Weather -> Fishing", () => {
  it("fishWeatherBonus is neutral on clear and indoors, active across outdoor skies & auto", () => {
    const clearBay = fishWeatherBonus("bay", 0, "clear");
    expect(clearBay.kind).toBe("clear");
    expect(clearBay.fishBiteBonus).toBe(0);
    expect(clearBay.zoneHalfBonus).toBe(0);
    expect(clearBay.rareWeightMultiplier).toBe(1);
    expect(clearBay.signatureFishIds).toEqual([]);
    expect(clearBay.signatureWeightMultiplier).toBe(1);

    const indoorSun = fishWeatherBonus("bedroom", 0, "sunshower");
    expect(indoorSun.kind).toBe("clear");
    expect(indoorSun.fishBiteBonus).toBe(0);
    expect(indoorSun.zoneHalfBonus).toBe(0);
    expect(indoorSun.rareWeightMultiplier).toBe(1);
    expect(indoorSun.signatureFishIds).toEqual([]);

    const sunshower = fishWeatherBonus("bay", 0, "sunshower");
    expect(sunshower.kind).toBe("sunshower");
    expect(sunshower.fishBiteBonus).toBe(0.15);
    expect(sunshower.zoneHalfBonus).toBe(0.03);
    expect(sunshower.rareWeightMultiplier).toBeGreaterThan(1);
    expect(sunshower.signatureFishIds).toEqual(["koi", "starfish"]);

    const twilight = fishWeatherBonus("bay", 0, "twilight-fireflies");
    expect(twilight.kind).toBe("twilight-fireflies");
    expect(twilight.fishBiteBonus).toBeGreaterThan(0);
    expect(twilight.zoneHalfBonus).toBeGreaterThan(0);
    expect(twilight.rareWeightMultiplier).toBeGreaterThan(1);
    expect(twilight.signatureFishIds).toEqual(["jelly", "starfish"]);

    const breeze = fishWeatherBonus("bay", 0, "breeze-petals");
    expect(breeze.kind).toBe("breeze-petals");
    expect(breeze.fishBiteBonus).toBeGreaterThan(0);
    expect(breeze.zoneHalfBonus).toBeGreaterThan(0);
    expect(breeze.rareWeightMultiplier).toBeGreaterThan(1);
    expect(breeze.signatureFishIds).toEqual(["koi", "shell"]);

    const snow = fishWeatherBonus("bay", 0, "snow-flurry");
    expect(snow.kind).toBe("snow-flurry");
    expect(snow.fishBiteBonus).toBeGreaterThan(0);
    expect(snow.zoneHalfBonus).toBeGreaterThan(0);
    expect(snow.rareWeightMultiplier).toBeGreaterThan(1);
    expect(snow.signatureFishIds).toEqual(["shell", "jelly"]);

    // Coast auto-cycle: ["clear", "sunshower", "breeze-petals", "twilight-fireflies"]
    expect(fishWeatherBonus("bay", 0, "auto").kind).toBe("clear");
    expect(fishWeatherBonus("bay", WEATHER_CYCLE_TICKS, "auto").kind).toBe("sunshower");
    expect(fishWeatherBonus("bay", WEATHER_CYCLE_TICKS * 2, "auto").kind).toBe("breeze-petals");
    expect(fishWeatherBonus("bay", WEATHER_CYCLE_TICKS * 3, "auto").kind).toBe(
      "twilight-fireflies",
    );
  });

  it("pickFishCatch is bit-identical on clear and boosts signature rare pulls in sky modes", () => {
    const catches = world.arcade.fish.catches;
    const clearBonus = fishWeatherBonus("bay", 0, "clear");
    const sunBonus = fishWeatherBonus("bay", 0, "sunshower");
    const twilightBonus = fishWeatherBonus("bay", 0, "twilight-fireflies");

    for (let i = 0; i < 200; i += 1) {
      const roll = i / 200;
      const omitted = pickFishCatch(catches, 0.9, roll);
      const explicitClear = pickFishCatch(catches, 0.9, roll, clearBonus);
      expect(explicitClear.id).toBe(omitted.id);
    }

    const tally = (bonus: ReturnType<typeof fishWeatherBonus>) => {
      const counts: Record<string, number> = {};
      const samples = 1000;
      for (let i = 0; i < samples; i += 1) {
        const picked = pickFishCatch(catches, 0.9, (i + 0.5) / samples, bonus);
        counts[picked.id] = (counts[picked.id] ?? 0) + 1;
      }
      return counts;
    };

    const clearCounts = tally(clearBonus);
    const sunCounts = tally(sunBonus);
    const twilightCounts = tally(twilightBonus);

    expect(sunCounts.koi ?? 0).toBeGreaterThan(clearCounts.koi ?? 0);
    expect(sunCounts.starfish ?? 0).toBeGreaterThan(clearCounts.starfish ?? 0);
    expect(twilightCounts.jelly ?? 0).toBeGreaterThan(clearCounts.jelly ?? 0);
    expect(twilightCounts.starfish ?? 0).toBeGreaterThan(clearCounts.starfish ?? 0);
  });

  it("stepFish, fishView, stepArcade & arcadeView grant extra bite grace & wider zoneHalf", () => {
    const fish = world.arcade.fish;
    const baseState: State = {
      ...createState(world, requireFixture("harness")),
      area: "bay",
      arcade: {
        ...newFish(fish),
        phase: "bite",
        phaseTicks: 0,
        fishId: "koi",
        fishSeed: 3,
      },
    };

    const clearAt47 = stepFish(
      world,
      baseState,
      { ...newFish(fish), phase: "bite", phaseTicks: 46, fishId: "koi" },
      blankInput(),
      false,
      "clear",
    );
    expect(clearAt47.arcade?.game).toBe("fish");
    if (clearAt47.arcade?.game === "fish") expect(clearAt47.arcade.phase).toBe("bite");

    const clearAt48 = stepFish(
      world,
      baseState,
      { ...newFish(fish), phase: "bite", phaseTicks: 47, fishId: "koi" },
      blankInput(),
      false,
      "clear",
    );
    expect(clearAt48.arcade?.game).toBe("fish");
    if (clearAt48.arcade?.game === "fish") expect(clearAt48.arcade.phase).toBe("result");

    // Sunshower adds Math.round(48 * 0.15) = +7 bite grace ticks -> expires at 55!
    const sunAt54 = stepArcade(
      world,
      {
        ...baseState,
        arcade: { ...newFish(fish), phase: "bite", phaseTicks: 53, fishId: "koi" },
      },
      blankInput(),
      false,
      "sunshower",
    );
    expect(sunAt54.arcade?.game).toBe("fish");
    if (sunAt54.arcade?.game === "fish") expect(sunAt54.arcade.phase).toBe("bite");

    const sunHookAt52 = stepArcade(
      world,
      {
        ...baseState,
        arcade: { ...newFish(fish), phase: "bite", phaseTicks: 51, fishId: "koi" },
      },
      { ...blankInput(), confirm: true },
      false,
      "sunshower",
    );
    expect(sunHookAt52.arcade?.game).toBe("fish");
    if (sunHookAt52.arcade?.game === "fish") expect(sunHookAt52.arcade.phase).toBe("reeling");

    const sunAt55 = stepArcade(
      world,
      {
        ...baseState,
        arcade: { ...newFish(fish), phase: "bite", phaseTicks: 54, fishId: "koi" },
      },
      blankInput(),
      false,
      "sunshower",
    );
    expect(sunAt55.arcade?.game).toBe("fish");
    if (sunAt55.arcade?.game === "fish") expect(sunAt55.arcade.phase).toBe("result");

    const reelingGame: FishGame = { ...newFish(fish), phase: "reeling", fishId: "koi" };
    const clearView = fishView(world, baseState, reelingGame, false, "clear");
    const sunView = arcadeView(
      world,
      { ...baseState, arcade: reelingGame },
      false,
      "sunshower",
    );
    const indoorView = arcadeView(
      world,
      { ...baseState, area: "bedroom", arcade: reelingGame },
      false,
      "sunshower",
    );

    expect(clearView.zoneHalf).toBe(fish.zoneHalf);
    expect(sunView?.game).toBe("fish");
    if (sunView?.game === "fish") {
      expect(sunView.zoneHalf).toBeCloseTo(fish.zoneHalf + 0.03, 5);
    }
    expect(indoorView?.game).toBe("fish");
    if (indoorView?.game === "fish") {
      expect(indoorView.zoneHalf).toBe(fish.zoneHalf);
    }
  });
});

describe("Track E22: 2. Weather -> Clubhouse Garden Sunshower Dew", () => {
  it("gardenDewBonusForWeather returns 1 in sunshower / woods auto sunshower, 0 on clear", () => {
    expect(gardenDewBonusForWeather(0, "sunshower")).toBe(1);
    expect(gardenDewBonusForWeather(WEATHER_CYCLE_TICKS * 2, "auto")).toBe(1);
    expect(gardenDewBonusForWeather(0, "clear")).toBe(0);
    expect(gardenDewBonusForWeather(0, "breeze-petals")).toBe(0);
    expect(gardenDewBonusForWeather(0, "snow-flurry")).toBe(0);
    expect(gardenDewBonusForWeather(0, "twilight-fireflies")).toBe(0);
    expect(gardenDewBonusForWeather(0, "auto")).toBe(0);
    expect(gardenDewBonusForWeather(WEATHER_CYCLE_TICKS, "auto")).toBe(0);
  });

  it("waterBed advances +1 with dewBonus=0 and +2 with dewBonus=1 (blooms 2-calm seed)", () => {
    let base = createState(world, requireFixture("clubhouse"));
    base = claimStarterSeeds(world, base);
    base = plantSeed(world, base, 0, "sunberry");

    const normal = waterBed(world.garden, base, 0, 0);
    expect(gardenBeds(normal)[0]?.growth).toBe(1);
    expect(bedStage(world.garden, gardenBeds(normal)[0]!)).toBe("sprout");

    const sunDew = waterBed(world.garden, base, 0, 1);
    expect(gardenBeds(sunDew)[0]?.growth).toBe(2);
    expect(bedStage(world.garden, gardenBeds(sunDew)[0]!)).toBe("blooming");
  });

  it("60 Hz step battle calm blooms 2-calm Sunberry bed in 1 calm under sunshower vs clear", () => {
    let base = createState(world, requireFixture("clubhouse"));
    base = claimStarterSeeds(world, base);
    base = plantSeed(world, base, 0, "sunberry");

    const afterClear = runCalmBattle(base, "frog", "clear");
    expect(gardenBeds(afterClear)[0]?.growth).toBe(1);
    expect(bedStage(world.garden, gardenBeds(afterClear)[0]!)).toBe("sprout");

    const afterSun = runCalmBattle(base, "frog", "sunshower");
    expect(gardenBeds(afterSun)[0]?.growth).toBe(2);
    expect(bedStage(world.garden, gardenBeds(afterSun)[0]!)).toBe("blooming");
  });

  it("Ink garden_planted strawberry patch advances faster under sunshower on afterCalm", () => {
    const base = withInkVars(createState(world, requireFixture("clubhouse")), {
      garden_planted: true,
      garden_ripe: false,
      garden_calms: 0,
    });

    const afterClear = runCalmBattle(base, "frog", "clear");
    expect(Number(world.storyVariable(afterClear.ink, "garden_calms"))).toBe(1);
    expect(world.storyVariable(afterClear.ink, "garden_ripe")).toBe(false);

    const afterSun = runCalmBattle(base, "frog", "sunshower");
    expect(Number(world.storyVariable(afterSun.ink, "garden_calms"))).toBe(2);
    expect(world.storyVariable(afterSun.ink, "garden_ripe")).toBe(false);

    const oneMoreSun = runCalmBattle(
      withInkVars(base, { garden_planted: true, garden_ripe: false, garden_calms: 1 }),
      "frog",
      "sunshower",
    );
    expect(Number(world.storyVariable(oneMoreSun.ink, "garden_calms"))).toBe(3);
    expect(world.storyVariable(oneMoreSun.ink, "garden_ripe")).toBe(true);
  });
});

describe("Track E22: 3. Weather -> Battle Mood Resonance & Field Guide", () => {
  it("battleWeatherResonance is 0 on clear/indoor and +2 on resonant biome or feeling", () => {
    expect(battleWeatherResonance("plaza", 0, "clear", "curious").feelingBonus).toBe(0);
    expect(battleWeatherResonance("plaza", 0, "clear", "curious").active).toBe(false);
    expect(battleWeatherResonance("bedroom", 0, "sunshower", "curious").feelingBonus).toBe(0);
    expect(battleWeatherResonance("bedroom", 0, "sunshower", "curious").active).toBe(false);

    // Resonant biome (town under sunshower) grants +2 even on non-listed feeling
    const plazaSun = battleWeatherResonance("plaza", 0, "sunshower", "bored");
    expect(plazaSun.active).toBe(true);
    expect(plazaSun.feelingBonus).toBe(2);

    // Non-resonant biome (alpine pass under sunshower) grants +2 on matching feeling, 0 otherwise
    const passCurious = battleWeatherResonance("pass", 0, "sunshower", "curious");
    expect(passCurious.active).toBe(true);
    expect(passCurious.feelingBonus).toBe(2);

    const passGrumpy = battleWeatherResonance("pass", 0, "sunshower", "grumpy");
    expect(passGrumpy.active).toBe(true);
    expect(passGrumpy.feelingBonus).toBe(0);

    // Alpine pass under snow-flurry resonates
    expect(battleWeatherResonance("pass", 0, "snow-flurry", "grumpy").feelingBonus).toBe(2);
  });

  it("resolveCritterCheck, applyPlainSnack & stepTreatMenu add +2 Calm on sunshower match", () => {
    const frog = world.critters.frog;
    if (frog === undefined) throw new Error("Missing frog critter");
    const treatId = world.treats[0]?.id;
    if (treatId === undefined) throw new Error("Missing specialty treat");
    const baseState: State = {
      ...createState(world, requireFixture("harness")),
      area: "plaza",
      snacks: 3,
      treats: { [treatId]: 2 },
    };
    const started = startBattle(world, baseState, frog, undefined, baseState.player, "instant");

    // "soothe" answers "grumpy" -> answered=true -> +2 Calm in plaza sunshower
    const matchedBattle: Battle = {
      ...started,
      phase: "check",
      command: "soothe",
      feelings: ["grumpy"],
      windUp: null,
      calm: 0,
    };
    const clearMatched = resolveCritterCheck(
      world,
      baseState,
      baseState,
      matchedBattle,
      matchedBattle,
      frog,
      "great",
      "clear",
    );
    const sunMatched = resolveCritterCheck(
      world,
      baseState,
      baseState,
      matchedBattle,
      matchedBattle,
      frog,
      "great",
      "sunshower",
    );
    expect(clearMatched.battle?.answered).toBe(true);
    expect(sunMatched.battle?.answered).toBe(true);
    expect((sunMatched.battle?.calm ?? 0) - (clearMatched.battle?.calm ?? 0)).toBe(2);

    // Unmatched feeling: soothe does NOT answer "hungry" -> +0 weather bonus
    const unmatchedBattle: Battle = {
      ...started,
      phase: "check",
      command: "soothe",
      feelings: ["hungry"],
      windUp: null,
      calm: 0,
    };
    const clearUnmatched = resolveCritterCheck(
      world,
      baseState,
      baseState,
      unmatchedBattle,
      unmatchedBattle,
      frog,
      "great",
      "clear",
    );
    const sunUnmatched = resolveCritterCheck(
      world,
      baseState,
      baseState,
      unmatchedBattle,
      unmatchedBattle,
      frog,
      "great",
      "sunshower",
    );
    expect(clearUnmatched.battle?.answered).toBe(false);
    expect(sunUnmatched.battle?.calm).toBe(clearUnmatched.battle?.calm);

    // applyPlainSnack with answered hungry feeling
    const hungryBattle: Battle = {
      ...started,
      phase: "command",
      feelings: ["hungry"],
      windUp: null,
      calm: 0,
    };
    const snackClear = applyPlainSnack(
      world,
      baseState,
      baseState,
      hungryBattle,
      frog,
      true,
      null,
      "hungry",
      "clear",
    );
    const snackSun = applyPlainSnack(
      world,
      baseState,
      baseState,
      hungryBattle,
      frog,
      true,
      null,
      "hungry",
      "sunshower",
    );
    expect((snackSun.battle?.calm ?? 0) - (snackClear.battle?.calm ?? 0)).toBe(2);

    // stepTreatMenu selecting a specialty treat (index 1 after plain snack)
    const treatBattle: Battle = {
      ...hungryBattle,
      treatMenu: true,
      treatSelected: 1,
    };
    const treatClearMenu = stepTreatMenu(
      world,
      baseState,
      baseState,
      treatBattle,
      frog,
      { ...blankInput(), confirm: true },
      true,
      "clear",
    );
    const treatClear = treatClearMenu.battle?.allyTarget !== undefined
      ? stepAllyTarget(
          world,
          treatClearMenu,
          treatClearMenu,
          treatClearMenu.battle,
          frog,
          { ...blankInput(), confirm: true },
          true,
          "clear",
        )
      : treatClearMenu;
    const treatSunMenu = stepTreatMenu(
      world,
      baseState,
      baseState,
      treatBattle,
      frog,
      { ...blankInput(), confirm: true },
      true,
      "sunshower",
    );
    const treatSun = treatSunMenu.battle?.allyTarget !== undefined
      ? stepAllyTarget(
          world,
          treatSunMenu,
          treatSunMenu,
          treatSunMenu.battle,
          frog,
          { ...blankInput(), confirm: true },
          true,
          "sunshower",
        )
      : treatSunMenu;
    expect((treatSun.battle?.calm ?? 0) - (treatClear.battle?.calm ?? 0)).toBe(2);
  });

  it("critterFieldNote omits weatherHint on clear/indoor and adds it under matching sky", () => {
    const baseState: State = {
      ...createState(world, requireFixture("harness")),
      area: "plaza",
      stickers: ["fountain-frog"],
      calms: { frog: 1 },
    };

    const clearNote = critterFieldNote(world, baseState, "fountain-frog", "clear");
    expect(clearNote).not.toBeNull();
    if (clearNote === null) throw new Error("Expected clear field note");
    expect(clearNote.weatherHint).toBeUndefined();
    const clearBlurb = fieldNoteBlurb(clearNote);
    expect(clearBlurb).not.toContain("resonance");

    const indoorNote = critterFieldNote(
      world,
      { ...baseState, area: "bedroom" },
      "fountain-frog",
      "sunshower",
    );
    expect(indoorNote?.weatherHint).toBeUndefined();

    const sunNote = critterFieldNote(world, baseState, "fountain-frog", "sunshower");
    expect(sunNote).not.toBeNull();
    if (sunNote === null) throw new Error("Expected sunshower field note");
    expect(sunNote.weatherHint).toContain("Rainbow Sunshower resonance: +2 Calm");
    const sunBlurb = fieldNoteBlurb(sunNote);
    expect(sunBlurb).toBe(`${clearBlurb} ${sunNote.weatherHint}`);

    const clearCard = stickerFieldNote({
      id: "fountain-frog",
      name: "Fountain Frog",
      owned: true,
      image: null,
      fieldNote: clearNote,
    });
    const sunCard = stickerFieldNote({
      id: "fountain-frog",
      name: "Fountain Frog",
      owned: true,
      image: null,
      fieldNote: sunNote,
    });
    expect(clearCard).not.toBeNull();
    expect(sunCard).not.toBeNull();
    if (clearCard === null || sunCard === null) throw new Error("Expected field note cards");
    expect(sunCard.signature).not.toBe(clearCard.signature);
    expect(sunCard.blurb).toBe(sunBlurb);
  });
});

describe("Track E22: 4. E8 Tool Upgrades (T2/T3) -> E5 Overworld Tools", () => {
  it("Prism Lantern T2/T3 widens stepping stones, beam activation/hit forgiveness & strike", () => {
    const t1: State = createState(world, requireFixture("harness"));
    const t2: State = { ...t1, toolTiers: { lantern: 2 } };
    const t3: State = { ...t1, toolTiers: { lantern: 3 } };

    expect(lanternTierBonuses(t1).beamWidthScale).toBe(1);
    expect(lanternTierBonuses(t2).beamWidthScale).toBe(1.25);
    expect(lanternTierBonuses(t3).beamWidthScale).toBe(1.5);
    expect(firstStrikeRange(t1, "lantern")).toBe(175);
    expect(firstStrikeRange(t2, "lantern")).toBe(236);
    expect(firstStrikeRange(t3, "lantern")).toBe(306);

    // Stepping stones in trail (lanternRange: 250; gap left edge x=995, y=330)
    const trail = requireArea("trail");
    const stones = trail.puzzles?.steppingStones?.[0];
    if (stones === undefined) throw new Error("Missing trail stepping stones");

    const pos290: State = { ...t1, area: "trail", lantern: true, player: { x: 705, y: 330 } };
    expect(isSteppingStoneGroupLit(world, pos290, stones)).toBe(false);
    expect(isSteppingStoneGroupLit(world, { ...pos290, toolTiers: { lantern: 2 } }, stones)).toBe(
      true,
    );

    const pos380: State = { ...t1, area: "trail", lantern: true, player: { x: 615, y: 330 } };
    expect(isSteppingStoneGroupLit(world, { ...pos380, toolTiers: { lantern: 2 } }, stones)).toBe(
      false,
    );
    expect(isSteppingStoneGroupLit(world, { ...pos380, toolTiers: { lantern: 3 } }, stones)).toBe(
      true,
    );

    // Prism beam emitter activation range in cavern (emitter at 580,875, lanternRange: 180)
    const cavern = requireArea("cavern");
    const near210: State = { ...t1, area: "cavern", lantern: true, player: { x: 370, y: 875 } };
    expect(tracePrismBeams(cavern, near210).activeEmitters).toEqual([]);
    expect(
      tracePrismBeams(cavern, { ...near210, toolTiers: { lantern: 2 } }).activeEmitters,
    ).toContain("cavern-emitter");

    const near280: State = { ...t1, area: "cavern", lantern: true, player: { x: 300, y: 875 } };
    expect(
      tracePrismBeams(cavern, { ...near280, toolTiers: { lantern: 2 } }).activeEmitters,
    ).toEqual([]);
    expect(
      tracePrismBeams(cavern, { ...near280, toolTiers: { lantern: 3 } }).activeEmitters,
    ).toContain("cavern-emitter");

    // Mirror & receiver perpendicular alignment forgiveness (+4 at T2, +8 at T3)
    const nw: PrismOrientation = "nw";
    const se: PrismOrientation = "se";
    const alignedCavern = (offsetY: number): Area => ({
      ...cavern,
      puzzles: {
        ...cavern.puzzles,
        mirrors: (cavern.puzzles?.mirrors ?? []).map((mirror) =>
          mirror.id === "cavern-mirror-1"
            ? { ...mirror, orientation: nw, y: mirror.y + offsetY }
            : mirror.id === "cavern-mirror-2"
              ? { ...mirror, orientation: se }
              : mirror,
        ),
        receivers: (cavern.puzzles?.receivers ?? []).map((receiver) => ({
          ...receiver,
          y: receiver.y + offsetY,
        })),
      },
    });
    const atEmitter: State = { ...t1, area: "cavern", lantern: true, player: { x: 580, y: 875 } };

    // Mirror hit radius: 20 (T1), 24 (T2), 28 (T3). Offset 22 misses T1, hits T2!
    const offset22 = alignedCavern(22);
    expect(tracePrismBeams(offset22, atEmitter).segments.length).toBe(1);
    expect(
      tracePrismBeams(offset22, { ...atEmitter, toolTiers: { lantern: 2 } }).segments.length,
    ).toBeGreaterThan(1);

    // Offset 26 misses T2 (24), hits T3 (28)!
    const offset26 = alignedCavern(26);
    expect(
      tracePrismBeams(offset26, { ...atEmitter, toolTiers: { lantern: 2 } }).segments.length,
    ).toBe(1);
    expect(
      tracePrismBeams(offset26, { ...atEmitter, toolTiers: { lantern: 3 } }).segments.length,
    ).toBeGreaterThan(1);

    // Receiver alignment forgiveness: radius 28 (T1), 32 (T2), 36 (T3).
    const receiverOffsetCavern = (offsetY: number): Area => ({
      ...cavern,
      puzzles: {
        ...cavern.puzzles,
        mirrors: (cavern.puzzles?.mirrors ?? []).map((mirror) =>
          mirror.id === "cavern-mirror-1"
            ? { ...mirror, orientation: nw }
            : mirror.id === "cavern-mirror-2"
              ? { ...mirror, orientation: se }
              : mirror,
        ),
        receivers: (cavern.puzzles?.receivers ?? []).map((receiver) => ({
          ...receiver,
          y: receiver.y + offsetY,
        })),
      },
    });
    const rec30 = receiverOffsetCavern(30);
    expect(tracePrismBeams(rec30, atEmitter).energizedReceivers).toEqual([]);
    expect(
      tracePrismBeams(rec30, { ...atEmitter, toolTiers: { lantern: 2 } }).energizedReceivers,
    ).toContain("cavern-receiver");
    const rec34 = receiverOffsetCavern(34);
    expect(
      tracePrismBeams(rec34, { ...atEmitter, toolTiers: { lantern: 2 } }).energizedReceivers,
    ).toEqual([]);
    expect(
      tracePrismBeams(rec34, { ...atEmitter, toolTiers: { lantern: 3 } }).energizedReceivers,
    ).toContain("cavern-receiver");
  });

  it("Star-Weave Lasso T2/T3 extends reach, speeds recovery, adds T3 snag coins & strike", () => {
    const trail = requireArea("trail");
    const t1: State = createState(world, requireFixture("harness"));
    const t2: State = { ...t1, toolTiers: { lasso: 2 } };
    const t3: State = { ...t1, toolTiers: { lasso: 3 } };

    expect(lassoTierBonuses(t1)).toMatchObject({
      swingTicks: 16, actionTicks: 12, missTicks: 12, overworldSnagCoins: 0,
    });
    expect(lassoTierBonuses(t2)).toMatchObject({
      swingTicks: 13, actionTicks: 9, missTicks: 9, overworldSnagCoins: 0,
    });
    expect(lassoTierBonuses(t3)).toMatchObject({
      swingTicks: 11, actionTicks: 7, missTicks: 7, overworldSnagCoins: 2,
    });
    expect(firstStrikeRange(t1, "lasso")).toBe(190);
    expect(firstStrikeRange(t2, "lasso")).toBe(257);
    expect(firstStrikeRange(t3, "lasso")).toBe(314);

    // Stand south of trail-grapple (1062, 280) facing up so trail-swing (1030, 240) is out of
    // swing range (381 px > T2 351; 461 px > T3 429) while trail-grapple (range 280) scales
    // 280 -> 378 (T2) -> 462 (T3).
    const at340: State = {
      ...t1,
      area: "trail",
      coins: 10,
      player: { x: 1062, y: 620 },
      facing: "up",
    };
    const missT1 = triggerLasso(world, trail, () => trail, at340, blankInput());
    expect(missT1.puzzleArea?.lasso?.kind).toBe("miss");
    expect(missT1.puzzleArea?.lasso?.duration).toBe(12);
    expect(
      Math.round(at340.player.y - (missT1.puzzleArea?.lasso?.to.y ?? 0)),
    ).toBe(110);

    const pullT2 = triggerLasso(
      world, trail, () => trail, { ...at340, toolTiers: { lasso: 2 } }, blankInput(),
    );
    expect(pullT2.puzzleArea?.lasso?.kind).toBe("pull");
    expect(pullT2.puzzleArea?.lasso?.duration).toBe(9);

    // At 420 px south (beyond T2 378, inside T3 462)
    const at420: State = { ...at340, player: { x: 1062, y: 700 } };
    const missT2 = triggerLasso(
      world, trail, () => trail, { ...at420, toolTiers: { lasso: 2 } }, blankInput(),
    );
    expect(missT2.puzzleArea?.lasso?.kind).toBe("miss");
    expect(missT2.puzzleArea?.lasso?.duration).toBe(9);
    expect(
      Math.round(at420.player.y - (missT2.puzzleArea?.lasso?.to.y ?? 0)),
    ).toBe(149);

    const pullT3 = triggerLasso(
      world, trail, () => trail, { ...at420, toolTiers: { lasso: 3 } }, blankInput(),
    );
    expect(pullT3.puzzleArea?.lasso?.kind).toBe("pull");
    expect(pullT3.puzzleArea?.lasso?.duration).toBe(7);
    expect(pullT3.coins - pullT2.coins).toBe(2);

    // Miss reach at T3 (facing down away from grapple) -> 182 px, 7 ticks
    const missT3 = triggerLasso(
      world,
      trail,
      () => trail,
      { ...at420, facing: "down", toolTiers: { lasso: 3 } },
      blankInput(),
    );
    expect(missT3.puzzleArea?.lasso?.kind).toBe("miss");
    expect(missT3.puzzleArea?.lasso?.duration).toBe(7);
    expect(Math.round((missT3.puzzleArea?.lasso?.to.y ?? 0) - at420.player.y)).toBe(182);

    // Swing duration across T1/T2/T3 (trail-swing at 1030, 240)
    const atSwing: State = {
      ...t1, area: "trail", coins: 10, player: { x: 925, y: 240 }, facing: "right",
    };
    const swing1 = triggerLasso(world, trail, () => trail, atSwing, blankInput());
    const swing2 = triggerLasso(
      world, trail, () => trail, { ...atSwing, toolTiers: { lasso: 2 } }, blankInput(),
    );
    const swing3 = triggerLasso(
      world, trail, () => trail, { ...atSwing, toolTiers: { lasso: 3 } }, blankInput(),
    );
    expect(swing1.puzzleArea?.lasso?.duration).toBe(16);
    expect(swing2.puzzleArea?.lasso?.duration).toBe(13);
    expect(swing3.puzzleArea?.lasso?.duration).toBe(11);
    expect(swing3.coins).toBe(12);
  });

  it("Harmony Flute T2/T3 widens bell radii, speeds wheel recovery, forgives slips & echo", () => {
    const woods = requireArea("woods");
    const base = withInkVars(
      { ...createState(world, requireFixture("harness")), area: "woods" },
      { has_flute: true },
    );

    expect(fluteTierBonuses(base)).toMatchObject({
      bellRadiusScale: 1, wheelWrongTicks: 24, wheelForgiveness: 0, echoTimingBonus: 0,
    });
    expect(fluteTierBonuses({ ...base, toolTiers: { flute: 2 } })).toMatchObject({
      bellRadiusScale: 1.35, wheelWrongTicks: 14, wheelForgiveness: 1, echoTimingBonus: 0.08,
    });
    expect(fluteTierBonuses({ ...base, toolTiers: { flute: 3 } })).toMatchObject({
      bellRadiusScale: 1.6, wheelWrongTicks: 10, wheelForgiveness: 2, echoTimingBonus: 0.15,
    });

    expect(firstStrikeRange(base, "flute")).toBe(230);
    expect(firstStrikeRange({ ...base, toolTiers: { flute: 2 } }, "flute")).toBe(311);
    expect(firstStrikeRange({ ...base, toolTiers: { flute: 3 } }, "flute")).toBe(368);

    // woods-bell at (340, 780), radius 130 (T2: 175.5, T3: 208),
    // confirm range 72 (T2: 97.2, T3: 115.2)
    const pt160 = { x: 500, y: 780 };
    expect(
      nearbyResonanceBell(woods, pt160, fluteTierBonuses(base).bellRadiusScale),
    ).toBeUndefined();
    expect(
      nearbyResonanceBell(
        woods, pt160, fluteTierBonuses({ toolTiers: { flute: 2 } }).bellRadiusScale,
      )?.id,
    ).toBe("woods-bell");

    const pt195 = { x: 535, y: 780 };
    expect(
      nearbyResonanceBell(
        woods, pt195, fluteTierBonuses({ toolTiers: { flute: 2 } }).bellRadiusScale,
      ),
    ).toBeUndefined();
    expect(
      nearbyResonanceBell(
        woods, pt195, fluteTierBonuses({ toolTiers: { flute: 3 } }).bellRadiusScale,
      )?.id,
    ).toBe("woods-bell");

    const dist90: State = { ...base, player: { x: 430, y: 780 } };
    expect(targetPuzzleAction(world, dist90)).toBeUndefined();
    expect(targetPuzzleAction(world, { ...dist90, toolTiers: { flute: 2 } })?.kind).toBe(
      "play-bell",
    );

    const dist110: State = { ...base, player: { x: 450, y: 780 } };
    expect(targetPuzzleAction(world, { ...dist110, toolTiers: { flute: 2 } })).toBeUndefined();
    expect(targetPuzzleAction(world, { ...dist110, toolTiers: { flute: 3 } })?.kind).toBe(
      "play-bell",
    );

    // Flute Wheel: woods-bell sequence is ["up", "down", "right"]
    const woodsBell = woods.puzzles?.bells?.find((item) => item.id === "woods-bell");
    if (woodsBell === undefined) throw new Error("Missing woods-bell");
    const atBell: State = { ...base, player: { x: 340, y: 780 } };
    const wheelT1 = openFluteWheel(atBell, blankInput(), woodsBell);
    const wheelT2 = openFluteWheel(
      { ...atBell, toolTiers: { flute: 2 } }, blankInput(), woodsBell,
    );
    const wheelT3 = openFluteWheel(
      { ...atBell, toolTiers: { flute: 3 } }, blankInput(), woodsBell,
    );

    // T1: strict fail on 1 leading slip
    const failT1 = enterFluteNotes(woods, wheelT1, ["left", "up", "down"]);
    expect(failT1.puzzleArea?.fluteWheel?.status).toBe("wrong");

    // Wrong recovery ticks: T1 = 24, T2 = 14, T3 = 10
    const countWrongRecovery = (wrongStart: State): number => {
      let cur = wrongStart;
      let ticks = 0;
      while (cur.puzzleArea?.fluteWheel?.status === "wrong" && ticks < 40) {
        cur = stepFluteWheel(world, woods, cur, blankInput());
        ticks += 1;
      }
      return ticks;
    };
    expect(countWrongRecovery(failT1)).toBe(24);

    // T2: forgives 1 slip, fails on 2 slips
    const slip1T2 = enterFluteNotes(woods, wheelT2, ["left", "up", "down", "right"]);
    expect(slip1T2.puzzleArea?.fluteWheel?.status).toBe("matched");

    const failT2 = enterFluteNotes(woods, wheelT2, ["left", "left", "up", "down"]);
    expect(failT2.puzzleArea?.fluteWheel?.status).toBe("wrong");
    expect(countWrongRecovery(failT2)).toBe(14);

    // T3: forgives 2 slips, fails on 3 slips
    const slip2T3 = enterFluteNotes(woods, wheelT3, ["left", "left", "up", "down", "right"]);
    expect(slip2T3.puzzleArea?.fluteWheel?.status).toBe("matched");

    const failT3 = enterFluteNotes(woods, wheelT3, ["left", "left", "left", "up", "down"]);
    expect(failT3.puzzleArea?.fluteWheel?.status).toBe("wrong");
    expect(countWrongRecovery(failT3)).toBe(10);

    // widenBattleCheck widens echo checks at T2/T3 and leaves T1 exact
    const frog = world.critters.frog;
    if (frog === undefined) throw new Error("Missing frog critter");
    const battle = startBattle(world, base, frog, undefined, base.player, "instant");
    const echoSpec: CheckSpec = {
      kind: "echo",
      notes: 3,
      demoTicks: 24,
      gapTicks: 8,
      inputTicks: 120,
    };
    const w1 = widenBattleCheck(world, base, battle, echoSpec, false, false);
    const w2 = widenBattleCheck(
      world, { ...base, toolTiers: { flute: 2 } }, battle, echoSpec, false, false,
    );
    const w3 = widenBattleCheck(
      world, { ...base, toolTiers: { flute: 3 } }, battle, echoSpec, false, false,
    );
    expect(w1).toEqual(echoSpec);
    expect(w2.kind).toBe("echo");
    expect(w3.kind).toBe("echo");
    if (echoSpec.kind === "echo" && w2.kind === "echo" && w3.kind === "echo") {
      expect(w2.demoTicks).toBeGreaterThan(echoSpec.demoTicks);
      expect(w2.inputTicks).toBeGreaterThan(echoSpec.inputTicks);
      expect(w3.inputTicks).toBeGreaterThan(w2.inputTicks);
    }
  });
});

describe("Track E22: 5. Live 'Garden Ready' Pin on Smart Valley Atlas", () => {
  it("landAtlasSummaries reflects live blooming beds and preserves Ink fallback", () => {
    const base = withInkVars(createState(world, requireFixture("clubhouse")), {
      visited_woods: true,
    });

    const forestPin = (state: State) => {
      const pin = landAtlasSummaries(world, state).find((item) => item.landId === "forest");
      if (pin === undefined) throw new Error("Missing forest Atlas pin");
      return pin;
    };

    // Empty garden -> gardenReady false
    expect(forestPin(base).gardenReady).toBe(false);

    // Sprouting bed -> gardenReady false, growing note
    const sprouting: State = {
      ...base,
      garden: {
        starterClaimed: true,
        beds: [
          { seedId: "sunberry", growth: 1, watered: false },
          { seedId: null, growth: 0, watered: false },
          { seedId: null, growth: 0, watered: false },
          { seedId: null, growth: 0, watered: false },
        ],
        blooms: {},
      },
    };
    expect(forestPin(sprouting).gardenReady).toBe(false);
    expect(forestPin(sprouting).gardenNote).toBe("Clubhouse garden growing (1 bed)");

    // 1 blooming bed -> gardenReady true
    const oneBloom: State = {
      ...sprouting,
      garden: {
        ...sprouting.garden!,
        beds: [
          { seedId: "sunberry", growth: 2, watered: false },
          { seedId: null, growth: 0, watered: false },
          { seedId: null, growth: 0, watered: false },
          { seedId: null, growth: 0, watered: false },
        ],
      },
    };
    const pin1 = forestPin(oneBloom);
    expect(pin1.gardenReady).toBe(true);
    expect(pin1.gardenNote).toBe("Garden ready · 1 bloom!");
    expect(pin1.objectives).toContain("Garden ready · 1 bloom!");

    // 2 blooming beds -> plural copy
    const twoBlooms: State = {
      ...sprouting,
      garden: {
        ...sprouting.garden!,
        beds: [
          { seedId: "sunberry", growth: 2, watered: false },
          { seedId: "bubblegum-mint", growth: 2, watered: false },
          { seedId: null, growth: 0, watered: false },
          { seedId: null, growth: 0, watered: false },
        ],
      },
    };
    const pin2 = forestPin(twoBlooms);
    expect(pin2.gardenReady).toBe(true);
    expect(pin2.gardenNote).toBe("Garden ready · 2 blooms!");

    // Preserves Ink fallback when state.garden === undefined
    const { garden: _omit, ...withoutGarden } = base;
    expect(forestPin(withInkVars(withoutGarden, { garden_ripe: true })).gardenNote).toBe(
      "Garden strawberries ripe!",
    );
    expect(forestPin(withInkVars(withoutGarden, { garden_ripe: true })).gardenReady).toBe(false);
    expect(forestPin(withInkVars(withoutGarden, { sunberry_harvests: 2 })).gardenNote).toBe(
      "Sunberries blooming",
    );
    expect(forestPin(withInkVars(withoutGarden, { garden_planted: true })).gardenNote).toBe(
      "Garden growing",
    );
  });

  it("journal-map-helpers & journal.css define zero-text garden flower pin badge", () => {
    const helperSrc = readFileSync("src/ui/journal-map-helpers.ts", "utf8");
    const cssSrc = readFileSync("src/ui/journal.css", "utf8");

    expect(helperSrc).toContain('kind === "garden"');
    expect(helperSrc).toContain('"journal-atlas-badge is-garden"');
    expect(helperSrc).toContain("<circle cx=");
    expect(helperSrc).not.toContain("<text");
    expect(cssSrc).toContain(".journal-atlas-badge.is-garden");
  });
});

describe("Track E22: 6. Charm Pins x Statuses x Multi-Foe x Boss Encore", () => {
  it("startEncoreBattle applies Bubble Charm, Glasses & Magnet only when equipped", () => {
    const raw = createState(world, requireFixture("harness"));
    const base: State = { ...raw, critters: { ...raw.critters, gull: "calm" } };
    const plain = startEncoreBattle(world, base, "gull", ["brisk-breeze"], "instant");
    expect(plain.battle).not.toBeNull();
    expect(plain.battle?.statuses).toBeUndefined();
    expect(plain.battle?.lanternPeek).toBe(false);
    const encoreContent = world.encore;
    if (encoreContent === undefined) throw new Error("Missing encore content");
    const baseBonus = computeEncoreCoins(encoreContent, ["brisk-breeze"]);
    expect(plain.battle?.encore?.bonusCoins).toBe(baseBonus);

    const geared = withBadges(base, ["bubble-charm", "feelings-glasses", "sparkle-magnet"]);
    const boosted = startEncoreBattle(world, geared, "gull", ["brisk-breeze"], "instant");
    expect(boosted.battle?.statuses).toEqual({ bubbled: 2, distracted: 1 });
    expect(boosted.battle?.lanternPeek).toBe(true);
    expect(boosted.battle?.encore?.bonusCoins).toBe(battleRewardCoins(world, geared, baseBonus));
    expect(boosted.battle?.encore?.bonusCoins ?? 0).toBeGreaterThan(baseBonus);
  });

  it("Pure Heart blocks Cozy Apron/Treat Saver while Giddy doubles Pure Heart bonus", () => {
    const gull = world.critters.gull;
    if (gull === undefined) throw new Error("Missing gull critter");
    const treatId = world.treats[0]?.id;
    if (treatId === undefined) throw new Error("Missing specialty treat");
    const raw = createState(world, requireFixture("harness"));
    const base: State = {
      ...withBadges({ ...raw, critters: { ...raw.critters, gull: "calm" } }, [
        "cozy-apron",
        "treat-saver",
      ]),
      snacks: 3,
      treats: { [treatId]: 2 },
    };
    const pureState = startEncoreBattle(world, base, "gull", ["pure-heart"], "instant");
    const pureBattle = pureState.battle;
    if (pureBattle === null) throw new Error("Expected encore battle");

    // Direct applyPlainSnack is strictly blocked under Pure Heart
    const blockedSnack = applyPlainSnack(
      world,
      pureState,
      pureState,
      { ...pureBattle, calm: 0, energy: 3, feelings: ["hungry"] },
      gull,
      true,
      null,
      "hungry",
      "clear",
    );
    expect(blockedSnack.snacks).toBe(3);
    expect(blockedSnack.battle?.calm).toBe(0);
    expect(blockedSnack.battle?.energy).toBe(3);

    // Direct stepTreatMenu is strictly blocked and closes the tray
    const blockedTreat = stepTreatMenu(
      world,
      pureState,
      pureState,
      { ...pureBattle, calm: 0, treatMenu: true, treatSelected: 1, feelings: ["hungry"] },
      gull,
      { ...blankInput(), confirm: true },
      true,
      "clear",
    );
    expect(blockedTreat.treats?.[treatId]).toBe(2);
    expect(blockedTreat.battle?.calm).toBe(0);
    expect(blockedTreat.battle?.treatMenu).toBeUndefined();

    // Pure Heart + Giddy doubles the boosted Encore feeling bonus!
    const feelingBoost = encoreFeelingBonus(world, pureBattle);
    expect(feelingBoost).toBeGreaterThan(world.battle.feelingBonus);

    const normalMatchBattle: Battle = {
      ...pureBattle,
      phase: "check",
      command: "soothe",
      feelings: ["grumpy"],
      windUp: null,
      calm: 0,
    };
    const giddyMatchBattle: Battle = {
      ...normalMatchBattle,
      statuses: { giddy: 2 },
    };
    const normalRes = resolveCritterCheck(
      world, pureState, pureState, normalMatchBattle, normalMatchBattle, gull, "great", "clear",
    );
    const giddyRes = resolveCritterCheck(
      world, pureState, pureState, giddyMatchBattle, giddyMatchBattle, gull, "great", "clear",
    );
    expect((giddyRes.battle?.calm ?? 0) - (normalRes.battle?.calm ?? 0)).toBe(feelingBoost);
  });

  it("startFormationBattle & startBattle formation apply opening Charm Pins to all foes", () => {
    const base: State = {
      ...createState(world, requireFixture("harness")),
      area: "bay",
      calms: { pup: 1, crab: 1 },
      party: [
        {
          id: "maddie",
          xp: 0,
          x: 100,
          y: 100,
          facing: "right",
          motion: { distance: 0, moving: false },
          stillTicks: 0,
          trail: [],
        },
        {
          id: "sue",
          xp: 0,
          x: 80,
          y: 100,
          facing: "right",
          motion: { distance: 0, moving: false },
          stillTicks: 0,
          trail: [],
        },
      ],
    };
    const geared = withBadges(base, ["bubble-charm", "feelings-glasses"]);

    const plainForm = startFormationBattle(world, base, "bay-pair", "instant");
    expect(plainForm.lanternPeek).toBe(false);
    expect(plainForm.statuses).toBeUndefined();
    expect(plainForm.foes?.every((f) => f.statuses === undefined)).toBe(true);

    const gearedForm = startFormationBattle(world, geared, "bay-pair", "instant");
    expect(gearedForm.lanternPeek).toBe(true);
    expect(gearedForm.statuses).toEqual({ bubbled: 2, distracted: 1 });
    expect(gearedForm.foes?.length).toBe(2);
    expect(gearedForm.foes?.every((f) => f.statuses?.distracted === 1)).toBe(true);

    // startBattle biome formation path (wildTouch of pup in bay with maddie + calms>=1 -> bay-pair)
    const bayArea = requireArea("bay");
    const pup = world.critters.pup;
    if (pup === undefined) throw new Error("Missing pup critter");
    const wildTouch: Wild = {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: bayArea.width / 2,
      y: bayArea.height / 2,
      home: { x: bayArea.width / 2, y: bayArea.height / 2 },
      target: { x: bayArea.width / 2, y: bayArea.height / 2 },
      pauseTicks: 0,
      cooldownTicks: 0,
      facing: "left",
      moving: false,
      notice: 0,
    };
    const wildForm = startBattle(world, geared, pup, wildTouch, geared.player, "instant");
    expect(wildForm.foes?.length).toBe(2);
    expect(wildForm.lanternPeek).toBe(true);
    expect(wildForm.statuses?.bubbled).toBe(2);
    expect(wildForm.foes?.every((f) => f.statuses?.distracted === 1)).toBe(true);
  });

  it("isolates per-foe vs party statuses in multi-foe, spreads ricochet, counters & decays", () => {
    const base: State = {
      ...createState(world, requireFixture("harness")),
      area: "bay",
      party: [
        {
          id: "maddie", xp: 0, x: 100, y: 100, facing: "right",
          motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
        },
        {
          id: "sue", xp: 0, x: 80, y: 100, facing: "right",
          motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
        },
        {
          id: "jordan", xp: 0, x: 60, y: 100, facing: "right",
          motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
        },
      ],
    };

    // 1. Lullaby Bell (sleepy) & Lasso Loop (tangled) stick ONLY to targeted Foe 0
    const statusGeared = withBadges(base, ["lullaby-bell", "lasso-loop"]);
    const pair = startFormationBattle(world, statusGeared, "bay-pair", "instant");
    const foe0Critter = world.critters[pair.foes?.[0]?.critterId ?? ""];
    if (foe0Critter === undefined) throw new Error("Missing foe 0 critter");

    const lullabyTurn: Battle = {
      ...pair,
      phase: "check",
      command: "soothe",
      targetIndex: 0,
      feelings: [],
      windUp: null,
    };
    const afterLullaby = resolveCritterCheck(
      world, statusGeared, statusGeared, lullabyTurn, lullabyTurn, foe0Critter, "great", "clear",
    );
    expect(afterLullaby.battle?.foes?.[0]?.statuses?.sleepy).toBe(2);
    expect(afterLullaby.battle?.foes?.[1]?.statuses).toBeUndefined();

    // Switching target to Foe 1 does NOT leak Foe 0's sleepy status into battle.statuses!
    const onFoe1 = syncBattleTarget(
      afterLullaby.battle!, afterLullaby.battle!.foes!, 1, false,
    );
    expect(onFoe1.statuses?.sleepy).toBeUndefined();

    // Soothing Foe 0 drops its sleepy status and does NOT leak to Foe 1!
    const almostCalmFoes = (afterLullaby.battle?.foes ?? []).map((foe, idx) =>
      idx === 0 ? { ...foe, calm: foe.calmMax - 1 } : foe,
    );
    const finishFoe0Battle: Battle = {
      ...syncBattleTarget(afterLullaby.battle!, almostCalmFoes, 0, false),
      phase: "check",
      command: "soothe",
      feelings: [],
      windUp: null,
    };
    const afterFoe0Soothed = resolveCritterCheck(
      world, statusGeared, statusGeared, finishFoe0Battle, finishFoe0Battle,
      foe0Critter, "great", "clear",
    );
    expect(afterFoe0Soothed.battle?.foes?.[0]?.soothed).toBe(true);
    expect(afterFoe0Soothed.battle?.foes?.[0]?.statuses).toBeUndefined();
    expect(afterFoe0Soothed.battle?.foes?.[1]?.statuses).toBeUndefined();
    const afterAdvanceTarget = syncBattleTarget(
      afterFoe0Soothed.battle!, afterFoe0Soothed.battle!.foes!, 1, false,
    );
    expect(afterAdvanceTarget.statuses?.sleepy).toBeUndefined();

    // Lasso Loop applies tangled ONLY to targeted Foe 0
    const lassoState = stepLassoAssist(
      world,
      statusGeared,
      statusGeared,
      { ...pair, phase: "command", targetIndex: 0 },
      foe0Critter,
    );
    expect(lassoState.battle?.foes?.[0]?.statuses?.tangled).toBe(2);
    expect(lassoState.battle?.foes?.[1]?.statuses).toBeUndefined();

    // 2. Buddy Beat GREAT Juggle spreads distracted: 2 to EVERY unsoothed foe hit by ricochet,
    //    EVEN when Foe 0 ALREADY has distracted: 2!
    const buddyGeared = withBadges(base, ["buddy-beat", "bubble-charm", "friendship-ribbon"]);
    const trio = startFormationBattle(world, buddyGeared, "bay-trio", "instant");
    expect(trio.foes?.length).toBe(3);
    const trioFoe0Critter = world.critters[trio.foes?.[0]?.critterId ?? ""];
    if (trioFoe0Critter === undefined) throw new Error("Missing trio foe 0 critter");

    const preDistractedFoes = (trio.foes ?? []).map((foe, idx) =>
      idx === 0 ? { ...foe, statuses: { distracted: 2 } } : foe,
    );
    const juggleBattle: Battle = {
      ...syncBattleTarget(trio, preDistractedFoes, 0, false),
      phase: "check",
      command: "juggle",
      feelings: [],
      windUp: null,
    };
    const afterJuggle = resolveCritterCheck(
      world, buddyGeared, buddyGeared, juggleBattle, juggleBattle,
      trioFoe0Critter, "great", "clear",
    );
    expect(afterJuggle.battle?.foes?.[0]?.statuses?.distracted).toBe(2);
    expect(afterJuggle.battle?.foes?.[1]?.statuses?.distracted).toBe(2);
    expect(afterJuggle.battle?.foes?.[2]?.statuses?.distracted).toBe(2);

    // 3. Party statuses (bubbled via Cast, giddy via Play) stay shared across target switches!
    const castBattle: Battle = {
      ...trio,
      phase: "check",
      command: "cast",
      targetIndex: 0,
      statuses: undefined,
      feelings: [],
      windUp: null,
    };
    const afterCast = resolveCritterCheck(
      world, buddyGeared, buddyGeared, castBattle, castBattle, trioFoe0Critter, "great", "clear",
    );
    expect(afterCast.battle?.statuses?.bubbled).toBe(2);
    const playBattle: Battle = {
      ...afterCast.battle!,
      phase: "check",
      command: "play",
      targetIndex: 0,
      feelings: [],
      windUp: null,
    };
    const afterPlay = resolveCritterCheck(
      world, buddyGeared, buddyGeared, playBattle, playBattle, trioFoe0Critter, "great", "clear",
    );
    expect(afterPlay.battle?.statuses?.bubbled).toBe(2);
    expect(afterPlay.battle?.statuses?.giddy).toBe(2);
    const switched = syncBattleTarget(afterPlay.battle!, afterPlay.battle!.foes!, 1, false);
    expect(switched.statuses?.bubbled).toBe(2);
    expect(switched.statuses?.giddy).toBe(2);

    // 4. Counter Bell counters active bursting foe in multi-foe and soothes cleanly!
    const counterGeared = withBadges(base, ["counter-bell"]);
    const counterPair = startFormationBattle(world, counterGeared, "bay-pair", "instant");
    const nearCalmFoes = (counterPair.foes ?? []).map((foe, idx) =>
      idx === 0
        ? { ...foe, calm: foe.calmMax - 2 }
        : { ...foe, calm: foe.calmMax, soothed: true },
    );
    const burstingBattle: Battle = {
      ...syncBattleTarget(counterPair, nearCalmFoes, 0, false),
      phase: "check",
      check: {
        kind: "ring",
        side: "fae",
        big: false,
        tick: 19,
        spec: { kind: "ring", ticks: 40, targetTick: 20, greatWindow: 4, goodWindow: 8 },
      },
    };
    const burstCritter = world.critters[burstingBattle.critterId];
    if (burstCritter === undefined) throw new Error("Missing burst critter");
    const def = resolveBurstDefense(world, counterGeared, burstingBattle, burstCritter, 1, "great");
    expect(def.calm).toBe(burstCritter.calmMax);

    const afterCounter = stepBattle(
      world,
      { ...counterGeared, battle: burstingBattle },
      { ...blankInput(), confirm: true },
      false,
      "instant",
    );
    expect(afterCounter.battle?.phase).toBe("burstResult");
    expect(afterCounter.battle?.foes?.[0]?.soothed).toBe(true);
    const afterConfirm = stepBattle(
      world,
      { ...afterCounter, previousInput: blankInput() },
      { ...blankInput(), confirm: true },
      false,
      "instant",
    );
    expect(afterConfirm.battle?.phase).toBe("soothed");

    // 5. Turn decay decays party statuses once & each unsoothed foe's statuses once,
    //    and clears critter statuses on soothed foes!
    const decayFoes = (pair.foes ?? []).map((foe, idx) =>
      idx === 0
        ? { ...foe, statuses: { sleepy: 2, tangled: 1 } }
        : { ...foe, calm: foe.calmMax, soothed: true, statuses: { sleepy: 2 } },
    );
    const preDecay: Battle = {
      ...syncBattleTarget(
        { ...pair, statuses: { bubbled: 2, giddy: 1 } },
        decayFoes,
        0,
        false,
      ),
      phase: "burstResult",
      message: "Burst ended.",
      revealed: 12,
    };
    const afterDecay = stepBattle(
      world,
      { ...statusGeared, battle: preDecay },
      { ...blankInput(), confirm: true },
      false,
      "instant",
    );
    expect(afterDecay.battle?.statuses?.bubbled).toBe(1);
    expect(afterDecay.battle?.statuses?.giddy).toBeUndefined();
    expect(afterDecay.battle?.foes?.[0]?.statuses?.sleepy).toBe(1);
    expect(afterDecay.battle?.foes?.[0]?.statuses?.tangled).toBeUndefined();
    expect(afterDecay.battle?.foes?.[1]?.statuses).toBeUndefined();

    // Direct advanceMultiFoeTurn check too
    const steppedFoes = advanceMultiFoeTurn(world, statusGeared, preDecay, 2);
    expect(steppedFoes.battle.foes?.[0]?.statuses).toEqual({ sleepy: 1 });
    expect(steppedFoes.battle.foes?.[1]?.statuses).toBeUndefined();
  });
});

describe("Track E22: 7. Line-Budget & Purity Gate", () => {
  it("enforces all E22 file line budgets across src/", () => {
    const lineCount = (path: string): number =>
      readFileSync(path, "utf8").split("\n").length;

    expect(lineCount("src/core/weather-effects.ts")).toBeLessThan(300);
    expect(lineCount("src/main.ts")).toBeLessThan(880);

    for (const file of collectTsFiles("src/ui")) {
      expect(lineCount(file), `${file} exceeds 600 lines`).toBeLessThan(600);
    }
    for (const file of collectTsFiles("src/render")) {
      expect(lineCount(file), `${file} exceeds 600 lines`).toBeLessThan(600);
    }
    for (const file of collectTsFiles("src")) {
      if (file.endsWith("types.ts")) continue;
      expect(lineCount(file), `${file} exceeds 960 lines`).toBeLessThan(960);
    }
  });
});
