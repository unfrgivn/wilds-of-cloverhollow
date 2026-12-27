import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import { createState, toolsInReach, type State } from "../../../src/core";
import { actionWord } from "../../../src/view3d/thumb-pad";

const { world, fixtures } = loadContent();

function at(fixture: string, patch: Partial<State>): State {
  const found = fixtures[fixture];
  if (found === undefined) throw new Error(`Missing fixture ${fixture}`);
  return { ...createState(world, found), ...patch };
}

describe("toolsInReach", () => {
  it("offers the lasso when Fae faces a post, and not when she turns away", () => {
    const player = { x: 765, y: 580 };
    expect(toolsInReach(world, at("mist", { player, facing: "right" })))
      .toEqual({ flute: false, lasso: true });
    expect(toolsInReach(world, at("mist", { player, facing: "down" })).lasso).toBe(false);
  });

  it("offers the flute beside a bell", () => {
    expect(toolsInReach(world, at("mist", { player: { x: 1275, y: 580 } })).flute).toBe(true);
  });

  it("offers nothing Fae has yet to earn, and changes nothing by asking", () => {
    const early = at("new-game", { area: "mist", player: { x: 765, y: 580 }, facing: "right" });
    const before = JSON.stringify(early);
    expect(toolsInReach(world, early)).toEqual({ flute: false, lasso: false });
    expect(JSON.stringify(early)).toBe(before);
  });
});

it("turns prompt labels into button words", () => {
  expect(["TALK", "♥ HEART", "CALL BACK"].map(actionWord)).toEqual(["Talk", "Heart", "Call back"]);
});
