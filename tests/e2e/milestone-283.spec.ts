import { expect, test, type Page } from "@playwright/test";
import type { State, Wild } from "../../src/core";
import { longFlowTimeout, readState, renderInfo, resetPaused, step } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

async function importPatchedState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<void> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const payload = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
}

test.describe("Milestone 283: Touch Wayfinder Specificity & Discovery Walkthrough Polish", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "phone 874x402 hides .hud-wayfinder-touch & .maddie-hint on Swing and Vista, then restores",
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
        await resetPaused(page, "playground");
        await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
        await step(page, 1);

        const html = page.locator("html");
        const touchPill = page.locator('.hud-wayfinder-touch[data-hint="ask-maddie-touch"]');
        const maddieHint = page.locator(".maddie-hint");

        await expect(html).toHaveAttribute("data-touch", "on");
        await expect(touchPill).toBeVisible();

        // Walk to Cloverhollow Playground Swing at (535, 445).
        await walkTo(page, 620, 620);
        await walkTo(page, 535, 472);
        expect((await renderInfo(page)).prompt.label).toBe("SWING");

        // Summon Maddie hint right before hopping onto Swing to verify playground hides both!
        await touchPill.tap();
        await step(page, 1);
        await expect(maddieHint).toBeVisible();

        // Hop onto Swing -> data-playground="open" hides BOTH paw-compass pill & Maddie bubble.
        await tapKey(page, "z", 4);
        await expect(html).toHaveAttribute("data-playground", "open");
        await expect(touchPill).toBeHidden();
        await expect(maddieHint).toBeHidden();

        // Step off Swing -> data-playground clears and touch paw-compass pill reappears cleanly.
        await tapKey(page, "x", 4);
        await expect(html).not.toHaveAttribute("data-playground", "open");
        await expect(touchPill).toBeVisible();

        // Bay Vista Binoculars -> data-vista="open" & data-playground="open" hide touch pill.
        await resetPaused(page, "bay");
        await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
        await step(page, 1);
        await expect(touchPill).toBeVisible();

        await walkTo(page, 822, 355);
        expect((await renderInfo(page)).prompt.label).toBe("PEEK");
        await tapKey(page, "z", 6);
        await expect(html).toHaveAttribute("data-vista", "open");
        await expect(html).toHaveAttribute("data-playground", "open");
        await expect(touchPill).toBeHidden();

        // Step back from Vista Binoculars -> touch paw-compass pill returns cleanly.
        await tapKey(page, "x", 4);
        await expect(html).not.toHaveAttribute("data-vista", "open");
        await expect(html).not.toHaveAttribute("data-playground", "open");
        await expect(touchPill).toBeVisible();

        await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );

  test(
    "phone 874x402 live Lantern Discovery hides touch pill, sets aria-atomic, plays page-turn",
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
        await page.evaluate((key) => {
          localStorage.setItem(key, JSON.stringify(["charm-pins", "dual-combos"]));
        }, DISCOVERY_STORAGE_KEY);
        await page.reload();
        await page.waitForFunction(() => Boolean(window.__cloverhollow));

        // Warm WebAudio with a real gesture so sound.effects() logs companion foley cleanly.
        await page.keyboard.press("Shift");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
          .toBe("running");

        await resetPaused(page, "pass");
        await page.evaluate(() => {
          window.__cloverhollow?.settings.setKeyHints(true);
          window.__cloverhollow?.settings.setTextSpeed("instant");
        });

        // Place a calmed Hiker Hamster directly in front of Fae so talking grants has_lantern live.
        await importPatchedState(
          page,
          (state) => {
            const calmHamster: Wild = {
              kind: "hamster",
              den: 0,
              mood: "calm",
              x: state.player.x + 36,
              y: state.player.y,
              home: { x: state.player.x + 36, y: state.player.y },
              target: { x: state.player.x + 36, y: state.player.y },
              pauseTicks: 600,
              cooldownTicks: 0,
              facing: "left",
              moving: false,
              notice: 0,
            };
            return {
              ...state,
              facing: "right",
              wild: [calmHamster],
            };
          },
          { has_lantern: false, jordan_joined: true },
        );

        const html = page.locator("html");
        const touchPill = page.locator('.hud-wayfinder-touch[data-hint="ask-maddie-touch"]');
        await expect(html).toHaveAttribute("data-touch", "on");
        await expect(touchPill).toBeVisible();

        // Resume live simulation so talking to the calmed hamster unlocks has_lantern live.
        await page.evaluate(() => window.__cloverhollow?.resume());
        await expect
          .poll(async () => (await renderInfo(page)).prompt.visible, { timeout: 3000 })
          .toBe(true);

        await page.keyboard.press("KeyZ");
        await expect
          .poll(async () => (await readState(page)).dialogue !== null, { timeout: 3000 })
          .toBe(true);

        for (let guard = 0; guard < 25; guard += 1) {
          if ((await readState(page)).dialogue === null) break;
          await page.keyboard.press("KeyZ");
          await page.waitForTimeout(80);
        }

        // Celebratory 3-step Blacklight Lantern Discovery Card opens live!
        const card = page.locator('.discovery-card[data-discovery-id="lantern"]');
        await expect(card).toBeVisible({ timeout: 6000 });
        await expect(html).toHaveAttribute("data-discovery", "open");
        await expect(touchPill).toBeHidden();

        const stepCounter = card.locator(".discovery-step-counter");
        await expect(stepCounter).toBeVisible();
        await expect(stepCounter).toHaveText("1 / 3");
        await expect(stepCounter).toHaveAttribute("aria-live", "polite");
        await expect(stepCounter).toHaveAttribute("aria-atomic", "true");

        // Advance Step 1 -> Step 2 via real touch tap and confirm "page-turn" foley fires!
        const beforeCount = await page.evaluate(
          () => window.__cloverhollow?.sound.effects().length ?? 0,
        );
        const nextBtn = card.locator(".discovery-dismiss-btn");
        const nextBox = await nextBtn.boundingBox();
        if (nextBox === null) throw new Error("Expected discovery Next button bounding box");
        await page.touchscreen.tap(
          nextBox.x + nextBox.width / 2,
          nextBox.y + nextBox.height / 2,
        );
        await expect(stepCounter).toHaveText("2 / 3");

        const newEffects = await page.evaluate(
          (start) => (window.__cloverhollow?.sound.effects() ?? []).slice(start),
          beforeCount,
        );
        expect(newEffects).toContain("page-turn");

        // Advance to Step 3 and dismiss -> touch paw-compass pill reappears cleanly!
        await page.keyboard.press("ArrowRight");
        await expect(stepCounter).toHaveText("3 / 3");
        await page.keyboard.press("Enter");
        await expect(card).toBeHidden({ timeout: 3000 });
        await expect(html).not.toHaveAttribute("data-discovery", "open");
        await expect(touchPill).toBeVisible();

        await page.evaluate(() => {
          window.__cloverhollow?.settings.setKeyHints(false);
          window.__cloverhollow?.save.clear();
        });
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
});
