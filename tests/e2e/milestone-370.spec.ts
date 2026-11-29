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

declare global {
  interface Window {
    __m369PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m369PadState", { value: state });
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
    const state = window.__m369PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0, 0, 0];
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__m369PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
  });
  await waitFrames();
}

test.describe(
  "Milestone 370: Steam Deck / Gamepad Ending Credits Cast-Roll Scrolling (E19CO)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Ending Credits at phone 874x402 scrolls down & back up cleanly with Gamepad D-Pad",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 874, height: 402 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        const initial = await credits.evaluate((el) => ({
          scrollTop: el.scrollTop,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        }));
        expect(initial.scrollTop).toBe(0);
        expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);

        // Gamepad D-Pad Down (button 13) scrolls the overflowing cast roll downward.
        await pressPad(page, 13);
        const afterFirstDown = await credits.evaluate((el) => el.scrollTop);
        expect(afterFirstDown).toBeGreaterThan(0);

        await pressPad(page, 13);
        const afterSecondDown = await credits.evaluate((el) => el.scrollTop);
        expect(afterSecondDown).toBeGreaterThan(afterFirstDown);

        // Gamepad D-Pad Up (button 12) scrolls cleanly back toward the top without closing.
        await pressPad(page, 12);
        const afterFirstUp = await credits.evaluate((el) => el.scrollTop);
        expect(afterFirstUp).toBeLessThan(afterSecondDown);

        await pressPad(page, 12);
        const afterSecondUp = await credits.evaluate((el) => el.scrollTop);
        expect(afterSecondUp).toBe(0);

        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");
        expect(errors).toEqual([]);
      },
    );
  },
);
