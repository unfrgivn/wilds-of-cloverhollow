// Sews the app icon, the launch picture, the travel cards and the ending postcard in
// the game's own wool, and writes them where the app and the page look for them.
//   bun tools/art/wool-brand/bake.ts               bake everything
//   bun tools/art/wool-brand/bake.ts bus-pass ...  only these: icon, launch, patches, or a place
//   bun tools/art/wool-brand/bake.ts --try ...     write to art/scratch instead
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { createServer } from "vite";

const args = process.argv.slice(2), trying = args.includes("--try");
const only = args.filter((arg) => !arg.startsWith("--"));
const wanted = (name: string): boolean => only.length === 0 || only.includes(name);
const work = "art/scratch/wool-brand";
const place = (path: string): string => trying ? `${work}/try-${path.split("/").at(-1)}` : path;

/** The paper behind the launch picture, the page's loader and the doors. */
const PLUM = "#3b2a63";
/** How much of the screen's longer side the emblem takes; index.html says the same. */
const EMBLEM_SHARE = 0.22;
const SPLASH = 2732;
/** Pixels to a side of each frame of the loader's walk. */
const FRAME = 360;
/** WALK in emblem.js; index.html and play.css step through this many. */
const FRAMES = 10;
// An untagged picture is read as the screen's own wider gamut natively and as sRGB
// by the page, so the launch picture says which it is.
const SRGB = "/System/Library/ColorSync/Profiles/sRGB Profile.icc";
const ASSETS = "ios/App/App/Assets.xcassets";
const TRAVEL = ["bus-hills", "bus-coast", "bus-pass", "boat-island", "lift-summit"];

async function run(...command: string[]): Promise<void> {
  const made = Bun.spawnSync(command);
  if (made.exitCode !== 0) throw new Error(`${command[0]}: ${made.stderr.toString()}`);
}
// The App Store refuses an icon with an alpha channel.
async function solid(from: string, path: string, size: number): Promise<void> {
  await run("magick", from, "-filter", "Lanczos", "-resize", `${size}x${size}!`,
    "-background", PLUM, "-alpha", "remove", "-alpha", "off", "-strip", `PNG24:${place(path)}`);
  console.log(place(path));
}

await mkdir(work, { recursive: true });
await mkdir("public/assets/ui/boot", { recursive: true });
await mkdir("public/assets/ui/title", { recursive: true });
const server = await createServer({ configFile: false, root: ".", publicDir: false,
  logLevel: "error", server: { port: 5196, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const shoot = async (call: string, name: string): Promise<string> => {
    const page = await browser.newPage(), file = `${work}/${name}.png`;
    page.on("console", (line) => { if (line.type() === "error") console.error(line.text()); });
    page.on("pageerror", (error) => console.error(error.message));
    await page.goto("http://localhost:5196/tools/art/wool-brand/bake.html");
    await page.waitForFunction("window.studio !== undefined", undefined, { timeout: 60_000 });
    const url: unknown = await page.evaluate(call);
    if (typeof url !== "string") throw new Error(`${name}: no picture`);
    await Bun.write(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
    await page.close();
    return file;
  };
  if (wanted("icon")) {
    const icon = await shoot("studio.icon()", "icon");
    await solid(icon, `${ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024);
    await solid(icon, "public/icons/icon-512.png", 512);
    await solid(icon, "public/icons/apple-touch-icon.png", 180);
    await solid(icon, "public/icons/favicon.png", 64);
  }
  if (wanted("launch")) {
    // The launch picture is the walk's first frame, so it simply starts walking on the page.
    const raw: string[] = [];
    for (let i = 0; i < FRAMES; i++) raw.push(await shoot(`studio.walk(${i})`, `walk-${i}`));
    // One square round every frame's figures and their shadows.
    const box = Bun.spawnSync(["magick", ...raw, "-background", "none", "-flatten",
      "-format", "%@", "info:"]).stdout.toString();
    const [w = 0, h = 0, x = 0, y = 0] = box.split(/[x+]/).map(Number);
    const side = Math.round(Math.max(w, h) * 1.06);
    const left = Math.round(x + w / 2 - side / 2), top = Math.round(y + h / 2 - side / 2);
    const signed = (n: number): string => n < 0 ? `${n}` : `+${n}`;
    const shadow = `${work}/shadow.png`, foot = y + h - 12;
    await run("magick", "-size", "1536x1536", "xc:none", "-fill", "#1d123873", "-draw",
      `ellipse ${Math.round(x + w * 0.27)},${foot - 60} ${Math.round(w * 0.2)},24 0,360`, "-draw",
      `ellipse ${Math.round(x + w * 0.72)},${foot} ${Math.round(w * 0.25)},22 0,360`,
      "-blur", "0x14", shadow);
    const frames = await Promise.all(raw.map(async (file, i) => {
      const out = `${work}/frame-${i}.png`;
      await run("magick", shadow, file, "-background", "none", "-flatten", "-crop",
        `${side}x${side}${signed(left)}${signed(top)}`, "-background", "none", "-extent",
        `${side}x${side}${signed(Math.min(left, 0))}${signed(Math.min(top, 0))}`, "+repage", out);
      return out;
    }));
    const strip = `${work}/walk-strip.png`, loader = "public/assets/ui/boot/walk.webp";
    await run("magick", ...frames, "-filter", "Lanczos", "-resize", `${FRAME}x${FRAME}`,
      "+repage", "+append", "-background", PLUM, "-flatten", "-depth", "8", strip);
    // Flat on the page's own plum, which costs half what a clear ground does.
    await run("cwebp", "-quiet", "-q", "76", "-m", "6", strip, "-o", place(loader));
    await run("webpmux", "-set", "icc", SRGB, place(loader), "-o", place(loader));
    console.log(place(loader), `${Math.round(Bun.file(place(loader)).size / 1024)} KB`);
    const wide = Math.round(SPLASH * EMBLEM_SHARE), first = frames[0];
    if (first === undefined) throw new Error("the walk has no first frame");
    const path = place(`${ASSETS}/Splash.imageset/splash.png`);
    await run("magick", "-size", `${SPLASH}x${SPLASH}`, `xc:${PLUM}`, "(", first, "-filter",
      "Lanczos", "-resize", `${wide}x${wide}`, ")", "-gravity", "center", "-composite",
      "-alpha", "off", "-strip", `PNG24:${path}`);
    await run("sips", "--embedProfile", SRGB, path);
    console.log(path);
  }
  if (wanted("patches")) for (const name of ["cream", "coral", "plum"]) {
    const file = await shoot(`studio.patch(${JSON.stringify(name)})`, `patch-${name}`);
    const path = place(`public/assets/ui/title/patch-${name}.webp`);
    await run("cwebp", "-quiet", "-q", "86", "-alpha_q", "95", "-m", "6", file, "-o", path);
    console.log(path, `${Math.round(Bun.file(path).size / 1024)} KB`);
  }
  for (const name of [...TRAVEL, "morning-postcard"]) if (wanted(name)) {
    const ending = name === "morning-postcard", [w, h] = ending ? [960, 540] : [800, 450];
    const file = await shoot(`studio.place(${JSON.stringify(name)}, ${w * 2}, ${h * 2})`, name);
    const path = place(`public/assets/${ending ? "ending" : "travel"}/${name}.webp`);
    await run("magick", file, "-filter", "Lanczos", "-resize", `${w}x${h}`,
      `${work}/${name}-1x.png`);
    await run("cwebp", "-quiet", "-q", "86", "-m", "6", `${work}/${name}-1x.png`, "-o", path);
    console.log(path, `${Math.round(Bun.file(path).size / 1024)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
