import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stripComments } from "../../../tools/purity";
import { decorFeedbackEffect } from "../../../src/ui/decor-picker";
import {
  decorFeedbackEffect as decorFeedbackEffectDirect,
} from "../../../src/ui/decor-picker-chrome";
import {
  buildPedestalsSection,
  buildShelfSection,
  buildVisitorsSection,
} from "../../../src/ui/decor-picker-sections";
import {
  buildPedestalsSection as buildPedestalsSectionDirect,
  buildShelfSection as buildShelfSectionDirect,
} from "../../../src/ui/decor-picker-shelves";
import {
  buildVisitorsSection as buildVisitorsSectionDirect,
  evaluateDecorStyleProgress,
  selectClubhouseVisitorState,
  visitorPortraitCast,
} from "../../../src/ui/decor-picker-visitors";
import { countPlantableBeds, plantAllEmptyBeds } from "../../../src/ui/workbench-actions";
import * as workbenchCosts from "../../../src/ui/workbench-costs";
import * as workbenchPanels from "../../../src/ui/workbench-panels";
import { formatMissingWorkbenchCost } from "../../../src/ui/workbench-panels";
import * as workbenchBanners from "../../../src/ui/workbench-banners";
import * as workbenchIntel from "../../../src/ui/workbench-intel";
import {
  evaluateExplorerGearMastery,
  evaluateSnackKitchen,
} from "../../../src/ui/workbench-intel";
import { chunkGroups } from "../../../vite.config";
import { areaConnectionErrors, hiddenPositions } from "../../../src/content/area-checks";
import {
  loadContent,
  parseGardenContent,
  storyTagErrors,
  storyTags,
} from "../../../src/content/load";
import {
  activeClubhouseVisitor,
  addSeed,
  advanceGardenOnCalm,
  advanceGardenOnChapter,
  availableStarScraps,
  bedSpriteFrame,
  bedStage,
  blankInput,
  bloomCount,
  bloomingBedCount,
  canCraftSnack,
  canUpgradeTool,
  carriedTreats,
  claimStarterSeeds,
  craftSnack,
  createCheck,
  createState,
  fluteTierBonuses,
  gardenBeds,
  harvestBed,
  journalNotes,
  lanternTierBonuses,
  lassoTierBonuses,
  nearbyResonanceBell,
  parseSave,
  plantSeed,
  propState,
  propStateName,
  purchaseSeed,
  seedCount,
  serializeSave,
  stableHash,
  startDialogue,
  step,
  toolTierOf,
  upgradeTool,
  waterBed,
  type ActionFrame,
  type Area,
  type Battle,
  type Fixture,
  type Point,
  type State,
  type World,
} from "../../../src/core";
import {
  stepFluteAssist,
  stepLassoAssist,
  stepTreatMenu,
} from "../../../src/core/battle-assists";
import { treatTrayItems } from "../../../src/core/battle-view";
import * as decorCore from "../../../src/core/decor";
import * as decorSwatches from "../../../src/core/decor-swatches";
import * as workbenchCore from "../../../src/core/workbench";
import * as workbenchTiers from "../../../src/core/workbench-tiers";
import {
  createInkState,
  inkVariable,
  runInk,
  setInkVariables,
  type InkFacts,
} from "../../../src/core/ink";
import {
  evaluateRoomPostcardPerch,
  ROOM_POSTCARD_PERCHES,
} from "../../../src/render/clubhouse-display";
import {
  evaluateRoomPostcardPerch as evaluateRoomPostcardPerchDirect,
  ROOM_POSTCARD_PERCHES as ROOM_POSTCARD_PERCHES_DIRECT,
} from "../../../src/render/clubhouse-display-perches";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
  type HealBurstParticle,
} from "../../../src/render/overworld-heal-vfx";
import {
  emitToolBurst,
  isToolBurstKind,
  TOOL_BURST_TICKS,
  TOOL_BURST_TINTS,
} from "../../../src/render/overworld-tool-vfx";
import { computeLanternVisuals } from "../../../src/render/view-projections";
import {
  clubhouseCloseBurstKind,
  snapshotClubhouseActivity,
} from "../../../src/shell/tick-effects";

const content = loadContent();
const { world } = content;
const { story } = world;
const blank: ActionFrame = blankInput();
const quiet: InkFacts = {
  calmed: {},
  coins: 0,
  snacks: 0,
  prizes: [],
  plushesLeft: 0,
  tickets: 0,
};
const owlCalm: InkFacts = {
  calmed: { owl: true },
  coins: 0,
  snacks: 0,
  prizes: [],
  plushesLeft: 0,
  tickets: 0,
};

function fixtureOf(name: string): Fixture {
  const f = content.fixtures[name];
  if (f === undefined) throw new Error(`missing fixture ${name}`);
  return f;
}

function press(state: State, key: "confirm" | "cancel" = "confirm"): State {
  const down = step(world, state, { ...blank, [key]: true }).state;
  return step(world, down, blank).state;
}

function frameWith(patch: Partial<ActionFrame>): ActionFrame {
  return { ...blank, ...patch };
}

function battleFixtureState(
  critterId: string,
  statePatch: Partial<State> = {},
  battlePatch: Partial<Battle> = {},
): State {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`missing critter ${critterId}`);
  const base = createState(world, fixtureOf("plaza"));
  const battle: Battle = {
    critterId,
    den: null,
    entry: base.player,
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    selected: 0,
    command: null,
    energy: 1,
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
    sparkle: 0,
    ...battlePatch,
  };
  return { ...base, ...statePatch, battle };
}

type Played = { lines: string[]; tags: string[][]; ink: string };

function play(ink: string, knot: string, choices: number[] = [], facts = quiet): Played {
  const lines: string[] = [];
  const tags: string[][] = [];
  let result = runInk(story, ink, { type: "start", knot }, facts);
  let choice = 0;
  for (let count = 0; count < 60; count += 1) {
    if (result.line !== null) {
      lines.push(result.line.text);
      tags.push(result.line.tags);
    }
    if (result.ended) break;
    result = result.choices.length > 0
      ? runInk(story, result.ink, { type: "choose", index: choices[choice++] ?? 0 }, facts)
      : runInk(story, result.ink, { type: "next" }, facts);
  }
  return { lines, tags, ink: result.ink };
}

const variable = (ink: string, name: string): unknown => inkVariable(story, ink, name);

const calmInk = (ink: string): string => {
  const ran = play(ink, "on_calm");
  expect(ran.lines).toEqual([]);
  return ran.ink;
};

describe("magical garden and inventor workbench", () => {
  it("loads garden content cleanly and rejects malformed definitions", () => {
    expect(world.garden.bedCount).toBe(4);
    expect(world.garden.seeds.map((s) => s.id)).toEqual([
      "sunberry",
      "bubblegum-mint",
      "snowdrop-clover",
      "starlight-berry",
    ]);
    expect(world.garden.seeds.map((s) => s.calmsToBloom)).toEqual([2, 2, 3, 3]);
    expect(world.garden.snacks.map((s) => s.id)).toEqual([
      "starberry-mac",
      "fizzy-mint-cocoa",
      "snowdrop-shortbread",
      "golden-dino-nuggets",
    ]);
    expect(world.garden.upgrades).toHaveLength(6);
    expect(() =>
      parseGardenContent({ bedCount: 2 }, "bad.json", world.critters, world.treats),
    ).toThrow();
  });

  it("grows 4 planter beds deterministically across battle calms, watering, and chapters", () => {
    let state = createState(world, fixtureOf("clubhouse"));
    expect(state.garden).toBeUndefined();
    expect(state.seedPouch).toBeUndefined();
    expect(state.toolTiers).toBeUndefined();

    state = claimStarterSeeds(world, state);
    expect(seedCount(state, "sunberry")).toBe(2);
    expect(claimStarterSeeds(world, state)).toBe(state);

    state = addSeed(state, "bubblegum-mint", 1);
    state = addSeed(state, "snowdrop-clover", 1);
    state = addSeed(state, "starlight-berry", 1);

    state = plantSeed(world, state, 0, "sunberry");
    state = plantSeed(world, state, 1, "bubblegum-mint");
    state = plantSeed(world, state, 2, "snowdrop-clover");
    state = plantSeed(world, state, 3, "starlight-berry");

    expect(gardenBeds(state).map((b) => bedStage(world.garden, b))).toEqual([
      "seedling",
      "seedling",
      "seedling",
      "seedling",
    ]);
    const bed0 = gardenBeds(state)[0];
    if (bed0 === undefined) throw new Error("missing bed 0");
    expect(bedSpriteFrame(world.garden, bed0)).toBe("sunberry-seedling");

    state = waterBed(world.garden, state, 2);
    const bed2Watered = gardenBeds(state)[2];
    if (bed2Watered === undefined) throw new Error("missing bed 2");
    expect(bedStage(world.garden, bed2Watered)).toBe("sprout");
    expect(bed2Watered.watered).toBe(true);
    expect(waterBed(world.garden, state, 2)).toBe(state);

    state = advanceGardenOnCalm(world.garden, state, 1);
    expect(gardenBeds(state).map((b) => bedStage(world.garden, b))).toEqual([
      "sprout",
      "sprout",
      "sprout",
      "sprout",
    ]);
    expect(gardenBeds(state)[2]?.watered).toBe(false);

    state = advanceGardenOnCalm(world.garden, state, 1);
    expect(gardenBeds(state).map((b) => bedStage(world.garden, b))).toEqual([
      "blooming",
      "blooming",
      "blooming",
      "sprout",
    ]);
    expect(bloomingBedCount(world.garden, state)).toBe(3);

    state = { ...state, ink: setInkVariables(state.ink, { club_open: true }) };
    state = advanceGardenOnChapter(world, state);
    const bed3 = gardenBeds(state)[3];
    if (bed3 === undefined) throw new Error("missing bed 3");
    expect(bedStage(world.garden, bed3)).toBe("blooming");
    expect(bedSpriteFrame(world.garden, bed3)).toBe("starlight-berry-blooming");

    const startSnacks = state.snacks;
    const h0 = harvestBed(world.garden, state, 0);
    expect(h0).toMatchObject({ harvested: true, bloomId: "sunberry", bloomYield: 2 });
    expect(h0.state.treats?.["sunberry-nectar"]).toBe(1);
    state = harvestBed(world.garden, h0.state, 1).state;
    expect(state.snacks).toBe(startSnacks + 1);
    state = harvestBed(world.garden, state, 2).state;
    expect(state.treats?.["maple-brittle"]).toBe(1);
    state = harvestBed(world.garden, state, 3).state;

    expect(bloomCount(state, "sunberry")).toBe(2);
    expect(bloomCount(state, "mint-leaf")).toBe(2);
    expect(bloomCount(state, "frost-clover")).toBe(2);
    expect(bloomCount(state, "starlight-petal")).toBe(2);
    expect(gardenBeds(state).every((b) => bedStage(world.garden, b) === "empty")).toBe(true);
  });

  it("crafts magical snacks that restore full leaves and grant bonus battle Sparkle", () => {
    let state = createState(world, fixtureOf("clubhouse"));
    state = {
      ...state,
      coins: 80,
      calms: { frog: 3 },
      garden: {
        beds: gardenBeds(state),
        blooms: {
          sunberry: 3,
          "mint-leaf": 2,
          "frost-clover": 2,
          "starlight-petal": 2,
        },
      },
    };
    expect(canCraftSnack(world.garden, state, "starberry-mac")).toBe(true);
    state = craftSnack(world.garden, state, "starberry-mac");
    state = craftSnack(world.garden, state, "golden-dino-nuggets");
    expect(state.treats?.["starberry-mac"]).toBe(1);
    expect(state.treats?.["golden-dino-nuggets"]).toBe(1);
    expect(carriedTreats(world, state).map((t) => t.id)).toEqual([
      "starberry-mac",
      "golden-dino-nuggets",
    ]);

    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    const inBattle = battleFixtureState(
      "fountain-frog",
      { treats: { "golden-dino-nuggets": 1 }, stickers: ["fountain-frog"] },
      { energy: 1, calm: 0, sparkle: 1, treatMenu: true },
    );
    if (inBattle.battle === null) throw new Error("expected battle");
    const tray = treatTrayItems(world, inBattle, frog);
    const nugIndex = tray.findIndex((item) => item.id === "golden-dino-nuggets");
    expect(nugIndex).toBeGreaterThanOrEqual(0);
    expect(tray[nugIndex]?.favourite).toBe(true);

    const targeting = stepTreatMenu(
      world,
      inBattle,
      inBattle,
      inBattle.battle,
      frog,
      { ...blank, choose: nugIndex },
      false,
    );
    const used = step(world, targeting, { ...blank, choose: 0 }).state;
    expect(used.battle?.energy).toBe(frog.energyMax);
    expect(used.battle?.calm).toBeGreaterThanOrEqual(95);
    expect(used.battle?.sparkle).toBe(3);
    expect(used.treats).toBeUndefined();
  });

  it("upgrades Lantern, Lasso, and Flute from Tier 1 to Tier 3 with gameplay effects", () => {
    let state = createState(world, fixtureOf("clubhouse"));
    expect(lanternTierBonuses(state)).toMatchObject({
      tier: 1,
      rangeScale: 1,
      spotlightWidth: 540,
      spotlightHeight: 480,
      spotlightTint: 0xb98eff,
    });
    expect(lassoTierBonuses(state)).toMatchObject({
      tier: 1,
      reachScale: 1,
      battleCalmBonus: 0,
      battleSparkleBonus: 0,
    });
    expect(fluteTierBonuses(state)).toMatchObject({
      tier: 1,
      maxBattleUses: 1,
      battleCalmBonus: 0,
      bellRadiusScale: 1,
    });

    state = {
      ...state,
      coins: 300,
      calms: { frog: 10, pup: 10 },
      caughtFish: { koi: 6 },
      garden: {
        beds: gardenBeds(state),
        blooms: {
          sunberry: 8,
          "mint-leaf": 8,
          "frost-clover": 8,
          "starlight-petal": 8,
        },
      },
    };
    expect(availableStarScraps(state)).toBe(26);

    const tools: readonly ("lantern" | "lasso" | "flute")[] = ["lantern", "lasso", "flute"];
    for (const tool of tools) {
      expect(canUpgradeTool(world.garden, state, tool)).toBe(true);
      state = upgradeTool(world.garden, state, tool);
      expect(toolTierOf(state, tool)).toBe(2);
      state = upgradeTool(world.garden, state, tool);
      expect(toolTierOf(state, tool)).toBe(3);
      expect(canUpgradeTool(world.garden, state, tool)).toBe(false);
    }

    const lanternFrame = computeLanternVisuals(
      { ...state, lantern: true, tick: 10 },
      { x: 400, y: 400 },
      1,
      9,
      true,
      true,
    );
    expect(lanternFrame).toMatchObject({
      spotlightWidth: 860,
      spotlightHeight: 740,
      spotlightTint: 0xf0ccff,
      glowRevealBonus: 260,
    });

    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    const lassoBase = battleFixtureState("fountain-frog", { toolTiers: { lasso: 3 } });
    if (lassoBase.battle === null) throw new Error("expected battle");
    const lassoed = stepLassoAssist(world, lassoBase, lassoBase, lassoBase.battle, frog);
    expect(lassoed.battle?.calm).toBe(world.battle.lassoAssist.calm + 15);
    expect(lassoed.battle?.sparkle).toBe(1);

    const fluteBase = battleFixtureState(
      "fountain-frog",
      {
        toolTiers: { flute: 3 },
        ink: setInkVariables(createState(world, fixtureOf("plaza")).ink, {
          has_flute: true,
          pup_friend: true,
        }),
        party: createState(world, fixtureOf("clubhouse")).party,
      },
      { energy: 2, calm: 0, sparkle: 0 },
    );
    if (fluteBase.battle === null) throw new Error("expected battle");
    const firstBlow = stepFluteAssist(world, fluteBase, fluteBase, fluteBase.battle, frog);
    expect(firstBlow).not.toBeNull();
    if (firstBlow === null || firstBlow.battle === null) throw new Error("expected first blow");
    expect(firstBlow.battle.fluteUsed).toBeUndefined();
    expect(firstBlow.battle.fluteUses).toBe(1);
    expect(firstBlow.battle.sparkle).toBe(1);

    const secondBlow = stepFluteAssist(world, firstBlow, firstBlow, firstBlow.battle, frog);
    expect(secondBlow?.battle?.fluteUsed).toBe(true);
    expect(secondBlow?.battle?.fluteUses).toBe(2);

    const mist = world.areas.mist;
    if (mist === undefined) throw new Error("missing mist area");
    const bell = mist.puzzles?.bells?.[0];
    if (bell !== undefined) {
      const farPt = { x: bell.x + (bell.radius ?? 130) + 40, y: bell.y };
      expect(nearbyResonanceBell(mist, farPt, 1)).toBeUndefined();
      expect(nearbyResonanceBell(mist, farPt, fluteTierBonuses(state).bellRadiusScale)).toBe(bell);
    }
  });

  it("wires seed shop tags, workbench events, and hash-safe v10 save round-trips", () => {
    const tagProblems = storyTagErrors(
      storyTags(world.story),
      world.areas,
      Object.fromEntries(world.arcade.counter.prizes.map((p) => [p.prize, p.price])),
      Object.fromEntries(world.treats.map((t) => [t.id, t.price])),
      Object.fromEntries(world.treatBaskets.map((b) => [b.id, b.price])),
      Object.fromEntries(world.garden.seeds.map((s) => [s.id, s.price])),
    );
    expect(tagProblems).toEqual([]);

    const clubStart = createState(world, fixtureOf("clubhouse"));
    let wbState = startDialogue(world, clubStart, "club_workbench");
    let openedTab: string | null = null;
    for (let i = 0; i < 40 && wbState.dialogue !== null; i += 1) {
      const res = step(world, wbState, { ...blank, confirm: i % 2 === 0 });
      wbState = res.state;
      for (const ev of res.events) {
        if (ev.type === "open-workbench") openedTab = ev.tab;
      }
    }
    expect(openedTab).toBe("workbench");

    let shopState = createState(world, fixtureOf("market"));
    shopState = {
      ...shopState,
      coins: 30,
      ink: setInkVariables(shopState.ink, { clubhouse_claimed: true, market_visited: true }),
    };
    shopState = startDialogue(world, shopState, "garden_seed_stall");
    while (
      shopState.dialogue !== null &&
      shopState.dialogue.revealed < shopState.dialogue.text.length
    ) {
      shopState = press(shopState);
    }
    shopState = step(world, shopState, { ...blank, choose: 0 }).state;
    expect(seedCount(shopState, "sunberry")).toBe(1);
    expect(shopState.coins).toBe(24);

    const template = createState(world, fixtureOf("new-game"));
    let rich = purchaseSeed(world.garden, createState(world, fixtureOf("clubhouse")), "sunberry");
    rich = { ...rich, coins: 100 };
    rich = purchaseSeed(world.garden, rich, "sunberry");
    rich = plantSeed(world, rich, 0, "sunberry");
    rich = { ...rich, toolTiers: { lantern: 2, lasso: 3, flute: 2 } };
    const loaded = parseSave(serializeSave(rich), template);
    expect(loaded).not.toBeNull();
    expect(stableHash(loaded)).toBe(stableHash(rich));

    expect(
      parseSave(
        JSON.stringify({ version: 10, state: { ...rich, toolTiers: { lantern: 9 } } }),
        template,
      ),
    ).toBeNull();
    expect(
      parseSave(
        JSON.stringify({ version: 10, state: { ...rich, seedPouch: { "fake-seed": 2 } } }),
        template,
      ),
    ).toBeNull();
    expect(
      parseSave(
        JSON.stringify({ version: 10, state: { ...rich, garden: { beds: [] } } }),
        template,
      ),
    ).toBeNull();
  });
});

describe("clubhouse fridge, deck strawberry garden, and room rules", () => {
  const fresh = createInkState(story, 1);
  const claimed = play(fresh, "clubhouse", [], owlCalm).ink;
  const fixed = play(claimed, "club_fridge").ink;
  const planted = play(fixed, "club_garden").ink;

  const picked = (times: number): string => {
    let ink = planted;
    for (let count = 0; count < times; count += 1)
      ink = play(calmInk(calmInk(calmInk(ink))), "club_garden").ink;
    return ink;
  };

  it("fixes Sue's fridge, plants Jordan's strawberries, and ripens them across calms", () => {
    const fix = play(claimed, "club_fridge");
    expect(variable(fix.ink, "fridge_fixed")).toBe(true);
    expect(fix.lines.at(-1)).toBe("Jordan, didn't you bring seeds?");
    const laterFix = play(play(claimed, "club_garden").ink, "club_fridge");
    expect(laterFix.lines.at(-1)).toBe(
      "Ta-da! Cold and humming. Now the club needs something to keep in it.",
    );
    expect(play(fixed, "club_fridge").lines).toEqual([
      "The fridge hums away, nice and cold. It's empty.",
    ]);
    expect(play(planted, "club_fridge").lines).toEqual([
      "The fridge hums away, nice and cold. Strawberries from the deck will keep in here.",
    ]);

    expect(variable(calmInk(calmInk(fixed)), "garden_calms")).toBe("0");
    const one = calmInk(planted);
    expect({
      calms: variable(one, "garden_calms"),
      sprouted: variable(one, "garden_sprouted"),
      ripe: variable(one, "garden_ripe"),
    }).toEqual({ calms: "1", sprouted: true, ripe: false });

    const three = calmInk(calmInk(one));
    expect(variable(three, "garden_ripe")).toBe(true);
    expect(variable(calmInk(three), "garden_calms")).toBe("3");

    const pick = play(three, "club_garden");
    expect({
      baskets: variable(pick.ink, "fridge_baskets"),
      ripe: variable(pick.ink, "garden_ripe"),
      calms: variable(pick.ink, "garden_calms"),
    }).toEqual({ baskets: "1", ripe: false, calms: "1" });
    expect(variable(calmInk(calmInk(pick.ink)), "garden_ripe")).toBe(true);

    const unfixed = calmInk(calmInk(calmInk(play(claimed, "club_garden").ink)));
    const wait = play(unfixed, "club_garden");
    expect(wait.lines.at(-1)).toContain("fridge isn't working yet");
    expect(variable(wait.ink, "fridge_baskets")).toBe("0");
  });

  it("dispenses fridge snack baskets through dialogue and validates gift tags", () => {
    const two = picked(2);
    expect(variable(two, "fridge_baskets")).toBe("2");
    const take = play(two, "club_fridge", [0]);
    expect(take.tags.filter((tags) => tags.includes("gift: snack 3"))).toHaveLength(2);
    expect(variable(take.ink, "fridge_baskets")).toBe("0");

    const leave = play(two, "club_fridge", [1]);
    expect(leave.lines.at(-1)).toBe("They'll keep.");
    expect(variable(leave.ink, "fridge_baskets")).toBe("2");

    const harness = world.areas.harness;
    const spawn = harness?.spawns.start;
    if (harness === undefined || spawn === undefined) throw new Error("no harness");
    const point: Point = { x: spawn.x, y: spawn.y - 45 };
    const room: Area = {
      ...harness,
      interactables: [{ id: "fridge", knot: "club_fridge.take", point, prompt: "Look" }],
    };
    const testWorld: World = { ...world, areas: { ...world.areas, harness: room } };
    const start: State = {
      ...createState(testWorld, { area: "harness", spawn: "start", seed: 1 }),
      facing: "up",
      ink: picked(1),
    };
    const before = start.snacks;
    const open = step(testWorld, start, frameWith({ confirm: true })).state;
    expect(open.dialogue?.text).toBe("Fae packs three strawberry snacks into her backpack.");
    expect(open.snacks).toBe(before + 3);

    const fridgeRoom: Area = {
      ...harness,
      interactables: [{ id: "fridge", knot: "club_fridge", point, prompt: "Look" }],
    };
    const fridgeWorld: World = { ...world, areas: { ...world.areas, harness: fridgeRoom } };
    let state: State = { ...start, ink: picked(2) };
    state = step(fridgeWorld, state, frameWith({ confirm: true })).state;
    for (let count = 0; count < 600 && state.dialogue !== null; count += 1)
      state = step(fridgeWorld, state, frameWith({ confirm: count % 2 === 1 })).state;
    expect(state.snacks).toBe(before + 6);
    expect(variable(state.ink, "fridge_baskets")).toBe("0");

    expect(storyTagErrors(["gift: snack 3"], {})).toEqual([]);
    expect(storyTagErrors(["gift: snack 0", "gift: cookie 2", "gift: snack"], {})).toEqual([
      'invalid gift tag "gift: snack 0"',
      'invalid gift tag "gift: cookie 2"',
      'invalid gift tag "gift: snack"',
    ]);
  });

  it("runs the calm hook after a won battle to grow the deck garden", () => {
    function winBattle(ink: string): State {
      const frog = world.critters["fountain-frog"];
      const plaza = world.areas.plaza;
      const fixture = fixtureOf("plaza");
      if (frog === undefined || plaza === undefined) throw new Error("content missing");
      const clone = {
        ...frog,
        id: "hook-critter",
        species: "hook",
        sticker: { ...frog.sticker, id: "hook-sticker" },
      };
      const testWorld: World = {
        ...world,
        critters: { ...world.critters, "hook-critter": clone },
        areas: {
          ...world.areas,
          plaza: {
            ...plaza,
            critters: [...plaza.critters, { id: "hook-critter", point: { x: 500, y: 850 } }],
          },
        },
      };
      let state: State = { ...createState(testWorld, fixture), ink, player: { x: 574, y: 850 } };
      state = step(testWorld, state, frameWith({ move: { x: -1, y: 0 } })).state;
      const battle = state.battle;
      if (battle === null) throw new Error("no battle");
      state = {
        ...state,
        battle: {
          ...battle,
          phase: "check",
          message: "",
          revealed: 0,
          command: "soothe",
          calm: clone.calmMax - 1,
          check: { ...createCheck(testWorld.battle.commands.soothe.check, "critter"), tick: 38 },
        },
      };
      state = step(testWorld, state, blank).state;
      state = step(testWorld, state, frameWith({ confirm: true })).state;
      for (let count = 0; count < 800 && state.battle !== null; count += 1) {
        state = step(testWorld, state, blank).state;
        state = step(testWorld, state, frameWith({ confirm: true })).state;
      }
      expect(state.battle).toBeNull();
      expect(state.critters["hook-critter"]).toBe("calm");
      return state;
    }

    const won = winBattle(planted);
    expect({
      calms: variable(won.ink, "garden_calms"),
      sprouted: variable(won.ink, "garden_sprouted"),
    }).toEqual({ calms: "1", sprouted: true });
    expect(variable(winBattle(fixed).ink, "garden_calms")).toBe("0");
  });

  it("tracks journal notes, ladder entry, prop states, and room connectivity", () => {
    const notes = (ink: string): string[] => {
      const state = createState(world, { area: "woods", spawn: "pass", seed: 1 });
      return journalNotes(world, { ...state, ink });
    };
    const growing = calmInk(planted);
    expect(notes(growing)).toEqual(
      expect.arrayContaining([
        "Jordan planted strawberries on the clubhouse deck. Every critter I calm helps them grow.",
        "Sue fixed the clubhouse's old fridge. It's cold and humming!",
      ]),
    );
    const ripe = calmInk(calmInk(growing));
    expect(notes(ripe)[0]).toBe("The strawberries on the clubhouse deck are ripe!");
    const stocked = play(ripe, "club_garden").ink;
    expect(notes(stocked)[0])
      .toBe("There are cold strawberries in the clubhouse fridge: snacks for the road!");

    const club = world.areas.clubhouse;
    const woods = world.areas.woods;
    if (club === undefined || woods === undefined) throw new Error("no clubhouse or woods");

    const walk = (area: string, spawn: string, ink: string, move: Point, ticks: number): State => {
      let state: State = { ...createState(world, { area, spawn, seed: 1 }), ink };
      for (
        let tick = 0;
        tick < ticks && state.dialogue === null && state.transition === null;
        tick += 1
      ) {
        state = step(world, state, frameWith({ move })).state;
      }
      return state;
    };

    expect(walk("woods", "clubhouse", fresh, { x: 0, y: -1 }, 120).dialogue?.knot)
      .toBe("club_ladder");
    expect(variable(play(fresh, "club_ladder", [], owlCalm).ink, "clubhouse_claimed")).toBe(false);
    expect(walk("woods", "clubhouse", claimed, { x: 0, y: -1 }, 120).transition?.target)
      .toEqual({ area: "clubhouse", spawn: "ladder" });
    expect(walk("clubhouse", "ladder", claimed, { x: 0, y: 1 }, 120).transition?.target)
      .toEqual({ area: "woods", spawn: "clubhouse" });

    const shown = (ink: string): Record<string, string> =>
      Object.fromEntries(
        club.props
          .filter((prop) => prop.id === "fridge" || prop.id === "garden")
          .map((prop) => [prop.id, propStateName(world, ink, prop)]),
      );
    expect(shown(claimed)).toEqual({ fridge: "default", garden: "default" });
    expect(shown(fixed)).toEqual({ fridge: "fixed", garden: "default" });
    expect(shown(planted)).toEqual({ fridge: "fixed", garden: "planted" });
    expect(shown(growing)).toEqual({ fridge: "fixed", garden: "growing" });
    expect(shown(ripe)).toEqual({ fridge: "fixed", garden: "ripe" });
    expect(shown(stocked)).toEqual({ fridge: "fixed", garden: "growing" });

    const garden = club.props.find((prop) => prop.id === "garden");
    if (garden === undefined) throw new Error("no garden prop");
    expect(new Set(Object.values(garden.states).map((s) => JSON.stringify(s.footprint))).size)
      .toBe(1);
    expect(propState(world, ripe, garden).flat).toBe(false);

    expect(club.interactables.map((item) => [item.id, item.knot])).toEqual([
      ["club-fridge", "club_fridge"],
      ["club-garden", "club_garden"],
      ["comics", "club_comics"],
      ["bottles", "club_bottles"],
      ["chest", "club_chest"],
      ["club-decor", "club_decor"],
      ["club-workbench", "club_workbench"],
      ["club-magical-garden", "club_magical_garden"],
    ]);
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party)
        .filter((error) => /^(clubhouse|woods):/.test(error)),
    ).toEqual([]);
    expect(hiddenPositions(club, world.tunables.playerRadius)).toEqual([]);
  }, 30_000);

  it("classifies Clubhouse close bursts & evaluates workbench-craft and decor-style VFX", () => {
    const base = createState(world, fixtureOf("clubhouse"));
    const before = snapshotClubhouseActivity(base);
    expect(clubhouseCloseBurstKind(before, snapshotClubhouseActivity(base))).toBeNull();

    const upgraded = snapshotClubhouseActivity({ ...base, toolTiers: { lantern: 2 } });
    expect(clubhouseCloseBurstKind(before, upgraded)).toBe("workbench-craft");

    const crafted = snapshotClubhouseActivity({ ...base, treats: { "starberry-mac": 1 } });
    expect(clubhouseCloseBurstKind(before, crafted)).toBe("workbench-craft");

    const harvested = snapshotClubhouseActivity({
      ...base,
      garden: { beds: gardenBeds(base), blooms: { sunberry: 2 } },
    });
    expect(clubhouseCloseBurstKind(before, harvested)).toBe("workbench-craft");

    const styled = snapshotClubhouseActivity({
      ...base,
      decor: { swatch: "starlight-cozy", unlockedSwatches: ["classic", "starlight-cozy"] },
    });
    expect(clubhouseCloseBurstKind(before, styled)).toBe("decor-style");
    expect(
      clubhouseCloseBurstKind(before, { ...styled, toolTiers: upgraded.toolTiers }),
    ).toBe("workbench-craft");

    expect(TOOL_BURST_TINTS["workbench-craft"]).toEqual([
      0xffe478, 0x9be8be, 0xffc668, 0x8be2f7, 0xfff5c4,
    ]);
    expect(TOOL_BURST_TINTS["decor-style"]).toEqual([
      0xffa8c8, 0xffe478, 0xd4b6fa, 0xfff5c4, 0x9be8be,
    ]);

    const anchor: Point = { x: 640, y: 420 };
    for (const kind of ["workbench-craft", "decor-style"] as const) {
      expect(isToolBurstKind(kind)).toBe(true);
      expect(HEAL_BURST_TINTS[kind]).toEqual(TOOL_BURST_TINTS[kind]);

      const direct: HealBurstParticle[] = [];
      emitToolBurst(direct, anchor, 8, kind, false);
      const viaHeal = computeOverworldHealBurst([anchor], 8, kind, false);
      expect(viaHeal).toEqual(direct);
      expect(viaHeal).toHaveLength(8);
      expect(viaHeal.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
      expect(viaHeal.filter((p) => p.sprite === "energyRing")).toHaveLength(1);
      expect(viaHeal.filter((p) => p.sprite === "sparkle")).toHaveLength(4);
      expect(viaHeal.filter((p) => p.sprite === "heart")).toHaveLength(2);

      const rmEarly = computeOverworldHealBurst([anchor], 4, kind, true);
      const rmMid = computeOverworldHealBurst([anchor], 16, kind, true);
      expect(rmEarly).toHaveLength(8);
      expect(rmEarly.every((p) => p.rotation === 0)).toBe(true);
      expect(
        rmEarly.map((p) => [p.sprite, p.x, p.y, p.scale]),
      ).toEqual(rmMid.map((p) => [p.sprite, p.x, p.y, p.scale]));
      expect(computeOverworldHealBurst([anchor], TOOL_BURST_TICKS, kind, false)).toEqual([]);
    }

    const healVfxLines = readFileSync("src/render/overworld-heal-vfx.ts", "utf8")
      .trimEnd()
      .split("\n").length;
    const toolVfxLines = readFileSync("src/render/overworld-tool-vfx.ts", "utf8")
      .trimEnd()
      .split("\n").length;
    const tickLines = readFileSync("src/shell/tick-effects.ts", "utf8")
      .trimEnd()
      .split("\n").length;
    expect(healVfxLines).toBeLessThan(265);
    expect(toolVfxLines).toBeLessThanOrEqual(180);
    expect(tickLines).toBeLessThan(255);
  });

  it("keeps decor-picker and zero-cycle decor-picker-chrome within split budgets", () => {
    expect(decorFeedbackEffect).toBe(decorFeedbackEffectDirect);
    expect(decorFeedbackEffect("open")).toBe("card-open");
    expect(decorFeedbackEffect("buy")).toBe("tool-sparkle");
    expect(decorFeedbackEffect("toggle")).toBe("sticker-peel");

    const pickerSrc = readFileSync("src/ui/decor-picker.ts", "utf8");
    const chromeSrc = readFileSync("src/ui/decor-picker-chrome.ts", "utf8");
    expect(pickerSrc.trimEnd().split("\n").length).toBeLessThan(260);
    expect(chromeSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(chromeSrc).not.toContain("./decor-picker\"");
    expect(chromeSrc).not.toContain("./decor-picker'");

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/decor-picker-chrome.ts"));
    expect(matched?.name).toBe("ui-overlays");
  });

  it("evaluates 0..7 Cozy Room Style mastery, §1.2 visitor portraits, and one-tap invites", () => {
    const fresh = evaluateDecorStyleProgress({ decor: undefined }, null, null);
    expect(fresh).toEqual({
      completed: 0,
      total: 7,
      percent: 0,
      complete: false,
      swatchesUnlocked: 0,
      swatchesTotal: 4,
      hasPedestals: false,
      hasPostcard: false,
      hasRecord: false,
    });

    const partial = evaluateDecorStyleProgress(
      {
        decor: {
          swatch: "starlight-cozy",
          unlockedSwatches: ["sunlit-meadow", "starlight-cozy"],
          pedestals: true,
        },
      },
      null,
      "clubhouse",
    );
    expect(partial.completed).toBe(4);
    expect(partial.total).toBe(7);
    expect(partial.percent).toBe(57);
    expect(partial.complete).toBe(false);
    expect(partial.swatchesUnlocked).toBe(2);
    expect(partial.hasPedestals).toBe(true);
    expect(partial.hasPostcard).toBe(false);
    expect(partial.hasRecord).toBe(true);

    const full = evaluateDecorStyleProgress(
      {
        decor: {
          swatch: "pinecone-cabin",
          unlockedSwatches: [
            "sunlit-meadow",
            "starlight-cozy",
            "bubblegum-beach",
            "pinecone-cabin",
          ],
          pedestals: true,
        },
      },
      "pc-1",
      "home",
    );
    expect(full).toEqual({
      completed: 7,
      total: 7,
      percent: 100,
      complete: true,
      swatchesUnlocked: 4,
      swatchesTotal: 4,
      hasPedestals: true,
      hasPostcard: true,
      hasRecord: true,
    });

    expect(visitorPortraitCast("sue", false)).toBe("sue");
    expect(visitorPortraitCast("jordan", false)).toBe("jordan");
    expect(visitorPortraitCast("rosie", false)).toBe("rosie");
    expect(visitorPortraitCast("barnaby", false)).toBe("barnaby");
    expect(visitorPortraitCast("fern", false)).toBe("fern");
    expect(visitorPortraitCast("milo", false)).toBeNull();
    expect(visitorPortraitCast("milo", true)).toBe("milo");

    const base = createState(world, fixtureOf("clubhouse"));
    const flags = new Set([
      "clubhouse_claimed",
      "rosie_cottage_visited",
      "barnaby_gift",
      "sanctuary_visited",
    ]);
    const visitorWorld = {
      storyVariable: (_ink: string, name: string): boolean => flags.has(name),
    };
    const pickedFern = selectClubhouseVisitorState(visitorWorld, base, "fern");
    expect(activeClubhouseVisitor(visitorWorld, pickedFern)?.id).toBe("fern");
    expect(selectClubhouseVisitorState(visitorWorld, pickedFern, "fern")).toBe(pickedFern);
    const pickedBarnaby = selectClubhouseVisitorState(visitorWorld, pickedFern, "barnaby");
    expect(activeClubhouseVisitor(visitorWorld, pickedBarnaby)?.id).toBe("barnaby");
    expect(selectClubhouseVisitorState(visitorWorld, pickedBarnaby, "milo")).toBe(pickedBarnaby);

    expect(buildVisitorsSection).toBe(buildVisitorsSectionDirect);
    const visitorsSrc = readFileSync("src/ui/decor-picker-visitors.ts", "utf8");
    const visitorsCss = readFileSync("src/ui/decor-picker-visitors.css", "utf8");
    const sectionsSrc = readFileSync("src/ui/decor-picker-sections.ts", "utf8");
    expect(visitorsSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(visitorsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(295);
    expect(visitorsCss.trimEnd().split("\n").length).toBeLessThan(140);
    expect(sectionsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(365);
    expect(visitorsSrc).not.toContain('./decor-picker"');
    expect(visitorsSrc).not.toContain('./decor-picker-sections"');
    expect(visitorsSrc).toContain('role", "progressbar"');
    expect(visitorsSrc).toContain(
      'meter.setAttribute("aria-valuetext", `${p.completed}/${p.total} styled (${p.percent}%)`);',
    );
    expect(visitorsSrc).toContain('meter.setAttribute("title", `${styleLabel} (${p.percent}%)`);');
    expect(visitorsSrc).toContain(
      'cycleBtn.setAttribute("aria-label", cycleLabel); cycleBtn.title = cycleLabel;',
    );
    expect(visitorsSrc).toContain(
      'chip.setAttribute("aria-label", chipLabel); chip.title = chipLabel;',
    );
    expect(visitorsSrc).toContain(
      '`${visitor.name} — ${selected ? "currently visiting" : "invite to Clubhouse"}: `',
    );
    expect(visitorsSrc).toContain('type = "button"');
    expect(visitorsCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(visitorsCss).toContain(":focus-visible");
    expect(visitorsCss).toContain("#6b9e56");
    expect(visitorsCss).toContain("prefers-reduced-motion: reduce");
    expect(visitorsCss).toContain(':root[data-reduced-motion="on"]');
    expect(visitorsCss.indexOf(':root[data-touch="on"]')).toBeGreaterThan(
      visitorsCss.indexOf("@media (max-height: 500px)"),
    );
    const matchedVisitors = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/decor-picker-visitors.ts"));
    expect(matchedVisitors?.name).toBe("ui-overlays");
  });

  it("plants empty garden beds round-robin and evaluates Explorer Gear Mastery", () => {
    const base = createState(world, fixtureOf("clubhouse"));
    expect(countPlantableBeds(world, base)).toBe(0);
    expect(plantAllEmptyBeds(world, base)).toEqual({ state: base, planted: 0 });

    let pouch = addSeed(base, "sunberry", 2);
    pouch = addSeed(pouch, "bubblegum-mint", 1);
    pouch = addSeed(pouch, "snowdrop-clover", 1);
    pouch = addSeed(pouch, "starlight-berry", 1);
    expect(countPlantableBeds(world, pouch)).toBe(4);

    const plantedAll = plantAllEmptyBeds(world, pouch);
    expect(plantedAll.planted).toBe(4);
    expect(gardenBeds(plantedAll.state).map((b) => b.seedId)).toEqual([
      "sunberry",
      "bubblegum-mint",
      "snowdrop-clover",
      "starlight-berry",
    ]);
    expect(seedCount(plantedAll.state, "sunberry")).toBe(1);
    expect(countPlantableBeds(world, plantedAll.state)).toBe(0);
    expect(plantAllEmptyBeds(world, plantedAll.state)).toEqual({
      state: plantedAll.state,
      planted: 0,
    });

    const twoSeeds = addSeed(base, "sunberry", 2);
    expect(countPlantableBeds(world, twoSeeds)).toBe(2);
    const partialPlant = plantAllEmptyBeds(world, twoSeeds);
    expect(partialPlant.planted).toBe(2);
    expect(gardenBeds(partialPlant.state).map((b) => b.seedId)).toEqual([
      "sunberry",
      "sunberry",
      null,
      null,
    ]);

    const baseGear = evaluateExplorerGearMastery(world, base);
    expect(baseGear).toEqual({
      tiersEarned: 3,
      tiersTotal: 9,
      percent: 33,
      complete: false,
      puzzlesSolved: 0,
      puzzlesTotal: 32,
    });

    const maxGear = evaluateExplorerGearMastery(world, {
      ...base,
      toolTiers: { lantern: 3, lasso: 3, flute: 3 },
    });
    expect(maxGear).toEqual({
      tiersEarned: 9,
      tiersTotal: 9,
      percent: 100,
      complete: true,
      puzzlesSolved: 0,
      puzzlesTotal: 32,
    });

    const actionsSrc = readFileSync("src/ui/workbench-actions.ts", "utf8");
    const actionsCss = readFileSync("src/ui/workbench-actions.css", "utf8");
    const gardenSrc = readFileSync("src/ui/workbench-garden.ts", "utf8");
    const intelSrc = readFileSync("src/ui/workbench-intel.ts", "utf8");
    const intelCss = readFileSync("src/ui/workbench-intel.css", "utf8");
    const panelsSrc = readFileSync("src/ui/workbench-panels.ts", "utf8");

    for (const src of [actionsSrc, gardenSrc, intelSrc, panelsSrc]) {
      expect(src.trimEnd().split("\n").length).toBeLessThanOrEqual(365);
    }
    expect(actionsCss.trimEnd().split("\n").length).toBeLessThan(95);
    expect(intelCss.trimEnd().split("\n").length).toBeLessThan(205);
    expect(actionsSrc).not.toContain('./workbench"');
    expect(intelSrc).not.toContain('./workbench"');
    expect(intelSrc).not.toContain('./workbench-panels"');
    expect(gardenSrc).toContain('role", "progressbar"');
    expect(intelSrc).toContain('role", "progressbar"');
    for (const css of [actionsCss, intelCss]) {
      expect(css).toContain("@media (hover: hover) and (pointer: fine)");
      expect(css).toContain(":focus-visible");
      expect(css).toContain("#6b9e56");
      expect(css).toContain("prefers-reduced-motion: reduce");
      expect(css).toContain(':root[data-reduced-motion="on"]');
      expect(css).toContain("-webkit-touch-callout: none");
    }
    expect(actionsCss.indexOf(':root[data-touch="on"]')).toBeGreaterThan(
      actionsCss.indexOf("@media (max-height: 500px)"),
    );
    for (const file of [
      "/src/ui/workbench-actions.ts",
      "/src/ui/workbench-garden.ts",
      "/src/ui/workbench-intel.ts",
      "/src/ui/workbench-panels.ts",
    ]) {
      const matched = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test(file));
      expect(matched?.name).toBe("ui-overlays");
    }
  });

  it("evaluates Magical Snack Kitchen pantry readiness across empty, partial, and full", () => {
    const base = createState(world, fixtureOf("clubhouse"));
    expect(evaluateSnackKitchen(world, base)).toEqual({
      craftableCount: 0,
      recipesTotal: 4,
      carriedTotal: 0,
      bloomKindsStocked: 0,
      bloomKindsTotal: 4,
      percent: 0,
      allReady: false,
    });

    const partial: State = {
      ...base,
      coins: 50,
      calms: { frog: 3 },
      treats: { "starberry-mac": 2, "fish-cracker": 5 },
      garden: {
        beds: gardenBeds(base),
        blooms: { sunberry: 2, "mint-leaf": 2 },
      },
    };
    expect(evaluateSnackKitchen(world, partial)).toEqual({
      craftableCount: 2,
      recipesTotal: 4,
      carriedTotal: 2,
      bloomKindsStocked: 2,
      bloomKindsTotal: 4,
      percent: 50,
      allReady: false,
    });

    const full: State = {
      ...base,
      coins: 120,
      calms: { frog: 4, pup: 4 },
      treats: { "starberry-mac": 1, "golden-dino-nuggets": 3 },
      garden: {
        beds: gardenBeds(base),
        blooms: {
          sunberry: 4,
          "mint-leaf": 4,
          "frost-clover": 4,
          "starlight-petal": 4,
        },
      },
    };
    expect(evaluateSnackKitchen(world, full)).toEqual({
      craftableCount: 4,
      recipesTotal: 4,
      carriedTotal: 4,
      bloomKindsStocked: 4,
      bloomKindsTotal: 4,
      percent: 100,
      allReady: true,
    });

    const intelSrc = readFileSync("src/ui/workbench-intel.ts", "utf8");
    const bannersSrc = readFileSync("src/ui/workbench-banners.ts", "utf8");
    const intelCss = readFileSync("src/ui/workbench-intel.css", "utf8");
    const panelsSrc = readFileSync("src/ui/workbench-panels.ts", "utf8");
    expect(intelSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(bannersSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(bannersSrc).not.toMatch(/from\s+["']\.\/workbench-intel["']/);
    expect(bannersSrc).not.toContain('./workbench"');
    expect(bannersSrc).not.toContain('./workbench-panels"');
    expect(bannersSrc).toContain('role", "progressbar"');
    expect(bannersSrc).toContain("EXPLORER GEAR MASTERY");
    expect(bannersSrc).toContain("MAGICAL SNACK KITCHEN");
    expect(workbenchIntel.evaluateExplorerGearMastery).toBe(
      workbenchBanners.evaluateExplorerGearMastery,
    );
    expect(workbenchIntel.buildExplorerGearBanner).toBe(workbenchBanners.buildExplorerGearBanner);
    expect(workbenchIntel.evaluateSnackKitchen).toBe(workbenchBanners.evaluateSnackKitchen);
    expect(workbenchIntel.buildSnackKitchenBanner).toBe(workbenchBanners.buildSnackKitchenBanner);
    const matchedBanners = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/workbench-banners.ts"));
    expect(matchedBanners?.name).toBe("ui-overlays");
    expect(intelCss.trimEnd().split("\n").length).toBeLessThan(205);
    expect(panelsSrc).toContain("buildSnackKitchenBanner(world, state)");
    expect(intelCss).toContain(".workbench-snack-banner");
    expect(intelCss).toContain(".workbench-snack-meter");
    expect(intelCss).toContain(".workbench-snack-banner:focus-visible");
  });

  it("re-exports workbench-tiers types, validators & bonuses identically with zero cycles", () => {
    expect(workbenchCore.TOOL_IDS).toBe(workbenchTiers.TOOL_IDS);
    expect(workbenchCore.isToolId).toBe(workbenchTiers.isToolId);
    expect(workbenchCore.isToolTier).toBe(workbenchTiers.isToolTier);
    expect(workbenchCore.toolTierOf).toBe(workbenchTiers.toolTierOf);
    expect(workbenchCore.normalizeToolTiers).toBe(workbenchTiers.normalizeToolTiers);
    expect(workbenchCore.withToolTiers).toBe(workbenchTiers.withToolTiers);
    expect(workbenchCore.validToolTiers).toBe(workbenchTiers.validToolTiers);
    expect(workbenchCore.lanternTierBonuses).toBe(workbenchTiers.lanternTierBonuses);
    expect(workbenchCore.lassoTierBonuses).toBe(workbenchTiers.lassoTierBonuses);
    expect(workbenchCore.fluteTierBonuses).toBe(workbenchTiers.fluteTierBonuses);

    const wbSrc = readFileSync("src/core/workbench.ts", "utf8");
    const tiersSrc = readFileSync("src/core/workbench-tiers.ts", "utf8");
    expect(wbSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(tiersSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(tiersSrc).not.toMatch(/from\s+["']\.\/workbench["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/workbench-tiers.ts"));
    expect(matched?.name).toBe("core-engine");

    const renderSrc = readFileSync("src/render/clubhouse-display-render.ts", "utf8");
    const decorSrc = readFileSync("src/render/clubhouse-display-decor.ts", "utf8");
    expect(renderSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(decorSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(decorSrc).not.toMatch(/from\s+["']\.\/clubhouse-display-render["']/);
    expect(renderSrc).toContain('from "./clubhouse-display-decor"');
    const matchedDecor = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/clubhouse-display-decor.ts"));
    expect(matchedDecor?.name).toBe("render-engine");

    const clubhouseHubSrc = readFileSync("src/ui/clubhouse-hub.ts", "utf8");
    const workbenchUiSrc = readFileSync("src/ui/workbench.ts", "utf8");
    expect(clubhouseHubSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(workbenchUiSrc.trimEnd().split("\n").length).toBeLessThan(260);
    expect(clubhouseHubSrc).toContain('from "./workbench"');
    expect(workbenchUiSrc).not.toMatch(/from\s+["']\.\/clubhouse-hub["']/);
    const matchedHub = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/clubhouse-hub.ts"));
    expect(matchedHub?.name).toBe("ui-overlays");

    expect(ROOM_POSTCARD_PERCHES).toBe(ROOM_POSTCARD_PERCHES_DIRECT);
    expect(evaluateRoomPostcardPerch).toBe(evaluateRoomPostcardPerchDirect);
    const displaySrc = readFileSync("src/render/clubhouse-display.ts", "utf8");
    const perchesSrc = readFileSync("src/render/clubhouse-display-perches.ts", "utf8");
    expect(displaySrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(perchesSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(perchesSrc).not.toMatch(/from\s+["']\.\/clubhouse-display["']/);
    expect(perchesSrc).not.toContain("pixi.js");
    expect(stripComments(perchesSrc)).not.toMatch(/\b(?:document|window)\b/);
    const matchedPerches = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/render/clubhouse-display-perches.ts"));
    expect(matchedPerches?.name).toBe("render-engine");

    expect(decorCore.CLUBHOUSE_SWATCH_IDS).toBe(decorSwatches.CLUBHOUSE_SWATCH_IDS);
    expect(decorCore.CLUBHOUSE_SWATCHES).toBe(decorSwatches.CLUBHOUSE_SWATCHES);
    expect(decorCore.PLUSH_PEDESTAL_DEFAULT_PRICE).toBe(decorSwatches.PLUSH_PEDESTAL_DEFAULT_PRICE);
    expect(decorCore.isClubhouseSwatchId).toBe(decorSwatches.isClubhouseSwatchId);
    expect(decorCore.swatchPriceFor).toBe(decorSwatches.swatchPriceFor);
    expect(decorCore.plushPedestalPrice).toBe(decorSwatches.plushPedestalPrice);
    const decorCoreSrc = readFileSync("src/core/decor.ts", "utf8");
    const decorSwatchesSrc = readFileSync("src/core/decor-swatches.ts", "utf8");
    expect(decorCoreSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(decorSwatchesSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(decorSwatchesSrc).not.toMatch(/from\s+["']\.\/decor["']/);
    const matchedSwatches = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/decor-swatches.ts"));
    expect(matchedSwatches?.name).toBe("core-engine");
  });

  it("formats missing Workbench costs and enforces Clubhouse Ambiance & Workbench craft polish",
    () => {
      const base = createState(world, fixtureOf("clubhouse"));
      const rich: State = {
        ...base,
        coins: 50,
        calms: { frog: 4 },
        garden: {
          beds: gardenBeds(base),
          blooms: { sunberry: 2, "mint-leaf": 2 },
        },
      };
      expect(
        formatMissingWorkbenchCost(rich, 20, 2, { sunberry: 2, "mint-leaf": 1 }),
      ).toBe("All ingredients ready!");

      const short: State = {
        ...base,
        coins: 5,
        calms: {},
        garden: {
          beds: gardenBeds(base),
          blooms: { sunberry: 1 },
        },
      };
      expect(
        formatMissingWorkbenchCost(short, 25, 2, { sunberry: 2, "mint-leaf": 1 }),
      ).toBe("Need 1 Sunberry, 1 Mint Leaf, 2 Star Scraps, 20 Coins");
      expect(formatMissingWorkbenchCost({ ...short, coins: 24 }, 25, 1, {})).toBe(
        "Need 1 Star Scrap, 1 Coin",
      );

      const ambianceSrc = readFileSync("src/ui/decor-picker-ambiance.ts", "utf8");
      const panelsSrc = readFileSync("src/ui/workbench-panels.ts", "utf8");
      const costsSrc = readFileSync("src/ui/workbench-costs.ts", "utf8");
      const actionsCss = readFileSync("src/ui/workbench-actions.css", "utf8");

      expect(ambianceSrc.trimEnd().split("\n").length).toBeLessThan(230);
      expect(ambianceSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(300);
      expect(ambianceSrc).toContain("btn.title = ariaLabel ?? text;");
      expect(ambianceSrc).toContain("Remove pinned postcard from Clubhouse wall");
      expect(ambianceSrc).toContain("Reset Clubhouse room music to default");

      expect(panelsSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(costsSrc.trimEnd().split("\n").length).toBeLessThan(120);
      expect(costsSrc).not.toMatch(/from\s+["']\.\/workbench-panels["']/);
      expect(panelsSrc).toContain('from "./workbench-costs"');
      expect(workbenchPanels.BLOOM_META).toBe(workbenchCosts.BLOOM_META);
      expect(workbenchPanels.formatMissingWorkbenchCost).toBe(
        workbenchCosts.formatMissingWorkbenchCost,
      );
      expect(workbenchPanels.buildBloomBar).toBe(workbenchCosts.buildBloomBar);
      const matchedCosts = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/ui/workbench-costs.ts"));
      expect(matchedCosts?.name).toBe("ui-overlays");

      expect(panelsSrc).toContain('card.classList.toggle("is-craftable", craftable)');
      expect(panelsSrc).toContain('card.classList.toggle("is-craftable", ok)');
      expect(panelsSrc).toContain("card.dataset.wbReady = String(craftable)");
      expect(panelsSrc).toContain("card.dataset.wbReady = String(ok)");
      expect(panelsSrc).toContain("is fully mastered at Tier 3!");
      expect(costsSrc).toContain("in pantry — harvest blooms in the Magical Garden");

      expect(actionsCss.trimEnd().split("\n").length).toBeLessThan(95);
      expect(actionsCss).toContain(".workbench-card.is-craftable");
      expect(actionsCss).toContain(".workbench-seed-card.is-affordable");
      expect(actionsCss).toContain("@media (forced-colors: active)");
      expect(actionsCss).toContain("#6b9e56");

      // Milestone 581: 100% Clubhouse Garden, Workbench & Room Decor ARIA valuetext, tooltips &
      // affordable Seed Jar highlights, keeping every modified module strictly <= 285 lines.
      const gardenSrc = readFileSync("src/ui/workbench-garden.ts", "utf8");
      const bannersSrc = readFileSync("src/ui/workbench-banners.ts", "utf8");
      const intelSrc = readFileSync("src/ui/workbench-intel.ts", "utf8");
      const decorSectionsSrc = readFileSync("src/ui/decor-picker-sections.ts", "utf8");

      expect(gardenSrc.trimEnd().split("\n").length).toBeLessThan(230);
      expect(bannersSrc.trimEnd().split("\n").length).toBeLessThan(170);
      expect(intelSrc.trimEnd().split("\n").length).toBeLessThan(192);
      expect(decorSectionsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(284);
      for (const src of [gardenSrc, bannersSrc, intelSrc, decorSectionsSrc]) {
        expect(src.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
      }

      expect(gardenSrc).toContain(
        'pips.setAttribute("aria-valuetext", `${clampedGrowth}/${spec.calmsToBloom} calms`);',
      );
      expect(gardenSrc).toContain("pips.title = `Bed ${i + 1} ${spec.bloomName}: ${statusText}`;");
      expect(gardenSrc).toContain(
        "btn.title = `Plant ${seed.name} in Bed ${i + 1} (${seed.calmsToBloom} calms to bloom)`;",
      );
      expect(gardenSrc).toContain(
        "btn.title = `Harvest Bed ${i + 1}: +${harvestYield} ${bloomName} & bonus treat!`;",
      );
      expect(gardenSrc).toContain("`Bed ${i + 1} already watered this cycle`");
      expect(gardenSrc).toContain("`Water Bed ${i + 1} (+${1 + dewBonus} growth)`");
      expect(gardenSrc).toContain(
        'claimBtn.title = "Claim 2 free Sunberry Seeds from Jordan\'s seed jar";',
      );
      expect(gardenSrc).toContain('sc.classList.toggle("is-affordable", canAfford);');
      expect(gardenSrc).toContain("sc.dataset.wbAffordable = String(canAfford);");
      expect(gardenSrc).toContain(
        "`Buy ${seed.name} for ${seed.price} coins " +
          "(${seed.calmsToBloom} calms → ${seed.bloomName})`",
      );
      expect(gardenSrc).toContain(
        "`Need ${seed.price - state.coins} more coins to buy ${seed.name}`",
      );
      expect(gardenSrc).toContain('buyBtn.setAttribute("aria-label", buyTitle);');

      expect(bannersSrc).toContain('meter.setAttribute("aria-valuetext", gearSummary);');
      expect(bannersSrc).toContain("meter.title = `Explorer Gear Mastery: ${gearSummary}`;");
      expect(bannersSrc).toContain(
        'meter.setAttribute("aria-valuetext", `${pantryRatio} (${kitchen.percent}%)`);',
      );
      expect(bannersSrc).toContain(
        "meter.title = `Bloom Pantry: ${pantryRatio} stocked (${kitchen.percent}%)`;",
      );

      expect(intelSrc).toContain("row.title = scout.summary;");
      expect(intelSrc).toContain('bar.setAttribute("aria-valuetext", solvedSummary);');
      expect(intelSrc).toContain("bar.title = `${mastery.mechanicLabel}: ${solvedSummary}`;");

      expect(decorSectionsSrc).toContain("const equipLabel = `Equip ${spec.name} room style`;");
      expect(decorSectionsSrc).toContain('equipBtn.setAttribute("aria-label", equipLabel);');
      expect(decorSectionsSrc).toContain("equipBtn.title = equipLabel;");
      expect(decorSectionsSrc).toContain("`Need ${cost} ${currency} to buy ${name}`");
      expect(decorSectionsSrc).toContain("`Buy ${name} for ${cost} ${currency}`");
      expect(decorSectionsSrc).toContain('btn.setAttribute("aria-label", buyTip);');

      // Milestone 638 / Track E19IG: Zero-cycle decor-picker-shelves.ts headroom split.
      expect(buildPedestalsSection).toBe(buildPedestalsSectionDirect);
      expect(buildShelfSection).toBe(buildShelfSectionDirect);
      const decorShelvesSrc = readFileSync("src/ui/decor-picker-shelves.ts", "utf8");
      expect(decorSectionsSrc.trimEnd().split("\n").length).toBeLessThan(175);
      expect(decorShelvesSrc.trimEnd().split("\n").length).toBeLessThan(120);
      expect(decorShelvesSrc).not.toMatch(/from\s+["']\.\/decor-picker-sections["']/);
      expect(decorSectionsSrc).toContain('from "./decor-picker-shelves"');
      expect(decorShelvesSrc).toContain('type = "button"');
      expect(decorShelvesSrc).toContain(
        "const coinsLabel = `Buy Velvet Plush Pedestals for ${price.coins} Coins`;",
      );
      expect(decorShelvesSrc).toContain(
        "const ticketsLabel = `Buy Velvet Plush Pedestals for ${price.tickets} Tickets`;",
      );
      const matchedDecorShelves = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((g) => g.test.test("/src/ui/decor-picker-shelves.ts"));
      expect(matchedDecorShelves?.name).toBe("ui-overlays");

      // Milestone 618: Workbench Quick Garden Care & live Tab Readiness hover tooltips.
      const actionsSrc = readFileSync("src/ui/workbench-actions.ts", "utf8");
      expect(actionsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
      expect(actionsSrc).toContain("btn.title = ariaLabel;");
      expect(actionsSrc).toContain(
        "const accessible = badge === null ? label : `${label}, ${badge.ariaSuffix}`;",
      );
      expect(actionsSrc).toContain('button.setAttribute("aria-label", accessible);');
      expect(actionsSrc).toContain("button.title = accessible;");
    });
});
