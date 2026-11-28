import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { STINGER_IDS } from "../../src/platform/stingers";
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

test.describe("Milestone 295: Soundtrack Album Dramatic Cutscene Stingers Audition Deck", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "auditions all 5 spoiler-free cutscene stingers live via Web Audio and fits desktop & phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await tapKey(page, "ArrowRight");
        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const card = page.locator(".journal-jukebox-card");
        const grid = card.locator(".journal-album-grid");
        const stingerFilter = card.locator('.journal-album-filter[data-album-category="stingers"]');
        await expect(stingerFilter).toHaveText("✦ Stingers · 5");

        // Unlock Web Audio cleanly inside the modal header before auditioning.
        await card.locator(".journal-jukebox-title").click();
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state() ?? ""))
          .toBe("running");

        // 1. Switch to ✦ Stingers · 5 -> 5 spoiler-free die-cut cards render, zero extra SVGs.
        await stingerFilter.click();
        await expect(stingerFilter).toHaveAttribute("aria-pressed", "true");
        await expect(grid).toHaveAttribute("data-view", "stingers");
        await expect(card.locator(".journal-album-track:visible")).toHaveCount(0);

        const stingerCards = card.locator(".journal-stinger-card:visible");
        await expect(stingerCards).toHaveCount(5);

        const renderedIds = await stingerCards.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-stinger")),
        );
        expect(renderedIds).toEqual([...STINGER_IDS]);

        const stingerCopy = await stingerCards.evaluateAll((nodes) =>
          nodes.map((node) => `${node.textContent ?? ""} ${node.getAttribute("aria-label") ?? ""}`),
        );
        for (const text of stingerCopy) {
          expect(text).not.toMatch(/milo/i);
        }

        const svgCount = await page.locator(".journal-jukebox-overlay svg").count();
        expect(svgCount).toBe(1);

        // 2. Click "Morning Bell Chime" -> live Web Audio audition + pulsing ring + live status!
        const dawnCard = card.locator('.journal-stinger-card[data-stinger="stinger-dawn"]');
        const logBefore = await page.evaluate(
          () => (window.__cloverhollow?.sound.log() ?? []).length,
        );
        await dawnCard.click();

        await expect(dawnCard).toHaveClass(/is-auditioning/);
        await expect(dawnCard).toHaveAttribute("aria-pressed", "true");
        await expect(dawnCard.locator(".journal-stinger-playing")).toBeVisible();
        await expect(card.locator(".journal-stinger-live")).toContainText("Morning Bell Chime");

        const recentEntries = await page.evaluate(
          (from) => (window.__cloverhollow?.sound.log() ?? []).slice(from),
          logBefore,
        );
        expect(recentEntries).toContainEqual({ tick: 0, cue: "stinger-dawn", played: true });

        // Capture desktop 1280x720 review shot while Morning Bell Chime is actively pulsing!
        await captureReview(page, testInfo, "m295-jukebox-stingers-1280");

        // Verify Reduced Motion flattens the audition pulse animation cleanly.
        const ringAnim = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>(
            '.journal-stinger-card[data-stinger="stinger-dawn"]',
          );
          const normal = el ? getComputedStyle(el).animationName : "";
          const prev = document.documentElement.dataset.reducedMotion;
          document.documentElement.dataset.reducedMotion = "on";
          const reduced = el ? getComputedStyle(el).animationName : "";
          if (prev === undefined) delete document.documentElement.dataset.reducedMotion;
          else document.documentElement.dataset.reducedMotion = prev;
          return { normal, reduced };
        });
        expect(ringAnim.normal).toBe("stinger-audition-ring");
        expect(ringAnim.reduced).toBe("none");

        // 3. Keyboard navigation & Enter audition on card 2 (stinger-hood).
        const hoodCard = card.locator('.journal-stinger-card[data-stinger="stinger-hood"]');
        await dawnCard.focus();
        await page.keyboard.press("ArrowRight");
        await expect(hoodCard).toBeFocused();
        const logBeforeHood = await page.evaluate(
          () => (window.__cloverhollow?.sound.log() ?? []).length,
        );
        await page.keyboard.press("Enter");
        await expect(hoodCard).toHaveClass(/is-auditioning/);
        await expect(dawnCard).not.toHaveClass(/is-auditioning/);
        await expect(card.locator(".journal-stinger-live")).toContainText("Purple Shadow Sting");
        const hoodEntries = await page.evaluate(
          (from) => (window.__cloverhollow?.sound.log() ?? []).slice(from),
          logBeforeHood,
        );
        expect(hoodEntries).toContainEqual({ tick: 0, cue: "stinger-hood", played: true });

        // 4. Shuffle still controls the background OST seamlessly while viewing Stingers.
        const trackBeforeShuffle = (await readMusic(page)).track;
        await card.locator(".journal-album-shuffle").click();
        await expect.poll(async () => (await readMusic(page)).track).not.toBe(trackBeforeShuffle);

        // 5. Phone landscape touch parity (874x402, ?touch=1): >= 44 px & zero overflow!
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?qa=clubhouse&touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const phoneCard = page.locator(".journal-jukebox-card");
        await phoneCard.locator('.journal-album-filter[data-album-category="stingers"]').click();
        await expect(phoneCard.locator(".journal-stinger-card:visible")).toHaveCount(5);

        await phoneCard.locator('.journal-stinger-card[data-stinger="stinger-dawn"]').click();
        await expect(
          phoneCard.locator('.journal-stinger-card[data-stinger="stinger-dawn"]'),
        ).toHaveClass(/is-auditioning/);

        const phoneMetrics = await page.evaluate(() => {
          const c = document.querySelector<HTMLElement>(".journal-jukebox-card");
          const g = document.querySelector<HTMLElement>(".journal-album-grid");
          if (c === null || g === null) return null;
          const cardRect = c.getBoundingClientRect();
          const gridRect = g.getBoundingClientRect();
          const selectors = [
            ".journal-album-filter",
            ".journal-jukebox-fav-btn",
            ".journal-album-shuffle",
            ".journal-album-home-btn",
            ".journal-stinger-card",
          ];
          const controls = selectors.flatMap((sel) =>
            [...c.querySelectorAll<HTMLElement>(sel)]
              .filter((el) => !el.hidden)
              .map((el) => {
                const rect = el.getBoundingClientRect();
                const bounds = sel === ".journal-stinger-card" ? gridRect : cardRect;
                return {
                  sel,
                  label: (el.textContent ?? "").trim().slice(0, 32),
                  height: rect.height,
                  horizontallyInside:
                    rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1,
                };
              }),
          );
          return {
            noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
            gridNoHorizontalOverflow: g.scrollWidth <= g.clientWidth + 1,
            controls,
          };
        });

        expect(phoneMetrics).not.toBeNull();
        expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
        expect(phoneMetrics?.gridNoHorizontalOverflow).toBe(true);
        // 8 filter pills + Favorite + Shuffle + Home Record + 5 stinger cards = 16 controls.
        expect(phoneMetrics?.controls.length).toBeGreaterThanOrEqual(16);
        for (const control of phoneMetrics?.controls ?? []) {
          expect(control.height, `${control.sel} (${control.label}) height`).toBeGreaterThanOrEqual(
            44,
          );
          expect(
            control.horizontallyInside,
            `${control.sel} (${control.label}) horizontally inside`,
          ).toBe(true);
        }

        await captureReview(page, testInfo, "m295-jukebox-stingers-874");

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );
});
