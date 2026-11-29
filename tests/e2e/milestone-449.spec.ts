import { expect, test } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe(
  "Milestone 449: Photo Mode Universal KeyX Exit Parity & OS-Modifier Guard (E19EK)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "enters Photo Mode on KeyP, ignores Control+KeyX, and exits cleanly on unmodified KeyX",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        await resetPaused(page, "plaza");
        await step(page, 2);
        const html = page.locator("html");
        await expect(html).toHaveAttribute("data-photo", "off");

        // Enter Photo Mode via real KeyP.
        await page.keyboard.press("KeyP");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        // Control+KeyX must leave Photo Mode active (OS-modifier safe).
        await page.keyboard.press("Control+KeyX");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        // Unmodified KeyX exits Photo Mode cleanly.
        await page.keyboard.press("KeyX");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");

        expect(errors).toEqual([]);
      },
    );
  },
);
