import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/content/load";
import {
  buildNavField, clearOfStructures, createState, findPath, parseSave, pointInPolygon,
  serializeSave, type Point,
} from "../../../src/core";

const { world, fixtures } = loadContent();
const area = world.areas.hills!;
const truck = area.structures!.find((structure) => structure.id === "taco-truck")!;
const places: [string, Point][] = [
  ...Object.entries(area.spawns),
  ...area.npcs.map((npc): [string, Point] => [npc.id, npc.point]),
  ...area.interactables.map((thing): [string, Point] => [thing.id, thing.point]),
  ...area.critters.map((critter): [string, Point] => [critter.id, critter.point]),
  ...area.triggers.flatMap((trigger): [string, Point][] => "polygon" in trigger
    ? [[trigger.id, {
      x: trigger.polygon.reduce((sum, [x]) => sum + x, 0) / trigger.polygon.length,
      y: trigger.polygon.reduce((sum, [, y]) => sum + y, 0) / trigger.polygon.length,
    }]] : []),
];

describe("Chef Mateo's truck in Clover Hills", () => {
  it("is solid, stands just behind the chef and lands on nobody", () => {
    expect(area.blockers).toContainEqual(truck.footprint);
    const chef = area.critters.find((critter) => critter.id === "taco-chef")!;
    expect(Math.abs(chef.point.x - truck.point.x)).toBeLessThan(80);
    expect(chef.point.y - truck.point.y).toBeGreaterThan(60);
    for (const [name, at] of places)
      expect(pointInPolygon(at, truck.footprint), name).toBe(false);
  });

  it.each([world.tunables.playerRadius, world.tunables.follow.radius])(
    "leaves a way from every arrival to everything, for radius %d", (radius) => {
      const field = buildNavField(area, radius);
      for (const [from, start] of Object.entries(area.spawns))
        for (const [to, goal] of places) {
          const end = findPath(field, start, goal, 40000).at(-1);
          expect(end, `${from} to ${to}`).toBeDefined();
          expect(Math.hypot(end!.x - goal.x, end!.y - goal.y), `${from} to ${to}`)
            .toBeLessThan(60);
        }
    });

  it("brings a save standing where the truck now is out in front of it", () => {
    const stuck = { ...createState(world, fixtures.hills!), player: { x: 1430, y: 660 } };
    const loaded = parseSave(serializeSave(stuck), stuck)!;
    const freed = clearOfStructures(world, loaded);
    expect(pointInPolygon(freed.player, truck.footprint)).toBe(false);
    expect(freed.player.y).toBeGreaterThan(690);
    expect(freed.player.x).toBeCloseTo(1430, 0);
    expect(clearOfStructures(world, freed)).toBe(freed);
  });
});
