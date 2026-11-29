import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, renderInfo, resetPaused, step } from "./helpers";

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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

test.describe("Milestone 352: Room Decor Picker Keepsakes & Ambiance Studio", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "pins wall postcards & spins Favorites records live in Decor Picker on desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcards");
        localStorage.removeItem("cloverhollow-pinned-postcard");
        localStorage.removeItem("cloverhollow-favorite-tracks");
        localStorage.removeItem("cloverhollow-home-record");
        localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
      });

      // 1. Snap a real Photo Mode postcard in Bubblegum Bay so the album has 1+ saved photo.
      await resetPaused(page, "bay");
      await step(page, 2);
      await page.keyboard.press("p");
      await step(page, 1);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

      await page.keyboard.press("Space");
      await expect(page.locator(".photo-shutter-flash")).toHaveAttribute("data-shutter-count", "1");
      await expect(page.locator(".photo-toast")).toContainText("Postcard saved · Bubblegum Bay");
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "off");

      // 2. Star 2 favorite tracks in Soundtrack Album favorites, then travel to Fae's Clubhouse.
      await page.evaluate(() => {
        localStorage.setItem(
          "cloverhollow-favorite-tracks",
          JSON.stringify(["clubhouse", "festival"]),
        );
      });
      await resetPaused(page, "clubhouse");
      await step(page, 2);

      // 3. Open Room Decor Picker with real KeyB and verify Room Keepsakes & Music studio renders.
      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();
      await settleAnimations(page, ".decor-picker-backdrop");

      const ambiance = picker.locator(".decor-ambiance-section");
      await ambiance.scrollIntoViewIfNeeded();
      await expect(ambiance).toBeVisible();
      await expect(ambiance.locator(".decor-section-title")).toHaveText("Room Keepsakes & Music");

      const photoCard = ambiance.locator(".decor-ambiance-card.is-photo");
      const recordCard = ambiance.locator(".decor-ambiance-card.is-record");
      await expect(photoCard.locator(".decor-ambiance-pill")).toHaveText("Unpinned");
      await expect(photoCard.locator('[data-decor-ambiance="photo-clear"]')).toBeDisabled();
      await expect(recordCard.locator(".decor-ambiance-pill")).toHaveText("♥ Favorites");
      await expect(recordCard.locator(".decor-ambiance-name")).toHaveText("Default Room Theme");
      await expect(recordCard.locator('[data-decor-ambiance="record-clear"]')).toBeDisabled();

      // 4. Pin saved Bay postcard via › -> verify thumbnail, golden badge, localStorage & wall!
      await photoCard.locator('[data-decor-ambiance="photo-next"]').click();
      await expect(photoCard.locator(".decor-ambiance-pill")).toHaveText("Pinned ★");
      await expect(photoCard.locator(".decor-wall-thumb")).toBeVisible();
      await expect(photoCard.locator(".decor-ambiance-name")).toHaveText("Bubblegum Bay");
      await expect(photoCard.locator('[data-decor-ambiance="photo-clear"]')).toBeEnabled();

      const pinnedId = await page.evaluate(() =>
        localStorage.getItem("cloverhollow-pinned-postcard"),
      );
      expect(pinnedId).not.toBeNull();
      expect((pinnedId ?? "").length).toBeGreaterThan(0);

      await expect
        .poll(async () => (await renderInfo(page)).pinnedPostcard, { timeout: 5000 })
        .toMatchObject({
          area: "clubhouse",
          ready: true,
          caption: "Bubblegum Bay · Wilds of Cloverhollow",
        });

      // 5. Spin through ♥ Favorites records via › -> verify live BPM liner notes, EQ & live OST!
      await recordCard.locator('[data-decor-ambiance="record-next"]').click();
      await expect(recordCard.locator(".decor-ambiance-name")).toHaveText("Our Secret Treehouse");
      await expect(recordCard.locator(".decor-record-eq")).toBeVisible();
      await expect(recordCard.locator(".decor-ambiance-meta.is-liner")).toContainText("BPM ·");
      await expect(recordCard.locator('[data-decor-ambiance="record-clear"]')).toBeEnabled();

      await recordCard.locator('[data-decor-ambiance="record-next"]').click();
      await expect(recordCard.locator(".decor-ambiance-name")).toHaveText("Cloverhollow Jubilee");
      await expect(recordCard.locator(".decor-ambiance-meta.is-liner")).toContainText("BPM ·");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
        .toBe("festival");

      // Capture 1280x720 desktop review screenshot with ambiance section scrolled cleanly in view.
      await ambiance.scrollIntoViewIfNeeded();
      await captureReview(page, testInfo, "m352-decor-ambiance-1280");

      // 6. Verify 874x402 phone touch layout: >= 44px touch buttons & zero horizontal overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      const prevTouch = await page.evaluate(() => {
        const before = document.documentElement.dataset.touch ?? "";
        document.documentElement.dataset.touch = "on";
        return before;
      });
      await ambiance.scrollIntoViewIfNeeded();
      await step(page, 1);

      const phoneGeom = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".decor-picker-modal");
        const body = document.querySelector<HTMLElement>(".decor-picker-body");
        const sec = document.querySelector<HTMLElement>(".decor-ambiance-section");
        const btns = [...document.querySelectorAll<HTMLElement>(".decor-ambiance-btn")];
        const minBtnW = Math.min(...btns.map((b) => b.getBoundingClientRect().width));
        const minBtnH = Math.min(...btns.map((b) => b.getBoundingClientRect().height));
        const modalRect = modal?.getBoundingClientRect();
        return {
          btnCount: btns.length,
          minBtnW: Math.round(minBtnW),
          minBtnH: Math.round(minBtnH),
          modalOverflowX: (modal?.scrollWidth ?? 0) > (modal?.clientWidth ?? 0) + 1,
          bodyOverflowX: (body?.scrollWidth ?? 0) > (body?.clientWidth ?? 0) + 1,
          secOverflowX: (sec?.scrollWidth ?? 0) > (sec?.clientWidth ?? 0) + 1,
          withinViewport:
            modalRect !== undefined &&
            modalRect.left >= 0 &&
            modalRect.right <= window.innerWidth + 1,
        };
      });
      expect(phoneGeom.btnCount).toBe(6);
      expect(phoneGeom.minBtnW).toBeGreaterThanOrEqual(44);
      expect(phoneGeom.minBtnH).toBeGreaterThanOrEqual(44);
      expect(phoneGeom.modalOverflowX).toBe(false);
      expect(phoneGeom.bodyOverflowX).toBe(false);
      expect(phoneGeom.secOverflowX).toBe(false);
      expect(phoneGeom.withinViewport).toBe(true);

      await captureReview(page, testInfo, "m352-decor-ambiance-874");

      await page.evaluate((before) => {
        if (before === "") delete document.documentElement.dataset.touch;
        else document.documentElement.dataset.touch = before;
      }, prevTouch);
      await page.setViewportSize({ width: 1280, height: 720 });

      // 7. Click Unpin & Default -> verify both reset cleanly back to default!
      await photoCard.locator('[data-decor-ambiance="photo-clear"]').click();
      await expect(photoCard.locator(".decor-ambiance-pill")).toHaveText("Unpinned");
      await expect(photoCard.locator(".decor-wall-thumb")).toHaveCount(0);
      await expect(photoCard.locator('[data-decor-ambiance="photo-clear"]')).toBeDisabled();
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-pinned-postcard")),
      ).toBeNull();

      await recordCard.locator('[data-decor-ambiance="record-clear"]').click();
      await expect(recordCard.locator(".decor-ambiance-name")).toHaveText("Default Room Theme");
      await expect(recordCard.locator(".decor-record-eq")).toHaveCount(0);
      await expect(recordCard.locator('[data-decor-ambiance="record-clear"]')).toBeDisabled();
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
        .toBe("clubhouse");

      // Close Decor Picker via Escape and clean up localStorage cleanly.
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcards");
        localStorage.removeItem("cloverhollow-pinned-postcard");
        localStorage.removeItem("cloverhollow-favorite-tracks");
        localStorage.removeItem("cloverhollow-home-record");
        localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
        return window.__cloverhollow?.save.clear();
      });
      expect(errors).toEqual([]);
    },
  );
});
