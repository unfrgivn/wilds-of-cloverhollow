import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedMidAct2State(page: Page): Promise<void> {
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
    vars.ate_breakfast = true;
    vars.club_open = true;
    vars.story_time = true;
    vars.has_lasso = true;
    vars.has_flute = true;
    vars.bay_road_open = true;
    vars.sue_joined = true;
    vars.bluebird_calmed = true;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    if (isObj(st.critters)) {
      st.critters["fountain-frog"] = "calm";
      st.critters["arcade-keeper"] = "calm";
      st.critters.principal = "calm";
      st.critters["art-teacher"] = "calm";
      st.critters["taco-chef"] = "calm";
      st.critters.bluebird = "calm";
      st.critters.lifeguard = "calm";
    }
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

test.describe("Milestone 337: Interactive 4-Act Campaign Chapter Tracker Tab", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders live 4-Act Story grid with party medallions, bars & §1.2 secrecy (1280 & 874)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: mid-Act 2 state (Act 1 done, Sue + Ms. Coral done, pre-reveal).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedMidAct2State(page);
      await openChronicle(page);

      const card = page.locator(".journal-chronicle-card");
      const grid = card.locator(".journal-chronicle-grid");
      const campaignTab = card.locator('.journal-chronicle-tab[data-chronicle-tab="campaign"]');
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      await expect(campaignTab).toHaveText("4-Act Story · 6/16");

      await campaignTab.click();
      await expect(card).toHaveAttribute("data-chronicle-tab", "campaign");
      await expect(campaignTab).toHaveAttribute("aria-pressed", "true");
      await expect(card.locator(".journal-chronicle-count")).toHaveText("Act 2 · 6/16 Beats");
      await expect(grid).toHaveAttribute("role", "list");
      await expect(grid).toHaveAttribute("aria-label", "Four-act story campaign");
      await expect(grid.locator('.journal-act-card[role="listitem"]')).toHaveCount(4);

      const act1 = grid.locator('.journal-act-card[data-act="1"]');
      const act2 = grid.locator('.journal-act-card[data-act="2"]');
      const act3 = grid.locator('.journal-act-card[data-act="3"]');
      const act4 = grid.locator('.journal-act-card[data-act="4"]');

      await expect(act1).toHaveAttribute("data-status", "done");
      await expect(act1).toContainText("✓ Complete");
      await expect(act1).toContainText("4/4");
      await expect(act1.locator(".portrait-medallion")).toHaveCount(2);
      await expect(act1.locator(".portrait-medallion").first()).toHaveAttribute(
        "data-expression",
        "happy",
      );

      await expect(act2).toHaveAttribute("data-status", "active");
      await expect(act2).toContainText("In Progress");
      await expect(act2).toContainText("2/4");
      await expect(act2.locator(".portrait-medallion")).toHaveCount(3);
      await expect(act2.locator(".portrait-medallion").first()).toHaveAttribute(
        "data-expression",
        "neutral",
      );

      await expect(act3).toHaveAttribute("data-status", "upcoming");
      await expect(act3).toContainText("Upcoming");
      await expect(act3).toContainText("0/4");
      await expect(act3.locator(".portrait-medallion")).toHaveCount(4);

      await expect(act4).toHaveAttribute("data-status", "upcoming");
      await expect(act4).toContainText("Upcoming");
      await expect(act4).toContainText("0/4");
      await expect(act4).toContainText("Reach the Ancient Tree & calm the Purple Hood");
      await expect(act4.locator(".portrait-medallion")).toHaveCount(4);

      // Wait until all 13 Act party portrait medallions (2+3+4+4) load cleanly.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(
                ".journal-act-card .portrait-medallion",
              ),
            ];
            return (
              nodes.length === 13 &&
              nodes.every((n) => n.dataset.portraitLoaded === "true")
            );
          }),
        )
        .toBe(true);

      const desktopAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const cards = [...document.querySelectorAll<HTMLElement>(".journal-act-card")];
        const bars = [...document.querySelectorAll<HTMLElement>(".journal-act-bar")];
        if (modal === null || list === null) return null;
        const lRect = list.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridNoOverflowX: list.scrollWidth <= list.clientWidth + 1,
          allFourActsVisible:
            cards.length === 4 &&
            cards.every((c) => {
              const r = c.getBoundingClientRect();
              return r.top >= lRect.top - 1 && r.bottom <= lRect.bottom + 2;
            }),
          progressValues: bars.map((b) => b.getAttribute("aria-valuenow")),
          progressRoles: bars.every((b) => b.getAttribute("role") === "progressbar"),
          svgTextNodes: modal.querySelectorAll("svg text").length,
        };
      });
      expect(desktopAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        allFourActsVisible: true,
        progressValues: ["4", "2", "0", "0"],
        progressRoles: true,
        svgTextNodes: 0,
      });

      await captureReview(page, testInfo, "m337-chronicle-4acts-1280.jpg");

      // Keyboard ']' steps cleanly campaign -> puzzles -> quests, and '[' returns cleanly.
      await page.keyboard.press("]");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await page.keyboard.press("]");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "quests");
      await page.keyboard.press("[");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "puzzles");
      await page.keyboard.press("[");
      await step(page, 1);
      await expect(card).toHaveAttribute("data-chronicle-tab", "campaign");

      // 2. Phone touch 874x402: >= 44px touch tabs, 4 Act cards, zero horizontal overflow, no Milo.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await seedMidAct2State(page);
      await openChronicle(page);

      const phoneCampaignTab = page.locator(
        '.journal-chronicle-tab[data-chronicle-tab="campaign"]',
      );
      await phoneCampaignTab.click();
      await expect(page.locator(".journal-chronicle-card")).toHaveAttribute(
        "data-chronicle-tab",
        "campaign",
      );
      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(
                ".journal-act-card .portrait-medallion",
              ),
            ];
            return (
              nodes.length === 13 &&
              nodes.every((n) => n.dataset.portraitLoaded === "true")
            );
          }),
        )
        .toBe(true);

      const phoneAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const list = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-chronicle-tab")];
        const cards = [...document.querySelectorAll<HTMLElement>(".journal-act-card")];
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
          actCount: cards.length,
        };
      });
      expect(phoneAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        modalInsideViewport: true,
        tabCount: 5,
        allTabsTouchSized: true,
        actCount: 4,
      });

      await captureReview(page, testInfo, "m337-chronicle-4acts-874.jpg");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
