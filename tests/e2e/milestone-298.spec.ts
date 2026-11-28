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

test.describe("Milestone 298: Dream Memory Shrine KeyB / [/] / aria-atomic Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "exposes aria-atomic, cycles Star Challenges with [/], and closes via KeyB",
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
      await expect(page.locator("html")).toHaveAttribute("data-encore-shrine", "open");

      // Verify VoiceOver aria-atomic="true" live-region parity on preview & battle banner.
      await expect(page.locator(".encore-reward-preview")).toHaveAttribute("aria-live", "polite");
      await expect(page.locator(".encore-reward-preview")).toHaveAttribute("aria-atomic", "true");
      await expect(page.locator(".encore-battle-banner")).toHaveAttribute("aria-live", "polite");
      await expect(page.locator(".encore-battle-banner")).toHaveAttribute("aria-atomic", "true");

      const briskPill = page.locator('[data-encore-modifier="brisk-breeze"]');
      const windupPill = page.locator('[data-encore-modifier="windup-surge"]');
      await expect(briskPill).toHaveAttribute("aria-checked", "false");
      await expect(windupPill).toHaveAttribute("aria-checked", "false");

      // Press real "]" (BracketRight) to cycle forward -> toggles Wind-Up Surge on.
      await page.keyboard.press("]");
      await expect(windupPill).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(".encore-reward-coins")).toContainText("+25 coins");
      await expect(page.locator(".encore-reward-stars")).toContainText("1-Star Challenge");

      // Press real "[" (BracketLeft) to cycle back -> toggles Brisk Breeze on.
      await page.keyboard.press("[");
      await expect(briskPill).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(".encore-reward-coins")).toContainText("+35 coins");
      await expect(page.locator(".encore-reward-stars")).toContainText("2-Star Challenge");

      // Cycle back cleanly with "]" and "[" to confirm toggle-off parity.
      await page.keyboard.press("]");
      await expect(windupPill).toHaveAttribute("aria-checked", "false");
      await page.keyboard.press("[");
      await expect(briskPill).toHaveAttribute("aria-checked", "false");
      await expect(page.locator(".encore-reward-coins")).toContainText("+15 coins");
      await expect(page.locator(".encore-reward-stars")).toContainText("Cozy Rematch");

      // Press real KeyB to dismiss Dream Memory Shrine cleanly back to Sanctuary.
      await page.keyboard.press("KeyB");
      await expect(shrine).toBeHidden();
      await expect(page.locator("html")).not.toHaveAttribute("data-encore-shrine", "open");
      const afterClose = await readState(page);
      expect(afterClose.area).toBe("sanctuary");
      expect(afterClose.battle).toBeNull();
      expect(errors).toEqual([]);
    },
  );
});
