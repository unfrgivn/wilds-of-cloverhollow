import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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
  mkdirSync("captures/e2e-review", { recursive: true });
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function sampleDataUrlCornerRgb(
  page: Page,
  dataUrl: string,
): Promise<{ r: number; g: number; b: number } | null> {
  return page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return null;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(2, 2, 1, 1).data;
    return { r: data[0] ?? 0, g: data[1] ?? 0, b: data[2] ?? 0 };
  }, dataUrl);
}

test.describe("Milestone 258: 4 Hand-Inked Storybook Postcard Stationery Frames", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles frames via F/Shift+F in Photo Mode, renders custom stationery, and picks in Album",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcards");
      });

      // 1. Enter Photo Mode in Bubblegum Bay and cycle F twice: classic -> meadow -> starlight.
      await resetPaused(page, "bay");
      await step(page, 2);
      await page.keyboard.press("p");
      await step(page, 1);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

      await page.keyboard.press("f");
      await expect(page.locator(".photo-toast")).toHaveText("Frame · Clover Meadow");
      await page.keyboard.press("f");
      await expect(page.locator(".photo-toast")).toHaveText("Frame · Starlight Night");
      expect(await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame"))).toBe(
        "starlight",
      );

      // Snap Starlight Night postcard.
      await page.keyboard.press("Space");
      await expect(page.locator(".photo-shutter-flash")).toHaveAttribute("data-shutter-count", "1");
      await expect(page.locator(".photo-toast")).toContainText("Postcard saved · Bubblegum Bay");

      // 2. Step F once more to Seaside Shell and snap a second postcard.
      await page.keyboard.press("f");
      await expect(page.locator(".photo-toast")).toHaveText("Frame · Seaside Shell");
      expect(await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame"))).toBe(
        "seaside",
      );

      await page.keyboard.press("Space");
      await expect(page.locator(".photo-shutter-flash")).toHaveAttribute("data-shutter-count", "2");
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "off");

      // Verify composed album postcards actually painted Seaside aqua & Starlight indigo paper!
      const storedUrls = await page.evaluate(() => {
        const raw = localStorage.getItem("cloverhollow-postcards");
        if (raw === null) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .map((item) =>
            typeof item === "object" && item !== null && "dataUrl" in item
              ? String(item.dataUrl)
              : "",
          )
          .filter((url) => url.length > 0);
      });
      expect(storedUrls).toHaveLength(2);
      const seasideRgb = await sampleDataUrlCornerRgb(page, storedUrls[0] ?? "");
      const starlightRgb = await sampleDataUrlCornerRgb(page, storedUrls[1] ?? "");
      expect(seasideRgb).not.toBeNull();
      expect(starlightRgb).not.toBeNull();
      // Seaside Shell paper is #e6f5fa (R~230, G~245, B~250).
      expect(seasideRgb?.b ?? 0).toBeGreaterThan(235);
      expect(seasideRgb?.r ?? 0).toBeGreaterThan(215);
      // Starlight Night paper is #2c2e54 (R~44, G~46, B~84).
      expect(starlightRgb?.r ?? 255).toBeLessThan(70);
      expect(starlightRgb?.b ?? 0).toBeGreaterThan(60);
      expect(starlightRgb?.b ?? 0).toBeLessThan(110);

      // 3. Open Journal -> MAP -> Treasures -> Photos · 2 and inspect Stationery Swatch Picker.
      await runQaCommands(page, ["keepsakes on"]);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const photosBtn = page.locator(".journal-postcards-btn");
      await expect(photosBtn).toHaveText("📷 Photos · 2");
      await photosBtn.click();

      const albumCard = page.locator(".journal-postcards-card");
      await expect(albumCard).toBeVisible();
      const frameBar = albumCard.locator(".journal-frame-bar");
      await expect(frameBar).toBeVisible();
      const frameBtns = frameBar.locator(".journal-frame-btn");
      await expect(frameBtns).toHaveCount(4);
      await expect(frameBar.locator('[data-frame-id="seaside"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // Click Clover Meadow swatch -> updates active state & persists without firing Photo toast.
      await frameBar.locator('[data-frame-id="meadow"]').click();
      await expect(frameBar.locator('[data-frame-id="meadow"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(frameBar.locator('[data-frame-id="seaside"]')).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame"))).toBe(
        "meadow",
      );
      await expect(page.locator(".photo-toast")).toBeHidden();

      const noOverflow = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-postcards-card");
        const bar = document.querySelector<HTMLElement>(".journal-frame-bar");
        if (card === null || bar === null) return false;
        return card.scrollWidth <= card.clientWidth + 1 && bar.scrollWidth <= bar.clientWidth + 1;
      });
      expect(noOverflow).toBe(true);
      await captureReview(page, testInfo, "m258-stationery-album-1280");

      // 4. Open Starlight Night postcard (2nd tile, index 1) in Lightbox -> frame bar hides.
      await albumCard.locator(".journal-postcard-tile").nth(1).click();
      await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");
      await expect(frameBar).toBeHidden();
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
      const lightboxBounds = await page.evaluate(() => {
        const frame = document.querySelector<HTMLElement>(".journal-lightbox-frame");
        const img = document.querySelector<HTMLImageElement>(".journal-lightbox-img");
        const bar = document.querySelector<HTMLElement>(".journal-lightbox-bar");
        const meta = document.querySelector<HTMLElement>(".journal-lightbox-meta");
        if (frame === null || img === null || bar === null || meta === null) return null;
        const fr = frame.getBoundingClientRect();
        const ir = img.getBoundingClientRect();
        const br = bar.getBoundingClientRect();
        const mr = meta.getBoundingClientRect();
        return {
          insideFrame:
            ir.top >= fr.top - 1 &&
            ir.bottom <= fr.bottom + 1 &&
            ir.left >= fr.left - 1 &&
            ir.right <= fr.right + 1,
          clearOfBar: ir.top >= br.bottom - 1,
          clearOfMeta: ir.bottom <= mr.top + 1,
        };
      });
      expect(lightboxBounds).toEqual({
        insideFrame: true,
        clearOfBar: true,
        clearOfMeta: true,
      });
      await captureReview(page, testInfo, "m258-starlight-postcard-1280");

      // 5. Close modals, test Shift+F reverse step in Photo Mode (meadow -> classic).
      await page.keyboard.press("Escape");
      await expect(albumCard).toHaveAttribute("data-album-mode", "grid");
      await expect(frameBar).toBeVisible();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();

      await page.keyboard.press("p");
      await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
      await page.keyboard.press("Shift+F");
      await expect(page.locator(".photo-toast")).toHaveText("Frame · Classic Cream");
      expect(await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame"))).toBe(
        "classic",
      );
      await page.keyboard.press("Escape");

      // Clean up localStorage cleanly.
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
        localStorage.removeItem("cloverhollow-postcards");
      });
      expect(errors).toEqual([]);
    },
  );
});
