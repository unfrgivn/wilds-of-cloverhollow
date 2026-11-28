import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  renderInfo,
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

test.describe("Track E28: Ask Maddie & Guiding Golden Butterfly Gentle Wayfinder", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "desktop H trigger, clickable paw-compass pill, Journal OPTIONS toggle, Reduced Motion & pet",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeHidden();
      expect((await renderInfo(page)).wayfinder).toBeNull();

      // 1. Real KeyH press in bedroom releases Golden Butterfly toward kitchen + Maddie bubble.
      // Warm audio gesture and compare against a 1-tick idle baseline for zero hash drift.
      await page.keyboard.press("Shift");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");
      await resetPaused(page, "new-game");
      await step(page, 1);
      const idleAfterOneTick = await readHash(page);
      await resetPaused(page, "new-game");
      await page.keyboard.press("KeyH");
      await step(page, 1);

      await expect(hint).toBeVisible();
      await expect(hint).toHaveAttribute("role", "status");
      await expect(hint).toHaveAttribute("aria-live", "polite");
      await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
      await expect(hint.locator(".maddie-hint-text")).toContainText("kitchen");
      await expect(hint.locator("svg text")).toHaveCount(0);

      const bedroomInfo = await renderInfo(page);
      expect(bedroomInfo.wayfinder?.active).toBe(true);
      expect(bedroomInfo.wayfinder?.area).toBe("bedroom");
      expect(bedroomInfo.wayfinder?.targetArea).toBe("kitchen");
      expect(bedroomInfo.wayfinder?.reducedMotion).toBe(false);

      // Zero simulation hash drift from summoning wayfinder.
      expect(await readHash(page)).toBe(idleAfterOneTick);

      const effects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
      expect(effects).toContain("pet-cat");
      expect(effects).toContain("tool-sparkle");

      // Advance briefly so butterfly is mid-flight along its curved arc, then capture desktop shot.
      await page.waitForTimeout(1150);
      await step(page, 1);
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop hint/vitals");
      await captureReview(page, testInfo, "e28-wayfinder-desktop-1280");

      // 2. Plaza objective + clickable [H] Ask Maddie paw-compass pill when Key Hints is ON.
      await resetPaused(page, "plaza");
      await expect(hint).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
      await step(page, 1);

      const ribbon = page.locator(".hud-hints");
      const askPill = ribbon.locator('[data-hint="ask-maddie"]');
      await expect(ribbon).toBeVisible();
      await expect(askPill).toBeVisible();
      await expect(askPill.locator(".hud-hint-key")).toHaveText("H");
      await expect(askPill.locator(".hud-hint-label")).toHaveText("Ask Maddie");
      await expect(askPill.locator("svg text")).toHaveCount(0);

      await askPill.click();
      await step(page, 1);
      await expect(hint).toBeVisible();
      await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
      const plazaInfo = await renderInfo(page);
      expect(plazaInfo.wayfinder?.active).toBe(true);
      expect(plazaInfo.wayfinder?.targetArea).toBe("plaza");

      // 3. Opening Journal suppresses Maddie bubble immediately; OPTIONS toggle persists.
      await page.keyboard.press("j");
      await step(page, 2);
      await expect(page.locator(".journal-book")).toBeVisible();
      await expect(hint).toBeHidden();

      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");

      const wayfinderBtn = page.locator(".journal-option-wayfinder");
      await expect(wayfinderBtn).toBeVisible();
      await expect(wayfinderBtn).toHaveText("on");
      await expect(wayfinderBtn).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "on");
      await captureReview(page, testInfo, "e28-journal-options-1280");

      // Toggle Guiding Butterfly OFF and verify persistence across reload.
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("off");
      await expect(wayfinderBtn).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");

      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "new-game");
      await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");

      // Pressing H while OFF does not summon butterfly or bubble.
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeHidden();
      expect((await renderInfo(page)).wayfinder).toBeNull();

      // Re-enable Guiding Butterfly in Journal OPTIONS and turn on Reduced Motion.
      await page.keyboard.press("j");
      await step(page, 2);
      await page.locator(".journal-options-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
      await page.locator(".journal-option-wayfinder").click();
      await expect(page.locator(".journal-option-wayfinder")).toHaveText("on");
      await page.locator(".journal-option-reduced-motion").click();
      await expect(page.locator(".journal-option-reduced-motion")).toHaveText("on");
      await page.keyboard.press("Escape");
      await step(page, 2);

      // 4. Reduced Motion renders a calm stationary golden sparkle beacon.
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      const reducedInfo = await renderInfo(page);
      expect(reducedInfo.wayfinder?.active).toBe(true);
      expect(reducedInfo.wayfinder?.reducedMotion).toBe(true);
      const posA = { x: reducedInfo.wayfinder?.x ?? 0, y: reducedInfo.wayfinder?.y ?? 0 };
      await page.waitForTimeout(350);
      await step(page, 1);
      const reducedInfoB = await renderInfo(page);
      expect(reducedInfoB.wayfinder?.x).toBeCloseTo(posA.x, 3);
      expect(reducedInfoB.wayfinder?.y).toBeCloseTo(posA.y, 3);

      // Restore Reduced Motion and Key Hints defaults cleanly.
      await page.evaluate(() => {
        window.__cloverhollow?.settings.setReducedMotion(false);
        window.__cloverhollow?.settings.setKeyHints(false);
      });

      // 5. Petting Maddie automatically releases a gentle Guiding Golden Butterfly flutter!
      await resetPaused(page, "clubhouse");
      await page.keyboard.down("ArrowLeft");
      await step(page, 2);
      await page.keyboard.up("ArrowLeft");
      await step(page, 1);
      await page.keyboard.down("z");
      await step(page, 1);
      await page.keyboard.up("z");
      await step(page, 4);

      const petInfo = await renderInfo(page);
      expect(petInfo.petting).toBe("maddie");
      expect(petInfo.wayfinder?.active).toBe(true);
      await expect(hint).toBeVisible();

      expect(pageErrors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch paw-compass pill (>=44px), Maddie bubble clearance, and OPTIONS fit",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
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

        const touchPill = page.locator('.hud-wayfinder-touch[data-hint="ask-maddie-touch"]');
        await expect(touchPill).toBeVisible();
        await expect(touchPill.locator("svg text")).toHaveCount(0);

        const pillBox = await touchPill.boundingBox();
        if (pillBox === null) throw new Error("Expected touch paw-compass pill bounding box");
        expect(pillBox.width).toBeGreaterThanOrEqual(44);
        expect(pillBox.height).toBeGreaterThanOrEqual(44);
        await expectNoOverlap(touchPill, page.locator(".touch-menu"), "phone pill/menu");
        await expectNoOverlap(touchPill, page.locator(".overworld-vitals"), "phone pill/vitals");

        // Real touch tap on the paw-compass pill summons butterfly + Maddie hint bubble.
        await touchPill.tap();
        await step(page, 1);

        const hint = page.locator(".maddie-hint");
        await expect(hint).toBeVisible();
        await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
        await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
        await expectNoOverlap(hint, page.locator(".touch-menu"), "phone hint/menu");
        await expectNoOverlap(hint, touchPill, "phone hint/paw-compass");

        await page.waitForTimeout(1150);
        await step(page, 1);
        expect((await renderInfo(page)).wayfinder?.active).toBe(true);
        await captureReview(page, testInfo, "e28-wayfinder-phone-874");

        // Open Journal -> OPTIONS on phone to capture review screenshot of 5-option layout.
        await page.locator(".touch-menu").tap();
        await step(page, 2);
        await expect(hint).toBeHidden();
        await page.locator(".journal-options-tab").tap();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
        await expect(page.locator(".journal-option-wayfinder")).toBeVisible();
        await captureReview(page, testInfo, "e28-journal-options-874");

        await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
        expect(pageErrors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
});
