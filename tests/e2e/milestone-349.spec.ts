import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function pressShortcut(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await step(page, 2);
}

async function walkToIslandBell(page: Page): Promise<void> {
  await page.keyboard.down("ArrowLeft");
  await step(page, 20);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowUp");
  await step(page, 40);
  await page.keyboard.up("ArrowUp");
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
    animations: "disabled",
  });
}

test.describe("Milestone 348: Colorblind-Accessible Harmony Flute Wheel & Shortcuts", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders WCAG 1.4.1 glyphs, active-step halo, Fae expressions, live status & Digit1-4/KeyB",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "island");
      await walkToIslandBell(page);

      // 1. Open Harmony Flute Shrine Wheel via real 'f' key.
      await tapKey(page, "KeyF");
      const wheel = page.locator(".flute-wheel");
      await expect(wheel).toBeVisible();

      const portrait = wheel.locator('.flute-wheel-portrait[data-portrait-loaded="true"]');
      await expect(portrait).toBeVisible();
      await expect(portrait).toHaveAttribute("data-cast", "fae");
      await expect(portrait).toHaveAttribute("data-expression", "determined");

      const clueDots = wheel.locator(".flute-wheel-clue-dot");
      await expect(clueDots).toHaveCount(3);
      await expect(clueDots.nth(0)).toHaveText("▲");
      await expect(clueDots.nth(1)).toHaveText("▶\uFE0E");
      await expect(clueDots.nth(2)).toHaveText("◀\uFE0E");
      await expect(clueDots.nth(0)).toHaveClass(/is-next/);
      await expect(clueDots.nth(0)).not.toHaveClass(/is-done/);

      const statusEl = wheel.locator(".flute-wheel-status");
      await expect(statusEl).toHaveAttribute("role", "status");
      await expect(statusEl).toHaveAttribute("aria-live", "polite");
      await expect(statusEl).toHaveAttribute("aria-atomic", "true");
      await expect(statusEl).toHaveText("Play the 3-note melody");

      await expect(wheel.locator(".flute-wheel-key")).toHaveCount(4);
      await expect(wheel.locator(".flute-wheel-key").nth(0)).toBeVisible();

      // 2. Press real Digit1 (Red / Up) -> orb 0 fills with ▲, dot 0 done, dot 1 next.
      await pressShortcut(page, "Digit1");
      const filledOrbs = wheel.locator(".flute-wheel-orb.is-filled");
      await expect(filledOrbs).toHaveCount(1);
      await expect(filledOrbs.nth(0)).toHaveText("▲");
      await expect(clueDots.nth(0)).toHaveClass(/is-done/);
      await expect(clueDots.nth(0)).not.toHaveClass(/is-next/);
      await expect(clueDots.nth(1)).toHaveClass(/is-next/);
      await expect(statusEl).toHaveText("Played Red (1/3)");

      const desktopAudit = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".flute-wheel");
        if (el === null) return null;
        const rect = el.getBoundingClientRect();
        return {
          inViewport: rect.left >= 0 && rect.top >= 0 && rect.right <= 1281 && rect.bottom <= 721,
          noOverflowX: el.scrollWidth <= el.clientWidth + 1,
          noOverflowY: el.scrollHeight <= el.clientHeight + 1,
        };
      });
      expect(desktopAudit).toEqual({ inViewport: true, noOverflowX: true, noOverflowY: true });

      await captureReview(page, testInfo, "m348-flute-wheel-active-1280.jpg");

      // 3. Play wrong digits (Digit3 = Down) until wrong state -> Fae worried + helpful prompt.
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = (await readState(page)).puzzleArea?.fluteWheel;
        if (current?.status === "wrong") break;
        await pressShortcut(page, "Digit3");
      }
      await expect(wheel).toHaveClass(/is-wrong/);
      await expect(portrait).toHaveAttribute("data-expression", "worried");
      await expect(statusEl).toHaveText("Oops — try that melody again!");

      // Step out of the wrong-melody reset window back to listening.
      for (let i = 0; i < 20; i += 1) {
        if ((await readState(page)).puzzleArea?.fluteWheel?.status === "listening") break;
        await step(page, 4);
      }
      await expect(portrait).toHaveAttribute("data-expression", "determined");
      await expect(statusEl).toHaveText("Play the 3-note melody");

      // 4. Play full Starlight Island melody cleanly via Digit1 -> Digit2 -> Digit4.
      await pressShortcut(page, "Digit1");
      await pressShortcut(page, "Digit2");
      await pressShortcut(page, "Digit4");
      await expect(wheel).toHaveClass(/is-matched/);
      await expect(portrait).toHaveAttribute("data-expression", "happy");
      await expect(statusEl).toHaveText("♪ Harmony matched! The shrine awakens!");
      await expect(wheel.locator(".flute-wheel-clue-dot.is-done")).toHaveCount(3);
      await expect(filledOrbs).toHaveCount(3);
      await expect(filledOrbs.nth(0)).toHaveText("▲");
      await expect(filledOrbs.nth(1)).toHaveText("▶\uFE0E");
      await expect(filledOrbs.nth(2)).toHaveText("◀\uFE0E");

      await captureReview(page, testInfo, "m348-flute-wheel-matched-1280.jpg");

      // 5. Let the matched wheel finish closing, reopen via KeyF, and dismiss cleanly with KeyB.
      for (let i = 0; i < 20; i += 1) {
        if ((await readState(page)).puzzleArea?.fluteWheel === undefined) break;
        await step(page, 4);
      }
      await expect(wheel).toBeHidden();

      await tapKey(page, "KeyF");
      await expect(wheel).toBeVisible();
      await pressShortcut(page, "KeyB");
      await expect(wheel).toBeHidden();
      await expect(page.locator("html")).not.toHaveAttribute("data-flute-wheel", "open");

      expect(pageErrors).toEqual([]);
    },
  );

  test(
    "keeps >= 44px controls, hides keycap badges & avoids overflow on 874x402 phone touch",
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
      await resetPaused(page, "island");
      await walkToIslandBell(page);
      await tapKey(page, "KeyF");

      const wheel = page.locator(".flute-wheel");
      await expect(wheel).toBeVisible();
      await expect(
        wheel.locator('.flute-wheel-portrait[data-portrait-loaded="true"]'),
      ).toBeVisible();

      // Advance one note so the phone review shot shows active-step halo + filled orb glyph.
      await wheel.locator('.flute-wheel-btn[data-note="up"]').click();
      await step(page, 2);
      await expect(wheel.locator(".flute-wheel-status")).toHaveText("Played Red (1/3)");

      const phoneAudit = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".flute-wheel");
        const closeBtn = document.querySelector<HTMLElement>(".flute-wheel-close");
        const btns = [...document.querySelectorAll<HTMLElement>(".flute-wheel-btn")];
        const keys = [...document.querySelectorAll<HTMLElement>(".flute-wheel-key")];
        if (el === null || closeBtn === null || btns.length !== 4 || keys.length !== 4) {
          return null;
        }
        const rect = el.getBoundingClientRect();
        const closeRect = closeBtn.getBoundingClientRect();
        const allBtnsAtLeast44 = btns.every((btn) => {
          const r = btn.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44;
        });
        const allKeysHidden = keys.every(
          (badge) => window.getComputedStyle(badge).display === "none",
        );
        return {
          inViewport: rect.left >= 0 && rect.top >= 0 && rect.right <= 875 && rect.bottom <= 403,
          noOverflowX: el.scrollWidth <= el.clientWidth + 1,
          noOverflowY: el.scrollHeight <= el.clientHeight + 1,
          closeAtLeast44: closeRect.width >= 44 && closeRect.height >= 44,
          allBtnsAtLeast44,
          allKeysHidden,
        };
      });
      expect(phoneAudit).toEqual({
        inViewport: true,
        noOverflowX: true,
        noOverflowY: true,
        closeAtLeast44: true,
        allBtnsAtLeast44: true,
        allKeysHidden: true,
      });

      await captureReview(page, testInfo, "m348-flute-wheel-874.jpg");

      await wheel.locator(".flute-wheel-close").click();
      await step(page, 2);
      await expect(wheel).toBeHidden();
      expect(pageErrors).toEqual([]);
      await context.close();
    },
  );
});
