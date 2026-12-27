import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRecurring } from "../../../src/content/battle-parsers";
import {
  critterErrors,
  loadContent,
  parseBattleContent,
  parseCritter,
  storyTagErrors,
  talkErrors,
} from "../../../src/content/load";
import {
  attackGradeOdds,
  autosaveNeeded,
  baseCritterDodgePct,
  battleCommands,
  battleTurnRoster,
  battleView,
  blankInput,
  buildBestiaryEntry,
  buildBestiarySummary,
  burstDefenseOdds,
  calmExperience,
  CHECK_STYLE_LABELS,
  createCheck,
  createInkState,
  createState,
  firstTouch,
  gradeAim,
  inkFacts,
  KEEPSAKE_BLESSINGS,
  landFieldGuide,
  levelForXp,
  nextNotice,
  nextRandom,
  presentCritters,
  respawnAtSafeSpot,
  rollAttackGrade,
  rollBurstDefenseGrade,
  rollGradeFromDraw,
  rollWild,
  runInk,
  setInkVariables,
  soundCues,
  startBattle,
  statsForCommand,
  step,
  stepBattle,
  targetInteractable,
  wildMarks,
  type Battle,
  type BattleTalk,
  type Critter,
  type Grade,
  type State,
  type Wild,
  type World,
} from "../../../src/core";
import * as battleAssistsMod from "../../../src/core/battle-assists";
import { CHOICE_SETTLE_TICKS } from "../../../src/core/choice-settle";
import * as battleAssistsTalkMod from "../../../src/core/battle-assists-talk";
import * as battleCommandsAssistsMod from "../../../src/core/battle-commands-assists";
import * as battleCommandsMod from "../../../src/core/battle-commands";
import * as battleFormations from "../../../src/core/battle-formations";
import * as battleFormationsCombo from "../../../src/core/battle-formations-combo";
import * as battleFormationsData from "../../../src/core/battle-formations-data";
import * as battleFormationsOps from "../../../src/core/battle-formations-ops";
import * as battleItems from "../../../src/core/battle-items";
import * as battleItemsInventory from "../../../src/core/battle-items-inventory";
import * as battleOutcomes from "../../../src/core/battle-outcomes";
import * as battleOutcomesDefense from "../../../src/core/battle-outcomes-defense";
import * as battleResolve from "../../../src/core/battle-resolve";
import * as battleStart from "../../../src/core/battle-start";
import { chunkGroups } from "../../../vite.config";
import { feelingFromDraw, feelingsOn, windUpStarts } from "../../../src/core/feelings";
import {
  DEFEAT_FALL_START,
  DEFEAT_KNEEL_START,
  DEFEAT_OPTIONS_TICK,
  DEFEAT_REDUCED_OPTIONS_TICK,
  DEFEAT_SPIN_START,
  defeatOptionsReady,
  evaluateDefeatCutscene,
} from "../../../src/render/battle-defeat";
import { fadeAlpha, transitionZoom } from "../../../src/render/fade";
import { DARK_REVEAL_MS, computeDarkReveal } from "../../../src/render/view-projections";
import {
  battleDefeatCoachTip,
  defeatEffectForTransition,
  defeatFlow,
  defeatInputFromFrames,
} from "../../../src/shell/defeat-flow";
import { canBattlePeek } from "../../../src/shell/overlay-gates";
import { buildBattleHudView, buildDialogueView } from "../../../src/shell/view-models";
import {
  battleMeterRemaining,
  battleTalkDialogueView,
  talkChoicesShown,
} from "../../../src/ui/battle";
import {
  battlePeekData,
  checkMechanicLabel,
  type CheckKind,
} from "../../../src/ui/battle-peek";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../../src/ui/battle-popups";

const content = loadContent();
const world = content.world;
const none = blankInput();
const VALID_GRADES: readonly Grade[] = ["great", "good", "miss"];

function nextRng(rng: number): number {
  return (Math.imul(rng, 1664525) + 1013904223) >>> 0;
}

function commandBattle(
  fixtureName: string,
  critterId = "fountain-frog",
  overrides: Partial<Battle> = {},
  variables: Record<string, boolean> = {},
): State {
  const fixture = content.fixtures[fixtureName];
  const critter = world.critters[critterId];
  if (!fixture || !critter) throw new Error(`missing fixture/critter ${fixtureName}/${critterId}`);
  const base = createState(world, fixture);
  return {
    ...base,
    ink: Object.keys(variables).length > 0 ? setInkVariables(base.ink, variables) : base.ink,
    battle: {
      critterId,
      den: null,
      entry: base.player,
      phase: "command",
      message: critter.lines.command,
      revealed: critter.lines.command.length,
      selected: 0,
      command: null,
      energy: critter.energyMax,
      calm: 0,
      rest: {},
      check: null,
      lastGrade: null,
      feelings: ["grumpy", "zoomy", "curious"],
      answered: false,
      lanternPeek: false,
      turn: 1,
      windUp: null,
      rewardSticker: null,
      phaseTicks: 0,
      ...overrides,
    },
  };
}

function findAttackSeed(state: State, target: Grade, gentle = false): number {
  if (state.battle === null) throw new Error("expected battle");
  for (let seed = 1; seed < 5000; seed += 1) {
    const [grade] = rollAttackGrade(world, { ...state, rng: seed }, state.battle, gentle);
    if (grade === target) return seed;
  }
  throw new Error(`no attack seed for ${target}`);
}

function findBurstSeed(state: State, critterId: string, target: Grade, wantBig?: boolean): number {
  const critter = world.critters[critterId];
  if (!critter || state.battle === null) throw new Error("missing battle/critter");
  for (let seed = 1; seed < 5000; seed += 1) {
    const [bigRoll, afterBig] = nextRandom({ ...state, rng: seed });
    if (wantBig !== undefined && (bigRoll < critter.burst.bigChance) !== wantBig) continue;
    const [grade] = rollBurstDefenseGrade(world, afterBig, state.battle, critter, false);
    if (grade === target) return seed;
  }
  throw new Error(`no burst seed for ${critterId}`);
}

describe("core calm-down loop, RNG odds, and burst wiring", () => {
  it("grades aim windows, handles Snack/Run/Rest cooldowns, and calms generic critters", () => {
    expect(gradeAim(0, 5, 11)).toBe("great");
    expect(gradeAim(6, 5, 11)).toBe("good");
    expect(gradeAim(12, 5, 11)).toBe("miss");

    // Snack consumes snack & clamps energy; Run restores entry without retriggering
    let state = commandBattle("plaza", "fountain-frog", { selected: 2, energy: 4, feelings: [] });
    state = step(world, step(world, state, none).state, { ...none, confirm: true }).state;
    state = step(world, step(world, state, none).state, { ...none, confirm: true }).state;
    expect(state.battle?.energy).toBe(5);
    expect(state.snacks).toBe(1);
    expect(battleCommands(world, { ...state, snacks: 0 })[2]?.disabled).toBe(true);

    // Disabled menu skipping in both directions
    let skip = commandBattle("plaza", "fountain-frog", {
      actorIndex: 1,
      selected: 1,
      rest: { play: 1 },
      feelings: [],
    });
    skip = { ...skip, snacks: 0 };
    expect(step(world, skip, { ...none, move: { x: 0, y: 1 } }).state.battle?.selected).toBe(3);

    // Run ends battle and restores entry facing opposite
    let running = commandBattle("plaza", "fountain-frog", {
      selected: 3,
      entry: { x: 500, y: 500 },
      feelings: [],
    });
    running = { ...running, facing: "left" };
    for (let i = 0; i < 3; i += 1) {
      running = step(world, step(world, running, none).state, { ...none, confirm: true }).state;
    }
    expect(running.battle).toBeNull();
    expect(running.player).toEqual({ x: 500, y: 500 });
    expect(running.facing).toBe("right");

    // Generic critter battle -> soothe -> sticker reward -> calm Talk target
    const frog = world.critters["fountain-frog"]!;
    const customCritter: Critter = {
      ...frog,
      id: "test-critter",
      species: "test",
      name: "Test Critter",
      sticker: { ...frog.sticker, id: "test-sticker" },
    };
    const plaza = world.areas.plaza!;
    const customWorld: World = {
      ...world,
      critters: { ...world.critters, "test-critter": customCritter },
      areas: {
        ...world.areas,
        plaza: {
          ...plaza,
          critters: [...plaza.critters, { id: "test-critter", point: { x: 500, y: 850 } }],
        },
      },
    };
    let touched = step(
      customWorld,
      { ...createState(customWorld, content.fixtures.plaza!), player: { x: 574, y: 850 } },
      { ...none, move: { x: -1, y: 0 } },
    ).state;
    expect(touched.battle?.critterId).toBe("test-critter");
    touched = {
      ...touched,
      battle: {
        ...touched.battle!,
        phase: "check",
        command: "soothe",
        calm: customCritter.calmMax - 1,
        check: { ...createCheck(customWorld.battle.commands.soothe.check, "critter"), tick: 38 },
      },
    };
    touched = step(customWorld, step(customWorld, touched, none).state, {
      ...none,
      confirm: true,
    }).state;
    for (let i = 0; i < 200 && touched.battle !== null; i += 1) {
      touched = step(customWorld, step(customWorld, touched, none).state, {
        ...none,
        confirm: true,
      }).state;
    }
    expect(touched.stickers).toEqual(["test-sticker"]);
    expect(touched.critters["test-critter"]).toBe("calm");
    const calmTarget = targetInteractable(customWorld, {
      ...touched,
      player: { x: 545, y: 850 },
      facing: "left",
    });
    expect(calmTarget?.id).toBe("critter:test-critter");

    // Parser validation
    expect(() => parseBattleContent({ commands: {} }, "battle.json")).toThrow(/battle\.json/);
    expect(() => parseCritter({ id: "frog" }, "frog.json")).toThrow(/frog\.json/);
  });

  it("computes attack/burst RNG odds with level scaling, modifiers, and live stepBattle", () => {
    const rawBattle: unknown = JSON.parse(readFileSync("content/battle.json", "utf8"));
    const parsed = parseBattleContent(rawBattle, "content/battle.json");
    expect(parsed.rng.attack).toEqual({ great: 0.2, miss: 0.05 });

    const base = commandBattle("pass-party");
    const odds = attackGradeOdds(world, base, base.battle!, false);
    expect(odds).toMatchObject({ great: 0.2, miss: 0.05 });
    expect(rollGradeFromDraw(0.1, odds)).toBe("great");
    expect(rollGradeFromDraw(0.22, odds)).toBe("miss");
    expect(rollGradeFromDraw(0.5, odds)).toBe("good");

    const gentle = attackGradeOdds(world, base, base.battle!, true);
    expect(gentle.great).toBeCloseTo(0.3, 6);
    expect(gentle.miss).toBeCloseTo(0.02, 6);

    // Burst defense scales across Lv 1..10 preserving player edge (>5% dodge, <20% enemy great)
    const frog = world.critters["fountain-frog"]!;
    let prevDodge = 1;
    for (let level = 1; level <= 10; level += 1) {
      const bOdds = burstDefenseOdds(world, base, base.battle!, { ...frog, level }, false);
      expect(bOdds.great).toBeGreaterThan(0.05);
      expect(bOdds.great).toBeLessThan(prevDodge);
      expect(bOdds.miss).toBeLessThan(0.2);
      prevDodge = bOdds.great;
    }

    // Live stepBattle resolves soothe/play/cast/juggle and burst via seeded RNG without check phase
    const fullParty = createState(world, {
      ...content.fixtures["pass-party"]!,
      party: ["maddie", "sue", "jordan"],
    });
    const fullBattle = startBattle(world, fullParty, frog, undefined, fullParty.player, "instant");
    const roster = battleTurnRoster(world, fullParty);
    for (const [actorId, cmdId] of [
      ["fae", "soothe"],
      ["maddie", "play"],
      ["sue", "cast"],
      ["jordan", "juggle"],
    ] as const) {
      const actorIndex = roster.findIndex((m) => m.id === actorId);
      const st: State = {
        ...fullParty,
        battle: { ...fullBattle, phase: "command", revealed: 99, actorIndex },
      };
      const idx = battleCommands(world, st).findIndex((c) => c.id === cmdId);
      const after = stepBattle(
        world,
        st,
        { ...none, choose: idx, confirm: true },
        false,
        "instant",
      );
      expect(after.battle?.phase).toBe("result");
      expect(after.battle?.check).toBeNull();
      expect(VALID_GRADES).toContain(after.battle?.lastGrade);
      expect(after.rng).toBe(nextRng(st.rng));
    }

    // Burst consumes exactly 2 PRNG draws (big roll + defense grade)
    const burstBefore = commandBattle("plaza-party", "fountain-frog", { phase: "burst" });
    const burstAfter = step(world, burstBefore, { ...none, confirm: true }).state;
    expect(burstAfter.battle?.phase).toBe("burstResult");
    expect(burstAfter.rng).toBe(nextRng(nextRng(burstBefore.rng)));

    // RNG popups
    const popBase: BattlePopupSnapshot = {
      battleKey: "fountain-frog",
      calm: 10,
      energy: 8,
      poppedCount: 0,
      message: "",
      tick: 100,
      phase: "burst",
      lastGrade: null,
    };
    expect(
      classifyBattlePopup(popBase, {
        ...popBase,
        phase: "burstResult",
        lastGrade: "great",
        tick: 101,
      }),
    ).toEqual([{ kind: "assist", text: "DODGED! ★", side: "fae" }]);
    expect(
      classifyBattlePopup(popBase, {
        ...popBase,
        phase: "burstResult",
        lastGrade: "miss",
        tick: 101,
      }),
    ).toEqual([{ kind: "pop", text: "BIG HIT!", side: "fae" }]);
  });
});

describe("Sparkle Together!, Flute Friends, Feelings, Wind-ups, and Talk", () => {
  it("charges Sparkle on GREAT, unleashes Together!, and calls Flute Friends in battle", () => {
    // Solo keeps sparkle off
    const solo = commandBattle("plaza");
    expect(battleView(world, solo)?.sparkle).toBeNull();

    // Party charges +1 on GREAT, launches Together! on cancel at 3, pops wind-ups, shares XP
    const partyStart = commandBattle("plaza-party", "gull", {
      sparkle: 0,
      feelings: ["grumpy", "zoomy", "curious"],
    });
    const greatSeed = findAttackSeed(partyStart, "great");
    const charged = step(world, { ...partyStart, rng: greatSeed }, { ...none, choose: 0 }).state;
    expect(charged.battle?.sparkle).toBe(1);

    const ready = commandBattle("plaza-party", "gull", {
      sparkle: 3,
      windUp: { feelings: ["grumpy", "hungry"], popped: [false, false], left: 1 },
    });
    const launched = step(
      world,
      { ...ready, rng: findAttackSeed(ready, "great") },
      { ...none, cancel: true },
    ).state;
    expect(launched.battle?.command).toBe("together");
    expect(launched.battle?.sparkle).toBeUndefined();
    expect(launched.battle?.windUp?.popped).toEqual([true, true]);
    expect(soundCues(ready, launched, world)).toContain("battle-together");

    const teamPower =
      statsForCommand(world.levels, "soothe", levelForXp(world.levels, ready.xp)).power +
      statsForCommand(world.levels, "play", 1).power +
      statsForCommand(world.levels, "cast", 1).power;
    expect(launched.battle?.calm).toBe(teamPower + world.battle.feelingBonus);

    // XP shared with fighting party only on Together! (not flute friends)
    const reward = commandBattle(
      "plaza-party",
      "fountain-frog",
      { phase: "reward", command: "together", message: "ok", revealed: 2 },
      { pup_with_me: true },
    );
    const withPup: State = {
      ...reward,
      party: [...reward.party, { ...reward.party[0]!, id: "pond-pup", xp: 0 }],
    };
    const afterXp = step(world, withPup, { ...none, confirm: true }).state;
    const expectedXp = calmExperience(world.levels, "fountain-frog", false, false);
    expect(afterXp.party.find((m) => m.id === "sue")?.xp).toBe(expectedXp);
    expect(afterXp.party.find((m) => m.id === "pond-pup")?.xp).toBe(0);

    // Flute Friends: Pup +25 calm, Squirrel +1 leaf & soften next damaging burst
    const sqState = commandBattle(
      "plaza-party",
      "fountain-frog",
      { energy: 3 },
      { has_flute: true, squirrel_friend: true },
    );
    const calledSq = step(world, sqState, { ...none, flute: true }).state;
    expect(calledSq.battle?.energy).toBe(4);
    expect(calledSq.battle?.burstSoften).toBe(1);
    const missBase: State = {
      ...calledSq,
      previousInput: none,
      battle: { ...calledSq.battle!, phase: "burst", message: "", revealed: 0 },
    };
    const missSeed = findBurstSeed(missBase, "fountain-frog", "miss", true);
    const softened = step(world, { ...missBase, rng: missSeed }, { ...none, confirm: true }).state;
    expect(softened.battle?.energy).toBe(3);
    expect(softened.battle?.burstSoften).toBeUndefined();
  });

  it("drives Feelings queue, lantern peek, Wind-up bubbles, and Talk mode", () => {
    // Feelings off for solo, on for multi-fighter party
    const solo = commandBattle("plaza", "fountain-frog", { phase: "intro", feelings: [] });
    expect(feelingsOn(world, solo)).toBe(false);
    expect(step(world, solo, { ...none, confirm: true }).state.battle?.feelings).toEqual([]);

    const partyIntro = commandBattle("plaza-party", "fountain-frog", {
      phase: "intro",
      feelings: [],
    });
    expect(feelingsOn(world, partyIntro)).toBe(true);
    const opened = step(world, partyIntro, { ...none, confirm: true }).state;
    expect(opened.battle?.feelings).toHaveLength(3);
    expect(feelingFromDraw(world, solo, world.critters.bunny!, 0)).toBe("zoomy");

    // Lantern peek reveals `later` feeling without advancing PRNG
    const peekable = commandBattle(
      "plaza-party",
      "fountain-frog",
      { feelings: ["grumpy", "hungry", "zoomy"] },
      { has_lantern: true },
    );
    const peeked = step(world, peekable, { ...none, lantern: true }).state;
    expect(peeked.battle?.lanternPeek).toBe(true);
    expect(peeked.rng).toBe(peekable.rng);
    expect(battleView(world, peeked)?.feelings?.later).toBe("zoomy");

    // Wind-up scheduling, popping, and fizzle vs burst
    const windSpec = {
      start: 2,
      every: 3,
      bubbles: 2,
      lines: { start: "s", puffing: "p", fizzle: "f" },
    };
    expect([1, 2, 3, 4, 5].map((t) => windUpStarts(windSpec, t))).toEqual([
      false,
      true,
      false,
      false,
      true,
    ]);
    const windUpActive = commandBattle("plaza-party", "gull", {
      windUp: { feelings: ["grumpy", "hungry"], popped: [false, false], left: 2 },
    });
    const popped = step(
      world,
      { ...windUpActive, rng: findAttackSeed(windUpActive, "great") },
      { ...none, choose: 0 },
    ).state;
    expect(popped.battle?.windUp?.popped).toEqual([true, false]);

    const allPopped = commandBattle("plaza-party", "gull", {
      phase: "result",
      message: "ok",
      revealed: 2,
      windUp: { feelings: ["grumpy", "hungry"], popped: [true, true], left: 1 },
    });
    expect(step(world, allPopped, { ...none, confirm: true }).state.battle?.phase).toBe("fizzle");

    // Talk mode: opens kid_talk_1 at talkAt, preserves PRNG, grades Ink choices
    const kid = world.critters["hooded-kid"]!;
    const talkReady = commandBattle("plaza-party", "hooded-kid", {
      calm: kid.talk!.talkAt,
      talkMode: true,
      talk: null,
      talkTurns: 0,
    });
    const talkOpen = step(world, talkReady, { ...none, confirm: true }).state;
    expect(talkOpen.battle?.talk?.knot).toBe("kid_talk_1");
    expect(talkOpen.battle?.talkTurns).toBe(1);
    const rngBefore = talkOpen.rng;
    const revealed = step(world, step(world, talkOpen, none).state, {
      ...none,
      confirm: true,
    }).state;
    const answered = step(world, revealed, { ...none, choose: 0 }).state;
    expect(answered.battle?.lastGrade).toBe("great");
    expect(answered.rng).toBe(rngBefore);

    // Live play: a press right after the line finishes can't also give the answer.
    const live = { settleChoices: true };
    let waiting = step(world, step(world, revealed, none, live).state,
      { ...none, confirm: true }, live).state;
    expect(waiting.battle?.talk?.text).toBe(revealed.battle?.talk?.text);
    expect(waiting.battle?.talk?.choices.length).toBeGreaterThan(0);
    for (let tick = 0; tick < CHOICE_SETTLE_TICKS; tick += 1)
      waiting = step(world, waiting, none, live).state;
    const deliberate = step(world, waiting, { ...none, confirm: true }, live).state;
    expect(deliberate.battle?.lastGrade).not.toBeNull();
    expect(talkErrors(world.story, createInkState(world.story, 1), [kid])).toEqual([]);
    expect(storyTagErrors(["grade: nope"], {}, {})).toEqual(['invalid grade tag "grade: nope"']);
  });
});

describe("encounters, recurring dens, gated spawns, and set pieces", () => {
  it("tracks noticing marks, firstTouch jump, Old Friends auto-calm, and recurring rolls", () => {
    const roam = world.tunables.roam;
    const mkWild = (notice: number, mood: Wild["mood"] = "chaos"): Wild => ({
      kind: "pup",
      den: 0,
      mood,
      x: 100,
      y: 0,
      target: { x: 100, y: 0 },
      pauseTicks: 0,
      cooldownTicks: 0,
      facing: "down",
      moving: false,
      notice,
    });
    expect(nextNotice(mkWild(0), true, roam)).toBe(1);
    expect(nextNotice(mkWild(10), false, roam)).toBe(0);
    const park = createState(world, content.fixtures.park!);
    expect(wildMarks(world, { ...park, wild: [mkWild(1)] }).map((m) => m.mark)).toEqual(["?"]);
    const alertMarks = wildMarks(world, { ...park, wild: [mkWild(roam.noticeTicks)] }).map(
      (m) => m.mark,
    );
    expect(alertMarks).toEqual(["!"]);
    expect(firstTouch(mkWild(roam.noticeTicks - 1), roam, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(
      "surprised",
    );
    expect(firstTouch(mkWild(roam.noticeTicks), roam, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe("even");

    // Old Friends: 3 calms auto-calms on touch
    const pup = world.critters.pup!;
    const oldFriend = startBattle(
      world,
      { ...park, calms: { pup: 3 }, stickers: [pup.sticker.id] },
      pup,
      mkWild(0),
    );
    expect(oldFriend.phase).toBe("soothed");

    // Recurring rolls: deterministic, respects recurring.until, respects gated trail dens
    const parkArea = world.areas.park!;
    expect(rollWild(world, park, parkArea)).toEqual(rollWild(world, park, parkArea));
    expect(rollWild(world, { ...park, calms: { pup: 1 } }, parkArea)).toEqual({
      wild: [],
      rng: park.rng,
    });

    const trailArea = world.areas.trail!;
    const trailBase = createState(world, { area: "trail", spawn: "pass", seed: 5 });
    const shut = rollWild(world, trailBase, trailArea);
    expect(shut.wild.every((w) => w.kind !== "hamster" && w.kind !== "penguin")).toBe(true);
    const open = rollWild(
      world,
      { ...trailBase, critters: { ...trailBase.critters, "lodge-keeper": "calm" } },
      trailArea,
    );
    expect(open.wild.some((w) => w.kind === "penguin")).toBe(true);

    // Principal appears in school only after megaphone read finishes
    const schoolBase = createState(world, { area: "school", spawn: "front-doors", seed: 5 });
    expect(presentCritters(world, schoolBase).some((c) => c.key === "principal")).toBe(false);
    const read1 = runInk(world.story, createInkState(world.story, 1), {
      type: "start",
      knot: "megaphone",
    });
    const read2 = runInk(world.story, read1.ink, { type: "next" });
    const withPrincipal = presentCritters(world, { ...schoolBase, ink: read2.ink });
    expect(withPrincipal.some((c) => c.key === "principal")).toBe(true);

    expect(critterErrors(world.areas, world.critters, world.stickers)).toEqual([]);
    expect(() => parseRecurring({ until: 42, dens: [] }, "t.json")).toThrow();
  });
});

describe("battle view, defeat flow, peek guards, bestiary dodge %, and coach tips", () => {
  it("projects Talk choices, fizz meter, defeat stages, safe-spot respawn, and dark fades", () => {
    const q: BattleTalk = {
      knot: "kid_talk_2",
      turn: 2,
      speaker: "Hooded Kid",
      text: "Nobody ever notices me...",
      revealed: 100,
      choices: ["I notice you!", "Everyone saw the scribbles."],
      selected: 1,
      ended: false,
      grade: null,
    };
    expect(battleTalkDialogueView({ ...q, revealed: 5 }).choices).toEqual([]);
    expect(talkChoicesShown(q)).toBe(true);
    expect(battleMeterRemaining(0)).toBe(1);
    expect(battleMeterRemaining(0.75)).toBe(0.25);
    expect(battleMeterRemaining(1.5)).toBe(0);

    // Defeat cutscene 5 stages + reducedMotion instant settled
    const from = { x: 240, y: 420 };
    const center = { x: 640, y: 382 };
    const evalDefeat = (phaseTicks: number, tick: number) =>
      evaluateDefeatCutscene({ phaseTicks, tick, from, center, reducedMotion: false });
    expect(evalDefeat(12, 12).stage).toBe("fade");
    expect(evalDefeat(DEFEAT_SPIN_START, 24).stage).toBe("spin");
    expect(evalDefeat(DEFEAT_KNEEL_START + 2, 82).stage).toBe("kneel");
    expect(evalDefeat(DEFEAT_FALL_START + 4, 96).stage).toBe("fall");
    expect(evalDefeat(DEFEAT_OPTIONS_TICK, 120).optionsReady).toBe(true);
    expect(defeatOptionsReady(DEFEAT_REDUCED_OPTIONS_TICK, true)).toBe(true);

    const moved = defeatInputFromFrames({ ...none, move: { x: 1, y: 0 } }, none);
    const toTitle = defeatFlow("resume", moved);
    expect(toTitle).toEqual({ selected: "title", action: null });
    expect(defeatEffectForTransition("resume", toTitle)).toBe("title-move");
    const midDark = computeDarkReveal(100, 100 + DARK_REVEAL_MS / 2, false, false);
    expect(midDark.alpha).toBeCloseTo(0.5, 4);
    expect(computeDarkReveal(100, 200, false, true)).toEqual({ alpha: 0, done: true });

    // Dark fade blackout plateau & zero zoom
    const darkOut: State["transition"] = {
      target: { area: "plaza", spawn: "fountain" },
      phase: "out",
      elapsed: 12,
      tone: "dark",
    };
    const darkIn: State["transition"] = { ...darkOut, phase: "in" };
    expect(fadeAlpha(darkOut, 18)).toBe(1);
    expect(transitionZoom(darkOut, 18)).toBe(1);

    // Rest phase hides HUD/dialogue; respawnAtSafeSpot preserves progress; autosave defers
    const resting = commandBattle("plaza", "fountain-frog", { phase: "rest", energy: 0 });
    const view = battleView(world, resting);
    expect(
      buildBattleHudView({
        world,
        state: resting,
        battle: view,
        partyCommands: {},
        paused: false,
        canPeek: false,
        peekOpen: false,
        speakerPortrait: () => null,
      }).visible,
    ).toBe(false);
    expect(
      buildDialogueView({
        world,
        state: resting,
        battle: view,
        arcadeState: null,
        levelUpNotice: null,
        speakerPortrait: () => null,
      }),
    ).toBeNull();

    const respawned = respawnAtSafeSpot(world, { ...resting, coins: 77, xp: 180 });
    expect(respawned.battle).toBeNull();
    expect(respawned.coins).toBe(77);
    expect(respawned.xp).toBe(180);
    expect(autosaveNeeded(resting, { ...resting, battle: null, transition: darkOut })).toBe(false);
    expect(autosaveNeeded({ ...resting, battle: null, transition: darkIn }, respawned)).toBe(true);
  });

  it("gates canBattlePeek, bestiary dodge %, peek tips, land guide, and coach tips", () => {
    const active = commandBattle("plaza", "fountain-frog");
    const gateCtx = {
      titleMode: null,
      qaMenuOpen: false,
      qaConsoleOpen: false,
      qaBlocked: false,
      shrineOpen: false,
      decorPickerOpen: false,
      discoveryOpen: false,
    };
    expect(canBattlePeek({ ...gateCtx, state: active })).toBe(true);
    expect(
      canBattlePeek({
        ...gateCtx,
        state: {
          ...active,
          battle: { ...active.battle!, allyTarget: { action: "recover", selected: 0 } },
        },
      }),
    ).toBe(false);

    // Exhaustive checkMechanicLabel & battlePeekData familiarity/tip checks
    const allKinds: readonly CheckKind[] = [
      "ring",
      "charge",
      "chain",
      "catch",
      "lean",
      "trace",
      "peekaboo",
      "echo",
      "which-one",
      "whack",
      "spin-snag",
    ];
    for (const kind of allKinds) {
      expect(checkMechanicLabel(kind).length).toBeGreaterThan(2);
      expect(CHECK_STYLE_LABELS[kind].tip.length).toBeGreaterThan(20);
    }

    expect(battlePeekData(world, { ...active, battle: null })).toBeNull();
    const firstPeek = battlePeekData(world, active);
    expect(firstPeek?.familiarity).toBe("first-meeting");
    expect(firstPeek?.knownFeelings).toBeNull();
    const lanternPeek = battlePeekData(
      world,
      commandBattle("plaza", "fountain-frog", {}, { has_lantern: true }),
    );
    expect(lanternPeek?.knownFeelings).toEqual(["Bored", "Curious", "Zoomy"]);
    const padPeek = battlePeekData(world, active, { inputMode: "gamepad" });
    expect(padPeek?.tip).toContain("press A for big Calm");

    // baseCritterDodgePct matches live burstDefenseOdds across all 41 critters
    const cleanBase = createState(world, content.fixtures["plaza-party"]!);
    for (const critter of Object.values(world.critters)) {
      const started = startBattle(world, cleanBase, critter);
      const odds = burstDefenseOdds(world, cleanBase, started, critter, false);
      const expectedPct = Math.round(odds.great * 100);
      expect(baseCritterDodgePct(world, critter.level), critter.id).toBe(expectedPct);
    }
    const fresh = createState(world, content.fixtures["new-game"]!);
    expect(
      buildBestiarySummary(world, fresh).entries.every((e) => e.baseDodgePct === null),
    ).toBe(true);
    const frogEntry = buildBestiaryEntry(
      world,
      { ...fresh, stickers: ["fountain-frog"], calms: { frog: 1 } },
      "fountain-frog",
    );
    expect(frogEntry?.baseDodgePct).toBe(28);
    expect(KEEPSAKE_BLESSINGS["shell-shard"].effectNote).toBe("+4% Great/Dodge & +4 Flute Calm");

    // Land field guide hides unrevealed lands and shows Star Gems
    expect(landFieldGuide(world, active, "enchanted")).toBe("");
    expect(landFieldGuide(world, active, "cloverhollow")).toContain("Star-Line stop");

    // battleDefeatCoachTip tailors to feelings and enforces Milo secrecy on hooded-kid
    expect(battleDefeatCoachTip(world, "frog")).toContain("Match Bored with Juggle");
    const hoodedTip = battleDefeatCoachTip(world, "hooded-kid");
    expect(hoodedTip).not.toMatch(/milo|hood/i);
    expect(battleDefeatCoachTip(world, null)).toBe(hoodedTip);
  });

  it("re-exports battle-outcomes-defense helpers reference-identically with zero cycles", () => {
    expect(battleOutcomes.battleCalmXp).toBe(battleOutcomesDefense.battleCalmXp);
    expect(battleOutcomes.nextSparkle).toBe(battleOutcomesDefense.nextSparkle);
    expect(battleOutcomes.widenBattleCheck).toBe(battleOutcomesDefense.widenBattleCheck);
    expect(battleOutcomes.resolveEncoreSparkle).toBe(battleOutcomesDefense.resolveEncoreSparkle);
    expect(battleOutcomes.applyCritterCommandStatuses).toBe(
      battleOutcomesDefense.applyCritterCommandStatuses,
    );
    expect(battleOutcomes.resolveBurstDefense).toBe(battleOutcomesDefense.resolveBurstDefense);
    expect(battleOutcomes.togetherCalm).toBe(battleOutcomesDefense.togetherCalm);
    expect(battleOutcomes.answerFeeling).toBe(battleOutcomesDefense.answerFeeling);

    const outcomesSrc = readFileSync("src/core/battle-outcomes.ts", "utf8");
    const defenseSrc = readFileSync("src/core/battle-outcomes-defense.ts", "utf8");
    expect(outcomesSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(defenseSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(defenseSrc).not.toMatch(/from\s+["']\.\/battle-outcomes["']/);
  });

  it("re-exports battle-items-inventory helpers reference-identically with zero cycles", () => {
    expect(battleItems.addTreat).toBe(battleItemsInventory.addTreat);
    expect(battleItems.consumeTreat).toBe(battleItemsInventory.consumeTreat);
    expect(battleItems.purchaseTreat).toBe(battleItemsInventory.purchaseTreat);
    expect(battleItems.purchaseSnack).toBe(battleItemsInventory.purchaseSnack);
    expect(battleItems.applyItemTags).toBe(battleItemsInventory.applyItemTags);
    expect(battleItems.battleMessage).toBe(battleItemsInventory.battleMessage);
    expect(battleItems.moveOn).toBe(battleItemsInventory.moveOn);
    expect(battleItems.restTurn).toBe(battleItemsInventory.restTurn);

    const itemsSrc = readFileSync("src/core/battle-items.ts", "utf8");
    const inventorySrc = readFileSync("src/core/battle-items-inventory.ts", "utf8");
    const commandsSrc = readFileSync("src/core/battle-commands.ts", "utf8");
    expect(itemsSrc.trimEnd().split("\n").length).toBeLessThan(235);
    expect(inventorySrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(commandsSrc.trimEnd().split("\n").length).toBeLessThan(325);
    expect(inventorySrc).not.toMatch(/from\s+["']\.\/battle-items["']/);
    expect(inventorySrc).not.toMatch(/from\s+["']\.\/battle-commands["']/);
    expect(battleCommandsMod.addTreat).toBe(battleItems.addTreat);
    expect(battleCommandsMod.consumeTreat).toBe(battleItems.consumeTreat);
    expect(battleCommandsMod.purchaseTreat).toBe(battleItems.purchaseTreat);
    expect(battleCommandsMod.restTurn).toBe(battleItems.restTurn);
    expect(battleCommandsMod.battleMessage).toBe(battleItems.battleMessage);
  });

  it("re-exports battle-start helpers reference-identically with zero cycles", () => {
    expect(battleResolve.CALM_HOOK).toBe(battleStart.CALM_HOOK);
    expect(battleResolve.afterCalm).toBe(battleStart.afterCalm);
    expect(battleResolve.startFormationBattle).toBe(battleStart.startFormationBattle);
    expect(battleResolve.startBattle).toBe(battleStart.startBattle);

    const resolveSrc = readFileSync("src/core/battle-resolve.ts", "utf8");
    const startSrc = readFileSync("src/core/battle-start.ts", "utf8");
    expect(resolveSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(startSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(startSrc).not.toMatch(/from\s+["']\.\/battle-resolve["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/battle-start.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports battle-formations-ops helpers reference-identically with zero cycles", () => {
    expect(battleFormationsData.battleFoes).toBe(battleFormationsOps.battleFoes);
    expect(battleFormationsData.activeFoeIndices).toBe(battleFormationsOps.activeFoeIndices);
    expect(battleFormationsData.activeTargetIndex).toBe(battleFormationsOps.activeTargetIndex);
    expect(battleFormationsData.cycleTargetIndex).toBe(battleFormationsOps.cycleTargetIndex);
    expect(battleFormationsData.allFoesSoothed).toBe(battleFormationsOps.allFoesSoothed);
    expect(battleFormationsData.commandTargetScope).toBe(battleFormationsOps.commandTargetScope);
    expect(battleFormationsData.foeCalmLimit).toBe(battleFormationsOps.foeCalmLimit);
    expect(battleFormationsData.applySkillToFoes).toBe(battleFormationsOps.applySkillToFoes);
    expect(battleFormationsData.applyFluteChorusToFoes).toBe(
      battleFormationsOps.applyFluteChorusToFoes,
    );
    expect(battleFormationsData.formationRewards).toBe(battleFormationsOps.formationRewards);
    expect(battleFormationsData.battleEnergyMax).toBe(battleFormationsOps.battleEnergyMax);
    expect(battleFormationsData.buildFormationBattle).toBe(
      battleFormationsOps.buildFormationBattle,
    );

    const dataSrc = readFileSync("src/core/battle-formations-data.ts", "utf8");
    const opsSrc = readFileSync("src/core/battle-formations-ops.ts", "utf8");
    expect(dataSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(opsSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(opsSrc).not.toMatch(/from\s+["']\.\/battle-formations-data["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/battle-formations-ops.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports battle-commands-assists helpers reference-identically with zero cycles", () => {
    expect(battleCommandsMod.totalTreatCount).toBe(battleCommandsAssistsMod.totalTreatCount);
    expect(battleCommandsMod.talkContent).toBe(battleCommandsAssistsMod.talkContent);
    expect(battleCommandsMod.calmLimit).toBe(battleCommandsAssistsMod.calmLimit);
    expect(battleCommandsMod.critterSideCommand).toBe(battleCommandsAssistsMod.critterSideCommand);
    expect(battleCommandsMod.fluteAssistKind).toBe(battleCommandsAssistsMod.fluteAssistKind);
    expect(battleCommandsMod.fluteAssistFriends).toBe(battleCommandsAssistsMod.fluteAssistFriends);
    expect(battleCommandsMod.fluteAssistView).toBe(battleCommandsAssistsMod.fluteAssistView);
    expect(battleCommandsMod.lassoAssistView).toBe(battleCommandsAssistsMod.lassoAssistView);
    expect(battleCommandsMod.treatTrayItems).toBe(battleCommandsAssistsMod.treatTrayItems);

    const commandsSrc = readFileSync("src/core/battle-commands.ts", "utf8");
    const assistsSrc = readFileSync("src/core/battle-commands-assists.ts", "utf8");
    expect(commandsSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(assistsSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(assistsSrc).not.toMatch(/from\s+["']\.\/battle-commands["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/battle-commands-assists.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports battle-formations-combo helpers reference-identically with zero cycles", () => {
    expect(battleFormations.resolveDualComboCheck).toBe(
      battleFormationsCombo.resolveDualComboCheck,
    );
    expect(battleFormations.creditBattlePartyXp).toBe(battleFormationsCombo.creditBattlePartyXp);
    expect(battleFormations.applyMultiFoeReward).toBe(battleFormationsCombo.applyMultiFoeReward);

    const formSrc = readFileSync("src/core/battle-formations.ts", "utf8");
    const comboSrc = readFileSync("src/core/battle-formations-combo.ts", "utf8");
    expect(formSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(comboSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(comboSrc).not.toMatch(/from\s+["']\.\/battle-formations["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/battle-formations-combo.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports battle-assists-talk stepTalkPhase reference-identically with zero cycles", () => {
    expect(battleAssistsMod.stepTalkPhase).toBe(battleAssistsTalkMod.stepTalkPhase);

    const assistsSrc = readFileSync("src/core/battle-assists.ts", "utf8");
    const talkSrc = readFileSync("src/core/battle-assists-talk.ts", "utf8");
    expect(assistsSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(talkSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(talkSrc).not.toMatch(/from\s+["']\.\/battle-assists["']/);
    expect(assistsSrc).toContain('from "./battle-assists-talk"');

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/battle-assists-talk.ts"));
    expect(matched?.name).toBe("core-engine");
  });
});
