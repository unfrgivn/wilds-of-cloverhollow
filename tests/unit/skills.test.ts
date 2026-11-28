import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  actorBaseCommandId,
  actorLevelInState,
  actorRestKeys,
  answers,
  battleCommands,
  battleMemberVitals,
  battleView,
  blankInput,
  commandTargetScope,
  createState,
  creditBattlePartyXp,
  currentMagic,
  isSkillCommand,
  isSkillVfxStyle,
  learnedSkillsForActor,
  levelUpLine,
  memberSkillsInfo,
  newlyLearnedSkills,
  nextSkillForActor,
  SKILL_VFX_STYLES,
  skillById,
  skillsForActor,
  soundCues,
  startFormationBattle,
  step,
  type Battle,
  type CheckState,
  type Event,
  type State,
} from "../../src/core";
import { loadContent, parseSkills } from "../../src/content/load";
import {
  classifySnackTheater,
  computeBattleChoreography,
} from "../../src/render/battle-choreography";
import { SKILL_VFX_PALETTES } from "../../src/render/battle-skill-vfx";
import { collectLevelUpNotices } from "../../src/shell/feedback";
import { canBattlePeek } from "../../src/shell/overlay-gates";
import {
  buildBattleHudView,
  buildCommandMenuView,
  buildDialogueView,
  buildHudHintsView,
  buildJournalView,
} from "../../src/shell/view-models";
import { battleCommandPreview, classifyBattlePopup, skillTrayPreview } from "../../src/ui/battle";
import { evaluateBattlePortraits } from "../../src/ui/battle-portraits";
import { skillsCommandIconMarkup, type BattleSkillItem } from "../../src/ui/battle-skills";

const content = loadContent();
const world = content.world;
const blank = blankInput();

function xpForLevel(level: number): number {
  return world.levels.thresholds[level - 1] ?? 0;
}

function makeBattleState(options?: {
  party?: string[];
  faeLevel?: number;
  memberLevels?: Record<string, number>;
  critterId?: string;
  actorIndex?: number;
  magic?: number;
  energy?: number;
  feelings?: Battle["feelings"];
  windUp?: Battle["windUp"];
  rest?: Battle["rest"];
  sparkle?: number;
  foes?: string[];
}): State {
  const fixture = content.fixtures.plaza;
  if (fixture === undefined) throw new Error("plaza fixture missing");
  const base = createState(world, {
    ...fixture,
    party: options?.party ?? ["maddie", "sue", "jordan"],
  });
  const faeXp = xpForLevel(options?.faeLevel ?? 11);
  const party = base.party.map((member) => ({
    ...member,
    xp: xpForLevel(options?.memberLevels?.[member.id] ?? 11),
    ...(options?.magic === undefined ? {} : { magic: options.magic }),
  }));
  const leveled: State = {
    ...base,
    xp: faeXp,
    party,
    ...(options?.magic === undefined ? {} : { magic: options.magic }),
  };
  if (options?.foes !== undefined) {
    const formation = startFormationBattle(world, leveled, options.foes, "instant");
    const syncedFoes = formation.foes?.map((foe, idx) =>
      idx === 0
        ? {
            ...foe,
            feelings: options.feelings ?? foe.feelings,
            windUp: options.windUp ?? foe.windUp,
          }
        : foe);
    return {
      ...leveled,
      battle: {
        ...formation,
        phase: "command",
        message: "Ready!",
        revealed: 6,
        actorIndex: options.actorIndex ?? 0,
        energy: options.energy ?? formation.energy,
        feelings: options.feelings ?? [],
        windUp: options.windUp ?? null,
        rest: options.rest ?? {},
        ...(options.sparkle === undefined ? {} : { sparkle: options.sparkle }),
        ...(syncedFoes === undefined ? {} : { foes: syncedFoes }),
      },
    };
  }
  const critterId = options?.critterId ?? "fountain-frog";
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`missing critter ${critterId}`);
  const battle: Battle = {
    critterId,
    den: null,
    entry: { ...leveled.player },
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    selected: 0,
    command: null,
    energy: options?.energy ?? 5,
    calm: 0,
    rest: options?.rest ?? {},
    check: null,
    lastGrade: null,
    feelings: options?.feelings ?? [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    actorIndex: options?.actorIndex ?? 0,
    windUp: options?.windUp ?? null,
    rewardSticker: null,
    phaseTicks: 0,
    ...(options?.sparkle === undefined ? {} : { sparkle: options.sparkle }),
  };
  return { ...leveled, battle };
}

function tick(state: State, patch?: Partial<typeof blank>): State {
  return step(world, state, { ...blank, ...patch }).state;
}

function openSkillsTray(state: State): State {
  const cmds = battleCommands(world, state);
  const idx = cmds.findIndex((cmd) => cmd.id === "skills");
  expect(idx).toBeGreaterThanOrEqual(0);
  let next = tick(state, { choose: idx });
  next = tick(next);
  return next;
}

function pickSkillInTray(state: State, skillId: string): State {
  const view = battleView(world, state);
  const idx = view?.skillTray?.items.findIndex((item) => item.id === skillId) ?? -1;
  expect(idx).toBeGreaterThanOrEqual(0);
  let next = tick(state, { choose: idx });
  next = tick(next);
  return next;
}

function finishCheck(state: State, grade: "great" | "good" | "miss"): State {
  let current = state;
  const check = (): CheckState | null => current.battle?.check ?? null;
  const first = check();
  if (first === null) return current;
  if (first.kind === "ring") {
    const target = grade === "great"
      ? first.spec.targetTick
      : grade === "good"
        ? first.spec.targetTick + first.spec.greatWindow + 2
        : first.spec.ticks + 1;
    while (current.battle?.phase === "check") {
      const c = check();
      if (c === null) break;
      const shouldPress = grade !== "miss" && c.tick + 1 === target;
      current = tick(current, { confirm: shouldPress });
    }
    return current;
  }
  if (first.kind === "charge") {
    if (grade === "miss") {
      while (current.battle?.phase === "check") current = tick(current);
      return current;
    }
    const holdTicks = grade === "great"
      ? first.spec.targetTick
      : first.spec.targetTick + first.spec.greatWindow + 2;
    for (let i = 0; i < holdTicks; i += 1) {
      current = tick(current, { confirm: true });
    }
    current = tick(current, { confirm: false });
    return current;
  }
  if (first.kind === "chain") {
    const hitCount = grade === "great"
      ? first.spec.arrivals.length
      : grade === "good"
        ? Math.max(1, first.spec.arrivals.length - 1)
        : 0;
    const hitSet = new Set(first.spec.arrivals.slice(0, hitCount));
    while (current.battle?.phase === "check") {
      const c = check();
      if (c === null) break;
      const shouldPress = hitSet.has(c.tick + 1);
      current = tick(current, { confirm: shouldPress });
    }
    return current;
  }
  if (first.kind === "spin-snag") {
    if (grade === "miss") {
      while (current.battle?.phase === "check") current = tick(current);
      return current;
    }
    const dirs = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ];
    let dirIdx = 0;
    const snagGoal = grade === "great"
      ? first.spec.targetTick
      : first.spec.targetTick + first.spec.greatWindow + 2;
    while (current.battle?.phase === "check") {
      const c = check();
      if (c === null || c.kind !== "spin-snag") break;
      if (c.turns < c.spec.spinsNeeded) {
        current = tick(current, { move: dirs[dirIdx % 4] });
        dirIdx += 1;
      } else {
        const shouldPress = c.snagTick + 1 === snagGoal;
        current = tick(current, { confirm: shouldPress });
      }
    }
    return current;
  }
  return current;
}

describe("Character progression skills (Milestone 1)", () => {
  it("loads all 16 bespoke skills across Fae, Maddie, Sue, and Jordan", () => {
    const skills = world.skills?.skills ?? [];
    expect(skills).toHaveLength(16);
    const expectedKinds: Record<string, { attacks: number; spells: number }> = {
      fae: { attacks: 1, spells: 3 },
      maddie: { attacks: 2, spells: 2 },
      sue: { attacks: 2, spells: 2 },
      jordan: { attacks: 2, spells: 2 },
    };
    const expectedLevels: Record<string, number[]> = {
      fae: [3, 5, 7, 9],
      maddie: [4, 6, 8, 10],
      sue: [4, 6, 8, 10],
      jordan: [5, 7, 9, 11],
    };
    const unlockedIds = new Set<string>();
    for (const actorId of ["fae", "maddie", "sue", "jordan"]) {
      const actorSkills = skillsForActor(world, actorId);
      expect(actorSkills.map((s) => s.unlockLevel)).toEqual(expectedLevels[actorId]);
      const counts = expectedKinds[actorId];
      expect(actorSkills.filter((s) => s.kind === "attack")).toHaveLength(counts?.attacks ?? 0);
      expect(actorSkills.filter((s) => s.kind === "spell")).toHaveLength(counts?.spells ?? 0);
      for (const skill of newlyLearnedSkills(world, actorId, 1, 11)) unlockedIds.add(skill.id);
    }
    expect(unlockedIds.size).toBe(16);
    expect(Math.min(...skills.map((s) => s.unlockLevel))).toBe(3);
    expect(Math.max(...skills.map((s) => s.unlockLevel))).toBe(11);
    for (const skill of skills) {
      expect(skill.label.length).toBeLessThanOrEqual(18);
      expect(skill.summary.length).toBeLessThanOrEqual(74);
      expect(isSkillCommand(skill.id)).toBe(true);
      expect(isSkillVfxStyle(skill.vfxStyle)).toBe(true);
      expect(skillById(world, skill.id)).toEqual(skill);
      if (skill.role === "offense" && skill.kind === "spell") {
        expect(skill.lines.miss.toLowerCase()).toContain("fizzle");
        expect(skill.lines.miss).toContain("MP");
      }
    }
  });

  it("validates skills strictly in parseSkills", () => {
    const valid = world.skills;
    if (valid === undefined) throw new Error("missing skills");
    const first = valid.skills[0];
    if (first === undefined) throw new Error("missing first skill");

    expect(() => parseSkills({ skills: [first, first] }, "skills.json", world.party))
      .toThrow(/duplicate/);
    expect(() => parseSkills(
      { skills: [{ ...first, id: "bad-id" }] }, "skills.json", world.party,
    )).toThrow(/\.id/);
    expect(() => parseSkills(
      { skills: [{ ...first, actorId: "pond-pup" }] }, "skills.json", world.party,
    )).toThrow(/actorId/);
    expect(() => parseSkills(
      { skills: [{ ...first, unlockLevel: 1 }] }, "skills.json", world.party,
    )).toThrow(/unlockLevel/);
    expect(() => parseSkills(
      {
        skills: [{
          ...first,
          check: { kind: "catch", travelTicks: 30, arrivals: [40], toys: ["ball"] },
        }],
      },
      "skills.json",
      world.party,
    )).toThrow(/check\.kind/);
    expect(() => parseSkills(
      { skills: [{ ...first, status: { id: "angry", turns: 2, on: "hit" } }] },
      "skills.json",
      world.party,
    )).toThrow(/status\.id/);
    expect(() => parseSkills(
      { skills: [{ ...first, targetScope: "party" }] }, "skills.json", world.party,
    )).toThrow(/targetScope/);
    expect(() => parseSkills(
      { skills: [{ ...first, answersCommand: "run" }] }, "skills.json", world.party,
    )).toThrow(/answersCommand/);
    expect(() => parseSkills(
      {
        skills: [{
          ...valid.skills[2],
          check: first.role === "offense" ? first.check : null,
        }],
      },
      "skills.json",
      world.party,
    )).toThrow(/\.check/);
  });

  it("derives learned, next, newly learned, rest keys, and journal info purely from level", () => {
    for (const actorId of ["fae", "maddie", "sue", "jordan"]) {
      expect(learnedSkillsForActor(world, actorId, 1)).toEqual([]);
      expect(learnedSkillsForActor(world, actorId, 2)).toEqual([]);
    }
    // Lv 3 unlocks Fae's Lullaby Glow while Maddie stays at 0 until Lv 4 (staggered!).
    expect(learnedSkillsForActor(world, "fae", 3).map((s) => s.id)).toEqual(["skill:lullaby-glow"]);
    expect(learnedSkillsForActor(world, "maddie", 3)).toEqual([]);
    expect(nextSkillForActor(world, "maddie", 3)?.id).toBe("skill:double-pounce");
    expect(learnedSkillsForActor(world, "maddie", 4).map((s) => s.id)).toEqual([
      "skill:double-pounce",
    ]);
    expect(nextSkillForActor(world, "fae", 3)?.id).toBe("skill:brush-flurry");
    expect(nextSkillForActor(world, "fae", 9)).toBeNull();
    expect(nextSkillForActor(world, "maddie", 10)).toBeNull();
    expect(nextSkillForActor(world, "sue", 10)).toBeNull();
    expect(nextSkillForActor(world, "jordan", 11)).toBeNull();
    expect(newlyLearnedSkills(world, "fae", 1, 5).map((s) => s.id)).toEqual([
      "skill:lullaby-glow",
      "skill:brush-flurry",
    ]);
    expect(newlyLearnedSkills(world, "fae", 5, 5)).toEqual([]);
    expect(newlyLearnedSkills(world, "maddie", 2, 3)).toEqual([]);
    expect(newlyLearnedSkills(world, "maddie", 3, 4).map((s) => s.id)).toEqual([
      "skill:double-pounce",
    ]);

    const state = makeBattleState({ faeLevel: 5, memberLevels: { maddie: 4, sue: 3, jordan: 11 } });
    expect(actorLevelInState(world, state, "fae")).toBe(5);
    expect(actorLevelInState(world, state, "maddie")).toBe(4);
    expect(actorLevelInState(world, state, "sue")).toBe(3);
    expect(actorLevelInState(world, state, "jordan")).toBe(11);
    expect(actorBaseCommandId(world, "fae")).toBe("soothe");
    expect(actorBaseCommandId(world, "maddie")).toBe("play");
    expect(actorBaseCommandId(world, "sue")).toBe("cast");
    expect(actorBaseCommandId(world, "jordan")).toBe("juggle");
    expect(actorRestKeys(world, "maddie")).toEqual([
      "play",
      "skill:double-pounce",
      "skill:cozy-purr",
      "skill:yarn-whirl",
      "skill:moonbeam-nap",
    ]);

    // Sue joining at Lv 3 and Jordan joining at Lv 4 start with 0 learned skills.
    const sueJoin = memberSkillsInfo(world, "sue", 3);
    expect(sueJoin.learned).toEqual([]);
    expect(sueJoin.next).toEqual({ label: "Bubble Dome", kind: "spell", unlockLevel: 4 });
    const jordanJoin = memberSkillsInfo(world, "jordan", 4);
    expect(jordanJoin.learned).toEqual([]);
    expect(jordanJoin.next).toEqual({ label: "Acorn Lob", kind: "attack", unlockLevel: 5 });

    const sueLv6 = memberSkillsInfo(world, "sue", 6);
    expect(sueLv6.learned.map((item) => item.id)).toEqual([
      "skill:bubble-dome",
      "skill:skip-stone",
    ]);
    expect(sueLv6.next).toEqual({ label: "Tide Wave", kind: "spell", unlockLevel: 8 });
  });

  it("hides Skills at Lv 1-2 and opens/navigates/cancels the skill tray at Lv 3+", () => {
    const lv1 = makeBattleState({ faeLevel: 1 });
    expect(battleCommands(world, lv1).some((cmd) => cmd.id === "skills")).toBe(false);
    const lv2 = makeBattleState({ faeLevel: 2 });
    expect(battleCommands(world, lv2).some((cmd) => cmd.id === "skills")).toBe(false);

    // Maddie at Lv 3, Sue joining at Lv 3, and Jordan joining at Lv 4 also omit Skills.
    const maddieLv3 = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      faeLevel: 3,
      memberLevels: { maddie: 3, sue: 3, jordan: 4 },
      actorIndex: 3,
    });
    expect(battleView(world, maddieLv3)?.activeActor.id).toBe("maddie");
    expect(battleCommands(world, maddieLv3).some((cmd) => cmd.id === "skills")).toBe(false);
    const sueLv3 = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      faeLevel: 3,
      memberLevels: { maddie: 3, sue: 3, jordan: 4 },
      actorIndex: 1,
    });
    expect(battleView(world, sueLv3)?.activeActor.id).toBe("sue");
    expect(battleCommands(world, sueLv3).some((cmd) => cmd.id === "skills")).toBe(false);
    const jordanLv4 = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      faeLevel: 4,
      memberLevels: { maddie: 4, sue: 4, jordan: 4 },
      actorIndex: 2,
    });
    expect(battleView(world, jordanLv4)?.activeActor.id).toBe("jordan");
    expect(battleCommands(world, jordanLv4).some((cmd) => cmd.id === "skills")).toBe(false);

    const lv3 = makeBattleState({
      faeLevel: 3,
      feelings: ["grumpy", null, null],
      magic: 4,
    });
    const cmds = battleCommands(world, lv3);
    const skillCmd = cmds.find((cmd) => cmd.id === "skills");
    expect(skillCmd).toMatchObject({
      id: "skills",
      label: "Skills",
      detail: "1 move",
      disabled: false,
      feeling: "grumpy",
    });

    // When out of MP, the only offensive skill is disabled so no feeling badge on Skills.
    const noMp = makeBattleState({
      faeLevel: 3,
      feelings: ["grumpy", null, null],
      magic: 0,
    });
    expect(battleCommands(world, noMp).find((cmd) => cmd.id === "skills")?.feeling).toBeNull();

    // Opening tray with low MP lands on Back (first enabled), but Up/Down visits disabled skill.
    let tray = openSkillsTray(noMp);
    let view = battleView(world, tray);
    expect(view?.skillTray?.items).toHaveLength(2);
    expect(view?.skillTray?.items[0]).toMatchObject({
      id: "skill:lullaby-glow",
      disabled: true,
      disabledReason: "Needs 2 MP",
    });
    expect(view?.skillTray?.selected).toBe(1);

    // Move up to disabled item and confirm -> stays in tray!
    tray = tick(tray, { move: { x: 0, y: -1 } });
    tray = tick(tray);
    expect(battleView(world, tray)?.skillTray?.selected).toBe(0);
    tray = tick(tray, { confirm: true });
    tray = tick(tray);
    expect(tray.battle?.skillMenu).toBe(true);
    expect(tray.battle?.phase).toBe("command");

    // Cancel closes tray cleanly without spending a turn.
    tray = tick(tray, { cancel: true });
    expect(tray.battle?.skillMenu).toBeUndefined();
    expect(tray.battle?.phase).toBe("command");
    expect(tray.battle?.turn).toBe(1);
  });

  it("casts Lullaby Glow, applies Sleepy & feeling match, and refunds half MP on miss", () => {
    const start = makeBattleState({
      faeLevel: 3,
      feelings: ["grumpy", null, null],
      magic: 4,
    });
    expect(answers(world, "grumpy", "skill:lullaby-glow")).toBe(true);
    expect(answers(world, "zoomy", "skill:lullaby-glow")).toBe(false);

    let state = openSkillsTray(start);
    state = pickSkillInTray(state, "skill:lullaby-glow");
    expect(currentMagic(world, state)).toBe(2);
    expect(state.battle?.phase).toBe("check");
    const checkView = battleView(world, state);
    expect(checkView?.activeSkill).toEqual({
      id: "skill:lullaby-glow",
      actorId: "fae",
      kind: "spell",
      role: "offense",
      vfxStyle: "lullaby",
    });
    expect(checkView?.hint).toContain("lullaby");

    const beforeHit = state;
    const hit = finishCheck(state, "great");
    expect(hit.battle?.phase).toBe("result");
    expect(hit.battle?.lastGrade).toBe("great");
    expect(hit.battle?.answered).toBe(true);
    expect(hit.battle?.statuses?.sleepy).toBe(2);
    expect(hit.battle?.calm).toBeGreaterThan(0);
    // Sound cue on offensive skill result is battle-hit.
    let prevForSound = beforeHit;
    let cur = beforeHit;
    while (cur.battle?.phase === "check") {
      prevForSound = cur;
      const c = cur.battle.check;
      const press = c !== null && c.kind === "ring" && c.tick + 1 === c.spec.targetTick;
      cur = tick(cur, { confirm: press });
    }
    expect(soundCues(prevForSound, cur, world)).toContain("battle-hit");

    // Miss refunds floor(2 / 2) = 1 MP, deals 0 calm, no status.
    const missed = finishCheck(state, "miss");
    expect(missed.battle?.phase).toBe("result");
    expect(missed.battle?.lastGrade).toBe("miss");
    expect(missed.battle?.calm).toBe(0);
    expect(missed.battle?.statuses?.sleepy).toBeUndefined();
    expect(currentMagic(world, missed)).toBe(3);
  });

  it("casts support spells immediately with effects and emits battle-recover sound", () => {
    // Clover Shield (Fae Lv 7): heal, bubbled (2t), burstSoften (+1)
    const faeStart = makeBattleState({ faeLevel: 7, energy: 2, magic: 6 });
    let state = openSkillsTray(faeStart);
    const beforeCast = state;
    const castIdx = battleView(world, state)?.skillTray?.items
      .findIndex((item) => item.id === "skill:clover-shield") ?? -1;
    state = tick(state, { choose: castIdx });
    expect(state.battle?.phase).toBe("result");
    expect(state.battle?.check).toBeNull();
    expect(state.battle?.lastGrade).toBeNull();
    expect(currentMagic(world, state)).toBe(3);
    expect(state.battle?.energy).toBeGreaterThan(2);
    expect(state.battle?.statuses?.bubbled).toBe(2);
    expect(state.battle?.burstSoften).toBe(1);
    expect(soundCues(beforeCast, state, world)).toContain("battle-recover");

    // Cozy Purr (Maddie Lv 6): heal, giddy (2t), clears Maddie's own rest keys
    const maddieStart = makeBattleState({
      party: ["maddie", "sue"],
      actorIndex: 2, // roster: fae(0), sue(1), maddie(2)
      energy: 2,
      magic: 4,
      rest: { play: 2, "skill:double-pounce": 1, cast: 2 },
    });
    let mState = openSkillsTray(maddieStart);
    mState = pickSkillInTray(mState, "skill:cozy-purr");
    expect(mState.battle?.phase).toBe("result");
    expect(mState.battle?.statuses?.giddy).toBe(2);
    expect(mState.battle?.rest).toEqual({ cast: 1 });
    expect(
      mState.battle === null
        ? -1
        : battleMemberVitals(world, mState, mState.battle, "maddie").magic,
    ).toBe(2);

    // Bubble Dome (Sue Lv 4): bubbled (3t) + gentle calm on targeted foe
    const sueStart = makeBattleState({
      party: ["maddie", "sue"],
      actorIndex: 1, // Sue
      magic: 4,
      foes: ["pup", "crab"],
    });
    let sState = openSkillsTray(sueStart);
    sState = pickSkillInTray(sState, "skill:bubble-dome");
    expect(sState.battle?.statuses?.bubbled).toBe(3);
    expect(sState.battle?.foes?.[0]?.calm).toBeGreaterThanOrEqual(18);
    expect(sState.battle?.foes?.[1]?.calm).toBe(0);

    // Campfire Glow (Jordan Lv 9): heal, giddy (2t), +1 sparkle
    const jordanStart = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 3, // fae(0), sue(1), jordan(2), maddie(3) -> check roster order!
      energy: 1,
      magic: 5,
      sparkle: 1,
    });
    const jordanIdx = battleView(world, jordanStart)?.activeActor.id === "jordan" ? 3 : 2;
    const jReady = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: jordanIdx,
      energy: 1,
      magic: 5,
      sparkle: 1,
    });
    let jState = openSkillsTray(jReady);
    jState = pickSkillInTray(jState, "skill:campfire-glow");
    expect(jState.battle?.statuses?.giddy).toBe(2);
    expect(jState.battle?.sparkle).toBe(2);
    expect(jState.battle?.energy).toBeGreaterThanOrEqual(3);
  });

  it("handles multi-foe scopes, bubble pops, statuses, Recover rest-clear, and party XP", () => {
    expect(commandTargetScope("skill:brush-flurry", world)).toBe("splash");
    expect(commandTargetScope("skill:skip-stone", world)).toBe("ricochet");
    expect(commandTargetScope("skill:starlight-chorus", world)).toBe("all");
    expect(commandTargetScope("skill:clover-shield", world)).toBe("single");

    // Starlight Chorus (all + popBubbles 1 + sparkleOnGreat 1 + 4 MP -> 2 MP refund on miss)
    const multi = makeBattleState({
      faeLevel: 9,
      magic: 6,
      sparkle: 0,
      foes: ["pup", "crab", "bluebird"],
      windUp: { feelings: ["zoomy", "curious"], popped: [false, false], left: 2 },
    });
    let state = openSkillsTray(multi);
    state = pickSkillInTray(state, "skill:starlight-chorus");
    expect(currentMagic(world, state)).toBe(2);
    const great = finishCheck(state, "great");
    expect(great.battle?.foes?.every((foe) => foe.calm > 0)).toBe(true);
    expect(great.battle?.foes?.[0]?.windUp?.popped).toEqual([true, false]);
    expect(great.battle?.sparkle).toBe(2); // +1 from GREAT +1 from sparkleOnGreat

    const missed = finishCheck(state, "miss");
    expect(currentMagic(world, missed)).toBe(4); // 6 - 4 + floor(4/2)

    // Yarn Whirl: GREAT -> tangled (2t), GOOD -> tangled (1t), sets rest 2
    const rosterCheck = makeBattleState({ party: ["maddie", "sue"], actorIndex: 2 });
    expect(battleView(world, rosterCheck)?.activeActor.id).toBe("maddie");
    const maddieMulti = makeBattleState({
      party: ["maddie", "sue"],
      actorIndex: 2,
      foes: ["pup", "crab", "bluebird"],
    });
    let yState = openSkillsTray(maddieMulti);
    yState = pickSkillInTray(yState, "skill:yarn-whirl");
    expect(yState.battle?.rest["skill:yarn-whirl"]).toBe(2);
    const yGreat = finishCheck(yState, "great");
    expect(yGreat.battle?.statuses?.tangled).toBe(2);
    expect((yGreat.battle?.foes?.[1]?.calm ?? 0)).toBeGreaterThan(0);
    const yGood = finishCheck(yState, "good");
    expect(yGood.battle?.statuses?.tangled).toBe(1);

    // Recover clears ALL own skill rest keys for the active actor!
    const recoverState = makeBattleState({
      party: ["maddie", "sue"],
      actorIndex: 2,
      rest: { play: 1, "skill:yarn-whirl": 2, "skill:double-pounce": 1, cast: 2 },
      energy: 2,
    });
    let afterRecover = tick(recoverState, { choose: 1 }); // index 1 is Recover
    if (afterRecover.battle?.allyTarget !== undefined) {
      afterRecover = tick(afterRecover, { confirm: true });
    }
    expect(afterRecover.battle?.rest).toEqual({ cast: 1 });

    // Comet Toss: popBubblesOnGreatOnly = true
    const jordanBase = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 2,
      windUp: { feelings: ["grumpy", "curious"], popped: [false, false], left: 2 },
    });
    expect(battleView(world, jordanBase)?.activeActor.id).toBe("jordan");
    let cState = openSkillsTray(jordanBase);
    cState = pickSkillInTray(cState, "skill:comet-toss");
    const cGood = finishCheck(cState, "good");
    expect(cGood.battle?.windUp?.popped).toEqual([false, false]);
    const cGreat = finishCheck(cState, "great");
    expect(cGreat.battle?.windUp?.popped).toEqual([true, false]);

    // creditBattlePartyXp credits the party actor who used a skill, not others.
    const xpBefore = makeBattleState({ party: ["maddie", "sue", "jordan"] });
    const maddieBefore = xpBefore.party.find((m) => m.id === "maddie")?.xp ?? 0;
    const sueBefore = xpBefore.party.find((m) => m.id === "sue")?.xp ?? 0;
    const creditedMaddie = creditBattlePartyXp(world, xpBefore, "skill:double-pounce", 30);
    expect(creditedMaddie.find((m) => m.id === "maddie")?.xp).toBe(maddieBefore + 30);
    expect(creditedMaddie.find((m) => m.id === "sue")?.xp).toBe(sueBefore);
    const creditedFae = creditBattlePartyXp(world, xpBefore, "skill:lullaby-glow", 30);
    expect(creditedFae.find((m) => m.id === "maddie")?.xp).toBe(maddieBefore);
  });

  it("covers Double Pounce view, Rainbow Net status, Pine Breeze soften, and splash", () => {
    // Double Pounce: Maddie actor index in viewCheck, GREAT distracted (2t), GOOD no status
    const maddieSingle = makeBattleState({ party: ["maddie", "sue"], actorIndex: 2 });
    let dp = openSkillsTray(maddieSingle);
    dp = pickSkillInTray(dp, "skill:double-pounce");
    const dpCheck = battleView(world, dp)?.check;
    expect(dpCheck?.kind === "chain" ? dpCheck.actor : -1).toBe(1); // sue=0, maddie=1
    expect(finishCheck(dp, "great").battle?.statuses?.distracted).toBe(2);
    expect(finishCheck(dp, "good").battle?.statuses?.distracted).toBeUndefined();

    // Rainbow Net: GREAT tangled (2t), GOOD distracted (2t)
    const sueSingle = makeBattleState({ party: ["maddie", "sue"], actorIndex: 1 });
    let rn = openSkillsTray(sueSingle);
    rn = pickSkillInTray(rn, "skill:rainbow-net");
    expect(finishCheck(rn, "great").battle?.statuses?.tangled).toBe(2);
    expect(finishCheck(rn, "good").battle?.statuses?.distracted).toBe(2);

    // Pine Breeze: burstSoften +1 on hit, 1 MP refund on miss
    const jordanSingle = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 2,
      magic: 4,
    });
    let pb = openSkillsTray(jordanSingle);
    pb = pickSkillInTray(pb, "skill:pine-breeze");
    expect(
      pb.battle !== null ? battleMemberVitals(world, pb, pb.battle, "jordan").magic : -1,
    ).toBe(2);
    expect(finishCheck(pb, "good").battle?.burstSoften).toBe(1);
    const pbMiss = finishCheck(pb, "miss");
    expect(
      pbMiss.battle === null
        ? -1
        : battleMemberVitals(world, pbMiss, pbMiss.battle, "jordan").magic,
    ).toBe(3);

    // Brush Flurry: splash hits target + adjacent foe (index 0 & 1), not index 2
    const faeTrio = makeBattleState({ faeLevel: 5, foes: ["pup", "crab", "bluebird"] });
    let bf = openSkillsTray(faeTrio);
    bf = pickSkillInTray(bf, "skill:brush-flurry");
    const bfRes = finishCheck(bf, "great");
    expect((bfRes.battle?.foes?.[0]?.calm ?? 0)).toBeGreaterThan(0);
    expect((bfRes.battle?.foes?.[1]?.calm ?? 0)).toBeGreaterThan(0);
    expect(bfRes.battle?.foes?.[2]?.calm).toBe(0);
  });

  it("formats levelUpLine with optional learnedSkills without changing default output", () => {
    const deltas = { power: 2, magic: 1, life: 1, guard: 0 };
    expect(levelUpLine("Fae", 1, 2, deltas)).toBe(
      "Fae reached level 2! Power +2, Magic +1, Life +1.",
    );
    expect(levelUpLine("Fae", 1, 2, deltas, false, [])).toBe(
      "Fae reached level 2! Power +2, Magic +1, Life +1.",
    );
    expect(levelUpLine("Fae", 1, 2, deltas, false, ["Lullaby Glow"])).toBe(
      "Fae reached level 2! Power +2, Magic +1, Life +1. Learned Lullaby Glow!",
    );
    expect(levelUpLine("Maddie", 1, 3, { power: 0, magic: 0, life: 0, guard: 0 }, true, [
      "Double Pounce",
      "Cozy Purr",
    ])).toBe("Maddie reached level 3! Learned Double Pounce, Cozy Purr!");
  });
});

describe("Character progression skills UI, VFX, Popups & Journal (Milestone 2)", () => {
  const partyCommands: Record<string, string | null> = Object.fromEntries(
    Object.values(world.party).map((member) => [member.id, member.command?.id ?? null]),
  );

  it("formats skillTrayPreview, skills command preview, icon SVG, and spin-snag hints", () => {
    expect(skillsCommandIconMarkup).not.toMatch(/<text\b/i);
    expect(
      battleCommandPreview(
        { id: "skills", label: "Skills", detail: "2 moves", disabled: false, feeling: null },
        "Fountain Frog",
        null,
      ),
    ).toBe("Choose a learned attack or spell.");
    expect(
      battleCommandPreview(
        { id: "skills", label: "Skills", detail: "2 moves", disabled: false, feeling: "grumpy" },
        "Fountain Frog",
        "Grumpy",
      ),
    ).toBe("Choose a learned attack or spell. Matches Grumpy!");

    const baseItem: BattleSkillItem = {
      id: "skill:lullaby-glow",
      label: "Lullaby Glow",
      kind: "spell",
      role: "offense",
      mpCost: 2,
      restTurns: 0,
      targetScope: "single",
      disabled: false,
      disabledReason: null,
      detail: "2 MP",
      feeling: null,
      description: "Warm lantern hum calms one critter and makes it Sleepy (2t).",
    };
    expect(skillTrayPreview(baseItem, null)).toBe(baseItem.description);
    expect(skillTrayPreview({ ...baseItem, feeling: "grumpy" }, "Grumpy")).toBe(
      `${baseItem.description} Matches Grumpy!`,
    );
    expect(
      skillTrayPreview({ ...baseItem, disabled: true, disabledReason: "Needs 2 MP" }, "Grumpy"),
    ).toBe(`${baseItem.description} (Needs 2 MP.)`);
    expect(
      skillTrayPreview({ ...baseItem, disabled: true, disabledReason: "Resting (2t)" }, null),
    ).toBe(`${baseItem.description} (Resting (2t).)`);
    expect(skillTrayPreview({ ...baseItem, id: "back", label: "Back" }, null)).toBe(
      "Return to the main battle menu.",
    );

    // Maddie's Yarn Whirl and Sue's Rainbow Net show their bespoke spin-snag hints.
    const maddieStart = makeBattleState({ party: ["maddie", "sue"], actorIndex: 2 });
    const yarnState = pickSkillInTray(openSkillsTray(maddieStart), "skill:yarn-whirl");
    expect(battleView(world, yarnState)?.hint).toContain("yarn");

    const sueStart = makeBattleState({ party: ["maddie", "sue"], actorIndex: 1 });
    const netState = pickSkillInTray(openSkillsTray(sueStart), "skill:rainbow-net");
    expect(battleView(world, netState)?.hint).toContain("rainbow net");
  });

  it("collectLevelUpNotices announces newly learned skills on single and multi-level gains", () => {
    const events: Event[] = [
      {
        type: "level-up",
        member: "fae",
        from: 2,
        to: 3,
        deltas: { power: 2, magic: 0, life: 0, guard: 0 },
      },
      {
        type: "level-up",
        member: "maddie",
        from: 2,
        to: 3,
        deltas: { power: 2, magic: 0, life: 0, guard: 0 },
      },
      {
        type: "level-up",
        member: "fae",
        from: 1,
        to: 7,
        deltas: { power: 8, magic: 2, life: 2, guard: 1 },
      },
      {
        type: "level-up",
        member: "maddie",
        from: 3,
        to: 6,
        deltas: { power: 6, magic: 1, life: 0, guard: 0 },
      },
    ];
    const notices = collectLevelUpNotices(world, events);
    expect(notices).toEqual([
      "Fae reached level 3! Power +2. Learned Lullaby Glow!",
      "Maddie reached level 3! Power +2.",
      "Fae reached level 7! Power +8, Magic +2, Life +2, Guard +1. " +
        "Learned Lullaby Glow, Brush Flurry, Clover Shield!",
      "Maddie reached level 6! Power +6, Magic +1. Learned Double Pounce, Cozy Purr!",
    ]);
  });

  it("choreographs offensive attacks, spells, support spells, and reducedMotion parity", () => {
    for (const style of SKILL_VFX_STYLES) {
      expect(SKILL_VFX_PALETTES[style].length).toBeGreaterThanOrEqual(4);
    }

    // Jordan Acorn Lob (charge attack): Jordan leans back, Sue stays idle, not cast!
    const jordanStart = makeBattleState({
      party: ["maddie", "sue", "jordan"],
      actorIndex: 2,
    });
    expect(battleView(world, jordanStart)?.activeActor.id).toBe("jordan");
    let lobCheck = pickSkillInTray(openSkillsTray(jordanStart), "skill:acorn-lob");
    lobCheck = tick(lobCheck, { confirm: true });
    lobCheck = tick(lobCheck, { confirm: true });
    const lobView = battleView(world, lobCheck);
    const lobMotion = computeBattleChoreography(
      lobCheck.battle!,
      lobView,
      12,
      ["sue", "jordan", "maddie"],
      partyCommands,
      false,
    );
    expect(lobMotion.party.jordan?.offsetX).toBeLessThan(0);
    expect(lobMotion.party.sue?.offsetX).toBe(0);
    expect(lobMotion.vfx.some((p) => p.anchor === "party" && p.actorId === "jordan")).toBe(true);

    // Offensive spell result (Fae Lullaby Glow GREAT): emits between + critter VFX.
    const faeStart = makeBattleState({ faeLevel: 3, magic: 4 });
    const lullabyCheck = pickSkillInTray(openSkillsTray(faeStart), "skill:lullaby-glow");
    const lullabyResult = finishCheck(lullabyCheck, "great");
    const lullabyView = battleView(world, lullabyResult);
    expect(classifySnackTheater(lullabyResult.battle!)).toBe("none");
    const lullabyMotion = computeBattleChoreography(
      { ...lullabyResult.battle!, phaseTicks: 6 },
      lullabyView,
      30,
      ["sue", "jordan", "maddie"],
      partyCommands,
      false,
    );
    expect(lullabyMotion.vfx.some((p) => p.anchor === "between")).toBe(true);
    expect(lullabyMotion.vfx.some((p) => p.anchor === "critter")).toBe(true);

    // Support spell (Sue Bubble Dome): zero Snack Theater, zero hit-stop, reducedMotion parity.
    const sueStart = makeBattleState({ party: ["maddie", "sue"], actorIndex: 1, magic: 4 });
    const bubbleResult = pickSkillInTray(openSkillsTray(sueStart), "skill:bubble-dome");
    const bubbleBattle: Battle = { ...bubbleResult.battle!, lastGrade: "great", phaseTicks: 1 };
    const bubbleView = battleView(world, { ...bubbleResult, battle: bubbleBattle });
    expect(classifySnackTheater(bubbleBattle)).toBe("none");
    const bubbleMotion = computeBattleChoreography(
      bubbleBattle,
      bubbleView,
      20,
      ["sue", "maddie"],
      partyCommands,
      false,
    );
    expect(bubbleMotion.hitStop).toBe(false);
    expect(bubbleMotion.stageShake).toEqual({ x: 0, y: 0 });
    expect(bubbleMotion.vfx.some((p) => p.anchor === "party" && p.actorId === "sue")).toBe(true);
    expect(bubbleMotion.vfx.some((p) => p.anchor === "between")).toBe(true);

    const rmTick10 = computeBattleChoreography(
      { ...bubbleBattle, phaseTicks: 4 },
      bubbleView,
      10,
      ["sue", "maddie"],
      partyCommands,
      true,
    );
    const rmTick99 = computeBattleChoreography(
      { ...bubbleBattle, phaseTicks: 4 },
      bubbleView,
      99,
      ["sue", "maddie"],
      partyCommands,
      true,
    );
    expect(rmTick10.vfx.length).toBeGreaterThan(0);
    expect(rmTick10.vfx.every((p) => p.rotation === 0)).toBe(true);
    expect(rmTick10.vfx).toEqual(rmTick99.vfx);
  });

  it("highlights the real casting friend medallion during learned skill check and result", () => {
    const maddieStart = makeBattleState({ party: ["maddie", "sue"], actorIndex: 2 });
    const pounceCheck = pickSkillInTray(openSkillsTray(maddieStart), "skill:double-pounce");
    const checkPortraits = evaluateBattlePortraits({
      battle: pounceCheck.battle!,
      view: battleView(world, pounceCheck),
      partyIds: ["sue", "maddie"],
      partyCommands,
      energy: pounceCheck.battle!.energy,
      resolveImage: () => null,
    });
    expect(checkPortraits.find((p) => p.id === "maddie")?.active).toBe(true);
    expect(checkPortraits.find((p) => p.id === "fae")?.active).toBe(false);
    expect(checkPortraits.find((p) => p.id === "sue")?.active).toBe(false);

    const purrResult = pickSkillInTray(openSkillsTray(maddieStart), "skill:cozy-purr");
    const resultPortraits = evaluateBattlePortraits({
      battle: purrResult.battle!,
      view: battleView(world, purrResult),
      partyIds: ["sue", "maddie"],
      partyCommands,
      energy: purrResult.battle!.energy,
      resolveImage: () => null,
    });
    expect(resultPortraits.find((p) => p.id === "maddie")?.active).toBe(true);
    expect(resultPortraits.find((p) => p.id === "fae")?.active).toBe(false);
  });

  it("emits SHIELD! and +1 ★ popups for support spells without flute/combo double-fire", () => {
    const base = {
      battleKey: "fountain-frog",
      calm: 0,
      energy: 3,
      magic: 5,
      poppedCount: 0,
      message: "Ready!",
      tick: 10,
      burstSoften: 0,
      sparkle: 1,
    };
    const shieldPopups = classifyBattlePopup(base, {
      ...base,
      energy: 5,
      burstSoften: 1,
      tick: 11,
    });
    expect(shieldPopups).toContainEqual({ kind: "assist", text: "SHIELD! ✦", side: "fae" });

    const campfirePopups = classifyBattlePopup(base, {
      ...base,
      energy: 5,
      sparkle: 2,
      tick: 11,
    });
    expect(campfirePopups).toContainEqual({ kind: "big", text: "+1 ★", side: "fae" });

    // Flute assist and Dual Combo do NOT double-fire SHIELD! or +1 ★.
    const flutePopups = classifyBattlePopup(base, {
      ...base,
      fluteUsed: true,
      burstSoften: 1,
      sparkle: 2,
      tick: 11,
    });
    expect(flutePopups.some((p) => p.text === "FLUTE! ♪")).toBe(true);
    expect(flutePopups.some((p) => p.text === "SHIELD! ✦")).toBe(false);
    expect(flutePopups.some((p) => p.text === "+1 ★")).toBe(false);

    const comboPopups = classifyBattlePopup(base, {
      ...base,
      comboActive: true,
      burstSoften: 1,
      tick: 11,
    });
    expect(comboPopups.some((p) => p.text === "SYNERGY! ★")).toBe(true);
    expect(comboPopups.some((p) => p.text === "SHIELD! ✦")).toBe(false);

    // Offensive GREAT with calm gain does NOT emit a separate +1 ★ popup.
    const hitPopups = classifyBattlePopup(base, {
      ...base,
      calm: 24,
      sparkle: 2,
      tick: 11,
    });
    expect(hitPopups.some((p) => p.text === "+1 ★")).toBe(false);
  });

  it("gates battle peek while skillMenu is open and projects skillTray/subtitle/HUD views", () => {
    const lowMp = makeBattleState({
      faeLevel: 3,
      magic: 0,
      feelings: ["grumpy", null, null],
    });
    const baseGate = {
      state: lowMp,
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      toolGuideOpen: false,
    };
    expect(canBattlePeek(baseGate)).toBe(true);

    let inTray = openSkillsTray(lowMp);
    expect(canBattlePeek({ ...baseGate, state: inTray })).toBe(false);

    const hints = buildHudHintsView({
      world,
      state: inTray,
      keyHints: true,
      touchActive: false,
      overworldFree: false,
      isResting: false,
      hasLantern: false,
      hasFlute: false,
      muted: false,
      canPhoto: false,
      canBattlePeek: true,
      inputMode: "keyboard",
    });
    expect(hints.battlePeekHint).toBe(false);

    const viewOnBack = battleView(world, inTray);
    const menuView = buildCommandMenuView(inTray, viewOnBack, () => null);
    expect(menuView.skillTray?.items).toHaveLength(2);
    const backDialogue = buildDialogueView({
      world,
      state: inTray,
      battle: viewOnBack,
      arcadeState: null,
      levelUpNotice: null,
      speakerPortrait: () => null,
    });
    expect(backDialogue?.subtitle).toBe("Return to the main battle menu.");

    // Highlight disabled Lullaby Glow -> subtitle explains Needs 2 MP.
    inTray = tick(inTray, { move: { x: 0, y: -1 } });
    inTray = tick(inTray);
    const disabledDialogue = buildDialogueView({
      world,
      state: inTray,
      battle: battleView(world, inTray),
      arcadeState: null,
      levelUpNotice: null,
      speakerPortrait: () => null,
    });
    expect(disabledDialogue?.subtitle).toContain("(Needs 2 MP.)");

    // buildBattleHudView exposes burstSoften and sparkle in popupSnapshot.
    const hudView = buildBattleHudView({
      world,
      state: lowMp,
      battle: battleView(world, {
        ...lowMp,
        battle: { ...lowMp.battle!, burstSoften: 1, sparkle: 2 },
      }),
      partyCommands,
      paused: false,
      canPeek: true,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hudView.popupSnapshot?.burstSoften).toBe(1);
    expect(hudView.popupSnapshot?.sparkle).toBe(2);
  });

  it("populates Journal member.skills for Fae and battle friends, omitting flute friends", () => {
    const base = makeBattleState({
      party: ["maddie", "sue", "jordan", "pond-pup"],
      faeLevel: 5,
      memberLevels: { maddie: 8, sue: 3, jordan: 4 },
    });
    const journalState: State = { ...base, battle: null, journalOpen: true };
    const journal = buildJournalView({
      world,
      state: journalState,
      notes: [],
      mapCentres: {},
      art: {
        stickerArt: () => null,
        prizeArt: () => null,
        fishArt: () => null,
      },
      muted: false,
      level: 1,
      musicMuted: false,
      musicLevel: 1,
      ambienceMuted: false,
      nowPlaying: "",
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: false,
      hasFlute: true,
      hasLasso: false,
    });
    const fae = journal.members.find((m) => m.id === "fae");
    const maddie = journal.members.find((m) => m.id === "maddie");
    const sue = journal.members.find((m) => m.id === "sue");
    const jordan = journal.members.find((m) => m.id === "jordan");
    const pup = journal.members.find((m) => m.id === "pond-pup");
    expect(fae?.skills?.learned.map((s) => s.label)).toEqual(["Lullaby Glow", "Brush Flurry"]);
    expect(fae?.skills?.next).toEqual({ label: "Clover Shield", kind: "spell", unlockLevel: 7 });
    expect(maddie?.skills?.learned.map((s) => s.label)).toEqual([
      "Double Pounce",
      "Cozy Purr",
      "Yarn Whirl",
    ]);
    expect(maddie?.skills?.next).toEqual({
      label: "Moonbeam Nap",
      kind: "spell",
      unlockLevel: 10,
    });
    expect(sue?.skills?.learned).toEqual([]);
    expect(sue?.skills?.next).toEqual({ label: "Bubble Dome", kind: "spell", unlockLevel: 4 });
    expect(jordan?.skills?.learned).toEqual([]);
    expect(jordan?.skills?.next).toEqual({ label: "Acorn Lob", kind: "attack", unlockLevel: 5 });
    expect(pup?.skills).toBeUndefined();
  });

  it("keeps every touched src/ui/ and src/render/ file strictly under 600 lines", () => {
    const files = [
      "src/ui/battle-skills.ts",
      "src/ui/battle-overlays.ts",
      "src/ui/battle.ts",
      "src/ui/battle-portraits.ts",
      "src/ui/battle-popups.ts",
      "src/ui/journal.ts",
      "src/render/battle-skill-vfx.ts",
      "src/render/battle-theater.ts",
      "src/render/battle-check-choreography.ts",
      "src/render/battle-choreography.ts",
    ];
    for (const file of files) {
      const lines = readFileSync(file, "utf8").trimEnd().split("\n").length;
      expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
