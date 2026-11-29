import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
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

type JourneySeed = {
  stickers?: string[];
  prizes?: string[];
  caughtFish?: Record<string, number>;
  partyIds?: string[];
  inkVars?: Record<string, boolean>;
  decorSwatch?: string;
  clearDecor?: boolean;
  puzzles?: Record<string, boolean>;
};

async function applyJourneySeed(page: Page, seed: JourneySeed): Promise<void> {
  const ok = await page.evaluate(async (next) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (next.inkVars !== undefined) {
      if (typeof st.ink !== "string") return false;
      const inkObj: unknown = JSON.parse(st.ink);
      if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
      for (const [key, value] of Object.entries(next.inkVars)) {
        inkObj.variablesState[key] = value;
      }
      st.ink = JSON.stringify(inkObj);
    }
    if (next.stickers !== undefined) st.stickers = next.stickers;
    if (next.prizes !== undefined) st.prizes = next.prizes;
    if (next.caughtFish !== undefined) st.caughtFish = next.caughtFish;
    if (next.clearDecor === true) delete st.decor;
    else if (next.decorSwatch !== undefined) {
      st.decor = { swatch: next.decorSwatch, unlockedSwatches: [next.decorSwatch] };
    }
    if (next.puzzles !== undefined) st.puzzles = next.puzzles;
    if (next.partyIds !== undefined) {
      const existingParty = Array.isArray(st.party) ? st.party : [];
      const baseMember = existingParty.find(isObj) ?? {
        id: "maddie",
        xp: 0,
        x: 500,
        y: 500,
        facing: "down",
        motion: { distance: 0, moving: false },
        stillTicks: 0,
        trail: [],
      };
      st.party = next.partyIds.map((id) => ({ ...baseMember, id }));
    }
    return (await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload))) === true;
  }, seed);
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 360: 20-Ribbon 5x4 Valley Merit Ribbons Tapestry & Filter Pills", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders balanced 5x4 20-ribbon wall with Digit1-3 & [/] filters on desktop & phone touch",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Seed Taco Truck personal best for mid-journey 8/20 state.
      await page.evaluate(() => {
        localStorage.setItem(
          "CapacitorStorage.cloverhollow-records",
          JSON.stringify({ skee: 0, mole: 0, comet: 0, fish: 0, cook: 0, taco: 450 }),
        );
      });
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.settings.minigameRecords().taco))
        .toBe(450);

      await applyJourneySeed(page, {
        stickers: ["fountain-frog", "pond-pup", "ribbon-bunny"],
        prizes: ["frog-plush", "pup-plush", "raccoon-plush", "cat-plush"],
        caughtFish: { minnow: 2, perch: 1 },
        partyIds: ["maddie", "sue", "jordan"],
        decorSwatch: "sunlit-meadow",
        puzzles: { "cavern-prism": true },
        inkVars: {
          buster_reward: true,
          summit_aurora_read: true,
          sanctuary_reward_14: true,
          gem_park: true,
          gem_bay: true,
          gem_pass: true,
          h2h_fae_maddie_done: true,
          h2h_fae_sue_done: true,
          h2h_fae_jordan_done: true,
        },
      });

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      const banner = page.locator(".journal-ribbons-banner");
      await banner.scrollIntoViewIfNeeded();
      await expect(banner).toContainText("★ Valley Merit Ribbons · 8/20");
      await banner.click();

      const card = page.locator(".journal-ribbons-card");
      await expect(card).toBeVisible();
      await settleAnimations(page, ".journal-ribbons-overlay");

      // Wait for Fae + Maddie curator medallions to load cleanly before snapping.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(
                ".journal-ribbons-curators .portrait-medallion",
              ),
            ];
            return nodes.length === 2 && nodes.every((n) => n.dataset.portraitLoaded === "true");
          }),
        )
        .toBe(true);

      const allPill = card.locator('[data-ribbon-filter="all"]');
      const earnedPill = card.locator('[data-ribbon-filter="earned"]');
      const unearnedPill = card.locator('[data-ribbon-filter="unearned"]');
      await expect(allPill).toHaveText("All · 20");
      await expect(earnedPill).toHaveText("Earned · 8");
      await expect(unearnedPill).toHaveText("To Earn · 12");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "false");
      await expect(unearnedPill).toHaveAttribute("aria-pressed", "false");

      const desktopGeom = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>(".journal-ribbons-card");
        const tiles = [...document.querySelectorAll<HTMLElement>(".journal-ribbon-tile")];
        if (root === null || tiles.length === 0) return null;
        const rect = root.getBoundingClientRect();
        const cols = new Set(
          tiles.map((t) => Math.round(t.getBoundingClientRect().left / 12)),
        ).size;
        const rows = new Set(
          tiles.map((t) => Math.round(t.getBoundingClientRect().top / 12)),
        ).size;
        const allTilesInside = tiles.every((tile) => {
          const r = tile.getBoundingClientRect();
          return (
            r.left >= rect.left - 1 &&
            r.right <= rect.right + 1 &&
            r.top >= rect.top - 1 &&
            r.bottom <= rect.bottom + 1
          );
        });
        return {
          tileCount: tiles.length,
          cols,
          rows,
          noVerticalOverflow: root.scrollHeight <= root.clientHeight + 1,
          noHorizontalOverflow: root.scrollWidth <= root.clientWidth + 1,
          allTilesInside,
        };
      });
      expect(desktopGeom).toEqual({
        tileCount: 20,
        cols: 5,
        rows: 4,
        noVerticalOverflow: true,
        noHorizontalOverflow: true,
        allTilesInside: true,
      });

      await captureReview(page, testInfo, "m360-ribbons-20wall-1280");

      // Digit2 -> Earned · 8 (strictly the 8 earned ribbons)
      await page.keyboard.press("Digit2");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "true");
      await expect(earnedPill).toBeFocused();
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(8);
      await expect(card.locator(".journal-ribbon-tile.is-earned")).toHaveCount(8);
      await expect(card.locator(".journal-ribbon-tile.is-locked")).toHaveCount(0);

      // BracketRight (]) -> To Earn · 12
      await page.keyboard.press("BracketRight");
      await expect(unearnedPill).toHaveAttribute("aria-pressed", "true");
      await expect(unearnedPill).toBeFocused();
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(12);
      await expect(card.locator(".journal-ribbon-tile.is-locked")).toHaveCount(12);

      // BracketLeft ([) -> back to Earned · 8
      await page.keyboard.press("BracketLeft");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(8);

      // Digit1 -> restores All · 20
      await page.keyboard.press("Digit1");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(20);

      // Ctrl+Digit2 is ignored (stays on All · 20)
      await page.keyboard.press("Control+Digit2");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(20);

      // 874x402 phone touch layout: filter pills & close button >= 44px, zero horizontal overflow.
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);

      const phoneGeom = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>(".journal-ribbons-card");
        const closeBtn = document.querySelector<HTMLElement>(".journal-ribbons-close");
        const pills = [...document.querySelectorAll<HTMLElement>(".journal-ribbons-filter")];
        if (root === null || closeBtn === null || pills.length !== 3) return null;
        return {
          noHorizontalOverflow: root.scrollWidth <= root.clientWidth + 1,
          closeMin: Math.round(
            Math.min(
              closeBtn.getBoundingClientRect().width,
              closeBtn.getBoundingClientRect().height,
            ),
          ),
          minPillH: Math.round(Math.min(...pills.map((p) => p.getBoundingClientRect().height))),
        };
      });
      expect(phoneGeom).not.toBeNull();
      expect(phoneGeom?.noHorizontalOverflow).toBe(true);
      expect(phoneGeom?.closeMin ?? 0).toBeGreaterThanOrEqual(44);
      expect(phoneGeom?.minPillH ?? 0).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "m360-ribbons-20wall-874");

      // Clean up touch flag & records and test cozy empty state (0 earned -> Digit2).
      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
        localStorage.removeItem("CapacitorStorage.cloverhollow-records");
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      // Unlock one non-ribbon keepsake so Field Treasures is accessible at 0/20 earned ribbons.
      await applyJourneySeed(page, { inkVars: { cavern_chime_rung: true } });

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await page.locator(".journal-ribbons-btn").click();
      await expect(card).toBeVisible();

      await expect(earnedPill).toHaveText("Earned · 0");
      await page.keyboard.press("Digit2");
      await expect(card.locator(".journal-ribbon-tile")).toHaveCount(0);
      await expect(card.locator(".journal-ribbons-empty")).toBeVisible();
      await expect(card.locator(".journal-ribbons-empty")).toContainText("No Merit Ribbons");

      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
