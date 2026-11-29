import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, renderInfo, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedMidAct2SevenBeats(page: Page): Promise<void> {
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
    vars.bay_trail_open = true;
    vars.gull_calmed = false;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    if (isObj(st.critters)) {
      st.critters["fountain-frog"] = "calm";
      st.critters["arcade-keeper"] = "calm";
      st.critters.principal = "calm";
      st.critters["art-teacher"] = "calm";
      st.critters.custodian = "calm";
      st.critters["mill-keeper"] = "calm";
      st.critters["taco-chef"] = "calm";
      st.critters.lifeguard = "calm";
      st.critters["harbor-master"] = "calm";
      st.critters["glass-sculptor"] = "calm";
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

async function captureReview(
  page: Page,
  testInfo: TestInfo,
  filename: string,
  disableAnimations = false,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    ...(disableAnimations ? { animations: "disabled" as const } : {}),
  });
}

test.describe("Milestone 412: Living-World Affection VFX & Campaign Progress Ribbon", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "fires maddie-pet watercolor burst in plaza and renders 4-Act Progress Ribbon (1280 & 874)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Maddie Petting Affection Burst VFX in Town Plaza (1280x720).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      // Walk south-west into the wide-open sunlit plaza cobblestones (full edge-to-edge map,
      // completely clear of the lamppost arch), then turn right toward Maddie.
      await page.keyboard.down("ArrowDown");
      await step(page, 36);
      await page.keyboard.up("ArrowDown");
      await page.keyboard.down("ArrowLeft");
      await step(page, 95);
      await page.keyboard.up("ArrowLeft");
      await page.keyboard.down("ArrowRight");
      await step(page, 2);
      await page.keyboard.up("ArrowRight");
      await step(page, 1);

      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      // Press real Enter to pet Maddie -> fires pooled "maddie-pet" watercolor burst!
      await page.keyboard.down("Enter");
      await step(page, 1);
      await page.keyboard.up("Enter");

      const petStart = await renderInfo(page);
      expect(petStart.petting).toBe("maddie");
      expect(petStart.healBurst.active).toBe(true);
      expect(petStart.healBurst.kind).toBe("maddie-pet");
      expect(petStart.healBurst.particles).toBe(7);

      // Step to peak floating hearts & sparkles bloom (~tick 11) and capture review JPEG.
      await step(page, 11);
      const petPeak = await renderInfo(page);
      expect(petPeak.healBurst).toEqual({
        active: true,
        kind: "maddie-pet",
        particles: 7,
      });
      await captureReview(page, testInfo, "m412-maddie-pet-vfx-1280.jpg");

      // Advance 32 ticks past the 38-tick burst -> auto-clears cleanly with 0 residual particles.
      await step(page, 32);
      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      // Dismiss Maddie wayfinder bubble cleanly before Chronicle checks.
      await page.keyboard.press("Escape");
      await step(page, 1);

      // 2. Valley Chronicle 4-Act Story Grand Campaign Progress Ribbon (1280x720, 7/16 beats).
      await seedMidAct2SevenBeats(page);
      await openChronicle(page);
      await page.keyboard.press("Digit4");
      await settleAnimations(page, ".journal-chronicle-overlay");

      const card = page.locator(".journal-chronicle-card");
      const grid = card.locator(".journal-chronicle-grid");
      const ribbon = grid.locator(".journal-acts-ribbon");
      const track = ribbon.locator(".journal-acts-ribbon-track");
      const pips = ribbon.locator(".journal-acts-pip");

      await expect(card).toHaveAttribute("data-chronicle-tab", "campaign");
      await expect(ribbon).toBeVisible();
      await expect(ribbon.locator(".journal-acts-ribbon-label")).toHaveText("CAMPAIGN PROGRESS");
      await expect(ribbon.locator(".journal-acts-ribbon-pill")).toHaveText("7/16 Beats · 44%");
      await expect(track).toHaveAttribute("role", "progressbar");
      await expect(track).toHaveAttribute("aria-valuenow", "7");
      await expect(track).toHaveAttribute("aria-valuemax", "16");
      await expect(pips).toHaveCount(4);
      await expect(pips.nth(0)).toHaveAttribute("data-status", "done");
      await expect(pips.nth(1)).toHaveAttribute("data-status", "active");
      await expect(pips.nth(2)).toHaveAttribute("data-status", "upcoming");
      await expect(pips.nth(3)).toHaveAttribute("data-status", "upcoming");

      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(".journal-act-card .portrait-medallion"),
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
        const rib = document.querySelector<HTMLElement>(".journal-acts-ribbon");
        const cards = [...document.querySelectorAll<HTMLElement>(".journal-act-card")];
        if (modal === null || list === null || rib === null) return null;
        const lRect = list.getBoundingClientRect();
        const rRect = rib.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noHorizontalOverflow:
            modal.scrollWidth <= modal.clientWidth + 1 && list.scrollWidth <= list.clientWidth + 1,
          ribbonAboveCards: cards.every((c) => c.getBoundingClientRect().top >= rRect.bottom - 1),
          allFourActsVisible:
            cards.length === 4 &&
            cards.every((c) => {
              const r = c.getBoundingClientRect();
              return r.top >= lRect.top - 1 && r.bottom <= lRect.bottom + 2;
            }),
        };
      });
      expect(desktopAudit).toEqual({
        noMilo: true,
        noHorizontalOverflow: true,
        ribbonAboveCards: true,
        allFourActsVisible: true,
      });
      await captureReview(page, testInfo, "m412-campaign-ribbon-1280.jpg", true);

      // 3. Phone touch 874x402: ribbon & 4 Act cards render cleanly with zero horizontal overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await seedMidAct2SevenBeats(page);
      await openChronicle(page);
      await page.keyboard.press("Digit4");
      await settleAnimations(page, ".journal-chronicle-overlay");

      await expect(ribbon).toBeVisible();
      await expect(ribbon.locator(".journal-acts-ribbon-pill")).toHaveText("7/16 Beats · 44%");
      await expect
        .poll(() =>
          page.evaluate(() => {
            const nodes = [
              ...document.querySelectorAll<HTMLElement>(".journal-act-card .portrait-medallion"),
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
        const rib = document.querySelector<HTMLElement>(".journal-acts-ribbon");
        if (modal === null || list === null || rib === null) return null;
        const mRect = modal.getBoundingClientRect();
        const rRect = rib.getBoundingClientRect();
        return {
          noMilo: !/milo/i.test(modal.innerText),
          noHorizontalOverflow:
            modal.scrollWidth <= modal.clientWidth + 1 && list.scrollWidth <= list.clientWidth + 1,
          ribbonInsideModal:
            rRect.left >= mRect.left - 1 && rRect.right <= mRect.right + 1 && rRect.height >= 18,
          modalInsideViewport:
            mRect.left >= 0 &&
            mRect.top >= 0 &&
            mRect.right <= window.innerWidth + 1 &&
            mRect.bottom <= window.innerHeight + 1,
        };
      });
      expect(phoneAudit).toEqual({
        noMilo: true,
        noHorizontalOverflow: true,
        ribbonInsideModal: true,
        modalInsideViewport: true,
      });
      await captureReview(page, testInfo, "m412-campaign-ribbon-874.jpg", true);

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
