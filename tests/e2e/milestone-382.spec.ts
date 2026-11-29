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
    __m381PadState?: { buttons: boolean[]; axes: number[] };
  }
}

const TINY_PNG =
  "data:image/png;base64," +
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1cAAAAASUVORK5CYII=";

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m381PadState", { value: state });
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
    const state = window.__m381PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = [0, 0, 0, 0];
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__m381PadState;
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
  "Milestone 382: Credits Gamepad Stamps & Postcard Lightbox Home/End Jump (E19CW)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "cycles Ending Credits corner stamp via Gamepad D-Pad Right/Left with live announcement",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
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

        // Gamepad D-Pad Right (15): none -> clover & live announcement.
        await pressPad(page, 15);
        await expect(frameLive).toHaveText("Postcard stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        // Gamepad D-Pad Left (14): clover -> none & live announcement.
        await pressPad(page, 14);
        await expect(frameLive).toHaveText("Postcard stamp: No Stamp");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("none");

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        expect(errors).toEqual([]);
      },
    );

    test(
      "jumps directly to last/first postcard in Album Lightbox via real End and Home keys",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.addInitScript((png: string) => {
          const seeded = [
            {
              id: "m381-pc-1",
              filename: "cloverhollow-plaza.png",
              caption: "Cloverhollow Plaza · Wilds of Cloverhollow",
              subcaption: "Golden Afternoon",
              dataUrl: png,
            },
            {
              id: "m381-pc-2",
              filename: "cloverhollow-bay.png",
              caption: "Bubblegum Bay · Wilds of Cloverhollow",
              subcaption: "Coastal Breeze",
              dataUrl: png,
            },
            {
              id: "m381-pc-3",
              filename: "cloverhollow-pass.png",
              caption: "Pinecone Pass · Wilds of Cloverhollow",
              subcaption: "Crisp Snowfall",
              dataUrl: png,
            },
          ];
          localStorage.setItem("cloverhollow-postcards", JSON.stringify(seeded));
        }, TINY_PNG);

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await step(page, 2);

        await runQaCommands(page, ["keepsakes on"]);
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-postcards-btn").click();

        const albumCard = page.locator(".journal-postcards-card");
        await expect(albumCard).toBeVisible();
        await expect(albumCard.locator(".journal-postcard-tile")).toHaveCount(3);

        // Open Postcard #1 (1 / 3) in Lightbox.
        await albumCard.locator('.journal-postcard-tile[data-postcard-id="m381-pc-1"]').click();
        await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");
        const lbPos = albumCard.locator(".journal-lightbox-pos");
        const lbCaption = albumCard.locator(".journal-lightbox-caption");
        await expect(lbPos).toHaveText("1 / 3");
        await expect(lbCaption).toContainText("Cloverhollow Plaza");

        // Real End jumps directly to Postcard #3 (3 / 3).
        await page.keyboard.press("End");
        await expect(lbPos).toHaveText("3 / 3");
        await expect(lbCaption).toContainText("Pinecone Pass");

        // Real Home jumps directly back to Postcard #1 (1 / 3).
        await page.keyboard.press("Home");
        await expect(lbPos).toHaveText("1 / 3");
        await expect(lbCaption).toContainText("Cloverhollow Plaza");

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcards");
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
