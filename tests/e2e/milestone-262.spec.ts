import { expect, test, type Page } from "@playwright/test";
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

test.describe(
  "Milestone 262: Journal KeyB Overlay Precedence & NOTES Arrow Parity (E19AG)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "KeyB closes active Sky Almanac instead of opening Pins, and toggles Pins from base Journal",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["gems all", "keepsakes on", "stickers all"]);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();

        // Open Field Treasures -> Valley Sky Almanac from MAP tab.
        await page.locator(".journal-map-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-weather-btn").click();

        const weatherCard = page.locator(".journal-weather-card");
        const pinsCard = page.locator(".journal-pins-card");
        await expect(weatherCard).toBeVisible();
        await expect(pinsCard).toBeHidden();

        // Press real B while Valley Sky Almanac is open: closes Almanac without opening Pins.
        await page.keyboard.press("b");
        await step(page, 1);
        await expect(weatherCard).toBeHidden();
        await expect(pinsCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // Dismiss Field Treasures back to base Journal book.
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(page.locator(".journal-treasures-card")).toBeHidden();
        await expect(book).toBeVisible();

        // Press real B from base Journal book: opens Backpack Charm Pins cleanly.
        await page.keyboard.press("b");
        await step(page, 1);
        await expect(pinsCard).toBeVisible();

        // Press real B again while Charm Pins is open: closes Pins cleanly back to Journal.
        await page.keyboard.press("b");
        await step(page, 1);
        await expect(pinsCard).toBeHidden();
        await expect(book).toBeVisible();

        expect(errors).toEqual([]);
      },
    );

    test(
      "ArrowRight from journal-gems and journal-pins-banner steps NOTES focus without flipping MAP",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["gems all", "keepsakes on", "stickers all"]);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        // Focus button.journal-gems and press real ArrowRight -> stays on NOTES and advances focus.
        const gemsBtn = page.locator("button.journal-gems");
        await expect(gemsBtn).toBeVisible();
        await gemsBtn.focus();
        await expect(gemsBtn).toBeFocused();

        await page.keyboard.press("ArrowRight");
        await step(page, 1);
        await expect(book).toHaveAttribute("data-journal-page", "notes");
        await expect(gemsBtn).not.toBeFocused();

        const focusedAfterGems = await page.evaluate(() => {
          const el = document.activeElement;
          return el instanceof HTMLElement ? el.className : "";
        });
        expect(focusedAfterGems.length).toBeGreaterThan(0);

        // Focus button.journal-pins-banner and press ArrowRight -> stays on NOTES and wraps focus.
        const pinsBanner = page.locator("button.journal-pins-banner");
        await expect(pinsBanner).toBeVisible();
        await pinsBanner.scrollIntoViewIfNeeded();
        await pinsBanner.focus();
        await expect(pinsBanner).toBeFocused();

        await page.keyboard.press("ArrowRight");
        await step(page, 1);
        await expect(book).toHaveAttribute("data-journal-page", "notes");
        await expect(pinsBanner).not.toBeFocused();
        await expect(gemsBtn).toBeFocused();

        expect(errors).toEqual([]);
      },
    );
  },
);
