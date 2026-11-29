import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, setInkVariables } from "../../src/core";
import { MAP_LANDMARK_SPECS, resolveMapLandmarks } from "../../src/core/map-landmarks";
import {
  MAP_KEY_PAN_STEP, MAP_MAX_ZOOM, MAP_WORLD_HEIGHT, MAP_WORLD_WIDTH, MAP_ZOOM_STEP,
  centerMapViewportOn, clampMapViewport, fitMapViewport, minMapZoom, panMapViewport,
  pinchZoomFactor, pointerDistance, zoomMapViewportAt,
} from "../../src/core/map-viewport";

function lineCount(path: string): number {
  return readFileSync(path, "utf8").trimEnd().split("\n").length;
}

describe("Pure Pan/Zoom Viewport Engine (src/core/map-viewport.ts)", () => {
  it("computes fit zoom and centers cleanly across desktop and mobile viewports", () => {
    expect(MAP_WORLD_WIDTH).toBe(2400);
    expect(MAP_WORLD_HEIGHT).toBe(1610);
    expect(MAP_MAX_ZOOM).toBe(2.6);
    expect(MAP_ZOOM_STEP).toBe(0.35);
    expect(MAP_KEY_PAN_STEP).toBe(140);

    const desktopMin = minMapZoom(1280, 720);
    expect(desktopMin).toBeCloseTo(720 / 1610, 6);

    const desktopFit = fitMapViewport(1280, 720);
    expect(desktopFit.zoom).toBeCloseTo(desktopMin, 6);
    expect(desktopFit.y).toBe(0);
    expect(desktopFit.x).toBeCloseTo((1280 - 2400 * desktopMin) / 2, 5);

    const phoneFit = fitMapViewport(874, 402);
    expect(phoneFit.zoom).toBeCloseTo(402 / 1610, 6);
    expect(phoneFit.y).toBe(0);
    expect(phoneFit.x).toBeCloseTo((874 - 2400 * phoneFit.zoom) / 2, 5);

    const tallFit = fitMapViewport(600, 900);
    expect(tallFit.zoom).toBeCloseTo(600 / 2400, 6);
    expect(tallFit.x).toBe(0);
    expect(tallFit.y).toBeCloseTo((900 - 1610 * tallFit.zoom) / 2, 5);

    expect(minMapZoom(0, -10)).toBeGreaterThan(0);
    expect(fitMapViewport(Number.NaN, 0).zoom).toBeGreaterThan(0);
  });

  it("clamps zoom and prevents scrolling into void past any map edge", () => {
    const tooSmall = clampMapViewport({ x: 999, y: -999, zoom: 0.05 }, 1280, 720);
    expect(tooSmall.zoom).toBeCloseTo(minMapZoom(1280, 720), 6);
    expect(tooSmall.y).toBe(0);

    const tooLarge = clampMapViewport({ x: 500, y: 500, zoom: 9 }, 1280, 720);
    expect(tooLarge.zoom).toBe(MAP_MAX_ZOOM);
    expect(tooLarge.x).toBe(0);
    expect(tooLarge.y).toBe(0);

    const farBottomRight = clampMapViewport({ x: -99999, y: -99999, zoom: 1.5 }, 1280, 720);
    expect(farBottomRight.x).toBe(1280 - 2400 * 1.5);
    expect(farBottomRight.y).toBe(720 - 1610 * 1.5);

    const pannedLeft = panMapViewport({ x: -500, y: -400, zoom: 1.5 }, 800, 600, 1280, 720);
    expect(pannedLeft.x).toBe(0);
    expect(pannedLeft.y).toBe(0);

    const pannedMid = panMapViewport({ x: -500, y: -400, zoom: 1.5 }, -120, 80, 1280, 720);
    expect(pannedMid.x).toBe(-620);
    expect(pannedMid.y).toBe(-320);
  });

  it("preserves the exact world point under the focal pixel when zooming in or out", () => {
    const start = clampMapViewport({ x: -700, y: -450, zoom: 1.2 }, 1280, 720);
    const fx = 840;
    const fy = 410;
    const worldBeforeX = (fx - start.x) / start.zoom;
    const worldBeforeY = (fy - start.y) / start.zoom;

    const zoomedIn = zoomMapViewportAt(start, 1.9, fx, fy, 1280, 720);
    expect(zoomedIn.zoom).toBeCloseTo(1.9, 6);
    const worldAfterInX = (fx - zoomedIn.x) / zoomedIn.zoom;
    const worldAfterInY = (fy - zoomedIn.y) / zoomedIn.zoom;
    expect(worldAfterInX).toBeCloseTo(worldBeforeX, 5);
    expect(worldAfterInY).toBeCloseTo(worldBeforeY, 5);

    const zoomedOut = zoomMapViewportAt(zoomedIn, 1.3, fx, fy, 1280, 720);
    const worldAfterOutX = (fx - zoomedOut.x) / zoomedOut.zoom;
    const worldAfterOutY = (fy - zoomedOut.y) / zoomedOut.zoom;
    expect(worldAfterOutX).toBeCloseTo(worldBeforeX, 5);
    expect(worldAfterOutY).toBeCloseTo(worldBeforeY, 5);
  });

  it("centers on world coordinates with default >=1.35 focus zoom or explicit targetZoom", () => {
    const fit = fitMapViewport(1280, 720);
    const centered = centerMapViewportOn(fit, 1200, 805, 1280, 720);
    expect(centered.zoom).toBeCloseTo(1.35, 6);
    expect(centered.x + 1200 * centered.zoom).toBeCloseTo(640, 5);
    expect(centered.y + 805 * centered.zoom).toBeCloseTo(360, 5);

    const deeper = centerMapViewportOn({ x: -1000, y: -600, zoom: 2.0 }, 1200, 805, 1280, 720);
    expect(deeper.zoom).toBe(2.0);

    const explicit = centerMapViewportOn(deeper, 1200, 805, 1280, 720, 1.1);
    expect(explicit.zoom).toBe(1.1);

    // Corner target still clamps cleanly with zero void off-screen.
    const corner = centerMapViewportOn(fit, 20, 20, 1280, 720, 1.5);
    expect(corner.x).toBe(0);
    expect(corner.y).toBe(0);
  });

  it("computes pure pinch zoom ratios and Euclidean distances safely", () => {
    expect(pointerDistance(0, 0, 3, 4)).toBe(5);
    expect(pointerDistance(10, 20, 10, 20)).toBe(0);
    expect(pinchZoomFactor(100, 200)).toBe(2);
    expect(pinchZoomFactor(200, 100)).toBe(0.5);
    expect(pinchZoomFactor(0, 100)).toBe(1);
    expect(pinchZoomFactor(100, -5)).toBe(1);
    expect(pinchZoomFactor(Number.NaN, 100)).toBe(1);
  });
});

describe("Pure Valley Landmarks & Dungeons Catalog (src/core/map-landmarks.ts)", () => {
  const world = loadContent().world;

  it("covers all 7 lands and expansion dungeons with valid map bounds & real areas", () => {
    expect(MAP_LANDMARK_SPECS.length).toBeGreaterThanOrEqual(22);
    const landIds = new Set(MAP_LANDMARK_SPECS.map((s) => s.landId));
    for (const land of world.lands) {
      expect(landIds.has(land.id), `Missing landmark for land ${land.id}`).toBe(true);
    }
    const ids = new Set<string>();
    for (const spec of MAP_LANDMARK_SPECS) {
      expect(ids.has(spec.id), `Duplicate landmark id ${spec.id}`).toBe(false);
      ids.add(spec.id);
      expect(world.areas[spec.areaId], `Unknown areaId ${spec.areaId}`).toBeDefined();
      expect(spec.x).toBeGreaterThan(0);
      expect(spec.x).toBeLessThan(MAP_WORLD_WIDTH);
      expect(spec.y).toBeGreaterThan(0);
      expect(spec.y).toBeLessThan(MAP_WORLD_HEIGHT);
    }
    for (const dungeonId of [
      "school-basement", "old-mill", "kelp-cove", "sea-glass-grotto",
      "cavern", "ancient-hollow", "root-labyrinth",
    ]) {
      const entry = MAP_LANDMARK_SPECS.find((s) => s.id === dungeonId);
      expect(entry?.kind).toBe("dungeon");
    }
  });

  it("applies discovery gating, puzzle counts, boss/gem flags, and current location", () => {
    const fresh = createState(world, { area: "plaza", spawn: "fountain", seed: 1 }, 1);
    const initial = resolveMapLandmarks(world, fresh);
    const byId = new Map(initial.map((lm) => [lm.id, lm]));

    expect(byId.get("plaza")?.revealed).toBe(true);
    expect(byId.get("plaza")?.isCurrent).toBe(true);
    expect(byId.get("school")?.revealed).toBe(true);
    expect(byId.get("school")?.hasActiveBoss).toBe(false);
    expect(byId.get("trail")?.revealed).toBe(true);
    expect(byId.get("trail")?.hasActiveBoss).toBe(true);
    expect(byId.get("park")?.revealed).toBe(true);
    expect(byId.get("park")?.hasUnfoundGem).toBe(true);
    expect(byId.get("arcade")?.revealed).toBe(false);
    expect(byId.get("old-mill")?.revealed).toBe(false);
    expect(byId.get("hills")?.revealed).toBe(false);
    expect(byId.get("root-labyrinth")?.revealed).toBe(false);

    const lateInk = setInkVariables(fresh.ink, {
      club_open: true, principal_out: true, pe_time: true, art_open: true,
      sue_joined: true, island_shells_solved: true, lodge_open: true,
      clubhouse_claimed: true, visited_hills: true, found_mist_way: true,
      seal_open: true, gem_park: true,
    });
    const millActive = resolveMapLandmarks(world, { ...fresh, area: "mill-loft", ink: lateInk });
    expect(millActive.find((lm) => lm.id === "school")?.hasActiveBoss).toBe(true);
    expect(millActive.find((lm) => lm.id === "old-mill")?.hasActiveBoss).toBe(true);

    const lateState = {
      ...fresh,
      area: "mill-loft",
      ink: lateInk,
      puzzles: { "mill-yard-bridge": true, "mill-gearhouse-unlock": true },
      critters: { ...fresh.critters, "mill-keeper": "calm" as const },
    };
    const late = resolveMapLandmarks(world, lateState);
    const lateById = new Map(late.map((lm) => [lm.id, lm]));

    for (const lm of late) {
      expect(lm.revealed, `Late landmark ${lm.id} should be revealed`).toBe(true);
    }
    expect(lateById.get("park")?.hasUnfoundGem).toBe(false);
    expect(lateById.get("old-mill")?.isCurrent).toBe(true);
    expect(lateById.get("old-mill")?.puzzlesSolved).toBe(2);
    expect(lateById.get("old-mill")?.puzzlesTotal).toBe(2);
    expect(lateById.get("old-mill")?.hasActiveBoss).toBe(false);
  });

  it("enforces strict spec §1.2 Milo secrecy on all map landmarks before milo_revealed", () => {
    const preReveal = createState(world, { area: "milo-house", spawn: "door", seed: 1 }, 1);
    const preRevealInk = setInkVariables(preReveal.ink, {
      club_open: true, pe_time: true, art_open: true, sue_joined: true,
      island_shells_solved: true, lodge_open: true, clubhouse_claimed: true,
      visited_hills: true, found_mist_way: true, seal_open: true, milo_revealed: false,
    });
    const landmarks = resolveMapLandmarks(world, { ...preReveal, ink: preRevealInk });
    for (const lm of landmarks) {
      expect(lm.id).not.toMatch(/milo/i);
      expect(lm.areaId).not.toMatch(/milo/i);
      expect(lm.name).not.toMatch(/milo/i);
      expect(lm.summary).not.toMatch(/milo/i);
      expect(lm.isCurrent).toBe(false);
    }
  });
});

describe("Fullscreen Map Architecture, Line Caps & CSS Hygiene", () => {
  it("keeps all new modules cleanly under line caps with zero any/as casts or SVG <text>", () => {
    expect(lineCount("src/core/map-viewport.ts")).toBeLessThanOrEqual(220);
    expect(lineCount("src/core/map-landmarks.ts")).toBeLessThanOrEqual(260);
    expect(lineCount("src/ui/map-fullscreen.ts")).toBeLessThanOrEqual(420);
    expect(lineCount("src/ui/map-fullscreen-hud.ts")).toBeLessThanOrEqual(450);
    expect(lineCount("src/ui/map-fullscreen-input.ts")).toBeLessThanOrEqual(450);
    expect(lineCount("src/ui/map-fullscreen-layers.ts")).toBeLessThanOrEqual(450);

    for (const file of [
      "src/core/map-viewport.ts",
      "src/core/map-landmarks.ts",
      "src/ui/map-fullscreen.ts",
      "src/ui/map-fullscreen-hud.ts",
      "src/ui/map-fullscreen-input.ts",
      "src/ui/map-fullscreen-layers.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
      expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
        /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
      );
      expect(src, `${file} must not put <text> inside inline SVGs`).not.toMatch(/<text\b/i);
    }

    const hudSrc = readFileSync("src/ui/map-fullscreen-hud.ts", "utf8");
    expect(hudSrc).toContain('aria-live", "polite"');
    expect(hudSrc).toContain('aria-atomic", "true"');

    const css = readFileSync("src/ui/map-fullscreen.css", "utf8");
    expect(css).toContain("-webkit-touch-callout: none;");
    expect(css).toContain("outline: 3px solid #6b9e56;");
    expect(css).toContain("@media (hover: hover) and (pointer: fine)");
    expect(css).toContain(':root[data-touch="on"]');
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(':root[data-reduced-motion="on"]');
  });
});
