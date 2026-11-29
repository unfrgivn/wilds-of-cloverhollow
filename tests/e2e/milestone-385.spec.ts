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

test.describe("Milestone 384: Dream Memory Shrine Live Boss Tactical Scout Strip", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "shows live Feelings counters & Favorite Treats and reacts to Pure Heart on desktop and phone",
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
      const tacticsRow = page.locator(".encore-tactics-row");
      const feelingChips = page.locator(".encore-tactic-chip.is-feeling");
      const treatChips = page.locator(".encore-tactic-chip.is-treat");
      await expect(shrine).toBeVisible();
      await expect(tacticsRow).toBeVisible();
      await expect(page.locator(".encore-tactics-label")).toHaveText("SCOUT");

      // Step to Mr. Pip (arcade-keeper) via ArrowRight.
      await page.keyboard.press("ArrowRight");
      await expect(page.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(feelingChips).toHaveText([
        "Bored → Juggle",
        "Grumpy → Soothe",
        "Curious → Cast",
      ]);
      await expect(treatChips).toHaveText(["♥ Berry Swirl Cone"]);
      await expect(page.locator(".encore-tactic-chip.is-feeling.is-boosted")).toHaveCount(0);
      await expect(page.locator(".encore-tactic-chip.is-treat.is-blocked")).toHaveCount(0);
      await expect(treatChips.first()).toHaveAttribute(
        "aria-label",
        "Favorite treat: Berry Swirl Cone",
      );

      // Step to Ms. Coral (lifeguard) -> scout chips update live to her counters & 2 treats.
      await page.keyboard.press("ArrowRight");
      await expect(page.locator('[data-encore-boss="lifeguard"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(feelingChips).toHaveText([
        "Grumpy → Soothe",
        "Hungry → Snack",
        "Curious → Cast",
      ]);
      await expect(treatChips).toHaveText(["♥ Berry Swirl Cone", "♥ Sea-Salt Taffy"]);

      // Return to Mr. Pip and press Digit3 -> Pure Heart ON boosts feelings & strikes treats.
      await page.keyboard.press("ArrowLeft");
      await expect(page.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await page.keyboard.press("Digit3");
      await expect(page.locator('[data-encore-modifier="pure-heart"]')).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(page.locator(".encore-tactic-chip.is-feeling.is-boosted")).toHaveCount(3);
      await expect(page.locator(".encore-tactic-chip.is-treat.is-blocked")).toHaveCount(1);
      await expect(feelingChips.first()).toHaveAttribute(
        "aria-label",
        "Bored → Juggle (+10 Calm with Pure Heart)",
      );
      await expect(treatChips.first()).toHaveAttribute(
        "aria-label",
        "Berry Swirl Cone disabled under Pure Heart",
      );
      const strikeLine = await treatChips
        .first()
        .evaluate((el) => window.getComputedStyle(el).textDecorationLine);
      expect(strikeLine).toContain("line-through");

      // Wait briefly for boss sticker art decode, then capture 1280x720 review screenshot.
      await page.waitForTimeout(150);
      await captureReview(page, testInfo, "m384-shrine-tactics-1280.jpg");

      // Verify 874x402 phone touch fit: odds strip, tactics row, and Replay Calm-Down! unclipped.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await page.waitForTimeout(80);

      const phoneLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".encore-card");
        const detail = document.querySelector<HTMLElement>(".encore-detail-pane");
        const strip = document.querySelector<HTMLElement>(".encore-odds-strip");
        const tactics = document.querySelector<HTMLElement>(".encore-tactics-row");
        const launch = document.querySelector<HTMLElement>(".encore-launch");
        const closeBtn = document.querySelector<HTMLElement>(".encore-close");
        const modPills = [...document.querySelectorAll<HTMLElement>(".encore-mod-pill")];
        const cardRect = card?.getBoundingClientRect();
        const detailRect = detail?.getBoundingClientRect();
        const stripRect = strip?.getBoundingClientRect();
        const tacticsRect = tactics?.getBoundingClientRect();
        const launchRect = launch?.getBoundingClientRect();
        return {
          cardOverflowX: (card?.scrollWidth ?? 0) > (card?.clientWidth ?? 0) + 1,
          detailOverflowX: (detail?.scrollWidth ?? 0) > (detail?.clientWidth ?? 0) + 1,
          detailOverflowY: (detail?.scrollHeight ?? 0) > (detail?.clientHeight ?? 0) + 1,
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
          tacticsVisibleInDetail:
            detailRect !== undefined &&
            tacticsRect !== undefined &&
            tacticsRect.height > 0 &&
            tacticsRect.top >= detailRect.top - 1 &&
            tacticsRect.bottom <= detailRect.bottom + 1,
          launchVisibleInDetail:
            detailRect !== undefined &&
            launchRect !== undefined &&
            launchRect.top >= detailRect.top - 1 &&
            launchRect.bottom <= detailRect.bottom + 1 &&
            launchRect.bottom <= window.innerHeight + 1,
          closeH: closeBtn?.getBoundingClientRect().height ?? 0,
          launchH: launchRect?.height ?? 0,
          minModH: Math.min(...modPills.map((el) => el.getBoundingClientRect().height)),
        };
      });

      expect(phoneLayout.cardOverflowX).toBe(false);
      expect(phoneLayout.detailOverflowX).toBe(false);
      expect(phoneLayout.detailOverflowY).toBe(false);
      expect(phoneLayout.withinViewport).toBe(true);
      expect(phoneLayout.stripVisibleInDetail).toBe(true);
      expect(phoneLayout.tacticsVisibleInDetail).toBe(true);
      expect(phoneLayout.launchVisibleInDetail).toBe(true);
      expect(phoneLayout.closeH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.launchH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minModH).toBeGreaterThanOrEqual(44);

      await captureReview(page, testInfo, "m384-shrine-tactics-874.jpg");

      // Toggle Pure Heart OFF via Digit3 -> highlights & strikethrough clear immediately.
      await page.keyboard.press("Digit3");
      await expect(page.locator(".encore-tactic-chip.is-feeling.is-boosted")).toHaveCount(0);
      await expect(page.locator(".encore-tactic-chip.is-treat.is-blocked")).toHaveCount(0);

      await page.keyboard.press("Escape");
      await expect(shrine).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
