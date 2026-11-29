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
    __m380PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m380PadState", { value: state });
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
    const state = window.__m380PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0, 0, 0];
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__m380PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
  });
  await waitFrames();
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

test.describe(
  "Milestone 380: Gamepad Photo Mode Stamps & Album/Credits T/Shift+T Stamp Cycling (E19CV)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "cycles Photo Mode corner stamps via Gamepad D-Pad Right/Left and Album via T/Shift+T",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });

        // 1. Photo Mode in Plaza: Gamepad D-Pad Right (15) -> "clover", D-Pad Left (14) -> "none".
        await resetPaused(page, "plaza");
        await step(page, 2);
        await page.keyboard.press("KeyP");
        await step(page, 2);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

        const stampChip = page.locator(".photo-frame-bar .photo-stamp-chip");
        const toast = page.locator(".photo-toast");
        await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");

        await pressPad(page, 15);
        await expect(stampChip).toHaveAttribute("data-photo-stamp", "clover");
        await expect(toast).toHaveText("Stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        await pressPad(page, 14);
        await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");
        await expect(toast).toHaveText("Stamp: None");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("none");

        await page.keyboard.press("Escape");
        await step(page, 2);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "off");

        // 2. Postcard Scrapbook Album: real t cycles none -> clover -> paw, Shift+T -> clover.
        await runQaCommands(page, ["keepsakes on"]);
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-postcards-btn").click();

        const albumCard = page.locator(".journal-postcards-card");
        const albumStampBtn = albumCard.locator(".journal-stamp-btn");
        await expect(albumCard).toBeVisible();
        await expect(albumStampBtn).toHaveAttribute("data-stamp-id", "none");

        await page.keyboard.press("t");
        await expect(albumStampBtn).toHaveAttribute("data-stamp-id", "clover");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        await page.keyboard.press("t");
        await expect(albumStampBtn).toHaveAttribute("data-stamp-id", "paw");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("paw");

        await page.keyboard.press("Shift+T");
        await expect(albumStampBtn).toHaveAttribute("data-stamp-id", "clover");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        expect(errors).toEqual([]);
      },
    );

    test(
      "cycles Ending Credits postcard stamp via real t & Shift+T with live status announcements",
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
        const frameLive = page.locator(".credits-frame-live");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        await page.keyboard.press("t");
        await expect(frameLive).toHaveText("Postcard stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        await page.keyboard.press("Shift+T");
        await expect(frameLive).toHaveText("Postcard stamp: No Stamp");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("none");

        expect(errors).toEqual([]);
      },
    );
  },
);
