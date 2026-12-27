// Sews the arcade close-ups in the game's own wool and writes them over the
// files the page loads. Frame sizes and calibration stay as they are; the
// machines are modelled from the calibration.
//   bun tools/art/wool-arcade/bake.ts            bake everything
//   bun tools/art/wool-arcade/bake.ts moles ...  only these pictures
//   bun tools/art/wool-arcade/bake.ts --try ...  write to art/scratch instead
import { chromium, type Page } from "@playwright/test";
import { createServer } from "vite";
import { mkdir } from "node:fs/promises";

type Atlas = { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  meta: { image: string; size: { w: number; h: number } } };
const args = process.argv.slice(2), trying = args.includes("--try");
const only = args.filter((arg) => !arg.startsWith("--"));
const wanted = (name: string): boolean => only.length === 0 || only.includes(name);
const work = "art/scratch/wool-arcade/bake";
const place = (path: string): string =>
  trying ? `${work}/${path.split("/").at(-1)}` : `public/assets/${path}`;

async function run(command: string[]): Promise<void> {
  const made = Bun.spawnSync(command);
  if (made.exitCode !== 0) throw new Error(`${command[0]}: ${made.stderr.toString()}`);
}
async function keep(png: string, path: string, quality: number): Promise<void> {
  await run(["cwebp", "-quiet", "-q", String(quality), "-alpha_q", "95", "-m", "6", png,
    "-o", place(path)]);
  console.log(place(path), `${Math.round(Bun.file(place(path)).size / 1024)} KB`);
}
async function shoot(page: Page, call: string, name: string): Promise<string> {
  const url: unknown = await page.evaluate(call), file = `${work}/${name}.png`;
  if (typeof url !== "string") throw new Error(`${name}: no picture`);
  await Bun.write(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  return file;
}
async function names(page: Page, call: string): Promise<string[]> {
  const list: unknown = await page.evaluate(call);
  return Array.isArray(list) ? list.filter((item) => typeof item === "string") : [];
}

await mkdir(work, { recursive: true });
await mkdir("public/assets/arcade/tools", { recursive: true });
const server = await createServer({ configFile: false, root: ".", publicDir: false,
    logLevel: "error",
  server: { port: 5197, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  page.on("console", (line) => { if (line.type() === "error") console.error(line.text()); });
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto("http://localhost:5197/tools/art/wool-arcade/bake.html");
  await page.waitForFunction("window.studio !== undefined", undefined, { timeout: 60_000 });
  for (const name of await names(page, "studio.machines")) if (wanted(name))
    await keep(await shoot(page, `studio.machine(${JSON.stringify(name)})`, name),
      `arcade/${name}.webp`, 88);
  for (const sheet of await names(page, "studio.sheets")) if (wanted(sheet)) {
    const folder = sheet === "prizes" ? "prizes" : "arcade";
    const atlas: Atlas = await Bun.file(`public/assets/${folder}/${sheet}.json`).json();
    const made = await names(page, `studio.frames(${JSON.stringify(sheet)})`);
    const parts: string[] = [];
    const missing = Object.keys(atlas.frames).filter((frame) => !made.includes(frame));
    if (missing.length > 0) throw new Error(`${sheet}: nothing sewn for ${missing.join(", ")}`);
    for (const [frame, { frame: at }] of Object.entries(atlas.frames)) {
      const call = `studio.frame(${JSON.stringify(sheet)}, ${JSON.stringify(frame)})`;
      const file = await shoot(page, call, `${sheet}-${frame}`);
      parts.push(file, "-geometry", `+${at.x}+${at.y}`, "-composite");
    }
    const { w, h } = atlas.meta.size, whole = `${work}/${sheet}.png`;
    await run(["magick", "-size", `${w}x${h}`, "xc:none", ...parts, whole]);
    await keep(whole, `${folder}/${sheet}.webp`, 90);
  }
  for (const name of await names(page, "studio.tools"))
    if (wanted("tools") || only.includes(name))
    await keep(await shoot(page, `studio.tool(${JSON.stringify(name)})`, `tool-${name}`),
      `arcade/tools/${name}.webp`, 90);
} finally {
  await browser.close();
  await server.close();
}
