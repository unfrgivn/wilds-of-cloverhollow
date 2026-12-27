import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chunkGroups } from "../../../vite.config";
import {
  loadContent,
  parseArea,
  parseAreaPuzzles,
  parsePartyMember,
  partyErrors,
  storyTagErrors,
} from "../../../src/content/load";
import { parsePropCatalogue } from "../../../src/content/props";
import {
  parseBells, parseBridges, parseGoals, parseGrapples, parseSteppingStones,
} from "../../../src/content/puzzle-parsers-parts";
import {
  DEFAULT_PUSHABLE_RADIUS,
  FLUTE_KNOT,
  PUSHABLE_CONFIRM_RANGE,
  PUSHABLE_RESET_EPSILON,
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
  puzzleSolidPolygons,
  reflectDirection,
  resolveStoryHint,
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
  validResolved,
  type ActionFrame,
  type Area,
  type AreaPuzzles,
  type Battle,
  type Direction,
  type PartyMember,
  type Point,
  type PressurePlateDef,
  type PrismOrientation,
  type PushableDef,
  type State,
  type Wild,
} from "../../../src/core";
import { createInkState, inkVariable, runInk, type InkFacts } from "../../../src/core/ink";
import * as playgroundMod from "../../../src/core/playground";
import * as playgroundStartMod from "../../../src/core/playground-start";
import * as puzzlesMod from "../../../src/core/puzzles";
import * as puzzlesCollisionsMod from "../../../src/core/puzzles-collisions";
import * as puzzlesConfirmMod from "../../../src/core/puzzles-confirm";
import * as puzzlesDefsMod from "../../../src/core/puzzles-defs";
import * as puzzlesLassoMod from "../../../src/core/puzzles-lasso";
import * as puzzlesLassoStepMod from "../../../src/core/puzzles-lasso-step";
import * as puzzlesPrismMod from "../../../src/core/puzzles-prism";
import * as puzzlesQueriesMod from "../../../src/core/puzzles-queries";
import { REST_SPOTS } from "../../../src/core/rest-spots-catalog";
import {
  areaWayfinderEdges,
  findAreaRoute,
  resolveWayfinder,
} from "../../../src/core/wayfinder";
import {
  combineInputFrames,
  gamepadFrame,
  GamepadLatch,
  type StandardGamepad,
} from "../../../src/platform/gamepad";
import { BOSS_CHEST_SPECS, evaluateBossChests } from "../../../src/render/boss-chest-math";
import { worldToScreen } from "../../../src/render/camera";
import { findRestSpot } from "../../../src/render/companions";
import {
  BEACH_BALL_HOME,
  BEACH_BALL_SANDBOX,
  PEBBLE_SKIP_DURATION,
  PEBBLE_SKIP_SPOTS,
  SANCTUARY_HOP_DURATION,
  SANCTUARY_HOP_STYLES,
  SCENIC_CHATTER_END_TICK,
  SCENIC_CHATTER_START_TICK,
  SCENIC_REST_SPOTS,
  SCENIC_ZOOM_FULL_TICK,
  SCENIC_ZOOM_START_TICK,
  createBeachBallState,
  createPebbleSkip,
  findNearbySanctuaryCritter,
  findPebbleSkipSpot,
  findSanctuaryCritterByKnot,
  sanctuaryCritterHopPose,
  scenicBenchChatter,
  scenicBenchChatterBubble,
  scenicBenchZoom,
  shopBellForAreaEntry,
  stepBeachBall,
  stepPebbleSkip,
} from "../../../src/render/micro-delights";
import * as microDelightsScenicMod from "../../../src/render/micro-delights-scenic";
import { NEUTRAL_POSE } from "../../../src/render/motion";
import {
  computePlaygroundJoyMotes,
  MAX_PLAYGROUND_COMPANIONS,
  PLAYGROUND_COMPANION_MOTE_COUNT,
  playgroundJoyCompanionPoints,
} from "../../../src/render/overworld-playground-vfx";
import {
  computePlaygroundEntityOverrides,
  resolvePlaygroundVista,
} from "../../../src/render/playground-render";
import {
  LANTERN_BEAM_COLOR,
  SOLAR_BEAM_COLOR,
  prismBeamColor,
} from "../../../src/render/puzzles-render";
import * as puzzlesRenderFxMod from "../../../src/render/puzzles-render-fx";
import * as puzzlesRenderGeomMod from "../../../src/render/puzzles-render-geom";
import {
  BOSS_CHEST_TEXTURE_KEYS,
  type VfxTextureKey,
} from "../../../src/render/vfx-textures";
import {
  computePromptScreenView,
  PEBBLE_SKIP_PROMPT_LIFT_Y,
} from "../../../src/render/view-projections-hud";
import {
  buildFluteWheelView,
  fluteNoteGlyph,
  fluteWheelPortraitExpression,
  fluteWheelShortcutAction,
  fluteWheelStatusText,
  formatFluteProgressPill,
} from "../../../src/ui/flute-wheel";
import {
  buildFluteWheelView as buildFluteWheelViewDirect,
  fluteNoteGlyph as fluteNoteGlyphDirect,
  fluteWheelPortraitExpression as fluteWheelPortraitExpressionDirect,
  fluteWheelShortcutAction as fluteWheelShortcutActionDirect,
  fluteWheelStatusText as fluteWheelStatusTextDirect,
} from "../../../src/ui/flute-wheel-model";
import {
  PLAYGROUND_MOMENTUM_TARGET,
  describePlaygroundActivity,
  formatPlaygroundTouchHint,
} from "../../../src/ui/playground-plaque";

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
    const news = runDialogueByMatcher(startPlaza, "notice_board", []).state;
    expect(world.storyVariable(news.ink, "read_notice")).toBe(true);
    expect(news.dialogue).toBeNull();
    const b1 = runDialogueByMatcher(news, "notice_board", [
      /Take a Plaza Bulletin errand/i,
      /Take the Plaza Bulletin errand/i,
    ]).state;
    const b2 = runDialogueByMatcher(b1, "park_errand_post", [
      /Deliver the Plaza Bulletin slip/i,
      /Collect Grandma Hazel's RSVP/i,
    ]).state;
    const b3 = runDialogueByMatcher(b2, "notice_board", [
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

    // Bonus biome puzzle: Whispering Woods dual companion plates + Lasso lever cache
    let woodsBonus = makeState("woods", "hills", {
      party: ["maddie", "jordan"],
      coins: 0,
      snacks: 0,
      variables: { has_lasso: true },
    });
    const scrapsBefore = availableStarScraps(woodsBonus);
    woodsBonus = { ...woodsBonus, player: { x: 800, y: 890 }, facing: "up" };
    woodsBonus = step(world, step(world, woodsBonus, press({ confirm: true })).state, none).state;
    woodsBonus = { ...woodsBonus, player: { x: 890, y: 890 }, facing: "up" };
    woodsBonus = step(world, step(world, woodsBonus, press({ confirm: true })).state, none).state;
    woodsBonus = { ...woodsBonus, player: { x: 845, y: 855 }, facing: "up" };
    woodsBonus = step(world, woodsBonus, press({ lasso: true })).state;
    woodsBonus = walkTicks(woodsBonus, { x: 0, y: 0 }, 20);
    expect(isPuzzleSolved(world, woodsBonus, "woods-sunbeam-cache")).toBe(true);
    expect(availableStarScraps(woodsBonus)).toBe(scrapsBefore + 2);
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

    // Shoreline pebble-skipping spots (8 valley shores) & permanent geometry invariant
    expect(PEBBLE_SKIP_SPOTS.map((s) => s.area).sort()).toEqual([
      "bay", "boardwalk", "crossing", "enchanted", "island", "kelp-cove", "park", "tidal-market",
    ]);
    for (const spot of PEBBLE_SKIP_SPOTS) {
      const spotArea = areaFor(spot.area);
      const stand: Point = { x: spot.x, y: spot.y };
      expect(pointInPolygon(stand, spotArea.walkable), `${spot.id} in walkable`).toBe(true);
      expect(
        spotArea.blockers.some((b) => pointInPolygon(stand, b)),
        `${spot.id} clear of blockers`,
      ).toBe(false);
      const st = makeState(spot.area, Object.keys(spotArea.spawns)[0] ?? "door", {
        player: stand,
        party: [],
      });
      expect(targetInteractable(world, st), `${spot.id} clear of interactables`).toBeUndefined();
      expect(findRestSpot(world, st), `${spot.id} clear of rest spots`).toBeNull();
      const launchInProp = spotArea.props.some(
        (p) =>
          p.states.default?.footprint.some((poly) => pointInPolygon(spot.launch, poly)) ?? false,
      );
      expect(
        !pointInPolygon(spot.launch, spotArea.walkable) || launchInProp,
        `${spot.id} launches over water`,
      ).toBe(true);
      expect(findPebbleSkipSpot(world, st)?.id).toBe(spot.id);
      const cam = { x: Math.max(0, spot.x - 640), y: Math.max(0, spot.y - 360) };
      const skipPrompt = computePromptScreenView(world, st, cam, 1280, 720, 1280, 720);
      const footScreen = worldToScreen(stand, cam, 1280, 720, 1280, 720);
      const liftedScreen = worldToScreen(
        { x: spot.x, y: spot.y - PEBBLE_SKIP_PROMPT_LIFT_Y },
        cam,
        1280,
        720,
        1280,
        720,
      );
      expect(skipPrompt.visible, `${spot.id} SKIP prompt visible`).toBe(true);
      expect(skipPrompt.label, `${spot.id} SKIP prompt label`).toBe("SKIP");
      expect(skipPrompt.y, `${spot.id} SKIP lifted above feet`).toBeCloseTo(liftedScreen.y, 4);
      expect(skipPrompt.y, `${spot.id} SKIP clear of crown`).toBeLessThan(footScreen.y - 120);
      const skip = createPebbleSkip(spot, 100, false);
      expect(stepPebbleSkip(skip, 100 + PEBBLE_SKIP_DURATION).active).toBe(false);
      const calm = stepPebbleSkip(createPebbleSkip(spot, 200, true), 215);
      expect(calm.stone).toBeNull();
      expect(calm.ripples).toHaveLength(1);
    }
    expect(PEBBLE_SKIP_PROMPT_LIFT_Y).toBe(144);
    const microRenderSrc = readFileSync("src/render/micro-delights-render.ts", "utf8");
    const viewProjHudSrc = readFileSync("src/render/view-projections-hud.ts", "utf8");
    const stickerPromptsSrc = readFileSync("src/ui/sticker-prompts.ts", "utf8");
    expect(microRenderSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(viewProjHudSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(stickerPromptsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(microRenderSrc).toContain("color: 0x0f4d66");
    expect(microRenderSrc).toContain("color: 0xfffef4, width: 3.0");
    expect(microRenderSrc).toContain("if (r.radius > 6)");
    expect(microRenderSrc).toContain("color: 0x98eeff, width: 2.2");

    // Shop/arcade/conservatory bells, 16-spot scenic bench zoom, zero-cycle split & chatter
    expect(shopBellForAreaEntry("plaza", "cafe")).toBe("shop-bell");
    expect(shopBellForAreaEntry("bay", "tidal-market")).toBe("shop-bell");
    expect(shopBellForAreaEntry("park", "greenhouse")).toBe("shop-bell");
    expect(shopBellForAreaEntry("plaza", "arcade")).toBe("arcade-bell");
    expect(shopBellForAreaEntry("plaza", "park")).toBeNull();
    expect(SCENIC_REST_SPOTS).toBe(microDelightsScenicMod.SCENIC_REST_SPOTS);
    expect(SCENIC_ZOOM_START_TICK).toBe(microDelightsScenicMod.SCENIC_ZOOM_START_TICK);
    expect(SCENIC_ZOOM_FULL_TICK).toBe(microDelightsScenicMod.SCENIC_ZOOM_FULL_TICK);
    expect(SCENIC_CHATTER_START_TICK).toBe(microDelightsScenicMod.SCENIC_CHATTER_START_TICK);
    expect(SCENIC_CHATTER_END_TICK).toBe(microDelightsScenicMod.SCENIC_CHATTER_END_TICK);
    expect(scenicBenchZoom).toBe(microDelightsScenicMod.scenicBenchZoom);
    expect(scenicBenchChatter).toBe(microDelightsScenicMod.scenicBenchChatter);
    expect(scenicBenchChatterBubble).toBe(microDelightsScenicMod.scenicBenchChatterBubble);
    const scenicKeys = Object.keys(SCENIC_REST_SPOTS);
    expect(scenicKeys).toHaveLength(16);
    const restSpotIds = new Set(REST_SPOTS.map((spot) => spot.id));
    for (const spotId of scenicKeys) {
      expect(restSpotIds.has(spotId), `missing REST_SPOTS entry for ${spotId}`).toBe(true);
      const cfg = SCENIC_REST_SPOTS[spotId]!;
      expect(cfg.zoom).toBeCloseTo(0.91, 4);
      for (const speaker of ["sue", "jordan", "maddie"] as const) {
        const line = cfg.lines[speaker];
        expect(line.trim().length, `${spotId}.${speaker}`).toBeGreaterThan(0);
        expect(line, `${spotId}.${speaker} §1.2`).not.toMatch(/\bmilo\b/i);
      }
    }
    expect(scenicBenchZoom("park-bench", 48, false)).toBeCloseTo(0.91, 4);
    expect(scenicBenchZoom("park-bench", 60, true)).toBe(1);
    expect(scenicBenchZoom("hot-springs-bench", 17, false)).toBe(1);
    expect(scenicBenchZoom("hot-springs-bench", 33, false)).toBeCloseTo(0.955, 3);
    expect(scenicBenchZoom("hot-springs-bench", 48, false)).toBeCloseTo(0.91, 4);
    expect(scenicBenchZoom("hot-springs-bench", 48, true)).toBe(1);
    expect(scenicBenchZoom("plaza-sw-bench", 48, false)).toBeCloseTo(0.91, 4);
    expect(scenicBenchZoom("plaza-sw-bench", 48, true)).toBe(1);
    const chatter = scenicBenchChatter("park-bench", 60, ["sue"], "park");
    expect(chatter?.npcId).toBe("sue");
    expect(chatter?.text.toLowerCase()).not.toContain("milo");
    const makeParty = (id: string, x: number, y: number): PartyMember => ({
      id,
      xp: 0,
      x,
      y,
      facing: "up",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    const maddieBubble = scenicBenchChatterBubble("hot-springs-bench", 60, {
      area: "hot-springs",
      player: { x: 845, y: 555 },
      party: [
        makeParty("maddie", 803, 577),
        makeParty("sue", 887, 575),
        makeParty("jordan", 925, 581),
      ],
    });
    expect(maddieBubble?.npcId).toBe("maddie");
    expect(maddieBubble?.y).toBeLessThanOrEqual(555 - 96);
    const renderEngineGroup = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/render/micro-delights-scenic.ts"));
    expect(renderEngineGroup?.name).toBe("render-engine");
    const microDelightsTs = readFileSync("src/render/micro-delights.ts", "utf8");
    const microDelightsScenicTs = readFileSync("src/render/micro-delights-scenic.ts", "utf8");
    expect(microDelightsScenicTs).not.toMatch(/from\s+["']\.\/micro-delights["']/);
    expect(microDelightsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(175);
    expect(microDelightsScenicTs.trimEnd().split("\n").length).toBeLessThanOrEqual(165);
    expect(microDelightsTs.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(microDelightsScenicTs.trimEnd().split("\n").length).toBeLessThanOrEqual(260);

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

describe("Boss-room keepsake treasure chests & requiresAfterBoss exit guards", () => {
  function walkUntilEvent(state: State, move: Point, maxTicks = 240): State {
    let next = state;
    for (
      let tick = 0;
      tick < maxTicks && next.dialogue === null && next.transition === null;
      tick += 1
    ) {
      next = step(world, next, press({ move })).state;
    }
    for (let tick = 0; tick < 120 && next.transition !== null; tick += 1) {
      next = step(world, next, none).state;
    }
    return next;
  }

  it("parses requiresAfterBoss and 'Open' prompt cleanly and rejects malformed guards", () => {
    const heart = areaFor("cavern-heart");
    const loft = areaFor("mill-loft");
    const grotto = areaFor("grotto-heart");

    expect(heart.triggers.find((t) => t.id === "cavern-warp")?.requires).toEqual({
      variable: "prism_tuning_fork",
      knot: "cavern_warp_locked",
    });
    expect(heart.triggers.find((t) => t.id === "cavern-resonance")?.requiresAfterBoss).toEqual({
      critter: "quartz-guardian",
      variable: "prism_tuning_fork",
      knot: "cavern_heart_grab_keepsake",
    });
    expect(heart.interactables.find((i) => i.id === "prism-tuning-fork")?.prompt).toBe("Open");

    expect(loft.triggers.find((t) => t.id === "mill-gearhouse")?.requiresAfterBoss).toEqual({
      critter: "mill-keeper",
      variable: "mill_bell_keepsake",
      knot: "mill_loft_grab_keepsake",
    });
    expect(loft.interactables.find((i) => i.id === "mill-brass-bell")?.prompt).toBe("Open");

    expect(grotto.triggers.find((t) => t.id === "grotto-vault")?.requiresAfterBoss).toEqual({
      critter: "glass-sculptor",
      variable: "sea_glass_pearl",
      knot: "grotto_heart_grab_keepsake",
    });
    expect(grotto.interactables.find((i) => i.id === "sea-glass-chorus-pearl")?.prompt).toBe(
      "Open",
    );

    const invalidArea = {
      id: "bad-room",
      name: "Bad Room",
      width: 400,
      height: 400,
      walkable: [
        [0, 0],
        [400, 0],
        [400, 400],
        [0, 400],
      ],
      blockers: [],
      spawns: { start: { x: 200, y: 200, facing: "down" } },
      triggers: [
        {
          id: "exit",
          polygon: [
            [0, 0],
            [40, 0],
            [40, 40],
            [0, 40],
          ],
          target: { area: "plaza", spawn: "fountain" },
          requiresAfterBoss: { critter: "", variable: "x", knot: "k" },
        },
      ],
    };
    expect(() => parseArea(invalidArea, "bad-room.json")).toThrow(/requiresAfterBoss\.critter/);
  });

  it("enforces cavern-heart retreat before boss, blocks both exits post-boss, then unlocks", () => {
    // 1. Before calming quartz-guardian: south entrance allows retreat, warp stays locked.
    const beforeSouth = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "entrance",
        variables: { cavern_resonance_solved: true },
        seed: 1,
      }),
      { x: 0, y: 1 },
    );
    expect(beforeSouth.area).toBe("cavern-resonance");

    const beforeWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: { cavern_resonance_solved: true },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(beforeWarp.area).toBe("cavern-heart");
    expect(beforeWarp.dialogue?.knot).toBe("cavern_warp_locked");
    expect(beforeWarp.dialogue?.text).toContain("stone archway");

    // 2. After calming quartz-guardian, BEFORE collecting prism_tuning_fork: BOTH exits blocked!
    const calmedBase = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: { cavern_resonance_solved: true, cavern_deep_cleared: true },
      calms: { "quartz-guardian": 1 },
      seed: 1,
    });
    const blockedSouth = walkUntilEvent(calmedBase, { x: 0, y: 1 });
    expect(blockedSouth.area).toBe("cavern-heart");
    expect(blockedSouth.dialogue?.knot).toBe("cavern_heart_grab_keepsake");

    const blockedWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: { cavern_resonance_solved: true, cavern_deep_cleared: true },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(blockedWarp.area).toBe("cavern-heart");
    expect(blockedWarp.dialogue?.knot).toBe("cavern_warp_locked");
    expect(blockedWarp.dialogue?.text).toContain("treasure chest");

    // 3. After collecting prism_tuning_fork: BOTH exits open cleanly!
    const unlockedSouth = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "entrance",
        variables: {
          cavern_resonance_solved: true,
          cavern_deep_cleared: true,
          prism_tuning_fork: true,
        },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: 1 },
    );
    expect(unlockedSouth.area).toBe("cavern-resonance");

    const unlockedWarp = walkUntilEvent(
      createState(world, {
        area: "cavern-heart",
        spawn: "warp",
        variables: {
          cavern_resonance_solved: true,
          cavern_deep_cleared: true,
          prism_tuning_fork: true,
        },
        calms: { "quartz-guardian": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(unlockedWarp.area).toBe("cavern");
  });

  it("enforces requiresAfterBoss in mill-loft and grotto-heart cleanly", () => {
    // mill-loft: open before boss, blocked after boss until mill_bell_keepsake, then open.
    const millBefore = walkUntilEvent(
      createState(world, { area: "mill-loft", spawn: "door", seed: 1 }),
      { x: 0, y: -1 },
    );
    expect(millBefore.area).toBe("mill-gearhouse");

    const millBlocked = walkUntilEvent(
      createState(world, {
        area: "mill-loft",
        spawn: "door",
        calms: { "mill-keeper": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(millBlocked.area).toBe("mill-loft");
    expect(millBlocked.dialogue?.knot).toBe("mill_loft_grab_keepsake");

    const millUnlocked = walkUntilEvent(
      createState(world, {
        area: "mill-loft",
        spawn: "door",
        variables: { mill_bell_keepsake: true },
        calms: { "mill-keeper": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(millUnlocked.area).toBe("mill-gearhouse");

    // grotto-heart: open before boss, blocked after boss until sea_glass_pearl, then open.
    const grottoBefore = walkUntilEvent(
      createState(world, { area: "grotto-heart", spawn: "grotto-vault", seed: 1 }),
      { x: 0, y: -1 },
    );
    expect(grottoBefore.area).toBe("grotto-vault");

    const grottoBlocked = walkUntilEvent(
      createState(world, {
        area: "grotto-heart",
        spawn: "grotto-vault",
        calms: { "glass-sculptor": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(grottoBlocked.area).toBe("grotto-heart");
    expect(grottoBlocked.dialogue?.knot).toBe("grotto_heart_grab_keepsake");

    const grottoUnlocked = walkUntilEvent(
      createState(world, {
        area: "grotto-heart",
        spawn: "grotto-vault",
        variables: { sea_glass_pearl: true },
        calms: { "glass-sculptor": 1 },
        seed: 1,
      }),
      { x: 0, y: -1 },
    );
    expect(grottoUnlocked.area).toBe("grotto-vault");
  });

  it("blocks boss-room wayfinder edges and points Guiding Butterfly & Maddie at the chest", () => {
    const postStag = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: {
        visited_pass: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
      },
      calms: { "lodge-keeper": 1, "quartz-guardian": 1 },
      seed: 1,
    });

    // Graph mirrors requiresAfterBoss: zero passable outgoing edges while keepsake uncollected.
    expect(areaWayfinderEdges(world, postStag, "cavern-heart")).toEqual([]);
    expect(findAreaRoute(world, postStag, "cavern-heart", "pass")).toBeNull();

    // Wayfinder & Ask Maddie point straight at the glowing treasure chest inside cavern-heart.
    const wf = resolveWayfinder(world, postStag);
    expect(wf.targetArea).toBe("cavern-heart");
    expect(wf.via).toBe("here");
    expect(wf.nextPoint).toEqual({ x: 640, y: 405 });
    expect(wf.maddieHint).toContain("Prism Tuning Fork");

    const hint = resolveStoryHint(world, postStag);
    expect(hint.targetArea).toBe("cavern-heart");
    expect(hint.whatToDo).toContain("Prism Tuning Fork");

    // Once prism_tuning_fork is collected, both exits reopen and route heads back to pass.
    const collected = createState(world, {
      area: "cavern-heart",
      spawn: "entrance",
      variables: {
        visited_pass: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
        cavern_deep_cleared: true,
        prism_tuning_fork: true,
      },
      calms: { "lodge-keeper": 1, "quartz-guardian": 1 },
      seed: 1,
    });
    expect(areaWayfinderEdges(world, collected, "cavern-heart").map((e) => e.triggerId)).toEqual([
      "cavern-resonance",
      "cavern-warp",
    ]);
    expect(resolveWayfinder(world, collected).targetArea).toBe("pass");
  });

  it("evaluates boss treasure chest visual states (sealed -> ready -> opened) cleanly", () => {
    // Compile-time check that chest textures belong to VfxTextureKey.
    const keys: readonly VfxTextureKey[] = BOSS_CHEST_TEXTURE_KEYS;
    expect(keys).toEqual(["bossChestClosed", "bossChestOpen"]);
    expect(BOSS_CHEST_SPECS).toHaveLength(3);

    // Non-boss area yields zero chests.
    const plaza = createState(world, { area: "plaza", spawn: "fountain", seed: 1 });
    expect(evaluateBossChests(world, plaza, false)).toEqual([]);

    for (const spec of BOSS_CHEST_SPECS) {
      const area = areaFor(spec.area);
      const spawn = Object.keys(area.spawns)[0];
      if (spawn === undefined) throw new Error(`Missing spawn in ${spec.area}`);

      // Sealed before boss calmed: closed chest + soft lavender halo, no golden beacon.
      const sealedState = createState(world, { area: spec.area, spawn, seed: 1 });
      const sealed = evaluateBossChests(world, sealedState, false);
      expect(sealed).toHaveLength(1);
      expect(sealed[0]?.state).toBe("sealed");
      expect(sealed[0]?.texture).toBe("bossChestClosed");
      expect(sealed[0]?.haloVisible).toBe(true);
      expect(sealed[0]?.haloTint).toBe(0xcab0f5);
      expect(sealed[0]?.raysVisible).toBe(false);
      expect(sealed[0]?.beaconVisible).toBe(false);

      // Ready after boss calmed & before keepsake collected: golden halo + sunburst + beacon.
      const readyState: State = {
        ...createState(world, {
          area: spec.area,
          spawn,
          calms: { [spec.critter]: 1 },
          seed: 1,
        }),
        tick: 15,
      };
      const ready = evaluateBossChests(world, readyState, false);
      expect(ready).toHaveLength(1);
      expect(ready[0]?.state).toBe("ready");
      expect(ready[0]?.texture).toBe("bossChestClosed");
      expect(ready[0]?.haloVisible).toBe(true);
      expect(ready[0]?.haloTint).toBe(0xffe06e);
      expect(ready[0]?.raysVisible).toBe(true);
      expect(ready[0]?.beaconVisible).toBe(true);

      // Reduced motion holds ready beacon steady across ticks.
      const rmA = evaluateBossChests(world, { ...readyState, tick: 10 }, true)[0];
      const rmB = evaluateBossChests(world, { ...readyState, tick: 47 }, true)[0];
      expect(rmA?.beaconY).toBe(rmB?.beaconY);
      expect(rmA?.beaconRotation).toBe(0);
      expect(rmA?.chestLift).toBe(0);

      // Opened after keepsake collected: open chest, calm settle glow, no frantic beacon.
      const openedState = createState(world, {
        area: spec.area,
        spawn,
        variables: { [spec.variable]: true },
        calms: { [spec.critter]: 1 },
        seed: 1,
      });
      const opened = evaluateBossChests(world, openedState, false);
      expect(opened).toHaveLength(1);
      expect(opened[0]?.state).toBe("opened");
      expect(opened[0]?.texture).toBe("bossChestOpen");
      expect(opened[0]?.raysVisible).toBe(false);
      expect(opened[0]?.beaconVisible).toBe(false);
    }
  });
});

describe("Pushable softlock recovery across all pushable puzzles", () => {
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
    [
      { name: "down", dx: 0, dy: 1 },
      { name: "right", dx: 1, dy: 0 },
    ],
    [
      { name: "down", dx: 0, dy: 1 },
      { name: "left", dx: -1, dy: 0 },
    ],
    [
      { name: "up", dx: 0, dy: -1 },
      { name: "right", dx: 1, dy: 0 },
    ],
    [
      { name: "up", dx: 0, dy: -1 },
      { name: "left", dx: -1, dy: 0 },
    ],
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

  function makePushableBaseState(
    areaId: string,
    options?: {
      hasLasso?: boolean;
      hasFlute?: boolean;
      partyIds?: string[];
    },
  ): State {
    const area = areaFor(areaId);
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
      previousInput: none,
    };

    if (def.slides === true) {
      // One push tick starts the slide, then let it glide to a full stop.
      cur = step(world, cur, press({ move: { x: dir.dx, y: dir.dy } })).state;
      for (let tick = 0; tick < 240; tick += 1) {
        if (cur.puzzleArea?.pushables?.[def.id]?.sliding === undefined) break;
        cur = step(world, cur, none).state;
      }
      return cur;
    }

    for (let tick = 0; tick < 45; tick += 1) {
      cur = step(world, cur, press({ move: { x: dir.dx, y: dir.dy } })).state;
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
    const radii = [
      pr + targetRadius + 2,
      pr + targetRadius + 10,
      pr + targetRadius + 20,
      56,
      68,
      70,
    ];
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
            let cur = makePushableBaseState(area.id, {
              hasLasso: false,
              hasFlute: false,
              partyIds: [],
            });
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
                const probe: State = {
                  ...cur,
                  player: standAny.point,
                  facing: standAny.facing,
                };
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
              previousInput: none,
            };
            const action = targetPuzzleAction(world, ready);
            expect(action).toEqual({
              kind: "reset-pushable",
              id: def.id,
              point: { x: pos.x, y: pos.y },
              prompt: "Reset",
            });

            // 3. Confirming resets pushable to home, emits choice-select, keeps Fae legal.
            const after = step(world, ready, press({ confirm: true })).state;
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
      const area = areaFor("cavern-resonance");
      const b1 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-1");
      const b2 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-2");
      expect(b1).toBeDefined();
      expect(b2).toBeDefined();
      if (b1 === undefined || b2 === undefined) return;

      let state = makePushableBaseState("cavern-resonance", {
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
          previousInput: none,
        };
        expect(targetPuzzleAction(world, state)?.kind).toBe("hold-plate");
        state = step(world, state, press({ confirm: true })).state;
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
      expect(
        validResolved(standLeft, solidAreaFor(area, state), world.tunables.playerRadius),
      ).toBe(true);
      const readyReset: State = {
        ...state,
        player: standLeft,
        facing: "right",
        previousInput: none,
      };
      const action = targetPuzzleAction(world, readyReset);
      expect(action).toEqual({
        kind: "reset-pushable",
        id: "resonance-boulder-2",
        point: { x: trapped.x, y: trapped.y },
        prompt: "Reset",
      });

      // Confirm Reset: returns only boulder-2 to (740, 965), preserves boulder-1 & heldPlates.
      const afterReset = step(world, readyReset, press({ confirm: true })).state;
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

  it("nudges Fae clear if standing on the home spot and clears overlapping pushables", () => {
    const area = areaFor("cavern-resonance");
    const b1 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-1");
    const b2 = area.puzzles?.pushables?.find((p) => p.id === "resonance-boulder-2");
    expect(b1 && b2).toBeDefined();
    if (b1 === undefined || b2 === undefined) return;

    const base = makePushableBaseState("cavern-resonance");
    const pr = world.tunables.playerRadius;
    const r2 = b2.radius ?? DEFAULT_PUSHABLE_RADIUS;

    // Stand Fae directly on b2's home spot while b2 is displaced 48px right.
    const standingOnHome: State = {
      ...base,
      player: { x: b2.x, y: b2.y },
      facing: "right",
      previousInput: none,
      puzzleArea: {
        pushables: {
          [b2.id]: { x: b2.x + 48, y: b2.y },
        },
      },
    };
    expect(targetPuzzleAction(world, standingOnHome)?.kind).toBe("reset-pushable");
    const afterNudge = step(world, standingOnHome, press({ confirm: true })).state;
    expect(pushablePosition(area, afterNudge, b2)).toEqual({ x: b2.x, y: b2.y });
    expect(distance(afterNudge.player, b2)).toBeGreaterThanOrEqual(pr + r2 - 0.05);
    expect(validResolved(afterNudge.player, solidAreaFor(area, afterNudge), pr)).toBe(true);

    // Place b1 overlapping b2's home spot while b2 is displaced -> resetting b2 also resets b1
    // so the two pushables never overlap.
    const overlappingOther: State = {
      ...base,
      player: { x: 860, y: 965 },
      facing: "right",
      previousInput: none,
      puzzleArea: {
        pushables: {
          [b1.id]: { x: b2.x + 5, y: b2.y },
          [b2.id]: { x: 900, y: 965 },
        },
      },
    };
    expect(targetPuzzleAction(world, overlappingOther)?.id).toBe(b2.id);
    const afterOverlap = step(world, overlappingOther, press({ confirm: true })).state;
    expect(pushablePosition(area, afterOverlap, b2)).toEqual({ x: b2.x, y: b2.y });
    expect(pushablePosition(area, afterOverlap, b1)).toEqual({ x: b1.x, y: b1.y });
  });

  it("gives priority to hold-plate, rotate-mirror, and play-bell over reset-pushable", () => {
    // 1. hold-plate beats reset-pushable in pass.
    const passBase = makePushableBaseState("pass", { partyIds: ["jordan"] });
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
    const ghBase = makePushableBaseState("greenhouse");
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
    const resBase = makePushableBaseState("cavern-resonance", { hasFlute: true });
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

  it("hides reset-pushable while sliding, within epsilon of home, or once goals are solved", () => {
    const base = makePushableBaseState("cavern-resonance");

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

  it("re-exports Harmony Flute Wheel pure helpers from zero-cycle DOM-free model", () => {
    expect(fluteWheelPortraitExpression).toBe(fluteWheelPortraitExpressionDirect);
    expect(fluteNoteGlyph).toBe(fluteNoteGlyphDirect);
    expect(fluteWheelStatusText).toBe(fluteWheelStatusTextDirect);
    expect(fluteWheelShortcutAction).toBe(fluteWheelShortcutActionDirect);
    expect(buildFluteWheelView).toBe(buildFluteWheelViewDirect);

    const wheelSrc = readFileSync("src/ui/flute-wheel.ts", "utf8");
    const modelSrc = readFileSync("src/ui/flute-wheel-model.ts", "utf8");
    expect(wheelSrc.trimEnd().split("\n").length).toBeLessThan(240);
    expect(modelSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(modelSrc).not.toContain('./flute-wheel"');
    expect(modelSrc).not.toContain("./flute-wheel'");
    expect(modelSrc).not.toMatch(/\b(?:document|window|HTMLElement|SVGElement)\b/);

    const overlaysGroup = chunkGroups.find((group) => group.name === "ui-overlays");
    expect(overlaysGroup?.test.test("/src/ui/flute-wheel-model.ts")).toBe(true);
  });

  it("formats Harmony Flute live progress pill & wires ARIA 1.2 role=progressbar on orbs", () => {
    expect(formatFluteProgressPill(0, 4, "listening")).toBe("♪ 0/4");
    expect(formatFluteProgressPill(2, 4, "listening")).toBe("♪ 2/4");
    expect(formatFluteProgressPill(4, 4, "matched")).toBe("♪ Matched!");
    expect(formatFluteProgressPill(1, 4, "wrong")).toBe("♪ 1/4");
    expect(formatFluteProgressPill(6, 3, "listening")).toBe("♪ 3/3");
    expect(formatFluteProgressPill(0, 0, "listening")).toBe("♪ 0/1");

    const wheelSrc = readFileSync("src/ui/flute-wheel.ts", "utf8");
    const wheelLines = wheelSrc.trimEnd().split("\n").length;
    expect(wheelLines).toBeLessThanOrEqual(255);
    expect(wheelLines).toBeLessThanOrEqual(325);
    expect(wheelSrc).toContain('orbs.setAttribute("role", "progressbar")');
    expect(wheelSrc).toContain('orbs.setAttribute("aria-valuemin", "0")');
    expect(wheelSrc).toContain('orbs.setAttribute("aria-valuemax"');
    expect(wheelSrc).toContain('orbs.setAttribute("aria-valuenow"');
    expect(wheelSrc).toContain('orbs.setAttribute("aria-valuetext"');
    expect(wheelSrc).toContain("Harmony Flute melody progress:");
    expect(wheelSrc).toContain("flute-wheel-progress-pill");
    // Milestone 643: exact directional arrow hints & live clue/orbs hover tooltips.
    expect(wheelSrc).toContain('up: "↑ / W"');
    expect(wheelSrc).toContain('right: "→ / D"');
    expect(wheelSrc).toContain('down: "↓ / S"');
    expect(wheelSrc).toContain('left: "← / A"');
    expect(wheelSrc).toContain(
      "btn.title = `Play ${NOTE_NAMES[note]} (${idx + 1} / ${NOTE_DIR_KEYS[note]})`;",
    );
    expect(wheelSrc).toContain("clue.title = clueLabel;");
    expect(wheelSrc).toContain("orbs.title = orbsLabel;");

    const wheelCss = readFileSync("src/ui/flute-wheel.css", "utf8");
    expect(wheelCss).toContain(".flute-wheel-progress-pill");
    expect(wheelCss).toContain(".flute-wheel-progress-pill.is-matched");
    expect(wheelCss).toContain(".flute-wheel-progress-pill.is-wrong");
    expect(wheelCss).toContain("@media (forced-colors: active)");
  });

  it("re-exports puzzles-defs constants & helpers reference-identically with zero cycles", () => {
    expect(puzzlesPrismMod.DEFAULT_PUSHABLE_RADIUS).toBe(puzzlesDefsMod.DEFAULT_PUSHABLE_RADIUS);
    expect(puzzlesPrismMod.DEFAULT_LANTERN_RANGE).toBe(puzzlesDefsMod.DEFAULT_LANTERN_RANGE);
    expect(puzzlesPrismMod.directionVector).toBe(puzzlesDefsMod.directionVector);
    expect(puzzlesPrismMod.facingBetween).toBe(puzzlesDefsMod.facingBetween);
    expect(puzzlesPrismMod.rotateOrientation).toBe(puzzlesDefsMod.rotateOrientation);
    expect(puzzlesPrismMod.pushablePosition).toBe(puzzlesDefsMod.pushablePosition);
    expect(puzzlesPrismMod.mirrorOrientation).toBe(puzzlesDefsMod.mirrorOrientation);

    const prismSrc = readFileSync("src/core/puzzles-prism.ts", "utf8");
    const defsSrc = readFileSync("src/core/puzzles-defs.ts", "utf8");
    expect(prismSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(defsSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(defsSrc).not.toMatch(/from\s+["']\.\/puzzles-prism["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/puzzles-defs.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("formats Playground touch-aware hints, 0..3 momentum progressbar & CSS a11y parity", () => {
    expect(PLAYGROUND_MOMENTUM_TARGET).toBe(3);
    expect(formatPlaygroundTouchHint("swing")).toBe("Tap Pump · Tap Off");
    expect(formatPlaygroundTouchHint("seesaw")).toBe("Tap Bounce · Tap Off");
    expect(formatPlaygroundTouchHint("binoculars")).toBe("Tap Step Back");
    expect(formatPlaygroundTouchHint("slide")).toBe("Enjoy the ride!");
    expect(formatPlaygroundTouchHint("sandbox")).toBe("Checking the sand…");

    const origin = { x: 535, y: 472 };
    const swingZero = describePlaygroundActivity({
      kind: "swing", propId: "park-swing", tick: 0, amplitude: 0.34,
      pumps: 0, lastPumpTick: -1, returnPoint: origin,
    });
    expect(swingZero.hint).toBe("Z Pump · X Hop Off");
    expect(swingZero.touchHint).toBe("Tap Pump · Tap Off");
    expect(swingZero.momentum).toEqual({
      value: 0, max: 3, label: "Swing momentum: 0 of 3 pumps", soaring: false,
    });

    const swingSoaring = describePlaygroundActivity({
      kind: "swing", propId: "park-swing", tick: 40, amplitude: 0.96,
      pumps: 4, lastPumpTick: 32, returnPoint: origin,
    });
    expect(swingSoaring.badge).toBe("★ Soaring High! (4 pumps)");
    expect(swingSoaring.momentum).toEqual({
      value: 3, max: 3, label: "Swing momentum: 3 of 3 pumps", soaring: true,
    });

    const seesawMid = describePlaygroundActivity({
      kind: "seesaw", propId: "park-seesaw", tick: 18, faeSide: "left",
      partnerId: "maddie", partnerStart: origin, tilt: 0.5, amplitude: 0.8,
      bounces: 2, lastBounceTick: 14, autoBoarded: false, returnPoint: origin,
    });
    expect(seesawMid.castIds).toEqual(["fae", "maddie"]);
    expect(seesawMid.touchHint).toBe("Tap Bounce · Tap Off");
    expect(seesawMid.momentum).toEqual({
      value: 2, max: 3, label: "Seesaw rhythm: 2 of 3 bounces", soaring: false,
    });

    const seesawSoaring = describePlaygroundActivity({
      kind: "seesaw", propId: "park-seesaw", tick: 36, faeSide: "left",
      partnerId: "sue", partnerStart: origin, tilt: 0.9, amplitude: 1,
      bounces: 3, lastBounceTick: 30, autoBoarded: true, returnPoint: origin,
    });
    expect(seesawSoaring.momentum).toEqual({
      value: 3, max: 3, label: "Seesaw rhythm: 3 of 3 bounces", soaring: true,
    });

    expect(
      describePlaygroundActivity({
        kind: "slide", propId: "park-slide", tick: 10, duration: 60, returnPoint: origin,
      }).momentum,
    ).toBeNull();
    expect(
      describePlaygroundActivity({
        kind: "sandbox", propId: "park-sandbox", tick: 12, duration: 36,
        find: "clover-pebble", awarded: false, coinsAwarded: 0,
      }).momentum,
    ).toBeNull();
    expect(
      describePlaygroundActivity({
        kind: "binoculars", propId: "pass-lookout", tick: 8, sweepTicks: 180,
        vistaTarget: origin, vistaLabel: "Pinecone Lookout",
      }),
    ).toMatchObject({
      hint: "X Step Back",
      touchHint: "Tap Step Back",
      momentum: null,
    });

    const tsSrc = readFileSync("src/ui/playground-plaque.ts", "utf8");
    const cssSrc = readFileSync("src/ui/playground-plaque.css", "utf8");
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(cssSrc.trimEnd().split("\n").length).toBeLessThan(140);

    expect(tsSrc).toContain('"role", "progressbar"');
    expect(tsSrc).toContain('"aria-valuemin", "0"');
    expect(tsSrc).toContain('"aria-valuemax"');
    expect(tsSrc).toContain('"aria-valuenow"');
    expect(tsSrc).toContain('"aria-label"');
    expect(tsSrc).toContain("playground-plaque-hint-kbd");
    expect(tsSrc).toContain("playground-plaque-hint-touch");
    expect(tsSrc).toContain('"is-soaring"');

    expect(cssSrc).toContain(':root[data-touch="on"] .playground-plaque-hint-kbd');
    expect(cssSrc).toContain(':root[data-touch="on"] .playground-plaque-hint-touch');
    expect(cssSrc).toContain(".playground-plaque-meter");
    expect(cssSrc).toContain(".playground-plaque.is-soaring");
    expect(cssSrc).toContain("@media (hover: hover) and (pointer: fine)");
    expect(cssSrc).toContain(":focus-visible");
    expect(cssSrc).toContain("#6b9e56");
    expect(cssSrc).toContain("@media (forced-colors: active)");
    expect(cssSrc).toContain("@media (prefers-reduced-motion: reduce)");
    expect(cssSrc).toContain(':root[data-reduced-motion="on"]');
    expect(cssSrc).toContain("-webkit-touch-callout: none");
    expect(cssSrc).not.toMatch(/\bscale\s*\(/i);

    expect(playgroundMod.clearPlaygroundState).toBe(playgroundStartMod.clearPlaygroundState);
    expect(playgroundMod.targetPlaygroundProp).toBe(playgroundStartMod.targetPlaygroundProp);
    expect(playgroundMod.startPlaygroundActivity).toBe(playgroundStartMod.startPlaygroundActivity);
    expect(playgroundMod.tryPlaygroundConfirm).toBe(playgroundStartMod.tryPlaygroundConfirm);
    expect(playgroundMod.trySeesawAutoBoard).toBe(playgroundStartMod.trySeesawAutoBoard);
    const playgroundSrc = readFileSync("src/core/playground.ts", "utf8");
    const playgroundStartSrc = readFileSync("src/core/playground-start.ts", "utf8");
    expect(playgroundSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(playgroundStartSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(playgroundStartSrc).not.toMatch(/from\s+["']\.\/playground["']/);
    expect(playgroundSrc).toContain('from "./playground-start"');
    const matchedPlaygroundStart = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/playground-start.ts"));
    expect(matchedPlaygroundStart?.name).toBe("core-engine");

    // Milestone 572: pure zero-cycle, Pixi-free puzzles-render-geom headroom split
    expect(puzzlesRenderFxMod.SOLAR_BEAM_COLOR).toBe(puzzlesRenderGeomMod.SOLAR_BEAM_COLOR);
    expect(puzzlesRenderFxMod.LANTERN_BEAM_COLOR).toBe(puzzlesRenderGeomMod.LANTERN_BEAM_COLOR);
    expect(puzzlesRenderFxMod.prismBeamColor).toBe(puzzlesRenderGeomMod.prismBeamColor);
    expect(puzzlesRenderFxMod.polygonCenter).toBe(puzzlesRenderGeomMod.polygonCenter);
    expect(puzzlesRenderFxMod.pushableFrame).toBe(puzzlesRenderGeomMod.pushableFrame);
    expect(puzzlesRenderFxMod.mirrorArms).toBe(puzzlesRenderGeomMod.mirrorArms);
    expect(puzzlesRenderFxMod.goalAnchor).toBe(puzzlesRenderGeomMod.goalAnchor);
    expect(puzzlesRenderFxMod.evaluateSolveBurstParticles).toBe(
      puzzlesRenderGeomMod.evaluateSolveBurstParticles,
    );
    const puzzlesFxSrc = readFileSync("src/render/puzzles-render-fx.ts", "utf8");
    const puzzlesGeomSrc = readFileSync("src/render/puzzles-render-geom.ts", "utf8");
    expect(puzzlesFxSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(puzzlesFxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(puzzlesGeomSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(puzzlesGeomSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(puzzlesGeomSrc).not.toMatch(/from\s+["']pixi\.js["']/);
    expect(puzzlesGeomSrc).not.toMatch(/from\s+["']\.\/puzzles-render-fx["']/);
    const matchedPuzzlesGeom = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/render/puzzles-render-geom.ts"));
    expect(matchedPuzzlesGeom?.name).toBe("render-engine");

    // Milestone 646: Solved-Bell Golden Resonance Halo & WCAG 2.3.3 Reduced-Motion Solve Crown
    const burstCenter = { x: 470, y: 471 };
    const {
      evaluateSolveBurstParticles,
      SOLVE_BURST_TICKS,
      SOLVE_SPARKLE_COUNT,
    } = puzzlesRenderGeomMod;
    expect(evaluateSolveBurstParticles(burstCenter, -1, SOLVE_SPARKLE_COUNT, false)).toEqual([]);
    expect(
      evaluateSolveBurstParticles(burstCenter, SOLVE_BURST_TICKS, SOLVE_SPARKLE_COUNT, false),
    ).toEqual([]);
    expect(evaluateSolveBurstParticles(burstCenter, 10, 0, true)).toEqual([]);

    const liveEarly = evaluateSolveBurstParticles(burstCenter, 4, SOLVE_SPARKLE_COUNT, false);
    const liveMid = evaluateSolveBurstParticles(burstCenter, 18, SOLVE_SPARKLE_COUNT, false);
    expect(liveEarly).toHaveLength(SOLVE_SPARKLE_COUNT);
    expect(liveMid).toHaveLength(SOLVE_SPARKLE_COUNT);
    const radiusOf = (pt: { x: number; y: number }): number =>
      Math.hypot(pt.x - burstCenter.x, pt.y - burstCenter.y);
    expect(radiusOf(liveMid[0]!)).toBeGreaterThan(radiusOf(liveEarly[0]!));
    expect(liveMid[0]!.rotation).not.toBe(liveEarly[0]!.rotation);
    expect(liveMid[0]!.alpha).toBeCloseTo(0.95, 5);

    const rmEarly = evaluateSolveBurstParticles(burstCenter, 4, SOLVE_SPARKLE_COUNT, true);
    const rmMid = evaluateSolveBurstParticles(burstCenter, 18, SOLVE_SPARKLE_COUNT, true);
    const rmLate = evaluateSolveBurstParticles(burstCenter, 30, SOLVE_SPARKLE_COUNT, true);
    expect(rmEarly).toHaveLength(SOLVE_SPARKLE_COUNT);
    expect(rmMid).toHaveLength(SOLVE_SPARKLE_COUNT);
    for (let i = 0; i < SOLVE_SPARKLE_COUNT; i += 1) {
      expect(rmEarly[i]!.x).toBeCloseTo(rmMid[i]!.x, 6);
      expect(rmEarly[i]!.y).toBeCloseTo(rmMid[i]!.y, 6);
      expect(rmMid[i]!.x).toBeCloseTo(rmLate[i]!.x, 6);
      expect(rmMid[i]!.y).toBeCloseTo(rmLate[i]!.y, 6);
      expect(rmEarly[i]!.rotation).toBe(0);
      expect(rmMid[i]!.rotation).toBe(0);
      expect(rmLate[i]!.rotation).toBe(0);
      expect(rmMid[i]!.scale).toBe(0.52);
      expect(rmMid[i]!.alpha).toBeCloseTo(0.92, 5);
      expect(rmMid[i]!.alpha).toBeGreaterThan(rmEarly[i]!.alpha);
    }
    expect(puzzlesFxSrc).toContain("color: 0xffe58a, alpha: 0.58 + 0.18 * pulse");
    expect(puzzlesFxSrc).toContain("color: 0xfff8dc, alpha: 0.72 + 0.15 * pulse");
    expect(puzzlesFxSrc).toContain("const cx = def.x, cy = def.y - 34;");
    expect(puzzlesFxSrc).toContain("evaluateSolveBurstParticles(");
    expect(puzzlesFxSrc).not.toContain("solved === undefined || reducedMotion");

    // Milestone 585: pure zero-cycle puzzles-lasso-step.ts headroom split in core-engine.
    expect(puzzlesLassoMod.stepLassoSwing).toBe(puzzlesLassoStepMod.stepLassoSwing);
    const lassoSrc = readFileSync("src/core/puzzles-lasso.ts", "utf8");
    const lassoStepSrc = readFileSync("src/core/puzzles-lasso-step.ts", "utf8");
    expect(lassoSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(lassoStepSrc.trimEnd().split("\n").length).toBeLessThan(110);
    expect(lassoStepSrc).not.toMatch(/from\s+["']\.\/puzzles-lasso["']/);
    expect(lassoSrc).toContain('from "./puzzles-lasso-step"');
    const matchedLassoStep = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/puzzles-lasso-step.ts"));
    expect(matchedLassoStep?.name).toBe("core-engine");

    // Milestone 587: pure zero-cycle puzzles-confirm.ts headroom split in core-engine.
    expect(puzzlesMod.applyPuzzleConfirm).toBe(puzzlesConfirmMod.applyPuzzleConfirm);
    expect(puzzlesMod.tryPuzzleConfirm).toBe(puzzlesConfirmMod.tryPuzzleConfirm);
    expect(puzzlesMod.stepPuzzleIntercept).toBe(puzzlesConfirmMod.stepPuzzleIntercept);
    const puzzlesSrc = readFileSync("src/core/puzzles.ts", "utf8");
    const puzzlesConfirmSrc = readFileSync("src/core/puzzles-confirm.ts", "utf8");
    expect(puzzlesSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(puzzlesConfirmSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(puzzlesConfirmSrc).not.toMatch(/from\s+["']\.\/puzzles["']/);
    expect(puzzlesSrc).toContain('from "./puzzles-confirm"');
    const matchedPuzzlesConfirm = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/puzzles-confirm.ts"));
    expect(matchedPuzzlesConfirm?.name).toBe("core-engine");

    // Milestone 595 / Track E19HN: pure zero-cycle puzzle-parsers-parts.ts split in world-content.
    expect(parseBells(undefined, "test.json")).toBeUndefined();
    expect(parseGrapples(undefined, "test.json")).toBeUndefined();
    expect(parseBridges(undefined, "test.json")).toBeUndefined();
    expect(parseSteppingStones(undefined, "test.json")).toBeUndefined();
    expect(parseGoals(undefined, "test.json")).toBeUndefined();
    const puzzleParsersSrc = readFileSync("src/content/puzzle-parsers.ts", "utf8");
    const puzzlePartsSrc = readFileSync("src/content/puzzle-parsers-parts.ts", "utf8");
    expect(puzzleParsersSrc.trimEnd().split("\n").length).toBeLessThan(115);
    expect(puzzlePartsSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(puzzlePartsSrc).not.toMatch(/from\s+["']\.\/puzzle-parsers["']/);
    expect(puzzleParsersSrc).toContain('from "./puzzle-parsers-parts"');
    const matchedPuzzleParts = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/content/puzzle-parsers-parts.ts"));
    expect(matchedPuzzleParts?.name).toBe("world-content");

    // Milestone 601 / Track E19HQ: pure zero-cycle puzzles-collisions.ts split in core-engine.
    expect(puzzlesQueriesMod.PUSHABLE_CONFIRM_RANGE)
      .toBe(puzzlesCollisionsMod.PUSHABLE_CONFIRM_RANGE);
    expect(puzzlesQueriesMod.PUSHABLE_RESET_EPSILON)
      .toBe(puzzlesCollisionsMod.PUSHABLE_RESET_EPSILON);
    expect(puzzlesQueriesMod.isSteppingStoneGroupLit)
      .toBe(puzzlesCollisionsMod.isSteppingStoneGroupLit);
    expect(puzzlesQueriesMod.pushableFootprint).toBe(puzzlesCollisionsMod.pushableFootprint);
    expect(puzzlesQueriesMod.overriddenCrossingIds)
      .toBe(puzzlesCollisionsMod.overriddenCrossingIds);
    expect(puzzlesQueriesMod.puzzleSolidPolygons).toBe(puzzlesCollisionsMod.puzzleSolidPolygons);
    expect(puzzlesQueriesMod.availableHoldCompanion)
      .toBe(puzzlesCollisionsMod.availableHoldCompanion);
    expect(puzzlesQueriesMod.areaWithoutOverriddenCrossings)
      .toBe(puzzlesCollisionsMod.areaWithoutOverriddenCrossings);
    const queriesSrc = readFileSync("src/core/puzzles-queries.ts", "utf8");
    const collisionsSrc = readFileSync("src/core/puzzles-collisions.ts", "utf8");
    expect(queriesSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(collisionsSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(collisionsSrc).not.toMatch(/from\s+["']\.\/puzzles-queries["']/);
    expect(queriesSrc).toContain('from "./puzzles-collisions"');
    const matchedCollisions = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/puzzles-collisions.ts"));
    expect(matchedCollisions?.name).toBe("core-engine");

    // Landmark Milestone 610: Overworld Cozy Rest Plaque & Playground Activity Plaque
    // zero-churn aria-label & hover title parity (<= 270 lines).
    const restPlaqueSrc = readFileSync("src/ui/rest-plaque.ts", "utf8");
    expect(restPlaqueSrc.trimEnd().split("\n").length).toBeLessThan(158);
    expect(restPlaqueSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(restPlaqueSrc).toContain(
      "const summary = `${title} — ${subtitle}. Rested and refreshed.`;",
    );
    expect(restPlaqueSrc).toContain('setAttribute(plaque, "aria-label", summary);');
    expect(restPlaqueSrc).toContain('setAttribute(plaque, "title", summary);');
    expect(restPlaqueSrc).toContain(
      'if (plaque.hasAttribute("aria-label")) plaque.removeAttribute("aria-label");',
    );
    expect(restPlaqueSrc).toContain(
      'if (plaque.hasAttribute("title")) plaque.removeAttribute("title");',
    );

    expect(tsSrc).toContain('setAttribute(plaque, "aria-label", `${info.title}: ${info.badge}`);');
    expect(tsSrc).toContain('setAttribute(meterNode, "title", m.label);');
    expect(tsSrc).toContain(
      'if (plaque.hasAttribute("aria-label")) plaque.removeAttribute("aria-label");',
    );
    expect(tsSrc).toContain(
      'if (meterNode.hasAttribute("title")) meterNode.removeAttribute("title");',
    );

    // Milestone 652: Whole-party altitude-tracked Playground Joy Motes (<= 14 <= 32 pooled).
    expect(PLAYGROUND_COMPANION_MOTE_COUNT).toBe(2);
    expect(MAX_PLAYGROUND_COMPANIONS).toBe(3);

    const overridesMap = new Map<string, { x: number; y: number; lift: number }>([
      ["sue", { x: 1030, y: 440, lift: 24 }],
      ["jordan", { x: 1090, y: 452, lift: 10 }],
      ["maddie", { x: 920, y: 460, lift: 6 }],
      ["pond-pup", { x: 900, y: 470, lift: 4 }],
    ]);
    const fallbackPts: Point[] = [
      { x: 500, y: 490 },
      { x: 580, y: 492 },
      { x: 620, y: 498 },
      { x: 660, y: 504 },
    ];
    expect(playgroundJoyCompanionPoints(overridesMap, fallbackPts)).toEqual([
      { x: 1030, y: 416 },
      { x: 1090, y: 442 },
      { x: 920, y: 454 },
    ]);
    expect(playgroundJoyCompanionPoints(new Map(), fallbackPts)).toEqual(fallbackPts.slice(0, 3));
    expect(playgroundJoyCompanionPoints(undefined, fallbackPts)).toEqual(fallbackPts.slice(0, 3));

    const faeAnchor: Point = { x: 950, y: 422 };
    const threeCompanions: Point[] = [
      { x: 1030, y: 416 },
      { x: 1090, y: 442 },
      { x: 920, y: 454 },
    ];
    const fourCompanions: Point[] = [...threeCompanions, { x: 880, y: 470 }];
    const binoAct = {
      kind: "binoculars" as const, propId: "pass-lookout", tick: 12, sweepTicks: 180,
      vistaTarget: origin, vistaLabel: "Pinecone Lookout",
    };
    expect(computePlaygroundJoyMotes(faeAnchor, binoAct, 40, false, threeCompanions)).toEqual([]);

    const seesawAct = {
      kind: "seesaw" as const, propId: "park-seesaw", tick: 36, faeSide: "left" as const,
      partnerId: "sue", partnerStart: origin, tilt: 0.7, amplitude: 0.9,
      bounces: 2, lastBounceTick: 30, autoBoarded: false, returnPoint: origin,
    };
    const soloOmitted = computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false);
    const soloEmpty = computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false, []);
    expect(soloOmitted).toHaveLength(8);
    expect(soloEmpty).toEqual(soloOmitted);
    expect(
      computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false, threeCompanions.slice(0, 1)),
    ).toHaveLength(10);
    expect(
      computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false, threeCompanions.slice(0, 2)),
    ).toHaveLength(12);
    const fullSeesaw = computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false, threeCompanions);
    expect(fullSeesaw).toHaveLength(14);
    expect(computePlaygroundJoyMotes(faeAnchor, seesawAct, 48, false, fourCompanions)).toEqual(
      fullSeesaw,
    );
    expect(fullSeesaw.filter((m) => m.sprite === "heart")).toHaveLength(5);
    expect(fullSeesaw.filter((m) => m.sprite === "sparkle")).toHaveLength(8);

    // Low-momentum swing (hearts === 0) emits 2 sparkles per companion instead of hearts.
    const lowSwingAct = {
      kind: "swing" as const, propId: "park-swing", tick: 10, amplitude: 0.4,
      pumps: 0, lastPumpTick: -1, returnPoint: origin,
    };
    const lowSwingMotes = computePlaygroundJoyMotes(
      faeAnchor, lowSwingAct, 32, false, threeCompanions,
    );
    expect(lowSwingMotes).toHaveLength(11);
    expect(lowSwingMotes.filter((m) => m.sprite === "heart")).toHaveLength(0);
    expect(lowSwingMotes.filter((m) => m.sprite === "sparkle")).toHaveLength(10);

    // High-momentum swing, slide, and sandbox digs emit whole-party joy motes cleanly.
    const slideAct = {
      kind: "slide" as const, propId: "park-slide", tick: 20, duration: 60, returnPoint: origin,
    };
    expect(computePlaygroundJoyMotes(faeAnchor, slideAct, 20, false, threeCompanions))
      .toHaveLength(14);
    const sandboxAwarded = {
      kind: "sandbox" as const, propId: "park-sandbox", tick: 24, duration: 36,
      find: "clover-pebble" as const, awarded: true, coinsAwarded: 4,
    };
    expect(computePlaygroundJoyMotes(faeAnchor, sandboxAwarded, 24, false, threeCompanions))
      .toHaveLength(13);

    // Reduced Motion: strict rotation === 0 & tick-invariant coordinates for Fae + all companions.
    const rmSeesawA = computePlaygroundJoyMotes(faeAnchor, seesawAct, 12, true, threeCompanions);
    const rmSeesawB = computePlaygroundJoyMotes(faeAnchor, seesawAct, 240, true, threeCompanions);
    expect(rmSeesawA).toHaveLength(14);
    expect(rmSeesawA).toEqual(rmSeesawB);
    for (const mote of rmSeesawA) expect(mote.rotation).toBe(0);
    const compMotes = rmSeesawA.slice(8);
    expect(compMotes).toHaveLength(6);
    for (let i = 0; i < 3; i += 1) {
      const c = threeCompanions[i]!;
      expect(compMotes[i * 2]?.sprite).toBe("sparkle");
      expect(compMotes[i * 2]?.x).toBe(c.x - 28);
      expect(compMotes[i * 2 + 1]?.sprite).toBe("heart");
      expect(compMotes[i * 2 + 1]?.x).toBe(c.x + 28);
    }

    const pgVfxSrc = readFileSync("src/render/overworld-playground-vfx.ts", "utf8");
    const effectsSrc = readFileSync("src/render/overworld-effects.ts", "utf8");
    const viewSrc = readFileSync("src/render/view.ts", "utf8");
    expect(pgVfxSrc.trimEnd().split("\n").length).toBeLessThan(158);
    expect(pgVfxSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(effectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(viewSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(255);
    expect(effectsSrc).toContain("playgroundAnchor.companions ?? state.party,");
    expect(viewSrc).toContain("playgroundJoyCompanionPoints(pgOverrides?.party, state.party)");
  });
});
