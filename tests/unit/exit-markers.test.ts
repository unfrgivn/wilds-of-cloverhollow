import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { followCamera } from "../../src/render/camera";
import {
  computeExitMarkersScreen,
  computeExitMarkersWorld,
  computeExitOutwardDirection,
  formatExitLabel,
  isExitUnlocked,
} from "../../src/render/exit-markers";

describe("exit markers pure module", () => {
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

  it("covers all 68 triggers across 34 playable areas with valid labels and locks", () => {
    const state = createState(world, freshFixture, 1);
    let areaCount = 0;
    let triggerCount = 0;

    for (const area of Object.values(world.areas)) {
      if (area.id === "harness") continue;
      if (area.triggers.length > 0) areaCount += 1;

      const markers = computeExitMarkersWorld(area, world, state);
      expect(markers.length, area.id).toBe(area.triggers.length);

      for (let i = 0; i < area.triggers.length; i += 1) {
        const trigger = area.triggers[i];
        const marker = markers[i];
        if (trigger === undefined || marker === undefined) continue;
        triggerCount += 1;

        expect(marker.id).toBe(trigger.id);
        expect(marker.targetArea).toBe(trigger.target.area);
        expect(marker.label.trim().length, `${area.id}.${trigger.id}`).toBeGreaterThan(0);
        // Title-cased first letter (not lowercase raw area name like "Town plaza").
        expect(marker.label.charAt(0)).toBe(marker.label.charAt(0).toUpperCase());
        expect(marker.label).not.toBe("Town plaza");
        expect(marker.label).not.toBe("Fae's bedroom");
        expect(marker.label).not.toBe("School hallway");

        const len = Math.hypot(marker.dirX, marker.dirY);
        expect(len, `${area.id}.${trigger.id}`).toBeCloseTo(1, 5);
        expect(marker.distance).toBeGreaterThanOrEqual(0);
        expect(marker.proximity).toBeGreaterThanOrEqual(0);
        expect(marker.proximity).toBeLessThanOrEqual(1);

        const expectedUnlocked =
          trigger.requires === undefined
            ? true
            : world.storyVariable(state.ink, trigger.requires.variable) === true;
        expect(marker.unlocked, `${area.id}.${trigger.id}`).toBe(expectedUnlocked);
      }
    }

    expect(areaCount).toBe(34);
    expect(triggerCount).toBe(68);
  });

  it("reflects locked vs unlocked states for story-gated triggers", () => {
    const plaza = world.areas["plaza"];
    const bay = world.areas["bay"];
    if (plaza === undefined || bay === undefined) throw new Error("Missing plaza or bay");

    const bayRoad = plaza.triggers.find((t) => t.id === "bay-road");
    const bayTrail = bay.triggers.find((t) => t.id === "trail");
    if (bayRoad === undefined || bayTrail === undefined) throw new Error("Missing gated triggers");

    const lockedState = createState(world, freshFixture, 1);
    expect(isExitUnlocked(bayRoad, world, lockedState)).toBe(false);
    expect(isExitUnlocked(bayTrail, world, lockedState)).toBe(false);

    const unlockedBayRoad = createState(
      world,
      { ...freshFixture, variables: { ...(freshFixture.variables ?? {}), club_open: true } },
      1,
    );
    expect(isExitUnlocked(bayRoad, world, unlockedBayRoad)).toBe(true);

    const unlockedBayTrail = createState(
      world,
      { ...freshFixture, variables: { ...(freshFixture.variables ?? {}), bluebird_calmed: true } },
      1,
    );
    expect(isExitUnlocked(bayTrail, world, unlockedBayTrail)).toBe(true);
  });

  it("formats concise Title-Cased destination labels for curated and fallback areas", () => {
    expect(formatExitLabel("plaza", "Town plaza")).toBe("Town Plaza");
    expect(formatExitLabel("bedroom", "Fae's bedroom")).toBe("Fae's Bedroom");
    expect(formatExitLabel("school", "School hallway")).toBe("School Hallway");
    expect(formatExitLabel("milo-house", "Milo's Sketch Loft")).toBe("Milo's Loft");
    expect(formatExitLabel("rosie-cottage", "Rosie's Flower Cottage")).toBe("Rosie's Cottage");
    expect(formatExitLabel("parlor", "Sweet Scoop Ice Cream Parlor")).toBe("Ice Cream Parlor");
    expect(formatExitLabel("market", "Cloverhollow Grocery Market")).toBe("Grocery Market");
    expect(formatExitLabel("playground", "Cloverhollow Playground")).toBe("Playground");
    expect(formatExitLabel("arcade", "Cloverhollow Arcade")).toBe("Arcade");
    expect(formatExitLabel("jordan-cabin", "Jordan's Mountain Cabin")).toBe("Jordan's Cabin");
    expect(formatExitLabel("sue-cottage", "Sue's Beach Cottage")).toBe("Sue's Cottage");
    expect(formatExitLabel("classroom", "Ms. Maple's Classroom")).toBe("Classroom");
    expect(formatExitLabel("woods", "The Whispering Woods")).toBe("Whispering Woods");
    expect(formatExitLabel("enchanted", "The Enchanted Forest")).toBe("Enchanted Forest");
    expect(formatExitLabel("boardwalk", "Salt-Marsh Boardwalk")).toBe("Boardwalk");
    expect(formatExitLabel("crossing", "Willowbrook Crossing")).toBe("Willowbrook");
    expect(formatExitLabel("summit", "Alpine Summit Overlook")).toBe("Alpine Summit");
    expect(formatExitLabel("cafe", "Bon Appetit Café")).toBe("Bon Appetit Café");
    expect(formatExitLabel("custom-glade", "sunny clover glade")).toBe("Sunny Clover Glade");
  });

  it("produces expected directions and labels for all 4 Meadow Park exits", () => {
    const park = world.areas["park"];
    const parkFixture = content.fixtures["park"];
    if (park === undefined || parkFixture === undefined) throw new Error("Missing park content");
    const state = createState(world, parkFixture, 1);

    const markers = computeExitMarkersWorld(park, world, state);
    const byId = new Map(markers.map((m) => [m.id, m]));

    expect(markers.length).toBe(4);

    const plazaPath = byId.get("plaza-path");
    expect(plazaPath?.label).toBe("Town Plaza");
    expect(plazaPath?.unlocked).toBe(true);
    expect(plazaPath?.dirX).toBeLessThan(-0.5);
    expect(plazaPath?.dirY).toBeGreaterThan(0.5);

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

    // Direct outward direction check on a corner trigger.
    const cornerTrigger = park.triggers.find((t) => t.id === "plaza-path");
    if (cornerTrigger === undefined || plazaPath === undefined) throw new Error("Missing trigger");
    const cornerDir = computeExitOutwardDirection(park, cornerTrigger, plazaPath.centroid);
    expect(cornerDir.x).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(cornerDir.y).toBeCloseTo(Math.SQRT1_2, 5);
  });

  it("clamps edge exits inside viewport margins and prevents overlapping pills in plaza", () => {
    const park = world.areas["park"];
    const parkFixture = content.fixtures["park"];
    if (park === undefined || parkFixture === undefined) throw new Error("Missing park content");
    const parkState = createState(world, parkFixture, 1);
    const parkCam = followCamera(
      undefined,
      parkState.player,
      { width: 1280, height: 720 },
      park,
      { x: 80, y: 60 },
    );
    const parkScreen = computeExitMarkersScreen({
      markers: computeExitMarkersWorld(park, world, parkState),
      camera: parkCam,
      viewWidth: 1280,
      viewHeight: 720,
      viewportWidth: 1280,
      viewportHeight: 720,
      insets: { top: 8, right: 8, bottom: 8, left: 8 },
    });
    expect(parkScreen.map((m) => m.id).sort()).toEqual([
      "hills",
      "milo-house",
      "plaza-path",
      "rosie-cottage",
    ]);
    for (const marker of parkScreen) {
      expect(marker.x).toBeGreaterThanOrEqual(45);
      expect(marker.x).toBeLessThanOrEqual(1280 - 45);
      expect(marker.y).toBeGreaterThanOrEqual(20);
      expect(marker.y).toBeLessThanOrEqual(720 - 20);
    }

    // Plaza with tight phone viewport (874x402) where parlor-door & cafe-door sit close together.
    const plaza = world.areas["plaza"];
    const plazaFixture = content.fixtures["plaza"];
    if (plaza === undefined || plazaFixture === undefined) throw new Error("Missing plaza content");
    const plazaState = createState(world, plazaFixture, 1);
    const viewW = Math.max(960, Math.min(1600, (720 * 874) / 402));
    const plazaCam = followCamera(
      undefined,
      plazaState.player,
      { width: viewW, height: 720 },
      plaza,
      { x: 80, y: 60 },
    );
    const plazaScreen = computeExitMarkersScreen({
      markers: computeExitMarkersWorld(plaza, world, plazaState),
      camera: plazaCam,
      viewWidth: viewW,
      viewHeight: 720,
      viewportWidth: 874,
      viewportHeight: 402,
    });
    expect(plazaScreen.length).toBeGreaterThanOrEqual(4);

    // Every pair of visible plaza pills stays cleanly separated in compact phone layout.
    for (let i = 0; i < plazaScreen.length; i += 1) {
      const a = plazaScreen[i];
      if (a === undefined) continue;
      for (let j = i + 1; j < plazaScreen.length; j += 1) {
        const b = plazaScreen[j];
        if (b === undefined) continue;
        const wA = Math.max(60, Math.min(160, Math.round(32 + a.label.length * 6.0)));
        const wB = Math.max(60, Math.min(160, Math.round(32 + b.label.length * 6.0)));
        const h = 22;
        const overlapX = (wA + wB) / 2 - Math.abs(b.x - a.x);
        const overlapY = h - Math.abs(b.y - a.y);
        expect(
          overlapX <= 0.5 || overlapY <= 0.5,
          `Overlap between ${a.id} and ${b.id}`,
        ).toBe(true);
      }
    }
  });

  it("guards exit-markers.css under every overlay root flag and avoids unguarded :hover", () => {
    const css = readFileSync("src/ui/exit-markers.css", "utf8");
    const requiredFlags = [
      ':root[data-photo="on"] .exit-markers',
      ':root[data-battle="open"] .exit-markers',
      ':root[data-defeat="open"] .exit-markers',
      ':root[data-journal="open"] .exit-markers',
      ':root[data-title="open"] .exit-markers',
      ':root[data-credits="open"] .exit-markers',
      ':root[data-arcade="open"] .exit-markers',
      ':root[data-cutscene="open"] .exit-markers',
      ':root[data-shrine="open"] .exit-markers',
      ':root[data-decor="open"] .exit-markers',
      ':root[data-workbench="open"] .exit-markers',
      ':root[data-flute-wheel="open"] .exit-markers',
      ':root[data-travel-vignette="open"] .exit-markers',
      ':root[data-vista="open"] .exit-markers',
    ];
    for (const selector of requiredFlags) {
      expect(css).toContain(selector);
    }
    expect(css).toContain("-webkit-touch-callout: none");
    expect(css).toContain("user-select: none");
    expect(css).toContain("@media (max-height: 500px)");
    expect(css).not.toContain(":hover");
  });
});
