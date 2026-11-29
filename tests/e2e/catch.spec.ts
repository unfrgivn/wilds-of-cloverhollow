import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playWithKeys,
  readBattle,
  recording,
  resetPaused,
  step,
} from "./helpers";

// Meadow Park Zoomie Pup encounter under RNG battles: walk into the pup with real
// arrow keys, execute commands, and verify burst -> burstResult resolves directly
// without interactive catch overlays.
const pupWalkSegments = recording("tests/sim/scripts/park/pup-win.json").slice(0, 9);
const VALID_GRADES = ["great", "good", "miss"] as const;

test.describe.configure({ timeout: longFlowTimeout });

async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function enterParkPupBattle(page: Page): Promise<void> {
  await resetPaused(page, "park");
  await playWithKeys(page, pupWalkSegments, 10, async () => {
    // Stop advancing once the Zoomie Pup touch circle opens battle.
  });
  const battle = await readBattle(page);
  expect(battle).not.toBeNull();
  expect(battle?.critterId).toBe("pup");
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
}

test(
  "real keys: Meadow Park pup encounter resolves attack and burst via RNG",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await enterParkPupBattle(page);

    // Advance intro -> command with real Enter presses.
    for (let count = 0; count < 20; count += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
      expect(battle?.phase).not.toBe("check");
      await pressEnter(page);
    }
    const atCommand = await readBattle(page);
    expect(atCommand?.phase).toBe("command");

    // Confirm Soothe -> direct command -> result with check === null and valid lastGrade.
    await pressEnter(page);
    const afterAttack = await readBattle(page);
    expect(afterAttack?.phase).toBe("result");
    expect(afterAttack?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterAttack?.lastGrade);

    // Advance to Zoomie Pup burst -> confirm -> direct burst -> burstResult with check === null.
    for (let count = 0; count < 20; count += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "burst" && battle.revealed >= battle.message.length) break;
      expect(battle?.phase).not.toBe("check");
      await pressEnter(page);
    }
    expect((await readBattle(page))?.phase).toBe("burst");
    await pressEnter(page);

    const afterBurst = await readBattle(page);
    expect(afterBurst?.phase).toBe("burstResult");
    expect(afterBurst?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
    await expect(page.locator(".battle-catch")).toBeHidden();
    await expect(page.locator(".battle-check-hint")).toBeHidden();
  },
);

test(
  "touch: Meadow Park pup RNG burst shows no interactive catch reach controls",
  async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await enterParkPupBattle(page);

      await expect(page.locator(".touch-confirm")).toHaveCount(0);
      await expect(page.locator(".touch-cancel")).toHaveCount(0);
      for (let count = 0; count < 40; count += 1) {
        const battle = await readBattle(page);
        expect(battle?.phase).not.toBe("check");
        expect(battle?.check).toBeNull();
        if (battle?.phase === "burstResult") break;
        await pressEnter(page);
      }

      const afterBurst = await readBattle(page);
      expect(afterBurst?.phase).toBe("burstResult");
      expect(afterBurst?.check).toBeNull();
      expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
      await expect(page.locator(".touch-reach")).toBeHidden();
      await expect(page.locator(".battle-check-hint")).toBeHidden();
    } finally {
      await context.close();
    }
  },
);
