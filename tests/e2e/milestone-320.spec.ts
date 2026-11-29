import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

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

async function setPadLive(page: Page, buttons: readonly number[] = []): Promise<void> {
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

async function pressPadLive(page: Page, button: number): Promise<void> {
  await setPadLive(page, [button]);
  await setPadLive(page, []);
}

async function walkToLive(
  page: Page,
  targetX: number,
  targetY: number,
  tolerance = 18,
): Promise<void> {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    const pos = (await readState(page)).player;
    const dx = targetX - pos.x;
    const dy = targetY - pos.y;
    if (Math.hypot(dx, dy) <= tolerance) break;
    const keys: string[] = [];
    if (dx > 6) keys.push("ArrowRight");
    else if (dx < -6) keys.push("ArrowLeft");
    if (dy > 6) keys.push("ArrowDown");
    else if (dy < -6) keys.push("ArrowUp");
    if (keys.length === 0) break;
    const maxAxis = Math.max(Math.abs(dx), Math.abs(dy));
    const holdMs = maxAxis > 70 ? 65 : maxAxis > 28 ? 35 : 18;
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(holdMs);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function advanceDialogueLive(page: Page): Promise<void> {
  await expect
    .poll(async () => (await readState(page)).dialogue !== null, { timeout: 3000 })
    .toBe(true);
  for (let stepIdx = 0; stepIdx < 40; stepIdx += 1) {
    const state = await readState(page);
    if (state.dialogue === null) break;
    await page.keyboard.press("KeyZ");
    await page.waitForTimeout(95);
  }
  await expect
    .poll(async () => (await readState(page)).dialogue === null, { timeout: 4000 })
    .toBe(true);
}

async function interactWithLive(
  page: Page,
  targetX: number,
  targetY: number,
  faceKey: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
): Promise<void> {
  await walkToLive(page, targetX, targetY, 16);
  for (let nudge = 0; nudge < 5; nudge += 1) {
    await page.keyboard.down(faceKey);
    await page.waitForTimeout(40);
    await page.keyboard.up(faceKey);
    const visible = await page.evaluate(
      () => window.__cloverhollow?.renderInfo().prompt.visible ?? false,
    );
    if (visible) break;
  }
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__cloverhollow?.renderInfo().prompt.visible)) ?? false,
      { timeout: 2500 },
    )
    .toBe(true);
  await page.keyboard.press("KeyZ");
  await advanceDialogueLive(page);
}

async function unlockLassoInGymLive(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await window.__cloverhollow?.reset({ fixture: "gym" });
    window.__cloverhollow?.settings.setTextSpeed("instant");
    window.__cloverhollow?.resume();
  });
  await expect.poll(async () => (await readState(page)).area, { timeout: 4000 }).toBe("gym");

  // 1. Talk to Coach Ash at (560, 720) to start the gym hunt.
  await interactWithLive(page, 524, 720, "ArrowRight");

  // 2. Inspect the basketball hoop at (483, 430) to spot Coach Ash's clipboard.
  await interactWithLive(page, 483, 456, "ArrowUp");

  // 3. Return to Coach Ash so she lends Fae the Rainbow Lasso (sets has_lasso = true live).
  await interactWithLive(page, 524, 720, "ArrowRight");
}

test.describe("Milestone 320: 3-Step Discovery Card Universal Keyboard & Gamepad Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "steps via ], Digit3, Gamepad LB/RB, and dismisses cleanly with KeyB on 3-step walkthrough",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=breakfast");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate((key) => {
        localStorage.setItem(key, JSON.stringify(["charm-pins"]));
      }, DISCOVERY_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await unlockLassoInGymLive(page);

      const card = page.locator('.discovery-card[data-discovery-id="lasso"]');
      await expect(card).toBeVisible({ timeout: 6000 });
      await expect(card).toHaveAttribute("data-walkthrough", "true");
      await expect(card.locator(".discovery-step-counter")).toHaveText("1 / 3");

      // 1. BracketRight (`]`) advances 1 / 3 -> 2 / 3.
      await page.keyboard.press("BracketRight");
      await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");

      // 2. Digit3 jumps directly to 3 / 3.
      await page.keyboard.press("Digit3");
      await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");

      // 3. Gamepad LB (button 4) steps back 3 / 3 -> 2 / 3; RB (button 5) advances 2 / 3 -> 3 / 3.
      await pressPadLive(page, 4);
      await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");
      await pressPadLive(page, 5);
      await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");

      // 4. KeyB dismisses the Discovery Card cleanly.
      await page.keyboard.press("KeyB");
      await expect(card).toBeHidden({ timeout: 3000 });
      expect(await page.evaluate(() => document.documentElement.dataset.discovery)).toBeUndefined();
      expect(errors).toEqual([]);
    },
  );
});
