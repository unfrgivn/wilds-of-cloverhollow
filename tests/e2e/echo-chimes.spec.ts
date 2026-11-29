import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const VALID_GRADES = ["great", "good", "miss"] as const;

async function resetHills(page: Page, seed: number): Promise<void> {
  await page.evaluate(async (nextSeed) => {
    const hook = window.__cloverhollow;
    if (hook === undefined) throw new Error("hook unavailable");
    await hook.reset({ seed: nextSeed, fixture: "hills-calm" });
  }, seed);
}

async function enterLambBattle(page: Page, seed: number): Promise<void> {
  await resetHills(page, seed);
  for (let tries = 0; tries < 5 && (await readBattle(page)) === null; tries += 1) {
    const lamb = (await readState(page)).wild.find((critter) => critter.kind === "lamb");
    if (lamb === undefined) throw new Error("no lamb spawned in hills");
    await walk(page, "y", lamb.y);
    if ((await readBattle(page)) !== null) break;
    await walk(page, "x", lamb.x);
  }
  await expect.poll(async () => (await readBattle(page))?.critterId).toBe("lamb");
}

async function advanceToLambBurstResult(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const battle = await readBattle(page);
    expect(battle?.phase).not.toBe("check");
    if (battle?.phase === "burstResult") return;
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
    await step(page, 1);
  }
  throw new Error("did not reach lamb burstResult");
}

test(
  "real keys: Bouncy Lamb burst resolves directly via PR #60 RNG without Echo Chimes overlay",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await enterLambBattle(page, 8);
    await advanceToLambBurstResult(page);

    const done = await readBattle(page);
    expect(done?.phase).toBe("burstResult");
    expect(done?.check).toBeNull();
    expect(VALID_GRADES).toContain(done?.lastGrade);
    await expect(page.locator(".battle-echo")).toBeHidden();
    await expect(page.locator(".battle-check-hint")).toBeHidden();
  },
);

test(
  "phone touch: Bouncy Lamb battle resolves via direct command tap & PR #60 RNG",
  async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      deviceScaleFactor: 2,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await enterLambBattle(page, 8);

    await expect(page.locator(".touch-stick")).toBeHidden();
    await expect(page.locator(".touch-confirm")).toHaveCount(0);

    // Advance intro with direct dialogue taps to command phase, then tap Soothe.
    const dialogue = page.locator(".sticker-dialogue");
    for (let i = 0; i < 16; i += 1) {
      const cur = await readBattle(page);
      if (cur?.phase === "command" && cur.revealed >= cur.message.length) break;
      await dialogue.tap();
      await step(page, 4);
    }
    expect((await readBattle(page))?.phase).toBe("command");

    await page.locator(".battle-command").first().tap();
    await step(page, 2);
    const afterCmd = await readBattle(page);
    expect(afterCmd?.phase).toBe("result");
    expect(afterCmd?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterCmd?.lastGrade);

    for (let i = 0; i < 20; i += 1) {
      const cur = await readBattle(page);
      expect(cur?.phase).not.toBe("check");
      if (cur?.phase === "burstResult") break;
      await dialogue.tap();
      await step(page, 4);
    }
    const done = await readBattle(page);
    expect(done?.phase).toBe("burstResult");
    expect(done?.check).toBeNull();
    expect(VALID_GRADES).toContain(done?.lastGrade);
    await expect(page.locator(".battle-echo")).toBeHidden();
    await context.close();
  },
);
