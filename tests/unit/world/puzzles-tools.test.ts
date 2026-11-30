import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseAreaPuzzles,
  parsePartyMember,
  partyErrors,
  storyTagErrors,
} from "../../../src/content/load";
import { parsePropCatalogue } from "../../../src/content/props";
import {
  FLUTE_KNOT,
  SANDBOX_DIG_DURATION,
  SANDBOX_MAX_PAID_DIGS,
  SEESAW_HOP_TICKS,
  SEESAW_SEAT_OFFSET_X,
  SLIDE_DURATION,
  STAR_GEM_VARIABLES,
  SWING_MIN_AMPLITUDE,
  applyPuzzleConfirm,
  availableFishToTrade,
  availableHoldCompanion,
  availableStarScraps,
  battleCommands,
  battleParty,
  battleView,
  binocularsVistaCamera,
  blankInput,
  createState,
  distance,
  distanceToPolygon,
  evaluatePuzzleGoals,
  feelingsOn,
  isPressurePlateActive,
  isPuzzleSolved,
  isSteppingStoneGroupLit,
  journalNotes,
  mirrorOrientation,
  parseSave,
  pickSeesawPartner,
  pointInPolygon,
  presentCritters,
  propCovers,
  propState,
  propStateName,
  pushablePosition,
  reflectDirection,
  rotateOrientation,
  sandboxTreasureRoll,
  seesawPose,
  serializeSave,
  setInkVariables,
  slideRiderPose,
  soundCues,
  stableHash,
  starGemsFound,
  startDialogue,
  step,
  swingSeatPose,
  targetInteractable,
  targetPlaygroundProp,
  targetPuzzleAction,
  tracePrismBeams,
  type ActionFrame,
  type Area,
  type AreaPuzzles,
  type Battle,
  type Direction,
  type PartyMember,
  type Point,
  type PressurePlateDef,
  type PrismOrientation,
  type State,
  type Wild,
} from "../../../src/core";
import { createInkState, inkVariable, runInk, type InkFacts } from "../../../src/core/ink";
import {
  combineInputFrames,
  gamepadFrame,
  GamepadLatch,
  type StandardGamepad,
} from "../../../src/platform/gamepad";
import {
  BEACH_BALL_HOME,
  BEACH_BALL_SANDBOX,
  PEBBLE_SKIP_DURATION,
  PEBBLE_SKIP_SPOTS,
  SANCTUARY_HOP_DURATION,
  SANCTUARY_HOP_STYLES,
  SCENIC_REST_SPOTS,
  createBeachBallState,
  createPebbleSkip,
  findNearbySanctuaryCritter,
  findPebbleSkipSpot,
  findSanctuaryCritterByKnot,
  sanctuaryCritterHopPose,
  scenicBenchChatter,
  scenicBenchZoom,
  shopBellForAreaEntry,
  stepBeachBall,
  stepPebbleSkip,
} from "../../../src/render/micro-delights";
import { NEUTRAL_POSE } from "../../../src/render/motion";
import {
  computePlaygroundEntityOverrides,
  resolvePlaygroundVista,
} from "../../../src/render/playground-render";
import {
  LANTERN_BEAM_COLOR,
  SOLAR_BEAM_COLOR,
  prismBeamColor,
} from "../../../src/render/puzzles-render";

const { world, fixtures } = loadContent();
const story = world.story;
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function areaFor(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

function makeState(
  area: string,
  spawn: string,
  overrides?: {
    player?: Point;
    facing?: Direction;
    party?: string[];
    variables?: Record<string, boolean>;
    lantern?: boolean;
    coins?: number;
    snacks?: number;
  },
): State {
  const base = createState(world, {
    area,
    spawn,
    seed: 7,
    ...(overrides?.party === undefined ? {} : { party: overrides.party }),
    ...(overrides?.variables === undefined ? {} : { variables: overrides.variables }),
  });
  return {
    ...base,
    ...(overrides?.player === undefined ? {} : { player: overrides.player }),
    ...(overrides?.facing === undefined ? {} : { facing: overrides.facing }),
    ...(overrides?.lantern === undefined ? {} : { lantern: overrides.lantern }),
    ...(overrides?.coins === undefined ? {} : { coins: overrides.coins }),
    ...(overrides?.snacks === undefined ? {} : { snacks: overrides.snacks }),
  };
}

function walkTicks(state: State, move: Point, ticks: number): State {
  let cur = state;
  for (let i = 0; i < ticks; i += 1) cur = step(world, cur, press({ move })).state;
  return cur;
}

function tapNote(state: State, note: Direction): { state: State; cues: string[] } {
  const move: Point =
    note === "up"
      ? { x: 0, y: -1 }
      : note === "down"
        ? { x: 0, y: 1 }
        : note === "left"
          ? { x: -1, y: 0 }
          : { x: 1, y: 0 };
  const pressed = step(world, state, press({ move })).state;
  const cues = soundCues(state, pressed, world);
  return { state: step(world, pressed, none).state, cues };
}

function playInk(
  ink: string,
  knot: string,
  choices: number[] = [],
  facts: InkFacts = { calmed: {}, coins: 0, snacks: 0, prizes: [], plushesLeft: 0, tickets: 0 },
): { lines: string[]; tags: string[][]; choices: string[][]; ink: string } {
  const lines: string[] = [];
  const tags: string[][] = [];
  const offered: string[][] = [];
  let res = runInk(story, ink, { type: "start", knot }, facts);
  let cursor = 0;
  for (let i = 0; i < 60; i += 1) {
    if (res.line !== null) {
      lines.push(res.line.text);
      tags.push(res.line.tags);
    }
    if (res.choices.length > 0) offered.push(res.choices);
    if (res.ended) break;
    res =
      res.choices.length > 0
        ? runInk(story, res.ink, { type: "choose", index: choices[cursor++] ?? 0 }, facts)
        : runInk(story, res.ink, { type: "next" }, facts);
  }
  return { lines, tags, choices: offered, ink: res.ink };
}

function playKnotState(
  initial: State,
  knot: string,
  choices: number[] = [],
): { state: State; lines: string[]; choiceSets: string[][]; sounds: string[] } {
  let state = startDialogue(world, initial, knot);
  const lines: string[] = [];
  const choiceSets: string[][] = [];
  const sounds: string[] = [];
  const queue = [...choices];
  let lastText = "";
  for (let tick = 0; tick < 800 && state.dialogue !== null; tick += 1) {
    const d = state.dialogue;
    if (d.text !== lastText && d.text.length > 0) {
      lines.push(d.text);
      lastText = d.text;
    }
    if (d.sound !== undefined && sounds.at(-1) !== d.sound) sounds.push(d.sound);
    if (d.revealed < d.text.length) {
      state = step(world, state, press({ confirm: tick % 2 === 1 })).state;
      continue;
    }
    if (d.choices.length > 0) {
      choiceSets.push([...d.choices]);
      const pick = queue.shift();
      if (pick === undefined) break;
      const before = state;
      state = step(world, state, press({ choose: pick })).state;
      if (state.dialogue?.text === before.dialogue?.text) lastText = "";
      continue;
    }
    state = step(world, state, press({ confirm: tick % 2 === 1 })).state;
  }
  return { state, lines, choiceSets, sounds };
}

function runDialogueByMatcher(
  initial: State,
  knot: string,
  matchers: readonly RegExp[] = [],
): { state: State; lines: string[] } {
  let state = startDialogue(world, initial, knot);
  const lines: string[] = [];
  let idx = 0;
  let last = "";
  for (let guard = 0; guard < 120 && state.dialogue !== null; guard += 1) {
    const d = state.dialogue;
    if (d.text !== last && d.text.length > 0) {
      lines.push(d.text);
      last = d.text;
    }
    if (d.revealed < d.text.length) {
      state = step(world, step(world, state, press({ confirm: true })).state, none).state;
      continue;
    }
    if (d.choices.length > 0) {
      const matcher = matchers[idx];
      let target = 0;
      if (matcher !== undefined) {
        target = d.choices.findIndex((text) => matcher.test(text));
        if (target < 0) throw new Error(`Choice ${matcher} missing in ${knot}`);
        idx += 1;
      }
      while (state.dialogue !== null && state.dialogue.selected !== target) {
        const dir = target > state.dialogue.selected ? 1 : -1;
        const moved = step(world, state, press({ move: { x: 0, y: dir } })).state;
        state = step(world, moved, none).state;
      }
      state = step(world, step(world, state, press({ confirm: true })).state, none).state;
      continue;
    }
    state = step(world, step(world, state, press({ confirm: true })).state, none).state;
  }
  return { state, lines };
}

describe("spatial puzzles: pushables, sliding, plates, prisms, lasso, lantern, flute", () => {
  it("pushes crates, slides snowballs, holds & recalls companions, and saves cleanly", () => {
    const idle = walkTicks(makeState("gym", "door"), { x: 0, y: 0 }, 10);
    expect(idle.puzzleArea).toBeUndefined();
    const idle2 = walkTicks(makeState("gym", "door"), { x: 0, y: 0 }, 10);
    expect(stableHash(idle)).toBe(stableHash(idle2));

    // Gym crate + plate + lasso lever
    const gym = areaFor("gym");
    const crate = gym.puzzles?.pushables?.[0];
    const plate = gym.puzzles?.plates?.[0];
    if (!crate || !plate) throw new Error("gym puzzles missing");
    let gymState = makeState("gym", "door", {
      player: { x: 1005, y: 640 },
      facing: "left",
      variables: { has_lasso: true },
    });
    gymState = walkTicks(gymState, { x: -1, y: 0 }, 30);
    expect(isPressurePlateActive(gym, gymState, plate)).toBe(true);
    const coinsBefore = gymState.coins;
    const pulled = step(
      world,
      { ...gymState, player: { x: 610, y: 520 }, facing: "up", previousInput: none },
      press({ lasso: true }),
    ).state;
    expect(isPuzzleSolved(world, pulled, "gym-supply-puzzle")).toBe(true);
    expect(pulled.coins).toBe(coinsBefore + 10);

    // Pass snowball slide + companion hold + recall
    const pass = areaFor("pass");
    const snowball = pass.puzzles?.pushables?.[0];
    const snowPlate = pass.puzzles?.plates?.find((p) => p.id === "pass-plate-snow");
    const jordanPlate = pass.puzzles?.plates?.find((p) => p.id === "pass-plate-jordan");
    if (!snowball || !snowPlate || !jordanPlate) throw new Error("pass puzzles missing");

    let passState = makeState("pass", "bus", {
      player: { x: 1140, y: 965 },
      facing: "right",
      party: ["sue", "jordan", "maddie"],
      variables: { sue_joined: true, jordan_joined: true },
    });
    expect(targetPuzzleAction(world, passState)?.kind).toBe("hold-plate");
    passState = step(world, passState, press({ confirm: true })).state;
    expect(passState.puzzleArea?.heldPlates?.["pass-plate-jordan"]).toBe("jordan");

    passState = {
      ...passState,
      player: { x: 1126, y: 1005 },
      facing: "right",
      previousInput: none,
    };
    passState = step(world, passState, press({ move: { x: 1, y: 0 } })).state;
    passState = walkTicks(passState, { x: 0, y: 0 }, 20);
    expect(pushablePosition(pass, passState, snowball)).toEqual({ x: snowPlate.x, y: snowPlate.y });
    expect(isPuzzleSolved(world, passState, "pass-snowball-coop")).toBe(true);

    const recalled = step(
      world,
      { ...passState, player: { x: 1140, y: 965 }, facing: "right", previousInput: none },
      press({ confirm: true }),
    ).state;
    expect(recalled.puzzleArea?.heldPlates).toBeUndefined();

    // Save strips transient puzzleArea while preserving permanent puzzles
    const fresh = createState(world, fixtures["new-game"]!);
    const withTransient: State = {
      ...fresh,
      puzzles: { "cavern-prism": true },
      puzzleArea: { pulledLevers: ["gym-lever"] },
    };
    const restored = parseSave(serializeSave(withTransient), fresh);
    expect(restored?.puzzleArea).toBeUndefined();
    expect(restored?.puzzles).toEqual({ "cavern-prism": true });
    expect(
      parseSave(JSON.stringify({ version: 10, state: { ...fresh, puzzles: ["bad"] } }), fresh),
    ).toBeNull();
  });

  it("enforces strict companion plates, minPartySize gates, and solar vs UV prism beams", () => {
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
    const makeArea = (puzzles: AreaPuzzles): Area => ({
      id: "test-grotto",
      name: "Test Grotto",
      width: 800,
      height: 600,
      walkable: [
        [40, 40],
        [760, 40],
        [760, 560],
        [40, 560],
      ],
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
    });
    const makeMember = (id: string, x: number, y: number): PartyMember => ({
      id,
      x,
      y,
      facing: "down",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [{ x, y }],
      xp: 0,
    });
    const area = makeArea({
      plates: [suePlate, prefPlate],
      goals: [{ id: "trio", requirePlates: ["sue-winch"], minPartySize: 2, rewardCoins: 12 }],
      emitters: [
        { id: "sun", x: 120, y: 200, direction: "right", requiresLantern: false },
        { id: "uv", x: 120, y: 360, direction: "right", requiresLantern: true },
      ],
      receivers: [
        { id: "sun-r", x: 420, y: 200 },
        { id: "uv-r", x: 420, y: 360 },
      ],
    });
    const customWorld = { ...world, areas: { ...world.areas, [area.id]: area } };
    const base = createState(world, { ...fixtures.plaza!, party: [] });

    const maddieOnly: State = {
      ...base,
      area: area.id,
      player: { x: 240, y: 300 },
      party: [makeMember("maddie", 240, 300)],
    };
    expect(availableHoldCompanion(maddieOnly, suePlate)).toBeUndefined();
    expect(availableHoldCompanion(maddieOnly, prefPlate)?.id).toBe("maddie");
    expect(isPressurePlateActive(area, maddieOnly, suePlate)).toBe(false);

    const withSue: State = {
      ...maddieOnly,
      party: [makeMember("maddie", 180, 300), makeMember("sue", 240, 300)],
    };
    const action = targetPuzzleAction(customWorld, withSue);
    expect(action?.kind).toBe("hold-plate");
    if (!action) throw new Error("expected hold-plate");
    const held = applyPuzzleConfirm(customWorld, area, withSue, none, action);
    expect(held.puzzleArea?.heldPlates?.["sue-winch"]).toBe("sue");
    const solved = evaluatePuzzleGoals(customWorld, area, held);
    expect(solved.puzzles?.trio).toBe(true);
    expect(solved.coins).toBe(withSue.coins + 12);

    // Solar vs Blacklight prism beams
    const dayTrace = tracePrismBeams(area, {
      ...base,
      area: area.id,
      player: { x: 140, y: 360 },
      lantern: false,
    });
    expect(dayTrace.activeEmitters).toEqual(["sun"]);
    expect(dayTrace.energizedReceivers).toEqual(["sun-r"]);
    expect(prismBeamColor(dayTrace.segments[0] ?? {})).toBe(SOLAR_BEAM_COLOR);
    const uvTrace = tracePrismBeams(area, {
      ...base,
      area: area.id,
      player: { x: 140, y: 360 },
      lantern: true,
    });
    expect(uvTrace.energizedReceivers).toEqual(["sun-r", "uv-r"]);
    expect(SOLAR_BEAM_COLOR).not.toBe(LANTERN_BEAM_COLOR);

    // Mirror rotation & reflection symmetry
    const cycle: PrismOrientation[] = ["ne", "se", "sw", "nw"];
    expect(cycle.map(rotateOrientation)).toEqual(["se", "sw", "nw", "ne"]);
    expect(reflectDirection("down", "ne")).toBe("right");
    expect(reflectDirection("left", "ne")).toBe("up");
    expect(reflectDirection("up", "ne")).toBeNull();
    expect(reflectDirection("down", "nw")).toBe("left");

    // Crystal Cavern prism puzzle + Ink parity
    const cavern = areaFor("cavern");
    const m1 = cavern.puzzles?.mirrors?.find((m) => m.id === "cavern-mirror-1");
    const m2 = cavern.puzzles?.mirrors?.find((m) => m.id === "cavern-mirror-2");
    if (!m1 || !m2) throw new Error("cavern mirrors missing");
    let cav = makeState("cavern", "entrance", {
      player: { x: 680, y: 875 },
      facing: "right",
      variables: { has_lantern: true, has_lasso: true },
    });
    cav = step(world, step(world, cav, press({ confirm: true })).state, none).state;
    cav = step(world, step(world, cav, press({ confirm: true })).state, none).state;
    expect(mirrorOrientation(cavern, cav, m1)).toBe("nw");
    cav = step(
      world,
      { ...cav, player: { x: 720, y: 850 }, facing: "up", previousInput: none },
      press({ lasso: true }),
    ).state;
    expect(mirrorOrientation(cavern, cav, m2)).toBe("se");
    const near = {
      ...walkTicks(cav, { x: 0, y: 0 }, 15),
      player: { x: 600, y: 875 },
      previousInput: none,
    };
    cav = step(world, near, press({ lantern: true })).state;
    expect(isPuzzleSolved(world, cav, "cavern-prism")).toBe(true);
    expect(world.storyVariable(cav.ink, "cavern_bridge_lit")).toBe(true);

    // Parser validation
    expect(() => parseAreaPuzzles([], "bad.json")).toThrow();
    expect(() =>
      parseAreaPuzzles({ goals: [{ id: "g", minPartySize: 0 }] }, "bad.json"),
    ).toThrow(/minPartySize/);
  });

  it("handles lasso swings, lantern stone nudges, flute wheel, and Misty Path seal", () => {
    const trail = areaFor("trail");
    const stones = trail.puzzles?.steppingStones?.[0];
    if (!stones) throw new Error("trail stones missing");

    // Lasso swing across Cliffside Trail + open-air miss cleanup
    let swing = makeState("trail", "pass", {
      player: { x: 925, y: 240 },
      facing: "right",
      party: ["sue", "maddie"],
      variables: { has_lasso: true, sue_joined: true },
    });
    swing = step(world, swing, press({ lasso: true })).state;
    expect(swing.puzzleArea?.lasso?.kind).toBe("swing");
    swing = walkTicks(swing, { x: 0, y: 0 }, 16);
    expect(distance(swing.player, { x: 1105, y: 255 })).toBeLessThan(12);

    let miss = step(
      world,
      makeState("plaza", "fountain", { facing: "right", variables: { has_lasso: true } }),
      press({ lasso: true }),
    ).state;
    expect(miss.puzzleArea?.lasso?.kind).toBe("miss");
    miss = walkTicks(miss, { x: 0, y: 0 }, 12);
    expect(miss.puzzleArea).toBeUndefined();

    // Stepping stones safety nudge when lantern switched OFF mid-gap
    let dark = makeState("trail", "pass", {
      player: { x: 960, y: 330 },
      facing: "right",
      variables: { has_lantern: true },
    });
    let lit = step(world, dark, press({ lantern: true })).state;
    lit = walkTicks(step(world, lit, none).state, { x: 1, y: 0 }, 22);
    expect(pointInPolygon(lit.player, stones.gapPolygon)).toBe(true);
    const nudged = step(world, lit, press({ lantern: true })).state;
    expect(pointInPolygon(nudged.player, stones.gapPolygon)).toBe(false);
    expect(distanceToPolygon(nudged.player, stones.gapPolygon)).toBeGreaterThanOrEqual(
      world.tunables.playerRadius - 0.05,
    );

    // Harmony Flute Wheel in Whispering Woods (wrong reset + right chord) + FLUTE_KNOT away
    const away = makeState("woods", "pass", {
      player: { x: 400, y: 635 },
      variables: { has_flute: true },
    });
    expect(step(world, away, press({ flute: true })).state.dialogue?.knot).toBe(FLUTE_KNOT);

    let bell = makeState("woods", "pass", {
      player: { x: 340, y: 810 },
      facing: "up",
      variables: { has_flute: true },
    });
    bell = step(world, step(world, bell, press({ flute: true })).state, none).state;
    for (const note of ["up", "up", "up"] as const) bell = tapNote(bell, note).state;
    expect(bell.puzzleArea?.fluteWheel?.status).toBe("wrong");
    bell = walkTicks(bell, { x: 0, y: 0 }, 24);
    expect(bell.puzzleArea?.fluteWheel?.status).toBe("listening");
    bell = tapNote(tapNote(bell, "up").state, "down").state;
    bell = step(world, bell, press({ choose: 1 })).state;
    expect(isPuzzleSolved(world, bell, "woods-vine-harmony")).toBe(true);

    // Misty Path 3-tool seal unlocks root-entry and clears puzzleArea on transition
    let mist = makeState("mist", "field", {
      player: { x: 340, y: 575 },
      facing: "right",
      variables: {
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        clubhouse_claimed: true,
        fridge_fixed: true,
        garden_planted: true,
        hollow_crest_awakened: true,
      },
    });
    mist = { ...mist, critters: { ...mist.critters, "moon-owl": "calm" } };
    mist = step(world, mist, press({ lantern: true })).state;
    mist = walkTicks(step(world, mist, none).state, { x: 1, y: 0 }, 35);
    expect(world.storyVariable(mist.ink, "found_mist_way")).toBe(true);
    mist = step(
      world,
      { ...mist, player: { x: 760, y: 580 }, facing: "right", previousInput: none },
      press({ lasso: true }),
    ).state;
    expect(world.storyVariable(mist.ink, "rope_bridge")).toBe(true);
    mist = step(
      world,
      { ...mist, player: { x: 1275, y: 555 }, facing: "up", previousInput: none },
      press({ flute: true }),
    ).state;
    mist = step(world, mist, none).state;
    for (const note of ["up", "right", "left"] as const) mist = tapNote(mist, note).state;
    expect(world.storyVariable(mist.ink, "seal_open")).toBe(true);
  });
});

describe("blacklight lantern, lasso spots, flute friends, and Star Gems", () => {
  it("toggles lantern only after Jordan lends it and gates glowing secrets", () => {
    const pass = areaFor("pass");
    const locked = makeState("pass", "bus", { player: { x: 700, y: 650 } });
    expect(step(world, locked, press({ lantern: true })).state.lantern).toBe(false);

    let unlocked = makeState("pass", "bus", {
      player: { x: 700, y: 650 },
      variables: { has_lantern: true },
    });
    unlocked = step(world, unlocked, press({ lantern: true })).state;
    expect(unlocked.lantern).toBe(true);
    expect(step(world, { ...unlocked, journalOpen: true }, press({ lantern: true })).state.lantern)
      .toBe(true);

    const noteGlow = pass.glows.find((g) => g.id === "lift-note");
    if (!noteGlow) throw new Error("lift-note missing");
    const nearNote = makeState("pass", "bus", {
      player: { x: noteGlow.point.x, y: noteGlow.point.y + 40 },
      facing: "up",
      variables: { has_lantern: true },
    });
    expect(targetInteractable(world, nearNote)?.id).not.toBe("glow:lift-note");
    expect(targetInteractable(world, { ...nearNote, lantern: true })?.id).toBe("glow:lift-note");
  });

  it("handles Coach Ash's lasso spots, hidden prop states, and rewards", () => {
    const fresh = createInkState(story, 1);
    const pupCalm: InkFacts = {
      calmed: { "gym-pup": true },
      coins: 0,
      snacks: 0,
      prizes: [],
      plushesLeft: 0,
      tickets: 0,
    };
    const withLasso = playInk(
      playInk(playInk(fresh, "coach", [0], pupCalm).ink, "hoop", [], pupCalm).ink,
      "coach",
      [],
      pupCalm,
    ).ink;
    expect(inkVariable(story, withLasso, "has_lasso")).toBe(true);

    // Kite, bottle, and scarf props are hidden before lasso, shown after, and hidden once taken
    const propName = (area: string, id: string, ink: string): string => {
      const prop = areaFor(area).props.find((p) => p.id === id);
      if (!prop) throw new Error(`missing ${id}`);
      return propStateName(world, ink, prop);
    };
    expect([
      propName("park", "kite", fresh),
      propName("bay", "bottle", fresh),
      propName("pass", "scarf", fresh),
    ]).toEqual(["default", "default", "default"]);
    expect([
      propName("park", "kite", withLasso),
      propName("bay", "bottle", withLasso),
      propName("pass", "scarf", withLasso),
    ]).toEqual(["stuck", "bobbing", "stuck"]);

    const kite = areaFor("park").props.find((p) => p.id === "kite");
    if (!kite) throw new Error("kite missing");
    const body = { width: 40, height: 140 };
    expect(propCovers(propState(world, fresh, kite), { x: 1015, y: 470 }, body)).toBe(0);
    expect(
      propCovers(propState(world, withLasso, kite), { x: 1015, y: 470 }, body),
    ).toBeGreaterThan(0);

    const kiteDown = playInk(withLasso, "tower", [0]);
    expect(inkVariable(story, kiteDown.ink, "kite_down")).toBe(true);
    const rosieReturned = playInk(playInk(kiteDown.ink, "rosie").ink, "rosie");
    expect(rosieReturned.tags.flat()).toContain("gift: coins 6");

    const mapFound = playInk(withLasso, "dock_end", [0]);
    const dug = playInk(mapFound.ink, "palms", [0]);
    expect(dug.tags.flat()).toContain("gift: coins 20");

    const scarfDown = playInk(withLasso, "ski_lift", [0]);
    const cocoa = playInk(scarfDown.ink, "cocoa_stand");
    expect(cocoa.tags.flat()).toContain("gift: snack 1");

    expect(() =>
      parsePropCatalogue(
        {
          atlases: [],
          props: {
            kite: {
              canopy: false,
              painted: false,
              home: [0, 0],
              states: { default: { hidden: true } },
            },
          },
        },
        "bad.json",
      ),
    ).toThrow(/never there/);
  });

  it("befriends Pond Pup, Squirrel, and Bunny and runs flute battle assists", () => {
    const fresh = createInkState(story, 1);
    const withFlute = playInk(fresh, "xylophone", [0, 1, 3, 0], {
      calmed: { "music-bird": true },
      coins: 0,
      snacks: 0,
      prizes: [],
      plushesLeft: 0,
      tickets: 0,
    }).ink;

    const snackFacts: InkFacts = {
      calmed: {},
      coins: 0,
      snacks: 1,
      prizes: [],
      plushesLeft: 0,
      tickets: 0,
    };
    const metPup = playInk(withFlute, "pup_calm").ink;
    const pupFriend = playInk(metPup, "pup_calm", [0, 0], snackFacts).ink;
    expect(inkVariable(story, pupFriend, "pup_friend")).toBe(true);

    const metSq = playInk(pupFriend, "squirrel_calm").ink;
    const bothFriends = playInk(metSq, "squirrel_calm", [0, 0], snackFacts).ink;
    expect(inkVariable(story, bothFriends, "squirrel_friend")).toBe(true);

    // Calling Pond Pup steps calm wild pup out of the area; sits battles out
    const inPark = makeState("park", "plaza-path", { party: ["maddie", "sue"] });
    const at = { x: inPark.player.x + 120, y: inPark.player.y - 60 };
    const wildPup: Wild = {
      kind: "pup",
      den: 0,
      mood: "calm",
      ...at,
      target: at,
      pauseTicks: 0,
      cooldownTicks: 0,
      facing: "down",
      moving: false,
      notice: 0,
    };
    const calledPark = playKnotState(
      { ...inPark, ink: bothFriends, wild: [wildPup] },
      "flute",
      [0],
    ).state;
    expect(calledPark.party.some((m) => m.id === "pond-pup")).toBe(true);
    expect(calledPark.wild).toEqual([]);
    expect(presentCritters(world, calledPark)).toEqual([]);

    const maddie = inPark.party.find((m) => m.id === "maddie");
    if (!maddie) throw new Error("maddie missing");
    expect(
      battleParty(world, [
        maddie,
        { ...maddie, id: "pond-pup" },
        { ...maddie, id: "acorn-squirrel" },
      ]).map((m) => m.id),
    ).toEqual(["maddie"]);
    expect(feelingsOn(world, { ...inPark, party: [maddie, { ...maddie, id: "pond-pup" }] })).toBe(
      false,
    );

    // Pond fetch (+12 coins) and oak knothole (+3 snacks)
    const pupAlong = playInk(bothFriends, "flute", [0]).ink;
    expect(playInk(pupAlong, "pond", [0]).tags.flat()).toContain("gift: coins 12");
    const sqAlong = playInk(bothFriends, "flute", [1]).ink;
    expect(playInk(sqAlong, "oak_knothole", [0]).tags.flat()).toContain("gift: snack 3");

    // Ribbon Bunny battle assist (+15 calm, +1 sparkle; all 3 combined)
    const gull = world.critters.gull;
    if (!gull) throw new Error("gull missing");
    const baseBattleState = makeState("plaza", "fountain", {
      party: ["maddie", "sue"],
      variables: { has_flute: true, pup_friend: true, squirrel_friend: true, bunny_friend: true },
    });
    const battle: Battle = {
      critterId: "gull",
      den: null,
      entry: baseBattleState.player,
      phase: "command",
      calm: 10,
      energy: 4,
      sparkle: 0,
      selected: 0,
      command: null,
      turn: 1,
      rest: {},
      message: gull.lines.command,
      revealed: gull.lines.command.length,
      check: null,
      feelings: ["zoomy", "zoomy"],
      answered: false,
      lanternPeek: false,
      windUp: null,
      lastGrade: null,
      rewardSticker: null,
      phaseTicks: 0,
    };
    const battleState: State = { ...baseBattleState, battle };
    expect(battleView(world, battleState)?.fluteAssist?.kind).toBe("all");
    const assisted = step(world, battleState, press({ flute: true })).state;
    expect(assisted.battle?.calm).toBe(50);
    expect(assisted.battle?.energy).toBe(5);
    expect(assisted.battle?.burstSoften).toBe(1);
    expect(assisted.battle?.sparkle).toBe(1);

    // Content & gamepad input checks
    expect(storyTagErrors(["gift: coins 12", "feed: snack 1"], {})).toEqual([]);
    expect(storyTagErrors(["feed: snack 0"], {})).toEqual(['invalid feed tag "feed: snack 0"']);
    const ghost = parsePartyMember(
      {
        id: "pup",
        name: "Pup",
        atlas: "a.json",
        box: { width: 40, height: 50 },
        walkCycleUnits: 84,
        sits: true,
        start: false,
        joins: "pup_with_me",
        flute: true,
        befriended: "pup_friend",
        critter: "ghost",
        command: null,
      },
      "pup.json",
    );
    expect(partyErrors({ [ghost.id]: ghost }, world.critters)).toEqual([
      "party pup: no critter ghost",
    ]);

    const pad: StandardGamepad = {
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 5, value: i === 5 ? 1 : 0 })),
    };
    expect(gamepadFrame([pad]).flute).toBe(true);
    expect(combineInputFrames(none, none, gamepadFrame([pad])).flute).toBe(true);
    const latch = new GamepadLatch();
    latch.update(press({ flute: true }));
    latch.update(none);
    expect(latch.frame().flute).toBe(true);
    expect(latch.frame().flute).toBeUndefined();
  });

  it("collects all 7 Star Gems and awards Barnaby's 3-gem and 7-gem milestones", () => {
    const fresh = createState(world, fixtures["new-game"]!);
    expect(STAR_GEM_VARIABLES).toHaveLength(7);
    expect(starGemsFound(world, fresh)).toEqual({ found: 0, total: 7 });

    const withAllHelpers: State = {
      ...fresh,
      ink: setInkVariables(fresh.ink, {
        pup_with_me: true,
        bunny_with_me: true,
        squirrel_with_me: true,
        has_lasso: true,
      }),
    };
    const knots = [
      ["park_gem", "gem_park"],
      ["bay_gem", "gem_bay"],
      ["trail_gem", "gem_trail"],
      ["pass_gem", "gem_pass"],
      ["cavern_gem", "gem_cavern"],
      ["woods_gem", "gem_woods"],
      ["hills_gem", "gem_hills"],
    ] as const;
    for (const [knot, flag] of knots) {
      const res = playKnotState(withAllHelpers, knot, [0]);
      expect(world.storyVariable(res.state.ink, flag), knot).toBe(true);
      expect(res.state.coins, knot).toBe(5);
      expect(res.lines.join(" ").toLowerCase()).not.toContain("milo");
    }

    const allGems: State = {
      ...fresh,
      ink: setInkVariables(fresh.ink, {
        gem_park: true,
        gem_bay: true,
        gem_trail: true,
        gem_pass: true,
        gem_cavern: true,
        gem_woods: true,
        gem_hills: true,
        has_chest: true,
      }),
    };
    expect(starGemsFound(world, allGems)).toEqual({ found: 7, total: 7 });
    const barnaby = playKnotState(allGems, "barnaby");
    expect(world.storyVariable(barnaby.state.ink, "gem_reward_all")).toBe(true);
    expect(barnaby.state.coins).toBe(50);
    expect(journalNotes(world, barnaby.state).some((n) => n.includes("Rainbow Star Geode"))).toBe(
      true,
    );
  });
});

describe("playground, east road micro-puzzles, errands, and micro-delights", () => {
  it("runs swing, slide, seesaw, sandbox digs, and vista binoculars with save stripping", () => {
    const pg = areaFor("playground");
    const swing = pg.playground?.find((p) => p.id === "park-swing");
    const slide = pg.playground?.find((p) => p.id === "park-slide");
    const seesaw = pg.playground?.find((p) => p.id === "park-seesaw");
    const sandbox = areaFor("bay").playground?.find((p) => p.id === "bay-sandbox");
    const bino = areaFor("pass").playground?.find((p) => p.id === "pass-binoculars");
    if (!swing || !slide || !seesaw || !sandbox || !bino) {
      throw new Error("playground defs missing");
    }

    // Swing mount, pump, coast, render overrides, dismount
    let s = makeState("playground", "plaza-path", {
      player: { x: swing.x, y: swing.y + 34 },
      facing: "up",
      party: ["maddie", "sue"],
    });
    expect(targetPlaygroundProp(world, s)?.prompt).toBe("Swing");
    s = step(world, s, press({ confirm: true })).state;
    s = step(world, step(world, s, none).state, press({ confirm: true })).state;
    const active = s.playground?.active;
    expect(active?.kind).toBe("swing");
    if (active?.kind === "swing") {
      expect(swingSeatPose(swing, active.tick, active.amplitude).lift).toBeGreaterThanOrEqual(10);
    }
    expect(computePlaygroundEntityOverrides(pg, s, false)?.fae?.pose).toBe("sit");
    const coasted = walkTicks(s, { x: 0, y: 0 }, 300);
    if (coasted.playground?.active?.kind === "swing") {
      expect(coasted.playground.active.amplitude).toBeCloseTo(SWING_MIN_AMPLITUDE, 3);
    }
    expect(step(world, coasted, press({ cancel: true })).state.playground).toBeUndefined();

    // Slide full lifecycle
    let sl = step(
      world,
      makeState("playground", "plaza-path", {
        player: { x: slide.x - 24, y: slide.y + 12 },
        facing: "right",
      }),
      press({ confirm: true }),
    ).state;
    const phases = new Set<string>();
    for (let i = 0; i < SLIDE_DURATION + 4 && sl.playground?.active !== undefined; i += 1) {
      sl = step(world, sl, none).state;
      if (sl.playground?.active?.kind === "slide") {
        phases.add(slideRiderPose(slide, sl.playground.active.tick, SLIDE_DURATION).phase);
      }
    }
    expect([...phases]).toEqual(expect.arrayContaining(["climb", "crest", "swoosh", "land"]));

    // Seesaw auto-board, partner hop, bounce, dismount
    let ss = makeState("playground", "plaza-path", {
      player: { x: seesaw.x - SEESAW_SEAT_OFFSET_X - 24, y: seesaw.y },
      facing: "right",
      party: ["maddie", "sue", "jordan"],
    });
    for (let i = 0; i < 15 && ss.playground?.active === undefined; i += 1) {
      ss = step(world, ss, press({ move: { x: 1, y: 0 } })).state;
    }
    expect(ss.playground?.active?.kind).toBe("seesaw");
    if (ss.playground?.active?.kind === "seesaw") {
      expect(seesawPose(seesaw, ss.playground.active).partnerHopping).toBe(true);
    }
    ss = walkTicks(ss, { x: 0, y: 0 }, SEESAW_HOP_TICKS + 4);
    ss = step(world, ss, press({ confirm: true })).state;
    expect(new Set([0, 1, 2].map((t) => pickSeesawPartner(ss.party, t)?.id)).size).toBe(3);
    expect(step(world, ss, press({ cancel: true })).state.playground?.active).toBeUndefined();

    // Seeded sandbox digs + vista binoculars + transient save strip
    expect(sandboxTreasureRoll(0.8, sandbox.id, SANDBOX_MAX_PAID_DIGS).coins).toBe(0);
    let dig = step(
      world,
      makeState("bay", "plaza-road", { player: { x: sandbox.x, y: sandbox.y + 30 } }),
      press({ confirm: true }),
    ).state;
    dig = walkTicks(dig, { x: 0, y: 0 }, SANDBOX_DIG_DURATION + 2);
    expect(dig.coins).toBeGreaterThanOrEqual(3);

    let peek = step(
      world,
      makeState("pass", "bus", { player: { x: bino.x, y: bino.y + 30 } }),
      press({ confirm: true }),
    ).state;
    peek = walkTicks(peek, { x: 0, y: 0 }, 50);
    expect(resolvePlaygroundVista(peek, peek.player, false)?.zoom).toBeLessThan(0.95);
    expect(resolvePlaygroundVista(peek, peek.player, true)?.zoom).toBe(1);
    if (peek.playground?.active?.kind === "binoculars") {
      const cam = binocularsVistaCamera(peek.playground.active, peek.player, false);
      expect(cam.progress).toBeGreaterThan(0.2);
    }
    expect(serializeSave(peek).includes('"playground"')).toBe(false);
  });

  it("solves the three East Road micro-puzzles and repeatable town/pier errands", () => {
    // 1. Sunberry Lane crate + plate
    const lane = areaFor("lane");
    const laneCrate = lane.puzzles?.pushables?.find((p) => p.id === "lane-crate");
    if (!laneCrate) throw new Error("lane-crate missing");
    const laneSolved = walkTicks(
      makeState("lane", "plaza", {
        player: { x: laneCrate.x - 36, y: laneCrate.y },
        facing: "right",
      }),
      { x: 1, y: 0 },
      60,
    );
    expect(isPuzzleSolved(world, laneSolved, "lane-sunberry-cache")).toBe(true);

    // 2. Willowbrook Crossing lasso grapple post
    const crossPulled = step(
      world,
      makeState("crossing", "lane", {
        player: { x: 1595, y: 725 },
        facing: "down",
        variables: { has_lasso: true },
      }),
      press({ lasso: true }),
    ).state;
    expect(isPuzzleSolved(world, crossPulled, "crossing-brook-shortcut")).toBe(true);

    // 3. Salt-Marsh Boardwalk lantern stepping stones
    let bw = makeState("boardwalk", "bay", {
      player: { x: 2375, y: 268 },
      facing: "up",
      variables: { has_lantern: true },
    });
    bw = step(world, bw, press({ lantern: true })).state;
    bw = walkTicks(bw, { x: 0, y: -1 }, 22);
    expect(isPuzzleSolved(world, bw, "boardwalk-seaglass-nook")).toBe(true);

    // Repeatable Plaza Bulletin errand + Coral Pier fish order
    const startPlaza = makeState("plaza", "fountain", { coins: 4, snacks: 0 });
    const b1 = runDialogueByMatcher(startPlaza, "town_errand_board", [
      /Take a Plaza Bulletin errand/i,
      /Take the Plaza Bulletin errand/i,
    ]).state;
    const b2 = runDialogueByMatcher(b1, "park_errand_post", [
      /Deliver the Plaza Bulletin slip/i,
      /Collect Grandma Hazel's RSVP/i,
    ]).state;
    const b3 = runDialogueByMatcher(b2, "town_errand_board", [
      /Return the Plaza Bulletin slip/i,
      /Return the bulletin slip/i,
    ]).state;
    expect(b3.coins).toBe(12);
    expect(b3.treats?.["berry-cone"]).toBe(1);
    expect(world.storyVariable(b3.ink, "errand_bulletin_completions")).toBe("1");

    const bayFish: State = {
      ...makeState("bay", "plaza-road", { coins: 5, snacks: 1 }),
      caughtFish: { minnow: 2 },
    };
    const f1 = runDialogueByMatcher(bayFish, "catch_of_the_tide", [/Deliver a caught fish/i]).state;
    expect(f1.coins).toBe(15);
    expect(availableFishToTrade(f1)).toBe(1);

    // Bonus biome puzzle: Bubblegum Bay sunlight prism + Sue plate cache
    let bayBonus = makeState("bay", "plaza-road", {
      party: ["maddie", "sue"],
      coins: 0,
      snacks: 0,
    });
    const scrapsBefore = availableStarScraps(bayBonus);
    for (const pt of [
      { x: 330, y: 700 },
      { x: 330, y: 810 },
    ]) {
      bayBonus = { ...bayBonus, player: { x: pt.x, y: pt.y + 38 }, facing: "up" };
      for (let t = 0; t < 3; t += 1) {
        bayBonus = step(world, step(world, bayBonus, press({ confirm: true })).state, none).state;
      }
    }
    bayBonus = { ...bayBonus, player: { x: 225, y: 840 }, facing: "up" };
    bayBonus = step(world, bayBonus, press({ confirm: true })).state;
    bayBonus = walkTicks(bayBonus, { x: 0, y: 0 }, 20);
    expect(isPuzzleSolved(world, bayBonus, "bay-solar-cache")).toBe(true);
    expect(availableStarScraps(bayBonus)).toBe(scrapsBefore + 2);
  });

  it("steps beach ball, pebble skipping, door bells, scenic benches, and Sanctuary hops", () => {
    // Beach ball physics & reducedMotion flat roll
    const ball = createBeachBallState();
    const kick = stepBeachBall(
      ball,
      { x: BEACH_BALL_HOME.x - 20, y: BEACH_BALL_HOME.y + 4 },
      true,
      10,
      false,
    );
    expect(kick.kicked).toBe(true);
    expect(ball.z).toBeGreaterThan(0);
    for (let t = 12; t <= 120; t += 1) {
      stepBeachBall(ball, { x: 200, y: 200 }, false, t, false);
      expect(ball.x).toBeGreaterThanOrEqual(BEACH_BALL_SANDBOX.minX);
      expect(ball.x).toBeLessThanOrEqual(BEACH_BALL_SANDBOX.maxX);
    }
    const calmBall = createBeachBallState();
    stepBeachBall(calmBall, { x: BEACH_BALL_HOME.x - 18, y: BEACH_BALL_HOME.y }, true, 5, true);
    expect(calmBall.z).toBe(0);
    expect(calmBall.spin).toBe(0);

    // Shoreline pebble-skipping spots & reducedMotion collapse
    expect(PEBBLE_SKIP_SPOTS.map((s) => s.area).sort()).toEqual(["bay", "island", "park"]);
    for (const spot of PEBBLE_SKIP_SPOTS) {
      const st = makeState(spot.area, Object.keys(areaFor(spot.area).spawns)[0] ?? "door", {
        player: { x: spot.x, y: spot.y },
        party: [],
      });
      expect(findPebbleSkipSpot(world, st)?.id).toBe(spot.id);
      const skip = createPebbleSkip(spot, 100, false);
      expect(stepPebbleSkip(skip, 100 + PEBBLE_SKIP_DURATION).active).toBe(false);
      const calm = stepPebbleSkip(createPebbleSkip(spot, 200, true), 215);
      expect(calm.stone).toBeNull();
      expect(calm.ripples).toHaveLength(1);
    }

    // Shop/arcade bells, scenic bench zoom & spoiler-free chatter
    expect(shopBellForAreaEntry("plaza", "cafe")).toBe("shop-bell");
    expect(shopBellForAreaEntry("plaza", "arcade")).toBe("arcade-bell");
    expect(shopBellForAreaEntry("plaza", "park")).toBeNull();
    expect(Object.keys(SCENIC_REST_SPOTS)).toHaveLength(6);
    expect(scenicBenchZoom("park-bench", 48, false)).toBeCloseTo(0.91, 4);
    expect(scenicBenchZoom("park-bench", 60, true)).toBe(1);
    const chatter = scenicBenchChatter("park-bench", 60, ["sue"], "park");
    expect(chatter?.npcId).toBe("sue");
    expect(chatter?.text.toLowerCase()).not.toContain("milo");

    // Sanctuary critter hop poses & reducedMotion
    const sanctuary = areaFor("sanctuary");
    const critters = sanctuary.npcs.filter((n) => n.id.startsWith("sanctuary-"));
    expect(critters).toHaveLength(22);
    for (const npc of critters) {
      expect(SANCTUARY_HOP_STYLES[npc.id], npc.id).toBeDefined();
      expect(sanctuaryCritterHopPose(npc.id, 12, true)).toEqual(NEUTRAL_POSE);
      expect(sanctuaryCritterHopPose(npc.id, SANCTUARY_HOP_DURATION, false)).toEqual(NEUTRAL_POSE);
    }
    const calmedSanctuary: State = {
      ...makeState("sanctuary", "entrance", {
        player: { x: 420, y: 450 },
        facing: "right",
        party: [],
      }),
      critters: { "fountain-frog": "calm" },
    };
    expect(findSanctuaryCritterByKnot(world, calmedSanctuary, "pet_frog")?.id).toBe(
      "sanctuary-frog",
    );
    expect(findNearbySanctuaryCritter(world, calmedSanctuary)?.id).toBe("sanctuary-frog");
  });
});
