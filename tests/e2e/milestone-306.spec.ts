import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function patchInkVars(page: Page, vars: Record<string, boolean>): Promise<void> {
  const ok = await page.evaluate(async (updates) => {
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
    for (const [key, value] of Object.entries(updates)) {
      inkObj.variablesState[key] = value;
    }
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, vars);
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

test.describe("Milestone 306: Pinned Current Chapter Main Story Guidance Banner", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders pinned Maddie Chapter/WHERE/TRY banner cleanly on desktop 1280x720 and phone 874x402",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 fresh plaza (pre-reveal).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await patchInkVars(page, { spice_returned: true, milo_revealed: false });

      await openChronicle(page);

      const card = page.locator(".journal-chronicle-card");
      const story = card.locator(".journal-chronicle-story");
      const maddie = story.locator(".journal-chronicle-maddie");
      const chapter = story.locator(".journal-chronicle-chapter");
      const whisper = story.locator(".journal-chronicle-whisper");
      const whereRow = story.locator(".journal-chronicle-where");
      const tryRow = story.locator(".journal-chronicle-try");

      await expect(story).toBeVisible();
      await expect(story).toHaveAttribute("aria-label", "Current main story step");
      await expect(maddie).toHaveAttribute("data-cast", "maddie");
      await expect(maddie).toHaveAttribute("data-expression", "happy");
      await expect(maddie).toHaveAttribute("aria-hidden", "true");
      await expect
        .poll(() => maddie.getAttribute("data-portrait-loaded"))
        .toBe("true");

      await expect(chapter).toContainText("Chapter 1");
      await expect(whisper).toBeVisible();
      await expect(whereRow).toContainText("WHERE");
      await expect(whereRow).toContainText("Town plaza");
      await expect(tryRow).toContainText("TRY");
      await expect(tryRow).toContainText("Chaos Frog");

      const desktopAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const banner = document.querySelector<HTMLElement>(".journal-chronicle-story");
        const medallion = document.querySelector<HTMLElement>(".journal-chronicle-maddie");
        const grid = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        if (modal === null || banner === null || medallion === null || grid === null) return null;
        const bg = getComputedStyle(medallion).backgroundImage;
        const mRect = modal.getBoundingClientRect();
        const bRect = banner.getBoundingClientRect();
        const gRect = grid.getBoundingClientRect();
        return {
          hasPortraitsWebp: bg.includes("portraits.webp"),
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          bannerInsideModal:
            bRect.left >= mRect.left - 1 &&
            bRect.right <= mRect.right + 1 &&
            bRect.top >= mRect.top - 1 &&
            bRect.bottom <= mRect.bottom + 1,
          gridHasSpace: gRect.height >= 120,
          svgTextNodes: [...modal.querySelectorAll("svg text")].length,
        };
      });
      expect(desktopAudit).toEqual({
        hasPortraitsWebp: true,
        noMilo: true,
        noOverflowX: true,
        bannerInsideModal: true,
        gridHasSpace: true,
        svgTextNodes: 0,
      });

      await captureReview(page, testInfo, "m306-chronicle-story-hint-1280.jpg");

      // 2. Phone touch 874x402: compact banner, 26px Maddie medallion, >= 44px tabs, zero overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await patchInkVars(page, { spice_returned: true, milo_revealed: false });

      await openChronicle(page);

      const phoneStory = page.locator(".journal-chronicle-story");
      const phoneMaddie = phoneStory.locator(".journal-chronicle-maddie");
      await expect(phoneStory).toBeVisible();
      await expect
        .poll(() => phoneMaddie.getAttribute("data-portrait-loaded"))
        .toBe("true");
      await expect(phoneStory.locator(".journal-chronicle-whisper")).toBeHidden();
      await expect(phoneStory.locator(".journal-chronicle-chapter")).toContainText("Chapter 1");
      await expect(phoneStory.locator(".journal-chronicle-where")).toContainText("WHERE");
      await expect(phoneStory.locator(".journal-chronicle-try")).toContainText("TRY");

      const phoneAudit = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-chronicle-card");
        const banner = document.querySelector<HTMLElement>(".journal-chronicle-story");
        const medallion = document.querySelector<HTMLElement>(".journal-chronicle-maddie");
        const grid = document.querySelector<HTMLElement>(".journal-chronicle-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-chronicle-tab")];
        const firstQuest = document.querySelector<HTMLElement>(".journal-quest-card");
        if (
          modal === null ||
          banner === null ||
          medallion === null ||
          grid === null ||
          firstQuest === null
        ) {
          return null;
        }
        const mRect = modal.getBoundingClientRect();
        const bRect = banner.getBoundingClientRect();
        const medRect = medallion.getBoundingClientRect();
        const qRect = firstQuest.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
          gridNoOverflowX: grid.scrollWidth <= grid.clientWidth + 1,
          modalInsideViewport:
            mRect.left >= 0 &&
            mRect.top >= 0 &&
            mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
          bannerInsideModal:
            bRect.left >= mRect.left - 1 &&
            bRect.right <= mRect.right + 1 &&
            bRect.bottom <= mRect.bottom + 1,
          maddieCompact: Math.round(medRect.width) === 26 && Math.round(medRect.height) === 26,
          tabCount: tabs.length,
          allTabsTouchSized: tabs.every((t) => t.getBoundingClientRect().height >= 44),
          firstQuestVisible: qRect.height >= 40 && qRect.top < mRect.bottom - 12,
        };
      });
      expect(phoneAudit).toEqual({
        noMilo: true,
        noOverflowX: true,
        gridNoOverflowX: true,
        modalInsideViewport: true,
        bannerInsideModal: true,
        maddieCompact: true,
        tabCount: 4,
        allTabsTouchSized: true,
        firstQuestVisible: true,
      });

      await captureReview(page, testInfo, "m306-chronicle-story-hint-874.jpg");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
