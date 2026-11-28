#!/usr/bin/env bun
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type PinSpec = {
  id: string;
  label: string;
  sheet: "a" | "b";
  col: number;
  row: number;
};

const SHEET_A = "art/source/badges/sheet-a-raw.png";
const SHEET_B = "art/source/badges/sheet-b-raw.png";
const SCRATCH_DIR = "art/scratch/badges/frames";
const OUT_DIR = "public/assets/badges";
const REVIEW_DIR = "art/review";

const CELL_SIZE = 256;
const INNER_FIT = 224;
const ATLAS_COLS = 4;
const ATLAS_ROWS = 4;
const MIN_PSNR_DB = 42;

const PINS: readonly PinSpec[] = [
  { id: "lucky-clover", label: "Lucky Clover", sheet: "a", col: 0, row: 0 },
  { id: "steady-star", label: "Steady Star", sheet: "a", col: 1, row: 0 },
  { id: "counter-bell", label: "Counter Bell", sheet: "a", col: 2, row: 0 },
  { id: "bubble-charm", label: "Bubble Charm", sheet: "a", col: 3, row: 0 },
  { id: "sparkle-magnet", label: "Sparkle Magnet", sheet: "a", col: 0, row: 1 },
  { id: "swift-sneakers", label: "Swift Sneakers", sheet: "a", col: 1, row: 1 },
  { id: "treat-saver", label: "Treat Saver", sheet: "a", col: 2, row: 1 },
  { id: "buddy-beat", label: "Buddy Beat", sheet: "a", col: 3, row: 1 },
  { id: "encore-ribbon", label: "Encore Ribbon", sheet: "b", col: 0, row: 0 },
  { id: "cozy-apron", label: "Cozy Apron", sheet: "b", col: 1, row: 0 },
  { id: "lullaby-bell", label: "Lullaby Bell", sheet: "b", col: 2, row: 0 },
  { id: "lasso-loop", label: "Lasso Loop", sheet: "b", col: 0, row: 1 },
  { id: "feelings-glasses", label: "Feelings Glasses", sheet: "b", col: 1, row: 1 },
  { id: "friendship-ribbon", label: "Friendship Ribbon", sheet: "b", col: 2, row: 1 },
];

async function run(cmd: string[]): Promise<string> {
  const proc = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    throw new Error(`${cmd.join(" ")} failed (${code}): ${stderr.trim()}`);
  }
  return stdout.trim();
}

async function imageSize(path: string): Promise<{ w: number; h: number }> {
  const out = await run(["magick", "identify", "-format", "%w %h", path]);
  const [wText, hText] = out.split(" ");
  const w = Number(wText);
  const h = Number(hText);
  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    throw new Error(`Invalid dimensions for ${path}: ${out}`);
  }
  return { w, h };
}

async function verifyCleanFrame(path: string, id: string, isGreenKey: boolean): Promise<void> {
  const proc = Bun.spawn(["magick", path, "-alpha", "on", "-depth", "8", "rgba:-"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const bytes = new Uint8Array(await new Response(proc.stdout).arrayBuffer());
  if ((await proc.exited) !== 0 || bytes.length !== CELL_SIZE * CELL_SIZE * 4) {
    throw new Error(`Could not read RGBA bytes for ${id}`);
  }
  let opaque = 0;
  let edgeViolations = 0;
  let spillPixels = 0;
  for (let y = 0; y < CELL_SIZE; y += 1) {
    for (let x = 0; x < CELL_SIZE; x += 1) {
      const off = (y * CELL_SIZE + x) * 4;
      const r = bytes[off] ?? 0;
      const g = bytes[off + 1] ?? 0;
      const b = bytes[off + 2] ?? 0;
      const a = bytes[off + 3] ?? 0;
      if (a > 0) {
        opaque += 1;
        if (x < 4 || x >= CELL_SIZE - 4 || y < 4 || y >= CELL_SIZE - 4) {
          edgeViolations += 1;
        }
        if (isGreenKey && g > Math.max(r, b) + 28) spillPixels += 1;
        if (!isGreenKey && Math.min(r, b) > g + 28) spillPixels += 1;
      }
    }
  }
  if (opaque < 3000) {
    throw new Error(`${id}: suspiciously few opaque pixels (${opaque})`);
  }
  if (edgeViolations > 0) {
    throw new Error(`${id}: ${edgeViolations} non-zero alpha pixels in 4px outer border`);
  }
  if (spillPixels > 0) {
    throw new Error(`${id}: ${spillPixels} leftover chroma-key spill pixels`);
  }
}

async function measurePsnr(referencePath: string, candidatePath: string): Promise<number> {
  const proc = Bun.spawn(
    ["magick", "compare", "-metric", "PSNR", referencePath, candidatePath, "null:"],
    { stdout: "pipe", stderr: "pipe" },
  );
  const stderr = await new Response(proc.stderr).text();
  const code = await proc.exited;
  if (code > 1) throw new Error(`magick compare failed (${code}): ${stderr.trim()}`);
  const token = stderr.trim().split(/\s+/)[0] ?? "";
  if (token === "inf" || token === "1.#INF") return Number.POSITIVE_INFINITY;
  const val = Number.parseFloat(token);
  if (!Number.isFinite(val)) throw new Error(`Bad PSNR "${stderr.trim()}"`);
  return val;
}

async function keyGreenSlivers(input: string, output: string): Promise<void> {
  const { w, h } = await imageSize(input);
  const proc = Bun.spawn(["magick", input, "-alpha", "on", "-depth", "8", "rgba:-"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const bytes = new Uint8Array(await new Response(proc.stdout).arrayBuffer());
  if ((await proc.exited) !== 0 || bytes.length !== w * h * 4) {
    throw new Error(`Could not read RGBA bytes from ${input}`);
  }
  for (let i = 0; i < bytes.length; i += 4) {
    const r = bytes[i] ?? 0;
    const g = bytes[i + 1] ?? 0;
    const b = bytes[i + 2] ?? 0;
    const a = bytes[i + 3] ?? 0;
    if (a === 0) continue;
    // Sheet B has zero green pigment; narrow white+green anti-aliased keyhole
    // slivers stay bright pastel green (g >= 180, g - max(r, b) >= 32, r ~= b).
    if (g >= 180 && g - Math.max(r, b) >= 32 && Math.abs(r - b) <= 24) {
      bytes[i + 3] = 0;
    }
  }
  const write = Bun.spawn(
    ["magick", "-size", `${w}x${h}`, "-depth", "8", "rgba:-", `PNG32:${output}`],
    { stdin: "pipe", stderr: "pipe" },
  );
  write.stdin.write(bytes);
  await write.stdin.end();
  if ((await write.exited) !== 0) {
    throw new Error(`Could not write ${output}`);
  }
}

mkdirSync(SCRATCH_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(REVIEW_DIR, { recursive: true });

const sizeA = await imageSize(SHEET_A);
const sizeB = await imageSize(SHEET_B);

const framePaths: string[] = [];

for (const pin of PINS) {
  const isA = pin.sheet === "a";
  const src = isA ? SHEET_A : SHEET_B;
  const cols = isA ? 4 : 3;
  const rows = 2;
  const sheetSize = isA ? sizeA : sizeB;
  const cellW = Math.floor(sheetSize.w / cols);
  const cellH = Math.floor(sheetSize.h / rows);
  const cropX = pin.col * cellW;
  const cropY = pin.row * cellH;
  const rawCrop = join(SCRATCH_DIR, `${pin.id}-crop.png`);
  const keyed = join(SCRATCH_DIR, `${pin.id}-keyed.png`);
  const despilled = join(SCRATCH_DIR, `${pin.id}-despilled.png`);
  const finalFrame = join(SCRATCH_DIR, `${pin.id}.png`);

  await run([
    "magick",
    src,
    "-crop",
    `${cellW}x${cellH}+${cropX}+${cropY}`,
    "+repage",
    rawCrop,
  ]);
  await run([
    "bun",
    "tools/art/key-alpha.ts",
    "--input",
    rawCrop,
    "--output",
    keyed,
    "--key",
    isA ? "#FF00FF" : "#00FF00",
    "--fuzz",
    "28%",
    "--holes",
    "--despill",
    "none",
  ]);
  const cleanedKey = join(SCRATCH_DIR, `${pin.id}-clean.png`);
  if (!isA) {
    await keyGreenSlivers(keyed, cleanedKey);
  }
  await run([
    "bun",
    "tools/art/despill-edge.ts",
    "--input",
    isA ? keyed : cleanedKey,
    "--output",
    despilled,
    "--key",
    isA ? "magenta" : "green",
    "--band",
    "6",
  ]);
  await run([
    "magick",
    despilled,
    "-trim",
    "+repage",
    "-resize",
    `${INNER_FIT}x${INNER_FIT}`,
    "-background",
    "none",
    "-gravity",
    "center",
    "-extent",
    `${CELL_SIZE}x${CELL_SIZE}`,
    "PNG32:" + finalFrame,
  ]);
  await verifyCleanFrame(finalFrame, pin.id, !isA);
  framePaths.push(finalFrame);
  console.log(`processed ${pin.id}`);
}

const atlasW = ATLAS_COLS * CELL_SIZE;
const atlasH = ATLAS_ROWS * CELL_SIZE;
const atlasPng = join(SCRATCH_DIR, "badges-atlas.png");
const atlasWebp = join(OUT_DIR, "badges.webp");
const atlasJsonPath = join(OUT_DIR, "badges.json");

const blankCell = join(SCRATCH_DIR, "blank.png");
await run(["magick", "-size", `${CELL_SIZE}x${CELL_SIZE}`, "xc:none", `PNG32:${blankCell}`]);
const totalCells = ATLAS_COLS * ATLAS_ROWS;
const montageInputs = [...framePaths];
while (montageInputs.length < totalCells) montageInputs.push(blankCell);

await run([
  "magick",
  "montage",
  ...montageInputs,
  "-tile",
  `${ATLAS_COLS}x${ATLAS_ROWS}`,
  "-geometry",
  `${CELL_SIZE}x${CELL_SIZE}+0+0`,
  "-background",
  "none",
  `PNG32:${atlasPng}`,
]);

await run(["cwebp", "-quiet", "-q", "92", "-alpha_q", "100", "-m", "6", atlasPng, "-o", atlasWebp]);
let psnr = await measurePsnr(atlasPng, atlasWebp);
let mode = "q92";
if (psnr < MIN_PSNR_DB) {
  await run(["cwebp", "-quiet", "-lossless", "-z", "9", atlasPng, "-o", atlasWebp]);
  psnr = await measurePsnr(atlasPng, atlasWebp);
  mode = "lossless";
}
if (psnr < MIN_PSNR_DB) {
  throw new Error(`badges.webp PSNR ${psnr.toFixed(2)} dB below ${MIN_PSNR_DB} dB`);
}

const frames: Record<string, unknown> = {};
PINS.forEach((pin, index) => {
  const col = index % ATLAS_COLS;
  const row = Math.floor(index / ATLAS_COLS);
  frames[pin.id] = {
    frame: { x: col * CELL_SIZE, y: row * CELL_SIZE, w: CELL_SIZE, h: CELL_SIZE },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: CELL_SIZE, h: CELL_SIZE },
    sourceSize: { w: CELL_SIZE, h: CELL_SIZE },
  };
});

const atlasJson = {
  frames,
  meta: {
    app: "wilds-of-cloverhollow",
    version: "1.0",
    image: "badges.webp",
    format: "RGBA8888",
    size: { w: atlasW, h: atlasH },
    scale: "1",
  },
};
writeFileSync(atlasJsonPath, `${JSON.stringify(atlasJson, null, 2)}\n`);

async function buildReviewSheet(bg: string, fg: string, outPath: string): Promise<void> {
  const labeled: string[] = [];
  for (const pin of PINS) {
    const srcFrame = join(SCRATCH_DIR, `${pin.id}.png`);
    const tile = join(SCRATCH_DIR, `${pin.id}-tile-${bg.replace("#", "")}.png`);
    await run([
      "magick",
      "-size",
      "280x316",
      `xc:${bg}`,
      srcFrame,
      "-gravity",
      "north",
      "-geometry",
      "+0+8",
      "-composite",
      "-fill",
      fg,
      "-gravity",
      "south",
      "-pointsize",
      "20",
      "-annotate",
      "+0+16",
      pin.label,
      tile,
    ]);
    labeled.push(tile);
  }
  await run([
    "magick",
    "montage",
    ...labeled,
    "-tile",
    "5x3",
    "-geometry",
    "+8+8",
    "-background",
    bg,
    "-resize",
    "1360x1360>",
    "-quality",
    "90",
    outPath,
  ]);
}

await buildReviewSheet("#f8edcf", "#47321f", join(REVIEW_DIR, "charm-pins-cream.jpg"));
await buildReviewSheet("#282034", "#fbf6e9", join(REVIEW_DIR, "charm-pins-dark.jpg"));

const bytes = statSync(atlasWebp).size;
const psnrText = Number.isFinite(psnr) ? `${psnr.toFixed(2)} dB` : "inf dB";
console.log(
  `Built ${atlasWebp} (${(bytes / 1024).toFixed(1)} KB, ${mode}, PSNR ${psnrText}) + review JPEGs`,
);
