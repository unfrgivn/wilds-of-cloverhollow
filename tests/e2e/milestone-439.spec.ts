import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, readState, renderInfo, resetPaused, step, walk } from "./helpers";

const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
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
    if ((await readState(page)).dialogue === null) break;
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
  await interactWithLive(page, 524, 720, "ArrowRight");
  await interactWithLive(page, 483, 456, "ArrowUp");
  await interactWithLive(page, 524, 720, "ArrowRight");
}

test.describe(
  "Milestone 438: Seated Touch SIT Suppression & Discovery Walkthrough Progress Bar + Keys",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "phone 874x402 touch: SIT prompt shows before sitting and hides cleanly while resting",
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

        await walk(page, "y", 920);
        await walk(page, "x", 690);
        await walk(page, "y", 640);

        // Before sitting, the floating SIT prompt is visible on touch.
        const prompt = page.locator(".sticker-prompt");
        await expect(prompt).toBeVisible();
        await expect(prompt.locator("span")).toHaveText("SIT");
        expect((await renderInfo(page)).prompt.visible).toBe(true);
        expect((await renderInfo(page)).prompt.label).toBe("SIT");

        // Sit down -> Rest Plaque appears & floating SIT prompt is strictly hidden!
        await tapKey(page, "Enter");
        await step(page, 56);

        const plaque = page.locator(".rest-plaque");
        await expect(plaque).toBeVisible();
        await expect(plaque.locator(".rest-plaque-fae")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );
        await expect(prompt).toBeHidden();
        const seatedInfo = await renderInfo(page);
        expect(seatedInfo.resting).toBe("plaza-sw-bench");
        expect(seatedInfo.restingMotes).toBeGreaterThanOrEqual(4);
        expect(seatedInfo.prompt.visible).toBe(false);

        await plaque.evaluate((el) =>
          Promise.all(
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
              .map((a) => a.finished.catch(() => undefined)),
          ),
        );
        await captureReview(page, testInfo, "m438-rest-clean-touch-874.jpg");

        // Stand up -> Rest Plaque hides cleanly.
        await tapKey(page, "ArrowRight");
        await expect(plaque).toBeHidden();
        expect((await renderInfo(page)).resting).toBeNull();

        expect(pageErrors).toEqual([]);
        await context.close();
      },
    );

    test(
      "desktop 1280x720: Discovery walkthrough progress bar + Digit1-3, [/], Home/End & Tablist",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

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

        const progress = card.locator(".discovery-step-progress");
        const fill = card.locator(".discovery-step-progress-fill");
        await expect(progress).toBeVisible();
        await expect(progress).toHaveAttribute("role", "progressbar");
        await expect(progress).toHaveAttribute("aria-valuemin", "1");
        await expect(progress).toHaveAttribute("aria-valuemax", "3");
        await expect(progress).toHaveAttribute("aria-valuenow", "1");
        await expect(progress).toHaveAttribute("aria-label", "Walkthrough step 1 of 3");
        await expect(fill).toHaveAttribute("style", /width:\s*33%/);

        // Digit3 jumps immediately to Step 3 ("Got it!").
        await page.keyboard.press("Digit3");
        await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
        await expect(progress).toHaveAttribute("aria-valuenow", "3");
        await expect(progress).toHaveAttribute("aria-label", "Walkthrough step 3 of 3");
        await expect(card.locator(".discovery-dismiss-btn")).toHaveText("Got it!");
        await expect(fill).toHaveAttribute("style", /width:\s*100%/);

        // BracketLeft (`[`) steps to Step 2.
        await page.keyboard.press("BracketLeft");
        await expect(card.locator(".discovery-step-counter")).toHaveText("2 / 3");
        await expect(progress).toHaveAttribute("aria-valuenow", "2");
        await expect(progress).toHaveAttribute("aria-label", "Walkthrough step 2 of 3");
        await expect(fill).toHaveAttribute("style", /width:\s*67%/);

        // Settle entrance animation and capture Step 2 showing 67% progress bar + Back/Dots/Next.
        await card.evaluate((el) =>
          Promise.all(
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
              .map((a) => a.finished.catch(() => undefined)),
          ),
        );
        await captureReview(page, testInfo, "m438-discovery-progress-1280.jpg");

        // Home jumps to Step 1; End jumps to Step 3.
        await page.keyboard.press("Home");
        await expect(card.locator(".discovery-step-counter")).toHaveText("1 / 3");
        await expect(progress).toHaveAttribute("aria-valuenow", "1");

        await page.keyboard.press("End");
        await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
        await expect(progress).toHaveAttribute("aria-valuenow", "3");

        // W3C ARIA 1.2 Tablist arrow wrap when focused on a dot tab.
        const dots = card.locator(".discovery-step-dot");
        await dots.nth(2).focus();
        await page.keyboard.press("ArrowRight");
        await expect(card.locator(".discovery-step-counter")).toHaveText("1 / 3");
        await expect(dots.nth(0)).toBeFocused();
        await page.keyboard.press("ArrowLeft");
        await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
        await expect(dots.nth(2)).toBeFocused();

        // OS-modified Ctrl+1 is strictly ignored (stays on Step 3).
        await page.keyboard.press("Control+Digit1");
        await expect(card.locator(".discovery-step-counter")).toHaveText("3 / 3");
        await expect(progress).toHaveAttribute("aria-valuenow", "3");

        // Clean dismiss.
        await page.keyboard.press("Escape");
        await expect(card).toBeHidden({ timeout: 3000 });
        expect(pageErrors).toEqual([]);
      },
    );
  },
);
