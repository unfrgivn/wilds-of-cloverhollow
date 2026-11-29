import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 367: Ending Credits Keyboard Scroll Parity & Field Note X/B + [/] Stepping",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Ending Credits at phone 874x402 scrolls with ArrowDown/PageDown and resets with Home",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 874, height: 402 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        const metrics = await credits.evaluate((el) => ({
          scrollTop: el.scrollTop,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        }));
        expect(metrics.scrollTop).toBe(0);
        expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

        // Real ArrowDown scrolls the overflowing credits sheet downward without closing it.
        await page.keyboard.press("ArrowDown");
        const afterDown = await credits.evaluate((el) => el.scrollTop);
        expect(afterDown).toBeGreaterThan(0);

        // Real PageDown scrolls further down the cast list.
        await page.keyboard.press("PageDown");
        const afterPageDown = await credits.evaluate((el) => el.scrollTop);
        expect(afterPageDown).toBeGreaterThan(afterDown);

        // Real ArrowUp nudges smoothly back upward.
        await page.keyboard.press("ArrowUp");
        const afterUp = await credits.evaluate((el) => el.scrollTop);
        expect(afterUp).toBeLessThan(afterPageDown);

        // Real Home jumps cleanly back to scrollTop === 0 while Credits stays open.
        await page.keyboard.press("Home");
        const afterHome = await credits.evaluate((el) => el.scrollTop);
        expect(afterHome).toBe(0);
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");
        expect(errors).toEqual([]);
      },
    );

    test(
      "Journal NOTES Sticker Field Note steps with [/] and closes cleanly with KeyB and KeyX",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();

        const stickerSlots = page.locator(
          '.journal-slot.is-inspectable[data-sticker][data-owned="true"]',
        );
        const stickerCount = await stickerSlots.count();
        expect(stickerCount).toBeGreaterThanOrEqual(2);

        const firstSticker = stickerSlots.first();
        const firstId = await firstSticker.getAttribute("data-sticker");
        expect(firstId).not.toBeNull();
        await firstSticker.scrollIntoViewIfNeeded();
        await firstSticker.focus();
        await expect(firstSticker).toBeFocused();

        await page.keyboard.press("Enter");
        await step(page, 1);

        const fieldNote = page.locator(".journal-field-note");
        const counter = fieldNote.locator(".journal-field-counter");
        await expect(fieldNote).toBeVisible();
        await expect(counter).toHaveText(`1 / ${stickerCount}`);

        // Real BracketRight (']') steps forward to 2 / N.
        await page.keyboard.press("BracketRight");
        await step(page, 1);
        await expect(counter).toHaveText(`2 / ${stickerCount}`);

        // Real BracketLeft ('[') steps cleanly back to 1 / N.
        await page.keyboard.press("BracketLeft");
        await step(page, 1);
        await expect(counter).toHaveText(`1 / ${stickerCount}`);

        // Real KeyB closes the Field Note, restores focus onto the sticker, keeps Journal open,
        // and does NOT trigger Backpack Charm Pins.
        await page.keyboard.press("KeyB");
        await step(page, 1);
        await expect(fieldNote).toBeHidden();
        await expect(book).toBeVisible();
        await expect(page.locator(".journal-badges-overlay")).toBeHidden();
        await expect(firstSticker).toBeFocused();

        // Re-open with Enter and verify real KeyX also closes only the Field Note.
        await page.keyboard.press("Enter");
        await step(page, 1);
        await expect(fieldNote).toBeVisible();
        await page.keyboard.press("KeyX");
        await step(page, 1);
        await expect(fieldNote).toBeHidden();
        await expect(book).toBeVisible();
        await expect(firstSticker).toBeFocused();

        expect(errors).toEqual([]);
      },
    );
  },
);
