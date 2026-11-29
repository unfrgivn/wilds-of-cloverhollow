import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 414: Charm Pins L/S/C Preset Hotkeys & Valley Sky Almanac True 2D Grid (E19DP)",
  () => {
    test(
      "equips Luck/Sparkle/Cozy/Unpin via L/S/C/U and navigates Sky Almanac 3x2 grid vertically",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // 1. Backpack Charm Pins: open Journal (J) -> Charm Pins (B) and test L / S / C / U.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.keyboard.press("b");

        const pinsCard = page.locator(".journal-pins-card");
        await expect(pinsCard).toBeVisible();
        const equippedPp = pinsCard.locator(".journal-pins-col-count");
        const luckBtn = pinsCard.locator('[data-pins-preset="lucky"]');
        const sparkleBtn = pinsCard.locator('[data-pins-preset="sparkle"]');
        const cozyBtn = pinsCard.locator('[data-pins-preset="cozy"]');
        const clearBtn = pinsCard.locator(".journal-pins-clear-btn");

        // Real "l" -> Luck preset (7 / 9 PP).
        await page.keyboard.press("l");
        await step(page, 2);
        await expect(luckBtn).toHaveAttribute("aria-pressed", "true");
        await expect(equippedPp).toHaveText("7 / 9 PP");
        expect((await readState(page)).equippedBadges ?? []).toEqual([
          "lucky-clover",
          "steady-star",
          "feelings-glasses",
          "counter-bell",
          "sparkle-magnet",
        ]);

        // Real "s" -> Sparkle preset (8 / 9 PP).
        await page.keyboard.press("s");
        await step(page, 2);
        await expect(sparkleBtn).toHaveAttribute("aria-pressed", "true");
        await expect(luckBtn).toHaveAttribute("aria-pressed", "false");
        await expect(equippedPp).toHaveText("8 / 9 PP");
        expect((await readState(page)).equippedBadges ?? []).toEqual([
          "encore-ribbon",
          "buddy-beat",
          "lasso-loop",
          "lullaby-bell",
        ]);

        // Real "c" -> Cozy preset (3 / 9 PP).
        await page.keyboard.press("c");
        await step(page, 2);
        await expect(cozyBtn).toHaveAttribute("aria-pressed", "true");
        await expect(sparkleBtn).toHaveAttribute("aria-pressed", "false");
        await expect(equippedPp).toHaveText("3 / 9 PP");
        expect((await readState(page)).equippedBadges ?? []).toEqual([
          "bubble-charm",
          "steady-star",
        ]);

        // Real "u" -> Unpin All (0 / 9 PP).
        await page.keyboard.press("u");
        await step(page, 2);
        expect((await readState(page)).equippedBadges ?? []).toEqual([]);
        await expect(equippedPp).toHaveText("0 / 9 PP");
        await expect(clearBtn).toBeDisabled();

        // Close Backpack Charm Pins -> Map -> Field Treasures Hub -> Valley Sky Almanac.
        await page.keyboard.press("Escape");
        await expect(pinsCard).toBeHidden();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-weather-btn").click();

        // 2. Ranger Fern's Valley Sky Almanac: true 3x2 vertical ArrowDown / ArrowUp navigation.
        const almanac = page.locator(".journal-weather-card");
        await expect(almanac).toBeVisible();
        const card1 = almanac.locator('.journal-weather-option[data-weather-mode="clear"]');
        const card2 = almanac.locator('.journal-weather-option[data-weather-mode="auto"]');
        const card3 = almanac.locator('.journal-weather-option[data-weather-mode="sunshower"]');
        const card4 = almanac.locator('.journal-weather-option[data-weather-mode="breeze-petals"]');
        const card5 = almanac.locator('.journal-weather-option[data-weather-mode="snow-flurry"]');

        // Card #1 (clear, col 0 row 0) -> ArrowDown -> Card #4 (breeze-petals, col 0 row 1)
        await card1.focus();
        await expect(card1).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(card4).toBeFocused();
        await page.keyboard.press("ArrowUp");
        await expect(card1).toBeFocused();

        // Card #2 (auto, col 1 row 0) -> ArrowDown -> Card #5 (snow-flurry, col 1 row 1)
        await card2.focus();
        await page.keyboard.press("ArrowDown");
        await expect(card5).toBeFocused();
        await page.keyboard.press("ArrowUp");
        await expect(card2).toBeFocused();

        // Digit3 via modalDigitIndex switches directly to Rainbow Sunshower & focuses Card #3.
        await page.keyboard.press("3");
        await expect(card3).toHaveAttribute("aria-pressed", "true");
        await expect(card3).toBeFocused();

        // Reset sky back to clear and dismiss cleanly.
        await page.keyboard.press("1");
        await expect(card1).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("Escape");
        await expect(almanac).toBeHidden();
        expect(errors).toEqual([]);
      },
    );
  },
);
