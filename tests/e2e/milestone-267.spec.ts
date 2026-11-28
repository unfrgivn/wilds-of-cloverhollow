import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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
  "Milestone 267: Strategy Bestiary B-Close, NOTES Arrow & Live-Region ARIA Parity (E19AH)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ArrowRight from Strategy Bestiary banner steps NOTES focus without flipping to MAP",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["gems all", "keepsakes on", "stickers all"]);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        const bestiaryBanner = page.locator("button.journal-bestiary-banner");
        await expect(bestiaryBanner).toBeVisible();
        await bestiaryBanner.scrollIntoViewIfNeeded();
        await bestiaryBanner.focus();
        await expect(bestiaryBanner).toBeFocused();

        await page.keyboard.press("ArrowRight");
        await step(page, 1);
        await expect(book).toHaveAttribute("data-journal-page", "notes");
        await expect(bestiaryBanner).not.toBeFocused();

        const focusedClass = await page.evaluate(() => {
          const el = document.activeElement;
          return el instanceof HTMLElement ? el.className : "";
        });
        expect(focusedClass.length).toBeGreaterThan(0);
        expect(errors).toEqual([]);
      },
    );

    test(
      "Strategy Bestiary exposes polite atomic live counter and closes on real KeyB without Pins",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["gems all", "keepsakes on", "stickers all"]);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();

        const bestiaryBanner = page.locator("button.journal-bestiary-banner");
        await expect(bestiaryBanner).toBeVisible();
        await bestiaryBanner.click();

        const bestiaryCard = page.locator(".journal-bestiary-card");
        const counter = page.locator(".journal-bestiary-counter");
        const pinsCard = page.locator(".journal-pins-card");

        await expect(bestiaryCard).toBeVisible();
        await expect(counter).toHaveAttribute("aria-live", "polite");
        await expect(counter).toHaveAttribute("aria-atomic", "true");
        await expect(pinsCard).toBeHidden();

        // Press real KeyB: closes Strategy Bestiary cleanly back to Journal without opening Pins.
        await page.keyboard.press("b");
        await step(page, 1);
        await expect(bestiaryCard).toBeHidden();
        await expect(pinsCard).toBeHidden();
        await expect(book).toBeVisible();

        expect(errors).toEqual([]);
      },
    );
  },
);
