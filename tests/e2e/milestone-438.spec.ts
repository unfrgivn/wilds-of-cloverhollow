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
  "Milestone 438: Docked Journal MAP KeyC Focus-Current-Land Parity & Repeat-Safe KeyH (E19EE)",
  () => {
    test(
      "ignores Control+KeyC and focuses Fae's current land on unmodified KeyC in Journal MAP",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> MAP tab (Fae is in Whispering Woods / "forest").
        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "map");
        await step(page, 2);

        const detail = page.locator(".journal-map-detail");
        const bayPin = page.locator('.journal-map-land[data-land="bay"]');
        const woodsPin = page.locator('.journal-map-land[data-land="forest"]');
        await expect(bayPin).toBeVisible();
        await expect(woodsPin).toBeVisible();

        // 1. Clicking Bubblegum Bay updates .journal-map-detail to Bubblegum Bay.
        await bayPin.click();
        await step(page, 2);
        await expect(detail).toContainText("Bubblegum Bay");
        await expect(bayPin).toHaveClass(/is-selected/);

        // 2. Control+KeyC MUST NOT change selection (browser Copy chord stays untouched).
        await page.keyboard.press("Control+KeyC");
        await step(page, 2);
        await expect(detail).toContainText("Bubblegum Bay");
        await expect(bayPin).toHaveClass(/is-selected/);

        // 3. Unmodified KeyC immediately selects & focuses Fae's current land ("The Forest").
        await page.keyboard.press("KeyC");
        await step(page, 2);
        await expect(detail).toContainText("The Forest");
        await expect(woodsPin).toHaveClass(/is-selected/);
        await expect(woodsPin).toBeFocused();

        expect(errors).toEqual([]);
      },
    );
  },
);
