import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { parseScript } from "../../src/content/script";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  pixelAt,
  queueScript,
  readHash,
  readState,
  resetPaused,
  resume,
  step,
} from "./helpers";

test.describe("real keyboard movement", () => {
  let movementPage: Page;

  test.beforeAll(async ({ browser }) => {
    movementPage = await browser.newPage();
    await openHarness(movementPage);
  });

  test.afterAll(async () => movementPage.close());

  test("stepping with a held real key moves 4 units per tick", async ({}, testInfo) => {
    await resetPaused(movementPage);
    await movementPage.keyboard.down("ArrowRight");
    await step(movementPage, 30);
    await movementPage.keyboard.up("ArrowRight");
    expect((await readState(movementPage)).player.x).toBe(420);
    if (testInfo.project.name === "chromium") {
      await expect(movementPage).toHaveScreenshot("harness.png");
    }
  });

  test("short tap moves one tick and live hold moves in real time", async () => {
    await resetPaused(movementPage);
    await movementPage.keyboard.press("ArrowRight");
    await step(movementPage, 10);
    const tapped = await readState(movementPage);
    expect(tapped.player.x).toBe(304);
    expect(tapped.facing).toBe("right");

    await resetPaused(movementPage);
    await resume(movementPage);
    const before = (await readState(movementPage)).player.x;
    await movementPage.keyboard.down("ArrowRight");
    await expect
      .poll(async () => (await readState(movementPage)).player.x)
      .toBeGreaterThan(before);
    await movementPage.keyboard.up("ArrowRight");
  });

  test("real keys stop at room wall and blocker with radius respected", async () => {
    await resetPaused(movementPage);
    await movementPage.keyboard.down("ArrowLeft");
    await step(movementPage, 120);
    await movementPage.keyboard.up("ArrowLeft");
    const wallX = (await readState(movementPage)).player.x;
    expect(wallX).toBeGreaterThanOrEqual(54);
    expect(wallX).toBeLessThan(54.01);

    await resetPaused(movementPage);
    await movementPage.keyboard.down("ArrowRight");
    await step(movementPage, 150);
    await movementPage.keyboard.up("ArrowRight");
    const blockerX = (await readState(movementPage)).player.x;
    expect(blockerX).toBeLessThanOrEqual(836.01);
    expect(blockerX).toBeGreaterThan(835.99);
  });
});

test.describe("viewport and touch input", () => {
  test("wide letterbox bars stay clear and touch controls are opt-in on desktop", async ({
    browser,
    page,
  }) => {
    await page.setViewportSize({ width: 2400, height: 720 });
    await openHarness(page);
    await resetPaused(page);
    const png = await page.screenshot();
    const background = [248, 237, 207];
    expect(await pixelAt(page, png, 0, 360)).toEqual(background);
    expect(await pixelAt(page, png, 2399, 360)).toEqual(background);

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    expect(await page.locator(".touch-controls").count()).toBe(0);
    await page.goto("./classic.html?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    expect(await page.locator(".touch-controls").count()).toBe(1);

    const touchContext = await browser.newContext({ hasTouch: true });
    try {
      const touchPage = await touchContext.newPage();
      await touchPage.goto("./classic.html?touch=1");
      await touchPage.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(touchPage);
      await expect(touchPage.locator(".touch-confirm")).toHaveCount(0);
      await expect(touchPage.locator(".touch-cancel")).toHaveCount(0);
      const menu = await touchPage.locator(".touch-menu").boundingBox();
      if (menu === null) throw new Error("touch-menu is not visible");
      await touchPage.touchscreen.tap(menu.x + menu.width / 2, menu.y + menu.height / 2);
      await step(touchPage, 1);
      expect((await readState(touchPage)).previousInput.menu).toBe(true);
      await step(touchPage, 1);
      expect((await readState(touchPage)).previousInput.menu).toBe(false);
    } finally {
      await touchContext.close();
    }
  });

  test("touch stick, anywhere-drag, and overlay reset move Fae and re-center knob", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "CDP touch dispatch is Chromium-only");
    await page.goto("./classic.html?touch=1");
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

    // 1. Direct stick drag moves Fae and menu tap holds one tick.
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: startX, y: startY, id: 7 }],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: startX + 60, y: startY, id: 7 }],
    });
    await step(page, 30);
    expect((await readState(page)).player.x).toBeGreaterThan(300);
    expect(await stick.boundingBox()).toEqual(stickBefore);
    expect((await knob.boundingBox())?.x).toBeGreaterThan(knobBefore.x + 10);
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    expect(await knob.boundingBox()).toEqual(knobBefore);

    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: menuX, y: menuY, id: 8 }],
    });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await step(page, 1);
    expect((await readState(page)).previousInput.menu).toBe(true);
    await step(page, 1);
    expect((await readState(page)).previousInput.menu).toBe(false);

    // 2. Anywhere-drag moves Fae and animates the anchored lower-left knob.
    await resetPaused(page);
    const dragX = 760;
    const dragY = 320;
    expect(dragX).toBeGreaterThan(stickBefore.x + stickBefore.width + 200);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: dragX, y: dragY, id: 11 }],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: dragX + 70, y: dragY, id: 11 }],
    });
    await step(page, 30);
    expect((await readState(page)).player.x).toBeGreaterThan(300);
    expect(await stick.boundingBox()).toEqual(stickBefore);
    expect((await knob.boundingBox())?.x).toBeGreaterThan(knobBefore.x + 10);
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    expect(await knob.boundingBox()).toEqual(knobBefore);

    // 3. Holding stick while opening Journal resets stick and re-centers knob.
    await resetPaused(page);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: startX, y: startY, id: 21 }],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: startX + 60, y: startY, id: 21 }],
    });
    await step(page, 15);
    expect((await readState(page)).player.x).toBeGreaterThan(300);
    expect((await knob.boundingBox())?.x).toBeGreaterThan(knobBefore.x + 10);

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
    const knobTransform = await knob.evaluate((el) =>
      el instanceof HTMLElement ? el.style.transform : "not-html",
    );
    expect(knobTransform).toBe("");

    await page.locator(".journal-close").click();
    await step(page, 2);
    expect((await readState(page)).journalOpen).toBe(false);
    const xAfterClose = (await readState(page)).player.x;
    await step(page, 15);
    expect((await readState(page)).player.x).toBe(xAfterClose);
    expect(await knob.boundingBox()).toEqual(knobBefore);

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

  test("WebKit keeps touch controls in separate safe-area regions", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "webkit", "WebKit layout coverage");
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("./classic.html?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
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
});

test.describe("high-density screens", () => {
  test.use({ deviceScaleFactor: 3 });

  test("canvas fills the viewport with a 2x backing store cap", async ({ page }) => {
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

test.describe("deterministic cross-engine replays", () => {
  let replayPage: Page;

  test.beforeAll(async ({ browser }) => {
    replayPage = await browser.newPage();
    await openHarness(replayPage);
  });

  test.afterAll(async () => {
    await replayPage.close();
  });

  const scripts: readonly { name: string; fixture: string }[] = [
    { name: "harness-600", fixture: "harness" },
    { name: "concave-corners", fixture: "harness" },
    { name: "chapter-one", fixture: "new-game" },
    { name: "golden-bay", fixture: "new-game" },
    { name: "golden-kid", fixture: "new-game" },
  ];

  for (const { name, fixture } of scripts) {
    test(`browser and Bun hashes agree on ${name}`, async () => {
      test.setTimeout(longFlowTimeout);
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
    });
  }
});
