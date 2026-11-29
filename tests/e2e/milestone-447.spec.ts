import { expect, test } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

test.describe(
  "Milestone 447: Ending Credits Postcard Live Frame+Stamp Accessible Label & Tooltip (E19EJ)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows shortcut tooltip and live-updates postcard aria-label on real KeyT & Digit2",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.addInitScript(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        const postcard = page.locator(".credits-postcard");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        // Initial resting tooltip & default "none" stamp aria-label (ends with "frame)").
        await expect(postcard).toHaveAttribute(
          "title",
          "Click or press P/S to save · 1–4 / [/] Frame · T Stamp",
        );
        await expect(postcard).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Classic Cream frame)",
        );

        // Real KeyT cycles stamp none -> clover and live-updates postcard aria-label.
        await page.keyboard.press("KeyT");
        await expect(postcard).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Classic Cream frame, Clover Seal stamp)",
        );

        // Real Digit2 switches frame classic -> meadow while keeping active stamp in aria-label.
        await page.keyboard.press("Digit2");
        await expect(postcard).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Clover Meadow frame, Clover Seal stamp)",
        );

        // Real Shift+KeyT cycles stamp back clover -> none and omits stamp suffix cleanly.
        await page.keyboard.press("Shift+KeyT");
        await expect(postcard).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Clover Meadow frame)",
        );

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
