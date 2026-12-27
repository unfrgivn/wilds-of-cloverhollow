import { expect, test, type Page } from "@playwright/test";
import { boot, pageErrors, start, step, tap } from "./helpers";

async function openOptions(page: Page): Promise<void> {
  await start(page, "plaza");
  await tap(page, "j");
  await page.locator(".journal-options-tab").click();
}

test("the guide can be turned off and on again from the options @smoke", async ({ page }) => {
  await openOptions(page);
  const option = page.locator(".journal-option-wayfinder");
  await option.click();
  await expect(option).toHaveText("off");
  await page.keyboard.press("Escape");
  await step(page, 2);
  await expect(page.locator(".guide")).toBeHidden();
  await tap(page, "j");
  await page.locator(".journal-options-tab").click();
  await option.click();
  await page.keyboard.press("Escape");
  await step(page, 2);
  await expect(page.locator(".guide")).toBeVisible();
});

test("settings are kept for the next visit", async ({ page }) => {
  await start(page, "plaza");
  await page.evaluate(() => {
    const settings = window.__cloverhollow?.settings;
    settings?.setReducedMotion(true);
    settings?.setTextSpeed("brisk");
    settings?.setKeyHints(false);
    settings?.setGentleTiming(true);
  });
  await boot(page);
  expect(await page.evaluate(() => {
    const settings = window.__cloverhollow?.settings;
    return [settings?.reducedMotion(), settings?.textSpeed(), settings?.keyHints(),
      settings?.gentleTiming()];
  })).toEqual([true, "brisk", false, true]);
});

test("the system's reduced motion preference snaps the cutscene bars in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "new-game");
  await page.evaluate(() => window.__cloverhollow?.cutscene?.play("dawn-wakeup"));
  await step(page, 1);
  expect(await page.evaluate(() =>
    window.__cloverhollow?.renderInfo().cutscene?.letterboxPx)).toBe(24);
});

test("photo mode hides the HUD and takes a postcard", async ({ page }) => {
  const errors = pageErrors(page);
  await start(page, "plaza");
  await tap(page, "p");
  expect(await page.evaluate(() => window.__cloverhollow?.settings.photoMode())).toBe(true);
  await expect(page.locator(".guide")).toBeHidden();
  const postcard = await page.evaluate(async () =>
    (await window.__cloverhollow?.settings.snapPostcard({ download: false })) !== null);
  expect(postcard).toBe(true);
  await tap(page, "Escape");
  expect(await page.evaluate(() => window.__cloverhollow?.settings.photoMode())).toBe(false);
  expect(errors).toEqual([]);
});

test("menus are announced as dialogs and buttons have names", async ({ page }) => {
  await openOptions(page);
  await expect(page.getByRole("dialog").first()).toBeVisible();
  const unnamed = await page.locator("button:visible").evaluateAll((buttons) =>
    buttons.filter((button) =>
      (button.getAttribute("aria-label") ?? button.textContent ?? "").trim() === "")
      .map((button) => button.className));
  expect(unnamed).toEqual([]);
});
