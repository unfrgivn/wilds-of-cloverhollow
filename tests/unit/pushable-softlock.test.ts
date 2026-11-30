import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  blankInput,
  createState,
  DEFAULT_PUSHABLE_RADIUS,
  distance,
  PUSHABLE_CONFIRM_RANGE,
  PUSHABLE_RESET_EPSILON,
  pushablePosition,
  puzzleSolidPolygons,
  setInkVariables,
  soundCues,
  step,
  targetInteractable,
  targetPuzzleAction,
  validResolved,
  type Area,
  type Direction,
  type Point,
  type PushableDef,
  type State,
} from "../../src/core";

const { world } = loadContent();

const CARDINALS: readonly { name: Direction; dx: number; dy: number }[] = [
  { name: "right", dx: 1, dy: 0 },
  { name: "left", dx: -1, dy: 0 },
  { name: "down", dx: 0, dy: 1 },
  { name: "up", dx: 0, dy: -1 },
];

const CORNER_PAIRS: readonly [
  { name: Direction; dx: number; dy: number },
  { name: Direction; dx: number; dy: number },
][] = [
  [{ name: "down", dx: 0, dy: 1 }, { name: "right", dx: 1, dy: 0 }],
  [{ name: "down", dx: 0, dy: 1 }, { name: "left", dx: -1, dy: 0 }],
  [{ name: "up", dx: 0, dy: -1 }, { name: "right", dx: 1, dy: 0 }],
  [{ name: "up", dx: 0, dy: -1 }, { name: "left", dx: -1, dy: 0 }],
];

function solidAreaFor(area: Area, state: State, excludePushableId?: string): Area {
  return {
    ...area,
    blockers: [...area.blockers, ...puzzleSolidPolygons(world, state, area, excludePushableId)],
  };
}

function facingToward(from: Point, to: Point): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "down" : "up";
}

function makeBaseState(
  areaId: string,
  options?: {
    hasLasso?: boolean;
    hasFlute?: boolean;
    partyIds?: string[];
  },
): State {
  const area = world.areas[areaId];
  if (area === undefined) throw new Error(`missing area ${areaId}`);
  const spawnName = Object.keys(area.spawns)[0];
  if (spawnName === undefined) throw new Error(`missing spawn in ${areaId}`);
  const base = createState(world, { area: areaId, spawn: spawnName, seed: 1 });
  const ink = setInkVariables(base.ink, {
    has_lasso: options?.hasLasso ?? false,
    has_flute: options?.hasFlute ?? false,
    has_lantern: false,
  });
  const partyIds = options?.partyIds ?? [];
  const party = partyIds.map((id, idx) => ({
    id,
    xp: 360,
    x: base.player.x - (idx + 1) * 20,
    y: base.player.y,
    facing: base.facing,
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  }));
  const critters = { ...base.critters };
  for (const c of area.critters) critters[c.id] = "calm";
  return { ...base, ink, wild: [], critters, party };
}

function pushInDirection(
  area: Area,
  start: State,
  def: PushableDef,
  dir: { name: Direction; dx: number; dy: number },
): State {
  const pr = world.tunables.playerRadius;
  const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
  const pos = pushablePosition(area, start, def);
  const standDist = pr + radius + 2;
  const standPoint: Point = {
    x: pos.x - dir.dx * standDist,
    y: pos.y - dir.dy * standDist,
  };
  const solidFae = solidAreaFor(area, start);
  if (!validResolved(standPoint, solidFae, pr)) return start;

  let cur: State = {
    ...start,
    player: standPoint,
    facing: dir.name,
    previousInput: blankInput(),
  };

  if (def.slides === true) {
    // One push tick starts the slide, then let it glide to a full stop.
    cur = step(world, cur, { ...blankInput(), move: { x: dir.dx, y: dir.dy } }).state;
    for (let tick = 0; tick < 240; tick += 1) {
      if (cur.puzzleArea?.pushables?.[def.id]?.sliding === undefined) break;
      cur = step(world, cur, blankInput()).state;
    }
    return cur;
  }

  for (let tick = 0; tick < 45; tick += 1) {
    cur = step(world, cur, { ...blankInput(), move: { x: dir.dx, y: dir.dy } }).state;
  }
  return cur;
}

function findLegalStandNear(
  area: Area,
  state: State,
  target: Point,
  targetRadius: number,
  avoidHigherPriority = true,
): { point: Point; facing: Direction } | null {
  const pr = world.tunables.playerRadius;
  const solid = solidAreaFor(area, state);
  const radii = [pr + targetRadius + 2, pr + targetRadius + 10, pr + targetRadius + 20, 56, 68, 70];
  const angles = 24;
  for (const dist of radii) {
    if (dist > PUSHABLE_CONFIRM_RANGE - 1) continue;
    for (let i = 0; i < angles; i += 1) {
      const theta = (Math.PI * 2 * i) / angles;
      const candidate: Point = {
        x: target.x + Math.cos(theta) * dist,
        y: target.y + Math.sin(theta) * dist,
      };
      if (!validResolved(candidate, solid, pr)) continue;
      const primary = facingToward(candidate, target);
      if (!avoidHigherPriority) return { point: candidate, facing: primary };
      const facings: Direction[] = [primary, "up", "down", "left", "right"];
      for (const facing of facings) {
        const probe: State = { ...state, player: candidate, facing };
        if (targetInteractable(world, probe) !== undefined) continue;
        const action = targetPuzzleAction(world, probe);
        if (action?.kind === "reset-pushable") return { point: candidate, facing };
      }
    }
  }
  return null;
}

function areaHasUnsolvedGoals(area: Area, state: State): boolean {
  const goals = area.puzzles?.goals ?? [];
  return goals.length === 0 || goals.some((g) => state.puzzles?.[g.id] !== true);
}

describe("Pushable softlock recovery across all pushable puzzles", () => {
  const pushableAreas = Object.values(world.areas).filter(
    (area) => (area.puzzles?.pushables?.length ?? 0) > 0,
  );

  it("discovers all 11 pushable areas in the world", () => {
    expect(pushableAreas.length).toBe(11);
  });

  for (const area of pushableAreas) {
    for (const def of area.puzzles?.pushables ?? []) {
      it(
        `${area.id}/${def.id}: recovers from 4 cardinal and 4 corner pushes without lasso`,
        () => {
          const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
          const pr = world.tunables.playerRadius;
          const sequences: readonly (readonly { name: Direction; dx: number; dy: number }[])[] = [
            ...CARDINALS.map((d) => [d]),
            ...CORNER_PAIRS,
          ];

          let displacedCases = 0;
          for (const seq of sequences) {
            const label = seq.map((s) => s.name).join("+");
            let cur = makeBaseState(area.id, { hasLasso: false, hasFlute: false, partyIds: [] });
            for (const dir of seq) {
              cur = pushInDirection(area, cur, def, dir);
            }
            const pos = pushablePosition(area, cur, def);
            const displaced = distance(pos, def) > PUSHABLE_RESET_EPSILON;
            if (!displaced) continue;
            displacedCases += 1;

            // 1. Pushable stays legally inside walkable and clear of blockers.
            const pushSolid = solidAreaFor(area, cur, def.id);
            expect(
              validResolved(pos, pushSolid, radius),
              `${area.id}/${def.id} (${label}) landed illegally at (${pos.x},${pos.y})`,
            ).toBe(true);

            // If pushing solved every goal in the area, reset-pushable is cleanly hidden.
            if (!areaHasUnsolvedGoals(area, cur)) {
              const standAny = findLegalStandNear(area, cur, pos, radius, false);
              expect(standAny).not.toBeNull();
              if (standAny !== null) {
                const probe: State = { ...cur, player: standAny.point, facing: standAny.facing };
                expect(targetPuzzleAction(world, probe)).toBeUndefined();
              }
              continue;
            }

            // 2. Fae can legally stand in range and gets Reset even with has_lasso=false.
            const stand = findLegalStandNear(area, cur, pos, radius, true);
            expect(
              stand,
              `${area.id}/${def.id} (${label}) at (${pos.x},${pos.y}) has no legal Reset stand`,
            ).not.toBeNull();
            if (stand === null) continue;

            const ready: State = {
              ...cur,
              player: stand.point,
              facing: stand.facing,
              previousInput: blankInput(),
            };
            const action = targetPuzzleAction(world, ready);
            expect(action).toEqual({
              kind: "reset-pushable",
              id: def.id,
              point: { x: pos.x, y: pos.y },
              prompt: "Reset",
            });

            // 3. Confirming resets pushable to home, emits choice-select, keeps Fae legal.
            const after = step(world, ready, { ...blankInput(), confirm: true }).state;
            expect(pushablePosition(area, after, def)).toEqual({ x: def.x, y: def.y });
            expect(after.puzzleArea?.pushables?.[def.id]).toBeUndefined();
            expect(soundCues(ready, after, world)).toContain("choice-select");
            expect(validResolved(after.player, solidAreaFor(area, after), pr)).toBe(true);
          }

          expect(
            displacedCases,
            `${area.id}/${def.id} should be displaceable in at least one direction`,
          ).toBeGreaterThan(0);
        },
      );
    }
  }

  it(
    "cavern-resonance: resets trapped boulder-2 preserving boulder-1 & held plates, solves flow-2",
    () => {
    const area = world.areas["cavern-resonance"];
    expect(area).toBeDefined();
    if (area === undefined) return;
    const b1 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-1");
    const b2 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-2");
    expect(b1).toBeDefined();
    expect(b2).toBeDefined();
    if (b1 === undefined || b2 === undefined) return;

    let state = makeBaseState("cavern-resonance", {
      hasLasso: false,
      hasFlute: true,
      partyIds: ["jordan", "sue", "maddie"],
    });

    // Station all three companions on their required plates via real Confirm steps.
    const companionPlates = [
      { id: "resonance-plate-jordan", x: 350, y: 860, member: "jordan" },
      { id: "resonance-plate-sue", x: 430, y: 940, member: "sue" },
      { id: "resonance-plate-maddie", x: 510, y: 860, member: "maddie" },
    ];
    for (const plate of companionPlates) {
      state = {
        ...state,
        player: { x: plate.x, y: plate.y },
        previousInput: blankInput(),
      };
      expect(targetPuzzleAction(world, state)?.kind).toBe("hold-plate");
      state = step(world, state, { ...blankInput(), confirm: true }).state;
    }
    expect(state.puzzleArea?.heldPlates).toEqual({
      "resonance-plate-jordan": "jordan",
      "resonance-plate-sue": "sue",
      "resonance-plate-maddie": "maddie",
    });

    // Slide resonance-boulder-1 right onto resonance-flow-1 (920, 890).
    state = pushInDirection(area, state, b1, { name: "right", dx: 1, dy: 0 });
    expect(pushablePosition(area, state, b1)).toEqual({ x: 920, y: 890 });

    // Kick resonance-boulder-2 down to the bottom edge, then right into the bottom-right corner
    // flush against y = 1015 and resonance-waterfall-barrier (x = 1265).
    state = pushInDirection(area, state, b2, { name: "down", dx: 0, dy: 1 });
    state = pushInDirection(area, state, b2, { name: "right", dx: 1, dy: 0 });
    const trapped = pushablePosition(area, state, b2);
    expect(trapped.x).toBeGreaterThan(1235);
    expect(trapped.y).toBeGreaterThan(990);

    // Stand beside the trapped boulder (to its left), confirm Reset prompt appears.
    const standLeft = { x: trapped.x - 36, y: trapped.y };
    expect(validResolved(standLeft, solidAreaFor(area, state), world.tunables.playerRadius)).toBe(
      true,
    );
    const readyReset: State = {
      ...state,
      player: standLeft,
      facing: "right",
      previousInput: blankInput(),
    };
    const action = targetPuzzleAction(world, readyReset);
    expect(action).toEqual({
      kind: "reset-pushable",
      id: "resonance-boulder-2",
      point: { x: trapped.x, y: trapped.y },
      prompt: "Reset",
    });

    // Confirm Reset: returns only boulder-2 to (740, 965), preserves boulder-1 & heldPlates.
    const afterReset = step(world, readyReset, { ...blankInput(), confirm: true }).state;
    expect(pushablePosition(area, afterReset, b2)).toEqual({ x: 740, y: 965 });
    expect(pushablePosition(area, afterReset, b1)).toEqual({ x: 920, y: 890 });
    expect(afterReset.puzzleArea?.heldPlates).toEqual({
      "resonance-plate-jordan": "jordan",
      "resonance-plate-sue": "sue",
      "resonance-plate-maddie": "maddie",
    });
    expect(soundCues(readyReset, afterReset, world)).toContain("choice-select");

    // Push boulder-2 right from its home spot -> snaps onto resonance-flow-2 at (920, 965).
    const solvedFlow2 = pushInDirection(area, afterReset, b2, { name: "right", dx: 1, dy: 0 });
    expect(pushablePosition(area, solvedFlow2, b2)).toEqual({ x: 920, y: 965 });
    expect(pushablePosition(area, solvedFlow2, b1)).toEqual({ x: 920, y: 890 });
    },
  );

  it(
    "nudges Fae clear if standing on the home spot and clears overlapping pushables",
    () => {
    const area = world.areas["cavern-resonance"];
    expect(area).toBeDefined();
    if (area === undefined) return;
    const b1 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-1");
    const b2 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-2");
    expect(b1 && b2).toBeDefined();
    if (b1 === undefined || b2 === undefined) return;

    const base = makeBaseState("cavern-resonance");
    const pr = world.tunables.playerRadius;
    const r2 = b2.radius ?? DEFAULT_PUSHABLE_RADIUS;

    // Stand Fae directly on b2's home spot while b2 is displaced 48px right.
    const standingOnHome: State = {
      ...base,
      player: { x: b2.x, y: b2.y },
      facing: "right",
      previousInput: blankInput(),
      puzzleArea: {
        pushables: {
          [b2.id]: { x: b2.x + 48, y: b2.y },
        },
      },
    };
    expect(targetPuzzleAction(world, standingOnHome)?.kind).toBe("reset-pushable");
    const afterNudge = step(world, standingOnHome, { ...blankInput(), confirm: true }).state;
    expect(pushablePosition(area, afterNudge, b2)).toEqual({ x: b2.x, y: b2.y });
    expect(distance(afterNudge.player, b2)).toBeGreaterThanOrEqual(pr + r2 - 0.05);
    expect(validResolved(afterNudge.player, solidAreaFor(area, afterNudge), pr)).toBe(true);

    // Place b1 overlapping b2's home spot while b2 is displaced -> resetting b2 also resets b1
    // so the two pushables never overlap.
    const overlappingOther: State = {
      ...base,
      player: { x: 860, y: 965 },
      facing: "right",
      previousInput: blankInput(),
      puzzleArea: {
        pushables: {
          [b1.id]: { x: b2.x + 5, y: b2.y },
          [b2.id]: { x: 900, y: 965 },
        },
      },
    };
    expect(targetPuzzleAction(world, overlappingOther)?.id).toBe(b2.id);
    const afterOverlap = step(world, overlappingOther, { ...blankInput(), confirm: true }).state;
    expect(pushablePosition(area, afterOverlap, b2)).toEqual({ x: b2.x, y: b2.y });
    expect(pushablePosition(area, afterOverlap, b1)).toEqual({ x: b1.x, y: b1.y });
  });

  it("gives priority to hold-plate, rotate-mirror, and play-bell over reset-pushable", () => {
    // 1. hold-plate beats reset-pushable in pass.
    const passBase = makeBaseState("pass", { partyIds: ["jordan"] });
    const passNearPlate: State = {
      ...passBase,
      player: { x: 1175, y: 965 },
      facing: "down",
      puzzleArea: {
        pushables: { "pass-snowball": { x: 1175, y: 995 } },
      },
    };
    expect(targetPuzzleAction(world, passNearPlate)?.kind).toBe("hold-plate");

    // 2. rotate-mirror beats reset-pushable in greenhouse.
    const ghBase = makeBaseState("greenhouse");
    const ghNearMirror: State = {
      ...ghBase,
      player: { x: 505, y: 635 },
      facing: "right",
      puzzleArea: {
        pushables: { "greenhouse-beam-crate": { x: 485, y: 635 } },
      },
    };
    expect(targetPuzzleAction(world, ghNearMirror)?.kind).toBe("rotate-mirror");

    // 3. play-bell beats reset-pushable in cavern-resonance when has_flute=true.
    const resBase = makeBaseState("cavern-resonance", { hasFlute: true });
    const resNearBell: State = {
      ...resBase,
      player: { x: 1100, y: 915 },
      facing: "right",
      puzzleArea: {
        pushables: { "resonance-boulder-1": { x: 1080, y: 915 } },
      },
    };
    expect(targetPuzzleAction(world, resNearBell)?.kind).toBe("play-bell");
  });

  it(
    "hides reset-pushable while sliding, within epsilon of home, or once goals are solved",
    () => {
    const base = makeBaseState("cavern-resonance");

    // Mid-slide: hidden.
    const sliding: State = {
      ...base,
      player: { x: 800, y: 965 },
      facing: "right",
      puzzleArea: {
        pushables: {
          "resonance-boulder-2": { x: 830, y: 965, sliding: { dx: 1, dy: 0 } },
        },
      },
    };
    expect(targetPuzzleAction(world, sliding)).toBeUndefined();

    // Within PUSHABLE_RESET_EPSILON of home: hidden.
    const nearHome: State = {
      ...base,
      player: { x: 705, y: 965 },
      facing: "right",
      puzzleArea: {
        pushables: {
          "resonance-boulder-2": { x: 740 + PUSHABLE_RESET_EPSILON, y: 965 },
        },
      },
    };
    expect(targetPuzzleAction(world, nearHome)).toBeUndefined();

    // All area goals solved: hidden.
    const solved: State = {
      ...base,
      player: { x: 800, y: 965 },
      facing: "right",
      puzzles: {
        "cavern-resonance-party": true,
        "cavern-resonance-vault": true,
      },
      puzzleArea: {
        pushables: {
          "resonance-boulder-2": { x: 830, y: 965 },
        },
      },
    };
    expect(targetPuzzleAction(world, solved)).toBeUndefined();
  });
});
