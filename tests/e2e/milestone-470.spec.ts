import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function seedHeartScene(page: Page): Promise<void> {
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
    inkObj.variablesState.ate_breakfast = true;
    inkObj.variablesState.h2h_fae_maddie_done = false;
    inkObj.variablesState.h2h_fae_sue_done = false;
    inkObj.variablesState.h2h_fae_jordan_done = false;
    inkObj.variablesState.h2h_sue_jordan_done = false;
    inkObj.variablesState.h2h_clubhouse_trio_done = false;
    inkObj.variablesState.h2h_sanctuary_encore_done = false;
    st.ink = JSON.stringify(inkObj);
    st.area = "park";
    st.player = { x: 662, y: 620 };
    st.facing = "left";
    st.dialogue = null;
    st.wild = [];
    st.stickers = [];
    st.party = [
      {
        id: "maddie",
        xp: 120,
        x: 706,
        y: 626,
        facing: "left",
        motion: { distance: 0, moving: false },
        stillTicks: 0,
        trail: [],
      },
    ];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 4);
}

async function resumeLiveBaseline(page: Page): Promise<void> {
  const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
  await page.evaluate(() => window.__cloverhollow?.resume());
  await expect
    .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
    .toBeGreaterThanOrEqual(startTick + 5);
}

async function tapEnterLive(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await page.waitForTimeout(45);
  await page.keyboard.up("Enter");
  await page.waitForTimeout(55);
}

async function advanceUntilHeartBurst(page: Page): Promise<void> {
  for (let i = 0; i < 45; i += 1) {
    const info = await renderInfo(page);
    if (info.healBurst.active && info.healBurst.kind === "heart-shared") return;
    await tapEnterLive(page);
  }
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

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe(
  "Milestone 468: Heart-to-Heart Shared Toast & Overworld heart-shared Burst VFX",
  () => {
  test(
    "desktop 1280x720: completing Heart-to-Heart fires heart-shared burst & pops Heart Toast",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "park");
      await seedHeartScene(page);

      const toast = page.locator(".heart-toast");
      await expect(toast).toBeHidden();
      await resumeLiveBaseline(page);
      await expect(toast).toBeHidden();

      // Start Fae & Maddie's Heart-to-Heart via real Enter press, advance until completion.
      await tapEnterLive(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().dialogue?.knot ?? null))
        .toBe("h2h_fae_maddie");
      await advanceUntilHeartBurst(page);
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 6);

      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-heart-id", "fae-maddie");
      await expect(toast.locator(".heart-toast-eyebrow")).toHaveText("♥ HEART-TO-HEART");
      await expect(toast.locator(".heart-toast-count")).toHaveText("1/6");
      await expect(toast.locator(".heart-toast-title")).toHaveText(
        "The Journal Under the Pillow",
      );
      await expect(toast.locator(".heart-toast-pin")).toHaveText("Pawprint Co-Captain Pin");

      // Both smiling participant medallions load cleanly with zero Milo leak.
      const medallions = toast.locator(".heart-toast-portraits .portrait-medallion");
      await expect(medallions).toHaveCount(2);
      await expect(medallions.nth(0)).toHaveAttribute("data-cast", "fae");
      await expect(medallions.nth(0)).toHaveAttribute("data-expression", "happy");
      await expect(medallions.nth(0)).toHaveAttribute("data-portrait-loaded", "true");
      await expect(medallions.nth(1)).toHaveAttribute("data-cast", "maddie");
      await expect(medallions.nth(1)).toHaveAttribute("data-expression", "happy");
      await expect(medallions.nth(1)).toHaveAttribute("data-portrait-loaded", "true");

      expect((await renderInfo(page)).healBurst).toEqual({
        active: true,
        kind: "heart-shared",
        particles: 9,
      });

      await settleAnimations(page, ".heart-toast");
      await captureReview(page, testInfo, "m468-heart-toast-1280.jpg");

      const desktopMetrics = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".heart-toast");
        if (el === null) return null;
        const rect = el.getBoundingClientRect();
        return {
          insideViewport:
            rect.left >= 0 &&
            rect.top >= 0 &&
            rect.right <= window.innerWidth &&
            rect.bottom <= window.innerHeight,
        };
      });
      expect(desktopMetrics).toEqual({ insideViewport: true });

      // Click toast -> instant tap-to-dismiss well before 3800 ms!
      await toast.click();
      await expect(toast).toBeHidden({ timeout: 500 });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: Heart-to-Heart Toast clears touch-menu & dialogue with zero overflow",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "park");
      await seedHeartScene(page);
      await resumeLiveBaseline(page);

      await tapEnterLive(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().dialogue?.knot ?? null))
        .toBe("h2h_fae_maddie");
      await advanceUntilHeartBurst(page);
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 6);

      const toast = page.locator(".heart-toast");
      await expect(toast).toBeVisible();
      await expect(toast.locator(".heart-toast-title")).toHaveText(
        "The Journal Under the Pillow",
      );
      const medallions = toast.locator(".heart-toast-portraits .portrait-medallion");
      await expect(medallions.nth(0)).toHaveAttribute("data-portrait-loaded", "true");
      await expect(medallions.nth(1)).toHaveAttribute("data-portrait-loaded", "true");

      const phoneMetrics = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".heart-toast");
        const menu = document.querySelector<HTMLElement>(".touch-menu");
        const dlg = document.querySelector<HTMLElement>(".sticker-dialogue");
        if (el === null) return null;
        const r = el.getBoundingClientRect();
        const overlaps = (other: HTMLElement | null): boolean => {
          if (other === null || other.hidden) return false;
          const style = getComputedStyle(other);
          if (style.display === "none" || style.visibility === "hidden") return false;
          const o = other.getBoundingClientRect();
          if (o.width <= 0 || o.height <= 0) return false;
          return r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top;
        };
        return {
          insideViewport:
            r.left >= 0 &&
            r.top >= 0 &&
            r.right <= window.innerWidth &&
            r.bottom <= window.innerHeight,
          clearOfTouchMenu: !overlaps(menu),
          clearOfDialogue: !overlaps(dlg),
          noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
        };
      });
      expect(phoneMetrics).toEqual({
        insideViewport: true,
        clearOfTouchMenu: true,
        clearOfDialogue: true,
        noHorizontalOverflow: true,
      });

      await settleAnimations(page, ".heart-toast");
      await captureReview(page, testInfo, "m468-heart-toast-874.jpg");

      await toast.click();
      await expect(toast).toBeHidden({ timeout: 500 });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
      await context.close();
    },
  );
});
