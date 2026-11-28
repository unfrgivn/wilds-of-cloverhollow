import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";
import type { State } from "../../src/core";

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
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 3);
  return readState(page);
}

test.describe("Milestone 250: Charm Pins Keyboard/ARIA & Vitals Overlay Hygiene (E19AB)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "steps Charm Pins filters with [/], navigates focus with Arrows/Home/End, and closes with X",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      await page.keyboard.press("b");
      await step(page, 1);

      const pinsCard = page.locator(".journal-pins-card");
      await expect(pinsCard).toBeVisible();
      await expect(page.locator(".journal-pins-pp")).toHaveAttribute("aria-live", "polite");
      await expect(page.locator(".journal-pins-count")).toHaveAttribute("aria-live", "polite");

      const filterAll = page.locator('[data-pins-filter="all"]');
      const filterOwned = page.locator('[data-pins-filter="owned"]');
      const filterShop = page.locator('[data-pins-filter="shop"]');
      await expect(filterAll).toHaveAttribute("aria-pressed", "true");

      // Step filters forward via real ']' -> All -> Owned -> Shop -> All, focusing each button.
      await page.keyboard.press("]");
      await step(page, 1);
      await expect(filterOwned).toHaveAttribute("aria-pressed", "true");
      await expect(filterOwned).toBeFocused();

      await page.keyboard.press("]");
      await step(page, 1);
      await expect(filterShop).toHaveAttribute("aria-pressed", "true");
      await expect(filterShop).toBeFocused();

      await page.keyboard.press("]");
      await step(page, 1);
      await expect(filterAll).toHaveAttribute("aria-pressed", "true");
      await expect(filterAll).toBeFocused();

      // Step backward via real '[' -> All -> Shop -> All with ']' back to All.
      await page.keyboard.press("[");
      await step(page, 1);
      await expect(filterShop).toHaveAttribute("aria-pressed", "true");
      await expect(filterShop).toBeFocused();

      await page.keyboard.press("]");
      await step(page, 1);
      await expect(filterAll).toHaveAttribute("aria-pressed", "true");
      await expect(filterAll).toBeFocused();

      // Move real keyboard focus across visible pin buttons via ArrowDown/ArrowRight/End/Home.
      const focusSnapshot = async (): Promise<{ tag: string; cls: string; filter: string }> =>
        page.evaluate(() => {
          const el = document.activeElement;
          return {
            tag: el?.tagName ?? "",
            cls: el instanceof HTMLElement ? el.className : "",
            filter: el?.getAttribute("data-pins-filter") ?? "",
          };
        });

      await page.keyboard.press("ArrowDown");
      await step(page, 1);
      expect((await focusSnapshot()).filter).toBe("owned");

      await page.keyboard.press("ArrowRight");
      await step(page, 1);
      expect((await focusSnapshot()).filter).toBe("shop");

      await page.keyboard.press("ArrowRight");
      await step(page, 1);
      const pinActionFocus = await focusSnapshot();
      expect(pinActionFocus.tag).toBe("BUTTON");
      expect(pinActionFocus.cls).toContain("journal-pin-action");

      await page.keyboard.press("End");
      await step(page, 1);
      expect((await focusSnapshot()).cls).toContain("journal-pins-close");

      await page.keyboard.press("Home");
      await step(page, 1);
      expect((await focusSnapshot()).filter).toBe("all");

      // Press real 'x' -> closes Backpack Charm Pins cleanly back to Journal.
      await page.keyboard.press("x");
      await step(page, 1);
      await expect(pinsCard).toBeHidden();
      await expect(page.locator(".journal-book")).toBeVisible();

      expect(errors).toEqual([]);
    },
  );

  test(
    "suppresses .overworld-vitals and .overworld-heal-toast under Workbench & overlay flags",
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
          life: 2,
          magic: 1,
          coins: 80,
          garden: {
            starterClaimed: true,
            beds: [
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: {},
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          has_chest: true,
        },
      );

      const vitals = page.locator(".overworld-vitals");
      const healToast = page.locator(".overworld-heal-toast");
      await expect(vitals).toBeVisible();
      await expect(vitals).toHaveAttribute("data-life", "2/5");

      // Rest at clubhouse-beanbag (790, 470) to display real .overworld-heal-toast.
      await walk(page, "x", 790);
      await walk(page, "y", 470);
      await tapKey(page, "Enter");
      await expect(vitals).toHaveAttribute("data-life", "5/5");
      await expect(healToast).toBeVisible();

      // Defensive CSS suppression under Cutscene & Travel Vignette hides both immediately.
      for (const flag of ["cutscene", "travelVignette"] as const) {
        await page.evaluate((key) => {
          document.documentElement.dataset[key] = "open";
        }, flag);
        const styles = await page.evaluate(() => {
          const v = document.querySelector<HTMLElement>(".overworld-vitals");
          const t = document.querySelector<HTMLElement>(".overworld-heal-toast");
          return {
            vitalsDisplay: v === null ? "missing" : getComputedStyle(v).display,
            toastDisplay: t === null ? "missing" : getComputedStyle(t).display,
          };
        });
        expect(styles, `overlay ${flag} must hide vitals & heal toast`).toEqual({
          vitalsDisplay: "none",
          toastDisplay: "none",
        });
        await page.evaluate((key) => {
          delete document.documentElement.dataset[key];
        }, flag);
      }

      // Open real Inventor Workbench via keyboard -> both .overworld-vitals & toast stay hidden.
      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        const dlg = (await readState(page)).dialogue;
        if (dlg === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-workbench", "open");
      await expect(vitals).toBeHidden();
      await expect(healToast).toBeHidden();

      // Close Workbench -> .overworld-vitals returns cleanly in free overworld roaming.
      await page.keyboard.press("Escape");
      await step(page, 2);
      await expect(wb).toBeHidden();
      await expect(vitals).toBeVisible();

      expect(errors).toEqual([]);
    },
  );
});
