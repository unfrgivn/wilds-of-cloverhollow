import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, renderInfo, resetPaused, step } from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  if (!(await b.isVisible())) return;
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) return;
  const separated =
    boxA.x + boxA.width <= boxB.x + 1 ||
    boxB.x + boxB.width <= boxA.x + 1 ||
    boxA.y + boxA.height <= boxB.y + 1 ||
    boxB.y + boxB.height <= boxA.y + 1;
  expect(separated, `${label} must not overlap`).toBe(true);
}

async function clearStampStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("cloverhollow-postcard-stamp");
    localStorage.removeItem("CapacitorStorage.cloverhollow-postcard-stamp");
  });
}

async function countPaintedPreviewPixels(page: Page): Promise<{ opaque: number; sum: number }> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".photo-stamp-preview-canvas");
    if (canvas === null) return { opaque: 0, sum: 0 };
    const ctx = canvas.getContext("2d");
    if (ctx === null) return { opaque: 0, sum: 0 };
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let opaque = 0;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] ?? 0;
      if (a > 24) {
        opaque += 1;
        sum += (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0);
      }
    }
    return { opaque, sum };
  });
}

test.describe(
  "Milestone 452: Photo Mode Live Corner Stamp Preview & Overworld Rainbow Lasso Snap Burst VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows live viewfinder corner stamp preview at 1280x720 & 874x402, hides on none/exit, " +
        "and fires overworld lasso-snap rainbow burst on real R key",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          // 1. Desktop 1280x720: enter Photo Mode in bay, verify strictly hidden on "none".
          await page.setViewportSize({ width: 1280, height: 720 });
          await openHarness(page);
          await clearStampStorage(page);
          await resetPaused(page, "bay");
          await step(page, 2);

          const preview = page.locator(".photo-stamp-preview");
          const label = preview.locator(".photo-stamp-preview-label");
          await expect(preview).toBeHidden();

          await page.keyboard.press("KeyP");
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
          await expect(preview).toBeHidden();

          // 2. Press T -> Clover Seal appears with painted canvas & ARIA status semantics.
          await page.keyboard.press("KeyT");
          await step(page, 1);
          await expect(preview).toBeVisible();
          await expect(preview).toHaveAttribute("role", "status");
          await expect(preview).toHaveAttribute("aria-live", "polite");
          await expect(preview).toHaveAttribute("aria-atomic", "true");
          await expect(preview).toHaveAttribute("data-stamp", "clover");
          await expect(label).toHaveText("Clover Seal");
          const cloverPaint = await countPaintedPreviewPixels(page);
          expect(cloverPaint.opaque).toBeGreaterThan(1500);

          // 3. Press T -> Maddie Paw switches live and repaints canvas.
          await page.keyboard.press("KeyT");
          await step(page, 1);
          await expect(preview).toHaveAttribute("data-stamp", "paw");
          await expect(label).toHaveText("Maddie Paw");
          const pawPaint = await countPaintedPreviewPixels(page);
          expect(pawPaint.opaque).toBeGreaterThan(1500);
          expect(pawPaint.sum).not.toBe(cloverPaint.sum);

          // Verify desktop placement clears .photo-frame-bar & stays inside 1280x720.
          const desktopBox = await preview.boundingBox();
          expect(desktopBox).not.toBeNull();
          if (desktopBox !== null) {
            expect(desktopBox.x).toBeGreaterThanOrEqual(0);
            expect(desktopBox.y).toBeGreaterThanOrEqual(0);
            expect(desktopBox.x + desktopBox.width).toBeLessThanOrEqual(1280);
            expect(desktopBox.y + desktopBox.height).toBeLessThanOrEqual(720);
          }
          await expectNoOverlap(preview, page.locator(".photo-frame-bar"), "preview vs bar (1280)");
          await captureReview(page, testInfo, "m452-photo-stamp-preview-1280.jpg");

          // 4. Phone touch 874x402: verify preview clears .photo-touch-bar with zero overlap.
          await page.setViewportSize({ width: 874, height: 402 });
          await page.evaluate(() => {
            document.documentElement.dataset.touch = "on";
          });
          await step(page, 1);
          await expect(preview).toBeVisible();
          await expect(page.locator(".photo-touch-bar")).toBeVisible();
          const phoneBox = await preview.boundingBox();
          expect(phoneBox).not.toBeNull();
          if (phoneBox !== null) {
            expect(phoneBox.x).toBeGreaterThanOrEqual(0);
            expect(phoneBox.y).toBeGreaterThanOrEqual(0);
            expect(phoneBox.x + phoneBox.width).toBeLessThanOrEqual(874);
            expect(phoneBox.y + phoneBox.height).toBeLessThanOrEqual(402);
          }
          await expectNoOverlap(
            preview,
            page.locator(".photo-touch-bar"),
            "preview vs touch bar (874)",
          );
          await captureReview(page, testInfo, "m452-photo-stamp-preview-874.jpg");

          // 5. Exit Photo Mode via Escape -> preview hides strictly.
          await page.evaluate(() => {
            document.documentElement.dataset.touch = "off";
          });
          await page.setViewportSize({ width: 1280, height: 720 });
          await page.keyboard.press("Escape");
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
          await expect(preview).toBeHidden();
          await clearStampStorage(page);

          // 6. Overworld Rainbow Lasso Snap Burst VFX on ?qa=woods via real R key press.
          await page.goto("./?qa=woods");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await page.waitForFunction(() => {
            const hook = window.__cloverhollow;
            return hook !== undefined && hook.getState().area === "woods";
          });
          await page.evaluate(() => window.__cloverhollow?.pause());
          await hold(page, "ArrowLeft", 48);
          await hold(page, "ArrowDown", 14);
          expect((await renderInfo(page)).healBurst).toEqual({
            active: false,
            kind: null,
            particles: 0,
          });
          await page.evaluate(() => window.__cloverhollow?.resume());

          await page.keyboard.press("KeyR");
          await page.waitForFunction(() => {
            const hook = window.__cloverhollow;
            if (hook === undefined) return false;
            const info = hook.renderInfo();
            if (info.healBurst.active && info.healBurst.kind === "lasso-snap") {
              hook.pause();
              return true;
            }
            return false;
          });
          const burstInfo = await renderInfo(page);
          expect(burstInfo.healBurst.active).toBe(true);
          expect(burstInfo.healBurst.kind).toBe("lasso-snap");
          expect(burstInfo.healBurst.particles).toBeGreaterThanOrEqual(6);
          expect(burstInfo.healBurst.particles).toBeLessThanOrEqual(32);

          await step(page, 5);
          await captureReview(page, testInfo, "m452-lasso-burst-vfx-1280.jpg");

          await step(page, 34);
          expect((await renderInfo(page)).healBurst).toEqual({
            active: false,
            kind: null,
            particles: 0,
          });
          expect(errors).toEqual([]);
        } finally {
          await clearStampStorage(page);
        }
      },
    );
  },
);
