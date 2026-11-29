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

test.describe("Milestone 318: Steam Deck / Gamepad LB/RB Parity Across Journal Overlays", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "steps Chronicle tabs, Cast Yearbook filters, and Party Skill Book actors via Gamepad LB/RB",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on", "stickers all"]);

      // Open Journal -> MAP -> Field Treasures.
      await tapKey(page, "j");
      const book = page.locator(".journal-book");
      await expect(book).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      // 1. Valley Chronicle: RB (button 5) cycles Quests -> Clues -> Scenes; LB (button 4) back.
      await page.locator(".journal-chronicle-btn").click();
      const chronicle = page.locator(".journal-chronicle-card");
      await expect(chronicle).toBeVisible();
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "quests");

      await pressPad(page, 5);
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "clues");
      await pressPad(page, 5);
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "scenes");
      await pressPad(page, 4);
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "clues");
      await pressPad(page, 4);
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "quests");
      await expect(book).toHaveAttribute("data-journal-page", "map");

      await page.keyboard.press("Escape");
      await expect(chronicle).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      // 2. Cast Yearbook: RB (button 5) cycles All -> Party & Family; LB (button 4) back to All.
      await page.locator(".journal-cast-btn").click();
      const cast = page.locator(".journal-cast-card");
      await expect(cast).toBeVisible();
      await expect(cast.locator('[data-cast-filter="all"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      await pressPad(page, 5);
      await expect(cast.locator('[data-cast-filter="party"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await pressPad(page, 4);
      await expect(cast.locator('[data-cast-filter="all"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(book).toHaveAttribute("data-journal-page", "map");

      await page.keyboard.press("Escape");
      await expect(cast).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      // 3. Party Skill Book: RB (button 5) steps Fae -> Maddie cleanly; LB (button 4) back.
      await page.locator(".journal-skill-book-btn").click();
      const skillBook = page.locator(".journal-skill-book-card");
      await expect(skillBook).toBeVisible();
      await expect(skillBook).toHaveAttribute("data-skill-actor", "fae");

      await pressPad(page, 5);
      await expect(skillBook).toHaveAttribute("data-skill-actor", "maddie");
      await pressPad(page, 4);
      await expect(skillBook).toHaveAttribute("data-skill-actor", "fae");
      await expect(book).toHaveAttribute("data-journal-page", "map");

      await page.keyboard.press("Escape");
      await expect(skillBook).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
