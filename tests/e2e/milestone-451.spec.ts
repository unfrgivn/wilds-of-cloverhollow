import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string, waitAfter = 1): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ] as const) {
    await hold(page, key, ticks);
  }
  for (let count = 0; count < 25; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing to Plaza Frog battle command menu");
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  if (!(await b.isVisible())) return;
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) return;
  const separated =
    boxA.x + boxA.width <= boxB.x + 1 ||
    boxB.x + boxB.width <= boxA.x + 1 ||
    boxA.y + boxA.height <= boxB.y + 1 ||
    boxB.y + boxB.height <= boxA.y + 1;
  expect(separated, `${label} must not overlap`).toBe(true);
}

async function clearWeatherStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("cloverhollow-weather");
    localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
  });
}

test.describe(
  "Milestone 449: Live Battle Sky Resonance Pill & Overworld Lantern-On Burst VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows Rainbow Sunshower Battle Sky Resonance pill cleanly at 1280x720 & 874x402, " +
        "hides on Clear sky, and triggers overworld lantern-on burst VFX on real L key",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          // 1. Desktop 1280x720: set Rainbow Sunshower via Photo Mode W and enter Plaza battle.
          await page.setViewportSize({ width: 1280, height: 720 });
          await openHarness(page);
          await clearWeatherStorage(page);
          await resetPaused(page, "plaza");

          await page.keyboard.press("KeyP");
          await step(page, 0);
          await page.keyboard.press("KeyW");
          await page.keyboard.press("Escape");
          await step(page, 1);
          await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

          await walkToFrogCommand(page);
          const pill = page.locator('.battle-weather-pill[data-weather="sunshower"]');
          await expect(pill).toBeVisible();
          await expect(pill).toHaveAttribute("role", "status");
          await expect(pill).toHaveAttribute("aria-live", "polite");
          await expect(pill).toHaveAttribute("aria-atomic", "true");
          await expect(pill.locator("svg")).toHaveCount(1);
          await expect(pill.locator(".battle-weather-label")).toHaveText("Rainbow Sunshower");
          await expect(pill.locator(".battle-weather-bonus")).toHaveText("+2 Curious/Hungry");

          const pillBox = await pill.boundingBox();
          expect(pillBox).not.toBeNull();
          if (pillBox !== null) {
            expect(pillBox.x).toBeGreaterThanOrEqual(0);
            expect(pillBox.y).toBeGreaterThanOrEqual(0);
            expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(1280);
            expect(pillBox.y + pillBox.height).toBeLessThanOrEqual(720);
          }
          await expectNoOverlap(pill, page.locator(".battle-calm"), "pill vs calm (1280)");
          await expectNoOverlap(pill, page.locator(".battle-foes"), "pill vs foes (1280)");
          await expectNoOverlap(pill, page.locator(".battle-commands"), "pill vs commands (1280)");
          await expectNoOverlap(pill, page.locator(".sticker-box"), "pill vs dialogue (1280)");
          await captureReview(page, testInfo, "m449-battle-weather-pill-1280.jpg");

          // 2. Phone touch 874x402: verify pill clears every battle HUD control cleanly.
          await page.setViewportSize({ width: 874, height: 402 });
          await page.evaluate(() => {
            document.documentElement.dataset.touch = "on";
          });
          await step(page, 1);
          await expect(pill).toBeVisible();
          const phoneBox = await pill.boundingBox();
          expect(phoneBox).not.toBeNull();
          if (phoneBox !== null) {
            expect(phoneBox.x).toBeGreaterThanOrEqual(0);
            expect(phoneBox.y).toBeGreaterThanOrEqual(0);
            expect(phoneBox.x + phoneBox.width).toBeLessThanOrEqual(874);
            expect(phoneBox.y + phoneBox.height).toBeLessThanOrEqual(402);
          }
          await expectNoOverlap(pill, page.locator(".battle-calm"), "pill vs calm (874)");
          await expectNoOverlap(pill, page.locator(".battle-foes"), "pill vs foes (874)");
          await expectNoOverlap(pill, page.locator(".battle-commands"), "pill vs commands (874)");
          await expectNoOverlap(pill, page.locator(".sticker-box"), "pill vs dialogue (874)");
          await captureReview(page, testInfo, "m449-battle-weather-pill-874.jpg");

          // 3. Reset sky to "clear" -> battle weather pill strictly hidden.
          await page.setViewportSize({ width: 1280, height: 720 });
          await clearWeatherStorage(page);
          await page.goto("./");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(page, "plaza");
          await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
          await walkToFrogCommand(page);
          await expect(page.locator(".battle-weather-pill")).toBeHidden();

          // 4. Overworld Lantern-On Burst VFX on ?qa=woods via real L key press.
          await page.goto("./?qa=woods");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await page.waitForFunction(() => {
            const hook = window.__cloverhollow;
            return hook !== undefined && hook.getState().area === "woods";
          });
          // Step into open woodland clearing so Fae & the UV prism burst are cleanly framed.
          await page.evaluate(() => window.__cloverhollow?.pause());
          await hold(page, "ArrowLeft", 48);
          await hold(page, "ArrowDown", 14);
          if ((await readState(page)).lantern) {
            // Switch lantern OFF first and confirm OFF toggle emits zero burst.
            await tapKey(page, "KeyL", 2);
            expect((await readState(page)).lantern).toBe(false);
          }
          expect((await renderInfo(page)).healBurst).toEqual({
            active: false,
            kind: null,
            particles: 0,
          });
          await page.evaluate(() => window.__cloverhollow?.resume());

          // Press real L key in live mode and freeze as soon as lantern-on burst is visible.
          await page.keyboard.press("KeyL");
          await page.waitForFunction(() => {
            const hook = window.__cloverhollow;
            if (hook === undefined) return false;
            const info = hook.renderInfo();
            if (info.healBurst.active && info.healBurst.kind === "lantern-on") {
              hook.pause();
              return true;
            }
            return false;
          });
          const burstInfo = await renderInfo(page);
          expect(burstInfo.lantern.on).toBe(true);
          expect(burstInfo.healBurst.active).toBe(true);
          expect(burstInfo.healBurst.kind).toBe("lantern-on");
          expect(burstInfo.healBurst.particles).toBeGreaterThanOrEqual(6);
          expect(burstInfo.healBurst.particles).toBeLessThanOrEqual(32);

          // Step a couple ticks into peak UV-prism expansion for a crisp review capture.
          await step(page, 6);
          await captureReview(page, testInfo, "m449-lantern-burst-vfx-1280.jpg");

          // Auto-clears cleanly once 32-tick duration completes.
          await step(page, 34);
          expect((await renderInfo(page)).healBurst).toEqual({
            active: false,
            kind: null,
            particles: 0,
          });
          expect(errors).toEqual([]);
        } finally {
          await clearWeatherStorage(page);
        }
      },
    );
  },
);
