import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Box } from "../../src/view3d/title-frame";
import {
  besideGull, hold, loadSave, pageErrors, playFight, ready, readState, step, tap, throughDoor,
} from "./helpers";

// The only specs that draw: everything else runs with `?no-render`.
test.use({ viewport: { width: 640, height: 360 } });

declare global {
  interface Window { __painted?: string[] }
}

// The gym's court, and the paper dropped on the school basement floor.
const FLOOR_LETTERING = ["CLOVERHOLLOW GYM", "SHOW"];
/** Keeps every word the page draws on a canvas from here on. */
async function watchPaintedWords(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const painted: string[] = [];
    window.__painted = painted;
    const note = (text: string) => { if (/[A-Za-z]{2}/.test(text)) painted.push(text); };
    const { fillText, measureText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      note(text);
      fillText.call(this, text, x, y, maxWidth);
    };
    // Lettering painted a character at a time measures the whole word first.
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      note(text);
      return measureText.call(this, text);
    };
  });
}

const AREAS = readdirSync("content/areas").map((file) => file.replace(".json", ""))
  .filter((id) => id !== "harness").sort();
const SHARDS = 4;

async function open(page: Page): Promise<void> {
  await page.goto("./?touch=0&steady");
  await ready(page);
}

/** Past the title into the game, for tests of what is drawn there. */
async function openPlay(page: Page): Promise<void> {
  await open(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  await expect(page.locator(".stage-paper")).toBeHidden();
}

function firstSpawn(id: string): { x: number; y: number; facing: string } {
  const area: { spawns: Record<string, { x: number; y: number; facing?: string }> } =
    JSON.parse(readFileSync(`content/areas/${id}.json`, "utf8"));
  const spawn = Object.values(area.spawns)[0];
  if (spawn === undefined) throw new Error(`${id} has no spawn`);
  return { facing: "down", ...spawn };
}

/** How many tones the canvas shows with the menus out of the way: a blank one has few. */
async function tones(page: Page): Promise<number> {
  const image = await page.locator("#app canvas").screenshot({
    style: "body * { visibility: hidden !important } canvas { visibility: visible !important }",
  });
  return page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const brush = canvas.getContext("2d");
    if (brush === null) return 0;
    brush.drawImage(picture, 0, 0, 160, 90);
    const { data: pixels } = brush.getImageData(0, 0, 160, 90);
    const seen = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) {
      seen.add([0, 1, 2].map((part) => (pixels[i + part] ?? 0) >> 4).join());
    }
    return seen.size;
  }, image.toString("base64"));
}

const SIZES = [[1280, 720], [874, 402], [667, 375], [1180, 820]] as const;

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const geometries = (page: Page): Promise<number> =>
  page.evaluate(() => window.__play3d?.draw().geometries ?? 0);

/** Every button on the title, clear of the sewn name, Fae and Maddie, and on the screen. */
async function expectClearMenu(page: Page, width: number, height: number): Promise<void> {
  const marks = await page.evaluate(() => window.__play3d?.title());
  if (marks === null || marks === undefined) throw new Error("No title picture");
  for (const [name, mark] of Object.entries(marks.clear)) {
    expect(mark.left, `${name} at ${width}`).toBeGreaterThanOrEqual(0);
    expect(mark.right, `${name} at ${width}`).toBeLessThanOrEqual(width);
    expect(mark.bottom, `${name} at ${width}`).toBeLessThanOrEqual(height);
  }
  for (const button of await page.locator(".title-screen button:visible").all()) {
    const at = await button.boundingBox();
    if (at === null) throw new Error("A title button is off screen");
    expect(at.height).toBeGreaterThanOrEqual(44);
    expect(at.y + at.height).toBeLessThanOrEqual(height);
    const box = { left: at.x, top: at.y, right: at.x + at.width, bottom: at.y + at.height };
    for (const [name, mark] of Object.entries(marks.clear))
      expect(overlaps(box, mark), `${await button.textContent()} over ${name} at ${width}`)
        .toBe(false);
    for (const egg of marks.eggs) {
      // On the smallest phone the tall Continue button may hide a cottage's doorstep, not its roof.
      const spare = egg.kind.startsWith("house") && height < 400
        ? { ...egg.box, bottom: egg.box.top + 12 } : egg.box;
      expect(overlaps(box, spare), `${await button.textContent()} over the ${egg.kind}`)
        .toBe(false);
    }
  }
}

/** Where to press to land in the middle of a surprise. */
async function eggAt(page: Page, kind: string, index = 0): Promise<{ x: number; y: number }> {
  const box = await page.evaluate(([k, i]) => window.__play3d?.title()?.eggs
    .find((egg) => egg.kind === k && egg.index === i)?.box, [kind, index] as const);
  if (box === undefined) throw new Error(`No ${kind} on the title`);
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}
const found = (page: Page) => page.evaluate(() => window.__play3d?.title());

test("the yarn title gives way to the bedroom by keyboard, and comes back @render @smoke", async ({
  page,
}) => {
  const errors = pageErrors(page);
  await open(page);
  await expect(page.getByRole("heading", { name: "Wilds of Cloverhollow" })).toBeAttached();
  await expect.poll(() => tones(page)).toBeGreaterThan(24);
  const sewing = await geometries(page);
  await page.keyboard.press("Enter"); // While the name is still sewing itself.
  await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  await expect.poll(() => page.evaluate(() => window.__play3d?.title())).toBeNull();
  await expect(page.locator(".stage-paper")).toBeHidden();
  expect((await readState(page)).area).toBe("bedroom");
  expect(await geometries(page)).toBeLessThan(sewing);
  expect(await tones(page)).toBeGreaterThan(24);

  // Losing a fight can lead back to the title, which is sewn again.
  await page.evaluate(() => window.__cloverhollow?.pause());
  await besideGull(page);
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40; i += 1) {
    if (await page.evaluate(() => window.__play3d?.fight() !== null)) break;
    await step(page, 6);
  }
  await page.keyboard.up("ArrowRight");
  expect(await playFight(page, { hops: false })).toBe("rest");
  await step(page, 240);
  await page.getByRole("option", { name: /Main menu/ }).click();
  await step(page, 4);
  await expect(page.locator(".title-screen")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__play3d?.title() ?? null)).not.toBeNull();
  await tap(page, "Enter"); // The fight left the game stepped by hand.
  await expect(page.locator(".title-screen")).toBeHidden();
  await expect(page.locator(".stage-paper")).toBeHidden();
  expect(errors).toEqual([]);
});

for (const [width, height] of SIZES) {
  test(`at ${width}x${height} the menu leaves the name, Fae and Maddie clear @render @smoke`,
    async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await context.newPage();
      const errors = pageErrors(page);
      await page.goto("./?touch=1&steady");
      await ready(page);
      await expectClearMenu(page, width, height);
      await page.getByRole("option", { name: "New game" }).tap();
      await expect.poll(() => page.evaluate(() => window.__play3d?.title())).toBeNull();
      await expect(page.locator(".stage-paper")).toBeHidden();
      expect(errors).toEqual([]);
      await context.close();
    });
}

test("clicks find the title's surprises, and never start the game @render @smoke", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = pageErrors(page);
  await open(page);
  await expect.poll(() => found(page)).not.toBeNull();
  expect((await found(page))?.found).toBe(false);
  expect((await found(page))?.friends).toEqual([]);
  // Maddie, a letter and the tag answer without anything else happening.
  for (const [kind, index] of [["maddie", 0], ["letter", 0], ["letter", 12]] as const) {
    const at = await eggAt(page, kind, index);
    await page.mouse.click(at.x, at.y);
  }
  const ladybird = await eggAt(page, "ladybird");
  await page.mouse.click(ladybird.x, ladybird.y);
  await expect.poll(async () => (await found(page))?.found).toBe(true);
  // Left alone, somebody comes to see; a click sends them down again.
  await expect.poll(async () => (await found(page))?.peeking, { timeout: 40_000 }).toBe(true);
  const frog = await eggAt(page, "frog");
  await page.mouse.click(frog.x, frog.y);
  await expect.poll(async () => (await found(page))?.peeking).toBe(false);
  await page.mouse.click(1000, 100); // Empty sky.
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("fresh");
  expect(errors).toEqual([]);
});

test("somebody in a hood peeps round a tree, and is off when clicked @render", async ({ page }) => {
  const errors = pageErrors(page);
  await open(page);
  const out = async () => (await found(page))?.eggs.some((egg) => egg.kind === "kid") ?? false;
  await expect.poll(out, { timeout: 20_000, intervals: [100] }).toBe(true);
  const kid = await eggAt(page, "kid");
  const clicked = Date.now();
  await page.mouse.click(kid.x, kid.y);
  await expect.poll(out, { intervals: [50] }).toBe(false);
  expect(Date.now() - clicked).toBeLessThan(2000); // Left alone he stays for over three seconds.
  expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("fresh");
  expect(errors).toEqual([]);
});

test("lamps go out at a click, and Maddie goes to play with the yarn @render", async ({ page }) => {
  const errors = pageErrors(page);
  await open(page);
  await expect.poll(() => found(page)).not.toBeNull();
  const lamp = await eggAt(page, "house-lit", 1);
  await page.mouse.click(lamp.x, lamp.y);
  await expect.poll(async () => (await found(page))?.eggs
    .some((egg) => egg.kind === "house-dark" && egg.index === 1)).toBe(true);
  await page.mouse.click(lamp.x, lamp.y);
  await expect.poll(async () => (await found(page))?.eggs
    .some((egg) => egg.kind === "house-lit" && egg.index === 1)).toBe(true);
  // Measured to the ball, since the lens sways about as far as she walks.
  const gap = async () => (await eggAt(page, "yarn")).x - (await eggAt(page, "maddie")).x;
  const home = await gap();
  const ball = await eggAt(page, "yarn");
  await page.mouse.click(ball.x, ball.y);
  await expect.poll(gap, { timeout: 25_000, intervals: [100] }).toBeLessThan(home * 0.8);
  await expect.poll(gap, { timeout: 15_000 }).toBeGreaterThan(home * 0.93);
  expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("fresh");
  expect(errors).toEqual([]);
});

test("taps find them too, and a friend already met waves @render @smoke", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 874, height: 402 },
    hasTouch: true });
  const page = await context.newPage();
  await page.goto("./?touch=1&steady");
  await ready(page);
  await page.getByRole("option", { name: "New game" }).tap();
  await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  await page.evaluate(() => window.__cloverhollow?.pause());
  // A save with Sue and Jordan in the party, kept by importing it.
  await loadSave(page, "breakfast", { area: "kitchen", player: { x: 700, y: 600 }, party: [
    { id: "sue", xp: 0, x: 650, y: 600, facing: "down", motion: { distance: 0, moving: false },
      stillTicks: 0, trail: [] },
    { id: "jordan", xp: 0, x: 600, y: 600, facing: "down", motion: { distance: 0, moving: false },
      stillTicks: 0, trail: [] },
  ] });
  await page.goto("./?touch=1&steady");
  await ready(page);
  await expect.poll(async () => (await found(page))?.friends).toEqual(["sue", "jordan"]);
  const ladybird = await eggAt(page, "ladybird");
  await page.touchscreen.tap(ladybird.x, ladybird.y);
  await expect.poll(async () => (await found(page))?.found).toBe(true);
  const maddie = await eggAt(page, "maddie");
  await page.touchscreen.tap(maddie.x, maddie.y);
  expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("continue");
  await context.close();
});

test("with a save, the taller Continue button still covers nothing @render", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await open(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  await page.evaluate(() => window.__cloverhollow?.pause());
  await hold(page, "x", 40); // Holding cancel skips the waking-up scene.
  await throughDoor(page, "ArrowUp", "kitchen");
  await page.waitForFunction(() => window.__cloverhollow?.save.last() !== null);
  await open(page);
  await expect(page.locator(".title-option-label")).toHaveText(["Continue", "New game"]);
  await expectClearMenu(page, 667, 375);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the name is already sewn and the lens holds still @render @smoke", async ({ page }) => {
    await open(page);
    const first = await page.evaluate(() => window.__play3d?.title());
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.__play3d?.title())).toEqual(first);
  });
});

test("a fight is drawn in its arena @render @smoke", async ({ page }) => {
  const errors = pageErrors(page);
  await openPlay(page);
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40; i += 1) {
    if (await page.evaluate(() => window.__play3d?.fight() !== null)) break;
    await step(page, 6);
  }
  await page.keyboard.up("ArrowRight");
  await step(page, 30);
  expect(await page.evaluate(() => window.__play3d?.fight() !== null)).toBe(true);
  expect(await tones(page)).toBeGreaterThan(24);
  expect(errors).toEqual([]);
});

// The fight is staged and drawn once behind the area's cover. Left until Fae touches the critter,
// its clearing, dolls and shaders froze the game for most of a second.
test("a fight begins with everything already on the GPU @render", async ({ page }) => {
  await openPlay(page);
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await step(page, 2);
  const before = await drawing(page);
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40; i += 1) {
    if (await page.evaluate(() => window.__play3d?.fight() !== null)) break;
    await step(page, 6);
  }
  await page.keyboard.up("ArrowRight");
  await step(page, 2);
  expect(await page.evaluate(() => window.__play3d?.fight() !== null)).toBe(true);
  const after = await drawing(page);
  expect((after?.geometries ?? Infinity) - (before?.geometries ?? 0)).toBeLessThan(12);
});

for (let shard = 0; shard < SHARDS; shard += 1) {
  test(`every area draws, with its ways out marked (${shard + 1}/${SHARDS}) @render`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = pageErrors(page);
    await watchPaintedWords(page);
    await openPlay(page);
    for (const id of AREAS.filter((_, index) => index % SHARDS === shard)) {
      const spawn = firstSpawn(id);
      await loadSave(page, "mist", { area: id, facing: spawn.facing, player: spawn,
        party: [], transition: null, dialogue: null, battle: null });
      await step(page, 2);
      expect.soft(await tones(page), `${id} looks blank`).toBeGreaterThan(24);
      expect.soft(await page.evaluate(() => window.__play3d?.marks()?.missing), id).toEqual([]);
    }
    // Signs are sewn; only lettering on a floor is painted.
    const painted = await page.evaluate(() => window.__painted);
    expect(painted?.filter((text) => !FLOOR_LETTERING.includes(text))).toEqual([]);
    expect(errors).toEqual([]);
  });
}

// A scene left behind once stayed in memory for good, until a tablet ran out.
test("areas walked through are let go @render", async ({ page }) => {
  test.slow();
  await openPlay(page);
  const cdp = await page.context().newCDPSession(page);
  // More areas than are kept built, so each round builds and drops them again.
  const round = async (): Promise<number> => {
    for (const id of ["plaza", "woods", "school", "kitchen", "bedroom", "bay", "field"]) {
      const spawn = firstSpawn(id);
      await loadSave(page, "mist", { area: id, player: { x: spawn.x, y: spawn.y } });
      await page.waitForTimeout(300);
    }
    await cdp.send("HeapProfiler.collectGarbage");
    const usage: { backingStorageSize?: number } = await cdp.send("Runtime.getHeapUsage");
    return (usage.backingStorageSize ?? 0) / 1e6;
  };
  const first = await round();
  await round();
  expect(first).toBeGreaterThan(0);
  expect(await round()).toBeLessThan(first * 1.2);
});

const drawing = (page: Page) => page.evaluate(() => window.__play3d?.draw());

/** Frames drawn a second, over at least this long by the page's own clock. */
async function drawnPerSecond(page: Page, ms: number): Promise<number> {
  const read = () => page.evaluate(() =>
    ({ at: performance.now(), drawn: window.__play3d?.tally().drawn ?? 0 }));
  const from = await read();
  await page.waitForTimeout(ms);
  const to = await read();
  return to.drawn * 1000 / (to.at - from.at);
}

test("a phone left alone draws less often, until a touch or a key @render", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 },
    hasTouch: true });
  const page = await context.newPage();
  const errors = pageErrors(page);
  await page.goto("./?touch=1&steady&budget=phone");
  await ready(page);
  await page.getByRole("option", { name: "New game" }).tap();
  await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  // Free to roam: a new game would open on its waking-up scene.
  await loadSave(page, "breakfast", { area: "bedroom" });
  await page.evaluate(() => window.__cloverhollow?.resume());
  await page.touchscreen.tap(320, 120);
  expect(await drawnPerSecond(page, 1000)).toBeGreaterThan(24);
  expect((await drawing(page))?.rate).toBe("live");

  await expect.poll(async () => (await drawing(page))?.rate, { timeout: 20_000 }).toBe("idle");
  const idle = await drawnPerSecond(page, 2000);
  expect(idle).toBeGreaterThan(10);
  expect(idle).toBeLessThan(18);

  await page.touchscreen.tap(320, 120);
  expect(await drawnPerSecond(page, 1000)).toBeGreaterThan(24);
  expect((await drawing(page))?.rate).toBe("live");
  await expect.poll(async () => (await drawing(page))?.rate).toBe("calm");
  await page.keyboard.press("Shift");
  await expect.poll(async () => (await drawing(page))?.rate).toBe("live");
  expect(errors).toEqual([]);
  await context.close();
});

test("a desktop left alone rests too, but not on a walk to a click @render", async ({ page }) => {
  const errors = pageErrors(page);
  await openPlay(page);
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 878, y: 985 } });
  await page.evaluate(() => window.__cloverhollow?.resume());
  const rate = async () => (await drawing(page))?.rate;
  await expect.poll(rate, { timeout: 20_000 }).toBe("idle");
  expect(await drawnPerSecond(page, 2000)).toBeLessThan(18);

  // Longer than it takes to ease off with no key or button touched.
  await page.mouse.click(320, 120);
  await page.waitForTimeout(2800);
  expect((await readState(page)).motion.moving).toBe(true);
  expect(await rate()).toBe("live");
  await expect.poll(rate, { timeout: 20_000 }).toBe("calm");

  // The wheel wakes it, and menus keep their own pace while the world behind them rests.
  await page.mouse.wheel(0, 10);
  await expect.poll(rate).toBe("live");
  await page.keyboard.press("j");
  await expect.poll(rate).toBe("still");
  expect(await drawnPerSecond(page, 2000)).toBeLessThan(7);
  expect(errors).toEqual([]);
});

// The iOS app says how warm the phone is with this event.
test("a hot phone is held to 30, and tries again once it cools @render", async ({ page }) => {
  await page.goto("./?touch=0&budget=phone");
  await ready(page);
  const say = (detail: string): Promise<boolean> => page.evaluate((state) =>
    window.dispatchEvent(new CustomEvent("thermalstate", { detail: state })), detail);
  const pace = async () => {
    const at = await drawing(page);
    return { thermal: at?.thermal, cap: at?.cap, quality: at?.quality };
  };
  await say("critical");
  await expect.poll(pace).toEqual({ thermal: "critical", cap: 30, quality: 0.7 });
  await say("nominal");
  await expect.poll(pace).toEqual({ thermal: "nominal", cap: 60, quality: 1 });
});
