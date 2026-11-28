#!/usr/bin/env bun
// Builds Fae's two-frame battle-defeat faint atlas (faint_kneel_01, faint_down_01)
// from art/source/fae/fae-faint-raw.png without touching the approved fae.webp atlas.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const RAW_SOURCE = "art/source/fae/fae-faint-raw.png";
const SCRATCH = "art/scratch/fae-faint-build";
const OUTPUT_DIR = "public/assets/characters/fae";
const PNG_ATLAS = `${SCRATCH}/fae-faint.png`;
const WEBP_ATLAS = `${OUTPUT_DIR}/fae-faint.webp`;
const JSON_ATLAS = `${OUTPUT_DIR}/fae-faint.json`;
const WIDTH = 384;
const HEIGHT = 384;
const BASELINE = 375;
const SCALE_PERCENT = "20";
const FRAME_NAMES = ["faint_kneel_01", "faint_down_01"] as const;

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: "inherit", stderr: "inherit" });
  if (await child.exited !== 0) throw new Error(`Command failed: ${command.join(" ")}`);
}

rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(`${SCRATCH}/frames`, { recursive: true });
mkdirSync(OUTPUT_DIR, { recursive: true });

await run([
  "bun", "tools/art/extract-strip.ts",
  "--input", RAW_SOURCE,
  "--output", `${SCRATCH}/raw`,
  "--expected", String(FRAME_NAMES.length),
  "--key", "#00FF00",
  "--fuzz", "18%",
  "--despill", "none",
]);

for (const [index, name] of FRAME_NAMES.entries()) {
  const raw = `${SCRATCH}/raw/raw-${String(index + 1).padStart(2, "0")}.png`;
  const frame = `${SCRATCH}/frames/${name}.png`;
  await run([
    "bun", "tools/art/postprocess.ts",
    "--input", raw,
    "--output", frame,
    "--width", String(WIDTH),
    "--height", String(HEIGHT),
    "--scale-percent", SCALE_PERCENT,
    "--bottom-margin", String(HEIGHT - BASELINE - 1),
    "--fuzz", "18%",
    "--key", "#00FF00",
    "--despill", "none",
    "--holes",
  ]);
  await run([
    "bun", "tools/art/despill-edge.ts",
    "--input", frame,
    "--output", frame,
    "--key", "green",
    "--band", "10",
  ]);
  await run(["bun", "tools/art/clean-alpha.ts", "--input", frame, "--output", frame]);
}

await run([
  "magick", "montage",
  ...FRAME_NAMES.map((name) => `${SCRATCH}/frames/${name}.png`),
  "-tile", `${FRAME_NAMES.length}x1`,
  "-geometry", `${WIDTH}x${HEIGHT}+0+0`,
  "-background", "none", "-alpha", "on",
  PNG_ATLAS,
]);

await run([
  "cwebp", "-quiet", "-q", "92", "-alpha_q", "100", "-m", "6",
  PNG_ATLAS, "-o", WEBP_ATLAS,
]);

const frames = Object.fromEntries(
  FRAME_NAMES.map((name, index) => [
    name,
    {
      frame: { x: index * WIDTH, y: 0, w: WIDTH, h: HEIGHT },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: 0, y: 0, w: WIDTH, h: HEIGHT },
      sourceSize: { w: WIDTH, h: HEIGHT },
      anchor: { x: 0.5, y: BASELINE / HEIGHT },
    },
  ]),
);

const sheet = {
  frames,
  animations: {
    faint_kneel: ["faint_kneel_01"],
    faint_down: ["faint_down_01"],
  },
  meta: {
    image: "fae-faint.webp",
    size: { w: FRAME_NAMES.length * WIDTH, h: HEIGHT },
    scale: "1",
    baseline: BASELINE,
  },
};

writeFileSync(JSON_ATLAS, `${JSON.stringify(sheet, null, 2)}\n`);
console.log(`Built ${WEBP_ATLAS} and ${JSON_ATLAS}`);
