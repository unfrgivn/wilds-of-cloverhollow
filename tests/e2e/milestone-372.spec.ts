import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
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

async function seedHeartsState(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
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
    const flags: Record<string, boolean> = {
      cavern_chime_rung: true,
      spice_returned: true,
      ate_breakfast: true,
      sue_joined: true,
      bluebird_calmed: true,
      jordan_joined: true,
      has_lantern: true,
      clubhouse_claimed: true,
      milo_revealed: false,
      h2h_fae_maddie_done: true,
      h2h_fae_sue_done: true,
      h2h_fae_jordan_done: true,
      h2h_sue_jordan_done: false,
      h2h_clubhouse_trio_done: false,
      h2h_sanctuary_encore_done: false,
    };
    for (const [k, v] of Object.entries(flags)) inkObj.variablesState[k] = v;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 370: Heart-to-Heart Filter Pills, Keepsake Memory Spotlight & Key Hygiene",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "filters 6 Heart-to-Hearts, opens Keepsake Spotlight on desktop & phone, restores focus",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await seedHeartsState(page);

        // Open Journal -> Map -> Field Treasures -> Heart-to-Hearts.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();

        const heartsBtn = page.locator(".journal-hearts-btn");
        await expect(heartsBtn).toHaveText("♥ Hearts · 3/6");
        await heartsBtn.click();

        const album = page.locator(".journal-hearts-card");
        await expect(album).toBeVisible();
        await settleAnimations(page, ".journal-hearts-overlay");

        // Verify filter pills, zero Milo spoiler pre-reveal, and crisp zero-scroll geometry.
        const allBtn = album.locator('[data-heart-filter="all"]');
        const doneBtn = album.locator('[data-heart-filter="done"]');
        const readyBtn = album.locator('[data-heart-filter="ready"]');
        await expect(allBtn).toHaveText("All · 6");
        await expect(doneBtn).toHaveText("Shared · 3");
        await expect(readyBtn).toHaveText("Ready · 2");
        await expect(allBtn).toHaveAttribute("aria-pressed", "true");
        await expect(album.locator(".journal-heart-tile")).toHaveCount(6);
        expect(await album.innerText()).not.toMatch(/milo/i);

        const gridFit = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-hearts-card");
          if (card === null) return null;
          return {
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            noVerticalScroll: card.scrollHeight <= card.clientHeight + 1,
          };
        });
        expect(gridFit).toEqual({ noHorizontalOverflow: true, noVerticalScroll: true });

        // Digit2 -> Shared · 3, BracketRight (]) -> Ready · 2, Digit1 -> All · 6.
        await page.keyboard.press("2");
        await expect(doneBtn).toHaveAttribute("aria-pressed", "true");
        await expect(album.locator(".journal-heart-tile")).toHaveCount(3);
        await expect(album.locator(".journal-heart-tile.is-done")).toHaveCount(3);

        await page.keyboard.press("]");
        await expect(readyBtn).toHaveAttribute("aria-pressed", "true");
        await expect(album.locator(".journal-heart-tile")).toHaveCount(2);
        await expect(album.locator(".journal-heart-tile.is-ready")).toHaveCount(2);

        await page.keyboard.press("1");
        await expect(allBtn).toHaveAttribute("aria-pressed", "true");
        await expect(album.locator(".journal-heart-tile")).toHaveCount(6);

        // Modified shortcuts (Ctrl+2, Ctrl+b) are cleanly ignored.
        await page.keyboard.press("Control+2");
        await expect(allBtn).toHaveAttribute("aria-pressed", "true");
        await expect(album.locator(".journal-heart-tile")).toHaveCount(6);
        await page.keyboard.press("Control+b");
        await expect(album).toBeVisible();

        // Click "The Journal Under the Pillow" (fae-maddie) -> open Keepsake Memory Spotlight.
        const maddieTile = album.locator('.journal-heart-tile[data-heart="fae-maddie"]');
        await maddieTile.click();

        const spot = album.locator(".journal-hearts-spotlight");
        await expect(spot).toBeVisible();
        await settleAnimations(page, ".journal-hearts-overlay");
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-maddie");
        await expect(spot.locator(".journal-hearts-spot-title")).toContainText(
          "The Journal Under the Pillow",
        );
        await expect(spot.locator(".journal-hearts-spot-pin")).toHaveText(
          "★ Pawprint Co-Captain Pin",
        );
        await expect(spot.locator(".journal-hearts-spot-quote-text")).toContainText(
          "Best co-captain in Cloverhollow",
        );
        await expect(spot.locator(".journal-hearts-spot-speaker")).toContainText("Fae");
        await expect(spot.locator(".journal-hearts-spot-index")).toHaveText("1 / 3");
        expect(await album.innerText()).not.toMatch(/milo/i);

        // Verify smiling Fae + Maddie 54px portrait stack loaded cleanly from portraits.webp.
        await expect
          .poll(() =>
            page.evaluate(() => {
              const nodes = [
                ...document.querySelectorAll<HTMLElement>(
                  ".journal-hearts-spot-portraits .portrait-medallion",
                ),
              ];
              return nodes.length === 2 && nodes.every((n) => n.dataset.portraitLoaded === "true");
            }),
          )
          .toBe(true);

        const spotPortraits = await page.evaluate(() => {
          const nodes = [
            ...document.querySelectorAll<HTMLElement>(
              ".journal-hearts-spot-portraits .portrait-medallion",
            ),
          ];
          return nodes.map((n) => ({
            cast: n.dataset.cast ?? "",
            expr: n.dataset.expression ?? "",
            size: Math.round(n.getBoundingClientRect().width),
            hasWebp: getComputedStyle(n).backgroundImage.includes("portraits.webp"),
          }));
        });
        expect(spotPortraits).toEqual([
          { cast: "fae", expr: "happy", size: 54, hasWebp: true },
          { cast: "maddie", expr: "happy", size: 54, hasWebp: true },
        ]);

        // Step Next (›) -> Sea-Glass Courage (2 / 3), then Prev (‹) -> fae-maddie (1 / 3).
        await spot.locator('[data-spot-nav="next"]').click();
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-sue");
        await expect(spot.locator(".journal-hearts-spot-index")).toHaveText("2 / 3");
        await expect(spot.locator(".journal-hearts-spot-pin")).toHaveText(
          "★ Sea-Glass Compass Pin",
        );

        await spot.locator('[data-spot-nav="prev"]').click();
        await expect(spot).toHaveAttribute("data-spotlight-heart", "fae-maddie");
        await expect(spot.locator(".journal-hearts-spot-index")).toHaveText("1 / 3");

        // Capture 1280x720 desktop review screenshot.
        await captureReview(page, testInfo, "m370-hearts-spotlight-1280");

        // Switch to 874x402 phone touch: verify >= 44px touch buttons & zero horizontal overflow.
        await page.evaluate(() => {
          document.documentElement.dataset.touch = "on";
        });
        await page.setViewportSize({ width: 874, height: 402 });
        await step(page, 2);

        const phoneGeom = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-hearts-card");
          const btns = [
            ...document.querySelectorAll<HTMLElement>(
              ".journal-hearts-spot-back, .journal-hearts-spot-nav",
            ),
          ];
          const medallions = [
            ...document.querySelectorAll<HTMLElement>(
              ".journal-hearts-spot-portraits .portrait-medallion",
            ),
          ];
          if (card === null || btns.length !== 3 || medallions.length !== 2) return null;
          return {
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            minBtnH: Math.round(Math.min(...btns.map((b) => b.getBoundingClientRect().height))),
            minBtnW: Math.round(Math.min(...btns.map((b) => b.getBoundingClientRect().width))),
            portraitSize: Math.round(medallions[0]?.getBoundingClientRect().width ?? 0),
          };
        });
        expect(phoneGeom).not.toBeNull();
        expect(phoneGeom?.noHorizontalOverflow).toBe(true);
        expect(phoneGeom?.minBtnH ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneGeom?.minBtnW ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneGeom?.portraitSize).toBe(40);

        await captureReview(page, testInfo, "m370-hearts-spotlight-874");

        // Return to desktop viewport cleanly.
        await page.evaluate(() => {
          delete document.documentElement.dataset.touch;
        });
        await page.setViewportSize({ width: 1280, height: 720 });
        await step(page, 2);

        // First Escape closes ONLY Spotlight and restores focus to fae-maddie tile.
        await page.keyboard.press("Escape");
        await expect(spot).toBeHidden();
        await expect(album).toBeVisible();
        await expect(album.locator('.journal-heart-tile[data-heart="fae-maddie"]')).toBeFocused();

        // Second Escape closes the Heart-to-Hearts Album and returns to Field Treasures.
        await page.keyboard.press("Escape");
        await expect(album).toBeHidden();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await expect(heartsBtn).toBeFocused();

        expect(pageErrors).toEqual([]);
      },
    );
  },
);
