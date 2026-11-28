import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readState, renderInfo, resetPaused, step,
} from "./helpers";

test.describe("Milestone 270: Playground Key Hints Ribbon Parity & Save Bookmarks Title", () => {
  test.setTimeout(longFlowTimeout);

  async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
    for (let iter = 0; iter < 120; iter += 1) {
      const state = await readState(page);
      if (state.playground?.active !== undefined) return;
      const dx = tx - state.player.x;
      const dy = ty - state.player.y;
      if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;

      const keys: string[] = [];
      if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
      if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));

      for (const key of keys) await page.keyboard.down(key);
      await step(page, ticks);
      for (const key of keys) await page.keyboard.up(key);
    }
  }

  async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
    await page.keyboard.down(key);
    await step(page, 1);
    await page.keyboard.up(key);
    if (waitAfter > 0) await step(page, waitAfter);
  }

  test(
    "Cloverhollow Playground Swing lights up Key Hints [Z] as Swing and updates live to Pump",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "playground");

      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
      await step(page, 1);

      const interactPill = page.locator('.hud-hints [data-hint="interact"]');
      await expect(interactPill).toBeVisible();
      await expect(interactPill).not.toHaveClass(/is-active/);
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Talk");

      // Walk with real arrow keys to the Cloverhollow Playground swing set at (500, 390).
      await walkTo(page, 620, 620);
      await walkTo(page, 500, 418);

      await expect(interactPill).toHaveClass(/is-active/);
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Swing");
      await expect(interactPill).toHaveAttribute("aria-label", "Swing");

      // Press real Z to hop onto the swing -> Key Hints updates live to "Pump".
      await tapKey(page, "z", 4);
      expect((await renderInfo(page)).playground.activeKind).toBe("swing");
      await expect(interactPill).toHaveClass(/is-active/);
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Pump");
      await expect(interactPill).toHaveAttribute("aria-label", "Pump");

      // Press real Z to pump higher, then X to hop off cleanly back to "Swing".
      await tapKey(page, "z", 6);
      expect((await renderInfo(page)).playground.pumps).toBeGreaterThanOrEqual(1);
      await tapKey(page, "x", 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(interactPill).toHaveClass(/is-active/);
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Swing");

      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
      await step(page, 1);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    },
  );

  test(
    "Title Screen 3-Slot Save Bookmarks drawer updates document.title live and restores on close",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await step(page, 1);

      await expect(page).toHaveTitle("Wilds of Cloverhollow");

      const overlay = page.locator(".save-bookmarks-overlay");
      await page.locator(".title-bookmarks-btn").click();
      await expect(overlay).toBeVisible();
      await expect(page).toHaveTitle("Storybook Saves · Wilds of Cloverhollow");

      await page.keyboard.press("Escape");
      await expect(overlay).toBeHidden();
      await expect(page).toHaveTitle("Wilds of Cloverhollow");

      // Opening via KeyB also updates document.title and closing via button restores it.
      await page.keyboard.press("KeyB");
      await expect(overlay).toBeVisible();
      await expect(page).toHaveTitle("Storybook Saves · Wilds of Cloverhollow");

      await page.locator(".save-bookmarks-close").click();
      await expect(overlay).toBeHidden();
      await expect(page).toHaveTitle("Wilds of Cloverhollow");

      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    },
  );
});
