import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function walkToShrine(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await step(page, 60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await step(page, 30);
  await page.keyboard.up("ArrowRight");
  await step(page, 2);

  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await page.keyboard.down("ArrowRight");
    await step(page, 10);
    await page.keyboard.up("ArrowRight");
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await page.keyboard.down("ArrowUp");
    await step(page, 10);
    await page.keyboard.up("ArrowUp");
  }
  await page.keyboard.down("ArrowUp");
  await step(page, 2);
  await page.keyboard.up("ArrowUp");
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

function parseOdds(text: string): { great: number; miss: number; dodge: number } {
  const match = /Great (\d+)% · Miss (\d+)% · Dodge (\d+)%/.exec(text);
  if (match === null) throw new Error(`Unexpected odds text: ${text}`);
  return {
    great: Number(match[1]),
    miss: Number(match[2]),
    dodge: Number(match[3]),
  };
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

test.describe("Milestone 350: Dream Memory Shrine Live Rematch Odds & Digit1-3 Toggles", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "updates live rematch odds across bosses & Digit1-3 toggles on desktop and phone",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");
      await step(page, 2);

      await walkToShrine(page);
      await openShrineByDialogue(page);

      const shrine = page.locator(".encore-shrine");
      const oddsStrip = page.locator(".encore-odds-strip");
      const oddsValue = page.locator(".encore-odds-value");
      await expect(shrine).toBeVisible();
      await expect(oddsStrip).toBeVisible();
      await expect(oddsStrip).toHaveAttribute("role", "status");
      await expect(oddsStrip).toHaveAttribute("aria-live", "polite");
      await expect(oddsStrip).toHaveAttribute("aria-atomic", "true");
      await expect(page.locator(".encore-odds-label")).toHaveText("ODDS");
      await expect(page.locator(".encore-odds-rules")).toBeHidden();

      // Base odds for Grumpy Gull (selected first) vs higher-level bosses.
      const gullOdds = parseOdds(await oddsValue.innerText());
      expect(gullOdds.great).toBeGreaterThanOrEqual(20);
      expect(gullOdds.dodge).toBeGreaterThan(0);

      // Step to Mr. Pip (arcade-keeper) via ArrowRight, then check Ancient Tree Finale.
      await page.keyboard.press("ArrowRight");
      await expect(page.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      const pipOdds = parseOdds(await oddsValue.innerText());
      expect(pipOdds.great).toBe(gullOdds.great);

      await page.locator('[data-encore-boss="hooded-kid"]').click();
      const finaleOdds = parseOdds(await oddsValue.innerText());
      expect(finaleOdds.dodge).toBeLessThan(gullOdds.dodge);

      // Switch back to Mr. Pip for Star Challenge modifier checks.
      await page.locator('[data-encore-boss="arcade-keeper"]').click();
      await expect(page.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      // Modified Ctrl+1 must be ignored cleanly.
      const briskPill = page.locator('[data-encore-modifier="brisk-breeze"]');
      const windupPill = page.locator('[data-encore-modifier="windup-surge"]');
      const purePill = page.locator('[data-encore-modifier="pure-heart"]');
      await page.keyboard.press("Control+Digit1");
      await expect(briskPill).toHaveAttribute("aria-checked", "false");
      expect(parseOdds(await oddsValue.innerText())).toEqual(pipOdds);

      // Press unmodified Digit1 -> Brisk Breeze drops Great/Dodge, raises Miss, shows chip.
      await page.keyboard.press("Digit1");
      await expect(briskPill).toHaveAttribute("aria-checked", "true");
      await expect(oddsStrip).toHaveAttribute("data-brisk", "on");
      const briskOdds = parseOdds(await oddsValue.innerText());
      expect(briskOdds.great).toBeLessThan(pipOdds.great);
      expect(briskOdds.dodge).toBeLessThan(pipOdds.dodge);
      expect(briskOdds.miss).toBeGreaterThan(pipOdds.miss);
      await expect(page.locator(".encore-odds-rule")).toHaveText(["Brisk Odds"]);

      // Press unmodified Digit2 & Digit3 -> Wind-Up Surge + Pure Heart chips & +45 coins payout.
      await page.keyboard.press("Digit2");
      await expect(windupPill).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("Digit3");
      await expect(purePill).toHaveAttribute("aria-checked", "true");
      await expect(page.locator(".encore-odds-rule")).toHaveText([
        "Brisk Odds",
        "+1 Wind-Up",
        "No Treats · +10 Calm",
      ]);
      await expect(page.locator(".encore-reward-coins")).toContainText("+45 coins");
      await expect(page.locator(".encore-reward-stars")).toContainText("3-Star Challenge");

      // Wait briefly for boss sticker art decode, then capture 1280x720 review screenshot.
      await page.waitForTimeout(150);
      await captureReview(page, testInfo, "m350-encore-shrine-odds-1280.jpg");

      // Verify 874x402 phone touch layout: keycaps hidden, odds/launch unclipped, >= 44px.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await page.waitForTimeout(80);

      const phoneLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".encore-card");
        const detail = document.querySelector<HTMLElement>(".encore-detail-pane");
        const strip = document.querySelector<HTMLElement>(".encore-odds-strip");
        const launch = document.querySelector<HTMLElement>(".encore-launch");
        const closeBtn = document.querySelector<HTMLElement>(".encore-close");
        const modPills = [...document.querySelectorAll<HTMLElement>(".encore-mod-pill")];
        const keycaps = [...document.querySelectorAll<HTMLElement>(".encore-mod-key")];
        const cardRect = card?.getBoundingClientRect();
        const detailRect = detail?.getBoundingClientRect();
        const stripRect = strip?.getBoundingClientRect();
        const launchRect = launch?.getBoundingClientRect();
        return {
          overflowX: (card?.scrollWidth ?? 0) > (card?.clientWidth ?? 0) + 1,
          withinViewport:
            cardRect !== undefined &&
            cardRect.left >= 0 &&
            cardRect.top >= 0 &&
            cardRect.right <= window.innerWidth + 1 &&
            cardRect.bottom <= window.innerHeight + 1,
          stripVisibleInDetail:
            detailRect !== undefined &&
            stripRect !== undefined &&
            stripRect.height > 0 &&
            stripRect.top >= detailRect.top - 1 &&
            stripRect.bottom <= detailRect.bottom + 1,
          launchVisibleInDetail:
            detailRect !== undefined &&
            launchRect !== undefined &&
            launchRect.top >= detailRect.top - 1 &&
            launchRect.bottom <= detailRect.bottom + 1 &&
            launchRect.bottom <= window.innerHeight + 1,
          allKeycapsHidden:
            keycaps.length === 3 &&
            keycaps.every((el) => window.getComputedStyle(el).display === "none"),
          closeH: closeBtn?.getBoundingClientRect().height ?? 0,
          launchH: launchRect?.height ?? 0,
          minModH: Math.min(...modPills.map((el) => el.getBoundingClientRect().height)),
        };
      });

      expect(phoneLayout.overflowX).toBe(false);
      expect(phoneLayout.withinViewport).toBe(true);
      expect(phoneLayout.stripVisibleInDetail).toBe(true);
      expect(phoneLayout.launchVisibleInDetail).toBe(true);
      expect(phoneLayout.allKeycapsHidden).toBe(true);
      expect(phoneLayout.closeH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.launchH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minModH).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "m350-encore-shrine-odds-874.jpg");

      await page.keyboard.press("Escape");
      await expect(shrine).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
