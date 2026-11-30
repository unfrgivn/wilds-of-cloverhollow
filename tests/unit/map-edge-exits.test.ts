import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createState } from "../../src/core";
import { loadContent } from "../../src/content/load";
import {
  areaConnectionErrors,
  hiddenPositions,
  navigationQualityErrors,
  propBlockerErrors,
  propDrawingErrors,
} from "../../src/content/area-checks";
import { computePathwayVisuals } from "../../src/render/exit-markers";

const EXPANSION_EDGE_AREAS = [
  "cavern-mirrors",
  "cavern-resonance",
  "cavern-heart",
  "ancient-hollow",
  "canopy-bridges",
  "hot-springs",
  "kelp-cove",
  "mill-yard",
  "tidal-market",
  "root-entry",
  "starlight-nexus",
] as const;

const BASE_EDGE_AREAS = [
  "bay",
  "boardwalk",
  "crossing",
  "lane",
  "field",
  "enchanted",
  "hills",
  "mist",
  "pass",
  "plaza",
  "sanctuary",
  "trail",
  "woods",
  "summit",
  "east-hall",
] as const;

const EXPANSION_PATHWAY_EXITS: readonly (readonly [string, string])[] = [
  ["bay", "tidal-market"],
  ["bay", "kelp-cove"],
  ["bay", "sue-cottage"],
  ["field", "mill-yard"],
  ["mist", "root-arch"],
  ["woods", "ancient-hollow"],
  ["pass", "hot-springs"],
  ["pass", "jordan-cabin"],
  ["island", "grotto-entry"],
  ["park", "greenhouse"],
  ["cavern", "deep-cavern"],
  ["ancient-hollow", "woods"],
  ["canopy-bridges", "root-exit"],
  ["canopy-bridges", "nexus-arch"],
  ["cavern-mirrors", "cavern"],
  ["cavern-mirrors", "cavern-resonance"],
  ["cavern-resonance", "cavern-mirrors"],
  ["cavern-resonance", "cavern-heart"],
  ["cavern-heart", "cavern-resonance"],
  ["cavern-heart", "cavern-warp"],
  ["hot-springs", "pass"],
  ["kelp-cove", "bay"],
  ["mill-yard", "field"],
  ["root-entry", "mist-exit"],
  ["root-entry", "canopy-arch"],
  ["starlight-nexus", "canopy-exit"],
  ["starlight-nexus", "enchanted-arch"],
  ["starlight-nexus", "mist-shortcut"],
  ["tidal-market", "bay"],
  ["grotto-entry", "island"],
  ["grotto-entry", "grotto-vault"],
  ["grotto-vault", "grotto-entry"],
  ["grotto-vault", "grotto-heart"],
  ["grotto-heart", "grotto-vault"],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadAtlasFrames(atlasPath: string, cache: Map<string, Set<string>>): Set<string> {
  const existing = cache.get(atlasPath);
  if (existing !== undefined) return existing;
  const parsed: unknown = JSON.parse(readFileSync(`public/${atlasPath}`, "utf8"));
  const frames = isRecord(parsed) && isRecord(parsed.frames) ? Object.keys(parsed.frames) : [];
  const set = new Set(frames);
  cache.set(atlasPath, set);
  return set;
}

describe("map edge props & expansion exit signposting", () => {
  const content = loadContent();
  const { world } = content;
  const radius = world.tunables.playerRadius;
  const freshFixture = content.fixtures["new-game"];
  if (freshFixture === undefined) throw new Error("Missing new-game fixture");

  it("seals fake map edges in all 11 expansion areas with clean prop geometry", () => {
    const atlasCache = new Map<string, Set<string>>();

    for (const areaId of EXPANSION_EDGE_AREAS) {
      const area = world.areas[areaId];
      expect(area, `missing area ${areaId}`).toBeDefined();
      if (area === undefined) continue;

      expect(area.props.length, `${areaId} has edge props`).toBeGreaterThan(0);
      expect(area.atlases.length, `${areaId} has atlases`).toBeGreaterThan(0);
      expect(propDrawingErrors(area), `${areaId} propDrawing`).toEqual([]);
      expect(propBlockerErrors(area), `${areaId} propBlocker`).toEqual([]);
      expect(hiddenPositions(area, radius), `${areaId} hidden`).toEqual([]);

      const frames = new Set<string>();
      for (const atlas of area.atlases) {
        for (const frame of loadAtlasFrames(atlas, atlasCache)) frames.add(frame);
      }
      for (const prop of area.props) {
        for (const [stateName, state] of Object.entries(prop.states)) {
          if (state.hidden) continue;
          expect(
            frames.has(state.frame),
            `${areaId}.${prop.id}.${stateName} frame ${state.frame}`,
          ).toBe(true);
          if (state.shadow !== null) {
            expect(
              frames.has(state.shadow),
              `${areaId}.${prop.id}.${stateName} shadow ${state.shadow}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("keeps all base areas with added edge props free of drawing, blocker, or hiding bugs", () => {
    const atlasCache = new Map<string, Set<string>>();

    for (const areaId of BASE_EDGE_AREAS) {
      const area = world.areas[areaId];
      expect(area, `missing area ${areaId}`).toBeDefined();
      if (area === undefined) continue;

      expect(
        area.props.some((prop) => prop.id.startsWith("edge-")),
        `${areaId} has edge-* props`,
      ).toBe(true);
      expect(propDrawingErrors(area), `${areaId} propDrawing`).toEqual([]);
      expect(propBlockerErrors(area), `${areaId} propBlocker`).toEqual([]);
      expect(hiddenPositions(area, radius), `${areaId} hidden`).toEqual([]);

      const frames = new Set<string>();
      for (const atlas of area.atlases) {
        for (const frame of loadAtlasFrames(atlas, atlasCache)) frames.add(frame);
      }
      for (const prop of area.props) {
        for (const [stateName, state] of Object.entries(prop.states)) {
          if (state.hidden) continue;
          expect(
            frames.has(state.frame),
            `${areaId}.${prop.id}.${stateName} frame ${state.frame}`,
          ).toBe(true);
          if (state.shadow !== null) {
            expect(
              frames.has(state.shadow),
              `${areaId}.${prop.id}.${stateName} shadow ${state.shadow}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("signposts all outdoor and expansion exits with stepping stones and valid signPos", () => {
    const state = createState(world, freshFixture, 1);

    for (const [areaId, triggerId] of EXPANSION_PATHWAY_EXITS) {
      const area = world.areas[areaId];
      expect(area, `missing area ${areaId}`).toBeDefined();
      if (area === undefined) continue;

      const visuals = computePathwayVisuals(area, world, state);
      const visual = visuals.find((item) => item.id === triggerId);
      expect(visual, `${areaId}:${triggerId} pathway visual`).toBeDefined();
      if (visual === undefined) continue;

      expect(visual.stones.length, `${areaId}:${triggerId} stones`).toBeGreaterThanOrEqual(3);
      expect(visual.signPos.x, `${areaId}:${triggerId} signX`).toBeGreaterThanOrEqual(56);
      expect(visual.signPos.x, `${areaId}:${triggerId} signX`).toBeLessThanOrEqual(
        area.width - 56,
      );
      expect(visual.signPos.y, `${areaId}:${triggerId} signY`).toBeGreaterThanOrEqual(50);
      expect(visual.signPos.y, `${areaId}:${triggerId} signY`).toBeLessThanOrEqual(
        area.height - 28,
      );
    }
  });

  it("passes areaConnectionErrors and navigationQualityErrors across all 55 areas", () => {
    expect(Object.keys(world.areas).length).toBe(55);
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);
  });
});
