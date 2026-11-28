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

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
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

async function soundEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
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
  "Milestone 253: Camp & Rest-Heal Foley, Low-Life Vitals Cue & Core Split",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows low-life vitals caution cue and plays camp-recover, camp-snack, and rest-heal foley",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        // 1. Deplete Life to 1 -> verify data-low-life="on", aria-label, and coral-rose caution.
        await patchState(page, (state) => ({
          ...state,
          life: 1,
          magic: 3,
          snacks: 2,
        }));

        const vitals = page.locator(".overworld-vitals");
        await expect(vitals).toBeVisible();
        await expect(vitals).toHaveAttribute("data-life", "1/5");
        await expect(vitals).toHaveAttribute("data-low-life", "on");
        const lowAria = await vitals.getAttribute("aria-label");
        expect(lowAria ?? "").toContain("low life");
        expect(lowAria ?? "").toContain("rest or open Camp to heal");

        const lowBox = await vitals.boundingBox();
        expect(lowBox, "overworld-vitals must be visible in viewport").not.toBeNull();
        expect((lowBox?.x ?? -1) >= 0 && (lowBox?.y ?? -1) >= 0).toBe(true);

        // Verify Reduced Motion collapses the pulse animation cleanly while keeping static cue.
        await page.evaluate(() => {
          document.documentElement.dataset.reducedMotion = "on";
        });
        const reducedAnim = await page.evaluate(() => {
          const leaf = document.querySelector<HTMLElement>(
            '.overworld-vitals[data-low-life="on"] .overworld-leaf.is-full',
          );
          return leaf === null ? "missing" : getComputedStyle(leaf).animationName;
        });
        expect(reducedAnim).toBe("none");
        await page.evaluate(() => {
          delete document.documentElement.dataset.reducedMotion;
        });
        await step(page, 2);

        await captureReview(page, testInfo, "m253-overworld-low-life-1280");

        // 2. Open Journal Camp -> unlock Web Audio -> cast Recover -> camp-recover fires.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        // Click neutral area inside the Journal header to unlock WebKit AudioContext before click.
        await page.locator(".journal-heading").first().click();
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state() ?? ""))
          .toBe("running");

        const recoverBtn = page.locator('.journal-camp-btn[data-camp="recover"]');
        const snackBtn = page.locator('.journal-camp-btn[data-camp="snack"]');
        await expect(recoverBtn).toBeVisible();
        await expect(snackBtn).toBeVisible();

        const beforeRecover = (await soundEffects(page)).length;
        await recoverBtn.click();
        await step(page, 2);
        const afterRecoverEffects = (await soundEffects(page)).slice(beforeRecover);
        expect(afterRecoverEffects).toContain("camp-recover");
        const stateAfterRecover = await readState(page);
        expect(stateAfterRecover.life ?? 5).toBeGreaterThan(1);

        // 3. Eat a Snack -> camp-snack fires.
        const beforeSnack = (await soundEffects(page)).length;
        await snackBtn.click();
        await step(page, 2);
        const afterSnackEffects = (await soundEffects(page)).slice(beforeSnack);
        expect(afterSnackEffects).toContain("camp-snack");

        // Close Journal -> low-life cue clears now that Life > 1.
        await tapKey(page, "Escape");
        await expect(page.locator(".journal-book")).toBeHidden();
        await expect(vitals).toBeVisible();
        await expect(vitals).toHaveAttribute("data-low-life", "off");
        const recoveredAria = await vitals.getAttribute("aria-label");
        expect(recoveredAria ?? "").not.toContain("low life");

        // 4. Deplete Life/Magic and rest at plaza-ne-bench (1095, 640) -> rest-heal fires + toast.
        await patchState(page, (state) => ({
          ...state,
          life: 1,
          magic: 1,
        }));
        await expect(vitals).toHaveAttribute("data-low-life", "on");

        await walk(page, "y", 640);
        await walk(page, "x", 1095);
        const beforeRest = (await soundEffects(page)).length;
        await tapKey(page, "Enter");

        const healToast = page.locator(".overworld-heal-toast");
        await expect(healToast).toBeVisible();
        await expect(healToast).toContainText("Rested! Life & Magic full");
        await expect(vitals).toHaveAttribute("data-life", "5/5");
        await expect(vitals).toHaveAttribute("data-low-life", "off");

        const afterRestEffects = (await soundEffects(page)).slice(beforeRest);
        expect(afterRestEffects).toContain("rest-heal");

        expect(errors).toEqual([]);
      },
    );
  },
);
