import { expect, test, type Page } from "@playwright/test";
import {
  bunFindReplayTick,
  longFlowTimeout,
  openHarness,
  queueScript,
  readBattle,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

// Seed 14 on plaza-party deterministically rolls GREAT on Turn 1 Soothe (sparkle 1),
// Burst 1 (sparkle 2), and Burst 3 (sparkle 3 ready on Turn 4), then GREAT on Together!
const SPARKLE_SEED = 14;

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

async function advanceUntil(
  page: Page,
  predicate: (battle: Awaited<ReturnType<typeof readBattle>>) => boolean,
): Promise<void> {
  for (let count = 0; count < 40; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ] as const)
    await hold(page, key, ticks);
  await advanceUntil(
    page,
    (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
  );
}

async function soundCuesSince(page: Page, tick: number): Promise<string[]> {
  return page.evaluate((since) =>
    (window.__cloverhollow?.sound.log() ?? [])
      .filter((entry) => entry.tick > since)
      .map((entry) => entry.cue),
  tick);
}

async function chargeSparkleToFull(page: Page): Promise<void> {
  let sawOne = false;
  let sawTwo = false;
  for (let count = 0; count < 120; count += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended before sparkle charged");
    expect(battle.phase).not.toBe("check");
    expect(battle.check).toBeNull();
    if (!sawOne && battle.sparkle === 1) {
      sawOne = true;
      await expect(page.locator(".battle-sparkle-pill")).toBeVisible();
      await expect(page.locator(".battle-sparkle-pill"))
        .toHaveAttribute("aria-label", "Sparkle 1 of 3");
    }
    if (!sawTwo && battle.sparkle === 2 && battle.phase === "command" &&
        battle.revealed >= battle.message.length) {
      sawTwo = true;
      await expect(page.locator(".battle-sparkle-pill"))
        .toHaveAttribute("aria-label", "Sparkle 2 of 3");
    }
    if (battle.sparkle === 3 && battle.phase === "command" &&
        battle.revealed >= battle.message.length) {
      expect(sawOne).toBe(true);
      expect(sawTwo).toBe(true);
      return;
    }
    await tapKey(page, "Enter");
  }
  throw new Error("timed out charging 3 sparkle stars");
}

test("real keys: charge 3 sparkle stars and unleash Together! finisher", {
  tag: "@smoke",
}, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "plaza-party", SPARKLE_SEED);
  const startState = await readState(page);
  const startMaddieXp = startState.party.find((m) => m.id === "maddie")?.xp ?? 0;
  const startSueXp = startState.party.find((m) => m.id === "sue")?.xp ?? 0;

  await walkToFrogCommand(page);
  await chargeSparkleToFull(page);

  await expect(page.locator(".battle-sparkle-pill")).toBeHidden();
  const togetherBtn = page.locator(".battle-together-btn");
  await expect(togetherBtn).toBeVisible();
  await expect(togetherBtn).toContainText("Together!");
  await expect(page).toHaveScreenshot("battle-together-ready-1280.png");
  await page.setViewportSize({ width: 874, height: 402 });
  await expect(page).toHaveScreenshot("battle-together-ready-874.png");
  await page.setViewportSize({ width: 1280, height: 720 });

  const tickBefore = (await readState(page)).tick;
  await page.keyboard.down("x");
  await step(page, 1);
  await page.keyboard.up("x");

  const result = await readBattle(page);
  expect(result?.phase).toBe("result");
  expect(result?.command).toBe("together");
  expect(result?.sparkle).toBeUndefined();
  expect(result?.check).toBeNull();
  expect(result?.lastGrade).toBe("great");
  expect(result?.calm).toBe(100);
  expect(result?.message).toBe(
    "Fae and her friends shine together in a dazzling watercolor swirl!",
  );
  expect(await soundCuesSince(page, tickBefore)).toContain("battle-together");
  await expect(page.locator(".battle-popup")).toContainText(["GREAT! ★"]);
  await expect(page.locator(".battle-chain")).toBeHidden();

  // Advance through soothed -> reward -> overworld and verify XP sharing.
  await advanceUntil(page, (battle) => battle === null);
  const endState = await readState(page);
  expect(endState.party.find((m) => m.id === "maddie")?.xp ?? 0).toBeGreaterThan(startMaddieXp);
  expect(endState.party.find((m) => m.id === "sue")?.xp ?? 0).toBeGreaterThan(startSueXp);
});

test("clicking the Together! sticker button launches the finisher on touch phone", {
  tag: "@smoke",
}, async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 874, height: 402 },
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza-party", SPARKLE_SEED);
    await walkToFrogCommand(page);
    await chargeSparkleToFull(page);

    const togetherBtn = page.locator(".battle-together-btn");
    await expect(togetherBtn).toBeVisible();
    await togetherBtn.click();
    await step(page, 1);
    const launched = await readBattle(page);
    expect(launched?.phase).toBe("result");
    expect(launched?.command).toBe("together");
    expect(launched?.check).toBeNull();
    expect(launched?.lastGrade).toBe("great");
    expect(launched?.calm).toBe(100);
  } finally {
    await context.close();
  }
});

const fluteScript = "tests/sim/scripts/new-game/golden-flute.json";

test("real keys: Flute Friends assist in battle via F key", {
  tag: "@smoke",
}, async ({ page }) => {
  const fluteBattleMenuTick = bunFindReplayTick(fluteScript, "new-game", "flute-command");
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");
  const upTo: ReturnType<typeof recording> = [];
  let ticks = 0;
  for (const segment of recording(fluteScript)) {
    if (ticks >= fluteBattleMenuTick) break;
    const take = Math.min(segment.ticks, fluteBattleMenuTick - ticks);
    upTo.push({ frame: segment.frame, ticks: take });
    ticks += take;
  }
  await queueScript(page, upTo);
  await step(page, fluteBattleMenuTick);

  const before = await readBattle(page);
  expect(before?.phase).toBe("command");
  const calmBefore = before?.calm ?? -1;
  expect(calmBefore).toBeGreaterThanOrEqual(0);
  expect(calmBefore).toBeLessThan(75);
  expect(before?.fluteUsed).toBeUndefined();
  const fluteBtn = page.locator(".battle-flute-btn");
  await expect(fluteBtn).toBeVisible();
  await expect(fluteBtn).toContainText("Pond Pup");
  await expect(page).toHaveScreenshot("battle-flute-ready-1280.png");

  const tickBefore = (await readState(page)).tick;
  await tapKey(page, "f");
  const called = await readBattle(page);
  expect(called?.phase).toBe("command");
  expect(called?.fluteUsed).toBe(true);
  // Flute Friends base +25 calm scales up with Fae's level/flute tier in PR #68's 4-Act pacing.
  expect(called?.calm ?? 0).toBeGreaterThanOrEqual(calmBefore + 25);
  expect(called?.calm ?? 0).toBeLessThanOrEqual(calmBefore + 40);
  expect(called?.message).toBe(
    "Fae plays her flute! Pond Pup dashes in with a happy bark, calming the air!",
  );
  expect(await soundCuesSince(page, tickBefore)).toContain("flute");
  await expect(fluteBtn).toBeHidden();

  // Let the message finish revealing and capture the battle HUD after the assist.
  await step(page, 140);
  await expect(page).toHaveScreenshot("battle-flute-called-1280.png");
});
