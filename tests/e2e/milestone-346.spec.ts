import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, openMap, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function recordedEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

test.describe("Milestone 346: Valley Atlas Digit1-Digit4 Instant Filter Switching (E19BZ)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Digit1-Digit4 switch Valley Atlas filters with focus & paper-flip foley on Journal MAP",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      // Unlock Web Audio with a real key press before asserting map filter foley.
      await tapKey(page, "ArrowRight");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");

      await openMap(page);
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");

      const map = page.locator(".journal-map");
      const allBtn = page.locator('.journal-atlas-filter[data-filter="all"]');
      const gemsBtn = page.locator('.journal-atlas-filter[data-filter="gems"]');
      const bossesBtn = page.locator('.journal-atlas-filter[data-filter="bosses"]');
      const busBtn = page.locator('.journal-atlas-filter[data-filter="bus"]');

      await expect(map).toHaveAttribute("data-atlas-filter", "all");
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");

      // Digit2 -> Star Gems filter with focus + paper-flip foley.
      const beforeGems = (await recordedEffects(page)).length;
      await page.keyboard.press("Digit2");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "gems");
      await expect(gemsBtn).toHaveAttribute("aria-pressed", "true");
      await expect(allBtn).toHaveAttribute("aria-pressed", "false");
      await expect(gemsBtn).toBeFocused();
      expect((await recordedEffects(page)).slice(beforeGems)).toContain("paper-flip");

      // Re-pressing Digit2 while already on gems stays on gems without duplicate paper-flip foley.
      const beforeRepeat = (await recordedEffects(page)).length;
      await page.keyboard.press("Digit2");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "gems");
      expect((await recordedEffects(page)).slice(beforeRepeat)).not.toContain("paper-flip");

      // Digit3 -> Uncalmed Bosses filter.
      const beforeBosses = (await recordedEffects(page)).length;
      await page.keyboard.press("Digit3");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "bosses");
      await expect(bossesBtn).toHaveAttribute("aria-pressed", "true");
      await expect(bossesBtn).toBeFocused();
      expect((await recordedEffects(page)).slice(beforeBosses)).toContain("paper-flip");

      // Digit4 -> Star-Line Bus Stops filter.
      const beforeBus = (await recordedEffects(page)).length;
      await page.keyboard.press("Digit4");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "bus");
      await expect(busBtn).toHaveAttribute("aria-pressed", "true");
      await expect(busBtn).toBeFocused();
      expect((await recordedEffects(page)).slice(beforeBus)).toContain("paper-flip");

      // Modified Shift+Digit1 & out-of-range Digit5 must NOT switch active filter.
      await page.keyboard.press("Shift+Digit1");
      await page.keyboard.press("Digit5");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "bus");

      // Digit1 -> returns cleanly to All with paper-flip foley.
      const beforeAll = (await recordedEffects(page)).length;
      await page.keyboard.press("Digit1");
      await step(page, 1);
      await expect(map).toHaveAttribute("data-atlas-filter", "all");
      await expect(allBtn).toHaveAttribute("aria-pressed", "true");
      await expect(allBtn).toBeFocused();
      expect((await recordedEffects(page)).slice(beforeAll)).toContain("paper-flip");

      expect(pageErrors).toEqual([]);
    },
  );
});
