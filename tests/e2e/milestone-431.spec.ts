import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function dispatchRepeatBracket(
  page: Page,
  code: "BracketLeft" | "BracketRight",
): Promise<void> {
  await page.evaluate((c) => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: c === "BracketLeft" ? "[" : "]",
        code: c,
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, code);
}

test.describe(
  "Milestone 431: 100% Repeat-Safe [/] Tab & Filter Stepping Across Journal Modals (E19EA)",
  () => {
    test(
      "guards repeating BracketRight while allowing fresh BracketRight in Chronicle & World Atlas",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> MAP -> Field Treasures Hub.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 1. Valley Chronicle: repeating BracketRight does NOT advance off Tab 1 (quests).
        await page.locator(".journal-chronicle-btn").click();
        const chronicleCard = page.locator(".journal-chronicle-card");
        await expect(chronicleCard).toBeVisible();
        await expect(chronicleCard).toHaveAttribute("data-chronicle-tab", "quests");

        await dispatchRepeatBracket(page, "BracketRight");
        await expect(chronicleCard).toHaveAttribute("data-chronicle-tab", "quests");

        // Fresh BracketRight advances cleanly to Tab 2 (clues) and BracketLeft returns to quests.
        await page.keyboard.press("BracketRight");
        await expect(chronicleCard).toHaveAttribute("data-chronicle-tab", "clues");
        await page.keyboard.press("BracketLeft");
        await expect(chronicleCard).toHaveAttribute("data-chronicle-tab", "quests");

        // Close Valley Chronicle back to Field Treasures Hub.
        await page.keyboard.press("Escape");
        await expect(chronicleCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 2. World Explorer Atlas: repeating BracketRight does NOT cycle off "all" Land filter.
        await page.locator(".journal-world-atlas-btn").click();
        const atlasCard = page.locator(".journal-world-atlas-card");
        await expect(atlasCard).toBeVisible();
        const allChip = atlasCard.locator('.journal-world-atlas-filter[data-atlas-filter="all"]');
        const cloverChip = atlasCard.locator(
          '.journal-world-atlas-filter[data-atlas-filter="cloverhollow"]',
        );
        await expect(allChip).toHaveAttribute("aria-pressed", "true");

        await dispatchRepeatBracket(page, "BracketRight");
        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(cloverChip).toHaveAttribute("aria-pressed", "false");

        // Fresh BracketRight cycles cleanly to Cloverhollow, and BracketLeft returns to All.
        await page.keyboard.press("BracketRight");
        await expect(cloverChip).toHaveAttribute("aria-pressed", "true");
        await expect(allChip).toHaveAttribute("aria-pressed", "false");
        await page.keyboard.press("BracketLeft");
        await expect(allChip).toHaveAttribute("aria-pressed", "true");

        expect(errors).toEqual([]);
      },
    );
  },
);
