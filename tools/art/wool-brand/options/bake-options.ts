// Sews the candidate emblems and lays them out beside the shipped one. Writes nothing that
// ships.  bun tools/art/wool-brand/options/bake-options.ts [A B ...]
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { createServer } from "vite";

const work = "art/scratch/emblem", sheet = "art/review/emblem-options.jpg";
const keys = ["A", "B", "C", "D", "E", "F"];
const only = process.argv.slice(2);
const PLUM = "#3b2a63";

function magick(...args: string[]): void {
  const made = Bun.spawnSync(["magick", ...args]);
  if (made.exitCode !== 0) throw new Error(made.stderr.toString());
}

await mkdir(`${work}`, { recursive: true });
await mkdir("art/review/emblem-options", { recursive: true });
const server = await createServer({ configFile: false, root: ".", publicDir: false,
  logLevel: "error", server: { port: 5197, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const key of only.length === 0 ? keys : only) for (const kind of ["icon", "cut"]) {
    const page = await browser.newPage();
    page.on("console", (line) => { if (line.type() === "error") console.error(line.text()); });
    page.on("pageerror", (error) => console.error(error.message));
    await page.goto("http://localhost:5197/tools/art/wool-brand/options/options.html");
    await page.waitForFunction("window.studio !== undefined", undefined, { timeout: 60_000 });
    const url: unknown = await page.evaluate(`studio.${kind}(${JSON.stringify(key)})`);
    if (typeof url !== "string") throw new Error(`${key}: no picture`);
    await Bun.write(`${work}/${key}-${kind}.png`,
      Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}

// The shipped clover first, for comparison.
magick("public/icons/icon-512.png", `${work}/now-icon.png`);
magick("public/assets/ui/boot/clover.webp", `${work}/now-loader.png`);
const names: Record<string, string> = { now: "Today", A: "A  Maddie", B: "B  Fae and Maddie",
  C: "C  Yarn clover", D: "D  Fae", E: "E  Cottage", F: "F  Stitched clover" };
const blocks: string[] = [];
for (const key of ["now", ...keys]) {
  const source = `${work}/${key}-icon.png`;
  if (key !== "now") {
    magick(source, "-background", PLUM, "-alpha", "remove", "-alpha", "off", "-quality", "92",
      `art/review/emblem-options/${key}.jpg`);
    // The same soft shadow the shipped cut-out wears, trimmed to sit as the clover does.
    magick(`${work}/${key}-cut.png`, "-trim", "+repage", "-resize", "900x900", "-gravity", "center",
      "-background", "none", "-extent", "1024x1024", "(", "+clone", "-fill", "#1d1238",
      "-colorize", "100", "-channel", "A", "-evaluate", "multiply", "0.45", "+channel",
      "-roll", "+0+22", ")", "+swap", "-background", "none", "-flatten",
      `${work}/${key}-loader.png`);
  }
  const masked = (size: number): string => {
    const out = `${work}/${key}-${size}.png`, r = Math.round(size * 0.2237);
    magick(source, "-filter", "Lanczos", "-resize", `${size}x${size}!`, "(", "-size",
      `${size}x${size}`, "xc:black", "-fill", "white", "-draw",
      `roundrectangle 0,0 ${size - 1},${size - 1} ${r},${r}`, ")", "-alpha", "off",
      "-compose", "CopyOpacity", "-composite", out);
    return out;
  };
  const block = `${work}/block-${key}.png`;
  magick("-size", "680x290", "xc:#1b1b22",
    "-fill", "white", "-pointsize", "22", "-annotate", "+14+28", names[key] ?? key,
    masked(240), "-geometry", "+14+40", "-composite",
    masked(120), "-geometry", "+272+40", "-composite",
    masked(60), "-geometry", "+272+176", "-composite",
    masked(40), "-geometry", "+350+186", "-composite",
    "(", "-size", "256x240", `xc:${PLUM}`, "(", `${work}/${key}-loader.png`, "-resize", "150x150",
    ")", "-gravity", "center", "-geometry", "+0-18", "-composite", "-fill", "#fff1cf",
    "-pointsize", "18", "-annotate", "+0+86", "Loading...", ")",
    "-gravity", "northwest", "-geometry", "+410+40", "-composite", block);
  blocks.push(block);
}
magick("montage", ...blocks, "-tile", "2x", "-geometry", "+6+6", "-background", "#0e0e12",
  "-quality", "90", sheet);
console.log(sheet);
