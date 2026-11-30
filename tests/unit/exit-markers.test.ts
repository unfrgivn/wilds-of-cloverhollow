import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createState, distance } from "../../src/core";
import { loadContent } from "../../src/content/load";
import {
  computeDoorApproachCues,
  computeExitOutwardDirection,
  computePathwayVisuals,
  EXIT_DOOR_CUE_RANGE,
  formatExitLabel,
  isExitUnlocked,
  isPathwayExit,
} from "../../src/render/exit-markers";

const EXPECTED_PATHWAYS: Readonly<Record<string, readonly string[]>> = {
  park: ["plaza-path", "hills", "milo-house", "rosie-cottage", "greenhouse"],
  plaza: ["park-path", "school-path", "bay-road", "playground-path"],
  hills: ["park", "woods", "sanctuary"],
  woods: ["pass", "hills", "ancient-hollow"],
  bay: ["plaza-road", "trail", "tidal-market", "kelp-cove", "sue-cottage"],
  boardwalk: ["crossing", "bay"],
  crossing: ["lane", "boardwalk"],
  lane: ["plaza", "crossing"],
  trail: ["bay", "pass"],
  pass: ["trail", "woods", "hot-springs", "jordan-cabin"],
  field: ["mist", "mill-yard"],
  mist: ["field", "forest", "root-arch"],
  enchanted: ["mist-door"],
  playground: ["plaza-path"],
  sanctuary: ["hills"],
  island: ["grotto-entry"],
  cavern: ["pass", "deep-cavern"],
  "ancient-hollow": ["woods"],
  "canopy-bridges": ["root-exit", "nexus-arch"],
  "cavern-mirrors": ["cavern", "cavern-resonance"],
  "cavern-resonance": ["cavern-mirrors", "cavern-heart"],
  "cavern-heart": ["cavern-resonance", "cavern-warp"],
  "hot-springs": ["pass"],
  "kelp-cove": ["bay"],
  "mill-yard": ["field"],
  "root-entry": ["mist-exit", "canopy-arch"],
  "starlight-nexus": ["canopy-exit", "enchanted-arch", "mist-shortcut"],
  "tidal-market": ["bay"],
  "grotto-entry": ["island", "grotto-vault"],
  "grotto-vault": ["grotto-entry", "grotto-heart"],
  "grotto-heart": ["grotto-vault"],
};

describe("diegetic outdoor pathway trails & signposts", () => {
  const content = loadContent();
  const { world } = content;
  const freshFixture = content.fixtures["new-game"];
  if (freshFixture === undefined) throw new Error("Missing new-game fixture");

  it("stays pure with zero Pixi, DOM, timers, or Math.random", () => {
    const src = readFileSync("src/render/exit-markers.ts", "utf8");
    expect(src).not.toMatch(/from\s+["']pixi\.js["']/);
    const forbidden = /\b(document|window|HTMLElement|setTimeout|setInterval|Math\.random)\b/;
    expect(src).not.toMatch(forbidden);
  });

  it("classifies outdoor pathways and excludes all buildings, ladders, and indoors", () => {
    const state = createState(world, freshFixture, 1);
    let pathwayAreas = 0;
    let pathwayCount = 0;
    let doorCount = 0;

    for (const area of Object.values(world.areas)) {
      if (area.id === "harness") continue;
      const expectedIds = new Set(EXPECTED_PATHWAYS[area.id] ?? []);
      const visuals = computePathwayVisuals(area, world, state);
      if (visuals.length > 0) pathwayAreas += 1;

      const actualIds = visuals.map((v) => v.id).sort();
      expect(actualIds, area.id).toEqual([...expectedIds].sort());

      for (const trigger of area.triggers) {
        const isPathway = isPathwayExit(area.id, trigger.id);
        expect(isPathway, `${area.id}.${trigger.id}`).toBe(expectedIds.has(trigger.id));
        if (isPathway) pathwayCount += 1;
        else doorCount += 1;
      }

      for (const visual of visuals) {
        expect(visual.label.trim().length, `${area.id}.${visual.id}`).toBeGreaterThan(0);
        expect(["meadow", "coast", "mountain"]).toContain(visual.biome);
        expect(Math.hypot(visual.dirX, visual.dirY), `${area.id}.${visual.id}`).toBeCloseTo(1, 5);
        expect(visual.stones.length, `${area.id}.${visual.id}`).toBeGreaterThanOrEqual(3);
        expect(visual.stones.length, `${area.id}.${visual.id}`).toBeLessThanOrEqual(4);
        for (const stone of visual.stones) {
          expect(stone.x).toBeGreaterThanOrEqual(10);
          expect(stone.x).toBeLessThanOrEqual(area.width - 10);
          expect(stone.y).toBeGreaterThanOrEqual(10);
          expect(stone.y).toBeLessThanOrEqual(area.height - 10);
          expect(stone.rx).toBeGreaterThan(0);
          expect(stone.ry).toBeGreaterThan(0);
        }
        expect(visual.signPos.x, `${area.id}.${visual.id} signX`).toBeGreaterThanOrEqual(56);
        expect(visual.signPos.x, `${area.id}.${visual.id} signX`).toBeLessThanOrEqual(
          area.width - 56,
        );
        expect(visual.signPos.y, `${area.id}.${visual.id} signY`).toBeGreaterThanOrEqual(50);
        expect(visual.signPos.y, `${area.id}.${visual.id} signY`).toBeLessThanOrEqual(
          area.height - 28,
        );
      }
    }

    expect(pathwayAreas).toBe(31);
    expect(pathwayCount).toBe(66);
    expect(doorCount).toBe(41);
    expect(pathwayCount + doorCount).toBe(107);

    // Explicit exclusion spot-checks for buildings, ladders, and indoors.
    expect(isPathwayExit("woods", "clubhouse")).toBe(false);
    expect(isPathwayExit("pass", "lodge")).toBe(false);
    expect(isPathwayExit("pass", "cavern")).toBe(false);
    expect(isPathwayExit("field", "gym")).toBe(false);
    expect(isPathwayExit("mill-yard", "mill-gearhouse")).toBe(false);
    expect(isPathwayExit("bedroom", "hall-door")).toBe(false);
    expect(isPathwayExit("milo-house", "door")).toBe(false);
  });

  it("produces 5 clear Meadow Park pathways with stones and non-colliding signposts", () => {
    const park = world.areas["park"];
    const parkFixture = content.fixtures["park"];
    if (park === undefined || parkFixture === undefined) throw new Error("Missing park content");
    const state = createState(world, parkFixture, 1);

    const visuals = computePathwayVisuals(park, world, state);
    const byId = new Map(visuals.map((v) => [v.id, v]));

    expect([...byId.keys()].sort()).toEqual([
      "greenhouse",
      "hills",
      "milo-house",
      "plaza-path",
      "rosie-cottage",
    ]);

    const plazaPath = byId.get("plaza-path");
    expect(plazaPath?.label).toBe("Town Plaza");
    expect(plazaPath?.unlocked).toBe(true);
    expect(plazaPath?.dirX).toBeLessThan(-0.5);
    expect(plazaPath?.dirY).toBeGreaterThan(0.5);
    // Stays well clear of Meadow Park's painted signpost at (236, 812).
    if (plazaPath === undefined) throw new Error("Missing plaza-path");
    expect(distance(plazaPath.signPos, { x: 236, y: 812 })).toBeGreaterThan(95);

    const miloHouse = byId.get("milo-house");
    expect(miloHouse?.label).toBe("Milo's Loft");
    expect(miloHouse?.unlocked).toBe(true);
    expect(miloHouse?.dirX).toBeLessThan(-0.8);

    const rosieCottage = byId.get("rosie-cottage");
    expect(rosieCottage?.label).toBe("Rosie's Cottage");
    expect(rosieCottage?.unlocked).toBe(true);
    expect(rosieCottage?.dirY).toBeLessThan(-0.8);

    const hills = byId.get("hills");
    expect(hills?.label).toBe("Clover Hills");
    expect(hills?.unlocked).toBe(true);
    expect(hills?.dirY).toBeLessThan(-0.8);

    const cornerTrigger = park.triggers.find((t) => t.id === "plaza-path");
    if (cornerTrigger === undefined) throw new Error("Missing plaza-path trigger");
    const cornerDir = computeExitOutwardDirection(park, cornerTrigger, plazaPath.centroid);
    expect(cornerDir.x).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(cornerDir.y).toBeCloseTo(Math.SQRT1_2, 5);
  });

  it("includes only the 4 Town Plaza pathways and excludes all 5 building doors", () => {
    const plaza = world.areas["plaza"];
    const plazaFixture = content.fixtures["plaza"];
    if (plaza === undefined || plazaFixture === undefined) throw new Error("Missing plaza content");
    const state = createState(world, plazaFixture, 1);

    const visuals = computePathwayVisuals(plaza, world, state);
    const ids = visuals.map((v) => v.id).sort();
    expect(ids).toEqual(["bay-road", "park-path", "playground-path", "school-path"]);

    const excludedDoors = [
      "house-front-door",
      "arcade-door",
      "cafe-door",
      "market-door",
      "parlor-door",
    ];
    for (const doorId of excludedDoors) {
      expect(isPathwayExit("plaza", doorId)).toBe(false);
      expect(ids).not.toContain(doorId);
    }

    const byId = new Map(visuals.map((v) => [v.id, v]));
    expect(byId.get("park-path")?.label).toBe("Meadow Park");
    expect(byId.get("school-path")?.label).toBe("School");
    expect(byId.get("bay-road")?.label).toBe("Sunberry Lane");
    expect(byId.get("playground-path")?.label).toBe("Playground");
  });

  it("reflects locked vs unlocked state cleanly on gated pathways", () => {
    const plaza = world.areas["plaza"];
    const bay = world.areas["bay"];
    if (plaza === undefined || bay === undefined) throw new Error("Missing plaza or bay");

    const lockedState = createState(world, freshFixture, 1);
    const plazaLocked = computePathwayVisuals(plaza, world, lockedState);
    const bayRoadLocked = plazaLocked.find((v) => v.id === "bay-road");
    expect(bayRoadLocked?.unlocked).toBe(false);

    const clubOnlyState = createState(
      world,
      { ...freshFixture, variables: { ...(freshFixture.variables ?? {}), club_open: true } },
      1,
    );
    expect(
      computePathwayVisuals(plaza, world, clubOnlyState).find((v) => v.id === "bay-road")
        ?.unlocked,
    ).toBe(false);

    const unlockedBayRoadState = createState(
      world,
      { ...freshFixture, variables: { ...(freshFixture.variables ?? {}), bay_road_open: true } },
      1,
    );
    const plazaUnlocked = computePathwayVisuals(plaza, world, unlockedBayRoadState);
    const bayRoadUnlocked = plazaUnlocked.find((v) => v.id === "bay-road");
    expect(bayRoadUnlocked?.unlocked).toBe(true);

    const bayTrailTrigger = bay.triggers.find((t) => t.id === "trail");
    if (bayTrailTrigger === undefined) throw new Error("Missing bay.trail");
    expect(isExitUnlocked(bayTrailTrigger, world, lockedState)).toBe(false);
    const bluebirdOnlyState = createState(
      world,
      {
        ...freshFixture,
        variables: { ...(freshFixture.variables ?? {}), bluebird_calmed: true },
      },
      1,
    );
    expect(isExitUnlocked(bayTrailTrigger, world, bluebirdOnlyState)).toBe(false);
    const unlockedTrailState = createState(
      world,
      {
        ...freshFixture,
        variables: { ...(freshFixture.variables ?? {}), bay_trail_open: true },
      },
      1,
    );
    expect(isExitUnlocked(bayTrailTrigger, world, unlockedTrailState)).toBe(true);
  });

  it("emits subtle proximity-only cues for non-pathway doors and formats concise labels", () => {
    const plaza = world.areas["plaza"];
    if (plaza === undefined) throw new Error("Missing plaza");

    // Standing right in front of cafe-door (1068, 395) yields a door cue, never a pathway cue.
    const nearCafe = computeDoorApproachCues(plaza, { player: { x: 1068, y: 452 } });
    expect(nearCafe.some((c) => c.id === "cafe-door")).toBe(true);
    expect(nearCafe.every((c) => !isPathwayExit("plaza", c.id))).toBe(true);
    expect(nearCafe.every((c) => c.distance < EXIT_DOOR_CUE_RANGE)).toBe(true);

    // Standing near bay-road (1613, 555) does NOT emit a door cue for bay-road itself.
    const nearBayRoad = computeDoorApproachCues(plaza, { player: { x: 1550, y: 550 } });
    expect(nearBayRoad.some((c) => c.id === "bay-road")).toBe(false);

    expect(formatExitLabel("school", "School hallway")).toBe("School");
    expect(formatExitLabel("sanctuary", "Wildlife Sanctuary")).toBe("Sanctuary");
    expect(formatExitLabel("custom-glade", "sunny clover glade")).toBe("Sunny Clover Glade");
  });
});
