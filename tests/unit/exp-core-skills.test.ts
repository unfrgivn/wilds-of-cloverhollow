import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { parseAreaPuzzles } from "../../src/content/puzzle-parsers";
import {
  applyPuzzleConfirm,
  availableHoldCompanion,
  battleCommands,
  battleMemberVitals,
  battleView,
  blankInput,
  createState,
  evaluatePartySkillBook,
  evaluatePuzzleGoals,
  isPressurePlateActive,
  learnedSkillsForActor,
  newlyLearnedSkills,
  rollAttackGrade,
  skillById,
  startFormationBattle,
  step,
  targetPuzzleAction,
  tracePrismBeams,
  type Area,
  type AreaPuzzles,
  type Battle,
  type Grade,
  type PartyMember,
  type PressurePlateDef,
  type State,
} from "../../src/core";
import {
  LANTERN_BEAM_COLOR,
  SOLAR_BEAM_COLOR,
  prismBeamColor,
} from "../../src/render/puzzles-render";

const content = loadContent();
const world = content.world;
const blank = blankInput();

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeMember(id: string, x: number, y: number, xp = 0): PartyMember {
  return {
    id,
    x,
    y,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [{ x, y }],
    xp,
  };
}

function makeSyntheticArea(puzzles: AreaPuzzles): Area {
  return {
    id: "test-grotto",
    name: "Test Grotto",
    width: 800,
    height: 600,
    walkable: [[40, 40], [760, 40], [760, 560], [40, 560]],
    blockers: [],
    glows: [],
    triggers: [],
    interactables: [],
    critters: [],
    npcs: [],
    props: [],
    atlases: [],
    spawns: { start: { x: 200, y: 300, facing: "right" } },
    puzzles,
  };
}

function makePuzzleState(
  area: Area,
  options?: {
    player?: { x: number; y: number };
    party?: PartyMember[];
    lantern?: boolean;
    heldPlates?: Record<string, string>;
  },
): State {
  const fixture = content.fixtures.plaza;
  if (fixture === undefined) throw new Error("plaza fixture missing");
  const base = createState(world, { ...fixture, party: [] });
  return {
    ...base,
    area: area.id,
    player: options?.player ?? { x: 200, y: 300 },
    facing: "right",
    party: options?.party ?? [],
    lantern: options?.lantern ?? false,
    puzzleArea: options?.heldPlates === undefined ? undefined : { heldPlates: options.heldPlates },
  };
}

function xpForLevel(level: number): number {
  return world.levels.thresholds[level - 1] ?? 0;
}

function makeTier3BattleState(actorIndex: number, foeIds: string[] = ["frog", "crab"]): State {
  const fixture = content.fixtures.plaza;
  if (fixture === undefined) throw new Error("plaza fixture missing");
  const base = createState(world, { ...fixture, party: ["maddie", "sue", "jordan"] });
  const lv12Xp = xpForLevel(12);
  const leveled: State = {
    ...base,
    xp: lv12Xp,
    magic: 6,
    party: base.party.map((member) => ({ ...member, xp: lv12Xp, magic: 6 })),
  };
  const formation = startFormationBattle(world, leveled, foeIds, "instant");
  const battle: Battle = {
    ...formation,
    phase: "command",
    message: "Ready!",
    revealed: 6,
    actorIndex,
    feelings: [],
    windUp: null,
    rest: {},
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

function findSeedForGrade(state: State, target: Grade): number {
  const battle = state.battle;
  if (battle === null) throw new Error("expected battle");
  for (let seed = 1; seed < 5000; seed += 1) {
    const [grade] = rollAttackGrade(world, { ...state, rng: seed }, battle, false);
    if (grade === target) return seed;
  }
  throw new Error(`no attack seed found for grade ${target}`);
}

function pickSkillWithGrade(state: State, skillId: string, grade: Grade): State {
  const view = battleView(world, state);
  const idx = view?.skillTray?.items.findIndex((item) => item.id === skillId) ?? -1;
  expect(idx).toBeGreaterThanOrEqual(0);
  const seed = findSeedForGrade(state, grade);
  return tick({ ...state, rng: seed }, { choose: idx });
}

describe("Milestone 335: Strict companion plates, solar prisms & Tier-3 skills", () => {
  it("parses and validates requiredCompanion and minPartySize cleanly", () => {
    const parsed = parseAreaPuzzles(
      {
        plates: [
          {
            id: "sue-winch",
            x: 240,
            y: 300,
            companionHold: true,
            requiredCompanion: "sue",
          },
          {
            id: "maddie-pad",
            x: 360,
            y: 300,
            companionHold: true,
            preferredCompanion: "maddie",
          },
        ],
        goals: [
          {
            id: "grotto-lock",
            requirePlates: ["sue-winch", "maddie-pad"],
            minPartySize: 2,
            inkVariable: "bay_trail_open",
            rewardCoins: 15,
          },
          {
            id: "party-check-only",
            minPartySize: 3,
          },
        ],
      },
      "test-grotto.json",
    );

    expect(parsed?.plates?.[0]?.requiredCompanion).toBe("sue");
    expect(parsed?.plates?.[1]?.preferredCompanion).toBe("maddie");
    expect(parsed?.goals?.[0]?.minPartySize).toBe(2);
    expect(parsed?.goals?.[1]?.minPartySize).toBe(3);

    expect(() =>
      parseAreaPuzzles(
        { plates: [{ id: "bad", x: 100, y: 100, companionHold: true, requiredCompanion: "" }] },
        "bad.json",
      ),
    ).toThrow(/requiredCompanion/);

    expect(() =>
      parseAreaPuzzles(
        { goals: [{ id: "bad-zero", minPartySize: 0 }] },
        "bad.json",
      ),
    ).toThrow(/minPartySize/);

    expect(() =>
      parseAreaPuzzles(
        { goals: [{ id: "bad-float", minPartySize: 1.5 }] },
        "bad.json",
      ),
    ).toThrow(/minPartySize/);
  });

  it("enforces strict requiredCompanion locks while preserving preferredCompanion fallback", () => {
    const suePlate: PressurePlateDef = {
      id: "sue-winch",
      x: 240,
      y: 300,
      companionHold: true,
      requiredCompanion: "sue",
      preferredCompanion: "maddie",
    };
    const prefPlate: PressurePlateDef = {
      id: "maddie-pad",
      x: 380,
      y: 300,
      companionHold: true,
      preferredCompanion: "jordan",
    };
    const area = makeSyntheticArea({
      plates: [suePlate, prefPlate],
      pushables: [{ id: "crate-1", kind: "crate", x: 240, y: 300 }],
    });
    const customWorld = { ...world, areas: { ...world.areas, [area.id]: area } };

    // Maddie alone cannot hold Sue's strict plate (no fallback despite preferredCompanion).
    const maddieOnly = makePuzzleState(area, {
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 240, 300)],
    });
    expect(availableHoldCompanion(maddieOnly, suePlate)).toBeUndefined();
    expect(targetPuzzleAction(customWorld, maddieOnly)).toBeUndefined();
    // Fae, Maddie, and a crate sitting directly on sue-winch never activate it.
    expect(isPressurePlateActive(area, maddieOnly, suePlate)).toBe(false);

    // Preferred plate without Jordan still falls back to Maddie (backwards-compatible).
    expect(availableHoldCompanion(maddieOnly, prefPlate)?.id).toBe("maddie");

    // With Sue in party: strict plate picks Sue and ignores Maddie.
    const withSue = makePuzzleState(area, {
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 180, 300), makeMember("sue", 240, 300)],
    });
    // Trailing Sue standing near companionHold plate does not satisfy it until stationed via Hold.
    expect(isPressurePlateActive(area, withSue, suePlate)).toBe(false);
    expect(availableHoldCompanion(withSue, suePlate)?.id).toBe("sue");
    const holdAction = targetPuzzleAction(customWorld, withSue);
    expect(holdAction?.kind).toBe("hold-plate");
    if (holdAction === undefined) throw new Error("expected hold-plate action");

    const held = applyPuzzleConfirm(customWorld, area, withSue, blank, holdAction);
    expect(held.puzzleArea?.heldPlates?.["sue-winch"]).toBe("sue");
    expect(isPressurePlateActive(area, held, suePlate)).toBe(true);

    // If Sue is already holding another plate, requiredCompanion does not fall back to Maddie.
    const sueBusy = makePuzzleState(area, {
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 180, 300), makeMember("sue", 380, 300)],
      heldPlates: { "maddie-pad": "sue" },
    });
    expect(availableHoldCompanion(sueBusy, suePlate)).toBeUndefined();

    // Call Back releases Sue from the plate cleanly.
    const releaseAction = targetPuzzleAction(customWorld, held);
    expect(releaseAction?.kind).toBe("release-plate");
    if (releaseAction === undefined) throw new Error("expected release-plate action");
    const released = applyPuzzleConfirm(customWorld, area, held, blank, releaseAction);
    expect(released.puzzleArea?.heldPlates).toBeUndefined();
    expect(isPressurePlateActive(area, released, suePlate)).toBe(false);
  });

  it("gates PuzzleGoalDef completion on minPartySize", () => {
    const area = makeSyntheticArea({
      plates: [{ id: "gate-plate", x: 240, y: 300 }],
      goals: [
        {
          id: "trio-gate",
          requirePlates: ["gate-plate"],
          minPartySize: 2,
          rewardCoins: 12,
        },
      ],
    });
    const customWorld = { ...world, areas: { ...world.areas, [area.id]: area } };

    // Plate is pressed by Fae, but only 1 companion is in state.party (< minPartySize 2).
    const duoState = makePuzzleState(area, {
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 180, 300)],
    });
    const blocked = evaluatePuzzleGoals(customWorld, area, duoState);
    expect(blocked.puzzles?.["trio-gate"]).toBeUndefined();
    expect(blocked.coins).toBe(duoState.coins);

    // With 2 companions in state.party (Fae + Maddie + Sue), the gate solves and pays out.
    const trioState = makePuzzleState(area, {
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 180, 300), makeMember("sue", 150, 300)],
    });
    const solved = evaluatePuzzleGoals(customWorld, area, trioState);
    expect(solved.puzzles?.["trio-gate"]).toBe(true);
    expect(solved.coins).toBe(trioState.coins + 12);
  });

  it("distinguishes sunlight prisms (golden-amber) from Blacklight Lantern prisms (violet)", () => {
    const area = makeSyntheticArea({
      emitters: [
        { id: "sun-beam", x: 120, y: 200, direction: "right", requiresLantern: false },
        { id: "uv-beam", x: 120, y: 360, direction: "right", requiresLantern: true },
      ],
      receivers: [
        { id: "sun-recv", x: 420, y: 200 },
        { id: "uv-recv", x: 420, y: 360 },
      ],
    });

    // Lantern OFF: sunlight beam shines and energizes sun-recv; lantern emitter stays dark.
    const daylight = makePuzzleState(area, { player: { x: 140, y: 360 }, lantern: false });
    const dayTrace = tracePrismBeams(area, daylight);
    expect(dayTrace.activeEmitters).toEqual(["sun-beam"]);
    expect(dayTrace.energizedReceivers).toEqual(["sun-recv"]);
    expect(dayTrace.segments).toHaveLength(1);
    expect(dayTrace.segments[0]?.requiresLantern).toBe(false);
    expect(prismBeamColor(dayTrace.segments[0] ?? {})).toBe(SOLAR_BEAM_COLOR);
    expect(prismBeamColor({ requiresLantern: false }, 0xc299ff)).toBe(SOLAR_BEAM_COLOR);

    // Lantern ON near UV emitter: both shine with distinct solar vs lavender-violet colors.
    const blacklight = makePuzzleState(area, { player: { x: 140, y: 360 }, lantern: true });
    const uvTrace = tracePrismBeams(area, blacklight);
    expect(uvTrace.activeEmitters).toEqual(["sun-beam", "uv-beam"]);
    expect(uvTrace.energizedReceivers).toEqual(["sun-recv", "uv-recv"]);
    const solarSeg = uvTrace.segments.find((s) => s.requiresLantern === false);
    const lanternSeg = uvTrace.segments.find((s) => s.requiresLantern === true);
    expect(solarSeg).toBeDefined();
    expect(lanternSeg).toBeDefined();
    expect(prismBeamColor(solarSeg ?? {}, LANTERN_BEAM_COLOR)).toBe(SOLAR_BEAM_COLOR);
    expect(prismBeamColor(lanternSeg ?? {}, LANTERN_BEAM_COLOR)).toBe(LANTERN_BEAM_COLOR);
    expect(SOLAR_BEAM_COLOR).not.toBe(LANTERN_BEAM_COLOR);
  });

  it("loads and executes all 4 Tier-3 Lv 9-12 party skills in real battles", () => {
    const tier3: readonly {
      id: string;
      actorId: "fae" | "maddie" | "sue" | "jordan";
      label: string;
      level: number;
      actorIdx: number;
    }[] = [
      { id: "skill:prism-lullaby", actorId: "fae", label: "Prism Lullaby", level: 9, actorIdx: 0 },
      { id: "skill:sunbeam-nap", actorId: "maddie", label: "Sunbeam Nap", level: 10, actorIdx: 3 },
      {
        id: "skill:bubble-reef-chorus",
        actorId: "sue",
        label: "Bubble Reef Chorus",
        level: 11,
        actorIdx: 1,
      },
      {
        id: "skill:trailblazer-campfire",
        actorId: "jordan",
        label: "Trailblazer Campfire",
        level: 12,
        actorIdx: 2,
      },
    ];

    for (const spec of tier3) {
      const def = skillById(world, spec.id);
      expect(def).toBeDefined();
      expect(def?.actorId).toBe(spec.actorId);
      expect(def?.label).toBe(spec.label);
      expect(def?.unlockLevel).toBe(spec.level);
      expect(def?.targetScope).toBe("all");
      expect(def?.kind).toBe("spell");
      expect(
        learnedSkillsForActor(world, spec.actorId, spec.level - 1).some((s) => s.id === spec.id),
      ).toBe(false);
      expect(newlyLearnedSkills(world, spec.actorId, spec.level - 1, spec.level).some(
        (s) => s.id === spec.id,
      )).toBe(true);
    }

    // Full party at Lv 12 unlocks all 20 skills across Fae, Maddie, Sue, and Jordan.
    const fullPartyState: Pick<State, "xp" | "party"> = {
      xp: xpForLevel(12),
      party: [
        makeMember("maddie", 0, 0, xpForLevel(12)),
        makeMember("sue", 0, 0, xpForLevel(12)),
        makeMember("jordan", 0, 0, xpForLevel(12)),
      ],
    };
    const book = evaluatePartySkillBook(world, fullPartyState);
    expect(book.totalSkills).toBe(20);
    expect(book.learnedTotal).toBe(20);

    // Execute every Tier-3 skill for real through step() on a 2-foe battle (Great & Miss).
    for (const spec of tier3) {
      const start = makeTier3BattleState(spec.actorIdx, ["frog", "crab"]);
      if (start.battle === null) throw new Error("expected battle");
      const mpBefore = battleMemberVitals(world, start, start.battle, spec.actorId).magic;
      const tray = openSkillsTray(start);

      const great = pickSkillWithGrade(tray, spec.id, "great");
      expect(great.battle?.foes?.every((foe) => foe.calm > 0)).toBe(true);
      if (great.battle === null) throw new Error("expected battle after great");
      expect(battleMemberVitals(world, great, great.battle, spec.actorId).magic).toBe(mpBefore - 3);
      if (spec.id === "skill:prism-lullaby" || spec.id === "skill:sunbeam-nap") {
        expect(great.battle.statuses?.sleepy).toBe(2);
      }

      const miss = pickSkillWithGrade(tray, spec.id, "miss");
      if (miss.battle === null) throw new Error("expected battle after miss");
      expect(battleMemberVitals(world, miss, miss.battle, spec.actorId).magic).toBe(mpBefore - 2);
    }

    // Verify Bubble Reef Chorus pops an active wind-up feeling bubble on hit (even non-matching).
    const sueStart = makeTier3BattleState(1, ["frog", "crab"]);
    const windUp: NonNullable<Battle["windUp"]> = {
      feelings: ["zoomy", "grumpy"],
      popped: [false, false],
      left: 2,
    };
    const withBubble: State = {
      ...sueStart,
      battle: sueStart.battle === null ? null : {
        ...sueStart.battle,
        windUp,
        foes: sueStart.battle.foes?.map((foe, idx) => (idx === 0 ? { ...foe, windUp } : foe)),
      },
    };
    const popped = pickSkillWithGrade(
      openSkillsTray(withBubble),
      "skill:bubble-reef-chorus",
      "great",
    );
    expect(popped.battle?.foes?.[0]?.windUp?.popped).toEqual([true, false]);
  });

  it("keeps all touched src/ files strictly within architecture line-count budgets", () => {
    expect(lineCount("src/core/puzzles-prism.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/core/puzzles-queries.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/content/puzzle-parsers.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/content/skill-parsers.ts")).toBeLessThanOrEqual(600);
    expect(lineCount("src/render/puzzles-render.ts")).toBeLessThan(560);
    expect(lineCount("src/render/puzzles-render-fx.ts")).toBeLessThan(560);
  });
});
