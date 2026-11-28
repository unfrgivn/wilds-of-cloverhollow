#!/usr/bin/env bun
/**
 * Deterministically builds Art Wave B4 — Fae's Clubhouse Magical Garden Beds &
 * Inventor Workbench spritesheet (`public/assets/props/clubhouse-garden/`),
 * review contact sheet (`art/review/e8-clubhouse-garden-props.jpg`), and prints
 * the exact workbench silhouette columns for `content/props/clubhouse.json`.
 *
 *   bun tools/art/build-clubhouse-garden.ts
 *   bun tools/art/optimize-atlases.ts
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
export {};

const SOURCE = "art/source/props/clubhouse-garden";
const SCRATCH = "art/scratch/clubhouse-garden";
const OUT_DIR = "public/assets/props/clubhouse-garden";
const KEY = "#FF00FF";
const FUZZ = "20%";

type CellJob = {
  name: string;
  input: string;
  crop?: string;
  scalePercent: string;
  width: number;
  height: number;
  bottomMargin: number;
};

const ROW1_X = [0, 857, 1688, 2528] as const;
const ROW1_Y = [0, 818, 1696] as const;
const ROW2_X = [0, 882, 1659, 2528] as const;
const ROW2_Y = [0, 848, 1696] as const;

function gridCrop(
  xs: readonly [number, number, number, number],
  ys: readonly [number, number, number],
  col: 0 | 1 | 2,
  row: 0 | 1,
): string {
  const x0 = xs[col];
  const x1 = xs[col + 1] ?? x0;
  const y0 = ys[row];
  const y1 = ys[row + 1] ?? y0;
  return `${x1 - x0}x${y1 - y0}+${x0}+${y0}`;
}

const BED_SIZE = { width: 160, height: 160, bottomMargin: 8 } as const;

const JOBS: readonly CellJob[] = [
  {
    name: "inventor-workbench",
    input: `${SOURCE}/workbench-raw.png`,
    scalePercent: "8.80",
    width: 200,
    height: 200,
    bottomMargin: 10,
  },
  {
    name: "bed-empty",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 0, 0),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "sunberry-seedling",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 1, 0),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "sunberry-sprout",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 2, 0),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "sunberry-blooming",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 0, 1),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "snowdrop-clover-seedling",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 1, 1),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "snowdrop-clover-sprout",
    input: `${SOURCE}/beds-row1-raw.png`,
    crop: gridCrop(ROW1_X, ROW1_Y, 2, 1),
    scalePercent: "15.68",
    ...BED_SIZE,
  },
  {
    name: "snowdrop-clover-blooming",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 0, 0),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "bubblegum-mint-seedling",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 1, 0),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "bubblegum-mint-sprout",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 2, 0),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "bubblegum-mint-blooming",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 0, 1),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "starlight-berry-seedling",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 1, 1),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "starlight-berry-sprout",
    input: `${SOURCE}/beds-row2-raw.png`,
    crop: gridCrop(ROW2_X, ROW2_Y, 2, 1),
    scalePercent: "16.57",
    ...BED_SIZE,
  },
  {
    name: "starlight-berry-blooming",
    input: `${SOURCE}/starlight-berry-blooming-raw.png`,
    scalePercent: "8.47",
    ...BED_SIZE,
  },
];

function run(command: string[]): void {
  const proc = Bun.spawnSync(command, { stdout: "inherit", stderr: "inherit" });
  if (proc.exitCode !== 0) {
    throw new Error(`Command failed (${proc.exitCode}): ${command.join(" ")}`);
  }
}

rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(`${SCRATCH}/crops`, { recursive: true });
mkdirSync(`${SCRATCH}/frames`, { recursive: true });
mkdirSync(`${SCRATCH}/review`, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync("art/review", { recursive: true });

for (const job of JOBS) {
  const cropped = `${SCRATCH}/crops/${job.name}.png`;
  const keyed = `${SCRATCH}/crops/${job.name}-keyed.png`;
  const scaled = `${SCRATCH}/crops/${job.name}-scaled.png`;
  const frameOut = `${SCRATCH}/frames/${job.name}.png`;

  if (job.crop !== undefined) {
    run(["magick", job.input, "-crop", job.crop, "+repage", cropped]);
  } else {
    run(["magick", job.input, cropped]);
  }

  // Key background + enclosed gaps cleanly without touching interior browns/lavenders.
  run([
    "bun",
    "tools/art/key-alpha.ts",
    "--input",
    cropped,
    "--output",
    keyed,
    "--key",
    KEY,
    "--fuzz",
    FUZZ,
    "--holes",
    "--despill",
    "none",
  ]);
  run([
    "bun",
    "tools/art/despill-edge.ts",
    "--input",
    keyed,
    "--output",
    keyed,
    "--key",
    "magenta",
    "--band",
    "4",
  ]);
  run([
    "bun",
    "tools/art/drop-islands.ts",
    "--input",
    keyed,
    "--output",
    keyed,
    "--min",
    "40",
  ]);
  run([
    "magick",
    keyed,
    "-trim",
    "+repage",
    "-filter",
    "Lanczos",
    "-resize",
    `${job.scalePercent}%`,
    scaled,
  ]);
  run([
    "magick",
    "-size",
    `${job.width}x${job.height}`,
    "xc:none",
    scaled,
    "-gravity",
    "south",
    "-geometry",
    `+0+${job.bottomMargin}`,
    "-composite",
    "-strip",
    `PNG32:${frameOut}`,
  ]);
}

// Pack spritesheet: Row 0 = workbench (200x200) + 4 beds (4*160 + 16 = 656 -> total 860 <= 864),
// Row 1 = 5 beds (820x160), Row 2 = 4 beds (656x160). Canvas: 864 x 528.
const PAD = 4;
const ATLAS_W = 864;
const ATLAS_H = 200 + PAD + 160 + PAD + 160;

type PlacedFrame = {
  job: CellJob;
  x: number;
  y: number;
};

const placed: PlacedFrame[] = [];
const wb = JOBS[0];
if (wb === undefined) throw new Error("Missing workbench job");
placed.push({ job: wb, x: 0, y: 0 });
const bedJobs = JOBS.slice(1);
for (let i = 0; i < bedJobs.length; i += 1) {
  const job = bedJobs[i];
  if (job === undefined) continue;
  if (i < 4) {
    placed.push({ job, x: 200 + PAD + i * (160 + PAD), y: 0 });
  } else if (i < 9) {
    placed.push({ job, x: (i - 4) * (160 + PAD), y: 200 + PAD });
  } else {
    placed.push({ job, x: (i - 9) * (160 + PAD), y: 200 + PAD + 160 + PAD });
  }
}

const compositeArgs: string[] = ["-size", `${ATLAS_W}x${ATLAS_H}`, "xc:none"];
for (const item of placed) {
  compositeArgs.push(
    `${SCRATCH}/frames/${item.job.name}.png`,
    "-geometry",
    `+${item.x}+${item.y}`,
    "-composite",
  );
}
const atlasPng = `${OUT_DIR}/clubhouse-garden.png`;
run(["magick", ...compositeArgs, "-strip", `PNG32:${atlasPng}`]);

const frames: Record<string, unknown> = {};
for (const item of placed) {
  const { width, height, bottomMargin, name } = item.job;
  const anchorY = Number(((height - bottomMargin) / height).toFixed(6));
  frames[name] = {
    frame: { x: item.x, y: item.y, w: width, h: height },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: width, h: height },
    sourceSize: { w: width, h: height },
    anchor: { x: 0.5, y: anchorY },
  };
}

const atlasJson = {
  frames,
  meta: {
    image: "clubhouse-garden.png",
    format: "RGBA8888",
    size: { w: ATLAS_W, h: ATLAS_H },
    scale: "1",
  },
};
writeFileSync(
  `${OUT_DIR}/clubhouse-garden.json`,
  `${JSON.stringify(atlasJson, null, 2)}\n`,
);

// Build dual-background contact review sheet (cream #F5F1E0 and dark #2A2233) <= 1400 px wide.
const reviewTiles: string[] = [];
for (const bg of [
  { tag: "cream", color: "#F5F1E0", text: "#3E2A1E" },
  { tag: "dark", color: "#2A2233", text: "#F5F1E0" },
] as const) {
  const tiles: string[] = [];
  for (const job of JOBS) {
    const tile = `${SCRATCH}/review/${bg.tag}-${job.name}.png`;
    run([
      "magick",
      "-size",
      "180x180",
      `xc:${bg.color}`,
      `${SCRATCH}/frames/${job.name}.png`,
      "-resize",
      "164x164>",
      "-gravity",
      "center",
      "-composite",
      "-gravity",
      "south",
      "-background",
      bg.color,
      "-splice",
      "0x22",
      "-pointsize",
      "12",
      "-fill",
      bg.text,
      "-annotate",
      "+0+4",
      job.name,
      tile,
    ]);
    tiles.push(tile);
  }
  const panel = `${SCRATCH}/review/panel-${bg.tag}.png`;
  run([
    "magick",
    "montage",
    ...tiles,
    "-tile",
    "7x2",
    "-geometry",
    "+4+4",
    "-background",
    bg.color,
    panel,
  ]);
  reviewTiles.push(panel);
}

const reviewJpg = "art/review/e8-clubhouse-garden-props.jpg";
run([
  "magick",
  ...reviewTiles,
  "-append",
  "-resize",
  "1360x>",
  "-quality",
  "90",
  reviewJpg,
]);

// Compute 5-unit (10 px) silhouette columns for `inventor-workbench` at anchor (0.5, 244/256).
const rawAlphaProc = Bun.spawnSync(
  [
    "magick",
    `${SCRATCH}/frames/inventor-workbench.png`,
    "-alpha",
    "extract",
    "-threshold",
    "15%",
    "-depth",
    "8",
    "gray:-",
  ],
  { stdout: "pipe", stderr: "inherit" },
);
if (rawAlphaProc.exitCode !== 0) throw new Error("Failed reading workbench alpha");
const alphaBytes = new Uint8Array(rawAlphaProc.stdout);
const wbW = 200;
const wbH = 200;
const anchorX = 100;
const anchorY = 190;
const stepPx = 10; // 5 world units = 10 painting px
const leftUnit = -50;
const numCols = 20;
const columns: string[] = [];
for (let c = 0; c < numCols; c += 1) {
  const xStart = Math.round(anchorX + (leftUnit + c * 5) * 2);
  const xEnd = xStart + stepPx;
  const runs: number[] = [];
  let inRun = false;
  let runStart = 0;
  for (let y = 0; y < wbH; y += 1) {
    let opaque = false;
    for (let x = Math.max(0, xStart); x < Math.min(wbW, xEnd); x += 1) {
      if ((alphaBytes[y * wbW + x] ?? 0) > 0) {
        opaque = true;
        break;
      }
    }
    if (opaque && !inRun) {
      inRun = true;
      runStart = y;
    } else if (!opaque && inRun) {
      inRun = false;
      runs.push(Math.round((runStart - anchorY) / 2), Math.round((y - 1 - anchorY) / 2));
    }
  }
  if (inRun) {
    runs.push(Math.round((runStart - anchorY) / 2), Math.round((wbH - 1 - anchorY) / 2));
  }
  columns.push(runs.join(" "));
}
writeFileSync(
  `${SCRATCH}/workbench-silhouette.json`,
  `${JSON.stringify({ left: leftUnit, step: 5, columns }, null, 2)}\n`,
);
console.log(`Built ${atlasPng} + ${reviewJpg} (14 frames)`);
