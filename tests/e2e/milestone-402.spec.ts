import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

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

async function openWorldAtlas(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-world-atlas-btn").click();
  await expect(page.locator(".journal-world-atlas-card")).toBeVisible();
}

test.describe(
  "Milestone 402: World Explorer Atlas Area Spotlight L Live OST Preview Shortcut (E19DI)",
  () => {
    test(
      "ignores Control+KeyL and starts live OST preview on unmodified KeyL in Area Spotlight",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "woods");
        await runQaCommands(page, ["keepsakes on"]);
        await openWorldAtlas(page);

        const modal = page.locator(".journal-world-atlas-card");
        const spotlight = modal.locator(".journal-world-atlas-spotlight");

        // Filter to Bubblegum Bay (Digit3) and click the Bubblegum Bay card to open Spotlight.
        await page.keyboard.press("Digit3");
        await modal.locator('.journal-world-atlas-item[data-area="bay"]').click();
        await expect(spotlight).toBeVisible();
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "bay");

        const bayPlay = spotlight.locator('.journal-atlas-spot-play[data-atlas-play="bay"]');
        await expect(bayPlay).toBeVisible();
        await expect(bayPlay).toHaveAttribute("aria-pressed", "false");
        await expect(bayPlay).toHaveText("▶ Listen");

        // 1. OS-modifier Control+KeyL must NOT start live OST preview.
        await page.keyboard.press("Control+KeyL");
        await expect(bayPlay).toHaveAttribute("aria-pressed", "false");
        await expect(bayPlay).toHaveText("▶ Listen");

        // 2. Unmodified KeyL starts Bubblegum Bay live OST preview cleanly.
        await page.keyboard.press("KeyL");
        await expect(bayPlay).toHaveAttribute("aria-pressed", "true");
        await expect(bayPlay).toHaveText("♪ Playing!");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("bay");

        // 3. Stepping to next revealed area resets button state; KeyL previews its live OST too.
        await page.keyboard.press("ArrowRight");
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "sue-cottage");
        const cottagePlay = spotlight.locator(
          '.journal-atlas-spot-play[data-atlas-play="cottage"]',
        );
        await expect(cottagePlay).toHaveAttribute("aria-pressed", "false");
        await expect(cottagePlay).toHaveText("▶ Listen");

        await page.keyboard.press("KeyL");
        await expect(cottagePlay).toHaveAttribute("aria-pressed", "true");
        await expect(cottagePlay).toHaveText("♪ Playing!");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("cottage");

        // 4. KeyH jumps to Whispering Woods Spotlight and KeyL previews woods live OST.
        await page.keyboard.press("KeyH");
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "woods");
        const woodsPlay = spotlight.locator('.journal-atlas-spot-play[data-atlas-play="woods"]');
        await expect(woodsPlay).toHaveAttribute("aria-pressed", "false");
        await page.keyboard.press("KeyL");
        await expect(woodsPlay).toHaveAttribute("aria-pressed", "true");
        await expect(woodsPlay).toHaveText("♪ Playing!");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("woods");

        await page.keyboard.press("Escape");
        await expect(spotlight).toBeHidden();
        await page.keyboard.press("Escape");
        await expect(modal).toBeHidden();

        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
