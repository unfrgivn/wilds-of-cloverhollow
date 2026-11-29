import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";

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
  expect(ok, "v10 importBackup should accept Milestone 354 garden state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await settleAnimations(page, ".workbench-backdrop");
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 354: Quick-Care Garden Bar & Live Workbench Tab Readiness Badges", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "shows live tab badges & harvests/waters all beds in one click on desktop & touch phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      // Seed 2 thirsty seedlings + 2 blooming beds + blooms for snacks + Star Scraps for upgrades.
      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 160,
          calms: { frog: 4, pup: 4 },
          garden: {
            starterClaimed: true,
            chaptersSeen: 5,
            beds: [
              { seedId: "sunberry", growth: 0, watered: false },
              { seedId: "snowdrop-clover", growth: 1, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: "starlight-berry", growth: 3, watered: false },
            ],
            blooms: {
              sunberry: 2,
              "mint-leaf": 2,
              "frost-clover": 2,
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

      // Walk with real keys to the Clubhouse Magical Garden rail & open Magical Garden via Z.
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
      await settleAnimations(page, ".workbench-backdrop");

      // 1. Verify all 3 Workbench tabs display live readiness pills & accessible aria-labels.
      const gardenTab = wb.locator('.workbench-tab[data-wb-tab="garden"]');
      const snacksTab = wb.locator('.workbench-tab[data-wb-tab="snacks"]');
      const upgradesTab = wb.locator('.workbench-tab[data-wb-tab="upgrades"]');

      await expect(gardenTab.locator(".workbench-tab-badge.is-ready")).toHaveText("2 Ready");
      await expect(gardenTab).toHaveAttribute("aria-label", "Magical Garden, 2 ready to harvest");

      const snacksBadge = snacksTab.locator(".workbench-tab-badge.is-craft");
      await expect(snacksBadge).toBeVisible();
      const snackCountText = (await snacksBadge.textContent())?.trim() ?? "0";
      expect(Number(snackCountText)).toBeGreaterThanOrEqual(2);
      await expect(snacksTab).toHaveAttribute(
        "aria-label",
        `Craft Snacks, ${snackCountText} craftable`,
      );

      const upgradesBadge = upgradesTab.locator(".workbench-tab-badge.is-upgrade");
      await expect(upgradesBadge).toBeVisible();
      const upgradeText = (await upgradesBadge.textContent())?.trim() ?? "";
      expect(upgradeText).toMatch(/^[1-3] Ready$/);
      const upgradeCount = upgradeText.split(" ")[0] ?? "";
      await expect(upgradesTab).toHaveAttribute(
        "aria-label",
        `Tool Upgrades, ${upgradeCount} ready`,
      );

      // 2. Verify Quick Garden Care bar renders BOTH buttons cleanly above .workbench-bed-grid.
      const quickBar = wb.locator(".workbench-quickbar");
      await expect(quickBar).toBeVisible();
      await expect(quickBar).toHaveAttribute("role", "group");
      await expect(quickBar).toHaveAttribute("aria-label", "Quick garden care");

      const waterAllBtn = quickBar.locator('[data-wb-quick="water-all"]');
      const harvestAllBtn = quickBar.locator('[data-wb-quick="harvest-all"]');
      await expect(waterAllBtn).toHaveText("💧 Water All (2)");
      await expect(harvestAllBtn).toHaveText("🌸 Harvest All (2)");

      const desktopGeom = await page.evaluate(() => {
        const bar = document.querySelector(".workbench-quickbar")?.getBoundingClientRect();
        const grid = document.querySelector(".workbench-bed-grid")?.getBoundingClientRect();
        const modal = document.querySelector(".workbench-modal")?.getBoundingClientRect();
        return {
          aboveGrid: bar !== undefined && grid !== undefined && bar.bottom <= grid.top + 1,
          insideModal:
            bar !== undefined && modal !== undefined &&
            bar.left >= modal.left && bar.right <= modal.right + 1,
        };
      });
      expect(desktopGeom.aboveGrid).toBe(true);
      expect(desktopGeom.insideModal).toBe(true);

      await captureReview(page, testInfo, "m354-workbench-quickcare-1280");

      // 3. Verify compact phone touch layout (874x402): >= 44px buttons & zero horizontal overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await step(page, 2);

      const phoneGeom = await page.evaluate(() => {
        const modal = document.querySelector(".workbench-modal");
        const body = document.querySelector(".workbench-body");
        const waterBtn = document.querySelector('[data-wb-quick="water-all"]');
        const harvestBtn = document.querySelector('[data-wb-quick="harvest-all"]');
        const mRect = modal?.getBoundingClientRect();
        const wRect = waterBtn?.getBoundingClientRect();
        const hRect = harvestBtn?.getBoundingClientRect();
        return {
          fitsViewport:
            mRect !== undefined && mRect.left >= 0 && mRect.right <= window.innerWidth + 1,
          noHorizontalOverflow:
            body !== null && body.scrollWidth <= body.clientWidth + 1,
          waterH: wRect?.height ?? 0,
          harvestH: hRect?.height ?? 0,
        };
      });
      expect(phoneGeom.fitsViewport).toBe(true);
      expect(phoneGeom.noHorizontalOverflow).toBe(true);
      expect(phoneGeom.waterH).toBeGreaterThanOrEqual(44);
      expect(phoneGeom.harvestH).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "m354-workbench-quickcare-874");

      // Return to desktop viewport and clear touch flag before executing one-click care actions.
      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 2);

      // 4. Click Harvest All (2) -> harvests both blooming beds, updates blooms & fires foley!
      await harvestAllBtn.click();
      const afterHarvest = await readState(page);
      expect(afterHarvest.garden?.blooms?.["mint-leaf"]).toBe(4);
      expect(afterHarvest.garden?.blooms?.["starlight-petal"]).toBe(2);
      expect(afterHarvest.garden?.totalHarvests).toBe(2);
      expect(afterHarvest.garden?.beds[2]?.seedId).toBeNull();
      expect(afterHarvest.garden?.beds[3]?.seedId).toBeNull();

      await expect(gardenTab.locator(".workbench-tab-badge.is-water")).toHaveText("2 Thirsty");
      await expect(gardenTab).toHaveAttribute("aria-label", "Magical Garden, 2 to water");
      await expect(wb.locator('[data-wb-quick="harvest-all"]')).toHaveCount(0);
      await expect(wb.locator('[data-wb-quick="water-all"]')).toHaveText("💧 Water All (2)");

      // 5. Click Water All (2) -> grows both thirsty beds in one click & fires garden-water foley!
      await wb.locator('[data-wb-quick="water-all"]').click();
      const afterWater = await readState(page);
      expect(afterWater.garden?.beds[0]).toEqual({
        seedId: "sunberry",
        growth: 1,
        watered: true,
      });
      expect(afterWater.garden?.beds[1]).toEqual({
        seedId: "snowdrop-clover",
        growth: 2,
        watered: true,
      });

      // Quick-care bar hides cleanly when no beds remain waterable or harvestable.
      await expect(wb.locator(".workbench-quickbar")).toHaveCount(0);
      await expect(gardenTab.locator(".workbench-tab-badge")).toHaveCount(0);
      await expect(gardenTab).toHaveAttribute("aria-label", "Magical Garden");

      const effects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
      expect(effects).toContain("tool-sparkle");
      expect(effects).toContain("garden-water");

      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
