import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe("Milestone 284: Ask Maddie & Guiding Butterfly Playground Isolation (E19AP)", () => {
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
    "swinging clears Ask Maddie & Guiding Butterfly, hides [H] pill, blocks KeyH, restores on exit",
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

      // Warm audio context so sound.effects() captures real foley calls cleanly.
      await page.keyboard.press("Shift");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");

      await resetPaused(page, "playground");
      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
      await step(page, 1);

      const hint = page.locator(".maddie-hint");
      const askPill = page.locator('.hud-hints [data-hint="ask-maddie"]');
      const interactPill = page.locator('.hud-hints [data-hint="interact"]');

      // Walk with real arrow keys beside Cloverhollow Playground's Swing at (535, 445).
      await walkTo(page, 620, 620);
      await walkTo(page, 535, 472);

      await expect(askPill).toBeVisible();
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Swing");

      // Summon Ask Maddie via real KeyH: thought bubble & Guiding Butterfly both activate.
      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      expect((await renderInfo(page)).wayfinder?.active).toBe(true);

      // Hop onto the Swing via real Z: clears butterfly & bubble, hides [H], shows [Z] Pump.
      await tapKey(page, "z", 4);
      const onSwing = await renderInfo(page);
      expect(onSwing.playground.activeKind).toBe("swing");
      expect(onSwing.wayfinder).toBeNull();
      await expect(hint).toBeHidden();
      await expect(askPill).toBeHidden();
      await expect(interactPill).toHaveClass(/is-active/);
      await expect(interactPill.locator(".hud-hint-label")).toHaveText("Pump");

      // Pressing KeyH while swinging must NOT play pet-cat/tool-sparkle or re-summon Maddie.
      const effectsBeforeKeyH = await page.evaluate(
        () => window.__cloverhollow?.sound.effects().length ?? 0,
      );
      await page.keyboard.press("KeyH");
      await step(page, 2);

      const effectsAfterKeyH = await page.evaluate(
        (start) => (window.__cloverhollow?.sound.effects() ?? []).slice(start),
        effectsBeforeKeyH,
      );
      expect(effectsAfterKeyH).not.toContain("pet-cat");
      expect(effectsAfterKeyH).not.toContain("tool-sparkle");
      await expect(hint).toBeHidden();
      expect((await renderInfo(page)).wayfinder).toBeNull();

      // Hop off via real X: restores [H] Ask Maddie pill and lets KeyH summon Maddie again.
      await tapKey(page, "x", 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(askPill).toBeVisible();

      await page.keyboard.press("KeyH");
      await step(page, 1);
      await expect(hint).toBeVisible();
      expect((await renderInfo(page)).wayfinder?.active).toBe(true);

      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
      await step(page, 1);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    },
  );
});
