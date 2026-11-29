#!/usr/bin/env bun
/*
 * Art Wave E2 (Act 3 & Act 4): reproducible generator for the expansion art.
 *
 *   8 new area paintings (ground WebP tiles + ground.json in
 *     public/assets/areas/<id>/, matching the existing painting format):
 *     cavern-mirrors, cavern-resonance, cavern-heart, hot-springs,
 *     ancient-hollow, root-entry, canopy-bridges, starlight-nexus
 *   3 boss/guardian critter atlases + 3 roamer critter atlases
 *     (public/assets/critters/<id>/<id>.webp + <id>.json, 512px frames,
 *     chaos_idle_01 / chaos_burst_01 / soothed_01 / calm_idle_01 +
 *     chaos_aura_01, 3x2 1536x1024 atlas, baseline 504, anchor 0.5/0.984375,
 *     matching tools/art/critter-check.ts):
 *     quartz-guardian, ski-captain, dream-stag, echo-fox, quartz-badger,
 *     star-moth
 *
 * Recipes are written to art/recipes/exp-e2-*.json; JPEG review contact
 * sheets to art/review/exp-e2-*.jpg. Raw Gemini outputs stay in gitignored
 * art/scratch/; every paid call is logged by tools/art/gemini-image.ts.
 *
 *   bun tools/art/build-exp-e2.ts                 generate + build + review
 *   bun tools/art/build-exp-e2.ts --skip-generate rebuild from kept raws
 *   bun tools/art/build-exp-e2.ts --only <id>     one area or critter id
 *
 * Paid generation uses Gemini 3 Pro Image (gemini-3-pro-image), which the
 * owner has explicitly approved for Art Wave E2. GEMINI_API_KEY must be set
 * when generating.
 */
export {};

const MODEL = "gemini-3-pro-image";
const SCRATCH = "art/scratch/exp-e2";
const SOURCE = "art/source/exp-e2";
const ASSETS = "public/assets";
const RECIPES = "art/recipes";
const REVIEW = "art/review";
const PX_PER_UNIT = 2;
const PAPER = "#F5F1E0";
const CRITTER_FRAME = 512;
const CRITTER_BASELINE = 504;
const CRITTER_IDLE_HEIGHT = 380;
const CRITTER_PADDING = 12;
const BODY_NAMES: string[] = ["chaos_idle_01", "chaos_burst_01", "soothed_01", "calm_idle_01"];
const AURA_NAME = "chaos_aura_01";
const AURA_SOURCE = "art/source/critters/hamster/aura-white-raw.png";
const CREAM = "#F5F1E0";
const DARK = "#29283B";

// ---------------------------------------------------------------------------
// Typed JSON + process helpers (strict, no any, no casts).
// ---------------------------------------------------------------------------

type JsonValue = string | number | boolean | null | JsonValue[] | JsonRecord;
interface JsonRecord { [key: string]: JsonValue }

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: "inherit", stderr: "inherit" });
  if (await child.exited !== 0) throw new Error(`Command failed: ${command.join(" ")}`);
}

async function output(command: string[]): Promise<Uint8Array> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "inherit" });
  const bytes = new Uint8Array(await new Response(child.stdout).arrayBuffer());
  if (await child.exited !== 0) throw new Error(`Command failed: ${command.join(" ")}`);
  return bytes;
}

async function text(command: string[]): Promise<string> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "inherit" });
  const out = await new Response(child.stdout).text();
  if (await child.exited !== 0) throw new Error(`Command failed: ${command.join(" ")}`);
  return out;
}

async function mkdirp(path: string): Promise<void> {
  const child = Bun.spawn(["mkdir", "-p", path]);
  if (await child.exited !== 0) throw new Error(`Could not create ${path}`);
}

async function writeJson(path: string, value: JsonValue): Promise<void> {
  const directory = path.slice(0, path.lastIndexOf("/"));
  if (directory.length > 0) await mkdirp(directory);
  await Bun.write(path, `${JSON.stringify(value, null, 2)}\n`);
}

function flag(name: string): boolean {
  return Bun.argv.includes(`--${name}`);
}

function arg(name: string, fallback: string): string {
  const index = Bun.argv.indexOf(`--${name}`);
  return index >= 0 ? Bun.argv[index + 1] ?? fallback : fallback;
}

// ---------------------------------------------------------------------------
// Style blocks (docs/art/style-bible.md + docs/art/critters.md).
// ---------------------------------------------------------------------------

const STYLE_BLOCK =
  "Cloverhollow watercolor-and-ink game art, thin slightly irregular warm-brown ink contour " +
  "(#5B3530 darkest, #6D4339 softer), soft watercolor washes with soft edges, warm pastel " +
  `paper palette matching the reference paintings (paper tone ${PAPER}), broad friendly ` +
  "upper-left light, short soft shadows, gentle muted teal and navy accents, no black outlines, " +
  "no photorealism, not 3D, not pixel art, no text, no lettering, no labels, no arrows, " +
  "no logos, no people, no characters, no animals, no creatures, no bosses, no UI";

const AREA_BLOCK =
  "Create a single FULL-BLEED 3:2 environment painting filling 100% of the rectangular canvas " +
  "edge-to-edge. CRITICAL FRAMING: NO outer border, NO ink panel frame, NO blank cream paper " +
  "margin, NO floating isometric diamond diorama box. Gentle orthogonal three-quarter top-down " +
  "view matching the supplied Cloverhollow reference painting exactly. Wide, open, unobstructed " +
  "walkable ground occupying at least two thirds of the frame, with NO front wall blocking the " +
  "bottom edge and clear open entry/exit paths";

const CRITTER_BLOCK =
  "single animal only, full body never cropped, chibi proportions matching Cloverhollow " +
  "watercolor critters, thin warm-brown ink, soft watercolor washes, friendly calm expression, " +
  `flat pure green background #00FF00 for keying, no ground shadow, no floor, no text, ` +
  "no letters, no words, no sound-effect labels, no scene, no green or mint paint anywhere " +
  "on the animal, key colour #00FF00 only as flat background";

const CHAOS_BLOCK =
  "chaos-touched mischief (not danger): purple-and-teal spiral eyes, a few small light purple " +
  "curls, tiny lavender sparkles, a couple of small soft pink bubbles kept close to the body";

// ---------------------------------------------------------------------------
// Content tables (docs/story-expansion-plan.md Art Wave E2).
// ---------------------------------------------------------------------------

interface AreaSpec {
  id: string;
  title: string;
  width: number;   // logical units
  height: number;  // logical units
  land: string;
  refs: string[];
  theme: string;
}

const CAVERN_REFS = ["art/source/areas/cavern/cavern-bridge.png"];
const PASS_REFS = ["art/source/areas/pass/pass-final.png"];
const WOODS_REFS = [
  "art/source/areas/woods/woods-final.png",
  "art/source/areas/enchanted/enchanted-final.png",
];
const ENCHANTED_REFS = [
  "art/source/areas/mist/mist-final.png",
  "art/source/areas/enchanted/enchanted-final.png",
];

const AREAS: AreaSpec[] = [
  {
    id: "cavern-mirrors", title: "Hall of UV Prisms", width: 1650, height: 1100, land: "pass",
    refs: CAVERN_REFS,
    theme: "cozy watercolor crystal cavern chamber matching the supplied Crystal Cavern " +
      "painting: broad open damp pale-stone terrace across the center and lower two-thirds, " +
      "soft lavender and periwinkle crystal clusters framing the back and side walls, shallow " +
      "shimmering crystal chasm cracks tucked along the far upper-left and upper-right edges " +
      "(leaving wide open walkable stone across the middle), gentle blue-violet crystal glow, " +
      "clear arched stone passages on the upper-left and upper-right walls. Do NOT paint " +
      "floating mirrors, laser beams, or interactive puzzle objects on the floor",
  },
  {
    id: "cavern-resonance", title: "Chime Waterfall Vault", width: 1550, height: 1050, land: "pass",
    refs: CAVERN_REFS,
    theme: "cozy watercolor underground waterfall vault matching the supplied Crystal Cavern " +
      "painting: wide unobstructed wet cobblestone and frost-quartz stone floor filling the " +
      "central and lower two-thirds, a gentle cascading turquoise-and-lavender waterfall down " +
      "the upper-right slate cavern wall into a shallow shimmering edge pool, glowing quartz " +
      "chime crystals clustered along the back rock walls, clear arched stone doorway on the " +
      "upper-left wall, soft cool mist. Do NOT paint boulders blocking the floor or letters/runes",
  },
  {
    id: "cavern-heart", title: "Geode Heart Chamber", width: 1400, height: 950, land: "pass",
    refs: CAVERN_REFS,
    theme: "serene circular amethyst-and-quartz geode sanctuary chamber matching the supplied " +
      "Crystal Cavern painting: wide completely empty smooth warm-stone floor filling the " +
      "center and lower two-thirds (NO creature, NO stag, NO animal anywhere!), ringed along " +
      "the upper and side cavern walls by grand glowing amethyst, rose-quartz, and honey-amber " +
      "crystal clusters, a small quiet subterranean spring pool tucked by the upper-left wall, " +
      "and an open arched stone passage on the upper-right wall",
  },
  {
    id: "hot-springs", title: "Pinecone Hot Springs", width: 1650, height: 1100, land: "pass",
    refs: PASS_REFS,
    theme: "cozy snow-dusted mountain hot springs terrace matching the supplied Pinecone Pass " +
      "painting: wide open walkable snow-dusted cedar boardwalk and warm flagstone patio " +
      "filling the center and lower two-thirds, two steaming turquoise mineral hot-spring pools " +
      "tucked neatly near the upper-left and upper-right edges with bamboo water spouts and " +
      "warm steam puffs, a cozy wooden mountain rest bench and soft glowing paper lanterns along " +
      "the back cedar rail, snow-dusted pine trees framing the top and far side edges, clear " +
      "open snowy trails exiting the left and right edges",
  },
  {
    id: "ancient-hollow", title: "The Ancient Hollow", width: 1650, height: 1100, land: "forest",
    refs: WOODS_REFS,
    theme: "cathedral-like mossy forest glade matching the supplied Whispering Woods painting: " +
      "wide open sunlit emerald moss-and-clover clearing occupying two-thirds of the canvas, " +
      "framed around the outer perimeter by gnarled ancient hollow oak roots, tall mossy " +
      "standing stones set back along the edges, clusters of soft glowing lavender-pink fairy " +
      "mushrooms, tiny warm golden firefly trails, a clear mossy root archway at the upper " +
      "edge, and an open forest footpath entering from the east edge",
  },
  {
    id: "root-entry", title: "Woven Root Labyrinth", width: 1650, height: 1100, land: "enchanted",
    refs: ENCHANTED_REFS,
    theme: "dreamy Enchanted Forest root entrance matching the supplied Misty Path and " +
      "Enchanted Forest paintings: wide walkable pale mossy earth and broad smooth root-stone " +
      "terraces occupying two-thirds of the canvas, framed along the top and outer sides by " +
      "interlocking lavender-lit ancient tree roots, soft misty violet hollows along the outer " +
      "rim, floating pastel fairy spores, and clear glowing arched root passages at the left " +
      "and upper-right edges. Do NOT paint prisms, mirrors, or thorny barriers across the floor",
  },
  {
    id: "canopy-bridges", title: "Starlight Canopy Walk", width: 1650, height: 1100,
    land: "enchanted",
    refs: ENCHANTED_REFS,
    theme: "dreamy high Enchanted Canopy tree-bough terrace matching the supplied Enchanted " +
      "Forest painting: broad, wide, comfortably walkable ancient wooden tree-bough decks and " +
      "wide sturdy timber walkways occupying roughly two-thirds of the frame, cleanly connected " +
      "from left deck across a broad central bough plaza to an upper-right glowing archway " +
      "deck, hung along the outer branches with soft pastel flower lanterns, starlight " +
      "dewdrops, and misty twilight lavender-and-gold canopy foliage framing the edges",
  },
  {
    id: "starlight-nexus", title: "Heartwood Sanctuary Gate", width: 1500, height: 1000,
    land: "enchanted",
    refs: ENCHANTED_REFS,
    theme: "circular sanctuary glade beneath the Ancient Tree's lowest boughs matching the " +
      "supplied Enchanted Forest painting: wide open pale mossy-clover clearing filling the " +
      "entire center and lower two-thirds, framed along the upper wall by grand gnarled " +
      "glowing tree roots and a warm golden-lit Heartwood Sanctuary archway at upper-right, " +
      "with four small pastel glowing fairy crystal totems (lavender, mint, sky, peach) set " +
      "well back along the outer perimeter leaving the center completely unobstructed and open",
  },
];

interface HueSpec {
  min: number;
  max: number;
  minFraction: number;
}

interface CritterSpec {
  id: string;
  title: string;
  kind: string;      // boss | roamer
  land: string;
  theme: string;     // animal + palette + area
  hueHint: string;   // dominant body colour words
  bodyHue: HueSpec;
}

const CRITTERS: CritterSpec[] = [
  {
    id: "quartz-guardian", title: "Quartz Guardian Stag", kind: "boss",
    land: "Crystal Cavern Geode Heart Chamber",
    theme: "gentle chibi crystal-antlered mountain stag, soft sky-blue and pale lavender fur " +
      "with warm cream chest and muzzle, slender open-branching translucent white-and-amethyst " +
      "quartz antlers (open gaps between antler tines, NO webbing, NO green or mint anywhere), " +
      "warm brown ink contour, small lavender crystal shoulder accent, calm wise eyes, standing",
    hueHint: "sky blue, amethyst lavender, warm cream, warm brown",
    bodyHue: { min: 0.0, max: 0.25, minFraction: 0.12 },
  },
  {
    id: "ski-captain", title: "Captain Holt", kind: "boss", land: "Pinecone Hot Springs",
    theme: "friendly ski-patrol captain, small snowy owl or snowshoe hare in a tiny ski-patrol " +
      "uniform with a bright beacon, warm scarf, fur trim, snow-dusted pinecone accents, calm",
    hueHint: "warm brown, cream, muted red scarf, snow white",
    bodyHue: { min: 0.0, max: 0.3, minFraction: 0.15 },
  },
  {
    id: "dream-stag", title: "Dreamweaver Stag", kind: "boss", land: "Heartwood Sanctuary Gate",
    theme: "gentle chibi guardian spirit stag of the Enchanted Forest, soft lavender-lilac fur " +
      "with warm cream muzzle and chest, golden starlight speckles on flank, slender open " +
      "pale-lavender branching antlers, warm brown ink contour, serene ethereal watercolor",
    hueHint: "lavender, soft lilac, starlight gold, warm cream",
    bodyHue: { min: 0.0, max: 0.25, minFraction: 0.15 },
  },
  {
    id: "echo-fox", title: "Echo Fox", kind: "roamer", land: "Crystal Cavern woodland",
    theme: "small woodland fox, warm peach-orange fur, cream muzzle and chest, soft echo " +
      "ripple marks, large ears, fluffy tail, curious friendly, cavern moss accents",
    hueHint: "warm orange, peach, cream, brown",
    bodyHue: { min: 0.0, max: 0.3, minFraction: 0.15 },
  },
  {
    id: "quartz-badger", title: "Quartz Badger", kind: "roamer", land: "Crystal Cavern",
    theme: "small stout badger, soft grey and cream fur, a quartz crystal stripe, tiny crystal " +
      "sparkle accents, digging paws, friendly, cavern stone accents",
    hueHint: "soft grey, cream, quartz blue, brown",
    bodyHue: { min: 0.0, max: 0.3, minFraction: 0.15 },
  },
  {
    id: "star-moth", title: "Starlight Moth", kind: "roamer", land: "Enchanted Canopy",
    theme: "small adorable chibi moth, fluffy warm cream-and-lavender body, soft periwinkle " +
      "lavender wings with tiny golden starlight dots, big round friendly eyes, tiny feathered " +
      "antennae, warm brown ink contour, NO green anywhere on the moth",
    hueHint: "lavender, soft periwinkle, cream, starlight gold",
    bodyHue: { min: 0.60, max: 0.85, minFraction: 0.06 },
  },
];

// ---------------------------------------------------------------------------
// Gemini generation (reuses tools/art/gemini-image.ts; owner-approved paid).
// ---------------------------------------------------------------------------

async function gemini(prompt: string, refs: string[], out: string, ratio: string,
  imageSize: string): Promise<string> {
  await mkdirp(out.slice(0, out.lastIndexOf("/")));
  const command = [
    "bun", "tools/art/gemini-image.ts",
    "--model", MODEL,
    "--aspect-ratio", ratio,
    "--image-size", imageSize,
    "--prompt", prompt,
    ...refs.flatMap((ref) => ["--ref", ref]),
  ];
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "inherit" });
  const stdout = await new Response(child.stdout).text();
  if (await child.exited !== 0) throw new Error(`Gemini generation failed for ${out}`);
  const produced = stdout.trim().split("\n").map((line) => line.trim())
    .filter((line) => line.endsWith(".png")).at(-1);
  if (produced === undefined) throw new Error(`Gemini returned no image for ${out}`);
  await Bun.write(out, Bun.file(produced));
  return out;
}

// ---------------------------------------------------------------------------
// Connected components on a keyed sheet (mirrors build-owl / build-gull).
// ---------------------------------------------------------------------------

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
type Component = { area: number; bounds: Bounds; centre: Point };
const NEIGHBOURS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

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
    if (area >= 100) result.push({ area, bounds, centre: { x: sumX / area, y: sumY / area } });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Critter atlas build.
// ---------------------------------------------------------------------------

interface BuiltCritter {
  id: string;
  atlasImage: string;
  atlasJson: string;
  framesDir: string;
  sourceCrops: Record<string, string>;
}

async function buildCritter(spec: CritterSpec, rawSheet: string): Promise<BuiltCritter> {
  const frames = `${SCRATCH}/${spec.id}-frames`;
  await run(["rm", "-rf", frames]);
  await mkdirp(frames);
  const keyed = `${frames}/sheet-keyed.png`;
  await run(["bun", "tools/art/key-alpha.ts", "--input", rawSheet, "--output", keyed,
    "--key", "#00FF00", "--fuzz", "35%", "--despill", "edge", "--holes"]);
  const size = Number((await text(["magick", "identify", "-format", "%w", keyed])).trim()) || 2048;
  const alpha = await output(["magick", keyed, "-alpha", "extract", "-threshold", "1%",
    "-depth", "8", "gray:-"]);
  await Bun.file(keyed).delete();

  const found = components(alpha, size).sort((a, b) => b.area - a.area);
  const cellName = (point: Point, sheetSize: number): string => {
    const top = point.y < sheetSize / 2 ? 0 : 1;
    const left = point.x < sheetSize / 2 ? 0 : 1;
    const name = BODY_NAMES[top * 2 + left];
    if (name === undefined) throw new Error(`No grid cell at ${point.x},${point.y}`);
    return name;
  };
  const bodies = new Map<string, { component: Component; bounds: Bounds }>();
  for (const component of found.slice(0, 4)) {
    const name = cellName(component.centre, size);
    if (bodies.has(name)) throw new Error(`Two bodies in ${name} for ${spec.id}`);
    bodies.set(name, { component, bounds: { ...component.bounds } });
  }
  for (const mark of found.slice(4)) {
    const body = bodies.get(cellName(mark.centre, size));
    if (body === undefined) throw new Error(`A mark with no body for ${spec.id}`);
    body.bounds.left = Math.min(body.bounds.left, mark.bounds.left);
    body.bounds.top = Math.min(body.bounds.top, mark.bounds.top);
    body.bounds.right = Math.max(body.bounds.right, mark.bounds.right);
    body.bounds.bottom = Math.max(body.bounds.bottom, mark.bounds.bottom);
  }

  const idle = bodies.get("chaos_idle_01");
  if (idle === undefined) throw new Error(`No chaos idle body for ${spec.id}`);
  const idleHeight = idle.component.bounds.bottom - idle.component.bounds.top;
  let maxW = 1;
  let maxH = 1;
  for (const name of BODY_NAMES) {
    const body = bodies.get(name);
    if (body === undefined) throw new Error(`No ${name} body for ${spec.id}`);
    maxW = Math.max(maxW, body.bounds.right - body.bounds.left);
    maxH = Math.max(maxH, body.bounds.bottom - body.bounds.top);
  }
  const maxFit = CRITTER_FRAME - 24;
  const uniformRatio = Math.min(
    CRITTER_IDLE_HEIGHT / idleHeight,
    maxFit / maxW,
    maxFit / maxH,
  );
  const scalePercent = (uniformRatio * 100).toFixed(4);

  const sourceCrops: Record<string, string> = {};
  const sourceDir = `${SOURCE}/critters/${spec.id}`;
  await mkdirp(sourceDir);
  for (const name of BODY_NAMES) {
    const body = bodies.get(name);
    if (body === undefined) throw new Error(`No ${name} body for ${spec.id}`);
    const left = Math.max(0, body.bounds.left - CRITTER_PADDING);
    const top = Math.max(0, body.bounds.top - CRITTER_PADDING);
    const right = Math.min(size, body.bounds.right + CRITTER_PADDING);
    const bottom = Math.min(size, body.bounds.bottom + CRITTER_PADDING);
    const source = `${frames}/source-${name}.png`;
    await run(["magick", rawSheet, "-crop", `${right - left}x${bottom - top}+${left}+${top}`,
      "+repage", source]);
    const frame = `${frames}/${name}.png`;
    await run(["bun", "tools/art/postprocess.ts", "--input", source, "--output", frame,
      "--width", String(CRITTER_FRAME), "--height", String(CRITTER_FRAME),
      "--scale-percent", scalePercent, "--bottom-margin", "8",
      "--key", "#00FF00", "--fuzz", "35%", "--despill", "edge", "--holes"]);
    await run(["bun", "tools/art/drop-islands.ts", "--input", frame, "--output", frame,
      "--min", "120"]);
    await run(["bun", "tools/art/despill-edge.ts", "--input", frame, "--output", frame,
      "--key", "green", "--band", "6"]);
    const keptCrop = `${sourceDir}/source-${name}.png`;
    await Bun.write(keptCrop, Bun.file(source));
    sourceCrops[name] = keptCrop;
  }

  // Chaos aura: shared white-painted purple swirl, lifted, trimmed, 20%, centred.
  const auraAlpha = `${frames}/aura-alpha.png`;
  const auraScaled = `${frames}/aura-scaled.png`;
  const aura = `${frames}/${AURA_NAME}.png`;
  await run(["bun", "tools/art/white-to-alpha.ts", "--input", AURA_SOURCE, "--output", auraAlpha]);
  await run(["magick", auraAlpha, "-trim", "+repage", "-resize", "20%", auraScaled]);
  await run(["magick", "-size", `${CRITTER_FRAME}x${CRITTER_FRAME}`, "xc:none", auraScaled,
    "-gravity", "center", "-geometry", "+0+0", "-composite", aura]);

  const atlasNames = [...BODY_NAMES, AURA_NAME];
  const orderedFrames = atlasNames.map((name) => `${frames}/${name}.png`);
  const atlasDir = `${ASSETS}/critters/${spec.id}`;
  await mkdirp(atlasDir);
  const atlasPng = `${atlasDir}/${spec.id}.png`;
  const atlasWebp = `${atlasDir}/${spec.id}.webp`;
  await run(["magick", "montage", ...orderedFrames, "-tile", "3x2",
    "-geometry", `${CRITTER_FRAME}x${CRITTER_FRAME}+0+0`, "-background", "none", atlasPng]);
  await run(["magick", atlasPng, "-quality", "92", atlasWebp]);
  await Bun.file(atlasPng).delete();

  const atlasWidth = CRITTER_FRAME * 3;
  const atlasHeight = CRITTER_FRAME * 2;
  const frameData: Record<string, JsonValue> = {};
  for (const [index, name] of atlasNames.entries()) {
    frameData[name] = {
      frame: { x: (index % 3) * CRITTER_FRAME, y: Math.floor(index / 3) * CRITTER_FRAME,
        w: CRITTER_FRAME, h: CRITTER_FRAME },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: 0, y: 0, w: CRITTER_FRAME, h: CRITTER_FRAME },
      sourceSize: { w: CRITTER_FRAME, h: CRITTER_FRAME },
      anchor: { x: 0.5, y: CRITTER_BASELINE / CRITTER_FRAME },
    };
  }
  const animations: Record<string, JsonValue> = {};
  for (const name of atlasNames) animations[name.replace(/_01$/, "")] = [name];
  const atlasJsonPath = `${atlasDir}/${spec.id}.json`;
  await writeJson(atlasJsonPath, {
    frames: frameData,
    animations,
    meta: { image: `${spec.id}.webp`, size: { w: atlasWidth, h: atlasHeight }, scale: "1",
      baseline: CRITTER_BASELINE },
  });

  return { id: spec.id, atlasImage: atlasWebp, atlasJson: atlasJsonPath, framesDir: frames,
    sourceCrops };
}

// ---------------------------------------------------------------------------
// Area painting build.
// ---------------------------------------------------------------------------

interface BuiltArea {
  id: string;
  directory: string;
  groundJson: string;
  rawSource: string;
  paper: string;
}

async function samplePaper(imagePath: string): Promise<string> {
  const hex = (await text([
    "magick", imagePath, "-crop", "1x1+4+4", "+repage", "-format", "%[hex:u.p{0,0}]", "info:",
  ])).trim().slice(0, 6).toLowerCase();
  return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : PAPER;
}

async function buildArea(spec: AreaSpec, rawPainting: string): Promise<BuiltArea> {
  const srcWidth = spec.width * PX_PER_UNIT;
  const srcHeight = spec.height * PX_PER_UNIT;
  const outDir = `${ASSETS}/areas/${spec.id}`;
  await mkdirp(outDir);
  // Uniform resample + centre-crop the small ratio difference; never stretch.
  const tmp = `${SCRATCH}/${spec.id}-resized.png`;
  await run(["magick", rawPainting, "-resize", `${srcWidth}x${srcHeight}^`, "-gravity", "center",
    "-extent", `${srcWidth}x${srcHeight}`, tmp]);
  const paper = await samplePaper(tmp);
  const halfW = Math.floor(srcWidth / 2);
  const halfH = Math.floor(srcHeight / 2);
  const tiles = [
    { file: "ground_0_0.webp", x: 0, y: 0 },
    { file: "ground_1_0.webp", x: halfW, y: 0 },
    { file: "ground_0_1.webp", x: 0, y: halfH },
    { file: "ground_1_1.webp", x: halfW, y: halfH },
  ];
  for (const tile of tiles) {
    await run(["magick", tmp, "-crop", `${halfW}x${halfH}+${tile.x}+${tile.y}`, "+repage",
      "-quality", "86", `${outDir}/${tile.file}`]);
  }
  const groundJson = `${outDir}/ground.json`;
  await writeJson(groundJson, {
    area: spec.id,
    pxPerUnit: PX_PER_UNIT,
    width: srcWidth,
    height: srcHeight,
    paper,
    tiles: tiles.map((tile) => ({ file: tile.file, x: tile.x, y: tile.y,
      width: halfW, height: halfH })),
  });
  const keptRaw = `${SOURCE}/areas/${spec.id}/painting-raw.png`;
  await mkdirp(keptRaw.slice(0, keptRaw.lastIndexOf("/")));
  if (rawPainting !== keptRaw) await Bun.write(keptRaw, Bun.file(rawPainting));
  await Bun.file(tmp).delete();
  return { id: spec.id, directory: outDir, groundJson, rawSource: keptRaw, paper };
}

// ---------------------------------------------------------------------------
// Review contact sheets (JPEG ~90, <=1400px, cream + dark, phone row).
// ---------------------------------------------------------------------------

async function contactSheet(paths: string[], out: string, frameW: number, frameH: number,
  label = "%f"): Promise<void> {
  await mkdirp(out.slice(0, out.lastIndexOf("/")));
  const tmp = `${SCRATCH}/sheet-${out.slice(out.lastIndexOf("/") + 1).replace(/\.[a-z]+$/, "")}`;
  const full = `${tmp}.full.png`;
  const dark = `${tmp}.dark.png`;
  const phone = `${tmp}.phone.png`;
  const tile = `${Math.min(6, Math.max(1, paths.length))}x`;
  await run(["magick", "montage", ...paths, "-label", label, "-tile", tile,
    "-geometry", `${frameW}x${frameH}+12+28`, "-background", CREAM, "-fill", "#5B3530",
    "-pointsize", "18", "-gravity", "south", full]);
  await run(["magick", "montage", ...paths, "-label", label, "-tile", tile,
    "-geometry", `${frameW}x${frameH}+12+28`, "-background", DARK, "-fill", CREAM,
    "-pointsize", "18", "-gravity", "south", dark]);
  await run(["magick", "montage", ...paths, "-resize", "56%", "-tile", tile,
    "-geometry", "+12+12", "-background", CREAM, phone]);
  await run(["magick", full, dark, phone, "-background", CREAM, "-append",
    "-resize", "1400x1400>", "-quality", "90", out]);
  await Bun.file(full).delete();
  await Bun.file(dark).delete();
  await Bun.file(phone).delete();
}

async function areaReview(spec: AreaSpec, built: BuiltArea, out: string): Promise<void> {
  // Composite the four ground tiles back into a full painting, then a small sheet.
  const full = `${SCRATCH}/${spec.id}-full.png`;
  const top = `${SCRATCH}/${spec.id}-top.png`;
  const bottom = `${SCRATCH}/${spec.id}-bottom.png`;
  const tiles = built.directory;
  await run(["magick", `${tiles}/ground_0_0.webp`, `${tiles}/ground_1_0.webp`, "+append", top]);
  await run(["magick", `${tiles}/ground_0_1.webp`, `${tiles}/ground_1_1.webp`, "+append", bottom]);
  await run(["magick", top, bottom, "-append", full]);
  await magick(out, full);
  await Bun.file(full).delete();
  await Bun.file(top).delete();
  await Bun.file(bottom).delete();
}

async function magick(out: string, full: string): Promise<void> {
  await mkdirp(out.slice(0, out.lastIndexOf("/")));
  await run(["magick", full, "-resize", "1200x", `${SCRATCH}/area-small.png`]);
  await run(["magick", `${SCRATCH}/area-small.png`, "-quality", "90", out]);
}

// ---------------------------------------------------------------------------
// Recipes.
// ---------------------------------------------------------------------------

async function writeAreaRecipe(spec: AreaSpec, built: BuiltArea, prompt: string,
  refs: string[]): Promise<void> {
  const recipe: JsonValue = {
    asset: spec.id,
    status: "generated-art-wave-e2",
    model: MODEL,
    date: new Date().toISOString().slice(0, 10),
    title: spec.title,
    land: spec.land,
    referenceImages: refs,
    prompt,
    target: {
      logicalWidth: spec.width, logicalHeight: spec.height, pxPerUnit: PX_PER_UNIT,
      sourceWidth: spec.width * PX_PER_UNIT, sourceHeight: spec.height * PX_PER_UNIT,
      paper: built.paper,
    },
    processing:
      "Gemini 3 Pro Image full-bleed 3:2 at 2K; uniform resample + centre-crop small ratio " +
      `difference to ${spec.width * PX_PER_UNIT}x${spec.height * PX_PER_UNIT} (never stretch); ` +
      "split into 2x2 WebP tiles quality 86 (ground_0_0/ground_1_0/ground_0_1/ground_1_1); " +
      `ground.json paper ${built.paper}; no keying (opaque painting).`,
    rawSource: built.rawSource,
    outputs: [built.groundJson, `${built.directory}/ground_0_0.webp`,
      `${built.directory}/ground_1_0.webp`, `${built.directory}/ground_0_1.webp`,
      `${built.directory}/ground_1_1.webp`],
    review: `art/review/exp-e2-area-${spec.id}.jpg`,
    reproduce: `bun tools/art/build-exp-e2.ts --only ${spec.id}`,
  };
  await writeJson(`${RECIPES}/exp-e2-area-${spec.id}.json`, recipe);
}

async function writeCritterRecipe(spec: CritterSpec, built: BuiltCritter, rawSheet: string,
  prompt: string, refs: string[], bodyHue: JsonValue, psnrThreshold: number): Promise<void> {
  const recipe: JsonValue = {
    asset: spec.id,
    status: "generated-art-wave-e2",
    model: MODEL,
    date: new Date().toISOString().slice(0, 10),
    title: spec.title,
    kind: spec.kind,
    land: spec.land,
    referenceImages: refs,
    prompt,
    rawSheet,
    processing: {
      sheet: "2x2 grid: top-left chaos idle, top-right chaos burst, bottom-left soothed, " +
        "bottom-right calm idle; pure #00FF00 background",
      key: "#00FF00 border flood + enclosed holes at 35% fuzz; edge despill; 1px alpha erode; " +
        "trim; uniform scale so chaos idle body is 380px; 512x512 canvas; bottom margin 8; " +
        "debris <120px dropped; magenta/green spill removed; 3x2 WebP atlas quality 92",
      canvas: `${CRITTER_FRAME}x${CRITTER_FRAME}`, baseline: CRITTER_BASELINE,
      anchor: { x: 0.5, y: CRITTER_BASELINE / CRITTER_FRAME },
      atlas: `${CRITTER_FRAME * 3}x${CRITTER_FRAME * 2}`, idleBodyHeight: CRITTER_IDLE_HEIGHT,
      frames: [...BODY_NAMES, AURA_NAME],
      aura: `shared purple swirl ${AURA_SOURCE}, white-lifted, trimmed, 20%, centred`,
    },
    rawSources: built.sourceCrops,
    outputs: [built.atlasImage, built.atlasJson],
    checker: {
      note: "Run bun tools/art/critter-check.ts --recipe <this> --atlas " + built.atlasImage,
      bodyFrames: [...BODY_NAMES],
      auraFrames: [AURA_NAME],
      rawSources: built.sourceCrops,
      matteMethods: { body: "green-key", aura: "white-lift" },
      bodyHue,
      psnrThreshold,
    },
    review: `art/review/exp-e2-${spec.id}.jpg`,
    reproduce: `bun tools/art/build-exp-e2.ts --only ${spec.id}`,
  };
  await writeJson(`${RECIPES}/exp-e2-${spec.id}.json`, recipe);
}

// ---------------------------------------------------------------------------
// Main.
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const skipGenerate = flag("skip-generate");
  const only = arg("only", "");
  await mkdirp(SCRATCH);
  await mkdirp(SOURCE);

  const critterRefs = ["docs/art/concepts/npcs/npc_critter_set.png",
    "docs/art/concepts/npcs/chaos_raccoon.png"];

  // --- areas ---
  const builtAreas: BuiltArea[] = [];
  for (const spec of AREAS) {
    if (only.length > 0 && only !== spec.id) continue;
    const rawPath = `${SOURCE}/areas/${spec.id}/painting-raw.png`;
    const prompt =
      `${AREA_BLOCK}. ${spec.theme}. ${STYLE_BLOCK}. ` +
      "Match the supplied Cloverhollow reference painting's exact watercolor washes, warm-brown " +
      "ink weight, and full-bleed edge-to-edge composition with ZERO border, ZERO frame, ZERO " +
      "paper margin, ZERO text, ZERO labels, and ZERO characters or animals.";
    if (!skipGenerate || !(await Bun.file(rawPath).exists())) {
      await gemini(prompt, spec.refs, rawPath, "3:2", "2K");
    }
    const built = await buildArea(spec, rawPath);
    builtAreas.push(built);
    await areaReview(spec, built, `${REVIEW}/exp-e2-area-${spec.id}.jpg`);
    await writeAreaRecipe(spec, built, prompt, spec.refs);
    console.log(`area ${spec.id} -> ${built.directory}`);
  }

  // --- critters ---
  const builtCritters: BuiltCritter[] = [];
  for (const spec of CRITTERS) {
    if (only.length > 0 && only !== spec.id) continue;
    const rawPath = `${SOURCE}/critters/${spec.id}/body-sheet-raw.png`;
    const prompt =
      `${spec.theme}. ${CRITTER_BLOCK}. ${CHAOS_BLOCK}. ` +
      `Dominant body colour: ${spec.hueHint}. ` +
      "One square 1:1 sheet, 2x2 equal cells with wide gutters, no cell borders, " +
      "ALL 4 poses facing the EXACT same direction (3/4 left), identical silhouette scale " +
      "and baseline in every cell, full body centred in each cell with wide green margin, " +
      "PURE FLAT GREEN background #00FF00 everywhere outside the character. " +
      "Keep all floating sparkles/swirls modest and close to the body so all 4 poses have " +
      "nearly identical visual area. NEVER draw any text, letters, words, or labels anywhere. " +
      "Top-left: CHAOS IDLE, standing, purple-and-teal spiral eyes, 2-3 small light purple " +
      "swirls and tiny sparkles close to the body. " +
      "Top-right: CHAOS BURST, same standing pose slightly energetic with 3-4 small sparkles " +
      "and tiny pink bubbles kept compact near the body, same scale as top-left, uncropped. " +
      "Bottom-left: SOOTHED, calm smiling eyes, only 1-2 tiny fading lavender sparkles. " +
      "Bottom-right: CALM IDLE, normal dot eyes, happy gentle smile, zero chaos marks.";
    if (!skipGenerate || !(await Bun.file(rawPath).exists())) {
      await gemini(prompt, critterRefs, rawPath, "1:1", "2K");
    }
    const built = await buildCritter(spec, rawPath);
    builtCritters.push(built);
    const frames = BODY_NAMES.map((name) => `${built.framesDir}/${name}.png`);
    await contactSheet([...frames, `${built.framesDir}/${AURA_NAME}.png`],
      `${REVIEW}/exp-e2-${spec.id}.jpg`, CRITTER_FRAME, CRITTER_FRAME);
    const bodyHue: JsonRecord = {
      min: spec.bodyHue.min,
      max: spec.bodyHue.max,
      minFraction: spec.bodyHue.minFraction,
    };
    await writeCritterRecipe(spec, built, rawPath, prompt, critterRefs, bodyHue, 18);
    console.log(`critter ${spec.id} -> ${built.atlasImage}`);
  }

  console.log(`done: ${builtAreas.length} areas, ${builtCritters.length} critters`);
}

await main();
