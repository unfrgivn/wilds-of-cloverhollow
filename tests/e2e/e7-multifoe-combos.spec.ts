import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const VALID_GRADES = ["great", "good", "miss"] as const;

type Box = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function advanceUntil(
  page: Page,
  predicate: (battle: Awaited<ReturnType<typeof readBattle>>) => boolean,
): Promise<void> {
  for (let count = 0; count < 80; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

async function captureReviewJpeg(page: Page, info: TestInfo, filename: string): Promise<void> {
  if (info.project.name !== "chromium") return;
  await page.screenshot({
    type: "jpeg",
    quality: 90,
    path: `captures/e2e-review/${filename}`,
  });
}

async function clearRemainingBattle(page: Page): Promise<void> {
  for (let count = 0; count < 180; count += 1) {
    const battle = await readBattle(page);
    if (battle === null) return;
    expect(battle.phase).not.toBe("check");
    expect(battle.check).toBeNull();
    await tapKey(page, "Enter");
  }
  const stuck = await readBattle(page);
  throw new Error(`battle did not clear within 180 steps (phase=${stuck?.phase ?? "null"})`);
}

test(
  "desktop 1280x720 bay-duo: formation targeting, Dual Combo RNG result, Flute Chorus, clear",
  { tag: "@smoke" },
  async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    // Seed 25 deterministically rolls great on Turn 1 Soothe + Burst (sparkle 2) and Dual Combo.
    await resetPaused(page, "bay-duo", 25);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    const plates = page.locator(".battle-foe-plate");
    await expect(plates).toHaveCount(2);
    await expect(plates.nth(0)).toBeVisible();
    await expect(plates.nth(1)).toBeVisible();
    await expect(page.locator(".battle-foe-track")).toHaveCount(2);
    await expect(page.locator(".battle-foe-plate .battle-intent-sticker")).toHaveCount(2);
    await expect(page.locator(".battle-foe-plate .battle-intent-sticker").nth(0)).toBeVisible();
    await expect(page.locator(".battle-foe-plate .battle-intent-sticker").nth(1)).toBeVisible();

    await captureReviewJpeg(page, testInfo, "e7-bay-duo-formation-desktop.jpg");

    // Target cycling with real ArrowRight / ArrowLeft keys.
    expect((await readBattle(page))?.targetIndex).toBe(0);
    await tapKey(page, "ArrowRight");
    const afterRight = await readBattle(page);
    expect(afterRight?.targetIndex).toBe(1);
    expect(afterRight?.critterId).toBe("crab");

    await tapKey(page, "ArrowLeft");
    const afterLeft = await readBattle(page);
    expect(afterLeft?.targetIndex).toBe(0);
    expect(afterLeft?.critterId).toBe("pup");

    // Turn 1: Fae Soothe resolves straight to result (check === null) -> sparkle 1,
    // enemy burst resolves straight to burstResult -> sparkle 2 -> Turn 2 (Sue).
    await tapKey(page, "Enter");
    const afterSoothe = await readBattle(page);
    expect(afterSoothe?.phase).toBe("result");
    expect(afterSoothe?.check).toBeNull();
    expect(afterSoothe?.lastGrade).toBe("great");
    expect(afterSoothe?.sparkle).toBe(1);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "burstResult",
    );
    const afterBurst = await readBattle(page);
    expect(afterBurst?.check).toBeNull();
    expect(afterBurst?.lastGrade).toBe("great");
    expect(afterBurst?.sparkle).toBe(2);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    const comboBtn = page.locator(".battle-commands .battle-command.is-combo", {
      hasText: "Bubblegum Lasso Spin",
    });
    await expect(comboBtn).toBeVisible();
    await captureReviewJpeg(page, testInfo, "e7-dual-combo-menu-desktop.jpg");

    // Navigate down with real ArrowDown keys until Bubblegum Lasso Spin is selected.
    for (let presses = 0; presses < 8; presses += 1) {
      const selected = await comboBtn.getAttribute("aria-selected");
      if (selected === "true") break;
      await tapKey(page, "ArrowDown");
    }
    await expect(comboBtn).toHaveAttribute("aria-selected", "true");

    const beforeComboState = await readState(page);
    const coinsBeforeCombo = beforeComboState.coins;
    const pupCalmBefore = beforeComboState.battle?.foes?.[0]?.calm ?? 0;
    const crabCalmBefore = beforeComboState.battle?.foes?.[1]?.calm ?? 0;

    // Dual Combo resolves directly command -> result with check === null (no spin-snag overlay).
    await tapKey(page, "Enter");
    const afterComboState = await readState(page);
    expect(afterComboState.battle?.phase).toBe("result");
    expect(afterComboState.battle?.check).toBeNull();
    expect(afterComboState.battle?.command).toBe("combo:bubblegum-lasso-spin");
    expect(afterComboState.battle?.lastGrade).toBe("great");
    expect(afterComboState.coins - coinsBeforeCombo).toBe(4);
    expect(afterComboState.battle?.foes?.[0]?.calm ?? 0).toBeGreaterThan(pupCalmBefore);
    expect(afterComboState.battle?.foes?.[1]?.calm ?? 0).toBeGreaterThan(crabCalmBefore);
    await expect(page.locator(".battle-spin-snag")).toBeHidden();

    // Advance to next command turn, trigger Flute Chorus via F key, and finish the formation.
    await advanceUntil(
      page,
      (battle) =>
        battle === null ||
        (battle.phase === "command" && battle.revealed >= battle.message.length),
    );
    const preFlute = await readBattle(page);
    if (preFlute !== null && preFlute.phase === "command") {
      await tapKey(page, "f");
      const postFlute = await readBattle(page);
      expect(postFlute?.fluteUsed).toBe(true);
    }

    await clearRemainingBattle(page);
    const endState = await readState(page);
    expect(endState.battle).toBeNull();
    expect(endState.calms.pup).toBeGreaterThanOrEqual(1);
    expect(endState.calms.crab).toBeGreaterThanOrEqual(1);
  },
);

test(
  "phone 874x402 touch woods-duo: non-overlapping foe plates, tap target, RNG burst, clear",
  { tag: "@smoke" },
  async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "woods-duo");
      await advanceUntil(
        page,
        (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
      );

      const plates = page.locator(".battle-foe-plate");
      await expect(plates).toHaveCount(2);
      const plate0 = await plates.nth(0).boundingBox();
      const plate1 = await plates.nth(1).boundingBox();
      const commandsBox = await page.locator(".battle-commands").boundingBox();
      const dialogueBox = await page.locator(".sticker-dialogue").boundingBox();
      if (
        plate0 === null ||
        plate1 === null ||
        commandsBox === null ||
        dialogueBox === null
      ) {
        throw new Error("Missing expected bounding boxes on phone battle HUD");
      }
      expect(plate0.height).toBeGreaterThanOrEqual(44);
      expect(plate1.height).toBeGreaterThanOrEqual(44);
      expect(rectsOverlap(plate0, commandsBox)).toBe(false);
      expect(rectsOverlap(plate1, commandsBox)).toBe(false);
      expect(rectsOverlap(plate0, dialogueBox)).toBe(false);
      expect(rectsOverlap(plate1, dialogueBox)).toBe(false);

      await captureReviewJpeg(page, testInfo, "e7-woods-duo-phone.jpg");

      // Tap/click the 2nd foe plate to switch target to squirrel (index 1).
      expect((await readBattle(page))?.targetIndex).toBe(0);
      await plates.nth(1).click();
      await step(page, 1);
      const targeted = await readBattle(page);
      expect(targeted?.targetIndex).toBe(1);
      expect(targeted?.critterId).toBe("squirrel");

      // Execute Turn 1 command -> direct result (check === null), then burst -> burstResult.
      await tapKey(page, "Enter");
      const afterTurn1 = await readBattle(page);
      expect(afterTurn1?.phase).toBe("result");
      expect(afterTurn1?.check).toBeNull();
      expect(VALID_GRADES).toContain(afterTurn1?.lastGrade);

      await advanceUntil(
        page,
        (battle) => battle?.phase === "burst" && battle.revealed >= battle.message.length,
      );
      await tapKey(page, "Enter");
      const afterBurst = await readBattle(page);
      expect(afterBurst?.phase).toBe("burstResult");
      expect(afterBurst?.check).toBeNull();
      expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
      await expect(page.locator(".battle-which-one")).toBeHidden();

      // Finish calming both woodland foes.
      await clearRemainingBattle(page);
      const endState = await readState(page);
      expect(endState.battle).toBeNull();
      expect(endState.calms.raccoon).toBeGreaterThanOrEqual(1);
      expect(endState.calms.squirrel).toBeGreaterThanOrEqual(1);
    } finally {
      await context.close();
    }
  },
);

test(
  "desktop 1280x720 arcade-encore: RNG burst defense and Mr. Pip Boss Phase-2 shift",
  { tag: "@smoke" },
  async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "arcade-encore");
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    // Complete Turn 1 command -> direct result, then burst -> burstResult (no whack overlay).
    await tapKey(page, "Enter");
    const afterTurn1 = await readBattle(page);
    expect(afterTurn1?.phase).toBe("result");
    expect(afterTurn1?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterTurn1?.lastGrade);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "burst" && battle.revealed >= battle.message.length,
    );
    await tapKey(page, "Enter");
    const afterBurst = await readBattle(page);
    expect(afterBurst?.phase).toBe("burstResult");
    expect(afterBurst?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
    await expect(page.locator(".battle-whack")).toBeHidden();

    // Continue calming Mr. Pip until calm >= 80 (>= 50% of 160) -> Boss Phase-2 activates!
    for (let round = 0; round < 10; round += 1) {
      await advanceUntil(
        page,
        (battle) =>
          battle === null ||
          (battle.phase === "command" && battle.revealed >= battle.message.length),
      );
      const cur = await readBattle(page);
      if (cur === null) break;
      const pipCalm = cur.foes?.[0]?.calm ?? cur.calm;
      if (cur.phase === "command" && cur.targetIndex === 0 && pipCalm >= 80 && pipCalm < 160) {
        break;
      }
      if (cur.phase === "command") {
        await tapKey(page, "Enter");
      }
    }

    const phase2Battle = await readBattle(page);
    const pipCalm = phase2Battle?.foes?.[0]?.calm ?? phase2Battle?.calm ?? 0;
    expect(pipCalm).toBeGreaterThanOrEqual(80);
    expect(pipCalm).toBeLessThan(160);

    const banner = page.locator(".battle-phase2-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Jackpot Fever!");
    await expect(banner).toContainText(
      "Bonus round! Mr. Pip's ticket slots light up in neon gold!",
    );
    await captureReviewJpeg(page, testInfo, "e7-boss-phase2-pip.jpg");
  },
);
