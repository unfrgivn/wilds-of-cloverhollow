import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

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

async function seedEightBadgesAtSixPp(page: Page): Promise<void> {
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
    // Level 5 (339 XP) grants 6 PP; seed 8 owned Charm Pins with 0 equipped.
    st.xp = 339;
    st.badges = [
      "steady-star",
      "lucky-clover",
      "bubble-charm",
      "cozy-apron",
      "encore-ribbon",
      "friendship-ribbon",
      "buddy-beat",
      "sparkle-magnet",
    ];
    st.equippedBadges = [];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 3);
}

test.describe(
  "Milestone 366: Backpack Charm Pins Live Battle Odds, Unpin All & Loadout Presets",
  () => {
  test.setTimeout(longFlowTimeout);

  test(
    "updates live Battle Odds on Luck/Sparkle presets & Unpin All across desktop and phone touch",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");
      await seedEightBadgesAtSixPp(page);

      // Open Journal (J) and Backpack Charm Pins (B) with real key presses.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.keyboard.press("b");

      const pinsCard = page.locator(".journal-pins-card");
      await expect(pinsCard).toBeVisible();
      await settleAnimations(page, ".journal-pins-card");

      const ppPill = pinsCard.locator(".journal-pins-pp");
      const oddsBox = pinsCard.locator(".journal-pins-odds");
      const luckBtn = pinsCard.locator('[data-pins-preset="lucky"]');
      const sparkleBtn = pinsCard.locator('[data-pins-preset="sparkle"]');
      const cozyBtn = pinsCard.locator('[data-pins-preset="cozy"]');
      const clearBtn = pinsCard.locator('[data-pins-clear="true"]');

      // Base state: 0/6 PP, base odds 20% / 5% / 28%, data-boosted="off", Unpin All disabled.
      await expect(ppPill).toContainText("PP 0/6");
      await expect(oddsBox).toBeVisible();
      await expect(oddsBox).toHaveAttribute("data-boosted", "off");
      await expect(oddsBox).toContainText("Great 20% · Miss 5% · Dodge 28%");
      await expect(luckBtn).toHaveAttribute("aria-pressed", "false");
      await expect(sparkleBtn).toHaveAttribute("aria-pressed", "false");
      await expect(cozyBtn).toHaveAttribute("aria-pressed", "false");
      await expect(clearBtn).toBeDisabled();

      // Click Luck preset -> equips Steady Star + Lucky Clover (+ Sparkle Magnet) within 6 PP.
      await luckBtn.click();
      await step(page, 2);

      const luckState = await readState(page);
      expect(luckState.equippedBadges).toEqual(
        expect.arrayContaining(["steady-star", "lucky-clover"]),
      );
      expect(luckState.equippedBadges).toEqual(["lucky-clover", "steady-star", "sparkle-magnet"]);
      await expect(ppPill).toContainText("PP 4/6");
      await expect(oddsBox).toHaveAttribute("data-boosted", "on");
      await expect(oddsBox).toContainText("Great 36% · Miss 3% · Dodge 45%");
      await expect(luckBtn).toHaveAttribute("aria-pressed", "true");
      await expect(sparkleBtn).toHaveAttribute("aria-pressed", "false");
      await expect(clearBtn).toBeEnabled();

      // Verify desktop zero horizontal overflow & capture 1280x720 review screenshot.
      const desktopFit = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-pins-card");
        const col = document.querySelector<HTMLElement>(".journal-pins-equipped-col");
        if (card === null || col === null) return null;
        return {
          cardNoOverflow: card.scrollWidth <= card.clientWidth + 1,
          colNoOverflow: col.scrollWidth <= col.clientWidth + 1,
        };
      });
      expect(desktopFit).toEqual({ cardNoOverflow: true, colNoOverflow: true });
      await captureReview(page, testInfo, "m366-badges-loadout-1280");

      // Switch to 874x402 phone touch: verify >= 44px touch buttons & zero horizontal overflow.
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);

      const phoneGeom = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-pins-card");
        const col = document.querySelector<HTMLElement>(".journal-pins-equipped-col");
        const btns = [
          ...document.querySelectorAll<HTMLElement>(
            ".journal-pins-preset-btn, .journal-pins-clear-btn",
          ),
        ];
        if (card === null || col === null || btns.length !== 4) return null;
        return {
          cardNoOverflow: card.scrollWidth <= card.clientWidth + 1,
          colNoOverflow: col.scrollWidth <= col.clientWidth + 1,
          minBtnH: Math.round(Math.min(...btns.map((b) => b.getBoundingClientRect().height))),
          minBtnW: Math.round(Math.min(...btns.map((b) => b.getBoundingClientRect().width))),
        };
      });
      expect(phoneGeom).not.toBeNull();
      expect(phoneGeom?.cardNoOverflow).toBe(true);
      expect(phoneGeom?.colNoOverflow).toBe(true);
      expect(phoneGeom?.minBtnH ?? 0).toBeGreaterThanOrEqual(44);
      expect(phoneGeom?.minBtnW ?? 0).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "m366-badges-loadout-874");

      // Return to desktop layout cleanly and swap to Sparkle preset.
      await page.evaluate(() => {
        delete document.documentElement.dataset.touch;
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 2);

      await sparkleBtn.click();
      await step(page, 2);
      const sparkleState = await readState(page);
      expect(sparkleState.equippedBadges).toEqual(["encore-ribbon", "friendship-ribbon"]);
      await expect(ppPill).toContainText("PP 5/6");
      await expect(sparkleBtn).toHaveAttribute("aria-pressed", "true");
      await expect(luckBtn).toHaveAttribute("aria-pressed", "false");
      await expect(oddsBox).toHaveAttribute("data-boosted", "off");
      await expect(oddsBox).toContainText("Great 20% · Miss 5% · Dodge 28%");

      // Click Unpin All -> clears all pins to 0/6 PP, returns base odds & disables Unpin All.
      await clearBtn.click();
      await step(page, 2);
      const clearedState = await readState(page);
      expect(clearedState.equippedBadges ?? []).toEqual([]);
      await expect(ppPill).toContainText("PP 0/6");
      await expect(oddsBox).toHaveAttribute("data-boosted", "off");
      await expect(oddsBox).toContainText("Great 20% · Miss 5% · Dodge 28%");
      await expect(sparkleBtn).toHaveAttribute("aria-pressed", "false");
      await expect(clearBtn).toBeDisabled();

      expect(pageErrors).toEqual([]);
    },
  );
});
