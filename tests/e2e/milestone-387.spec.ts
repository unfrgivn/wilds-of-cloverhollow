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
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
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

async function seedMidJourneyState(page: Page): Promise<void> {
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

    // 9/20 party skills: Fae Lv 7 (3), Maddie Lv 6 (2), Sue Lv 6 (2), Jordan Lv 7 (2).
    st.xp = 855;
    if (Array.isArray(st.party)) {
      const xpById: Record<string, number> = { maddie: 562, sue: 562, jordan: 855 };
      st.party = st.party.map((member: unknown) => {
        if (!isObj(member) || typeof member.id !== "string") return member;
        const xp = xpById[member.id];
        return xp === undefined ? member : { ...member, xp };
      });
    }

    // 4/37 solved spatial puzzles.
    st.puzzles = {
      "gym-supply-puzzle": true,
      "bay-solar-cache": true,
      "pass-snowball-coop": true,
      "trail-crossing": true,
    };

    // 5/16 Encore trophies unlocked post-finale.
    st.encore = {
      bosses: {
        gull: { clears: 1, bestStars: 2, modifiersCleared: [] },
        "arcade-keeper": { clears: 1, bestStars: 3, modifiersCleared: ["brisk-breeze"] },
        lifeguard: { clears: 1, bestStars: 2, modifiersCleared: [] },
        "lodge-keeper": { clears: 1, bestStars: 2, modifiersCleared: [] },
        "art-teacher": { clears: 1, bestStars: 3, modifiersCleared: ["pure-heart"] },
      },
      trophies: [
        "gull-weathervane",
        "pip-star-token",
        "coral-shell-whistle",
        "flurry-cocoa-cup",
        "rowan-palette-star",
      ],
    };

    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    // 3/7 Star Gems and 6/20 Ribbons (leaving island_shells_solved false).
    inkObj.variablesState.gem_park = true;
    inkObj.variablesState.gem_bay = true;
    inkObj.variablesState.gem_pass = true;
    inkObj.variablesState.island_shells_solved = false;
    st.ink = JSON.stringify(inkObj);

    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

async function openFieldTreasures(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await settleAnimations(page, ".journal-treasures-backdrop");
}

test.describe("Milestone 386: Field Treasures Valley Completion Passport Mastery Bar", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders live Valley Mastery bar, Fae medallion & 6 pillar chips on desktop and phone touch",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 with mid-journey post-finale progress across all 6 pillars.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");
      await seedMidJourneyState(page);
      await openFieldTreasures(page);

      const mastery = page.locator(".journal-treasures-mastery");
      await expect(mastery).toBeVisible();
      await expect(mastery.locator(".journal-mastery-label")).toHaveText("VALLEY MASTERY");

      // Wait for Fae watercolor medallion atlas to finish loading portraits.webp.
      const fae = mastery.locator(".journal-mastery-fae");
      await expect(fae).toHaveAttribute("data-portrait-loaded", "true");
      const faeBg = await fae.evaluate((el) => window.getComputedStyle(el).backgroundImage);
      expect(faeBg).toContain("portraits.webp");

      const progressBar = mastery.locator('.journal-mastery-track[role="progressbar"]');
      await expect(progressBar).toHaveAttribute("aria-valuemin", "0");
      await expect(progressBar).toHaveAttribute("aria-valuemax", "100");
      await expect(progressBar).toHaveAttribute("aria-valuenow", "33");
      await expect(mastery.locator(".journal-mastery-pct")).toHaveText("33%");

      const chips = mastery.locator('.journal-mastery-chip[role="listitem"]');
      await expect(chips).toHaveText([
        "Stickers 18/36",
        "Star Gems 3/7",
        "Ribbons 6/20",
        "Skills 9/20",
        "Puzzles 4/37",
        "Encore 5/16",
      ]);

      const desktopLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-treasures-card");
        const head = card?.querySelector<HTMLElement>(".journal-treasures-head");
        const bar = card?.querySelector<HTMLElement>(".journal-treasures-mastery");
        const shelf = card?.querySelector<HTMLElement>(".journal-treasures-shelf");
        if (!card || !head || !bar || !shelf) return null;
        const cRect = card.getBoundingClientRect();
        const hRect = head.getBoundingClientRect();
        const bRect = bar.getBoundingClientRect();
        const sRect = shelf.getBoundingClientRect();
        const chipEls = [...bar.querySelectorAll<HTMLElement>(".journal-mastery-chip")];
        const allChipsUnclipped = chipEls.every((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.left >= bRect.left - 1 &&
            r.right <= bRect.right + 1 &&
            r.top >= bRect.top - 1 &&
            r.bottom <= bRect.bottom + 1
          );
        });
        return {
          betweenHeadAndShelf: bRect.top >= hRect.bottom - 1 && bRect.bottom <= sRect.top + 1,
          insideCardX: bRect.left >= cRect.left - 1 && bRect.right <= cRect.right + 1,
          allChipsUnclipped,
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
        };
      });

      expect(desktopLayout).toEqual({
        betweenHeadAndShelf: true,
        insideCardX: true,
        allChipsUnclipped: true,
        noHorizontalOverflow: true,
      });

      await captureReview(page, testInfo, "m386-treasures-mastery-1280.jpg");

      // 2. Phone touch 874x402: Mastery Bar unclipped, 11 shelf pills >= 44 px, zero overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "festival");
      await seedMidJourneyState(page);
      await openFieldTreasures(page);

      await expect(
        page.locator(".journal-treasures-mastery .journal-mastery-fae"),
      ).toHaveAttribute("data-portrait-loaded", "true");

      const phoneLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-treasures-card");
        const head = card?.querySelector<HTMLElement>(".journal-treasures-head");
        const bar = card?.querySelector<HTMLElement>(".journal-treasures-mastery");
        const shelf = card?.querySelector<HTMLElement>(".journal-treasures-shelf");
        if (!card || !head || !bar || !shelf) return null;
        const cRect = card.getBoundingClientRect();
        const hRect = head.getBoundingClientRect();
        const bRect = bar.getBoundingClientRect();
        const sRect = shelf.getBoundingClientRect();
        const buttons = [...shelf.querySelectorAll<HTMLButtonElement>("button")].filter(
          (btn) => !btn.hidden,
        );
        return {
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          betweenHeadAndShelf: bRect.top >= hRect.bottom - 1 && bRect.bottom <= sRect.top + 1,
          barInsideX: bRect.left >= cRect.left - 1 && bRect.right <= cRect.right + 1,
          shelfCount: buttons.length,
          minShelfBtnH: Math.min(...buttons.map((b) => b.getBoundingClientRect().height)),
          allShelfInsideX: buttons.every((b) => {
            const r = b.getBoundingClientRect();
            return r.left >= cRect.left - 1 && r.right <= cRect.right + 1;
          }),
        };
      });

      expect(phoneLayout).not.toBeNull();
      expect(phoneLayout?.noHorizontalOverflow).toBe(true);
      expect(phoneLayout?.betweenHeadAndShelf).toBe(true);
      expect(phoneLayout?.barInsideX).toBe(true);
      expect(phoneLayout?.shelfCount).toBe(11);
      expect(phoneLayout?.minShelfBtnH ?? 0).toBeGreaterThanOrEqual(44);
      expect(phoneLayout?.allShelfInsideX).toBe(true);

      await captureReview(page, testInfo, "m386-treasures-mastery-874.jpg");

      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-treasures-card")).toBeHidden();
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
