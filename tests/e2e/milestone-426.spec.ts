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

async function dispatchRepeatKey(
  page: Page,
  target: "document" | "window",
  key: string,
  code: string,
): Promise<boolean> {
  return page.evaluate(
    ({ targetKind, k, c }) => {
      const ev = new KeyboardEvent("keydown", {
        key: k,
        code: c,
        repeat: true,
        bubbles: true,
        cancelable: true,
      });
      if (targetKind === "window") window.dispatchEvent(ev);
      else document.dispatchEvent(ev);
      return ev.defaultPrevented;
    },
    { targetKind: target, k: key, c: code },
  );
}

test.describe(
  "Milestone 426: Nintendo-Grade Anti-Double-Dismiss Hold-Repeat Absorption (E19DX)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "absorbs repeating Backspace/Escape across World Explorer Atlas & Save Bookmarks prompts",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });

        // 1. World Explorer Atlas -> Area Field Spotlight anti-double-dismiss.
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["keepsakes on"]);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-world-atlas-btn").click();

        const atlasCard = page.locator(".journal-world-atlas-card");
        const spotlight = atlasCard.locator(".journal-world-atlas-spotlight");
        await expect(atlasCard).toBeVisible();

        // Filter to Bubblegum Bay & open its Area Field Spotlight Card.
        await page.keyboard.press("Digit3");
        await atlasCard.locator('.journal-world-atlas-item[data-area="bay"]').click();
        await expect(spotlight).toBeVisible();

        // Fresh Backspace closes ONLY Spotlight back to the Atlas Grid.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(spotlight).toBeHidden();
        await expect(atlasCard).toBeVisible();
        await expect(atlasCard.locator(".journal-world-atlas-grid")).toBeVisible();

        // Repeating Backspace & Escape MUST be absorbed (defaultPrevented, Atlas stays open).
        expect(await dispatchRepeatKey(page, "document", "Backspace", "Backspace")).toBe(true);
        await step(page, 1);
        await expect(atlasCard).toBeVisible();

        expect(await dispatchRepeatKey(page, "document", "Escape", "Escape")).toBe(true);
        await step(page, 1);
        await expect(atlasCard).toBeVisible();

        // Fresh non-repeating Backspace closes World Explorer Atlas back to Field Treasures.
        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(atlasCard).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        // 2. Save Bookmarks Erase confirm prompt anti-double-dismiss.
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
          await expect(bookmarksOverlay).toBeHidden();

          await page.keyboard.press("Digit3");
          await expect(bookmarksOverlay).toBeVisible();

          // Click Erase on Bookmark 1 to open "Clear Bookmark 1?" confirm prompt.
          await page
            .locator('.save-bookmark-card[data-slot="1"] .save-bookmark-btn[data-action="erase"]')
            .click();
          await expect(promptOverlay).toBeVisible();

          // Fresh Backspace cancels ONLY the Erase prompt back to Save Bookmarks.
          await page.keyboard.press("Backspace");
          await step(page, 1);
          await expect(promptOverlay).toBeHidden();
          await expect(bookmarksOverlay).toBeVisible();

          // Repeating Backspace & Escape MUST keep Save Bookmarks OPEN (absorbed!).
          expect(await dispatchRepeatKey(page, "window", "Backspace", "Backspace")).toBe(true);
          await step(page, 1);
          await expect(bookmarksOverlay).toBeVisible();

          expect(await dispatchRepeatKey(page, "window", "Escape", "Escape")).toBe(true);
          await step(page, 1);
          await expect(bookmarksOverlay).toBeVisible();

          // Fresh Backspace closes Save Bookmarks cleanly.
          await page.keyboard.press("Backspace");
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
