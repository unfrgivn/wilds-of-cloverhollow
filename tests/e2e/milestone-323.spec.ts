import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

const SAVE_KEYS = [
  "CapacitorStorage.cloverhollow-save",
  "CapacitorStorage.cloverhollow-save-slot-1",
  "CapacitorStorage.cloverhollow-save-slot-2",
  "CapacitorStorage.cloverhollow-save-slot-3",
  "CapacitorStorage.cloverhollow-active-slot",
  "CapacitorStorage.cloverhollow-save-meta",
] as const;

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

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function unlockAllLaunchers(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    inkObj.variablesState.milo_revealed = true;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const cmd of ["keepsakes on", "stickers all"]) {
    await page.keyboard.type(cmd);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

test.describe(
  "Milestone 323: Save Bookmarks & Field Treasures Keyboard + Gamepad LB/RB Parity",
  () => {
  test.setTimeout(longFlowTimeout);

  test(
    "drives Title Save Bookmarks with Digit3, Gamepad LB/RB, [/], and KeyB dismiss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await installGamepad(page);

      try {
        await page.goto("./?qa=breakfast");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 0);
        const slot1Payload = serializeSave(await readState(page));

        await page.goto("./?qa=bay-bluebird");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 0);
        const slot2Payload = serializeSave(await readState(page));

        await page.evaluate(
          ({ keys, s1, s2 }) => {
            for (const key of keys) localStorage.removeItem(key);
            localStorage.setItem("CapacitorStorage.cloverhollow-save-slot-1", s1);
            localStorage.setItem("CapacitorStorage.cloverhollow-save-slot-2", s2);
            localStorage.setItem("CapacitorStorage.cloverhollow-active-slot", "1");
          },
          { keys: SAVE_KEYS, s1: slot1Payload, s2: slot2Payload },
        );

        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await step(page, 1);

        const overlay = page.locator(".save-bookmarks-overlay");
        const trigger = page.locator(".title-bookmarks-btn");
        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');

        await page.keyboard.press("KeyB");
        await expect(overlay).toBeVisible();
        await expect(card1).toHaveClass(/is-selected/);

        // Real Digit3 selects Slot 3 directly.
        await page.keyboard.press("Digit3");
        await expect(card3).toHaveClass(/is-selected/);
        await expect(card3.locator('[data-action="start-fresh"]')).toBeFocused();

        // Gamepad LB (button 4) steps Slot 3 -> Slot 2 (occupied).
        await pressPad(page, 4);
        await expect(card2).toHaveClass(/is-selected/);
        await expect(card2.locator('[data-action="play"]')).toBeFocused();

        // Gamepad RB (button 5) steps Slot 2 -> Slot 3 cleanly even from an occupied card.
        await pressPad(page, 5);
        await expect(card3).toHaveClass(/is-selected/);
        await expect(card3.locator('[data-action="start-fresh"]')).toBeFocused();

        // Real BracketLeft / BracketRight and Digit1 / Digit2 also step slots cleanly.
        await page.keyboard.press("BracketLeft");
        await expect(card2).toHaveClass(/is-selected/);
        await page.keyboard.press("BracketRight");
        await expect(card3).toHaveClass(/is-selected/);
        await page.keyboard.press("Digit1");
        await expect(card1).toHaveClass(/is-selected/);
        await page.keyboard.press("Digit2");
        await expect(card2).toHaveClass(/is-selected/);

        // Real KeyB dismisses Save Bookmarks cleanly and restores focus to trigger.
        await page.keyboard.press("KeyB");
        await expect(overlay).toBeHidden();
        await expect(trigger).toBeFocused();

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(async (keys) => {
          await window.__cloverhollow?.save.clear();
          for (const key of keys) localStorage.removeItem(key);
        }, SAVE_KEYS);
      }
    },
  );

  test(
    "steps Field Treasures Collections Hub shelf with ] / [ and Gamepad RB (5) / LB (4)",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await installGamepad(page);
      await openHarness(page);
      await resetPaused(page, "plaza");
      await unlockAllLaunchers(page);

      await tapKey(page, "j");
      const book = page.locator(".journal-book");
      await expect(book).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();

      const card = page.locator(".journal-treasures-card");
      await expect(card).toBeVisible();
      await expect(card.locator(".journal-treasures-hub-count")).toHaveText("12 Albums & Guides");

      // Real ] focuses Quests (.journal-chronicle-btn).
      await page.keyboard.press("BracketRight");
      await expect(card.locator(".journal-chronicle-btn")).toBeFocused();

      // Gamepad RB (button 5) steps Quests -> Skills -> Cast.
      await pressPad(page, 5);
      await expect(card.locator(".journal-skill-book-btn")).toBeFocused();
      await pressPad(page, 5);
      await expect(card.locator(".journal-cast-btn")).toBeFocused();

      // Gamepad LB (button 4) steps back Cast -> Skills, and real [ steps Skills -> Quests.
      await pressPad(page, 4);
      await expect(card.locator(".journal-skill-book-btn")).toBeFocused();
      await page.keyboard.press("BracketLeft");
      await expect(card.locator(".journal-chronicle-btn")).toBeFocused();

      // Underlying Journal page must stay pinned on MAP throughout.
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await expect(card).toBeVisible();

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
