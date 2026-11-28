import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function walkOutKitchenFrontDoorLive(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(120);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await expect
    .poll(async () => (await readState(page)).area, { timeout: 8000 })
    .toBe("plaza");
  await page.keyboard.up("ArrowRight");
}

test.describe("Milestone 275: Discovery Card Document Title, Dismiss Foley & ARIA", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "updates document.title live, exposes aria-describedby, and plays card-close on dismiss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=breakfast");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.removeItem(key);
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await expect(page).toHaveTitle("Kitchen · Wilds of Cloverhollow");

      // Walk out Mom's Kitchen front door live into Cloverhollow Plaza to trigger Cozy Dash.
      await walkOutKitchenFrontDoorLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="dash"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(page.locator("html")).toHaveAttribute("data-discovery", "open");

      // Live celebratory tab title and WCAG dialog ARIA attributes.
      await expect(page).toHaveTitle("New Discovery: Cozy Dash · Wilds of Cloverhollow");
      await expect(card).toHaveAttribute("role", "dialog");
      await expect(card).toHaveAttribute("aria-modal", "true");
      await expect(card).toHaveAttribute("aria-labelledby", "discovery-card-title");
      await expect(card).toHaveAttribute("aria-describedby", "discovery-card-desc");
      await expect(card.locator("#discovery-card-title")).toHaveText("Cozy Dash");
      await expect(card.locator("#discovery-card-desc")).toContainText("Cloverhollow Valley");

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
      await expect(page).toHaveTitle("Town plaza · Wilds of Cloverhollow");

      expect(errors).toEqual([]);
    },
  );
});
