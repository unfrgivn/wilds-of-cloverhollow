import { describe, expect, it } from "vitest";
// @ts-expect-error the story bridge is plain JavaScript with no declarations
import { npcsIn as npcsInRaw } from "../../../story-core.js";
import { loadContent } from "../../../src/content/load";
import { createState, setInkVariables, type State, type World } from "../../../src/core";

type StoryNpc = { id: string; px: number; py: number; facing: string; moving: boolean };
type HousePlace = {
  setNpc(id: string, px: number, py: number, facing?: string): void;
  hideNpcs?: () => void;
};
type SceneGroup = {
  isGroup?: boolean;
  visible: boolean;
  userData: { npcId?: string };
};

const npcsIn: (world: World, state: State, areaId?: string) => StoryNpc[] = npcsInRaw;

function fakeScene(): { children: SceneGroup[]; add(...objects: SceneGroup[]): void } {
  const children: SceneGroup[] = [];
  return { children, add(...objects) { children.push(...objects); } };
}

describe("story bridge NPC visibility", () => {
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

  it("starts every house NPC mesh hidden until the core reports it visible", async () => {
    const canvasContext = new Proxy<Record<string, unknown>>(
      {},
      {
        get(target, key) {
          if (key === "createRadialGradient" || key === "createLinearGradient") {
            return () => ({ addColorStop() {} });
          }
          const value: unknown = Reflect.get(target, key);
          return value === undefined ? () => {} : value;
        },
        set(target, key, value: unknown) {
          return Reflect.set(target, key, value);
        },
      },
    );
    const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      writable: true,
      value: {
        createElement() {
          return { width: 0, height: 0, getContext: () => canvasContext };
        },
      },
    });
    try {
      // @ts-expect-error the house builders are plain JavaScript with no declarations
      const { bedroomWorld, kitchenWorld } = await import("../../../house-world.js");
      const bedroomArea = world.areas.bedroom;
      const kitchenArea = world.areas.kitchen;
      if (bedroomArea === undefined || kitchenArea === undefined) {
        throw new Error("house areas missing");
      }

      const bedroomScene = fakeScene();
      const bedroom: HousePlace = bedroomWorld(bedroomScene, undefined, bedroomArea);
      const bedroomNpcs = bedroomScene.children.filter(
        (child) => child.isGroup && child.userData.npcId !== undefined,
      );
      expect(bedroomNpcs.map((group) => group.userData.npcId)).toEqual(["mom"]);
      expect(bedroomNpcs.every((group) => !group.visible)).toBe(true);
      bedroom.hideNpcs?.();
      for (const npc of npcsIn(world, newGame, "bedroom")) {
        bedroom.setNpc(npc.id, npc.px, npc.py, npc.facing);
      }
      expect(bedroomNpcs.every((group) => !group.visible)).toBe(true);

      const kitchenScene = fakeScene();
      const kitchen: HousePlace = kitchenWorld(kitchenScene, undefined, kitchenArea);
      const kitchenNpcs = kitchenScene.children.filter(
        (child) => child.isGroup && child.userData.npcId !== undefined,
      );
      expect(kitchenNpcs).toHaveLength(3);
      expect(kitchenNpcs.every((group) => !group.visible)).toBe(true);
      kitchen.hideNpcs?.();
      for (const npc of npcsIn(world, newGame, "kitchen")) {
        kitchen.setNpc(npc.id, npc.px, npc.py, npc.facing);
      }
      expect(
        kitchenNpcs.filter((group) => group.visible).map((group) => group.userData.npcId),
      ).toEqual(["mom", "oliver"]);
    } finally {
      if (previous === undefined) Reflect.deleteProperty(globalThis, "document");
      else Object.defineProperty(globalThis, "document", previous);
    }
  });
});
