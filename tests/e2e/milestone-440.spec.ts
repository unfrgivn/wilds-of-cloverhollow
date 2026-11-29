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
  "Milestone 440: Docked Journal MAP Home/End & N/Shift+N/,/. Full Keyboard Parity (E19EF)",
  () => {
    test(
      "supports Home (Current Land), N/Shift+N & ,/. pin stepping, and End (Story Goal) on MAP",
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
        const mapTab = page.locator(".journal-map-tab");
        await mapTab.click();
        await expect(book).toHaveAttribute("data-journal-page", "map");
        await step(page, 2);

        const detail = page.locator(".journal-map-detail");
        const bayPin = page.locator('.journal-map-land[data-land="bay"]');
        const woodsPin = page.locator('.journal-map-land[data-land="forest"]');
        await expect(bayPin).toBeVisible();
        await expect(woodsPin).toBeVisible();

        // Select Bubblegum Bay first, then move focus to MAP tab so Home hits journal-nav.
        await bayPin.click();
        await step(page, 2);
        await expect(detail).toContainText("Bubblegum Bay");
        await mapTab.focus();
        await step(page, 1);

        // 1. Pressing real Home focuses & selects Fae's current land ("The Forest").
        await page.keyboard.press("Home");
        await step(page, 2);
        await expect(detail).toContainText("The Forest");
        await expect(woodsPin).toHaveClass(/is-selected/);
        await expect(woodsPin).toBeFocused();

        // 2. Pressing real KeyN steps forward to the next revealed pin; Shift+KeyN steps back.
        await page.keyboard.press("KeyN");
        await step(page, 2);
        const steppedLand = await page.evaluate(() =>
          document.activeElement instanceof HTMLElement
            ? document.activeElement.dataset.land ?? null
            : null,
        );
        expect(steppedLand).not.toBeNull();
        expect(steppedLand).not.toBe("forest");
        const nextPin = page.locator(`.journal-map-land[data-land="${steppedLand}"]`);
        await expect(nextPin).toHaveClass(/is-selected/);
        await expect(nextPin).toBeFocused();

        await page.keyboard.press("Shift+KeyN");
        await step(page, 2);
        await expect(detail).toContainText("The Forest");
        await expect(woodsPin).toHaveClass(/is-selected/);
        await expect(woodsPin).toBeFocused();

        // 3. Pressing real Period (.) steps forward and Comma (,) steps back to The Forest.
        await page.keyboard.press("Period");
        await step(page, 2);
        await expect(nextPin).toHaveClass(/is-selected/);
        await expect(nextPin).toBeFocused();

        await page.keyboard.press("Comma");
        await step(page, 2);
        await expect(detail).toContainText("The Forest");
        await expect(woodsPin).toHaveClass(/is-selected/);
        await expect(woodsPin).toBeFocused();

        // 4. Pressing real End (from non-pin focus) jumps to Fae's active Story Goal Land.
        const beacon = page.locator(".journal-map-story-beacon[data-story-land]");
        await expect(beacon).toBeVisible();
        const storyLand = await beacon.getAttribute("data-story-land");
        expect(storyLand).not.toBeNull();
        const otherLand = storyLand === "bay" ? "cloverhollow" : "bay";
        await page.locator(`.journal-map-land[data-land="${otherLand}"]`).click();
        await step(page, 2);
        await mapTab.focus();
        await step(page, 1);

        await page.keyboard.press("End");
        await step(page, 2);
        const storyPin = page.locator(`.journal-map-land[data-land="${storyLand}"]`);
        await expect(storyPin).toHaveClass(/is-selected/);
        await expect(storyPin).toBeFocused();
        await expect(page.locator(".journal-atlas-objective.is-story-objective")).toBeVisible();

        expect(errors).toEqual([]);
      },
    );
  },
);
