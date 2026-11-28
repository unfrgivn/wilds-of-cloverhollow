import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  cutsceneSoundtrackTrack,
  soundtrackFor,
  trackAlbumEntry,
  type CutsceneState,
  type PlaygroundActivity,
  type State,
} from "../../src/core";
import { formatDocumentTitle } from "../../src/shell/document-title";
import {
  saveBookmarkFeedbackEffect,
  type SaveBookmarkFeedbackCue,
} from "../../src/ui/save-bookmarks";

const content = loadContent();
const newGameFixture = content.fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");
const baseState = createState(content.world, newGameFixture, 1);

function makeCutscene(id: string): CutsceneState {
  return {
    id,
    tick: 0,
    stepIndex: 0,
    progress: { kind: "ticks", elapsed: 0 },
    camera: null,
    tempActors: [],
    actorOverrides: {},
    emotes: [],
    effects: [],
    propOverrides: {},
    flags: {},
    tickSfx: [],
    cancelHoldTicks: 0,
    dialogueWaiting: false,
  };
}

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeActivity(kind: PlaygroundActivity["kind"]): PlaygroundActivity {
  if (kind === "swing") {
    return {
      kind: "swing",
      propId: "park-swing",
      tick: 0,
      amplitude: 0.42,
      pumps: 0,
      lastPumpTick: -1,
      returnPoint: { x: 675, y: 642 },
    };
  }
  if (kind === "slide") {
    return {
      kind: "slide",
      propId: "park-slide",
      tick: 0,
      duration: 60,
      returnPoint: { x: 575, y: 756 },
    };
  }
  if (kind === "seesaw") {
    return {
      kind: "seesaw",
      propId: "park-seesaw",
      tick: 0,
      faeSide: "left",
      partnerId: "maddie",
      partnerStart: { x: 865, y: 580 },
      tilt: -0.45,
      amplitude: 0.65,
      bounces: 0,
      lastBounceTick: -1,
      autoBoarded: false,
      returnPoint: { x: 811, y: 600 },
    };
  }
  if (kind === "sandbox") {
    return {
      kind: "sandbox",
      propId: "park-sandbox",
      tick: 0,
      duration: 36,
      find: "scallop-shell",
      coinsAwarded: 3,
      awarded: false,
    };
  }
  return {
    kind: "binoculars",
    propId: "bay-binoculars",
    tick: 0,
    sweepTicks: 180,
    vistaTarget: { x: 1120, y: 260 },
    vistaLabel: "Starlight Lighthouse Vista",
  };
}

describe("Milestone 269: Playground Haptics, Tab Titles, Seal Scoring & Bookmark Foley", () => {
  it("scores forest-seal-ritual with enchanted (Enchanted Forest) over mist shimmer", () => {
    expect(cutsceneSoundtrackTrack("forest-seal-ritual")).toBe("enchanted");
    expect(trackAlbumEntry("enchanted").region).toBe("Enchanted Forest");

    const mistQuiet = soundtrackFor(
      content.world,
      { ...baseState, area: "mist" },
      { titleOpen: false },
    );
    expect(mistQuiet.track).toBe("misty-path");
    expect(mistQuiet.title).toBe("Lantern in the Mist");

    const ritualState: State = {
      ...baseState,
      area: "mist",
      cutscene: makeCutscene("forest-seal-ritual"),
    };
    const ritualMusic = soundtrackFor(content.world, ritualState, { titleOpen: false });
    expect(ritualMusic).toEqual({
      track: "enchanted",
      ambience: "enchanted-shimmer",
      duck: false,
      title: "Misty Dream",
    });

    const ritualDialogue = soundtrackFor(
      content.world,
      {
        ...ritualState,
        dialogue: {
          knot: "forest_seal_ritual_beat",
          speaker: "Fae",
          text: "The seal is opening!",
          revealed: 20,
          choices: [],
          selected: 0,
          ended: false,
        },
      },
      { titleOpen: false },
    );
    expect(ritualDialogue.track).toBe("enchanted");
    expect(ritualDialogue.duck).toBe(true);
  });

  it("formats dynamic browser tab titles for all 5 Living Playground activities", () => {
    const flags = { titleOpen: false, creditsOpen: false };
    const playgroundBase: State = { ...baseState, area: "playground" };
    expect(formatDocumentTitle(content.world, playgroundBase, flags)).toBe(
      "Cloverhollow Playground · Wilds of Cloverhollow",
    );

    const expected: readonly [PlaygroundActivity["kind"], string, string][] = [
      ["swing", "playground", "Swinging · Cloverhollow Playground · Wilds of Cloverhollow"],
      ["slide", "playground", "Sliding · Cloverhollow Playground · Wilds of Cloverhollow"],
      ["seesaw", "playground", "Seesaw · Cloverhollow Playground · Wilds of Cloverhollow"],
      ["sandbox", "playground", "Sandbox Dig · Cloverhollow Playground · Wilds of Cloverhollow"],
      ["binoculars", "bay", "Scenic Vista · Bubblegum Bay · Wilds of Cloverhollow"],
    ];
    for (const [kind, area, title] of expected) {
      const activeState: State = {
        ...baseState,
        area,
        playground: { active: makeActivity(kind) },
      };
      expect(formatDocumentTitle(content.world, activeState, flags), kind).toBe(title);
    }

    // Fallback without known area name omits the area segment cleanly.
    const unknownAreaSwing: State = {
      ...baseState,
      area: "unknown-meadow",
      playground: { active: makeActivity("swing") },
    };
    expect(formatDocumentTitle(content.world, unknownAreaSwing, flags)).toBe(
      "Swinging · Wilds of Cloverhollow",
    );

    // Higher-priority modes (title, photo mode, cutscene) still take precedence over playground.
    const swingState: State = {
      ...playgroundBase,
      playground: { active: makeActivity("swing") },
    };
    expect(formatDocumentTitle(content.world, swingState, { ...flags, titleOpen: true })).toBe(
      "Wilds of Cloverhollow",
    );
    expect(formatDocumentTitle(content.world, swingState, { ...flags, photoMode: true })).toBe(
      "Photo Mode · Cloverhollow Playground · Wilds of Cloverhollow",
    );
    expect(
      formatDocumentTitle(
        content.world,
        { ...swingState, cutscene: makeCutscene("plaza-hood-sighting") },
        flags,
      ),
    ).toBe("Story Scene · Cloverhollow Playground · Wilds of Cloverhollow");
  });

  it("maps all Save Bookmarks dialog interactions via saveBookmarkFeedbackEffect", () => {
    const cases: readonly [SaveBookmarkFeedbackCue, string][] = [
      ["open", "card-open"],
      ["close", "card-close"],
      ["prompt-open", "card-open"],
      ["prompt-close", "card-close"],
      ["select", "paper-flip"],
      ["copy", "toggle-on"],
      ["erase", "sticker-peel"],
    ];
    for (const [cue, effect] of cases) {
      expect(saveBookmarkFeedbackEffect(cue), cue).toBe(effect);
    }
  });

  it("enforces strict line caps on document-title.ts, music.ts, and src/ui/*.ts (< 600)", () => {
    expect(lineCount("src/shell/document-title.ts")).toBeLessThan(120);
    expect(lineCount("src/core/music.ts")).toBeLessThan(520);

    const uiFiles = readdirSync("src/ui").filter((name) => name.endsWith(".ts"));
    expect(uiFiles.length).toBeGreaterThan(0);
    for (const file of uiFiles) {
      expect(lineCount(`src/ui/${file}`), `src/ui/${file} < 600`).toBeLessThan(600);
    }
  });
});
