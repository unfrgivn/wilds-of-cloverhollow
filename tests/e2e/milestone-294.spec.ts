import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { longFlowTimeout, step } from "./helpers";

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

async function readMusic(page: Page): Promise<MusicDebugInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.sound.music());
  if (info === undefined) throw new Error("sound.music hook unavailable");
  return info;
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

async function openAlbumFromJournal(page: Page): Promise<void> {
  await tapKey(page, "j");
  const book = page.locator(".journal-book");
  await expect(book).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(book).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-album-btn").click();
  await expect(page.locator(".journal-jukebox-card")).toBeVisible();
  await settleAnimations(page, ".journal-jukebox-overlay");
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 293: Soundtrack Album Favorite Playlist & Live Equalizer Bars", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "favorites tracks with F & button, shuffles within Favorites, animates equalizer, fits phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          window.__cloverhollow?.pause();
        });
        await step(page, 1);

        await tapKey(page, "ArrowRight");
        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const card = page.locator(".journal-jukebox-card");
        const favFilter = card.locator('.journal-album-filter[data-album-category="favorites"]');
        const allFilter = card.locator('.journal-album-filter[data-album-category="all"]');
        const favBtn = card.locator(".journal-jukebox-fav-btn");
        const emptyCard = card.locator(".journal-jukebox-empty");

        // 1. Empty Favorites filter renders cozy empty-state card.
        await expect(favFilter).toHaveText("♥ Favorites");
        await favFilter.click();
        await expect(emptyCard).toBeVisible();
        await expect(emptyCard).toContainText("No favorite tracks yet!");
        await allFilter.click();
        await expect(emptyCard).toBeHidden();

        // 2. Select "Our Secret Treehouse" (clubhouse) -> live equalizer in Now-Playing & card.
        const clubhouseCard = card.locator('.journal-album-track[data-track="clubhouse"]');
        await clubhouseCard.scrollIntoViewIfNeeded();
        await clubhouseCard.click();
        await expect.poll(async () => await readMusic(page)).toMatchObject({
          track: "clubhouse",
          title: "Our Secret Treehouse",
          duck: false,
        });

        const nowEq = card.locator(".journal-jukebox-now .journal-jukebox-eq");
        const cardEq = clubhouseCard.locator(".journal-jukebox-eq");
        await expect(nowEq).toBeVisible();
        await expect(cardEq).toBeVisible();

        // Equalizer bars animate normally and flatten cleanly under data-reduced-motion="on".
        const eqAnimNames = await page.evaluate(() => {
          const bar = document.querySelector(".journal-jukebox-now .journal-jukebox-eq > span");
          const normal = bar ? getComputedStyle(bar).animationName : "";
          const prev = document.documentElement.dataset.reducedMotion;
          document.documentElement.dataset.reducedMotion = "on";
          const reduced = bar ? getComputedStyle(bar).animationName : "";
          if (prev === undefined) delete document.documentElement.dataset.reducedMotion;
          else document.documentElement.dataset.reducedMotion = prev;
          return { normal, reduced };
        });
        expect(eqAnimNames.normal).toBe("jukebox-eq-bar");
        expect(eqAnimNames.reduced).toBe("none");

        // 3. Press F -> favorites "clubhouse", updates toolbar button, filter pill & card badge.
        await page.keyboard.press("f");
        await expect(favBtn).toHaveAttribute("aria-pressed", "true");
        await expect(favBtn).toHaveText("♥ Favorited");
        await expect(favFilter).toHaveText("♥ Favorites · 1");
        await expect(clubhouseCard.locator(".journal-jukebox-fav-tag")).toBeVisible();
        await expect(card.locator(".journal-jukebox-fav-tag:visible")).toHaveCount(1);

        // 4. Select "Footprints in Purple" (mystery) & click ♡ Favorite -> ♥ Favorites · 2.
        const mysteryCard = card.locator('.journal-album-track[data-track="mystery"]');
        await mysteryCard.scrollIntoViewIfNeeded();
        await mysteryCard.click();
        await expect.poll(async () => await readMusic(page)).toMatchObject({
          track: "mystery",
          title: "Footprints in Purple",
          duck: false,
        });
        await expect(favBtn).toHaveAttribute("aria-pressed", "false");
        await expect(favBtn).toHaveText("♡ Favorite");

        await favBtn.click();
        await expect(favBtn).toHaveAttribute("aria-pressed", "true");
        await expect(favBtn).toHaveText("♥ Favorited");
        await expect(favFilter).toHaveText("♥ Favorites · 2");
        await expect(mysteryCard.locator(".journal-jukebox-fav-tag")).toBeVisible();
        await expect(card.locator(".journal-jukebox-fav-tag:visible")).toHaveCount(2);

        // 5. Switch to ♥ Favorites · 2 -> ONLY those 2 tracks render; S shuffles between them!
        await favFilter.click();
        await expect(emptyCard).toBeHidden();
        const visibleFavoriteTracks = await card
          .locator(".journal-album-track:visible")
          .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-track")));
        expect(visibleFavoriteTracks).toEqual(["clubhouse", "mystery"]);

        // Currently playing "mystery" -> S shuffles to "clubhouse", then back to "mystery".
        await page.keyboard.press("s");
        await step(page, 2);
        await expect.poll(async () => await readMusic(page)).toMatchObject({
          track: "clubhouse",
          title: "Our Secret Treehouse",
        });

        await page.keyboard.press("s");
        await step(page, 2);
        await expect.poll(async () => await readMusic(page)).toMatchObject({
          track: "mystery",
          title: "Footprints in Purple",
        });

        await captureReview(page, testInfo, "m293-jukebox-favorites-1280");

        // 6. Phone landscape touch parity (874x402, ?touch=1): >= 44 px & zero overflow!
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?qa=clubhouse&touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const phoneCard = page.locator(".journal-jukebox-card");
        await expect(
          phoneCard.locator('.journal-album-filter[data-album-category="favorites"]'),
        ).toHaveText("♥ Favorites · 2");

        // Switch to Favorites and play "mystery" so equalizer + Area Theme + ♥ badges all show!
        await phoneCard.locator('.journal-album-filter[data-album-category="favorites"]').click();
        await phoneCard.locator('.journal-album-track[data-track="mystery"]').click();
        await expect(phoneCard.locator(".journal-album-reset")).toBeVisible();
        await expect(phoneCard.locator(".journal-jukebox-now .journal-jukebox-eq")).toBeVisible();

        const phoneMetrics = await page.evaluate(() => {
          const c = document.querySelector<HTMLElement>(".journal-jukebox-card");
          if (c === null) return null;
          const cardRect = c.getBoundingClientRect();
          const selectors = [
            ".journal-album-filter",
            ".journal-jukebox-fav-btn",
            ".journal-album-shuffle",
            ".journal-album-home-btn",
            ".journal-album-reset",
          ];
          const controls = selectors.flatMap((sel) =>
            [...c.querySelectorAll<HTMLElement>(sel)]
              .filter((el) => !el.hidden)
              .map((el) => {
                const rect = el.getBoundingClientRect();
                return {
                  sel,
                  label: (el.textContent ?? "").trim(),
                  height: rect.height,
                  horizontallyInside:
                    rect.left >= cardRect.left - 1 && rect.right <= cardRect.right + 1,
                };
              }),
          );
          return {
            noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
            controls,
          };
        });

        expect(phoneMetrics).not.toBeNull();
        expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
        // 7 filter pills + Favorite + Shuffle + Home Record + Area Theme = 11 controls.
        expect(phoneMetrics?.controls.length).toBeGreaterThanOrEqual(11);
        for (const control of phoneMetrics?.controls ?? []) {
          expect(control.height, `${control.sel} (${control.label}) height`).toBeGreaterThanOrEqual(
            44,
          );
          expect(
            control.horizontallyInside,
            `${control.sel} (${control.label}) horizontally inside`,
          ).toBe(true);
        }

        await captureReview(page, testInfo, "m293-jukebox-favorites-874");

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          return window.__cloverhollow?.save.clear();
        });
      }
    },
  );
});
