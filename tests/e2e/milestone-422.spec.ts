import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { scoreLinerNote } from "../../src/platform/score-liner-notes";
import { longFlowTimeout, step } from "./helpers";

const expectedBeatMs = (bpm: number): string =>
  `${Math.round(60_000 / Math.min(220, Math.max(48, bpm)))}ms`;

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

test.describe(
  "Milestone 421: Soundtrack BPM-Synced 9-Bar Visualizer & Quick Room Record Jump (R)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "renders 9-bar BPM-synced waveform, live tempo readout, KeyR Room Record jump & phone touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          await page.setViewportSize({ width: 1280, height: 720 });
          await page.goto("./?qa=clubhouse");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await page.evaluate(() => {
            localStorage.removeItem("cloverhollow-home-record");
            localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
            localStorage.removeItem("cloverhollow-favorite-tracks");
            window.__cloverhollow?.pause();
          });
          await step(page, 1);

          await tapKey(page, "ArrowRight");
          await runQaCommands(page, ["keepsakes on"]);
          await openAlbumFromJournal(page);

          const card = page.locator(".journal-jukebox-card");
          const viz = card.locator(".journal-jukebox-viz");
          const bars = viz.locator(".journal-jukebox-viz-bar");
          const bpmBadge = card.locator(".journal-jukebox-bpm");
          const jumpBtn = card.locator(".journal-jukebox-room-jump");

          // 1. 9-bar visualizer syncs immediately to Clubhouse's exact BPM & beat duration!
          const clubNote = scoreLinerNote("clubhouse");
          const clubBeatMs = expectedBeatMs(clubNote.bpm);
          await expect(viz).toBeVisible();
          await expect(viz).toHaveAttribute("aria-hidden", "true");
          await expect(viz).toHaveAttribute("data-active", "true");
          await expect(viz).toHaveAttribute("data-bpm", String(clubNote.bpm));
          await expect(bars).toHaveCount(9);
          await expect(bpmBadge).toHaveText(`${clubNote.bpm} BPM`);
          const initialBeatVar = await viz.evaluate((el) =>
            el.style.getPropertyValue("--jukebox-beat-ms").trim(),
          );
          expect(initialBeatVar).toBe(clubBeatMs);

          // Waveform animates normally and settles to static sculpted bars under Reduced Motion.
          const vizAnim = await page.evaluate(() => {
            const bar = document.querySelector(".journal-jukebox-viz-bar");
            const normal = bar ? getComputedStyle(bar).animationName : "";
            const prev = document.documentElement.dataset.reducedMotion;
            document.documentElement.dataset.reducedMotion = "on";
            const reduced = bar ? getComputedStyle(bar).animationName : "";
            if (prev === undefined) delete document.documentElement.dataset.reducedMotion;
            else document.documentElement.dataset.reducedMotion = prev;
            return { normal, reduced };
          });
          expect(vizAnim.normal).toBe("jukebox-viz-pulse");
          expect(vizAnim.reduced).toBe("none");

          // Room Record jump chip starts hidden when nothing is pinned.
          await expect(jumpBtn).toBeHidden();

          // 2. Play "Cloverhollow Jubilee" (festival) & press P to pin it as Room Record.
          const festivalCard = card.locator('.journal-album-track[data-track="festival"]');
          await festivalCard.scrollIntoViewIfNeeded();
          await festivalCard.click();
          await expect.poll(async () => (await readMusic(page)).track).toBe("festival");

          const festNote = scoreLinerNote("festival");
          const festBeatMs = expectedBeatMs(festNote.bpm);
          await expect(viz).toHaveAttribute("data-bpm", String(festNote.bpm));
          await expect(bpmBadge).toHaveText(`${festNote.bpm} BPM`);
          expect(
            await viz.evaluate((el) => el.style.getPropertyValue("--jukebox-beat-ms").trim()),
          ).toBe(festBeatMs);

          await page.keyboard.press("p");
          await step(page, 2);
          await expect(jumpBtn).toBeVisible();
          await expect(jumpBtn).toHaveText("♪ Room: Cloverhollow Jubilee");
          await expect(jumpBtn).toHaveAttribute(
            "aria-label",
            "Play pinned room record: Cloverhollow Jubilee (R)",
          );
          await expect(jumpBtn).toHaveClass(/is-current/);

          // 3. Switch to "Town Plaza" (home) -> jump chip stays visible without .is-current.
          const homeCard = card.locator('.journal-album-track[data-track="home"]');
          await homeCard.scrollIntoViewIfNeeded();
          await homeCard.click();
          await expect.poll(async () => (await readMusic(page)).track).toBe("home");

          const homeNote = scoreLinerNote("home");
          await expect(viz).toHaveAttribute("data-bpm", String(homeNote.bpm));
          await expect(bpmBadge).toHaveText(`${homeNote.bpm} BPM`);
          await expect(jumpBtn).toBeVisible();
          await expect(jumpBtn).toHaveText("♪ Room: Cloverhollow Jubilee");
          await expect(jumpBtn).not.toHaveClass(/is-current/);

          // 4. Modified Control+KeyR must NOT hijack or jump tracks!
          await page.keyboard.press("Control+KeyR");
          await step(page, 2);
          expect((await readMusic(page)).track).toBe("home");
          await expect(jumpBtn).not.toHaveClass(/is-current/);

          // 5. Unmodified R (KeyR) immediately plays & jumps back to Cloverhollow Jubilee!
          await page.keyboard.press("r");
          await step(page, 2);
          await expect.poll(async () => (await readMusic(page)).track).toBe("festival");
          await expect(viz).toHaveAttribute("data-bpm", String(festNote.bpm));
          await expect(jumpBtn).toHaveClass(/is-current/);
          expect(await page.locator(".journal-jukebox-overlay svg").count()).toBe(1);

          await captureReview(page, testInfo, "m421-jukebox-visualizer-1280");

          // 6. Phone touch parity (874x402, ?touch=1): >= 44 px jump chip & zero overflow!
          await page.setViewportSize({ width: 874, height: 402 });
          await page.goto("./?qa=clubhouse&touch=1");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
          await page.evaluate(() => window.__cloverhollow?.pause());
          await step(page, 1);

          await runQaCommands(page, ["keepsakes on"]);
          await openAlbumFromJournal(page);

          const phoneCard = page.locator(".journal-jukebox-card");
          const phoneJump = phoneCard.locator(".journal-jukebox-room-jump");
          await expect(phoneCard.locator(".journal-jukebox-viz-bar")).toHaveCount(9);
          await expect(phoneJump).toBeVisible();
          await expect(phoneJump).toHaveText("♪ Room: Cloverhollow Jubilee");

          const phoneMetrics = await page.evaluate(() => {
            const c = document.querySelector<HTMLElement>(".journal-jukebox-card");
            const g = document.querySelector<HTMLElement>(".journal-album-grid");
            const j = document.querySelector<HTMLElement>(".journal-jukebox-room-jump");
            if (c === null || g === null || j === null) return null;
            const cRect = c.getBoundingClientRect();
            const jRect = j.getBoundingClientRect();
            return {
              noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
              gridNoHorizontalOverflow: g.scrollWidth <= g.clientWidth + 1,
              jumpHeight: jRect.height,
              jumpInside: jRect.left >= cRect.left - 1 && jRect.right <= cRect.right + 1,
              svgCount: document.querySelectorAll(".journal-jukebox-overlay svg").length,
            };
          });
          expect(phoneMetrics).not.toBeNull();
          expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
          expect(phoneMetrics?.gridNoHorizontalOverflow).toBe(true);
          expect(phoneMetrics?.jumpHeight).toBeGreaterThanOrEqual(44);
          expect(phoneMetrics?.jumpInside).toBe(true);
          expect(phoneMetrics?.svgCount).toBe(1);

          await captureReview(page, testInfo, "m421-jukebox-visualizer-874");

          expect(errors).toEqual([]);
        } finally {
          await page.evaluate(() => {
            localStorage.removeItem("cloverhollow-home-record");
            localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
            localStorage.removeItem("cloverhollow-favorite-tracks");
            return window.__cloverhollow?.save.clear();
          });
        }
      },
    );
  },
);
