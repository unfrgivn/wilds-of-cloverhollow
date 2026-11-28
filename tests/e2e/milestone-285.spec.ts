import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, step, walk } from "./helpers";
import type { State } from "../../src/core";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<void> {
  const current = await readState(page);
  const nextState = mutate(current);
  const payload = JSON.stringify({ version: 10, state: nextState });
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok, "v10 importBackup should accept clubhouse decor state").toBe(true);
  await step(page, 2);
}

test.describe("Milestone 285: Decor Picker >=44px Touch Parity & Workbench KeyB Dismissal", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "keeps Decor Picker touch targets >=44px on 874x402 phone & dismisses Workbench with KeyB",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "clubhouse");

      const html = page.locator("html");
      await expect(html).toHaveAttribute("data-touch", "on");

      // Give Fae a couple of arcade prizes so .decor-prize-pill renders alongside .decor-btn.
      await patchState(page, (state) => ({
        ...state,
        coins: 120,
        tickets: 60,
        prizes: ["frog-plush", "cat-plush"],
      }));

      // 1. Open Room Decor Picker with real KeyB on 874x402 touch phone and measure touch heights.
      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();
      await page.evaluate(async () => {
        const modal = document.querySelector(".decor-picker-modal");
        if (modal === null) return;
        await Promise.all(
          modal
            .getAnimations({ subtree: true })
            .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
            .map((anim) => anim.finished.catch(() => undefined)),
        );
      });

      const heights = await page.evaluate(() => {
        const measure = (selector: string): number[] =>
          Array.from(document.querySelectorAll<HTMLElement>(selector)).map((el) =>
            Math.round(el.getBoundingClientRect().height * 10) / 10,
          );
        return {
          close: measure(".decor-close-btn"),
          buttons: measure(".decor-btn"),
          pills: measure(".decor-prize-pill"),
        };
      });

      expect(heights.close.length).toBeGreaterThan(0);
      expect(heights.buttons.length).toBeGreaterThan(0);
      expect(heights.pills.length).toBeGreaterThan(0);
      for (const h of [...heights.close, ...heights.buttons, ...heights.pills]) {
        expect(h, `Decor touch target height ${h}px must be >= 44px`).toBeGreaterThanOrEqual(44);
      }

      // Close Room Decor Picker with real KeyB.
      await page.keyboard.press("KeyB");
      await expect(picker).toBeHidden();
      await step(page, 2);

      // 2. Walk with real keys to front-left garden rail & open Inventor Workbench via KeyZ.
      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await expect(page.locator(".sticker-prompt")).toContainText("LOOK");

      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        const dlg = (await readState(page)).dialogue;
        if (dlg === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();
      await expect(html).toHaveAttribute("data-workbench", "open");

      // Dismiss Inventor Workbench cleanly with real KeyB back to Clubhouse (not Decor Picker!).
      await page.keyboard.press("KeyB");
      await step(page, 2);
      await expect(wb).toBeHidden();
      await expect(picker).toBeHidden();
      await expect(html).not.toHaveAttribute("data-workbench", "open");
      await expect(page).toHaveTitle("Clubhouse · Wilds of Cloverhollow");

      expect(errors).toEqual([]);
    },
  );
});
