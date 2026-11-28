import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  openHarness,
  readState,
  renderInfo,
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
  expect(ok, "v10 importBackup should accept E8 garden/workbench state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function captureReview(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  if (
    process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" ||
    testInfo.project.name !== "chromium"
  ) {
    return;
  }
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Track E8: Clubhouse Magical Garden & Inventor Workbench", () => {
  test(
    "renders blooming garden beds & workbench, crafts snacks, upgrades tools on desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      // Load 4 blooming biome beds so we verify & screenshot the lush Clubhouse garden deck.
      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 160,
          calms: { frog: 4, pup: 4 },
          garden: {
            beds: [
              { seedId: "sunberry", growth: 2, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: "snowdrop-clover", growth: 3, watered: false },
              { seedId: "starlight-berry", growth: 3, watered: false },
            ],
            blooms: {
              sunberry: 1,
              "mint-leaf": 1,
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

      const info = await renderInfo(page);
      expect(info.area).toBe("clubhouse");
      expect(
        info.drawOrder.filter((d) => d.label.startsWith("clubhouse:garden-bed:")),
      ).toHaveLength(4);
      expect(
        info.drawOrder.some((d) => d.label === "prop:inventor-workbench"),
      ).toBe(true);

      await captureReview(page, testInfo, "e8-clubhouse-blooming-1280");

      // Walk with real keys to the front-left garden rail & open Magical Garden via Z.
      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await expect(page.locator(".sticker-prompt")).toContainText("LOOK");

      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        const dlg = (await readState(page)).dialogue;
        if (dlg === null) break;
        if (dlg.choices.length > 0 && dlg.revealed >= dlg.text.length) {
          await tapKey(page, "KeyZ");
        } else {
          await tapKey(page, "KeyZ");
        }
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();
      await captureReview(page, testInfo, "e8-workbench-garden-1280");

      // Harvest all 4 blooming beds, claim starter seeds, plant Bed 0, and water Bed 0.
      for (const bedIdx of [0, 1, 2, 3]) {
        await page.locator(`[data-wb-harvest="${bedIdx}"]`).click();
      }
      const afterHarvest = await readState(page);
      expect(afterHarvest.garden?.blooms?.sunberry).toBe(3);
      expect(afterHarvest.garden?.blooms?.["mint-leaf"]).toBe(3);
      expect(afterHarvest.garden?.blooms?.["frost-clover"]).toBe(2);
      expect(afterHarvest.garden?.blooms?.["starlight-petal"]).toBe(2);

      await page.locator('[data-wb-action="claim-starter"]').click();
      await page.locator('[data-wb-plant="0:sunberry"]').click();
      await page.locator('[data-wb-water="0"]').click();
      await expect(page.locator('[data-wb-water="0"]')).toBeDisabled();

      // Craft Starberry Mac & Cheese and Fizzy Mint Cocoa on Craft Snacks tab.
      await page.locator('[data-wb-tab="snacks"]').click();
      await page.locator('[data-wb-craft="starberry-mac"]').click();
      await page.locator('[data-wb-craft="fizzy-mint-cocoa"]').click();
      const afterCraft = await readState(page);
      expect(afterCraft.treats?.["starberry-mac"]).toBe(1);
      expect(afterCraft.treats?.["fizzy-mint-cocoa"]).toBe(1);

      // Switch to Tool Upgrades tab, screenshot, and upgrade Prism Lantern & Star-Weave Lasso.
      await page.locator('[data-wb-tab="upgrades"]').click();
      await captureReview(page, testInfo, "e8-workbench-upgrades-1280");

      await page.locator('[data-wb-upgrade="lantern"]').click();
      await page.locator('[data-wb-upgrade="lasso"]').click();
      const afterUpgrade = await readState(page);
      expect(afterUpgrade.toolTiers?.lantern).toBe(2);
      expect(afterUpgrade.toolTiers?.lasso).toBe(2);

      // Verify compact landscape phone layout (874x402): zero overflow & >= 44px touch buttons.
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);
      const phoneLayout = await page.evaluate(() => {
        const modal = document.querySelector(".workbench-modal");
        const closeBtn = document.querySelector<HTMLElement>('[data-wb-action="close"]');
        const rect = modal?.getBoundingClientRect();
        const closeRect = closeBtn?.getBoundingClientRect();
        return {
          fitsWidth: rect !== undefined && rect.left >= 0 && rect.right <= window.innerWidth + 1,
          fitsHeight: rect !== undefined && rect.top >= 0 && rect.bottom <= window.innerHeight + 1,
          closeMin: closeRect === undefined ? 0 : Math.min(closeRect.width, closeRect.height),
        };
      });
      expect(phoneLayout.fitsWidth).toBe(true);
      expect(phoneLayout.fitsHeight).toBe(true);
      expect(phoneLayout.closeMin).toBeGreaterThanOrEqual(44);
      await captureReview(page, testInfo, "e8-workbench-phone-874");

      // Dismiss overlay cleanly with Escape, return to desktop, and ignite Prism Lantern Tier 2!
      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 2);

      await tapKey(page, "KeyL");
      const lit = await readState(page);
      expect(lit.lantern).toBe(true);
      expect(lit.toolTiers?.lantern).toBe(2);

      // Verify v10 save backup preserves full E8 state.
      const backup = await page.evaluate(() => window.__cloverhollow?.save.exportBackup?.());
      expect(typeof backup).toBe("string");
      const reimported = await page.evaluate(
        (raw) => window.__cloverhollow?.save.importBackup?.(raw ?? "") ?? false,
        backup,
      );
      expect(reimported).toBe(true);
      const reloaded = await readState(page);
      expect(reloaded.toolTiers?.lantern).toBe(2);
      expect(reloaded.treats?.["starberry-mac"]).toBe(1);

      expect(errors).toEqual([]);
    },
  );
});
