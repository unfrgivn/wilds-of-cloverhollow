import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

const SLOT1_KEY = "CapacitorStorage.cloverhollow-save-slot-1";
const ACTIVE_SLOT_KEY = "CapacitorStorage.cloverhollow-active-slot";

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const urls = new Set<string>();
    const selector = ".title-continue-portraits .portrait-medallion";
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(el).backgroundImage);
      if (m?.[1]) urls.add(m[1]);
    }
    await Promise.all(
      [...urls].map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          }),
      ),
    );
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

async function seedWoodsSaveInSlot1(page: Page): Promise<void> {
  await page.goto("./?qa=woods");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 0);
  const savedState = await readState(page);
  const payload = serializeSave(savedState);
  await page.evaluate(
    ({ slotKey, activeKey, raw }) => {
      localStorage.setItem(slotKey, raw);
      localStorage.setItem(activeKey, "1");
    },
    { slotKey: SLOT1_KEY, activeKey: ACTIVE_SLOT_KEY, raw: payload },
  );
}

async function seedCavernResonance(
  page: Page,
  options: { x: number; y: number; facing: "up" | "down" | "left" | "right" },
): Promise<void> {
  const ok = await page.evaluate(async (opts) => {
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
    vars.has_lantern = true;
    vars.has_lasso = false;
    vars.has_flute = true;
    vars.sue_joined = true;
    vars.jordan_joined = true;
    vars.cavern_bridge_lit = true;
    vars.cavern_mirrors_solved = true;
    vars.cavern_resonance_solved = false;
    st.ink = JSON.stringify(inkObj);
    st.area = "cavern-resonance";
    st.player = { x: opts.x, y: opts.y };
    st.facing = opts.facing;
    st.wild = [];
    const makeFriend = (id: string, dx: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: opts.x + dx,
      y: opts.y,
      facing: opts.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [makeFriend("maddie", -24), makeFriend("sue", -48), makeFriend("jordan", -72)];
    st.puzzles = {};
    delete st.puzzleArea;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, options);
  expect(ok).toBe(true);
  await step(page, 4);
}

async function waitForBoulderStop(page: Page, boulderId: string): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const st = await readState(page);
    const live = st.puzzleArea?.pushables?.[boulderId];
    if (live !== undefined && live.sliding === undefined) return;
    await step(page, 4);
  }
}

test.describe(
  "Milestone 462: Title Continue Party Medallions & Valley Mastery Ribbon + Pushable Reset VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows 4 loaded Party medallions, Slot 1, Lv N & % Valley on Title Continue (1280 & 874)",
      { tag: "@smoke" },
      async ({ page, browser }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        // 1. Desktop 1280x720: seed real 4-friend Lv 5+ save in Slot 1 and reload to Title Screen.
        await page.setViewportSize({ width: 1280, height: 720 });
        await seedWoodsSaveInSlot1(page);
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await step(page, 1);

        expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("continue");
        const continueBtn = page.locator('.title-option[data-id="continue"]');
        const detail = continueBtn.locator(".title-option-detail");
        const meta = continueBtn.locator(".title-continue-meta");

        await expect(continueBtn).toBeVisible();
        await expect(detail).toContainText("Whispering Woods");
        await expect(meta).toBeVisible();

        const portraits = meta.locator(".title-continue-portraits .portrait-medallion");
        await expect(portraits).toHaveCount(4);
        const casts = ["fae", "maddie", "sue", "jordan"] as const;
        for (let i = 0; i < casts.length; i += 1) {
          const item = portraits.nth(i);
          await expect(item).toHaveAttribute("data-cast", casts[i] ?? "fae");
          await expect(item).toHaveAttribute("data-expression", "happy");
          await expect(item).toHaveAttribute("data-portrait-loaded", "true");
        }

        const slotPill = meta.locator(".title-continue-pill.is-slot");
        const levelPill = meta.locator(".title-continue-pill.is-level");
        const masteryPill = meta.locator(".title-continue-pill.is-mastery");
        await expect(slotPill).toHaveAttribute("data-slot", "1");
        await expect(slotPill).toHaveText("Slot 1");
        await expect(levelPill).toHaveText(/^Lv [5-9]|^Lv 1\d$/);
        await expect(masteryPill).toHaveText(/^(?:★ 100%|\d{1,3}%) Valley$/);

        const desktopFit = await page.evaluate(() => {
          const btn = document.querySelector<HTMLElement>('.title-option[data-id="continue"]');
          const row = document.querySelector<HTMLElement>(".title-continue-meta");
          if (btn === null || row === null) return null;
          const br = btn.getBoundingClientRect();
          const rr = row.getBoundingClientRect();
          return {
            inBtn: rr.left >= br.left && rr.right <= br.right && rr.bottom <= br.bottom,
            noOverflow: btn.scrollWidth <= btn.clientWidth + 1,
          };
        });
        expect(desktopFit).toEqual({ inBtn: true, noOverflow: true });

        await captureReview(page, testInfo, "m462-title-continue-meta-1280.jpg");

        // 2. Phone touch 874x402: verify compact medallions & zero Title Screen clipping/overflow.
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phonePage = await context.newPage();
        phonePage.on("pageerror", (error) => errors.push(error.message));
        try {
          await seedWoodsSaveInSlot1(phonePage);
          await phonePage.goto("./?touch=1");
          await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
          await step(phonePage, 1);

          const phoneMeta = phonePage.locator(".title-continue-meta");
          await expect(phoneMeta).toBeVisible();
          await expect(
            phoneMeta.locator(".title-continue-portraits .portrait-medallion").first(),
          ).toHaveAttribute("data-portrait-loaded", "true");

          const phoneMetrics = await phonePage.evaluate(() => {
            const screen = document.querySelector<HTMLElement>(".title-screen");
            const btn = document.querySelector<HTMLElement>('.title-option[data-id="continue"]');
            const bm = document.querySelector<HTMLElement>(".title-bookmarks-btn");
            const row = document.querySelector<HTMLElement>(".title-continue-meta");
            if (screen === null || btn === null || bm === null || row === null) return null;
            const sr = screen.getBoundingClientRect();
            const br = btn.getBoundingClientRect();
            const bmr = bm.getBoundingClientRect();
            const rr = row.getBoundingClientRect();
            return {
              fitsViewport:
                br.top >= 0 && bmr.bottom <= window.innerHeight &&
                br.left >= 0 && br.right <= window.innerWidth &&
                sr.bottom <= window.innerHeight + 1,
              rowInsideBtn: rr.left >= br.left && rr.right <= br.right && rr.bottom <= br.bottom,
              noHorizOverflow:
                btn.scrollWidth <= btn.clientWidth + 1 &&
                document.documentElement.scrollWidth <= window.innerWidth + 1,
            };
          });
          expect(phoneMetrics).toEqual({
            fitsViewport: true,
            rowInsideBtn: true,
            noHorizOverflow: true,
          });

          await captureReview(phonePage, testInfo, "m462-title-continue-meta-874.jpg");
        } finally {
          await context.close();
        }
        expect(errors).toEqual([]);
      },
    );

    test(
      "fires 7-sprite aqua-gold puzzle-reset burst when resetting a displaced pushable via Enter",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "cavern");
        await seedCavernResonance(page, { x: 740, y: 930, facing: "down" });

        // Push resonance-boulder-2 down and into the bottom-right corner.
        await page.keyboard.down("ArrowDown");
        await step(page, 6);
        await page.keyboard.up("ArrowDown");
        await waitForBoulderStop(page, "resonance-boulder-2");

        await walk(page, "x", 690);
        await walk(page, "y", 997);
        await page.keyboard.down("ArrowRight");
        await step(page, 8);
        await page.keyboard.up("ArrowRight");
        await waitForBoulderStop(page, "resonance-boulder-2");

        // Stand beside the displaced boulder so the RESET prompt appears, then press Enter.
        await walk(page, "x", 1210);
        await step(page, 2);
        expect((await renderInfo(page)).prompt.label).toBe("RESET");

        await page.keyboard.down("Enter");
        await step(page, 1);
        await page.keyboard.up("Enter");
        await step(page, 2);

        const afterReset = await readState(page);
        expect(afterReset.puzzleArea?.pushables?.["resonance-boulder-2"]).toBeUndefined();

        const burst = (await renderInfo(page)).healBurst;
        expect(burst).toEqual({ active: true, kind: "puzzle-reset", particles: 7 });

        // Burst auto-clears cleanly after the 32-tick window.
        await step(page, 34);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: false,
          kind: null,
          particles: 0,
        });
        expect(errors).toEqual([]);
      },
    );
  },
);
