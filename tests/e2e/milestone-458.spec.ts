import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playWithKeys,
  recording,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

type Rect = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function boxIfVisible(locator: Locator): Promise<Rect | null> {
  if (!(await locator.isVisible())) return null;
  return await locator.boundingBox();
}

async function clearRecordStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("CapacitorStorage.cloverhollow-records");
    localStorage.removeItem("cloverhollow-records");
  });
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test.describe(
  "Milestone 456: Valley Games Live Star-Trophy Result Ribbon & Overworld New-Best Burst VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Skee-Ball hides trophy ribbon during play, shows Mr. Pip medallion + ★★☆ on result, " +
        "and blooms arcade-best burst on overworld return",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await clearRecordStorage(page);
        await page.reload();
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "arcade");

        try {
          const pill = page.locator(".arcade-trophy-pill");
          await expect(pill).toBeHidden();

          let checkedHiddenDuringPlay = false;
          let sawTrophyResult = false;
          let sawOverworldBurst = false;

          await playWithKeys(
            page,
            recording("tests/sim/scripts/arcade/skee.json"),
            10,
            async () => {
              const snap = await page.evaluate(() => {
                const game = window.__cloverhollow?.getState().arcade;
                if (game?.game !== "skee") return null;
                return {
                  phase: game.phase,
                  typed: game.phase === "result" && game.revealed >= game.message.length,
                };
              });
              if (snap === null) {
                if (sawTrophyResult && !sawOverworldBurst) {
                  const burst = (await renderInfo(page)).healBurst;
                  if (burst.active && burst.kind === "arcade-best") {
                    sawOverworldBurst = true;
                    await expect(pill).toBeHidden();
                    expect(burst.particles).toBe(8);
                  }
                }
                return;
              }

              if (!checkedHiddenDuringPlay && snap.phase !== "result") {
                checkedHiddenDuringPlay = true;
                await expect(pill).toBeHidden();
              }

              if (!sawTrophyResult && snap.typed) {
                sawTrophyResult = true;
                await expect(pill).toBeVisible();
                await expect(pill).toHaveAttribute("role", "status");
                await expect(pill).toHaveAttribute("aria-live", "polite");
                await expect(pill).toHaveAttribute("aria-atomic", "true");
                await expect(pill).toHaveAttribute("data-game", "skee");
                await expect(pill).toHaveAttribute("data-stars", "2");
                await expect(pill).not.toHaveClass(/is-champion/);

                const host = pill.locator(".arcade-trophy-host");
                await expect(host).toHaveAttribute("data-cast", "arcade-keeper");
                await expect(host).toHaveAttribute("data-expression", "happy");
                await expect(host).toHaveAttribute("data-portrait-loaded", "true");

                const stars = pill.locator(".arcade-trophy-stars");
                await expect(stars).toHaveAttribute("role", "img");
                await expect(stars).toHaveAttribute("aria-label", "2 of 3 stars");
                await expect(stars).toHaveText("★★☆");
                await expect(pill.locator(".arcade-trophy-title")).toHaveText("Skee-Ball");
                await expect(pill.locator(".arcade-trophy-goal")).toHaveText("Next ★: 250 pts");

                // Verify zero overlap with badge, plate, frame, and dialogue on 1280x720.
                const pillBox = await boxIfVisible(pill);
                expect(pillBox).not.toBeNull();
                if (pillBox !== null) {
                  expect(pillBox.x).toBeGreaterThanOrEqual(0);
                  expect(pillBox.y).toBeGreaterThanOrEqual(0);
                  expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(1280);
                  for (const [label, loc] of [
                    [".arcade-best-badge", page.locator(".skee-overlay .arcade-best-badge")],
                    [".skee-plate", page.locator(".skee-plate")],
                    [".skee-frame", page.locator(".skee-frame")],
                    [".sticker-dialogue", page.locator(".sticker-dialogue")],
                  ] as const) {
                    const other = await boxIfVisible(loc);
                    if (other === null) continue;
                    expect(
                      rectsOverlap(pillBox, other),
                      `1280x720 trophy pill must not overlap ${label}`,
                    ).toBe(false);
                  }
                }

                await captureReview(page, testInfo, "m456-arcade-trophy-skee-1280.jpg");
              }
            },
          );

          expect({ checkedHiddenDuringPlay, sawTrophyResult, sawOverworldBurst }).toEqual({
            checkedHiddenDuringPlay: true,
            sawTrophyResult: true,
            sawOverworldBurst: true,
          });

          // After the 32-tick window passes, the burst auto-clears cleanly with 0 particles.
          await expect(pill).toBeHidden();
          await step(page, 2);
          expect((await renderInfo(page)).healBurst).toEqual({
            active: false,
            kind: null,
            particles: 0,
          });
          expect(errors).toEqual([]);
        } finally {
          await clearRecordStorage(page);
        }
      },
    );

    test(
      "Skee-Ball Star-Trophy Result Ribbon clears all cabinet & touch controls on 874x402 phone",
      { tag: "@smoke" },
      async ({ browser }, testInfo) => {
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        try {
          await openHarness(page);
          await clearRecordStorage(page);
          await page.reload();
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(page, "arcade");
          await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

          const pill = page.locator(".arcade-trophy-pill");
          let sawPhoneResult = false;

          await playWithKeys(
            page,
            recording("tests/sim/scripts/arcade/skee.json"),
            10,
            async () => {
              if (sawPhoneResult) return;
              const typed = await page.evaluate(() => {
                const game = window.__cloverhollow?.getState().arcade;
                return (
                  game?.game === "skee" &&
                  game.phase === "result" &&
                  game.revealed >= game.message.length
                );
              });
              if (!typed) return;
              sawPhoneResult = true;

              await expect(pill).toBeVisible();
              await expect(pill.locator(".arcade-trophy-host")).toHaveAttribute(
                "data-portrait-loaded",
                "true",
              );

              const pillBox = await boxIfVisible(pill);
              expect(pillBox).not.toBeNull();
              if (pillBox !== null) {
                expect(pillBox.x).toBeGreaterThanOrEqual(0);
                expect(pillBox.y).toBeGreaterThanOrEqual(0);
                expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(874);
                for (const [label, loc] of [
                  [".arcade-best-badge", page.locator(".skee-overlay .arcade-best-badge")],
                  [".skee-plate", page.locator(".skee-plate")],
                  [".skee-frame", page.locator(".skee-frame")],
                  [".sticker-dialogue", page.locator(".sticker-dialogue")],
                  [".touch-menu", page.locator(".touch-menu")],
                ] as const) {
                  const other = await boxIfVisible(loc);
                  if (other === null) continue;
                  expect(
                    rectsOverlap(pillBox, other),
                    `874x402 trophy pill must not overlap ${label}`,
                  ).toBe(false);
                }
              }

              await captureReview(page, testInfo, "m456-arcade-trophy-skee-874.jpg");
            },
          );

          expect(sawPhoneResult).toBe(true);
          expect(errors).toEqual([]);
        } finally {
          await clearRecordStorage(page);
          await context.close();
        }
      },
    );
  },
);
