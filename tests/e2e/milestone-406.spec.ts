import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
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

async function openSkillBook(page: Page, url: string, commands: readonly string[]): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 1);
  if (commands.length > 0) await runQaCommands(page, commands);

  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();

  const skillBookBtn = page.locator(".journal-skill-book-btn");
  await expect(skillBookBtn).toBeVisible();
  await skillBookBtn.click();

  const modal = page.locator(".journal-skill-book-card");
  await expect(modal).toBeVisible();
  await expect(modal.locator('.journal-skill-tab-medallion[data-portrait-loaded="true"]'))
    .toHaveCount(4);
  await settleAnimations(page, ".journal-skill-book-overlay");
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

test.describe("Milestone 404: Party Skill Book Live Character Status Sheet & XP Bar", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders live XP progress bar, battle stats, Digit2 switch & unjoined preview (1280 + 874)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const partySeed = [
        "keepsakes on",
        "xp fae 480",
        "xp maddie 259",
        "xp sue 410",
        "xp jordan 100",
      ] as const;

      // 1. Desktop 1280x720: mid-journey 4-friend party -> Fae Lv 5 (63% XP) + 5 stat chips.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openSkillBook(page, "./?qa=clubhouse", partySeed);

      const modal = page.locator(".journal-skill-book-card");
      const status = modal.locator(".journal-skill-status");
      await expect(status).toBeVisible();
      await expect(status.locator(".journal-skill-lvl-pill")).toHaveText("Lv 5");
      const xpTrack = status.locator(".journal-skill-xp-track");
      await expect(xpTrack).toHaveAttribute("role", "progressbar");
      await expect(xpTrack).toHaveAttribute("aria-valuenow", "63");
      await expect(status.locator(".journal-skill-xp-text")).toHaveText(
        "141/223 XP · 82 to Lv 6",
      );

      const stats = status.locator('.journal-skill-stat[role="listitem"]');
      await expect(stats).toHaveCount(5);
      await expect(stats.nth(0)).toHaveText("♥ 6 Life");
      await expect(stats.nth(1)).toHaveText("⚡ 6 En");
      await expect(stats.nth(2)).toHaveText("✦ 6 MP");
      await expect(stats.nth(3)).toHaveText("★ 28 Pwr");
      await expect(stats.nth(4)).toHaveText("🛡 0 Grd");

      const desktopLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-skill-book-card");
        const tabs = document.querySelector<HTMLElement>(".journal-skill-book-tabs");
        const bar = document.querySelector<HTMLElement>(".journal-skill-status");
        const grid = document.querySelector<HTMLElement>(".journal-skill-book-grid");
        const items = [...document.querySelectorAll<HTMLElement>(".journal-skill-card")];
        const fifth = items[4];
        if (!card || !tabs || !bar || !grid || !fifth) return null;
        const tr = tabs.getBoundingClientRect();
        const sr = bar.getBoundingClientRect();
        const gr = grid.getBoundingClientRect();
        const r4 = fifth.getBoundingClientRect();
        return {
          betweenTabsAndGrid: sr.top >= tr.bottom - 1 && sr.bottom <= gr.top + 1,
          noOverflowX:
            card.scrollWidth <= card.clientWidth + 1 && bar.scrollWidth <= bar.clientWidth + 1,
          allFiveVisible: r4.bottom <= gr.bottom + 2,
        };
      });
      expect(desktopLayout, "1280x720 Skill Book status layout").toEqual({
        betweenTabsAndGrid: true,
        noOverflowX: true,
        allFiveVisible: true,
      });

      await captureReview(page, testInfo, "m404-skill-book-status-1280.jpg");

      // Press Digit2 -> switches live to Maddie (Lv 4, 50% XP, 80/160 XP · 80 to Lv 5).
      await page.keyboard.press("Digit2");
      await expect(modal).toHaveAttribute("data-skill-actor", "maddie");
      await expect(status.locator(".journal-skill-lvl-pill")).toHaveText("Lv 4");
      await expect(xpTrack).toHaveAttribute("aria-valuenow", "50");
      await expect(status.locator(".journal-skill-xp-text")).toHaveText(
        "80/160 XP · 80 to Lv 5",
      );
      await expect(stats.nth(0)).toHaveText("♥ 5 Life");
      await expect(stats.nth(1)).toHaveText("⚡ 7 En");
      await expect(stats.nth(2)).toHaveText("✦ 2 MP");
      await expect(stats.nth(3)).toHaveText("★ 31 Pwr");
      await expect(stats.nth(4)).toHaveText("🛡 0 Grd");

      // 2. Phone touch 874x402: >= 44px touch tabs, status strip visible, zero X overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await openSkillBook(page, "./?qa=clubhouse&touch=1", partySeed);
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

      const phoneStatus = page.locator(".journal-skill-book-card .journal-skill-status");
      await expect(phoneStatus).toBeVisible();
      await expect(phoneStatus.locator(".journal-skill-lvl-pill")).toHaveText("Lv 5");
      await expect(phoneStatus.locator(".journal-skill-xp-track")).toHaveAttribute(
        "aria-valuenow",
        "63",
      );

      const phoneAudit = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-skill-book-card");
        const bar = document.querySelector<HTMLElement>(".journal-skill-status");
        const grid = document.querySelector<HTMLElement>(".journal-skill-book-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-skill-book-tab")];
        if (!card || !bar || !grid) return null;
        return {
          noOverflowX:
            card.scrollWidth <= card.clientWidth + 1 &&
            bar.scrollWidth <= bar.clientWidth + 1 &&
            grid.scrollWidth <= grid.clientWidth + 1,
          allTabsAtLeast44:
            tabs.length === 4 && tabs.every((t) => t.getBoundingClientRect().height >= 44),
        };
      });
      expect(phoneAudit, "874x402 phone touch status audit").toEqual({
        noOverflowX: true,
        allTabsAtLeast44: true,
      });

      await captureReview(page, testInfo, "m404-skill-book-status-874.jpg");

      // 3. Fresh Act 1 save (fountain-frog): Sue is unjoined -> warm dashed unjoined preview strip!
      await page.setViewportSize({ width: 1280, height: 720 });
      await openSkillBook(page, "./?qa=fountain-frog", ["keepsakes on"]);
      await page.keyboard.press("Digit3");
      const act1Modal = page.locator(".journal-skill-book-card");
      await expect(act1Modal).toHaveAttribute("data-skill-actor", "sue");
      const unjoinedStatus = act1Modal.locator(".journal-skill-status");
      await expect(unjoinedStatus).toBeVisible();
      await expect(unjoinedStatus).toHaveClass(/is-unjoined/);
      await expect(unjoinedStatus.locator(".journal-skill-unjoined")).toContainText(
        "Bubblegum Bay",
      );
      await expect(unjoinedStatus.locator(".journal-skill-status-joined")).toBeHidden();

      expect(errors).toEqual([]);
    },
  );
});
