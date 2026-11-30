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

async function seedScene(
  page: Page,
  config: {
    area: string;
    player: { x: number; y: number };
    facing: "up" | "down" | "left" | "right";
    inkVars: Record<string, boolean>;
    critters?: Record<string, string>;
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
    st.area = cfg.area;
    st.player = cfg.player;
    st.facing = cfg.facing;
    st.dialogue = null;
    st.wild = [];
    st.stickers = [];
    if (cfg.critters !== undefined && isObj(st.critters)) {
      for (const [k, v] of Object.entries(cfg.critters)) {
        st.critters[k] = v;
      }
    }
    const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: cfg.player.x + dx,
      y: cfg.player.y + dy,
      facing: cfg.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [
      makeFriend("maddie", -44, 14),
      makeFriend("sue", 46, 16),
      makeFriend("jordan", 84, 24),
    ];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, config);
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
  await page.waitForTimeout(50);
  await page.keyboard.up("Enter");
  await page.waitForTimeout(60);
}

async function advanceUntilBurst(page: Page): Promise<void> {
  for (let i = 0; i < 12; i += 1) {
    const info = await renderInfo(page);
    if (info.healBurst.active && info.healBurst.kind === "keepsake-found") return;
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

test.describe("Milestone 466: Dream Blessing Toast & Overworld keepsake-found Burst VFX", () => {
  test(
    "desktop 1280x720: boss-room chest fires keepsake-found burst & Star Crystal pops Toast",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "cavern");

      // 1. Boss-Room Treasure Chest in cavern-heart fires golden-lavender keepsake-found burst!
      await seedScene(page, {
        area: "cavern-heart",
        player: { x: 640, y: 455 },
        facing: "up",
        critters: { "quartz-guardian": "calm" },
        inkVars: {
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          sue_joined: true,
          jordan_joined: true,
          cavern_bridge_lit: true,
          cavern_mirrors_solved: true,
          cavern_resonance_solved: true,
          cavern_deep_cleared: true,
          prism_tuning_fork: false,
          cavern_chime_rung: false,
        },
      });
      await resumeLiveBaseline(page);

      // Press Enter to open the chest, then advance dialogue until prism_tuning_fork flips true!
      await tapEnterLive(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().dialogue?.knot ?? null))
        .toBe("cavern_tuning_fork");
      await advanceUntilBurst(page);
      expect((await renderInfo(page)).healBurst).toEqual({
        active: true,
        kind: "keepsake-found",
        particles: 9,
      });
      await page.evaluate(() => window.__cloverhollow?.pause());

      // 2. Claim Star Crystal Keepsake (cavern_chime_rung) -> keepsake-found burst + Toast!
      await seedScene(page, {
        area: "cavern",
        player: { x: 1285, y: 470 },
        facing: "up",
        inkVars: {
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          sue_joined: true,
          jordan_joined: true,
          cavern_bridge_lit: true,
          cavern_chime_rung: false,
        },
      });
      const toast = page.locator(".blessing-toast");
      await expect(toast).toBeHidden();
      await resumeLiveBaseline(page);
      await expect(toast).toBeHidden();

      // Interact with golden Star Chime, pick [Loop the lasso around the chime], advance to chime!
      await tapEnterLive(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().dialogue?.knot ?? null))
        .toBe("cavern_chime");
      await advanceUntilBurst(page);
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 6);

      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-blessing-id", "star-crystal");
      await expect(toast.locator(".blessing-toast-eyebrow")).toHaveText("DREAM BLESSING");
      await expect(toast.locator(".blessing-toast-count")).toHaveText("1/13");
      await expect(toast.locator(".blessing-toast-title")).toHaveText("Chime Resonance");
      await expect(toast.locator(".blessing-toast-effect")).toHaveText("Echo notes ring brighter");

      expect((await renderInfo(page)).healBurst).toEqual({
        active: true,
        kind: "keepsake-found",
        particles: 9,
      });

      await settleAnimations(page, ".blessing-toast");
      await captureReview(page, testInfo, "m466-blessing-toast-chest-1280.jpg");

      const desktopMetrics = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".blessing-toast");
        if (el === null) return null;
        const rect = el.getBoundingClientRect();
        const svgs = [...el.querySelectorAll("svg")];
        return {
          svgCount: svgs.length,
          svgTextNodes: svgs.reduce((sum, node) => sum + node.querySelectorAll("text").length, 0),
          insideViewport:
            rect.left >= 0 &&
            rect.top >= 0 &&
            rect.right <= window.innerWidth &&
            rect.bottom <= window.innerHeight,
        };
      });
      expect(desktopMetrics).toEqual({
        svgCount: 1,
        svgTextNodes: 0,
        insideViewport: true,
      });

      // Click toast -> instant tap-to-dismiss well before 3800 ms!
      await toast.click();
      await expect(toast).toBeHidden({ timeout: 500 });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: Blessing Toast clears touch-menu & dialogue with zero overflow",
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
      await resetPaused(page, "cavern");
      await seedScene(page, {
        area: "cavern",
        player: { x: 1285, y: 470 },
        facing: "up",
        inkVars: {
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          sue_joined: true,
          jordan_joined: true,
          cavern_bridge_lit: true,
          cavern_chime_rung: false,
        },
      });
      await resumeLiveBaseline(page);

      await tapEnterLive(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().dialogue?.knot ?? null))
        .toBe("cavern_chime");
      await advanceUntilBurst(page);
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 6);

      const toast = page.locator(".blessing-toast");
      await expect(toast).toBeVisible();
      await expect(toast.locator(".blessing-toast-title")).toHaveText("Chime Resonance");

      const phoneMetrics = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".blessing-toast");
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

      await settleAnimations(page, ".blessing-toast");
      await captureReview(page, testInfo, "m466-blessing-toast-chest-874.jpg");

      await toast.click();
      await expect(toast).toBeHidden({ timeout: 500 });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
      await context.close();
    },
  );
});
