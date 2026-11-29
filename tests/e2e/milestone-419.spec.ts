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

test.describe(
  "Milestone 419: Dream Memory Shrine 1-Key Star Presets & Fullscreen Map KeyI Inspector (E19DT)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "toggles all 3 Star Challenge modifiers with KeyC and clears all with Digit0 in Shrine",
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
        const activePills = page.locator('[data-encore-modifier][aria-checked="true"]');
        const boostedFeelings = page.locator(".encore-tactic-chip.is-feeling.is-boosted");
        const blockedTreats = page.locator(".encore-tactic-chip.is-treat.is-blocked");
        await expect(shrine).toBeVisible();

        // Step to Mr. Pip (arcade-keeper) so Pure Heart's scout strip changes are visible.
        await page.keyboard.press("ArrowRight");
        await expect(page.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(activePills).toHaveCount(0);
        await expect(boostedFeelings).toHaveCount(0);
        await expect(blockedTreats).toHaveCount(0);

        // 1. Real KeyC turns ON all 3 Star Challenge modifiers & updates Pure Heart tactical strip.
        await page.keyboard.press("KeyC");
        await expect(activePills).toHaveCount(3);
        await expect(boostedFeelings).toHaveCount(3);
        await expect(blockedTreats).toHaveCount(1);

        // 2. Real Digit0 clears all 3 back to 0/3 Standard Practice cleanly.
        await page.keyboard.press("Digit0");
        await expect(activePills).toHaveCount(0);
        await expect(boostedFeelings).toHaveCount(0);
        await expect(blockedTreats).toHaveCount(0);

        // 3. Pressing KeyC twice toggles 0 -> 3 -> 0 cleanly.
        await page.keyboard.press("KeyC");
        await expect(activePills).toHaveCount(3);
        await expect(boostedFeelings).toHaveCount(3);
        await page.keyboard.press("KeyC");
        await expect(activePills).toHaveCount(0);
        await expect(boostedFeelings).toHaveCount(0);

        await page.keyboard.press("Escape");
        await expect(shrine).toBeHidden();
        expect(errors).toEqual([]);
      },
    );

    test(
      "collapses and expands the Fullscreen Valley Map Inspector Drawer via KeyI",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal (J) -> MAP tab -> Fullscreen Valley Map (KeyF).
        await tapKey(page, "j");
        const journal = page.locator(".journal-book");
        await expect(journal).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(journal).toHaveAttribute("data-journal-page", "map");

        await page.keyboard.press("KeyF");
        const overlay = page.locator(".map-fs-overlay");
        const inspector = page.locator(".map-fs-inspector");
        const toggleBtn = page.locator(".map-fs-inspector-toggle");
        const body = page.locator(".map-fs-inspector-body");
        await expect(overlay).toBeVisible();
        await expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
        await expect(body).toBeVisible();

        // 1. Real KeyI collapses the Inspector Drawer cleanly.
        await page.keyboard.press("KeyI");
        await expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
        await expect(inspector).toHaveClass(/is-collapsed/);
        await expect(body).toBeHidden();

        // 2. Real KeyI again expands the Inspector Drawer cleanly.
        await page.keyboard.press("KeyI");
        await expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
        await expect(inspector).not.toHaveClass(/is-collapsed/);
        await expect(body).toBeVisible();

        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden();
        await expect(journal).toBeVisible();
        expect(errors).toEqual([]);
      },
    );
  },
);
