import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

const RECORDS_STORAGE_KEY = "CapacitorStorage.cloverhollow-records";
const EIGHT_PRIZES = [
  "frog-plush", "pup-plush", "raccoon-plush", "cat-plush",
  "bunny-plush", "bluebird-plush", "hamster-plush", "squirrel-plush",
] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedSaveForLedger(page: Page): Promise<void> {
  const ok = await page.evaluate(async (prizes) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    st.prizes = [...prizes];
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    inkObj.variablesState.spice_returned = true;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, EIGHT_PRIZES);
  expect(ok).toBe(true);
  await step(page, 2);
}

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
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

async function openValleyGamesLedger(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  const arcadeBtn = page.locator(".journal-arcade-btn");
  await expect(arcadeBtn).toBeVisible();
  await expect(arcadeBtn).toHaveText("🏆 Games · 16/21 ★");
  await arcadeBtn.click();
  await expect(page.locator(".journal-arcade-card")).toBeVisible();
  await settleAnimations(page, ".journal-arcade-overlay");
}

test.describe("Milestone 303: Fae's Valley Games & High-Score Trophy Ledger", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders all 7 games with painted host portraits, stars, touch targets & Escape focus restore",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 with mixed personal bests + 8 collected prizes.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await page.evaluate((key) => {
        localStorage.setItem(
          key,
          JSON.stringify({ skee: 260, mole: 14, comet: 7, cook: 5, fish: 3, taco: 520 }),
        );
      }, RECORDS_STORAGE_KEY);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.settings.minigameRecords().skee))
        .toBe(260);
      await seedSaveForLedger(page);

      await openValleyGamesLedger(page);

      const card = page.locator(".journal-arcade-card");
      await expect(card.locator(".journal-arcade-count")).toHaveText("16/21 ★");
      const items = card.locator(".journal-arcade-item");
      await expect(items).toHaveCount(7);

      // Wait for all 7 painted watercolor host medallions to finish loading their atlas crop.
      await expect
        .poll(() =>
          card.locator('.journal-arcade-host[data-portrait-loaded="true"]').count(),
        )
        .toBe(7);

      const expected: readonly { id: string; stars: string; expr: string }[] = [
        { id: "claw", stars: "2", expr: "happy" },
        { id: "skee", stars: "3", expr: "happy" },
        { id: "mole", stars: "2", expr: "happy" },
        { id: "comet", stars: "1", expr: "neutral" },
        { id: "cook", stars: "3", expr: "happy" },
        { id: "fish", stars: "2", expr: "happy" },
        { id: "taco", stars: "3", expr: "happy" },
      ];
      for (const spec of expected) {
        const item = card.locator(`.journal-arcade-item[data-game="${spec.id}"]`);
        await expect(item).toHaveAttribute("data-stars", spec.stars);
        await expect(item.locator(".journal-arcade-host")).toHaveAttribute(
          "data-expression",
          spec.expr,
        );
      }

      const desktopLayout = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-arcade-card");
        const grid = document.querySelector<HTMLElement>(".journal-arcade-grid");
        if (modal === null || grid === null) return null;
        const mRect = modal.getBoundingClientRect();
        const cards = [...modal.querySelectorAll<HTMLElement>(".journal-arcade-item")];
        const allInside = cards.every((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= mRect.left - 1 && r.right <= mRect.right + 1 && r.height > 20;
        });
        return {
          modalOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridOverflowX: grid.scrollWidth <= grid.clientWidth + 1,
          modalInsideViewport:
            mRect.left >= 0 && mRect.top >= 0 && mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
          allInside,
        };
      });
      expect(desktopLayout).toEqual({
        modalOverflowX: true,
        gridOverflowX: true,
        modalInsideViewport: true,
        allInside: true,
      });

      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "art/review/m303-arcade-ledger-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Escape closes Valley Games and restores focus cleanly to .journal-arcade-btn.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await expect(page.locator(".journal-arcade-btn")).toBeFocused();

      // 2. Phone touch 874x402 parity (>= 44 px touch targets & zero horizontal overflow).
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.settings.minigameRecords().taco))
        .toBe(520);
      await seedSaveForLedger(page);

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const triggerMetrics = await page.evaluate(() => {
        const tCard = document.querySelector<HTMLElement>(".journal-treasures-card");
        const btn = document.querySelector<HTMLElement>(".journal-arcade-btn");
        if (tCard === null || btn === null) return null;
        const cRect = tCard.getBoundingClientRect();
        const bRect = btn.getBoundingClientRect();
        return {
          height: bRect.height,
          inside: bRect.left >= cRect.left - 1 && bRect.right <= cRect.right + 1,
          noOverflowX: tCard.scrollWidth <= tCard.clientWidth + 1,
        };
      });
      expect(triggerMetrics).not.toBeNull();
      expect(triggerMetrics?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(triggerMetrics?.inside).toBe(true);
      expect(triggerMetrics?.noOverflowX).toBe(true);

      await page.locator(".journal-arcade-btn").click();
      await expect(card).toBeVisible();
      await settleAnimations(page, ".journal-arcade-overlay");
      await expect
        .poll(() =>
          card.locator('.journal-arcade-host[data-portrait-loaded="true"]').count(),
        )
        .toBe(7);

      const phoneLayout = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-arcade-card");
        const grid = document.querySelector<HTMLElement>(".journal-arcade-grid");
        const closeBtn = document.querySelector<HTMLElement>(".journal-arcade-close");
        if (modal === null || grid === null || closeBtn === null) return null;
        const mRect = modal.getBoundingClientRect();
        const closeRect = closeBtn.getBoundingClientRect();
        return {
          modalOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridOverflowX: grid.scrollWidth <= grid.clientWidth + 1,
          modalInsideViewport:
            mRect.left >= 0 && mRect.top >= 0 && mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
          closeMinHeight: closeRect.height,
          closeMinWidth: closeRect.width,
        };
      });
      expect(phoneLayout).not.toBeNull();
      expect(phoneLayout?.modalOverflowX).toBe(true);
      expect(phoneLayout?.gridOverflowX).toBe(true);
      expect(phoneLayout?.modalInsideViewport).toBe(true);
      expect(phoneLayout?.closeMinHeight ?? 0).toBeGreaterThanOrEqual(44);
      expect(phoneLayout?.closeMinWidth ?? 0).toBeGreaterThanOrEqual(44);

      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "art/review/m303-arcade-ledger-874.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Cleanly clear minigame records & save state.
      await page.evaluate((key) => {
        localStorage.removeItem(key);
        localStorage.removeItem("cloverhollow-records");
        window.__cloverhollow?.save.clear();
      }, RECORDS_STORAGE_KEY);
      expect(errors).toEqual([]);
    },
  );
});
