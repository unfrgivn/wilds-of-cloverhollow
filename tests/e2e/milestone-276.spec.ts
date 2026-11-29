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

async function waitForMedallions(page: Page, selector: string, expectedCount: number): Promise<{
  count: number;
  allLoaded: boolean;
  allHaveWebp: boolean;
  allImagesDecoded: boolean;
  allInsideRoot: boolean;
}> {
  await expect(page.locator(`${selector} .portrait-medallion`)).toHaveCount(expectedCount);
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const nodes = [...document.querySelectorAll<HTMLElement>(`${sel} .portrait-medallion`)];
        return nodes.length > 0 && nodes.every((n) => n.dataset.portraitLoaded === "true");
      }, selector),
    )
    .toBe(true);

  return page.evaluate(async (sel) => {
    const root = document.querySelector<HTMLElement>(sel);
    const nodes = [...document.querySelectorAll<HTMLElement>(`${sel} .portrait-medallion`)];
    const rootRect = root?.getBoundingClientRect();
    const urls = new Set<string>();
    let allLoaded = true;
    let allHaveWebp = true;
    let allInsideRoot = rootRect !== undefined;

    for (const node of nodes) {
      if (node.dataset.portraitLoaded !== "true") allLoaded = false;
      const bg = getComputedStyle(node).backgroundImage;
      const match = /url\("?([^")]+)"?\)/.exec(bg);
      const url = match?.[1] ?? "";
      if (!url.includes("portraits.webp") && !url.includes("portraits-cast.webp")) {
        allHaveWebp = false;
      } else {
        urls.add(url);
      }
      if (rootRect !== undefined) {
        const r = node.getBoundingClientRect();
        if (
          r.width < 16 ||
          r.height < 16 ||
          r.left < rootRect.left - 1 ||
          r.right > rootRect.right + 1 ||
          r.top < rootRect.top - 1 ||
          r.bottom > rootRect.bottom + 1
        ) {
          allInsideRoot = false;
        }
      }
    }

    let allImagesDecoded = urls.size > 0;
    for (const url of urls) {
      const ok = await new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
        img.onerror = () => resolve(false);
        img.src = url;
      });
      if (!ok) allImagesDecoded = false;
    }

    return { count: nodes.length, allLoaded, allHaveWebp, allImagesDecoded, allInsideRoot };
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

async function seedSave(
  page: Page,
  mutate: {
    inkVars: Record<string, boolean>;
    encore?: {
      bosses: Record<string, { clears: number; bestStars: number; modifiersCleared: string[] }>;
      trophies: string[];
    };
  },
): Promise<void> {
  const ok = await page.evaluate(async (cfg) => {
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
    for (const [k, v] of Object.entries(cfg.inkVars)) {
      inkObj.variablesState[k] = v;
    }
    st.ink = JSON.stringify(inkObj);
    if (cfg.encore !== undefined) st.encore = cfg.encore;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, mutate);
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 273: Watercolor Portrait Medallions Across Journal Albums", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders expression-reactive portrait medallions in Encore, Hearts, and Chronicle modals",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      // 1. Dream Encore Trophy Case: 5 won (happy) + 4 unchallenged (determined, incl. Milo).
      const wonBosses = [
        { id: "gull", trophy: "gull-weathervane", stars: 2 },
        { id: "arcade-keeper", trophy: "pip-star-token", stars: 3 },
        { id: "lifeguard", trophy: "coral-shell-whistle", stars: 2 },
        { id: "lodge-keeper", trophy: "flurry-cocoa-cup", stars: 3 },
        { id: "art-teacher", trophy: "rowan-palette-star", stars: 1 },
      ] as const;
      const bossMap: Record<
        string,
        { clears: number; bestStars: number; modifiersCleared: string[] }
      > = {};
      const mods = ["brisk-breeze", "windup-surge", "pure-heart"];
      for (const b of wonBosses) {
        bossMap[b.id] = { clears: 1, bestStars: b.stars, modifiersCleared: mods.slice(0, b.stars) };
      }

      await seedSave(page, {
        inkVars: {
          cavern_chime_rung: true,
          spice_returned: true,
          milo_revealed: true,
          star_chart_quest: true,
          star_chart_plaza: true,
          star_chart_bay: true,
          star_chart_pass: true,
          star_chart_done: true,
          kite_chain_quest: true,
          kite_tail_park: true,
          kite_tail_lane: true,
        },
        encore: {
          bosses: bossMap,
          trophies: wonBosses.map((b) => b.trophy).sort(),
        },
      });

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      await page.locator(".journal-encore-btn").click();
      const encoreCard = page.locator(".journal-encore-card");
      await expect(encoreCard).toBeVisible();
      await settleAnimations(page, ".journal-encore-overlay");

      // 7 portrait medallions (6 Wave-D bosses + Milo); gull & moon-owl keep golden trophy SVGs.
      const encoreAudit = await waitForMedallions(page, ".journal-encore-card", 7);
      expect(encoreAudit).toEqual({
        count: 7,
        allLoaded: true,
        allHaveWebp: true,
        allImagesDecoded: true,
        allInsideRoot: true,
      });
      const encoreMedallion = (bossId: string) =>
        encoreCard.locator(
          `.journal-encore-tile[data-encore-boss="${bossId}"] .portrait-medallion`,
        );
      await expect(encoreMedallion("arcade-keeper")).toHaveAttribute("data-expression", "happy");
      await expect(encoreMedallion("principal")).toHaveAttribute("data-expression", "determined");
      await expect(encoreMedallion("hooded-kid")).toHaveAttribute("data-cast", "milo");
      await expect(encoreMedallion("hooded-kid")).toHaveAttribute("data-expression", "determined");
      await expect(encoreMedallion("gull")).toHaveCount(0);
      await expect(encoreMedallion("moon-owl")).toHaveCount(0);

      await captureReview(page, testInfo, "m273-encore-portraits-1280");

      // Close Encore -> open Valley Chronicle Town Quests (Barnaby happy + Rosie neutral).
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(encoreCard).toBeHidden();

      await page.locator(".journal-chronicle-btn").click();
      const chronicleCard = page.locator(".journal-chronicle-card");
      await expect(chronicleCard).toBeVisible();
      await settleAnimations(page, ".journal-chronicle-overlay");

      const chronicleAudit = await waitForMedallions(page, ".journal-chronicle-card", 3);
      expect(chronicleAudit).toEqual({
        count: 3,
        allLoaded: true,
        allHaveWebp: true,
        allImagesDecoded: true,
        allInsideRoot: true,
      });
      const maddieMedallion = chronicleCard.locator(".journal-chronicle-maddie");
      await expect(maddieMedallion).toHaveAttribute("data-cast", "maddie");
      await expect(maddieMedallion).toHaveAttribute("data-expression", "happy");
      const barnabyMedallion = chronicleCard.locator(
        '.journal-quest-card[data-quest="star-chart"] .portrait-medallion',
      );
      await expect(barnabyMedallion).toHaveAttribute("data-cast", "barnaby");
      await expect(barnabyMedallion).toHaveAttribute("data-expression", "happy");
      const rosieMedallion = chronicleCard.locator(
        '.journal-quest-card[data-quest="kite-chain"] .portrait-medallion',
      );
      await expect(rosieMedallion).toHaveAttribute("data-cast", "rosie");
      await expect(rosieMedallion).toHaveAttribute("data-expression", "neutral");
      await expect(
        chronicleCard.locator('.journal-quest-card[data-quest="lullaby"] .portrait-medallion'),
      ).toHaveCount(0);
      await expect(
        chronicleCard.locator('.journal-quest-card[data-quest="valley-spice"] .portrait-medallion'),
      ).toHaveCount(0);

      await captureReview(page, testInfo, "m273-chronicle-portraits-1280");

      // Close Chronicle & Journal, seed 2 done / 2 ready / 2 locked Heart-to-Hearts (pre-reveal).
      await page.keyboard.press("Escape");
      await step(page, 1);
      await page.keyboard.press("Escape");
      await step(page, 1);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();

      await seedSave(page, {
        inkVars: {
          cavern_chime_rung: true,
          spice_returned: true,
          ate_breakfast: true,
          h2h_fae_maddie_done: true,
          sue_joined: true,
          bluebird_calmed: true,
          h2h_fae_sue_done: true,
          jordan_joined: true,
          has_lantern: true,
          h2h_fae_jordan_done: false,
          h2h_sue_jordan_done: false,
          clubhouse_claimed: false,
          h2h_clubhouse_trio_done: false,
          milo_revealed: false,
          h2h_sanctuary_encore_done: false,
        },
      });

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await page.locator(".journal-hearts-btn").click();

      const heartsCard = page.locator(".journal-hearts-card");
      await expect(heartsCard).toBeVisible();
      await settleAnimations(page, ".journal-hearts-overlay");

      // 4 unlocked cards x 2 portraits each = 8 medallions; 2 locked cards = 0 medallions!
      const heartsAudit = await waitForMedallions(page, ".journal-hearts-card", 8);
      expect(heartsAudit).toEqual({
        count: 8,
        allLoaded: true,
        allHaveWebp: true,
        allImagesDecoded: true,
        allInsideRoot: true,
      });
      await expect(
        heartsCard.locator('.journal-heart-tile[data-heart="fae-maddie"] .portrait-medallion'),
      ).toHaveCount(2);
      await expect(
        heartsCard
          .locator('.journal-heart-tile[data-heart="fae-maddie"] .portrait-medallion')
          .first(),
      ).toHaveAttribute("data-expression", "happy");
      await expect(
        heartsCard
          .locator('.journal-heart-tile[data-heart="fae-jordan"] .portrait-medallion')
          .first(),
      ).toHaveAttribute("data-expression", "neutral");
      await expect(
        heartsCard.locator(
          '.journal-heart-tile[data-heart="sanctuary-encore"] .portrait-medallion',
        ),
      ).toHaveCount(0);
      await expect(
        heartsCard.locator('.journal-heart-tile[data-heart="clubhouse-trio"] .portrait-medallion'),
      ).toHaveCount(0);
      expect(await heartsCard.innerText()).not.toMatch(/milo/i);

      await captureReview(page, testInfo, "m273-hearts-portraits-1280");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
