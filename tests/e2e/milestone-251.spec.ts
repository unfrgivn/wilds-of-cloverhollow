import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";
import type { State } from "../../src/core";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function soundEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

test.describe("Milestone 251: Touch >= 44 px Vitals/Camp & Charm Pins Filter Foley (E19AC)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders >= 44 px touch targets on overworld vitals, camp buttons, and treat pills at 874x402",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");

      await patchState(page, (state) => ({
        ...state,
        life: 3,
        magic: 2,
        snacks: 2,
        treats: { "orchard-apple": 2, "fish-cracker": 1 },
      }));

      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

      const vitals = page.locator(".overworld-vitals");
      await expect(vitals).toBeVisible();
      const vitalsBox = await vitals.boundingBox();
      expect(vitalsBox, "overworld-vitals must have a bounding box").not.toBeNull();
      expect(vitalsBox?.height ?? 0).toBeGreaterThanOrEqual(44);

      const toast = page.locator(".overworld-heal-toast");
      await expect(toast).toHaveAttribute("aria-live", "polite");
      await expect(toast).toHaveAttribute("aria-atomic", "true");

      // Tap .overworld-vitals (or open Journal) to inspect Camp buttons and carried Treat pills.
      await vitals.click();
      await step(page, 2);
      await expect(page.locator(".journal-book")).toBeVisible();

      const recoverBtn = page.locator('.journal-camp-btn[data-camp="recover"]');
      const snackBtn = page.locator('.journal-camp-btn[data-camp="snack"]');
      await expect(recoverBtn).toBeVisible();
      await expect(snackBtn).toBeVisible();

      const recoverBox = await recoverBtn.boundingBox();
      const snackBox = await snackBtn.boundingBox();
      expect(recoverBox?.height ?? 0, "Recover touch height").toBeGreaterThanOrEqual(44);
      expect(snackBox?.height ?? 0, "Snack touch height").toBeGreaterThanOrEqual(44);

      const treatPills = page.locator(".journal-treat-pill");
      await expect(treatPills).toHaveCount(2);
      for (let i = 0; i < 2; i += 1) {
        const box = await treatPills.nth(i).boundingBox();
        expect(box?.height ?? 0, `treat pill ${i} touch height`).toBeGreaterThanOrEqual(44);
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "emits paper-flip foley when switching Backpack Charm Pins filters by click or ]/[",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      await page.keyboard.press("b");
      await step(page, 1);
      await expect(page.locator(".journal-pins-card")).toBeVisible();

      const filterAll = page.locator('[data-pins-filter="all"]');
      const filterOwned = page.locator('[data-pins-filter="owned"]');
      const filterShop = page.locator('[data-pins-filter="shop"]');
      await expect(filterAll).toHaveAttribute("aria-pressed", "true");

      // Clicking already-active filter stays silent (no redundant paper-flip).
      const beforeNoop = (await soundEffects(page)).length;
      await filterAll.click();
      await step(page, 1);
      expect((await soundEffects(page)).slice(beforeNoop)).not.toContain("paper-flip");

      // Clicking Owned filter emits paper-flip.
      const beforeOwned = (await soundEffects(page)).length;
      await filterOwned.click();
      await step(page, 1);
      await expect(filterOwned).toHaveAttribute("aria-pressed", "true");
      expect((await soundEffects(page)).slice(beforeOwned)).toContain("paper-flip");

      // Stepping to Shop filter via real ']' key emits paper-flip.
      const beforeShop = (await soundEffects(page)).length;
      await page.keyboard.press("]");
      await step(page, 1);
      await expect(filterShop).toHaveAttribute("aria-pressed", "true");
      expect((await soundEffects(page)).slice(beforeShop)).toContain("paper-flip");

      expect(errors).toEqual([]);
    },
  );
});
