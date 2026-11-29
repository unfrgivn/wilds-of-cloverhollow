import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

const STORAGE_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
} as const;

const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

async function dispatchWindowKey(
  page: Page,
  opts: { key: string; code: string; repeat?: boolean; shiftKey?: boolean },
): Promise<boolean> {
  return page.evaluate(({ key, code, repeat, shiftKey }) => {
    const ev = new KeyboardEvent("keydown", {
      key,
      code,
      repeat: repeat ?? false,
      shiftKey: shiftKey ?? false,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(ev);
    return ev.defaultPrevented;
  }, opts);
}

test.describe(
  "Milestone 434: Save Bookmarks Anti-Double-Confirm Hold-Repeat Absorption & Shift Guard (E19EC)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "absorbs repeating KeyC, Enter & BracketRight while fresh keys work in Save Bookmarks",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        const savedState = await readState(page);
        const payload = serializeSave(savedState);

        try {
          await page.evaluate(
            ({ keys, allKeys, slotPayload }) => {
              for (const key of allKeys) localStorage.removeItem(key);
              localStorage.setItem(keys.slot1, slotPayload);
              localStorage.setItem(keys.active, "1");
            },
            { keys: STORAGE_KEYS, allKeys: ALL_STORAGE_KEYS, slotPayload: payload },
          );

          await page.goto("./");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await step(page, 1);

          const bookmarksOverlay = page.locator(".save-bookmarks-overlay");
          const promptOverlay = page.locator(".save-bookmarks-prompt");
          const promptTitle = page.locator(".save-bookmarks-prompt-title");
          const slot1Card = page.locator('.save-bookmark-card[data-slot="1"]');
          const slot2Card = page.locator('.save-bookmark-card[data-slot="2"]');
          const countPill = page.locator(".save-bookmarks-count");

          await expect(bookmarksOverlay).toBeHidden();
          await page.keyboard.press("Digit3");
          await expect(bookmarksOverlay).toBeVisible();
          await expect(slot1Card).toHaveClass(/is-selected/);
          await expect(countPill).toHaveText("1 / 3 Filled");

          // 1. Repeating KeyC MUST be absorbed & NOT open the Copy prompt!
          expect(
            await dispatchWindowKey(page, { key: "c", code: "KeyC", repeat: true }),
          ).toBe(true);
          await step(page, 1);
          await expect(promptOverlay).toBeHidden();

          // Shift+KeyC MUST also NOT open the Copy prompt.
          expect(
            await dispatchWindowKey(page, { key: "C", code: "KeyC", shiftKey: true }),
          ).toBe(false);
          await step(page, 1);
          await expect(promptOverlay).toBeHidden();

          // Fresh KeyC opens the "Copy Bookmark 1" prompt cleanly!
          await page.keyboard.press("KeyC");
          await step(page, 1);
          await expect(promptOverlay).toBeVisible();
          await expect(promptTitle).toHaveText("Copy Bookmark 1");

          // 2. Repeating Enter inside the Copy prompt sets defaultPrevented === true
          //    WITHOUT confirming (prompt stays open and slot 2 remains empty!).
          expect(
            await dispatchWindowKey(page, { key: "Enter", code: "Enter", repeat: true }),
          ).toBe(true);
          await step(page, 1);
          await expect(promptOverlay).toBeVisible();
          await expect(countPill).toHaveText("1 / 3 Filled");

          // Dismiss Copy prompt cleanly with fresh Escape.
          await page.keyboard.press("Escape");
          await step(page, 1);
          await expect(promptOverlay).toBeHidden();
          await expect(bookmarksOverlay).toBeVisible();
          await expect(slot1Card).toHaveClass(/is-selected/);

          // 3. Repeating BracketRight MUST be absorbed & NOT jump slots!
          expect(
            await dispatchWindowKey(page, { key: "]", code: "BracketRight", repeat: true }),
          ).toBe(true);
          await step(page, 1);
          await expect(slot1Card).toHaveClass(/is-selected/);

          // Shift+Digit3 MUST NOT jump slots.
          expect(
            await dispatchWindowKey(page, { key: "#", code: "Digit3", shiftKey: true }),
          ).toBe(false);
          await step(page, 1);
          await expect(slot1Card).toHaveClass(/is-selected/);

          // Fresh BracketRight steps cleanly from Slot 1 to Slot 2!
          await page.keyboard.press("BracketRight");
          await step(page, 1);
          await expect(slot2Card).toHaveClass(/is-selected/);

          await page.keyboard.press("Escape");
          await step(page, 1);
          await expect(bookmarksOverlay).toBeHidden();
          expect(errors).toEqual([]);
        } finally {
          await page.evaluate(async (keys) => {
            await window.__cloverhollow?.save.clear();
            for (const key of keys) localStorage.removeItem(key);
          }, ALL_STORAGE_KEYS);
        }
      },
    );
  },
);
