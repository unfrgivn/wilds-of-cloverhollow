import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { longFlowTimeout, readState, step } from "./helpers";

const STORAGE_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
} as const;

const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

async function bootGame(page: Page, query = ""): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
}

async function clearAllSaves(page: Page): Promise<void> {
  await page.evaluate(async (keys) => {
    await window.__cloverhollow?.save.clear();
    for (const key of keys) localStorage.removeItem(key);
  }, ALL_STORAGE_KEYS);
}

test.describe(
  "Milestone 423: Title Confirm Backspace Cancel & Digit1–Digit3 Save Bookmarks Quick-Pick (E19DV)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "fresh Digit2 opens Save Bookmarks, Backspace closes, continue Digit3 & Confirm Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await bootGame(page, "?qa=breakfast");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 0);
        const savedState = await readState(page);
        const payload = serializeSave(savedState);

        try {
          // 1. Fresh Title Screen (mode === "fresh"): Digit2 opens Bookmarks; Backspace closes.
          await clearAllSaves(page);
          await bootGame(page);
          await step(page, 1);

          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "fresh",
          );
          const bookmarksOverlay = page.locator(".save-bookmarks-overlay");
          await expect(bookmarksOverlay).toBeHidden();

          await page.keyboard.press("Digit2");
          await expect(bookmarksOverlay).toBeVisible();

          await page.keyboard.press("Backspace");
          await expect(bookmarksOverlay).toBeHidden();
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "fresh",
          );

          // 2. Populated Title Screen (mode === "continue"): Digit3 opens Save Bookmarks.
          await page.evaluate(
            ({ keys, allKeys, slotPayload }) => {
              for (const key of allKeys) localStorage.removeItem(key);
              localStorage.setItem(keys.slot1, slotPayload);
              localStorage.setItem(keys.active, "1");
            },
            { keys: STORAGE_KEYS, allKeys: ALL_STORAGE_KEYS, slotPayload: payload },
          );

          await bootGame(page);
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "continue",
          );
          await expect(bookmarksOverlay).toBeHidden();

          await page.keyboard.press("Digit3");
          await expect(bookmarksOverlay).toBeVisible();

          await page.keyboard.press("Backspace");
          await expect(bookmarksOverlay).toBeHidden();

          // 3. Digit2 opens "Start a new game?" Confirm; Shift+Backspace stays; Backspace cancels.
          const confirmDialog = page.locator(".title-confirm");
          await expect(confirmDialog).toBeHidden();

          await page.keyboard.press("Digit2");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "confirm",
          );
          await expect(confirmDialog).toBeVisible();

          await page.keyboard.press("Shift+Backspace");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "confirm",
          );
          await expect(confirmDialog).toBeVisible();

          await page.keyboard.press("Backspace");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "continue",
          );
          await expect(confirmDialog).toBeHidden();
          await expect(bookmarksOverlay).toBeHidden();

          expect(errors).toEqual([]);
        } finally {
          await clearAllSaves(page);
        }
      },
    );
  },
);
