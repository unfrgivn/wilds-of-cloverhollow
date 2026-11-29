import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

const RECORDS_STORAGE_KEY = "CapacitorStorage.cloverhollow-records";
const EIGHT_PRIZES = [
  "frog-plush", "pup-plush", "raccoon-plush", "cat-plush",
  "bunny-plush", "bluebird-plush", "hamster-plush", "squirrel-plush",
] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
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

async function seedSave(
  page: Page,
  options: { gems?: Record<string, boolean>; prizes?: readonly string[] },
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
    if (opts.prizes !== undefined) st.prizes = [...opts.prizes];
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    if (opts.gems !== undefined) {
      for (const [key, value] of Object.entries(opts.gems)) {
        inkObj.variablesState[key] = value;
      }
    }
    inkObj.variablesState.spice_returned = true;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, options);
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 382: Star Gem Geode Strip & Filter Pills + Valley Games 21-Star Bar & Filter Pills",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "filters Star Gem Ledger with geode charge strip, Digit1-3, [/], Ctrl+2 guard & phone touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await seedSave(page, {
          gems: {
            gem_park: true,
            gem_bay: true,
            gem_trail: false,
            gem_pass: true,
            gem_cavern: false,
            gem_woods: false,
            gem_hills: false,
          },
        });

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator("button.journal-supply.journal-gems").click();

        const card = page.locator(".journal-gems-card");
        await expect(card).toBeVisible();
        await settleAnimations(page, ".journal-gems-overlay");

        // Rainbow Geode progress strip: 3 lit colored pips + 4 muted pips.
        const geode = card.locator(".journal-gems-geode");
        await expect(geode).toHaveAttribute("role", "progressbar");
        await expect(geode).toHaveAttribute("aria-valuemin", "0");
        await expect(geode).toHaveAttribute("aria-valuemax", "7");
        await expect(geode).toHaveAttribute("aria-valuenow", "3");
        await expect(geode).toHaveAttribute(
          "aria-label",
          "Rainbow Geode charge: 3 of 7 Star Gems found",
        );
        await expect(geode.locator(".journal-gems-geode-pip.is-found")).toHaveCount(3);
        await expect(geode.locator(".journal-gems-geode-pip.is-missing")).toHaveCount(4);

        // Filter pills default to All · 7 with no vertical overflow on desktop.
        await expect(card.locator('.journal-gems-filter[data-gem-filter="all"]')).toHaveText(
          "All · 7",
        );
        await expect(card.locator('.journal-gems-filter[data-gem-filter="found"]')).toHaveText(
          "Found · 3",
        );
        await expect(card.locator('.journal-gems-filter[data-gem-filter="hidden"]')).toHaveText(
          "Hidden · 4",
        );
        await expect(card.locator(".journal-gem-tile")).toHaveCount(7);

        const desktopFit = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>(".journal-gems-card");
          if (el === null) return null;
          return {
            noVerticalOverflow: el.scrollHeight <= el.clientHeight + 1,
            noHorizontalOverflow: el.scrollWidth <= el.clientWidth + 1,
          };
        });
        expect(desktopFit).toEqual({ noVerticalOverflow: true, noHorizontalOverflow: true });

        await captureReview(page, testInfo, "m382-gems-geode-1280");

        // Digit2 -> Found · 3 (strictly 3 found gems).
        await page.keyboard.press("Digit2");
        await expect(
          card.locator('.journal-gems-filter[data-gem-filter="found"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(card.locator(".journal-gem-tile")).toHaveCount(3);
        await expect(card.locator(".journal-gem-tile.is-found")).toHaveCount(3);

        // BracketRight (]) -> Hidden · 4 (strictly 4 hidden gems).
        await page.keyboard.press("BracketRight");
        await expect(
          card.locator('.journal-gems-filter[data-gem-filter="hidden"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(card.locator(".journal-gem-tile")).toHaveCount(4);
        await expect(card.locator(".journal-gem-tile.is-missing")).toHaveCount(4);

        // Digit1 -> All · 7 restores cleanly.
        await page.keyboard.press("Digit1");
        await expect(card.locator('.journal-gems-filter[data-gem-filter="all"]')).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(card.locator(".journal-gem-tile")).toHaveCount(7);

        // Ctrl+2 must be ignored cleanly (stays on All · 7).
        await page.keyboard.press("Control+Digit2");
        await expect(card.locator('.journal-gems-filter[data-gem-filter="all"]')).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(card.locator(".journal-gem-tile")).toHaveCount(7);

        // Phone touch 874x402: >= 44 px filter pills & zero horizontal overflow.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await resetPaused(page, "plaza");
        await seedSave(page, {
          gems: {
            gem_park: true,
            gem_bay: true,
            gem_pass: true,
          },
        });
        await tapKey(page, "j");
        await page.locator("button.journal-supply.journal-gems").click();
        await expect(card).toBeVisible();
        await settleAnimations(page, ".journal-gems-overlay");

        const phoneCheck = await page.evaluate(() => {
          const modal = document.querySelector<HTMLElement>(".journal-gems-card");
          const pills = [...document.querySelectorAll<HTMLElement>(".journal-gems-filter")];
          if (modal === null || pills.length !== 3) return null;
          return {
            minPillHeight: Math.min(...pills.map((p) => p.getBoundingClientRect().height)),
            noHorizontalOverflow: modal.scrollWidth <= modal.clientWidth + 1,
          };
        });
        expect(phoneCheck).not.toBeNull();
        expect(phoneCheck?.minPillHeight ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneCheck?.noHorizontalOverflow).toBe(true);

        expect(errors).toEqual([]);
      },
    );

    test(
      "filters Valley Games with 21-star bar, Digit1-3, [/], Ctrl+2 guard & phone touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        try {
          await page.evaluate((key) => {
            localStorage.setItem(
              key,
              JSON.stringify({ skee: 260, mole: 14, comet: 7, cook: 5, fish: 3, taco: 520 }),
            );
          }, RECORDS_STORAGE_KEY);
          await page.reload();
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await resetPaused(page, "plaza");
          await expect
            .poll(() => page.evaluate(() => window.__cloverhollow?.settings.minigameRecords().skee))
            .toBe(260);
          await seedSave(page, { prizes: EIGHT_PRIZES });

          await tapKey(page, "j");
          await expect(page.locator(".journal-book")).toBeVisible();
          await page.locator(".journal-map-tab").click();
          await page.locator(".journal-treasures-btn").click();
          await expect(page.locator(".journal-treasures-card")).toBeVisible();
          await page.locator(".journal-arcade-btn").click();

          const card = page.locator(".journal-arcade-card");
          await expect(card).toBeVisible();
          await settleAnimations(page, ".journal-arcade-overlay");
          await expect
            .poll(() =>
              card.locator('.journal-arcade-host[data-portrait-loaded="true"]').count(),
            )
            .toBe(7);

          // 21-star progress bar reads 16 of 21 stars earned.
          const meter = card.locator(".journal-arcade-meter");
          await expect(meter).toHaveAttribute("role", "progressbar");
          await expect(meter).toHaveAttribute("aria-valuemin", "0");
          await expect(meter).toHaveAttribute("aria-valuemax", "21");
          await expect(meter).toHaveAttribute("aria-valuenow", "16");
          await expect(meter).toHaveAttribute(
            "aria-label",
            "Valley Games stars: 16 of 21 stars earned",
          );
          await expect(card.locator('.journal-arcade-filter[data-arcade-filter="all"]')).toHaveText(
            "All · 7",
          );
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="champion"]'),
          ).toHaveText("Champion ★★★ · 3");
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="progress"]'),
          ).toHaveText("To Master · 4");
          await expect(card.locator(".journal-arcade-item")).toHaveCount(7);

          const desktopFit = await page.evaluate(() => {
            const modal = document.querySelector<HTMLElement>(".journal-arcade-card");
            const grid = document.querySelector<HTMLElement>(".journal-arcade-grid");
            if (modal === null || grid === null) return null;
            return {
              modalOverflowX: modal.scrollWidth <= modal.clientWidth + 1,
              gridOverflowY: grid.scrollHeight <= grid.clientHeight + 1,
            };
          });
          expect(desktopFit).toEqual({ modalOverflowX: true, gridOverflowY: true });

          await captureReview(page, testInfo, "m382-arcade-progress-1280");

          // Digit2 -> Champion ★★★ · 3 (strictly 3 champion games).
          await page.keyboard.press("Digit2");
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="champion"]'),
          ).toHaveAttribute("aria-pressed", "true");
          await expect(card.locator(".journal-arcade-item")).toHaveCount(3);
          await expect(card.locator(".journal-arcade-item.is-champion")).toHaveCount(3);

          // BracketRight (]) -> To Master · 4 (strictly 4 non-champion games).
          await page.keyboard.press("BracketRight");
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="progress"]'),
          ).toHaveAttribute("aria-pressed", "true");
          await expect(card.locator(".journal-arcade-item")).toHaveCount(4);

          // Digit1 -> All · 7 restores cleanly.
          await page.keyboard.press("Digit1");
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="all"]'),
          ).toHaveAttribute("aria-pressed", "true");
          await expect(card.locator(".journal-arcade-item")).toHaveCount(7);

          // Ctrl+2 must be ignored cleanly.
          await page.keyboard.press("Control+Digit2");
          await expect(
            card.locator('.journal-arcade-filter[data-arcade-filter="all"]'),
          ).toHaveAttribute("aria-pressed", "true");
          await expect(card.locator(".journal-arcade-item")).toHaveCount(7);

          // Phone touch 874x402: >= 44 px filter pills & zero horizontal overflow.
          await page.setViewportSize({ width: 874, height: 402 });
          await page.goto("./?touch=1");
          await page.waitForFunction(() => Boolean(window.__cloverhollow));
          await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
          await resetPaused(page, "plaza");
          await seedSave(page, { prizes: EIGHT_PRIZES });

          await tapKey(page, "j");
          await page.locator(".journal-map-tab").click();
          await page.locator(".journal-treasures-btn").click();
          await page.locator(".journal-arcade-btn").click();
          await expect(card).toBeVisible();
          await settleAnimations(page, ".journal-arcade-overlay");

          const phoneCheck = await page.evaluate(() => {
            const modal = document.querySelector<HTMLElement>(".journal-arcade-card");
            const pills = [...document.querySelectorAll<HTMLElement>(".journal-arcade-filter")];
            if (modal === null || pills.length !== 3) return null;
            return {
              minPillHeight: Math.min(...pills.map((p) => p.getBoundingClientRect().height)),
              noHorizontalOverflow: modal.scrollWidth <= modal.clientWidth + 1,
            };
          });
          expect(phoneCheck).not.toBeNull();
          expect(phoneCheck?.minPillHeight ?? 0).toBeGreaterThanOrEqual(44);
          expect(phoneCheck?.noHorizontalOverflow).toBe(true);

          expect(errors).toEqual([]);
        } finally {
          await page.evaluate((key) => {
            localStorage.removeItem(key);
            localStorage.removeItem("cloverhollow-records");
            window.__cloverhollow?.save.clear();
          }, RECORDS_STORAGE_KEY);
        }
      },
    );
  },
);
