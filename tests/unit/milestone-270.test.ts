import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  SANDBOX_DIG_DURATION,
  blankInput,
  createState,
  step,
  type ActionFrame,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import { formatDocumentTitle } from "../../src/shell/document-title";
import { hapticForTick, playgroundHaptic } from "../../src/shell/feedback";
import { buildHudHintsView, playgroundActivePrompt } from "../../src/shell/view-models";

const { world } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeState(
  area: string,
  overrides?: {
    player?: Point;
    facing?: Direction;
    party?: string[];
    variables?: Record<string, boolean>;
    playground?: State["playground"];
    puzzleArea?: State["puzzleArea"];
  },
): State {
  const spawn = Object.keys(world.areas[area]?.spawns ?? {})[0];
  if (spawn === undefined) throw new Error(`Missing spawn in area ${area}`);
  const base = createState(world, {
    area,
    spawn,
    seed: 11,
    ...(overrides?.party === undefined ? {} : { party: overrides.party }),
    ...(overrides?.variables === undefined ? {} : { variables: overrides.variables }),
  });
  return {
    ...base,
    ...(overrides?.player === undefined ? {} : { player: overrides.player }),
    ...(overrides?.facing === undefined ? {} : { facing: overrides.facing }),
    ...(overrides?.playground === undefined ? {} : { playground: overrides.playground }),
    ...(overrides?.puzzleArea === undefined ? {} : { puzzleArea: overrides.puzzleArea }),
  };
}

function hintsFor(state: State, overworldFree = true) {
  return buildHudHintsView({
    world,
    state,
    keyHints: true,
    touchActive: false,
    overworldFree,
    isResting: false,
    hasLantern: true,
    hasFlute: true,
    muted: false,
    canPhoto: true,
    canBattlePeek: false,
    inputMode: "keyboard",
  });
}

describe("Milestone 270: Puzzle/Playground Key Hints, Playground Haptics & Bookmarks Title", () => {
  it("lights up Key Hints [Z] for Cloverhollow Playground, Bay, and Pass props", () => {
    const playgroundProps = world.areas.playground?.playground ?? [];
    const expectPropLabel = (areaId: string, propId: string, label: string) => {
      const prop = (world.areas[areaId]?.playground ?? []).find((entry) => entry.id === propId);
      if (prop === undefined) throw new Error(`Missing playground prop ${propId}`);
      const state = makeState(areaId, {
        player: { x: prop.x, y: prop.y + 18 },
        facing: "up",
      });
      const view = hintsFor(state);
      expect(view.visible).toBe(true);
      expect(view.canInteract).toBe(true);
      expect(view.interactLabel).toBe(label);
    };

    expect(playgroundProps.length).toBeGreaterThanOrEqual(4);
    expectPropLabel("playground", "park-swing", "Swing");
    expectPropLabel("playground", "park-slide", "Slide");
    expectPropLabel("playground", "park-seesaw", "Seesaw");
    expectPropLabel("playground", "park-sandbox", "Dig");
    expectPropLabel("bay", "bay-binoculars", "Peek");
    expectPropLabel("pass", "pass-binoculars", "Peek");
  });

  it("lights up Key Hints [Z] for spatial puzzle mirrors, plates, and bells", () => {
    const cavernMirror = world.areas.cavern?.puzzles?.mirrors?.[0];
    if (cavernMirror === undefined) throw new Error("Missing cavern mirror");
    const mirrorView = hintsFor(
      makeState("cavern", {
        player: { x: cavernMirror.x, y: cavernMirror.y + 24 },
        facing: "up",
      }),
    );
    expect(mirrorView.canInteract).toBe(true);
    expect(mirrorView.interactLabel).toBe("Rotate");

    const passPlate = (world.areas.pass?.puzzles?.plates ?? []).find(
      (entry) => entry.companionHold === true,
    );
    if (passPlate === undefined) throw new Error("Missing pass companion plate");
    const holdState = makeState("pass", {
      player: { x: passPlate.x, y: passPlate.y + 12 },
      party: ["maddie", "sue", "jordan"],
    });
    expect(hintsFor(holdState)).toMatchObject({ canInteract: true, interactLabel: "Hold" });

    const releaseState = makeState("pass", {
      player: { x: passPlate.x, y: passPlate.y + 12 },
      party: ["maddie", "sue", "jordan"],
      puzzleArea: { heldPlates: { [passPlate.id]: "jordan" } },
    });
    expect(hintsFor(releaseState)).toMatchObject({
      canInteract: true,
      interactLabel: "Call Back",
    });

    const woodsBell = world.areas.woods?.puzzles?.bells?.[0];
    if (woodsBell === undefined) throw new Error("Missing woods resonance bell");
    const bellView = hintsFor(
      makeState("woods", {
        player: { x: woodsBell.x, y: woodsBell.y + 18 },
        variables: { has_flute: true },
      }),
    );
    expect(bellView.canInteract).toBe(true);
    expect(bellView.interactLabel).toBe("Play");
  });

  it("projects active playground rides via playgroundActivePrompt and live step()", () => {
    const swing = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-swing");
    if (swing === undefined) throw new Error("Missing park-swing");

    expect(playgroundActivePrompt({ playground: undefined })).toBeNull();
    expect(
      playgroundActivePrompt({
        playground: {
          active: {
            kind: "swing",
            propId: swing.id,
            tick: 2,
            amplitude: 0.42,
            pumps: 0,
            lastPumpTick: -1,
            returnPoint: { x: swing.x, y: swing.y + 34 },
          },
        },
      }),
    ).toBe("Pump");
    expect(
      playgroundActivePrompt({
        playground: {
          active: {
            kind: "seesaw",
            propId: "park-seesaw",
            tick: 4,
            faeSide: "left",
            partnerId: "maddie",
            partnerStart: { x: 860, y: 580 },
            tilt: -0.4,
            amplitude: 0.65,
            bounces: 0,
            lastBounceTick: -1,
            autoBoarded: false,
            returnPoint: { x: 811, y: 600 },
          },
        },
      }),
    ).toBe("Hop Off");
    expect(
      playgroundActivePrompt({
        playground: {
          active: {
            kind: "binoculars",
            propId: "bay-binoculars",
            tick: 5,
            sweepTicks: 180,
            vistaTarget: { x: 1100, y: 200 },
            vistaLabel: "Bubblegum Bay",
          },
        },
      }),
    ).toBe("Back");
    expect(
      playgroundActivePrompt({
        playground: {
          active: {
            kind: "slide",
            propId: "park-slide",
            tick: 12,
            duration: 60,
            returnPoint: { x: 575, y: 756 },
          },
        },
      }),
    ).toBeNull();
    expect(
      playgroundActivePrompt({
        playground: {
          active: {
            kind: "sandbox",
            propId: "park-sandbox",
            tick: 6,
            duration: SANDBOX_DIG_DURATION,
            find: "scallop-shell",
            coinsAwarded: 3,
            awarded: false,
          },
        },
      }),
    ).toBeNull();

    // Stepping onto the playground swing transitions Key Hints from "Swing" -> "Pump" -> "Swing".
    const atSwing = makeState("playground", {
      player: { x: swing.x, y: swing.y + 20 },
      facing: "up",
    });
    expect(hintsFor(atSwing)).toMatchObject({ canInteract: true, interactLabel: "Swing" });
    const onSwing = step(world, atSwing, press({ confirm: true })).state;
    expect(onSwing.playground?.active?.kind).toBe("swing");
    expect(hintsFor(onSwing)).toMatchObject({ canInteract: true, interactLabel: "Pump" });
    const offSwing = step(world, onSwing, press({ cancel: true })).state;
    expect(offSwing.playground?.active).toBeUndefined();
    expect(hintsFor(offSwing)).toMatchObject({ canInteract: true, interactLabel: "Swing" });
  });

  it("emits light/celebrate tactile haptics from playgroundHaptic and hapticForTick", () => {
    const swing = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-swing");
    const sandbox = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-sandbox");
    if (swing === undefined || sandbox === undefined) throw new Error("Missing playground props");

    // Swing start -> "light", steady tick -> null, pump -> "light", dismount -> null.
    const beforeSwing = makeState("playground", { player: { x: swing.x, y: swing.y + 20 } });
    const startedSwing = step(world, beforeSwing, press({ confirm: true })).state;
    expect(playgroundHaptic(beforeSwing, startedSwing)).toBe("light");
    expect(hapticForTick(beforeSwing, startedSwing, [])).toBe("light");

    const steadySwing = step(world, startedSwing, none).state;
    expect(playgroundHaptic(startedSwing, steadySwing)).toBeNull();
    expect(hapticForTick(startedSwing, steadySwing, [])).toBeNull();

    const pumpedSwing = step(world, steadySwing, press({ confirm: true })).state;
    expect(playgroundHaptic(steadySwing, pumpedSwing)).toBe("light");
    expect(hapticForTick(steadySwing, pumpedSwing, [])).toBe("light");

    const exitedSwing = step(world, pumpedSwing, press({ cancel: true })).state;
    expect(playgroundHaptic(pumpedSwing, exitedSwing)).toBeNull();
    expect(hapticForTick(pumpedSwing, exitedSwing, [])).toBeNull();

    // Sandbox dig: start -> "light", steady ticks -> null, awarded flip -> "celebrate".
    let prev = makeState("playground", { player: { x: sandbox.x, y: sandbox.y + 18 } });
    let cur = step(world, prev, press({ confirm: true })).state;
    expect(playgroundHaptic(prev, cur)).toBe("light");
    expect(hapticForTick(prev, cur, [])).toBe("light");

    let sawCelebrate = false;
    for (let tick = 0; tick < SANDBOX_DIG_DURATION + 2; tick += 1) {
      prev = cur;
      cur = step(world, prev, none).state;
      const kind = playgroundHaptic(prev, cur);
      if (
        cur.playground?.active?.kind === "sandbox" &&
        cur.playground.active.awarded &&
        !(prev.playground?.active?.kind === "sandbox" && prev.playground.active.awarded)
      ) {
        expect(kind).toBe("celebrate");
        expect(hapticForTick(prev, cur, [])).toBe("celebrate");
        sawCelebrate = true;
      } else {
        expect(kind).toBeNull();
      }
    }
    expect(sawCelebrate).toBe(true);

    // Higher-priority cues still beat "light" playground start.
    expect(hapticForTick(beforeSwing, startedSwing, ["sticker"])).toBe("celebrate");
    expect(hapticForTick(beforeSwing, startedSwing, ["lasso-twirl"])).toBe("medium");
  });

  it("formats Storybook Saves document title while bookmarksOpen is true", () => {
    const bedroom = makeState("bedroom");
    expect(
      formatDocumentTitle(world, bedroom, {
        titleOpen: true,
        creditsOpen: false,
        bookmarksOpen: true,
      }),
    ).toBe("Storybook Saves · Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(world, bedroom, {
        titleOpen: false,
        creditsOpen: false,
        bookmarksOpen: true,
      }),
    ).toBe("Storybook Saves · Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(world, bedroom, {
        titleOpen: true,
        creditsOpen: false,
        bookmarksOpen: false,
      }),
    ).toBe("Wilds of Cloverhollow");
    expect(formatDocumentTitle(world, bedroom, { titleOpen: true, creditsOpen: false })).toBe(
      "Wilds of Cloverhollow",
    );
  });

  it("keeps shell module line budgets comfortably under limits", () => {
    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/shell/view-models.ts")).toBeLessThan(580);
    expect(lineCount("src/shell/feedback.ts")).toBeLessThan(520);
  });
});
