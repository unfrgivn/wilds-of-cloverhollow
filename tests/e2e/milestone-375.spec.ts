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

async function seedBestiaryOddsState(page: Page): Promise<void> {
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
    inkObj.variablesState.milo_revealed = true;
    st.ink = JSON.stringify(inkObj);
    st.xp = 900;
    st.stickers = ["fountain-frog", "arcade-keeper", "dream-stag"];
    st.critters = {
      ...(isObj(st.critters) ? st.critters : {}),
      "fountain-frog": "calm",
      "arcade-keeper": "calm",
      "dream-stag": "calm",
    };
    st.calms = { frog: 2, "arcade-keeper": 1, "dream-stag": 1 };
    st.badges = ["steady-star", "lucky-clover"];
    st.equippedBadges = ["steady-star", "lucky-clover"];
    st.encore = {
      bosses: {
        "arcade-keeper": {
          clears: 1,
          bestStars: 3,
          modifiersCleared: ["brisk-breeze", "windup-surge", "pure-heart"],
        },
      },
      trophies: ["pip-star-token"],
    };
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 373: Strategy Bestiary Live Matchup Odds & Dream Encore Mastery Badges",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "displays live pin-adjusted odds & Encore trophy badges on desktop and phone touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(false));
        await seedBestiaryOddsState(page);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-bestiary-banner").click();

        const overlay = page.locator(".journal-bestiary-overlay");
        const detail = page.locator(".journal-bestiary-detail");
        await expect(overlay).toBeVisible();
        await settleAnimations(page, ".journal-bestiary-overlay");

        // 1. Select Mr. Pip: golden ★ Encore · 3/3 ★ pill + live boosted odds + Pin Boost chip.
        await page.locator('[data-bestiary-id="arcade-keeper"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText("Mr. Pip");
        await expect(detail.locator(".journal-bestiary-pill.is-encore-won")).toHaveText(
          "★ Encore · 3/3 ★",
        );
        await expect(detail.locator(".journal-bestiary-pill.is-encore-ready")).toHaveCount(0);

        const oddsRow = detail.locator(".journal-bestiary-odds");
        await expect(oddsRow).toHaveAttribute("data-boosted", "on");
        await expect(oddsRow.locator(".journal-bestiary-odds-label")).toHaveText("YOUR ODDS");
        await expect(oddsRow.locator(".journal-bestiary-odds-value")).toHaveText(
          "Great 36% · Miss 3% · Dodge 40%",
        );
        await expect(oddsRow.locator(".journal-bestiary-odds-chip.is-pin")).toHaveText("Pin Boost");
        await expect(oddsRow.locator(".journal-bestiary-odds-chip.is-gentle")).toHaveCount(0);

        await expect
          .poll(() =>
            page.evaluate(() => {
              const bust = document.querySelector<HTMLElement>(".journal-bestiary-bust");
              return bust?.dataset.portraitLoaded === "true";
            }),
          )
          .toBe(true);

        const desktopGeom = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-bestiary-card");
          const box = document.querySelector<HTMLElement>(".journal-bestiary-detail");
          const p2 = document.querySelector<HTMLElement>(".journal-bestiary-phase2");
          if (card === null || box === null || p2 === null) return null;
          const br = box.getBoundingClientRect();
          const pr = p2.getBoundingClientRect();
          return {
            noCardOverflowX: card.scrollWidth <= card.clientWidth + 1,
            noDetailOverflowX: box.scrollWidth <= box.clientWidth + 1,
            phase2Visible: pr.top >= br.top - 1 && pr.bottom <= br.bottom + 1,
          };
        });
        expect(desktopGeom).toEqual({
          noCardOverflowX: true,
          noDetailOverflowX: true,
          phase2Visible: true,
        });

        await captureReview(page, testInfo, "m373-bestiary-matchup-1280");

        // 2. Phone touch 874x402: zero clipping & zero horizontal overflow.
        await page.evaluate(() => {
          document.documentElement.dataset.touch = "on";
        });
        await page.setViewportSize({ width: 874, height: 402 });
        await step(page, 2);

        const phoneGeom = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-bestiary-card");
          const box = document.querySelector<HTMLElement>(".journal-bestiary-detail");
          const odds = document.querySelector<HTMLElement>(".journal-bestiary-odds");
          const badge = document.querySelector<HTMLElement>(".journal-bestiary-pill.is-encore-won");
          if (card === null || box === null || odds === null || badge === null) return null;
          const cr = card.getBoundingClientRect();
          const or = odds.getBoundingClientRect();
          const br = box.getBoundingClientRect();
          return {
            withinViewport:
              cr.left >= 0 &&
              cr.top >= 0 &&
              cr.right <= window.innerWidth + 1 &&
              cr.bottom <= window.innerHeight + 1,
            noCardOverflowX: card.scrollWidth <= card.clientWidth + 1,
            noDetailOverflowX: box.scrollWidth <= box.clientWidth + 1,
            oddsInsideDetail: or.left >= br.left - 1 && or.right <= br.right + 1,
          };
        });
        expect(phoneGeom).toEqual({
          withinViewport: true,
          noCardOverflowX: true,
          noDetailOverflowX: true,
          oddsInsideDetail: true,
        });

        await captureReview(page, testInfo, "m373-bestiary-matchup-874");

        // 3. Return to desktop: check Dreamweaver Stag (Encore Ready) & Fountain Frog (Lv 2).
        await page.evaluate(() => {
          delete document.documentElement.dataset.touch;
        });
        await page.setViewportSize({ width: 1280, height: 720 });
        await step(page, 2);

        await page.locator('[data-bestiary-id="dream-stag"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText("Dreamweaver Stag");
        await expect(detail.locator(".journal-bestiary-pill.is-encore-ready")).toHaveText(
          "Encore Rematch Ready",
        );
        await expect(oddsRow.locator(".journal-bestiary-odds-value")).toHaveText(
          "Great 36% · Miss 3% · Dodge 33%",
        );

        await page.locator('[data-bestiary-id="fountain-frog"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText("Fountain Frog");
        await expect(detail.locator(".journal-bestiary-pill.is-encore-won")).toHaveCount(0);
        await expect(detail.locator(".journal-bestiary-pill.is-encore-ready")).toHaveCount(0);
        await expect(oddsRow).toHaveAttribute("data-boosted", "on");
        await expect(oddsRow.locator(".journal-bestiary-odds-value")).toHaveText(
          "Great 36% · Miss 3% · Dodge 45%",
        );

        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden();
        expect(pageErrors).toEqual([]);
      },
    );
  },
);
