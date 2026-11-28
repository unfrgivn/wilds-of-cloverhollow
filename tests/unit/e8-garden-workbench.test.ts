import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent, parseGardenContent, storyTagErrors, storyTags } from "../../src/content/load";
import {
  addSeed,
  advanceGardenOnCalm,
  advanceGardenOnChapter,
  availableStarScraps,
  bedSpriteFrame,
  bedStage,
  bloomCount,
  bloomingBedCount,
  canCraftSnack,
  canUpgradeTool,
  carriedTreats,
  claimStarterSeeds,
  craftSnack,
  createState,
  fluteTierBonuses,
  gardenBeds,
  harvestBed,
  lanternTierBonuses,
  lassoTierBonuses,
  nearbyResonanceBell,
  parseSave,
  plantSeed,
  purchaseSeed,
  seedCount,
  serializeSave,
  stableHash,
  startDialogue,
  step,
  toolTierOf,
  upgradeTool,
  waterBed,
  type Battle,
  type Fixture,
  type State,
} from "../../src/core";
import { stepFluteAssist, stepLassoAssist, stepTreatMenu } from "../../src/core/battle-assists";
import { treatTrayItems } from "../../src/core/battle-view";
import { setInkVariables } from "../../src/core/ink";
import { computeLanternVisuals } from "../../src/render/view-projections";
import { importErrors, stripComments } from "../../tools/purity";

const content = loadContent();
const { world } = content;
const blank = { move: { x: 0, y: 0 }, confirm: false, cancel: false, menu: false };

function fixtureOf(name: string): Fixture {
  const f = content.fixtures[name];
  if (f === undefined) throw new Error(`missing fixture ${name}`);
  return f;
}

function press(state: State, key: "confirm" | "cancel" = "confirm"): State {
  const down = step(world, state, { ...blank, [key]: true }).state;
  return step(world, down, blank).state;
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

describe("Track E8: Fae's Clubhouse Magical Garden & Inventor Workbench", () => {
  it("loads content/garden.json cleanly and rejects malformed definitions", () => {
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

  it("keeps src/core/garden.ts and src/core/workbench.ts 100% pure (zero Date/random/trig)", () => {
    for (const file of ["src/core/garden.ts", "src/core/workbench.ts"]) {
      const code = stripComments(readFileSync(file, "utf8"));
      expect(importErrors(file, code)).toEqual([]);
      expect(code).not.toMatch(/\b(Date|window|document|setTimeout|performance)\b/);
      expect(code).not.toMatch(/Math\.(random|sin|cos|tan|atan2|pow|exp|log|hypot)/);
    }
  });

  it("grows 4 planter beds deterministically across battle calms, watering, and chapters", () => {
    let state = createState(world, fixtureOf("clubhouse"));
    expect(state.garden).toBeUndefined();
    expect(state.seedPouch).toBeUndefined();
    expect(state.toolTiers).toBeUndefined();

    // Claim starter seeds & add all 4 biome seeds.
    state = claimStarterSeeds(world, state);
    expect(seedCount(state, "sunberry")).toBe(2);
    // Re-claiming starter seeds is a no-op.
    expect(claimStarterSeeds(world, state)).toBe(state);

    state = addSeed(state, "bubblegum-mint", 1);
    state = addSeed(state, "snowdrop-clover", 1);
    state = addSeed(state, "starlight-berry", 1);

    // Plant all 4 beds.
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
    expect(bedSpriteFrame(world.garden, gardenBeds(state)[0]!)).toBe("sunberry-seedling");

    // Deterministic watering advances Bed 2 once per cycle; double-watering is blocked.
    state = waterBed(world.garden, state, 2);
    expect(bedStage(world.garden, gardenBeds(state)[2]!)).toBe("sprout");
    expect(gardenBeds(state)[2]?.watered).toBe(true);
    const doubleWater = waterBed(world.garden, state, 2);
    expect(doubleWater).toBe(state);

    // Calm #1: 2-calm seeds move seedling -> sprout; watered Bed 2 moves 1 -> 2 and clears watered.
    state = advanceGardenOnCalm(world.garden, state, 1);
    expect(gardenBeds(state).map((b) => bedStage(world.garden, b))).toEqual([
      "sprout",
      "sprout",
      "sprout",
      "sprout",
    ]);
    expect(gardenBeds(state)[2]?.watered).toBe(false);

    // Calm #2: Sunberry, Bubblegum Mint, and watered Snowdrop Clover bloom; Starlight is 2/3.
    state = advanceGardenOnCalm(world.garden, state, 1);
    expect(gardenBeds(state).map((b) => bedStage(world.garden, b))).toEqual([
      "blooming",
      "blooming",
      "blooming",
      "sprout",
    ]);
    expect(bloomingBedCount(world.garden, state)).toBe(3);

    // Chapter progression advances Starlight Berry to blooming (3/3).
    state = { ...state, ink: setInkVariables(state.ink, { club_open: true }) };
    state = advanceGardenOnChapter(world, state);
    expect(bedStage(world.garden, gardenBeds(state)[3]!)).toBe("blooming");
    expect(bedSpriteFrame(world.garden, gardenBeds(state)[3]!)).toBe("starlight-berry-blooming");

    // Harvest all 4 beds: grants blooms + direct inventory treats/snacks, resets to empty.
    const startSnacks = state.snacks;
    const h0 = harvestBed(world.garden, state, 0);
    expect(h0.harvested).toBe(true);
    expect(h0.bloomId).toBe("sunberry");
    expect(h0.bloomYield).toBe(2);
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

  it("crafts magical snacks that restore full leaves + grant bonus battle Sparkle", () => {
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

    // Use Golden Dino Nuggets in a battle: restores full leaves, huge calm, and +2 Sparkle!
    const inBattle = battleFixtureState(
      "fountain-frog",
      {
        treats: { "golden-dino-nuggets": 1 },
        stickers: ["fountain-frog"],
      },
      { energy: 1, calm: 0, sparkle: 1, treatMenu: true },
    );
    const tray = treatTrayItems(world, inBattle, world.critters["fountain-frog"]!);
    const nugIndex = tray.findIndex((item) => item.id === "golden-dino-nuggets");
    expect(nugIndex).toBeGreaterThanOrEqual(0);
    expect(tray[nugIndex]?.favourite).toBe(true);

    const targeting = stepTreatMenu(
      world,
      inBattle,
      inBattle,
      inBattle.battle!,
      world.critters["fountain-frog"]!,
      { ...blank, choose: nugIndex },
      false,
    );
    const used = step(world, targeting, { ...blank, choose: 0 }).state;
    expect(used.battle?.energy).toBe(world.critters["fountain-frog"]!.energyMax);
    expect(used.battle?.calm).toBeGreaterThanOrEqual(95);
    expect(used.battle?.sparkle).toBe(3);
    expect(used.treats).toBeUndefined();
  });

  it("upgrades Lantern, Lasso, and Flute from Tier 1 to Tier 3 with real gameplay effects", () => {
    let state = createState(world, fixtureOf("clubhouse"));
    // Tier 1 baselines stay exact.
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
    const scrapsBefore = availableStarScraps(state);
    expect(scrapsBefore).toBe(26);

    // Upgrade all 3 tools to Tier 2 then Tier 3.
    for (const tool of ["lantern", "lasso", "flute"] as const) {
      expect(canUpgradeTool(world.garden, state, tool)).toBe(true);
      state = upgradeTool(world.garden, state, tool);
      expect(toolTierOf(state, tool)).toBe(2);
      state = upgradeTool(world.garden, state, tool);
      expect(toolTierOf(state, tool)).toBe(3);
      expect(canUpgradeTool(world.garden, state, tool)).toBe(false);
    }

    // Prism Lantern Tier 3 wider beam + shimmer pulse in view projection.
    const lanternFrame = computeLanternVisuals(
      { ...state, lantern: true, tick: 10 },
      { x: 400, y: 400 },
      1,
      9,
      true,
      true,
    );
    expect(lanternFrame.spotlightWidth).toBe(860);
    expect(lanternFrame.spotlightHeight).toBe(740);
    expect(lanternFrame.spotlightTint).toBe(0xf0ccff);
    expect(lanternFrame.glowRevealBonus).toBe(260);

    // Star-Weave Lasso Tier 3 battle assist adds +15 calm & +1 Sparkle!
    const frog = world.critters["fountain-frog"]!;
    const lassoBase = battleFixtureState("fountain-frog", { toolTiers: { lasso: 3 } });
    const lassoed = stepLassoAssist(world, lassoBase, lassoBase, lassoBase.battle!, frog);
    expect(lassoed.battle?.calm).toBe(world.battle.lassoAssist.calm + 15);
    expect(lassoed.battle?.sparkle).toBe(1);

    // Harmony Flute Tier 3 double flute-friend assist charm: usable TWICE per battle!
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
    const firstBlow = stepFluteAssist(world, fluteBase, fluteBase, fluteBase.battle!, frog);
    expect(firstBlow).not.toBeNull();
    expect(firstBlow?.battle?.fluteUsed).toBeUndefined();
    expect(firstBlow?.battle?.fluteUses).toBe(1);
    expect(firstBlow?.battle?.sparkle).toBe(1);

    const secondBlow = stepFluteAssist(
      world,
      firstBlow!,
      firstBlow!,
      firstBlow!.battle!,
      frog,
    );
    expect(secondBlow?.battle?.fluteUsed).toBe(true);
    expect(secondBlow?.battle?.fluteUses).toBe(2);

    // Harmony Flute Tier 3 extends overworld resonance bell radius.
    const mist = world.areas.mist!;
    const bell = mist.puzzles?.bells?.[0];
    if (bell !== undefined) {
      const farPt = { x: bell.x + (bell.radius ?? 130) + 40, y: bell.y };
      expect(nearbyResonanceBell(mist, farPt, 1)).toBeUndefined();
      expect(nearbyResonanceBell(mist, farPt, fluteTierBonuses(state).bellRadiusScale)).toBe(bell);
    }
  });

  it("wires seed shop tags, workbench dialogue events, and hash-safe v10 save round-trips", () => {
    // Story tags validate cleanly.
    const tagProblems = storyTagErrors(
      storyTags(world.story),
      world.areas,
      Object.fromEntries(world.arcade.counter.prizes.map((p) => [p.prize, p.price])),
      Object.fromEntries(world.treats.map((t) => [t.id, t.price])),
      Object.fromEntries(world.treatBaskets.map((b) => [b.id, b.price])),
      Object.fromEntries(world.garden.seeds.map((s) => [s.id, s.price])),
    );
    expect(tagProblems).toEqual([]);

    // Opening club_workbench emits { type: "open-workbench", tab: "workbench" }.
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

    // Grocer Pippin sells Sunberry Seed once clubhouse_claimed is true.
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

    // v10 save round-trip preserves garden, seedPouch, and toolTiers bit-identically.
    const template = createState(world, fixtureOf("new-game"));
    let rich = purchaseSeed(world.garden, createState(world, fixtureOf("clubhouse")), "sunberry");
    rich = { ...rich, coins: 100 };
    rich = purchaseSeed(world.garden, rich, "sunberry");
    rich = plantSeed(world, rich, 0, "sunberry");
    rich = { ...rich, toolTiers: { lantern: 2, lasso: 3, flute: 2 } };
    const savedJson = serializeSave(rich);
    const loaded = parseSave(savedJson, template);
    expect(loaded).not.toBeNull();
    expect(stableHash(loaded)).toBe(stableHash(rich));

    // Corrupted toolTiers / garden / seedPouch are cleanly rejected.
    const badTier = JSON.stringify({
      version: 10,
      state: { ...rich, toolTiers: { lantern: 9 } },
    });
    expect(parseSave(badTier, template)).toBeNull();
    const badSeed = JSON.stringify({
      version: 10,
      state: { ...rich, seedPouch: { "fake-seed": 2 } },
    });
    expect(parseSave(badSeed, template)).toBeNull();
    const badGarden = JSON.stringify({
      version: 10,
      state: { ...rich, garden: { beds: [] } },
    });
    expect(parseSave(badGarden, template)).toBeNull();
  });
});
