import { mkdirSync } from "node:fs";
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
  expect(ok, "v10 importBackup should accept Milestone 394 workbench state").toBe(true);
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
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

test.describe("Milestone 394: Inventor Workbench Tactical Crafting Guide", () => {
  test(
    "shows spoiler-safe snack favourites & live tool puzzle mastery bars on desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      // Seed calmed frog/pup/arcade-keeper/lifeguard/lodge-keeper + 4 solved spatial puzzles,
      // strictly pre-reveal (milo_revealed = false).
      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 120,
          stickers: [
            "fountain-frog",
            "pond-pup",
            "arcade-keeper",
            "lifeguard",
            "lodge-keeper",
          ],
          calms: {
            frog: 2,
            pup: 2,
            "arcade-keeper": 1,
            lifeguard: 1,
            "lodge-keeper": 1,
          },
          puzzles: {
            ...state.puzzles,
            "gym-supply-puzzle": true,
            "bay-solar-cache": true,
            "cavern-geode-vault": true,
            "woods-sunbeam-cache": true,
          },
          garden: {
            starterClaimed: true,
            chaptersSeen: 4,
            beds: [
              { seedId: "sunberry", growth: 2, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: {
              sunberry: 3,
              "mint-leaf": 2,
              "frost-clover": 2,
              "starlight-petal": 1,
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
          milo_revealed: false,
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
      await settleAnimations(page, ".workbench-backdrop");

      // 1. Press Digit2 -> Craft Snacks tab: verify all 4 spoiler-safe "♥ Loved by" rows.
      await page.keyboard.press("Digit2");
      await expect(wb.locator('.workbench-tab[data-wb-tab="snacks"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await settleAnimations(page, ".workbench-backdrop");

      await expect(wb.locator(".workbench-lovers-row")).toHaveCount(4);
      const macRow = wb.locator('[data-wb-snack="starberry-mac"] .workbench-lovers-row');
      const cocoaRow = wb.locator('[data-wb-snack="fizzy-mint-cocoa"] .workbench-lovers-row');
      const shortbreadRow = wb.locator(
        '[data-wb-snack="snowdrop-shortbread"] .workbench-lovers-row',
      );
      const nuggetsRow = wb.locator('[data-wb-snack="golden-dino-nuggets"] .workbench-lovers-row');

      await expect(macRow).toHaveAttribute("data-known-count", "2");
      await expect(macRow).toContainText("Loved by Fountain Frog, Pond Pup + 5 more");
      await expect(cocoaRow).toHaveAttribute("data-known-count", "1");
      await expect(cocoaRow).toContainText("Loved by Ms. Coral + 6 more");
      await expect(shortbreadRow).toHaveAttribute("data-known-count", "1");
      await expect(shortbreadRow).toContainText("Loved by Mrs. Flurry + 6 more");
      await expect(nuggetsRow).toHaveAttribute("data-known-count", "3");
      await expect(nuggetsRow).toContainText("Loved by Fountain Frog, Pond Pup, Mr. Pip + 9 more");

      // Strict spec.md §1.2 Milo secrecy pre-reveal: ZERO "Milo" text anywhere in Workbench!
      const snacksHtml = await wb.locator(".workbench-modal").evaluate((el) => el.innerHTML);
      expect(snacksHtml).not.toMatch(/milo/i);

      if (testInfo.project.name === "chromium") {
        mkdirSync("art/review", { recursive: true });
        await page.screenshot({
          path: "art/review/m394-workbench-snacks-intel-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Press Digit3 -> Tool Upgrades tab: verify all 3 live spatial-puzzle mastery bars.
      await page.keyboard.press("Digit3");
      await expect(wb.locator('.workbench-tab[data-wb-tab="upgrades"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await settleAnimations(page, ".workbench-backdrop");

      await expect(wb.locator(".workbench-tool-puzzles")).toHaveCount(3);
      const lanternBar = wb.locator('[data-wb-tool-puzzles="lantern"]');
      const lassoBar = wb.locator('[data-wb-tool-puzzles="lasso"]');
      const fluteBar = wb.locator('[data-wb-tool-puzzles="flute"]');

      await expect(lanternBar).toHaveAttribute("role", "progressbar");
      await expect(lanternBar).toHaveAttribute("aria-valuenow", "2");
      await expect(lanternBar).toHaveAttribute("aria-valuemax", "16");
      await expect(lanternBar).toContainText("Prism & UV Puzzles");
      await expect(lanternBar).toContainText("2/16");

      await expect(lassoBar).toHaveAttribute("role", "progressbar");
      await expect(lassoBar).toHaveAttribute("aria-valuenow", "2");
      await expect(lassoBar).toHaveAttribute("aria-valuemax", "11");
      await expect(lassoBar).toContainText("Lasso Puzzles");
      await expect(lassoBar).toContainText("2/11");

      await expect(fluteBar).toHaveAttribute("role", "progressbar");
      await expect(fluteBar).toHaveAttribute("aria-valuenow", "1");
      await expect(fluteBar).toHaveAttribute("aria-valuemax", "12");
      await expect(fluteBar).toContainText("Harmony Flute Puzzles");
      await expect(fluteBar).toContainText("1/12");

      if (testInfo.project.name === "chromium") {
        mkdirSync("art/review", { recursive: true });
        await page.screenshot({
          path: "art/review/m394-workbench-upgrades-intel-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Phone touch 874x402 layout: zero horizontal overflow & unclipped bars/buttons.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await step(page, 2);

      const upgradesPhone = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".workbench-modal");
        const body = document.querySelector<HTMLElement>(".workbench-body");
        const bars = [...document.querySelectorAll<HTMLElement>(".workbench-tool-puzzles")];
        const mRect = modal?.getBoundingClientRect();
        return {
          fitsModal:
            mRect !== undefined && mRect.left >= 0 && mRect.right <= window.innerWidth + 1,
          noOverflow: body !== null && body.scrollWidth <= body.clientWidth + 1,
          barsCount: bars.length,
          barsInside:
            mRect !== undefined &&
            bars.every((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 80 && r.left >= mRect.left && r.right <= mRect.right + 1;
            }),
        };
      });
      expect(upgradesPhone).toEqual({
        fitsModal: true,
        noOverflow: true,
        barsCount: 3,
        barsInside: true,
      });

      await page.keyboard.press("Digit2");
      await step(page, 2);
      const snacksPhone = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".workbench-modal");
        const body = document.querySelector<HTMLElement>(".workbench-body");
        const rows = [...document.querySelectorAll<HTMLElement>(".workbench-lovers-row")];
        const mRect = modal?.getBoundingClientRect();
        return {
          noOverflow: body !== null && body.scrollWidth <= body.clientWidth + 1,
          rowsCount: rows.length,
          rowsInside:
            mRect !== undefined &&
            rows.every((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 120 && r.left >= mRect.left && r.right <= mRect.right + 1;
            }),
        };
      });
      expect(snacksPhone).toEqual({
        noOverflow: true,
        rowsCount: 4,
        rowsInside: true,
      });

      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
      });
      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
