import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function pressShortcut(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await step(page, 2);
}

async function walkToShrine(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await step(page, 60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await step(page, 30);
  await page.keyboard.up("ArrowRight");
  await step(page, 2);

  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await page.keyboard.down("ArrowRight");
    await step(page, 10);
    await page.keyboard.up("ArrowRight");
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await page.keyboard.down("ArrowUp");
    await step(page, 10);
    await page.keyboard.up("ArrowUp");
  }
  await page.keyboard.down("ArrowUp");
  await step(page, 2);
  await page.keyboard.up("ArrowUp");
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

async function walkToIslandBell(page: Page): Promise<void> {
  await page.keyboard.down("ArrowLeft");
  await step(page, 20);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowUp");
  await step(page, 40);
  await page.keyboard.up("ArrowUp");
}

test.describe(
  "Milestone 377: Universal OS-Modifier Safety & Backspace Dismiss Parity (E19CT)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Room Decor Picker ignores Meta/Control+KeyB and closes cleanly on Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "new-game");
        await step(page, 2);

        await pressShortcut(page, "KeyB");
        const picker = page.locator(".decor-picker-backdrop");
        await expect(picker).toBeVisible();

        // OS-modified shortcuts must NOT dismiss the Room Decor Picker.
        await pressShortcut(page, "Control+KeyB");
        await expect(picker).toBeVisible();
        await pressShortcut(page, "Meta+KeyB");
        await expect(picker).toBeVisible();
        await pressShortcut(page, "Control+Backspace");
        await expect(picker).toBeVisible();

        // Unmodified Backspace closes Room Decor Picker cleanly.
        await pressShortcut(page, "Backspace");
        await expect(picker).toBeHidden();
        await expect(page.locator("html")).not.toHaveAttribute("data-decor", "open");
        expect(errors).toEqual([]);
      },
    );

    test(
      "Dream Memory Shrine ignores Control+KeyB and closes cleanly on Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "festival");
        await step(page, 2);

        await walkToShrine(page);
        await openShrineByDialogue(page);

        const shrine = page.locator(".encore-shrine");
        await expect(shrine).toBeVisible();

        // OS-modified shortcuts must NOT dismiss the Dream Memory Shrine.
        await pressShortcut(page, "Control+KeyB");
        await expect(shrine).toBeVisible();
        await pressShortcut(page, "Control+Backspace");
        await expect(shrine).toBeVisible();

        // Unmodified Backspace closes Dream Memory Shrine cleanly.
        await pressShortcut(page, "Backspace");
        await expect(shrine).toBeHidden();
        await expect(page.locator("html")).not.toHaveAttribute("data-encore-shrine", "open");
        expect(errors).toEqual([]);
      },
    );

    test(
      "Harmony Flute Wheel ignores Control+KeyB/Backspace and closes cleanly on Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "island");
        await walkToIslandBell(page);

        await tapKey(page, "KeyF");
        const wheel = page.locator(".flute-wheel");
        await expect(wheel).toBeVisible();

        // OS-modified shortcuts must NOT close the Harmony Flute Wheel.
        await pressShortcut(page, "Control+KeyB");
        await expect(wheel).toBeVisible();
        await pressShortcut(page, "Control+Backspace");
        await expect(wheel).toBeVisible();

        // Unmodified Backspace closes the Harmony Flute Wheel cleanly.
        await pressShortcut(page, "Backspace");
        await expect(wheel).toBeHidden();
        await expect(page.locator("html")).not.toHaveAttribute("data-flute-wheel", "open");
        expect(errors).toEqual([]);
      },
    );
  },
);
