import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  openMap,
  resetPaused,
  step,
} from "./helpers";

async function captureReview(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) {
    throw new Error(`Expected bounding boxes for ${label}`);
  }
  const overlaps =
    boxA.x < boxB.x + boxB.width &&
    boxA.x + boxA.width > boxB.x &&
    boxA.y < boxB.y + boxB.height &&
    boxA.y + boxA.height > boxB.y;
  expect(overlaps, `${label} must not overlap`).toBe(false);
}

async function expectInside(inner: Locator, outer: Locator, label: string): Promise<void> {
  const boxIn = await inner.boundingBox();
  const boxOut = await outer.boundingBox();
  if (boxIn === null || boxOut === null) {
    throw new Error(`Expected bounding boxes for ${label}`);
  }
  expect(boxIn.x, `${label} left edge`).toBeGreaterThanOrEqual(boxOut.x);
  expect(boxIn.y, `${label} top edge`).toBeGreaterThanOrEqual(boxOut.y);
  expect(boxIn.x + boxIn.width, `${label} right edge`).toBeLessThanOrEqual(
    boxOut.x + boxOut.width,
  );
  expect(boxIn.y + boxIn.height, `${label} bottom edge`).toBeLessThanOrEqual(
    boxOut.y + boxOut.height,
  );
}

test.describe("Milestone 332: Interactive Valley Map Guiding Butterfly Beacon", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "shows golden butterfly beacon + Next Story callout and respects Guiding Butterfly toggle",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await openMap(page);

      const beacon = page.locator('.journal-map-story-beacon[data-story-land="cloverhollow"]');
      const star = page.locator(".journal-map-star");
      const townPill = page.locator('.journal-map-land[data-land="cloverhollow"]');
      const mapCanvas = page.locator(".journal-map");

      await expect(beacon).toBeVisible();
      await expect(beacon).toHaveAttribute("role", "img");
      await expect(beacon).toHaveAttribute("aria-label", /^Next story objective in Cloverhollow:/);
      await expect(beacon.locator("svg text")).toHaveCount(0);
      await expect(star).toBeVisible();

      await expectInside(beacon, mapCanvas, "desktop beacon inside map");
      await expectNoOverlap(beacon, star, "desktop beacon vs You-are-here star");
      await expectNoOverlap(beacon, townPill, "desktop beacon vs Cloverhollow label");

      // Click Cloverhollow land pill and verify warm-gold Next Story callout in Atlas Inspector.
      await townPill.click();
      const storyRow = page.locator(".journal-atlas-objective.is-story-objective");
      await expect(storyRow).toHaveCount(1);
      await expect(storyRow).toBeVisible();
      const storyText = await storyRow.innerText();
      expect(storyText.startsWith("★ Next Story:")).toBe(true);
      expect(storyText.toLowerCase()).not.toContain("milo");

      const inspectorOverflow = await page
        .locator(".journal-atlas-inspector")
        .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(inspectorOverflow).toBe(false);

      await captureReview(page, testInfo, "m332-map-story-beacon-1280");

      // Toggle Guiding Butterfly OFF in Journal OPTIONS -> flip back to MAP -> beacon hides.
      await page.locator(".journal-options-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
      const wayfinderBtn = page.locator(".journal-option-wayfinder");
      await expect(wayfinderBtn).toHaveText("on");
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("off");
      await step(page, 1);

      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await expect(page.locator(".journal-map-story-beacon")).toBeHidden();
      await expect(page.locator(".journal-atlas-objective.is-story-objective")).toHaveCount(0);

      // Re-enable Guiding Butterfly so persisted setting returns cleanly to ON.
      await page.locator(".journal-options-tab").click();
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("on");
      await step(page, 1);
      await page.locator(".journal-map-tab").click();
      await expect(beacon).toBeVisible();
      await expect(storyRow).toBeVisible();

      expect(pageErrors).toEqual([]);
    },
  );

  test(
    "fits 874x402 phone touch viewport cleanly with zero overlap or clipping",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await openMap(page);

      const beacon = page.locator('.journal-map-story-beacon[data-story-land="cloverhollow"]');
      const star = page.locator(".journal-map-star");
      const townPill = page.locator('.journal-map-land[data-land="cloverhollow"]');
      const mapCanvas = page.locator(".journal-map");

      await expect(beacon).toBeVisible();
      await expectInside(beacon, mapCanvas, "phone beacon inside map");
      await expectNoOverlap(beacon, star, "phone beacon vs You-are-here star");
      await expectNoOverlap(beacon, townPill, "phone beacon vs Cloverhollow label");

      const storyRow = page.locator(".journal-atlas-objective.is-story-objective");
      await expect(storyRow).toBeVisible();
      await expect(storyRow).toContainText("★ Next Story:");
      const inspectorOverflow = await page
        .locator(".journal-atlas-inspector")
        .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(inspectorOverflow).toBe(false);

      await captureReview(page, testInfo, "m332-map-story-beacon-874");
      expect(pageErrors).toEqual([]);
      await context.close();
    },
  );
});
