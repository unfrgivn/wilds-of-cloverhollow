import { expect, test, type Page } from "@playwright/test";
import type { ActionFrame, State } from "../../src/core";
import { readFileSync } from "node:fs";
import { parseScript } from "../../src/content/script";
import {
  longFlowTimeout,
  openHarness,
  resetPaused,
  resume,
  step,
  queueScript,
  readState,
  readHash,
  bunHash,
  pixelAt,
} from "./helpers";

test.describe("real keyboard movement", () => {
  let movementPage: Page;

  test.beforeAll(async ({ browser }) => {
    movementPage = await browser.newPage();
    await openHarness(movementPage);
  });

  test.afterAll(async () => movementPage.close());

  test("stepping with a held real key moves 4 units per tick", async () => {
    await resetPaused(movementPage);
    await movementPage.keyboard.down("ArrowRight");
    await step(movementPage, 30);
    await movementPage.keyboard.up("ArrowRight");
    expect((await readState(movementPage)).player.x).toBe(420);
    await expect(movementPage).toHaveScreenshot("harness.png");
  });

  test("a real key tap shorter than one tick still moves one tick", async () => {
    await resetPaused(movementPage);
    // keydown and keyup both arrive before the next tick samples the keyboard.
    await movementPage.keyboard.press("ArrowRight");
    await step(movementPage, 10);
    const state = await readState(movementPage);
    expect(state.player.x).toBe(304);
    expect(state.facing).toBe("right");
  });

  test("holding a real key moves the player in real time", async () => {
    await resetPaused(movementPage);
    await resume(movementPage);
    const before = (await readState(movementPage)).player.x;
    await movementPage.keyboard.down("ArrowRight");
    await expect.poll(async () => (await readState(movementPage)).player.x).toBeGreaterThan(before);
    await movementPage.keyboard.up("ArrowRight");
  });

  test("real keys stop at the room wall, radius respected", async () => {
    await resetPaused(movementPage);
    // 120 ticks at 4 units per tick is far more than the 246 units to the wall.
    await movementPage.keyboard.down("ArrowLeft");
    await step(movementPage, 120);
    await movementPage.keyboard.up("ArrowLeft");
    const x = (await readState(movementPage)).player.x;
    expect(x).toBeGreaterThanOrEqual(54);
    expect(x).toBeLessThan(54.01);
  });

  test("real keys stop at a blocker, radius respected", async () => {
    await resetPaused(movementPage);
    await movementPage.keyboard.down("ArrowRight");
    await step(movementPage, 150);
    await movementPage.keyboard.up("ArrowRight");
    const x = (await readState(movementPage)).player.x;
    expect(x).toBeLessThanOrEqual(836.01);
    expect(x).toBeGreaterThan(835.99);
  });
});

test.describe("deterministic replays", () => {
  let replayPage: Page;

  test.beforeAll(async ({ browser }) => {
    replayPage = await browser.newPage();
    await openHarness(replayPage);
  });

  test.afterAll(async () => {
    await replayPage.close();
  });

  for (const item of [
  { name: "harness-600", fixture: "harness" },
  { name: "concave-corners", fixture: "harness" },
  { name: "door-round-trip", fixture: "new-game" },
  { name: "morning", fixture: "new-game" },
  { name: "frog-win", fixture: "plaza" },
  { name: "bakery", fixture: "plaza" },
  { name: "pup-win", fixture: "park" },
  { name: "recurring", fixture: "park" },
  { name: "hall-pass", fixture: "school" },
  { name: "raccoon", fixture: "school" },
  { name: "chapter-one", fixture: "new-game" },
  { name: "bay", fixture: "bay" },
  { name: "bus", fixture: "bay" },
  { name: "trail", fixture: "pass" },
  { name: "lookout", fixture: "trail" },
  { name: "golden-jordan", fixture: "new-game" },
  { name: "golden-lantern", fixture: "new-game" },
  { name: "golden-woods", fixture: "new-game" },
  { name: "golden-arcade", fixture: "new-game" },
  { name: "golden-school", fixture: "new-game" },
  { name: "golden-gym", fixture: "new-game" },
  { name: "crab", fixture: "new-game" },
  { name: "penguin", fixture: "new-game" },
  { name: "principal", fixture: "new-game" },
  ]) {
    const { name, fixture } = item;
    test(`browser (V8) and Bun (JavaScriptCore) agree on ${name}`, async () => {
      // Replays a whole script in the browser and in Bun (chapter-one is the
      // whole story so far).
      test.setTimeout(longFlowTimeout);
      // Scripts live in tests/sim/scripts/<fixture>/ (tools/sim/run-all.ts).
      const path = `tests/sim/scripts/${fixture}/${name}.json`;
      const expectedHash = bunHash(path, fixture);
      const script = parseScript(JSON.parse(readFileSync(path, "utf8")), path);
      await resetPaused(replayPage, fixture);
      await queueScript(replayPage, script);
      await step(
        replayPage,
        script.reduce((total, segment) => total + segment.ticks, 0),
      );
      const browserHash = await readHash(replayPage);
      expect(browserHash).toBe(await expectedHash);
      console.log(`${name}: browser and Bun hash ${browserHash}`);
    });
  }
});

test("nothing renders inside wide letterbox bars", async ({ page }) => {
  await page.setViewportSize({ width: 2400, height: 720 });
  await openHarness(page);
  // A fixture reset skips the title, which (correctly) covers the bars.
  await resetPaused(page);
  const png = await page.screenshot();
  const background = [248, 237, 207];
  expect(await pixelAt(page, png, 0, 360)).toEqual(background);
  expect(await pixelAt(page, png, 2399, 360)).toEqual(background);
});

test("touch stick moves and menu button taps for one tick", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "CDP touch dispatch is Chromium-only");
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await resetPaused(page);
  const stick = page.locator(".touch-stick");
  const knob = page.locator(".touch-stick-knob");
  const stickBefore = await stick.boundingBox();
  const knobBefore = await knob.boundingBox();
  if (stickBefore === null || knobBefore === null) throw new Error("touch stick missing");
  const startX = Math.round(stickBefore.x + stickBefore.width / 2);
  const startY = Math.round(stickBefore.y + stickBefore.height / 2);
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY, id: 7 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: startX + 60, y: startY, id: 7 }],
  });
  await step(page, 30);
  const moved = await readState(page);
  expect(moved.player.x).toBeGreaterThan(300);
  const stickDuring = await stick.boundingBox();
  const knobDuring = await knob.boundingBox();
  expect(stickDuring).toEqual(stickBefore);
  expect(knobDuring?.x).toBeGreaterThan(knobBefore.x + 10);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect(await knob.boundingBox()).toEqual(knobBefore);
  const menuBox = await page.locator(".touch-menu").boundingBox();
  if (menuBox === null) throw new Error("touch menu missing");
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{
      x: Math.round(menuBox.x + menuBox.width / 2),
      y: Math.round(menuBox.y + menuBox.height / 2),
      id: 8,
    }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await step(page, 1);
  expect((await readState(page)).previousInput.menu).toBe(true);
  await step(page, 1);
  expect((await readState(page)).previousInput.menu).toBe(false);
});

test("touch anywhere-drag moves Fae and animates the anchored lower-left knob", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "CDP touch dispatch is Chromium-only");
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await resetPaused(page);
  const stick = page.locator(".touch-stick");
  const knob = page.locator(".touch-stick-knob");
  const stickBefore = await stick.boundingBox();
  const knobBefore = await knob.boundingBox();
  if (stickBefore === null || knobBefore === null) throw new Error("touch stick missing");
  const startX = 760;
  const startY = 320;
  expect(startX).toBeGreaterThan(stickBefore.x + stickBefore.width + 200);
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY, id: 11 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: startX + 70, y: startY, id: 11 }],
  });
  await step(page, 30);
  const moved = await readState(page);
  expect(moved.player.x).toBeGreaterThan(300);
  const stickDuring = await stick.boundingBox();
  const knobDuring = await knob.boundingBox();
  expect(stickDuring).toEqual(stickBefore);
  expect(knobDuring?.x).toBeGreaterThan(knobBefore.x + 10);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect(await knob.boundingBox()).toEqual(knobBefore);
});

test("holding the touch stick while opening an overlay resets stick and re-centers knob", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "CDP touch dispatch is Chromium-only");
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await resetPaused(page);
  const stick = page.locator(".touch-stick");
  const knob = page.locator(".touch-stick-knob");
  const menu = page.locator(".touch-menu");
  const stickBefore = await stick.boundingBox();
  const knobBefore = await knob.boundingBox();
  const menuBox = await menu.boundingBox();
  if (stickBefore === null || knobBefore === null || menuBox === null) {
    throw new Error("touch controls missing");
  }
  const startX = Math.round(stickBefore.x + stickBefore.width / 2);
  const startY = Math.round(stickBefore.y + stickBefore.height / 2);
  const menuX = Math.round(menuBox.x + menuBox.width / 2);
  const menuY = Math.round(menuBox.y + menuBox.height / 2);
  const client = await page.context().newCDPSession(page);

  // Hold the stick right without releasing it.
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY, id: 21 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: startX + 60, y: startY, id: 21 }],
  });
  await step(page, 15);
  const afterWalk = await readState(page);
  expect(afterWalk.player.x).toBeGreaterThan(300);
  const knobDuring = await knob.boundingBox();
  expect(knobDuring?.x).toBeGreaterThan(knobBefore.x + 10);

  // While the stick finger (id 21) is still held down, tap .touch-menu to open the journal.
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: startX + 60, y: startY, id: 21 },
      { x: menuX, y: menuY, id: 22 },
    ],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [{ x: startX + 60, y: startY, id: 21 }],
  });
  await step(page, 2);
  expect((await readState(page)).journalOpen).toBe(true);

  // Even before any touchEnd for pointer 21, the knob inline transform is cleared.
  const knobTransform = await knob.evaluate((el) =>
    el instanceof HTMLElement ? el.style.transform : "not-html",
  );
  expect(knobTransform).toBe("");

  // Close the journal and verify Fae is not stuck walking and the knob is centered.
  await page.locator(".journal-close").click();
  await step(page, 2);
  expect((await readState(page)).journalOpen).toBe(false);
  const xAfterClose = (await readState(page)).player.x;
  await step(page, 15);
  expect((await readState(page)).player.x).toBe(xAfterClose);
  expect(await knob.boundingBox()).toEqual(knobBefore);

  // Lift any lingering touch and confirm a fresh drag moves Fae cleanly again.
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY, id: 23 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: startX - 60, y: startY, id: 23 }],
  });
  await step(page, 20);
  expect((await readState(page)).player.x).toBeLessThan(xAfterClose - 20);
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await knob.boundingBox()).toEqual(knobBefore);
});

test.describe("touchscreen taps", () => {
  test.use({ hasTouch: true });

  test("a touchscreen button tap is held for one tick", async ({ page }) => {
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page);
    await expect(page.locator(".touch-confirm")).toHaveCount(0);
    await expect(page.locator(".touch-cancel")).toHaveCount(0);
    const menu = await page.locator(".touch-menu").boundingBox();
    if (menu === null) throw new Error("touch-menu is not visible");
    await page.touchscreen.tap(menu.x + menu.width / 2, menu.y + menu.height / 2);
    await step(page, 1);
    expect((await readState(page)).previousInput.menu).toBe(true);
    await step(page, 1);
    expect((await readState(page)).previousInput.menu).toBe(false);
  });
});

test("touch controls are opt-in on desktop", async ({ page }) => {
  await openHarness(page);
  expect(await page.locator(".touch-controls").count()).toBe(0);
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  expect(await page.locator(".touch-controls").count()).toBe(1);
});

test("WebKit keeps touch controls in separate safe-area regions", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "webkit", "WebKit layout coverage");
  await page.setViewportSize({ width: 874, height: 402 });
  await page.goto("/?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  // The title hides the touch controls; a fixture reset skips it.
  await resetPaused(page);
  const menu = await page.locator(".touch-menu").boundingBox();
  const stick = await page.locator(".touch-stick").boundingBox();
  expect(menu).not.toBeNull();
  expect(stick).not.toBeNull();
  await expect(page.locator(".touch-confirm")).toHaveCount(0);
  await expect(page.locator(".touch-cancel")).toHaveCount(0);
  if (menu === null || stick === null) return;
  expect(menu.x + menu.width).toBeGreaterThan(800);
  expect(menu.y).toBeLessThan(80);
  expect(menu.x + menu.width).toBeLessThanOrEqual(874);
  expect(stick.x).toBeGreaterThanOrEqual(20);
  expect(stick.x + stick.width).toBeLessThan(menu.x);
});

test.describe("high-density screens", () => {
  // iPhones report devicePixelRatio 3; the backing store is capped at 2x.
  test.use({ deviceScaleFactor: 3 });

  test("the canvas fills the viewport with a 2x backing store", async ({
    page,
  }) => {
    await openHarness(page);
    const size = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (canvas === null) throw new Error("canvas missing");
      const box = canvas.getBoundingClientRect();
      return {
        cssWidth: box.width,
        cssHeight: box.height,
        backingWidth: canvas.width,
        backingHeight: canvas.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      };
    });
    expect(size.cssWidth).toBe(size.viewportWidth);
    expect(size.cssHeight).toBe(size.viewportHeight);
    expect(size.backingWidth).toBe(size.viewportWidth * 2);
    expect(size.backingHeight).toBe(size.viewportHeight * 2);
  });
});
