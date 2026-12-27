import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import { createState, targetInteractable, type Direction, type State } from "../../../src/core";

const { world, fixtures } = loadContent();
const start = Object.values(fixtures).find(({ area }) => area === "bedroom");
if (start === undefined) throw new Error("no bedroom fixture");
const standing = (area: string, x: number, y: number, facing: Direction): State =>
  ({ ...createState(world, start), area, player: { x, y }, facing, cutscene: undefined });
const at = (...where: Parameters<typeof standing>): string | undefined =>
  targetInteractable(world, standing(...where))?.id;

describe("standing at a thing", () => {
  it("lets Fae use the desk from any side she can reach, whichever way she leans", () => {
    for (const [x, y] of [[300, 480], [305, 515], [250, 600], [262, 610]] as const) {
      expect(at("bedroom", x, y, "left"), `${x},${y}`).toBe("desk");
    }
    expect(at("bedroom", 300, 480, "up")).toBe("desk");
    expect(at("bedroom", 300, 480, "down")).toBe("desk");
  });
  it("is not lost to a cat at her heels or underfoot", () => {
    const [cat] = standing("bedroom", 0, 0, "left").party;
    if (cat === undefined) throw new Error("Maddie starts in the party");
    const beside = (x: number): State => ({ ...standing("bedroom", 277, 531, "left"),
      party: [{ ...cat, x, y: 545 }] });
    expect(targetInteractable(world, beside(315))?.id).toBe("desk");
    expect(targetInteractable(world, beside(240))?.id).toBe("desk");
  });
  it("lets go once she walks off or turns her back from a step away", () => {
    expect(at("bedroom", 420, 560, "left")).toBeUndefined();
    expect(at("bedroom", 290, 640, "right")).toBeUndefined();
  });
  it("still prefers what she is facing from its own spot", () => {
    expect(at("bedroom", 400, 440, "up")).toBe("pillow_journal");
  });
  it("names only props that exist", () => {
    for (const area of Object.values(world.areas)) {
      for (const { id, prop } of area.interactables) {
        if (prop === undefined) continue;
        expect(area.props.some((item) => item.id === prop), `${area.id} ${id}`).toBe(true);
      }
    }
  });
});
