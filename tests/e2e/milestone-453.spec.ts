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

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 453: Journal MAP OS-Modifier Filter Guard & Title Held-Backspace Guard (E19EM)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "preserves OS-modified Arrow chords on Journal MAP filters while unmodified Arrow steps",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await bootGame(page, "?qa=woods");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> MAP tab.
        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "map");
        await step(page, 2);

        const allFilter = page.locator('.journal-atlas-filter[data-filter="all"]');
        const gemsFilter = page.locator('.journal-atlas-filter[data-filter="gems"]');
        await expect(allFilter).toBeVisible();
        await expect(gemsFilter).toBeVisible();

        // Focus "All" filter chip and verify Meta+ArrowRight / Control+ArrowRight do NOT steal it.
        await allFilter.focus();
        await expect(allFilter).toBeFocused();

        await page.keyboard.press("Meta+ArrowRight");
        await step(page, 1);
        await expect(allFilter).toBeFocused();

        await page.keyboard.press("Control+ArrowRight");
        await step(page, 1);
        await expect(allFilter).toBeFocused();

        // Unmodified ArrowRight moves focus cleanly to the next visible filter chip ("Gems").
        await page.keyboard.press("ArrowRight");
        await step(page, 1);
        await expect(gemsFilter).toBeFocused();

        expect(errors).toEqual([]);
      },
    );

    test(
      "absorbs repeating Backspace on Title Confirm while fresh Backspace cancels",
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

          // Enter Title Confirm ("Start a new game?") via Digit2.
          const confirmDialog = page.locator(".title-confirm");
          await page.keyboard.press("Digit2");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "confirm",
          );
          await expect(confirmDialog).toBeVisible();

          // Repeating Backspace must call preventDefault() without canceling Title Confirm.
          const repeatPrevented = await page.evaluate(() => {
            const ev = new KeyboardEvent("keydown", {
              key: "Backspace",
              code: "Backspace",
              repeat: true,
              bubbles: true,
              cancelable: true,
            });
            window.dispatchEvent(ev);
            return ev.defaultPrevented;
          });
          expect(repeatPrevented).toBe(true);
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "confirm",
          );
          await expect(confirmDialog).toBeVisible();

          // Fresh unmodified Backspace cancels cleanly back to Continue.
          await page.keyboard.press("Backspace");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "continue",
          );
          await expect(confirmDialog).toBeHidden();

          expect(errors).toEqual([]);
        } finally {
          await clearAllSaves(page);
        }
      },
    );
  },
);
