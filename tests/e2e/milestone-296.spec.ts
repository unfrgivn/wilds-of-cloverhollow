import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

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

async function openTreasuresFromJournal(page: Page): Promise<void> {
  await tapKey(page, "j");
  const book = page.locator(".journal-book");
  await expect(book).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(book).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
}

test.describe("Milestone 296: Universal [/] Cycling & ARIA Parity (Soundtrack & Postcards)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles Soundtrack Album filters and Postcard stationery frames with real [/] keys",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-postcards");
          window.__cloverhollow?.pause();
        });
        await step(page, 1);

        // Snap one quick postcard so the Postcard Album grid renders a real listitem tile.
        await page.keyboard.press("p");
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
        await page.keyboard.press("Space");
        await expect(page.locator(".photo-shutter-flash")).toHaveAttribute(
          "data-shutter-count",
          "1",
        );
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "off");

        await runQaCommands(page, ["keepsakes on"]);
        await openTreasuresFromJournal(page);

        // 1. Soundtrack Album: verify live/list ARIA and real [/] category filter cycling.
        await page.locator(".journal-album-btn").click();
        const albumCard = page.locator(".journal-jukebox-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard.locator(".journal-jukebox-count")).toHaveAttribute(
          "aria-atomic",
          "true",
        );
        await expect(albumCard.locator(".journal-album-grid")).toHaveAttribute("role", "list");
        await expect(albumCard.locator(".journal-album-track").first()).toHaveAttribute(
          "role",
          "listitem",
        );

        const allFilter = albumCard.locator('.journal-album-filter[data-album-category="all"]');
        const favFilter = albumCard.locator(
          '.journal-album-filter[data-album-category="favorites"]',
        );
        const townFilter = albumCard.locator('.journal-album-filter[data-album-category="town"]');

        await expect(allFilter).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("]");
        await expect(favFilter).toHaveAttribute("aria-pressed", "true");
        await expect(favFilter).toBeFocused();

        await page.keyboard.press("]");
        await expect(townFilter).toHaveAttribute("aria-pressed", "true");
        await expect(townFilter).toBeFocused();

        await page.keyboard.press("[");
        await expect(favFilter).toHaveAttribute("aria-pressed", "true");
        await expect(favFilter).toBeFocused();

        await page.keyboard.press("[");
        await expect(allFilter).toHaveAttribute("aria-pressed", "true");
        await expect(allFilter).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(albumCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 2. Postcard Scrapbook: verify live/list ARIA and real [/] stationery frame cycling.
        await page.locator(".journal-postcards-btn").click();
        const postCard = page.locator(".journal-postcards-card");
        await expect(postCard).toBeVisible();
        await expect(postCard.locator(".journal-postcards-count")).toHaveAttribute(
          "aria-atomic",
          "true",
        );
        await expect(postCard.locator(".journal-lightbox-pos")).toHaveAttribute(
          "aria-atomic",
          "true",
        );
        await expect(postCard.locator(".journal-lightbox-status")).toHaveAttribute(
          "aria-atomic",
          "true",
        );
        await expect(postCard.locator(".journal-postcards-grid")).toHaveAttribute("role", "list");
        await expect(postCard.locator(".journal-postcard-tile").first()).toHaveAttribute(
          "role",
          "listitem",
        );

        const classicPill = postCard.locator('.journal-frame-btn[data-frame-id="classic"]');
        const meadowPill = postCard.locator('.journal-frame-btn[data-frame-id="meadow"]');
        const starlightPill = postCard.locator('.journal-frame-btn[data-frame-id="starlight"]');

        await expect(classicPill).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("]");
        await expect(meadowPill).toHaveAttribute("aria-pressed", "true");
        await expect(meadowPill).toBeFocused();
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("meadow");

        await page.keyboard.press("]");
        await expect(starlightPill).toHaveAttribute("aria-pressed", "true");
        await expect(starlightPill).toBeFocused();
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("starlight");

        await page.keyboard.press("[");
        await expect(meadowPill).toHaveAttribute("aria-pressed", "true");
        await expect(meadowPill).toBeFocused();
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("meadow");

        await page.keyboard.press("[");
        await expect(classicPill).toHaveAttribute("aria-pressed", "true");
        await expect(classicPill).toBeFocused();
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("classic");

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-postcards");
          return window.__cloverhollow?.save.clear();
        });
      }
    },
  );
});
