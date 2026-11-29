import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function readSelectedLand(page: Page): Promise<{ id: string; name: string }> {
  const selected = page.locator(".map-fs-land.is-selected");
  await expect(selected).toHaveCount(1);
  const id = (await selected.getAttribute("data-land")) ?? "";
  const name = ((await selected.locator(".map-fs-land-name").textContent()) ?? "").trim();
  return { id, name };
}

test.describe(
  "Milestone 418: Fullscreen Valley Map Keyboard Revealed-Land Stepper (E19DS)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "steps forward and backward across revealed Lands via N, Shift+N, comma, and period",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal (J) -> MAP tab -> Fullscreen Valley Map (KeyF).
        await tapKey(page, "j");
        const journal = page.locator(".journal-book");
        await expect(journal).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(journal).toHaveAttribute("data-journal-page", "map");

        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        const inspectorTitle = page.locator(".map-fs-inspector-title");
        await expect(overlay).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-map-fullscreen", "open");

        const revealedCount = await page.locator(".map-fs-land.is-revealed").count();
        expect(revealedCount).toBeGreaterThanOrEqual(3);

        // 1. Real KeyN selects the next revealed Land and syncs the live inspector card.
        await page.keyboard.press("KeyN");
        const first = await readSelectedLand(page);
        expect(first.id.length).toBeGreaterThan(0);
        expect(first.name).not.toBe("???");
        await expect(inspectorTitle).toHaveText(first.name);

        // 2. Second KeyN advances to a distinct revealed Land.
        await page.keyboard.press("KeyN");
        const second = await readSelectedLand(page);
        expect(second.id).not.toBe(first.id);
        expect(second.name).not.toBe("???");
        await expect(inspectorTitle).toHaveText(second.name);

        // 3. Real Shift+N steps back to the previous revealed Land.
        await page.keyboard.press("Shift+KeyN");
        const afterShiftN = await readSelectedLand(page);
        expect(afterShiftN).toEqual(first);
        await expect(inspectorTitle).toHaveText(first.name);

        // 4. Real Period (.) steps forward again cleanly.
        await page.keyboard.press("Period");
        const afterPeriod = await readSelectedLand(page);
        expect(afterPeriod).toEqual(second);
        await expect(inspectorTitle).toHaveText(second.name);

        // 5. Real Comma (,) steps backward cleanly.
        await page.keyboard.press("Comma");
        const afterComma = await readSelectedLand(page);
        expect(afterComma).toEqual(first);
        await expect(inspectorTitle).toHaveText(first.name);

        // Close Fullscreen Map cleanly with Escape.
        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden();
        await expect(journal).toBeVisible();

        expect(errors).toEqual([]);
      },
    );
  },
);
