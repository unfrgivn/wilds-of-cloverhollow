import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __m355PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m355PadState", { value: state });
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

async function pressGamepadButton(page: Page, button: number): Promise<void> {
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
    const state = window.__m355PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__m355PadState;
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

async function dispatchMediaKey(
  page: Page,
  key: "MediaTrackNext" | "MediaTrackPrevious",
): Promise<void> {
  await page.evaluate((mediaKey) => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: mediaKey,
        code: mediaKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, key);
  await step(page, 2);
}

test.describe(
  "Milestone 355: Bestiary Digit1-4 Filters & Decor Picker Turntable Shortcuts (E19CE)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Strategy Bestiary switches filters via real Digit4, Digit2, and Digit1 keys",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=fountain-frog");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 2);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();

        await page.locator(".journal-bestiary-banner").click();
        const bestiary = page.locator(".journal-bestiary-overlay");
        await expect(bestiary).toBeVisible();

        const allBtn = bestiary.locator('[data-bestiary-filter="all"]');
        const calmedBtn = bestiary.locator('[data-bestiary-filter="calmed"]');
        const bossesBtn = bestiary.locator('[data-bestiary-filter="bosses"]');
        await expect(allBtn).toHaveAttribute("aria-pressed", "true");

        // Digit4 -> Mini-Bosses
        await page.keyboard.press("Digit4");
        await expect(bossesBtn).toHaveAttribute("aria-pressed", "true");
        await expect(bossesBtn).toBeFocused();

        // Digit2 -> Calmed
        await page.keyboard.press("Digit2");
        await expect(calmedBtn).toHaveAttribute("aria-pressed", "true");
        await expect(calmedBtn).toBeFocused();

        // Digit1 -> All
        await page.keyboard.press("Digit1");
        await expect(allBtn).toHaveAttribute("aria-pressed", "true");
        await expect(allBtn).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(bestiary).toBeHidden();
        expect(errors).toEqual([]);
      },
    );

    test(
      "Room Decor Picker turntable spins via Period, MediaTrackNext & Gamepad LB",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await installGamepad(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          localStorage.removeItem("cloverhollow-home-record");
          localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
        });

        await resetPaused(page, "clubhouse");
        await step(page, 2);

        await page.keyboard.press("KeyB");
        const picker = page.locator('[data-decor-picker="open"]');
        await expect(picker).toBeVisible();

        const recordCard = picker.locator(".decor-ambiance-card.is-record");
        const recordName = recordCard.locator(".decor-ambiance-name");
        await expect(recordName).toHaveText("Default Room Theme");

        const readHomeRecord = (): Promise<string | null> =>
          page.evaluate(() => {
            const raw =
              localStorage.getItem("CapacitorStorage.cloverhollow-home-record") ??
              localStorage.getItem("cloverhollow-home-record");
            if (raw === null) return null;
            try {
              const parsed: unknown = JSON.parse(raw);
              if (typeof parsed === "object" && parsed !== null && "track" in parsed) {
                return typeof parsed.track === "string" ? parsed.track : null;
              }
            } catch {
              return raw;
            }
            return raw;
          });

        // Real Period (.) spins turntable forward -> first curated record ("clubhouse").
        await page.keyboard.press("Period");
        await expect(recordName).toHaveText("Our Secret Treehouse");
        await expect.poll(readHomeRecord).toBe("clubhouse");

        // MediaTrackNext steps forward again -> second curated record ("home").
        await dispatchMediaKey(page, "MediaTrackNext");
        await expect(recordName).toHaveText("Cloverhollow Town");
        await expect.poll(readHomeRecord).toBe("home");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("home");

        // Synthetic Gamepad LB (button 4) steps turntable back cleanly -> "clubhouse".
        await pressGamepadButton(page, 4);
        await expect(recordName).toHaveText("Our Secret Treehouse");
        await expect.poll(readHomeRecord).toBe("clubhouse");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("clubhouse");

        await page.keyboard.press("Escape");
        await expect(picker).toBeHidden();
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          localStorage.removeItem("cloverhollow-home-record");
          localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
          return window.__cloverhollow?.save.clear();
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
