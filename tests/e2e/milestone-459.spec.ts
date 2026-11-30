import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __m458PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m458PadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          mapping: "standard",
          buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
          axes: state.axes,
        },
      ],
    });
  });
}

async function pressPad(page: Page, button: number): Promise<void> {
  const waitFrames = async (): Promise<void> => {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
        ),
    );
  };
  await page.evaluate((idx) => {
    const state = window.__m458PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0, 0, 0];
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__m458PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
  });
  await waitFrames();
}

test.describe(
  "Milestone 459: Steam Deck / Gamepad Photo Mode D-Pad Frame & Stamp Cycling (E19EQ)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "cycles Photo Mode Stationery Frame via D-Pad Down/Up and Corner Stamp via D-Pad Right/Left",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-postcard-stamp");
        });

        try {
          await resetPaused(page, "plaza");
          await step(page, 2);
          await page.keyboard.press("KeyP");
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

          const classicChip = page.locator('.photo-frame-chip[data-frame-id="classic"]');
          const meadowChip = page.locator('.photo-frame-chip[data-frame-id="meadow"]');
          const starlightChip = page.locator('.photo-frame-chip[data-frame-id="starlight"]');
          const stampChip = page.locator(".photo-frame-bar .photo-stamp-chip");
          const preview = page.locator(".photo-stamp-preview");
          const toast = page.locator(".photo-toast");

          await expect(classicChip).toHaveAttribute("aria-pressed", "true");
          await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");
          await expect(preview).toBeHidden();

          // D-Pad Down (13): classic -> meadow -> starlight.
          await pressPad(page, 13);
          await expect(meadowChip).toHaveAttribute("aria-pressed", "true");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
          ).toBe("meadow");

          await pressPad(page, 13);
          await expect(starlightChip).toHaveAttribute("aria-pressed", "true");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
          ).toBe("starlight");

          // D-Pad Up (12): starlight -> meadow -> classic.
          await pressPad(page, 12);
          await expect(meadowChip).toHaveAttribute("aria-pressed", "true");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
          ).toBe("meadow");

          await pressPad(page, 12);
          await expect(classicChip).toHaveAttribute("aria-pressed", "true");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
          ).toBe("classic");

          // D-Pad Right (15): none -> clover (updates chip, toast, & live corner preview).
          await pressPad(page, 15);
          await expect(stampChip).toHaveAttribute("data-photo-stamp", "clover");
          await expect(toast).toHaveText("Stamp: Clover Seal");
          await expect(preview).toBeVisible();
          await expect(preview).toHaveAttribute("data-stamp", "clover");
          expect(
            await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
          ).toBe("clover");

          // D-Pad Left (14): clover -> none (hides live corner preview).
          await pressPad(page, 14);
          await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");
          await expect(toast).toHaveText("Stamp: None");
          await expect(preview).toBeHidden();

          await page.keyboard.press("Escape");
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
          expect(errors).toEqual([]);
        } finally {
          await page.evaluate(() => {
            localStorage.removeItem("cloverhollow-postcard-frame");
            localStorage.removeItem("cloverhollow-postcard-stamp");
          });
        }
      },
    );
  },
);
