import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
  return readState(page);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function openSkyAlmanac(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-weather-btn").click();
  await expect(page.locator(".journal-weather-card")).toBeVisible();
  await settleAnimations(page, ".journal-weather-overlay");
}

test.describe("Milestone 409: Overworld Level-Up Burst VFX & Sky Almanac Party Play", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "shows desktop 1-6 keycaps, live Party Play forecast, phone touch parity & level-up VFX",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Valley Sky Almanac desktop 1280x720: 1-6 keycaps + Digit4/Digit3 Party Play forecast.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on"]);
      await openSkyAlmanac(page);

      const almanac = page.locator(".journal-weather-card");
      const keycaps = almanac.locator(".journal-weather-key");
      await expect(keycaps).toHaveCount(6);
      await expect(keycaps).toHaveText(["1", "2", "3", "4", "5", "6"]);
      for (let i = 0; i < 6; i += 1) {
        await expect(keycaps.nth(i)).toBeVisible();
        await expect(keycaps.nth(i)).toHaveAttribute("aria-hidden", "true");
      }

      const effectRows = almanac.locator(".journal-weather-effect-row");
      await expect(effectRows).toHaveCount(5);
      const partyPlayKey = effectRows.nth(4).locator(".journal-weather-effect-key");
      const partyPlayVal = effectRows.nth(4).locator(".journal-weather-effect-val");
      await expect(partyPlayKey).toHaveText("Party Play");

      // Press 4 (Digit4 -> Blossom Breeze).
      await page.keyboard.press("Digit4");
      await expect(almanac).toHaveAttribute("data-weather-mode", "breeze-petals");
      await expect(partyPlayVal).toHaveText(
        "Maddie & friends swat floating cherry petals with pink sparkles!",
      );

      // Press 3 (Digit3 -> Rainbow Sunshower).
      await page.keyboard.press("Digit3");
      await expect(almanac).toHaveAttribute("data-weather-mode", "sunshower");
      await expect(partyPlayVal).toHaveText(
        "Sue & friends splash and puddle-tap with aqua raindrop sparkles!",
      );

      const desktopGeom = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-weather-card");
        if (card === null) return null;
        return {
          noVerticalScroll: card.scrollHeight <= card.clientHeight + 1,
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
        };
      });
      expect(desktopGeom).toEqual({ noVerticalScroll: true, noHorizontalOverflow: true });
      await captureReview(page, testInfo, "m409-sky-almanac-partyplay-1280");

      // Reset to Clear Skies before phone touch check.
      await page.keyboard.press("Digit1");
      await expect(almanac).toHaveAttribute("data-weather-mode", "clear");
      await page.keyboard.press("Escape");
      await step(page, 1);

      // 2. Phone touch 874x402: keycaps hidden, >= 44 px touch tiles, zero overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on"]);
      await openSkyAlmanac(page);

      await almanac.locator('.journal-weather-option[data-weather-mode="sunshower"]').click();
      await expect(partyPlayVal).toHaveText(
        "Sue & friends splash and puddle-tap with aqua raindrop sparkles!",
      );

      const phoneGeom = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-weather-card");
        const keys = [...document.querySelectorAll<HTMLElement>(".journal-weather-key")];
        const opts = [...document.querySelectorAll<HTMLElement>(".journal-weather-option")];
        if (card === null) return null;
        return {
          noVerticalScroll: card.scrollHeight <= card.clientHeight + 1,
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          allKeysHidden:
            keys.length === 6 && keys.every((k) => getComputedStyle(k).display === "none"),
          allTouchTiles:
            opts.length === 6 &&
            opts.every((el) => {
              const r = el.getBoundingClientRect();
              return r.height >= 44 && r.width >= 44;
            }),
        };
      });
      expect(phoneGeom).toEqual({
        noVerticalScroll: true,
        noHorizontalOverflow: true,
        allKeysHidden: true,
        allTouchTiles: true,
      });
      await captureReview(page, testInfo, "m409-sky-almanac-partyplay-874");

      // Reset weather preference to clear before battle test.
      await almanac.locator('.journal-weather-option[data-weather-mode="clear"]').click();
      await page.keyboard.press("Escape");
      await step(page, 1);

      // 3. Overworld Level-Up Golden Watercolor Burst VFX: real battle win in plaza at 19 XP.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await patchState(page, (state) => ({ ...state, xp: 19 }));

      const route = [
        ["ArrowDown", 25],
        ["ArrowLeft", 15],
        ["ArrowDown", 50],
        ["ArrowLeft", 35],
      ] as const;
      for (const [key, ticks] of route) {
        await page.keyboard.down(key);
        await step(page, ticks);
        await page.keyboard.up(key);
      }
      expect(await readBattle(page)).not.toBeNull();

      // Play battle up to the reward screen while paused, then finish revealing the reward line.
      for (let turns = 0; turns < 100; turns += 1) {
        const battle = await readBattle(page);
        if (battle === null || battle.phase === "reward") break;
        if (battle.phase === "check") await playBattleCheck(page);
        else await pressEnter(page);
      }
      expect((await readBattle(page))?.phase).toBe("reward");
      await step(page, 120);
      expect((await readBattle(page))?.phase).toBe("reward");

      // Switch to live real-time ticking, hold Enter to dismiss reward, and freeze on level-up VFX.
      const baseTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(baseTick + 3);

      await page.keyboard.down("Enter");
      try {
        await page.waitForFunction(() => {
          const hook = window.__cloverhollow;
          if (hook === undefined) return false;
          const burst = hook.renderInfo().healBurst;
          if (burst.active && burst.kind === "level-up") {
            hook.pause();
            return true;
          }
          return false;
        });
      } finally {
        await page.keyboard.up("Enter");
      }

      const burstStart = (await renderInfo(page)).healBurst;
      expect(burstStart.active).toBe(true);
      expect(burstStart.kind).toBe("level-up");
      expect(burstStart.particles).toBeGreaterThan(0);

      // Step to peak golden crown bloom so both VFX and level-up banner text are fully visible.
      await step(page, 12);
      const burstPeak = (await renderInfo(page)).healBurst;
      expect(burstPeak.active).toBe(true);
      expect(burstPeak.kind).toBe("level-up");
      expect(burstPeak.particles).toBeGreaterThan(0);
      await expect(page.locator(".sticker-text-revealed")).toContainText("reached level 2");
      await captureReview(page, testInfo, "m409-levelup-burst-vfx-1280");

      // Auto-clears cleanly after 50 ticks.
      await step(page, 50);
      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
