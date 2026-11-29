import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 410: Cast Yearbook & Strategy Bestiary Home/End Roster Jump Parity (E19DN)",
  () => {
    test(
      "Home/End jumps directly to first & last roster entries in Cast Yearbook and Bestiary",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> Map -> Field Treasures Hub -> Cast Yearbook.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-cast-btn").click();

        // 1. Cast Yearbook: End -> 22 / 22 (last item focused & active), Home -> 1 / 22.
        const castCard = page.locator(".journal-cast-card");
        await expect(castCard).toBeVisible();
        const castItems = castCard.locator(".journal-cast-item");
        const castCounter = castCard.locator(".journal-cast-counter");
        const castCount = await castItems.count();
        expect(castCount).toBe(22);
        await expect(castCounter).toHaveText("1 / 22");

        await page.keyboard.press("End");
        await expect(castCounter).toHaveText("22 / 22");
        await expect(castItems.nth(castCount - 1)).toHaveAttribute("aria-current", "true");
        await expect(castItems.nth(castCount - 1)).toBeFocused();

        await page.keyboard.press("Home");
        await expect(castCounter).toHaveText("1 / 22");
        await expect(castItems.nth(0)).toHaveAttribute("aria-current", "true");
        await expect(castItems.nth(0)).toBeFocused();

        // Close Cast Yearbook & Treasures Hub -> Notes & Stickers spread -> Strategy Bestiary.
        await page.keyboard.press("Escape");
        await expect(castCard).toBeHidden();
        await page.keyboard.press("Escape");
        await expect(page.locator(".journal-treasures-card")).toBeHidden();
        await page.locator(".journal-notes-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "notes");
        await page.locator(".journal-bestiary-banner").click();

        // 2. Strategy Bestiary: End -> last critter focused & active, Home -> 1st critter.
        const bestiaryCard = page.locator(".journal-bestiary-card");
        await expect(bestiaryCard).toBeVisible();
        const bestiaryItems = bestiaryCard.locator(".journal-bestiary-item");
        const bestiaryCounter = bestiaryCard.locator(".journal-bestiary-counter");
        const bestiaryCount = await bestiaryItems.count();
        expect(bestiaryCount).toBeGreaterThanOrEqual(36);

        await page.keyboard.press("End");
        await expect(bestiaryCounter).toHaveText(`${bestiaryCount} / ${bestiaryCount}`);
        await expect(bestiaryItems.nth(bestiaryCount - 1)).toHaveAttribute("aria-current", "true");
        await expect(bestiaryItems.nth(bestiaryCount - 1)).toBeFocused();

        await page.keyboard.press("Home");
        await expect(bestiaryCounter).toHaveText(`1 / ${bestiaryCount}`);
        await expect(bestiaryItems.nth(0)).toHaveAttribute("aria-current", "true");
        await expect(bestiaryItems.nth(0)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(bestiaryCard).toBeHidden();
        expect(errors).toEqual([]);
      },
    );
  },
);
