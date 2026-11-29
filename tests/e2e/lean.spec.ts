import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
  walk,
} from "./helpers";

// Bubblegum Bay Flappy Bluebird encounter under RNG battles: walk into the
// bluebird with real arrow keys, execute commands, and verify burst ->
// burstResult resolves directly without interactive lean overlays.
const VALID_GRADES = ["great", "good", "miss"] as const;

test.describe.configure({ timeout: longFlowTimeout });

async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function enterBayBluebirdBattle(page: Page): Promise<void> {
  await resetPaused(page, "bay");
  for (let tries = 0; tries < 5 && (await readBattle(page)) === null; tries += 1) {
    const bird = (await readState(page)).wild.find(
      (critter) => critter.kind === "bluebird" && critter.mood === "chaos",
    );
    if (bird === undefined) throw new Error("no bluebird spawned in bay");
    await walk(page, "y", bird.y);
    if ((await readBattle(page)) !== null) break;
    await walk(page, "x", bird.x);
  }
  const battle = await readBattle(page);
  expect(battle).not.toBeNull();
  expect(battle?.critterId).toBe("bluebird");
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
}

test(
  "real keys: Bubblegum Bay bluebird encounter resolves attack and gust burst via RNG",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await enterBayBluebirdBattle(page);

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

    // Advance to Flappy Bluebird gust burst -> confirm -> direct burst -> burstResult.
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
    await expect(page.locator(".battle-lean")).toBeHidden();
    await expect(page.locator(".battle-check-hint")).toBeHidden();
  },
);

test(
  "touch: Bubblegum Bay bluebird RNG burst shows no interactive lean arrow controls",
  async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await enterBayBluebirdBattle(page);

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
      await expect(page.locator(".touch-lean")).toBeHidden();
      await expect(page.locator(".battle-check-hint")).toBeHidden();
    } finally {
      await context.close();
    }
  },
);
