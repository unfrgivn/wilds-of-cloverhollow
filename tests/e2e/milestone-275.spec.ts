import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, walk } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function advanceDialogueLive(page: Page): Promise<void> {
  await expect
    .poll(async () => (await readState(page)).dialogue !== null, { timeout: 3000 })
    .toBe(true);
  for (let stepIdx = 0; stepIdx < 50; stepIdx += 1) {
    if ((await readState(page)).dialogue === null) break;
    await page.keyboard.press("KeyZ");
    await page.waitForTimeout(95);
  }
  await expect
    .poll(async () => (await readState(page)).dialogue === null, { timeout: 4000 })
    .toBe(true);
}

test.describe("Milestone 275: Discovery Card Document Title, Dismiss Foley & ARIA", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "updates document.title live, exposes aria-describedby, and plays card-close on dismiss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.removeItem(key);
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      // Walk up to Sue on Bubblegum Bay's pier and recruit her live to unlock Dual-Friend Combos.
      await resetPaused(page, "bay");
      await expect(page).toHaveTitle("Bubblegum Bay · Wilds of Cloverhollow");
      await walk(page, "x", 900);
      await walk(page, "y", 300);
      await walk(page, "x", 1400);
      await walk(page, "y", 280);
      await page.evaluate(() => {
        window.__cloverhollow?.settings.setTextSpeed("instant");
        window.__cloverhollow?.resume();
      });
      await page.keyboard.down("ArrowUp");
      await page.waitForTimeout(60);
      await page.keyboard.up("ArrowUp");
      await page.keyboard.press("KeyZ");
      await advanceDialogueLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="dual-combos"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");

      // Live celebratory tab title and WCAG dialog ARIA attributes.
      await expect(page).toHaveTitle("New Discovery: Dual-Friend Combos · Wilds of Cloverhollow");
      await expect(card).toHaveAttribute("role", "dialog");
      await expect(card).toHaveAttribute("aria-modal", "true");
      await expect(card).toHaveAttribute("aria-labelledby", "discovery-card-title");
      await expect(card).toHaveAttribute("aria-describedby", "discovery-card-desc");
      await expect(card.locator("#discovery-card-title")).toHaveText("Dual-Friend Combos");
      await expect(card.locator("#discovery-card-desc")).toContainText("Sparkle");

      // Record baseline card-close count before dismissing with real Enter key press.
      const beforeCloseCount = await page.evaluate(
        () =>
          (window.__cloverhollow?.sound.effects() ?? []).filter((e) => e === "card-close").length,
      );

      await page.keyboard.press("Enter");
      await expect(card).toBeHidden({ timeout: 3000 });
      expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();

      // Dismissing recorded tactile card-close foley and restored the live area document.title.
      const afterCloseCount = await page.evaluate(
        () =>
          (window.__cloverhollow?.sound.effects() ?? []).filter((e) => e === "card-close").length,
      );
      expect(afterCloseCount).toBe(beforeCloseCount + 1);
      await expect(page).toHaveTitle("Bubblegum Bay · Wilds of Cloverhollow");

      expect(errors).toEqual([]);
    },
  );
});
