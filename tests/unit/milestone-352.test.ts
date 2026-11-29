import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  jukeboxTracks,
  setInkVariables,
  soundtrackFor,
  surfaceAt,
  type State,
} from "../../src/core";
import { weatherBiomeForArea, type WeatherBiome } from "../../src/core/weather";
import { formatExitLabel, pathwayBiomeForArea } from "../../src/render/exit-markers";
import { classifyFootstepEffect, isNearWaterShore } from "../../src/render/ground-reactivity-math";
import { INDOOR_AREAS } from "../../src/render/overworld-scenery";
import { storyTimeOfDay } from "../../src/render/time-of-day";
import { formatDocumentTitle } from "../../src/shell/document-title";
import { areaBannerInfo } from "../../src/ui/area-banner";

const { world, fixtures } = loadContent();
const rawFixture = fixtures["plaza"];
if (rawFixture === undefined) throw new Error("Missing plaza fixture");
const plazaFixture = rawFixture;

const VALID_WEATHER_BIOMES: ReadonlySet<WeatherBiome> = new Set([
  "indoor",
  "town",
  "woods",
  "coast",
  "alpine",
  "enchanted",
]);
const JUKEBOX_SET: ReadonlySet<string> = new Set(jukeboxTracks);

const EXPANSION_INDOOR_CHAMBERS = [
  "school-basement",
  "greenhouse",
  "mill-gearhouse",
  "mill-loft",
  "cavern-mirrors",
  "cavern-resonance",
  "cavern-heart",
] as const;

const EXPANSION_GOLDEN_OUTDOORS = ["mill-yard", "hot-springs", "ancient-hollow"] as const;
const EXPANSION_TWILIGHT_AREAS = ["root-entry", "canopy-bridges", "starlight-nexus"] as const;

const EXPANSION_EXIT_LABELS: Readonly<Record<string, string>> = {
  "ancient-hollow": "Ancient Hollow",
  "canopy-bridges": "Enchanted Canopy",
  "cavern-heart": "Crystal Heart",
  "cavern-mirrors": "Mirror Hall",
  "cavern-resonance": "Resonance Chamber",
  "hot-springs": "Alpine Hot Springs",
  "root-entry": "Root Labyrinth",
  "starlight-nexus": "Starlight Nexus",
};

const EXPANSION_MOUNTAIN_AREAS = [
  "ancient-hollow",
  "canopy-bridges",
  "hot-springs",
  "root-entry",
  "starlight-nexus",
] as const;

function stateInArea(areaId: string, vars: Record<string, boolean> = {}): State {
  const base = createState(world, plazaFixture, 1);
  return {
    ...base,
    area: areaId,
    lantern: false,
    battle: null,
    arcade: null,
    finale: null,
    ink: Object.keys(vars).length > 0 ? setInkVariables(base.ink, vars) : base.ink,
  };
}

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 352: Full 49-Area Expansion Cohesion Across PRs #75/#76/#77 (E19CC)", () => {
  it("enforces dynamic cohesion across every playable area in world.areas (49+ areas)", () => {
    const playableAreas = Object.values(world.areas).filter((area) => area.id !== "harness");
    expect(playableAreas.length).toBeGreaterThanOrEqual(49);

    const validLandIds = new Set(world.lands.map((land) => land.id));

    for (const area of playableAreas) {
      expect(area.land, `${area.id} must have a land`).toBeDefined();
      expect(validLandIds.has(area.land ?? ""), `${area.id} land "${area.land}"`).toBe(true);

      const state = stateInArea(area.id);
      const soundtrack = soundtrackFor(world, state, { titleOpen: false });
      expect(soundtrack.track, `${area.id} music track`).not.toBe("silent");
      expect(JUKEBOX_SET.has(soundtrack.track), `${area.id} track in jukebox`).toBe(true);
      expect(soundtrack.title.trim().length, `${area.id} track title`).toBeGreaterThan(0);

      const biome = weatherBiomeForArea(area.id);
      expect(VALID_WEATHER_BIOMES.has(biome), `${area.id} weather biome`).toBe(true);

      const banner = areaBannerInfo(world, area.id);
      expect(banner, `${area.id} areaBannerInfo`).not.toBeNull();
      expect(banner?.title.trim().length ?? 0, `${area.id} banner title`).toBeGreaterThan(0);

      const docTitle = formatDocumentTitle(world, state, {
        titleOpen: false,
        creditsOpen: false,
      });
      expect(docTitle, `${area.id} document title`).toContain(area.name);
      expect(docTitle, `${area.id} document title suffix`).toContain("Wilds of Cloverhollow");

      const exitLabel = formatExitLabel(area.id, area.name);
      expect(exitLabel.trim().length, `${area.id} exit label`).toBeGreaterThan(0);
      expect(exitLabel, `${area.id} exit label has no raw slug`).not.toMatch(/^[a-z]+-[a-z-]+$/);
    }

    for (const [areaId, expectedLabel] of Object.entries(EXPANSION_EXIT_LABELS)) {
      const area = world.areas[areaId];
      expect(area, `${areaId} exists`).toBeDefined();
      expect(formatExitLabel(areaId, area?.name ?? "")).toBe(expectedLabel);
    }

    for (const areaId of EXPANSION_MOUNTAIN_AREAS) {
      expect(pathwayBiomeForArea(areaId), `${areaId} pathway biome`).toBe("mountain");
    }
  });

  it("classifies all 7 expansion indoor chambers in INDOOR_AREAS, indoor weather & neutral day",
    () => {
      for (const areaId of EXPANSION_INDOOR_CHAMBERS) {
        expect(INDOOR_AREAS.has(areaId), `${areaId} in INDOOR_AREAS`).toBe(true);
        expect(weatherBiomeForArea(areaId), `${areaId} weatherBiome`).toBe("indoor");

        const lateGrade = storyTimeOfDay(world, stateInArea(areaId, { has_lantern: true }));
        expect(lateGrade.phase, `${areaId} late-story phase`).toBe("day");
        expect(lateGrade.alpha, `${areaId} alpha`).toBe(0);
        expect(lateGrade.sunAlpha, `${areaId} sunAlpha`).toBe(0);
      }

      // Existing cavern baseline stays untouched (0 resting pixel diff).
      expect(INDOOR_AREAS.has("cavern")).toBe(false);
    },
  );

  it("grades sunlit expansion outdoors as golden-hour late-story & Act 4 as enchanted-twilight",
    () => {
      for (const areaId of EXPANSION_GOLDEN_OUTDOORS) {
        expect(INDOOR_AREAS.has(areaId), `${areaId} stays outdoor`).toBe(false);

        const early = storyTimeOfDay(world, stateInArea(areaId, { has_lantern: false }));
        expect(early.phase, `${areaId} pre-lantern`).toBe("day");

        const late = storyTimeOfDay(world, stateInArea(areaId, { has_lantern: true }));
        expect(late.phase, `${areaId} late-story`).toBe("golden-hour");
        expect(late.alpha).toBeGreaterThan(0);
        expect(late.sunAlpha).toBeGreaterThan(0);
      }

      for (const areaId of EXPANSION_TWILIGHT_AREAS) {
        expect(INDOOR_AREAS.has(areaId), `${areaId} stays outdoor`).toBe(false);
        const grade = storyTimeOfDay(world, stateInArea(areaId, { has_lantern: true }));
        expect(grade.phase, `${areaId} enchanted-twilight`).toBe("enchanted-twilight");
        expect(grade.alpha).toBeCloseTo(0.08, 5);
      }
    },
  );

  it("triggers water-ripple footsteps along hot-springs pools & cavern-heart spring basin", () => {
    const springsMap = world.surfaces["hot-springs"];
    if (springsMap === undefined) throw new Error("Missing hot-springs surface map");

    const wetSpringsPoints = [
      { x: 460, y: 455 },
      { x: 640, y: 410 },
      { x: 840, y: 455 },
      { x: 1070, y: 550 },
    ] as const;

    for (const point of wetSpringsPoints) {
      const surface = surfaceAt(springsMap, point);
      expect(isNearWaterShore("hot-springs", point, surface), `wet (${point.x},${point.y})`)
        .toBe(true);
      expect(classifyFootstepEffect(surface, "hot-springs", point)).toBe("water-ripple");
    }

    const drySpringsPoints = [
      { x: 365, y: 785 },
      { x: 560, y: 660 },
      { x: 760, y: 745 },
      { x: 1185, y: 680 },
      { x: 845, y: 920 },
    ] as const;

    for (const point of drySpringsPoints) {
      const surface = surfaceAt(springsMap, point);
      expect(isNearWaterShore("hot-springs", point, surface), `dry (${point.x},${point.y})`)
        .toBe(false);
      expect(classifyFootstepEffect(surface, "hot-springs", point)).not.toBe("water-ripple");
    }

    const heartMap = world.surfaces["cavern-heart"];
    if (heartMap === undefined) throw new Error("Missing cavern-heart surface map");

    const wetHeartPoints = [
      { x: 440, y: 495 },
      { x: 560, y: 430 },
      { x: 600, y: 390 },
    ] as const;

    for (const point of wetHeartPoints) {
      const surface = surfaceAt(heartMap, point);
      expect(isNearWaterShore("cavern-heart", point, surface), `heart wet (${point.x},${point.y})`)
        .toBe(true);
      expect(classifyFootstepEffect(surface, "cavern-heart", point)).toBe("water-ripple");
    }

    const dryHeartPoints = [
      { x: 770, y: 800 },
      { x: 750, y: 560 },
      { x: 430, y: 630 },
      { x: 1065, y: 445 },
    ] as const;

    for (const point of dryHeartPoints) {
      const surface = surfaceAt(heartMap, point);
      expect(isNearWaterShore("cavern-heart", point, surface), `heart dry (${point.x},${point.y})`)
        .toBe(false);
      expect(classifyFootstepEffect(surface, "cavern-heart", point)).toBe("dust");
    }

    // Kelp Cove: wet teal lagoon shoreline sand emits water ripples while bridges & spawn stay dry.
    const kelpMap = world.surfaces["kelp-cove"];
    if (kelpMap === undefined) throw new Error("Missing kelp-cove surface map");
    for (const point of [{ x: 420, y: 745 }, { x: 1100, y: 580 }] as const) {
      const surface = surfaceAt(kelpMap, point);
      expect(isNearWaterShore("kelp-cove", point, surface), `kelp wet (${point.x},${point.y})`)
        .toBe(true);
      expect(classifyFootstepEffect(surface, "kelp-cove", point)).toBe("water-ripple");
    }
    expect(classifyFootstepEffect("wood", "kelp-cove", { x: 640, y: 540 })).toBe("dust");
    expect(classifyFootstepEffect("sand", "kelp-cove", { x: 560, y: 960 })).toBe("sand-fleck");
    expect(classifyFootstepEffect("sand", "grotto-heart", { x: 868, y: 680 })).toBe("sand-fleck");
  });

  it("keeps all modified Milestone 352 render modules strictly within line-count budgets", () => {
    expect(lineCount("src/render/overworld-scenery.ts")).toBeLessThan(200);
    expect(lineCount("src/render/time-of-day.ts")).toBeLessThanOrEqual(520);
    expect(lineCount("src/render/exit-markers.ts")).toBeLessThanOrEqual(520);
    expect(lineCount("src/render/ground-reactivity-math.ts")).toBeLessThanOrEqual(520);
  });
});
