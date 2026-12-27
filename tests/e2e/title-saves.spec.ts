import { expect, test, type Page } from "@playwright/test";
import {
  boot, hold, pageErrors, readState, ready, step, tap, throughDoor,
} from "./helpers";

const title = (page: Page): Promise<string | null | undefined> =>
  page.evaluate(() => window.__cloverhollow?.boot.title());

const saved = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => window.__cloverhollow?.save.last() !== null);

async function newGame(page: Page): Promise<void> {
  await boot(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBeNull();
  await page.evaluate(() => window.__cloverhollow?.pause());
}

/** A new game walked downstairs, which saves it in the kitchen. */
async function toKitchen(page: Page): Promise<void> {
  await newGame(page);
  await hold(page, "x", 40); // Holding cancel skips the waking-up scene.
  await throughDoor(page, "ArrowUp", "kitchen");
  await saved(page);
}

test("a first visit offers only New game, which wakes Fae in her bedroom @smoke", async ({
  page,
}) => {
  const errors = pageErrors(page);
  await boot(page);
  await expect(page.locator(".title-option-label")).toHaveText(["New game"]);
  expect(await title(page)).toBe("fresh");
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBeNull();
  expect((await readState(page)).area).toBe("bedroom");
  expect(errors).toEqual([]);
});

test("Continue returns to the exact saved game", async ({ page }) => {
  await toKitchen(page);
  const hash = await page.evaluate(() => window.__cloverhollow?.save.last()?.hash);
  await boot(page);
  await expect(page.locator(".title-option-label")).toHaveText(["Continue", "New game"]);
  await expect(page.locator(".title-option-detail")).toHaveText("Kitchen · 0 stickers");
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBeNull();
  expect((await readState(page)).area).toBe("kitchen");
  expect(await page.evaluate(() => window.__cloverhollow?.save.loaded()?.hash)).toBe(hash);
});

test("New game over a save asks first, and No keeps the save", async ({ page }) => {
  await toKitchen(page);
  await boot(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBe("confirm");
  await page.keyboard.press("Escape");
  await expect.poll(() => title(page)).toBe("continue");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBe("confirm");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect.poll(() => title(page)).toBeNull();
  expect((await readState(page)).area).toBe("bedroom");
});

test("three bookmarks hold separate games", async ({ page }) => {
  await toKitchen(page);
  await boot(page);
  await page.locator(".title-bookmarks-btn").click();
  const card = (slot: number) => page.locator(`.save-bookmark-card[data-slot="${slot}"]`);
  await expect(card(1).locator(".save-bookmark-area")).toHaveText("Kitchen");
  await expect(card(2).locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
  await expect(card(3).locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
  await card(2).locator('[data-action="start-fresh"]').click();
  await expect.poll(() => title(page)).toBeNull();
  await step(page, 1);
  expect((await readState(page)).area).toBe("bedroom");

  await boot(page);
  await page.locator(".title-bookmarks-btn").click();
  await card(1).locator('[data-action="play"]').click();
  await expect.poll(() => title(page)).toBeNull();
  await step(page, 1);
  expect((await readState(page)).area).toBe("kitchen");
});

test("a QA link boots a named save, and an unknown one says so", async ({ page }) => {
  await page.goto("./?no-render&qa=jordan");
  await ready(page);
  await expect(page.locator(".qa-badge")).toBeVisible();
  expect((await readState(page)).area).not.toBe("bedroom");
  await page.goto("./?no-render&qa=nowhere");
  await expect(page.locator(".qa-error")).toContainText("Known saves");
});

test("the journal saves a backup the game can read back", async ({ page }) => {
  await toKitchen(page);
  const backup = await page.evaluate(() => window.__cloverhollow?.save.exportBackup?.() ?? "");
  await tap(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  const ok = await page.evaluate(async (raw) =>
    await window.__cloverhollow?.save.importBackup?.(raw), backup);
  expect(ok).toBe(true);
  expect(await page.evaluate(async () =>
    await window.__cloverhollow?.save.importBackup?.("{}"))).toBe(false);
});
