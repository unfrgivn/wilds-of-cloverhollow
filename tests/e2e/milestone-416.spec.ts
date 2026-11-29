import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function advanceUntil(
  page: Page,
  predicate: (battle: Awaited<ReturnType<typeof readBattle>>) => boolean,
  maxSteps = 90,
): Promise<void> {
  for (let count = 0; count < maxSteps; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

async function pushPipToPhase2(page: Page): Promise<void> {
  for (let round = 0; round < 14; round += 1) {
    await advanceUntil(
      page,
      (battle) =>
        battle === null ||
        (battle.phase === "command" && battle.revealed >= battle.message.length),
    );
    const cur = await readBattle(page);
    if (cur === null) break;
    const pipCalm = cur.foes?.[0]?.calm ?? cur.calm;
    if (cur.phase === "command" && cur.targetIndex === 0 && pipCalm >= 80 && pipCalm < 160) {
      return;
    }
    if (cur.phase === "command") {
      await tapKey(page, "Enter");
    }
  }
  throw new Error("failed to reach Mr. Pip Phase 2");
}

async function launchDreamStagEncore(page: Page): Promise<void> {
  await resetPaused(page, "festival");
  await page.evaluate(() => {
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const hook = window.__cloverhollow;
    if (!hook) return;
    const raw = hook.save.exportBackup?.();
    if (!raw) return;
    const env: unknown = JSON.parse(raw);
    if (!isRecord(env) || typeof env.save !== "string") return;
    const payload: unknown = JSON.parse(env.save);
    if (!isRecord(payload) || !isRecord(payload.state)) return;
    payload.state.player = { x: 770, y: 440 };
    payload.state.facing = "up";
    env.save = JSON.stringify(payload);
    hook.save.importBackup?.(JSON.stringify(env));
  });
  await step(page, 2);
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) break;
    await tapKey(page, "KeyZ");
  }
  const shrine = page.locator(".encore-shrine");
  await expect(shrine).toBeVisible();
  const stagCard = shrine.locator('.encore-boss-card[data-encore-boss="dream-stag"]');
  await stagCard.scrollIntoViewIfNeeded();
  await stagCard.click();
  await shrine.locator(".encore-launch").click();
  await expect(shrine).toBeHidden();
  await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);
}

async function pushStagToPhase2(page: Page): Promise<void> {
  for (let round = 0; round < 24; round += 1) {
    await advanceUntil(
      page,
      (battle) =>
        battle === null ||
        (battle.phase === "command" && battle.revealed >= battle.message.length),
    );
    const cur = await readBattle(page);
    if (cur === null) break;
    if (cur.phase === "command" && cur.calm >= 120 && cur.calm < 240) {
      return;
    }
    if (cur.phase === "command") {
      await tapKey(page, "Enter");
    }
  }
  throw new Error("failed to reach Dreamweaver Stag Phase 2");
}

async function checkBannerClearance(page: Page): Promise<{
  insideViewport: boolean;
  clearOfCalm: boolean;
  clearOfFoes: boolean;
  clearOfEnergy: boolean;
  clearOfPortraits: boolean;
  clearOfEncore: boolean;
  bannerRect: { left: number; top: number; right: number; bottom: number };
}> {
  return page.evaluate(() => {
    const visibleRect = (sel: string): DOMRect | null => {
      const el = document.querySelector<HTMLElement>(sel);
      if (el === null || el.hidden || el.closest("[hidden]") !== null) return null;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    };
    const clear = (a: DOMRect, b: DOMRect | null): boolean => {
      if (b === null) return true;
      return a.right <= b.left + 1 || a.left >= b.right - 1 ||
        a.bottom <= b.top + 1 || a.top >= b.bottom - 1;
    };
    const banner = visibleRect(".battle-phase2-banner");
    if (banner === null) {
      return {
        insideViewport: false,
        clearOfCalm: false,
        clearOfFoes: false,
        clearOfEnergy: false,
        clearOfPortraits: false,
        clearOfEncore: false,
        bannerRect: { left: 0, top: 0, right: 0, bottom: 0 },
      };
    }
    return {
      insideViewport:
        banner.left >= 0 &&
        banner.top >= 0 &&
        banner.right <= window.innerWidth + 1 &&
        banner.bottom <= window.innerHeight + 1,
      clearOfCalm: clear(banner, visibleRect(".battle-calm")),
      clearOfFoes: clear(banner, visibleRect(".battle-foes")),
      clearOfEnergy: clear(banner, visibleRect(".battle-energy")),
      clearOfPortraits: clear(banner, visibleRect(".battle-portraits")),
      clearOfEncore: clear(banner, visibleRect(".encore-battle-banner")),
      bannerRect: {
        left: Math.round(banner.left),
        top: Math.round(banner.top),
        right: Math.round(banner.right),
        bottom: Math.round(banner.bottom),
      },
    };
  });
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

async function captureReview(
  page: Page,
  testInfo: TestInfo,
  filename: string,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 414: 18-Boss Phase-2 Watercolor Aura & Callout Medallion", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Pip determined medallion + Fiesta aura (1280 & 874) and Stag Starlight aura",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: Mr. Pip (arcade-keeper, portrait-backed "fiesta" style).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "arcade-encore");
      await pushPipToPhase2(page);
      await step(page, 54);
      await settleAnimations(page, ".battle-phase2-banner");

      const banner = page.locator(".battle-phase2-banner");
      const portraitSlot = banner.locator(".battle-phase2-portrait");
      const medallion = portraitSlot.locator(".battle-phase2-medallion");

      await expect(banner).toBeVisible();
      await expect(banner).toHaveClass(/has-portrait/);
      await expect(banner).toHaveAttribute("data-boss", "arcade-keeper");
      await expect(banner.locator(".battle-phase2-crest")).toHaveText("PHASE 2 · Jackpot Fever!");
      await expect(portraitSlot).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "arcade-keeper");
      await expect(medallion).toHaveAttribute("data-expression", "determined");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

      const desktopMedallionBox = await medallion.boundingBox();
      expect(desktopMedallionBox?.width).toBeCloseTo(34, 0);
      expect(desktopMedallionBox?.height).toBeCloseTo(34, 0);

      const desktopClear = await checkBannerClearance(page);
      expect(desktopClear.insideViewport).toBe(true);
      expect(desktopClear.clearOfCalm).toBe(true);
      expect(desktopClear.clearOfFoes).toBe(true);
      expect(desktopClear.clearOfEnergy).toBe(true);
      expect(desktopClear.clearOfPortraits).toBe(true);
      await captureReview(page, testInfo, "m414-boss-phase2-pip-1280.jpg");

      // 2. Phone touch 874x402: Mr. Pip Phase 2 with compact 26px medallion & zero HUD overlap.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "arcade-encore");
      await pushPipToPhase2(page);
      await step(page, 54);
      await settleAnimations(page, ".battle-phase2-banner");

      await expect(banner).toBeVisible();
      await expect(banner).toHaveClass(/has-portrait/);
      await expect(medallion).toHaveAttribute("data-cast", "arcade-keeper");
      await expect(medallion).toHaveAttribute("data-expression", "determined");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

      const phoneMedallionBox = await medallion.boundingBox();
      expect(phoneMedallionBox?.width).toBeCloseTo(26, 0);
      expect(phoneMedallionBox?.height).toBeCloseTo(26, 0);

      const phoneClear = await checkBannerClearance(page);
      expect(phoneClear.insideViewport).toBe(true);
      expect(phoneClear.clearOfCalm).toBe(true);
      expect(phoneClear.clearOfFoes).toBe(true);
      expect(phoneClear.clearOfEnergy).toBe(true);
      expect(phoneClear.clearOfPortraits).toBe(true);
      await captureReview(page, testInfo, "m414-boss-phase2-pip-874.jpg");

      // 3. Desktop 1280x720: Dreamweaver Stag ("starlight" style, no portrait medallion).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await launchDreamStagEncore(page);
      await pushStagToPhase2(page);
      await step(page, 54);
      await settleAnimations(page, ".battle-phase2-banner");

      await expect(banner).toBeVisible();
      await expect(banner).not.toHaveClass(/has-portrait/);
      await expect(banner).toHaveAttribute("data-boss", "dream-stag");
      await expect(banner.locator(".battle-phase2-crest")).toHaveText(
        "PHASE 2 · Starlight Antler Symphony!",
      );
      await expect(portraitSlot).toBeHidden();
      await expect(medallion).toHaveCount(0);

      const stagClear = await checkBannerClearance(page);
      expect(stagClear.insideViewport).toBe(true);
      expect(stagClear.clearOfCalm).toBe(true);
      expect(stagClear.clearOfFoes).toBe(true);
      expect(stagClear.clearOfEnergy).toBe(true);
      expect(stagClear.clearOfPortraits).toBe(true);
      expect(stagClear.clearOfEncore).toBe(true);
      await captureReview(page, testInfo, "m414-boss-phase2-stag-1280.jpg");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
