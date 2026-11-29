import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function openFieldTreasures(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
}

test.describe(
  "Milestone 379: Universal Journal Modal Backspace Back-Nav & OS-Modifier Safety (E19CU)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Valley Chronicle ignores Control+KeyB and closes cleanly back to Treasures on Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await openFieldTreasures(page);
        await page.locator(".journal-chronicle-btn").click();

        const chronicleCard = page.locator(".journal-chronicle-card");
        await expect(chronicleCard).toBeVisible();

        // Control+KeyB must not dismiss Valley Chronicle.
        await page.keyboard.press("Control+KeyB");
        await step(page, 1);
        await expect(chronicleCard).toBeVisible();

        // Unmodified Backspace closes Valley Chronicle cleanly back to Field Treasures.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(chronicleCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        expect(errors).toEqual([]);
      },
    );

    test(
      "Soundtrack Album ignores Control+KeyX and closes cleanly back to Treasures on Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await openFieldTreasures(page);
        await page.locator(".journal-album-btn").click();

        const albumCard = page.locator(".journal-jukebox-card");
        await expect(albumCard).toBeVisible();

        // Control+KeyX must not dismiss Soundtrack Album.
        await page.keyboard.press("Control+KeyX");
        await step(page, 1);
        await expect(albumCard).toBeVisible();

        // Unmodified Backspace closes Soundtrack Album cleanly back to Field Treasures.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(albumCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        expect(errors).toEqual([]);
      },
    );

    test(
      "Strategy Bestiary closes cleanly back to Journal on unmodified Backspace",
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
        await page.locator(".journal-bestiary-banner").click();

        const bestiaryOverlay = page.locator(".journal-bestiary-overlay");
        await expect(bestiaryOverlay).toBeVisible();

        // Unmodified Backspace closes Strategy Bestiary cleanly while keeping Journal open.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(bestiaryOverlay).toBeHidden();
        await expect(book).toBeVisible();

        expect(errors).toEqual([]);
      },
    );
  },
);
