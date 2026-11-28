import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

type Rect = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0] };
    Object.defineProperty(window, "__gamepadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          mapping: "standard",
          buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
          axes: state.axes,
        },
      ],
    });
  });
}

async function setPad(page: Page, buttons: readonly number[] = []): Promise<void> {
  await page.evaluate((pressedButtons) => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0];
    state.buttons.fill(false);
    for (const button of pressedButtons) state.buttons[button] = true;
  }, buttons);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, [button]);
  await step(page, 1);
  await setPad(page, []);
  await step(page, 2);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("captures/e2e-review", { recursive: true });
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe(
  "Milestone 264: Universal Photo Stationery Parity & Bestiary B-Key Dismiss",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "cycles stationery via >= 44px touch .photo-touch-frame pill on 874x402 & 667x375",
      { tag: "@smoke" },
      async ({ browser }, testInfo) => {
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          await page.addInitScript(() => {
            localStorage.removeItem("cloverhollow-postcard-frame");
          });
          await page.goto("./?touch=1");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(page, "bay");
          await step(page, 2);

          await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
          await page.evaluate(() => window.__cloverhollow?.settings.setPhotoMode(true));
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

          const frameBtn = page.locator(".photo-touch-frame");
          const gridBtn = page.locator(".photo-touch-grid");
          const weatherBtn = page.locator(".photo-touch-weather");
          const snapBtn = page.locator(".photo-touch-snap");
          const closeBtn = page.locator(".photo-touch-close");
          const toast = page.locator(".photo-toast");

          const allBtns = [frameBtn, gridBtn, weatherBtn, snapBtn, closeBtn] as const;
          for (const btn of allBtns) await expect(btn).toBeVisible();

          await expect(frameBtn).toHaveAttribute("data-frame", "classic");
          await expect(frameBtn).toHaveAttribute(
            "aria-label",
            "Postcard frame: Classic Cream — tap to switch",
          );
          await expect(frameBtn.locator("svg")).toHaveCount(1);
          await expect(frameBtn.locator("svg text")).toHaveCount(0);

          // All 5 touch buttons >= 44x44 px, aligned inside 874x402 with zero overlap.
          const assertRowClean = async (width: number, height: number): Promise<void> => {
            const boxes: Rect[] = [];
            for (const btn of allBtns) {
              const box = await btn.boundingBox();
              expect(box).not.toBeNull();
              if (box === null) continue;
              expect(box.width).toBeGreaterThanOrEqual(44);
              expect(box.height).toBeGreaterThanOrEqual(44);
              expect(box.x).toBeGreaterThanOrEqual(0);
              expect(box.y).toBeGreaterThanOrEqual(0);
              expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
              expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
              boxes.push(box);
            }
            for (let i = 0; i < boxes.length; i += 1) {
              for (let j = i + 1; j < boxes.length; j += 1) {
                const a = boxes[i];
                const b = boxes[j];
                if (a !== undefined && b !== undefined) {
                  expect(rectsOverlap(a, b)).toBe(false);
                }
              }
            }
          };

          await assertRowClean(874, 402);

          // Also verify zero overflow on compact iPhone SE (667x375), then return to 874x402.
          await page.setViewportSize({ width: 667, height: 375 });
          await step(page, 1);
          await assertRowClean(667, 375);
          await page.setViewportSize({ width: 874, height: 402 });
          await step(page, 1);

          // Tap twice: classic -> meadow -> starlight.
          await frameBtn.tap();
          await expect(frameBtn).toHaveAttribute("data-frame", "meadow");
          await expect(frameBtn).toHaveAttribute(
            "aria-label",
            "Postcard frame: Clover Meadow — tap to switch",
          );
          await expect(toast).toHaveText("Frame · Clover Meadow");

          await frameBtn.tap();
          await expect(frameBtn).toHaveAttribute("data-frame", "starlight");
          await expect(frameBtn).toHaveAttribute(
            "aria-label",
            "Postcard frame: Starlight Night — tap to switch",
          );
          await expect(toast).toHaveText("Frame · Starlight Night");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
          ).toBe("starlight");

          await page.evaluate(async () => {
            const node = document.querySelector(".photo-toast");
            if (node !== null) {
              await Promise.all(
                node.getAnimations().map((anim) => anim.finished.catch(() => undefined)),
              );
            }
          });
          await captureReview(page, testInfo, "m264-photo-touch-frame-874");

          // Reset frame cleanly back to classic before exiting.
          await page.evaluate(() => {
            localStorage.setItem("cloverhollow-postcard-frame", "classic");
          });
          await closeBtn.tap();
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
          expect(errors).toEqual([]);
        } finally {
          await context.close();
        }
      },
    );

    test(
      "cycles stationery via Gamepad Y in Photo Mode only and dismisses Bestiary on B key",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.addInitScript(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        await openHarness(page);
        await resetPaused(page, "bay");
        await step(page, 2);

        const html = page.locator("html");
        const journalBook = page.locator(".journal-book");
        const toast = page.locator(".photo-toast");

        // Outside Photo Mode: Gamepad Y (button 3) still opens Journal cleanly.
        await pressPad(page, 3);
        await expect(journalBook).toBeVisible();
        await tapKey(page, "j");
        await expect(journalBook).toBeHidden();

        // Enter Photo Mode via Select (button 8), step classic -> meadow -> starlight -> seaside.
        await pressPad(page, 8);
        await expect(html).toHaveAttribute("data-photo", "on");

        await pressPad(page, 3);
        await expect(toast).toHaveText("Frame · Clover Meadow");
        await expect(journalBook).toBeHidden();

        await pressPad(page, 3);
        await expect(toast).toHaveText("Frame · Starlight Night");
        await expect(journalBook).toBeHidden();

        await pressPad(page, 3);
        await expect(toast).toHaveText("Frame · Seaside Shell");
        await expect(journalBook).toBeHidden();
        await expect(html).toHaveAttribute("data-photo", "on");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("seaside");

        // Exit Photo Mode via B (button 1).
        await pressPad(page, 1);
        await expect(html).toHaveAttribute("data-photo", "off");

        // Open Journal -> uncalmed "?" sticker -> Strategy Bestiary -> press B to dismiss!
        await tapKey(page, "j");
        await expect(journalBook).toBeVisible();
        const crabSlot = page.locator(
          '.journal-stickers:not(.journal-prizes) .journal-slot[data-sticker="sandy-crab"]',
        );
        await crabSlot.click();
        const bestiaryOverlay = page.locator(".journal-bestiary-overlay");
        await expect(bestiaryOverlay).toBeVisible();

        await page.keyboard.press("b");
        await step(page, 1);
        await expect(bestiaryOverlay).toBeHidden();
        await expect(journalBook).toBeVisible();
        const focusedSticker = await page.evaluate(
          () => document.activeElement?.getAttribute("data-sticker") ?? null,
        );
        expect(focusedSticker).toBe("sandy-crab");

        // Reset postcard frame cleanly back to "classic".
        await page.evaluate(() => {
          localStorage.setItem("cloverhollow-postcard-frame", "classic");
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
