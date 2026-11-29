import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page, key = "z"): Promise<void> {
  await page.keyboard.press(key);
  await step(page, 2);
}

test.describe("Milestone 373: Overworld Dialogue Instant Digit1-Digit6 Picking (E19CQ)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Digit1-Digit6 ignores mid-typewriter text and instantly picks revealed dialogue choices",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");

      // Walk downstairs to kitchen and approach Mom for her 2-choice breakfast dialogue.
      await hold(page, "ArrowUp", 30);
      await step(page, 40);
      await walk(page, "x", 615);
      await walk(page, "y", 590);
      await expect(page.locator(".sticker-prompt")).toBeVisible();

      // Start dialogue; text is still typing out (choices hidden -> count 0).
      await press(page);
      await expect(page.locator(".sticker-speaker")).toHaveText("MOM", { useInnerText: true });
      const midReveal = await readState(page);
      expect(midReveal.dialogue).not.toBeNull();
      expect(midReveal.dialogue?.revealed ?? 0).toBeLessThan(
        midReveal.dialogue?.text.length ?? 0,
      );
      await expect(page.locator(".sticker-choice")).toHaveCount(0);

      // Pressing Digit1 / Digit2 mid-typewriter must NOT prematurely pick a choice.
      await page.keyboard.press("Digit1");
      await step(page, 2);
      await page.keyboard.press("Digit2");
      await step(page, 2);
      const stillRevealing = await readState(page);
      expect(stillRevealing.dialogue?.text).toBe(
        "Morning, sleepyhead! Blueberry pancakes are almost ready.",
      );
      await expect(page.locator(".sticker-choice")).toHaveCount(0);

      // Finish revealing the line so the 2 choices appear (choice 0 selected by default).
      await press(page);
      await expect(page.locator(".sticker-choice")).toHaveText([
        "Eat a pancake",
        "Give Mom a hug",
      ]);
      await expect(page.locator(".sticker-choice").nth(0)).toHaveAttribute("aria-selected", "true");

      // Pressing unmodified Digit2 immediately picks "Give Mom a hug" without arrows or clicks.
      await page.keyboard.press("Digit2");
      await step(page, 2);
      const afterPick = await readState(page);
      expect(afterPick.dialogue?.text).toBe("Aww. Now eat up, sweetie.");

      expect(pageErrors).toEqual([]);
    },
  );
});
