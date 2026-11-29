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

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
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
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

async function walkToPlazaSwBench(page: Page): Promise<void> {
  await walk(page, "y", 920);
  await walk(page, "x", 690);
  await walk(page, "y", 640);
  const state = await readState(page);
  expect(Math.hypot(state.player.x - 690, state.player.y - 640)).toBeLessThan(64);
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
  "Milestone 436: Cozy Rest-Spot Living Serenity (Biome Motes & Storybook Rest Plaque)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "renders Storybook Rest Plaque, continuous resting motes past burst, and hides on movement",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        // Deplete vitals so sitting triggers the initial 48-tick rest-heal burst too.
        await patchState(page, (state) => ({ ...state, life: 2, magic: 1 }));
        await walkToPlazaSwBench(page);

        const plaque = page.locator(".rest-plaque");
        await expect(plaque).toBeHidden();
        expect((await renderInfo(page)).restingMotes).toBe(0);

        // Press real Enter to sit down at Town Plaza's southwest fountain bench.
        await tapKey(page, "Enter");

        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-biome", "town");
        await expect(plaque).toHaveAttribute("data-spot", "plaza-sw-bench");
        await expect(plaque.locator(".rest-plaque-title")).toContainText("Fountain Bench");
        await expect(plaque.locator(".rest-plaque-chip")).toContainText("♥ Rested & Refreshed");
        await expect(plaque.locator(".rest-plaque-hint")).toContainText("Move or Z to stand");

        const medallion = plaque.locator(".rest-plaque-fae");
        await expect(medallion).toHaveAttribute("data-cast", "fae");
        await expect(medallion).toHaveAttribute("data-expression", "happy");
        await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

        // Initial rest-heal burst is active right on sit.
        const burstStart = await renderInfo(page);
        expect(burstStart.resting).toBe("plaza-sw-bench");
        expect(burstStart.healBurst.active).toBe(true);
        expect(burstStart.healBurst.kind).toBe("rest-heal");

        // Step past the 48-tick rest-heal burst -> continuous calm resting motes stay active!
        await step(page, 56);
        const serenity = await renderInfo(page);
        expect(serenity.resting).toBe("plaza-sw-bench");
        expect(serenity.healBurst).toEqual({ active: false, kind: null, particles: 0 });
        expect(serenity.restingMotes).toBeGreaterThanOrEqual(4);
        await expect(plaque).toBeVisible();

        await captureReview(page, testInfo, "m436-rest-serenity-1280.jpg");

        // Press ArrowRight to stand up -> plaque & resting motes clear immediately.
        await tapKey(page, "ArrowRight");
        await expect(plaque).toBeHidden();
        const afterStand = await renderInfo(page);
        expect(afterStand.resting).toBeNull();
        expect(afterStand.restingMotes).toBe(0);

        expect(pageErrors).toEqual([]);
      },
    );

    test(
      "fits 874x402 phone touch cleanly clear of touch controls with zero horizontal overflow",
      { tag: "@smoke" },
      async ({ browser }, testInfo) => {
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "plaza");

        await walkToPlazaSwBench(page);
        await tapKey(page, "Enter");
        await step(page, 56);

        const plaque = page.locator(".rest-plaque");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-biome", "town");
        await expect(plaque.locator(".rest-plaque-fae")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        await expect(plaque.locator(".rest-plaque-hint")).toContainText("Tap to stand");

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, "874x402 phone viewport must have zero horizontal overflow").toBe(false);

        const plaqueBox = await plaque.boundingBox();
        expect(plaqueBox).not.toBeNull();
        expect(plaqueBox?.x ?? -1).toBeGreaterThanOrEqual(0);
        expect((plaqueBox?.x ?? 0) + (plaqueBox?.width ?? 0)).toBeLessThanOrEqual(874);
        expect((plaqueBox?.y ?? 0) + (plaqueBox?.height ?? 0)).toBeLessThanOrEqual(402);

        await expectNoOverlap(plaque, page.locator(".touch-stick"), "rest plaque vs touch stick");
        await expectNoOverlap(
          plaque,
          page.locator(".touch-buttons"),
          "rest plaque vs touch buttons",
        );
        await expectNoOverlap(
          plaque,
          page.locator(".overworld-vitals"),
          "rest plaque vs overworld vitals",
        );

        await captureReview(page, testInfo, "m436-rest-serenity-874.jpg");
        expect(pageErrors).toEqual([]);
        await context.close();
      },
    );
  },
);
