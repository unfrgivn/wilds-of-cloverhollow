import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exitPlan } from "../../../src/wool/exit-plan.js";

type AreaFile = {
  id: string;
  triggers: { id: string; target: { area: string } }[];
  npcs: { id: string; point: { x: number; y: number } }[];
  blockers: [number, number][][];
};

const root = new URL("../../../content/areas/", import.meta.url);
const areas: AreaFile[] = readdirSync(root)
  .filter((name) => name !== "harness.json")
  .map((name) => JSON.parse(readFileSync(new URL(name, root), "utf8")));

const inside = (poly: [number, number][], x: number, y: number): boolean =>
  poly.reduce((hit, [ax, ay], i) => {
    const [bx, by] = poly[(i + poly.length - 1) % poly.length] ?? [ax, ay];
    return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !hit : hit;
  }, false);

describe("exits", () => {
  it("says what stands at every way out of the game", () => {
    for (const area of areas) {
      for (const trigger of area.triggers) expect(() => exitPlan(area.id, trigger)).not.toThrow();
    }
  });

  it("draws the school gate from the square, not a house door", () => {
    expect(exitPlan("plaza", { id: "school-path", target: { area: "school" } }))
      .toEqual({ draw: "path", look: "school" });
  });

  it("sets every side door of a house or school into a wall", () => {
    const loose = areas.flatMap((area) => area.triggers
      .filter((trigger) => exitPlan(area.id, trigger).draw === "wall")
      .map(({ id }) => `${area.id}/${id}`));
    expect(loose).toEqual(["mill-loft/mill-gearhouse"]);
  });

  it("keeps people out of solid footprints", () => {
    const stuck = areas.flatMap((area) => area.npcs
      .filter(({ point }) => area.blockers.some((poly) => inside(poly, point.x, point.y)))
      .map(({ id }) => `${area.id}/${id}`));
    expect(stuck).toEqual([]);
  });
});
