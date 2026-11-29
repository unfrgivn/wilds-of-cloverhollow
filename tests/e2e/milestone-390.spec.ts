import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { longFlowTimeout, openHarness, readState, resetPaused, step } from "./helpers";

const BOOKMARK_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
} as const;

const ALL_CLEANUP_KEYS: readonly string[] = Object.values(BOOKMARK_KEYS);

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

async function waitForBookmarkPortraits(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const imgs = [
      ...document.querySelectorAll<HTMLElement>(
        ".save-bookmarks-overlay .save-bookmark-portrait:not([hidden]) .save-bookmark-portrait-img",
      ),
    ];
    return imgs.length > 0 && imgs.every((el) => el.style.backgroundImage.includes("url("));
  });
  await page.evaluate(async () => {
    const urls = new Set<string>();
    const imgs = document.querySelectorAll<HTMLElement>(
      ".save-bookmarks-overlay .save-bookmark-portrait:not([hidden]) .save-bookmark-portrait-img",
    );
    for (const node of imgs) {
      const m = node.style.backgroundImage.match(/url\("?([^")]+)"?\)/);
      if (m?.[1] !== undefined) urls.add(m[1]);
    }
    await Promise.all(
      [...urls].map(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
      }),
    );
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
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

async function buildAct2Lv5BaySave(page: Page): Promise<string> {
  await resetPaused(page, "bay");
  await step(page, 1);
  const raw = await page.evaluate(() => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const exported = window.__cloverhollow?.save.exportBackup?.();
    if (exported === undefined) return null;
    const env: unknown = JSON.parse(exported);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;

    // Level 5 (xp 339) with stickers, gems, puzzles, and Sue + Maddie at Lv 5.
    st.xp = 339;
    st.stickers = [
      "fountain-frog",
      "pond-pup",
      "plaza-raccoon",
      "arcade-keeper",
      "principal",
      "gym-pup",
      "music-bird",
      "art-teacher",
      "bay-bluebird",
      "lifeguard",
    ];
    st.puzzles = {
      "gym-supply-puzzle": true,
      "bay-solar-cache": true,
      "trail-crossing": true,
      "lane-sunberry-cache": true,
    };

    if (typeof st.ink !== "string") return null;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return null;
    const vars = inkObj.variablesState;
    vars.club_open = true;
    vars.story_time = true;
    vars.has_lasso = true;
    vars.has_flute = true;
    vars.bay_road_open = true;
    vars.sue_joined = true;
    vars.gem_park = true;
    vars.gem_bay = true;
    vars.gem_hills = true;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);

    if (Array.isArray(st.party)) {
      const updated = st.party.map((m) => (isObj(m) ? { ...m, xp: 339 } : m));
      const hasSue = updated.some((m) => isObj(m) && m.id === "sue");
      const firstMember = updated[0];
      if (!hasSue && isObj(firstMember)) {
        updated.push({ ...firstMember, id: "sue", xp: 339 });
      }
      st.party = updated;
    }
    return JSON.stringify(payload);
  });
  expect(raw).not.toBeNull();
  return raw ?? "";
}

test.describe(
  "Milestone 388: Save Bookmarks Live Valley Mastery, Party Level & 1–3 Keycaps",
  () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Lv N pill, Valley Mastery bar & desktop 1–3 keycaps (hidden on phone touch)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      try {
        // 1. Seed Slot 1 (Act 1 Kitchen, Lv 1) and Slot 2 (Act 2 Bubblegum Bay, Lv 5).
        await resetPaused(page, "kitchen");
        await step(page, 1);
        const slot1Raw = serializeSave(await readState(page));
        const slot2Raw = await buildAct2Lv5BaySave(page);

        await page.evaluate(
          ({ keys, cleanup, s1, s2 }) => {
            for (const key of cleanup) localStorage.removeItem(key);
            localStorage.setItem(keys.slot1, s1);
            localStorage.setItem(keys.legacy, s1);
            localStorage.setItem(keys.slot2, s2);
            localStorage.setItem(keys.active, "1");
          },
          { keys: BOOKMARK_KEYS, cleanup: ALL_CLEANUP_KEYS, s1: slot1Raw, s2: slot2Raw },
        );

        // 2. Desktop 1280x720 Title Screen -> Save Bookmarks.
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await step(page, 1);
        await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
        await page.keyboard.press("KeyB");

        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await settleAnimations(page, ".save-bookmarks-overlay");
        await waitForBookmarkPortraits(page);

        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');

        // Keycaps 1, 2, 3 visible on desktop with aria-hidden="true".
        await expect(card1.locator(".save-bookmark-key")).toBeVisible();
        await expect(card1.locator(".save-bookmark-key")).toHaveText("1");
        await expect(card1.locator(".save-bookmark-key")).toHaveAttribute("aria-hidden", "true");
        await expect(card2.locator(".save-bookmark-key")).toBeVisible();
        await expect(card2.locator(".save-bookmark-key")).toHaveText("2");
        await expect(card3.locator(".save-bookmark-key")).toBeVisible();
        await expect(card3.locator(".save-bookmark-key")).toHaveText("3");

        // Slot 1: Kitchen, Lv 1, live mastery progressbar.
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card1.locator(".save-bookmark-level")).toBeVisible();
        await expect(card1.locator(".save-bookmark-level")).toHaveText("Lv 1");
        const track1 = card1.locator('.save-bookmark-mastery-track[role="progressbar"]');
        await expect(track1).toBeVisible();
        await expect(track1).toHaveAttribute("aria-valuemin", "0");
        await expect(track1).toHaveAttribute("aria-valuemax", "100");
        const pct1 = Number(await track1.getAttribute("aria-valuenow"));
        expect(pct1).toBeGreaterThanOrEqual(0);
        expect(pct1).toBeLessThan(20);

        // Slot 2: Bubblegum Bay, Lv 5, higher mastery %, accurate accessible aria-label.
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Bubblegum Bay");
        await expect(card2.locator(".save-bookmark-level")).toBeVisible();
        await expect(card2.locator(".save-bookmark-level")).toHaveText("Lv 5");
        const track2 = card2.locator('.save-bookmark-mastery-track[role="progressbar"]');
        await expect(track2).toBeVisible();
        const pct2 = Number(await track2.getAttribute("aria-valuenow"));
        expect(pct2).toBeGreaterThan(pct1);
        expect(pct2).toBeLessThan(100);
        await expect(card2.locator(".save-bookmark-mastery-pct")).toHaveText(`${pct2}%`);
        await expect(card2).toHaveAttribute("aria-label", /Level 5/);
        await expect(card2).toHaveAttribute("aria-label", /Valley Mastery/);

        // Slot 3 (Empty): level pill and mastery bar strictly hidden.
        await expect(card3.locator(".save-bookmark-level")).toBeHidden();
        await expect(card3.locator(".save-bookmark-mastery")).toBeHidden();

        // Real Digit2 & Digit1 quick-jump keyboard shortcuts match keycaps.
        await page.keyboard.press("Digit2");
        await expect(card2).toHaveClass(/is-selected/);
        await page.keyboard.press("Digit1");
        await expect(card1).toHaveClass(/is-selected/);

        const desktopAudit = await page.evaluate(() => {
          const modal = document.querySelector<HTMLElement>(".save-bookmarks-card");
          if (modal === null) return null;
          const mRect = modal.getBoundingClientRect();
          const bars = [
            ...document.querySelectorAll<HTMLElement>(".save-bookmark-mastery:not([hidden])"),
          ];
          const lvls = [
            ...document.querySelectorAll<HTMLElement>(".save-bookmark-level:not([hidden])"),
          ];
          const insideCard = (el: HTMLElement): boolean => {
            const c = el.closest<HTMLElement>(".save-bookmark-card");
            if (c === null) return false;
            const r = el.getBoundingClientRect();
            const cr = c.getBoundingClientRect();
            return (
              r.width > 16 &&
              r.height > 10 &&
              r.left >= cr.left - 1 &&
              r.right <= cr.right + 1 &&
              r.bottom <= mRect.bottom + 1
            );
          };
          return {
            noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
            barCount: bars.length,
            lvlCount: lvls.length,
            allBarsInside: bars.every(insideCard),
            allLvlsInside: lvls.every(insideCard),
          };
        });
        expect(desktopAudit).toEqual({
          noOverflowX: true,
          barCount: 2,
          lvlCount: 2,
          allBarsInside: true,
          allLvlsInside: true,
        });

        await captureReview(page, testInfo, "m388-bookmarks-mastery-1280.jpg");

        // 3. Phone touch 874x402: keycaps hidden, Lv & Mastery unclipped, buttons >= 44 px.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await settleAnimations(page, ".save-bookmarks-overlay");
        await waitForBookmarkPortraits(page);

        await expect(card1.locator(".save-bookmark-key")).toBeHidden();
        await expect(card2.locator(".save-bookmark-key")).toBeHidden();
        await expect(card3.locator(".save-bookmark-key")).toBeHidden();
        await expect(card1.locator(".save-bookmark-level")).toBeVisible();
        await expect(card2.locator(".save-bookmark-level")).toBeVisible();
        await expect(card2.locator(".save-bookmark-mastery")).toBeVisible();
        await expect(card3.locator(".save-bookmark-level")).toBeHidden();
        await expect(card3.locator(".save-bookmark-mastery")).toBeHidden();

        const phoneAudit = await page.evaluate(() => {
          const modal = document.querySelector<HTMLElement>(".save-bookmarks-card");
          if (modal === null) return null;
          const mRect = modal.getBoundingClientRect();
          const btns = [
            ...modal.querySelectorAll<HTMLButtonElement>(
              ".save-bookmarks-close, .save-bookmark-btn",
            ),
          ].filter((b) => !b.hidden && b.offsetParent !== null);
          const bars = [
            ...modal.querySelectorAll<HTMLElement>(".save-bookmark-mastery:not([hidden])"),
          ];
          return {
            modalFitsViewport:
              mRect.top >= 0 &&
              mRect.left >= 0 &&
              mRect.right <= window.innerWidth + 1 &&
              mRect.bottom <= window.innerHeight + 1,
            noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
            noOverflowY: modal.scrollHeight <= modal.clientHeight + 1,
            minBtnW: Math.min(...btns.map((b) => b.getBoundingClientRect().width)),
            minBtnH: Math.min(...btns.map((b) => b.getBoundingClientRect().height)),
            allBtnsInViewport: btns.every((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.left >= 0 &&
                r.top >= 0 &&
                r.right <= window.innerWidth + 1 &&
                r.bottom <= window.innerHeight + 1
              );
            }),
            allBarsUnclipped: bars.every((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 40 && r.height > 10 && r.bottom <= mRect.bottom + 1;
            }),
          };
        });
        expect(phoneAudit).not.toBeNull();
        expect(phoneAudit?.modalFitsViewport).toBe(true);
        expect(phoneAudit?.noOverflowX).toBe(true);
        expect(phoneAudit?.noOverflowY).toBe(true);
        expect(phoneAudit?.minBtnW ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneAudit?.minBtnH ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneAudit?.allBtnsInViewport).toBe(true);
        expect(phoneAudit?.allBarsUnclipped).toBe(true);

        await captureReview(page, testInfo, "m388-bookmarks-mastery-874.jpg");
      } finally {
        await page.evaluate(async (keys) => {
          await window.__cloverhollow?.save.clear();
          for (const key of keys) localStorage.removeItem(key);
        }, ALL_CLEANUP_KEYS);
      }

      expect(errors).toEqual([]);
    },
  );
});
