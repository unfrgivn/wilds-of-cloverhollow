import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function openFieldTreasures(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
}

test.describe(
  "Milestone 391: Field Treasures Hub Digit1-Digit9 Instant Launch & OS-Modifier Safety",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ignores Control+Digit1, opens 1st album via Digit1, Backspace returns, Digit2 opens 2nd",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=woods");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);

      await openFieldTreasures(page);

      const treasuresCard = page.locator(".journal-treasures-card");
      const chronicleCard = page.locator(".journal-chronicle-card");
      const skillBookCard = page.locator(".journal-skill-book-card");

      // Confirm the 1st and 2nd visible shelf launchers on qa=woods are Quests & Skills.
      const visibleLaunchers = await page.evaluate(() => {
        const shelf = document.querySelector<HTMLElement>(".journal-treasures-shelf");
        if (shelf === null) return [];
        return [...shelf.querySelectorAll<HTMLButtonElement>("button")]
          .filter((btn) => !btn.hidden && !btn.disabled)
          .map((btn) => btn.className);
      });
      expect(visibleLaunchers.length).toBeGreaterThanOrEqual(2);
      expect(visibleLaunchers[0]).toContain("journal-chronicle-btn");
      expect(visibleLaunchers[1]).toContain("journal-skill-book-btn");

      // 1. OS-modifier Control+Digit1 and Control+[ must NOT launch an album or hijack focus.
      await page.keyboard.press("Control+Digit1");
      await step(page, 1);
      await expect(treasuresCard).toBeVisible();
      await expect(chronicleCard).toBeHidden();

      await page.keyboard.press("Control+BracketLeft");
      await step(page, 1);
      await expect(treasuresCard).toBeVisible();
      await expect(chronicleCard).toBeHidden();

      // 2. Real unmodified Digit1 immediately opens the 1st visible shelf album (Valley Chronicle).
      await page.keyboard.press("Digit1");
      await step(page, 1);
      await expect(chronicleCard).toBeVisible();
      await expect(treasuresCard).toBeHidden();

      // 3. Real unmodified Backspace returns cleanly to Field Treasures Hub.
      await page.keyboard.press("Backspace");
      await step(page, 1);
      await expect(chronicleCard).toBeHidden();
      await expect(treasuresCard).toBeVisible();

      // 4. Real unmodified Digit2 immediately opens the 2nd visible shelf album (Party Skill Book).
      await page.keyboard.press("Digit2");
      await step(page, 1);
      await expect(skillBookCard).toBeVisible();
      await expect(treasuresCard).toBeHidden();

      // Clean dismissal back to Field Treasures and then Journal.
      await page.keyboard.press("Backspace");
      await step(page, 1);
      await expect(skillBookCard).toBeHidden();
      await expect(treasuresCard).toBeVisible();

      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(treasuresCard).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
