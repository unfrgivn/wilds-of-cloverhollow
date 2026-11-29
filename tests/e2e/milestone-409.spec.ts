import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function openChronicle(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-chronicle-btn").click();
  await expect(page.locator(".journal-chronicle-card")).toBeVisible();
}

test.describe(
  "Milestone 409: Valley Chronicle Tab 5 Vertical Keyboard Flow & F/Shift+F Filter Cycling (E19DM)",
  () => {
    test(
      "ArrowDown/ArrowUp flows Tab Bar <-> Puzzle Filter Bar <-> Cards and F/Shift+F cycles pills",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);
        await openChronicle(page);

        const card = page.locator(".journal-chronicle-card");
        const puzzlesTab = card.locator('.journal-chronicle-tab[data-chronicle-tab="puzzles"]');
        const filters = card.locator(".journal-puzzle-filters");
        const allPill = filters.locator('.journal-puzzle-filter[data-puzzle-filter="all"]');
        const unsolvedPill = filters.locator(
          '.journal-puzzle-filter[data-puzzle-filter="unsolved"]',
        );
        const solvedPill = filters.locator('.journal-puzzle-filter[data-puzzle-filter="solved"]');
        const cards = card.locator(".journal-chronicle-grid .journal-puzzle-card");

        // 1. Digit5 switches to Puzzles tab with focus on the Puzzles tab button.
        await page.keyboard.press("Digit5");
        await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
        await expect(filters).toBeVisible();
        await expect(puzzlesTab).toBeFocused();
        await expect(allPill).toHaveAttribute("aria-pressed", "true");

        // 2. ArrowDown from Tab Bar focuses active .journal-puzzle-filter (aria-pressed="true").
        await page.keyboard.press("ArrowDown");
        await expect(allPill).toBeFocused();
        await expect(allPill).toHaveAttribute("aria-pressed", "true");

        // 3. ArrowUp from Puzzle Filter Pill returns focus directly to Puzzles tab button.
        await page.keyboard.press("ArrowUp");
        await expect(puzzlesTab).toBeFocused();

        // 4. ArrowDown -> active filter pill -> ArrowDown -> first puzzle card (tiles[0]).
        await page.keyboard.press("ArrowDown");
        await expect(allPill).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(cards.nth(0)).toBeFocused();

        // 5. Real 'f' cycles all -> unsolved -> solved; 'Shift+F' steps back solved -> unsolved.
        await page.keyboard.press("f");
        await expect(unsolvedPill).toHaveAttribute("aria-pressed", "true");
        await expect(allPill).toHaveAttribute("aria-pressed", "false");

        await page.keyboard.press("f");
        await expect(solvedPill).toHaveAttribute("aria-pressed", "true");
        await expect(unsolvedPill).toHaveAttribute("aria-pressed", "false");

        await page.keyboard.press("Shift+F");
        await expect(unsolvedPill).toHaveAttribute("aria-pressed", "true");
        await expect(solvedPill).toHaveAttribute("aria-pressed", "false");

        // 6. OS-modifier Control+f must not cycle the active puzzle filter.
        await page.keyboard.press("Control+f");
        await expect(unsolvedPill).toHaveAttribute("aria-pressed", "true");

        // 7. ArrowDown from Tab Bar lands on currently active pill (unsolved), not always index 0.
        await puzzlesTab.focus();
        await page.keyboard.press("ArrowDown");
        await expect(unsolvedPill).toBeFocused();
        await page.keyboard.press("ArrowUp");
        await expect(puzzlesTab).toBeFocused();

        expect(errors).toEqual([]);
      },
    );
  },
);
