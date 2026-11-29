import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

async function dispatchRepeatBackspace(
  page: Page,
  target: "window" | "document",
): Promise<boolean> {
  return page.evaluate((targetKind) => {
    const ev = new KeyboardEvent("keydown", {
      key: "Backspace",
      code: "Backspace",
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    if (targetKind === "window") window.dispatchEvent(ev);
    else document.dispatchEvent(ev);
    return ev.defaultPrevented;
  }, target);
}

test.describe(
  "Milestone 428: Universal Held-Backspace Browser-Back Protection (E19DY)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "absorbs repeating Backspace in Town Plaza Photo Mode without exiting, while fresh exits",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        const html = page.locator("html");
        await expect(html).toHaveAttribute("data-photo", "off");

        // Enter Photo Mode via real KeyP.
        await page.keyboard.press("KeyP");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        // Repeating Backspace MUST set defaultPrevented === true WITHOUT exiting Photo Mode.
        expect(await dispatchRepeatBackspace(page, "window")).toBe(true);
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        // Fresh non-repeating Backspace exits Photo Mode cleanly.
        await page.keyboard.press("Backspace");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");

        expect(errors).toEqual([]);
      },
    );

    test(
      "absorbs repeating Backspace on Ending Credits without closing, while fresh closes cleanly",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        // Step past CREDITS_BEAT_TICKS (12) so dismiss input is active.
        await step(page, 14);

        // Repeating Backspace MUST set defaultPrevented === true WITHOUT closing Ending Credits.
        expect(await dispatchRepeatBackspace(page, "document")).toBe(true);
        await step(page, 3);
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        // Fresh non-repeating Backspace closes Ending Credits cleanly into Title continue screen.
        await page.keyboard.press("Backspace");
        await step(page, 3);
        await expect(credits).toBeHidden();
        expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
          "continue",
        );

        expect(errors).toEqual([]);
      },
    );
  },
);
