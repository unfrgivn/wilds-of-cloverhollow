import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, renderInfo, resetPaused, step } from "./helpers";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function grantLanternPaused(page: Page): Promise<void> {
  const current = await readState(page);
  const inkObj: unknown = JSON.parse(current.ink);
  if (!isRecord(inkObj) || !isRecord(inkObj.variablesState)) {
    throw new Error("Expected ink variablesState in current state");
  }
  const nextState = {
    ...current,
    ink: JSON.stringify({
      ...inkObj,
      variablesState: { ...inkObj.variablesState, has_lantern: true },
    }),
  };
  const payload = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok, "v11 importBackup should accept lantern patch").toBe(true);
  await step(page, 2);
}

test.describe("Milestone 274: Phone Playground & Vista Hygiene + Confirm Isolation", () => {
  test.setTimeout(longFlowTimeout);

  async function dismissBattleIfAny(page: Page): Promise<void> {
    for (let i = 0; i < 60; i += 1) {
      const cur = await readState(page);
      if (cur.battle === null) return;
      if (cur.battle.phase === "command") {
        await page.keyboard.press("ArrowUp");
        await step(page, 2);
        await page.keyboard.press("z");
        await step(page, 8);
      } else {
        await page.keyboard.press("z");
        await step(page, 10);
      }
    }
  }

  async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
    for (let iter = 0; iter < 120; iter += 1) {
      const state = await readState(page);
      if (state.battle !== null) {
        await dismissBattleIfAny(page);
        continue;
      }
      if (state.playground?.active !== undefined) return;
      const dx = tx - state.player.x;
      const dy = ty - state.player.y;
      if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;

      const keys: string[] = [];
      if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
      if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));

      for (const key of keys) await page.keyboard.down(key);
      await step(page, ticks);
      for (const key of keys) await page.keyboard.up(key);
    }
  }

  async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
    await page.keyboard.down(key);
    await step(page, 1);
    await page.keyboard.up(key);
    if (waitAfter > 0) await step(page, waitAfter);
  }

  test(
    "phone Playground Swing shows Pump & Hop Off pills, hides chrome, and never pets Maddie",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "playground");
      await grantLanternPaused(page);

      const html = page.locator("html");
      const stick = page.locator(".touch-stick");
      const menu = page.locator(".touch-menu");
      const lantern = page.locator(".touch-lantern");
      const rideBar = page.locator(".touch-ride-bar");
      const pumpBtn = page.locator(".touch-ride-pump");
      const exitBtn = page.locator(".touch-ride-exit");

      await expect(html).toHaveAttribute("data-touch", "on");
      await expect(page.locator(".touch-dash")).toHaveCount(0);
      await expect(page.locator(".touch-confirm")).toHaveCount(0);
      await expect(page.locator(".touch-cancel")).toHaveCount(0);
      await expect(stick).toBeVisible();
      await expect(menu).toBeVisible();
      await expect(lantern).toBeVisible();
      await expect(rideBar).toBeHidden();

      // Walk to the Playground bench first to verify tappable SIT prompt on touch.
      await walkTo(page, 750, 225);
      await expect(page.locator(".sticker-prompt")).toBeVisible();
      await expect(page.locator(".sticker-prompt span")).toHaveText("SIT");
      await page.locator(".sticker-prompt").tap();
      await step(page, 3);
      expect((await renderInfo(page)).resting).toBe("playground-bench");
      // Stand up via moving away.
      await walkTo(page, 620, 620);
      expect((await renderInfo(page)).resting).toBeNull();

      // Walk with real arrow keys to the Playground swing set at (535, 445) with Maddie trailing.
      await walkTo(page, 535, 472);
      expect((await renderInfo(page)).prompt.label).toBe("SWING");

      // Hop onto the Swing via prompt tap -> data-playground="open", no accidental pet reaction.
      await page.locator(".sticker-prompt").tap();
      await step(page, 4);
      expect((await renderInfo(page)).playground.activeKind).toBe("swing");
      expect((await renderInfo(page)).petting).toBeNull();
      await expect(html).toHaveAttribute("data-playground", "open");
      await expect(html).toHaveAttribute("data-playground-pump", "on");
      await expect(html).not.toHaveAttribute("data-vista", "open");
      await expect(stick).toBeHidden();
      await expect(menu).toBeHidden();
      await expect(lantern).toBeHidden();
      await expect(rideBar).toBeVisible();
      await expect(pumpBtn).toBeVisible();
      await expect(pumpBtn).toHaveText("Pump");
      await expect(exitBtn).toBeVisible();
      await expect(exitBtn).toHaveText("Hop Off");

      // Tap direct-touch Pump pill -> increments pumps and STILL never pets Maddie!
      await pumpBtn.tap();
      await step(page, 6);
      const afterPump = await renderInfo(page);
      expect(afterPump.playground.activeKind).toBe("swing");
      expect(afterPump.playground.pumps).toBeGreaterThanOrEqual(1);
      expect(afterPump.petting).toBeNull();

      // Tap direct-touch Hop Off pill -> clears data-playground and restores phone touch chrome.
      await exitBtn.tap();
      await step(page, 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(html).not.toHaveAttribute("data-playground", "open");
      await expect(html).not.toHaveAttribute("data-playground-pump", "on");
      await expect(rideBar).toBeHidden();
      await expect(stick).toBeVisible();
      await expect(menu).toBeVisible();
      await expect(lantern).toBeVisible();

      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
      await context.close();
    },
  );

  test(
    "phone Bay Vista Binoculars shows Back pill only, hides vitals & QA trigger, and exits on tap",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "bay");

      const html = page.locator("html");
      const vitals = page.locator(".overworld-vitals");
      const qaTrigger = page.locator(".qa-touch-trigger");
      const stick = page.locator(".touch-stick");
      const menu = page.locator(".touch-menu");
      const rideBar = page.locator(".touch-ride-bar");
      const pumpBtn = page.locator(".touch-ride-pump");
      const exitBtn = page.locator(".touch-ride-exit");

      await expect(html).toHaveAttribute("data-touch", "on");
      await expect(vitals).toBeVisible();
      await expect(qaTrigger).toBeVisible();

      // Walk with real arrow keys to Bubblegum Bay's brass vista binoculars at (822, 355).
      await walkTo(page, 822, 355);
      expect((await renderInfo(page)).prompt.label).toBe("PEEK");

      await tapKey(page, "z", 6);
      expect((await renderInfo(page)).playground.activeKind).toBe("binoculars");
      await expect(html).toHaveAttribute("data-playground", "open");
      await expect(html).toHaveAttribute("data-vista", "open");
      await expect(html).not.toHaveAttribute("data-playground-pump", "on");
      await expect(vitals).toBeHidden();
      await expect(qaTrigger).toBeHidden();
      await expect(stick).toBeHidden();
      await expect(menu).toBeHidden();
      await expect(rideBar).toBeVisible();
      await expect(pumpBtn).toBeHidden();
      await expect(exitBtn).toBeVisible();
      await expect(exitBtn).toHaveText("Back");

      // Tap Back pill cleanly -> both flags clear and HUD chrome restores.
      await exitBtn.tap();
      await step(page, 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(html).not.toHaveAttribute("data-playground", "open");
      await expect(html).not.toHaveAttribute("data-vista", "open");
      await expect(rideBar).toBeHidden();
      await expect(vitals).toBeVisible();
      await expect(qaTrigger).toBeVisible();
      await expect(stick).toBeVisible();
      await expect(menu).toBeVisible();

      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
      await context.close();
    },
  );
});
