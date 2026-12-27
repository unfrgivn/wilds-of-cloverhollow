import { Group } from "three";
import { describe, expect, it } from "vitest";
import { createState, setInkVariables } from "../../../src/core";
import { loadContent } from "../../../src/content/load";
import { npcsIn } from "../../../src/view3d/cast";
import { createCrowd } from "../../../src/wool/players.js";

describe("townsfolk visibility", () => {
  const content = loadContent();
  const world = content.world;
  const fixture = content.fixtures["new-game"];
  if (fixture === undefined) throw new Error("new-game fixture missing");
  const newGame = createState(world, fixture, 1);

  it("hides bedroom Mom in the real new game but shows her in the kitchen", () => {
    expect(newGame.area).toBe("bedroom");

    expect(npcsIn(world, newGame)).toEqual([]);
    expect(npcsIn(world, newGame, "kitchen").map((npc) => npc.id)).toEqual([
      "mom",
      "oliver",
    ]);

    const awake = {
      ...newGame,
      ink: setInkVariables(newGame.ink, { awake: true }),
    };
    expect(npcsIn(world, awake).map((npc) => npc.id)).toEqual(["mom"]);
    expect(npcsIn(world, awake, "kitchen").map((npc) => npc.id)).toEqual([
      "mom",
      "milo-hoodie",
      "oliver",
    ]);
  });

  it("starts every knitted townsperson hidden until the core reports them", () => {
    const kitchen = world.areas.kitchen;
    if (kitchen === undefined) throw new Error("kitchen missing");
    const scene = new Group();
    const crowd = createCrowd(scene, kitchen, (x: number, y: number) => ({ x, z: y }));
    const shown = () => scene.children.filter((child) => child.visible)
      .map((child) => child.userData.npcId);
    expect(scene.children).toHaveLength(3);
    expect(shown()).toEqual([]);
    for (const npc of npcsIn(world, newGame, "kitchen")) {
      crowd.setNpc(npc.id, npc.px, npc.py, npc.facing);
    }
    expect(shown()).toEqual(["mom", "oliver"]);
    crowd.hideNpcs();
    expect(shown()).toEqual([]);
  });
});
