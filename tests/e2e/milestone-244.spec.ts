import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, step, walk } from "./helpers";

async function waitForArea(page: Page, areaId: string, maxSteps = 90): Promise<void> {
  for (let i = 0; i < maxSteps; i += 1) {
    const state = await readState(page);
    if (state.area === areaId && state.transition === null) return;
    await step(page, 1);
  }
  const finalState = await readState(page);
  throw new Error(`Expected area ${areaId}, ended in ${finalState.area}`);
}

test.describe("Milestone 244: Phone Area-Banner / QA-Touch-Trigger Hygiene", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "hides .qa-touch-trigger under data-banner=\"open\" on Plaza arrival, then restores it",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      const html = page.locator("html");
      const banner = page.locator(".area-banner");
      const trigger = page.locator(".qa-touch-trigger");

      await expect(html).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "kitchen");

      // Resting in Kitchen: no banner open, .qa-touch-trigger is visible.
      await expect(banner).toBeHidden();
      await expect(html).not.toHaveAttribute("data-banner", "open");
      await expect(trigger).toBeVisible();

      // Walk out Kitchen's front door into Town Plaza to trigger genuine Area Arrival Banner.
      await walk(page, "y", 560);
      await walk(page, "x", 1045);
      await waitForArea(page, "plaza");
      await step(page, 24);

      await expect(banner).toBeVisible();
      await expect(banner.locator(".area-banner-title")).toHaveText("Town plaza");
      await expect(html).toHaveAttribute("data-banner", "open");
      await expect(trigger).toBeHidden();

      // Step past the 150-tick Area Arrival Banner duration so it fades out cleanly.
      await step(page, 140);

      await expect(banner).toBeHidden();
      const bannerDataset = await page.evaluate(() => document.documentElement.dataset.banner);
      expect(bannerDataset).toBeUndefined();
      await expect(trigger).toBeVisible();

      expect(errors).toEqual([]);
    },
  );
});
