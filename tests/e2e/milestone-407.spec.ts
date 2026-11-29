import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

const TINY_PNG =
  "data:image/png;base64," +
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1cAAAAASUVORK5CYII=";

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

test.describe(
  "Milestone 407: 100% 10-of-10 Journal 2D Grid Euclidean-Modulo ArrowUp (Postcards & OST)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ArrowUp from card 0 wraps cleanly on 2-postcard 3-col Album & 1-favorite 2-col OST",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.addInitScript((png: string) => {
          const seededPostcards = [
            {
              id: "m406-pc-1",
              filename: "cloverhollow-plaza.png",
              caption: "Cloverhollow Plaza · Wilds of Cloverhollow",
              subcaption: "Golden Afternoon",
              dataUrl: png,
            },
            {
              id: "m406-pc-2",
              filename: "cloverhollow-bay.png",
              caption: "Bubblegum Bay · Wilds of Cloverhollow",
              subcaption: "Coastal Breeze",
              dataUrl: png,
            },
          ];
          localStorage.setItem("cloverhollow-postcards", JSON.stringify(seededPostcards));
          localStorage.setItem("cloverhollow-favorite-tracks", JSON.stringify(["home"]));
        }, TINY_PNG);

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await step(page, 2);

        await runQaCommands(page, ["keepsakes on"]);

        // Open Journal -> Map -> Field Treasures Hub.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 1. Postcard Scrapbook Album (3-col desktop grid) with 2 postcards (len < cols).
        await page.locator(".journal-postcards-btn").click();
        const albumCard = page.locator(".journal-postcards-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard).toHaveAttribute("data-album-mode", "grid");

        const postcardTiles = albumCard.locator(".journal-postcard-tile");
        await expect(postcardTiles).toHaveCount(2);

        await postcardTiles.nth(0).focus();
        await expect(postcardTiles.nth(0)).toBeFocused();
        // Real ArrowUp on 2 postcards in a 3-col grid: previously (0 - 3 + 2) % 2 === -1 -> lost!
        await page.keyboard.press("ArrowUp");
        await expect(postcardTiles.nth(1)).toBeFocused();
        // Real ArrowDown wraps cleanly back to postcard #1.
        await page.keyboard.press("ArrowDown");
        await expect(postcardTiles.nth(0)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(albumCard).toBeHidden();

        // 2. Soundtrack Album (2-col grid) filtered to ♥ Favorites with 1 favorited track.
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-album-btn").click();

        const jukeboxCard = page.locator(".journal-jukebox-card");
        await expect(jukeboxCard).toBeVisible();
        const favFilter = jukeboxCard.locator('[data-album-category="favorites"]');
        await expect(favFilter).toContainText("♥ Favorites · 1");

        await page.keyboard.press("Digit2");
        await expect(jukeboxCard).toHaveAttribute("data-album-filter", "favorites");
        const visibleTracks = jukeboxCard.locator(".journal-album-track:not([hidden])");
        await expect(visibleTracks).toHaveCount(1);

        await visibleTracks.nth(0).focus();
        await expect(visibleTracks.nth(0)).toBeFocused();
        // Real ArrowUp on 1 favorited track in a 2-col grid stays cleanly focused on track #1.
        await page.keyboard.press("ArrowUp");
        await expect(visibleTracks.nth(0)).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(visibleTracks.nth(0)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(jukeboxCard).toBeHidden();

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
          localStorage.removeItem("cloverhollow-favorite-tracks");
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
