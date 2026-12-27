#!/usr/bin/env bun
/*
 * Art Wave E1 builder (story-expansion-plan.md Milestone 338).
 *
 * Reproducible generator for:
 *   - 10 Act 1 & Act 2 area paintings -> public/assets/areas/<id>/ground*.webp + ground.json
 *   - 4 mini-boss critter atlases     -> public/assets/critters/<id>/<id>.webp + <id>.json
 *   - 2 coastal roamer atlases        -> public/assets/critters/<id>/<id>.webp + <id>.json
 *   - per-asset recipes               -> art/recipes/exp-e1-*.json
 *   - JPEG review contact sheets      -> art/review/exp-e1-*.jpg
 *
 * Two phases:
 *   bun tools/art/build-exp-e1.ts generate [--force] [id...]
 *     PAID: calls Gemini 3 Pro Image, caches raws in art/source/exp-e1/.
 *     Skips existing cached raws unless --force is passed.
 *   bun tools/art/build-exp-e1.ts build [id...]
 *     FREE: processes cached raws (key/despill/pack/tiles) + recipes + review sheets.
 *
 * `build` is deterministic from cached raws; GEMINI_API_KEY is required only for `generate`.
 */
import { existsSync } from "node:fs";

export {};

// --------------------------------------------------------------------------
// Strongly-typed JSON (no `any`, no `as`).
// --------------------------------------------------------------------------

type JsonValue = string | number | boolean | null | JsonValue[] | JsonRecord;
interface JsonRecord {
  [key: string]: JsonValue;
}

// --------------------------------------------------------------------------
// Specs.
// --------------------------------------------------------------------------

const MODEL = "gemini-3-pro-image";
const PAPER = "#fcfbf6"; // style-bible paper; matches approved areas
const DARK_BG = "#2b2433"; // dark backing for alpha-edge inspection
const KEY = "#FF00FF"; // magenta chroma key; absent from Cloverhollow subjects
const FRAME = 512; // critter cell canvas (source px), gull/frog convention
const BASELINE = 504; // feet baseline within the 512 canvas
const TARGET_BODY_HEIGHT = 380; // uniform body scale (gull convention)
const ATLAS_MAX = 2048; // hard atlas / tile limit

const SCRATCH = "art/scratch/exp-e1";
const SOURCE_ROOT = "art/source/exp-e1";
const RECIPES = "art/recipes";
const REVIEW = "art/review";
const AREAS_OUT = "public/assets/areas";
const CRITTERS_OUT = "public/assets/critters";

const FAE_SCALE_REFERENCE = `${SCRATCH}/fae-scale-reference.png`;
const FAE_ATLAS = "public/assets/characters/fae/fae.webp";
const STYLE_REFERENCES = ["docs/art/concepts/npcs/npc_critter_set.png"];
const AREA_STYLE_REFERENCE = "public/assets/areas/bedroom/ground_0_0.webp";
const OUTDOOR_STYLE_REFERENCE = "public/assets/areas/bay/ground_0_0.webp";

// ----- style blocks (docs/art/style-bible.md reusable prompt blocks) --------

const STYLE_BLOCK =
  "Cloverhollow watercolor-and-ink game art, thin warm-brown ink contour " +
  "(#5B3530 darkest, #6D4339 soft internal marks, no black outlines), soft " +
  "watercolor washes with soft edges, warm pastel paper palette, gentle broad " +
  "light from upper left, cozy storybook style, 2D painted asset, not 3D, not " +
  "pixel art, no photorealism, no motion blur, no text, no watermark, no UI.";

const AREA_PERSPECTIVE =
  "PERSPECTIVE: straight-on orthographic 3/4 top-down rectangular room cutaway " +
  "(matching the reference room exactly): strictly horizontal back wall straight " +
  "across the top edge, vertical left and right edges, NO front wall, flat " +
  "horizontal bottom edge. NEVER isometric, NEVER a rotated diamond, NEVER a " +
  "corner-up diorama block. Floor fills at least two thirds of the rectangle " +
  "with a clear open walkable route to a back-wall door.";

const OUTDOOR_PERSPECTIVE =
  "PERSPECTIVE: straight-on orthographic 3/4 top-down rectangular 2D RPG map " +
  "(matching the reference coastal painting exactly): horizontal back edge " +
  "straight across the top, flat horizontal open walkable ground across the " +
  "entire bottom width, filling the full 3:2 rectangular frame edge-to-edge. " +
  "NEVER isometric, NEVER a floating diamond island, NEVER a cutaway diorama " +
  "box, NEVER angled front corners. Clear wide walkable paths across the map.";

const SCALE_RULE =
  "SCALE: a standard door is about 1.4x the height of a 280px chibi child " +
  "sprite; furniture proportions match the reference. Reference images are " +
  "shown for style and scale only; never draw the reference character.";

// --------------------------------------------------------------------------
// Area specs. Sizes from docs/story-expansion-plan.md Art Wave E1; source px =
// 2x logical units (pxPerUnit=2), matching approved area paintings.
// --------------------------------------------------------------------------

export interface AreaSpec {
  id: string;
  title: string;
  land: string;
  width: number; // source px
  height: number; // source px
  outdoor?: boolean;
  scene: string;
}

export const AREAS: AreaSpec[] = [
  {
    id: "school-basement",
    title: "School Craft & Supply Cellar",
    land: "cloverhollow",
    width: 2700,
    height: 1800,
    scene:
      "School craft & supply cellar under Cloverhollow School: cozy watercolor " +
      "room, low boiler pipes along the walls, art-supply crates, lost-and-found " +
      "bins, a painted floor mural, a warm lamp, clear walkable floor, a back-wall " +
      "door, no front wall.",
  },
  {
    id: "greenhouse",
    title: "Cloverhollow Old Greenhouse",
    land: "cloverhollow",
    width: 2900,
    height: 1900,
    scene:
      "Old Cloverhollow greenhouse interior: sunlit glasshouse, terracotta pots, " +
      "watering trough, seed packets, sunlit fern benches, a seed-drying rack, " +
      "sunlight through a glass roof, a center clover terrarium, clear walkable " +
      "floor, back-wall garden door, no front wall.",
  },
  {
    id: "mill-yard",
    title: "Old Mill Creek Yard",
    land: "cloverhollow",
    width: 3300,
    height: 2100,
    outdoor: true,
    scene:
      "Old Cloverhollow mill outdoor courtyard: rustic wooden mill facade " +
      "straight across the top with a big timber waterwheel and back-wall " +
      "mill door, a gentle horizontal-flowing creek with a wooden footbridge " +
      "and timber dock, mossy cobbles and grassy banks filling the full " +
      "rectangular 3:2 frame, wide open walkable paths across the bottom.",
  },
  {
    id: "mill-gearhouse",
    title: "Mill Gearhouse",
    land: "cloverhollow",
    width: 2900,
    height: 1900,
    scene:
      "Cozy mill gearhouse interior: wooden room with giant oak gears, grain " +
      "chutes, flour sacks, flour-dust wall markings, a wooden brake pedal " +
      "plate, clear walkable floor, back-wall loft ladder door, no front wall.",
  },
  {
    id: "mill-loft",
    title: "Mill Bell Loft",
    land: "cloverhollow",
    width: 2500,
    height: 1700,
    scene:
      "Sunlit mill bell loft: upper bell tower room overlooking rooftops, a " +
      "mill bell, wooden floor, soft sunlight, clear walkable floor, back-wall " +
      "door, no front wall.",
  },
  {
    id: "tidal-market",
    title: "Coral Pier Market",
    land: "bay",
    width: 3300,
    height: 2100,
    outdoor: true,
    scene:
      "Coral Pier coastal boardwalk market: row of cozy pastel canvas market " +
      "stalls with striped awnings and colorful blank fabric pennant flags " +
      "straight across the top edge, painted boatwright bench, stacked wooden " +
      "crab pots along the sides, wide flat horizontal timber pier boardwalk " +
      "extending across the entire bottom width, shimmering turquoise bay " +
      "water behind the stalls, ZERO letters, ZERO compasses, ZERO text.",
  },
  {
    id: "kelp-cove",
    title: "Whispering Kelp Cove",
    land: "bay",
    width: 3300,
    height: 2200,
    outdoor: true,
    scene:
      "Whispering Kelp Cove outdoor beach: sandy cliff arches draped in giant " +
      "olive sea-kelp straight across the top edge, shallow turquoise tide " +
      "pools with sun-bleached driftwood plank bridges, a stranded wooden " +
      "tide-raft on the side, wide open golden sandy cove floor filling the " +
      "full bottom width edge-to-edge, clear walkable routes.",
  },
  {
    id: "grotto-entry",
    title: "Sea-Glass Descent",
    land: "bay",
    width: 3000,
    height: 2000,
    scene:
      "Sunken Sea-Glass Grotto entry room: luminous pastel sea-glass cavern " +
      "walls lit by ocean-surface skylights, pearl shells, gentle water, clear " +
      "walkable floor, back-wall descent, no front wall.",
  },
  {
    id: "grotto-vault",
    title: "Echo Tide Vault",
    land: "bay",
    width: 3000,
    height: 2000,
    scene:
      "Sunken Sea-Glass Grotto rectangular cutaway chamber: straight " +
      "horizontal sea-glass and coral back wall across the top with a central " +
      "shell-framed archway door, warm pastel coral-tile floor filling the " +
      "entire bottom rectangle with sunken circular stone floor sockets, two " +
      "smooth iridescent pearl-shell spheres, dual hanging seashell chimes on " +
      "the side walls, NO front wall, flat horizontal bottom edge.",
  },
  {
    id: "grotto-heart",
    title: "Pearl Chorus Sanctuary",
    land: "bay",
    width: 2600,
    height: 1800,
    scene:
      "Sunken Sea-Glass Grotto heart: pearl chorus sanctuary, soft sea-glass " +
      "walls, gentle bioluminescent glow, a center pedestal, clear walkable " +
      "floor, back-wall door, no front wall.",
  },
];

// --------------------------------------------------------------------------
// Critter specs. Frame set + atlas match tools/art/critter-check.ts.
// --------------------------------------------------------------------------

const BODY_FRAMES: readonly string[] = [
  "chaos_idle_01",
  "chaos_burst_01",
  "soothed_01",
  "calm_idle_01",
];
const AURA_FRAME = "chaos_aura_01";

export interface CritterSpec {
  id: string;
  name: string;
  /** Identity + design, inserted into the sheet prompt. */
  identity: string;
  /** The single prop held in every pose. */
  prop: string;
  /** Aura prompt (painted on white, lifted to alpha). */
  aura: string;
  /** critter-check bodyHue range for THIS critter's dominant body colour. */
  bodyHue: { min: number; max: number; minFraction: number };
  /** Why the key colour can't be on the critter. */
  keyJustification: string;
}

const CRITTER_PROP_KEYING =
  "CRITICAL FOR KEYING: single FLAT pure magenta background #FF00FF; NOTHING " +
  "translucent over background; NO floating sparkles or smoke or mist in " +
  "background; NO orbiting extra props; NO motion lines in background; NO " +
  "ground shadow; NO floor; NO text; NO extra props; NO magenta color on " +
  "critter; full body never cropped; every part has a clean closed ink " +
  "outline; no holes in outlines.";

export const MINI_BOSSES: CritterSpec[] = [
  {
    id: "custodian",
    name: "Caretaker Bramble",
    identity:
      "Caretaker Bramble, a kind overworked school custodian mini-boss: small " +
      "watercolor character, friendly weary face, soft dusty-green sweater or " +
      "apron, straw caretaker hat, gentle and cozy; chaos triggered by a sip " +
      "of purple fizz; small SOLID purple sparkle chaos marks attached beside " +
      "the body in chaos cells, none in calm cells.",
    prop: "ONE little broom in both paws in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple and " +
      "seafoam teal sparkling halo ring, delicate four-point sparkles and soft " +
      "watercolor blooms, open white center, no critter, no black outlines, no " +
      "dark pixels, symmetric centered, generous white margin.",
    bodyHue: { min: 0.22, max: 0.42, minFraction: 0.12 },
    keyJustification:
      "#FF00FF magenta absent from Bramble's dusty-green, warm-brown, cream, " +
      "straw, and purple-sparkle colours; border magenta flood-filled then " +
      "edge-despilled.",
  },
  {
    id: "mill-keeper",
    name: "Millkeeper Bram",
    identity:
      "Millkeeper Bram, a kind miller mini-boss: small watercolor character, " +
      "flour-dusted overalls or apron, warm brown skin, a miller's cap or " +
      "straw hat, gentle tired smile, warm terracotta; chaos triggered by a " +
      "purple-fizz spill jamming mill gears; small SOLID purple sparkle chaos " +
      "marks attached in chaos cells, none in calm cells.",
    prop: "ONE flour sack in both paws in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple and " +
      "pastel lilac sparkling halo ring, delicate watercolor blooms and tiny " +
      "four-point sparkles, open white center, no critter, no black outlines, " +
      "no dark pixels, symmetric centered, generous white margin.",
    bodyHue: { min: 0.05, max: 0.18, minFraction: 0.12 },
    keyJustification:
      "#FF00FF magenta absent from Bram's warm-brown, cream, tan, " +
      "flour-white, and purple-sparkle colours; border magenta flood-filled " +
      "then edge-despilled.",
  },
  {
    id: "harbor-master",
    name: "Captain Anchor",
    identity:
      "Captain Anchor, Harbor Master mini-boss: small watercolor character, " +
      "weathered sea captain, navy blue cap with a small anchor emblem, " +
      "striped shirt or coat, warm friendly face, teal accents; chaos " +
      "triggered by a fizzy purple bottle on the pier; small SOLID purple " +
      "sparkle chaos marks attached in chaos cells, none in calm cells.",
    prop: "ONE pastel buoy in both paws in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple and " +
      "seafoam-teal sparkling halo ring with delicate watercolor swirls and " +
      "small four-point sparkles, open white center, no critter, no black " +
      "outlines, no dark pixels, symmetric centered, generous white margin.",
    bodyHue: { min: 0.55, max: 0.68, minFraction: 0.1 },
    keyJustification:
      "#FF00FF magenta absent from Anchor's navy, teal, cream, warm-brown, " +
      "pastel buoy, and purple-sparkle colours; border magenta flood-filled " +
      "then edge-despilled.",
  },
  {
    id: "glass-sculptor",
    name: "Sculptor Marina",
    identity:
      "Sculptor Marina, a Sea-Glass Sculptor mini-boss: small watercolor " +
      "character, artisan, sea-glass turquoise and pastel accents, soft " +
      "sculptor's apron, holds delicate craft, calm gentle face; chaos " +
      "triggered by a fizzing purple sip turning glass bells into a spinning " +
      "hurricane; small SOLID purple sparkle chaos marks attached in chaos " +
      "cells, none in calm cells.",
    prop: "ONE small sea-glass bell in both paws in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple and " +
      "seafoam-teal sparkling halo ring with delicate glass-chime swirls and " +
      "small four-point sparkles, open white center, no critter, no black " +
      "outlines, no dark pixels, symmetric centered, generous white margin.",
    bodyHue: { min: 0.45, max: 0.6, minFraction: 0.1 },
    keyJustification:
      "#FF00FF magenta absent from Marina's sea-glass teal, pastel, " +
      "warm-brown ink, and purple-sparkle colours; border magenta " +
      "flood-filled then edge-despilled.",
  },
];

export const ROAMERS: CritterSpec[] = [
  {
    id: "otter",
    name: "Bubble Otter",
    identity:
      "Bubble Otter, a coastal roaming critter: cute small upright standing " +
      "chibi watercolor otter on two little hind paws (NO water puddle, NO " +
      "ground, full feet clearly visible with wide margin), soft warm brown " +
      "fur, cream belly, dark oval eyes, pink nose, fluffy curled tail, small " +
      "olive kelp neckerchief, facing slightly right in ALL 4 poses; small " +
      "SOLID purple sparkle chaos marks attached to fur edge in chaos cells, " +
      "none in calm cells.",
    prop: "ONE pastel peach scallop shell held in both paws in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple and " +
      "seafoam-teal sparkling halo ring with tiny pastel bubbles and " +
      "four-point sparkles, open white center, no critter, no black outlines, " +
      "no dark pixels, symmetric centered, generous white margin.",
    bodyHue: { min: 0.04, max: 0.18, minFraction: 0.12 },
    keyJustification:
      "#FF00FF magenta absent from otter's warm-brown, cream, teal, shell, " +
      "and purple-sparkle colours; border magenta flood-filled then " +
      "edge-despilled.",
  },
  {
    id: "pelican",
    name: "Tide Pelican",
    identity:
      "Tide Pelican, a coastal roaming critter: cute small plump chibi " +
      "watercolor pelican standing on two orange webbed feet, facing RIGHT " +
      "in ALL 4 poses, warm sandy-cream body, large soft peach-yellow bill, " +
      "gentle eyes, compact folded or slightly puffed navy-tipped wings (NEVER " +
      "wide outstretched wings so silhouette stays compact and identical size " +
      "across all 4 cells); small SOLID purple sparkle chaos marks attached " +
      "to plumage edge in chaos cells, none in calm cells.",
    prop: "ONE small teal fish held firmly INSIDE its closed bill in EVERY pose",
    aura:
      "Aura alone on pure WHITE: soft watercolor lavender-violet purple " +
      "(#9B72CF and #C4A1E8) sparkling halo ring with delicate pastel lilac " +
      "blooms and tiny purple four-point sparkles, open white center, NO blue, " +
      "NO indigo, NO cyan, no critter, no black outlines, no dark pixels, " +
      "symmetric centered, generous white margin.",
    bodyHue: { min: 0.07, max: 0.16, minFraction: 0.12 },
    keyJustification:
      "#FF00FF magenta absent from pelican's sandy-cream, peach-yellow, navy, " +
      "teal, and purple-sparkle colours; border magenta flood-filled then " +
      "edge-despilled.",
  },
];

// --------------------------------------------------------------------------
// Shell helpers.
// --------------------------------------------------------------------------

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: "inherit", stderr: "inherit" });
  if ((await child.exited) !== 0) {
    throw new Error(`Command failed: ${command.join(" ")}`);
  }
}

async function output(command: string[]): Promise<Uint8Array> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "inherit" });
  const bytes = new Uint8Array(await new Response(child.stdout).arrayBuffer());
  if ((await child.exited) !== 0) {
    throw new Error(`Command failed: ${command.join(" ")}`);
  }
  return bytes;
}

async function outputText(command: string[]): Promise<string> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "inherit" });
  const text = await new Response(child.stdout).text();
  if ((await child.exited) !== 0) {
    throw new Error(`Command failed: ${command.join(" ")}`);
  }
  return text;
}

async function mkdirp(path: string): Promise<void> {
  await run(["mkdir", "-p", path]);
}

async function geminiImage(
  prompt: string,
  refs: string[],
  ratio: string,
  size: string,
): Promise<string> {
  const args = [
    "bun",
    "tools/art/gemini-image.ts",
    "--model",
    MODEL,
    "--aspect-ratio",
    ratio,
    "--image-size",
    size,
    "--prompt",
    prompt,
  ];
  for (const ref of refs) args.push("--ref", ref);
  const text = await outputText(args);
  const lines = text
    .trim()
    .split("\n")
    .filter((line) => line.length > 0);
  const out = lines[lines.length - 1];
  if (out === undefined || out.length === 0) {
    throw new Error("Gemini returned no output path");
  }
  return out;
}

async function ensureFaeScaleReference(): Promise<string> {
  await mkdirp(SCRATCH);
  await run([
    "magick",
    FAE_ATLAS,
    "-crop",
    "384x384+0+0",
    "+repage",
    FAE_SCALE_REFERENCE,
  ]);
  return FAE_SCALE_REFERENCE;
}

// --------------------------------------------------------------------------
// Geometry helpers (connected components, ported from tools/art/build-gull.ts).
// --------------------------------------------------------------------------

interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface Component {
  area: number;
  bounds: Bounds;
  x: number;
  y: number;
}
const NEIGHBOURS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function components(alpha: Uint8Array, size: number): Component[] {
  const seen = new Uint8Array(alpha.length);
  const result: Component[] = [];
  for (let start = 0; start < alpha.length; start += 1) {
    if ((alpha[start] ?? 0) === 0 || seen[start] !== 0) continue;
    const queue = [start];
    seen[start] = 1;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    const bounds: Bounds = { left: size, top: size, right: 0, bottom: 0 };
    for (let index = queue.pop(); index !== undefined; index = queue.pop()) {
      const x = index % size;
      const y = Math.floor(index / size);
      area += 1;
      sumX += x;
      sumY += y;
      bounds.left = Math.min(bounds.left, x);
      bounds.right = Math.max(bounds.right, x + 1);
      bounds.top = Math.min(bounds.top, y);
      bounds.bottom = Math.max(bounds.bottom, y + 1);
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
        const next = ny * size + nx;
        if ((alpha[next] ?? 0) !== 0 && seen[next] === 0) {
          seen[next] = 1;
          queue.push(next);
        }
      }
    }
    if (area >= 100) {
      result.push({ area, bounds, x: sumX / area, y: sumY / area });
    }
  }
  return result;
}

// --------------------------------------------------------------------------
// Hue measurement (mirrors tools/art/critter-check.ts).
// --------------------------------------------------------------------------

function hueOf(r: number, g: number, b: number): number | null {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const mx = Math.max(R, G, B);
  const mn = Math.min(R, G, B);
  const d = mx - mn;
  if (d === 0) return null;
  let v = 0;
  if (mx === R) v = ((G - B) / d) % 6;
  else if (mx === G) v = (B - R) / d + 2;
  else v = (R - G) / d + 4;
  if (v < 0) v += 6;
  return v / 6;
}

function saturationOf(r: number, g: number, b: number): number {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const mx = Math.max(R, G, B);
  const mn = Math.min(R, G, B);
  if (mx === 0) return 0;
  return (mx - mn) / mx;
}

interface HueRange {
  min: number;
  max: number;
  minFraction: number;
}

async function measureHueRange(
  paths: string[],
  fallback: HueRange,
  width = 0.25,
): Promise<HueRange> {
  const bins = 48;
  const hist = new Array<number>(bins).fill(0);
  let saturated = 0;
  let subject = 0;
  for (const path of paths) {
    const read = Bun.spawn(
      ["magick", path, "-alpha", "on", "-depth", "8", "rgba:-"],
      { stdout: "pipe" },
    );
    const buf = new Uint8Array(await new Response(read.stdout).arrayBuffer());
    if ((await read.exited) !== 0) throw new Error(`read failed: ${path}`);
    for (let i = 0; i + 3 < buf.length; i += 4) {
      const a = buf[i + 3] ?? 0;
      if (a === 0) continue;
      subject += 1;
      const r = buf[i] ?? 0;
      const g = buf[i + 1] ?? 0;
      const b = buf[i + 2] ?? 0;
      if (saturationOf(r, g, b) < 0.25) continue;
      const h = hueOf(r, g, b);
      if (h === null) continue;
      saturated += 1;
      const bin = Math.min(bins - 1, Math.floor(h * bins));
      hist[bin] = (hist[bin] ?? 0) + 1;
    }
  }
  if (saturated === 0 || subject === 0) return fallback;
  const span = Math.max(1, Math.round(width * bins));
  let bestStart = 0;
  let bestCount = -1;
  for (let start = 0; start <= bins - span; start += 1) {
    let count = 0;
    for (let k = 0; k < span; k += 1) count += hist[start + k] ?? 0;
    if (count > bestCount) {
      bestCount = count;
      bestStart = start;
    }
  }
  const rangeMin = Math.round((bestStart / bins) * 1000) / 1000;
  const rangeMax = Math.round(((bestStart + span) / bins) * 1000) / 1000;
  const fracSubject = bestCount / subject;
  const minFraction = Math.max(
    0.05,
    Math.min(0.3, Math.round(fracSubject * 50) / 100),
  );
  return { min: rangeMin, max: rangeMax, minFraction };
}

// --------------------------------------------------------------------------
// Recipe writer (spec section 12; no any/as).
// --------------------------------------------------------------------------

async function writeRecipe(name: string, recipe: JsonRecord): Promise<void> {
  await mkdirp(RECIPES);
  const body = `${JSON.stringify(recipe, null, 2)}\n`;
  await Bun.write(`${RECIPES}/${name}.json`, body);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// ==========================================================================
// GENERATE phase (PAID Gemini). Caches raws in art/source/exp-e1/.
// ==========================================================================

async function generateArea(
  spec: AreaSpec,
  scaleRef: string,
  force: boolean,
): Promise<void> {
  const dir = `${SOURCE_ROOT}/${spec.id}`;
  const out = `${dir}/painting-raw.png`;
  if (!force && existsSync(out)) {
    console.log(`skip area ${spec.id} (cached)`);
    return;
  }
  await mkdirp(dir);
  const perspective =
    spec.outdoor === true ? OUTDOOR_PERSPECTIVE : AREA_PERSPECTIVE;
  const styleRef =
    spec.outdoor === true ? OUTDOOR_STYLE_REFERENCE : AREA_STYLE_REFERENCE;
  const prompt =
    `${STYLE_BLOCK} ${perspective} ${SCALE_RULE}\n` +
    `PAINTING: ${spec.title}. ${spec.scene}\n` +
    "Single empty environment painting, no people, no animals, no text, no " +
    "lettering, no compass letters, no signs with words, no UI, no watermark.";
  const ratio = spec.width >= spec.height ? "3:2" : "2:3";
  const raw = await geminiImage(prompt, [styleRef, scaleRef], ratio, "2K");
  await run(["cp", raw, out]);
}

async function generateCritter(
  spec: CritterSpec,
  scaleRef: string,
  force: boolean,
  bodyOnly: boolean,
  auraOnly: boolean,
): Promise<void> {
  const dir = `${SOURCE_ROOT}/${spec.id}`;
  await mkdirp(dir);
  const bodyOut = `${dir}/body-sheet-raw.png`;
  if (auraOnly || (!force && existsSync(bodyOut))) {
    console.log(`skip critter body ${spec.id}`);
  } else {
    const sheetPrompt =
      "BACKGROUND REQUIREMENT FIRST: The ENTIRE canvas background MUST be " +
      "100% solid flat neon chroma-key magenta #FF00FF (RGB 255,0,255) — NO " +
      "cream paper background, NO parchment, NO gradient, NO grid lines, NO " +
      "cell borders.\n" +
      `${STYLE_BLOCK}\n` +
      `${spec.identity}\n` +
      "Produce a 2x2 grid of FOUR DISTINCT poses of the SAME critter on pure " +
      "flat #FF00FF magenta, equal square cells with generous #FF00FF margin " +
      "around every figure, no overlap, identical scale, facing direction, " +
      `and baseline across all 4 cells, identical single prop (${spec.prop}). ` +
      "CELL DIFFERENCES IN POSE + FACE + SMALL SOLID PURPLE SPARKLES: " +
      "top-left = chaos idle (startled agitated stance, small solid purple " +
      "sparkles touching body edge); top-right = chaos burst (compact hopped " +
      "excited pose, ruffled, solid purple sparkles, same silhouette width, " +
      "no orbiting extra props); bottom-left = soothed (gentle relieved " +
      "posture, happy closed eyes, no purple); bottom-right = calm idle " +
      "(relaxed upright friendly pose, open eyes, warm smile, no purple, no " +
      `effects). Single prop: ${spec.prop}.\n${CRITTER_PROP_KEYING}`;
    const sheet = await geminiImage(
      sheetPrompt,
      [...STYLE_REFERENCES, scaleRef],
      "1:1",
      "2K",
    );
    await run(["cp", sheet, bodyOut]);
  }

  const auraOut = `${dir}/aura-white-raw.png`;
  if (bodyOnly || (!force && existsSync(auraOut))) {
    console.log(`skip critter aura ${spec.id}`);
  } else {
    const auraPrompt =
      `${spec.aura} Pure WHITE background, no key colour, no dark pixels, ` +
      "no black, no text, soft watercolor style.";
    const aura = await geminiImage(auraPrompt, STYLE_REFERENCES, "1:1", "2K");
    await run(["cp", aura, auraOut]);
  }
}

export async function generate(
  force: boolean,
  filterIds: Set<string>,
  bodyOnly: boolean,
  auraOnly: boolean,
): Promise<void> {
  const scaleRef = await ensureFaeScaleReference();
  for (const spec of AREAS) {
    if (filterIds.size > 0 && !filterIds.has(spec.id)) continue;
    console.log(`generate area ${spec.id}`);
    await generateArea(spec, scaleRef, force);
  }
  for (const spec of [...MINI_BOSSES, ...ROAMERS]) {
    if (filterIds.size > 0 && !filterIds.has(spec.id)) continue;
    console.log(`generate critter ${spec.id}`);
    await generateCritter(spec, scaleRef, force, bodyOnly, auraOnly);
  }
}

// ==========================================================================
// BUILD phase (free, deterministic from cached raws).
// ==========================================================================

const CELL_GRID: [string, number, number][] = [
  ["chaos_idle_01", 0, 0],
  ["chaos_burst_01", 1, 0],
  ["soothed_01", 0, 1],
  ["calm_idle_01", 1, 1],
];

// ----- area paintings ------------------------------------------------------

async function samplePixel(
  path: string,
  x: number,
  y: number,
): Promise<string> {
  const text = await outputText([
    "magick",
    path,
    "-format",
    `%[hex:p{${x},${y}}]`,
    "info:",
  ]);
  const hex = text.trim().slice(0, 6);
  return hex.length === 6 ? `#${hex.toLowerCase()}` : PAPER;
}

export async function buildArea(
  spec: AreaSpec,
): Promise<{ paper: string; reviewImage: string }> {
  const raw = `${SOURCE_ROOT}/${spec.id}/painting-raw.png`;
  const outDir = `${AREAS_OUT}/${spec.id}`;
  await run(["rm", "-rf", outDir]);
  await mkdirp(outDir);
  const W = spec.width;
  const H = spec.height;
  const normalized = `${SCRATCH}/${spec.id}-normalized.png`;
  await mkdirp(SCRATCH);
  // Uniform scale to fill, paper-pad, center; never stretch (docs/art/areas.md).
  await run([
    "magick",
    raw,
    "-background",
    PAPER,
    "-gravity",
    "center",
    "-resize",
    `${W}x${H}^`,
    "-extent",
    `${W}x${H}`,
    "+repage",
    normalized,
  ]);
  const paper = await samplePixel(normalized, 1, 1);

  // Split ground into tiles so every tile stays <= 2048px on both axes
  // (2x1 for H <= 2048 like bedroom/classroom; 2x2 for H > 2048 like cavern).
  const cols = 2;
  const rows = H > ATLAS_MAX ? 2 : 1;
  const colWidths = [Math.floor(W / cols), W - Math.floor(W / cols)];
  const rowHeights =
    rows === 2 ? [Math.floor(H / 2), H - Math.floor(H / 2)] : [H];
  const tiles: JsonRecord[] = [];
  const tilePaths: string[] = [];

  let yOff = 0;
  for (let row = 0; row < rows; row += 1) {
    const th = rowHeights[row] ?? H;
    let xOff = 0;
    for (let col = 0; col < cols; col += 1) {
      const tw = colWidths[col] ?? W;
      const file = `ground_${col}_${row}.webp`;
      const tileOut = `${outDir}/${file}`;
      await run([
        "magick",
        normalized,
        "-crop",
        `${tw}x${th}+${xOff}+${yOff}`,
        "+repage",
        "-quality",
        "88",
        tileOut,
      ]);
      tiles.push({ file, x: xOff, y: yOff, width: tw, height: th });
      tilePaths.push(tileOut);
      xOff += tw;
    }
    yOff += th;
  }

  const manifest: JsonRecord = {
    area: spec.id,
    pxPerUnit: 2,
    width: W,
    height: H,
    paper,
    tiles,
  };
  await Bun.write(
    `${outDir}/ground.json`,
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  // Review image (<=1400px JPEG q90).
  const reviewImage = `${REVIEW}/exp-e1-area-${spec.id}.jpg`;
  await mkdirp(REVIEW);
  await run([
    "magick",
    normalized,
    "-resize",
    "1400x1400>",
    "-quality",
    "90",
    reviewImage,
  ]);

  await writeRecipe(`exp-e1-${spec.id}`, {
    asset: `${spec.id} ground`,
    kind: "area-painting",
    title: spec.title,
    land: spec.land,
    status: "generated-selected",
    model: MODEL,
    date: today(),
    wave: "Art Wave E1",
    referenceImages: [
      spec.outdoor === true ? OUTDOOR_STYLE_REFERENCE : AREA_STYLE_REFERENCE,
      FAE_SCALE_REFERENCE,
    ],
    promptSummary:
      `${STYLE_BLOCK} ${AREA_PERSPECTIVE} ${SCALE_RULE} ` +
      `PAINTING: ${spec.title}. ${spec.scene}`,
    generatedSize: {
      width: W,
      height: H,
      note: "Gemini 3 Pro Image 2K, uniform scale + center crop, never stretched.",
    },
    selectedOutput: `${SOURCE_ROOT}/${spec.id}/painting-raw.png`,
    postProcessing: [
      `magick raw -background ${PAPER} -gravity center -resize ${W}x${H}^ ` +
        `-extent ${W}x${H} +repage`,
      `split into ${cols}x${rows} opaque WebP q88 tiles (each <= ${ATLAS_MAX}px)`,
      `ground.json: pxPerUnit=2, ${W}x${H} source px, paper=${paper}`,
      `review JPEG <=1400px q90 -> ${reviewImage}`,
    ],
    paper,
    outputs: {
      tiles: tilePaths,
      manifest: `${outDir}/ground.json`,
      review: reviewImage,
    },
    keying: "n/a (opaque ground painting)",
    scaleRule:
      "docs/art/areas.md: door ~1.4x Fae (280 source px); uniform scale; no stretch.",
  });

  return { paper, reviewImage };
}

// ----- critter atlases -----------------------------------------------------

export async function buildCritter(
  spec: CritterSpec,
): Promise<{ atlas: string; reviewImage: string }> {
  const id = spec.id;
  const source = `${SOURCE_ROOT}/${id}`;
  const frames = `${SCRATCH}/${id}-build-frames`;
  const outDir = `${CRITTERS_OUT}/${id}`;
  await run(["rm", "-rf", frames]);
  await mkdirp(frames);
  await mkdirp(outDir);

  const rawSheet = `${source}/body-sheet-raw.png`;
  const sizeText = await outputText([
    "magick",
    "identify",
    "-format",
    "%w:%h",
    rawSheet,
  ]);
  const [wText, hText] = sizeText.trim().split(":");
  const sheetW = Number(wText);
  const sheetH = Number(hText);
  if (!Number.isFinite(sheetW) || !Number.isFinite(sheetH)) {
    throw new Error(`bad sheet ${rawSheet}`);
  }
  const sheet = Math.min(sheetW, sheetH);
  const cell = Math.floor(sheet / 2);
  const size = cell * 2;

  const square = `${frames}/sheet-square.png`;
  await run([
    "magick",
    rawSheet,
    "-background",
    KEY,
    "-gravity",
    "center",
    "-resize",
    `${size}x${size}^`,
    "-extent",
    `${size}x${size}`,
    "+repage",
    square,
  ]);
  const prepared = `${frames}/prepared.png`;
  await run([
    "magick",
    square,
    "-fuzz",
    "12%",
    "-fill",
    KEY,
    "-draw",
    "color 0,0 floodfill",
    prepared,
  ]);

  const keyedSheet = `${frames}/sheet-keyed.png`;
  await run([
    "bun",
    "tools/art/key-alpha.ts",
    "--input",
    prepared,
    "--output",
    keyedSheet,
    "--key",
    KEY,
    "--fuzz",
    "30%",
    "--despill",
    "edge",
  ]);
  const sheetAlpha = await output([
    "magick",
    keyedSheet,
    "-alpha",
    "extract",
    "-threshold",
    "1%",
    "-depth",
    "8",
    "gray:-",
  ]);
  await Bun.file(keyedSheet).delete();

  const bodies = new Map<string, { component: Component; bounds: Bounds }>();
  const all = components(sheetAlpha, size).sort((a, b) => b.area - a.area);
  for (const [name, col, row] of CELL_GRID) {
    const inCell = all.filter((c) => {
      const cellCol = c.x < size / 2 ? 0 : 1;
      const cellRow = c.y < size / 2 ? 0 : 1;
      return cellCol === col && cellRow === row;
    });
    const body = inCell[0];
    if (body === undefined) throw new Error(`No body found in cell ${name}`);
    bodies.set(name, { component: body, bounds: { ...body.bounds } });
  }

  // Uniform scale from chaos_idle body height (gull convention).
  const idle = bodies.get("chaos_idle_01");
  if (idle === undefined) throw new Error("No chaos idle body");
  const idleHeight = idle.component.bounds.bottom - idle.component.bounds.top;
  const scale = ((TARGET_BODY_HEIGHT / idleHeight) * 100).toFixed(4);

  const padding = 12;
  for (const [name] of CELL_GRID) {
    const body = bodies.get(name);
    if (body === undefined) throw new Error(`No ${name}`);
    const b = body.bounds;
    const left = Math.max(0, b.left - padding);
    const top = Math.max(0, b.top - padding);
    const right = Math.min(size, b.right + padding);
    const bottom = Math.min(size, b.bottom + padding);
    const raw = `${frames}/source-${name}.png`;
    const frame = `${frames}/${name}.png`;
    await run([
      "magick",
      prepared,
      "-crop",
      `${right - left}x${bottom - top}+${left}+${top}`,
      "+repage",
      raw,
    ]);
    await run([
      "bun",
      "tools/art/postprocess.ts",
      "--input",
      raw,
      "--output",
      frame,
      "--width",
      String(FRAME),
      "--height",
      String(FRAME),
      "--scale-percent",
      scale,
      "--bottom-margin",
      "8",
      "--key",
      KEY,
      "--fuzz",
      "30%",
      "--despill",
      "edge",
      "--holes",
    ]);
    await run([
      "bun",
      "tools/art/drop-islands.ts",
      "--input",
      frame,
      "--output",
      frame,
      "--min",
      "120",
    ]);
    await run([
      "bun",
      "tools/art/despill-edge.ts",
      "--input",
      frame,
      "--output",
      frame,
      "--key",
      "magenta",
      "--band",
      "8",
    ]);
  }

  // Aura (white-painted, lifted to alpha; single uniform resize to keep sharp).
  const auraRaw = `${source}/aura-white-raw.png`;
  const auraAlpha = `${frames}/aura-alpha.png`;
  const aura = `${frames}/${AURA_FRAME}.png`;
  await run([
    "bun",
    "tools/art/white-to-alpha.ts",
    "--input",
    auraRaw,
    "--output",
    auraAlpha,
  ]);
  await run([
    "magick",
    auraAlpha,
    "-trim",
    "+repage",
    "-resize",
    `${FRAME - 24}x${FRAME - 24}`,
    "-background",
    "none",
    "-gravity",
    "center",
    "-extent",
    `${FRAME}x${FRAME}`,
    aura,
  ]);

  const bodyFramePaths = [...BODY_FRAMES].map(
    (name) => `${frames}/${name}.png`,
  );
  const bodyHue = await measureHueRange(bodyFramePaths, spec.bodyHue);

  // Pack atlas: 3x2 grid of 512x512 cells -> 1536x1024 WebP + spritesheet JSON.
  const atlasNames = [...BODY_FRAMES, AURA_FRAME];
  const cols = 3;
  const rows = 2;
  const atlasW = cols * FRAME;
  const atlasH = rows * FRAME;
  if (atlasW > ATLAS_MAX || atlasH > ATLAS_MAX) {
    throw new Error("atlas exceeds 2048 limit");
  }

  const atlasPng = `${frames}/${id}.png`;
  await run([
    "magick",
    "montage",
    ...atlasNames.map((name) => `${frames}/${name}.png`),
    "-tile",
    `${cols}x${rows}`,
    "-geometry",
    `${FRAME}x${FRAME}+0+0`,
    "-background",
    "none",
    atlasPng,
  ]);

  const frameData: JsonRecord = {};
  const animations: JsonRecord = {};
  for (const [index, name] of atlasNames.entries()) {
    frameData[name] = {
      frame: {
        x: (index % cols) * FRAME,
        y: Math.floor(index / cols) * FRAME,
        w: FRAME,
        h: FRAME,
      },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: 0, y: 0, w: FRAME, h: FRAME },
      sourceSize: { w: FRAME, h: FRAME },
      anchor: { x: 0.5, y: BASELINE / FRAME },
    };
    const anim = name.endsWith("_01") ? name.slice(0, -3) : name;
    animations[anim] = [name];
  }

  const atlasJson: JsonRecord = {
    frames: frameData,
    animations,
    meta: {
      image: `${id}.webp`,
      size: { w: atlasW, h: atlasH },
      scale: "1",
      baseline: BASELINE,
    },
  };

  const atlasWebp = `${outDir}/${id}.webp`;
  const atlasJsonOut = `${outDir}/${id}.json`;
  await run(["magick", atlasPng, "-quality", "92", atlasWebp]);
  await Bun.write(atlasJsonOut, `${JSON.stringify(atlasJson, null, 2)}\n`);

  // Review sheet: top row on cream paper, bottom row on dark backing.
  const reviewImage = `${REVIEW}/exp-e1-critter-${id}.jpg`;
  await mkdirp(REVIEW);
  const creamRow = `${SCRATCH}/${id}-review-cream.png`;
  const darkRow = `${SCRATCH}/${id}-review-dark.png`;
  await run([
    "magick",
    "montage",
    ...atlasNames.map((name) => `${frames}/${name}.png`),
    "-tile",
    `${atlasNames.length}x1`,
    "-geometry",
    `${FRAME}x${FRAME}+10+10`,
    "-background",
    PAPER,
    creamRow,
  ]);
  await run([
    "magick",
    "montage",
    ...atlasNames.map((name) => `${frames}/${name}.png`),
    "-tile",
    `${atlasNames.length}x1`,
    "-geometry",
    `${FRAME}x${FRAME}+10+10`,
    "-background",
    DARK_BG,
    darkRow,
  ]);
  await run([
    "magick",
    creamRow,
    darkRow,
    "-append",
    "-resize",
    "1400x1400>",
    "-quality",
    "90",
    reviewImage,
  ]);

  await writeRecipe(`exp-e1-${id}`, {
    asset: id,
    kind: "critter",
    name: spec.name,
    status: "generated-selected",
    model: MODEL,
    date: today(),
    wave: "Art Wave E1",
    referenceImages: [...STYLE_REFERENCES, FAE_SCALE_REFERENCE],
    selectedOutputs: [
      `${source}/body-sheet-raw.png`,
      `${source}/aura-white-raw.png`,
    ],
    promptSummary: spec.identity,
    prop: spec.prop,
    keyColourJustification: spec.keyJustification,
    postProcessing: {
      keyColor: KEY,
      bodyKeying:
        "single flat #FF00FF; border flood fill (fuzz 12%); key-alpha.ts " +
        "fuzz 30% --holes; edge despill; drop-islands.ts --min 120; " +
        "despill-edge.ts --key magenta --band 8",
      aura:
        "white-to-alpha.ts; trim; single uniform resize to 488x488; " +
        "center on 512x512; NOT chroma-keyed; painted-on-white",
      sheetLayout:
        "2x2 equal cells; connected-component extraction; largest component " +
        "per cell = body; stray FX islands dropped",
      uniformScale:
        `single uniform scale ${scale}% for all 4 body frames ` +
        `(target height ${TARGET_BODY_HEIGHT}px); no per-frame stretch`,
      frameCanvas:
        `${FRAME}x${FRAME} source px; baseline ${BASELINE}; 8px bottom margin`,
      atlas:
        `3x2 grid; ${atlasW}x${atlasH}; <= ${ATLAS_MAX}x${ATLAS_MAX}; ` +
        "WebP q92; spritesheet JSON",
      frames: atlasNames,
    },
    checker: {
      bodyFrames: [...BODY_FRAMES],
      auraFrames: [AURA_FRAME],
      matteMethods: { body: "magenta-key", aura: "white-lift" },
      bodyHue: {
        min: bodyHue.min,
        max: bodyHue.max,
        minFraction: bodyHue.minFraction,
      },
      psnrThreshold: 25,
    },
    outputs: { atlas: atlasWebp, json: atlasJsonOut, review: reviewImage },
    verify:
      `bun tools/art/critter-check.ts --recipe ${RECIPES}/exp-e1-${id}.json ` +
      `--atlas ${atlasWebp}`,
  });

  return { atlas: atlasWebp, reviewImage };
}

// ----- combined review sheets ---------------------------------------------

async function combinedReview(
  images: string[],
  outPath: string,
  tile: string,
): Promise<void> {
  if (images.length === 0) return;
  await mkdirp(REVIEW);
  await mkdirp(SCRATCH);
  const tmp = `${SCRATCH}/combined-${Date.now()}.png`;
  await run([
    "magick",
    "montage",
    ...images,
    "-tile",
    tile,
    "-geometry",
    "+8+8",
    "-background",
    PAPER,
    tmp,
  ]);
  await run([
    "magick",
    tmp,
    "-resize",
    "1400x1400>",
    "-quality",
    "90",
    outPath,
  ]);
  await Bun.file(tmp).delete();
}

export async function build(filterIds: Set<string>): Promise<void> {
  await mkdirp(SCRATCH);
  await mkdirp(REVIEW);
  await mkdirp(RECIPES);
  await ensureFaeScaleReference();

  for (const spec of AREAS) {
    if (filterIds.size > 0 && !filterIds.has(spec.id)) continue;
    console.log(`build area ${spec.id}`);
    await buildArea(spec);
  }

  for (const spec of MINI_BOSSES) {
    if (filterIds.size > 0 && !filterIds.has(spec.id)) continue;
    console.log(`build mini-boss ${spec.id}`);
    await buildCritter(spec);
  }

  for (const spec of ROAMERS) {
    if (filterIds.size > 0 && !filterIds.has(spec.id)) continue;
    console.log(`build roamer ${spec.id}`);
    await buildCritter(spec);
  }

  // Rebuild combined contact sheets whenever all inputs exist.
  const act1Areas = AREAS.slice(0, 5).map(
    (a) => `${REVIEW}/exp-e1-area-${a.id}.jpg`,
  );
  if (act1Areas.every((p) => existsSync(p))) {
    await combinedReview(act1Areas, `${REVIEW}/exp-e1-areas-act1.jpg`, "3x2");
  }
  const act2Areas = AREAS.slice(5).map(
    (a) => `${REVIEW}/exp-e1-area-${a.id}.jpg`,
  );
  if (act2Areas.every((p) => existsSync(p))) {
    await combinedReview(act2Areas, `${REVIEW}/exp-e1-areas-act2.jpg`, "3x2");
  }
  const miniBossReviews = MINI_BOSSES.map(
    (c) => `${REVIEW}/exp-e1-critter-${c.id}.jpg`,
  );
  if (miniBossReviews.every((p) => existsSync(p))) {
    await combinedReview(
      miniBossReviews,
      `${REVIEW}/exp-e1-critters-minibosses.jpg`,
      "2x2",
    );
  }
  const roamerReviews = ROAMERS.map(
    (c) => `${REVIEW}/exp-e1-critter-${c.id}.jpg`,
  );
  if (roamerReviews.every((p) => existsSync(p))) {
    await combinedReview(
      roamerReviews,
      `${REVIEW}/exp-e1-critters-roamers.jpg`,
      "2x1",
    );
  }

  await writeRecipe("exp-e1-wave", {
    asset: "Art Wave E1",
    kind: "wave-index",
    model: MODEL,
    date: today(),
    areas: AREAS.map((a) => a.id),
    miniBosses: MINI_BOSSES.map((c) => c.id),
    roamers: ROAMERS.map((c) => c.id),
    commands: [
      "bun tools/art/build-exp-e1.ts generate",
      "bun tools/art/build-exp-e1.ts build",
    ],
    note:
      "Ships assets + recipes + review only; no content/ or src/ changes. " +
      "Kit prop-splitting deferred to Wave 2; ground kit plates shipped.",
    reviews: [
      `${REVIEW}/exp-e1-areas-act1.jpg`,
      `${REVIEW}/exp-e1-areas-act2.jpg`,
      `${REVIEW}/exp-e1-critters-minibosses.jpg`,
      `${REVIEW}/exp-e1-critters-roamers.jpg`,
    ],
  });
}

// ==========================================================================

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const mode = args[0] ?? "build";
  const force = args.includes("--force");
  const bodyOnly = args.includes("--body-only");
  const auraOnly = args.includes("--aura-only");
  const ids = new Set(
    args.slice(1).filter((token) => !token.startsWith("--")),
  );
  if (mode === "generate") await generate(force, ids, bodyOnly, auraOnly);
  else if (mode === "build") await build(ids);
  else throw new Error(`Unknown mode '${mode}'. Use 'generate' or 'build'.`);
}
