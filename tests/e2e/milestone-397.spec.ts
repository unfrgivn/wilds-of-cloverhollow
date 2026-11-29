import { expect, test, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<State> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const raw = JSON.stringify({ version: 10, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v10 importBackup should accept Milestone 397 clubhouse state").toBe(true);
  await step(page, 3);
  return readState(page);
}

test.describe("Milestone 397: Inventor Workbench OS-Modifier Safety & Home/End Focus Jump", () => {
  test(
    "ignores Control+KeyB/KeyX chords and jumps focus to last/first button with End/Home",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 90,
          garden: {
            starterClaimed: true,
            chaptersSeen: 2,
            beds: [
              { seedId: "sunberry", growth: 1, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: { sunberry: 2 },
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
        },
      );

      // Walk with real keys to Clubhouse Garden rail & open Inventor Workbench via KeyZ.
      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await expect(page.locator(".sticker-prompt")).toContainText("LOOK");

      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();

      // 1. OS/browser chords (Control+KeyB / Control+KeyX) must NOT close the Workbench!
      await page.keyboard.press("Control+KeyB");
      await step(page, 2);
      await expect(wb).toBeVisible();

      await page.keyboard.press("Control+KeyX");
      await step(page, 2);
      await expect(wb).toBeVisible();

      // 2. Real End jumps focus to the last enabled button; real Home jumps back to the first!
      await page.keyboard.press("End");
      await step(page, 1);
      const afterEnd = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".workbench-modal");
        const buttons = modal === null
          ? []
          : Array.from(modal.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const active = document.activeElement;
        return {
          count: buttons.length,
          focusedLast: buttons.length > 1 && active === buttons[buttons.length - 1],
          focusedFirst: buttons.length > 1 && active === buttons[0],
        };
      });
      expect(afterEnd.count).toBeGreaterThan(2);
      expect(afterEnd.focusedLast).toBe(true);
      expect(afterEnd.focusedFirst).toBe(false);

      await page.keyboard.press("Home");
      await step(page, 1);
      const afterHome = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".workbench-modal");
        const buttons = modal === null
          ? []
          : Array.from(modal.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const active = document.activeElement;
        return {
          focusedFirst: buttons.length > 1 && active === buttons[0],
          focusedLast: buttons.length > 1 && active === buttons[buttons.length - 1],
        };
      });
      expect(afterHome.focusedFirst).toBe(true);
      expect(afterHome.focusedLast).toBe(false);

      // 3. Unmodified Escape still closes cleanly.
      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
