import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const SAMPLE_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk" +
  "+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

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
  "Milestone 429: Postcard Scrapbook F/Shift+F Filter Cycling, Arrow Nav & Repeat-Safe T",
  () => {
    test(
      "cycles dynamic Area/Pinned filters via F/Shift+F, steps chip focus & guards repeat T",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await step(page, 2);

        // Seed 3 postcards across 2 areas (Town Plaza x1, Bubblegum Bay x2), pin #1, reset stamp.
        await page.evaluate((dataUrl) => {
          const seeded = [
            {
              id: "pc-m429-bay-2",
              filename: "cloverhollow-bay-2.png",
              caption: "Bubblegum Bay · Wilds of Cloverhollow",
              subcaption: "Sunshower",
              dataUrl,
            },
            {
              id: "pc-m429-bay-1",
              filename: "cloverhollow-bay-1.png",
              caption: "Bubblegum Bay · Wilds of Cloverhollow",
              subcaption: "Coastal Breeze",
              dataUrl,
            },
            {
              id: "pc-m429-plaza-1",
              filename: "cloverhollow-plaza-1.png",
              caption: "Town Plaza · Wilds of Cloverhollow",
              subcaption: "Sunny Stroll",
              dataUrl,
            },
          ];
          localStorage.setItem("cloverhollow-postcards", JSON.stringify(seeded));
          localStorage.setItem("cloverhollow-pinned-postcard", "pc-m429-bay-2");
          localStorage.setItem("cloverhollow-postcard-stamp", "none");
        }, SAMPLE_PNG);

        // Open Journal -> MAP -> Field Treasures -> Postcard Album.
        await runQaCommands(page, ["keepsakes on"]);
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-postcards-btn").click();

        const albumCard = page.locator(".journal-postcards-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard).toHaveAttribute("data-album-mode", "grid");
        await expect(albumCard).toHaveAttribute("data-album-count", "3");

        const allChip = albumCard.locator('[data-postcard-filter="all"]');
        const pinnedChip = albumCard.locator('[data-postcard-filter="pinned"]');
        const bayChip = albumCard.locator('[data-postcard-filter="area:Bubblegum Bay"]');
        const plazaChip = albumCard.locator('[data-postcard-filter="area:Town Plaza"]');
        const tiles = albumCard.locator(".journal-postcard-tile");

        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(3);

        // 1. Real KeyF cycles forward: all (3) -> pinned (1) -> Bubblegum Bay (2).
        await page.keyboard.press("KeyF");
        await expect(pinnedChip).toHaveAttribute("aria-pressed", "true");
        await expect(allChip).toHaveAttribute("aria-pressed", "false");
        await expect(tiles).toHaveCount(1);

        await page.keyboard.press("KeyF");
        await expect(bayChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(2);

        // Shift+F cycles backward cleanly: Bubblegum Bay -> pinned -> all (3).
        await page.keyboard.press("Shift+KeyF");
        await expect(pinnedChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(1);

        await page.keyboard.press("Shift+KeyF");
        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(3);

        // Control+KeyF is OS-modifier safe and must NOT switch filters.
        await page.keyboard.press("Control+KeyF");
        await expect(allChip).toHaveAttribute("aria-pressed", "true");
        await expect(tiles).toHaveCount(3);

        // 2. Horizontal filter-chip arrow navigation (ArrowRight, End, ArrowLeft, Home).
        await allChip.focus();
        await page.keyboard.press("ArrowRight");
        await expect(pinnedChip).toBeFocused();
        await page.keyboard.press("End");
        await expect(plazaChip).toBeFocused();
        await page.keyboard.press("ArrowLeft");
        await expect(bayChip).toBeFocused();
        await page.keyboard.press("Home");
        await expect(allChip).toBeFocused();

        // 3. Repeating KeyT (repeat: true) must NOT change cloverhollow-postcard-stamp.
        const stampBefore = await page.evaluate(() =>
          localStorage.getItem("cloverhollow-postcard-stamp"),
        );
        expect(stampBefore).toBe("none");

        await page.evaluate(() => {
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "t",
              code: "KeyT",
              repeat: true,
              bubbles: true,
              cancelable: true,
            }),
          );
        });
        const stampAfterRepeat = await page.evaluate(() =>
          localStorage.getItem("cloverhollow-postcard-stamp"),
        );
        expect(stampAfterRepeat).toBe("none");

        // Fresh KeyT DOES cycle the corner stamp cleanly (none -> clover).
        await page.keyboard.press("KeyT");
        const stampAfterFresh = await page.evaluate(() =>
          localStorage.getItem("cloverhollow-postcard-stamp"),
        );
        expect(stampAfterFresh).toBe("clover");

        // Clean up seeded storage keys.
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
          localStorage.removeItem("cloverhollow-pinned-postcard");
          localStorage.removeItem("cloverhollow-postcard-stamp");
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
