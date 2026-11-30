import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseCritter,
  parsePartyMember,
  partyErrors,
  partyJoinErrors,
} from "../../../src/content/load";
import { parseScript } from "../../../src/content/script";
import {
  activeBattleActor,
  battleCommands,
  battleTurnRoster,
  battleView,
  blankInput,
  createInkState,
  createState,
  createStoryReader,
  distanceToPolygon,
  everyPropFootprint,
  faeBox,
  hiddenFraction,
  journalNotes,
  npcVisible,
  orderPartyContent,
  orderPartyIds,
  orderPartyMembers,
  parseSave,
  partySlots,
  pointInPolygon,
  runInk,
  sceneryArea,
  serializeSave,
  spawnParty,
  step,
  syncParty,
  targetInteractable,
  type ActionFrame,
  type Area,
  type Battle,
  type BattlePhase,
  type Fixture,
  type Grade,
  type Npc,
  type PartyMember,
  type Point,
  type State,
  type World,
} from "../../../src/core";
import {
  CHARACTER_POSE_ATLASES,
  extractDialogueTags,
  extractInkOutputTags,
  extractStoryKnotLineTags,
  parsePoseTags,
  selectBattleActorPose,
  selectFaeOverworldPose,
  selectPartyOverworldPose,
} from "../../../src/render/animation";
import { battleLayout } from "../../../src/render/battle-layout";
import { classifySnackTheater } from "../../../src/render/battle-vfx";
import {
  MADDIE_GROOM_START,
  MADDIE_IDLE_CYCLE_TICKS,
  MADDIE_NAP_START,
  MADDIE_STRETCH_START,
  maddieIdlePhase,
} from "../../../src/render/companions";
import {
  NEUTRAL_POSE,
  PAPER_FLIP_TICKS,
  isHorizontalFacing,
  paperFlipPose,
  stepPaperFlip,
} from "../../../src/render/motion";
import { computePartyFollowerTransform } from "../../../src/render/overworld-render";
import { compileStorySource } from "../../../tools/ink/compile";

const content = loadContent();
const world = content.world;
const tune = world.tunables.follow;
const none = blankInput();
const press = (frame: Partial<ActionFrame>): ActionFrame => ({ ...none, ...frame });
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fixtureFor(name: string): Fixture {
  const fixture = content.fixtures[name];
  if (fixture === undefined) throw new Error(`fixture ${name} missing`);
  return fixture;
}

function validFollowerPoint(targetWorld: World, state: State, point: Point): boolean {
  const area = targetWorld.areas[state.area];
  if (area === undefined) return false;
  const clear = tune.radius - 0.01;
  if (!pointInPolygon(point, area.walkable) || distanceToPolygon(point, area.walkable) < clear) {
    return false;
  }
  return sceneryArea(targetWorld, state.ink, area).blockers.every(
    (b) => !pointInPolygon(point, b) && distanceToPolygon(point, b) >= clear,
  );
}

function replay(
  targetWorld: World,
  fixture: Fixture,
  path: string,
  each?: (state: State) => void,
): State {
  let state = createState(targetWorld, fixture);
  for (const seg of parseScript(JSON.parse(readFileSync(path, "utf8")), path)) {
    for (let i = 0; i < seg.ticks; i += 1) {
      state = step(targetWorld, state, seg.frame).state;
      each?.(state);
    }
  }
  return state;
}

describe("party roster, follower compatibility, slots, and loader rules", () => {
  it("rosters Maddie, Sue, Jordan, and flute friends with complete critter command lines", () => {
    expect(Object.keys(world.party)).toEqual([
      "maddie",
      "sue",
      "jordan",
      "pond-pup",
      "acorn-squirrel",
      "ribbon-bunny",
    ]);
    expect(world.party.maddie?.command?.id).toBe("play");
    expect(world.party.sue?.command?.id).toBe("cast");
    expect(world.party.jordan?.command?.id).toBe("juggle");

    for (const critter of Object.values(world.critters)) {
      expect(Object.keys(critter.commands.friends)).toEqual(["play", "cast", "juggle"]);
      const castLines = critter.lines.friends.cast;
      const juggleLines = critter.lines.friends.juggle;
      if (!castLines || !juggleLines) throw new Error(`${critter.id} missing friend lines`);
      for (const grade of ["great", "good", "miss"] as const satisfies readonly Grade[]) {
        expect(castLines[grade], `${critter.id}.cast`).toMatch(/Sue/);
        expect(castLines[grade].toLowerCase(), `${critter.id}.cast`).not.toMatch(/hook/);
        expect(juggleLines[grade], `${critter.id}.juggle`).toMatch(/Jordan/);
      }
    }

    // Whole 6-member roster fits at every spawn of every area with zero-hidden Maddie slot
    const roster = Object.values(world.party);
    const maddie = world.party.maddie;
    if (!maddie) throw new Error("Maddie missing");
    for (const area of Object.values(world.areas)) {
      const solidArea: Area = {
        ...area,
        blockers: [...area.blockers, ...everyPropFootprint(area)],
      };
      for (const [name, spawn] of Object.entries(area.spawns)) {
        const slots = partySlots(area, spawn, tune, roster);
        expect(
          slots.length === roster.length && slots.every((s) => s.slot !== undefined),
          `${area.id}.${name}`,
        ).toBe(true);
        const mSlot = partySlots(solidArea, spawn, tune, [maddie])[0]?.slot;
        expect(mSlot, `${area.id}.${name} maddie slot`).toBeDefined();
        if (mSlot) expect(hiddenFraction(mSlot, maddie.box, spawn, faeBox)).toBe(0);
      }
    }
  });

  it("replays Maddie identically to recorded follower-ends and chains a second follower", () => {
    const rawEnds: unknown = JSON.parse(
      readFileSync("tests/unit/fixtures/follower-ends.json", "utf8"),
    );
    if (!isRecord(rawEnds)) throw new Error("follower-ends.json invalid");
    for (const [name, entry] of Object.entries(rawEnds)) {
      if (!isRecord(entry) || !isRecord(entry.follower) || !isRecord(entry.player)) {
        throw new Error(`bad follower-ends entry ${name}`);
      }
      const folder = name.split("/")[0] ?? "";
      const state = replay(world, fixtureFor(folder), join("tests/sim/scripts", name));
      const maddie = state.party[0];
      if (!maddie) throw new Error("Maddie missing");
      expect(state.tick, name).toBe(entry.tick);
      expect(state.area, name).toBe(entry.area);
      expect(maddie.id, name).toBe("maddie");
      expect(maddie.x, name).toBeCloseTo(Number(entry.follower.x), 9);
      expect(maddie.y, name).toBeCloseTo(Number(entry.follower.y), 9);
      expect(maddie.stillTicks, name).toBe(entry.follower.stillTicks);
      expect(maddie.trail.length, name).toBe(entry.follower.trail);
    }

    // Adding Sue does not move Maddie off her path and settles with <= 25% mutual overlap
    const script = "tests/sim/scripts/harness/harness-600.json";
    const sueFixture = { ...fixtureFor("harness"), party: ["maddie", "sue"] };
    let withSue = replay(world, sueFixture, script, (s) => {
      for (const m of s.party) expect(validFollowerPoint(world, s, m)).toBe(true);
    });
    for (let i = 0; i < 150; i += 1) withSue = step(world, withSue, none).state;
    const people = [
      { id: "fae", point: withSue.player, box: faeBox },
      ...withSue.party.map((m) => ({ id: m.id, point: m, box: world.party[m.id]!.box })),
    ];
    for (let i = 1; i < people.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        const a = people[j]!;
        const b = people[i]!;
        expect(hiddenFraction(b.point, b.box, a.point, a.box)).toBeLessThanOrEqual(0.25);
        expect(hiddenFraction(a.point, a.box, b.point, b.box)).toBeLessThanOrEqual(0.25);
      }
    }
  });

  it("enforces party loader rules for start/joins, join variables, and critter commands", () => {
    const valid = {
      id: "sue",
      name: "Sue",
      atlas: "assets/characters/sue/sue.json",
      box: { width: 50, height: 140 },
      walkCycleUnits: 126,
      sits: false,
      start: false,
      joins: "sue_joined",
      command: {
        id: "cast",
        label: "Cast",
        resting: "reeling in",
        check: {
          kind: "charge",
          waitTicks: 5,
          maxTicks: 60,
          targetTick: 20,
          greatWindow: 2,
          goodWindow: 5,
        },
      },
    };
    expect(() => parsePartyMember({ ...valid, start: true }, "t")).toThrow();
    expect(() => parsePartyMember({ ...valid, start: false, joins: null }, "t")).toThrow();
    const member = parsePartyMember(valid, "t");
    expect(partyJoinErrors({ sue: member }, () => undefined)).toEqual([
      "party sue: joins variable sue_joined is not declared",
    ]);

    const frogRaw: unknown = JSON.parse(JSON.stringify(world.critters.frog));
    if (!isRecord(frogRaw) || !isRecord(frogRaw.commands) || !isRecord(frogRaw.commands.friends)) {
      throw new Error("frog shape invalid");
    }
    delete frogRaw.commands.friends.cast;
    expect(partyErrors(world.party, { frog: parseCritter(frogRaw, "t") })).toContain(
      "critter frog: no commands.friends.cast",
    );
  });
});

describe("party ordering, per-member turns, Recover, and battle layout", () => {
  function commandBattle(party: string[], overrides: Partial<Battle> = {}): State {
    const base = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party });
    const critter = world.critters["fountain-frog"];
    if (!critter) throw new Error("fountain-frog missing");
    return {
      ...base,
      battle: {
        critterId: critter.id,
        den: null,
        entry: { ...base.player },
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
        feelings: [],
        answered: false,
        lanternPeek: false,
        turn: 1,
        actorIndex: 0,
        windUp: null,
        rewardSticker: null,
        phaseTicks: 0,
        ...overrides,
      },
    };
  }
  const pressConfirm = (state: State): State =>
    step(world, step(world, state, press({ confirm: true })).state, none).state;

  it("orders standing friends before pets and migrates legacy [maddie, sue] order", () => {
    expect(orderPartyIds(world, ["maddie", "pond-pup", "jordan", "sue"])).toEqual([
      "jordan",
      "sue",
      "maddie",
      "pond-pup",
    ]);
    expect(orderPartyContent(Object.values(world.party)).map((m) => m.id)).toEqual([
      "sue",
      "jordan",
      "maddie",
      "pond-pup",
      "acorn-squirrel",
      "ribbon-bunny",
    ]);

    const plaza = world.areas.plaza;
    const spawn = plaza?.spawns.fountain;
    if (!plaza || !spawn) throw new Error("plaza missing");
    const placed = spawnParty(world, createState(world, fixtureFor("plaza")).ink, plaza, spawn, [
      "maddie",
      "sue",
      "pond-pup",
      "jordan",
    ]);
    expect(placed.map((m) => m.id)).toEqual(["sue", "jordan", "maddie", "pond-pup"]);

    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["sue", "maddie"],
    });
    const [sue, maddie] = base.party;
    if (!sue || !maddie) throw new Error("party short");
    const legacy: State = { ...base, party: [maddie, sue] };
    expect(orderPartyMembers(world, legacy.party).map((m) => m.id)).toEqual(["sue", "maddie"]);
    const synced = syncParty(world, legacy);
    expect(synced.party.map((m) => m.id)).toEqual(["sue", "maddie"]);
    expect(syncParty(world, synced)).toBe(synced);
  });

  it("rotates battle turns, handles Recover/resting auto-select, and lays out columns", () => {
    let state = commandBattle(["maddie", "sue"]);
    expect(battleTurnRoster(world, state).map((m) => m.id)).toEqual(["fae", "sue", "maddie"]);
    expect(activeBattleActor(world, state).id).toBe("fae");
    expect(battleView(world, state)?.activeActor?.id).toBe("fae");
    expect(battleCommands(world, state).map((c) => c.id)).toEqual([
      "soothe",
      "recover",
      "snack",
      "run",
    ]);

    const nextTurn = (cur: State): State =>
      pressConfirm({
        ...cur,
        battle: { ...cur.battle!, phase: "burstResult", message: "", revealed: 0 },
      });
    state = nextTurn(state);
    expect(activeBattleActor(world, state).id).toBe("sue");
    expect(battleCommands(world, state)[0]?.id).toBe("cast");
    state = nextTurn(state);
    expect(activeBattleActor(world, state).id).toBe("maddie");
    expect(battleCommands(world, state)[0]?.id).toBe("play");
    state = nextTurn(state);
    expect(activeBattleActor(world, state).id).toBe("fae");

    // Recover restores +3 energy, clears own rest, ticks others
    const recovering = commandBattle(["maddie", "sue"], {
      actorIndex: 1,
      selected: 1,
      energy: 1,
      rest: { cast: 2, play: 2 },
    });
    const afterRecover = pressConfirm(pressConfirm(recovering));
    expect(afterRecover.battle?.energy).toBe(4);
    expect(afterRecover.battle?.rest).toEqual({ play: 1 });
    expect(classifySnackTheater(afterRecover.battle!)).toBe("none");

    // Resting signature command auto-selects Recover
    const rested = pressConfirm(
      commandBattle(["maddie", "sue"], {
        actorIndex: 0,
        phase: "burstResult",
        message: "",
        revealed: 0,
        rest: { cast: 1 },
      }),
    );
    expect(rested.battle?.selected).toBe(1);

    // Battle lineup: 1..4 vertical stagger, 5+ splits into two columns
    for (const [w, h, vw] of [
      [1280, 720, 1280],
      [874, 402, 1565.37],
    ] as const) {
      const solo = battleLayout(w, h, vw, 720, 145, 156, 0);
      expect(solo.fae.x).toBeCloseTo(w * 0.27, 4);
      const twoCol = battleLayout(w, h, vw, 720, 145, 156, 4);
      expect(twoCol.party).toHaveLength(4);
      expect(twoCol.party[2]?.x).toBeLessThan(twoCol.party[1]?.x ?? 0);
    }
  });
});

describe("Sue & Jordan recruitment and Pinecone Pass hamster clue", () => {
  it("joins Sue in place on dialogue close, hides her NPC, and round-trips save", () => {
    const knot = "=== sue_test ===\n~ sue_joined = true\nI'm coming! # speaker: Sue\n-> DONE\n";
    const mainInk = readFileSync("content/story/main.ink", "utf8");
    const compiled = compileStorySource(`${mainInk}\n${knot}`).story;
    const harness = world.areas.harness;
    if (!harness) throw new Error("harness missing");
    const sueNpc: Npc = {
      id: "sue",
      point: { x: 300, y: 420 },
      facing: "down",
      footprint: [
        [285, 410],
        [315, 410],
        [315, 430],
        [285, 430],
      ],
      knot: "sue_test",
      prompt: "Talk",
    };
    const testWorld: World = {
      ...world,
      story: compiled,
      storyVariable: createStoryReader(compiled),
      areas: { ...world.areas, harness: { ...harness, npcs: [...harness.npcs, sueNpc] } },
    };
    let state = createState(testWorld, fixtureFor("harness"));
    for (let i = 0; i < 300 && targetInteractable(testWorld, state)?.id !== "npc:sue"; i += 1) {
      state = step(testWorld, state, press({ move: { x: 0, y: -1 } })).state;
    }
    state = step(testWorld, step(testWorld, state, none).state, press({ confirm: true })).state;
    for (let i = 0; i < 600 && state.dialogue !== null; i += 1) {
      expect(state.party.map((m) => m.id)).toEqual(["maddie"]);
      state = step(testWorld, state, press({ confirm: i % 2 === 1 })).state;
    }
    expect(state.party.map((m) => m.id)).toEqual(["sue", "maddie"]);
    expect({ x: state.party[0]?.x, y: state.party[0]?.y }).toEqual(sueNpc.point);
    expect(npcVisible(testWorld, state, sueNpc)).toBe(false);
    expect(parseSave(serializeSave(state), createState(testWorld, fixtureFor("harness")))).toEqual(
      state,
    );
  });

  it("recruits Jordan on either choice and grants the lantern from the calm pass hamster", () => {
    const pass = world.areas.pass;
    const jordan = pass?.npcs.find((n) => n.id === "jordan");
    const den = pass?.recurring?.dens[0];
    if (!pass || !jordan || !den) throw new Error("pass/jordan/den missing");

    const talk = (start: State, pick: number): State => {
      let s = step(world, step(world, start, none).state, press({ confirm: true })).state;
      for (let i = 0; i < 600 && s.dialogue !== null; i += 1) {
        const d = s.dialogue;
        const frame =
          d.choices.length > 0 && d.revealed >= d.text.length
            ? press({ choose: pick })
            : press({ confirm: i % 2 === 1 });
        s = step(world, s, frame).state;
      }
      return s;
    };

    for (const choice of [0, 1]) {
      const start: State = {
        ...createState(world, { area: "pass", spawn: "bus", seed: 1, party: ["maddie", "sue"] }),
        player: { x: jordan.point.x, y: jordan.point.y + 45 },
        facing: "up",
      };
      const after = talk(start, choice);
      expect(after.party.map((m) => m.id)).toEqual(["sue", "jordan", "maddie"]);
      expect(world.storyVariable(after.ink, "jordan_joined")).toBe(true);
    }

    const basePass = createState(world, {
      area: "pass",
      spawn: "bus",
      seed: 1,
      party: ["maddie", "sue", "jordan"],
    });
    const hamster = basePass.wild.find((w) => w.den === 0);
    if (!hamster) throw new Error("pass hamster missing");
    const calmHamster: State = {
      ...basePass,
      player: { x: hamster.x, y: hamster.y + 45 },
      facing: "up",
      wild: basePass.wild.map((w) => (w.den === 0 ? { ...w, mood: "calm" } : w)),
    };
    const gifted = talk(calmHamster, 0);
    expect(world.storyVariable(gifted.ink, "has_lantern")).toBe(true);
    expect(journalNotes(world, gifted)[0]).toMatch(/lantern/i);
    expect(dist(jordan.point, den.point)).toBeGreaterThan(60);
  });
});

describe("companion idle phases, sprite poses, paper-flip, and pose atlases", () => {
  const makeMember = (id: string, overrides?: Partial<PartyMember>): PartyMember => ({
    id,
    xp: 0,
    x: 500,
    y: 500,
    facing: "left",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
    ...overrides,
  });

  it("cycles maddieIdlePhase and parses Ink # pose: tags with conditional fallback", () => {
    expect([
      MADDIE_STRETCH_START,
      MADDIE_GROOM_START,
      MADDIE_NAP_START,
      MADDIE_IDLE_CYCLE_TICKS,
    ]).toEqual([120, 180, 240, 420]);
    expect(maddieIdlePhase(NaN)).toBe("alert");
    expect(maddieIdlePhase(120)).toBe("stretch");
    expect(maddieIdlePhase(180)).toBe("groom");
    expect(maddieIdlePhase(240)).toBe("nap");
    expect(maddieIdlePhase(540)).toBe("stretch");

    expect(parsePoseTags(["pose: cheer", "pose: sue shock", "pose: unknown cheer"])).toEqual([
      { target: null, pose: "cheer" },
      { target: "sue", pose: "shock" },
    ]);
    expect(extractInkOutputTags("{bad")).toEqual([]);

    const compiled = compileStorySource(
      "VAR f = false\n=== k ===\nBest day! # speaker: Fae # pose: cheer\n" +
        "{f: secret | }\nNext.\n-> END\n",
    ).story;
    const res = runInk(compiled, createInkState(compiled, 7), { type: "start", knot: "k" });
    expect(extractStoryKnotLineTags(compiled, "k", res.line?.text ?? "")).toContain("pose: cheer");
    const tags = extractDialogueTags(
      { story: compiled },
      {
        ink: res.ink,
        dialogue: {
          knot: "k",
          speaker: "Fae",
          text: res.line?.text ?? "",
          revealed: 9,
          choices: [],
          selected: 0,
          ended: false,
        },
      },
    );
    expect(parsePoseTags(tags)).toEqual([{ target: null, pose: "cheer" }]);
  });

  it("selects overworld/battle poses, drives paper-flip, and checks 5 pose atlases", () => {
    const plaza = createState(world, fixtureFor("plaza"));
    expect(
      selectFaeOverworldPose({
        world,
        state: { ...plaza, lantern: true },
        facing: "right",
        walkFrameCount: 6,
        walkCycleUnits: 120,
        activeRest: false,
        activePet: false,
      }),
    ).toEqual({ animation: "pose_tool_lantern", frame: 0, mirror: true });

    expect(
      selectPartyOverworldPose({
        world,
        state: plaza,
        member: makeMember("maddie", { stillTicks: 300 }),
        facing: "right",
        activeRest: false,
        beingPetted: false,
      }),
    ).toEqual({ animation: "pose_nap", frame: 0, mirror: true });

    expect(
      selectPartyOverworldPose({
        world,
        state: plaza,
        member: makeMember("sue"),
        facing: "right",
        activeRest: true,
        beingPetted: false,
      }),
    ).toEqual({ animation: "pose_sit", frame: 0, mirror: true });

    const transform = computePartyFollowerTransform(
      makeMember("maddie", { facing: "right", stillTicks: 260 }),
      world.party.maddie!,
      plaza,
      0,
      { x: 500, y: 500 },
      null,
      0.3,
      true,
      tune,
      null,
      () => 1,
      { paperFlipPose: paperFlipPose(4, true), worldStory: world.story },
    );
    expect(transform.animation).toBe("pose_nap");
    expect(Math.abs(transform.scaleX)).toBeLessThan(0.2);

    const victoryBattle: Battle = {
      critterId: "frog",
      den: null,
      entry: { x: 0, y: 0 },
      phase: "soothed" satisfies BattlePhase,
      message: "",
      revealed: 0,
      selected: 0,
      command: null,
      energy: 3,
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
    };
    expect(selectBattleActorPose("fae", victoryBattle)).toEqual({
      animation: "pose_cheer",
      mirror: false,
    });
    expect(selectBattleActorPose("maddie", victoryBattle)).toEqual({
      animation: "pose_cheer",
      mirror: true,
    });
    expect(selectBattleActorPose("fae", { ...victoryBattle, phase: "command" })).toBeNull();

    // Paper-flip turn state machine
    expect(PAPER_FLIP_TICKS).toBe(8);
    expect(isHorizontalFacing("left")).toBe(true);
    expect(isHorizontalFacing("up")).toBe(false);
    const left = stepPaperFlip(undefined, "left", 10);
    expect(stepPaperFlip(stepPaperFlip(left, "down", 13), "right", 14)).toEqual({
      facing: "right",
      startTick: 14,
    });
    expect(paperFlipPose(4, true).scaleX).toBeCloseTo(0.16, 5);
    expect(paperFlipPose(4, false)).toEqual(NEUTRAL_POSE);

    // On-disk pose atlases
    expect(Object.keys(CHARACTER_POSE_ATLASES).sort()).toEqual([
      "fae",
      "jordan",
      "maddie",
      "milo",
      "sue",
    ]);
    for (const relPath of Object.values(CHARACTER_POSE_ATLASES)) {
      const parsed: unknown = JSON.parse(readFileSync(join("public", relPath), "utf8"));
      expect(isRecord(parsed) && isRecord(parsed.frames) && isRecord(parsed.animations)).toBe(true);
    }
  });
});
