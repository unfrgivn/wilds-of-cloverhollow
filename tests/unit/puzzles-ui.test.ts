import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  blankInput,
  createState,
  step,
  type ActionFrame,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import { TouchInput } from "../../src/platform/touch";
import { computePromptScreenView } from "../../src/render/view-projections";
import { buildFluteWheelView } from "../../src/ui/flute-wheel";

const { world } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function makeState(
  area: string,
  spawn: string,
  overrides?: {
    player?: Point;
    facing?: Direction;
    party?: string[];
    variables?: Record<string, boolean>;
  },
): State {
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
  };
}

describe("Tool Input Bindings (Touch)", () => {
  it("emits lasso only for the sampled tap and omits it when idle", () => {
    const touch = new TouchInput();
    touch.tapButton("lasso");
    expect(touch.sample().lasso).toBe(true);
    expect("lasso" in touch.frame()).toBe(false);
  });
});

describe("Harmony Flute Wheel UI projection", () => {
  it("projects closed, listening, entered notes, wrong, matched, and overlay-hidden states", () => {
    let state = makeState("woods", "pass", {
      player: { x: 340, y: 810 },
      facing: "up",
      variables: { has_flute: true },
    });
    expect(buildFluteWheelView(world, state).visible).toBe(false);

    state = step(world, state, press({ flute: true })).state;
    const open = buildFluteWheelView(world, state);
    expect(open.visible).toBe(true);
    expect(open.bellId).toBe("woods-bell");
    expect(open.sequence).toEqual(["up", "down", "right"]);
    expect(open.hintLabel).toBe("Red · Green · Yellow");
    expect(open.entered).toEqual([]);
    expect(open.status).toBe("listening");

    // Journal/dialogue/finale hide the wheel projection even if wheel state exists.
    expect(buildFluteWheelView(world, { ...state, journalOpen: true }).visible).toBe(false);
    expect(buildFluteWheelView(world, { ...state, finale: "credits" }).visible).toBe(false);

    // Enter wrong 3-note melody via touch choices.
    state = step(world, state, none).state;
    state = step(world, state, press({ choose: 0 })).state;
    const oneNote = buildFluteWheelView(world, state);
    expect(oneNote.entered).toEqual(["up"]);
    expect(oneNote.lastNote).toBe("up");
    expect(oneNote.noteSeq).toBe(1);

    state = step(world, state, none).state;
    state = step(world, state, press({ choose: 0 })).state;
    state = step(world, state, none).state;
    state = step(world, state, press({ choose: 0 })).state;
    const wrong = buildFluteWheelView(world, state);
    expect(wrong.status).toBe("wrong");
    expect(wrong.entered).toEqual(["up", "up", "up"]);

    // Wait 24 ticks for reset, then enter right melody: up (0), down (2), right (1).
    for (let i = 0; i < 24; i += 1) state = step(world, state, none).state;
    for (const choice of [0, 2, 1]) {
      state = step(world, state, press({ choose: choice })).state;
      state = step(world, state, none).state;
    }
    const matched = buildFluteWheelView(world, state);
    expect(matched.visible).toBe(true);
    expect(matched.status).toBe("matched");
    expect(matched.entered).toEqual(["up", "down", "right"]);
  });
});

describe("Puzzle prompt screen projection", () => {
  it("projects Rotate, Hold, Call Back, and Play prompts when no Ink interactable targets", () => {
    const cam: Point = { x: 0, y: 0 };

    // Rotate mirror in Crystal Cavern.
    const nearMirror = makeState("cavern", "entrance", {
      player: { x: 680, y: 875 },
      facing: "right",
    });
    const mirrorPrompt = computePromptScreenView(world, nearMirror, cam, 960, 720, 960, 720);
    expect(mirrorPrompt.visible).toBe(true);
    expect(mirrorPrompt.label).toBe("ROTATE");

    // Hold and Call Back companion plate in Frosty Pass.
    const nearPlate = makeState("pass", "bus", {
      player: { x: 1140, y: 965 },
      facing: "right",
      party: ["sue", "jordan", "maddie"],
      variables: { sue_joined: true, jordan_joined: true },
    });
    const holdPrompt = computePromptScreenView(world, nearPlate, cam, 960, 720, 960, 720);
    expect(holdPrompt.visible).toBe(true);
    expect(holdPrompt.label).toBe("HOLD");

    const held = step(world, nearPlate, press({ confirm: true })).state;
    const releasePrompt = computePromptScreenView(world, held, cam, 960, 720, 960, 720);
    expect(releasePrompt.visible).toBe(true);
    expect(releasePrompt.label).toBe("CALL BACK");

    // Play resonance bell in Whispering Woods.
    const nearBell = makeState("woods", "pass", {
      player: { x: 340, y: 810 },
      facing: "up",
      variables: { has_flute: true },
    });
    const playPrompt = computePromptScreenView(world, nearBell, cam, 960, 720, 960, 720);
    expect(playPrompt.visible).toBe(true);
    expect(playPrompt.label).toBe("PLAY");
  });
});
