import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ] as const) {
    await hold(page, key, ticks);
  }
  for (let count = 0; count < 25; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing to Plaza Frog battle command menu");
}

function parseGreatPercent(text: string): number {
  const match = /Great (\d+)% · Miss (\d+)% · Dodge (\d+)%/.exec(text);
  if (match?.[1] === undefined) {
    throw new Error(`Expected live odds format, got "${text}"`);
  }
  return Number(match[1]);
}

test.describe(
  "Milestone 310: Live Seeded-RNG Battle Peek Odds & Post-PR-#60 Copy",
  () => {
    test(
      "shows live RNG odds in Peek, boosts live with Pins & Gentle, and modernizes Cast copy",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza-party");
        await walkToFrogCommand(page);

        const peekCard = page.locator(".battle-peek-card");
        const oddsRow = peekCard.locator(".battle-peek-row.is-odds");
        const oddsText = oddsRow.locator(".battle-peek-odds-text");

        // Open Battle Field Guide Peek (KeyI) and verify live base odds.
        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        await expect(oddsRow).toBeVisible();
        await expect(oddsRow.locator(".battle-peek-label")).toHaveText("ODDS");
        const baseOdds = (await oddsText.textContent()) ?? "";
        expect(baseOdds).toBe("Great 20% · Miss 5% · Dodge 28%");
        const baseGreat = parseGreatPercent(baseOdds);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m310-battle-peek-odds-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Toggle Gentle Timing live -> displayed Great % & Dodge % climb immediately!
        await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(true));
        await step(page, 1);
        const gentleOdds = (await oddsText.textContent()) ?? "";
        expect(gentleOdds).toBe("Great 30% · Miss 2% · Dodge 39%");
        expect(parseGreatPercent(gentleOdds)).toBeGreaterThan(baseGreat);
        await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(false));
        await step(page, 1);
        await expect(oddsText).toHaveText("Great 20% · Miss 5% · Dodge 28%");

        // Close Peek and advance past Fae's turn to Sue's turn highlighting Cast.
        await page.keyboard.press("Escape");
        await expect(peekCard).toBeHidden();
        await hold(page, "ArrowDown", 1);
        await step(page, 1);
        await tapKey(page, "Enter");
        for (let count = 0; count < 80; count += 1) {
          const current = await readBattle(page);
          if (
            current?.phase === "command" &&
            current.actorIndex === 1 &&
            current.revealed >= current.message.length
          ) {
            break;
          }
          await tapKey(page, "Enter");
        }
        await expect(page.locator(".battle-turn-header")).toHaveText("SUE'S TURN");
        const subtitle = page.locator(".sticker-subtitle");
        await expect(subtitle).toContainText(
          "Sue casts a sparkling lure to soothe the critter.",
        );
        await expect(subtitle).not.toContainText("Hold to charge");

        // Reset, equip starter Charm Pin (Steady Star) in Journal, re-enter battle,
        // and confirm live ODDS reflect the equipped Charm Pin upward!
        await resetPaused(page, "plaza-party");
        await page.keyboard.press("j");
        await step(page, 2);
        await page.keyboard.press("b");
        await step(page, 2);
        const equipSteady = page.locator(
          '.journal-pin-card[data-badge="steady-star"] [data-pin-action="equip"]',
        );
        await expect(equipSteady).toBeVisible();
        await equipSteady.click();
        await step(page, 2);
        await page.keyboard.press("Escape");
        await step(page, 2);
        await page.keyboard.press("Escape");
        await step(page, 2);

        await walkToFrogCommand(page);
        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        await expect(oddsRow).toBeVisible();
        const pinnedOdds = (await oddsText.textContent()) ?? "";
        expect(pinnedOdds).toBe("Great 26% · Miss 3% · Dodge 35%");
        expect(parseGreatPercent(pinnedOdds)).toBeGreaterThan(baseGreat);

        expect(errors).toEqual([]);
      },
    );
  },
);
