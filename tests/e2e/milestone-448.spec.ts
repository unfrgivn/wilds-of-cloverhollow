import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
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

async function patchState(page: Page, mutate: (state: State) => State): Promise<void> {
  const next = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: next });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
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

test.describe(
  "Milestone 447: Cloverhollow Playground Living Joy VFX, Activity Plaque & Heal-Toast Medallion",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "renders Storybook Playground Plaque on Meadow Swings, hides in Photo Mode & on Hop Off, " +
        "and frames Overworld Heal Toast with Fae medallion",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "playground");

        const plaque = page.locator(".playground-plaque");
        await expect(plaque).toBeHidden();

        // 1. Walk to Meadow Swings (535, 445), board with Enter/Z, and pump twice!
        await walkTo(page, 620, 620);
        await walkTo(page, 535, 472);
        await tapKey(page, "Enter", 10);
        expect((await renderInfo(page)).playground.activeKind).toBe("swing");

        await tapKey(page, "z", 8);
        await tapKey(page, "z", 8);
        const swingInfo = await renderInfo(page);
        expect(swingInfo.playground.pumps).toBeGreaterThanOrEqual(2);

        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-kind", "swing");
        await expect(plaque).toHaveAttribute("role", "status");
        await expect(plaque).toHaveAttribute("aria-live", "polite");
        await expect(plaque).toHaveAttribute("aria-atomic", "true");
        await expect(plaque.locator(".playground-plaque-title")).toContainText("Meadow Swings");
        await expect(plaque.locator(".playground-plaque-chip")).toContainText("2 pumps");
        await expect(plaque.locator(".playground-plaque-hint")).toBeVisible();

        const swingPortraits = plaque.locator(".playground-plaque-portraits .portrait-medallion");
        await expect(swingPortraits).toHaveCount(1);
        await expect(swingPortraits.first()).toHaveAttribute("data-cast", "fae");
        await expect(swingPortraits.first()).toHaveAttribute("data-expression", "happy");
        await expect(swingPortraits.first()).toHaveAttribute("data-portrait-loaded", "true");

        await captureReview(page, testInfo, "m447-playground-swings-1280.jpg");

        // Strictly hidden in Photo Mode!
        await tapKey(page, "p", 2);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
        await expect(plaque).toBeHidden();
        await tapKey(page, "p", 2);
        await expect(plaque).toBeVisible();

        // Hop off with X -> hides immediately.
        await tapKey(page, "x", 4);
        expect((await renderInfo(page)).playground.activeKind).toBeNull();
        await expect(plaque).toBeHidden();

        // 2. Verify smiling Fae circular medallion on Overworld Heal Toast at Plaza bench.
        await resetPaused(page, "plaza");
        await patchState(page, (state) => ({ ...state, life: 2, magic: 1 }));
        await walk(page, "y", 920);
        await walk(page, "x", 690);
        await walk(page, "y", 640);
        await tapKey(page, "Enter", 4);

        const healToast = page.locator(".overworld-heal-toast");
        await expect(healToast).toBeVisible();
        await expect(healToast).toHaveText("Rested! Life & Magic full");
        const healFae = healToast.locator(".overworld-heal-toast-fae");
        await expect(healFae).toHaveAttribute("data-cast", "fae");
        await expect(healFae).toHaveAttribute("data-expression", "happy");
        await expect(healFae).toHaveAttribute("data-portrait-loaded", "true");

        expect(errors).toEqual([]);
      },
    );

    test(
      "shows Fae + Seesaw Partner watercolor medallions on 874x402 phone touch with zero overlap",
      { tag: "@smoke" },
      async ({ browser }, testInfo) => {
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "playground");

        // Walk directly onto the left end of Clover Seesaw (936, 440) and bounce with partner!
        await walkTo(page, 898, 440);
        await page.keyboard.down("ArrowRight");
        await step(page, 18);
        await page.keyboard.up("ArrowRight");
        await step(page, 18);

        const onSeesaw = await renderInfo(page);
        expect(onSeesaw.playground.activeKind).toBe("seesaw");
        expect(onSeesaw.playground.partnerId).toBeTruthy();

        await tapKey(page, "z", 10);
        expect((await renderInfo(page)).playground.bounces).toBeGreaterThanOrEqual(1);

        const plaque = page.locator(".playground-plaque");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-kind", "seesaw");
        await expect(plaque.locator(".playground-plaque-title")).toContainText("Clover Seesaw");
        await expect(plaque.locator(".playground-plaque-hint")).toBeHidden();

        const medallions = plaque.locator(".playground-plaque-portraits .portrait-medallion");
        await expect(medallions).toHaveCount(2);
        await expect(medallions.nth(0)).toHaveAttribute("data-cast", "fae");
        await expect(medallions.nth(0)).toHaveAttribute("data-expression", "happy");
        await expect(medallions.nth(0)).toHaveAttribute("data-portrait-loaded", "true");
        await expect(medallions.nth(1)).toHaveAttribute(
          "data-cast",
          onSeesaw.playground.partnerId ?? "",
        );
        await expect(medallions.nth(1)).toHaveAttribute("data-expression", "happy");
        await expect(medallions.nth(1)).toHaveAttribute("data-portrait-loaded", "true");

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, "874x402 phone viewport must have zero horizontal overflow").toBe(false);

        const plaqueBox = await plaque.boundingBox();
        expect(plaqueBox).not.toBeNull();
        expect(plaqueBox?.x ?? -1).toBeGreaterThanOrEqual(0);
        expect((plaqueBox?.x ?? 0) + (plaqueBox?.width ?? 0)).toBeLessThanOrEqual(874);
        expect((plaqueBox?.y ?? 0) + (plaqueBox?.height ?? 0)).toBeLessThanOrEqual(402);

        await expectNoOverlap(plaque, page.locator(".touch-ride-bar"), "plaque vs touch-ride-bar");
        await expectNoOverlap(plaque, page.locator(".touch-pad"), "plaque vs touch-pad");
        await expectNoOverlap(plaque, page.locator(".overworld-vitals"), "plaque vs vitals");
        await expectNoOverlap(plaque, page.locator(".touch-menu"), "plaque vs touch-menu");

        await captureReview(page, testInfo, "m447-playground-seesaw-874.jpg");

        await tapKey(page, "x", 4);
        expect((await renderInfo(page)).playground.activeKind).toBeNull();
        await expect(plaque).toBeHidden();

        expect(errors).toEqual([]);
        await context.close();
      },
    );
  },
);
