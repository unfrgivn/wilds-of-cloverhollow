import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 468: Field Treasures Dream Blessings Chip-Bar Horizontal Keyboard Nav",
  () => {
    test(
      "steps across Dream Blessing chips with ArrowRight/ArrowLeft/Home/End without focus steal",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();

        const card = page.locator(".journal-treasures-card");
        await expect(card).toBeVisible();

        const chips = card.locator("button.journal-blessing-chip:visible");
        const count = await chips.count();
        expect(count).toBeGreaterThanOrEqual(3);

        const firstId = await chips.nth(0).getAttribute("data-blessing");
        const secondId = await chips.nth(1).getAttribute("data-blessing");
        const lastId = await chips.nth(count - 1).getAttribute("data-blessing");
        expect(firstId).toBeTruthy();
        expect(secondId).toBeTruthy();
        expect(lastId).toBeTruthy();
        expect(secondId).not.toBe(firstId);
        expect(lastId).not.toBe(firstId);

        const readFocusedChip = (): Promise<{ isChip: boolean; id: string | null }> =>
          page.evaluate(() => {
            const active = document.activeElement;
            if (!(active instanceof HTMLElement)) return { isChip: false, id: null };
            return {
              isChip: active.classList.contains("journal-blessing-chip"),
              id: active.getAttribute("data-blessing"),
            };
          });

        // Focus first Dream Blessing chip and step with ArrowRight -> 2nd chip (not album shelf!).
        await chips.nth(0).focus();
        expect(await readFocusedChip()).toEqual({ isChip: true, id: firstId });

        await page.keyboard.press("ArrowRight");
        expect(await readFocusedChip()).toEqual({ isChip: true, id: secondId });

        // ArrowLeft steps back to the 1st chip.
        await page.keyboard.press("ArrowLeft");
        expect(await readFocusedChip()).toEqual({ isChip: true, id: firstId });

        // End jumps to the last Dream Blessing chip.
        await page.keyboard.press("End");
        expect(await readFocusedChip()).toEqual({ isChip: true, id: lastId });

        // Home returns to the 1st Dream Blessing chip.
        await page.keyboard.press("Home");
        expect(await readFocusedChip()).toEqual({ isChip: true, id: firstId });

        // Enter toggles the live Dream Blessing Perk Inspector open and closed cleanly.
        const inspector = card.locator(".journal-blessing-inspector");
        await expect(inspector).toBeHidden();
        await page.keyboard.press("Enter");
        await expect(inspector).toBeVisible();
        await expect(inspector).toHaveAttribute("data-blessing", firstId ?? "");
        await expect(chips.nth(0)).toHaveAttribute("aria-pressed", "true");

        await page.keyboard.press("Enter");
        await expect(inspector).toBeHidden();
        await expect(chips.nth(0)).toHaveAttribute("aria-pressed", "false");

        await page.keyboard.press("Escape");
        await expect(card).toBeHidden();
        expect(errors).toEqual([]);
      },
    );
  },
);
