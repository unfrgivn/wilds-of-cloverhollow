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
/** How much of the screen's longer side the clover takes; index.html says the same. */
const CLOVER_SHARE = 0.17;
const SPLASH = 2732;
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
    // The same cut-out goes on the launch picture and the page, so one becomes the other.
    const bare = await shoot("studio.clover()", "clover"), cut = `${work}/clover-cut.png`;
    await run("magick", bare, "(", "+clone", "-fill", "#1d1238", "-colorize", "100",
      "-channel", "A", "-evaluate", "multiply", "0.45", "+channel", "-roll", "+0+22", ")",
      "+swap", "-background", "none", "-flatten", cut);
    const wide = Math.round(SPLASH * CLOVER_SHARE), loader = "public/assets/ui/boot/clover.webp";
    await run("magick", cut, "-filter", "Lanczos", "-resize", "512x512", `${work}/clover-512.png`);
    await run("cwebp", "-quiet", "-q", "88", "-alpha_q", "95", "-m", "6",
      `${work}/clover-512.png`, "-o", place(loader));
    const path = place(`${ASSETS}/Splash.imageset/splash.png`);
    await run("magick", "-size", `${SPLASH}x${SPLASH}`, `xc:${PLUM}`, "(", cut, "-filter",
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
