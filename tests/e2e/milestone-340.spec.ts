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

const ALL_CLEANUP_KEYS: readonly string[] = [
  ...Object.values(BOOKMARK_KEYS),
  "cloverhollow-postcards",
  "cloverhollow-pinned-postcard",
  "cloverhollow-postcard-frame",
];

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

async function buildAct2BaySave(page: Page): Promise<string> {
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
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    if (Array.isArray(st.party)) {
      const hasSue = st.party.some((m) => isObj(m) && m.id === "sue");
      const firstMember = st.party[0];
      if (!hasSue && isObj(firstMember)) {
        st.party.push({ ...firstMember, id: "sue" });
      }
    }
    return JSON.stringify(payload);
  });
  expect(raw).not.toBeNull();
  return raw ?? "";
}

test.describe("Milestone 339: Save Bookmark 4-Act Pills & Postcard Fae Medallion + P/S", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Act 1 & Act 2 pills on Save Bookmarks and Fae curator + P/S shortcuts in Postcards",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      try {
        // 1. Build Slot 1 (Act 1 Kitchen) and Slot 2 (Act 2 Bubblegum Bay with Sue).
        await resetPaused(page, "kitchen");
        await step(page, 1);
        const slot1Raw = serializeSave(await readState(page));
        const slot2Raw = await buildAct2BaySave(page);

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

        // Reload to live Title Screen and open Save Bookmarks.
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await step(page, 1);
        await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
        await page.locator(".title-bookmarks-btn").click();

        const bookmarksOverlay = page.locator(".save-bookmarks-overlay");
        await expect(bookmarksOverlay).toBeVisible();
        await settleAnimations(page, ".save-bookmarks-overlay");
        await waitForBookmarkPortraits(page);

        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');

        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Bubblegum Bay");

        const pill1 = card1.locator('.save-bookmark-act-pill[data-act="1"]');
        const pill2 = card2.locator('.save-bookmark-act-pill[data-act="2"]');
        await expect(pill1).toBeVisible();
        await expect(pill1).toHaveText("Act 1");
        await expect(pill2).toBeVisible();
        await expect(pill2).toHaveText("Act 2");
        await expect(card3.locator(".save-bookmark-act-pill")).toBeHidden();

        await expect(card1).toHaveAttribute("aria-label", /Act 1/);
        await expect(card2).toHaveAttribute("aria-label", /Act 2/);
        const slot2Members = await card2
          .locator(".save-bookmark-portrait:not([hidden])")
          .evaluateAll((nodes) =>
            nodes
              .filter((n): n is HTMLElement => n instanceof HTMLElement)
              .map((n) => n.dataset.member ?? ""),
          );
        expect(slot2Members).toEqual(["fae", "maddie", "sue"]);

        const bookmarksAudit = await page.evaluate(() => {
          const modal = document.querySelector<HTMLElement>(".save-bookmarks-card");
          const pills = [
            ...document.querySelectorAll<HTMLElement>(".save-bookmark-act-pill:not([hidden])"),
          ];
          if (modal === null) return null;
          const mRect = modal.getBoundingClientRect();
          return {
            visiblePillCount: pills.length,
            noOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
            pillsInsideCard: pills.every((pill) => {
              const card = pill.closest<HTMLElement>(".save-bookmark-card");
              if (card === null) return false;
              const pRect = pill.getBoundingClientRect();
              const cRect = card.getBoundingClientRect();
              return (
                pRect.width > 20 &&
                pRect.height > 12 &&
                pRect.left >= cRect.left &&
                pRect.right <= cRect.right + 1 &&
                pRect.bottom <= mRect.bottom + 1
              );
            }),
          };
        });
        expect(bookmarksAudit).toEqual({
          visiblePillCount: 2,
          noOverflowX: true,
          pillsInsideCard: true,
        });

        await captureReview(page, testInfo, "m339-bookmarks-acts-1280.jpg");

        // 2. Snap a Photo Mode postcard in Bubblegum Bay -> inspect Postcard Album Fae Curator
        //    medallion and Lightbox P (Pin) & S (Save PNG) keyboard shortcuts.
        await openHarness(page);
        await resetPaused(page, "bay");
        await step(page, 2);
        await page.keyboard.press("p");
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "on");

        await page.keyboard.press("Space");
        await expect(page.locator(".photo-shutter-flash")).toHaveAttribute(
          "data-shutter-count",
          "1",
        );
        await expect(page.locator(".photo-toast")).toContainText("Postcard saved · Bubblegum Bay");
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-photo", "off");

        await runQaCommands(page, ["keepsakes on"]);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-postcards-btn").click();

        const albumCard = page.locator(".journal-postcards-card");
        await expect(albumCard).toBeVisible();
        await settleAnimations(page, ".journal-postcards-overlay");

        const curator = albumCard.locator(".journal-postcards-curator");
        await expect(curator).toBeVisible();
        await expect(curator).toHaveAttribute("data-cast", "fae");
        await expect(curator).toHaveAttribute("data-expression", "happy");
        await expect(curator).toHaveAttribute("aria-hidden", "true");
        await expect(curator).toHaveAttribute("data-portrait-loaded", "true");

        const headerOrderOk = await page.evaluate(() => {
          const wrap = document.querySelector<HTMLElement>(".journal-postcards-title-wrap");
          const med = wrap?.querySelector<HTMLElement>(".journal-postcards-curator") ?? null;
          const emblem = wrap?.querySelector<SVGElement>(".journal-postcards-emblem") ?? null;
          if (wrap === null || med === null || emblem === null) return false;
          const mRect = med.getBoundingClientRect();
          const eRect = emblem.getBoundingClientRect();
          return mRect.width >= 30 && mRect.right <= eRect.left + 2;
        });
        expect(headerOrderOk).toBe(true);

        // Open Lightbox -> press 'p' to Pin to Room -> verify toggle & capture review image.
        await albumCard.locator(".journal-postcard-tile").first().click();
        await expect(albumCard).toHaveAttribute("data-album-mode", "lightbox");
        await settleAnimations(page, ".journal-postcards-overlay");

        const pinBtn = albumCard.locator(".journal-postcard-pin-btn");
        const statusEl = albumCard.locator(".journal-lightbox-status");
        await expect(pinBtn).toHaveAttribute("aria-pressed", "false");
        await expect(pinBtn).toHaveText("☆ Pin to Room");

        await page.keyboard.press("p");
        await expect(pinBtn).toHaveAttribute("aria-pressed", "true");
        await expect(pinBtn).toHaveText("★ Pinned in Room");
        await expect(statusEl).toBeVisible();
        await expect(statusEl).toHaveText("Pinned in Bedroom & Clubhouse!");

        await captureReview(page, testInfo, "m339-postcards-curator-1280.jpg");

        // Press 's' to Save PNG -> verify download/share feedback triggers cleanly!
        await page.keyboard.press("s");
        await expect(statusEl).toHaveText(/^(PNG saved!|Postcard shared!)$/);

        // Press 'P' (uppercase) to unpin cleanly!
        await page.keyboard.press("P");
        await expect(pinBtn).toHaveAttribute("aria-pressed", "false");
        await expect(pinBtn).toHaveText("☆ Pin to Room");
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
