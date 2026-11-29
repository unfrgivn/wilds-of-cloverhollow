import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  attackGradeOdds,
  battleCommands,
  battleTurnRoster,
  battleView,
  blankInput,
  burstDefenseOdds,
  createState,
  nextRandom,
  rollAttackGrade,
  rollBurstDefenseGrade,
  rollGradeFromDraw,
  setInkVariables,
  soundCues,
  startBattle,
  stepBattle,
  type Battle,
  type Critter,
  type Grade,
  type State,
} from "../../src/core";
import { loadContent, parseBattleContent } from "../../src/content/load";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../src/ui/battle-popups";

const { world, fixtures } = loadContent();
const rawBattle: unknown = JSON.parse(readFileSync("content/battle.json", "utf8"));

const VALID_GRADES: readonly Grade[] = ["great", "good", "miss"];

function getFixture(name: string) {
  const fixture = fixtures[name];
  if (fixture === undefined) throw new Error(`missing fixture ${name}`);
  return fixture;
}

function getCritter(id: string): Critter {
  const critter = world.critters[id];
  if (critter === undefined) throw new Error(`missing critter ${id}`);
  return critter;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`expected object for ${label}`);
  }
  return Object.fromEntries(Object.entries(value));
}

function setupCommandState(options: {
  critterId?: string;
  party?: string[];
  seed?: number;
  actorIndex?: number;
  sparkle?: number;
  statuses?: Battle["statuses"];
  encoreModifiers?: ("brisk-breeze" | "windup-surge" | "pure-heart")[];
  equippedBadges?: string[];
  variables?: Record<string, boolean>;
  xp?: number;
} = {}): { state: State; battle: Battle; critter: Critter } {
  const baseFixture = getFixture("pass-party");
  const base = createState(world, {
    ...baseFixture,
    seed: options.seed ?? 42,
    ...(options.party === undefined ? {} : { party: options.party }),
    ...(options.variables === undefined ? {} : { variables: options.variables }),
  });
  const critter = getCritter(options.critterId ?? "fountain-frog");
  const withProgress: State = {
    ...base,
    xp: options.xp ?? base.xp,
    ink: options.variables === undefined ? base.ink : setInkVariables(base.ink, options.variables),
    ...(options.equippedBadges === undefined
      ? {}
      : { badges: [...options.equippedBadges], equippedBadges: [...options.equippedBadges] }),
  };
  const opened = startBattle(
    world, withProgress, critter, undefined, withProgress.player, "instant",
  );
  const battle: Battle = {
    ...opened,
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    feelings: ["grumpy", "zoomy", "curious"],
    actorIndex: options.actorIndex ?? 0,
    ...(options.sparkle === undefined ? {} : { sparkle: options.sparkle }),
    ...(options.statuses === undefined ? {} : { statuses: options.statuses }),
    ...(options.encoreModifiers === undefined
      ? {}
      : {
          encore: {
            bossId: critter.id,
            modifiers: options.encoreModifiers,
            trophyId: "test-trophy",
            trophyName: "Test Trophy",
            bonusCoins: 10,
          },
        }),
  };
  return { state: { ...withProgress, battle }, battle, critter };
}

describe("battle RNG config validation", () => {
  it("loads and validates battle.rng from content/battle.json", () => {
    const parsed = parseBattleContent(rawBattle, "content/battle.json");
    expect(parsed.rng.attack).toEqual({ great: 0.2, miss: 0.05 });
    expect(parsed.rng.burst).toEqual({
      baseMiss: 0.3,
      missPerLevel: 0.015,
      minMiss: 0.12,
      baseGreat: 0.05,
      greatPerLevel: 0.01,
      maxGreat: 0.14,
    });
    expect(parsed.rng.gentleBonus).toEqual({ great: 0.1, missReduction: 0.03 });
    expect(parsed.rng.distractedBonus).toEqual({ great: 0.08, missReduction: 0.03 });
    expect(parsed.rng.tangledBonus).toEqual({ enemyMissBonus: 0.1, enemyGreatReduction: 0.05 });
    expect(parsed.rng.encoreBriskPenalty).toEqual({ greatReduction: 0.05, missIncrease: 0.03 });
  });

  it("rejects missing or out-of-range rng config", () => {
    const base = asRecord(rawBattle, "battle.json");
    const rng = asRecord(base.rng, "rng");
    const attack = asRecord(rng.attack, "rng.attack");
    const burst = asRecord(rng.burst, "rng.burst");

    expect(() => parseBattleContent({ ...base, rng: undefined }, "b.json")).toThrow(/rng/);
    expect(() =>
      parseBattleContent(
        { ...base, rng: { ...rng, attack: { ...attack, great: 0.9, miss: 0.2 } } },
        "b.json",
      ),
    ).toThrow(/rng\.attack/);
    expect(() =>
      parseBattleContent({ ...base, rng: { ...rng, burst: { ...burst, minMiss: 0.5 } } }, "b.json"),
    ).toThrow(/rng\.burst\.minMiss/);
    expect(() =>
      parseBattleContent(
        { ...base, rng: { ...rng, burst: { ...burst, maxGreat: 0.02 } } },
        "b.json",
      ),
    ).toThrow(/rng\.burst\.maxGreat/);
  });
});

describe("attackGradeOdds & rollGradeFromDraw", () => {
  it("returns exact base player odds of 20% Great, 75% Good, 5% Miss", () => {
    const { state, battle } = setupCommandState();
    const odds = attackGradeOdds(world, state, battle, false);
    expect(odds.great).toBeCloseTo(0.2, 6);
    expect(odds.good).toBeCloseTo(0.75, 6);
    expect(odds.miss).toBeCloseTo(0.05, 6);
    expect(odds.great + odds.good + odds.miss).toBeCloseTo(1, 6);

    expect(rollGradeFromDraw(0, odds)).toBe("great");
    expect(rollGradeFromDraw(0.199999, odds)).toBe("great");
    expect(rollGradeFromDraw(0.2, odds)).toBe("miss");
    expect(rollGradeFromDraw(0.249999, odds)).toBe("miss");
    expect(rollGradeFromDraw(0.25, odds)).toBe("good");
    expect(rollGradeFromDraw(0.999999, odds)).toBe("good");
  });

  it("matches 20% Great / 75% Good / 5% Miss across 10,000 seeded draws", () => {
    const { state, battle } = setupCommandState({ seed: 1234567 });
    const odds = attackGradeOdds(world, state, battle, false);
    const counts: Record<Grade, number> = { great: 0, good: 0, miss: 0 };
    let cur = state;
    const total = 10_000;
    for (let i = 0; i < total; i += 1) {
      const [draw, next] = nextRandom(cur);
      counts[rollGradeFromDraw(draw, odds)] += 1;
      cur = next;
    }
    expect(counts.great / total).toBeGreaterThan(0.185);
    expect(counts.great / total).toBeLessThan(0.215);
    expect(counts.miss / total).toBeGreaterThan(0.04);
    expect(counts.miss / total).toBeLessThan(0.06);
    expect(counts.good / total).toBeGreaterThan(0.735);
    expect(counts.good / total).toBeLessThan(0.765);
  });
});

describe("burstDefenseOdds scaling across critter levels", () => {
  it("scales enemy miss rate down (> 5%) and enemy great rate up (< 20%) across Lv 1..10", () => {
    const { state, battle, critter } = setupCommandState();
    let prevEnemyMiss = 1;
    let prevEnemyGreat = 0;

    for (let level = 1; level <= 10; level += 1) {
      const scaled: Critter = { ...critter, level };
      const odds = burstDefenseOdds(world, state, battle, scaled, false);
      expect(odds.great + odds.good + odds.miss).toBeCloseTo(1, 6);
      // Enemy miss rate (Fae defense "great") is always strictly above player's 5% miss rate.
      expect(odds.great).toBeGreaterThan(0.05);
      expect(odds.great).toBeLessThan(prevEnemyMiss);
      // Enemy great rate (Fae defense "miss") is always strictly below player's 20% great rate.
      expect(odds.miss).toBeLessThan(0.2);
      expect(odds.miss).toBeGreaterThan(prevEnemyGreat);
      prevEnemyMiss = odds.great;
      prevEnemyGreat = odds.miss;
    }

    // Even at extreme levels, clamps preserve player advantage.
    const lv25 = burstDefenseOdds(world, state, battle, { ...critter, level: 25 }, false);
    expect(lv25.great).toBeCloseTo(0.12, 6);
    expect(lv25.miss).toBeCloseTo(0.14, 6);
    expect(lv25.good).toBeCloseTo(0.74, 6);
  });
});

describe("modifiers and clamping on attackGradeOdds & burstDefenseOdds", () => {
  it("shifts attack odds for gentleTiming, badges, blessing, distracted, and encore brisk", () => {
    const base = setupCommandState();
    const baseOdds = attackGradeOdds(world, base.state, base.battle, false);

    // gentleTiming: +0.10 great, -0.03 miss
    const gentle = attackGradeOdds(world, base.state, base.battle, true);
    expect(gentle.great).toBeCloseTo(0.3, 6);
    expect(gentle.miss).toBeCloseTo(0.02, 6);
    expect(gentle.good).toBeCloseTo(0.68, 6);

    // Steady Star: greatWindowBonus 0.15 * 0.4 = +0.06, goodWindowBonus 0.20 * 0.1 = -0.02
    const steady = setupCommandState({ equippedBadges: ["steady-star"] });
    const steadyOdds = attackGradeOdds(world, steady.state, steady.battle, false);
    expect(steadyOdds.great).toBeCloseTo(baseOdds.great + 0.06, 6);
    expect(steadyOdds.miss).toBeCloseTo(baseOdds.miss - 0.02, 6);

    // Lucky Clover: greatWindowBonus 0.25 * 0.4 = +0.10, goodWindowBonus 0
    const lucky = setupCommandState({ equippedBadges: ["lucky-clover"] });
    const luckyOdds = attackGradeOdds(world, lucky.state, lucky.battle, false);
    expect(luckyOdds.great).toBeCloseTo(baseOdds.great + 0.1, 6);
    expect(luckyOdds.miss).toBeCloseTo(baseOdds.miss, 6);

    // harmonyTimingBonus blessing (shell-shard via island_shells_solved): +0.04 great, -0.01 miss
    const blessed = setupCommandState({ variables: { island_shells_solved: true } });
    const blessedOdds = attackGradeOdds(world, blessed.state, blessed.battle, false);
    expect(blessedOdds.great).toBeCloseTo(baseOdds.great + 0.04, 6);
    expect(blessedOdds.miss).toBeCloseTo(baseOdds.miss - 0.01, 6);

    // distracted status: +0.08 great, -0.03 miss
    const distracted = setupCommandState({ statuses: { distracted: 2 } });
    const distractedOdds = attackGradeOdds(world, distracted.state, distracted.battle, false);
    expect(distractedOdds.great).toBeCloseTo(baseOdds.great + 0.08, 6);
    expect(distractedOdds.miss).toBeCloseTo(baseOdds.miss - 0.03, 6);

    // encore brisk-breeze without gentleTiming: -0.05 great, +0.03 miss
    const brisk = setupCommandState({ encoreModifiers: ["brisk-breeze"] });
    const briskOdds = attackGradeOdds(world, brisk.state, brisk.battle, false);
    expect(briskOdds.great).toBeCloseTo(baseOdds.great - 0.05, 6);
    expect(briskOdds.miss).toBeCloseTo(baseOdds.miss + 0.03, 6);

    // encore brisk-breeze WITH gentleTiming: blends to half gentle bonus (+0.05 great, -0.015 miss)
    const blendedOdds = attackGradeOdds(world, brisk.state, brisk.battle, true);
    expect(blendedOdds.great).toBeCloseTo(baseOdds.great + 0.05, 6);
    expect(blendedOdds.miss).toBeCloseTo(baseOdds.miss - 0.015, 6);
  });

  it("shifts burst defense odds for statuses, gentle, brisk, badges, and blessing", () => {
    const lv5 = getCritter("fountain-frog");
    const critter: Critter = { ...lv5, level: 5 };
    const base = setupCommandState();
    const baseOdds = burstDefenseOdds(world, base.state, base.battle, critter, false);
    // Lv 5: baseMiss 0.30 - 4*0.015 = 0.24, baseGreat 0.05 + 4*0.01 = 0.09
    expect(baseOdds.great).toBeCloseTo(0.24, 6);
    expect(baseOdds.miss).toBeCloseTo(0.09, 6);

    // tangled: +0.10 enemyMiss (great), -0.05 enemyGreat (miss)
    const tangled = setupCommandState({ statuses: { tangled: 2 } });
    const tangledOdds = burstDefenseOdds(world, tangled.state, tangled.battle, critter, false);
    expect(tangledOdds.great).toBeCloseTo(0.34, 6);
    expect(tangledOdds.miss).toBeCloseTo(0.04, 6);

    // distracted: +0.08 enemyMiss, -0.03 enemyGreat
    const distracted = setupCommandState({ statuses: { distracted: 2 } });
    const distOdds = burstDefenseOdds(world, distracted.state, distracted.battle, critter, false);
    expect(distOdds.great).toBeCloseTo(0.32, 6);
    expect(distOdds.miss).toBeCloseTo(0.06, 6);

    // brisk + gentle blend: +0.05 enemyMiss, -0.015 enemyGreat
    const brisk = setupCommandState({ encoreModifiers: ["brisk-breeze"] });
    const briskOnly = burstDefenseOdds(world, brisk.state, brisk.battle, critter, false);
    expect(briskOnly.great).toBeCloseTo(0.19, 6);
    expect(briskOnly.miss).toBeCloseTo(0.12, 6);

    const briskGentle = burstDefenseOdds(world, brisk.state, brisk.battle, critter, true);
    expect(briskGentle.great).toBeCloseTo(0.29, 6);
    expect(briskGentle.miss).toBeCloseTo(0.075, 6);

    // Stacking everything stays safely clamped within bounds.
    const stacked = setupCommandState({
      equippedBadges: ["steady-star", "lucky-clover"],
      variables: { island_shells_solved: true },
      statuses: { distracted: 2, tangled: 2 },
    });
    const stackedAttack = attackGradeOdds(world, stacked.state, stacked.battle, true);
    expect(stackedAttack.great).toBeGreaterThanOrEqual(0.02);
    expect(stackedAttack.great).toBeLessThanOrEqual(0.85);
    expect(stackedAttack.miss).toBeGreaterThanOrEqual(0);
    expect(stackedAttack.miss).toBeLessThanOrEqual(0.5);
    expect(stackedAttack.great + stackedAttack.good + stackedAttack.miss).toBeCloseTo(1, 6);

    const stackedBurst = burstDefenseOdds(world, stacked.state, stacked.battle, critter, true);
    expect(stackedBurst.great).toBeGreaterThanOrEqual(0.05);
    expect(stackedBurst.great).toBeLessThanOrEqual(0.85);
    expect(stackedBurst.miss).toBeGreaterThanOrEqual(0);
    expect(stackedBurst.miss).toBeLessThanOrEqual(0.5);
    expect(stackedBurst.great + stackedBurst.good + stackedBurst.miss).toBeCloseTo(1, 6);
  });
});

describe("live stepBattle RNG flow", () => {
  it("resolves soothe, play, cast, juggle straight to result with check === null", () => {
    const cases: { actorId: string; commandId: string }[] = [
      { actorId: "fae", commandId: "soothe" },
      { actorId: "maddie", commandId: "play" },
      { actorId: "sue", commandId: "cast" },
      { actorId: "jordan", commandId: "juggle" },
    ];
    for (const [offset, entry] of cases.entries()) {
      const { state: baseState, battle } = setupCommandState({
        party: ["maddie", "sue", "jordan"],
        seed: 101 + offset,
      });
      const roster = battleTurnRoster(world, baseState);
      const actorIndex = roster.findIndex((member) => member.id === entry.actorId);
      expect(actorIndex).toBeGreaterThanOrEqual(0);
      const state: State = { ...baseState, battle: { ...battle, actorIndex } };
      const commands = battleCommands(world, state);
      const index = commands.findIndex((cmd) => cmd.id === entry.commandId);
      expect(index).toBeGreaterThanOrEqual(0);
      const after = stepBattle(
        world, state, { ...blankInput(), choose: index, confirm: true }, false, "instant",
      );
      expect(after.battle?.phase).toBe("result");
      expect(after.battle?.command).toBe(entry.commandId);
      expect(after.battle?.check).toBeNull();
      expect(VALID_GRADES).toContain(after.battle?.lastGrade);
    }
  });

  it("resolves offensive skills straight to result with check === null", () => {
    const { state } = setupCommandState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 0,
      xp: 300,
      seed: 777,
    });
    const commands = battleCommands(world, state);
    const skillsIndex = commands.findIndex((cmd) => cmd.id === "skills");
    expect(skillsIndex).toBeGreaterThanOrEqual(0);

    const openedMenu = stepBattle(
      world, state, { ...blankInput(), choose: skillsIndex, confirm: true }, false, "instant",
    );
    expect(openedMenu.battle?.skillMenu).toBe(true);
    const tray = battleView(world, openedMenu)?.skillTray;
    expect(tray).not.toBeNull();
    const offenseIndex = tray?.items.findIndex((item) => item.role === "offense" && !item.disabled);
    expect(offenseIndex).toBeDefined();
    expect(offenseIndex).toBeGreaterThanOrEqual(0);

    const released = stepBattle(world, openedMenu, blankInput(), false, "instant");
    const resolved = stepBattle(
      world, released, { ...blankInput(), choose: offenseIndex, confirm: true }, false, "instant",
    );
    expect(resolved.battle?.phase).toBe("result");
    expect(resolved.battle?.check).toBeNull();
    expect(VALID_GRADES).toContain(resolved.battle?.lastGrade);
  });

  it("resolves Dual Combo and Together! straight to result and emits battle-together cue", () => {
    // Dual Combo
    const comboSetup = setupCommandState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 0,
      sparkle: 3,
      seed: 333,
    });
    const comboCmds = battleCommands(world, comboSetup.state);
    const comboIndex = comboCmds.findIndex((cmd) => cmd.id.startsWith("combo:") && !cmd.disabled);
    expect(comboIndex).toBeGreaterThanOrEqual(0);
    const afterCombo = stepBattle(
      world,
      comboSetup.state,
      { ...blankInput(), choose: comboIndex, confirm: true },
      false,
      "instant",
    );
    expect(afterCombo.battle?.phase).toBe("result");
    expect(afterCombo.battle?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterCombo.battle?.lastGrade);
    expect(soundCues(comboSetup.state, afterCombo, world)).toContain("battle-together");

    // Together! via cancel button
    const togetherSetup = setupCommandState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 0,
      sparkle: world.battle.together.chargeMax,
      seed: 444,
    });
    const afterTogether = stepBattle(
      world,
      togetherSetup.state,
      { ...blankInput(), cancel: true },
      false,
      "instant",
    );
    expect(afterTogether.battle?.phase).toBe("result");
    expect(afterTogether.battle?.command).toBe("together");
    expect(afterTogether.battle?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterTogether.battle?.lastGrade);
    expect(soundCues(togetherSetup.state, afterTogether, world)).toContain("battle-together");
  });

  it("resolves burst confirmation straight from burst to burstResult with check === null", () => {
    const { state, battle, critter } = setupCommandState({ seed: 555 });
    const burstState: State = {
      ...state,
      battle: {
        ...battle,
        phase: "burst",
        message: critter.lines.burst,
        revealed: critter.lines.burst.length,
      },
    };
    const afterBurst = stepBattle(
      world, burstState, { ...blankInput(), confirm: true }, false, "instant",
    );
    expect(afterBurst.battle?.phase).toBe("burstResult");
    expect(afterBurst.battle?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterBurst.battle?.lastGrade);
  });

  it("is deterministic for the same seed and produces varied grades across seeds", () => {
    const seqForSeed = (seed: number): { attacks: Grade[]; bursts: Grade[] } => {
      const { state, battle, critter } = setupCommandState({ seed });
      const attacks: Grade[] = [];
      const bursts: Grade[] = [];
      let cur = state;
      for (let i = 0; i < 20; i += 1) {
        const [aGrade, afterA] = rollAttackGrade(world, cur, battle, false);
        attacks.push(aGrade);
        const [bGrade, afterB] = rollBurstDefenseGrade(world, afterA, battle, critter, false);
        bursts.push(bGrade);
        cur = afterB;
      }
      return { attacks, bursts };
    };

    const runA = seqForSeed(9001);
    const runB = seqForSeed(9001);
    expect(runA).toEqual(runB);

    const seenAttack = new Set<Grade>();
    const seenBurst = new Set<Grade>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const { attacks, bursts } = seqForSeed(seed * 97);
      attacks.forEach((g) => seenAttack.add(g));
      bursts.forEach((g) => seenBurst.add(g));
    }
    expect(seenAttack).toEqual(new Set<Grade>(["great", "good", "miss"]));
    expect(seenBurst).toEqual(new Set<Grade>(["great", "good", "miss"]));
  });
});

describe("classifyBattlePopup RNG grade popups", () => {
  const base: BattlePopupSnapshot = {
    battleKey: "fountain-frog",
    calm: 10,
    energy: 8,
    poppedCount: 0,
    message: "The Frog waits.",
    tick: 100,
    phase: "command",
    lastGrade: null,
  };

  it("emits GREAT! ★ alongside calm gain on result phase entry", () => {
    const popups = classifyBattlePopup(base, {
      ...base,
      calm: 30,
      phase: "result",
      lastGrade: "great",
      tick: 101,
    });
    expect(popups).toContainEqual({ kind: "normal", text: "+20", side: "critter" });
    expect(popups).toContainEqual({ kind: "big", text: "GREAT! ★", side: "critter" });
  });

  it("emits MISS! on result phase entry with miss grade", () => {
    const popups = classifyBattlePopup(base, {
      ...base,
      phase: "result",
      lastGrade: "miss",
      tick: 101,
    });
    expect(popups).toEqual([{ kind: "normal", text: "MISS!", side: "critter" }]);
  });

  it("emits DODGED! ★ and BIG HIT! on burstResult phase entry", () => {
    const burstBase: BattlePopupSnapshot = { ...base, phase: "burst", lastGrade: null };
    expect(
      classifyBattlePopup(burstBase, {
        ...burstBase,
        phase: "burstResult",
        lastGrade: "great",
        tick: 101,
      }),
    ).toEqual([{ kind: "assist", text: "DODGED! ★", side: "fae" }]);

    expect(
      classifyBattlePopup(burstBase, {
        ...burstBase,
        phase: "burstResult",
        lastGrade: "miss",
        tick: 101,
      }),
    ).toEqual([{ kind: "pop", text: "BIG HIT!", side: "fae" }]);

    // Good burst defense emits neither DODGED! nor BIG HIT!.
    expect(
      classifyBattlePopup(burstBase, {
        ...burstBase,
        phase: "burstResult",
        lastGrade: "good",
        tick: 101,
      }),
    ).toEqual([]);
  });

  it("populates phase and lastGrade in buildBattleHudView popupSnapshot", () => {
    const { state } = setupCommandState({ seed: 42 });
    const after = stepBattle(
      world, state, { ...blankInput(), choose: 0, confirm: true }, false, "instant",
    );
    const hud = buildBattleHudView({
      world,
      state: after,
      battle: battleView(world, after),
      partyCommands: {},
      paused: false,
      canPeek: false,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.popupSnapshot?.phase).toBe("result");
    expect(VALID_GRADES).toContain(hud.popupSnapshot?.lastGrade);
  });
});
