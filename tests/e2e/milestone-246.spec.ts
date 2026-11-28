import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, step, walk } from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0] };
    Object.defineProperty(window, "__gamepadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [{
        mapping: "standard",
        buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
        axes: state.axes,
      }],
    });
  });
}

async function setPad(page: Page, buttons: number[]): Promise<void> {
  await page.evaluate((pressed) => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0];
    state.buttons.fill(false);
    for (const button of pressed) state.buttons[button] = true;
  }, buttons);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, [button]);
  await step(page, 1);
  await setPad(page, []);
  await step(page, 2);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function recordedEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

test.describe("Milestone 246: Workbench Overlay Hygiene, Tab Flipping & Titles", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "suppresses touch QA pill, updates tab titles, and flips tabs via ]/[ and Gamepad RB/LB",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "clubhouse");

      const html = page.locator("html");
      const qaTrigger = page.locator(".qa-touch-trigger");
      await expect(html).toHaveAttribute("data-touch", "on");
      await expect(qaTrigger).toBeVisible();
      await expect(page).toHaveTitle("Clubhouse · Wilds of Cloverhollow");

      // Walk with real keys to the front-left garden rail & open Magical Garden via Z.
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
      const gardenTab = page.locator('[data-wb-tab="garden"]');
      const snacksTab = page.locator('[data-wb-tab="snacks"]');
      const upgradesTab = page.locator('[data-wb-tab="upgrades"]');

      await expect(wb).toBeVisible();
      await expect(html).toHaveAttribute("data-workbench", "open");
      await expect(qaTrigger).toBeHidden();
      await expect(gardenTab).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveTitle("Magical Garden · Wilds of Cloverhollow");

      const suppressed = await page.evaluate(() => {
        const displayOf = (selector: string): string => {
          const el = document.querySelector<HTMLElement>(selector);
          return el === null ? "missing" : window.getComputedStyle(el).display;
        };
        return {
          qaTrigger: displayOf(".qa-touch-trigger"),
          npcChatter: displayOf(".npc-chatter"),
          saveToast: displayOf(".save-toast"),
          hudHints: displayOf(".hud-hints"),
        };
      });
      expect(suppressed).toEqual({
        qaTrigger: "none",
        npcChatter: "none",
        saveToast: "none",
        hudHints: "none",
      });

      // Press real `]` -> flips live from Garden to Craft Snacks with atlas-pin foley & new title.
      const beforeKey = (await recordedEffects(page)).length;
      await page.keyboard.press("BracketRight");
      await step(page, 1);

      await expect(snacksTab).toHaveAttribute("aria-selected", "true");
      await expect(snacksTab).toBeFocused();
      await expect(page).toHaveTitle("Inventor Workbench · Wilds of Cloverhollow");
      expect((await recordedEffects(page)).slice(beforeKey)).toContain("atlas-pin");

      // Press synthetic Gamepad RB (button 5) -> flips to Tool Upgrades with atlas-pin foley.
      const beforeRb = (await recordedEffects(page)).length;
      await pressPad(page, 5);

      await expect(upgradesTab).toHaveAttribute("aria-selected", "true");
      await expect(upgradesTab).toBeFocused();
      await expect(page).toHaveTitle("Inventor Workbench · Wilds of Cloverhollow");
      expect((await recordedEffects(page)).slice(beforeRb)).toContain("atlas-pin");

      // Press synthetic Gamepad LB (button 4) twice -> back to Snacks, then Garden!
      await pressPad(page, 4);
      await expect(snacksTab).toHaveAttribute("aria-selected", "true");
      await expect(snacksTab).toBeFocused();

      await pressPad(page, 4);
      await expect(gardenTab).toHaveAttribute("aria-selected", "true");
      await expect(gardenTab).toBeFocused();
      await expect(page).toHaveTitle("Magical Garden · Wilds of Cloverhollow");

      // Press real `[` -> wraps backward cleanly to Tool Upgrades.
      await page.keyboard.press("BracketLeft");
      await step(page, 1);
      await expect(upgradesTab).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveTitle("Inventor Workbench · Wilds of Cloverhollow");

      // Close cleanly with Escape -> restores .qa-touch-trigger and Clubhouse title.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(wb).toBeHidden();
      await expect(html).not.toHaveAttribute("data-workbench", "open");
      await expect(qaTrigger).toBeVisible();
      await expect(page).toHaveTitle("Clubhouse · Wilds of Cloverhollow");

      expect(errors).toEqual([]);
    },
  );
});
