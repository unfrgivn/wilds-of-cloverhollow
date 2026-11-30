import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedRouteAndPuzzles(page: Page): Promise<void> {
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
    vars.ate_breakfast = true;
    vars.spice_returned = true;
    vars.club_open = true;
    vars.art_open = true;
    vars.mill_bell_keepsake = true;
    vars.has_lasso = true;
    vars.has_flute = true;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    const critters = isObj(st.critters) ? st.critters : {};
    critters.custodian = "calm";
    critters["mill-keeper"] = "calm";
    st.critters = critters;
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

test.describe("Milestone 401: Valley Chronicle ROUTE Breadcrumbs & 37-Puzzle Filter Bar", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders multi-step ROUTE breadcrumbs & interactive 6-pill puzzle filters at 1280 and 874",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: Plaza heading to Clover Hills + 4 solved spatial puzzles.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedRouteAndPuzzles(page);
      await openChronicle(page);

      const card = page.locator(".journal-chronicle-card");
      const story = card.locator(".journal-chronicle-story");
      const routeRow = story.locator(".journal-chronicle-route");
      const trail = routeRow.locator(".journal-chronicle-trail");
      const hops = trail.locator('.journal-chronicle-hop[role="listitem"]');
      const filters = card.locator(".journal-puzzle-filters");
      const grid = card.locator(".journal-chronicle-grid");

      await expect(story).toBeVisible();
      await expect
        .poll(() => story.locator(".journal-chronicle-maddie").getAttribute("data-portrait-loaded"))
        .toBe("true");
      await expect(routeRow).toBeVisible();
      await expect(routeRow).toContainText("ROUTE");
      await expect(trail).toHaveAttribute("role", "list");
      await expect(trail).toHaveAttribute("aria-label", "Story route steps");
      await expect(hops).toHaveText(["Town plaza", "Meadow Park", "Clover Hills"]);
      await expect(hops.last()).toHaveClass(/is-dest/);
      await expect(routeRow.locator('.journal-chronicle-arrow[aria-hidden="true"]')).toHaveCount(2);
      await expect(filters).toBeHidden();

      // Press real Digit5 ('5') -> Puzzles tab shows BOTH pinned ROUTE banner & 6-pill filter bar.
      await page.keyboard.press("Digit5");
      await settleAnimations(page, ".journal-chronicle-overlay");

      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await expect(story).toBeVisible();
      await expect(routeRow).toBeVisible();
      await expect(filters).toBeVisible();
      await expect(filters).toHaveAttribute("role", "group");
      await expect(filters).toHaveAttribute("aria-label", "Filter spatial puzzles");

      const filterBtns = filters.locator(".journal-puzzle-filter");
      await expect(filterBtns).toHaveText([
        "All · 37",
        "Unsolved · 33",
        "Solved · 4",
        "Prism / UV · 16",
        "Lasso · 11",
        "Flute · 12",
      ]);
      await expect(filters.locator('[data-puzzle-filter="all"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(37);

      // Capture 1280x720 review screenshot showing BOTH ROUTE breadcrumbs AND Puzzles filter bar.
      await captureReview(page, testInfo, "m401-chronicle-route-puzzles-1280.jpg");

      // Click Solved · 4 -> strictly 4 solved cards.
      await filters.locator('[data-puzzle-filter="solved"]').click();
      await expect(filters.locator('[data-puzzle-filter="solved"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(4);
      await expect(grid.locator(".journal-puzzle-card.is-solved")).toHaveCount(4);

      // Click Prism / UV · 16 -> strictly 16 Prism/UV cards.
      await filters.locator('[data-puzzle-filter="lantern"]').click();
      await expect(filters.locator('[data-puzzle-filter="lantern"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(16);

      // Click Lasso · 11, Flute · 12, Unsolved · 33, then back to All · 37.
      await filters.locator('[data-puzzle-filter="lasso"]').click();
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(11);

      await filters.locator('[data-puzzle-filter="flute"]').click();
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(12);

      await filters.locator('[data-puzzle-filter="unsolved"]').click();
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(33);

      await filters.locator('[data-puzzle-filter="all"]').click();
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(37);

      const desktopAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const banner = document.querySelector<HTMLElement>(".journal-chronicle-story");
        const bar = document.querySelector<HTMLElement>(".journal-puzzle-filters");
        if (modal === null || list === null || banner === null || bar === null) return null;
        const mRect = modal.getBoundingClientRect();
        const bRect = banner.getBoundingClientRect();
        const fRect = bar.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridNoOverflowX: list.scrollWidth <= list.clientWidth + 1,
          bannerVisible: bRect.height > 20 && bRect.bottom <= mRect.bottom,
          filtersVisible: fRect.height > 18 && fRect.bottom <= mRect.bottom,
          modalInsideViewport:
            mRect.left >= 0 &&
            mRect.top >= 0 &&
            mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
        };
      });
      expect(desktopAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        bannerVisible: true,
        filtersVisible: true,
        modalInsideViewport: true,
      });

      // Leaving Puzzles hides filter bar and resets filter cleanly on return.
      await filters.locator('[data-puzzle-filter="solved"]').click();
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(4);
      await page.keyboard.press("Digit1");
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      await expect(filters).toBeHidden();
      await page.keyboard.press("Digit5");
      await expect(filters.locator('[data-puzzle-filter="all"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(grid.locator(".journal-puzzle-card")).toHaveCount(37);

      // 2. Phone Touch 874x402: verify ROUTE breadcrumbs on Quests, then >= 44 px puzzle pills.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await seedRouteAndPuzzles(page);
      await openChronicle(page);

      await expect(page.locator(".journal-chronicle-route")).toBeVisible();
      await expect(page.locator(".journal-chronicle-hop")).toHaveText([
        "Town plaza",
        "Meadow Park",
        "Clover Hills",
      ]);

      await page.locator('.journal-chronicle-tab[data-chronicle-tab="puzzles"]').click();
      await settleAnimations(page, ".journal-chronicle-overlay");
      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await expect(filters).toBeVisible();

      const phoneAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-chronicle-tab")];
        const pills = [...document.querySelectorAll<HTMLElement>(".journal-puzzle-filter")];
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
          allTabsTouchSized: tabs.every((t) => t.getBoundingClientRect().height >= 44),
          filterCount: pills.length,
          allFiltersTouchSized: pills.every((p) => p.getBoundingClientRect().height >= 44),
          puzzleCount: cards.length,
        };
      });
      expect(phoneAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        modalInsideViewport: true,
        allTabsTouchSized: true,
        filterCount: 6,
        allFiltersTouchSized: true,
        puzzleCount: 37,
      });

      await captureReview(page, testInfo, "m401-chronicle-route-puzzles-874.jpg");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
