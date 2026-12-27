import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  hiddenPositions,
  propBlockerErrors,
  propDrawingErrors,
} from "../src/content/area-checks";
import {
  areaConnectionErrors,
  navigationQualityErrors,
} from "../src/content/area-connection-checks";
import { loadContent } from "../src/content/load";
import {
  endingContentErrors,
  miloArcIntegrityErrors,
  storyTagErrors,
  storyTags,
} from "../src/content/story-checks";
import {
  BIOME_FORMATIONS,
  BOSS_PHASE2_PROFILES,
  BOSS_SET_PIECES,
  HEART_TO_HEARTS,
  JUKEBOX_ALBUM,
  STINGER_CUES,
  battleCommands,
  battleWeatherResonance,
  blankInput,
  clawReach,
  cookGoldenHalf,
  createInkState,
  createState,
  fishWeatherBonus,
  gardenDewBonusForWeather,
  gentleCheckSpec,
  jukeboxTracks,
  openArcade,
  parseSave,
  peekabooStatus,
  revealCharacters,
  runInk,
  setInkVariables,
  startBattle,
  startFormationBattle,
  statsForCommand,
  step,
  storyHasKnot,
  tacoShiftTicks,
  tacoView,
  trackTitles,
  whichOneTargetSlot,
  type ActionFrame,
  type CheckSpec,
  type CheckState,
  type CutsceneStep,
  type State,
  type World,
} from "../src/core";
import { STORY_SCENE_CUTSCENE_IDS } from "../src/core/story-chronicle";
import { resolveWayfinder } from "../src/core/wayfinder";
import {
  FOOTSTEP_CLIP_PATHS,
  FOOTSTEP_SURFACES,
  footstepCueRecipes,
  type FootstepCue,
} from "../src/platform/footstep-foley";
import { scores } from "../src/platform/scores";
import { STINGER_ARRANGEMENTS, stingerCueRecipes } from "../src/platform/stingers";
import { TRACK_SCALES } from "../src/platform/voices";
import { DISCOVERY_IDS, resolveDiscoveryControl } from "../src/shell/discoveries";
import {
  EXPRESSION_CAST_IDS,
  PORTRAIT_EXPRESSIONS,
  expressionAtlasForCast,
  speakerPortraitSource,
} from "../src/ui/portraits";
import {
  MAX_APP_CHUNK_BYTES,
  bundledStoryChunks,
  oversizedAppChunks,
  verifyEntryStylesheets,
  verifyRuntimeStoryAsset,
  type AssetEntry,
} from "./check-dist";

export const MAX_TOTAL_ASSETS_BYTES = 75 * 1024 * 1024;
export const MAX_SINGLE_ASSET_BYTES = 1024 * 1024;
export const MAX_AREA_OWN_RGBA_MB = 100;
export const MAX_PEAK_RESIDENT_RGBA_MB = 180;
export const MAX_INDEX_CHUNK_BYTES = 360 * 1024;
export const MAX_ATLAS_DIMENSION = 2048;

export type ImageDimensions = { width: number; height: number };

export type AtlasAuditEntry = {
  jsonPath: string;
  imagePath: string;
  width: number;
  height: number;
  rgbaMb: number;
  bytes: number;
};

export type AreaFootprint = {
  areaId: string;
  groundMb: number;
  propsMb: number;
  entitiesMb: number;
  areaOwnMb: number;
  totalResidentMb: number;
};

export type AssetFootprintReport = {
  totalFiles: number;
  totalBytes: number;
  webpCount: number;
  pngCount: number;
  largestAsset: { path: string; bytes: number };
  atlasCount: number;
  maxAtlasDimension: number;
  largestAtlas: AtlasAuditEntry;
  totalDecodedRgbaMb: number;
  oversizedAtlases: string[];
  sharedBaselineMb: number;
  peakArea: AreaFootprint;
  topAreas: AreaFootprint[];
  errors: string[];
};

export type DistChunkInfo = { name: string; bytes: number; vendor: boolean };

export type DistAuditReport = {
  checked: boolean;
  chunks: DistChunkInfo[];
  maxAppChunkBytes: number;
  indexChunkBytes: number;
  errors: string[];
};

export type EncounterEnvelope = {
  id: string;
  level: number;
  kind: "critter" | "mini-boss" | "finale" | "formation";
  standardWinRate: number;
  gentleWinRate: number;
  standardAvgTurns: number;
  gentleAvgTurns: number;
  standardMaxTurns: number;
  gentleMaxTurns: number;
};

export type LevelScalingPoint = {
  level: number;
  critterId: string;
  soothePower: number;
  standardWinRate: number;
  gentleWinRate: number;
  standardAvgTurns: number;
  gentleAvgTurns: number;
};

export type BattleBalanceReport = {
  encounters: EncounterEnvelope[];
  formations: EncounterEnvelope[];
  levelScaling: LevelScalingPoint[];
  gentleReliefChecks: {
    id: string;
    standardWinRate: number;
    gentleWinRate: number;
    standardAvgTurns: number;
    gentleAvgTurns: number;
  }[];
  errors: string[];
};

export type AccessibilityAuditReport = {
  cssFilesChecked: number;
  checkKindsVerified: CheckSpec["kind"][];
  minigamesVerified: string[];
  errors: string[];
};

export type StoryWorldAuditReport = {
  playableAreas: number;
  dialogueKnotsChecked: number;
  qaPacksVerified: number;
  errors: string[];
};

export type CrossTrackCohesionReport = {
  ostTracksVerified: number;
  stingersVerified: number;
  footstepSurfacesVerified: number;
  bossPhase2Verified: number;
  encoreBossesVerified: number;
  spatialPuzzlesVerified: number;
  expressionPortraitsVerified: number;
  miloPosesVerified: number;
  playgroundAreasVerified: number;
  eastRoadPuzzlesVerified: number;
  discoveriesVerified: number;
  wayfinderStagesVerified: number;
  formationsVerified: number;
  cutscenesVerified: number;
  weatherSynergiesVerified: string[];
  srcFilesChecked: number;
  errors: string[];
};

export type ElevationAuditSummary = {
  assets: AssetFootprintReport;
  dist: DistAuditReport;
  balance: BattleBalanceReport;
  accessibility: AccessibilityAuditReport;
  storyWorld: StoryWorldAuditReport;
  cohesion: CrossTrackCohesionReport;
  errors: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

/** Pure header-only WebP (VP8X/VP8L/VP8) and PNG (IHDR) pixel dimension parser. */
export function readImageDimensions(bytes: Uint8Array, path: string): ImageDimensions | null {
  if (path.endsWith(".png")) {
    if (bytes.length < 24) return null;
    if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
      return null;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
  }
  if (path.endsWith(".webp")) {
    if (bytes.length < 30) return null;
    const riff = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0);
    const webp = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0);
    if (riff !== "RIFF" || webp !== "WEBP") return null;
    const tag = String.fromCharCode(
      bytes[12] ?? 0,
      bytes[13] ?? 0,
      bytes[14] ?? 0,
      bytes[15] ?? 0,
    );
    if (tag === "VP8X") {
      const width = 1 + ((bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16));
      const height = 1 + ((bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16));
      return { width, height };
    }
    if (tag === "VP8L") {
      const bits =
        (bytes[21] ?? 0) |
        ((bytes[22] ?? 0) << 8) |
        ((bytes[23] ?? 0) << 16) |
        ((bytes[24] ?? 0) << 24);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (tag === "VP8 ") {
      const width = ((bytes[26] ?? 0) | ((bytes[27] ?? 0) << 8)) & 0x3fff;
      const height = ((bytes[28] ?? 0) | ((bytes[29] ?? 0) << 8)) & 0x3fff;
      return { width, height };
    }
  }
  return null;
}

function rgbaMbFromFile(filePath: string, cache: Map<string, number>): number {
  const cached = cache.get(filePath);
  if (cached !== undefined) return cached;
  if (!existsSync(filePath)) return 0;
  const dim = readImageDimensions(readFileSync(filePath), filePath);
  const mb = dim === null ? 0 : (dim.width * dim.height * 4) / (1024 * 1024);
  cache.set(filePath, mb);
  return mb;
}

function atlasImagePath(atlasRef: string): string | null {
  const jsonPath = join("public", atlasRef);
  if (!existsSync(jsonPath)) return null;
  const parsed: unknown = JSON.parse(readFileSync(jsonPath, "utf8"));
  if (!isRecord(parsed) || !isRecord(parsed.meta) || typeof parsed.meta.image !== "string") {
    return null;
  }
  const dir = jsonPath.slice(0, jsonPath.lastIndexOf("/"));
  return join(dir, parsed.meta.image);
}

/** Audits total runtime asset weight, <=2048px atlases, and per-area GPU RAM for iOS. */
export function auditRuntimeAssets(
  world: World,
  assetsRoot = "public/assets",
): AssetFootprintReport {
  const errors: string[] = [];
  const files = walkFiles(assetsRoot);
  const rgbaCache = new Map<string, number>();
  const dimCache = new Map<string, ImageDimensions>();
  let totalBytes = 0;
  let totalDecodedRgbaMb = 0;
  let webpCount = 0;
  let pngCount = 0;
  let largestAsset = { path: "", bytes: 0 };

  for (const file of files) {
    const bytes = statSync(file).size;
    totalBytes += bytes;
    if (file.endsWith(".webp") || file.endsWith(".png")) {
      if (file.endsWith(".webp")) webpCount += 1;
      else pngCount += 1;
      if (bytes > largestAsset.bytes) largestAsset = { path: file, bytes };
      if (bytes > MAX_SINGLE_ASSET_BYTES) {
        errors.push(`oversized single asset: ${file} (${(bytes / 1024).toFixed(1)} kB > 1024 kB)`);
      }
      const dim = readImageDimensions(readFileSync(file), file);
      if (dim === null) {
        errors.push(`unreadable image dimensions: ${file}`);
      } else {
        const mb = (dim.width * dim.height * 4) / (1024 * 1024);
        rgbaCache.set(file, mb);
        dimCache.set(file, dim);
        totalDecodedRgbaMb += mb;
      }
    }
  }
  if (totalBytes > MAX_TOTAL_ASSETS_BYTES) {
    const mb = (totalBytes / (1024 * 1024)).toFixed(1);
    errors.push(`total public/assets weight ${mb} MB exceeds 75 MB iOS budget`);
  }

  // Audit every spritesheet atlas JSON + image pair to confirm <= 2048x2048 on iOS Metal/WebGL.
  let atlasCount = 0;
  let maxAtlasDimension = 0;
  let largestAtlas: AtlasAuditEntry = {
    jsonPath: "",
    imagePath: "",
    width: 0,
    height: 0,
    rgbaMb: 0,
    bytes: 0,
  };
  const oversizedAtlases: string[] = [];
  for (const file of files) {
    if (!file.endsWith(".json") || file.endsWith("main.ink.json")) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      errors.push(`invalid JSON atlas descriptor: ${file}`);
      continue;
    }
    if (!isRecord(parsed) || !isRecord(parsed.meta) || typeof parsed.meta.image !== "string") {
      continue;
    }
    atlasCount += 1;
    const imagePath = join(dirname(file), parsed.meta.image);
    if (!existsSync(imagePath)) {
      errors.push(`atlas ${file} references missing image: ${imagePath}`);
      continue;
    }
    const dim = dimCache.get(imagePath) ?? readImageDimensions(readFileSync(imagePath), imagePath);
    if (dim === null) {
      errors.push(`atlas ${file} image dimensions unreadable: ${imagePath}`);
      continue;
    }
    const maxDim = Math.max(dim.width, dim.height);
    const rgbaMb = Math.round(((dim.width * dim.height * 4) / (1024 * 1024)) * 10) / 10;
    const bytes = statSync(imagePath).size;
    if (maxDim > maxAtlasDimension) maxAtlasDimension = maxDim;
    if (
      dim.width * dim.height > largestAtlas.width * largestAtlas.height ||
      largestAtlas.jsonPath === ""
    ) {
      largestAtlas = {
        jsonPath: file,
        imagePath,
        width: dim.width,
        height: dim.height,
        rgbaMb,
        bytes,
      };
    }
    if (dim.width > MAX_ATLAS_DIMENSION || dim.height > MAX_ATLAS_DIMENSION) {
      const label = `${imagePath} (${dim.width}x${dim.height})`;
      oversizedAtlases.push(label);
      errors.push(`atlas exceeds ${MAX_ATLAS_DIMENSION}px iOS ceiling: ${label}`);
    }
  }

  // Shared WebGL baseline textures resident alongside any area: core party + poses + at most one
  // active flute companion + shared restoration/puzzle atlases (portraits stay in CSS/DOM).
  const sharedFiles = new Set<string>();
  const fluteFriendMb: number[] = [];
  for (const member of Object.values(world.party)) {
    const img = atlasImagePath(member.atlas);
    if (img === null) continue;
    if (member.flute === true) fluteFriendMb.push(rgbaMbFromFile(img, rgbaCache));
    else sharedFiles.add(img);
  }
  for (const rel of [
    "characters/fae/fae.webp",
    "characters/fae/fae-poses.webp",
    "characters/maddie/maddie-poses.webp",
    "characters/sue/sue-poses.webp",
    "characters/jordan/jordan-poses.webp",
    "restoration/restoration.webp",
    "puzzles/puzzles.webp",
  ]) {
    const full = join(assetsRoot, rel);
    if (existsSync(full)) sharedFiles.add(full);
  }
  let sharedBaselineMb = fluteFriendMb.length > 0 ? Math.max(...fluteFriendMb) : 0;
  for (const file of sharedFiles) sharedBaselineMb += rgbaMbFromFile(file, rgbaCache);

  const miloPosesImg = join(assetsRoot, "characters/milo/milo-poses.webp");
  const areaFootprints: AreaFootprint[] = [];
  for (const area of Object.values(world.areas)) {
    if (area.id === "harness") continue;
    const areaDir = join(assetsRoot, "areas", area.id);
    let groundMb = 0;
    const propImages = new Set<string>();
    if (existsSync(areaDir)) {
      for (const name of readdirSync(areaDir)) {
        if (!name.endsWith(".webp") && !name.endsWith(".png")) continue;
        const full = join(areaDir, name);
        if (name.startsWith("ground")) groundMb += rgbaMbFromFile(full, rgbaCache);
        else propImages.add(full);
      }
    }
    for (const atlasRef of area.atlases) {
      const img = atlasImagePath(atlasRef);
      if (img !== null && !sharedFiles.has(img)) propImages.add(img);
    }
    let propsMb = 0;
    for (const img of propImages) propsMb += rgbaMbFromFile(img, rgbaCache);

    const entityImages = new Set<string>();
    for (const npc of area.npcs) {
      const charAtlas = world.characters[npc.id]?.atlas;
      if (charAtlas !== undefined) {
        const img = atlasImagePath(charAtlas);
        if (img !== null && !sharedFiles.has(img)) entityImages.add(img);
      }
      if (
        (npc.id === "milo" || npc.id === "hooded-kid") &&
        existsSync(miloPosesImg) &&
        !sharedFiles.has(miloPosesImg)
      ) {
        entityImages.add(miloPosesImg);
      }
    }
    const critterIds = new Set<string>(area.critters.map((c) => c.id));
    for (const den of area.recurring?.dens ?? []) {
      for (const kind of den.kinds) critterIds.add(kind);
    }
    for (const cid of critterIds) {
      const atlas = world.critters[cid]?.atlas;
      if (atlas !== undefined) {
        const img = atlasImagePath(atlas);
        if (img !== null && !sharedFiles.has(img)) entityImages.add(img);
      }
      if (cid === "hooded-kid" && existsSync(miloPosesImg) && !sharedFiles.has(miloPosesImg)) {
        entityImages.add(miloPosesImg);
      }
    }
    let entitiesMb = 0;
    for (const img of entityImages) entitiesMb += rgbaMbFromFile(img, rgbaCache);
    const areaOwnMb = groundMb + propsMb + entitiesMb;
    const totalResidentMb = areaOwnMb + sharedBaselineMb;
    if (areaOwnMb > MAX_AREA_OWN_RGBA_MB) {
      errors.push(
        `area ${area.id} decoded RGBA (${areaOwnMb.toFixed(1)} MB) ` +
          `exceeds ${MAX_AREA_OWN_RGBA_MB} MB`,
      );
    }
    if (totalResidentMb > MAX_PEAK_RESIDENT_RGBA_MB) {
      errors.push(
        `area ${area.id} total resident RGBA (${totalResidentMb.toFixed(1)} MB) exceeds ` +
          `${MAX_PEAK_RESIDENT_RGBA_MB} MB iOS ceiling`,
      );
    }
    areaFootprints.push({
      areaId: area.id,
      groundMb: Math.round(groundMb * 10) / 10,
      propsMb: Math.round(propsMb * 10) / 10,
      entitiesMb: Math.round(entitiesMb * 10) / 10,
      areaOwnMb: Math.round(areaOwnMb * 10) / 10,
      totalResidentMb: Math.round(totalResidentMb * 10) / 10,
    });
  }

  areaFootprints.sort((a, b) => b.totalResidentMb - a.totalResidentMb);
  const peakArea = areaFootprints[0] ?? {
    areaId: "none",
    groundMb: 0,
    propsMb: 0,
    entitiesMb: 0,
    areaOwnMb: 0,
    totalResidentMb: 0,
  };
  return {
    totalFiles: files.length,
    totalBytes,
    webpCount,
    pngCount,
    largestAsset,
    atlasCount,
    maxAtlasDimension,
    largestAtlas,
    totalDecodedRgbaMb: Math.round(totalDecodedRgbaMb * 10) / 10,
    oversizedAtlases,
    sharedBaselineMb: Math.round(sharedBaselineMb * 10) / 10,
    peakArea,
    topAreas: areaFootprints.slice(0, 5),
    errors,
  };
}

/** Audits production dist/ chunks (<500 kB app, <360 kB index), story asset, and zero leaks. */
export function auditProductionDist(directory = "dist"): DistAuditReport {
  const assetsDir = join(directory, "assets");
  if (!existsSync(assetsDir)) {
    return { checked: false, chunks: [], maxAppChunkBytes: 0, indexChunkBytes: 0, errors: [] };
  }
  const errors: string[] = [];
  const entries: AssetEntry[] = readdirSync(assetsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      name: entry.name,
      bytes: statSync(join(assetsDir, entry.name)).size,
    }));
  const chunks: DistChunkInfo[] = entries
    .filter((entry) => entry.name.endsWith(".js"))
    .map((entry) => ({
      name: entry.name,
      bytes: entry.bytes,
      vendor: entry.name.startsWith("vendor-"),
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const oversized = oversizedAppChunks(entries, MAX_APP_CHUNK_BYTES);
  if (oversized.length > 0) {
    errors.push(`non-vendor chunk(s) exceed 500 kB: ${oversized.join(", ")}`);
  }
  const indexChunk = chunks.find(
    // The shell is `main-*`: `index.html` and `classic.html` share it.
    (chunk) => /^(index|main)-/.test(chunk.name) && chunk.name.endsWith(".js"),
  );
  const indexChunkBytes = indexChunk?.bytes ?? 0;
  if (indexChunk !== undefined && indexChunk.bytes > MAX_INDEX_CHUNK_BYTES) {
    errors.push(
      `index chunk exceeds 360 kB: ${indexChunk.name} (${(indexChunk.bytes / 1024).toFixed(1)} kB)`,
    );
  }
  const storyChunks = bundledStoryChunks(entries);
  if (storyChunks.length > 0) {
    errors.push(`bundled story chunk(s) found: ${storyChunks.join(", ")}`);
  }
  try {
    verifyRuntimeStoryAsset(directory);
  } catch (err: unknown) {
    errors.push(err instanceof Error ? err.message : String(err));
  }
  try {
    verifyEntryStylesheets(directory, "index.html");
  } catch (err: unknown) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  const allFiles = walkFiles(directory).filter((file) =>
    file.endsWith(".js") || file.endsWith(".html") || file.endsWith(".css"),
  );
  const combinedText = allFiles.map((file) => readFileSync(file, "utf8")).join("\n");
  const forbiddenMarkers: readonly [string, string][] = [
    ["__cloverhollow", "dev hook leaked into production"],
    ["__play3d", "3D dev hook leaked into production"],
    ["[cloverhollow] state", "state logger leaked into production"],
    ["Cloverhollow sticker gallery", "UI gallery leaked into production"],
    ["QA console", "QA console leaked into production"],
  ];
  for (const [marker, reason] of forbiddenMarkers) {
    if (combinedText.includes(marker)) errors.push(reason);
  }
  if (combinedText.includes("QA save library") && combinedText.includes("golden-jordan")) {
    errors.push("QA save library leaked into production");
  }

  const maxAppChunkBytes = chunks
    .filter((chunk) => !chunk.vendor)
    .reduce((max, chunk) => Math.max(max, chunk.bytes), 0);
  return { checked: true, chunks, maxAppChunkBytes, indexChunkBytes, errors };
}

function detInt(seed: number, salt: number, bound: number): number {
  let x = (Math.imul(seed ^ 0x9e3779b9, 1664525) + Math.imul(salt + 1, 1013904223)) >>> 0;
  x ^= x >>> 16;
  return x % bound;
}

function kidReactionOffset(seed: number, turn: number, salt: number, novice: boolean): number {
  const roll = detInt(seed, turn * 97 + salt * 31, 100);
  const baseMag = novice
    ? roll < 20
      ? roll % 6
      : roll < 50
        ? 6 + (roll % 5)
        : roll < 80
          ? 11 + (roll % 5)
          : 16 + (roll % 5)
    : roll < 40
      ? roll % 4
      : roll < 75
        ? 4 + (roll % 4)
        : roll < 93
          ? 8 + (roll % 4)
          : 12 + (roll % 4);
  return (detInt(seed, turn * 53 + salt * 19, 2) === 0 ? 1 : -1) * baseMag;
}

function kidCheckFrame(
  check: CheckState,
  prev: ActionFrame,
  seed: number,
  turn: number,
  novice: boolean,
): ActionFrame {
  const offset = (salt: number): number => kidReactionOffset(seed, turn, salt, novice);
  if (check.kind === "ring") {
    const target = Math.max(1, Math.min(check.spec.ticks - 1, check.spec.targetTick + offset(1)));
    return { ...blankInput(), confirm: check.tick + 1 === target && !prev.confirm };
  }
  if (check.kind === "charge") {
    if (check.held === 0 && prev.confirm) return blankInput();
    const target = Math.max(
      1,
      Math.min(check.spec.maxTicks - 1, check.spec.targetTick + offset(2)),
    );
    return { ...blankInput(), confirm: check.held < target };
  }
  if (check.kind === "chain") {
    for (let i = 0; i < check.spec.arrivals.length; i += 1) {
      const arrival = check.spec.arrivals[i];
      if (arrival === undefined) continue;
      const delta = Math.trunc(offset(10 + i) * 0.85);
      if (check.tick + 1 === arrival + delta) {
        return { ...blankInput(), confirm: !prev.confirm };
      }
    }
    return blankInput();
  }
  if (check.kind === "catch") {
    const nextIdx = check.spec.arrivals.findIndex((arrival) => arrival > check.tick);
    if (nextIdx >= 0) {
      const arrival = check.spec.arrivals[nextIdx] ?? 0;
      const slipChance = novice ? 38 : 16;
      const slipped = detInt(seed, turn * 41 + nextIdx * 17, 100) < slipChance;
      const lead = Math.max(6, Math.floor(check.spec.travelTicks * 0.45));
      if (!slipped && arrival - check.tick <= lead) {
        const lane = check.lanes[nextIdx] ?? 1;
        return { ...blankInput(), move: { x: 0, y: lane === 0 ? -1 : lane === 2 ? 1 : 0 } };
      }
    }
    return blankInput();
  }
  if (check.kind === "lean") {
    const dead = (novice ? 28 : 12) + detInt(seed, turn * 13 + Math.floor(check.tick / 15), 10);
    const x = check.balance <= -dead ? 1 : check.balance >= dead ? -1 : 0;
    return { ...blankInput(), move: { x, y: 0 } };
  }
  if (check.kind === "trace") {
    const pt = check.path.points[check.checkpoint];
    if (pt === undefined) return blankInput();
    const dx = pt.x - check.brush.x;
    const dy = pt.y - check.brush.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = novice ? 0.56 : 0.82;
    return { ...blankInput(), move: { x: (dx / dist) * speed, y: (dy / dist) * speed } };
  }
  if (check.kind === "peekaboo") {
    const status = peekabooStatus(check);
    if (status === "safe") return { ...blankInput(), confirm: true };
    if (status === "warning") {
      const nextPeek = check.spec.peeks.find((peek) => check.tick < peek.start);
      if (nextPeek !== undefined) {
        const elapsed = check.tick - (nextPeek.start - check.spec.warningTicks);
        return { ...blankInput(), confirm: elapsed < (novice ? 16 : 11) };
      }
      return blankInput();
    }
    const curPeek = check.spec.peeks.find((p) => check.tick >= p.start && check.tick < p.end);
    if (curPeek !== undefined && check.tick < curPeek.start + (novice ? 7 : 3)) {
      return { ...blankInput(), confirm: true };
    }
    return blankInput();
  }
  if (check.kind === "echo") {
    const stride = check.spec.demoTicks + check.spec.gapTicks;
    const demoEnd = check.spec.notes * stride;
    if (check.tick < demoEnd) return blankInput();
    const afterDemo = check.tick - demoEnd;
    const pace = novice ? 22 : 16;
    if (afterDemo > 0 && afterDemo % pace === 1 && check.entered < check.sequence.length) {
      const rawNote = check.sequence[check.entered] ?? 0;
      const slip = novice && detInt(seed, turn * 37 + check.entered * 13, 100) < 20;
      const note = slip ? (rawNote + 1) % 4 : rawNote;
      const dirs = [
        { x: 0, y: -1 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
      ];
      return { ...blankInput(), move: dirs[note] ?? { x: 0, y: -1 } };
    }
    return blankInput();
  }
  if (check.kind === "which-one") {
    const shuffleEnd = check.spec.showTicks + check.spec.shuffles * check.spec.swapTicks;
    if (check.tick < shuffleEnd) return blankInput();
    const target = whichOneTargetSlot(check.hidingCup, check.swaps);
    if (check.cursor !== target) {
      return prev.move.x === 0 ? { ...blankInput(), move: { x: 1, y: 0 } } : blankInput();
    }
    return prev.confirm ? blankInput() : { ...blankInput(), confirm: true };
  }
  if (check.kind === "whack") {
    const stride = check.spec.stayTicks + check.spec.gapTicks;
    const idx = Math.floor(check.tick / stride);
    const inSlot = check.tick % stride;
    const delay = (novice ? 12 : 6) + detInt(seed, turn * 29 + idx * 7, 14);
    if (idx < check.spec.pops && inSlot === delay && check.results[idx] === "pending") {
      const slot = check.slots[idx];
      if (slot === "middle") return { ...blankInput(), confirm: true };
      if (slot === "up") return { ...blankInput(), move: { x: 0, y: -1 } };
      if (slot === "right") return { ...blankInput(), move: { x: 1, y: 0 } };
      if (slot === "down") return { ...blankInput(), move: { x: 0, y: 1 } };
      if (slot === "left") return { ...blankInput(), move: { x: -1, y: 0 } };
    }
    return blankInput();
  }
  if (check.turns < check.spec.spinsNeeded) {
    if (check.tick % (novice ? 6 : 4) !== 0) return blankInput();
    const sector = check.lastSector < 0 ? 0 : (check.lastSector + 1) % 4;
    const dirs = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ];
    return { ...blankInput(), move: dirs[sector] ?? { x: 0, y: -1 } };
  }
  const target = Math.max(1, Math.min(check.spec.snagTicks - 1, check.spec.targetTick + offset(5)));
  return { ...blankInput(), confirm: check.snagTick + 1 === target && !prev.confirm };
}

function playBattleReal(
  world: World,
  initial: State,
  partyLen: number,
  gentleTiming: boolean,
  seed: number,
  novice: boolean,
  useSnacks: boolean,
): { won: boolean; turns: number } {
  let state = initial;
  let won = false;
  let turns = 0;
  for (let tick = 0; tick < 9000 && state.battle !== null; tick += 1) {
    const battle = state.battle;
    turns = Math.max(turns, battle.turn);
    let frame: ActionFrame = blankInput();
    if (battle.phase === "check" && battle.check !== null) {
      frame = kidCheckFrame(battle.check, state.previousInput, seed, battle.turn, novice);
    } else if (battle.phase === "command") {
      const cmds = battleCommands(world, state);
      const talkIdx = cmds.findIndex((c) => c.id === "talk" && !c.disabled);
      const snackIdx = cmds.findIndex((c) => c.id === "snack" && !c.disabled);
      const recoverIdx = cmds.findIndex((c) => c.id === "recover" && !c.disabled);
      const feelingIdx = cmds.findIndex(
        (c) => c.feeling !== null && !c.disabled && c.id !== "run",
      );
      const primaryIdx = cmds.findIndex(
        (c) => !c.disabled && c.id !== "run" && c.id !== "recover" && c.id !== "snack",
      );
      if (talkIdx >= 0) {
        frame = { ...blankInput(), choose: talkIdx, confirm: !state.previousInput.confirm };
      } else if (useSnacks && battle.energy <= 2 && snackIdx >= 0) {
        frame = { ...blankInput(), choose: snackIdx, confirm: !state.previousInput.confirm };
      } else if (useSnacks && battle.energy <= 1 && recoverIdx >= 0) {
        frame = { ...blankInput(), choose: recoverIdx, confirm: !state.previousInput.confirm };
      } else if (
        (battle.sparkle ?? 0) >= world.battle.together.chargeMax &&
        partyLen >= 2 &&
        !novice
      ) {
        frame = { ...blankInput(), cancel: !state.previousInput.cancel };
      } else {
        const pick =
          !novice && feelingIdx >= 0 ? feelingIdx : primaryIdx >= 0 ? primaryIdx : 0;
        frame = { ...blankInput(), choose: pick, confirm: !state.previousInput.confirm };
      }
    } else if (battle.phase === "talk" && battle.talk !== undefined && battle.talk !== null) {
      frame =
        battle.talk.choices.length > 0
          ? { ...blankInput(), choose: 0 }
          : { ...blankInput(), confirm: !state.previousInput.confirm };
    } else {
      if (battle.phase === "reward") won = true;
      frame = { ...blankInput(), confirm: !state.previousInput.confirm };
    }
    state = step(world, state, frame, { gentleTiming, textSpeed: "instant" }).state;
  }
  return { won, turns };
}

function partyForLevel(level: number): string[] {
  if (level >= 5) return ["maddie", "sue", "jordan"];
  if (level >= 3) return ["maddie", "sue"];
  return ["maddie"];
}

function makeBattleState(
  world: World,
  critterId: string,
  level: number,
  seed: number,
  snacks: number,
  baseCache?: Map<string, State>,
): { state: State; partyLen: number } {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${critterId}`);
  const xp = world.levels.thresholds[Math.max(0, level - 1)] ?? 0;
  const party = partyForLevel(level);
  const key = `${party.length}:${seed}`;
  const cached = baseCache?.get(key);
  const base =
    cached ??
    createState(
      world,
      {
        area: "plaza",
        spawn: "fountain",
        seed,
        party,
        variables: {
          ...(level >= 3 ? { sue_joined: true } : {}),
          ...(level >= 5 ? { jordan_joined: true } : {}),
        },
      },
      seed,
    );
  if (cached === undefined) baseCache?.set(key, base);
  const prepared: State = {
    ...base,
    xp,
    snacks,
    party: base.party.map((member) => ({ ...member, xp })),
  };
  return {
    state: {
      ...prepared,
      battle: startBattle(world, prepared, critter, undefined, prepared.player, "instant"),
    },
    partyLen: party.length,
  };
}

function summarizeRuns(runs: { won: boolean; turns: number }[]): {
  winRate: number;
  avgTurns: number;
  maxTurns: number;
} {
  const wins = runs.filter((r) => r.won).length;
  const avg = runs.reduce((sum, r) => sum + r.turns, 0) / runs.length;
  const max = Math.max(...runs.map((r) => r.turns));
  return {
    winRate: Math.round((wins / runs.length) * 1000) / 1000,
    avgTurns: Math.round(avg * 10) / 10,
    maxTurns: max,
  };
}

/** Runs real `step()` battle simulations across all 29 critters, 8 formations, and Levels 1-15. */
export function auditBattleEnvelopes(world: World): BattleBalanceReport {
  const errors: string[] = [];
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const baseCache = new Map<string, State>();
  const encounters: EncounterEnvelope[] = [];

  for (const [id, critter] of Object.entries(world.critters)) {
    const kind: EncounterEnvelope["kind"] =
      id === "hooded-kid"
        ? "finale"
        : critter.windUp !== null || critter.talk !== null
          ? "mini-boss"
          : "critter";
    const stdRuns = seeds.map((seed) => {
      const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, false, seed, false, true);
    });
    const genRuns = seeds.map((seed) => {
      const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, true, seed, false, true);
    });
    const std = summarizeRuns(stdRuns);
    const gen = summarizeRuns(genRuns);
    const maxAvgAllowed = kind === "critter" ? 9 : 12;
    if (std.winRate < 0.75) {
      errors.push(`${id}: standard win rate ${(std.winRate * 100).toFixed(0)}% < 75%`);
    }
    if (gen.winRate < 0.9 || gen.winRate < std.winRate) {
      errors.push(
        `${id}: gentle win rate ${(gen.winRate * 100).toFixed(0)}% below 90% or standard`,
      );
    }
    if (std.avgTurns < 2 || std.avgTurns > maxAvgAllowed || std.maxTurns > 14) {
      errors.push(`${id}: standard turns avg=${std.avgTurns} max=${std.maxTurns} out of envelope`);
    }
    if (gen.avgTurns < 2 || gen.avgTurns > maxAvgAllowed || gen.maxTurns > 14) {
      errors.push(`${id}: gentle turns avg=${gen.avgTurns} max=${gen.maxTurns} out of envelope`);
    }
    encounters.push({
      id,
      level: critter.level,
      kind,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
      standardMaxTurns: std.maxTurns,
      gentleMaxTurns: gen.maxTurns,
    });
  }

  const formations: EncounterEnvelope[] = [];
  const formationParty = ["maddie", "sue", "jordan"];
  const formationBases = new Map<number, State>(
    seeds.slice(0, 6).map((seed) => [
      seed,
      createState(
        world,
        {
          area: "plaza",
          spawn: "fountain",
          seed,
          party: formationParty,
          variables: { sue_joined: true, jordan_joined: true },
        },
        seed,
      ),
    ]),
  );
  for (const form of BIOME_FORMATIONS) {
    const avgLevel = Math.round(
      form.critterIds.reduce((sum, cid) => sum + (world.critters[cid]?.level ?? 5), 0) /
        form.critterIds.length,
    );
    const xp = world.levels.thresholds[Math.max(0, avgLevel - 1)] ?? 0;
    const runMode = (gentle: boolean) =>
      seeds.slice(0, 6).map((seed) => {
        const base = formationBases.get(seed);
        if (base === undefined) throw new Error(`Missing cached formation base for seed ${seed}`);
        const prepared: State = {
          ...base,
          xp,
          snacks: 2,
          party: base.party.map((member) => ({ ...member, xp })),
        };
        const battle = startFormationBattle(world, prepared, form.id, "instant");
        return playBattleReal(
          world,
          { ...prepared, battle },
          formationParty.length,
          gentle,
          seed,
          false,
          true,
        );
      });
    const std = summarizeRuns(runMode(false));
    const gen = summarizeRuns(runMode(true));
    if (std.winRate < 0.8 || gen.winRate < 0.9) {
      errors.push(`formation ${form.id}: win rate std=${std.winRate} gentle=${gen.winRate}`);
    }
    // 3-foe formations with 20/75/5 RNG (fewer guaranteed Greats) can average up to ~11 turns.
    if (std.avgTurns > 12 || gen.avgTurns > 12) {
      errors.push(`formation ${form.id}: avg turns std=${std.avgTurns} gentle=${gen.avgTurns}`);
    }
    formations.push({
      id: form.id,
      level: avgLevel,
      kind: "formation",
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
      standardMaxTurns: std.maxTurns,
      gentleMaxTurns: gen.maxTurns,
    });
  }

  // Levels 1 to 15 smooth scaling audit (both Standard and Gentle Timing).
  const levelScaling: LevelScalingPoint[] = [];
  let prevPower = 0;
  for (let level = 1; level <= 15; level += 1) {
    const stats = statsForCommand(world.levels, "soothe", level);
    if (stats.power <= prevPower) {
      errors.push(`level ${level}: soothe power ${stats.power} did not rise past ${prevPower}`);
    }
    prevPower = stats.power;
    const critterId =
      level <= 2
        ? "fountain-frog"
        : level <= 4
          ? "raccoon"
          : level <= 5
            ? "lifeguard"
            : level <= 7
              ? "arcade-keeper"
              : "hooded-kid";
    const stdRuns = seeds.slice(0, 6).map((seed) => {
      const { state, partyLen } = makeBattleState(world, critterId, level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, false, seed, false, true);
    });
    const genRuns = seeds.slice(0, 6).map((seed) => {
      const { state, partyLen } = makeBattleState(world, critterId, level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, true, seed, false, true);
    });
    const std = summarizeRuns(stdRuns);
    const gen = summarizeRuns(genRuns);
    if (std.winRate < 0.75 || gen.winRate < 0.9) {
      errors.push(
        `level ${level} (${critterId}): win rate std=${std.winRate} gentle=${gen.winRate}`,
      );
    }
    levelScaling.push({
      level,
      critterId,
      soothePower: stats.power,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
    });
  }

  // Younger/novice 8-year-old zero-snack stress probe proving Gentle Timing provides real relief.
  const gentleReliefChecks: BattleBalanceReport["gentleReliefChecks"] = [];
  for (const id of ["pup", "lifeguard", "moon-owl"]) {
    const critter = world.critters[id];
    if (critter === undefined) continue;
    const std = summarizeRuns(
      seeds.map((seed) => {
        const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 0, baseCache);
        return playBattleReal(world, state, partyLen, false, seed, true, false);
      }),
    );
    const gen = summarizeRuns(
      seeds.map((seed) => {
        const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 0, baseCache);
        return playBattleReal(world, state, partyLen, true, seed, true, false);
      }),
    );
    if (gen.winRate < std.winRate || gen.avgTurns > std.avgTurns + 0.3) {
      errors.push(
        `gentle relief regression on ${id}: std=(${std.winRate},${std.avgTurns}t) ` +
          `gentle=(${gen.winRate},${gen.avgTurns}t)`,
      );
    }
    gentleReliefChecks.push({
      id,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
    });
  }

  return { encounters, formations, levelScaling, gentleReliefChecks, errors };
}

/** Audits CSS reduced-motion guards, isReducedMotionActive wiring, TextSpeed, and Gentle Timing. */
export function auditAccessibilityContracts(world: World): AccessibilityAuditReport {
  const errors: string[] = [];
  const cssFiles = readdirSync("src/ui")
    .filter((file) => file.endsWith(".css"))
    .sort();
  for (const file of cssFiles) {
    const source = readFileSync(join("src/ui", file), "utf8");
    const hasMotion = /@keyframes|animation\s*:|transition\s*:/.test(source);
    const hasGuard = /prefers-reduced-motion|data-reduced-motion/.test(source);
    if (hasMotion && !hasGuard) {
      errors.push(`src/ui/${file}: has animation/transition without reduced-motion guard`);
    }
  }

  for (const file of ["src/main.ts", "src/render/view.ts", "src/platform/haptics.ts"]) {
    const source = readFileSync(file, "utf8");
    if (!source.includes("isReducedMotionActive")) {
      errors.push(`${file}: missing isReducedMotionActive() wiring`);
    }
  }

  // Verify TextSpeed strictly orders reveal speed: cozy < brisk < instant.
  const cozyStep = revealCharacters(world, "cozy", 0, 80);
  const briskStep = revealCharacters(world, "brisk", 0, 80);
  const instantStep = revealCharacters(world, "instant", 0, 80);
  if (!(cozyStep > 0 && briskStep > cozyStep && instantStep === 80)) {
    errors.push(
      `TextSpeed reveal mismatch: cozy=${cozyStep} brisk=${briskStep} instant=${instantStep}`,
    );
  }

  // Verify Gentle Timing covers every single one of the 11 battle check kinds cleanly.
  const sampleSpecs: CheckSpec[] = [
    world.battle.commands.soothe.check,
    ...(Object.values(world.party)
      .map((member) => member.command?.check)
      .filter((spec): spec is CheckSpec => spec !== undefined)),
    ...Object.values(world.critters).flatMap((critter) =>
      critter.burst.big !== undefined
        ? [critter.burst.check, critter.burst.big]
        : [critter.burst.check],
    ),
    ...BIOME_FORMATIONS.flatMap((form) =>
      form.signatureBurst !== undefined ? [form.signatureBurst] : [],
    ),
    {
      kind: "whack",
      pops: 5,
      stayTicks: 30,
      gapTicks: 10,
    },
    {
      kind: "spin-snag",
      spinsNeeded: 6,
      spinTicks: 140,
      snagTicks: 60,
      targetTick: 34,
      greatWindow: 5,
      goodWindow: 11,
    },
  ];
  const seenKinds = new Set<CheckSpec["kind"]>();
  for (const spec of sampleSpecs) {
    seenKinds.add(spec.kind);
    const gentle = gentleCheckSpec(spec);
    if (gentle.kind !== spec.kind) {
      errors.push(`gentleCheckSpec changed kind ${spec.kind} -> ${gentle.kind}`);
    }
  }
  const requiredKinds: CheckSpec["kind"][] = [
    "ring",
    "charge",
    "chain",
    "catch",
    "lean",
    "trace",
    "peekaboo",
    "echo",
    "which-one",
    "whack",
    "spin-snag",
  ];
  for (const kind of requiredKinds) {
    if (!seenKinds.has(kind)) errors.push(`missing battle check kind coverage: ${kind}`);
  }

  // Verify Gentle Timing affects all 7 minigames cleanly.
  const minigamesVerified: string[] = [];
  if (clawReach(world.arcade.claw, true) <= clawReach(world.arcade.claw, false)) {
    errors.push("claw: Gentle Timing did not widen claw reach");
  } else minigamesVerified.push("claw");
  const cookDishes = ["nuggets", "mac"] as const;
  const cookWider = cookDishes.every(
    (dish) =>
      cookGoldenHalf(world.arcade.cook, dish, true) >
      cookGoldenHalf(world.arcade.cook, dish, false),
  );
  if (!cookWider) errors.push("cook: Gentle Timing did not widen golden window");
  else minigamesVerified.push("cook");

  const baseFixture = { area: "arcade", spawn: "door", seed: 1 };
  const baseState = { ...createState(world, baseFixture, 1), coins: 100 };
  const tacoStd = openArcade(world, baseState, "taco", 0, false).arcade;
  const tacoGen = openArcade(world, baseState, "taco", 0, true).arcade;
  if (
    tacoShiftTicks(world.arcade.taco, true) > tacoShiftTicks(world.arcade.taco, false) &&
    tacoStd?.game === "taco" &&
    tacoGen?.game === "taco" &&
    tacoView(world, tacoGen, true).timeLeft > tacoView(world, tacoStd, false).timeLeft
  ) {
    minigamesVerified.push("taco");
  } else {
    errors.push("taco: Gentle Timing did not extend order time");
  }
  for (const [id, file] of [
    ["skee", "src/core/skee.ts"],
    ["mole", "src/core/mole.ts"],
    ["comet", "src/core/comet.ts"],
    ["fish", "src/core/fish.ts"],
  ] as const) {
    const src = readFileSync(file, "utf8");
    if (!src.includes("gentleTiming")) {
      errors.push(`${id}: missing gentleTiming support in ${file}`);
    } else minigamesVerified.push(id);
  }

  return {
    cssFilesChecked: cssFiles.length,
    checkKindsVerified: [...seenKinds].sort(),
    minigamesVerified,
    errors,
  };
}

function containsInkReturn(node: unknown): boolean {
  if (node === "~ret") return true;
  if (Array.isArray(node)) return node.some(containsInkReturn);
  if (isRecord(node)) return Object.values(node).some(containsInkReturn);
  return false;
}

function visitCutsceneSteps(steps: readonly CutsceneStep[], onKnot: (knot: string) => void): void {
  for (const item of steps) {
    if (item.type === "sayKnot") onKnot(item.knot);
    else if (item.type === "parallel") visitCutsceneSteps(item.steps, onKnot);
  }
}

const ALLOWED_MILO_KNOTS = new Set<string>([
  // Ordinary unspoiled classmate appearances (§1.2 explicitly permits meeting Milo before reveal)
  "milo",
  "milo_loft_door",
  "park_sign",
  "milo_foreshadow_plaza",
  "milo_foreshadow_school",
  // Finale reveal & post-finale knots (strictly gated by milo_revealed or finale ending)
  "kid_talk_3",
  "milo_calm",
  "tree_ending",
  "morning_start",
  "morning_door",
  "morning_milo",
  "mom_morning",
  "front_door_morning",
  "front_door_morning_notice",
  "festival_milo",
  "festival_toast",
  "milo_loft_talk",
  "h2h_sanctuary_encore",
]);

const MILO_NAME_RE = /\bmilo\b/i;

/** Audits Ink knots, story tags, connections, nav quality, QA saves, and §1.2 Milo secrecy. */
export function auditStoryAndWorld(world: World): StoryWorldAuditReport {
  const errors: string[] = [];
  const checkKnot = (where: string, knot: string | undefined): void => {
    if (knot === undefined || knot.length === 0) return;
    const rootKnot = knot.split(".")[0] ?? knot;
    if (!storyHasKnot(world.story, rootKnot)) {
      errors.push(`missing Ink knot "${knot}" referenced by ${where}`);
    }
  };

  let playableAreas = 0;
  for (const [id, area] of Object.entries(world.areas)) {
    if (id !== "harness") {
      playableAreas += 1;
      errors.push(...propDrawingErrors(area).map((e) => `area:${id} ${e}`));
      errors.push(...propBlockerErrors(area).map((e) => `area:${id} ${e}`));
      const hidden = hiddenPositions(area, world.tunables.playerRadius);
      if (hidden.length > 0) errors.push(`area:${id} has ${hidden.length} hidden position(s)`);
    }
    for (const inter of area.interactables) {
      checkKnot(`area:${id}:interactable:${inter.id}`, inter.knot);
    }
    for (const npc of area.npcs) checkKnot(`area:${id}:npc:${npc.id}`, npc.knot);
    for (const glow of area.glows) checkKnot(`area:${id}:glow:${glow.id}`, glow.knot);
    for (const trigger of area.triggers) {
      checkKnot(`area:${id}:trigger:${trigger.id}`, trigger.requires?.knot);
    }
  }
  for (const [id, critter] of Object.entries(world.critters)) {
    checkKnot(`critter:${id}:calmKnot`, critter.calmKnot);
    if (critter.talk !== null) {
      for (const knot of critter.talk.knots) checkKnot(`critter:${id}:talk`, knot);
    }
  }
  for (const [id, cutscene] of Object.entries(world.cutscenes)) {
    visitCutsceneSteps(cutscene.steps, (knot) => checkKnot(`cutscene:${id}`, knot));
  }
  for (const h2h of HEART_TO_HEARTS) checkKnot(`h2h:${h2h.id}`, h2h.knot);
  for (const coreKnot of ["on_calm", "journal", "flute", "morning_start"]) {
    checkKnot(`core:${coreKnot}`, coreKnot);
  }

  errors.push(
    ...areaConnectionErrors(world.areas, world.tunables, world.critters, world.party),
    ...navigationQualityErrors(world.areas, world.tunables),
    ...storyTagErrors(
      storyTags(world.story),
      world.areas,
      Object.fromEntries(world.arcade.counter.prizes.map((p) => [p.prize, p.price])),
      Object.fromEntries(world.treats.map((t) => [t.id, t.price])),
    ),
    ...endingContentErrors(world.story, world.areas),
  );

  const freshInk = createInkState(world.story, 1);
  errors.push(...miloArcIntegrityErrors(world.story, freshInk));

  // Verify post-reveal Milo appearances stay strictly gated on `milo_revealed`.
  const miloLoftNpc = world.areas["milo-house"]?.npcs.find((n) => n.knot === "milo_loft_talk");
  if (miloLoftNpc?.visibleWhile !== "milo_revealed") {
    errors.push("milo-house: milo_loft_talk NPC must be gated on visibleWhile=milo_revealed");
  }
  const festivalMiloNpc = world.areas.sanctuary?.npcs.find((n) => n.knot === "festival_milo");
  if (festivalMiloNpc?.visibleWhile !== "milo_revealed") {
    errors.push("sanctuary: festival_milo NPC must be gated on visibleWhile=milo_revealed");
  }

  // Bounded pre-reveal Milo secrecy scan across every non-function dialogue knot.
  const root = world.story.root;
  const defs = Array.isArray(root) ? root[root.length - 1] : null;
  const dialogueKnots = isRecord(defs)
    ? Object.entries(defs)
        .filter(([key, val]) => key !== "global decl" && !containsInkReturn(val))
        .map(([key]) => key)
    : [];
  const preRevealKnots = dialogueKnots.filter((knot) => !ALLOWED_MILO_KNOTS.has(knot));
  const latePreRevealInk = setInkVariables(freshInk, {
    sue_joined: true,
    jordan_joined: true,
    has_lantern: true,
    has_lasso: true,
    has_flute: true,
    story_time: false,
    saw_hood: true,
    milo_revealed: false,
  });
  for (const [label, ink] of [
    ["fresh", freshInk],
    ["late-pre-reveal", latePreRevealInk],
  ] as const) {
    for (const knot of preRevealKnots) {
      let budget = 60;
      const visit = (
        res: ReturnType<typeof runInk>,
        path: string,
        choiceDepth: number,
        stepCount: number,
      ): void => {
        if (budget <= 0 || stepCount > 30) return;
        budget -= 1;
        if (res.line !== null && MILO_NAME_RE.test(res.line.text)) {
          errors.push(`§1.2 Milo secrecy (${label}) ${path}: "${res.line.text}"`);
        }
        for (const choice of res.choices) {
          if (MILO_NAME_RE.test(choice)) {
            errors.push(`§1.2 Milo secrecy (${label}) ${path} choice: "${choice}"`);
          }
        }
        if (res.ended) return;
        if (res.choices.length > 0) {
          if (choiceDepth >= 2) return;
          for (let i = 0; i < res.choices.length; i += 1) {
            visit(
              runInk(world.story, res.ink, { type: "choose", index: i }),
              `${path}[${i}]`,
              choiceDepth + 1,
              stepCount + 1,
            );
          }
          return;
        }
        visit(runInk(world.story, res.ink, { type: "next" }), path, choiceDepth, stepCount + 1);
      };
      visit(runInk(world.story, ink, { type: "start", knot }), knot, 0, 0);
    }
  }

  // Verify every QA save pack in content/qa/saves.json parses cleanly through parseSave().
  let qaPacksVerified = 0;
  const manifestRaw: unknown = JSON.parse(readFileSync("content/qa/saves.json", "utf8"));
  const freshState = createState(world, { area: "bedroom", spawn: "bed", seed: 1 }, 1);
  if (!Array.isArray(manifestRaw) || manifestRaw.length === 0) {
    errors.push("content/qa/saves.json must be a non-empty manifest array");
  } else {
    for (const entry of manifestRaw) {
      if (!isRecord(entry) || typeof entry.id !== "string") {
        errors.push("invalid entry in content/qa/saves.json");
        continue;
      }
      const packPath = join("content/qa/saves", `${entry.id}.json`);
      if (!existsSync(packPath)) {
        errors.push(`missing QA save file ${packPath}`);
        continue;
      }
      const parsed = parseSave(readFileSync(packPath, "utf8"), freshState);
      if (parsed === null) {
        errors.push(`QA save ${packPath} failed parseSave()`);
      } else {
        qaPacksVerified += 1;
      }
    }
  }

  return {
    playableAreas,
    dialogueKnotsChecked: preRevealKnots.length,
    qaPacksVerified,
    errors,
  };
}

function atlasHasFrame(atlasRef: string, frame: string): boolean {
  const jsonPath = join("public", atlasRef);
  if (!existsSync(jsonPath)) return false;
  const parsed: unknown = JSON.parse(readFileSync(jsonPath, "utf8"));
  if (!isRecord(parsed) || !isRecord(parsed.frames)) return false;
  return Object.hasOwn(parsed.frames, frame);
}

/** Audits Wave 3 & Phase 8 cross-track cohesion: 40 OST, stingers, footsteps, bosses, weather. */
export function auditCrossTrackCohesion(world: World): CrossTrackCohesionReport {
  const errors: string[] = [];

  // 1. Complete 40-track OST + 5 dramatic cutscene stingers + 7 organic surface footsteps (E25).
  if (jukeboxTracks.length < 40) {
    errors.push(`expected >= 40 jukeboxTracks, found ${jukeboxTracks.length}`);
  }
  if (JUKEBOX_ALBUM.length !== jukeboxTracks.length) {
    errors.push(
      `JUKEBOX_ALBUM (${JUKEBOX_ALBUM.length}) != jukeboxTracks (${jukeboxTracks.length})`,
    );
  }
  for (const track of jukeboxTracks) {
    if (scores[track] === undefined) errors.push(`missing score for OST track "${track}"`);
    if (TRACK_SCALES[track] === undefined) errors.push(`missing scale for OST track "${track}"`);
    const title = trackTitles[track];
    if (title === undefined || title.trim().length === 0) {
      errors.push(`missing title for OST track "${track}"`);
    } else if (MILO_NAME_RE.test(title)) {
      errors.push(`§1.2 Milo secrecy violation in OST track title "${title}"`);
    }
  }
  for (const entry of JUKEBOX_ALBUM) {
    const regionViolates = entry.track !== "loft" && MILO_NAME_RE.test(entry.region);
    if (MILO_NAME_RE.test(entry.title) || regionViolates || MILO_NAME_RE.test(entry.mood)) {
      errors.push(`§1.2 Milo secrecy violation in JUKEBOX_ALBUM entry "${entry.track}"`);
    }
  }

  let stingersVerified = 0;
  for (const id of STINGER_CUES) {
    const arrangement = STINGER_ARRANGEMENTS[id];
    const recipe = stingerCueRecipes[id];
    if (arrangement === undefined || arrangement.notes.length === 0) {
      errors.push(`missing or empty stinger arrangement for "${id}"`);
    } else if (recipe === undefined || recipe.length === 0) {
      errors.push(`missing or empty stinger fallback recipe for "${id}"`);
    } else {
      stingersVerified += 1;
    }
  }
  if (stingersVerified < 5) {
    errors.push(`expected >= 5 cutscene stingers, verified ${stingersVerified}`);
  }

  let footstepSurfacesVerified = 0;
  for (const surface of FOOTSTEP_SURFACES) {
    const cue: FootstepCue = `footstep-${surface}`;
    const recipe = footstepCueRecipes[cue];
    const clipPath = join("public", FOOTSTEP_CLIP_PATHS[surface]);
    if (recipe.length === 0) {
      errors.push(`empty procedural footstep recipe for "${surface}"`);
    } else if (!existsSync(clipPath) || statSync(clipPath).size <= 0) {
      errors.push(`missing or empty organic footstep clip: ${clipPath}`);
    } else {
      footstepSurfacesVerified += 1;
    }
  }

  // 2. Mini-boss Phase-2 signature checks, boss portraits, and multi-foe formations (E23/E21).
  const seenBossProfiles = new Set<string>();
  let bossPhase2Verified = 0;
  const bossSpeakers: Readonly<Record<string, string>> = {
    gull: "Grumpy Gull",
    "arcade-keeper": "Mr. Pip",
    "gym-pup": "Coach Ash",
    "art-teacher": "Ms. Rowan",
    "lodge-keeper": "Mrs. Flurry",
    lifeguard: "Ms. Coral",
    principal: "Mr. Bell",
    "taco-chef": "Chef Mateo",
    "hooded-kid": "Hooded Kid",
    "moon-owl": "Starey Owl",
  };
  for (const profile of Object.values(BOSS_PHASE2_PROFILES)) {
    if (seenBossProfiles.has(profile.id)) continue;
    seenBossProfiles.add(profile.id);
    if (world.critters[profile.id] === undefined) {
      errors.push(`BOSS_PHASE2_PROFILES references unknown critter "${profile.id}"`);
      continue;
    }
    if (profile.signatureCheck === undefined) {
      errors.push(`boss "${profile.id}" missing Phase-2 signatureCheck`);
      continue;
    }
    const gentle = gentleCheckSpec(profile.signatureCheck);
    if (gentle.kind !== profile.signatureCheck.kind) {
      errors.push(`boss "${profile.id}" Phase-2 gentleCheckSpec mutated kind`);
      continue;
    }
    const speaker = bossSpeakers[profile.id] ?? profile.bossName;
    const portrait = speakerPortraitSource(world, speaker, "neutral");
    if (portrait === null) {
      errors.push(`boss "${profile.id}" (${speaker}) failed portrait resolution`);
      continue;
    }
    if (!atlasHasFrame(portrait.atlas, portrait.frame)) {
      errors.push(
        `boss "${profile.id}" portrait frame "${portrait.frame}" missing in ${portrait.atlas}`,
      );
      continue;
    }
    bossPhase2Verified += 1;
  }

  // 2b. Full-cast 5-expression bust portraits & Milo 6-pose sheet (E21 Art Wave D).
  let expressionPortraitsVerified = 0;
  for (const castId of EXPRESSION_CAST_IDS) {
    const atlas = expressionAtlasForCast(castId);
    for (const expr of PORTRAIT_EXPRESSIONS) {
      const frame = `${castId}_${expr}`;
      if (!atlasHasFrame(atlas, frame)) {
        errors.push(`expression portrait frame "${frame}" missing in ${atlas}`);
      } else {
        expressionPortraitsVerified += 1;
      }
    }
  }
  const miloPoseAtlas = "assets/characters/milo/milo-poses.json";
  const expectedMiloPoses = [
    "pose_sit_01",
    "pose_cheer_01",
    "pose_shock_01",
    "pose_sketch_01",
    "pose_shy_wave_01",
    "pose_hood_down_01",
  ] as const;
  let miloPosesVerified = 0;
  for (const frame of expectedMiloPoses) {
    if (!atlasHasFrame(miloPoseAtlas, frame)) {
      errors.push(`Milo pose frame "${frame}" missing in ${miloPoseAtlas}`);
    } else {
      miloPosesVerified += 1;
    }
  }

  // 2c. Cloverhollow Playground, Bay/Pass world life, and 3 East Road spatial puzzles (E26).
  let playgroundAreasVerified = 0;
  for (const areaId of ["playground", "bay", "pass"] as const) {
    const spots = world.areas[areaId]?.playground;
    if (spots === undefined || spots.length === 0) {
      errors.push(`area "${areaId}" missing playground/world-life spots`);
    } else {
      playgroundAreasVerified += 1;
    }
  }
  let eastRoadPuzzlesVerified = 0;
  for (const areaId of ["lane", "crossing", "boardwalk"] as const) {
    const puzzle = world.areas[areaId]?.puzzles;
    if (puzzle === undefined) {
      errors.push(`East Road area "${areaId}" missing spatial puzzle config`);
    } else {
      eastRoadPuzzlesVerified += 1;
    }
  }

  // 2d. Celebratory "New Discovery!" tool & feature cards across all 3 input modes (E27).
  let discoveriesVerified = 0;
  for (const id of DISCOVERY_IDS) {
    const kb = resolveDiscoveryControl(id, { inputMode: "keyboard", touchActive: false });
    const pad = resolveDiscoveryControl(id, { inputMode: "gamepad", touchActive: false });
    const touch = resolveDiscoveryControl(id, { inputMode: "keyboard", touchActive: true });
    if (
      kb.instruction.length === 0 ||
      pad.instruction.length === 0 ||
      touch.instruction.length === 0
    ) {
      errors.push(`discovery card "${id}" missing adaptive control copy`);
    } else {
      discoveriesVerified += 1;
    }
  }

  // 2e. "Ask Maddie" & Guiding Golden Butterfly pure BFS wayfinder across story chapters (E28).
  type WayfinderProbe = readonly [
    string,
    { area: string; spawn: string; variables?: Record<string, boolean> },
  ];
  const wayfinderFixtures: readonly WayfinderProbe[] = [
    ["bedroom-start", { area: "bedroom", spawn: "bed" }],
    ["plaza-chapter1", { area: "plaza", spawn: "front-door" }],
    ["park-post-pass", { area: "park", spawn: "plaza-path", variables: { hall_pass: true } }],
    [
      "sanctuary-post-finale",
      {
        area: "sanctuary",
        spawn: "entrance",
        variables: { milo_revealed: true, seal_open: true },
      },
    ],
  ];
  let wayfinderStagesVerified = 0;
  for (const [label, spec] of wayfinderFixtures) {
    const st = createState(world, { ...spec, seed: 1 }, 1);
    const guide = resolveWayfinder(world, st);
    if (!guide.reachable || guide.maddieHint.trim().length === 0) {
      errors.push(`wayfinder stage "${label}" failed to resolve a reachable hint`);
    } else if (spec.variables?.milo_revealed !== true && MILO_NAME_RE.test(guide.maddieHint)) {
      errors.push(
        `§1.2 Milo secrecy violation in wayfinder hint (${label}): "${guide.maddieHint}"`,
      );
    } else {
      wayfinderStagesVerified += 1;
    }
  }

  let formationsVerified = 0;
  for (const form of BIOME_FORMATIONS) {
    if (world.areas[form.area] === undefined) {
      errors.push(`formation "${form.id}" references unknown area "${form.area}"`);
      continue;
    }
    const missingCritter = form.critterIds.find((cid) => world.critters[cid] === undefined);
    if (missingCritter !== undefined) {
      errors.push(`formation "${form.id}" references unknown critter "${missingCritter}"`);
      continue;
    }
    formationsVerified += 1;
  }
  if (formationsVerified < 30) {
    errors.push(`expected >= 30 biome formations, verified ${formationsVerified}`);
  }

  // 2f. Full-world 16-boss Dream Memory Shrine & 32 spatial puzzle contract.
  let encoreBossesVerified = 0;
  const encoreBosses = world.encore?.bosses ?? [];
  const seenEncoreTrophies = new Set<string>();
  for (const boss of encoreBosses) {
    if (world.critters[boss.critterId] === undefined) {
      errors.push(`encore boss "${boss.critterId}" missing in world.critters`);
      continue;
    }
    if (seenEncoreTrophies.has(boss.trophyId)) {
      errors.push(`duplicate encore trophyId "${boss.trophyId}"`);
      continue;
    }
    seenEncoreTrophies.add(boss.trophyId);
    if (
      MILO_NAME_RE.test(boss.title) ||
      MILO_NAME_RE.test(boss.blurb) ||
      MILO_NAME_RE.test(boss.encoreIntro)
    ) {
      errors.push(`§1.2 Milo secrecy violation in encore boss "${boss.critterId}"`);
      continue;
    }
    encoreBossesVerified += 1;
  }
  if (encoreBossesVerified !== 16 || BOSS_SET_PIECES.length !== 16) {
    errors.push(
      `expected 16 encore bosses & BOSS_SET_PIECES, ` +
        `got ${encoreBossesVerified}/${BOSS_SET_PIECES.length}`,
    );
  }

  let spatialPuzzlesVerified = 0;
  for (const area of Object.values(world.areas)) {
    if (area.id === "harness") continue;
    spatialPuzzlesVerified += area.puzzles?.goals?.length ?? 0;
  }
  if (spatialPuzzlesVerified < 32) {
    errors.push(
      `expected >= 32 spatial puzzle goals across playable areas, got ${spatialPuzzlesVerified}`,
    );
  }

  // 3. Dynamic Cozy Weather mechanical synergies (E22: Fishing, Garden, Battle).
  const weatherSynergiesVerified: string[] = [];
  const fishSun = fishWeatherBonus("bay", 0, "sunshower");
  const fishClear = fishWeatherBonus("bay", 0, "clear");
  const fishIndoor = fishWeatherBonus("bedroom", 0, "sunshower");
  if (
    fishSun.fishBiteBonus > 0 &&
    fishSun.rareWeightMultiplier > 1 &&
    fishClear.fishBiteBonus === 0 &&
    fishIndoor.kind === "clear"
  ) {
    weatherSynergiesVerified.push("fishing");
  } else {
    errors.push("weather synergy regression in fishing (fishWeatherBonus)");
  }

  const dewSun = gardenDewBonusForWeather(0, "sunshower");
  const dewClear = gardenDewBonusForWeather(0, "clear");
  if (dewSun > 0 && dewClear === 0) {
    weatherSynergiesVerified.push("garden");
  } else {
    errors.push(`weather synergy regression in garden dew (sun=${dewSun}, clear=${dewClear})`);
  }

  const battleSun = battleWeatherResonance("plaza", 0, "sunshower");
  const battleClear = battleWeatherResonance("plaza", 0, "clear");
  const battleIndoor = battleWeatherResonance("bedroom", 0, "sunshower");
  if (
    battleSun.active &&
    battleSun.feelingBonus > 0 &&
    !battleClear.active &&
    !battleIndoor.active
  ) {
    weatherSynergiesVerified.push("battle");
  } else {
    errors.push("weather synergy regression in battle resonance");
  }

  // 4. Authored Cutscene Manifest & Chronicle Parity (E20).
  const cutsceneEntries = Object.values(world.cutscenes);
  let cutscenesVerified = 0;
  for (const scene of cutsceneEntries) {
    if (world.areas[scene.area] === undefined) {
      errors.push(`cutscene "${scene.id}" targets unknown area "${scene.area}"`);
    } else {
      cutscenesVerified += 1;
    }
  }
  for (const id of STORY_SCENE_CUTSCENE_IDS) {
    if (world.cutscenes[id] === undefined) {
      errors.push(`STORY_SCENE_CUTSCENE_IDS references unloaded cutscene "${id}"`);
    }
  }

  // 5. Source-tree modular line-count hygiene across src/ (<=520 core, <530 ui & render).
  const srcFiles = walkFiles("src").filter((file) => file.endsWith(".ts"));
  for (const file of srcFiles) {
    if (file === "src/core/types.ts") continue;
    const lines = readFileSync(file, "utf8").trimEnd().split("\n").length;
    if (file.startsWith("src/core/") && lines > 520) {
      errors.push(`${file} has ${lines} lines (must stay <= 520)`);
    } else if ((file.startsWith("src/ui/") || file.startsWith("src/render/")) && lines >= 530) {
      errors.push(`${file} has ${lines} lines (must stay < 530)`);
    } else if (lines > 520) {
      errors.push(`${file} has ${lines} lines (must stay <= 520)`);
    }
  }

  return {
    ostTracksVerified: jukeboxTracks.length,
    stingersVerified,
    footstepSurfacesVerified,
    bossPhase2Verified,
    encoreBossesVerified,
    spatialPuzzlesVerified,
    expressionPortraitsVerified,
    miloPosesVerified,
    playgroundAreasVerified,
    eastRoadPuzzlesVerified,
    discoveriesVerified,
    wayfinderStagesVerified,
    formationsVerified,
    cutscenesVerified,
    weatherSynergiesVerified,
    srcFilesChecked: srcFiles.length,
    errors,
  };
}

/** Runs the complete Elevation Track E29 final ship-readiness audit. */
export function runElevationAudit(options?: {
  requireDist?: boolean;
}): ElevationAuditSummary {
  const { world } = loadContent();
  const assets = auditRuntimeAssets(world);
  const dist = auditProductionDist("dist");
  if (options?.requireDist === true && !dist.checked) {
    dist.errors.push("production dist/ directory missing (run `just build` first)");
  }
  const balance = auditBattleEnvelopes(world);
  const accessibility = auditAccessibilityContracts(world);
  const storyWorld = auditStoryAndWorld(world);
  const cohesion = auditCrossTrackCohesion(world);
  const errors = [
    ...assets.errors,
    ...dist.errors,
    ...balance.errors,
    ...accessibility.errors,
    ...storyWorld.errors,
    ...cohesion.errors,
  ];
  return { assets, dist, balance, accessibility, storyWorld, cohesion, errors };
}

function printReport(report: ElevationAuditSummary): void {
  const { assets, dist, balance, accessibility, storyWorld, cohesion } = report;
  console.log("=== Elevation Track E29 Final Ship-Readiness Audit ===");
  console.log(
    `Assets: ${assets.totalFiles} files, ${(assets.totalBytes / (1024 * 1024)).toFixed(2)} MB ` +
      `(${assets.webpCount} WebP, ${assets.pngCount} PNG), ` +
      `totalDecoded=${assets.totalDecodedRgbaMb} MB RGBA, ` +
      `atlases=${assets.atlasCount} (maxDim=${assets.maxAtlasDimension}px <= 2048px), ` +
      `largest=${assets.largestAsset.path} (${(assets.largestAsset.bytes / 1024).toFixed(1)} kB)`,
  );
  console.log(
    `GPU RAM: shared=${assets.sharedBaselineMb} MB, peak=${assets.peakArea.areaId} ` +
      `(own=${assets.peakArea.areaOwnMb} MB, resident=${assets.peakArea.totalResidentMb} MB)`,
  );
  if (dist.checked) {
    const appChunks = dist.chunks.filter((c) => !c.vendor);
    console.log(
      `Dist: ${appChunks.length} app chunks, index=${(dist.indexChunkBytes / 1024).toFixed(1)} ` +
        `kB (< 360 kB), maxApp=${(dist.maxAppChunkBytes / 1024).toFixed(1)} kB (< 500 kB), ` +
        `zero dev-hook leaks`,
    );
  } else {
    console.log("Dist: skipped (dist/ not present; pass --dist after `just build`)");
  }
  console.log(
    `Balance: ${balance.encounters.length} critters/bosses + ${balance.formations.length} ` +
      `formations + Levels 1..15 (Standard & Gentle Timing) + ` +
      `${balance.gentleReliefChecks.length} novice relief probes verified`,
  );
  console.log(
    `Accessibility: ${accessibility.cssFilesChecked} CSS files guarded, ` +
      `${accessibility.checkKindsVerified.length}/11 check kinds & ` +
      `${accessibility.minigamesVerified.length}/7 minigames Gentle-Timing verified`,
  );
  console.log(
    `Story & World: ${storyWorld.playableAreas} playable areas, ` +
      `${storyWorld.dialogueKnotsChecked} pre-reveal knots §1.2 secrecy clean, ` +
      `${storyWorld.qaPacksVerified} QA saves valid`,
  );
  console.log(
    `Cohesion: ${cohesion.ostTracksVerified} OST tracks, ${cohesion.stingersVerified} stingers, ` +
      `${cohesion.footstepSurfacesVerified}/7 footsteps, ${cohesion.bossPhase2Verified} boss ` +
      `Phase-2 profiles, ${cohesion.encoreBossesVerified} Encore bosses, ` +
      `${cohesion.spatialPuzzlesVerified} spatial puzzles, ` +
      `${cohesion.expressionPortraitsVerified} expression portraits, ` +
      `${cohesion.miloPosesVerified}/6 Milo poses, ` +
      `${cohesion.playgroundAreasVerified}/3 playground areas, ` +
      `${cohesion.eastRoadPuzzlesVerified}/3 East Road puzzles, ` +
      `${cohesion.discoveriesVerified}/${DISCOVERY_IDS.length} discoveries, ` +
      `${cohesion.wayfinderStagesVerified}/4 wayfinder stages, ` +
      `${cohesion.formationsVerified} formations, ${cohesion.cutscenesVerified} cutscenes, ` +
      `weather=${cohesion.weatherSynergiesVerified.join("/")}`,
  );
  if (report.errors.length > 0) {
    console.error(`\nFAILED with ${report.errors.length} issue(s):`);
    for (const err of report.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log("\nALL E29 FINAL SHIP-READINESS GATES PASSED.");
}

if (import.meta.main) {
  const requireDist = process.argv.includes("--dist");
  printReport(runElevationAudit({ requireDist }));
}
