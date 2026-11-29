import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";
import type { State } from "../../src/core";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean>,
): Promise<void> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [key, value] of Object.entries(inkVars)) {
        vars[key] = value;
      }
      nextState = { ...nextState, ink: JSON.stringify({ ...inkObj, variablesState: vars }) };
    }
  }
  const payload = JSON.stringify({ version: 10, state: nextState });
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok).toBe(true);
  await step(page, 2);
}

async function focusedSectionIndex(page: Page): Promise<number> {
  return page.evaluate(() => {
    const body = document.querySelector(".decor-picker-body");
    const active = document.activeElement;
    if (body === null || !(active instanceof HTMLButtonElement)) return -1;
    const sections = [...body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !el.hidden,
    );
    return sections.findIndex((sec) => sec.contains(active));
  });
}

test.describe(
  "Milestone 421: Room Decor Picker Digit1-Digit5 Section Jump & PageUp/PageDown (E19DU)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "jumps focus across Decor Picker sections with Digit3/Digit1, guards Ctrl+Digit2 & scrolls",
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
            coins: 220,
            tickets: 95,
            prizes: ["frog-plush", "cat-plush", "pup-plush"],
          }),
          {
            clubhouse_claimed: true,
            rosie_cottage_visited: true,
            barnaby_gift: true,
          },
        );

        // Open Room Decor Picker via real KeyB.
        await page.keyboard.press("KeyB");
        const picker = page.locator('[data-decor-picker="open"]');
        await expect(picker).toBeVisible();
        await expect(picker.locator(".decor-picker-body > .decor-section")).toHaveCount(5);

        // 1. Real Digit3 jumps focus directly into a button inside the 3rd section (Shelf).
        await page.keyboard.press("Digit3");
        await expect.poll(() => focusedSectionIndex(page)).toBe(2);

        // 2. Real Digit1 jumps focus directly back into a button inside the 1st section (Swatches).
        await page.keyboard.press("Digit1");
        await expect.poll(() => focusedSectionIndex(page)).toBe(0);

        // 3. Control+Digit2 must NOT move focus (OS-modifier safe).
        await page.keyboard.press("Control+Digit2");
        await step(page, 1);
        expect(await focusedSectionIndex(page)).toBe(0);

        // 4. Real Digit4 jumps focus directly into the 4th section (Room Keepsakes & Music).
        await page.keyboard.press("Digit4");
        await expect.poll(() => focusedSectionIndex(page)).toBe(3);

        // 5. Real PageDown on desktop executes cleanly without errors.
        await page.keyboard.press("PageDown");
        await page.keyboard.press("PageUp");

        // 6. On phone landscape (874x402), body overflows and PageDown/PageUp scrolls cleanly.
        await page.setViewportSize({ width: 874, height: 402 });
        await expect(picker).toBeVisible();
        const metrics = await page.evaluate(() => {
          const body = document.querySelector<HTMLElement>(".decor-picker-body");
          if (body === null) return { scrollHeight: 0, clientHeight: 0 };
          body.scrollTop = 0;
          return { scrollHeight: body.scrollHeight, clientHeight: body.clientHeight };
        });
        expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

        await page.keyboard.press("PageDown");
        const afterDown = await page.evaluate(
          () => document.querySelector<HTMLElement>(".decor-picker-body")?.scrollTop ?? 0,
        );
        expect(afterDown).toBeGreaterThan(0);

        await page.keyboard.press("PageUp");
        const afterUp = await page.evaluate(
          () => document.querySelector<HTMLElement>(".decor-picker-body")?.scrollTop ?? 0,
        );
        expect(afterUp).toBeLessThan(afterDown);

        await page.keyboard.press("Escape");
        await expect(picker).toBeHidden();
        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
