import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  blankInput,
  createState,
  startCutscene,
  step,
  type ActionFrame,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import * as feedback from "../../src/shell/feedback";
import * as overworldFeedback from "../../src/shell/overworld-feedback";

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
    puzzles?: State["puzzles"];
    cutscene?: State["cutscene"];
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
    ...(overrides?.puzzles === undefined ? {} : { puzzles: overrides.puzzles }),
    ...(overrides?.cutscene === undefined ? {} : { cutscene: overrides.cutscene }),
  };
}

describe("Milestone 274: Confirm Isolation, Tap-to-Ride/Puzzle Parity & Vista Hygiene", () => {
  it("guards isOverworldConfirm across playground rides, spatial puzzles, and cutscenes", () => {
    const swing = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-swing");
    if (swing === undefined) throw new Error("Missing park-swing");

    // Genuine free-overworld confirm edge returns true.
    const openPark = makeState("park", { player: { x: 420, y: 760 }, facing: "down" });
    const afterOpenConfirm = step(world, openPark, press({ confirm: true })).state;
    expect(overworldFeedback.isOverworldConfirm(true, false, openPark, afterOpenConfirm)).toBe(
      true,
    );
    expect(overworldFeedback.isOverworldConfirm(false, false, openPark, afterOpenConfirm)).toBe(
      false,
    );
    expect(overworldFeedback.isOverworldConfirm(true, true, openPark, afterOpenConfirm)).toBe(
      false,
    );

    // Entering, pumping inside, and exiting a Cloverhollow Playground Swing all return false.
    const atSwing = makeState("playground", {
      player: { x: swing.x, y: swing.y + 20 },
      facing: "up",
    });
    const onSwing = step(world, atSwing, press({ confirm: true })).state;
    expect(onSwing.playground?.active?.kind).toBe("swing");
    expect(overworldFeedback.isOverworldConfirm(true, false, atSwing, onSwing)).toBe(false);

    const steadySwing = step(world, onSwing, none).state;
    const pumpedSwing = step(world, steadySwing, press({ confirm: true })).state;
    expect(overworldFeedback.isOverworldConfirm(true, false, steadySwing, pumpedSwing)).toBe(false);

    const exitedSwing = step(world, pumpedSwing, press({ cancel: true })).state;
    expect(exitedSwing.playground?.active).toBeUndefined();
    expect(overworldFeedback.isOverworldConfirm(true, false, pumpedSwing, exitedSwing)).toBe(false);

    // Spatial puzzle confirms: mirror rotation (puzzleArea change), puzzle solve (puzzles change),
    // and Harmony Flute Wheel open/active all return false.
    const cavernMirror = world.areas.cavern?.puzzles?.mirrors?.[0];
    if (cavernMirror === undefined) throw new Error("Missing cavern mirror");
    const atMirror = makeState("cavern", {
      player: { x: cavernMirror.x, y: cavernMirror.y + 24 },
      facing: "up",
    });
    const rotatedMirror = step(world, atMirror, press({ confirm: true })).state;
    expect(rotatedMirror.puzzleArea).not.toBe(atMirror.puzzleArea);
    expect(overworldFeedback.isOverworldConfirm(true, false, atMirror, rotatedMirror)).toBe(false);

    const solvedPuzzles: State = {
      ...afterOpenConfirm,
      puzzles: { ...(afterOpenConfirm.puzzles ?? {}), "lane-sunberry-cache": true },
    };
    expect(overworldFeedback.isOverworldConfirm(true, false, openPark, solvedPuzzles)).toBe(false);

    const woodsBell = world.areas.woods?.puzzles?.bells?.[0];
    if (woodsBell === undefined) throw new Error("Missing woods bell");
    const atBell = makeState("woods", {
      player: { x: woodsBell.x, y: woodsBell.y + 18 },
      variables: { has_flute: true },
    });
    const wheelOpen = step(world, atBell, press({ confirm: true })).state;
    expect(wheelOpen.puzzleArea?.fluteWheel).toBeDefined();
    expect(overworldFeedback.isOverworldConfirm(true, false, atBell, wheelOpen)).toBe(false);

    const wheelIdle = step(world, wheelOpen, press({ confirm: true })).state;
    expect(overworldFeedback.isOverworldConfirm(true, false, wheelOpen, wheelIdle)).toBe(false);

    // Active cutscene on previous or next returns false.
    const plaza = makeState("plaza");
    const inCutscene = startCutscene(world, plaza, "plaza-hood-sighting");
    expect(inCutscene.cutscene).toBeDefined();
    expect(overworldFeedback.isOverworldConfirm(true, false, plaza, inCutscene)).toBe(false);
    expect(overworldFeedback.isOverworldConfirm(true, false, inCutscene, plaza)).toBe(false);
    expect(overworldFeedback.isOverworldConfirm(true, false, inCutscene, inCutscene)).toBe(false);
  });

  it("matches near-player tap targets via hasOverworldTapAction and re-exports identically", () => {
    expect(feedback.hasOverworldTapAction).toBe(overworldFeedback.hasOverworldTapAction);

    const swing = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-swing");
    const sandbox = (world.areas.playground?.playground ?? []).find((p) => p.id === "park-sandbox");
    const binoculars = (world.areas.bay?.playground ?? []).find((p) => p.id === "bay-binoculars");
    const cavernMirror = world.areas.cavern?.puzzles?.mirrors?.[0];
    if (
      swing === undefined ||
      sandbox === undefined ||
      binoculars === undefined ||
      cavernMirror === undefined
    ) {
      throw new Error("Missing expected playground or puzzle fixture props");
    }

    // Open ground with no party or nearby targets returns false, unless resting.
    const openGround = makeState("park", {
      player: { x: 420, y: 760 },
      facing: "down",
      party: [],
    });
    expect(overworldFeedback.hasOverworldTapAction(world, openGround, false)).toBe(false);
    expect(overworldFeedback.hasOverworldTapAction(world, openGround, true)).toBe(true);

    // Beside Cloverhollow Playground Swing, Sandbox, and Bubblegum Bay Binoculars -> true.
    const atSwing = makeState("playground", {
      player: { x: swing.x, y: swing.y + 20 },
      facing: "up",
      party: [],
    });
    expect(overworldFeedback.hasOverworldTapAction(world, atSwing, false)).toBe(true);

    // During active swing ride -> true (tapping near Fae pumps the swing!).
    const onSwing = step(world, atSwing, press({ confirm: true })).state;
    expect(onSwing.playground?.active?.kind).toBe("swing");
    expect(overworldFeedback.hasOverworldTapAction(world, onSwing, false)).toBe(true);

    const atSandbox = makeState("playground", {
      player: { x: sandbox.x, y: sandbox.y + 18 },
      facing: "up",
      party: [],
    });
    expect(overworldFeedback.hasOverworldTapAction(world, atSandbox, false)).toBe(true);

    const atBinoculars = makeState("bay", {
      player: { x: binoculars.x, y: binoculars.y + 20 },
      facing: "up",
      party: [],
    });
    expect(overworldFeedback.hasOverworldTapAction(world, atBinoculars, false)).toBe(true);

    // Beside a Cavern mirror spatial puzzle -> true.
    const atMirror = makeState("cavern", {
      player: { x: cavernMirror.x, y: cavernMirror.y + 24 },
      facing: "up",
      party: [],
    });
    expect(overworldFeedback.hasOverworldTapAction(world, atMirror, false)).toBe(true);
  });

  it("enforces playground & vista phone chrome hygiene CSS and shell line budgets", () => {
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const playgroundLine = touchCss
      .split("\n")
      .find((line) => line.includes(':root[data-playground="open"]'));
    expect(playgroundLine, "playground touch selector").toBeDefined();
    for (const cls of [
      ".touch-lantern",
      ".touch-flute",
      ".touch-lasso",
      ".touch-stick",
      ".touch-menu",
    ]) {
      expect(playgroundLine).toContain(cls);
    }
    expect(playgroundLine).not.toContain(".touch-confirm");
    expect(playgroundLine).not.toContain(".touch-cancel");
    expect(touchCss).toMatch(/:root\[data-playground="open"\][^{]*\{[^}]*display:\s*none;/);

    const vitalsCss = readFileSync("src/ui/overworld-vitals.css", "utf8");
    const vitalsHide =
      vitalsCss.match(/:root\[data-photo="on"\][^{]*\{[^}]*display:\s*none;/s)?.[0] ?? "";
    expect(vitalsHide).toContain(':root[data-vista="open"] .overworld-vitals');
    expect(vitalsHide).toContain(':root[data-vista="open"] .overworld-heal-toast');

    const qaCss = readFileSync("src/ui/qa.css", "utf8");
    expect(qaCss).toContain(':root[data-vista="open"] .qa-touch-trigger:not([hidden])');
    expect(qaCss).toMatch(/:root\[data-vista="open"\][^{]*\{[^}]*display:\s*none;/);

    const chatterCss = readFileSync("src/ui/npc-chatter.css", "utf8");
    expect(chatterCss).toContain(':root[data-vista="open"] .npc-chatter');
    expect(chatterCss).toMatch(/:root\[data-vista="open"\][^{]*\{[^}]*display:\s*none;/);

    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(420);
    expect(lineCount("src/shell/feedback.ts")).toBeLessThan(520);
  });
});
