import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, openMap, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function readViewportAttrs(overlay: Locator): Promise<{
  zoom: number; panX: number; panY: number; landmarks: string | null;
}> {
  const zoom = Number(await overlay.getAttribute("data-zoom"));
  const panX = Number(await overlay.getAttribute("data-pan-x"));
  const panY = Number(await overlay.getAttribute("data-pan-y"));
  const landmarks = await overlay.getAttribute("data-landmarks");
  return { zoom, panX, panY, landmarks };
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

test(
  "desktop fullscreen valley map supports zoom, drag, wheel, keys, landmarks, and Esc close",
  async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");
    await openMap(page);

    const journal = page.locator(".journal-book");
    const expandBtn = page.locator(".journal-map-expand-btn");
    const overlay = page.locator(".map-fs-overlay");

    await expect(journal).toHaveAttribute("data-journal-page", "map");
    await expect(expandBtn).toBeVisible();

    // 1. Open fullscreen map via the docked Full Map button.
    await expandBtn.click();
    await expect(overlay).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");

    const fit = await readViewportAttrs(overlay);
    expect(fit.zoom).toBeCloseTo(720 / 1610, 2);
    expect(fit.landmarks).toBe("off");

    // 2. Zoom in via + button and = key so landmarks auto-appear (>= 1.15).
    await page.locator(".map-fs-zoom-in").click();
    await page.keyboard.press("=");
    await page.keyboard.press("=");
    const zoomed = await readViewportAttrs(overlay);
    expect(zoomed.zoom).toBeGreaterThanOrEqual(1.15);
    expect(zoomed.landmarks).toBe("on");

    // 3. Real mouse drag pans viewport and clamps cleanly within bounds.
    const beforeDrag = await readViewportAttrs(overlay);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.mouse.move(780, 440, { steps: 8 });
    await page.mouse.up();
    const afterDrag = await readViewportAttrs(overlay);
    expect(afterDrag.panX).not.toBe(beforeDrag.panX);
    expect(afterDrag.panY).not.toBe(beforeDrag.panY);
    expect(afterDrag.panX).toBeLessThanOrEqual(0);
    expect(afterDrag.panY).toBeLessThanOrEqual(0);
    expect(afterDrag.panX).toBeGreaterThanOrEqual(Math.floor(1280 - 2400 * afterDrag.zoom) - 1);
    expect(afterDrag.panY).toBeGreaterThanOrEqual(Math.floor(720 - 1610 * afterDrag.zoom) - 1);

    // 4. Mouse wheel scrolls/pans the map cleanly.
    const beforeWheel = await readViewportAttrs(overlay);
    await page.mouse.move(640, 360);
    await page.mouse.wheel(120, 90);
    const afterWheel = await readViewportAttrs(overlay);
    expect(afterWheel.panX).not.toBe(beforeWheel.panX);
    expect(afterWheel.panY).not.toBe(beforeWheel.panY);

    // 5. Real Arrow and WASD keys pan smoothly.
    const beforeKeys = await readViewportAttrs(overlay);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("KeyS");
    const afterKeys = await readViewportAttrs(overlay);
    expect(afterKeys.panX !== beforeKeys.panX || afterKeys.panY !== beforeKeys.panY).toBe(true);

    // 6. Center on Fae & Story Objective, toggle landmarks, and inspect a landmark pin.
    await page.locator(".map-fs-center-me").click();
    await expect(page.locator(".map-fs-inspector-title")).toContainText("Cloverhollow Plaza");

    const goalBtn = page.locator(".map-fs-center-goal");
    if (await goalBtn.isVisible()) {
      await goalBtn.click();
      await expect(page.locator(".map-fs-inspector-title")).toContainText("Cloverhollow");
    }

    await page.locator(".map-fs-landmarks-btn").click();
    await expect(overlay).toHaveAttribute("data-landmarks", "off");
    await page.keyboard.press("KeyL");
    await expect(overlay).toHaveAttribute("data-landmarks", "on");

    const parkPin = page.locator('.map-fs-landmark[data-landmark="park"]');
    await expect(parkPin).toBeVisible();
    await parkPin.click();
    await expect(page.locator(".map-fs-inspector-title")).toHaveText("Meadow Park");
    await expect(page.locator(".map-fs-inspector-summary")).toContainText("clover meadow");

    // Capture crisp 1280x720 review screenshot while zoomed in with landmarks & inspector visible.
    await page.waitForTimeout(220);
    await captureReview(page, testInfo, "map-fullscreen-1280");

    // Collapse & expand inspector card cleanly.
    const toggleBtn = page.locator(".map-fs-inspector-toggle");
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".map-fs-inspector-body")).toBeHidden();
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    // 7. Escape closes fullscreen map FIRST while keeping Journal open on MAP tab.
    await page.keyboard.press("Escape");
    await step(page, 2);
    await expect(overlay).toBeHidden();
    await expect(page.locator("html")).not.toHaveAttribute("data-map-fullscreen", "open");
    await expect(journal).toBeVisible();
    await expect(journal).toHaveAttribute("data-journal-page", "map");

    // 8. KeyF reopens fullscreen map from MAP tab and closes it again.
    await page.keyboard.press("KeyF");
    await expect(overlay).toBeVisible();
    await page.keyboard.press("KeyF");
    await expect(overlay).toBeHidden();
    await expect(journal).toBeVisible();
  },
);

test(
  "phone 874x402 touch layout opens fullscreen map with 44px controls and clean inspector",
  async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza");
    await openMap(page);

    const expandBtn = page.locator(".journal-map-expand-btn");
    const overlay = page.locator(".map-fs-overlay");
    await expect(expandBtn).toBeVisible();
    await expandBtn.click();
    await expect(overlay).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");

    for (const selector of [
      ".map-fs-close-btn",
      ".map-fs-landmarks-btn",
      ".map-fs-zoom-in",
      ".map-fs-zoom-out",
      ".map-fs-center-me",
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box, `${selector} should have bounds`).not.toBeNull();
      expect(box?.height ?? 0, `${selector} touch height >= 44px`).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0, `${selector} touch width >= 44px`).toBeGreaterThanOrEqual(44);
    }

    await expect(overlay).toHaveAttribute("data-landmarks", "off");
    await page.locator(".map-fs-landmarks-btn").click();
    await expect(overlay).toHaveAttribute("data-landmarks", "on");

    await page.locator(".map-fs-center-me").click();
    await expect(overlay).toHaveAttribute("data-landmarks", "on");
    await expect(page.locator(".map-fs-inspector-title")).toContainText("Cloverhollow Plaza");

    await page.waitForTimeout(220);
    await captureReview(page, testInfo, "map-fullscreen-874");

    await page.locator(".map-fs-close-btn").click();
    await expect(overlay).toBeHidden();
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
    await context.close();
  },
);
