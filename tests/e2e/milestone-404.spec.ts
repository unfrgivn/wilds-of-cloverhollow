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
  "Milestone 404: World Explorer Atlas 2D Grid Keyboard Navigation -> Area Field Spotlight (E19DJ)",
  () => {
    test(
      "navigates revealed cards via Arrow/Home/End -> Enter Spotlight & Backspace",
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
        const grid = modal.locator(".journal-world-atlas-grid");
        const spotlight = modal.locator(".journal-world-atlas-spotlight");
        const revealedCards = grid.locator(
          '.journal-world-atlas-item[data-revealed="true"][tabindex="0"]',
        );

        const count = await revealedCards.count();
        expect(count).toBeGreaterThanOrEqual(6);

        // OS-modifier Control+ArrowRight must NOT move focus onto an area card.
        await page.keyboard.press("Control+ArrowRight");
        await expect(revealedCards.nth(0)).not.toBeFocused();

        // 1. ArrowRight focuses the 1st revealed area card; second ArrowRight focuses the 2nd;
        //    ArrowDown jumps +2 cards down a row to the 4th revealed area card!
        await page.keyboard.press("ArrowRight");
        await expect(revealedCards.nth(0)).toBeFocused();

        await page.keyboard.press("ArrowRight");
        await expect(revealedCards.nth(1)).toBeFocused();

        await page.keyboard.press("ArrowDown");
        const fourthCard = revealedCards.nth(3);
        await expect(fourthCard).toBeFocused();

        const targetAreaId = await fourthCard.getAttribute("data-area");
        const targetAreaName = (
          await fourthCard.locator(".journal-world-atlas-name").textContent()
        )?.trim();
        expect(targetAreaId).toBeTruthy();
        expect(targetAreaName).toBeTruthy();

        // 2. Pressing Enter opens its Area Field Spotlight Card with matching area title.
        await page.keyboard.press("Enter");
        await expect(spotlight).toBeVisible();
        await expect(spotlight).toHaveAttribute("data-spotlight-area", targetAreaId ?? "");
        await expect(spotlight.locator(".journal-atlas-spot-title")).toHaveText(
          targetAreaName ?? "",
        );

        // 3. Pressing Backspace returns cleanly to the Grid with focus restored to that exact card!
        await page.keyboard.press("Backspace");
        await expect(spotlight).toBeHidden();
        await expect(grid).toBeVisible();
        await expect(fourthCard).toBeFocused();

        // 4. ArrowUp steps -2 back to 2nd card; Home jumps to 1st; End jumps to last revealed card.
        await page.keyboard.press("ArrowUp");
        await expect(revealedCards.nth(1)).toBeFocused();

        await page.keyboard.press("Home");
        await expect(revealedCards.nth(0)).toBeFocused();

        await page.keyboard.press("End");
        await expect(revealedCards.nth(count - 1)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(modal).toBeHidden();

        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
