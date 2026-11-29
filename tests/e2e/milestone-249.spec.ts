import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

type Rect = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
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

test.describe("Milestone 249: Photo Grid Touch/Gamepad Parity & Chronicle Tab Keys (E19AA)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "toggles Photo Mode framing grid via >= 44px touch pill on phone viewport (874x402)",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "plaza");
        await step(page, 2);

        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await page.evaluate(() => window.__cloverhollow?.settings.setPhotoMode(true));
        await step(page, 2);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

        const gridBtn = page.locator(".photo-touch-grid");
        const weatherBtn = page.locator(".photo-touch-weather");
        const snapBtn = page.locator(".photo-touch-snap");
        const closeBtn = page.locator(".photo-touch-close");
        const photoGrid = page.locator(".photo-grid-overlay");
        const toast = page.locator(".photo-toast");

        await expect(gridBtn).toBeVisible();
        await expect(gridBtn).toHaveAttribute("aria-label", "Toggle framing grid");
        await expect(gridBtn).toHaveAttribute("aria-pressed", "false");
        await expect(gridBtn.locator("svg")).toHaveCount(1);
        await expect(gridBtn.locator("svg text")).toHaveCount(0);
        await expect(photoGrid).toBeHidden();

        const gridBox = await gridBtn.boundingBox();
        const weatherBox = await weatherBtn.boundingBox();
        const snapBox = await snapBtn.boundingBox();
        const closeBox = await closeBtn.boundingBox();
        expect(gridBox).not.toBeNull();
        expect(weatherBox).not.toBeNull();
        expect(snapBox).not.toBeNull();
        expect(closeBox).not.toBeNull();
        if (gridBox !== null && weatherBox !== null && snapBox !== null && closeBox !== null) {
          expect(gridBox.width).toBeGreaterThanOrEqual(44);
          expect(gridBox.height).toBeGreaterThanOrEqual(44);
          expect(rectsOverlap(gridBox, weatherBox)).toBe(false);
          expect(rectsOverlap(gridBox, snapBox)).toBe(false);
          expect(rectsOverlap(gridBox, closeBox)).toBe(false);
        }

        // Tap .photo-touch-grid -> grid appears, aria-pressed="true", .is-on, toast shown.
        await gridBtn.tap();
        await step(page, 1);
        await expect(photoGrid).toBeVisible();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
        await expect(gridBtn).toHaveClass(/is-on/);
        await expect(toast).toContainText("Framing grid · On");

        // Tap again -> grid hides, aria-pressed="false", toast updated.
        await gridBtn.tap();
        await step(page, 1);
        await expect(photoGrid).toBeHidden();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "false");
        await expect(gridBtn).not.toHaveClass(/is-on/);
        await expect(toast).toContainText("Framing grid · Off");

        // Turn on, then exit via .photo-touch-close -> grid hides & resets cleanly.
        await gridBtn.tap();
        await step(page, 1);
        await expect(photoGrid).toBeVisible();
        await closeBtn.tap();
        await step(page, 2);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
        await expect(photoGrid).toBeHidden();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "false");

        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );

  test(
    "toggles Photo Mode framing grid via Gamepad X (button 2) and flips Chronicle with [/]",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on"]);

      const html = page.locator("html");
      const photoGrid = page.locator(".photo-grid-overlay");
      const toast = page.locator(".photo-toast");

      // Outside Photo Mode: Gamepad X (button 2) never opens the framing grid.
      await pressPad(page, 2);
      await expect(html).toHaveAttribute("data-photo", "off");
      await expect(photoGrid).toBeHidden();

      // Enter Photo Mode via Select (button 8), toggle grid on & off with X (button 2).
      await pressPad(page, 8);
      await expect(html).toHaveAttribute("data-photo", "on");
      await expect(photoGrid).toBeHidden();

      await pressPad(page, 2);
      await expect(photoGrid).toBeVisible();
      await expect(toast).toContainText("Framing grid · On");

      await pressPad(page, 2);
      await expect(photoGrid).toBeHidden();
      await expect(toast).toContainText("Framing grid · Off");

      await pressPad(page, 1);
      await expect(html).toHaveAttribute("data-photo", "off");

      // Open Journal -> MAP -> Field Treasures -> Valley Chronicle.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await page.locator(".journal-chronicle-btn").click();

      const card = page.locator(".journal-chronicle-card");
      const grid = page.locator(".journal-chronicle-grid");
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      await expect(grid).toHaveAttribute("role", "list");
      await expect(grid.locator('[role="listitem"]')).toHaveCount(8);

      // Press real ']' -> Town Quests -> Mystery Clues -> Story Scenes, focus on active tab.
      await page.keyboard.press("]");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "clues");
      await expect(grid.locator('[role="listitem"]')).toHaveCount(5);
      expect(
        await page.evaluate(() =>
          document.activeElement?.getAttribute("data-chronicle-tab") ?? "",
        ),
      ).toBe("clues");

      await page.keyboard.press("]");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "scenes");
      await expect(grid.locator('[role="listitem"]')).toHaveCount(26);
      expect(
        await page.evaluate(() =>
          document.activeElement?.getAttribute("data-chronicle-tab") ?? "",
        ),
      ).toBe("scenes");

      // Press real '[' -> Story Scenes -> Mystery Clues -> Town Quests cleanly.
      await page.keyboard.press("[");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "clues");
      expect(
        await page.evaluate(() =>
          document.activeElement?.getAttribute("data-chronicle-tab") ?? "",
        ),
      ).toBe("clues");

      await page.keyboard.press("[");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      expect(
        await page.evaluate(() =>
          document.activeElement?.getAttribute("data-chronicle-tab") ?? "",
        ),
      ).toBe("quests");

      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(card).toBeHidden();

      expect(errors).toEqual([]);
    },
  );
});
