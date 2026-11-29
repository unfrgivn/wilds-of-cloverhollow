import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, [button]);
  await step(page, 1);
  await setPad(page, []);
  await step(page, 2);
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

test.describe("Milestone 326: Valley Sky Almanac [/], Digit1-6, and Gamepad LB/RB Cycling", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "cycles sky modes via ], [, Digit1-6, and Gamepad LB/RB with live Battle Calm updates",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on"]);

      // Open Journal -> MAP -> Field Treasures -> Valley Sky Almanac.
      await tapKey(page, "j");
      const book = page.locator(".journal-book");
      await expect(book).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      await page.locator(".journal-weather-btn").click();
      const almanac = page.locator(".journal-weather-card");
      await expect(almanac).toBeVisible();
      const battleCalmVal = almanac
        .locator(".journal-weather-effect-row")
        .nth(3)
        .locator(".journal-weather-effect-val");

      const expectMode = async (
        mode: string,
        pillLabel: string,
        forecastSnippet: string,
      ): Promise<void> => {
        await expect(almanac).toHaveAttribute("data-weather-mode", mode);
        await expect(almanac.locator(".journal-weather-pill")).toHaveText(pillLabel);
        await expect(
          almanac.locator(`.journal-weather-option[data-weather-mode="${mode}"]`),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(battleCalmVal).toContainText(forecastSnippet);
        await expect(book).toHaveAttribute("data-journal-page", "map");
      };

      // Starts on Clear Skies (index 0).
      await expectMode("clear", "Clear Skies", "Steady cozy battles");

      // Real `]` cycles clear -> auto -> sunshower.
      await page.keyboard.press("BracketRight");
      await expectMode("auto", "Auto Cycle", "Matching a biome sky's resonant feeling");
      await expect(
        almanac.locator('.journal-weather-option[data-weather-mode="auto"]'),
      ).toBeFocused();

      await page.keyboard.press("BracketRight");
      await expectMode(
        "sunshower",
        "Rainbow Sunshower",
        "+2 bonus Calm when matching Curious or Hungry feelings under Rainbow Sunshower!",
      );

      // Real `[` steps back sunshower -> auto.
      await page.keyboard.press("BracketLeft");
      await expectMode("auto", "Auto Cycle", "Matching a biome sky's resonant feeling");

      // Real `Digit4` jumps directly to Blossom Breeze (index 3).
      await page.keyboard.press("Digit4");
      await expectMode(
        "breeze-petals",
        "Blossom Breeze",
        "+2 bonus Calm when matching Zoomy or Bored feelings under Blossom Breeze!",
      );
      await expect(
        almanac.locator('.journal-weather-option[data-weather-mode="breeze-petals"]'),
      ).toBeFocused();

      // Gamepad LB (button 4) steps back breeze-petals -> sunshower without flipping Journal page.
      await pressPad(page, 4);
      await expectMode(
        "sunshower",
        "Rainbow Sunshower",
        "+2 bonus Calm when matching Curious or Hungry feelings under Rainbow Sunshower!",
      );

      // Gamepad RB (button 5) steps forward sunshower -> breeze-petals cleanly.
      await pressPad(page, 5);
      await expectMode(
        "breeze-petals",
        "Blossom Breeze",
        "+2 bonus Calm when matching Zoomy or Bored feelings under Blossom Breeze!",
      );

      // Real `Digit1` resets directly back to Clear Skies before closing.
      await page.keyboard.press("Digit1");
      await expectMode("clear", "Clear Skies", "Steady cozy battles");

      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(almanac).toBeHidden();
      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      expect(errors).toEqual([]);
    },
  );
});
