import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 1);
  return readState(page);
}

async function triggerFrogDefeat(page: Page): Promise<void> {
  await resetPaused(page, "plaza", 1);
  await patchState(page, (state) => ({
    ...state,
    life: 1,
    party: state.party.map((member) => ({ ...member, life: 0 })),
  }));
  await page.evaluate(() => window.__cloverhollow?.save.clear());

  for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
  await hold(page, "ArrowLeft", 35);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

  for (let action = 0; action < 120; action += 1) {
    const battle = await readBattle(page);
    if (battle === null || battle.phase === "rest") break;
    await pressEnter(page);
  }
  expect((await readBattle(page))?.phase).toBe("rest");
  await step(page, 114);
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

test.describe("Milestone 440: Battle Defeat Maddie Coach Tip & Ribbon Toast Progress Pill", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "desktop 1280x720: Battle Defeat renders Maddie's Tip, loaded medallion & beveled 1/2 keycaps",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await triggerFrogDefeat(page);

      const overlay = page.locator(".battle-defeat");
      const tip = page.locator(".battle-defeat-tip");
      const medallion = tip.locator(".battle-defeat-coach-medallion");
      const keys = page.locator(".battle-defeat-key");

      await expect(overlay).toBeVisible();
      await expect(tip).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "maddie");
      await expect(medallion).toHaveAttribute("data-expression", "determined");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(medallion).toHaveAttribute("aria-hidden", "true");
      await expect(tip.locator(".battle-defeat-tip-eyebrow")).toHaveText("MADDIE'S TIP");
      await expect(tip.locator(".battle-defeat-tip-text")).toHaveText(
        "Match Bored with Juggle to charge Sparkle, or try Bubble Charm & Steady Star pins!",
      );

      await expect(keys).toHaveCount(2);
      await expect(keys.nth(0)).toBeVisible();
      await expect(keys.nth(0)).toHaveText("1");
      await expect(keys.nth(0)).toHaveAttribute("aria-hidden", "true");
      await expect(keys.nth(1)).toBeVisible();
      await expect(keys.nth(1)).toHaveText("2");
      await expect(keys.nth(1)).toHaveAttribute("aria-hidden", "true");

      await settleAnimations(page, ".battle-defeat");
      await captureReview(page, testInfo, "m440-battle-defeat-coach-1280.jpg");

      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: Battle Defeat hides 1/2 keycaps, keeps >=44px options & zero overflow",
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
      await triggerFrogDefeat(page);

      const overlay = page.locator(".battle-defeat");
      const tip = page.locator(".battle-defeat-tip");
      const medallion = tip.locator(".battle-defeat-coach-medallion");
      const keys = page.locator(".battle-defeat-key");

      await expect(overlay).toBeVisible();
      await expect(tip).toBeVisible();
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(keys.nth(0)).toBeHidden();
      await expect(keys.nth(1)).toBeHidden();

      await settleAnimations(page, ".battle-defeat");
      const metrics = await page.evaluate(() => {
        const panel = document.querySelector<HTMLElement>(".battle-defeat-panel");
        const med = document.querySelector<HTMLElement>(".battle-defeat-coach-medallion");
        const opts = [...document.querySelectorAll<HTMLElement>(".battle-defeat-option")];
        if (panel === null || med === null || opts.length !== 2) return null;
        const pRect = panel.getBoundingClientRect();
        return {
          medallionW: Math.round(med.getBoundingClientRect().width),
          minOptionH: Math.min(...opts.map((el) => Math.round(el.getBoundingClientRect().height))),
          insideViewport:
            pRect.left >= 0 &&
            pRect.top >= 0 &&
            pRect.right <= window.innerWidth + 1 &&
            pRect.bottom <= window.innerHeight + 1,
          noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
        };
      });
      expect(metrics).not.toBeNull();
      expect(metrics!.medallionW).toBeCloseTo(22, 0);
      expect(metrics!.minOptionH).toBeGreaterThanOrEqual(44);
      expect(metrics!.insideViewport).toBe(true);
      expect(metrics!.noHorizontalOverflow).toBe(true);

      await captureReview(page, testInfo, "m440-battle-defeat-coach-874.jpg");

      expect(errors).toEqual([]);
      await context.close();
    },
  );

  test(
    "live Merit Ribbon unlock shows N/20 progress pill and dismisses instantly on click",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      // Prepare Clubhouse with coins and zero ribbons earned so Cozy Home Stylist is 1/20.
      const backup = await page.evaluate(() => {
        const raw = window.__cloverhollow?.save.exportBackup?.();
        if (raw === undefined) return null;
        const isObj = (v: unknown): v is Record<string, unknown> =>
          typeof v === "object" && v !== null && !Array.isArray(v);
        const env: unknown = JSON.parse(raw);
        if (!isObj(env) || typeof env.save !== "string") return null;
        const payload: unknown = JSON.parse(env.save);
        if (!isObj(payload) || !isObj(payload.state)) return null;
        const st = payload.state;
        if (typeof st.ink !== "string") return null;
        const inkObj: unknown = JSON.parse(st.ink);
        if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return null;
        inkObj.variablesState.clubhouse_claimed = true;
        st.ink = JSON.stringify(inkObj);
        st.coins = 120;
        st.stickers = [];
        st.prizes = [];
        st.caughtFish = {};
        st.puzzles = {};
        if (Array.isArray(st.party)) st.party = st.party.slice(0, 1);
        delete st.decor;
        return JSON.stringify(payload);
      });
      expect(backup).not.toBeNull();
      const imported = await page.evaluate(async (saveJson) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined || saveJson === null) return false;
        return hook.save.importBackup(saveJson);
      }, backup);
      expect(imported).toBe(true);
      await step(page, 2);

      const toast = page.locator(".ribbon-toast");
      await expect(toast).toBeHidden();

      // Switch to live ticking so createRibbonCelebrationSync baselines cleanly.
      const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(startTick + 4);

      // Buy & equip Sunlit Meadow via Decor Picker -> earns Cozy Home Stylist (1/20).
      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();
      await picker.locator('[data-swatch-buy-coins="sunlit-meadow"]').click();
      await expect(
        picker.locator('[data-swatch="sunlit-meadow"] [data-swatch-state="equipped"]'),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();

      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-ribbon-id", "cozy-decorator");
      await expect(toast.locator(".ribbon-toast-eyebrow")).toHaveText("RIBBON EARNED");
      await expect(toast.locator(".ribbon-toast-title")).toHaveText("Cozy Home Stylist ★");
      const count = toast.locator(".ribbon-toast-count");
      await expect(count).toBeVisible();
      await expect(count).toHaveText("1/20");

      // Tap / click the toast -> dismisses immediately (well before 3200 ms timeout)!
      await toast.click();
      await expect(toast).toBeHidden({ timeout: 500 });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
