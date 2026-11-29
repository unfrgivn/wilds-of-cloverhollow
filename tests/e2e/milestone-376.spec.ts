import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

const SAMPLE_POSTCARD_PNG =
  "data:image/png;base64," +
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 376: System Contrast/Forced-Colors CSS & Nested Sub-View Backspace Parity",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "applies prefers-contrast: more tokens and forced-colors: active cleanly with zero errors",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        try {
          const defaultTokens = await page.evaluate(() => {
            const style = getComputedStyle(document.documentElement);
            return {
              ink: style.getPropertyValue("--sticker-ink").trim().toLowerCase(),
              taupe: style.getPropertyValue("--sticker-taupe").trim().toLowerCase(),
            };
          });
          expect(defaultTokens).toEqual({ ink: "#47321f", taupe: "#6f5947" });

          await page.emulateMedia({ contrast: "more" });
          const highContrastTokens = await page.evaluate(() => {
            const style = getComputedStyle(document.documentElement);
            return {
              ink: style.getPropertyValue("--sticker-ink").trim().toLowerCase(),
              taupe: style.getPropertyValue("--sticker-taupe").trim().toLowerCase(),
            };
          });
          expect(highContrastTokens).toEqual({ ink: "#1f140b", taupe: "#3e2b1b" });

          await page.emulateMedia({ forcedColors: "active" });
          await tapKey(page, "j");
          await expect(page.locator(".journal-book")).toBeVisible();
          const forcedMatches = await page.evaluate(
            () => window.matchMedia("(forced-colors: active)").matches,
          );
          expect(forcedMatches).toBe(true);
        } finally {
          await page.emulateMedia({ contrast: "no-preference", forcedColors: "none" });
        }

        expect(errors).toEqual([]);
      },
    );

    test(
      "pressing Backspace closes a Sticker Field Note cleanly while keeping Journal open",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();

        const firstSticker = page
          .locator('.journal-slot.is-inspectable[data-sticker][data-owned="true"]')
          .first();
        await firstSticker.scrollIntoViewIfNeeded();
        await firstSticker.focus();
        await expect(firstSticker).toBeFocused();

        await page.keyboard.press("Enter");
        await step(page, 1);

        const fieldNote = page.locator(".journal-field-note");
        await expect(fieldNote).toBeVisible();

        // Real Backspace closes the Field Note and returns cleanly to the open Journal.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(fieldNote).toBeHidden();
        await expect(book).toBeVisible();
        await expect(firstSticker).toBeFocused();

        expect(errors).toEqual([]);
      },
    );

    test(
      "pressing Backspace in Postcard Album Lightbox returns to Grid without closing Album",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        try {
          await page.evaluate((dataUrl) => {
            localStorage.setItem(
              "cloverhollow-postcards",
              JSON.stringify([
                {
                  id: "m375-bay-1",
                  filename: "cloverhollow-bay.png",
                  caption: "Bubblegum Bay · Wilds of Cloverhollow",
                  subcaption: "with Maddie",
                  dataUrl,
                },
              ]),
            );
          }, SAMPLE_POSTCARD_PNG);

          await tapKey(page, "j");
          await expect(page.locator(".journal-book")).toBeVisible();
          await page.locator(".journal-map-tab").click();
          await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
          await page.locator(".journal-treasures-btn").click();
          await expect(page.locator(".journal-treasures-card")).toBeVisible();
          await page.locator(".journal-postcards-btn").click();

          const albumCard = page.locator(".journal-postcards-card");
          await expect(albumCard).toBeVisible();
          await expect(albumCard).toHaveAttribute("data-album-mode", "grid");

          const firstTile = albumCard.locator(".journal-postcard-tile").first();
          await firstTile.click();
          await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");

          // Real Backspace exits Lightbox back to the Postcard Grid without closing the Album.
          await page.keyboard.press("Backspace");
          await step(page, 1);
          await expect(albumCard).toBeVisible();
          await expect(albumCard).toHaveAttribute("data-album-mode", "grid");
          await expect(firstTile).toBeFocused();
        } finally {
          await page.evaluate(() => {
            localStorage.removeItem("cloverhollow-postcards");
            localStorage.removeItem("cloverhollow-pinned-postcard");
          });
        }

        expect(errors).toEqual([]);
      },
    );
  },
);
