import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  resetPaused,
  step,
  walk,
} from "./helpers";
import type { State } from "../../src/core";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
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
  expect(ok, "v10 importBackup should accept workbench state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe(
  "Milestone 246: Garden/Workbench Foley, Overlay Hygiene, Titles & Sunshower Dew",
  () => {
  test.setTimeout(longFlowTimeout);

  test(
    "shows Sunshower Garden Dew pill, updates tab title, hides phone QA pill & plays bespoke foley",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 120,
          calms: { frog: 4, pup: 4 },
          seedPouch: { sunberry: 2 },
          garden: {
            starterClaimed: true,
            beds: [
              { seedId: null, growth: 0, watered: false },
              { seedId: "sunberry", growth: 1, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: "snowdrop-clover", growth: 3, watered: false },
            ],
            blooms: {
              sunberry: 3,
              "mint-leaf": 2,
            },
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

      // 1. Activate Rainbow Sunshower outside and open Magical Garden via real keys.
      await runQaCommands(page, ["weather sunshower"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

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
      await expect(page.locator("html")).toHaveAttribute("data-workbench", "open");

      // 2. Verify browser tab title & Sunshower Garden Dew pill with zero clipping/overlap.
      await expect.poll(() => page.title()).toBe("Magical Garden · Wilds of Cloverhollow");

      const dewPill = page.locator('.workbench-dew-pill[data-weather="sunshower"]');
      await expect(dewPill).toBeVisible();
      await expect(dewPill).toContainText("Rainbow Sunshower");
      await expect(dewPill).toContainText("+1 Garden Dew");

      const dewGeom = await page.evaluate(() => {
        const pill = document.querySelector(".workbench-dew-pill");
        const grid = document.querySelector(".workbench-bed-grid");
        const modal = document.querySelector(".workbench-modal");
        const pr = pill?.getBoundingClientRect();
        const gr = grid?.getBoundingClientRect();
        const mr = modal?.getBoundingClientRect();
        return {
          insideModal:
            pr !== undefined &&
            mr !== undefined &&
            pr.left >= mr.left &&
            pr.right <= mr.right + 1 &&
            pr.top >= mr.top &&
            pr.bottom <= mr.bottom + 1,
          aboveGrid: pr !== undefined && gr !== undefined && pr.bottom <= gr.top + 1,
          noSvgText: pill?.querySelectorAll("svg text").length === 0,
        };
      });
      expect(dewGeom.insideModal).toBe(true);
      expect(dewGeom.aboveGrid).toBe(true);
      expect(dewGeom.noSvgText).toBe(true);

      await captureReview(page, testInfo, "m246-workbench-sunshower-dew-1280");

      // 3. On 874x402 touch phone, .qa-touch-trigger stays hidden while Workbench is open.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await step(page, 2);

      const qaDisplay = await page.evaluate(() => {
        const qaBtn = document.querySelector(".qa-touch-trigger");
        return qaBtn === null ? "missing" : getComputedStyle(qaBtn).display;
      });
      expect(qaDisplay).toBe("none");

      const phoneDewFits = await page.evaluate(() => {
        const pill = document.querySelector(".workbench-dew-pill");
        const modal = document.querySelector(".workbench-modal");
        const pr = pill?.getBoundingClientRect();
        const mr = modal?.getBoundingClientRect();
        return (
          pr !== undefined &&
          mr !== undefined &&
          pr.left >= mr.left &&
          pr.right <= mr.right + 1
        );
      });
      expect(phoneDewFits).toBe(true);

      // Return to desktop viewport and clear touch flag.
      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 2);

      // 4. Plant, water, and craft -> verify bespoke garden-plant, garden-water, workbench-craft.
      await page.locator('[data-wb-plant="0:sunberry"]').click();
      await page.locator('[data-wb-water="0"]').click();
      await page.locator('[data-wb-tab="snacks"]').click();
      await page.locator('[data-wb-craft="starberry-mac"]').click();

      const effects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
      expect(effects).toContain("garden-plant");
      expect(effects).toContain("garden-water");
      expect(effects).toContain("workbench-craft");

      // 5. Dismiss Workbench and reset Cozy Weather cleanly back to "clear".
      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();
      await expect.poll(() => page.title()).toBe("Clubhouse · Wilds of Cloverhollow");

      await runQaCommands(page, ["weather clear"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      expect(errors).toEqual([]);
    },
  );
});
