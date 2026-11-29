import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readBattle, readState, resetPaused, step, walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function openQaFlutePaused(page: Page): Promise<void> {
  await page.goto("./?qa=flute");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 2);
}

async function walkParkToHills(page: Page): Promise<void> {
  await walk(page, "x", 1300);
  await walk(page, "y", 390);
  await page.keyboard.down("ArrowUp");
  for (let i = 0; i < 40; i += 1) {
    const state = await readState(page);
    if (state.area === "hills" && state.transition === null) break;
    await step(page, 2);
  }
  await page.keyboard.up("ArrowUp");
  expect((await readState(page)).area).toBe("hills");
}

async function walkNearWildCritter(page: Page, maxDist = 165, minDist = 85): Promise<void> {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) return;
    const target = state.wild.find((w) => w.mood === "chaos" && w.cooldownTicks <= 0);
    if (target === undefined) throw new Error("no active roaming chaos critter in area");
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxDist && dist >= minDist) return;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? dx > 0 ? "ArrowRight" : "ArrowLeft"
      : dy > 0 ? "ArrowDown" : "ArrowUp";
    const ticks = dist > 260 ? 18 : 6;
    await page.keyboard.down(key);
    await step(page, ticks);
    await page.keyboard.up(key);
  }
  throw new Error("could not walk into First-Strike range of roaming critter");
}

async function advanceUntilCommand(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle to command phase");
}

test.describe("Milestone 254: Status-Aware Battle Peek & Meter/Status WCAG Parity", () => {
  test(
    "exposes live role=meter vitals, descriptive Tangled pill aria-label, and Peek status row",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openQaFlutePaused(page);

      // Cleared Meadow Park is safe; step north into open-world Clover Hills for Lasso.
      await walkParkToHills(page);
      await walkNearWildCritter(page);
      await tapKey(page, "r");
      await advanceUntilCommand(page);

      const battle = await readBattle(page);
      expect(battle).not.toBeNull();
      expect(battle?.firstStrike).toBe("lasso");
      expect(battle?.statuses?.tangled).toBeGreaterThanOrEqual(2);

      // 1. Live Health/Energy/Magic role="meter" WCAG attributes match Fae's live vitals.
      const energyMeter = page.locator('.battle-energy-row[role="meter"]');
      const staminaMeter = page.locator('.battle-stamina-row[role="meter"]');
      const magicMeter = page.locator('.battle-magic-row[role="meter"]');
      await expect(energyMeter).toBeVisible();
      await expect(staminaMeter).toBeVisible();
      await expect(magicMeter).toBeVisible();

      const liveVitals = await page.evaluate(() => {
        const staminaRow = document.querySelector<HTMLElement>(".battle-stamina-row");
        const magicRow = document.querySelector<HTMLElement>(".battle-magic-row");
        const energyEl = document.querySelector<HTMLElement>(".battle-energy");
        return {
          energyAria: energyEl?.getAttribute("aria-label") ?? "",
          staminaAttr: staminaRow?.getAttribute("data-energy") ?? "",
          magicAttr: magicRow?.getAttribute("data-magic") ?? "",
        };
      });
      const vitalsMatch =
        /^([A-Za-z]+) Lv (\d+): Health (\d+) of (\d+), Energy (\d+) of (\d+), Magic (\d+) of (\d+)$/
          .exec(liveVitals.energyAria);
      expect(vitalsMatch).not.toBeNull();
      const expectedLife = vitalsMatch?.[3] ?? "";
      const expectedLifeMax = vitalsMatch?.[4] ?? "";
      const expectedStamina = vitalsMatch?.[5] ?? "";
      const expectedStaminaMax = vitalsMatch?.[6] ?? "";
      const expectedMagic = vitalsMatch?.[7] ?? "";
      const expectedMagicMax = vitalsMatch?.[8] ?? "";
      expect(Number(expectedLife)).toBe(battle?.energy);

      await expect(energyMeter).toHaveAttribute("aria-valuemin", "0");
      await expect(energyMeter).toHaveAttribute("aria-valuenow", expectedLife);
      await expect(energyMeter).toHaveAttribute("aria-valuemax", expectedLifeMax);
      await expect(energyMeter).toHaveAttribute(
        "aria-label",
        `Life ${expectedLife} of ${expectedLifeMax}`,
      );

      expect(liveVitals.staminaAttr).toBe(`${expectedStamina}/${expectedStaminaMax}`);
      await expect(staminaMeter).toHaveAttribute("aria-valuemin", "0");
      await expect(staminaMeter).toHaveAttribute("aria-valuenow", expectedStamina);
      await expect(staminaMeter).toHaveAttribute("aria-valuemax", expectedStaminaMax);
      await expect(staminaMeter).toHaveAttribute(
        "aria-label",
        `Energy ${expectedStamina} of ${expectedStaminaMax}`,
      );

      expect(liveVitals.magicAttr).toBe(`${expectedMagic}/${expectedMagicMax}`);
      await expect(magicMeter).toHaveAttribute("aria-valuemin", "0");
      await expect(magicMeter).toHaveAttribute("aria-valuenow", expectedMagic);
      await expect(magicMeter).toHaveAttribute("aria-valuemax", expectedMagicMax);
      await expect(magicMeter).toHaveAttribute(
        "aria-label",
        `Magic ${expectedMagic} of ${expectedMagicMax}`,
      );

      // 2. Tangled status pill exposes descriptive VoiceOver aria-label.
      const tangledPill = page.locator('.battle-status-pill[data-status="tangled"]');
      await expect(tangledPill).toBeVisible();
      const turns = battle?.statuses?.tangled ?? 2;
      await expect(tangledPill).toHaveAttribute(
        "aria-label",
        new RegExp(`^Tangled, ${turns} turns?: .+`),
      );

      // 3. Opening Battle Field Guide Peek (KeyI) reveals .battle-peek-status explaining Tangled.
      const peekCard = page.locator(".battle-peek-card");
      await expect(peekCard).toBeHidden();
      await page.keyboard.press("i");
      await expect(peekCard).toBeVisible();

      const statusRow = peekCard.locator(".battle-peek-status");
      await expect(statusRow).toBeVisible();
      await expect(statusRow).toContainText("STATUS");
      await expect(statusRow.locator(".battle-peek-status-text")).toContainText(
        `Tangled (${turns}t):`,
      );

      const noClip = await peekCard.evaluate(
        (node) => node.scrollWidth <= node.clientWidth + 1,
      );
      expect(noClip).toBe(true);

      await page.keyboard.press("Escape");
      await expect(peekCard).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "hides .battle-peek-status cleanly when no critter statuses are active (bay-duo)",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay-duo");
      await advanceUntilCommand(page);

      const energyMeter = page.locator('.battle-energy-row[role="meter"]');
      const magicMeter = page.locator('.battle-magic-row[role="meter"]');
      await expect(energyMeter).toBeVisible();
      await expect(magicMeter).toBeVisible();

      const peekCard = page.locator(".battle-peek-card");
      await page.keyboard.press("i");
      await expect(peekCard).toBeVisible();
      await expect(peekCard.locator(".battle-peek-status")).toBeHidden();
      await expect(peekCard.locator(".battle-peek-intent")).toBeVisible();

      expect(errors).toEqual([]);
    },
  );
});
