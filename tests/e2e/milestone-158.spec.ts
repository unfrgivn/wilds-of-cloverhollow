import { expect, test, type Page } from "@playwright/test";
import { serializeSave, setInkVariables } from "../../src/core";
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
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const VALID_GRADES = ["great", "good", "miss"] as const;
const fluteScript = "tests/sim/scripts/new-game/golden-flute.json";

async function replayTo(page: Page, path: string, targetTick: number): Promise<void> {
  const upTo: ReturnType<typeof recording> = [];
  let ticks = 0;
  for (const segment of recording(path)) {
    if (ticks >= targetTick) break;
    const take = Math.min(segment.ticks, targetTick - ticks);
    upTo.push({ frame: segment.frame, ticks: take });
    ticks += take;
  }
  await queueScript(page, upTo);
  await step(page, targetTick);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function pickPaused(page: Page, label: string): Promise<void> {
  await page.goto("./");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await page.keyboard.press("q");
  await step(page, 2);
  await page.locator(".qa-option", { hasText: label }).click();
  await step(page, 2);
  await expect(page.locator(".qa-badge")).toContainText(label);
}

async function continueFromSave(page: Page, encodedSave: string): Promise<void> {
  await page.evaluate((encoded) => {
    localStorage.setItem("CapacitorStorage.cloverhollow-save", encoded);
  }, encodedSave);
  await page.goto("./");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.keyboard.press("Enter");
  await expect
    .poll(() => page.evaluate(() => window.__cloverhollow?.boot.title()))
    .toBeNull();
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 2);
}

async function finishDialogue(page: Page): Promise<void> {
  for (let count = 0; count < 40; count += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) return;
    await tapKey(page, "Enter");
  }
  expect((await readState(page)).dialogue).toBeNull();
}

async function verifyRngTurnAndBurst(page: Page, checkSelector: string): Promise<void> {
  let sawResult = false;
  let sawBurstResult = false;
  for (let guard = 0; guard < 80; guard += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended before RNG burstResult");
    expect(battle.phase).not.toBe("check");
    expect(battle.check).toBeNull();
    if (battle.phase === "result") {
      sawResult = true;
      expect(VALID_GRADES).toContain(battle.lastGrade);
    }
    if (battle.phase === "burstResult") {
      sawBurstResult = true;
      expect(VALID_GRADES).toContain(battle.lastGrade);
      break;
    }
    await tapKey(page, "Enter");
  }
  expect(sawResult).toBe(true);
  expect(sawBurstResult).toBe(true);
  const overlay = page.locator(checkSelector);
  if ((await overlay.count()) > 0) await expect(overlay).toBeHidden();
}

test(
  "real keys: Rainbow Lasso arc, Soothed confetti, and Ms. Rowan RNG battle render cleanly",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Rainbow Lasso arc (R key during battle command phase).
    const fluteBattleMenuTick = bunFindReplayTick(fluteScript, "new-game", "lasso-steady-command");
    await resetPaused(page, "new-game");
    await replayTo(page, fluteScript, fluteBattleMenuTick);
    expect((await readBattle(page))?.phase).toBe("command");
    await expect(page.locator(".battle-lasso-btn")).toBeVisible();

    await tapKey(page, "r");
    const launched = await readBattle(page);
    expect(launched?.phase).toBe("command");
    expect(launched?.lassoUsed).toBe(true);
    expect(launched?.lassoSteady).toBe(true);
    expect(launched?.message.toLowerCase()).toContain("lasso");

    const remaining = Math.max(0, 12 - (launched?.phaseTicks ?? 0));
    if (remaining > 0) await step(page, remaining);
    const peak = await readBattle(page);
    expect(peak?.phase).toBe("command");
    expect(peak?.phaseTicks).toBe(12);

    // 2. Soothed victory confetti shower on Fountain Frog (leaving reward intact).
    await resetPaused(page, "plaza");
    for (const [key, ticks] of [
      ["ArrowDown", 25],
      ["ArrowLeft", 15],
      ["ArrowDown", 50],
      ["ArrowLeft", 35],
    ] as const) {
      await holdKey(page, key, ticks);
    }
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

    for (let action = 0; action < 120; action += 1) {
      const battle = await readBattle(page);
      if (battle === null) throw new Error("battle ended before soothed");
      expect(battle.phase).not.toBe("check");
      if (battle.phase === "soothed") break;
      await tapKey(page, "Enter");
    }

    const enteredSoothed = await readBattle(page);
    expect(enteredSoothed?.phase).toBe("soothed");
    if (enteredSoothed !== null && enteredSoothed.revealed < enteredSoothed.message.length) {
      await tapKey(page, "Enter");
    }
    const afterReveal = await readBattle(page);
    expect(afterReveal?.phase).toBe("soothed");
    const toPeak = Math.max(0, 12 - (afterReveal?.phaseTicks ?? 0));
    if (toPeak > 0) await step(page, toPeak);
    expect((await readBattle(page))?.phase).toBe("soothed");

    await tapKey(page, "Enter");
    expect((await readBattle(page))?.phase).toBe("reward");
    await expect(page.locator(".battle-reward")).toBeVisible();

    // 3. Ms. Rowan (East Hall) RNG battle resolves cleanly without interactive trace overlay.
    await resetPaused(page, "east-hall");
    const baseState = await readState(page);
    const withRowan = serializeSave({
      ...baseState,
      ink: setInkVariables(baseState.ink, { art_teacher_out: true }),
    });
    await continueFromSave(page, withRowan);
    await walk(page, "x", 920);
    await walk(page, "y", 540);
    await walk(page, "x", 1020);
    await walk(page, "y", 500);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

    await verifyRngTurnAndBurst(page, ".battle-trace");
    expect(errors).toEqual([]);
  },
);

test(
  "real keys: Lamb, Flappy Bluebird, and Starry Owl RNG battles render cleanly",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 4. Lamb in Clover Hills resolves via RNG without echo overlay.
    await resetPaused(page, "hills-calm", 8);
    for (let tries = 0; tries < 5 && (await readBattle(page)) === null; tries += 1) {
      const lamb = (await readState(page)).wild.find((critter) => critter.kind === "lamb");
      if (lamb === undefined) throw new Error("no lamb spawned in hills");
      await walk(page, "y", lamb.y);
      if ((await readBattle(page)) !== null) break;
      await walk(page, "x", lamb.x);
    }
    await expect.poll(async () => (await readBattle(page))?.critterId).toBe("lamb");
    await verifyRngTurnAndBurst(page, ".battle-echo");

    // 5. Flappy Bluebird in Bubblegum Bay resolves via RNG without lean overlay.
    await resetPaused(page, "bay");
    for (let tries = 0; tries < 5 && (await readBattle(page)) === null; tries += 1) {
      const bird = (await readState(page)).wild.find((critter) => critter.kind === "bluebird");
      if (bird === undefined) throw new Error("no bluebird spawned in bay");
      await walk(page, "y", bird.y);
      if ((await readBattle(page)) !== null) break;
      await walk(page, "x", bird.x);
    }
    await expect.poll(async () => (await readBattle(page))?.critterId).toBe("bluebird");
    await verifyRngTurnAndBurst(page, ".battle-lean");

    // 6. Starry Owl in Whispering Woods resolves via RNG without peekaboo overlay.
    await pickPaused(page, "The clubhouse fix-up");
    await walk(page, "x", 650);
    await walk(page, "y", 560);
    for (let i = 0; i < 60; i += 1) {
      const state = await readState(page);
      if (state.area === "woods" && state.transition === null) break;
      await step(page, 2);
    }
    expect((await readState(page)).area).toBe("woods");
    const runAwayIfIntercepted = async (): Promise<void> => {
      if ((await readBattle(page)) === null) return;
      for (let i = 0; i < 60; i += 1) {
        const battle = await readBattle(page);
        if (battle === null) return;
        if (battle.phase === "command") {
          await page.locator(".battle-command", { hasText: "Run" }).click();
          await step(page, 2);
        } else {
          await tapKey(page, "Enter");
        }
      }
    };
    for (let leg = 0; leg < 4; leg += 1) {
      await walk(page, "y", 930);
      await runAwayIfIntercepted();
      await walk(page, "x", 1400);
      await runAwayIfIntercepted();
      await walk(page, "y", 855);
      await runAwayIfIntercepted();
      await walk(page, "x", 1400);
      await runAwayIfIntercepted();
      await tapKey(page, "ArrowUp");
      if (await page.locator(".sticker-prompt").isVisible()) break;
    }
    await expect(page.locator(".sticker-prompt")).toBeVisible();
    await tapKey(page, "Enter");
    await finishDialogue(page);
    await walk(page, "x", 1470);
    await walk(page, "y", 680);
    await expect.poll(async () => (await readBattle(page))?.critterId).toBe("moon-owl");
    await verifyRngTurnAndBurst(page, ".battle-peekaboo");

    expect(errors).toEqual([]);
  },
);
