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

function parseOdds(text: string): { great: number; miss: number; dodge: number } {
  const match = /Great (\d+)% · Miss (\d+)% · Dodge (\d+)%/.exec(text);
  if (match === null) throw new Error(`Unexpected odds text: ${text}`);
  return {
    great: Number(match[1]),
    miss: Number(match[2]),
    dodge: Number(match[3]),
  };
}

test.describe(
  "Milestone 358: 16-Boss Dream Memory Shrine Home/End/PageUp/PageDown Navigation",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "navigates all 16 unlocked bosses via End, PageUp, PageDown, and Home with live odds sync",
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
        const oddsValue = page.locator(".encore-odds-value");
        const bossCards = shrine.locator(".encore-boss-card");
        await expect(shrine).toBeVisible();
        await expect(bossCards).toHaveCount(16);

        // Verify all 16 boss cards are unlocked and Boss #1 (gull, index 0) starts selected.
        for (let idx = 0; idx < 16; idx += 1) {
          await expect(bossCards.nth(idx)).toHaveAttribute("data-unlocked", "true");
        }
        await expect(bossCards.nth(0)).toHaveAttribute("data-encore-boss", "gull");
        await expect(bossCards.nth(0)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Grumpy Gull");
        const gullOdds = parseOdds(await oddsValue.innerText());

        // Modified Control+End must be ignored cleanly.
        await page.keyboard.press("Control+End");
        await expect(bossCards.nth(0)).toHaveAttribute("aria-selected", "true");

        // 1. Real End -> jumps straight to Boss #16 (hooded-kid, index 15) & updates Rematch Odds.
        await page.keyboard.press("End");
        await expect(bossCards.nth(15)).toHaveAttribute("data-encore-boss", "hooded-kid");
        await expect(bossCards.nth(15)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Ancient Tree Finale");
        const focusedEnd = await page.evaluate(
          () => document.activeElement?.getAttribute("data-encore-boss") ?? null,
        );
        expect(focusedEnd).toBe("hooded-kid");
        const finaleOdds = parseOdds(await oddsValue.innerText());
        expect(finaleOdds.dodge).toBeLessThan(gullOdds.dodge);

        // 2. Real PageUp -> steps up 2 full rows (15 -> 9: Millkeeper Bram).
        await page.keyboard.press("PageUp");
        await expect(bossCards.nth(9)).toHaveAttribute("data-encore-boss", "mill-keeper");
        await expect(bossCards.nth(9)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Millkeeper Bram");
        const focusedPageUp = await page.evaluate(
          () => document.activeElement?.getAttribute("data-encore-boss") ?? null,
        );
        expect(focusedPageUp).toBe("mill-keeper");

        // 3. Real PageDown -> steps down 2 full rows (9 -> 15: Ancient Tree Finale).
        await page.keyboard.press("PageDown");
        await expect(bossCards.nth(15)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Ancient Tree Finale");
        expect(parseOdds(await oddsValue.innerText())).toEqual(finaleOdds);

        // 4. Real Home -> jumps straight back to Boss #1 (gull, index 0), resets roster scroll.
        await page.keyboard.press("Home");
        await expect(bossCards.nth(0)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Grumpy Gull");
        const homeMetrics = await page.evaluate(() => ({
          focused: document.activeElement?.getAttribute("data-encore-boss") ?? null,
          scrollTop: document.querySelector<HTMLElement>(".encore-roster-pane")?.scrollTop ?? -1,
        }));
        expect(homeMetrics.focused).toBe("gull");
        expect(homeMetrics.scrollTop).toBe(0);
        expect(parseOdds(await oddsValue.innerText())).toEqual(gullOdds);

        // 5. Real PageDown from index 0 -> steps 2 full rows down (0 -> 6: Starey Owl).
        await page.keyboard.press("PageDown");
        await expect(bossCards.nth(6)).toHaveAttribute("data-encore-boss", "moon-owl");
        await expect(bossCards.nth(6)).toHaveAttribute("aria-selected", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Starey Owl");

        // Close cleanly via KeyB with zero page errors.
        await page.keyboard.press("KeyB");
        await expect(shrine).toBeHidden();
        expect(errors).toEqual([]);
      },
    );
  },
);
