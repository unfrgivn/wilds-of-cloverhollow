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

async function seedEncoreSave(
  page: Page,
  wonBosses: readonly { id: string; trophy: string; stars: number }[],
): Promise<void> {
  const mods = ["brisk-breeze", "windup-surge", "pure-heart"];
  const bossMap: Record<
    string,
    { clears: number; bestStars: number; modifiersCleared: string[] }
  > = {};
  for (const boss of wonBosses) {
    bossMap[boss.id] = {
      clears: 1,
      bestStars: boss.stars,
      modifiersCleared: mods.slice(0, boss.stars),
    };
  }
  const ok = await page.evaluate(
    async (cfg) => {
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
      inkObj.variablesState.cavern_chime_rung = true;
      inkObj.variablesState.spice_returned = true;
      inkObj.variablesState.milo_revealed = true;
      st.ink = JSON.stringify(inkObj);
      st.encore = cfg.encore;
      return (await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload))) === true;
    },
    {
      encore: {
        bosses: bossMap,
        trophies: wonBosses.map((boss) => boss.trophy).sort(),
      },
    },
  );
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 357: 16-Boss 4x4 Dream Encore Trophy Gallery & Filter Pills", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders balanced 4x4 16-boss wall with Digit1-3 & [/] filters on desktop & phone touch",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const seededWon = [
        { id: "arcade-keeper", trophy: "pip-star-token", stars: 3 },
        { id: "lifeguard", trophy: "coral-shell-whistle", stars: 2 },
        { id: "lodge-keeper", trophy: "flurry-cocoa-cup", stars: 3 },
        { id: "mill-keeper", trophy: "bram-mill-bell", stars: 2 },
        { id: "dream-stag", trophy: "dream-antler-chime", stars: 3 },
      ] as const;
      await seedEncoreSave(page, seededWon);

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await page.locator(".journal-encore-btn").click();

      const card = page.locator(".journal-encore-card");
      await expect(card).toBeVisible();
      await settleAnimations(page, ".journal-encore-overlay");

      // Wait for all 7 portrait medallions to load before measuring & snapping.
      await expect(card.locator(".portrait-medallion")).toHaveCount(7);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(
                ".journal-encore-card .portrait-medallion",
              ),
            ];
            return nodes.length === 7 && nodes.every((n) => n.dataset.portraitLoaded === "true");
          }),
        )
        .toBe(true);

      const allPill = card.locator('[data-encore-filter="all"]');
      const earnedPill = card.locator('[data-encore-filter="earned"]');
      const openPill = card.locator('[data-encore-filter="unclaimed"]');
      await expect(allPill).toHaveText("All · 16");
      await expect(earnedPill).toHaveText("Earned · 5");
      await expect(openPill).toHaveText("To Challenge · 11");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "false");
      await expect(openPill).toHaveAttribute("aria-pressed", "false");

      const desktopGeom = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>(".journal-encore-card");
        const tiles = [...document.querySelectorAll<HTMLElement>(".journal-encore-tile")];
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
          noVerticalOverflow: root.scrollHeight <= root.clientHeight + 2,
          noHorizontalOverflow: root.scrollWidth <= root.clientWidth + 1,
          allTilesInside,
        };
      });
      expect(desktopGeom).toEqual({
        tileCount: 16,
        cols: 4,
        rows: 4,
        noVerticalOverflow: true,
        noHorizontalOverflow: true,
        allTilesInside: true,
      });

      await captureReview(page, testInfo, "m357-encore-16boss-1280");

      // Digit2 -> Earned · 5 (strictly the 5 earned trophies)
      await page.keyboard.press("Digit2");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "true");
      await expect(earnedPill).toBeFocused();
      await expect(card.locator(".journal-encore-tile")).toHaveCount(5);
      await expect(card.locator(".journal-encore-tile.is-won")).toHaveCount(5);
      await expect(card.locator(".journal-encore-tile.is-open")).toHaveCount(0);

      // BracketRight (]) -> To Challenge · 11
      await page.keyboard.press("BracketRight");
      await expect(openPill).toHaveAttribute("aria-pressed", "true");
      await expect(openPill).toBeFocused();
      await expect(card.locator(".journal-encore-tile")).toHaveCount(11);
      await expect(card.locator(".journal-encore-tile.is-open")).toHaveCount(11);

      // BracketLeft ([) -> back to Earned · 5
      await page.keyboard.press("BracketLeft");
      await expect(earnedPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-encore-tile")).toHaveCount(5);

      // Digit1 -> restores All · 16
      await page.keyboard.press("Digit1");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-encore-tile")).toHaveCount(16);

      // Ctrl+Digit2 is ignored (stays on All · 16)
      await page.keyboard.press("Control+Digit2");
      await expect(allPill).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-encore-tile")).toHaveCount(16);

      // 874x402 phone touch layout: filter pills & close button >= 44px, zero horizontal overflow.
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);

      const phoneGeom = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>(".journal-encore-card");
        const closeBtn = document.querySelector<HTMLElement>(".journal-encore-close");
        const pills = [...document.querySelectorAll<HTMLElement>(".journal-encore-filter")];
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

      await captureReview(page, testInfo, "m357-encore-16boss-874");

      // Clean up touch flag and test cozy empty state (0 earned -> Digit2).
      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await page.keyboard.press("Escape");
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();

      await seedEncoreSave(page, []);
      await tapKey(page, "j");
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await page.locator(".journal-encore-btn").click();
      await expect(card).toBeVisible();
      await page.keyboard.press("Digit2");
      await expect(card.locator(".journal-encore-tile")).toHaveCount(0);
      await expect(card.locator(".journal-encore-empty")).toBeVisible();
      await expect(card.locator(".journal-encore-empty")).toContainText("No Encore trophies");

      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
