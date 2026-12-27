import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseArcade,
  parseClawCalibration,
  parseCometCalibration,
  parseCookCalibration,
  parseFishCalibration,
  parseMoleCalibration,
  parseSkeeCalibration,
  parseTacoCalibration,
  storyTagErrors,
  storyTags,
} from "../../../src/content/load";
import {
  arcadeView,
  autosaveNeeded,
  blankInput,
  clawReach,
  clawView,
  cometObjectProgress,
  cometTravel,
  cometView,
  cookGoldenHalf,
  cookTime,
  cookView,
  cookZone,
  createState,
  distanceToPolygon,
  everyPropFootprint,
  fishAimPower,
  fishCatalogSummary,
  fishView,
  fishWavePosition,
  GENTLE_CLAW_REACH_SCALE,
  GENTLE_COMET_SPEED_SCALE,
  GENTLE_COOK_GOLDEN_SCALE,
  GENTLE_MOLE_UP_SCALE,
  GENTLE_SKEE_SPEED_SCALE,
  heldDown,
  inkFacts,
  journalNotes,
  moleHole,
  moleHoles,
  moleView,
  moleWindow,
  newClaw,
  newComet,
  newCook,
  newFish,
  newMole,
  newSkee,
  newTaco,
  nextRandom,
  openArcade,
  parseSave,
  pickFishCatch,
  pointInPolygon,
  presentCritters,
  serializeSave,
  skeePoints,
  skeeView,
  skeeZone,
  soundCues,
  startDialogue,
  step,
  stepArcade,
  tacoDirectionTopping,
  tacoShiftTicks,
  tacoView,
  targetInteractable,
  topPlush,
  type ActionFrame,
  type Area,
  type Battle,
  type ClawGame,
  type CometGame,
  type CometView,
  type CookDish,
  type CookGame,
  type Direction,
  type FishGame,
  type MoleGame,
  type MoleHole,
  type Point,
  type SkeeGame,
  type State,
  type TacoTopping,
} from "../../../src/core";
import { createInkState, inkVariable, runInk, type InkFacts } from "../../../src/core/ink";
import * as clawCore from "../../../src/core/claw";
import * as clawViewCore from "../../../src/core/claw-view";
import * as fishCore from "../../../src/core/fish";
import * as fishViewCore from "../../../src/core/fish-view";
import * as tacoCore from "../../../src/core/taco";
import * as tacoViewCore from "../../../src/core/taco-view";
import { clawGalleryStates, clawGalleryView } from "../../../src/dev/claw-gallery";
import { moleGalleryStates, moleGalleryView } from "../../../src/dev/mole-gallery";
import { skeeGalleryStates, skeeGalleryView } from "../../../src/dev/skee-gallery";
import {
  evaluateMinigameLedger,
  evaluateMinigameTrophy,
  gameHostExpression,
  type ValleyGameId,
} from "../../../src/platform/minigame-ledger";
import { resolveArcadeOutcome } from "../../../src/shell/feedback";
import {
  resolveArcadeOutcome as resolveArcadeOutcomeDirect,
} from "../../../src/shell/feedback-arcade";
import {
  defaultMinigameRecords,
  readMinigameRecords,
  recordMinigameResult,
  writeMinigameRecords,
  type MinigameRecords,
} from "../../../src/platform/minigame-records";
import { projectArcadeChallenger } from "../../../src/ui/arcade-challenger";
import {
  ARCADE_POPUP_LANE_STRIDE_COMPACT,
  ARCADE_POPUP_LANE_STRIDE_DESKTOP,
  allocateArcadePopupLane,
  classifyCometPopup,
  classifyFishPopup,
  classifyMolePopup,
  classifySkeePopup,
  classifyTacoPopup,
  computeArcadePopupOffset,
  formatArcadeBestText,
} from "../../../src/ui/arcade-popups";
import { formatArcadeTrophySummary } from "../../../src/ui/arcade-trophy";
import { atlasImagePath, parseAtlasJson } from "../../../src/ui/atlas";
import { clawLook, floorPoint, layoutClaw } from "../../../src/ui/claw-layout";
import {
  clawLook as clawLookDirect,
  floorPoint as floorPointDirect,
} from "../../../src/ui/claw-geometry";
import { cometFrame, cometLook, layoutComet } from "../../../src/ui/comet-layout";
import { cookFaeExpression } from "../../../src/ui/cook";
import {
  cookFaeExpression as cookFaeExpressionDirect,
} from "../../../src/ui/cook-stage";
import { encoreVictoryAriaLabel } from "../../../src/ui/encore-victory";
import { cookFront, foodCell, layoutCook } from "../../../src/ui/cook-layout";
import { measureContentBox, type Box } from "../../../src/ui/dom";
import { fishCell, layoutFish } from "../../../src/ui/fish-layout";
import {
  formatValleyGameCardSummary,
  HEADER_ARCADE_MARKUP,
} from "../../../src/ui/journal-arcade";
import { minigameFishBoostTag } from "../../../src/ui/minigame-weather";
import { layoutMole, moleFrame, moleLook } from "../../../src/ui/mole-layout";
import {
  EXPRESSION_CAST_IDS,
  expressionAtlasForCast,
  type PortraitExpression,
} from "../../../src/ui/portraits";
import {
  boardPoint,
  boardUnit,
  lanePoint,
  layoutSkee,
  skeeFrame,
  skeeLook,
} from "../../../src/ui/skee-layout";
import {
  boardPoint as boardPointDirect,
  boardUnit as boardUnitDirect,
  lanePoint as lanePointDirect,
  skeeFrame as skeeFrameDirect,
  skeeLook as skeeLookDirect,
} from "../../../src/ui/skee-geometry";
import { layoutTaco } from "../../../src/ui/taco-layout";
import { fishBookSlotTooltip } from "../../../src/ui/fish-stage";
import { tacoCustomerCastId, tacoCustomerExpression } from "../../../src/ui/taco-stage";
import { chunkGroups } from "../../../vite.config";
import arcadeJson from "../../../content/arcade.json";
import prizesJson from "../../../content/prizes.json";
import cometCalJson from "../../../public/assets/arcade/comet-cabinet.json";

const content = loadContent();
const { world } = content;
const { story } = world;
const none: ActionFrame = blankInput();
const confirmFrame: ActionFrame = { ...none, confirm: true };
const cancelFrame: ActionFrame = { ...none, cancel: true };

function fixtureOf(name: string) {
  const f = content.fixtures[name];
  if (f === undefined) throw new Error(`missing fixture ${name}`);
  return f;
}

const arcadeFixture = fixtureOf("arcade");
const newGameFixture = fixtureOf("new-game");
const bayFixture = fixtureOf("bay");
const hillsFixture = content.fixtures["hills-calm"] ?? fixtureOf("hills");

function areaOf(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`missing area ${id}`);
  return area;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asObject(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) throw new Error("expected object");
  return value;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function tickArcade(state: State, input: ActionFrame = none, gentleTiming = false): State {
  return { ...state, ...stepArcade(world, state, input, gentleTiming), previousInput: input };
}

function choosePlay(initial: State): State {
  let state = initial;
  for (let count = 0; count < 300; count += 1) {
    const dialogue = state.dialogue;
    if (dialogue === null) return state;
    if (dialogue.revealed < dialogue.text.length) {
      state = step(world, state, none).state;
    } else {
      state = step(world, state, confirmFrame).state;
      state = step(world, state, none).state;
    }
  }
  throw new Error("conversation did not finish");
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.width > 0 &&
    a.height > 0 &&
    b.width > 0 &&
    b.height > 0 &&
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function inside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  );
}

describe("arcade unlock and Mr. Pip", () => {
  const arcade = areaOf("arcade");
  const plaza = areaOf("plaza");

  function playKnot(ink: string, knot: string, calmed: Record<string, boolean> = {}) {
    const lines: string[] = [];
    const facts: InkFacts = {
      calmed,
      coins: 0,
      snacks: 0,
      prizes: [],
      plushesLeft: world.arcade.claw.heap.length,
      tickets: 0,
    };
    let result = runInk(story, ink, { type: "start", knot }, facts);
    for (let count = 0; count < 30; count += 1) {
      if (result.line !== null) lines.push(result.line.text);
      if (result.ended) break;
      result = result.choices.length > 0
        ? runInk(story, result.ink, { type: "choose", index: 0 }, facts)
        : runInk(story, result.ink, { type: "next" }, facts);
    }
    return { lines, ink: result.ink };
  }

  const fresh = createInkState(story, 1);
  const clubOpen = playKnot(playKnot(fresh, "school_raccoon").ink, "tree_house").ink;
  const claimed = playKnot(fresh, "clubhouse", { owl: true }).ink;

  function at(area: string, spawn: string, feet: Point, facing: Direction, ink: string): State {
    return { ...createState(world, { area, spawn, seed: 1 }), player: feet, facing, ink };
  }

  function walk(state: State, move: Point, ticks: number): State {
    let next = state;
    for (let t = 0; t < ticks && next.dialogue === null && next.transition === null; t += 1)
      next = step(world, next, { ...none, move }).state;
    return next;
  }

  it("gates the plaza arcade door on club_open and links inside/outside", () => {
    expect(inkVariable(story, claimed, "clubhouse_claimed")).toBe(true);
    const door = plaza.triggers.find((trigger) => trigger.id === "arcade-door");
    const spawn = plaza.spawns["arcade-door"];
    expect(door?.target).toEqual({ area: "arcade", spawn: "door" });
    expect(door?.requires).toEqual({ variable: "club_open", knot: "arcade_closed" });
    expect(arcade.triggers.find((trigger) => trigger.id === "door")?.target)
      .toEqual({ area: "plaza", spawn: "arcade-door" });
    if (spawn === undefined) throw new Error("missing arcade-door spawn");

    const locked = walk(at("plaza", "arcade-door", spawn, "up", fresh), { x: 0, y: -1 }, 60);
    expect(locked.dialogue).toMatchObject({ knot: "arcade_closed" });
    const open = walk(at("plaza", "arcade-door", spawn, "up", clubOpen), { x: 0, y: -1 }, 60);
    expect(open.transition?.target).toEqual({ area: "arcade", spawn: "door" });
  });

  it("runs Mr. Pip mini-boss encounter, rewards, post-calm dialogue, and journal notes", () => {
    const keeper = world.critters["arcade-keeper"];
    const placed = arcade.critters.find((piece) => piece.id === "arcade-keeper");
    if (keeper === undefined || placed === undefined) throw new Error("missing arcade-keeper");
    expect(keeper).toMatchObject({ species: "arcade-keeper", calmMax: 160, coins: 25 });

    const doorSpawn = arcade.spawns.door ?? { x: 0, y: 0 };
    expect(presentCritters(world, at("arcade", "door", doorSpawn, "up", claimed)).map((c) => c.key))
      .toEqual(["arcade-keeper"]);

    const touchStart: Point = { x: placed.point.x, y: placed.point.y + keeper.touchRadius + 30 };
    expect(walk(at("arcade", "door", touchStart, "up", claimed), { x: 0, y: -1 }, 30).battle)
      .toMatchObject({ critterId: "arcade-keeper", den: null });

    const battle: Battle = {
      critterId: "arcade-keeper",
      den: null,
      entry: placed.point,
      phase: "soothed",
      message: keeper.lines.soothed,
      revealed: keeper.lines.soothed.length,
      selected: 0,
      command: null,
      energy: 6,
      calm: keeper.calmMax,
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
    let state: State = { ...at("arcade", "door", placed.point, "up", claimed), battle };
    for (let count = 0; count < 20 && state.battle !== null; count += 1) {
      state = step(world, state, confirmFrame).state;
      state = step(world, state, none).state;
    }
    expect(state).toMatchObject({ coins: 25, stickers: ["arcade-keeper"] });
    expect(state.critters["arcade-keeper"]).toBe("calm");

    const talk = playKnot(state.ink, "arcade_keeper", { "arcade-keeper": true });
    expect(talk.lines.at(-1)).toContain("play here any time");

    const radius = world.tunables.playerRadius;
    const standable = (feet: Point): boolean =>
      pointInPolygon(feet, arcade.walkable) &&
      distanceToPolygon(feet, arcade.walkable) >= radius &&
      [...arcade.blockers, ...everyPropFootprint(arcade)].every(
        (polygon) => !pointInPolygon(feet, polygon) && distanceToPolygon(feet, polygon) >= radius,
      );
    const spots: [number, number, Direction][] = [
      [0, 45, "up"],
      [-45, 0, "right"],
      [45, 0, "left"],
      [0, -45, "down"],
    ];
    expect(
      spots.some(([dx, dy, facing]) => {
        const feet = { x: placed.point.x + dx, y: placed.point.y + dy };
        return (
          standable(feet) &&
          targetInteractable(world, { ...state, player: feet, facing })?.id ===
            "critter:arcade-keeper"
        );
      }),
    ).toBe(true);

    const plazaState = createState(world, { area: "plaza", spawn: "fountain", seed: 1 });
    expect(journalNotes(world, { ...plazaState, ink: clubOpen })[0]).toContain("THE ARCADE");
    const calmedNotes = journalNotes(world, {
      ...plazaState,
      ink: clubOpen,
      critters: { ...plazaState.critters, "arcade-keeper": "calm", principal: "calm" },
    });
    expect(calmedNotes.join(" ")).not.toContain("NEXT STOP");
  });
});

describe("claw machine core and layout", () => {
  const claw = world.arcade.claw;
  const calFile = "public/assets/arcade/claw-machine.json";
  const calibration = parseClawCalibration(readJson(calFile), calFile);

  const makeClaw = (phase: ClawGame["phase"], patch: Partial<ClawGame> = {}): ClawGame => ({
    ...newClaw(claw),
    phase,
    ...patch,
  });

  const withClaw = (game: ClawGame, prizes: string[] = []): State => ({
    ...createState(world, newGameFixture),
    arcade: game,
    prizes,
  });

  const clawIn = (state: State): ClawGame => {
    if (state.arcade?.game !== "claw") throw new Error("expected claw");
    return state.arcade;
  };

  function playToResult(initial: State, target: { x: number; z: number }) {
    let state: State = { ...initial, previousInput: none };
    const cues: string[] = [];
    let stop: { x: number; z: number } | null = null;
    const move = (input: ActionFrame) => {
      const next = step(world, state, input).state;
      cues.push(...soundCues(state, next, world));
      state = next;
      if (stop === null && state.arcade?.game === "claw" && state.arcade.phase === "dropping")
        stop = { x: state.arcade.x, z: state.arcade.z };
    };
    move(none);
    move(confirmFrame);
    const xTicks = Math.ceil((target.x - claw.railLeft) / claw.speed);
    for (let i = 0; i < xTicks; i += 1) move(confirmFrame);
    move(none);
    move(confirmFrame);
    const zTicks = Math.ceil((target.z - claw.depthFront) / claw.speed);
    for (let i = 0; i < zTicks; i += 1) move(confirmFrame);
    move(none);
    for (let i = 0; i < 1000 && state.arcade?.phase !== "result"; i += 1) move(none);
    const message = state.arcade?.game === "claw" ? state.arcade.message : "";
    move(confirmFrame);
    move(none);
    move(confirmFrame);
    return { state, cues, stop, message };
  }

  it("moves only on fresh holds, clamps at rails, and advances timed phases cleanly", () => {
    let state: State = { ...withClaw(makeClaw("ready")), previousInput: confirmFrame };
    expect(tickArcade(state, confirmFrame).arcade?.phase).toBe("ready");
    state = tickArcade({ ...state, previousInput: none }, confirmFrame);
    expect(clawIn(state)).toMatchObject({ phase: "sliding", x: claw.railLeft });
    for (let i = 0; i < 3; i += 1) state = tickArcade(state, confirmFrame);
    expect(clawIn(state).x).toBe(claw.railLeft + claw.speed * 3);
    state = tickArcade(state, none);
    expect(clawIn(state).phase).toBe("aiming");
    state = tickArcade(state, confirmFrame);
    expect(clawIn(state)).toMatchObject({ phase: "pushing", z: claw.depthFront });
    state = tickArcade(state, none);
    expect(clawIn(state).phase).toBe("dropping");

    const atRail = withClaw(makeClaw("sliding", { x: claw.railRight - claw.speed }));
    expect(tickArcade(atRail, confirmFrame).arcade).toMatchObject({
      phase: "aiming",
      x: claw.railRight,
    });
    const atBack = withClaw(makeClaw("pushing", { z: claw.depthBack - claw.speed }));
    expect(tickArcade(atBack, confirmFrame).arcade).toMatchObject({
      phase: "dropping",
      z: claw.depthBack,
    });

    const base = createState(world, newGameFixture);
    const frog = claw.heap.find((item) => item.prize === "frog-plush");
    if (frog === undefined) throw new Error("missing frog-plush");
    expect(topPlush(claw, base, frog.x + claw.reach, frog.z)?.prize).toBe("frog-plush");
    expect(topPlush(claw, base, frog.x + claw.reach + 1, frog.z)?.prize).not.toBe("frog-plush");
    expect(heldDown(claw, base, "frog-plush")).toBe(true);
    expect(heldDown(claw, base, "cat-plush")).toBe(false);
  });

  it("handles 3 tries, heap dependency order, cues, crowd plushes, and autosave boundary", () => {
    const baseArcade: State = {
      ...createState(world, arcadeFixture),
      coins: 30,
      critters: { ...createState(world, arcadeFixture).critters, "arcade-keeper": "calm" },
    };
    const cat = claw.heap.find((item) => item.prize === "cat-plush");
    const raccoon = claw.heap.find((item) => item.prize === "raccoon-plush");
    if (cat === undefined || raccoon === undefined) throw new Error("missing plushes");

    const opened = openArcade(world, { ...baseArcade, coins: 2 }, "claw", 2);
    const try1 = playToResult(opened, raccoon);
    expect(try1.message).toBe(claw.lines.stuck);
    expect(try1.state.arcade).toMatchObject({ phase: "ready", triesLeft: 2 });
    const try2 = playToResult(try1.state, { x: claw.railRight, z: claw.depthBack });
    expect(try2.message).toBe(claw.lines.missed);
    expect(try2.state.arcade).toMatchObject({ phase: "ready", triesLeft: 1 });
    const try3 = playToResult(try2.state, raccoon);
    expect(try3.state.arcade).toBeNull();

    const won = playToResult(openArcade(world, { ...baseArcade, coins: 2 }, "claw", 2), cat);
    expect(won.cues).toEqual(["claw-move", "claw-move", "claw-drop", "claw-grab", "prize-won"]);
    expect(won.state.prizes).toEqual(["cat-plush"]);
    expect(won.state.arcade).toBeNull();

    const initialView = clawView(world, withClaw(makeClaw("ready")), makeClaw("ready"));
    expect(initialView.plushes).toHaveLength(claw.heap.length + claw.crowd.length);
    expect(inkFacts(world, createState(world, newGameFixture)).plushesLeft).toBe(9);

    const before = withClaw(makeClaw("ready"));
    const after = tickArcade(before, none);
    expect(autosaveNeeded(before, after)).toBe(false);
    expect(autosaveNeeded(after, { ...after, arcade: null })).toBe(true);
  });

  it("validates claw content, perspective projection, depth sorting, and gallery bounds", () => {
    expect(() => parseArcade(arcadeJson, prizesJson)).not.toThrow();
    const copy = asObject(JSON.parse(JSON.stringify(arcadeJson)));
    asObject(copy.claw).tries = 0;
    expect(() => parseArcade(copy, prizesJson)).toThrow();
    expect(storyTagErrors(["play: claw 2"], world.areas)).toEqual([]);

    const badCal = asObject(readJson(calFile));
    badCal.chute = { mouth: [[310, 1032], [548, 1032], [511, 1111]] };
    expect(() => parseClawCalibration(badCal, calFile)).toThrow("invalid chute.mouth");

    const near = floorPoint(claw.box, calibration, 0.4, claw.box.width / 2, 0);
    const far = floorPoint(claw.box, calibration, 0.4, claw.box.width / 2, claw.box.depth);
    expect(far.box / near.box).toBeCloseTo((far.right - far.left) / (near.right - near.left), 9);

    for (const scale of [0.24, 0.5]) {
      for (const state of clawGalleryStates) {
        const view = clawGalleryView(world, arcadeFixture, state);
        if (view === null) throw new Error(`missing claw gallery ${state}`);
        const layout = layoutClaw(view, calibration, scale);
        const clawRect: Box = {
          x: layout.claw.x - layout.claw.size / 2,
          y: layout.claw.tip - layout.claw.size,
          width: layout.claw.size,
          height: layout.claw.size,
        };
        expect(inside(clawRect, layout.glass), `${state} claw`).toBe(true);
        for (const item of layout.plushes) {
          const box: Box = {
            x: item.x + 0.08 * item.size,
            y: item.y + 0.12 * item.size,
            width: 0.84 * item.size,
            height: (clawLook.base - 0.12) * item.size - item.hidden,
          };
          expect(inside(box, layout.glass), `${state} ${item.id}`).toBe(true);
        }
      }
    }
  });
});

describe("skee-ball core and layout", () => {
  const skee = world.arcade.skee;
  const calFile = "public/assets/arcade/skee-lane.json";
  const calibration = parseSkeeCalibration(readJson(calFile), calFile);

  const skeeOf = (state: State): SkeeGame => {
    if (state.arcade?.game !== "skee") throw new Error("expected skee");
    return state.arcade;
  };

  const holdForPoints = (points: number): number => {
    for (let held = 1; held < skee.powerTicks; held += 1)
      if (skeePoints(skee, skee.centre.x, held * skee.powerStep) === points) return held;
    throw new Error(`no hold scores ${points}`);
  };

  it("sweeps aim, scores rings/corners/floor, and plays a 5-ball game with cues", () => {
    for (const [index, ring] of skee.rings.entries()) {
      expect(skeePoints(skee, skee.centre.x, skee.centre.y + ring.radius)).toBe(ring.points);
      expect(skeePoints(skee, skee.centre.x, skee.centre.y + ring.radius + 1))
        .toBe(skee.rings[index + 1]?.points ?? skee.floor);
    }
    expect(skeePoints(skee, skee.corners.x, skee.corners.y + skee.corners.radius))
      .toBe(skee.corners.points);
    expect(skeePoints(skee, 0, skee.board.height + 1)).toBe(skee.floor);

    const started = runInk(
      story,
      createInkState(story, 1),
      { type: "start", knot: "skee_ball" },
      {
        calmed: { "arcade-keeper": true },
        coins: 2,
        snacks: 0,
        prizes: [],
        plushesLeft: 9,
        tickets: 0,
      },
    );
    if (started.line === null) throw new Error("skee knot did not start");
    const base = createState(world, arcadeFixture);
    let state = choosePlay({
      ...base,
      coins: 2,
      ink: started.ink,
      critters: { ...base.critters, "arcade-keeper": "calm" },
      dialogue: {
        knot: "skee_ball",
        speaker: started.line.speaker,
        text: started.line.text,
        revealed: 0,
        choices: started.choices,
        selected: 0,
        ended: started.ended,
      },
    });
    expect(state.coins).toBe(0);

    const cues: string[] = [];
    const move = (input: ActionFrame) => {
      const next = step(world, state, input).state;
      cues.push(...soundCues(state, next, world));
      state = next;
    };
    const planned = [
      { x: skee.centre.x, held: Math.round(skee.centre.y / skee.powerStep), points: 50 },
      { x: skee.corners.x, held: Math.round(skee.corners.y / skee.powerStep), points: 100 },
      { x: skee.centre.x, held: skee.powerTicks, points: skee.floor },
      { x: skee.centre.x, held: holdForPoints(40), points: 40 },
      { x: skee.centre.x, held: holdForPoints(20), points: 20 },
    ];
    for (const item of planned) {
      while (skeeOf(state).aim !== item.x) move(none);
      move(confirmFrame);
      move(none);
      move(confirmFrame);
      for (let h = 1; h < item.held; h += 1) move(confirmFrame);
      move(none);
      for (let i = 0; i < skee.rollTicks + skee.hopTicks + skee.scoreTicks; i += 1) move(none);
      expect(skeeOf(state).throws.at(-1)?.points).toBe(item.points);
    }
    expect(skeeOf(state).phase).toBe("result");
    expect(state.tickets).toBe(22);
    expect(cues).toContain("skee-hundred");
    expect(cues.at(-1)).toBe("tickets-won");

    move(confirmFrame);
    move(none);
    move(confirmFrame);
    expect(state.arcade).toBeNull();
    expect(skeeZone(skee, skee.centre.x, skee.centre.y)).toEqual({ kind: "ring", index: 0 });
  });

  it("validates skee content, trade tags, and layout frame invariants", () => {
    const copy = asObject(JSON.parse(JSON.stringify(arcadeJson)));
    asObject(copy.skee).floor = 0;
    expect(() => parseArcade(copy, prizesJson)).toThrow(/floor/);

    const tags = storyTags(story).filter((tag) => tag.startsWith("trade:"));
    const prices = Object.fromEntries(world.arcade.counter.prizes.map((p) => [p.prize, p.price]));
    expect(storyTagErrors(tags, world.areas, prices)).toEqual([]);

    const badCal = asObject(readJson(calFile));
    badCal.board = { x: 902, y: 900, w: 593, h: 460 };
    expect(() => parseSkeeCalibration(badCal, calFile)).toThrow("invalid board");

    const frame = skeeFrame(calibration);
    expect(frame.y).toBeLessThanOrEqual(calibration.plate.y);
    expect(frame.y + frame.h).toBeGreaterThanOrEqual(
      lanePoint(calibration, 1, 0, skeeLook.arrowAt).y,
    );

    const view = skeeView(world, newSkee(skee));
    expect(skee.board.width * boardUnit(view, calibration))
      .toBeLessThanOrEqual(calibration.board.w + 0.001);
    const foot = boardPoint(view, calibration, 0.4, 0, 0);
    expect(Math.abs(foot.x - (calibration.board.x + calibration.board.w / 2) * 0.4))
      .toBeLessThanOrEqual(1);

    for (const state of skeeGalleryStates) {
      const gView = skeeGalleryView(world, arcadeFixture, state);
      if (gView === null) throw new Error(`missing skee gallery ${state}`);
      const layout = layoutSkee(gView, calibration, 0.35);
      expect(inside(layout.board, layout.frame), `${state} board`).toBe(true);
      expect(inside(layout.plate, layout.frame), `${state} plate`).toBe(true);
      if (layout.meter !== null) expect(inside(layout.meter, layout.frame)).toBe(true);
    }
  });
});

describe("boop-a-mole core and layout", () => {
  const mole = world.arcade.mole;
  const calFile = "public/assets/arcade/mole-cabinet.json";
  const calibration = parseMoleCalibration(readJson(calFile), calFile);

  const pressHole = (hole: MoleHole): ActionFrame =>
    hole === "middle"
      ? confirmFrame
      : {
          ...none,
          move:
            hole === "up"
              ? { x: 0, y: -1 }
              : hole === "down"
                ? { x: 0, y: 1 }
                : hole === "left"
                  ? { x: -1, y: 0 }
                  : { x: 1, y: 0 },
        };

  const moleOf = (state: State): MoleGame => {
    if (state.arcade?.game !== "mole") throw new Error("expected mole");
    return state.arcade;
  };

  it("draws non-repeating mole orders, maps fresh hole inputs, and pays tickets with cues", () => {
    const base = { ...createState(world, arcadeFixture), rng: 12345 };
    const [round, after] = newMole(mole, base);
    let expected = base;
    for (let i = 0; i < mole.moles; i += 1) [, expected] = nextRandom(expected);
    expect(after.rng).toBe(expected.rng);
    expect(round.order).toHaveLength(mole.moles);
    round.order.forEach((hole, index) => expect(hole).not.toBe(round.order[index - 1]));

    expect(moleHole(pressHole("up"), pressHole("up"))).toBeNull();
    expect(moleHole({ ...none, confirm: true, move: { x: 1, y: -1 } }, none)).toBe("middle");

    let state = openArcade(world, { ...createState(world, arcadeFixture), coins: 2 }, "mole", 2);
    const order = [...moleOf(state).order];
    const cues: string[] = [];
    const move = (input: ActionFrame) => {
      const next = step(world, state, input).state;
      cues.push(...soundCues(state, next, world));
      state = next;
    };
    for (let i = 0; i < mole.readyTicks; i += 1) move(none);
    for (const [index, hole] of order.entries()) {
      for (let t = 0; t < mole.riseTicks; t += 1)
        move(index % 2 === 0 && t === 2 ? pressHole(hole) : none);
      if (index === 1) {
        const empty = moleHoles.find((candidate) => candidate !== hole);
        if (empty === undefined) throw new Error("missing empty hole");
        move(pressHole(empty));
      }
      while (moleOf(state).phase === "playing" && moleOf(state).mole === index) move(none);
    }
    expect(state.tickets).toBe(Math.ceil(order.length / 2) * mole.ticketsPerBoop);
    expect(cues.filter((c) => c === "mole-pop")).toHaveLength(mole.moles);
    expect(cues.filter((c) => c === "mole-boop")).toHaveLength(Math.ceil(order.length / 2));
    expect(cues).toContain("mole-whiff");
    expect(cues.at(-1)).toBe("tickets-won");
  });

  it("validates mole content, calibration, layout framing, and gallery faces", () => {
    const copy = asObject(JSON.parse(JSON.stringify(arcadeJson)));
    asObject(copy.mole).moles = 1;
    expect(() => parseArcade(copy, prizesJson)).toThrow(/mole\.moles/);
    expect(storyTagErrors(["play: mole 2"], world.areas)).toEqual([]);

    const badCal = asObject(readJson(calFile));
    badCal.plate = { x: 394, y: -20, w: 812, h: 255 };
    expect(() => parseMoleCalibration(badCal, calFile)).toThrow("invalid plate");

    const frame = moleFrame(calibration);
    expect(frame.y).toBeLessThanOrEqual(calibration.plate.y);
    const [round] = newMole(mole, createState(world, arcadeFixture));
    const layout = layoutMole(moleView(world, { ...round, phase: "playing", stage: "up" }),
      calibration, 0.35);
    for (const at of layout.holes) {
      expect(at.box.y).toBeGreaterThanOrEqual(layout.plate.y + layout.plate.height - 1);
      expect(at.box.x + at.box.width).toBeLessThanOrEqual(layout.width);
      expect(Math.abs(at.box.width - moleLook.size * calibration.holes[at.hole].rx * 0.35))
        .toBeLessThanOrEqual(1);
    }

    const faces: Record<string, string | null> = {};
    for (const state of moleGalleryStates) {
      const view = moleGalleryView(world, arcadeFixture, state);
      if (view === null) throw new Error(`missing mole gallery ${state}`);
      faces[state] = view.holes.find((item) => item.mole !== null)?.mole?.face ?? null;
    }
    expect(faces).toEqual({
      "mole-ready": null,
      "mole-rising": "up",
      "mole-up": "up",
      "mole-booped": "booped",
      "mole-giggle": "giggle",
      "mole-whiff": "up",
      "mole-result": null,
    });
  });
});

describe("comet cruise core, calibration, and layout", () => {
  const comet = world.arcade.comet;
  const calibration = parseCometCalibration(cometCalJson, "comet-cabinet.json");
  const rightFrame: ActionFrame = { ...none, move: { x: 1, y: 0 } };
  const leftFrame: ActionFrame = { ...none, move: { x: -1, y: 0 } };

  const run = (state: State, inputs: ActionFrame[]): State =>
    inputs.reduce((cur, input) => step(world, cur, input).state, state);
  const idle = (ticks: number): ActionFrame[] =>
    Array.from({ length: Math.max(0, ticks) }, () => none);
  const cometOf = (state: State): CometGame => {
    if (state.arcade?.game !== "comet") throw new Error("expected comet");
    return state.arcade;
  };
  const steerTo = (state: State, lane: 0 | 1 | 2): State => {
    let cur = state;
    while (cometOf(cur).lane !== lane)
      cur = run(cur, [cometOf(cur).lane < lane ? rightFrame : leftFrame, none]);
    return run(cur, idle(comet.moveTicks));
  };

  it("draws deterministic lanes, catches stars, wobbles on rocks, and ends cleanly", () => {
    expect(cometTravel(comet, 0)).toBe(96);
    expect(cometTravel(comet, 23)).toBe(60);

    const [drawn, after] = newComet(comet, createState(world, arcadeFixture));
    expect(drawn.objects.filter((o) => o.kind === "star")).toHaveLength(16);
    expect(drawn.objects.filter((o) => o.kind === "rock")).toHaveLength(8);
    expect(drawn.objects[0]?.kind).toBe("star");
    drawn.objects.slice(1).forEach((obj, i) => {
      expect(obj.lane).not.toBe(drawn.objects[i]?.lane);
      expect(obj.kind === "rock" && drawn.objects[i]?.kind === "rock").toBe(false);
    });
    expect(after.rng).not.toBe(createState(world, arcadeFixture).rng);

    const opened = openArcade(world, { ...createState(world, arcadeFixture), coins: 2 }, "comet",
      2);
    const playing = run(opened, idle(comet.readyTicks));
    expect(cometOf(playing).phase).toBe("playing");

    const first = cometOf(opened).objects[0];
    if (first === undefined) throw new Error("missing first object");
    let atStar = steerTo(playing, first.lane);
    atStar = run(atStar, idle(first.spawn + cometTravel(comet, 0) - cometOf(atStar).elapsed));
    expect(cometOf(atStar)).toMatchObject({ caught: 1, tickets: comet.ticketsPerStar });

    const rockIdx = cometOf(opened).objects.findIndex((o) => o.kind === "rock");
    const rock = cometOf(opened).objects[rockIdx];
    if (rock === undefined) throw new Error("missing rock");
    let atRock = run(playing, idle(rock.spawn - comet.gapTicks));
    atRock = steerTo(atRock, rock.lane);
    atRock = run(atRock, idle(rock.spawn + cometTravel(comet, rockIdx) - cometOf(atRock).elapsed));
    expect(cometOf(atRock).bumps).toBe(1);
    expect(cometView(world, cometOf(atRock)).rocket.wobble).toBe(1);

    const last = cometOf(playing).objects.length - 1;
    const end = last * comet.gapTicks + cometTravel(comet, last) + comet.passTicks;
    let finished = run(playing, idle(end));
    expect(cometOf(finished).phase).toBe("result");
    finished = run(finished, [confirmFrame, none, confirmFrame]);
    expect(finished.arcade).toBeNull();
  });

  it("validates comet calibration, perspective layout, and real-run field containment", () => {
    const validCal = {
      image: "cabinet.webp",
      size: { w: 1600, h: 1988 },
      marquee: { x: 214, y: 76, w: 1173, h: 321 },
      screen: { x: 341, y: 688, w: 919, h: 649 },
      field: { x: 382, y: 715, w: 841, h: 594 },
      deck: { x: 429, y: 1379, w: 836, h: 231 },
    };
    expect(parseCometCalibration(validCal, "test.json").image).toBe("cabinet.webp");
    expect(() =>
      parseCometCalibration({ ...validCal, field: { ...validCal.field, x: 300 } }, "test.json"),
    ).toThrow();
    expect(() =>
      parseCometCalibration({ ...validCal, deck: { ...validCal.deck, y: 600 } }, "test.json"),
    ).toThrow();

    const frame = cometFrame(calibration);
    expect(frame.y + frame.h).toBe(calibration.deck.y + calibration.deck.h);

    const sampleView: CometView = {
      game: "comet",
      phase: "playing",
      rocket: { lane: 1, position: 1, lean: 0, wobble: 0 },
      objects: [{ kind: "star", lane: 0, progress: 0.5, flash: 0 }],
      caught: 0,
      total: 16,
      left: 16,
      hint: null,
      message: "",
      revealed: 0,
    };
    const layout = layoutComet(sampleView, calibration, 0.42);
    expect(layout.rocket.y + layout.rocket.height).toBeLessThanOrEqual(layout.field.height);
    expect(layout.objects[0]?.frame).toBe("star");
    expect(layout.objects[0]?.opacity).toBe(1);

    const foot = 1 / cometLook.row;
    const faded = layoutComet(
      { ...sampleView, objects: [{ kind: "rock", lane: 1, progress: foot, flash: 0 }] },
      calibration,
      0.42,
    );
    expect(faded.objects[0]?.opacity).toBe(0);
  });
});

describe("microwave cooking core and layout", () => {
  const cook = world.arcade.cook;
  const calFile = "public/assets/arcade/microwave.json";
  const calibration = parseCookCalibration(readJson(calFile), calFile);

  const openCook = (dish: CookDish): State => ({
    ...createState(world, arcadeFixture),
    arcade: newCook(dish),
  });
  const cookOf = (state: State): CookGame => {
    if (state.arcade?.game !== "cook") throw new Error("expected cook");
    return state.arcade;
  };
  const hold = (state: State, ticks: number): State => {
    let next = state;
    for (let i = 0; i < ticks && next.arcade !== null; i += 1) {
      next = tickArcade(next, confirmFrame);
      if (cookOf(next).phase !== "cooking") break;
    }
    return tickArcade(next, none);
  };

  it("cooks across frozen pause, golden window, over/burnt caps, and pays snacks", () => {
    const tps = cook.ticksPerSecond;
    const cases: [CookDish, number, number][] = [
      ["nuggets", 60 * tps, 3],
      ["nuggets", 40 * tps, 2],
      ["nuggets", 100 * tps, 1],
      ["mac", 90 * tps, 3],
    ];
    for (const [dish, cooked, paid] of cases) {
      const start = openCook(dish);
      let s = hold(start, cooked);
      expect(cookOf(s).phase).toBe("ding");
      for (let i = 0; i < 200 && cookOf(s).phase === "ding"; i += 1) s = tickArcade(s, none);
      expect(s.snacks - start.snacks).toBe(paid);
      s = tickArcade(tickArcade(s, confirmFrame), none);
      s = tickArcade(tickArcade(s, confirmFrame), none);
      expect(s.arcade).toBeNull();
    }

    const paused = hold(openCook("mac"), 40);
    expect(cookOf(paused)).toMatchObject({ phase: "paused", cooked: 40 });
    const finished = hold(hold(paused, 40), 100);
    expect(cookOf(finished)).toMatchObject({ phase: "ding", cooked: 180 });

    expect(cookTime(125)).toBe("2:05");
    expect(cookFront(cookView(world, newCook("nuggets")))).toContain("1:00");
    expect(cookFront(cookView(world, { ...newCook("nuggets"), phase: "cooking", cooked: 20 })))
      .toBe("Dino nuggets · Heat 1:00");
  });

  it("validates cook calibration, atlas cells, turntable bounds, and steam/smoke wisps", () => {
    const rawCal = asObject(readJson(calFile));
    expect(() =>
      parseCookCalibration(
        { ...rawCal, plate: { ...calibration.plate, cy: calibration.glass.y } },
        calFile,
      ),
    ).toThrow(/plate/);

    const atlas = asObject(readJson("public/assets/arcade/cook-food.json"));
    const frames = asObject(atlas.frames);
    for (const dish of ["nuggets", "mac"]) {
      expect(frames[dish]).toMatchObject({
        frame: { w: foodCell.w, h: foodCell.h },
        anchor: { x: foodCell.footX / foodCell.w, y: foodCell.footY / foodCell.h },
      });
    }

    const layout = layoutCook(cookView(world, { ...newCook("nuggets"), cooked: 70 }),
      calibration, 0.5);
    const footY = layout.glass.y + layout.food.y + foodCell.footY * 0.5;
    expect(footY).toBeLessThan(layout.glass.y + layout.glass.height);
    expect(layout.wisps).toHaveLength(4);
    const smoke = layoutCook(
      cookView(world, { ...newCook("nuggets"), cooked: 200, phase: "ding" }),
      calibration,
      0.5,
    ).wisps;
    expect(Math.max(...smoke.map((p) => p.opacity))).toBeGreaterThan(0.55);
  });
});

describe("bubblegum bay fishing core and layout", () => {
  const fish = world.arcade.fish;
  const calFile = "public/assets/arcade/fishing-dock.json";
  const calibration = parseFishCalibration(readJson(calFile), calFile);

  const startFishing = (seed = 7, caughtFish?: Record<string, number>): State => ({
    ...openArcade(world, createState(world, bayFixture, seed), "fish", 0),
    ...(caughtFish === undefined ? {} : { caughtFish }),
  });
  const fishOf = (state: State): FishGame => {
    if (state.arcade?.game !== "fish") throw new Error("expected fish");
    return state.arcade;
  };
  const castToBite = (initial: State, aimTicks: number) => {
    let state = initial;
    for (let i = 0; i < aimTicks; i += 1) state = step(world, state, none).state;
    state = step(world, state, confirmFrame).state;
    state = step(world, state, none).state;
    for (let i = 0; i < 400 && state.arcade?.game === "fish" && state.arcade.phase !== "bite";
      i += 1) {
      state = step(world, state, none).state;
    }
    return state;
  };

  it("handles aim sweep, bite timing, gentle reeling, catches, cues, cancel, and save v11", () => {
    expect(fishAimPower(0, fish.aimPeriod)).toBe(0);
    expect(fishAimPower(fish.aimPeriod / 2, fish.aimPeriod)).toBe(1);

    const bite = castToBite(startFishing(17), 36);
    expect(fishOf(bite).phase).toBe("bite");

    const cues: string[] = [];
    let state = startFishing(17);
    const rec = (input: ActionFrame) => {
      const next = step(world, state, input).state;
      cues.push(...soundCues(state, next, world));
      state = next;
    };
    for (let i = 0; i < 36; i += 1) rec(none);
    rec(confirmFrame);
    rec(none);
    for (let i = 0; i < 400 && fishOf(state).phase !== "bite"; i += 1) rec(none);
    rec(confirmFrame);
    rec(none);
    for (let i = 0; i < 400 && state.arcade?.game === "fish" && state.arcade.phase === "reeling";
      i += 1) {
      const g = fishOf(state);
      rec(g.hookPos + g.hookVel * 3 < g.fishPos ? confirmFrame : none);
    }
    expect(fishOf(state).phase).toBe("result");
    expect(fishOf(state).isNew).toBe(true);
    for (const cue of ["fish-cast", "fish-nibble", "fish-bite", "fish-reel", "fish-catch"])
      expect(cues).toContain(cue);

    const hooked = step(world, castToBite(startFishing(23), 30), confirmFrame).state;
    const normalV = arcadeView(world, hooked, false);
    const gentleV = arcadeView(world, hooked, true);
    if (normalV?.game !== "fish" || gentleV?.game !== "fish") throw new Error("expected fish view");
    expect(gentleV.zoneHalf).toBeCloseTo(normalV.zoneHalf + 0.08, 6);

    const found = new Set<string>();
    for (let p = 0; p <= 1.001; p += 0.2)
      for (let r = 0; r < 1; r += 0.02)
        found.add(pickFishCatch(fish.catches, Math.min(1, p), r).id);
    expect([...found].sort()).toEqual(fish.catches.map((i) => i.id).sort());
    expect(fishWavePosition(0.019, 421, 100)).toBeGreaterThanOrEqual(0.14);

    expect(step(world, step(world, startFishing(3), none).state, cancelFrame).state.arcade)
      .toBeNull();

    const template = createState(world, bayFixture);
    const saved: State = { ...template, caughtFish: { minnow: 2, starfish: 1 } };
    const encoded = serializeSave(saved);
    expect(JSON.parse(encoded)).toMatchObject({ version: 11 });
    expect(parseSave(encoded, template)?.caughtFish).toEqual({ minnow: 2, starfish: 1 });
    expect(fishCatalogSummary(world, saved)).toEqual({ caught: 2, total: 6, trophy: true });
  });

  it("matches fish atlas cells and fits all responsive viewports cleanly", () => {
    const atlas = asObject(readJson("public/assets/arcade/fish-catches.json"));
    const frames = asObject(atlas.frames);
    for (const item of fish.catches) {
      expect(frames[item.frame]).toMatchObject({ frame: { w: fishCell.w, h: fishCell.h } });
    }
    const view = fishView(world, startFishing(17, { minnow: 1 }), {
      ...newFish(fish),
      phase: "result",
      caught: "starfish",
      isNew: true,
      message: fish.catches[5]?.line ?? "",
      revealed: 99,
    });
    for (const vp of [{ width: 667, height: 375, touch: true }, { width: 1280, height: 720,
      touch: false }]) {
      const availW = vp.width - (vp.touch ? 226 : 40);
      const availH = vp.height - 56;
      const scale = Math.min(availW / calibration.size.w, availH / calibration.size.h);
      const layout = layoutFish(view, calibration, scale);
      expect(layout.book.y + layout.book.height).toBeLessThan(layout.catchCard.y);
      expect(layout.catchCard.y + layout.catchCard.height)
        .toBeLessThan(Math.round(calibration.dockY * scale));
    }
  });
});

describe("taco truck kitchen core and layout", () => {
  const TOPPING_MOVE: Readonly<Record<TacoTopping, { x: number; y: number }>> = {
    beans: { x: 0, y: -1 },
    cheese: { x: 1, y: 0 },
    salsa: { x: 0, y: 1 },
    avocado: { x: -1, y: 0 },
  };
  const openTaco = (seed = 42, gentleTiming = false): State =>
    openArcade(world, createState(world, hillsFixture, seed), "taco", 0, gentleTiming);

  it("generates deterministic orders, widens timer under gentleTiming, and runs a shift", () => {
    const [roundA] = newTaco(world.arcade.taco, createState(world, hillsFixture, 99));
    const [roundB] = newTaco(world.arcade.taco, createState(world, hillsFixture, 99));
    expect(roundA).toEqual(roundB);
    expect(roundA.orders.map((o) => o.recipe.length)).toEqual([3, 4, 5]);
    expect(new Set(roundA.orders.map((o) => o.customer)).size).toBe(3);

    const [gentle] = newTaco(world.arcade.taco, createState(world, hillsFixture, 17), true);
    expect(gentle.timeLeft).toBe(1620);
    expect(tacoShiftTicks(world.arcade.taco, true)).toBe(1620);
    expect(gentle.orders.map((o) => o.recipe.length)).toEqual([3, 4, 4]);

    expect(tacoDirectionTopping({ ...none, move: { x: 0, y: -1 } }, none)).toBe("beans");
    expect(tacoDirectionTopping({ ...none, move: { x: 1, y: 0 } }, none)).toBe("cheese");
    expect(tacoDirectionTopping({ ...none, move: { x: 0, y: 1 } }, none)).toBe("salsa");
    expect(tacoDirectionTopping({ ...none, move: { x: -1, y: 0 } }, none)).toBe("avocado");
    expect(step(world, openTaco(5), cancelFrame).state.arcade).toBeNull();

    let state = openTaco(31);
    const startCoins = state.coins;
    const startSnacks = state.snacks;
    const cues: string[] = [];
    const advance = (input: ActionFrame) => {
      const next = step(world, state, input).state;
      cues.push(...soundCues(state, next, world));
      state = next;
    };
    advance(confirmFrame);
    advance(none);
    for (let guard = 0; guard < 400 && state.arcade?.game === "taco"; guard += 1) {
      if (state.arcade.phase === "serving") {
        const nextTop = state.arcade.orders[state.arcade.orderIndex]?.recipe[
          state.arcade.stepIndex
        ];
        if (nextTop === undefined) break;
        advance({ ...none, move: TOPPING_MOVE[nextTop] });
        advance(none);
      } else if (state.arcade.phase === "order-clear") {
        advance(none);
      } else {
        break;
      }
    }
    expect(state.coins).toBe(startCoins + 16);
    expect(state.snacks).toBe(startSnacks + 2);
    expect(cues).toContain("taco-top");
    expect(cues).toContain("taco-order");

    let shop = startDialogue(
      world,
      { ...createState(world, hillsFixture, 1), coins: 20 },
      "taco_chef_calm.mateo_shop",
    );
    for (let i = 0; i < 60 && shop.dialogue !== null && shop.dialogue.choices.length === 0; i++) {
      shop = step(world, step(world, shop, confirmFrame).state, none).state;
    }
    shop = step(world, shop, { ...none, choose: 1 }).state;
    for (let i = 0; i < 20 && shop.dialogue !== null; i += 1)
      shop = step(world, step(world, shop, confirmFrame).state, none).state;
    expect(shop.arcade?.game).toBe("taco");
  });

  it("validates taco calibration, atlas, popups, and zero-overlap responsive layout", () => {
    const calPath = "public/assets/arcade/taco-truck.json";
    const calibration = parseTacoCalibration(readJson(calPath), calPath);
    expect(existsSync(`public/assets/arcade/${calibration.image}`)).toBe(true);

    const atlasPath = "public/assets/arcade/taco-ingredients.json";
    const atlas = parseAtlasJson(readJson(atlasPath), atlasPath);
    expect(existsSync(atlasImagePath(atlasPath, atlas))).toBe(true);
    for (const f of ["shell", "beans", "cheese", "salsa", "avocado", "lime"])
      expect(atlas.frames[f]).toBeDefined();

    expect(classifyTacoPopup(null, null, 0, "serving", false)).toBeNull();
    expect(classifyTacoPopup(0, "serving", 10, "serving", false)).toEqual({
      kind: "boop",
      text: "+10",
    });
    expect(classifyTacoPopup(195, "order-clear", 195, "result", true)).toEqual({
      kind: "rare",
      text: "★ SPOTLESS!",
    });

    const state = step(world, openTaco(15), confirmFrame).state;
    const view = arcadeView(world, state);
    if (view === null || view.game !== "taco") throw new Error("expected taco view");
    for (const vp of [{ width: 667, height: 375 }, { width: 1280, height: 720 }]) {
      const scale = Math.min((vp.width - 40) / calibration.size.w,
        (vp.height - 56) / calibration.size.h);
      const layout = layoutTaco(view, calibration, scale);
      const parts = [
        layout.ticket,
        layout.hud,
        layout.escape,
        layout.orderBanner,
        layout.shell,
        layout.front,
        ...layout.bowls.map((b) => b.box),
      ];
      for (let i = 0; i < parts.length; i += 1)
        for (let j = i + 1; j < parts.length; j += 1) {
          const a = parts[i];
          const b = parts[j];
          if (a !== undefined && b !== undefined) expect(overlaps(a, b)).toBe(false);
        }
    }
  });
});

describe("gentle timing modifiers across all 6 minigames", () => {
  it("applies exact gentle timing modifiers to claw, skee, mole, comet, and cook", () => {
    const base = createState(world, arcadeFixture);

    // 1. Claw reach & grab tolerance.
    const claw = world.arcade.claw;
    expect(clawReach(claw, true)).toBeCloseTo(claw.reach * GENTLE_CLAW_REACH_SCALE, 5);
    expect(topPlush(claw, base, 480 + 56, 275, false)?.prize).not.toBe("pup-plush");
    expect(topPlush(claw, base, 480 + 56, 275, true)?.prize).toBe("pup-plush");

    // 2. Skee-Ball aim & power fill speed.
    const skee = world.arcade.skee;
    let nSkee: State = { ...base, arcade: newSkee(skee) };
    let gSkee: State = { ...base, arcade: newSkee(skee) };
    for (let i = 0; i < 10; i += 1) {
      nSkee = tickArcade(nSkee, none, false);
      gSkee = tickArcade(gSkee, none, true);
    }
    if (nSkee.arcade?.game === "skee" && gSkee.arcade?.game === "skee") {
      const startX = -skee.board.width / 2;
      expect(gSkee.arcade.aim - startX)
        .toBeCloseTo((nSkee.arcade.aim - startX) * GENTLE_SKEE_SPEED_SCALE, 5);
    }

    // 3. Boop-a-Mole stay-up ticks.
    const mole = world.arcade.mole;
    expect(moleWindow(mole, 0, true))
      .toBe(Math.round(moleWindow(mole, 0, false) * GENTLE_MOLE_UP_SCALE));

    // 4. Comet Cruise scroll speed & star pickup tolerance.
    const comet = world.arcade.comet;
    const [round, seeded] = newComet(comet, base);
    const playing: CometGame = { ...round, phase: "playing", phaseTicks: 0, elapsed: 0 };
    let nComet: State = { ...seeded, arcade: playing };
    let gComet: State = { ...seeded, arcade: playing };
    for (let i = 0; i < 25; i += 1) {
      nComet = tickArcade(nComet, none, false);
      gComet = tickArcade(gComet, none, true);
    }
    if (nComet.arcade?.game === "comet" && gComet.arcade?.game === "comet") {
      expect(gComet.arcade.elapsed)
        .toBeCloseTo(nComet.arcade.elapsed * GENTLE_COMET_SPEED_SCALE, 5);
    }
    const firstStar = playing.objects.find((item) => item.kind === "star");
    if (firstStar === undefined) throw new Error("missing star");
    const nearElapsed = firstStar.spawn + comet.travelFirst * 0.92;
    const nearGame: CometGame = {
      ...playing,
      lane: firstStar.lane,
      from: firstStar.lane,
      elapsed: nearElapsed,
    };
    expect(cometObjectProgress(comet, firstStar, nearElapsed)).toBeLessThan(1);
    const nTick = tickArcade({ ...seeded, arcade: nearGame }, none, false).arcade;
    const gTick = tickArcade({ ...seeded, arcade: nearGame }, none, true).arcade;
    if (nTick?.game === "comet" && gTick?.game === "comet") {
      expect(nTick.caught).toBe(0);
      expect(gTick.caught).toBe(1);
    }

    // 5. Microwave golden band.
    const cook = world.arcade.cook;
    expect(cookGoldenHalf(cook, "nuggets", true))
      .toBeCloseTo(cook.golden * GENTLE_COOK_GOLDEN_SCALE, 5);
    expect(cookZone(cook, "nuggets", 144, false)).toBe("over");
    expect(cookZone(cook, "nuggets", 144, true)).toBe("golden");
  });
});

describe("minigame records, popups, and trophy ledger", () => {
  it("persists personal best records cleanly and recovers from corrupt input", () => {
    const zeros = defaultMinigameRecords();
    expect(zeros).toEqual({ skee: 0, mole: 0, comet: 0, fish: 0, cook: 0, taco: 0 });
    const sample: MinigameRecords = { skee: 220, mole: 14, comet: 16, fish: 5, cook: 3, taco: 195 };
    expect(readMinigameRecords(writeMinigameRecords(sample))).toEqual(sample);
    expect(readMinigameRecords(null)).toEqual(zeros);
    expect(readMinigameRecords("not-json{")).toEqual(zeros);
    expect(
      readMinigameRecords(
        JSON.stringify({ skee: 180.9, mole: -4, comet: "12", fish: 3.7, cook: 2.9, taco: 145.6 }),
      ),
    ).toEqual({ skee: 180, mole: 0, comet: 0, fish: 3, cook: 2, taco: 145 });

    expect(recordMinigameResult(zeros, "skee", 0)).toEqual({
      records: zeros,
      best: 0,
      isNewBest: false,
    });
    const beat = recordMinigameResult(zeros, "skee", 220);
    expect(beat).toMatchObject({ best: 220, isNewBest: true });
    expect(recordMinigameResult(beat.records, "skee", 220).isNewBest).toBe(false);
    expect(recordMinigameResult(beat.records, "skee", 150).isNewBest).toBe(false);
  });

  it("classifies arcade score popups and formats personal best badges", () => {
    expect(classifySkeePopup(null, 150)).toBeNull();
    expect(classifySkeePopup(0, 10)).toEqual({ kind: "normal", text: "+10" });
    expect(classifySkeePopup(50, 100)).toEqual({ kind: "big", text: "+50!" });
    expect(classifySkeePopup(50, 150)).toEqual({ kind: "rare", text: "+100 ★!" });
    expect(classifyMolePopup(0, 1)).toEqual({ kind: "boop", text: "BOOP! +2" });
    expect(classifyCometPopup(0, 1)).toEqual({ kind: "star", text: "★ +1" });
    expect(classifyFishPopup("reeling", "result", false, true)).toEqual({
      kind: "normal",
      text: "NICE CATCH!",
    });
    expect(classifyFishPopup("reeling", "result", true, true)).toEqual({
      kind: "rare",
      text: "★ RARE!",
    });
    expect(formatArcadeBestText({ best: 220, isNewBest: true })).toBe("★ NEW BEST! 220");
    expect(formatArcadeBestText({ best: 220, isNewBest: false })).toBe("Best: 220");
  });

  it("evaluates the 7-game Valley trophy ledger, host expressions, and atlas frames", () => {
    const empty = evaluateMinigameLedger({});
    expect(empty).toMatchObject({
      starsEarned: 0,
      starsTotal: 21,
      playedCount: 0,
      gamesTotal: 7,
      allMastered: false,
    });

    const mixed = evaluateMinigameLedger({
      records: { skee: 260, mole: 14, comet: 7, cook: 5, fish: 3, taco: 520 },
      prizesOwned: 8,
      prizesTotal: 13,
    });
    expect(mixed).toMatchObject({ starsEarned: 16, playedCount: 7, allMastered: false });
    const byId = new Map(mixed.games.map((g) => [g.id, g]));
    const expectedStars: readonly [ValleyGameId, number][] = [
      ["claw", 2],
      ["skee", 3],
      ["mole", 2],
      ["comet", 1],
      ["cook", 3],
      ["fish", 2],
      ["taco", 3],
    ];
    for (const [id, stars] of expectedStars) expect(byId.get(id)?.stars, id).toBe(stars);

    const champ = evaluateMinigameLedger({
      records: { skee: 300, mole: 22, comet: 28, cook: 6, fish: 7, taco: 600 },
      prizesOwned: 13,
      prizesTotal: 13,
    });
    expect(champ).toMatchObject({ starsEarned: 21, playedCount: 7, allMastered: true });

    expect(gameHostExpression(0)).toBe("determined");
    expect(gameHostExpression(1)).toBe("neutral");
    expect(gameHostExpression(3)).toBe("happy");
    expect(HEADER_ARCADE_MARKUP).not.toMatch(/<text\b/i);

    const castSet = new Set<string>(EXPRESSION_CAST_IDS);
    const requiredExprs: readonly PortraitExpression[] = ["happy", "neutral", "determined"];
    for (const entry of empty.games) {
      expect(castSet.has(entry.hostCast)).toBe(true);
      const atlasPath = expressionAtlasForCast(entry.hostCast);
      const frames = asObject(asObject(readJson(join("public", atlasPath))).frames);
      for (const expr of requiredExprs) {
        expect(frames[`${entry.hostCast}_${expr}`]).toBeDefined();
      }
    }

    // 7-of-7 Valley Games Star-Trophy Result Ribbon closure for Claw Machine (Milestone 508)
    expect(evaluateMinigameTrophy("claw", 0)).toBeNull();
    expect(evaluateMinigameTrophy("claw", -3)).toBeNull();
    expect(evaluateMinigameTrophy("claw", 1, 13)).toMatchObject({
      id: "claw",
      title: "Claw Machine",
      hostCast: "arcade-keeper",
      stars: 1,
      bestLabel: "1/13 Prizes",
      nextGoalLabel: "Next ★: 6 prizes",
    });
    expect(evaluateMinigameTrophy("claw", 6, 13)).toMatchObject({
      id: "claw",
      stars: 2,
      bestLabel: "6/13 Prizes",
      nextGoalLabel: "Next ★: 13 prizes",
    });
    expect(evaluateMinigameTrophy("claw", 13, 13)).toMatchObject({
      id: "claw",
      stars: 3,
      bestLabel: "13/13 Prizes",
      nextGoalLabel: "★ Champion!",
    });
    const allSeven: readonly (readonly [ValleyGameId, number])[] = [
      ["claw", 1],
      ["skee", 60],
      ["mole", 6],
      ["comet", 6],
      ["cook", 1],
      ["fish", 1],
      ["taco", 120],
    ];
    for (const [game, score] of allSeven) {
      const trophy = evaluateMinigameTrophy(game, score);
      expect(trophy?.id, game).toBe(game);
      expect(trophy?.stars, game).toBeGreaterThanOrEqual(1);
    }

    const clawBase = createState(world, arcadeFixture);
    const clawRound = newClaw(world.arcade.claw);
    const clawPrev: State = {
      ...clawBase,
      prizes: [],
      arcade: { ...clawRound, phase: "releasing" },
    };
    const clawWin: State = {
      ...clawBase,
      prizes: ["pup-plush"],
      arcade: { ...clawRound, phase: "result" },
    };
    const clawMiss: State = {
      ...clawBase,
      prizes: [],
      arcade: { ...clawRound, phase: "result" },
    };
    const stubStore = {
      submit: () => ({ best: 0, isNewBest: false }),
      bestOf: () => 0,
    };
    expect(resolveArcadeOutcome(world, clawPrev, clawWin, false, stubStore, 0).record).toEqual({
      best: 1,
      isNewBest: true,
    });
    expect(resolveArcadeOutcome(world, clawPrev, clawMiss, false, stubStore, 0).record).toBeNull();
  });

  it("projects Bubblegum Bay Fishing Weather Pill live signature rare-fish boost tags", () => {
    expect(minigameFishBoostTag("bay", 0, "clear")).toBe("");
    expect(minigameFishBoostTag("bay", 0, "sunshower")).toBe("★ +50% Koi · Starfish");
    expect(minigameFishBoostTag("bay", 0, "twilight-fireflies")).toBe("★ +55% Jelly · Starfish");
    expect(minigameFishBoostTag("bay", 0, "breeze-petals")).toBe("★ +30% Koi · Shell");
    expect(minigameFishBoostTag("bay", 0, "snow-flurry")).toBe("★ +25% Shell · Jelly");
    expect(minigameFishBoostTag("arcade", 0, "sunshower")).toBe("");

    const weatherTs = readFileSync("src/ui/minigame-weather.ts", "utf8");
    const weatherCss = readFileSync("src/ui/minigame-weather.css", "utf8");
    expect(weatherTs.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(weatherTs.trimEnd().split("\n").length).toBeLessThan(198);
    expect(weatherCss.trimEnd().split("\n").length).toBeLessThan(250);
    expect(weatherTs).toContain("minigame-weather-boost");
    expect(weatherTs).toContain('pill.setAttribute("role", "status");');
    expect(weatherTs).toContain('setAttribute(pill, "title", summary);');
    expect(weatherTs).toContain('setAttribute(pill, "aria-label", summary);');
    expect(weatherCss).toContain(".minigame-weather-boost");
    expect(weatherCss).toContain(":focus-visible");
    expect(weatherCss).toContain("#6b9e56");
    expect(weatherCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(weatherCss).toContain("@media (forced-colors: active)");
    expect(weatherCss).toContain("prefers-reduced-motion: reduce");
    expect(weatherCss).toContain('data-reduced-motion="on"');
    expect(weatherCss).toContain("-webkit-touch-callout: none");
  });

  it("maps Taco Truck expression-reactive customer medallions and Catch Book ARIA tooltips", () => {
    const mappedCustomers: readonly (readonly [string, string | null])[] = [
      ["Sue", "sue"],
      ["  jordan  ", "jordan"],
      ["Buster", "buster"],
      ["Ranger Fern", "fern"],
      ["Fern", "fern"],
      ["Dad", "dad"],
      ["Rosie", "rosie"],
      ["Chef Mateo", "taco-chef"],
      ["Fountain Frog", null],
      ["Chef Bea", null],
      ["Milo", null],
      ["Hooded Kid", null],
      ["", null],
    ];
    for (const [name, expected] of mappedCustomers) {
      expect(tacoCustomerCastId(name), name).toBe(expected);
    }
    expect(tacoCustomerCastId(undefined)).toBeNull();

    // Every mapped customer cast has all 5 expression frames in the portrait atlases.
    const castSet = new Set<string>(EXPRESSION_CAST_IDS);
    const allExprs: readonly PortraitExpression[] = [
      "neutral",
      "happy",
      "worried",
      "determined",
      "surprised",
    ];
    for (const name of [...world.arcade.taco.customers, "Chef Mateo"]) {
      const castId = tacoCustomerCastId(name);
      if (castId === null) continue;
      expect(castSet.has(castId), name).toBe(true);
      const atlasPath = expressionAtlasForCast(castId);
      const frames = asObject(asObject(readJson(join("public", atlasPath))).frames);
      for (const expr of allExprs) {
        expect(frames[`${castId}_${expr}`], `${castId}_${expr}`).toBeDefined();
      }
    }

    const recipe: TacoTopping[] = ["beans", "cheese", "salsa"];
    const order = { customer: "Sue", recipe };
    expect(
      tacoCustomerExpression({
        phase: "ready", oopsTicks: 0, timeLeft: 1080, stepIndex: 0, currentOrder: order,
      }),
    ).toBe("happy");
    expect(
      tacoCustomerExpression({
        phase: "result", oopsTicks: 0, timeLeft: 0, stepIndex: 3, currentOrder: order,
      }),
    ).toBe("happy");
    expect(
      tacoCustomerExpression({
        phase: "serving", oopsTicks: 0, timeLeft: 900, stepIndex: 0, currentOrder: order,
      }),
    ).toBe("neutral");
    expect(
      tacoCustomerExpression({
        phase: "serving", oopsTicks: 0, timeLeft: 900, stepIndex: 2, currentOrder: order,
      }),
    ).toBe("determined");
    expect(
      tacoCustomerExpression({
        phase: "serving", oopsTicks: 0, timeLeft: 360, stepIndex: 0, currentOrder: order,
      }),
    ).toBe("worried");
    expect(
      tacoCustomerExpression({
        phase: "serving", oopsTicks: 0, timeLeft: 6, stepIndex: 2, currentOrder: order,
      }),
    ).toBe("worried");
    expect(
      tacoCustomerExpression({
        phase: "serving", oopsTicks: 12, timeLeft: 240, stepIndex: 2, currentOrder: order,
      }),
    ).toBe("surprised");
    expect(
      tacoCustomerExpression({
        phase: "order-clear", oopsTicks: 12, timeLeft: 6, stepIndex: 3, currentOrder: order,
      }),
    ).toBe("happy");

    expect(
      fishBookSlotTooltip({ name: "Bubblegum Minnow", rarity: "common", caught: false }),
    ).toBe("Undiscovered Bubblegum Bay fish");
    expect(
      fishBookSlotTooltip({ name: "Bubblegum Minnow", rarity: "common", caught: true }),
    ).toBe("Bubblegum Minnow (Caught)");
    expect(
      fishBookSlotTooltip({ name: "Rainbow Koi", rarity: "uncommon", caught: true }),
    ).toBe("Rainbow Koi (Caught)");
    expect(
      fishBookSlotTooltip({ name: "Golden Starfish Crown", rarity: "rare", caught: true }),
    ).toBe("Golden Starfish Crown (Rare catch)");

    const tacoStageSrc = readFileSync("src/ui/taco-stage.ts", "utf8");
    const tacoCss = readFileSync("src/ui/taco.css", "utf8");
    const fishStageSrc = readFileSync("src/ui/fish-stage.ts", "utf8");
    expect(tacoStageSrc.trimEnd().split("\n").length).toBeLessThan(245);
    expect(fishStageSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(tacoStageSrc).toContain("taco-ticket-avatar");
    expect(tacoStageSrc).toContain("taco-banner-avatar");
    expect(tacoCss).toContain(".taco-ticket-avatar");
    expect(tacoCss).toContain(".taco-banner-avatar");
    expect(tacoCss).toContain("@media (forced-colors: active)");
    expect(tacoCss).toContain("#6b9e56");
    expect(fishStageSrc).toContain('"progressbar"');
    expect(fishStageSrc).toContain('"aria-valuemin"');
    expect(fishStageSrc).toContain('"aria-valuemax"');
    expect(fishStageSrc).toContain('"aria-valuenow"');
    expect(fishStageSrc).toContain('"aria-valuetext"');
    expect(fishStageSrc).toContain('"aria-label"');
    expect(fishStageSrc).toContain('"title"');

    const minigameChunk = chunkGroups.find((g) => g.name === "ui-minigames");
    expect(minigameChunk?.test.test("/src/ui/taco-stage.ts")).toBe(true);
    expect(minigameChunk?.test.test("/src/ui/fish-stage.ts")).toBe(true);
  });

  it("maps Clubhouse Microwave Fae expressions and Fishing ARIA meters + catch medallion", () => {
    // 1. All 5 expressions on minimal Pick<CookView, ...> inputs.
    expect(
      cookFaeExpression({ phase: "ready", cooking: false, zone: null, smoke: false, darkness: 0 }),
    ).toBe("neutral");
    expect(
      cookFaeExpression({ phase: "paused", cooking: false, zone: null, smoke: false, darkness: 0 }),
    ).toBe("neutral");
    expect(
      cookFaeExpression({ phase: "cooking", cooking: true, zone: null, smoke: false, darkness: 0 }),
    ).toBe("determined");
    expect(
      cookFaeExpression({
        phase: "cooking", cooking: true, zone: "golden", smoke: false, darkness: 0,
      }),
    ).toBe("happy");
    expect(
      cookFaeExpression({
        phase: "ding", cooking: false, zone: "golden", smoke: false, darkness: 0,
      }),
    ).toBe("happy");
    expect(
      cookFaeExpression({
        phase: "cooking", cooking: true, zone: null, smoke: false, darkness: 0.45,
      }),
    ).toBe("worried");
    expect(
      cookFaeExpression({
        phase: "cooking", cooking: true, zone: null, smoke: true, darkness: 1,
      }),
    ).toBe("worried");
    expect(
      cookFaeExpression({
        phase: "result", cooking: false, zone: "burnt", smoke: true, darkness: 1,
      }),
    ).toBe("surprised");
    expect(
      cookFaeExpression({
        phase: "result", cooking: false, zone: "under", smoke: false, darkness: 0,
      }),
    ).toBe("surprised");
    expect(
      cookFaeExpression({
        phase: "result", cooking: false, zone: "golden", smoke: false, darkness: 0,
      }),
    ).toBe("happy");

    // Live cookView progression: ready -> cooking cold -> cooking golden -> overheating -> burnt.
    expect(cookFaeExpression(cookView(world, newCook("nuggets")))).toBe("neutral");
    expect(
      cookFaeExpression(cookView(world, { ...newCook("nuggets"), phase: "cooking", cooked: 40 })),
    ).toBe("determined");
    expect(
      cookFaeExpression(cookView(world, { ...newCook("nuggets"), phase: "cooking", cooked: 120 })),
    ).toBe("happy");
    expect(
      cookFaeExpression(cookView(world, { ...newCook("nuggets"), phase: "cooking", cooked: 170 })),
    ).toBe("worried");
    expect(
      cookFaeExpression(cookView(world, { ...newCook("nuggets"), phase: "result", cooked: 200 })),
    ).toBe("surprised");

    // Fae portrait atlas includes all 5 expressions.
    const faeFrames = asObject(
      asObject(readJson(join("public", expressionAtlasForCast("fae")))).frames,
    );
    for (const expr of ["neutral", "determined", "happy", "worried", "surprised"] as const) {
      expect(faeFrames[`fae_${expr}`], `fae_${expr}`).toBeDefined();
    }

    // 2. Structural, line-budget, ARIA 1.2, CSS parity, and chunk-routing invariants.
    const cookSrc = readFileSync("src/ui/cook.ts", "utf8");
    const cookStageSrc = readFileSync("src/ui/cook-stage.ts", "utf8");
    const cookCss = readFileSync("src/ui/cook.css", "utf8");
    const fishStageSrc = readFileSync("src/ui/fish-stage.ts", "utf8");
    const fishCss = readFileSync("src/ui/fish.css", "utf8");
    expect(cookSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(cookStageSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(fishStageSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(cookStageSrc).toContain("cook-fae-avatar");
    expect(cookSrc).toContain("cook-fae-medallion");
    expect(cookSrc).toContain("Microwave timer:");
    expect(cookCss).toContain(".cook-fae-avatar");
    expect(cookCss).toContain(".cook-fae-medallion");
    expect(cookCss).toContain("#6b9e56");
    expect(cookCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(cookCss).toContain("@media (max-height: 500px)");
    expect(cookCss).toContain("@media (forced-colors: active)");
    expect(cookCss).toContain("prefers-reduced-motion: reduce");
    expect(cookCss).toContain('data-reduced-motion="on"');
    expect(cookCss).toContain("-webkit-touch-callout: none");

    expect(fishStageSrc).toContain('"Cast power"');
    expect(fishStageSrc).toContain('"Reel-in catch progress"');
    expect(fishStageSrc).toContain("fish-catch-fae");
    expect(fishStageSrc).toContain("fish-catch-fae-medallion");
    expect(fishCss).toContain(".fish-catch-fae");
    expect(fishCss).toContain(".fish-catch-fae-medallion");
    expect(fishCss).toContain("@media (max-height: 500px)");
    expect(fishCss).toContain("@media (forced-colors: active)");
    expect(fishCss).toContain("#6b9e56");

    const minigameChunk = chunkGroups.find((g) => g.name === "ui-minigames");
    expect(minigameChunk?.test.test("/src/ui/cook.ts")).toBe(true);
    expect(minigameChunk?.test.test("/src/ui/fish-stage.ts")).toBe(true);
  });

  it("projects Live Challenger Pace Pill across all 4 Arcade Cabinets & Taco Truck", () => {
    const baseState = createState(world, { area: "arcade", spawn: "door", seed: 1 });
    // 1. Strictly null on null, phase === "result", and cook/fish minigames.
    expect(projectArcadeChallenger(null)).toBeNull();
    expect(projectArcadeChallenger(cookView(world, newCook("nuggets")))).toBeNull();
    expect(projectArcadeChallenger(fishView(world, baseState, newFish(world.arcade.fish))))
      .toBeNull();

    // 2. Skee-Ball (thresholds 50 / 150 / 250 pts): 0★ -> worried last ball -> 1★ -> 2★ -> 3★.
    const skee0 = skeeView(world, newSkee(world.arcade.skee));
    expect(projectArcadeChallenger(skee0)).toEqual({
      game: "skee", title: "Skee-Ball", score: 0, targetMax: 250, stars: 0, starPips: "☆☆☆",
      goalText: "Next ★: 50 pts", percent: 0, expression: "determined", champion: false,
      ariaLabel: "Skee-Ball star pace: 0 of 250 pts (0 of 3 stars)",
    });
    expect(projectArcadeChallenger({ ...skee0, ballsLeft: 1 })?.expression).toBe("worried");
    const skee1 = projectArcadeChallenger({ ...skee0, score: 100, ballsLeft: 2 });
    expect(skee1).toMatchObject({
      stars: 1, starPips: "★☆☆", percent: 40, goalText: "Next ★★: 150 pts",
      expression: "happy", champion: false,
    });
    expect(projectArcadeChallenger({ ...skee0, score: 100, phase: "powering" })?.expression)
      .toBe("determined");
    expect(projectArcadeChallenger({ ...skee0, score: 180, ballsLeft: 1 })).toMatchObject({
      stars: 2, starPips: "★★☆", percent: 72, goalText: "Next ★★★: 250 pts",
      expression: "happy", champion: false,
    });
    expect(projectArcadeChallenger({ ...skee0, score: 250, phase: "powering" })).toMatchObject({
      stars: 3, starPips: "★★★", percent: 100, goalText: "★ 3-Star Pace!",
      expression: "happy", champion: true,
    });
    expect(projectArcadeChallenger({ ...skee0, phase: "result" })).toBeNull();

    // 3. Boop-a-Mole (thresholds 5 / 12 / 20 boops): ready -> playing -> worried -> 1..3★.
    const [moleGame] = newMole(world.arcade.mole, baseState);
    const moleReady = moleView(world, moleGame);
    expect(projectArcadeChallenger(moleReady)).toMatchObject({
      game: "mole", title: "Boop-a-Mole", score: 0, targetMax: 20, stars: 0, starPips: "☆☆☆",
      goalText: "Next ★: 5 boops", percent: 0, expression: "neutral", champion: false,
    });
    expect(projectArcadeChallenger({ ...moleReady, phase: "playing", molesLeft: 6 })?.expression)
      .toBe("determined");
    expect(projectArcadeChallenger({ ...moleReady, phase: "playing", molesLeft: 2 })?.expression)
      .toBe("worried");
    expect(projectArcadeChallenger({ ...moleReady, phase: "playing", booped: 12 })).toMatchObject({
      stars: 2, starPips: "★★☆", percent: 60, goalText: "Next ★★★: 20 boops", expression: "happy",
    });
    expect(projectArcadeChallenger({ ...moleReady, phase: "playing", booped: 20 })).toMatchObject({
      stars: 3, starPips: "★★★", percent: 100, goalText: "★ 3-Star Pace!", champion: true,
    });
    expect(projectArcadeChallenger({ ...moleReady, phase: "result" })).toBeNull();

    // 4. Comet Cruise (thresholds 5 / 15 / 25 stars): ready -> playing -> worried -> 3★.
    const [cometGame] = newComet(world.arcade.comet, baseState);
    const cometReady = cometView(world, cometGame);
    expect(projectArcadeChallenger(cometReady)).toMatchObject({
      game: "comet", title: "Comet Cruise", score: 0, targetMax: 25, stars: 0,
      goalText: "Next ★: 5 stars", expression: "neutral",
    });
    expect(projectArcadeChallenger({ ...cometReady, phase: "playing", left: 2 })?.expression)
      .toBe("worried");
    expect(projectArcadeChallenger({ ...cometReady, phase: "playing", caught: 5 })).toMatchObject({
      stars: 1, starPips: "★☆☆", percent: 20, goalText: "Next ★★: 15 stars", expression: "happy",
    });
    expect(projectArcadeChallenger({ ...cometReady, phase: "playing", caught: 25 })).toMatchObject({
      stars: 3, starPips: "★★★", percent: 100, goalText: "★ 3-Star Pace!", champion: true,
    });
    expect(projectArcadeChallenger({ ...cometReady, phase: "result" })).toBeNull();

    // 5. Claw Machine (thresholds 1 / 6 / 13 prizes): ready -> sliding -> last try -> held win.
    const clawReady = clawView(world, baseState, newClaw(world.arcade.claw));
    expect(projectArcadeChallenger(clawReady, 0, 13)).toMatchObject({
      game: "claw", title: "Claw Machine", score: 0, targetMax: 13, stars: 0,
      goalText: "Next ★: 1 prize", percent: 0, expression: "neutral", champion: false,
    });
    expect(projectArcadeChallenger({ ...clawReady, phase: "sliding", triesLeft: 1 }, 0, 13)
      ?.expression).toBe("worried");
    const clawHeld = {
      ...clawReady,
      phase: "lifting" as const,
      plushes: clawReady.plushes.map((p, i) => (i === 0 ? { ...p, held: true } : p)),
    };
    expect(projectArcadeChallenger(clawHeld, 0, 13)?.expression).toBe("happy");
    expect(projectArcadeChallenger({ ...clawReady, phase: "aiming" }, 6, 13)).toMatchObject({
      stars: 2, starPips: "★★☆", percent: 46, goalText: "Next ★★★: 13 prizes",
      expression: "happy", champion: false,
    });
    expect(projectArcadeChallenger({ ...clawReady, phase: "sliding" }, 13, 13)).toMatchObject({
      stars: 3, starPips: "★★★", percent: 100, goalText: "★ 3-Star Pace!",
      expression: "happy", champion: true,
    });
    expect(projectArcadeChallenger({ ...clawReady, phase: "result" }, 1, 13)).toBeNull();

    // 6. Chef Mateo's Taco Truck (thresholds 100 / 300 / 500 pts): ready -> serving -> oops/low
    // timer -> order-clear -> 2★ -> 3★ champion -> null on result.
    const [tacoGame] = newTaco(world.arcade.taco, baseState);
    const tacoReady = tacoView(world, tacoGame);
    expect(projectArcadeChallenger(tacoReady)).toEqual({
      game: "taco", title: "Taco Truck", score: 0, targetMax: 500, stars: 0, starPips: "☆☆☆",
      goalText: "Next ★: 100 pts", percent: 0, expression: "neutral", champion: false,
      ariaLabel: "Chef Mateo's Taco Truck star pace: 0 of 500 pts (0 of 3 stars)",
    });
    expect(projectArcadeChallenger({ ...tacoReady, phase: "serving" })?.expression)
      .toBe("determined");
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", score: 120, oopsTicks: 10,
    })?.expression).toBe("worried");
    const lowThreshold = Math.ceil(tacoReady.timeMax * 0.25);
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", timeLeft: lowThreshold,
    })?.expression).toBe("worried");
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", timeLeft: lowThreshold + 1,
    })?.expression).toBe("determined");
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", score: 100, timeLeft: lowThreshold,
    })?.expression).toBe("determined");
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "order-clear", score: 120,
    })).toMatchObject({
      stars: 1, starPips: "★☆☆", percent: 24, goalText: "Next ★★: 300 pts",
      expression: "happy", champion: false,
    });
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", score: 350,
    })).toMatchObject({
      stars: 2, starPips: "★★☆", percent: 70, goalText: "Next ★★★: 500 pts",
      expression: "determined", champion: false,
    });
    expect(projectArcadeChallenger({
      ...tacoReady, phase: "serving", score: 500, oopsTicks: 5,
    })).toMatchObject({
      stars: 3, starPips: "★★★", percent: 100, goalText: "★ 3-Star Pace!",
      expression: "happy", champion: true,
    });
    expect(projectArcadeChallenger({ ...tacoReady, phase: "result", score: 500 })).toBeNull();

    // 7. Architecture, ARIA 1.2 star progressbar, zero .style., chunk routing, CSS a11y floor.
    const tsSrc = readFileSync("src/ui/arcade-challenger.ts", "utf8");
    const cssSrc = readFileSync("src/ui/arcade-challenger.css", "utf8");
    const arcadeSrc = readFileSync("src/ui/arcade.ts", "utf8");
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(165);
    expect(tsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(245);
    expect(cssSrc.trimEnd().split("\n").length).toBeLessThan(105);
    expect(arcadeSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(148);
    expect(tsSrc).not.toMatch(/\.style\./);
    expect(tsSrc).toContain('setAttribute(starsNode, "role", "progressbar")');
    expect(tsSrc).toContain('setAttribute(starsNode, "aria-valuemax", "3")');
    expect(tsSrc).toContain('setAttribute(starsNode, "aria-valuetext", `${data.stars}/3 stars`)');
    expect(tsSrc).toContain('"role", "progressbar"');
    expect(tsSrc).toContain('"aria-valuemin"');
    expect(tsSrc).toContain('"aria-valuemax"');
    expect(tsSrc).toContain('"aria-valuenow"');
    expect(tsSrc).toContain('"aria-valuetext"');
    expect(tsSrc).toContain('"aria-label"');
    expect(tsSrc).not.toMatch(
      /from\s+["']\.\/(?:arcade|skee|mole|comet|claw|taco|arcade-trophy)["']/,
    );
    expect(arcadeSrc).toContain("createArcadeChallengerPill");

    const uiCssFiles = readdirSync("src/ui").filter((f) => f.endsWith(".css"));
    expect(uiCssFiles.length).toBeGreaterThanOrEqual(104);
    expect(cssSrc).toContain("@keyframes arcade-challenger-in");
    expect(cssSrc).not.toMatch(/\bscale\s*\(/i);
    expect(cssSrc).toContain("translateY");
    expect(cssSrc).toContain("#6b9e56");
    expect(cssSrc).toContain("@media (max-height: 500px)");
    expect(cssSrc).toContain("@media (forced-colors: active)");
    expect(cssSrc).toContain("prefers-reduced-motion: reduce");
    expect(cssSrc).toContain('data-reduced-motion="on"');
    expect(cssSrc).toContain("-webkit-touch-callout: none");

    const minigameChunk = chunkGroups.find((g) => g.name === "ui-minigames");
    expect(minigameChunk?.test.test("/src/ui/arcade-challenger.ts")).toBe(true);
  });

  it("re-exports claw-view pure logic reference-identically with zero cycles and headroom", () => {
    expect(clawCore.GENTLE_CLAW_REACH_SCALE).toBe(clawViewCore.GENTLE_CLAW_REACH_SCALE);
    expect(clawCore.GENTLE_CLAW_SPEED_SCALE).toBe(clawViewCore.GENTLE_CLAW_SPEED_SCALE);
    expect(clawCore.clawReach).toBe(clawViewCore.clawReach);
    expect(clawCore.heldDown).toBe(clawViewCore.heldDown);
    expect(clawCore.topPlush).toBe(clawViewCore.topPlush);
    expect(clawCore.clawView).toBe(clawViewCore.clawView);

    const clawSrc = readFileSync("src/core/claw.ts", "utf8");
    const clawViewSrc = readFileSync("src/core/claw-view.ts", "utf8");
    expect(clawSrc.trimEnd().split("\n").length).toBeLessThan(195);
    expect(clawViewSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(clawViewSrc).not.toMatch(/from\s+["']\.\/claw["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/claw-view.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("re-exports taco-view pure logic reference-identically with zero cycles and headroom", () => {
    expect(tacoCore.tacoToppings).toBe(tacoViewCore.tacoToppings);
    expect(tacoCore.GENTLE_TACO_TIME_SCALE).toBe(tacoViewCore.GENTLE_TACO_TIME_SCALE);
    expect(tacoCore.GENTLE_TACO_MAX_SIZE).toBe(tacoViewCore.GENTLE_TACO_MAX_SIZE);
    expect(tacoCore.tacoShiftTicks).toBe(tacoViewCore.tacoShiftTicks);
    expect(tacoCore.tacoOrderSize).toBe(tacoViewCore.tacoOrderSize);
    expect(tacoCore.tacoDirectionTopping).toBe(tacoViewCore.tacoDirectionTopping);
    expect(tacoCore.tacoView).toBe(tacoViewCore.tacoView);

    const tacoSrc = readFileSync("src/core/taco.ts", "utf8");
    const tacoViewSrc = readFileSync("src/core/taco-view.ts", "utf8");
    expect(tacoSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(tacoViewSrc.trimEnd().split("\n").length).toBeLessThan(125);
    expect(tacoViewSrc).not.toMatch(/from\s+["']\.\/taco["']/);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/taco-view.ts"));
    expect(matched?.name).toBe("core-engine");
  });

  it("formats Valley Games Ledger card accessible summaries & hover tooltips", () => {
    const ledger = evaluateMinigameLedger({
      records: { skee: 300, mole: 8 },
      prizesOwned: 0,
      prizesTotal: 13,
    });
    expect(ledger.games).toHaveLength(7);
    const skee = ledger.games.find((g) => g.id === "skee");
    const mole = ledger.games.find((g) => g.id === "mole");
    const claw = ledger.games.find((g) => g.id === "claw");
    if (skee === undefined || mole === undefined || claw === undefined) {
      throw new Error("Expected skee, mole, and claw entries in Valley Games ledger");
    }
    expect(formatValleyGameCardSummary(skee)).toBe(
      `${skee.title} (${skee.location}) — 3 of 3 stars · ${skee.bestLabel} · ${skee.nextGoalLabel}`,
    );
    expect(formatValleyGameCardSummary(mole)).toBe(
      `${mole.title} (${mole.location}) — 1 of 3 stars · ${mole.bestLabel} · ${mole.nextGoalLabel}`,
    );
    expect(formatValleyGameCardSummary(claw)).toBe(
      `${claw.title} (${claw.location}) — 0 of 3 stars · ${claw.bestLabel} · ${claw.nextGoalLabel}`,
    );

    const arcadeLedgerSrc = readFileSync("src/ui/journal-arcade.ts", "utf8");
    const arcadeCardSrc = readFileSync("src/ui/journal-arcade-card.ts", "utf8");
    expect(arcadeLedgerSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(arcadeCardSrc).toContain("const summary = formatValleyGameCardSummary(entry);");
    expect(arcadeCardSrc).toContain('setAttribute(card, "aria-label", summary);');
    expect(arcadeCardSrc).toContain('setAttribute(card, "title", summary);');
  });

  it("exposes accessible aria-label summaries on arcade-trophy & encore-victory", () => {
    expect(
      encoreVictoryAriaLabel({
        bossId: "arcade-keeper",
        bossName: "Mr. Pip",
        stars: 3,
        modifierLabels: ["Brisk Pace", "Chaos Surge", "Pure Heart"],
        bonusCoins: 45,
        wonTrophy: true,
        trophyName: "Golden Ticket Cup",
        partyCastIds: ["fae", "maddie", "sue", "jordan"],
      }),
    ).toBe("Mr. Pip soothed · 3 of 3 stars · +45 coins · New trophy: Golden Ticket Cup");
    expect(
      encoreVictoryAriaLabel({
        bossId: "hooded-kid",
        bossName: "Kid in the Purple Hood",
        stars: 0,
        modifierLabels: [],
        bonusCoins: 0,
        wonTrophy: false,
        trophyName: null,
        partyCastIds: ["fae", "maddie"],
      }),
    ).toBe("Kid in the Purple Hood soothed · 0 of 3 stars");
    expect(
      encoreVictoryAriaLabel({
        bossId: "gull",
        bossName: "Lookout Gull",
        stars: 1,
        modifierLabels: ["Brisk Pace"],
        bonusCoins: 15,
        wonTrophy: true,
        trophyName: null,
        partyCastIds: ["fae", "maddie", "sue"],
      }),
    ).toBe("Lookout Gull soothed · 1 of 3 stars · +15 coins · New trophy");

    const trophySrc = readFileSync("src/ui/arcade-trophy.ts", "utf8");
    const victorySrc = readFileSync("src/ui/encore-victory.ts", "utf8");
    expect(trophySrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(trophySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(270);
    expect(trophySrc).toContain("formatArcadeTrophySummary(");
    expect(trophySrc).toContain('root.removeAttribute("aria-label");');
    expect(trophySrc).toContain('root.removeAttribute("title");');

    expect(victorySrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(victorySrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(victorySrc).toContain('setAttribute(card, "aria-label", encoreVictoryAriaLabel(view));');
    expect(victorySrc).toContain('card.removeAttribute("aria-label");');
  });

  it("closes W3C ARIA 1.2 progressbar, status & tooltip coverage across all 7 minigames", () => {
    const minigameFiles = [
      "src/ui/taco-stage.ts",
      "src/ui/claw.ts",
      "src/ui/claw-stage.ts",
      "src/ui/mole.ts",
      "src/ui/mole-stage.ts",
      "src/ui/comet.ts",
      "src/ui/comet-stage.ts",
      "src/ui/cook.ts",
      "src/ui/cook-stage.ts",
      "src/ui/skee.ts",
      "src/ui/skee-stage.ts",
      "src/ui/fish-stage.ts",
    ] as const;
    const sources: Record<string, string> = {};
    for (const file of minigameFiles) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} <= 285 lines`).toBeLessThanOrEqual(285);
      sources[file] = src;
    }

    // 1. Taco Truck (`taco-stage.ts`)
    const tacoSrc = sources["src/ui/taco-stage.ts"] ?? "";
    expect(tacoSrc).toContain('setAttribute(steps, "role", "progressbar")');
    expect(tacoSrc).toContain('setAttribute(steps, "aria-valuemin", "0")');
    expect(tacoSrc).toContain('setAttribute(steps, "aria-label", "Order topping progress")');
    expect(tacoSrc).toContain(
      'setAttribute(ticket.steps, "aria-valuetext", `${doneSteps}/${recipe.length} toppings`)',
    );
    expect(tacoSrc).toContain('setAttribute(root, "role", "status")');
    expect(tacoSrc).toContain('setAttribute(root, "aria-live", "polite")');
    expect(tacoSrc).toContain('setAttribute(root, "aria-atomic", "true")');

    // 2. Claw Machine (`claw.ts` + zero-cycle `claw-stage.ts`)
    const clawSrc = sources["src/ui/claw.ts"] ?? "";
    const clawStageSrc = sources["src/ui/claw-stage.ts"] ?? "";
    expect(clawStageSrc).toContain('tries.setAttribute("role", "progressbar")');
    expect(clawStageSrc).toContain('tries.setAttribute("aria-valuemin", "0")');
    expect(clawStageSrc).toContain('tries.setAttribute("aria-label", "Claw tries remaining")');
    expect(clawSrc).toContain(
      'setAttribute(tries, "aria-valuemax", String(Math.max(1, view.tries)))',
    );
    expect(clawSrc).toContain('setAttribute(tries, "aria-valuenow", String(triesLeft))');
    expect(clawSrc).toContain('setAttribute(tries, "aria-valuetext", triesValueText)');
    expect(clawSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(clawStageSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(clawStageSrc).not.toMatch(/from\s+["']\.\/claw["']/);
    expect(clawSrc).toContain('from "./claw-stage"');
    const matchedClawStage = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/claw-stage.ts"));
    expect(matchedClawStage?.name).toBe("ui-minigames");

    // 3. Boop-a-Mole (`mole.ts` + zero-cycle `mole-stage.ts`)
    const moleSrc = sources["src/ui/mole.ts"] ?? "";
    const moleStageSrc = sources["src/ui/mole-stage.ts"] ?? "";
    expect(moleStageSrc).toContain('setAttribute(hud, "role", "status")');
    expect(moleStageSrc).toContain('setAttribute(hud, "aria-live", "polite")');
    expect(moleStageSrc).toContain('setAttribute(hud, "aria-atomic", "true")');
    expect(moleSrc).toContain(
      'setAttribute(hud, "aria-label", `Booped ${view.booped}, ${view.molesLeft} left`)',
    );
    expect(moleSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(moleStageSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(moleStageSrc).not.toMatch(/from\s+["']\.\/mole["']/);
    expect(moleSrc).toContain('from "./mole-stage"');
    const matchedMoleStage = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/mole-stage.ts"));
    expect(matchedMoleStage?.name).toBe("ui-minigames");

    // 4. Comet Cruise (`comet.ts` + zero-cycle `comet-stage.ts`, Milestone 633 / Track E19IE)
    const cometSrc = sources["src/ui/comet.ts"] ?? "";
    const cometStageSrc = sources["src/ui/comet-stage.ts"] ?? "";
    expect(cometStageSrc).toContain('hud.setAttribute("role", "status")');
    expect(cometStageSrc).toContain('hud.setAttribute("aria-live", "polite")');
    expect(cometStageSrc).toContain('hud.setAttribute("aria-atomic", "true")');
    expect(cometStageSrc).toContain('lines.setAttribute("aria-hidden", "true")');
    expect(cometSrc).toContain(
      'setAttribute(hud, "aria-label", `Stars ${view.caught}, ${view.left} left`)',
    );
    expect(cometSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(cometStageSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(cometStageSrc).not.toMatch(/from\s+["']\.\/comet["']/);
    expect(cometSrc).toContain('from "./comet-stage"');
    const matchedCometStage = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/comet-stage.ts"));
    expect(matchedCometStage?.name).toBe("ui-minigames");

    // 5. Clubhouse Microwave (`cook.ts` + zero-cycle `cook-stage.ts`, Milestone 647 / Track E19IK)
    const cookSrc = sources["src/ui/cook.ts"] ?? "";
    const cookStageSrc = sources["src/ui/cook-stage.ts"] ?? "";
    expect(cookFaeExpression).toBe(cookFaeExpressionDirect);
    expect(cookStageSrc).toContain('button.title = "Hold Confirm or Space to heat dish";');
    expect(cookSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(cookStageSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(cookStageSrc).not.toMatch(/from\s+["']\.\/cook["']/);
    expect(cookSrc).toContain('from "./cook-stage"');
    const matchedCookStage = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/cook-stage.ts"));
    expect(matchedCookStage?.name).toBe("ui-minigames");

    // 6. Skee-Ball (`skee.ts` + zero-cycle `skee-stage.ts`)
    const skeeSrc = sources["src/ui/skee.ts"] ?? "";
    const skeeStageSrc = sources["src/ui/skee-stage.ts"] ?? "";
    expect(skeeStageSrc).toContain('meter.setAttribute("role", "progressbar")');
    expect(skeeStageSrc).toContain('meter.setAttribute("aria-valuetext", "0%")');
    expect(skeeSrc).toContain('setAttribute(meter, "aria-valuetext", `${pct}%`)');
    expect(skeeSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(skeeStageSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(skeeStageSrc).not.toMatch(/from\s+["']\.\/skee["']/);
    expect(skeeSrc).toContain('from "./skee-stage"');
    const matchedSkeeStage = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/skee-stage.ts"));
    expect(matchedSkeeStage?.name).toBe("ui-minigames");

    // 7. Bubblegum Bay Fishing (`fish-stage.ts`)
    const fishSrc = sources["src/ui/fish-stage.ts"] ?? "";
    expect(fishSrc).toContain('setAttribute(root, "role", "progressbar")');
    expect(fishSrc).toContain('setAttribute(root, "aria-valuetext", progressText)');
    expect(fishSrc).toContain('setAttribute(powerTrack, "role", "progressbar")');
    expect(fishSrc).toContain('setAttribute(reelProgressTrack, "role", "progressbar")');

    // Milestone 587: pure zero-cycle fish-view.ts headroom split in core-engine.
    expect(fishCore.fishView).toBe(fishViewCore.fishView);
    const fishCoreSrc = readFileSync("src/core/fish.ts", "utf8");
    const fishViewSrc = readFileSync("src/core/fish-view.ts", "utf8");
    expect(fishCoreSrc.trimEnd().split("\n").length).toBeLessThan(220);
    expect(fishViewSrc.trimEnd().split("\n").length).toBeLessThan(100);
    expect(fishViewSrc).not.toMatch(/from\s+["']\.\/fish["']/);
    expect(fishCoreSrc).toContain('from "./fish-view"');
    const matchedFishView = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/fish-view.ts"));
    expect(matchedFishView?.name).toBe("core-engine");

    // Milestone 592 / Track E19HM: pure zero-cycle feedback-arcade.ts headroom split.
    expect(resolveArcadeOutcome).toBe(resolveArcadeOutcomeDirect);
    const feedbackSrc = readFileSync("src/shell/feedback.ts", "utf8");
    const feedbackArcadeSrc = readFileSync("src/shell/feedback-arcade.ts", "utf8");
    expect(feedbackSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(feedbackArcadeSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(feedbackArcadeSrc).not.toMatch(/from\s+["']\.\/feedback["']/);
    expect(feedbackArcadeSrc).not.toMatch(/\b(?:document|window|HTMLElement|Element)\b/);
    expect(feedbackSrc).toContain('from "./feedback-arcade"');

    // Landmark Milestone 620 / Track E19HY: Pure zero-cycle DOM-free skee-geometry.ts split.
    expect(skeeLook).toBe(skeeLookDirect);
    expect(lanePoint).toBe(lanePointDirect);
    expect(boardUnit).toBe(boardUnitDirect);
    expect(boardPoint).toBe(boardPointDirect);
    expect(skeeFrame).toBe(skeeFrameDirect);
    const skeeLayoutSrc = readFileSync("src/ui/skee-layout.ts", "utf8");
    const skeeGeometrySrc = readFileSync("src/ui/skee-geometry.ts", "utf8");
    expect(skeeLayoutSrc.trimEnd().split("\n").length).toBeLessThan(160);
    expect(skeeGeometrySrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(skeeGeometrySrc).not.toMatch(/from\s+["']\.\/skee-layout["']/);
    expect(skeeGeometrySrc).not.toMatch(/\b(?:document|window|HTMLElement|Element)\b/);
    expect(skeeLayoutSrc).toContain('from "./skee-geometry"');
    const matchedSkeeGeometry = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/skee-geometry.ts"));
    expect(matchedSkeeGeometry?.name).toBe("ui-minigames");
  });

  it("allocates non-overlapping arcade popup lanes, 5-streak milestones & ARIA tooltips", () => {
    // 1. Active-lane allocator: starts at 0 and fills gaps deterministically.
    expect(ARCADE_POPUP_LANE_STRIDE_DESKTOP).toBe(60);
    expect(ARCADE_POPUP_LANE_STRIDE_COMPACT).toBe(38);
    expect(allocateArcadePopupLane(new Set())).toBe(0);
    expect(allocateArcadePopupLane(new Set([0]))).toBe(1);
    expect(allocateArcadePopupLane(new Set([0, 2]))).toBe(1);
    expect(allocateArcadePopupLane(new Set([0, 1, 2]))).toBe(3);

    // 2. Deterministic desktop (48px) & compact (34px) downward offsets + column wrap.
    const d0 = computeArcadePopupOffset(0, false);
    expect(d0).toEqual({ dx: 0, dy: 0 });
    expect(Object.is(d0.dy, 0)).toBe(true);
    expect(computeArcadePopupOffset(1, false)).toEqual({ dx: 10, dy: 60 });
    expect(computeArcadePopupOffset(2, false)).toEqual({ dx: -10, dy: 120 });
    expect(computeArcadePopupOffset(3, false)).toEqual({ dx: 6, dy: 180 });
    const d4 = computeArcadePopupOffset(4, false);
    expect(d4).toEqual({ dx: 148, dy: 0 });
    expect(Object.is(d4.dy, 0)).toBe(true);
    expect(computeArcadePopupOffset(5, false)).toEqual({ dx: 158, dy: 60 });

    const c0 = computeArcadePopupOffset(0, true);
    expect(c0).toEqual({ dx: 0, dy: 0 });
    expect(Object.is(c0.dy, 0)).toBe(true);
    expect(computeArcadePopupOffset(1, true)).toEqual({ dx: 4, dy: 38 });
    expect(computeArcadePopupOffset(2, true)).toEqual({ dx: -4, dy: 76 });
    expect(computeArcadePopupOffset(3, true)).toEqual({ dx: 4, dy: 114 });
    expect(computeArcadePopupOffset(4, true)).toEqual({ dx: 112, dy: 0 });
    expect(computeArcadePopupOffset(-2, false)).toEqual({ dx: 0, dy: 0 });

    // 3. 5-streak milestone popups for Boop-a-Mole & Comet Cruise (1..4 backwards-compatible).
    expect(classifyMolePopup(null, 5)).toBeNull();
    expect(classifyMolePopup(0, 1)).toEqual({ kind: "boop", text: "BOOP! +2" });
    expect(classifyMolePopup(3, 4)).toEqual({ kind: "boop", text: "BOOP! +2" });
    expect(classifyMolePopup(4, 5)).toEqual({ kind: "star", text: "★ 5 BOOPS!" });
    expect(classifyMolePopup(9, 10)).toEqual({ kind: "star", text: "★ 10 BOOPS!" });
    expect(classifyCometPopup(null, 5)).toBeNull();
    expect(classifyCometPopup(0, 1)).toEqual({ kind: "star", text: "★ +1" });
    expect(classifyCometPopup(3, 4)).toEqual({ kind: "star", text: "★ +1" });
    expect(classifyCometPopup(4, 5)).toEqual({ kind: "rare", text: "★ 5 STARS!" });
    expect(classifyCometPopup(9, 10)).toEqual({ kind: "rare", text: "★ 10 STARS!" });

    // 4. Best badge ARIA status + tooltips & Arcade Challenger progressbar aria-valuetext/title.
    const popupsSrc = readFileSync("src/ui/arcade-popups.ts", "utf8");
    const challengerSrc = readFileSync("src/ui/arcade-challenger.ts", "utf8");
    expect(popupsSrc.trimEnd().split("\n").length).toBeLessThan(235);
    expect(popupsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(280);
    expect(challengerSrc.trimEnd().split("\n").length).toBeLessThan(145);
    expect(challengerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(280);

    expect(popupsSrc).toContain('setAttribute(node, "role", "status")');
    expect(popupsSrc).toContain('setAttribute(node, "aria-live", "polite")');
    expect(popupsSrc).toContain('setAttribute(node, "aria-atomic", "true")');
    expect(popupsSrc).toContain('setAttribute(node, "title", tip)');
    expect(popupsSrc).toContain('node.removeAttribute("title")');
    expect(popupsSrc).toContain("node.dataset.popupLane = String(lane);");
    expect(popupsSrc).not.toContain("sequence % 3");

    expect(challengerSrc).toContain(
      'setAttribute(track, "aria-valuetext", `${data.score}/${data.targetMax} (${data.percent}%)`)',
    );
    expect(challengerSrc).toContain(
      "const summary = `${data.title}: ${data.starPips} · ${data.goalText} (${data.percent}%)`;",
    );
    expect(challengerSrc).toContain('setAttribute(root, "title", summary)');
    expect(challengerSrc).toContain('setAttribute(track, "title", summary)');
    expect(challengerSrc).toContain('root.removeAttribute("title")');
    expect(challengerSrc).toContain('track.removeAttribute("title")');
  });

  it("upgrades Star-Trophy ribbon ARIA progressbar, New Best chip, and minigame tooltips", () => {
    expect(
      formatArcadeTrophySummary("Claw Machine", 1, "Next ★: 6 prizes", false),
    ).toBe("Claw Machine: 1 of 3 stars · Next ★: 6 prizes");
    expect(
      formatArcadeTrophySummary("Chef Mateo's Taco Truck", 2, "Next ★: 500 pts", true),
    ).toBe("Chef Mateo's Taco Truck: 2 of 3 stars (New Best!) · Next ★: 500 pts");
    expect(
      formatArcadeTrophySummary("Skee-Ball", 3, "★ Champion!", true),
    ).toBe("Skee-Ball: 3 of 3 stars (New Best!) · ★ Champion!");

    const trophyTs = readFileSync("src/ui/arcade-trophy.ts", "utf8");
    const trophyCss = readFileSync("src/ui/arcade-trophy.css", "utf8");
    const tacoTs = readFileSync("src/ui/taco.ts", "utf8");
    const tacoBowlsTs = readFileSync("src/ui/taco-bowls.ts", "utf8");
    const moleStageTs = readFileSync("src/ui/mole-stage.ts", "utf8");
    const skeeStageTs = readFileSync("src/ui/skee-stage.ts", "utf8");

    expect(trophyTs.trimEnd().split("\n").length).toBeLessThan(140);
    expect(tacoTs.trimEnd().split("\n").length).toBeLessThan(205);
    expect(tacoBowlsTs.trimEnd().split("\n").length).toBeLessThan(100);
    expect(tacoBowlsTs).not.toMatch(/from\s+["']\.\/taco["']/);
    expect(tacoBowlsTs).toContain('button.type = "button";');
    expect(tacoTs).toContain('from "./taco-bowls"');
    const matchedTacoBowls = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/taco-bowls.ts"));
    expect(matchedTacoBowls?.name).toBe("ui-minigames");
    expect(moleStageTs.trimEnd().split("\n").length).toBeLessThanOrEqual(126);
    expect(skeeStageTs.trimEnd().split("\n").length).toBeLessThanOrEqual(122);

    expect(trophyTs).toContain('setAttribute(stars, "role", "progressbar")');
    expect(trophyTs).toContain('setAttribute(stars, "aria-valuemin", "0")');
    expect(trophyTs).toContain('setAttribute(stars, "aria-valuemax", "3")');
    expect(trophyTs).toContain('setAttribute(stars, "aria-valuenow", String(entry.stars))');
    expect(trophyTs).toContain('setAttribute(stars, "aria-valuetext", `${entry.stars}/3 stars`)');
    expect(trophyTs).toContain(
      'setAttribute(stars, "aria-label", `${entry.title} trophy rank: ${entry.stars} of 3 stars`)',
    );
    expect(trophyTs).toContain('element("span", "arcade-trophy-best", root)');
    expect(trophyTs).toContain('setText(bestChip, "★ NEW BEST!")');
    expect(trophyTs).toContain('root.classList.toggle("has-new-best", isNewBest)');
    expect(trophyTs).toContain('setAttribute(root, "aria-label", summary)');
    expect(trophyTs).toContain('setAttribute(root, "title", summary)');
    expect(trophyTs).toContain('root.removeAttribute("aria-label")');
    expect(trophyTs).toContain('root.removeAttribute("title")');

    expect(trophyCss).toContain(".arcade-trophy-best[hidden]");
    expect(trophyCss).toContain(".arcade-trophy-best");
    expect(trophyCss).toContain("@media (max-height: 500px)");
    expect(trophyCss).toContain("@media (forced-colors: active)");
    expect(trophyCss).toContain("#6b9e56");
    expect(trophyCss).toContain("prefers-reduced-motion: reduce");
    expect(trophyCss).toContain('data-reduced-motion="on"');
    expect(trophyCss).toContain("-webkit-touch-callout: none");

    expect(tacoBowlsTs).toContain('setAttribute(nodes.button, "aria-label", `Add ${spec.label}`)');
    expect(tacoBowlsTs).toContain(
      'setAttribute(nodes.button, "title", `Add ${spec.label} (${spec.arrow})`)',
    );

    expect(moleStageTs).toContain("HOLE_HINTS");
    expect(moleStageTs).toContain('hit.setAttribute("aria-label", `Boop the ${hole} hole`)');
    expect(moleStageTs).toContain("hit.title = `Boop ${hole} hole (${HOLE_HINTS[hole]})`");

    expect(skeeStageTs).toContain('hud.setAttribute("role", "status")');
    expect(skeeStageTs).toContain('hud.setAttribute("aria-live", "polite")');
    expect(skeeStageTs).toContain('hud.setAttribute("aria-atomic", "true")');
    expect(skeeStageTs).toContain('hud.setAttribute("aria-label", "Skee-Ball score and balls")');

    // Milestone 638 / Track E19IG: Zero-churn 60-FPS Fishing Rig setStyle optimization.
    const fishArtTs = readFileSync("src/ui/fish-art.ts", "utf8");
    expect(fishArtTs.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(fishArtTs).toContain('import { setAttribute, setStyle } from "./dom";');
    expect(fishArtTs).toContain('setStyle(rig.rodGroup, "display",');
    expect(fishArtTs).toContain('setStyle(rig.bobberGroup, "display",');
    expect(fishArtTs).not.toContain(".style.");

    // Milestone 644 / Track E19IJ: Pure zero-cycle DOM-free claw-geometry.ts headroom split.
    expect(clawLook).toBe(clawLookDirect);
    expect(floorPoint).toBe(floorPointDirect);
    const clawLayoutTs = readFileSync("src/ui/claw-layout.ts", "utf8");
    const clawGeometryTs = readFileSync("src/ui/claw-geometry.ts", "utf8");
    expect(clawLayoutTs.trimEnd().split("\n").length).toBeLessThan(140);
    expect(clawGeometryTs.trimEnd().split("\n").length).toBeLessThan(150);
    expect(clawGeometryTs).not.toMatch(/from\s+["']\.\/claw-layout["']/);
    expect(clawGeometryTs).not.toMatch(/\b(?:document|window|HTMLElement|SVGElement)\b/);
    expect(clawLayoutTs).toContain('from "./claw-geometry"');
    const matchedClawGeometry = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/claw-geometry.ts"));
    expect(matchedClawGeometry?.name).toBe("ui-minigames");

    // Milestone 662 / Track E19IR: Permanent 7-of-7 Valley Minigames shared headless-safe
    // measureContentBox(overlay) deduplication gate (zero direct getComputedStyle calls).
    const domSrc = readFileSync("src/ui/dom.ts", "utf8");
    expect(domSrc).toContain("export function measureContentBox(");
    expect(domSrc).toContain('typeof getComputedStyle !== "function"');
    const valleyMinigameFiles = [
      "src/ui/claw.ts",
      "src/ui/skee.ts",
      "src/ui/mole.ts",
      "src/ui/comet.ts",
      "src/ui/cook.ts",
      "src/ui/fish.ts",
      "src/ui/taco.ts",
    ] as const;
    for (const file of valleyMinigameFiles) {
      const src = readFileSync(file, "utf8");
      expect(src.trimEnd().split("\n").length, `${file} <= 245`).toBeLessThanOrEqual(245);
      expect(src, `${file} uses measureContentBox(overlay)`).toContain(
        "measureContentBox(overlay)",
      );
      expect(src, `${file} has zero direct getComputedStyle`).not.toContain("getComputedStyle(");
    }
    const prevDoc = globalThis.document;
    const prevComputed = globalThis.getComputedStyle;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({ clientWidth: 960, clientHeight: 540 }) },
    });
    try {
      const probe = document.createElement("div");
      Object.defineProperty(globalThis, "getComputedStyle", {
        configurable: true,
        value: undefined,
      });
      expect(measureContentBox(probe)).toEqual({ width: 960, height: 540 });

      Object.defineProperty(globalThis, "getComputedStyle", {
        configurable: true,
        value: () => ({
          paddingLeft: "24px",
          paddingRight: "136px",
          paddingTop: "12px",
          paddingBottom: "18px",
        }),
      });
      expect(measureContentBox(probe)).toEqual({ width: 800, height: 510 });
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
      Object.defineProperty(globalThis, "getComputedStyle", {
        configurable: true,
        value: prevComputed,
      });
    }
  });
});
