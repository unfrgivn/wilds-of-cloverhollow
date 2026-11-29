import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

type Rect = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 376: Photo Mode Hand-Inked Storybook Postcard Corner Stamps", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles corner stamps via T/Shift+T, snaps stamped postcard, and previews in Album Lightbox",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-stamp");
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcards");
      });

      await resetPaused(page, "bay");
      await step(page, 2);

      // 1. Enter Photo Mode (P) -> verify Stationery + Stamp bar & default "none".
      await page.keyboard.press("KeyP");
      await step(page, 2);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

      const bar = page.locator(".photo-frame-bar");
      const frameChips = bar.locator(".photo-frame-chip");
      const stampChip = bar.locator(".photo-stamp-chip");
      const toast = page.locator(".photo-toast");
      await expect(bar).toBeVisible();
      await expect(frameChips).toHaveCount(4);
      await expect(stampChip).toBeVisible();
      await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");
      await expect(stampChip).toHaveText("Stamp: None");

      // 2. Press T -> Clover Seal ("clover"), T -> Maddie Paw ("paw"), Shift+T -> Clover Seal.
      await page.keyboard.press("KeyT");
      await step(page, 1);
      await expect(stampChip).toHaveAttribute("data-photo-stamp", "clover");
      await expect(stampChip).toHaveText("✿ Clover");
      await expect(toast).toHaveText("Stamp: Clover Seal");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
      ).toBe("clover");

      await page.keyboard.press("KeyT");
      await step(page, 1);
      await expect(stampChip).toHaveAttribute("data-photo-stamp", "paw");
      await expect(stampChip).toHaveText("♥ Maddie");
      await expect(toast).toHaveText("Stamp: Maddie Paw");

      await page.keyboard.press("Shift+KeyT");
      await step(page, 1);
      await expect(stampChip).toHaveAttribute("data-photo-stamp", "clover");
      await expect(stampChip).toHaveText("✿ Clover");
      await expect(toast).toHaveText("Stamp: Clover Seal");

      // Switch frame to Clover Meadow (F) for a crisp matching review shot.
      await page.keyboard.press("KeyF");
      await step(page, 1);
      await expect(bar.locator('.photo-frame-chip[data-frame-id="meadow"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(toast).toHaveText("Frame · Clover Meadow");
      await page.evaluate(async () => {
        const node = document.querySelector(".photo-toast");
        if (node !== null) {
          await Promise.all(
            node.getAnimations().map((anim) => anim.finished.catch(() => undefined)),
          );
        }
      });
      await captureReview(page, testInfo, "m376-photo-stamp-bar-1280");

      // 3. Snap stamped postcard via Space -> exit Photo Mode.
      await page.keyboard.press("Space");
      await expect(page.locator(".photo-shutter-flash")).toHaveAttribute("data-shutter-count", "1");
      await expect(toast).toContainText("Postcard saved · Bubblegum Bay");

      await page.keyboard.press("Escape");
      await step(page, 2);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
      await expect(bar).toBeHidden();

      // Verify the saved postcard actually rendered colorful clover stamp pixels in lower-right.
      const stampGreenCount = await page.evaluate(async () => {
        const raw = localStorage.getItem("cloverhollow-postcards");
        if (raw === null) return 0;
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.length === 0) return 0;
        const first: unknown = parsed[0];
        if (typeof first !== "object" || first === null || !("dataUrl" in first)) return 0;
        const img = new Image();
        img.src = String(first.dataUrl);
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (ctx === null) return 0;
        ctx.drawImage(img, 0, 0);
        const rx = Math.floor(canvas.width * 0.88);
        const ry = Math.floor(canvas.height * 0.86);
        const rw = canvas.width - rx;
        const rh = canvas.height - ry;
        const data = ctx.getImageData(rx, ry, rw, rh).data;
        let brightClover = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] ?? 0;
          const g = data[i + 1] ?? 0;
          const b = data[i + 2] ?? 0;
          if (g > r + 24 && g > b + 20) brightClover += 1;
        }
        return brightClover;
      });
      expect(stampGreenCount).toBeGreaterThan(25);

      // 4. Open Journal -> MAP -> Treasures -> Postcard Album -> Lightbox.
      await runQaCommands(page, ["keepsakes on"]);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const photosBtn = page.locator(".journal-postcards-btn");
      await expect(photosBtn).toHaveText("📷 Photos · 1");
      await photosBtn.click();

      const albumCard = page.locator(".journal-postcards-card");
      await expect(albumCard).toBeVisible();
      await expect(albumCard.locator(".journal-frame-btn")).toHaveCount(4);
      await expect(albumCard.locator(".journal-stamp-btn")).toHaveAttribute(
        "data-stamp-id",
        "clover",
      );

      await albumCard.locator(".journal-postcard-tile").first().click();
      await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");
      await expect(albumCard.locator(".journal-lightbox-img")).toBeVisible();
      await page.evaluate(async () => {
        const root = document.querySelector(".journal-postcards-overlay");
        if (root !== null) {
          await Promise.all(
            root
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
              .map((a) => a.finished.catch(() => undefined)),
          );
        }
        const img = document.querySelector<HTMLImageElement>(".journal-lightbox-img");
        if (img !== null && !img.complete) await img.decode().catch(() => undefined);
      });
      await captureReview(page, testInfo, "m376-stamped-postcard-lightbox-1280");

      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-stamp");
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcards");
      });
      expect(errors).toEqual([]);
    },
  );

  test(
    "cycles stamps via >= 44px touch .photo-touch-stamp button with zero overlap on phone",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.addInitScript(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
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
        await expect(page.locator(".photo-frame-bar")).toBeHidden();

        const frameBtn = page.locator(".photo-touch-frame");
        const stampBtn = page.locator(".photo-touch-stamp");
        const gridBtn = page.locator(".photo-touch-grid");
        const weatherBtn = page.locator(".photo-touch-weather");
        const snapBtn = page.locator(".photo-touch-snap");
        const closeBtn = page.locator(".photo-touch-close");
        const toast = page.locator(".photo-toast");

        const allBtns = [frameBtn, stampBtn, gridBtn, weatherBtn, snapBtn, closeBtn] as const;
        for (const btn of allBtns) await expect(btn).toBeVisible();
        await expect(stampBtn).toHaveAttribute("data-stamp", "none");
        await expect(stampBtn.locator("svg")).toHaveCount(1);
        await expect(stampBtn.locator("svg text")).toHaveCount(0);

        const assertCleanRow = async (width: number, height: number): Promise<void> => {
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
              if (a !== undefined && b !== undefined) expect(rectsOverlap(a, b)).toBe(false);
            }
          }
        };

        await assertCleanRow(874, 402);
        await page.setViewportSize({ width: 667, height: 375 });
        await step(page, 1);
        await assertCleanRow(667, 375);
        await page.setViewportSize({ width: 874, height: 402 });
        await step(page, 1);

        await stampBtn.tap();
        await expect(stampBtn).toHaveAttribute("data-stamp", "clover");
        await expect(toast).toHaveText("Stamp: Clover Seal");

        await stampBtn.tap();
        await expect(stampBtn).toHaveAttribute("data-stamp", "paw");
        await expect(toast).toHaveText("Stamp: Maddie Paw");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("paw");

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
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
});
