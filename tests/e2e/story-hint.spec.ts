import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  resetPaused,
  step,
} from "./helpers";

const SCREENSHOT_DIR = "/private/var/folders/vh/53q4qxpx6jd37xysdw6ngzg40000gn/T/opencode";

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) {
    throw new Error(`Expected bounding boxes for ${label}`);
  }
  const overlaps =
    boxA.x < boxB.x + boxB.width - 0.5 &&
    boxA.x + boxA.width > boxB.x + 0.5 &&
    boxA.y < boxB.y + boxB.height - 0.5 &&
    boxA.y + boxA.height > boxB.y + 0.5;
  expect(overlaps, `${label} must not overlap`).toBe(false);
}

async function expectInsideViewport(
  page: Page,
  locator: Locator,
  label: string,
): Promise<void> {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) {
    throw new Error(`Expected bounding box and viewport for ${label}`);
  }
  expect(box.x, `${label} left inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label} top inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} right inside viewport`).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height, `${label} bottom inside viewport`).toBeLessThanOrEqual(
    viewport.height,
  );
}

async function settleBubbleAndCapture(page: Page, filename: string): Promise<void> {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const bubble = document.querySelector(".maddie-hint");
    if (bubble !== null) {
      await Promise.all(
        bubble
          .getAnimations({ subtree: true })
          .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
          .map((anim) => anim.finished.catch(() => undefined)),
      );
    }
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Structured Main Story Hint in Ask Maddie Bubble", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "desktop 1280x720 KeyH shows chapter, WHERE, and TRY in bedroom and plaza with zero hash drift",
    async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "new-game");
    await step(page, 1);
    const idleHash = await readHash(page);

    await resetPaused(page, "new-game");
    await page.keyboard.press("KeyH");
    await step(page, 1);

    const hint = page.locator(".maddie-hint");
    await expect(hint).toBeVisible();
    await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
    await expect(hint.locator(".maddie-hint-chapter")).toBeVisible();
    await expect(hint.locator(".maddie-hint-chapter")).toHaveText("Act 1");
    await expect(hint.locator(".maddie-hint-text")).toContainText("kitchen");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-tag")).toHaveText("WHERE");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
      "Head to Kitchen",
    );
    await expect(hint.locator(".maddie-hint-try .maddie-hint-tag")).toHaveText("TRY");
    await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
      /Mom|breakfast/i,
    );

    expect(await readHash(page)).toBe(idleHash);
    await expectInsideViewport(page, hint, "desktop bedroom hint");
    await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop bedroom hint/vitals");
    await settleBubbleAndCapture(page, "story-hint-desktop-bedroom.jpg");

    // Plaza: objective is right here in Town plaza (Chaos Frog at the fountain)
    await resetPaused(page, "plaza");
    await page.keyboard.press("KeyH");
    await step(page, 1);

    await expect(hint).toBeVisible();
    await expect(hint.locator(".maddie-hint-chapter")).toHaveText("Act 1");
    await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
      "Right here in",
    );
    await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
      /Chaos Frog|fountain/i,
    );
    await expectInsideViewport(page, hint, "desktop plaza hint");
    await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop plaza hint/vitals");
    await settleBubbleAndCapture(page, "story-hint-desktop-plaza.jpg");

    expect(pageErrors).toEqual([]);
  });

  test(
    "phone landscape 874x402 touch tap shows WHERE & TRY inside viewport with no vitals overlap",
    async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--safe-right", "62px");
        document.documentElement.style.setProperty("--safe-bottom", "21px");
        document.documentElement.style.setProperty("--safe-left", "62px");
        window.__cloverhollow?.settings.setKeyHints(true);
      });
      await step(page, 1);

      const touchPill = page.locator('[data-hint="ask-maddie-touch"]');
      await expect(touchPill).toBeVisible();
      await touchPill.tap();
      await step(page, 1);

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeVisible();
      await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
      await expect(hint.locator(".maddie-hint-chapter")).toHaveText("Act 1");
      await expect(hint.locator(".maddie-hint-where")).toBeVisible();
      await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
        "Right here in",
      );
      await expect(hint.locator(".maddie-hint-try")).toBeVisible();
      await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
        /Chaos Frog|fountain/i,
      );

      await expectInsideViewport(page, hint, "phone plaza hint");
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
      await expectNoOverlap(hint, page.locator(".touch-menu"), "phone hint/menu");
      await expectNoOverlap(hint, touchPill, "phone hint/touch-pill");
      await settleBubbleAndCapture(page, "story-hint-phone-plaza.jpg");

      expect(pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
