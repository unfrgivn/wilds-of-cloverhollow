import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chunkGroups } from "../../../vite.config";
import {
  loadContent,
  parseBadges,
  parseEncoreContent,
  parseSkills,
  storyTagErrors,
} from "../../../src/content/load";
import { checkSpec } from "../../../src/content/parsers";
import {
  BATTLE_STATUS_ORDER,
  BATTLE_STATUS_SPECS,
  BOSS_PHASE2_PROFILES,
  BOSS_SET_PIECES,
  CHECK_STYLE_LABELS,
  DUAL_COMBOS,
  ENCORE_MODIFIER_IDS,
  FIRST_STRIKE_RANGE,
  REST_SPOTS,
  activeBattleStatuses,
  addTreat,
  allFormations,
  applyBattleStatus,
  applyEncoreCheckSpec,
  attackGradeOdds,
  battleCommands,
  battleMemberVitals,
  battleRosterIds,
  battleView,
  blankInput,
  buildBestiaryEntry,
  buildBestiarySummary,
  buildEncoreShrineView,
  burstDamage,
  calmExperience,
  calmRecipients,
  canEquipBadge,
  castOverworldRecover,
  checkStyleInfo,
  commandTargetScope,
  computeEncoreCoins,
  createCheck,
  createState,
  creditBattlePartyXp,
  currentLife,
  currentMagic,
  currentMemberVitals,
  decayBattleStatuses,
  encoreFeelingBonus,
  encoreSummary,
  encoreWindUpSpec,
  equipBadge,
  evaluatePartySkillBook,
  filterBestiaryEntries,
  findFirstStrikeTarget,
  findRestSpot,
  grantBadge,
  hasBattleStatus,
  isBattleStatusId,
  isEncoreBossUnlocked,
  isEncoreShrineUnlocked,
  journalBadges,
  learnedSkillsForActor,
  levelForXp,
  levelUpEvents,
  levelUpLine,
  maxLife,
  maxMagic,
  maxPinPoints,
  memberSkillsInfo,
  newlyLearnedSkills,
  nextSkillForActor,
  ownedBadgeIds,
  parseSave,
  purchaseBadge,
  recordEncoreVictory,
  recoverHealAmount,
  remainingPinPoints,
  removeBattleStatus,
  respawnAtSafeSpot,
  restoreFullVitals,
  rollAttackGrade,
  serializeSave,
  skillsForActor,
  soundCues,
  stableHash,
  startBattle,
  startEncoreBattle,
  startFormationBattle,
  statsForCommand,
  statsForLevel,
  statusTurns,
  step,
  stepBattle,
  toggleBadge,
  unequipBadge,
  useOverworldSnack,
  useOverworldTreat,
  vitalCapsForMember,
  widenCheckSpec,
  withMemberVitals,
  withPartyVitals,
  withVitals,
  type Battle,
  type CheckSpec,
  type Grade,
  type State,
  type Wild,
} from "../../../src/core";
import * as badges from "../../../src/core/badges";
import * as badgesCatalog from "../../../src/core/badges-catalog";
import * as skillsCore from "../../../src/core/skills";
import * as skillsTypesCore from "../../../src/core/skills-types";
import {
  computeBattleChoreography,
  emitBattleStatusVfx,
  emitFirstStrikeVfx,
  type BattleVfxParticle,
} from "../../../src/render/battle-choreography";
import {
  collectLevelUpNotices,
  countBattleStatuses,
  hapticForTick,
} from "../../../src/shell/feedback";
import { canBattlePeek } from "../../../src/shell/overlay-gates";
import { buildBattleHudView, buildOverworldVitalsView } from "../../../src/shell/view-models";
import {
  formatRecoverStatus,
  formatSnackStatus,
  formatTreatStatus,
} from "../../../src/shell/vitals-flow";
import * as vitalsFlow from "../../../src/shell/vitals-flow";
import * as vitalsFormat from "../../../src/shell/vitals-format";
import * as vitalsMod from "../../../src/core/vitals";
import * as vitalsMathMod from "../../../src/core/vitals-math";
import {
  classifyBattlePopup,
  statusIconMarkup,
  type BattlePopupSnapshot,
} from "../../../src/ui/battle";
import { pinEmblemMarkup } from "../../../src/ui/journal-badges";
import { BESTIARY_FILTERS, stepBestiaryFilter } from "../../../src/ui/journal-bestiary";
import { isTier3SignatureSkill } from "../../../src/ui/journal-skill-book";
import {
  SKILL_TOAST_DURATION_MS,
  createSkillToast,
  formatSkillToastProgress,
  formatSkillToastScope,
  newlyLearnedSkillToasts,
} from "../../../src/ui/skill-toast";

const content = loadContent();
const world = content.world;
const table = world.levels;
const none = blankInput();

function xpForLevel(level: number): number {
  return table.thresholds[level - 1] ?? 0;
}

function press(state: State, key: "confirm" | "cancel" = "confirm") {
  const down = step(world, state, { ...none, [key]: true });
  const up = step(world, down.state, none);
  return { state: up.state, events: [...down.events, ...up.events] };
}

function makeBattle(
  stateOverrides: Partial<State> = {},
  battleOverrides: Partial<Battle> = {},
  party: string[] = ["maddie", "sue"],
): State {
  const base = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party });
  const merged = { ...base, ...stateOverrides };
  const frog = world.critters["fountain-frog"]!;
  return {
    ...merged,
    battle: {
      critterId: frog.id,
      den: null,
      entry: { ...merged.player },
      phase: "command",
      message: frog.lines.command,
      revealed: frog.lines.command.length,
      selected: 0,
      command: null,
      energy: currentLife(world, merged),
      calm: 0,
      rest: {},
      check: null,
      lastGrade: null,
      feelings: [],
      answered: false,
      lanternPeek: false,
      turn: 1,
      actorIndex: 0,
      windUp: null,
      rewardSticker: null,
      phaseTicks: 0,
      ...battleOverrides,
    },
  };
}

function findAttackSeed(state: State, target: Grade): number {
  for (let seed = 1; seed < 5000; seed += 1) {
    if (rollAttackGrade(world, { ...state, rng: seed }, state.battle!, false)[0] === target) {
      return seed;
    }
  }
  throw new Error(`no attack seed for ${target}`);
}

describe("experience, levels, and RPG vitals", () => {
  it("scales level curves, stats, XP recipients, level-up events, and v9 save upgrades", () => {
    expect(levelForXp(table, 0)).toBe(1);
    expect(levelForXp(table, 20)).toBe(2);
    expect(levelForXp(table, 2_200)).toBe(10);
    expect(levelForXp(table, Number.MAX_SAFE_INTEGER)).toBe(99);
    expect(statsForLevel(table, 1)).toEqual({ power: 20, magic: 1, life: 5, guard: 0 });
    expect(statsForLevel(table, 99)).toEqual({ power: 216, magic: 25, life: 37, guard: 19 });
    expect(statsForCommand(table, "cast", 5).power).toBe(42);
    expect(calmRecipients(0, { maddie: 0, sue: 0 }, "maddie", 50)).toEqual({
      faeXp: 50,
      friendXp: { maddie: 50, sue: 0 },
    });
    expect(burstDamage(table, "fountain-frog", "great", false, 99)).toBe(0);
    expect(burstDamage(table, "hooded-kid", "miss", true, 99)).toBe(1);
    expect(calmExperience(table, "hooded-kid", false, true)).toBe(320);

    const fresh = createState(world, content.fixtures["new-game"]!);
    expect(levelUpEvents(world, fresh, { ...fresh, xp: xpForLevel(5) })).toEqual([
      {
        type: "level-up",
        member: "fae",
        from: 1,
        to: 5,
        deltas: { power: 8, magic: 1, life: 1, guard: 0 },
      },
    ]);
    expect(levelUpLine("Fae", 4, 5, { power: 2, magic: 1, life: 1, guard: 0 })).toBe(
      "Fae reached level 5! Power +2, Magic +1, Life +1.",
    );

    const upgraded = parseSave(
      JSON.stringify({ version: 9, state: { ...fresh, calms: { frog: 2 } } }),
      fresh,
      { frog: 40 },
      table.thresholds,
    );
    expect(upgraded?.xp).toBe(80);
  });

  it("tracks per-member vitals, Breathe/Recover, resting revival, and camp healing", () => {
    expect(vitalCapsForMember(table, "fae", 1)).toEqual({
      lifeMax: 5,
      energyMax: 5,
      magicMax: 4,
    });
    expect(vitalCapsForMember(table, "maddie", 1)).toEqual({
      lifeMax: 4,
      energyMax: 6,
      magicMax: 2,
    });
    expect(vitalCapsForMember(table, "sue", 1)).toEqual({
      lifeMax: 5,
      energyMax: 4,
      magicMax: 5,
    });
    expect(vitalCapsForMember(table, "jordan", 1)).toEqual({
      lifeMax: 6,
      energyMax: 6,
      magicMax: 3,
    });

    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["sue", "jordan", "maddie", "pond-pup"],
    });
    expect(battleRosterIds(world, base)).toEqual(["fae", "sue", "jordan", "maddie"]);
    expect("life" in base).toBe(false);
    expect(maxLife(world, base)).toBe(5);
    expect(maxMagic(world, base)).toBe(4);
    expect(recoverHealAmount(world, { xp: xpForLevel(5) })).toBe(4);

    // Per-member vitals round-trip in Save v11 and omit when restored
    const damaged = withPartyVitals(world, base, {
      fae: { life: 3, energy: 2, magic: 1 },
      sue: { life: 2, energy: 1, magic: 3 },
      "pond-pup": { life: 1, energy: 1, magic: 1 },
    });
    expect(damaged.party.find((m) => m.id === "pond-pup")?.life).toBeUndefined();
    const restored = parseSave(serializeSave(damaged), base);
    expect(stableHash(restored)).toBe(stableHash(damaged));
    expect(stableHash(restoreFullVitals(damaged))).toBe(stableHash(base));
    const badEnergy = JSON.stringify({ version: 11, state: { ...base, energy: -1 } });
    expect(parseSave(badEnergy, base)).toBeNull();

    // Breathe when MP < 2 restores +1 MP and +2 EN
    const lowMp = withMemberVitals(
      world,
      makeBattle({}, { actorIndex: 1, selected: 1, rest: { cast: 2 } }),
      "sue",
      { energy: 1, magic: 1 },
    );
    expect(battleCommands(world, lowMp)[1]).toMatchObject({
      label: "Breathe",
      detail: "+1 MP · +2 EN",
    });
    const breathed = press(lowMp).state;
    expect(breathed.battle?.partyVitals?.sue).toEqual({ life: 5, energy: 3, magic: 2 });

    // 0 Energy move still executes at 75% calm (no soft-lock)
    const tiredBase = makeBattle({ energy: 0 }, { calm: 0 }, []);
    const ringSpec = world.battle.commands.soothe.check;
    if (ringSpec.kind !== "ring") throw new Error("expected ring");
    const tiredCheck: State = {
      ...tiredBase,
      battle: {
        ...tiredBase.battle!,
        phase: "check",
        command: "soothe",
        check: { ...createCheck(ringSpec, "critter"), tick: ringSpec.targetTick - 1 },
      },
    };
    const tiredDone = step(world, tiredCheck, { ...none, confirm: true }).state;
    expect(tiredDone.battle?.calm).toBe(Math.round(21 * 0.75));

    // Overworld rest spot, camp Recover/Snack/Treat, and view models
    const bench = REST_SPOTS.find((s) => s.id === "plaza-sw-bench")!;
    const plazaSolo = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party: [] });
    const atBench = withVitals(
      world,
      { ...plazaSolo, player: { x: bench.x, y: bench.y }, facing: "down" },
      { life: 2, magic: 1 },
    );
    expect(findRestSpot(world, atBench)?.id).toBe("plaza-sw-bench");
    const healed = press(atBench);
    expect(healed.events.some((e) => e.type === "rest-heal")).toBe(true);
    expect("life" in healed.state).toBe(false);

    const hurt = withVitals(world, { ...base, snacks: 2 }, { life: 1, magic: 4 });
    const rec = castOverworldRecover(world, hurt, "fae", "fae");
    expect(rec?.healedLife).toBe(3);
    expect(rec?.spentMagic).toBe(2);
    expect(useOverworldSnack(world, hurt, "fae")?.healedLife).toBe(2);
    const withNectar = addTreat(hurt, "sunberry-nectar", 1);
    const treated = useOverworldTreat(world, withNectar, "sunberry-nectar", "fae");
    expect(treated?.healedLife).toBe(4);
    expect(respawnAtSafeSpot(world, hurt).life).toBeUndefined();

    const vitalsView = buildOverworldVitalsView({ world, state: hurt, overworldFree: true });
    expect(vitalsView.visible).toBe(true);
    expect(formatRecoverStatus(3, "Maddie")).toBe("Recovered Maddie: +3 leaves!");
    expect(formatSnackStatus(2, 2, 1)).toBe("Ate a snack: +2 leaves, +2 EN, +1 MP!");
    expect(formatTreatStatus("Berry Swirl Cone", 3, 3, 2)).toContain("Berry Swirl Cone");
    expect(storyTagErrors(["heal: full"], world.areas)).toEqual([]);
  });
});

describe("character progression skills", () => {
  it("loads all 20 skills, validates schema, casts spells, and credits XP", () => {
    expect(world.skills?.skills).toHaveLength(20);
    expect(learnedSkillsForActor(world, "fae", 2)).toEqual([]);
    expect(learnedSkillsForActor(world, "fae", 3).map((s) => s.id)).toEqual(["skill:lullaby-glow"]);
    expect(nextSkillForActor(world, "fae", 3)?.id).toBe("skill:brush-flurry");
    expect(newlyLearnedSkills(world, "fae", 1, 5)).toHaveLength(2);
    expect(skillsForActor(world, "jordan")).toHaveLength(5);
    expect(memberSkillsInfo(world, "sue", 3).next?.label).toBe("Bubble Dome");
    expect(commandTargetScope("skill:starlight-chorus", world)).toBe("all");

    const first = world.skills!.skills[0]!;
    expect(() =>
      parseSkills({ skills: [first, first] }, "s.json", world.party),
    ).toThrow(/duplicate/);

    // Cast Lullaby Glow (great applies sleepy: 2; miss refunds floor(2/2) = 1 MP)
    const lv3 = makeBattle({ xp: xpForLevel(3), magic: 4 }, { feelings: ["grumpy", null, null] });
    const skillsIdx = battleCommands(world, lv3).findIndex((c) => c.id === "skills");
    const tray = step(world, step(world, lv3, { ...none, choose: skillsIdx }).state, none).state;
    expect(
      canBattlePeek({
        state: tray,
        titleMode: null,
        qaMenuOpen: false,
        qaConsoleOpen: false,
        qaBlocked: false,
      }),
    ).toBe(false);
    const trayItems = battleView(world, tray)?.skillTray?.items ?? [];
    const lullabyIdx = trayItems.findIndex((i) => i.id === "skill:lullaby-glow");
    const hit = step(
      world,
      { ...tray, rng: findAttackSeed(tray, "great") },
      { ...none, choose: lullabyIdx },
    ).state;
    expect(hit.battle?.statuses?.sleepy).toBe(2);
    expect(currentMagic(world, hit)).toBe(2);
    const miss = step(
      world,
      { ...tray, rng: findAttackSeed(tray, "miss") },
      { ...none, choose: lullabyIdx },
    ).state;
    expect(currentMagic(world, miss)).toBe(3);

    // Support spell Clover Shield heals + bubbles + burstSoften
    const lv7 = makeBattle({ xp: xpForLevel(7), magic: 6 }, { energy: 2 });
    const lv7SkillIdx = battleCommands(world, lv7).findIndex((c) => c.id === "skills");
    const lv7Tray = step(
      world,
      step(world, lv7, { ...none, choose: lv7SkillIdx }).state,
      none,
    ).state;
    const lv7Items = battleView(world, lv7Tray)?.skillTray?.items ?? [];
    const shieldIdx = lv7Items.findIndex((i) => i.id === "skill:clover-shield");
    const shielded = step(world, lv7Tray, { ...none, choose: shieldIdx }).state;
    expect(shielded.battle?.statuses?.bubbled).toBe(2);
    expect(shielded.battle?.burstSoften).toBe(1);
    expect(soundCues(lv7Tray, shielded, world)).toContain("battle-recover");

    // Party XP credit & level-up notices
    const credited = creditBattlePartyXp(world, lv3, "skill:double-pounce", 30);
    expect(credited.find((m) => m.id === "maddie")?.xp).toBe(30);
    expect(
      collectLevelUpNotices(world, [
        {
          type: "level-up",
          member: "fae",
          from: 2,
          to: 3,
          deltas: { power: 2, magic: 0, life: 0, guard: 0 },
        },
      ]),
    ).toEqual(["Fae reached level 3! Power +2. Learned Lullaby Glow!"]);
  });
});

describe("Charm Pins, Cozy Battle Statuses, and Overworld Tool First-Strikes", () => {
  it("manages 14 Charm Pins, PP budget, statuses, First-Strikes, VFX, popups, and haptics", () => {
    expect(world.badges.badges).toHaveLength(14);
    expect(maxPinPoints(1)).toBe(4);
    expect(maxPinPoints(13)).toBe(10);

    const fresh = createState(world, content.fixtures["new-game"]!);
    expect(ownedBadgeIds(world, fresh)).toEqual(["steady-star"]);
    expect(remainingPinPoints(world, fresh)).toBe(4);
    const equipped = equipBadge(world, fresh, "steady-star");
    expect(equipped.equippedBadges).toEqual(["steady-star"]);
    expect(remainingPinPoints(world, equipped)).toBe(3);
    expect("equippedBadges" in unequipBadge(equipped, "steady-star")).toBe(false);

    const bought = purchaseBadge(world, { ...fresh, coins: 20 }, "swift-sneakers");
    expect(bought.coins).toBe(6);
    expect(bought.badges).toContain("swift-sneakers");

    // PP cap enforcement
    let capped: State = { ...fresh, stickers: ["fountain-frog", "lifeguard"] };
    capped = toggleBadge(world, toggleBadge(world, capped, "steady-star"), "lucky-clover");
    expect(canEquipBadge(world, capped, "bubble-charm")).toBe(false);
    expect(journalBadges(world, capped).usedPp).toBe(3);
    expect(grantBadge(world, fresh, "nonexistent")).toBe(fresh);

    // Swift Sneakers increases walk pace by +18%
    const plaza = createState(world, content.fixtures.plaza!);
    const fast = equipBadge(world, grantBadge(world, plaza, "swift-sneakers"), "swift-sneakers");
    const walkRight = { ...none, move: { x: 1, y: 0 } };
    expect(step(world, fast, walkRight).state.motion.distance).toBeCloseTo(
      step(world, plaza, walkRight).state.motion.distance * 1.18,
      4,
    );

    // Status lifecycle & widenCheckSpec across all 11 kinds
    expect(isBattleStatusId("sleepy")).toBe(true);
    expect(isBattleStatusId("poison")).toBe(false);
    let st = applyBattleStatus(applyBattleStatus(undefined, "tangled", 2), "sleepy", 1);
    expect(activeBattleStatuses(st).map((s) => s.id)).toEqual(["sleepy", "tangled"]);
    expect(decayBattleStatuses(st)).toEqual({ tangled: 1 });
    expect(removeBattleStatus({ tangled: 1 }, "tangled")).toBeUndefined();

    const sampleChecks: CheckSpec[] = [
      world.battle.commands.soothe.check,
      world.party.sue!.command!.check,
      world.battle.together.check,
      world.critters.pup!.burst.check,
      world.critters.gull!.burst.check,
      world.critters["art-teacher"]!.burst.check,
      world.critters["moon-owl"]!.burst.check,
      world.critters.lamb!.burst.check,
      { kind: "which-one", showTicks: 32, shuffles: 4, swapTicks: 20, pickTicks: 120 },
      { kind: "whack", pops: 5, stayTicks: 28, gapTicks: 8 },
      {
        kind: "spin-snag",
        spinsNeeded: 6,
        spinTicks: 140,
        snagTicks: 70,
        targetTick: 35,
        greatWindow: 6,
        goodWindow: 12,
      },
    ];
    for (const s of sampleChecks) {
      expect(() => checkSpec(widenCheckSpec(s, 0.4, 0.2), "t", s.kind)).not.toThrow();
    }

    // Badge effects in battle: Bubble Charm + Feelings Glasses + odds boost
    const geared = makeBattle({
      badges: ["bubble-charm", "feelings-glasses", "steady-star"],
      equippedBadges: ["bubble-charm", "feelings-glasses", "steady-star"],
    });
    const opened = startBattle(
      world,
      geared,
      world.critters["fountain-frog"]!,
      undefined,
      geared.player,
      "instant",
    );
    expect(statusTurns(opened.statuses, "bubbled")).toBe(2);
    expect(statusTurns(opened.statuses, "distracted")).toBe(1);
    expect(opened.lanternPeek).toBe(true);
    expect(attackGradeOdds(world, geared, opened, false).great).toBeGreaterThan(0.2);

    // Overworld First-Strikes (Lasso, Lantern, Flute) & HUD projection
    expect(FIRST_STRIKE_RANGE).toEqual({ lasso: 190, lantern: 175, flute: 230 });
    const park = createState(world, {
      ...content.fixtures.park!,
      party: ["maddie", "sue", "jordan"],
      variables: { has_lasso: true, has_lantern: true, has_flute: true },
    });
    const pupWild: Wild = {
      kind: "pup",
      den: 0,
      mood: "chaos",
      x: park.player.x + 120,
      y: park.player.y,
      home: { x: park.player.x + 120, y: park.player.y },
      target: { x: park.player.x + 120, y: park.player.y },
      pauseTicks: 500,
      cooldownTicks: 0,
      facing: "left",
      moving: false,
      notice: 0,
    };
    const struck = step(world, { ...park, wild: [pupWild] }, { ...none, lasso: true }).state;
    expect(struck.battle?.firstStrike).toBe("lasso");
    expect(statusTurns(struck.battle?.statuses, "tangled")).toBe(2);
    const farWild = { ...park, wild: [{ ...pupWild, x: 2600, y: 2600 }] };
    expect(findFirstStrikeTarget(world, farWild, "lasso")).toBeUndefined();

    const hud = buildBattleHudView({
      world,
      state: struck,
      battle: battleView(world, struck),
      partyCommands: {},
      paused: false,
      canPeek: false,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.firstStrike).toBe("lasso");
    expect(hud.statuses?.map((s) => s.id)).toEqual(["tangled"]);

    // Status & First-Strike popups, SVG icons, VFX, reducedMotion, and haptics
    const snap: BattlePopupSnapshot = {
      battleKey: "pup",
      calm: 0,
      energy: 5,
      poppedCount: 0,
      message: "",
      tick: 10,
      firstStrike: "lasso",
      statusIds: [],
    };
    expect(classifyBattlePopup(null, snap)).toEqual([
      { kind: "steady", text: "LASSO FIRST-STRIKE! ✦", side: "critter" },
    ]);
    expect(classifyBattlePopup(snap, { ...snap, tick: 11, statusIds: ["sleepy"] })).toEqual([
      { kind: "peek", text: "SLEEPY! ☾", side: "critter" },
    ]);
    for (const id of BATTLE_STATUS_ORDER) {
      expect(statusIconMarkup[id]).not.toContain("<text");
      const choreo = computeBattleChoreography(
        { ...struck.battle!, phase: "command", statuses: { [id]: 2 } },
        null,
        24,
        ["maddie", "sue", "jordan"],
        { maddie: "play", sue: "cast", jordan: "juggle" },
        false,
      );
      const expectedAnchor = BATTLE_STATUS_SPECS[id].target === "critter" ? "critter" : "fae";
      expect(choreo.vfx.every((p) => p.anchor === expectedAnchor)).toBe(true);
      const rmA: BattleVfxParticle[] = [];
      const rmB: BattleVfxParticle[] = [];
      emitBattleStatusVfx(rmA, { phase: "command", statuses: { [id]: 2 } }, 5, true);
      emitBattleStatusVfx(rmB, { phase: "command", statuses: { [id]: 2 } }, 97, true);
      expect(rmA).toEqual(rmB);
    }
    const fsVfx: BattleVfxParticle[] = [];
    emitFirstStrikeVfx(fsVfx, { phase: "intro", phaseTicks: 8, firstStrike: "lasso" }, 14, false);
    expect(fsVfx).toHaveLength(7);
    expect(pinEmblemMarkup()).not.toContain("<text");
    expect(countBattleStatuses(struck.battle)).toBe(1);
    expect(
      hapticForTick({ battle: null }, { battle: struck.battle }, ["battle-start"]),
    ).toBe("celebrate");

    expect(() =>
      parseBadges(
        {
          atlas: "a.json",
          badges: [
            {
              id: "x",
              name: "X",
              frame: "x",
              pp: 1,
              category: "timing",
              accent: "#fff",
              summary: "S",
              source: "S",
              unlock: { kind: "sticker", id: "nope" },
            },
          ],
        },
        "b.json",
        world.stickers,
        () => undefined,
      ),
    ).toThrow();
  });
});

describe("Boss Encore Shrine, 30 world formations, and Strategy Bestiary", () => {
  it("loads 16 Encore bosses, applies modifiers, keeps story flags, and saves", () => {
    const encore = world.encore!;
    expect(encore.modifiers.map((m) => m.id)).toEqual([...ENCORE_MODIFIER_IDS]);
    expect(encore.bosses).toHaveLength(BOSS_SET_PIECES.length);
    const dupEncore = { ...encore, bosses: [...encore.bosses, encore.bosses[0]] };
    expect(() => parseEncoreContent(dupEncore, "bad", world.critters)).toThrow();

    const freshSanctuary = createState(world, { area: "sanctuary", spawn: "entrance", seed: 1 });
    expect(isEncoreShrineUnlocked(world, freshSanctuary)).toBe(false);
    const gullCalmed: State = {
      ...freshSanctuary,
      critters: { ...freshSanctuary.critters, gull: "calm" },
    };
    expect(isEncoreShrineUnlocked(world, gullCalmed)).toBe(true);
    expect(
      isEncoreBossUnlocked(world, gullCalmed, { critterId: "gull", isFinale: false }),
    ).toBe(true);
    expect(
      isEncoreBossUnlocked(world, gullCalmed, { critterId: "hooded-kid", isFinale: true }),
    ).toBe(false);

    const festival = createState(world, content.fixtures.festival!);
    expect(buildEncoreShrineView(world, festival).unlockedBosses).toBe(16);

    // Modifiers: Brisk Breeze, Wind-Up Surge, Pure Heart
    const ring = world.battle.commands.soothe.check;
    const brisk = applyEncoreCheckSpec(ring, ["brisk-breeze"], false);
    if (ring.kind === "ring" && brisk.kind === "ring") {
      expect(brisk.greatWindow).toBeLessThan(ring.greatWindow);
    }
    expect(encoreWindUpSpec(world.critters.gull!.windUp, ["windup-surge"])?.start).toBe(1);
    const pureStart = startEncoreBattle(
      world,
      { ...festival, snacks: 5 },
      "gull",
      ["pure-heart"],
      "instant",
    );
    const pureTurn1 = press(pureStart).state;
    expect(battleCommands(world, pureTurn1).find((c) => c.id === "snack")?.disabled).toBe(true);
    expect(encoreFeelingBonus(world, pureTurn1.battle)).toBe(
      world.battle.feelingBonus + encore.pureHeartFeelingBonus,
    );

    // Faint & Run in Encore wake at Shrine without touching ink or safeSpot
    const fainted = press({
      ...pureStart,
      battle: { ...pureStart.battle!, phase: "rest", message: "Awake!", revealed: 6 },
    }).state;
    expect(fainted.battle).toBeNull();
    expect(fainted.transition).toBeNull();
    expect(fainted.ink).toBe(festival.ink);

    // Save round-trip for encore victory records
    const recorded: State = {
      ...festival,
      encore: recordEncoreVictory(
        undefined,
        { critterId: "arcade-keeper", trophyId: "pip-star-token" },
        ["pure-heart"],
      ),
    };
    const blankSave = createState(world, content.fixtures["new-game"]!);
    const restored = parseSave(serializeSave(recorded), blankSave);
    expect(stableHash(restored)).toBe(stableHash(recorded));
    expect(encoreSummary(world, restored!).starsEarned).toBe(1);
    expect(computeEncoreCoins(encore, ["pure-heart", "brisk-breeze"])).toBeGreaterThan(0);
  });

  it("tracks all 30 formations, all 11 check styles, and 36-entry Bestiary filters", () => {
    expect(allFormations()).toHaveLength(30);
    const base = createState(world, content.fixtures.festival!);
    expect(startFormationBattle(world, base, "hills-trio", "instant").foes).toHaveLength(3);

    const phase2Kinds = Object.values(BOSS_PHASE2_PROFILES).flatMap((p) =>
      p.signatureCheck ? [p.signatureCheck.kind] : [],
    );
    const represented = new Set<CheckSpec["kind"]>([
      world.battle.commands.soothe.check.kind,
      world.battle.together.check.kind,
      ...Object.values(world.party).flatMap((m) => (m.command ? [m.command.check.kind] : [])),
      ...Object.values(world.critters).flatMap((c) =>
        c.burst.big ? [c.burst.check.kind, c.burst.big.kind] : [c.burst.check.kind],
      ),
      ...DUAL_COMBOS.map((c) => c.check.kind),
      ...phase2Kinds,
    ]);
    expect(represented.size).toBe(11);
    for (const kind of represented) {
      expect(CHECK_STYLE_LABELS[kind].label.length).toBeGreaterThan(2);
      expect(checkStyleInfo(kind).kind).toBe(kind);
    }

    const fresh = createState(world, content.fixtures["new-game"]!);
    const freshBestiary = buildBestiarySummary(world, fresh);
    expect(freshBestiary.totalCount).toBe(36);
    expect(freshBestiary.bossesTotal).toBe(16);
    const allHidden = freshBestiary.entries.every(
      (e) => e.displayName === "???" && !e.regionHint.toLowerCase().includes("milo"),
    );
    expect(allHidden).toBe(true);

    const partial: State = {
      ...fresh,
      stickers: ["pond-pup", "lookout-gull"],
      calms: { pup: 3, gull: 1 },
    };
    const entries = buildBestiarySummary(world, partial).entries;
    expect(filterBestiaryEntries(entries, "calmed")).toHaveLength(2);
    expect(filterBestiaryEntries(entries, "bosses")).toHaveLength(16);
    expect(buildBestiaryEntry(world, partial, "pond-pup")?.oldFriend).toBe(true);
    expect(BESTIARY_FILTERS).toEqual(["all", "calmed", "uncalmed", "bosses"]);
    expect(stepBestiaryFilter("all", -1)).toBe("bosses");
  });
});

describe("New Party Skill Learned celebration toast", () => {
  it("formats progress/scopes, diffs skill unlocks safely, and flags Tier-3 Ultimates", () => {
    expect(SKILL_TOAST_DURATION_MS).toBe(4200);
    expect(formatSkillToastProgress(3, 20)).toBe("3/20");
    expect(formatSkillToastProgress(20, 20)).toBe("★ 20/20!");
    expect(formatSkillToastProgress(21, 20)).toBe("★ 21/20!");
    expect(formatSkillToastProgress(0, 0)).toBe("0/0");

    expect(formatSkillToastScope("party")).toBe("Party");
    expect(formatSkillToastScope("all")).toBe("All Foes");
    expect(formatSkillToastScope("splash")).toBe("Splash");
    expect(formatSkillToastScope("ricochet")).toBe("Ricochet");
    expect(formatSkillToastScope("single")).toBe("1 Foe");

    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["maddie", "sue", "jordan"],
    });
    const bookAt = (faeLevel: number, partyLevels: Partial<Record<string, number>> = {}) =>
      evaluatePartySkillBook(world, {
        ...base,
        xp: xpForLevel(faeLevel),
        party: base.party.map((m) => ({
          ...m,
          xp: xpForLevel(partyLevels[m.id] ?? 1),
        })),
      });

    const lv2 = bookAt(2);
    const lv3 = bookAt(3);
    expect(newlyLearnedSkillToasts(null, lv3)).toEqual([]);
    expect(newlyLearnedSkillToasts(lv3, lv3)).toEqual([]);
    expect(newlyLearnedSkillToasts(lv2, lv3)).toEqual([
      expect.objectContaining({
        id: "skill:lullaby-glow",
        actorId: "fae",
        actorName: "Fae",
        label: "Lullaby Glow",
        unlockLevel: 3,
        magicCost: 2,
        scope: "single",
        isTier3: false,
      }),
    ]);

    // Fae Lv 8 -> Lv 9 unlocks Starlight Chorus (Tier-2) and Prism Lullaby (Tier-3 Ultimate)
    const lv8 = bookAt(8);
    const lv9 = bookAt(9);
    const faeLv9 = newlyLearnedSkillToasts(lv8, lv9);
    expect(faeLv9.map((e) => [e.id, e.isTier3])).toEqual([
      ["skill:starlight-chorus", false],
      ["skill:prism-lullaby", true],
    ]);

    // Every actor's 5th skill matches isTier3SignatureSkill 1-to-1
    const allZero = bookAt(1);
    const allTwelve = bookAt(12, { maddie: 12, sue: 12, jordan: 12 });
    const allUnlocked = newlyLearnedSkillToasts(allZero, allTwelve);
    expect(allUnlocked).toHaveLength(20);
    expect(allUnlocked.filter((e) => e.isTier3).map((e) => e.id)).toEqual([
      "skill:prism-lullaby",
      "skill:sunbeam-nap",
      "skill:bubble-reef-chorus",
      "skill:trailblazer-campfire",
    ]);
    for (const actor of allTwelve.actors) {
      actor.skills.forEach((skill, idx) => {
        const toast = allUnlocked.find((e) => e.id === skill.id);
        expect(toast?.isTier3).toBe(isTier3SignatureSkill(idx, actor.skills.length));
      });
    }

    // Sue Lv 10 -> Lv 11 unlocks Bubble Reef Chorus Tier-3 Ultimate cleanly
    const sueLv10 = bookAt(1, { sue: 10 });
    const sueLv11 = bookAt(1, { sue: 11 });
    expect(newlyLearnedSkillToasts(sueLv10, sueLv11)).toEqual([
      expect.objectContaining({
        id: "skill:bubble-reef-chorus",
        actorId: "sue",
        unlockLevel: 11,
        isTier3: true,
      }),
    ]);

    expect(typeof createSkillToast).toBe("function");
  });

  it("routes skill-toast into ui-overlays, satisfies CSS/ARIA a11y, and holds <=385 gate", () => {
    const countLines = (path: string): number =>
      readFileSync(path, "utf8").trimEnd().split("\n").length;
    const walkSrcTs = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory() ? walkSrcTs(full) : full.endsWith(".ts") ? [full] : [];
      });
    const routeChunk = (path: string): string | null =>
      [...chunkGroups]
        .filter((group) => group.test.test(path))
        .sort((a, b) => b.priority - a.priority)[0]?.name ?? null;

    expect(routeChunk("/repo/src/ui/skill-toast.ts")).toBe("ui-overlays");

    const ts = readFileSync("src/ui/skill-toast.ts", "utf8");
    expect(ts).not.toMatch(/journal-/);
    expect(countLines("src/ui/skill-toast.ts")).toBeLessThan(160);
    expect(ts).toContain('role", "status"');
    expect(ts).toContain('aria-live", "polite"');
    expect(ts).toContain('aria-atomic", "true"');
    expect(ts).toContain('tabindex", "0"');
    expect(ts).toContain("event.repeat");
    expect(ts).toContain("event.ctrlKey");
    expect(ts).toContain("event.metaKey");
    expect(ts).toContain("event.altKey");
    expect(ts).toContain('d.battle === "open"');
    expect(countLines("src/shell/overworld-feedback.ts")).toBeLessThanOrEqual(365);

    const css = readFileSync("src/ui/skill-toast.css", "utf8");
    expect(countLines("src/ui/skill-toast.css")).toBeLessThan(130);
    expect(css).toContain(":focus-visible");
    expect(css).toContain("#6b9e56");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    expect(css).toContain("-webkit-touch-callout: none");
    const keyframeBlocks = css.match(/@keyframes\s+[^{]+\{[\s\S]*?\n\}/g) ?? [];
    expect(keyframeBlocks.length).toBeGreaterThanOrEqual(2);
    for (const block of keyframeBlocks) {
      expect(block).not.toMatch(/scale\s*\(/i);
      expect(block).toMatch(/translate(?:Y|\()/i);
      expect(block).toMatch(/opacity\s*:/i);
    }
    for (const overlay of [
      'data-photo="on"',
      'data-title="open"',
      'data-defeat="open"',
      'data-cutscene="open"',
      'data-credits="open"',
      'data-shrine="open"',
      'data-decor="open"',
      'data-workbench="open"',
      'data-flute-wheel="open"',
      'data-travel-vignette="open"',
      'data-journal="open"',
      'data-vista="open"',
      'data-discovery="open"',
      'data-battle="open"',
    ]) {
      expect(css).toContain(overlay);
    }

    for (const file of walkSrcTs("src")) {
      if (file.endsWith("types.ts")) continue;
      const lines = countLines(file);
      expect(lines, `${file} exceeds 385-line gate (${lines})`).toBeLessThanOrEqual(385);
    }
  });

  it("re-exports Charm Pin catalog helpers identically from zero-cycle badges-catalog.ts", () => {
    expect(badges.maxPinPoints).toBe(badgesCatalog.maxPinPoints);
    expect(badges.badgeById).toBe(badgesCatalog.badgeById);
    expect(badges.ownedBadgeIds).toBe(badgesCatalog.ownedBadgeIds);
    expect(badges.equippedBadgeIds).toBe(badgesCatalog.equippedBadgeIds);
    expect(badges.usedPinPoints).toBe(badgesCatalog.usedPinPoints);

    const badgesSrc = readFileSync("src/core/badges.ts", "utf8");
    const catalogSrc = readFileSync("src/core/badges-catalog.ts", "utf8");
    expect(badgesSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(catalogSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(catalogSrc).not.toMatch(/from\s+["']\.\/badges["']/);
  });

  it("re-exports skills-types identically from zero-cycle skills-types.ts with headroom", () => {
    expect(skillsCore.SKILL_VFX_STYLES).toBe(skillsTypesCore.SKILL_VFX_STYLES);
    expect(skillsCore.isSkillVfxStyle).toBe(skillsTypesCore.isSkillVfxStyle);

    const skillsSrc = readFileSync("src/core/skills.ts", "utf8");
    const skillsTypesSrc = readFileSync("src/core/skills-types.ts", "utf8");
    expect(skillsSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(skillsTypesSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(skillsTypesSrc).not.toMatch(/from\s+["']\.\/skills["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/skills-types.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports vitals-format helpers identically from zero-cycle vitals-format.ts", () => {
    expect(vitalsFlow.campEffectForAction).toBe(vitalsFormat.campEffectForAction);
    expect(vitalsFlow.buildOverworldVitalsView).toBe(vitalsFormat.buildOverworldVitalsView);
    expect(vitalsFlow.buildJournalVitalsView).toBe(vitalsFormat.buildJournalVitalsView);
    expect(vitalsFlow.formatRecoverStatus).toBe(vitalsFormat.formatRecoverStatus);
    expect(vitalsFlow.formatSnackStatus).toBe(vitalsFormat.formatSnackStatus);
    expect(vitalsFlow.formatTreatStatus).toBe(vitalsFormat.formatTreatStatus);

    const flowSrc = readFileSync("src/shell/vitals-flow.ts", "utf8");
    const formatSrc = readFileSync("src/shell/vitals-format.ts", "utf8");
    expect(flowSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(formatSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(formatSrc).not.toMatch(/from\s+["']\.\/vitals-flow["']/);
    expect(formatSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
  });

  it("re-exports vitals-math helpers identically from zero-cycle vitals-math.ts", () => {
    expect(vitalsMod.restoreFullVitals).toBe(vitalsMathMod.restoreFullVitals);
    expect(vitalsMod.restoreMemberFullVitals).toBe(vitalsMathMod.restoreMemberFullVitals);
    expect(vitalsMod.recoverHealAmount).toBe(vitalsMathMod.recoverHealAmount);
    expect(vitalsMod.recoverHealAmountForMember).toBe(vitalsMathMod.recoverHealAmountForMember);
    expect(vitalsMod.recoverMagicCost).toBe(vitalsMathMod.recoverMagicCost);
    expect(vitalsMod.recoverAllMagicCost).toBe(vitalsMathMod.recoverAllMagicCost);
    expect(vitalsMod.recoverAllHealAmount).toBe(vitalsMathMod.recoverAllHealAmount);
    expect(vitalsMod.shareAllAmount).toBe(vitalsMathMod.shareAllAmount);

    const vitalsSrc = readFileSync("src/core/vitals.ts", "utf8");
    const vitalsMathSrc = readFileSync("src/core/vitals-math.ts", "utf8");
    expect(vitalsSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(vitalsMathSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(vitalsMathSrc).not.toMatch(/from\s+["']\.\/vitals["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/vitals-math.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("exposes W3C ARIA 1.2 role=meter and live aria-valuetext on Overworld Vitals rows", () => {
    const overworldVitalsSrc = readFileSync("src/ui/overworld-vitals.ts", "utf8");
    const lines = overworldVitalsSrc.trimEnd().split("\n").length;
    expect(lines).toBeLessThanOrEqual(240);
    expect(lines).toBeLessThanOrEqual(280);
    expect(overworldVitalsSrc).toContain('row.setAttribute("role", "meter");');
    expect(overworldVitalsSrc).toContain('row.setAttribute("aria-valuemin", "0");');
    expect(overworldVitalsSrc).toContain('setAttribute(row, "aria-valuemax", String(max));');
    expect(overworldVitalsSrc).toContain('setAttribute(row, "aria-valuenow", String(current));');
    expect(overworldVitalsSrc).toContain(
      'setAttribute(row, "aria-valuetext", `${current}/${max}`);',
    );
    expect(overworldVitalsSrc).toContain(
      'setAttribute(row, "aria-label", `${label} ${current} of ${max}`);',
    );
    expect(overworldVitalsSrc).toContain(
      'syncVitalsMeter(lifeRow, "Life", life.current, life.max);',
    );
    expect(overworldVitalsSrc).toContain(
      'syncVitalsMeter(energyRow, "Energy", energy.current, energy.max);',
    );
    expect(overworldVitalsSrc).toContain(
      'syncVitalsMeter(magicRow, "Magic", magic.current, magic.max);',
    );
    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/overworld-vitals.ts"));
    expect(matched?.name).toBe("ui-overlays");
  });
});
