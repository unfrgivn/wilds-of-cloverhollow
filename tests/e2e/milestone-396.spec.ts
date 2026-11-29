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
  "Milestone 396: World Explorer Atlas KeyH Jump-to-Current-Land & OS-Modifier Safety (E19DE)",
  () => {
    test(
      "ignores Control+KeyH / Control+ArrowDown and snaps to Whispering Woods on unmodified KeyH",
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
        const cloverFilter = modal.locator(
          '.journal-world-atlas-filter[data-atlas-filter="cloverhollow"]',
        );
        const forestFilter = modal.locator(
          '.journal-world-atlas-filter[data-atlas-filter="forest"]',
        );
        const grid = modal.locator(".journal-world-atlas-grid");

        // Switch away to Cloverhollow via Digit2 (24 areas).
        await page.keyboard.press("Digit2");
        await expect(cloverFilter).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(24);

        // OS-modifier Control+KeyH must NOT switch filters; Control+ArrowDown must NOT scroll.
        const scrollBefore = await grid.evaluate((el) => el.scrollTop);
        await page.keyboard.press("Control+KeyH");
        await expect(cloverFilter).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(24);
        await page.keyboard.press("Control+ArrowDown");
        expect(await grid.evaluate((el) => el.scrollTop)).toBe(scrollBefore);

        // Unmodified KeyH snaps straight back to Fae's current Land (The Forest / forest)
        // with the ★ Here current-area card (Whispering Woods) visible.
        await page.keyboard.press("KeyH");
        await expect(forestFilter).toHaveAttribute("aria-pressed", "true");
        await expect(forestFilter).toContainText("The Forest");
        const hereCard = modal.locator(".journal-world-atlas-item.is-current");
        await expect(hereCard).toBeVisible();
        await expect(hereCard).toHaveAttribute("data-area", "woods");
        await expect(hereCard).toContainText("Whispering Woods");
        await expect(hereCard).toContainText("★ Here");

        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
