import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedSolvedPuzzles(page: Page): Promise<void> {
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
    const vars = inkObj.variablesState;
    vars.spice_returned = true;
    vars.has_lasso = true;
    vars.has_flute = true;
    vars.has_lantern = true;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    st.puzzles = {
      "gym-supply-puzzle": true,
      "bay-solar-cache": true,
      "cavern-geode-vault": true,
      "woods-sunbeam-cache": true,
    };
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function openChronicle(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-chronicle-btn").click();
  await expect(page.locator(".journal-chronicle-card")).toBeVisible();
  await settleAnimations(page, ".journal-chronicle-overlay");
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (testInfo.project.name !== "chromium") return;
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({ path: `art/review/${filename}`, type: "jpeg", quality: 90 });
}

test.describe("Milestone 343: Valley Spatial Puzzles Ledger Tab in Valley Chronicle", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "jumps to Puzzles · 4/19 via Digit5, shows all 19 puzzle cards, tags & rewards at 1280 & 874",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: seed 4 solved puzzles and open Valley Chronicle.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedSolvedPuzzles(page);
      await openChronicle(page);

      const card = page.locator(".journal-chronicle-card");
      const grid = card.locator(".journal-chronicle-grid");
      const puzzlesTab = card.locator('.journal-chronicle-tab[data-chronicle-tab="puzzles"]');
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      await expect(puzzlesTab).toHaveText("Puzzles · 4/19");

      // Press real Digit5 ('5') to activate the 5th Puzzles Ledger tab.
      await page.keyboard.press("Digit5");
      await settleAnimations(page, ".journal-chronicle-overlay");

      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await expect(puzzlesTab).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-chronicle-count")).toHaveText("4/19 Solved");
      await expect(grid).toHaveAttribute("role", "list");
      await expect(grid).toHaveAttribute("aria-label", "Valley spatial puzzles");
      await expect(card.locator(".journal-chronicle-footer")).toContainText(
        "Use your Lantern, Lasso, Flute & friends to solve puzzles across the valley!",
      );

      // Verify all 19 puzzle cards (4 solved + 15 unsolved), mechanic chips, rewards, zero Milo.
      await expect(grid.locator('.journal-puzzle-card[role="listitem"]')).toHaveCount(19);
      await expect(grid.locator(".journal-puzzle-card.is-solved")).toHaveCount(4);
      await expect(grid.locator(".journal-puzzle-card.is-unsolved")).toHaveCount(15);

      const bayCard = grid.locator('.journal-puzzle-card[data-puzzle="bay-solar-cache"]');
      await expect(bayCard).toHaveAttribute("data-puzzle-solved", "true");
      await expect(bayCard).toContainText("Bay Solar Cache");
      await expect(bayCard).toContainText("✓ Solved");
      await expect(bayCard).toContainText("Sunlight Prism");
      await expect(bayCard).toContainText("Sue Co-op");
      await expect(bayCard).toContainText("15 coins · 2 Star Scraps · 1 snack");

      const cavernCard = grid.locator('.journal-puzzle-card[data-puzzle="cavern-geode-vault"]');
      await expect(cavernCard).toHaveAttribute("data-puzzle-solved", "true");
      await expect(cavernCard).toContainText("Cavern Geode Vault");
      await expect(cavernCard).toContainText("UV Prism");
      await expect(cavernCard).toContainText("Harmony Flute");
      await expect(cavernCard).toContainText("18 coins · 2 Star Scraps · 1 snack");

      const desktopAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-chronicle-tab")];
        if (modal === null || list === null) return null;
        const mRect = modal.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridNoOverflowX: list.scrollWidth <= list.clientWidth + 1,
          modalInsideViewport:
            mRect.left >= 0 &&
            mRect.top >= 0 &&
            mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
          tabCount: tabs.length,
        };
      });
      expect(desktopAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        modalInsideViewport: true,
        tabCount: 5,
      });

      await captureReview(page, testInfo, "m343-chronicle-puzzles-1280.jpg");

      // Escape closes Chronicle and restores focus cleanly to .journal-chronicle-btn.
      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      // 2. Phone Touch 874x402: verify all 5 >= 44 px touch tabs, zero overflow, 19 cards.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await seedSolvedPuzzles(page);
      await openChronicle(page);
      await page.locator('.journal-chronicle-tab[data-chronicle-tab="puzzles"]').click();
      await settleAnimations(page, ".journal-chronicle-overlay");

      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(19);

      const phoneAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-chronicle-tab")];
        const cards = [...document.querySelectorAll<HTMLElement>(".journal-puzzle-card")];
        if (modal === null || list === null) return null;
        const mRect = modal.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridNoOverflowX: list.scrollWidth <= list.clientWidth + 1,
          modalInsideViewport:
            mRect.left >= 0 &&
            mRect.top >= 0 &&
            mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
          tabCount: tabs.length,
          allTabsTouchSized: tabs.every((t) => t.getBoundingClientRect().height >= 44),
          puzzleCount: cards.length,
        };
      });
      expect(phoneAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        modalInsideViewport: true,
        tabCount: 5,
        allTabsTouchSized: true,
        puzzleCount: 19,
      });

      await captureReview(page, testInfo, "m343-chronicle-puzzles-874.jpg");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
