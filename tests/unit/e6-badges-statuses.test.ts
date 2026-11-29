import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BATTLE_STATUS_ORDER,
  FIRST_STRIKE_RANGE,
  activeBattleStatuses,
  addTreat,
  applyBattleStatus,
  attackGradeOdds,
  badgeModifiers,
  battleTurnRoster,
  battleView,
  blankInput,
  burstDefenseOdds,
  canEquipBadge,
  createState,
  decayBattleStatuses,
  equipBadge,
  equippedBadgeIds,
  findFirstStrikeTarget,
  grantBadge,
  hasBattleStatus,
  isBattleStatusId,
  journalBadges,
  maxPinPoints,
  nextRandom,
  ownedBadgeIds,
  parseSave,
  purchaseBadge,
  remainingPinPoints,
  removeBattleStatus,
  rollAttackGrade,
  rollBurstDefenseGrade,
  serializeSave,
  soundCues,
  stableHash,
  startBattle,
  statusTurns,
  step,
  stepBattle,
  toggleBadge,
  unequipBadge,
  widenCheckSpec,
  type ActionFrame,
  type Battle,
  type CheckSpec,
  type Critter,
  type Fixture,
  type Grade,
  type State,
  type Wild,
} from "../../src/core";
import { loadContent, parseBadges, storyTagErrors } from "../../src/content/load";
import { checkSpec } from "../../src/content/parsers";
import { parseScript } from "../../src/content/script";

const { world, fixtures } = loadContent();

function fixture(name: string): Fixture {
  const value = fixtures[name];
  if (value === undefined) throw new Error(`missing fixture ${name}`);
  return value;
}

function critterById(id: string): Critter {
  const critter = world.critters[id];
  if (critter === undefined) throw new Error(`missing critter ${id}`);
  return critter;
}

function confirmBattle(state: State): State {
  let current = state.previousInput.confirm
    ? stepBattle(world, state, blankInput(), false, "instant")
    : state;
  const phase = current.battle?.phase;
  for (let i = 0; i < 400; i += 1) {
    const b = current.battle;
    if (b === null || b.phase !== phase) return current;
    if (b.revealed < b.message.length) {
      current = stepBattle(world, current, blankInput(), false, "instant");
    } else {
      current = stepBattle(world, current, { ...blankInput(), confirm: true }, false, "instant");
      current = stepBattle(world, current, blankInput(), false, "instant");
      return current;
    }
  }
  return current;
}

function actorIndexFor(state: State, id: string): number {
  const index = battleTurnRoster(world, state).findIndex((actor) => actor.id === id);
  if (index < 0) throw new Error(`actor ${id} not in battle roster`);
  return index;
}

function findAttackSeed(state: State, target: Grade, startSeed = 1): number {
  const battle = state.battle;
  if (battle === null) throw new Error("expected battle");
  for (let seed = startSeed; seed < startSeed + 5000; seed += 1) {
    const [grade] = rollAttackGrade(world, { ...state, rng: seed }, battle, false);
    if (grade === target) return seed;
  }
  throw new Error(`no attack seed for ${target}`);
}

function findBurstSeed(
  state: State,
  critter: Critter,
  target: Grade,
  wantBig?: boolean,
  worldOverride = world,
): number {
  const battle = state.battle;
  if (battle === null) throw new Error("expected battle");
  for (let seed = 1; seed < 5000; seed += 1) {
    const [bigRoll, afterBig] = nextRandom({ ...state, rng: seed });
    if (wantBig !== undefined && (bigRoll < critter.burst.bigChance) !== wantBig) continue;
    const [grade] = rollBurstDefenseGrade(worldOverride, afterBig, battle, critter, false);
    if (grade === target) return seed;
  }
  throw new Error(`no burst seed for ${critter.id} ${target}`);
}

function chooseCommandWithGrade(state: State, commandId: string, target: Grade): State {
  const seed = findAttackSeed(state, target);
  return chooseCommand({ ...state, rng: seed }, commandId);
}

function resolveBurstWithGrade(
  state: State,
  critter: Critter,
  target: Grade,
  wantBig?: boolean,
): State {
  const seed = findBurstSeed(state, critter, target, wantBig);
  return confirmBattle({ ...state, rng: seed });
}
function chooseCommand(state: State, commandId: string): State {
  const view = battleView(world, state);
  const index = view?.commands.findIndex((item) => item.id === commandId) ?? -1;
  if (index < 0) throw new Error(`command ${commandId} not available`);
  let next = stepBattle(world, state, { ...blankInput(), choose: index }, false, "instant");
  if (next.battle?.phase === "command" && next.battle.treatMenu !== true) {
    next = stepBattle(world, next, { ...blankInput(), confirm: true }, false, "instant");
  }
  return stepBattle(world, next, blankInput(), false, "instant");
}

function parkWithWildPup(
  overrides: Partial<State> = {},
  wildOverrides: Partial<Wild> = {},
  variables: Record<string, boolean> = {},
): State {
  const base = createState(world, {
    ...fixture("park"),
    party: ["maddie", "sue", "jordan"],
    variables: { has_lasso: true, has_lantern: true, has_flute: true, ...variables },
  }, 7);
  const pupWild: Wild = {
    kind: "pup",
    den: 0,
    mood: "chaos",
    x: base.player.x + 120,
    y: base.player.y,
    home: { x: base.player.x + 120, y: base.player.y },
    target: { x: base.player.x + 120, y: base.player.y },
    pauseTicks: 500,
    cooldownTicks: 0,
    facing: "left",
    moving: false,
    notice: 0,
    ...wildOverrides,
  };
  return { ...base, wild: [pupWild], ...overrides };
}

function battleState(
  critterId: string,
  options: {
    badges?: string[];
    equippedBadges?: string[];
    party?: string[];
    variables?: Record<string, boolean>;
    stickers?: string[];
    snacks?: number;
    treats?: Record<string, number>;
    xp?: number;
    seed?: number;
    battlePatch?: Partial<Battle>;
  } = {},
): State {
  const critter = critterById(critterId);
  const base = createState(world, {
    ...fixture("plaza"),
    party: options.party ?? ["maddie", "sue", "jordan"],
    variables: {
      sue_joined: true,
      jordan_joined: true,
      has_lasso: true,
      has_lantern: true,
      has_flute: true,
      has_chest: true,
      market_note_read: true,
      spice_returned: true,
      parlor_note_read: true,
      ...options.variables,
    },
  }, options.seed ?? 11);
  const allStickers = options.stickers ?? world.stickers.catalogue.map((entry) => entry.id);
  const state: State = {
    ...base,
    xp: options.xp ?? (world.levels.thresholds[12] ?? 0),
    stickers: allStickers,
    snacks: options.snacks ?? 5,
    ...(options.treats === undefined ? {} : { treats: options.treats }),
    ...(options.badges === undefined ? {} : { badges: options.badges }),
    ...(options.equippedBadges === undefined ? {} : { equippedBadges: options.equippedBadges }),
  };
  const battle = startBattle(world, state, critter, undefined, state.player, "instant");
  const entered = confirmBattle({ ...state, battle });
  if (entered.battle === null) throw new Error("battle closed unexpectedly");
  const patchedEnergy = options.battlePatch?.energy;
  const baseVitals = entered.battle.partyVitals;
  const syncedVitals =
    patchedEnergy !== undefined &&
    options.battlePatch?.partyVitals === undefined &&
    baseVitals?.fae !== undefined
      ? { ...baseVitals, fae: { ...baseVitals.fae, life: patchedEnergy } }
      : baseVitals;
  return {
    ...entered,
    battle: {
      ...entered.battle,
      ...options.battlePatch,
      ...(syncedVitals === undefined ? {} : { partyVitals: syncedVitals }),
    },
  };
}

describe("E6 badges content, loader validation, and Pin Point budget", () => {
  it("loads all 14 canonical Charm Pins and validates schema rules", () => {
    expect(world.badges.atlas).toBe("assets/badges/badges.json");
    expect(world.badges.badges.map((item) => item.id)).toEqual([
      "steady-star",
      "lucky-clover",
      "swift-sneakers",
      "cozy-apron",
      "bubble-charm",
      "feelings-glasses",
      "counter-bell",
      "sparkle-magnet",
      "buddy-beat",
      "treat-saver",
      "lasso-loop",
      "lullaby-bell",
      "encore-ribbon",
      "friendship-ribbon",
    ]);
    for (const badge of world.badges.badges) {
      expect(badge.frame).toBe(badge.id);
      expect(badge.summary.length).toBeLessThanOrEqual(72);
      expect(badge.pp).toBeGreaterThanOrEqual(1);
    }

    const fakeVar = (name: string): unknown => (name === "has_lantern" ? false : undefined);
    expect(() => parseBadges({
      atlas: "assets/badges/badges.json",
      badges: [{
        id: "dup", name: "A", frame: "a", pp: 1, category: "timing", accent: "#ffffff",
        summary: "Test", source: "Test", unlock: { kind: "sticker", id: "nope" },
      }],
    }, "test.json", world.stickers, fakeVar)).toThrow();
    expect(() => parseBadges({
      atlas: "assets/badges/badges.json",
      badges: [{
        id: "bad-var", name: "A", frame: "a", pp: 1, category: "timing", accent: "#ffffff",
        summary: "Test", source: "Test", unlock: { kind: "variable", name: "missing_var" },
      }],
    }, "test.json", world.stickers, fakeVar)).toThrow();

    const shopPrices = { "swift-sneakers": 14 };
    const badgeIds = new Set(world.badges.badges.map((b) => b.id));
    expect(storyTagErrors(
      ["buy-badge: swift-sneakers 14", "gift: badge steady-star"],
      world.areas, {}, {}, {}, {}, shopPrices, badgeIds,
    )).toEqual([]);
    expect(storyTagErrors(
      ["buy-badge: swift-sneakers 99", "gift: badge nope"],
      world.areas, {}, {}, {}, {}, shopPrices, badgeIds,
    )).toHaveLength(2);
  });

  it("scales Pin Points by level and enforces ownership, purchases, and equip budget", () => {
    expect(maxPinPoints(1)).toBe(4);
    expect(maxPinPoints(2)).toBe(4);
    expect(maxPinPoints(3)).toBe(5);
    expect(maxPinPoints(4)).toBe(5);
    expect(maxPinPoints(5)).toBe(6);
    expect(maxPinPoints(7)).toBe(7);
    expect(maxPinPoints(9)).toBe(8);
    expect(maxPinPoints(11)).toBe(9);
    expect(maxPinPoints(13)).toBe(10);
    expect(maxPinPoints(99)).toBe(10);

    const fresh = createState(world, fixture("new-game"));
    expect(ownedBadgeIds(world, fresh)).toEqual(["steady-star"]);
    expect(remainingPinPoints(world, fresh)).toBe(4);

    // Can equip starter pin without pre-populating state.badges; equipBadge persists ownership.
    const equipped = equipBadge(world, fresh, "steady-star");
    expect(equipped.badges).toEqual(["steady-star"]);
    expect(equipped.equippedBadges).toEqual(["steady-star"]);
    expect(parseSave(serializeSave(equipped), fresh)).toEqual(equipped);
    expect(remainingPinPoints(world, equipped)).toBe(3);

    // Unequipping the last pin omits equippedBadges completely.
    const unequipped = unequipBadge(equipped, "steady-star");
    expect("equippedBadges" in unequipped).toBe(false);

    // Shop purchase deducts exact coins and prevents duplicate purchase.
    const poor = purchaseBadge(world, { ...fresh, coins: 10 }, "swift-sneakers");
    expect(poor.coins).toBe(10);
    expect(ownedBadgeIds(world, poor)).not.toContain("swift-sneakers");
    const bought = purchaseBadge(world, { ...fresh, coins: 20 }, "swift-sneakers");
    expect(bought.coins).toBe(6);
    expect(bought.badges).toContain("swift-sneakers");
    expect(purchaseBadge(world, bought, "swift-sneakers").coins).toBe(6);

    // Budget enforcement at Lv 1 (4 PP): steady-star (1) + lucky-clover (2) = 3,
    // cannot add bubble-charm (2) -> would be 5 > 4.
    let loaded: State = {
      ...fresh,
      stickers: ["fountain-frog", "lifeguard"],
    };
    loaded = toggleBadge(world, loaded, "steady-star");
    loaded = toggleBadge(world, loaded, "lucky-clover");
    expect(canEquipBadge(world, loaded, "bubble-charm")).toBe(false);
    expect(toggleBadge(world, loaded, "bubble-charm").equippedBadges).toEqual([
      "steady-star",
      "lucky-clover",
    ]);

    const view = journalBadges(world, loaded);
    expect(view.level).toBe(1);
    expect(view.maxPp).toBe(4);
    expect(view.usedPp).toBe(3);
    expect(view.ownedCount).toBe(3);
    expect(view.totalCount).toBe(14);
    expect(view.equippedIds).toEqual(["steady-star", "lucky-clover"]);
    expect(view.activeEffects).toHaveLength(2);
    expect(grantBadge(world, fresh, "nonexistent")).toBe(fresh);
  });

  it("upgrades Save v10 to v11 and validates badge arrays", () => {
    const fresh = createState(world, fixture("new-game"));
    const v10 = JSON.stringify({ version: 10, state: fresh });
    const upgraded = parseSave(v10, fresh);
    expect(upgraded).toEqual(fresh);
    expect(upgraded?.badges).toBeUndefined();
    expect(upgraded?.equippedBadges).toBeUndefined();

    const pinned = equipBadge(world, fresh, "steady-star");
    const encoded = serializeSave(pinned);
    expect(JSON.parse(encoded)).toMatchObject({ version: 11 });
    const restored = parseSave(encoded, fresh);
    expect(restored).toEqual(pinned);
    expect(stableHash(restored)).toBe(stableHash(pinned));

    // Reject v12, unowned equipped pin, duplicates, invalid characters, and > 64 entries.
    expect(parseSave(JSON.stringify({ version: 12, state: fresh }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({
      version: 11, state: { ...fresh, badges: ["steady-star"], equippedBadges: ["lucky-clover"] },
    }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({
      version: 11, state: { ...fresh, badges: ["a", "a"] },
    }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({
      version: 11, state: { ...fresh, badges: Array.from({ length: 65 }, (_, i) => `b-${i}`) },
    }), fresh)).toBeNull();
  });
});

describe("E6 cozy battle statuses & widenCheckSpec", () => {
  it("applies, removes, decays, and orders statuses cleanly without empty objects", () => {
    expect(isBattleStatusId("sleepy")).toBe(true);
    expect(isBattleStatusId("poison")).toBe(false);
    expect(applyBattleStatus(undefined, "sleepy", 0)).toBeUndefined();

    let s = applyBattleStatus(undefined, "tangled", 2);
    s = applyBattleStatus(s, "sleepy", 1);
    s = applyBattleStatus(s, "tangled", 1); // Keeps max(2, 1) = 2
    expect(statusTurns(s, "tangled")).toBe(2);
    expect(hasBattleStatus(s, "sleepy")).toBe(true);
    expect(activeBattleStatuses(s).map((item) => item.id)).toEqual(["sleepy", "tangled"]);
    expect(BATTLE_STATUS_ORDER).toHaveLength(5);

    const decayed1 = decayBattleStatuses(s);
    expect(decayed1).toEqual({ tangled: 1 });
    expect(decayBattleStatuses(decayed1)).toBeUndefined();
    expect(removeBattleStatus(decayed1, "tangled")).toBeUndefined();
  });

  it("widens all 11 check kinds while preserving every parser timing invariant", () => {
    const specs: CheckSpec[] = [
      world.battle.commands.soothe.check,
      world.party.sue!.command!.check,
      world.battle.together.check,
      critterById("pup").burst.check,
      critterById("gull").burst.check,
      critterById("art-teacher").burst.check,
      critterById("moon-owl").burst.check,
      critterById("lamb").burst.check,
      { kind: "which-one", showTicks: 32, shuffles: 4, swapTicks: 20, pickTicks: 120 },
      { kind: "whack", pops: 5, stayTicks: 28, gapTicks: 8 },
      {
        kind: "spin-snag", spinsNeeded: 6, spinTicks: 140, snagTicks: 70,
        targetTick: 35, greatWindow: 6, goodWindow: 12,
      },
    ];
    const kinds = new Set(specs.map((item) => item.kind));
    expect(kinds).toEqual(new Set([
      "ring", "charge", "chain", "catch", "lean", "trace", "peekaboo", "echo",
      "which-one", "whack", "spin-snag",
    ]));
    for (const spec of specs) {
      expect(widenCheckSpec(spec, 0, 0)).toBe(spec);
      const widened = widenCheckSpec(spec, 0.4, 0.2);
      expect(() => checkSpec(widened, "test", spec.kind)).not.toThrow();
      if (spec.kind === "ring" && widened.kind === "ring") {
        expect(widened.greatWindow).toBeGreaterThan(spec.greatWindow);
        expect(widened.goodWindow).toBeGreaterThan(spec.goodWindow);
      } else if (spec.kind === "charge" && widened.kind === "charge") {
        expect(widened.greatWindow).toBeGreaterThan(spec.greatWindow);
      } else if (spec.kind === "chain" && widened.kind === "chain") {
        expect(widened.hitWindow).toBeGreaterThan(spec.hitWindow);
      } else if (spec.kind === "catch" && widened.kind === "catch") {
        expect(widened.travelTicks).toBeGreaterThan(spec.travelTicks);
      } else if (spec.kind === "lean" && widened.kind === "lean") {
        expect(widened.steer).toBeGreaterThan(spec.steer);
      } else if (spec.kind === "trace" && widened.kind === "trace") {
        expect(widened.dryTicks).toBeGreaterThanOrEqual(spec.dryTicks);
        expect(widened.brushSpeed).toBeGreaterThanOrEqual(spec.brushSpeed);
      } else if (spec.kind === "peekaboo" && widened.kind === "peekaboo") {
        expect(widened.goal).toBeLessThanOrEqual(spec.goal);
        expect(widened.graceTicks).toBeGreaterThan(spec.graceTicks);
      } else if (spec.kind === "echo" && widened.kind === "echo") {
        expect(widened.inputTicks).toBeGreaterThan(spec.inputTicks);
      } else if (spec.kind === "which-one" && widened.kind === "which-one") {
        expect(widened.showTicks).toBeGreaterThan(spec.showTicks);
        expect(widened.swapTicks).toBeGreaterThan(spec.swapTicks);
        expect(widened.pickTicks).toBeGreaterThan(spec.pickTicks);
      } else if (spec.kind === "whack" && widened.kind === "whack") {
        expect(widened.stayTicks).toBeGreaterThan(spec.stayTicks);
        expect(widened.gapTicks).toBeGreaterThan(spec.gapTicks);
      } else if (spec.kind === "spin-snag" && widened.kind === "spin-snag") {
        expect(widened.spinTicks).toBeGreaterThan(spec.spinTicks);
        expect(widened.greatWindow).toBeGreaterThan(spec.greatWindow);
        expect(widened.goodWindow).toBeGreaterThan(spec.goodWindow);
      }
    }
  });

  it("applies Sleepy, Tangled, Bubbled, Giddy, and Distracted in real battles and decays turns",
    () => {
      // Sleepy reduces burst damage by 1 leaf; Bubbled absorbs 1 leaf and pops.
      const frog = critterById("fountain-frog");
      const base = battleState("fountain-frog", {
        xp: 0,
        battlePatch: { phase: "burst", message: frog.lines.burst, revealed: 999 },
      });
      const bigMissSeed = findBurstSeed(base, frog, "miss", true);
      const runBurstMiss = (statuses: Battle["statuses"]): State => {
        const s: State = {
          ...base,
          rng: bigMissSeed,
          battle: { ...base.battle!, ...(statuses === undefined ? {} : { statuses }) },
        };
        return confirmBattle(s);
      };
      const plainMiss = runBurstMiss(undefined);
      expect(plainMiss.battle?.lastGrade).toBe("miss");
      const plainDmg = base.battle!.energy - plainMiss.battle!.energy;
      expect(plainDmg).toBeGreaterThanOrEqual(2);

      const sleepyMiss = runBurstMiss({ sleepy: 2 });
      expect(base.battle!.energy - sleepyMiss.battle!.energy).toBe(Math.max(0, plainDmg - 1));
      expect(statusTurns(sleepyMiss.battle?.statuses, "sleepy")).toBe(2);

      const bubbledMiss = runBurstMiss({ bubbled: 2 });
      expect(base.battle!.energy - bubbledMiss.battle!.energy).toBe(Math.max(0, plainDmg - 1));
      expect(hasBattleStatus(bubbledMiss.battle?.statuses, "bubbled")).toBe(false);

      // Tangled >= 2 skips burst into fizzle, then decays to 1 on nextTurn.
      const tangledStart = battleState("fountain-frog", {
        battlePatch: {
          phase: "result",
          message: "Nice!",
          revealed: 5,
          calm: 10,
          statuses: { tangled: 2 },
        },
      });
      const fizzled = confirmBattle(tangledStart);
      expect(fizzled.battle?.phase).toBe("fizzle");
      expect(fizzled.battle?.message).toContain("tangled in rainbow loops");
      const nextTurnState = confirmBattle(fizzled);
      expect(nextTurnState.battle?.phase).toBe("command");
      expect(nextTurnState.battle?.statuses).toEqual({ tangled: 1 });

      // Tangled at 1 prevents big burst even if bigChance === 1 and boosts defense odds.
      const bigFrogCritter = { ...frog, burst: { ...frog.burst, bigChance: 1 } };
      const bigFrog = {
        ...world,
        critters: {
          ...world.critters,
          "fountain-frog": bigFrogCritter,
        },
      };
      const oneTurnTangled = {
        ...base,
        battle: { ...base.battle!, statuses: { tangled: 1 } },
      };
      const plainBigMissSeed = findBurstSeed(base, bigFrogCritter, "miss", true, bigFrog);
      const tangledMissSeed = findBurstSeed(oneTurnTangled, bigFrogCritter, "miss", true, bigFrog);
      const afterPlainBig = stepBattle(
        bigFrog,
        { ...base, rng: plainBigMissSeed },
        { ...blankInput(), confirm: true },
        false,
        "instant",
      );
      const afterTangledBurst = stepBattle(
        bigFrog,
        { ...oneTurnTangled, rng: tangledMissSeed },
        { ...blankInput(), confirm: true },
        false,
        "instant",
      );
      expect(afterPlainBig.battle?.lastGrade).toBe("miss");
      expect(afterTangledBurst.battle?.lastGrade).toBe("miss");
      expect(afterTangledBurst.battle!.energy).toBeGreaterThan(afterPlainBig.battle!.energy);
      const plainBurstOdds = burstDefenseOdds(world, base, base.battle!, frog, false);
      const tangledBurstOdds = burstDefenseOdds(
        world, oneTurnTangled, oneTurnTangled.battle!, frog, false,
      );
      expect(tangledBurstOdds.great).toBeGreaterThan(plainBurstOdds.great);
      expect(tangledBurstOdds.miss).toBeLessThan(plainBurstOdds.miss);

      // Giddy doubles feelingBonus on feeling-matched command.
      const giddyBattle = battleState("fountain-frog", {
        battlePatch: { feelings: ["grumpy", "zoomy", "curious"], statuses: { giddy: 2 } },
      });
      const normalBattle = battleState("fountain-frog", {
        battlePatch: { feelings: ["grumpy", "zoomy", "curious"] },
      });
      const giddyAfter = chooseCommandWithGrade(giddyBattle, "soothe", "great");
      const normalAfter = chooseCommandWithGrade(normalBattle, "soothe", "great");
      expect(giddyAfter.battle!.calm - normalAfter.battle!.calm).toBe(world.battle.feelingBonus);

      // Distracted boosts RNG great odds and lowers miss odds on Fae's command.
      const distractedBattle = battleState("fountain-frog", {
        battlePatch: { statuses: { distracted: 1 } },
      });
      const baseAtkOdds = attackGradeOdds(world, normalBattle, normalBattle.battle!, false);
      const distractedAtkOdds = attackGradeOdds(
        world, distractedBattle, distractedBattle.battle!, false,
      );
      expect(distractedAtkOdds.great).toBeGreaterThan(baseAtkOdds.great);
      expect(distractedAtkOdds.miss).toBeLessThan(baseAtkOdds.miss);
    },
  );
});

describe("E6 all 14 Charm Pins verified individually", () => {
  it("1-2. Steady Star & Lucky Clover boost RNG luck odds individually and stacked", () => {
    const oddsFor = (pins: string[]) => {
      const s = battleState("fountain-frog", { badges: pins, equippedBadges: pins });
      return attackGradeOdds(world, s, s.battle!, false);
    };
    const base = oddsFor([]);
    const steady = oddsFor(["steady-star"]);
    const clover = oddsFor(["lucky-clover"]);
    const both = oddsFor(["steady-star", "lucky-clover"]);
    expect(steady.great).toBeGreaterThan(base.great);
    expect(steady.miss).toBeLessThan(base.miss);
    expect(clover.great).toBeGreaterThan(base.great);
    expect(both.great).toBeGreaterThan(steady.great);
  });

  it("3. Swift Sneakers increases overworld walking pace by +18%", () => {
    const base = createState(world, fixture("plaza"));
    const withPin = equipBadge(
      world,
      grantBadge(world, base, "swift-sneakers"),
      "swift-sneakers",
    );
    const walkRight: ActionFrame = { ...blankInput(), move: { x: 1, y: 0 } };
    let plainState = base;
    let fastState = withPin;
    for (let t = 0; t < 20; t += 1) {
      plainState = step(world, plainState, walkRight).state;
      fastState = step(world, fastState, walkRight).state;
    }
    expect(fastState.motion.distance).toBeCloseTo(plainState.motion.distance * 1.18, 4);
  });

  it("4. Cozy Apron adds +1 energy leaf and +8 Calm to plain Snacks and Specialty Treats", () => {
    const plain = battleState("fountain-frog", {
      battlePatch: { energy: 2, calm: 10, feelings: ["zoomy", "curious", "bored"] },
    });
    const apron = battleState("fountain-frog", {
      badges: ["cozy-apron"],
      equippedBadges: ["cozy-apron"],
      battlePatch: { energy: 2, calm: 10, feelings: ["zoomy", "curious", "bored"] },
    });
    const pickFaeTarget = (s: State): State =>
      s.battle?.allyTarget === undefined
        ? s
        : stepBattle(world, s, { ...blankInput(), choose: 0 }, false, "instant");
    const afterPlain = pickFaeTarget(chooseCommand(plain, "snack"));
    const afterApron = pickFaeTarget(chooseCommand(apron, "snack"));
    expect(afterApron.battle!.energy - afterPlain.battle!.energy).toBe(1);
    expect(afterApron.battle!.calm - afterPlain.battle!.calm).toBe(8);

    // Specialty treat too.
    const treat = world.treats[0]!;
    const treatPlain = addTreat(plain, treat.id, 1);
    const treatApron = addTreat(apron, treat.id, 1);
    const pickTreat = (s: State): State => {
      const opened = chooseCommand(s, "snack");
      // Index 0 is Plain Snack, index 1 is our specialty treat.
      const picked = stepBattle(world, opened, { ...blankInput(), choose: 1 }, false, "instant");
      return pickFaeTarget(picked);
    };
    const rPlain = pickTreat(treatPlain);
    const rApron = pickTreat(treatApron);
    expect(rApron.battle!.energy - rPlain.battle!.energy).toBe(1);
    expect(rApron.battle!.calm - rPlain.battle!.calm).toBe(8);
  });

  it("5. Bubble Charm starts battle Bubbled and Sue's Cast refreshes Bubbled", () => {
    const started = battleState("fountain-frog", {
      badges: ["bubble-charm"],
      equippedBadges: ["bubble-charm"],
    });
    expect(statusTurns(started.battle?.statuses, "bubbled")).toBe(2);

    // Remove bubble, take Sue's turn, land GOOD/GREAT Cast -> refreshes bubbled: 2.
    const sueTurn: State = {
      ...started,
      battle: {
        ...started.battle!,
        actorIndex: actorIndexFor(started, "sue"),
        statuses: undefined,
      },
    };
    const landed = chooseCommandWithGrade(sueTurn, "cast", "great");
    expect(statusTurns(landed.battle?.statuses, "bubbled")).toBe(2);
  });

  it("6. Feelings Glasses auto-peeks turn 1 feelings and opens critter Distracted", () => {
    const started = battleState("fountain-frog", {
      badges: ["feelings-glasses"],
      equippedBadges: ["feelings-glasses"],
    });
    expect(started.battle?.lanternPeek).toBe(true);
    expect(statusTurns(started.battle?.statuses, "distracted")).toBe(1);
    expect(battleView(world, started)?.feelings?.later).not.toBeNull();
  });

  it("7. Counter Bell counters GREAT burst defense with +10 Calm and can soothe", () => {
    const frog = critterById("fountain-frog");
    const s = battleState("fountain-frog", {
      badges: ["counter-bell"],
      equippedBadges: ["counter-bell"],
      battlePatch: {
        phase: "burst",
        message: frog.lines.burst,
        revealed: 999,
        calm: frog.calmMax - 5,
      },
    });
    const defended = resolveBurstWithGrade(s, frog, "great");
    expect(defended.battle?.phase).toBe("burstResult");
    expect(defended.battle?.lastGrade).toBe("great");
    expect(defended.battle?.calm).toBe(frog.calmMax);
    expect(defended.battle?.message).toContain("Counter Bell chimes for +10 Calm!");
    const afterResult = confirmBattle(defended);
    expect(afterResult.battle?.phase).toBe("soothed");
  });

  it("8. Sparkle Magnet grants +25% bonus coins (min +1) on reward", () => {
    const frog = critterById("fountain-frog");
    const expectedCoins = frog.coins + Math.max(1, Math.ceil(frog.coins * 0.25));
    const s = battleState("fountain-frog", {
      badges: ["sparkle-magnet"],
      equippedBadges: ["sparkle-magnet"],
      battlePatch: { phase: "soothed", message: frog.lines.soothed, revealed: 999 },
    });
    const coinsBefore = s.coins;
    const reward = confirmBattle(s);
    expect(reward.battle?.phase).toBe("reward");
    expect(reward.battle?.message).toContain(`+${expectedCoins} coins`);
    const finished = confirmBattle(reward);
    expect(finished.battle).toBeNull();
    expect(finished.coins).toBe(coinsBefore + expectedCoins);
  });

  it("9. Buddy Beat adds +6 Calm on friend commands and GREAT statuses for Play/Cast/Juggle",
    () => {
      // Maddie Play -> +6 Calm & Giddy 2 on GREAT.
      const baseMaddie = battleState("fountain-frog");
      const maddieIdx = actorIndexFor(baseMaddie, "maddie");
      const sueIdx = actorIndexFor(baseMaddie, "sue");
      const jordanIdx = actorIndexFor(baseMaddie, "jordan");
      const plainMaddie = battleState("fountain-frog", {
        battlePatch: { actorIndex: maddieIdx, feelings: ["grumpy", "grumpy", "grumpy"] },
      });
      const beatMaddie = battleState("fountain-frog", {
        badges: ["buddy-beat"],
        equippedBadges: ["buddy-beat"],
        battlePatch: { actorIndex: maddieIdx, feelings: ["grumpy", "grumpy", "grumpy"] },
      });
      const rPlain = chooseCommandWithGrade(plainMaddie, "play", "great");
      const rBeat = chooseCommandWithGrade(beatMaddie, "play", "great");
      expect(rBeat.battle!.calm - rPlain.battle!.calm).toBe(6);
      expect(statusTurns(rBeat.battle?.statuses, "giddy")).toBe(2);

      // Sue Cast -> Bubbled 2 on GREAT.
      const beatSue = battleState("fountain-frog", {
        badges: ["buddy-beat"],
        equippedBadges: ["buddy-beat"],
        battlePatch: { actorIndex: sueIdx },
      });
      const rSue = chooseCommandWithGrade(beatSue, "cast", "great");
      expect(statusTurns(rSue.battle?.statuses, "bubbled")).toBe(2);

      // Jordan Juggle -> Distracted 2 on GREAT.
      const beatJordan = battleState("fountain-frog", {
        badges: ["buddy-beat"],
        equippedBadges: ["buddy-beat"],
        battlePatch: { actorIndex: jordanIdx },
      });
      const rJordan = chooseCommandWithGrade(beatJordan, "juggle", "great");
      expect(rJordan.battle?.lastGrade).toBe("great");
      expect(statusTurns(rJordan.battle?.statuses, "distracted")).toBe(2);
    },
  );

  it("10. Treat Saver gives a seeded 30% chance to preserve Snacks and Specialty Treats", () => {
    let keptCount = 0;
    let usedCount = 0;
    for (let seed = 1; seed <= 30; seed += 1) {
      const s = battleState("fountain-frog", {
        seed,
        snacks: 4,
        badges: ["treat-saver"],
        equippedBadges: ["treat-saver"],
      });
      const after = chooseCommand(s, "snack");
      if (after.snacks === 4) {
        expect(after.battle?.message).toContain("(Treat Saver kept it!)");
        keptCount += 1;
      } else {
        expect(after.snacks).toBe(3);
        usedCount += 1;
      }
    }
    expect(keptCount).toBeGreaterThan(0);
    expect(usedCount).toBeGreaterThan(0);
  });

  it("11. Lasso Loop adds +10 Calm & Tangled to battle Lasso and extends Lasso First-Strike",
    () => {
    const s = battleState("fountain-frog", {
      badges: ["lasso-loop"],
      equippedBadges: ["lasso-loop"],
    });
    const after = stepBattle(world, s, { ...blankInput(), lasso: true }, false, "instant");
    expect(after.battle?.calm).toBe(world.battle.lassoAssist.calm + 10);
    expect(statusTurns(after.battle?.statuses, "tangled")).toBe(2);

    const overworld = parkWithWildPup({
      badges: ["lasso-loop"],
      equippedBadges: ["lasso-loop"],
    });
    const struck = step(world, overworld, { ...blankInput(), lasso: true }).state;
    expect(struck.battle?.firstStrike).toBe("lasso");
    expect(statusTurns(struck.battle?.statuses, "tangled")).toBe(3);
  });

  it("12. Lullaby Bell makes Soothe apply Sleepy (100% GREAT, ~50% seeded GOOD)", () => {
    const greatBattle = battleState("fountain-frog", {
      badges: ["lullaby-bell"],
      equippedBadges: ["lullaby-bell"],
    });
    const afterGreat = chooseCommandWithGrade(greatBattle, "soothe", "great");
    expect(afterGreat.battle?.lastGrade).toBe("great");
    expect(statusTurns(afterGreat.battle?.statuses, "sleepy")).toBe(2);

    let slept = 0;
    let awake = 0;
    let goodCount = 0;
    for (let seed = 1; seed <= 400 && goodCount < 25; seed += 1) {
      const goodBattle = battleState("fountain-frog", {
        seed,
        badges: ["lullaby-bell"],
        equippedBadges: ["lullaby-bell"],
      });
      const [rolled] = rollAttackGrade(world, goodBattle, goodBattle.battle!, false);
      if (rolled !== "good") continue;
      goodCount += 1;
      const afterGood = chooseCommand(goodBattle, "soothe");
      expect(afterGood.battle?.lastGrade).toBe("good");
      if (hasBattleStatus(afterGood.battle?.statuses, "sleepy")) slept += 1;
      else awake += 1;
    }
    expect(goodCount).toBe(25);
    expect(slept).toBeGreaterThan(0);
    expect(awake).toBeGreaterThan(0);
  });

  it("13. Encore Ribbon grants +1 bonus sparkle star on 2 GREAT rolls in a row", () => {
    const frog = critterById("fountain-frog");
    const s = battleState("fountain-frog", {
      badges: ["encore-ribbon"],
      equippedBadges: ["encore-ribbon"],
    });
    // 1st GREAT: Fae Soothe -> sparkle 1, greatStreak 1.
    const afterFirst = chooseCommandWithGrade(s, "soothe", "great");
    expect(afterFirst.battle?.sparkle).toBe(1);
    expect(afterFirst.battle?.greatStreak).toBe(1);
    // 2nd GREAT: burst defense -> normal +1 plus Encore +1 = 3, streak resets (omitted).
    const toBurst: State = {
      ...afterFirst,
      battle: { ...afterFirst.battle!, phase: "burst", message: frog.lines.burst, revealed: 999 },
    };
    const afterSecond = resolveBurstWithGrade(toBurst, frog, "great");
    expect(afterSecond.battle?.lastGrade).toBe("great");
    expect(afterSecond.battle?.sparkle).toBe(3);
    expect(afterSecond.battle?.greatStreak).toBeUndefined();

    // Non-GREAT resets streak.
    const backToCmd: State = {
      ...afterFirst,
      battle: { ...afterFirst.battle!, phase: "command", check: null },
    };
    const afterGood = chooseCommandWithGrade(backToCmd, "soothe", "good");
    expect(afterGood.battle?.lastGrade).toBe("good");
    expect(afterGood.battle?.greatStreak).toBeUndefined();
  });

  it("14. Friendship Ribbon boosts Together! Calm by +25% and grants Giddy on Together! & GREAT",
    () => {
      const plain = battleState("principal", {
        xp: 0,
        battlePatch: { sparkle: world.battle.together.chargeMax },
      });
      const ribbon = battleState("principal", {
        xp: 0,
        badges: ["friendship-ribbon"],
        equippedBadges: ["friendship-ribbon"],
        battlePatch: { sparkle: world.battle.together.chargeMax },
      });
      const runTogether = (s: State): State => {
        const seed = findAttackSeed(s, "great");
        return stepBattle(
          world, { ...s, rng: seed }, { ...blankInput(), cancel: true }, false, "instant",
        );
      };
      const rPlain = runTogether(plain);
      const rRibbon = runTogether(ribbon);
      expect(rPlain.battle?.lastGrade).toBe("great");
      expect(rRibbon.battle?.lastGrade).toBe("great");
      expect(rRibbon.battle!.calm).toBeGreaterThan(rPlain.battle!.calm);
      expect(statusTurns(rRibbon.battle?.statuses, "giddy")).toBe(2);

      // GREAT feeling match also grants Giddy.
      const feelingState = battleState("fountain-frog", {
        badges: ["friendship-ribbon"],
        equippedBadges: ["friendship-ribbon"],
        battlePatch: { feelings: ["grumpy", "zoomy", "curious"] },
      });
      const afterMatch = chooseCommandWithGrade(feelingState, "soothe", "great");
      expect(afterMatch.battle?.answered).toBe(true);
      expect(statusTurns(afterMatch.battle?.statuses, "giddy")).toBe(2);
    },
  );
});

describe("E6 Overworld Tool First-Strikes, sound cues, and zero-drift determinism", () => {
  it("triggers Lasso, Lantern, and Flute First-Strikes in range and falls back out of range",
    () => {
    expect(FIRST_STRIKE_RANGE).toEqual({ lasso: 190, lantern: 175, flute: 230 });

    // Lasso First-Strike -> Tangled: 2, +15 calm, lasso-twirl + battle-start cues, skips burst.
    const lassoStart = parkWithWildPup();
    const lassoHit = step(world, lassoStart, { ...blankInput(), lasso: true }).state;
    expect(lassoHit.battle?.firstStrike).toBe("lasso");
    expect(lassoHit.battle?.calm).toBe(15);
    expect(statusTurns(lassoHit.battle?.statuses, "tangled")).toBe(2);
    expect(soundCues(lassoStart, lassoHit, world)).toEqual(["lasso-twirl", "battle-start"]);
    const view = battleView(world, lassoHit);
    expect(view?.firstStrike).toBe("lasso");
    expect(view?.statuses.map((entry) => entry.id)).toEqual(["tangled"]);

    // Lantern First-Strike -> Distracted: 2, lanternPeek: true, +10 calm, lantern-on cue.
    const lanternStart = parkWithWildPup();
    const lanternHit = step(world, lanternStart, { ...blankInput(), lantern: true }).state;
    expect(lanternHit.battle?.firstStrike).toBe("lantern");
    expect(lanternHit.battle?.calm).toBe(10);
    expect(lanternHit.battle?.lanternPeek).toBe(true);
    expect(statusTurns(lanternHit.battle?.statuses, "distracted")).toBe(2);
    expect(soundCues(lanternStart, lanternHit, world)).toEqual(["lantern-on", "battle-start"]);

    // When lantern is already on, pressing lantern toggles it off instead of first-striking.
    const litStart = parkWithWildPup({ lantern: true });
    const toggledOff = step(world, litStart, { ...blankInput(), lantern: true }).state;
    expect(toggledOff.battle).toBeNull();
    expect(toggledOff.lantern).toBe(false);

    // Flute First-Strike -> Sleepy: 2, +25 calm, flute + battle-start cues.
    const fluteStart = parkWithWildPup();
    const fluteHit = step(world, fluteStart, { ...blankInput(), flute: true }).state;
    expect(fluteHit.battle?.firstStrike).toBe("flute");
    expect(fluteHit.battle?.calm).toBe(25);
    expect(statusTurns(fluteHit.battle?.statuses, "sleepy")).toBe(2);
    expect(soundCues(fluteStart, fluteHit, world)).toEqual(["flute", "battle-start"]);

    // Flute First-Strike on an oldFriend species calms playfully from afar straight into soothed!
    const oldFriendStart = parkWithWildPup({ calms: { pup: 3 } });
    const afarSoothed = step(world, oldFriendStart, { ...blankInput(), flute: true }).state;
    expect(afarSoothed.battle?.firstStrike).toBe("flute");
    expect(afarSoothed.battle?.phase).toBe("soothed");
    expect(afarSoothed.battle?.calm).toBe(critterById("pup").calmMax);

    // Out of range: no first-strike; lantern toggles and flute opens flute dialogue.
    const farAway = parkWithWildPup({}, { x: 2600, y: 2600 });
    expect(findFirstStrikeTarget(world, farAway, "lasso")).toBeUndefined();
    expect(step(world, farAway, { ...blankInput(), lantern: true }).state.lantern).toBe(true);
    expect(step(world, farAway, { ...blankInput(), flute: true }).state.dialogue?.knot)
      .toBe("flute");
  });

  it("runs a deterministic headless First-Strike + Badges + Statuses battle with stable hash",
    () => {
      const runOnce = (): { hash: string; coins: number; calms: number } => {
        let s = parkWithWildPup({
          xp: world.levels.thresholds[12] ?? 0,
          stickers: world.stickers.catalogue.map((entry) => entry.id),
          badges: ["lasso-loop", "sparkle-magnet", "lullaby-bell", "encore-ribbon"],
          equippedBadges: ["lasso-loop", "sparkle-magnet", "lullaby-bell", "encore-ribbon"],
        });
        expect(badgeModifiers(world, s).lassoFirstStrikeTurns).toBe(3);
        // Open with Lasso First-Strike (tangled: 3, +15 calm).
        s = step(world, s, { ...blankInput(), lasso: true }).state;
        s = confirmBattle(s);
        // Keep soothing until calmed!
        for (let turn = 0; turn < 20 && s.battle !== null; turn += 1) {
          if (s.battle.phase === "command") {
            const view = battleView(world, s);
            const activeCmd = view?.commands[0]?.id ?? "soothe";
            s = chooseCommand(s, activeCmd);
          } else {
            s = confirmBattle(s);
          }
        }
        expect(s.battle).toBeNull();
        return { hash: stableHash(s), coins: s.coins, calms: s.calms.pup ?? 0 };
      };
      const first = runOnce();
      const second = runOnce();
      expect(first.hash).toBe(second.hash);
      expect(first.calms).toBe(1);
      const pup = critterById("pup");
      expect(first.coins).toBe(pup.coins + Math.max(1, Math.ceil(pup.coins * 0.25)));
    },
  );

  it("keeps zero hash drift on living-npcs.json replay (96f09d0b)", () => {
    const path = "tests/sim/scripts/new-game/living-npcs.json";
    let state = createState(world, fixture("new-game"));
    for (const segment of parseScript(JSON.parse(readFileSync(path, "utf8")), path)) {
      for (let t = 0; t < segment.ticks; t += 1) {
        state = step(world, state, segment.frame).state;
      }
    }
    expect(stableHash(state)).toBe("21faaa7a");
  });
});
