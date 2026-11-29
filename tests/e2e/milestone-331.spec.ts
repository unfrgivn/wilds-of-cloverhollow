import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { JUKEBOX_ALBUM, jukeboxTracks } from "../../src/core/music";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { scoreLinerNote, stepAlbumPlaylist } from "../../src/platform/score-liner-notes";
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

test.describe("Milestone 330: 40-Track OST Liner Notes, Prev/Next Transport & Curator", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Fae curator medallion, BPM/voice liner notes, steps playlists, and fits phone touch",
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
        const curator = card.locator(".journal-jukebox-curator");
        const prevBtn = card.locator('.journal-jukebox-transport[data-transport="prev"]');
        const nextBtn = card.locator('.journal-jukebox-transport[data-transport="next"]');

        // 1. Fae's happy watercolor curator medallion loads portraits.webp cleanly; SVG count = 1.
        await expect(curator).toBeVisible();
        await expect(curator).toHaveAttribute("data-cast", "fae");
        await expect(curator).toHaveAttribute("data-expression", "happy");
        await expect(curator).toHaveAttribute("data-portrait-loaded", "true");
        const curatorBg = await curator.evaluate((el) => getComputedStyle(el).backgroundImage);
        expect(curatorBg).toContain("portraits.webp");
        expect(await page.locator(".journal-jukebox-overlay svg").count()).toBe(1);

        // 2. All 40 OST track cards render real derived BPM & chamber voice liner notes.
        const liners = await card.locator(".journal-album-track").evaluateAll((nodes) =>
          nodes.map((node) => ({
            track: node.getAttribute("data-track") ?? "",
            liner: (node.querySelector(".journal-album-track-liner")?.textContent ?? "").trim(),
          })),
        );
        expect(liners).toHaveLength(40);
        for (const item of liners) {
          const track = jukeboxTracks.find((t) => t === item.track);
          expect(track, `valid track ${item.track}`).toBeDefined();
          if (track !== undefined) {
            expect(item.liner).toBe(scoreLinerNote(track).summary);
          }
        }

        // 3. Empty Favorites disables Prev/Next transport cleanly.
        const favFilter = card.locator('.journal-album-filter[data-album-category="favorites"]');
        const allFilter = card.locator('.journal-album-filter[data-album-category="all"]');
        await favFilter.click();
        await expect(prevBtn).toBeDisabled();
        await expect(nextBtn).toBeDisabled();
        await allFilter.click();
        await expect(prevBtn).toBeEnabled();
        await expect(nextBtn).toBeEnabled();

        // 4. Click › (Next) & ‹ (Prev) in All · 40 -> advances live Web Audio cleanly!
        const nextAfterClubhouse = stepAlbumPlaylist(jukeboxTracks, "clubhouse", 1);
        if (nextAfterClubhouse === null) throw new Error("Expected next track after clubhouse");
        await nextBtn.click();
        await expect.poll(async () => (await readMusic(page)).track).toBe(nextAfterClubhouse);
        await expect(card).toHaveAttribute("data-jukebox-active", "true");

        await prevBtn.click();
        await expect.poll(async () => (await readMusic(page)).track).toBe("clubhouse");

        // Capture desktop 1280x720 review shot showing Fae medallion, ‹/› transport, & liner notes.
        const clubhouseCard = card.locator('.journal-album-track[data-track="clubhouse"]');
        await clubhouseCard.scrollIntoViewIfNeeded();
        await step(page, 1);
        await captureReview(page, testInfo, "m330-jukebox-liner-notes-1280");

        // 5. Filter to Festive -> press . (next) & , (prev) -> steps cleanly within Festive pool!
        const festivePool = JUKEBOX_ALBUM.filter((m) => m.category === "festive").map(
          (m) => m.track,
        );
        const festiveFilter = card.locator('.journal-album-filter[data-album-category="festive"]');
        await festiveFilter.click();
        await page.keyboard.press(".");
        await step(page, 2);
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[0]);

        await page.keyboard.press(".");
        await step(page, 2);
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[1]);

        await page.keyboard.press(",");
        await step(page, 2);
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[0]);

        // 6. Favorite 2 tracks -> switch to ♥ Favorites -> , / . steps ONLY through Favorites!
        await allFilter.click();
        await clubhouseCard.scrollIntoViewIfNeeded();
        await clubhouseCard.click();
        await expect.poll(async () => (await readMusic(page)).track).toBe("clubhouse");
        await page.keyboard.press("f");

        const festivalCard = card.locator('.journal-album-track[data-track="festival"]');
        await festivalCard.scrollIntoViewIfNeeded();
        await festivalCard.click();
        await expect.poll(async () => (await readMusic(page)).track).toBe("festival");
        await page.keyboard.press("f");

        await favFilter.click();
        await expect(prevBtn).toBeEnabled();
        await expect(nextBtn).toBeEnabled();
        // Currently playing "festival" -> . wraps to "clubhouse", , wraps back to "festival".
        await page.keyboard.press(".");
        await step(page, 2);
        await expect.poll(async () => (await readMusic(page)).track).toBe("clubhouse");

        await page.keyboard.press(",");
        await step(page, 2);
        await expect.poll(async () => (await readMusic(page)).track).toBe("festival");

        // 7. Phone landscape touch parity (874x402, ?touch=1): >= 44 px & zero overflow!
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?qa=clubhouse&touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const phoneCard = page.locator(".journal-jukebox-card");
        const phoneCurator = phoneCard.locator(".journal-jukebox-curator");
        await expect(phoneCurator).toHaveAttribute("data-portrait-loaded", "true");
        const phoneNext = phoneCard.locator('.journal-jukebox-transport[data-transport="next"]');
        await phoneNext.click();
        await expect(phoneCard.locator(".journal-album-reset")).toBeVisible();

        const phoneMetrics = await page.evaluate(() => {
          const c = document.querySelector<HTMLElement>(".journal-jukebox-card");
          const g = document.querySelector<HTMLElement>(".journal-album-grid");
          const med = document.querySelector<HTMLElement>(".journal-jukebox-curator");
          if (c === null || g === null || med === null) return null;
          const cardRect = c.getBoundingClientRect();
          const selectors = [
            ".journal-album-filter",
            ".journal-jukebox-transport",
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
                  label: (el.textContent ?? "").trim().slice(0, 24),
                  width: rect.width,
                  height: rect.height,
                  horizontallyInside:
                    rect.left >= cardRect.left - 1 && rect.right <= cardRect.right + 1,
                };
              }),
          );
          return {
            noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
            gridNoHorizontalOverflow: g.scrollWidth <= g.clientWidth + 1,
            curatorSize: Math.round(med.getBoundingClientRect().width),
            controls,
          };
        });

        expect(phoneMetrics).not.toBeNull();
        expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
        expect(phoneMetrics?.gridNoHorizontalOverflow).toBe(true);
        expect(phoneMetrics?.curatorSize).toBe(24);
        // 8 filters + 2 transport + Fav + Shuffle + Home Record + Area Theme = 14 controls.
        expect(phoneMetrics?.controls.length).toBeGreaterThanOrEqual(14);
        for (const ctrl of phoneMetrics?.controls ?? []) {
          expect(ctrl.height, `${ctrl.sel} (${ctrl.label}) height`).toBeGreaterThanOrEqual(44);
          if (ctrl.sel === ".journal-jukebox-transport") {
            expect(ctrl.width, `${ctrl.sel} (${ctrl.label}) width`).toBeGreaterThanOrEqual(44);
          }
          expect(
            ctrl.horizontallyInside,
            `${ctrl.sel} (${ctrl.label}) horizontally inside`,
          ).toBe(true);
        }

        await captureReview(page, testInfo, "m330-jukebox-liner-notes-874");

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
