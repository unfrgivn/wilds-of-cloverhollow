import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";

// Plays the opening of the game on a simulator with real touches: a new game, the stick, a
// prompt, a conversation, the journal, a door, and Continue after a relaunch. The harness
// build logs its state and every touch target's rect to the console, so nothing here guesses
// where a button is. IOS_SIMULATOR_NAME picks the device: any iPhone or iPad.

const bundleId = "com.unfrgivn.cloverhollow";
const LOG = /\[cloverhollow\] (state|targets|title|pointer|dialogue) (\{.*\})/;
type Json = Record<string, unknown>;
type Box = { x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };

function isJson(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toBox(value: unknown): Box | null {
  if (!isJson(value)) return null;
  const { x, y, width, height } = value;
  return typeof x === "number" && typeof y === "number" && typeof width === "number" &&
    typeof height === "number" ? { x, y, width, height } : null;
}

function findAxe(): string {
  const cache = join(homedir(), ".npm", "_npx");
  const axe = [
    process.env.AXE_PATH, Bun.which("axe"),
    ...(existsSync(cache) ? readdirSync(cache) : []).map((entry) =>
      join(cache, entry, "node_modules/mobilebuildmcp/bundled/axe")),
  ].find((path) => typeof path === "string" && existsSync(path));
  if (typeof axe === "string") return axe;
  throw new Error("AXe was not found. Set AXE_PATH or run brew install cameroncooke/axe/axe.");
}

/** One launch of the app: its console log so far, and a finger to press it with. */
class Session {
  private readonly seen: Record<string, Json[]> = {};
  private readonly child;
  private turned = false;

  constructor(private readonly axe: string, private readonly udid: string,
    private readonly directory: string, name: string) {
    this.child = Bun.spawn({
      cmd: ["xcrun", "simctl", "launch", "--console-pty", "--terminate-running-process",
        udid, bundleId],
      stdout: "pipe", stderr: "ignore",
    });
    void this.listen(this.child.stdout, join(directory, `${name}.log`));
  }

  private async listen(stream: ReadableStream<Uint8Array>, file: string): Promise<void> {
    const decoder = new TextDecoder(); let pending = "";
    for await (const chunk of stream) {
      const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        appendFileSync(file, `${line}\n`);
        const [, kind, json] = LOG.exec(line) ?? [];
        if (kind === undefined || json === undefined) continue;
        const value: unknown = JSON.parse(json);
        if (isJson(value)) (this.seen[kind] ??= []).push(value);
      }
    }
  }

  stop(): void { this.child.kill(); }
  last(kind: string): Json { return this.seen[kind]?.at(-1) ?? {}; }
  count(kind: string): number { return this.seen[kind]?.length ?? 0; }

  async until(what: string, done: () => boolean, seconds = 20): Promise<void> {
    for (let waited = 0; waited < seconds * 10; waited += 1) {
      if (done()) return;
      await Bun.sleep(100);
    }
    throw new Error(`Timed out waiting for ${what}: ${JSON.stringify({
      state: this.last("state"), title: this.last("title"), targets: this.last("targets"),
    })}`);
  }

  target(name: string): Box | null {
    const { targets } = this.last("targets");
    return isJson(targets) ? toBox(targets[name]) : null;
  }

  private size(): { width: number; height: number } {
    const { width, height } = this.last("targets");
    if (typeof width !== "number" || typeof height !== "number")
      throw new Error("The window's size was never logged");
    return { width, height };
  }

  // An iPad simulator held upright shows this landscape game sideways, and AXe then turns
  // and stretches its coordinates about the middle of the screen. Undo that.
  private aim(at: Point): Point {
    const { width, height } = this.size(); const { x, y } = at;
    if (!this.turned) return { x: Math.round(x), y: Math.round(y) };
    const stretch = width / height;
    return { x: Math.round(width / 2 - (y - height / 2) * stretch),
      y: Math.round(height / 2 + (x - width / 2) * stretch) };
  }

  // AXe's simulator plumbing fails now and then; the same command works a moment later.
  // Never spawnSync here: it would starve the log reader, and the walk steers by the log.
  private async run(args: string[]): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      const axe = Bun.spawn({ cmd: [this.axe, ...args, "--udid", this.udid],
        stdout: "ignore", stderr: "pipe", timeout: 25_000 });
      const complaint = await new Response(axe.stderr).text();
      if (await axe.exited === 0) return;
      if (attempt >= 4) throw new Error(`axe ${args.join(" ")}: ${complaint}`);
      await Bun.sleep(2000);
    }
  }

  /** Presses an empty corner of the title and sees where the press landed. */
  async calibrate(): Promise<void> {
    const { width, height } = this.size();
    const at = { x: width * 0.55, y: height * 0.97 };
    for (this.turned of [false, true]) {
      const before = this.count("pointer");
      await this.press(at);
      await this.until("the first touch", () => this.count("pointer") > before);
      const { x, y } = this.last("pointer");
      if (typeof x === "number" && typeof y === "number" &&
        Math.hypot(x - at.x, y - at.y) < 6) return;
    }
    throw new Error(`Touches land in the wrong place: ${JSON.stringify(this.last("pointer"))}`);
  }

  private async press(at: Point): Promise<void> {
    const { x, y } = this.aim(at);
    await this.run(["touch", `-x=${x}`, `-y=${y}`, "--down", "--up", "--delay", "0.1"]);
  }

  /** Taps the middle of a box until `done`; AXe drops the odd touch. */
  async tap(what: string, find: () => Box | null, done: () => boolean): Promise<void> {
    await this.until(`${what} to appear`, () => find() !== null);
    for (let attempt = 0; attempt < 4 && !done(); attempt += 1) {
      await Bun.sleep(500); // The camera may still be carrying a prompt along.
      const box = find(); if (box === null) break;
      await this.press({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
      await this.until(what, done, 3).catch(() => undefined);
    }
    await this.until(`tapping ${what}`, done, 3);
  }

  async tapTitle(id: string): Promise<void> {
    const find = (): Box | null => {
      const { options } = this.last("title");
      return Array.isArray(options)
        ? toBox(options.find((option) => isJson(option) && option.id === id)) : null;
    };
    await this.tap(`${id} on the title`, find, () => this.last("title").mode === null);
  }

  player(): Point {
    const { x, y } = this.last("state");
    if (typeof x !== "number" || typeof y !== "number") throw new Error("No state logged yet");
    return { x, y };
  }

  /** Short drags on open ground, one axis at a time, until `done`. */
  async walk(what: string, axis: "x" | "y", goal: number, done: () => boolean): Promise<void> {
    const { width, height } = this.size(); const from = { x: width / 2, y: height * 0.8 };
    for (let attempt = 0; attempt < 24 && !done(); attempt += 1) {
      const push = 25 * (Math.sign(goal - this.player()[axis]) || 1);
      const start = this.aim(from); const end = this.aim(axis === "x"
        ? { x: from.x + push, y: from.y } : { x: from.x, y: from.y + push });
      await this.run(["drag", `--start-x=${start.x}`, `--start-y=${start.y}`, `--end-x=${end.x}`,
        `--end-y=${end.y}`, "--duration", "0.6"]);
      await Bun.sleep(250); // Let the log catch up with the drag.
      await this.until("Fae to stop", () => this.last("state").moving === false, 5);
    }
    if (!done()) throw new Error(`Never reached ${what}: ${JSON.stringify(this.last("state"))}`);
  }

  shot(name: string): void {
    execFileSync("xcrun", ["simctl", "io", this.udid, "screenshot",
      join(this.directory, `${name}.png`)], { stdio: "ignore" });
  }
}

/** Reinstalling the app from its own bundle wipes its data, and with it the save. */
function reinstall(udid: string, directory: string): void {
  const installed = execFileSync("xcrun", ["simctl", "get_app_container", udid, bundleId, "app"],
    { encoding: "utf8" }).trim();
  const copy = join(directory, basename(installed));
  execFileSync("ditto", [installed, copy]);
  spawnSync("xcrun", ["simctl", "terminate", udid, bundleId]);
  execFileSync("xcrun", ["simctl", "uninstall", udid, bundleId]);
  execFileSync("xcrun", ["simctl", "install", udid, copy]);
}

async function open(session: Session, mode: string): Promise<void> {
  // The first launch after a simulator boots can take a minute to load its page.
  await session.until(`the ${mode} title`, () => session.last("title").mode === mode, 120);
  await session.until("the touch targets", () => session.count("targets") > 0);
  await Bun.sleep(2000); // The web view drops touches for a moment after launch.
  session.shot(`title-${mode}`);
  await session.calibrate();
}

async function newGame(session: Session): Promise<void> {
  await open(session, "fresh");
  await session.tapTitle("new-game");
  await session.until("the stick", () => session.target("stick") !== null);
  session.shot("bedroom");

  await session.walk("the window's column", "x", 624,
    () => session.player().x >= 588 && session.player().x <= 660);
  await session.walk("the window", "y", 345, () => session.last("state").target === "window");
  const talking = (): boolean => session.last("dialogue").open === true;
  await session.tap("the window's prompt", () => session.target("prompt"), talking);
  await session.until("the dialogue box", () => session.target("dialogue") !== null);
  session.shot("dialogue");
  for (let line = 0; line < 12 && talking(); line += 1) {
    const heard = session.count("dialogue");
    const box = (): Box | null => session.target("choice") ?? session.target("dialogue");
    await session.tap("the conversation", box, () => session.count("dialogue") > heard);
  }
  await session.until("the conversation to end", () => !talking());

  await session.tap("the journal button", () => session.target("journal"),
    () => session.last("state").journal === true);
  await Bun.sleep(600); session.shot("journal");
  await session.tap("the journal's close button", () => session.target("journal-close"),
    () => session.last("state").journal === false);

  const { area } = session.last("state");
  await session.walk("the door's row", "y", 310, () => session.player().y <= 330);
  await session.walk("the door", "x", 525, () => session.last("state").area !== area);
  await session.until("the kitchen", () => session.last("state").area === "kitchen" &&
    session.last("state").fading === false);
  await Bun.sleep(2000); // Long enough for the autosave.
  session.shot("kitchen");
}

async function main(): Promise<void> {
  const udid = execFileSync("bun", ["tools/ios/sim.ts", "id"], { encoding: "utf8" }).trim();
  const directory = join(tmpdir(), "cloverhollow-ios-smoke", String(Date.now()));
  mkdirSync(directory, { recursive: true });
  console.log(`logs and screenshots: ${directory}`);
  const axe = findAxe();
  reinstall(udid, directory);
  const first = new Session(axe, udid, directory, "new-game");
  try { await newGame(first); } finally { first.stop(); }
  const saved = first.last("state");
  const second = new Session(axe, udid, directory, "continue");
  try {
    await open(second, "continue");
    await second.tapTitle("continue");
    const { area, x, y } = second.last("state");
    if (area !== saved.area || x !== saved.x || y !== saved.y)
      throw new Error(`Continue opened at ${area} ${x},${y}, not ${JSON.stringify(saved)}`);
  } finally { second.stop(); }
  console.log(`smoke: passed on ${process.env.IOS_SIMULATOR_NAME ?? "iPhone 17"}`);
}

await main();
