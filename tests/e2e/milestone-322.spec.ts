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
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0] };
    Object.defineProperty(window, "__gamepadState", { value: state });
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

async function setPad(page: Page, buttons: readonly number[] = []): Promise<void> {
  await page.evaluate((pressedButtons) => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0];
    state.buttons.fill(false);
    for (const button of pressedButtons) state.buttons[button] = true;
  }, buttons);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, [button]);
  await setPad(page, []);
}

test.describe("Milestone 322: Ending Credits Gamepad LB/RB Stationery Frame Cycling", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles Ending Credits postcard stationery frames live with Gamepad RB (5) and LB (4)",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.addInitScript(() => {
        localStorage.removeItem("cloverhollow-postcard-frame");
      });
      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
      const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
      await resetPaused(page, "new-game");
      await queueScript(page, endingScript);
      await step(page, totalTicks);

      const credits = page.locator(".credits-screen");
      const frame = page.locator(".credits-postcard-frame");
      const figure = page.locator("figure.credits-postcard");
      const frameLive = page.locator(".credits-frame-live");

      await expect(credits).toBeVisible();
      expect((await readState(page)).finale).toBe("credits");
      await expect(frame).toHaveAttribute("data-frame", "classic");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Classic Cream frame)",
      );
      await expect(frameLive).toHaveAttribute("role", "status");
      await expect(frameLive).toHaveAttribute("aria-live", "polite");
      await expect(frameLive).toHaveAttribute("aria-atomic", "true");
      await expect(frameLive).toHaveText("");

      // Gamepad RB (button 5): classic -> meadow live.
      await pressPad(page, 5);
      await expect(frame).toHaveAttribute("data-frame", "meadow");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Clover Meadow frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Clover Meadow");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("meadow");

      // Gamepad RB (button 5): meadow -> starlight live.
      await pressPad(page, 5);
      await expect(frame).toHaveAttribute("data-frame", "starlight");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Starlight Night frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Starlight Night");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("starlight");

      // Gamepad LB (button 4): starlight -> meadow -> classic live.
      await pressPad(page, 4);
      await expect(frame).toHaveAttribute("data-frame", "meadow");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Clover Meadow frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Clover Meadow");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("meadow");

      await pressPad(page, 4);
      await expect(frame).toHaveAttribute("data-frame", "classic");
      await expect(figure).toHaveAttribute(
        "aria-label",
        "Save commemorative ending postcard (Classic Cream frame)",
      );
      await expect(frameLive).toHaveText("Postcard frame: Classic Cream");
      expect(
        await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
      ).toBe("classic");

      expect(errors).toEqual([]);
    },
  );
});
