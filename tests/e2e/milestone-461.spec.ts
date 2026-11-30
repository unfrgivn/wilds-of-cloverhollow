import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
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

async function playEncoreUntilReward(page: Page): Promise<void> {
  for (let guard = 0; guard < 260; guard += 1) {
    const battle = (await readState(page)).battle;
    if (battle === null) throw new Error("Encore battle ended before reaching reward phase");
    if (battle.phase === "reward") return;
    if (battle.phase === "check" && battle.check !== null) {
      await step(page, 12);
      continue;
    }
    await tapKey(page, "KeyZ");
  }
  throw new Error("Timed out waiting for Encore battle to reach reward phase");
}

async function launchThreeStarPipRematch(page: Page): Promise<void> {
  await walkToShrine(page);
  await openShrineByDialogue(page);
  const shrine = page.locator(".encore-shrine");
  await expect(shrine).toBeVisible();
  await shrine.locator('[data-encore-boss="arcade-keeper"]').click();
  await expect(shrine.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
    "aria-selected",
    "true",
  );
  // Toggle all 3 Star Challenge modifiers via 1-key Max Challenge preset (KeyC).
  await page.keyboard.press("KeyC");
  for (const mod of ["brisk-breeze", "windup-surge", "pure-heart"]) {
    await expect(shrine.locator(`[data-encore-modifier="${mod}"]`)).toHaveAttribute(
      "aria-checked",
      "true",
    );
  }
  await shrine.locator(".encore-launch").click();
  await expect(shrine).toBeHidden();
  await expect.poll(async () => (await readState(page)).battle !== null).toBe(true);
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
  "Milestone 459: Dream Memory Shrine Encore Victory Trophy Card & Sanctuary Starlight Burst VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows 3-Star Mr. Pip Encore Victory Trophy Card above dialogue & blooms encore-win burst",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "festival");
        await step(page, 2);

        const card = page.locator(".encore-victory-card");
        await expect(card).toBeHidden();

        await launchThreeStarPipRematch(page);
        await expect(card).toBeHidden();

        await playEncoreUntilReward(page);

        await expect(card).toBeVisible();
        await expect(card).toHaveAttribute("role", "status");
        await expect(card).toHaveAttribute("aria-live", "polite");
        await expect(card).toHaveAttribute("aria-atomic", "true");
        await expect(card).toHaveAttribute("data-boss", "arcade-keeper");
        await expect(card).toHaveAttribute("data-stars", "3");
        await expect(card).toHaveAttribute("data-trophy", "new");
        await expect(card).toHaveClass(/is-grand/);
        await expect(card).toHaveClass(/is-trophy-new/);

        await expect(card.locator(".encore-victory-eyebrow")).toHaveText(
          "★★★ GRAND ENCORE MASTER!",
        );
        await expect(card.locator(".encore-victory-trophy-banner")).toBeVisible();
        await expect(card.locator(".encore-victory-trophy-banner")).toHaveText("🏆 NEW TROPHY!");
        await expect(card.locator(".encore-victory-title")).toHaveText("Mr. Pip — Soothed!");

        const stars = card.locator(".encore-victory-stars");
        await expect(stars).toHaveAttribute("role", "img");
        await expect(stars).toHaveAttribute("aria-label", "3 of 3 Star Challenges cleared");
        await expect(stars).toHaveText("★★★");

        // Loaded Party stack + Mr. Pip's happy circular watercolor medallion.
        const partyMedallions = card.locator(".encore-victory-party .portrait-medallion");
        await expect(partyMedallions).toHaveCount(4);
        await expect(partyMedallions.first()).toHaveAttribute("data-portrait-loaded", "true");
        const bossMedallion = card.locator(".encore-victory-boss");
        await expect(bossMedallion).toHaveAttribute("data-cast", "arcade-keeper");
        await expect(bossMedallion).toHaveAttribute("data-expression", "happy");
        await expect(bossMedallion).toHaveAttribute("data-portrait-loaded", "true");

        // All 3 Star Challenge chips, +Coins reward badge, and Trophy name chip.
        const chips = card.locator(".encore-victory-chips");
        await expect(chips).toHaveAttribute("role", "list");
        await expect(chips.locator('[role="listitem"]')).toHaveCount(5);
        await expect(chips).toContainText("Brisk Breeze");
        await expect(chips).toContainText("Wind-Up Surge");
        await expect(chips).toContainText("Pure Heart");
        await expect(chips.locator(".is-coins")).toHaveText("+45 Coins");
        await expect(chips.locator(".is-trophy")).toContainText("Golden Star Token Trophy");

        // Zero overlap with bottom dialogue box on 1280x720 desktop.
        const cardBox = await boxIfVisible(card);
        const dialogueBox = await boxIfVisible(page.locator(".sticker-dialogue"));
        expect(cardBox).not.toBeNull();
        expect(dialogueBox).not.toBeNull();
        if (cardBox !== null && dialogueBox !== null) {
          expect(cardBox.x).toBeGreaterThanOrEqual(0);
          expect(cardBox.y).toBeGreaterThanOrEqual(0);
          expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(1280);
          expect(rectsOverlap(cardBox, dialogueBox)).toBe(false);
        }

        await captureReview(page, testInfo, "m459-encore-victory-1280.jpg");

        // Click the Encore Victory Trophy Card to confirm and return to Wildlife Sanctuary.
        await card.click();
        await step(page, 2);

        const afterWin = await readState(page);
        expect(afterWin.battle).toBeNull();
        expect(afterWin.area).toBe("sanctuary");
        expect(afterWin.encore?.trophies).toContain("pip-star-token");
        expect(afterWin.encore?.bosses["arcade-keeper"]?.bestStars).toBe(3);

        await expect(card).toBeHidden();
        const burst = (await renderInfo(page)).healBurst;
        expect(burst).toEqual({ active: true, kind: "encore-win", particles: 8 });

        // Burst auto-clears cleanly after the 32-tick window.
        await step(page, 34);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: false,
          kind: null,
          particles: 0,
        });
        expect(errors).toEqual([]);
      },
    );

    test(
      "Encore Victory Trophy Card clears dialogue & viewport bounds on 874x402 phone touch",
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
          await resetPaused(page, "festival");
          await step(page, 2);
          await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

          await launchThreeStarPipRematch(page);
          await playEncoreUntilReward(page);

          const card = page.locator(".encore-victory-card");
          await expect(card).toBeVisible();
          await expect(card.locator(".encore-victory-boss")).toHaveAttribute(
            "data-portrait-loaded",
            "true",
          );
          await expect(
            card.locator(".encore-victory-party .portrait-medallion").first(),
          ).toHaveAttribute("data-portrait-loaded", "true");

          const cardBox = await boxIfVisible(card);
          const dialogueBox = await boxIfVisible(page.locator(".sticker-dialogue"));
          expect(cardBox).not.toBeNull();
          expect(dialogueBox).not.toBeNull();
          if (cardBox !== null && dialogueBox !== null) {
            expect(cardBox.x).toBeGreaterThanOrEqual(0);
            expect(cardBox.y).toBeGreaterThanOrEqual(0);
            expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(874);
            expect(
              rectsOverlap(cardBox, dialogueBox),
              "874x402 Encore Victory card must not overlap .sticker-dialogue",
            ).toBe(false);
          }

          await captureReview(page, testInfo, "m459-encore-victory-874.jpg");
          expect(errors).toEqual([]);
        } finally {
          await context.close();
        }
      },
    );
  },
);
