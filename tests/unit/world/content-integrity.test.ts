import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  areaConnectionErrors,
  hiddenPositions,
  navigationQualityErrors,
  propBlockerErrors,
  propDrawingErrors,
} from "../../../src/content/area-checks";
import {
  isPlaygroundKind,
  parseAreaPlayground,
  parseAreaTriggers,
} from "../../../src/content/area-parsers-triggers";
import { loadContent, parseArea, parseGroundManifest } from "../../../src/content/load";
import {
  collectStoryKnots,
  portalGraphErrors,
  portalGraphSummary,
} from "../../../src/content/portal-checks";
import * as progressionParsersMod from "../../../src/content/progression-parsers";
import * as progressionTreatsMod from "../../../src/content/progression-treats";
import * as worldParsersMod from "../../../src/content/world-parsers";
import * as worldTunablesParsersMod from "../../../src/content/world-tunables-parsers";
import { parsePropCatalogue } from "../../../src/content/props";
import { endingContentErrors, miloArcIntegrityErrors } from "../../../src/content/story-checks";
import {
  blankInput,
  createInkState,
  createState,
  createStoryReader,
  distance,
  distanceToPolygon,
  frontEdge,
  inkFacts,
  npcVisible,
  pointInPolygon,
  runInk,
  setInkVariables,
  soundtrackFor,
  step,
  surfaceAt,
  type Area,
  type Polygon,
  type State,
  type World,
} from "../../../src/core";
import {
  evaluateMeritRibbons,
  evaluateMeritRibbonsFromJournal,
  MERIT_RIBBON_IDS,
  type MeritRibbonId,
} from "../../../src/core/ribbons";
import { REST_SPOTS } from "../../../src/render/companions";
import {
  computeDoorApproachCues,
  computeExitOutwardDirection,
  computePathwayVisuals,
  EXIT_DOOR_CUE_RANGE,
  formatExitLabel,
  isDoorCueTrigger,
  isExitUnlocked,
  isPathwayTrigger,
} from "../../../src/render/exit-markers";
import { pathwaySignature } from "../../../src/render/nav-signposts";
import { vignetteEnvelope } from "../../../src/render/fade";
import { SANCTUARY_HOP_STYLES } from "../../../src/render/micro-delights";
import {
  advanceRestorationPulse,
  evaluateAreaRestoration,
  evaluateRestorationFrame,
  isRestorationZoneId,
  RESTORATION_PETAL_COUNT,
  RESTORATION_PULSE_TICKS,
  RESTORATION_ZONE_IDS,
  RESTORATION_ZONES,
  restorationMaxRadius,
  type RestorationPulseState,
} from "../../../src/render/restoration-math";
import {
  classifyTravelVignette,
  shouldShowTravelVignette,
  TRAVEL_VIGNETTE_FADE_IN_MS,
  TRAVEL_VIGNETTE_FADE_OUT_MS,
  TRAVEL_VIGNETTE_HOLD_MS,
  TRAVEL_VIGNETTE_IDS,
  travelCardAssetUrl,
  travelMarkerMotion,
  type TravelMode,
  type TravelVignetteId,
  type TravelVignetteSpec,
} from "../../../src/render/travel-vignette";
import { createAreaLoader } from "../../../src/shell/area-loader";
import { buildJournalView } from "../../../src/shell/view-models";
import { speakerPortraitSource } from "../../../src/ui/portraits";
import { isTravelSkipKey, type TravelOverlayView } from "../../../src/ui/travel-overlay";
import {
  MAX_AREA_OWN_RGBA_MB,
  MAX_ATLAS_DIMENSION,
  MAX_INDEX_CHUNK_BYTES,
  MAX_PEAK_RESIDENT_RGBA_MB,
  MAX_SINGLE_ASSET_BYTES,
  MAX_TOTAL_ASSETS_BYTES,
  auditAccessibilityContracts,
  auditBattleEnvelopes,
  auditCrossTrackCohesion,
  auditProductionDist,
  auditRuntimeAssets,
  auditStoryAndWorld,
  readImageDimensions,
} from "../../../tools/audit-elevation";
import { MAX_APP_CHUNK_BYTES } from "../../../tools/check-dist";
import { compileStorySource } from "../../../tools/ink/compile";
import { chunkGroups } from "../../../vite.config";

const { world, fixtures } = loadContent();
const none = blankInput();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "cloverhollow-audit-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function makePngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function runKnot(
  state: State,
  knot: string,
  choices: readonly number[] = [],
): { ink: string; lines: string[]; speakers: (string | null)[]; sounds: string[] } {
  const facts = inkFacts(world, state);
  const queue = [...choices];
  let result = runInk(world.story, state.ink, { type: "start", knot }, facts);
  const lines: string[] = [];
  const speakers: (string | null)[] = [];
  const sounds: string[] = [];
  const collect = (): void => {
    if (result.line !== null) {
      lines.push(result.line.text);
      speakers.push(result.line.speaker);
      if (result.line.sound !== undefined) sounds.push(result.line.sound);
    }
  };
  collect();
  for (let i = 0; i < 80 && !result.ended; i += 1) {
    if (result.choices.length > 0) {
      const pick = queue.shift() ?? result.choices.length - 1;
      result = runInk(world.story, result.ink, { type: "choose", index: pick }, facts);
    } else {
      result = runInk(world.story, result.ink, { type: "next" }, facts);
    }
    collect();
  }
  return { ink: result.ink, lines, speakers, sounds };
}

describe("world geometry, props, fixtures, and story audits", () => {
  it("passes connection, nav, prop, hiding, rest, audio, and fixture checks for all areas", () => {
    const playable = Object.values(world.areas).filter((area) => area.id !== "harness");
    expect(playable.length).toBeGreaterThanOrEqual(54);
    expect(
      areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ).toEqual([]);
    expect(navigationQualityErrors(world.areas, world.tunables)).toEqual([]);
    expect(endingContentErrors(world.story, world.areas)).toEqual([]);
    expect(miloArcIntegrityErrors(world.story, createInkState(world.story, 1))).toEqual([]);

    const newGame = fixtures["new-game"];
    if (newGame === undefined) throw new Error("new-game fixture missing");
    const baseState = createState(world, newGame);
    const restAreas = new Set(REST_SPOTS.map((spot) => spot.area));

    for (const area of playable) {
      expect(propBlockerErrors(area), `${area.id} propBlockers`).toEqual([]);
      expect(propDrawingErrors(area), `${area.id} propDrawing`).toEqual([]);
      expect(hiddenPositions(area, world.tunables.playerRadius), `${area.id} hidden`).toEqual([]);
      expect(restAreas.has(area.id), `${area.id} rest spot`).toBe(true);
      expect(world.surfaces[area.id], `${area.id} surface map`).toBeDefined();
      const audio = soundtrackFor(world, { ...baseState, area: area.id }, { titleOpen: false });
      expect(audio.track, `${area.id} track`).toBeTruthy();
      expect(audio.ambience, `${area.id} ambience`).toBeTruthy();

      if (area.ground !== undefined) {
        const groundDir = `public/assets/areas/${area.ground}`;
        expect(existsSync(`${groundDir}/ground.json`), `${area.id} ground.json`).toBe(true);
        const extra = readdirSync(groundDir).filter(
          (file) =>
            !/^ground_\d+_\d+\.webp$/.test(file) &&
            file !== "ground.json" &&
            !/^props-\d+\.(webp|json)$/.test(file),
        );
        expect(extra, `${area.id} extra files`).toEqual([]);
      }
    }

    for (const [name, fixture] of Object.entries(fixtures)) {
      const state = createState(world, fixture);
      expect(world.areas[state.area], `fixture ${name}`).toBeDefined();
      expect(state.party.length, `fixture ${name} party`).toBeGreaterThanOrEqual(1);
    }

    expect(() => parseGroundManifest({ paper: "#fff", tiles: [] }, "g.json")).not.toThrow();
    expect(() => parseGroundManifest({ paper: "#fff" }, "g.json")).toThrow(/g\.json/);
  }, 120_000);

  it("matches every prop catalogue frame, anchor, and silhouette width to its atlas", () => {
    for (const file of readdirSync("content/props")) {
      const parsed = parsePropCatalogue(
        JSON.parse(readFileSync(`content/props/${file}`, "utf8")),
        file,
      );
      const frames = new Map<string, { w: number; anchor: unknown }>();
      for (const atlas of parsed.atlases) {
        const page: unknown = JSON.parse(readFileSync(`public/${atlas}`, "utf8"));
        if (!isRecord(page) || !isRecord(page.frames)) throw new Error(`${atlas} has no frames`);
        for (const [name, frame] of Object.entries(page.frames)) {
          const w =
            isRecord(frame) && isRecord(frame.frame) && typeof frame.frame.w === "number"
              ? frame.frame.w
              : -1;
          frames.set(name, { w, anchor: isRecord(frame) ? frame.anchor : undefined });
        }
      }
      for (const [id, prop] of Object.entries(parsed.props)) {
        for (const [stateName, state] of Object.entries(prop.states)) {
          if (state.hidden) continue;
          const frame = frames.get(state.frame);
          expect(frame, `${file} ${id}.${stateName}`).toBeDefined();
          expect(frame?.anchor, `${file} ${id}.${stateName} anchor`).toBeDefined();
          expect(frame?.w, `${file} ${id}.${stateName} columns`).toBe(
            state.silhouette.columns.length * state.silhouette.step * 2,
          );
          if (state.shadow !== null) expect(frames.has(state.shadow), state.shadow).toBe(true);
        }
      }
    }
  });

  it("catches bad triggers, hidden corridors, overlapping blockers, and shifted footprints", () => {
    const plaza = world.areas.plaza;
    const bedroom = world.areas.bedroom;
    const woods = world.areas.woods;
    if (!plaza || !bedroom || !woods) throw new Error("core areas missing");

    const trigger = plaza.triggers[0];
    if (trigger === undefined) throw new Error("plaza trigger missing");
    expect(
      areaConnectionErrors(
        {
          ...world.areas,
          plaza: { ...plaza, triggers: [{ ...trigger, target: { area: "missing", spawn: "x" } }] },
        },
        world.tunables,
        world.critters,
        world.party,
      ),
    ).toContain("plaza: trigger house-front-door has an invalid target");

    const bed = bedroom.props.find((p) => p.id === "bed");
    const bedState = bed?.states.default;
    if (!bed || !bedState) throw new Error("bed missing");
    const pts = bedState.footprint.flat();
    const xs = pts.map(([x]) => x);
    const front = Math.max(...pts.map(([, y]) => y));
    const band: Polygon[] = [
      [
        [Math.min(...xs), front - 30],
        [Math.max(...xs), front - 30],
        [Math.max(...xs), front],
        [Math.min(...xs), front],
      ],
    ];
    const thinBed = {
      ...bed,
      states: {
        ...bed.states,
        default: {
          ...bedState,
          footprint: band,
          front: frontEdge(
            band,
            bedState.silhouette.left,
            bedState.silhouette.step,
            bedState.silhouette.columns.length,
            bed.y,
          ),
        },
      },
    };
    const hidden = hiddenPositions(
      { ...bedroom, props: bedroom.props.map((p) => (p.id === "bed" ? thinBed : p)) },
      world.tunables.playerRadius,
    );
    expect(hidden.some((pos) => pos.by.includes("bed"))).toBe(true);

    const overlap: Polygon = [
      [315, 950],
      [370, 930],
      [470, 930],
      [580, 950],
      [675, 1000],
      [650, 1040],
      [570, 1045],
      [460, 1035],
      [360, 1030],
    ];
    expect(
      propBlockerErrors({ ...woods, blockers: [overlap, ...woods.blockers.slice(1)] }),
    ).toEqual(["woods: blocker 0 covers prop log-west's footprint"]);

    const bench = plaza.props.find((p) => p.id === "bench-south");
    const benchState = bench?.states.default;
    if (!bench || !benchState) throw new Error("bench-south missing");
    const shifted = (benchState.footprint[0] ?? []).map(([x, y]): [number, number] => [x, y + 30]);
    const wide: Polygon[] = [
      [
        ...shifted,
        [benchState.silhouette.left - 40, bench.y + 30],
        [benchState.silhouette.left - 40, bench.y],
      ],
    ];
    const movedBench = {
      ...bench,
      states: {
        default: {
          ...benchState,
          footprint: wide,
          front: frontEdge(
            wide,
            benchState.silhouette.left,
            benchState.silhouette.step,
            benchState.silhouette.columns.length,
            bench.y,
          ),
        },
      },
    };
    expect(propDrawingErrors({ ...plaza, props: [movedBench] })).toHaveLength(2);
  }, 30_000);

  it("passes full story/world, runtime assets, dist, battle envelope, a11y, and cohesion", () => {
    const storyAudit = auditStoryAndWorld(world);
    expect(storyAudit.errors).toEqual([]);
    expect(storyAudit.playableAreas).toBeGreaterThanOrEqual(54);
    expect(storyAudit.dialogueKnotsChecked).toBeGreaterThanOrEqual(400);
    expect(storyAudit.qaPacksVerified).toBeGreaterThanOrEqual(24);

    const assets = auditRuntimeAssets(world);
    expect(assets.errors).toEqual([]);
    expect(assets.oversizedAtlases).toEqual([]);
    expect(assets.maxAtlasDimension).toBeLessThanOrEqual(MAX_ATLAS_DIMENSION);
    expect(assets.totalBytes).toBeLessThan(MAX_TOTAL_ASSETS_BYTES);
    expect(assets.largestAsset.bytes).toBeLessThan(MAX_SINGLE_ASSET_BYTES);
    expect(assets.peakArea.areaOwnMb).toBeLessThan(MAX_AREA_OWN_RGBA_MB);
    expect(assets.peakArea.totalResidentMb).toBeLessThan(MAX_PEAK_RESIDENT_RGBA_MB);

    // Oversized atlas and image header parser checks
    expect(readImageDimensions(makePngHeader(640, 480), "ok.png")).toEqual({
      width: 640,
      height: 480,
    });
    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    webp.set([0x56, 0x50, 0x38, 0x58], 12);
    const wm1 = 1279;
    const hm1 = 719;
    webp[24] = wm1 & 0xff;
    webp[25] = (wm1 >> 8) & 0xff;
    webp[26] = (wm1 >> 16) & 0xff;
    webp[27] = hm1 & 0xff;
    webp[28] = (hm1 >> 8) & 0xff;
    webp[29] = (hm1 >> 16) & 0xff;
    expect(readImageDimensions(webp, "ok.webp")).toEqual({ width: 1280, height: 720 });
    expect(readImageDimensions(new Uint8Array([1, 2, 3]), "bad.webp")).toBeNull();
    expect(readImageDimensions(new Uint8Array(24), "bad.png")).toBeNull();

    withTempDir((assetsDir) => {
      mkdirSync(join(assetsDir, "sprites"), { recursive: true });
      writeFileSync(
        join(assetsDir, "sprites", "huge.png"),
        makePngHeader(MAX_ATLAS_DIMENSION + 1, 128),
      );
      writeFileSync(
        join(assetsDir, "sprites", "huge.json"),
        JSON.stringify({ frames: {}, meta: { image: "huge.png" } }),
      );
      const bad = auditRuntimeAssets(world, assetsDir);
      expect(bad.oversizedAtlases).toHaveLength(1);
      expect(bad.errors.some((e) => e.includes("exceeds 2048px"))).toBe(true);
    });

    // Dist budget & dev-hook leak guard
    withTempDir((dir) => {
      mkdirSync(join(dir, "assets", "story"), { recursive: true });
      writeFileSync(join(dir, "index.html"), '<link rel="stylesheet" href="./assets/app.css">');
      writeFileSync(
        join(dir, "assets", "app.css"),
        ".sticker-dialogue{} .sticker-speaker{} .touch-stick{}",
      );
      writeFileSync(
        join(dir, "assets", "story", "main.ink.json"),
        JSON.stringify({ inkVersion: 21, root: [] }),
      );
      writeFileSync(join(dir, "assets", "index-clean.js"), "a".repeat(200 * 1024));
      writeFileSync(join(dir, "assets", "vendor-pixi.js"), "v".repeat(620 * 1024));
      const clean = auditProductionDist(dir);
      expect(clean.errors).toEqual([]);
      expect(clean.indexChunkBytes).toBeLessThan(MAX_INDEX_CHUNK_BYTES);
      expect(clean.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);

      writeFileSync(
        join(dir, "assets", "index-clean.js"),
        "a".repeat(MAX_INDEX_CHUNK_BYTES + 2048),
      );
      writeFileSync(
        join(dir, "assets", "bloated.js"),
        `window.__cloverhollow = {}; ${"b".repeat(MAX_APP_CHUNK_BYTES + 1024)}`,
      );
      const badDist = auditProductionDist(dir);
      expect(badDist.errors.some((e) => e.includes("index chunk exceeds 360 kB"))).toBe(true);
      expect(badDist.errors.some((e) => e.includes("exceed 500 kB"))).toBe(true);
      expect(badDist.errors.some((e) => e.includes("dev hook leaked"))).toBe(true);
    });
    if (existsSync("dist/assets")) {
      const liveDist = auditProductionDist("dist");
      expect(liveDist.errors).toEqual([]);
      expect(liveDist.indexChunkBytes).toBeLessThan(MAX_INDEX_CHUNK_BYTES);
      expect(liveDist.maxAppChunkBytes).toBeLessThan(MAX_APP_CHUNK_BYTES);
    }

    const a11y = auditAccessibilityContracts(world);
    expect(a11y.errors).toEqual([]);
    expect(a11y.checkKindsVerified).toHaveLength(11);
    expect(a11y.minigamesVerified).toHaveLength(7);

    const cohesion = auditCrossTrackCohesion(world);
    expect(cohesion.errors).toEqual([]);
    expect(cohesion.ostTracksVerified).toBe(40);
    expect(cohesion.encoreBossesVerified).toBe(16);
    expect(cohesion.weatherSynergiesVerified).toEqual(["fishing", "garden", "battle"]);
  }, 120_000);

  it("keeps all critters, formations, and Levels 1-15 balanced with gentle >= standard", () => {
    const report = auditBattleEnvelopes(world);
    expect(report.errors).toEqual([]);
    expect(report.encounters.length).toBeGreaterThanOrEqual(41);
    expect(report.formations.length).toBeGreaterThanOrEqual(30);
    expect(report.levelScaling).toHaveLength(15);
    for (const enc of report.encounters) {
      expect(enc.standardWinRate, `${enc.id} std`).toBeGreaterThanOrEqual(0.75);
      expect(enc.gentleWinRate, `${enc.id} gentle`).toBeGreaterThanOrEqual(0.9);
      expect(enc.gentleWinRate, `${enc.id} gentle >= std`).toBeGreaterThanOrEqual(
        enc.standardWinRate,
      );
      expect(enc.standardMaxTurns, `${enc.id} turns`).toBeLessThanOrEqual(14);
    }
    for (const check of report.gentleReliefChecks) {
      expect(check.gentleWinRate, check.id).toBeGreaterThanOrEqual(check.standardWinRate);
    }
  }, 90_000);
});

describe("watercolor area restoration zones", () => {
  function stateWith(
    area: string,
    opts?: {
      variables?: Record<string, boolean>;
      critters?: Record<string, "chaos" | "calm">;
      calms?: Record<string, number>;
    },
  ): State {
    const matched = fixtures[area];
    const areaDef = world.areas[area];
    const fallbackSpawn = areaDef ? Object.keys(areaDef.spawns)[0] : undefined;
    const baseFixture = matched ?? fixtures["new-game"];
    if (!baseFixture || !fallbackSpawn) throw new Error(`Missing fixture/spawn for ${area}`);
    const base = createState(world, {
      ...baseFixture,
      area,
      spawn: matched !== undefined ? matched.spawn : fallbackSpawn,
      variables: { ...(matched?.variables ?? {}), ...(opts?.variables ?? {}) },
      calms: { ...(matched?.calms ?? {}), ...(opts?.calms ?? {}) },
    });
    return { ...base, critters: { ...base.critters, ...(opts?.critters ?? {}) } };
  }

  it("evaluates chaos-to-restored state across all 9 zones and keeps others neutral", () => {
    expect(RESTORATION_ZONE_IDS).toHaveLength(9);
    const cases: readonly {
      area: string;
      restored: Parameters<typeof stateWith>[1];
      flareUp?: Parameters<typeof stateWith>[1];
      flareCleared?: Parameters<typeof stateWith>[1];
    }[] = [
      { area: "plaza", restored: { critters: { "fountain-frog": "calm" } } },
      { area: "park", restored: { calms: { pup: 1 } } },
      {
        area: "bay",
        restored: { calms: { bluebird: 1 } },
        flareUp: { calms: { bluebird: 1 }, variables: { lifeguard_back: true } },
        flareCleared: {
          calms: { bluebird: 1 },
          variables: { lifeguard_back: true },
          critters: { lifeguard: "calm" },
        },
      },
      {
        area: "pass",
        restored: { calms: { hamster: 1 } },
        flareUp: { calms: { hamster: 1 }, variables: { keeper_back: true } },
        flareCleared: {
          calms: { hamster: 1 },
          variables: { keeper_back: true },
          critters: { "lodge-keeper": "calm" },
        },
      },
      {
        area: "woods",
        restored: { calms: { owl: 1 } },
        flareUp: { variables: { clubhouse_claimed: true, moon_owl_out: true } },
        flareCleared: {
          variables: { clubhouse_claimed: true, moon_owl_out: true },
          critters: { "moon-owl": "calm" },
        },
      },
      { area: "school", restored: { critters: { principal: "calm" } } },
      {
        area: "hills",
        restored: { calms: { lamb: 1 } },
        flareUp: { calms: { lamb: 1 }, variables: { taco_chef_out: true } },
        flareCleared: {
          calms: { lamb: 1 },
          variables: { taco_chef_out: true },
          critters: { "taco-chef": "calm" },
        },
      },
      { area: "cavern", restored: { calms: { bat: 1, "crystal-mole": 1 } } },
      { area: "enchanted", restored: { critters: { "hooded-kid": "calm" } } },
    ];
    for (const c of cases) {
      expect(evaluateAreaRestoration(world, stateWith(c.area))?.restored, c.area).toBe(false);
      expect(evaluateAreaRestoration(world, stateWith(c.area, c.restored))?.restored, c.area).toBe(
        true,
      );
      if (c.flareUp !== undefined) {
        expect(evaluateAreaRestoration(world, stateWith(c.area, c.flareUp))?.restored).toBe(false);
      }
      if (c.flareCleared !== undefined) {
        expect(evaluateAreaRestoration(world, stateWith(c.area, c.flareCleared))?.restored).toBe(
          true,
        );
      }
    }
    for (const id of ["harness", "bedroom", "kitchen", "cafe", "sanctuary", "island"]) {
      expect(isRestorationZoneId(id)).toBe(false);
      expect(evaluateAreaRestoration(world, stateWith(id))).toBeNull();
    }
  });

  it("places decals inside walkable floor clear of obstacles and ships a valid WebP atlas", () => {
    const seen = new Set<string>();
    const atlasJsonPath = "public/assets/restoration/restoration.json";
    const atlasWebpPath = "public/assets/restoration/restoration.webp";
    expect(statSync(atlasWebpPath).size).toBeLessThan(350 * 1024);
    const atlas: unknown = JSON.parse(readFileSync(atlasJsonPath, "utf8"));
    if (!isRecord(atlas) || !isRecord(atlas.frames)) throw new Error("restoration atlas invalid");

    for (const zoneId of RESTORATION_ZONE_IDS) {
      const spec = RESTORATION_ZONES[zoneId];
      const area = world.areas[zoneId];
      if (!area) throw new Error(`missing zone ${zoneId}`);
      const solids = [
        ...area.blockers,
        ...area.npcs.map((n) => n.footprint).filter((fp) => fp.length >= 3),
        ...area.props.flatMap((p) => {
          const def = p.states[p.state];
          return def !== undefined && !def.hidden ? def.footprint : [];
        }),
      ];
      for (let i = 0; i < spec.decals.length; i += 1) {
        const decal = spec.decals[i];
        if (!decal) continue;
        expect(seen.has(decal.id), decal.id).toBe(false);
        seen.add(decal.id);
        const pt = { x: decal.x, y: decal.y };
        expect(pointInPolygon(pt, area.walkable), decal.id).toBe(true);
        expect(distanceToPolygon(pt, area.walkable), decal.id).toBeGreaterThanOrEqual(30);
        for (const poly of solids) {
          expect(pointInPolygon(pt, poly), decal.id).toBe(false);
          expect(distanceToPolygon(pt, poly), decal.id).toBeGreaterThanOrEqual(28);
        }
        expect(isRecord(atlas.frames[decal.chaosFrame]), decal.chaosFrame).toBe(true);
        expect(isRecord(atlas.frames[decal.bloomFrame]), decal.bloomFrame).toBe(true);
        expect(decal.scale).toBeGreaterThanOrEqual(0.28);
        expect(decal.scale).toBeLessThanOrEqual(0.36);
      }
    }

    const parkSurface = world.surfaces.park;
    if (!parkSurface) throw new Error("park surface missing");
    for (const decal of RESTORATION_ZONES.park.decals) {
      expect(surfaceAt(parkSurface, { x: decal.x, y: decal.y })).toBe("grass");
    }
  });

  it("animates radial 90-frame calmPulse wipe and snaps instantly under reduced motion", () => {
    const plazaStatus = evaluateAreaRestoration(
      world,
      stateWith("plaza", { critters: { "fountain-frog": "calm" } }),
    );
    if (!plazaStatus) throw new Error("plaza restoration missing");
    expect(restorationMaxRadius(plazaStatus)).toBeGreaterThan(500);

    let pulse: RestorationPulseState | null = null;
    const arrive = advanceRestorationPulse(pulse, "plaza", false, 100, {
      instant: false,
      overworldVisible: true,
    });
    pulse = arrive.next;
    expect(arrive.wiping).toBe(false);

    const inBattle = advanceRestorationPulse(pulse, "plaza", true, 160, {
      instant: false,
      overworldVisible: false,
    });
    pulse = inBattle.next;
    expect(inBattle.wiping).toBe(false);

    const start = advanceRestorationPulse(pulse, "plaza", true, 200, {
      instant: false,
      overworldVisible: true,
    });
    pulse = start.next;
    expect(start.wiping).toBe(true);

    const mid = advanceRestorationPulse(pulse, "plaza", true, 225, {
      instant: false,
      overworldVisible: true,
    });
    expect(mid.calmPulse).toBeCloseTo(25 / RESTORATION_PULSE_TICKS, 5);
    const midFrame = evaluateRestorationFrame(plazaStatus, mid.calmPulse, mid.wiping, 225, false);
    expect(midFrame.ring.visible).toBe(true);
    expect(midFrame.petals.length).toBeGreaterThan(0);
    expect(midFrame.petals.length).toBeLessThanOrEqual(RESTORATION_PETAL_COUNT);

    const done = advanceRestorationPulse(mid.next, "plaza", true, 200 + RESTORATION_PULSE_TICKS, {
      instant: false,
      overworldVisible: true,
    });
    expect(done.calmPulse).toBe(1);
    expect(done.wiping).toBe(false);

    const instant = advanceRestorationPulse(arrive.next, "plaza", true, 102, {
      instant: true,
      overworldVisible: true,
    });
    expect(instant.calmPulse).toBe(1);
    expect(instant.wiping).toBe(false);
  });
});

describe("fast travel, travel vignettes, and exit markers", () => {
  it("classifies all 10 directed fast-travel routes, envelopes, skip keys, and WebP cards", () => {
    const routes: readonly [string, string, TravelVignetteId, TravelMode][] = [
      ["bay", "plaza", "bus-hills", "bus"],
      ["pass", "plaza", "bus-hills", "bus"],
      ["plaza", "bay", "bus-coast", "bus"],
      ["pass", "bay", "bus-coast", "bus"],
      ["plaza", "pass", "bus-pass", "bus"],
      ["bay", "pass", "bus-pass", "bus"],
      ["bay", "island", "boat-island", "boat"],
      ["island", "bay", "boat-island", "boat"],
      ["pass", "summit", "lift-summit", "lift"],
      ["summit", "pass", "lift-summit", "lift"],
    ];
    for (const [from, to, id, mode] of routes) {
      const spec = classifyTravelVignette(from, to);
      expect(spec?.id).toBe(id);
      expect(spec?.mode).toBe(mode);
      expect(spec?.holdMs).toBe(TRAVEL_VIGNETTE_HOLD_MS);
    }
    expect(TRAVEL_VIGNETTE_FADE_IN_MS).toBe(200);
    expect(TRAVEL_VIGNETTE_FADE_OUT_MS).toBe(220);

    expect(classifyTravelVignette("plaza", "park")).toBeNull();
    expect(classifyTravelVignette("plaza", "bay", "dark")).toBeNull();
    expect(classifyTravelVignette("plaza", "plaza")).toBeNull();

    const route = classifyTravelVignette("plaza", "bay");
    expect(
      shouldShowTravelVignette({
        route,
        paused: false,
        harnessStepping: false,
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      shouldShowTravelVignette({
        route,
        paused: false,
        harnessStepping: false,
        reducedMotion: true,
      }),
    ).toBe(false);

    expect(travelMarkerMotion("bus", 0.5).progressPct).toBeCloseTo(50, 5);
    expect(vignetteEnvelope(840, 1680)).toEqual({ opacity: 1, scale: 1, progress: 0.5 });
    expect(vignetteEnvelope(500, 1680, { reducedMotion: true })).toEqual({
      opacity: 0,
      scale: 1,
      progress: 1,
    });
    expect(isTravelSkipKey("Space")).toBe(true);
    expect(isTravelSkipKey("ArrowUp")).toBe(false);

    expect(TRAVEL_VIGNETTE_IDS).toHaveLength(5);
    for (const id of TRAVEL_VIGNETTE_IDS) {
      const full = join("public", travelCardAssetUrl(id));
      expect(statSync(full).size).toBeLessThan(120 * 1024);
      const bytes = readFileSync(full);
      expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString("ascii")).toBe("WEBP");
    }
  });

  it("manages AreaLoader travel vignette lifecycle, skipping, and gamepad edges", async () => {
    let clockMs = 1000;
    let loadedId: string | null = "plaza";
    let currentState: Pick<State, "area" | "battle"> = { area: "plaza", battle: null };
    const preloads: string[] = [];
    const started: TravelVignetteSpec[] = [];
    const renders: TravelOverlayView[] = [];
    let hides = 0;
    type TimerHandle = ReturnType<typeof globalThis.setTimeout>;
    const timers = new Map<TimerHandle, () => void>();

    const loader = createAreaLoader({
      getArea: (id): Area | undefined => world.areas[id],
      getState: () => currentState,
      loadedAreaId: () => loadedId,
      setArea: (area) => {
        loadedId = area.id;
        return Promise.resolve();
      },
      prefetchArea: () => undefined,
      warmAreaOverlays: async () => undefined,
      cacheAreaNpcPortraits: () => undefined,
      warmAreaMedia: async () => undefined,
      warmBattlePortraits: async () => undefined,
      onLoaded: () => undefined,
      invalidate: () => undefined,
      travelVignette: {
        isPaused: () => false,
        isReducedMotion: () => false,
        preload: (url) => preloads.push(url),
        render: (view) => renders.push(view),
        hide: () => {
          hides += 1;
        },
        onStart: (spec) => started.push(spec),
        now: () => clockMs,
        setTimer: (cb) => {
          const handle = globalThis.setTimeout(() => undefined, 60_000);
          timers.set(handle, cb);
          return handle;
        },
        clearTimer: (handle) => {
          globalThis.clearTimeout(handle);
          timers.delete(handle);
        },
      },
    });

    const outToBay: State["transition"] = {
      phase: "out",
      elapsed: 2,
      target: { area: "bay", spawn: "from-plaza" },
    };
    loader.syncTransition(outToBay, false);
    loader.syncTransition(outToBay, false);
    expect(preloads).toEqual(["assets/travel/bus-coast.webp"]);

    currentState = { area: "bay", battle: null };
    const loadPromise = loader.ensureArea();
    expect(loader.isTravelVignetteActive()).toBe(true);
    expect(started.map((s) => s.id)).toEqual(["bus-coast"]);

    clockMs += 840;
    loader.renderTravelVignette();
    expect(renders.at(-1)?.progressPct).toBeCloseTo(50, 4);

    // Rising gamepad button edge skips cleanly (held button does not auto-skip)
    let skips = 0;
    const onSkip = (): void => {
      skips += 1;
      loader.skipTravelVignette();
    };
    loader.pollTravelGamepadSkip(true, onSkip);
    expect(skips).toBe(0);
    loader.pollTravelGamepadSkip(false, onSkip);
    loader.pollTravelGamepadSkip(true, onSkip);
    expect(skips).toBe(1);
    await loadPromise;
    expect(loader.isTravelVignetteActive()).toBe(false);
    expect(hides).toBe(1);
  });

  it("retains Ink # travel: tags until conversation closes", () => {
    const knot = [
      "=== ride ===",
      "All aboard! # travel: plaza.bus-stop",
      "The bus rumbles off. # speaker: Fae",
      "-> DONE",
    ].join("\n");
    const compiled = compileStorySource(
      `${readFileSync("content/story/main.ink", "utf8")}\n${knot}\n`,
    ).story;
    const harness = world.areas.harness;
    if (!harness) throw new Error("harness missing");
    const travelWorld: World = {
      ...world,
      story: compiled,
      storyVariable: createStoryReader(compiled),
      areas: {
        ...world.areas,
        harness: {
          ...harness,
          interactables: [
            { id: "sign", knot: "ride", point: { x: 300, y: 540 }, prompt: "Look" },
          ],
        },
      },
    };
    let state: State = {
      ...createState(travelWorld, { area: "harness", spawn: "start", seed: 1 }),
      player: { x: 300, y: 590 },
      facing: "up",
    };
    state = step(travelWorld, state, { ...none, confirm: true }).state;
    for (let i = 0; i < 600 && state.dialogue !== null; i += 1) {
      state = step(travelWorld, state, { ...none, confirm: i % 2 === 1 }).state;
    }
    expect(state.dialogue).toBeNull();
    expect(state.transition?.target).toEqual({ area: "plaza", spawn: "bus-stop" });
  });

  it("classifies outdoor pathways, gated unlocks, door cues, and concise exit labels", () => {
    const newGame = fixtures["new-game"];
    const park = world.areas.park;
    const plaza = world.areas.plaza;
    const bay = world.areas.bay;
    if (!newGame || !park || !plaza || !bay) throw new Error("exit-marker areas missing");
    const locked = createState(world, newGame, 1);

    const parkVisuals = computePathwayVisuals(park, world, locked);
    expect(parkVisuals.map((v) => v.id).sort()).toEqual([
      "greenhouse",
      "hills",
      "milo-house",
      "plaza-path",
      "rosie-cottage",
    ]);
    const plazaPath = parkVisuals.find((v) => v.id === "plaza-path");
    if (!plazaPath) throw new Error("plaza-path missing");
    expect(distance(plazaPath.signPos, { x: 236, y: 812 })).toBeGreaterThan(95);
    const cornerTrigger = park.triggers.find((t) => t.id === "plaza-path");
    if (!cornerTrigger) throw new Error("plaza-path trigger missing");
    const cornerDir = computeExitOutwardDirection(park, cornerTrigger, plazaPath.centroid);
    expect(cornerDir.x).toBeCloseTo(-Math.SQRT1_2, 5);

    const plazaIds = computePathwayVisuals(plaza, world, locked).map((v) => v.id).sort();
    expect(plazaIds).toEqual(["bay-road", "park-path", "playground-path", "school-path"]);
    const cafeDoor = plaza.triggers.find((t) => t.id === "cafe-door");
    const hallDoor = world.areas.bedroom?.triggers.find((t) => t.id === "hall-door");
    if (!cafeDoor || !hallDoor) throw new Error("cafe-door or hall-door missing");
    expect(isPathwayTrigger(cafeDoor)).toBe(false);
    expect(isDoorCueTrigger(cafeDoor)).toBe(true);
    expect(isPathwayTrigger(hallDoor)).toBe(false);
    expect(isDoorCueTrigger(hallDoor)).toBe(true);
    expect(isPathwayTrigger(cornerTrigger)).toBe(true);
    expect(isDoorCueTrigger(cornerTrigger)).toBe(false);

    expect(
      computePathwayVisuals(plaza, world, locked).find((v) => v.id === "bay-road")?.unlocked,
    ).toBe(false);
    const unlockedBay = createState(
      world,
      { ...newGame, variables: { ...(newGame.variables ?? {}), bay_road_open: true } },
      1,
    );
    expect(
      computePathwayVisuals(plaza, world, unlockedBay).find((v) => v.id === "bay-road")?.unlocked,
    ).toBe(true);

    const trailTrigger = bay.triggers.find((t) => t.id === "trail");
    if (!trailTrigger) throw new Error("bay.trail missing");
    expect(isExitUnlocked(trailTrigger, world, locked)).toBe(false);

    const nearCafe = computeDoorApproachCues(plaza, { player: { x: 1068, y: 452 } });
    expect(nearCafe.some((c) => c.id === "cafe-door")).toBe(true);
    expect(nearCafe.every((c) => c.distance < EXIT_DOOR_CUE_RANGE)).toBe(true);
    expect(formatExitLabel("school", "School hallway")).toBe("School");
    expect(formatExitLabel("sanctuary", "Wildlife Sanctuary")).toBe("Sanctuary");

    // Verify all sealed expansion/base edge areas have edge props and valid signpost visuals.
    const expansionEdgeAreas = [
      "cavern-mirrors", "cavern-resonance", "cavern-heart", "ancient-hollow",
      "canopy-bridges", "hot-springs", "kelp-cove", "mill-yard",
      "tidal-market", "root-entry", "starlight-nexus",
    ];
    for (const areaId of expansionEdgeAreas) {
      const area = world.areas[areaId];
      expect(area, `missing area ${areaId}`).toBeDefined();
      expect(area?.props.length ?? 0, `${areaId} has edge props`).toBeGreaterThan(0);
      expect(area?.atlases.length ?? 0, `${areaId} has atlases`).toBeGreaterThan(0);
    }

    const expansionPathways: readonly (readonly [string, string])[] = [
      ["bay", "tidal-market"], ["bay", "kelp-cove"], ["bay", "sue-cottage"],
      ["field", "mill-yard"], ["mist", "root-arch"], ["woods", "ancient-hollow"],
      ["pass", "hot-springs"], ["pass", "jordan-cabin"], ["island", "grotto-entry"],
      ["park", "greenhouse"], ["cavern", "deep-cavern"], ["ancient-hollow", "woods"],
      ["canopy-bridges", "root-exit"], ["canopy-bridges", "nexus-arch"],
      ["cavern-mirrors", "cavern"], ["cavern-mirrors", "cavern-resonance"],
      ["cavern-resonance", "cavern-mirrors"], ["cavern-resonance", "cavern-heart"],
      ["cavern-heart", "cavern-resonance"], ["cavern-heart", "cavern-warp"],
      ["hot-springs", "pass"], ["kelp-cove", "bay"], ["mill-yard", "field"],
      ["root-entry", "mist-exit"], ["root-entry", "canopy-arch"],
      ["starlight-nexus", "canopy-exit"], ["starlight-nexus", "enchanted-arch"],
      ["starlight-nexus", "mist-shortcut"], ["tidal-market", "bay"],
      ["grotto-entry", "island"], ["grotto-entry", "grotto-vault"],
      ["grotto-vault", "grotto-entry"], ["grotto-vault", "grotto-heart"],
      ["grotto-heart", "grotto-vault"],
    ];
    for (const [areaId, triggerId] of expansionPathways) {
      const area = world.areas[areaId];
      if (!area) throw new Error(`missing area ${areaId}`);
      const visual = computePathwayVisuals(area, world, locked).find((v) => v.id === triggerId);
      expect(visual, `${areaId}:${triggerId} pathway visual`).toBeDefined();
      if (!visual) continue;
      expect(visual.stones.length, `${areaId}:${triggerId} stones`).toBeGreaterThanOrEqual(3);
      expect(visual.signPos.x).toBeGreaterThanOrEqual(56);
      expect(visual.signPos.x).toBeLessThanOrEqual(area.width - 56);
      expect(visual.signPos.y).toBeGreaterThanOrEqual(50);
      expect(visual.signPos.y).toBeLessThanOrEqual(area.height - 28);
    }
  });
});

describe("cross-area expansion wiring, sanctuary cohesion, and ribbons", () => {
  it("wires gated expansion portals cleanly across Acts 1-4", () => {
    const portalChecks: readonly [string, string, string][] = [
      ["east-hall", "school-basement", "pe_time"],
      ["park", "greenhouse", "club_open"],
      ["field", "mill-yard", "art_open"],
      ["mill-gearhouse", "mill-loft", "mill_gears_solved"],
      ["bay", "kelp-cove", "sue_joined"],
      ["island", "grotto-entry", "island_shells_solved"],
      ["cavern", "cavern-mirrors", "cavern_bridge_lit"],
      ["pass", "hot-springs", "lodge_open"],
      ["woods", "ancient-hollow", "clubhouse_claimed"],
      ["mist", "root-entry", "seal_open"],
    ];
    for (const [fromId, toId, requiredVar] of portalChecks) {
      const from = world.areas[fromId];
      const to = world.areas[toId];
      expect(from, fromId).toBeDefined();
      expect(to, toId).toBeDefined();
      expect(
        from?.triggers.find((t) => t.target.area === toId)?.requires?.variable,
        `${fromId} -> ${toId}`,
      ).toBe(requiredVar);
    }
  });

  it("shows expansion roamers in Sanctuary, celebrates keepsakes, and checks ribbons", () => {
    const sanctuary = world.areas.sanctuary;
    const clubhouseFixture = fixtures.clubhouse;
    const newGame = fixtures["new-game"];
    if (!sanctuary || !clubhouseFixture || !newGame) throw new Error("cohesion fixtures missing");

    const fresh = createState(world, { area: "sanctuary", spawn: "entrance", seed: 1 });
    for (const roamer of [
      { npcId: "sanctuary-otter", species: "otter", knot: "pet_otter" },
      { npcId: "sanctuary-pelican", species: "pelican", knot: "pet_pelican" },
      { npcId: "sanctuary-echo-fox", species: "echo-fox", knot: "pet_echo_fox" },
      { npcId: "sanctuary-quartz-badger", species: "quartz-badger", knot: "pet_quartz_badger" },
      { npcId: "sanctuary-star-moth", species: "star-moth", knot: "pet_star_moth" },
    ]) {
      const npc = sanctuary.npcs.find((n) => n.id === roamer.npcId);
      if (!npc) throw new Error(`missing ${roamer.npcId}`);
      expect(SANCTUARY_HOP_STYLES[roamer.npcId]).toBeDefined();
      expect(npcVisible(world, fresh, npc)).toBe(false);
      const calmed: State = { ...fresh, calms: { ...fresh.calms, [roamer.species]: 1 } };
      expect(npcVisible(world, calmed, npc)).toBe(true);
      const pet = runKnot(calmed, roamer.knot);
      expect(pet.lines.length).toBeGreaterThanOrEqual(1);
      expect(speakerPortraitSource(world, pet.speakers[0] ?? null)).not.toBeNull();
    }

    const baseClub = createState(world, clubhouseFixture);
    const withKeepsakes: State = {
      ...baseClub,
      ink: setInkVariables(baseClub.ink, {
        has_chest: true,
        mill_bell_keepsake: true,
        sea_glass_pearl: true,
        prism_tuning_fork: true,
        hollow_crest_awakened: true,
        dream_stag_blessing: true,
      }),
    };
    const chestText = runKnot(withKeepsakes, "club_chest").lines.join(" ");
    expect(chestText).toContain("Brass Mill Bell");
    expect(chestText).toContain("Sea-Glass Chorus Pearl");
    expect(chestText).toContain("Prism Tuning Fork");
    expect(chestText).toContain("Heartwood Crest");
    expect(chestText).toContain("Starlight Antler Blessing");
    expect(chestText.toLowerCase()).not.toContain("milo");

    expect(MERIT_RIBBON_IDS).toHaveLength(20);
    const base = createState(world, newGame);
    const partial: State = {
      ...base,
      stickers: ["custodian", "harbor-master", "ski-captain"],
      ink: setInkVariables(base.ink, { dream_stag_blessing: true }),
    };
    const journalView = buildJournalView({
      world,
      state: { ...partial, journalOpen: true },
      notes: [],
      mapCentres: {},
      art: { stickerArt: () => null, prizeArt: () => null, fishArt: () => null },
      muted: false,
      level: 1,
      musicMuted: false,
      musicLevel: 1,
      ambienceMuted: false,
      nowPlaying: "Cloverhollow",
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: true,
      hasFlute: true,
      hasLasso: true,
    });
    const coreRibbons = evaluateMeritRibbons(world, partial);
    expect(coreRibbons).toEqual(evaluateMeritRibbonsFromJournal(journalView));
    const byId = (id: MeritRibbonId) => coreRibbons.ribbons.find((r) => r.id === id);
    expect(byId("mill-restorer")).toMatchObject({ earned: false, progressText: "1/2" });
    expect(byId("canopy-dreamweaver")).toMatchObject({ earned: true, progressText: "★ Earned" });

    expect(isPlaygroundKind("swing")).toBe(true);
    expect(isPlaygroundKind("bench")).toBe(false);
    expect(parseAreaPlayground(undefined, "test.json")).toBeUndefined();
    expect(parseAreaTriggers(undefined, "test.json")).toEqual([]);
    const areaParsersSrc = readFileSync("src/content/area-parsers.ts", "utf8");
    const areaTriggersSrc = readFileSync("src/content/area-parsers-triggers.ts", "utf8");
    expect(areaParsersSrc.trimEnd().split("\n").length).toBeLessThan(230);
    expect(areaTriggersSrc.trimEnd().split("\n").length).toBeLessThan(105);
    expect(areaTriggersSrc).not.toMatch(/from\s+["']\.\/area-parsers["']/);
    expect(areaParsersSrc).toContain('from "./area-parsers-triggers"');
    const matchedAreaTriggers = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/content/area-parsers-triggers.ts"));
    expect(matchedAreaTriggers?.name).toBe("world-content");

    // Milestone 595 / Track E19HN: pure zero-cycle progression-treats.ts split in world-content.
    expect(progressionParsersMod.parseTreats).toBe(progressionTreatsMod.parseTreats);
    expect(progressionParsersMod.parseEncoreContent).toBe(progressionTreatsMod.parseEncoreContent);
    expect(progressionParsersMod.parseTreatBaskets).toBe(progressionTreatsMod.parseTreatBaskets);
    const progParsersSrc = readFileSync("src/content/progression-parsers.ts", "utf8");
    const progTreatsSrc = readFileSync("src/content/progression-treats.ts", "utf8");
    expect(progParsersSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(progTreatsSrc.trimEnd().split("\n").length).toBeLessThan(140);
    expect(progTreatsSrc).not.toMatch(/from\s+["']\.\/progression-parsers["']/);
    expect(progParsersSrc).toContain('from "./progression-treats"');
    const matchedProgTreats = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/content/progression-treats.ts"));
    expect(matchedProgTreats?.name).toBe("world-content");

    // Milestone 657 / Track E19IP: pure zero-cycle world-tunables-parsers.ts split.
    expect(worldParsersMod.parseTunables).toBe(worldTunablesParsersMod.parseTunables);
    expect(worldParsersMod.parseLands).toBe(worldTunablesParsersMod.parseLands);
    const worldParsersSrc = readFileSync("src/content/world-parsers.ts", "utf8");
    const worldTunablesSrc = readFileSync("src/content/world-tunables-parsers.ts", "utf8");
    expect(worldParsersSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(worldTunablesSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(worldTunablesSrc).not.toMatch(/from\s+["']\.\/world-parsers["']/);
    expect(worldParsersSrc).toContain('from "./world-tunables-parsers"');
    const matchedWorldTunables = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/content/world-tunables-parsers.ts"));
    expect(matchedWorldTunables?.name).toBe("world-content");
  });

  it("restricts crystal/mirror prism puzzles exclusively to cave and dungeon areas", () => {
    const allowedPrismAreas = [
      "cavern",
      "cavern-mirrors",
      "greenhouse",
      "grotto-entry",
      "root-entry",
    ];
    const allowedSet = new Set(allowedPrismAreas);
    const actualPrismAreas: string[] = [];

    for (const [areaId, area] of Object.entries(world.areas)) {
      if (areaId === "harness") continue;
      const puzzles = area.puzzles;
      const hasEmitters = (puzzles?.emitters?.length ?? 0) > 0;
      const hasMirrors = (puzzles?.mirrors?.length ?? 0) > 0;
      const hasReceivers = (puzzles?.receivers?.length ?? 0) > 0;
      if (hasEmitters || hasMirrors || hasReceivers) {
        actualPrismAreas.push(areaId);
        expect(allowedSet.has(areaId), `${areaId} should not contain prism elements`).toBe(true);
        expect(hasEmitters, `${areaId} emitters`).toBe(true);
        expect(hasMirrors, `${areaId} mirrors`).toBe(true);
        expect(hasReceivers, `${areaId} receivers`).toBe(true);
      }
    }

    expect(actualPrismAreas.sort()).toEqual(allowedPrismAreas);

    const allGoalIds = new Set(
      Object.entries(world.areas)
        .filter(([areaId]) => areaId !== "harness")
        .flatMap(([, area]) => (area.puzzles?.goals ?? []).map((goal) => goal.id)),
    );
    for (const removed of [
      "hills-meadow-prism",
      "bay-solar-cache",
      "island-starlight-beacon",
      "pass-frost-prism-cache",
      "kelp-tide-lock",
    ]) {
      expect(allGoalIds.has(removed), `${removed} should be removed`).toBe(false);
    }
    for (const kept of [
      "island-seashell-harmony",
      "pass-snowball-coop",
      "woods-sunbeam-cache",
      "cavern-geode-vault",
    ]) {
      expect(allGoalIds.has(kept), `${kept} should remain`).toBe(true);
    }
    expect(world.areas.island?.glows.some((g) => g.id === "island-beacon-glow")).toBe(true);
  });
});

describe("data-driven exit metadata, parser validation, and portal graph audit", () => {
  const sampleAreaRaw = (overrides?: Record<string, unknown>): Record<string, unknown> => ({
    id: "test-area",
    name: "Test Area",
    width: 800,
    height: 600,
    walkable: [[40, 40], [760, 40], [760, 560], [40, 560]],
    blockers: [],
    triggers: [
      {
        id: "north-gate",
        polygon: [[350, 40], [450, 40], [450, 90], [350, 90]],
        target: { area: "plaza", spawn: "park" },
      },
    ],
    interactables: [
      { id: "bench", knot: "look_bench", point: { x: 200, y: 200 }, prompt: "Look" },
    ],
    spawns: {
      south: { x: 400, y: 500, facing: "up" },
    },
    ...overrides,
  });

  it("supports data-driven kind, cue, label, signPos overrides and live pathwaySignature", () => {
    expect(isPathwayTrigger({ kind: "pathway" })).toBe(true);
    expect(isPathwayTrigger({ kind: "arch" })).toBe(true);
    expect(isPathwayTrigger({ kind: "door" })).toBe(false);
    expect(isPathwayTrigger({ kind: "stairs" })).toBe(false);
    expect(isPathwayTrigger({ kind: "door", cue: "signpost" })).toBe(true);
    expect(isPathwayTrigger({ kind: "pathway", cue: "ring" })).toBe(false);
    expect(isPathwayTrigger({ kind: "pathway", cue: "none" })).toBe(false);

    expect(isDoorCueTrigger({ kind: "door" })).toBe(true);
    expect(isDoorCueTrigger({ kind: "stairs" })).toBe(true);
    expect(isDoorCueTrigger({})).toBe(true);
    expect(isDoorCueTrigger({ kind: "pathway" })).toBe(false);
    expect(isDoorCueTrigger({ kind: "pathway", cue: "ring" })).toBe(true);
    expect(isDoorCueTrigger({ kind: "door", cue: "none" })).toBe(false);
    expect(isDoorCueTrigger({ kind: "door", cue: "signpost" })).toBe(false);

    const newGame = fixtures["new-game"];
    if (!newGame) throw new Error("new-game missing");
    const state = createState(world, newGame, 1);

    const parsed = parseArea(
      sampleAreaRaw({
        triggers: [
          {
            id: "arch-exit",
            polygon: [[350, 40], [450, 40], [450, 90], [350, 90]],
            target: { area: "plaza", spawn: "park" },
            kind: "arch",
            label: "  Starlight Arch  ",
            signPos: { x: 300, y: 140 },
          },
          {
            id: "forced-ring",
            polygon: [[200, 260], [260, 260], [260, 320], [200, 320]],
            target: { area: "plaza", spawn: "park" },
            kind: "pathway",
            cue: "ring",
          },
          {
            id: "silent-exit",
            polygon: [[200, 360], [260, 360], [260, 420], [200, 420]],
            target: { area: "plaza", spawn: "park" },
            kind: "door",
            cue: "none",
          },
        ],
      }),
      "test-area.json",
    );

    const visuals = computePathwayVisuals(parsed, world, state);
    expect(visuals.map((v) => v.id)).toEqual(["arch-exit"]);
    expect(visuals[0]?.label).toBe("Starlight Arch");
    expect(visuals[0]?.signPos).toEqual({ x: 300, y: 140 });

    const cues = computeDoorApproachCues(parsed, { player: { x: 230, y: 340 } });
    expect(cues.map((c) => c.id)).toEqual(["forced-ring"]);

    const sigBase = pathwaySignature(parsed, world, state);
    const renamed: Area = {
      ...parsed,
      triggers: parsed.triggers.map((t) =>
        t.id === "arch-exit" ? { ...t, label: "New Label" } : t,
      ),
    };
    const movedSign: Area = {
      ...parsed,
      triggers: parsed.triggers.map((t) =>
        t.id === "arch-exit" ? { ...t, signPos: { x: 320, y: 150 } } : t,
      ),
    };
    const movedPoly: Area = {
      ...parsed,
      triggers: parsed.triggers.map((t) =>
        t.id === "arch-exit"
          ? { ...t, polygon: [[370, 40], [470, 40], [470, 90], [370, 90]] }
          : t,
      ),
    };
    expect(pathwaySignature(renamed, world, state)).not.toBe(sigBase);
    expect(pathwaySignature(movedSign, world, state)).not.toBe(sigBase);
    expect(pathwaySignature(movedPoly, world, state)).not.toBe(sigBase);
  });

  it("rejects invalid trigger metadata and duplicate ids in parseArea", () => {
    const withTrigger = (extra: Record<string, unknown>) =>
      sampleAreaRaw({
        triggers: [
          {
            id: "north-gate",
            polygon: [[350, 40], [450, 40], [450, 90], [350, 90]],
            target: { area: "plaza", spawn: "park" },
            ...extra,
          },
        ],
      });

    expect(() => parseArea(withTrigger({ kind: "portal" }), "t.json")).toThrow(/kind/);
    expect(() => parseArea(withTrigger({ cue: "arrow" }), "t.json")).toThrow(/cue/);
    expect(() => parseArea(withTrigger({ label: "   " }), "t.json")).toThrow(/label/);
    expect(() => parseArea(withTrigger({ signPos: { x: 10 } }), "t.json")).toThrow(/signPos/);
    expect(() => parseArea(withTrigger({ oneWay: "yes" }), "t.json")).toThrow(/oneWay/);

    expect(() =>
      parseArea(
        sampleAreaRaw({
          triggers: [
            {
              id: "dup-gate",
              polygon: [[100, 100], [160, 100], [160, 150], [100, 150]],
              target: { area: "plaza", spawn: "park" },
            },
            {
              id: "dup-gate",
              polygon: [[200, 100], [260, 100], [260, 150], [200, 150]],
              target: { area: "plaza", spawn: "park" },
            },
          ],
        }),
        "t.json",
      ),
    ).toThrow(/duplicate id/);

    expect(() =>
      parseArea(
        sampleAreaRaw({
          interactables: [
            { id: "dup-item", knot: "a", point: { x: 200, y: 200 }, prompt: "Look" },
            { id: "dup-item", knot: "b", point: { x: 250, y: 200 }, prompt: "Look" },
          ],
        }),
        "t.json",
      ),
    ).toThrow(/duplicate id/);
  });

  it("passes portalGraphErrors with 0 errors across the real 54-area world", () => {
    expect(portalGraphErrors(world.areas, world.story)).toEqual([]);
    const knots = collectStoryKnots(world.story);
    expect(knots.size).toBeGreaterThan(200);
    expect(knots.has("global decl")).toBe(false);

    const summary = portalGraphSummary(world.areas);
    expect(summary.areaCount).toBeGreaterThanOrEqual(54);
    expect(summary.pathwayCount).toBe(66);
    expect(summary.oneWayCount).toBe(3);
    expect(summary.triggerCount).toBe(summary.pathwayCount + summary.doorCount);
    expect(summary.incomingBySpawn["cavern.entrance"]?.some((l) => l.oneWay)).toBe(true);
  });

  it("reports reciprocity, geometry, signPos, knot, and duplicate-id errors", () => {
    const areaA = parseArea(
      sampleAreaRaw({
        id: "alpha",
        triggers: [
          {
            id: "to-beta",
            polygon: [[350, 40], [450, 40], [450, 90], [350, 90]],
            target: { area: "beta", spawn: "from-alpha" },
            kind: "pathway",
          },
        ],
        interactables: [
          { id: "sign", knot: "known_knot", point: { x: 200, y: 200 }, prompt: "Look" },
        ],
        spawns: { "from-beta": { x: 400, y: 500, facing: "up" } },
      }),
      "alpha.json",
    );
    const areaB = parseArea(
      sampleAreaRaw({
        id: "beta",
        triggers: [],
        interactables: [],
        spawns: { "from-alpha": { x: 400, y: 500, facing: "up" } },
      }),
      "beta.json",
    );
    const story: Record<string, unknown> = {
      inkVersion: 21,
      root: [[], { known_knot: ["^ok\n", "done"] }],
    };

    // Missing reciprocal link fails unless oneWay: true or a # travel: tag returns to alpha.
    const oneWayErrs = portalGraphErrors({ alpha: areaA, beta: areaB }, story);
    expect(oneWayErrs.some((e) => e.includes("reciprocal"))).toBe(true);

    const flaggedA: Area = {
      ...areaA,
      triggers: areaA.triggers.map((t) => ({ ...t, oneWay: true })),
    };
    expect(portalGraphErrors({ alpha: flaggedA, beta: areaB }, story)).toEqual([]);

    const travelStory: Record<string, unknown> = {
      inkVersion: 21,
      root: [[], { known_knot: ["#", "^travel: alpha.from-beta", "/#", "done"] }],
    };
    expect(portalGraphErrors({ alpha: areaA, beta: areaB }, travelStory)).toEqual([]);

    // Out-of-bounds polygon, tiny polygon, bad signPos, out-of-bounds interactable, missing knots,
    // and duplicate IDs all report errors.
    const broken: Area = {
      ...flaggedA,
      triggers: [
        {
          id: "bad-poly",
          polygon: [[-10, 40], [50, 40], [50, 80], [-10, 80]],
          target: { area: "beta", spawn: "from-alpha" },
          oneWay: true,
          signPos: { x: 20, y: 10 },
          requires: { variable: "v", knot: "missing_req_knot" },
        },
        {
          id: "bad-poly",
          polygon: [[100, 100], [105, 100], [105, 105]],
          target: { area: "beta", spawn: "from-alpha" },
          oneWay: true,
          requiresAfterBoss: { critter: "frog", variable: "v", knot: "missing_boss_knot" },
        },
      ],
      interactables: [
        { id: "dup", knot: "missing_item_knot", point: { x: 900, y: 200 }, prompt: "Look" },
        { id: "dup", knot: "known_knot", point: { x: 200, y: 200 }, prompt: "Look" },
      ],
    };
    const errors = portalGraphErrors({ alpha: broken, beta: areaB }, story);
    expect(errors.some((e) => e.includes('duplicate trigger id "bad-poly"'))).toBe(true);
    expect(errors.some((e) => e.includes("polygon area"))).toBe(true);
    expect(errors.some((e) => e.includes("vertex (-10, 40) outside"))).toBe(true);
    expect(errors.some((e) => e.includes("signPos (20, 10) outside"))).toBe(true);
    expect(errors.some((e) => e.includes("missing_req_knot"))).toBe(true);
    expect(errors.some((e) => e.includes("missing_boss_knot"))).toBe(true);
    expect(errors.some((e) => e.includes('duplicate interactable id "dup"'))).toBe(true);
    expect(errors.some((e) => e.includes("point (900, 200) outside"))).toBe(true);
    expect(errors.some((e) => e.includes("missing_item_knot"))).toBe(true);
  });
});
