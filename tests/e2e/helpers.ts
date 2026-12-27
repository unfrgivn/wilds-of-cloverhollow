import { execFile, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { ActionFrame, State } from "../../src/core";
import { whichOneTargetSlot } from "../../src/core/checks-v2";
import { parseScript } from "../../src/content/script";
import type { CloverhollowHook } from "../../src/dev/hook";

type RenderInfo = ReturnType<CloverhollowHook["renderInfo"]>;

export async function openHarness(page: Page): Promise<void> {
  await page.goto("./classic.html");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
}

export async function resetPaused(
  page: Page,
  fixture = "harness",
  seed = 1,
): Promise<void> {
  await page.evaluate(
    async ({ name, seedValue }) => {
      const hook = window.__cloverhollow;
      if (hook === undefined) throw new Error("hook unavailable");
      await hook.reset({ seed: seedValue, fixture: name });
    },
    { name: fixture, seedValue: seed },
  );
}

export async function resume(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.resume());
}

export async function step(page: Page, ticks: number): Promise<void> {
  await page.evaluate((count) => window.__cloverhollow?.step(count), ticks);
}

// Opens the journal on its MAP page with real keys: J, then the right arrow.
export async function openMap(page: Page): Promise<void> {
  await page.keyboard.press("j");
  await step(page, 2);
  await page.keyboard.press("ArrowRight");
  await step(page, 2);
}

// Queues a whole recorded script in one round trip. A long replay has hundreds
// of segments (chapter one has 290); one evaluate each took over a minute in
// Chromium under load, most of a long flow's time budget.
export async function queueScript(
  page: Page,
  script: { frame: ActionFrame; ticks: number }[],
): Promise<void> {
  await page.evaluate((segments) => {
    for (const segment of segments)
      window.__cloverhollow?.input(segment.frame, segment.ticks);
  }, script);
}

export async function readState(page: Page): Promise<State> {
  const state = await page.evaluate(() => window.__cloverhollow?.getState());
  if (state === undefined) throw new Error("hook unavailable");
  return state;
}

// Walks toward a coordinate on one axis with real keys (Fae walks exactly 4
// units a tick), stopping on arrival, when something stops her (a wall, a
// battle, a conversation), or once a door takes her: the walk ends as its fade
// starts, and the caller steps through it.
export async function walk(page: Page, axis: "x" | "y", target: number): Promise<void> {
  const start = await readState(page);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const before = await readState(page);
    if (before.area !== start.area || before.transition !== null) return;
    const error = target - before.player[axis];
    if (Math.abs(error) <= 2) return;
    const key = axis === "x" ? (error > 0 ? "ArrowRight" : "ArrowLeft")
      : (error > 0 ? "ArrowDown" : "ArrowUp");
    await page.keyboard.down(key);
    await step(page, Math.max(1, Math.min(60, Math.floor(Math.abs(error) / 4))));
    await page.keyboard.up(key);
    if ((await readState(page)).player[axis] === before.player[axis]) return;
  }
}

// The time budget for long real-key flows (a whole battle, or a walk through
// several areas). Software rendering runs them many times slower than a GPU
// (WebKit's on CI's Linux runners): the downstairs walk once took over 180 s
// on CI. A full local run (both browsers, five workers) took the trail walk
// past 90 s.
export const longFlowTimeout = process.env.CI ? 420_000 : 180_000;

// Just the battle, for loops that poll it every step (the full state carries
// the Ink JSON and is slow to ship on CI's software-rendered browsers).
export async function readBattle(page: Page): Promise<State["battle"]> {
  return page.evaluate(() => window.__cloverhollow?.getState().battle ?? null);
}

// Play the active battle check with a fresh Enter edge and the timing a careful
// player would use. Safe no-op when no interactive battle check is active
// (RNG battles resolve directly without entering phase === "check").
export async function playBattleCheck(page: Page): Promise<void> {
  const battle = await readBattle(page);
  if (battle === null || battle.phase !== "check" || battle.check === null) return;
  const check = battle.check;
  if (check.kind === "ring") {
    await step(page, check.spec.targetTick - check.tick - 1);
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
    return;
  }
  if (check.kind === "charge") {
    // Charging starts on a fresh press and counts held ticks from there.
    await page.keyboard.up("Enter");
    await page.keyboard.down("Enter");
    await step(page, check.spec.targetTick);
    await page.keyboard.up("Enter");
    await step(page, 1);
    return;
  }
  if (check.kind === "catch") {
    // Hold each toy's lane on real arrows as it lands: up high, nothing for
    // the middle, down low.
    let held: string | null = null;
    for (const [index, arrival] of check.spec.arrivals.entries()) {
      const current = await readBattle(page);
      const active = current?.check;
      if (active?.kind !== "catch") throw new Error("the catch ended early");
      // A toy that landed already (the test played part of the catch).
      if (arrival <= active.tick) continue;
      const lane = check.lanes[index] ?? 1;
      const key = lane === 0 ? "ArrowUp" : lane === 2 ? "ArrowDown" : null;
      if (held !== key) {
        if (held !== null) await page.keyboard.up(held);
        if (key !== null) await page.keyboard.down(key);
        held = key;
      }
      await step(page, arrival - active.tick);
    }
    if (held !== null) await page.keyboard.up(held);
    return;
  }
  if (check.kind === "lean") {
    // Lean back toward straight on real arrows whenever she's 5 or more off:
    // right is forward, into the wind.
    let held: string | null = null;
    for (let active = check; ; ) {
      if (!active.results.includes("pending")) break;
      const key = active.balance <= -5 ? "ArrowRight" : active.balance >= 5 ? "ArrowLeft" : null;
      if (held !== key) {
        if (held !== null) await page.keyboard.up(held);
        if (key !== null) await page.keyboard.down(key);
        held = key;
      }
      await step(page, 1);
      const current = (await readBattle(page))?.check;
      if (current?.kind !== "lean") break;
      active = current;
    }
    if (held !== null) await page.keyboard.up(held);
    return;
  }
  if (check.kind === "trace") {
    let heldX: string | null = null;
    let heldY: string | null = null;
    for (let active = check; ; ) {
      if (!active.results.includes("pending")) break;
      const target = active.path.points[active.checkpoint];
      if (target === undefined) break;
      const dx = target.x - active.brush.x;
      const dy = target.y - active.brush.y;
      const near = Math.sqrt(dx * dx + dy * dy) <= active.spec.reachRadius;
      const nextX = near || dx === 0 ? null : dx < 0 ? "ArrowLeft" : "ArrowRight";
      const nextY = near || dy === 0 ? null : dy < 0 ? "ArrowUp" : "ArrowDown";
      if (heldX !== nextX) {
        if (heldX !== null) await page.keyboard.up(heldX);
        if (nextX !== null) await page.keyboard.down(nextX);
        heldX = nextX;
      }
      if (heldY !== nextY) {
        if (heldY !== null) await page.keyboard.up(heldY);
        if (nextY !== null) await page.keyboard.down(nextY);
        heldY = nextY;
      }
      await step(page, 1);
      const current = (await readBattle(page))?.check;
      if (current?.kind !== "trace") break;
      active = current;
    }
    if (heldX !== null) await page.keyboard.up(heldX);
    if (heldY !== null) await page.keyboard.up(heldY);
    return;
  }
  if (check.kind === "peekaboo") {
    let active = check;
    let holding = false;
    for (let index = 0; index < 200; index += 1) {
      if (active.result !== null) break;
      const nextTick = active.tick + 1;
      const mustFreeze = active.spec.peeks.some(
        (peek) => nextTick >= peek.start - 2 && nextTick < peek.end,
      );
      const wantHold = !mustFreeze;
      if (wantHold !== holding) {
        if (wantHold) await page.keyboard.down("Enter");
        else await page.keyboard.up("Enter");
        holding = wantHold;
      }
      await step(page, 1);
      const current = (await readBattle(page))?.check;
      if (current?.kind !== "peekaboo") break;
      active = current;
    }
    if (holding) await page.keyboard.up("Enter");
    return;
  }
  if (check.kind === "echo") {
    const stride = check.spec.demoTicks + check.spec.gapTicks;
    const demoEnd = check.spec.notes * stride;
    if (check.tick <= demoEnd) await step(page, demoEnd - check.tick);
    const echoKeys: readonly string[] = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];
    for (const note of check.sequence) {
      const key = echoKeys[note];
      if (key === undefined) continue;
      await page.keyboard.down(key);
      await step(page, 1);
      await page.keyboard.up(key);
      const current = await readBattle(page);
      if (current?.phase !== "check") break;
      await step(page, 1);
    }
    return;
  }
  if (check.kind === "which-one") {
    const shuffleEnd = check.spec.showTicks + check.spec.shuffles * check.spec.swapTicks;
    if (check.tick <= shuffleEnd) await step(page, shuffleEnd - check.tick + 1);
    const target = whichOneTargetSlot(check.hidingCup, check.swaps);
    for (let moves = 0; moves < 4; moves += 1) {
      const current = (await readBattle(page))?.check;
      if (current?.kind !== "which-one" || current.cursor === target) break;
      await page.keyboard.down("ArrowRight");
      await step(page, 1);
      await page.keyboard.up("ArrowRight");
      await step(page, 1);
    }
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
    return;
  }
  if (check.kind === "whack") {
    const stride = check.spec.stayTicks + check.spec.gapTicks;
    const keyMap: Record<string, string> = {
      up: "ArrowUp",
      right: "ArrowRight",
      down: "ArrowDown",
      left: "ArrowLeft",
      middle: "Enter",
    };
    for (let index = 0; index < check.spec.pops; index += 1) {
      const active = (await readBattle(page))?.check;
      if (active?.kind !== "whack") break;
      if (active.results[index] !== "pending") continue;
      const targetTick = index * stride + 1;
      if (active.tick < targetTick) await step(page, targetTick - active.tick);
      const key = keyMap[active.slots[index] ?? "middle"] ?? "Enter";
      await page.keyboard.down(key);
      await step(page, 1);
      await page.keyboard.up(key);
      const after = await readBattle(page);
      if (after?.phase !== "check") break;
      await step(page, 1);
    }
    return;
  }
  if (check.kind === "spin-snag") {
    const dirKeys: readonly string[] = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];
    for (let guard = 0; guard < 24; guard += 1) {
      const active = (await readBattle(page))?.check;
      if (active?.kind !== "spin-snag" || active.turns >= active.spec.spinsNeeded) break;
      const nextSector = active.lastSector < 0 ? 0 : (active.lastSector + 1) % 4;
      const key = dirKeys[nextSector] ?? "ArrowUp";
      await page.keyboard.down(key);
      await step(page, 1);
      await page.keyboard.up(key);
    }
    const snagging = (await readBattle(page))?.check;
    if (snagging?.kind !== "spin-snag") return;
    const wait = snagging.spec.targetTick - 1 - snagging.snagTick;
    if (wait > 0) await step(page, wait);
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
    return;
  }
  if (check.kind !== "chain") return;
  for (const arrival of check.spec.arrivals) {
    const current = await readBattle(page);
    const active = current?.check;
    if (active?.kind !== "chain") throw new Error("battle chain ended early");
    await step(page, arrival - active.tick - 1);
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
  }
}

export async function readHash(page: Page): Promise<string> {
  const hash = await page.evaluate(() => window.__cloverhollow?.hash());
  if (hash === undefined) throw new Error("hook unavailable");
  return hash;
}

// The hook's own render facts (src/dev/hook.ts), so the two never drift.
export async function renderInfo(page: Page): Promise<RenderInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.renderInfo());
  if (info === undefined) throw new Error("hook unavailable");
  return info;
}

export function bunHash(scriptPath: string, fixture = "harness"): Promise<string> {
  const hash = new Promise<string>((resolve, reject) => {
    execFile(
      "bun",
      [
        "tools/sim/run.ts",
        scriptPath,
        "--fixture",
        fixture,
        "--seed",
        "1",
        "--json",
      ],
      { encoding: "utf8" },
      (error, stdout, stderr) => {
        if (error !== null) {
          reject(new Error(stderr || error.message));
          return;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(stdout);
        } catch (error: unknown) {
          reject(error instanceof Error ? error : new Error(String(error)));
          return;
        }
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          !("hash" in parsed) ||
          typeof parsed.hash !== "string"
        ) {
          reject(new Error(`invalid sim output: ${stdout}`));
          return;
        }
        resolve(parsed.hash);
      },
    );
  });
  // Tests may fail before comparison, so prevent an abandoned replay rejection.
  hash.catch(() => undefined);
  return hash;
}

export async function pixelAt(
  page: Page,
  png: Buffer,
  x: number,
  y: number,
): Promise<number[]> {
  return page.evaluate(
    async (input) => {
      const image = new Image();
      image.src = `data:image/png;base64,${input.data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("2d canvas unavailable");
      context.drawImage(image, 0, 0);
      return Array.from(
        context.getImageData(input.x, input.y, 1, 1).data.slice(0, 3),
      );
    },
    { data: png.toString("base64"), x, y },
  );
}

export function loadScript(path: string): ReturnType<typeof parseScript> {
  return parseScript(JSON.parse(readFileSync(path, "utf8")), path);
}

// Recorded runs played as real key presses through the game's own keyboard
// input: arrows for a frame's move, Z for its confirm, held for the frame's
// ticks (spec 11). A run that needs other inputs can't be played this way.
export type Segment = { frame: ActionFrame; ticks: number };

export function recording(path: string): Segment[] {
  return parseScript(JSON.parse(readFileSync(path, "utf8")), path);
}

function keysFor(frame: ActionFrame): string[] {
  if (frame.cancel || frame.menu || frame.choose !== undefined)
    throw new Error("this run needs more than arrows and Z");
  return [
    ...(frame.move.x > 0 ? ["ArrowRight"] : frame.move.x < 0 ? ["ArrowLeft"] : []),
    ...(frame.move.y > 0 ? ["ArrowDown"] : frame.move.y < 0 ? ["ArrowUp"] : []),
    ...(frame.confirm ? ["z"] : []),
    ...(frame.lantern ? ["l"] : []),
    ...(frame.flute ? ["f"] : []),
    ...(frame.lasso ? ["r"] : []),
  ];
}

// Plays a run with real keys, pressing and releasing only what changes between
// frames and stepping at most `chunk` ticks at a time, then calling `watch`.
export async function playWithKeys(
  page: Page,
  segments: Segment[],
  chunk: number,
  watch: () => Promise<void>,
): Promise<void> {
  let held: string[] = [];
  for (const segment of segments) {
    const keys = keysFor(segment.frame);
    for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key);
    for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key);
    held = keys;
    for (let done = 0; done < segment.ticks; done += chunk) {
      await step(page, Math.min(chunk, segment.ticks - done));
      await watch();
    }
  }
  for (const key of held) await page.keyboard.up(key);
}

// A recording that starts with another one (east-road.json starts with
// chapter one's run): the shared start is replayed as queued frames, and only
// the rest is played with real keys. The recorder may have run the shared
// run's last segment on into the rest; it's split where the start ends.
export async function playAfter(
  page: Page,
  before: string,
  path: string,
  watch: () => Promise<void> = async () => undefined,
): Promise<void> {
  const start = recording(before);
  const all = recording(path);
  const last = start.length - 1;
  const joined = all[last];
  const same = start.every((segment, index) => index === last
    ? joined !== undefined && JSON.stringify(segment.frame) === JSON.stringify(joined.frame) &&
      joined.ticks >= segment.ticks
    : JSON.stringify(segment) === JSON.stringify(all[index]));
  if (!same || joined === undefined) throw new Error(`${path} doesn't start with ${before}`);
  const carried = joined.ticks - (start[last]?.ticks ?? 0);
  await queueScript(page, start);
  await step(page, start.reduce((total, segment) => total + segment.ticks, 0));
  const rest = all.slice(last + 1);
  await playWithKeys(page,
    carried > 0 ? [{ frame: joined.frame, ticks: carried }, ...rest] : rest, 10, watch);
}

type Rect = { x: number; y: number; width: number; height: number };
// The claw machine's layout for a gallery state (spec 8.2), the parts the
// e2e tests compare with what's drawn.
export type ExpectedClaw = {
  width: number;
  height: number;
  glass: Rect;
  chute: Rect;
  plate: Rect;
  claw: { x: number; tip: number; size: number; open: boolean; layer: number };
  marker: (Rect & { layer: number }) | null;
  plushes: {
    id: string;
    x: number;
    y: number;
    size: number;
    layer: number;
    hidden: number;
    tug: boolean;
  }[];
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numbers(value: unknown, keys: string[]): value is Record<string, number> {
  return record(value) && keys.every((key) => typeof value[key] === "number");
}

function expectedClaw(value: unknown): value is ExpectedClaw {
  const rect = ["x", "y", "width", "height"];
  return numbers(value, ["width", "height"]) && record(value) &&
    numbers(value.glass, rect) && numbers(value.chute, rect) && numbers(value.plate, rect) &&
    numbers(value.claw, ["x", "tip", "size", "layer"]) && record(value.claw) &&
    typeof value.claw.open === "boolean" &&
    (value.marker === null || numbers(value.marker, [...rect, "layer"])) &&
    Array.isArray(value.plushes) &&
    value.plushes.every((plush) => numbers(plush, ["x", "y", "size", "layer", "hidden"]) &&
      record(plush) && typeof plush.id === "string" && typeof plush.tug === "boolean");
}

// Asks Bun for a close-up's layout (tools/arcade-layout.ts): Node can't load
// the content.
function bunArcadeLayout(game: "claw" | "skee" | "mole" | "comet", state: string,
  scale: number):
  unknown {
  const result = spawnSync("bun", ["tools/arcade-layout.ts", game, state, String(scale)],
    { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
  const parsed: unknown = JSON.parse(result.stdout);
  return parsed;
}

export function bunClawLayout(state: string, scale: number): ExpectedClaw {
  const parsed = bunArcadeLayout("claw", state, scale);
  if (!expectedClaw(parsed)) throw new Error(`invalid claw layout for ${state}`);
  return parsed;
}

type Disc = { cx: number; cy: number; rx: number; ry: number; points: number; lit: boolean };
// Skee-ball's layout for a gallery state, the parts the e2e tests compare with
// what's drawn.
export type ExpectedSkee = {
  width: number;
  height: number;
  frame: Rect;
  board: Rect;
  plate: Rect;
  hud: { x: number; y: number };
  meter: (Rect & { fill: number; top: number; active: boolean; over: boolean }) | null;
  rings: Disc[];
  corners: Disc[];
  floor: { x: number; y: number; points: number; lit: boolean };
  arrow: { x: number; y: number; angle: number; length: number; set: boolean } | null;
  ghost: { x: number; y: number; radius: number; over: boolean } | null;
  ball: { x: number; y: number; radius: number } | null;
  pop: { x: number; y: number; points: number } | null;
};

function disc(value: unknown): value is Disc {
  return numbers(value, ["cx", "cy", "rx", "ry", "points"]) && record(value) &&
    typeof value.lit === "boolean";
}

function expectedSkee(value: unknown): value is ExpectedSkee {
  const rect = ["x", "y", "width", "height"];
  const nullOr = (item: unknown, keys: string[], flag?: string): boolean => item === null ||
    (numbers(item, keys) && (flag === undefined || (record(item) &&
      typeof item[flag] === "boolean")));
  return numbers(value, ["width", "height"]) && record(value) && numbers(value.frame, rect) &&
    numbers(value.board, rect) && numbers(value.plate, rect) && numbers(value.hud, ["x", "y"]) &&
    (value.meter === null || (numbers(value.meter, [...rect, "fill", "top"]) &&
      record(value.meter) && typeof value.meter.active === "boolean" &&
      typeof value.meter.over === "boolean")) &&
    Array.isArray(value.rings) && value.rings.every(disc) &&
    Array.isArray(value.corners) && value.corners.every(disc) &&
    numbers(value.floor, ["x", "y", "points"]) && record(value.floor) &&
    typeof value.floor.lit === "boolean" &&
    nullOr(value.arrow, ["x", "y", "angle", "length"], "set") &&
    nullOr(value.ghost, ["x", "y", "radius"], "over") &&
    nullOr(value.ball, ["x", "y", "radius"]) && nullOr(value.pop, ["x", "y", "points"]);
}

export function bunSkeeLayout(state: string, scale: number): ExpectedSkee {
  const parsed = bunArcadeLayout("skee", state, scale);
  if (!expectedSkee(parsed)) throw new Error(`invalid skee-ball layout for ${state}`);
  return parsed;
}

// Boop-a-Mole's layout for a gallery state, the parts the e2e tests compare
// with what's drawn.
export type ExpectedMole = {
  width: number;
  height: number;
  painting: { width: number; height: number; y: number };
  plate: Rect;
  hud: { x: number; y: number };
  holes: {
    hole: string;
    cx: number;
    cy: number;
    box: Rect;
    clip: string;
    mole: { drop: number; face: string } | null;
    key: { x: number; y: number; label: string };
  }[];
  hammer: { x: number; y: number; angle: number; length: number; opacity: number } | null;
  pop: { x: number; y: number } | null;
};

function expectedMole(value: unknown): value is ExpectedMole {
  const rect = ["x", "y", "width", "height"];
  const hole = (item: unknown): boolean => record(item) && typeof item.hole === "string" &&
    numbers(item, ["cx", "cy"]) && numbers(item.box, rect) && typeof item.clip === "string" &&
    (item.mole === null || (numbers(item.mole, ["drop"]) && record(item.mole) &&
      typeof item.mole.face === "string")) &&
    numbers(item.key, ["x", "y"]) && record(item.key) && typeof item.key.label === "string";
  return numbers(value, ["width", "height"]) && record(value) &&
    numbers(value.painting, ["width", "height", "y"]) && numbers(value.plate, rect) &&
    numbers(value.hud, ["x", "y"]) && Array.isArray(value.holes) && value.holes.every(hole) &&
    (value.hammer === null ||
      numbers(value.hammer, ["x", "y", "angle", "length", "opacity"])) &&
    (value.pop === null || numbers(value.pop, ["x", "y"]));
}

export function bunMoleLayout(state: string, scale: number): ExpectedMole {
  const parsed = bunArcadeLayout("mole", state, scale);
  if (!expectedMole(parsed)) throw new Error(`invalid Boop-a-Mole layout for ${state}`);
  return parsed;
}

// Comet Cruise's layout for a gallery state, the parts the e2e tests compare
// with what's drawn. The rocket and the objects are in the field's px.
type CometSprite = Rect & { frame: string; opacity: number };
export type ExpectedComet = {
  width: number;
  height: number;
  painting: { width: number; height: number; y: number };
  marquee: Rect;
  hud: { x: number; y: number };
  field: Rect;
  rocket: CometSprite;
  objects: (CometSprite & { kind: string })[];
  keys: { x: number; y: number; label: string; side: string }[];
};

function expectedComet(value: unknown): value is ExpectedComet {
  const rect = ["x", "y", "width", "height"];
  const sprite = (item: unknown): boolean => numbers(item, [...rect, "opacity"]) &&
    record(item) && typeof item.frame === "string";
  return numbers(value, ["width", "height"]) && record(value) &&
    numbers(value.painting, ["width", "height", "y"]) && numbers(value.marquee, rect) &&
    numbers(value.hud, ["x", "y"]) && numbers(value.field, rect) && sprite(value.rocket) &&
    Array.isArray(value.objects) && value.objects.every((item) => sprite(item) &&
      record(item) && typeof item.kind === "string") &&
    Array.isArray(value.keys) && value.keys.every((item) => numbers(item, ["x", "y"]) &&
      record(item) && typeof item.label === "string" && typeof item.side === "string");
}

export function bunCometLayout(state: string, scale: number): ExpectedComet {
  const parsed = bunArcadeLayout("comet", state, scale);
  if (!expectedComet(parsed)) throw new Error(`invalid Comet Cruise layout for ${state}`);
  return parsed;
}

export type ReplayTickQuery =
  | "owl-peek"
  | "gull-windup"
  | "flute-command"
  | "lasso-steady-command"
  | "kid-lasso-windup"
  | "lasso-windup-command"
  | "lean-check"
  | "lean-normal-check"
  | "catch-all-lanes-check"
  | "taco-ready"
  | "fish-dock-ready";

export function bunFindReplayTick(
  scriptPath: string,
  fixture: string,
  query: ReplayTickQuery,
): number {
  const result = spawnSync("bun", ["tools/sim/find-tick.ts", scriptPath, fixture, query], {
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(result.stderr || `find-tick failed for ${query}`);
  const parsed: unknown = JSON.parse(result.stdout);
  if (!record(parsed) || typeof parsed.tick !== "number") {
    throw new Error(`invalid find-tick output: ${result.stdout}`);
  }
  return parsed.tick;
}

export type LiveBox = {
  text: string; lane: string; left: number; right: number; top: number; bottom: number;
};

// Popups remove themselves after 900 ms, sooner than a slow CI runner gets from one
// check to the next. Start this before the key press, await it after: it measures them
// in the frame that first shows `count` of them.
export async function watchPopups(
  page: Page, selector: string, count: number, text = "",
): Promise<LiveBox[]> {
  const seen = await page.waitForFunction(({ find, least, includes }) => {
    const boxes = [...document.querySelectorAll<HTMLElement>(find)]
      .filter((node) => (node.textContent ?? "").includes(includes) && node.checkVisibility())
      .map((node) => {
        const { left, right, top, bottom } = node.getBoundingClientRect();
        const lane = node.dataset.popupLane ?? "";
        return { text: node.textContent ?? "", lane, left, right, top, bottom };
      });
    return boxes.length >= least ? boxes : null;
  }, { find: selector, least: count, includes: text }, { polling: "raf", timeout: 30_000 });
  return await seen.jsonValue() ?? [];
}
