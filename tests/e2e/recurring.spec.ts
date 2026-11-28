import { expect, test, type Page } from "@playwright/test";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  playWithKeys,
  queueScript,
  readBattle,
  readHash,
  readState,
  recording,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

// Milestone 28 + town-safety rule: recurring critters, with real keys. The
// recorded run (`tools/sim/record-recurring.ts`) is played as key presses:
// an early-chaos pup in Meadow Park is calmed (its sticker and 8 coins), Fae
// steps out to Town Plaza and back (both cleared towns stay safe with zero
// wild critters), then heads into open-world Clover Hills where recurring
// critters keep rolling fresh on every visit. Calming 4 raccoons pays 8 coins
// each time (sticker card on the first calm only), and the fourth remembers
// Fae and calms on touch. The end state must hash the same as Bun's replay.

test.describe.configure({ timeout: longFlowTimeout });

// Only what the watcher reads; the whole state is too heavy to fetch often.
async function probe(page: Page): Promise<{
  area: string;
  fading: boolean;
  wildCount: number;
  pup: string | null;
  raccoon: string | null;
  raccoonHome: { x: number; y: number } | null;
  battle: { critterId: string; phase: string; message: string; shown: boolean } | null;
}> {
  return page.evaluate(() => {
    const state = window.__cloverhollow?.getState();
    if (state === undefined) throw new Error("hook unavailable");
    const battle = state.battle;
    const pup = state.wild.find((critter) => critter.kind === "pup");
    const raccoon = state.wild.find((critter) => critter.kind === "raccoon");
    return {
      area: state.area,
      fading: state.transition !== null,
      wildCount: state.wild.length,
      pup: pup?.mood ?? null,
      raccoon: raccoon?.mood ?? null,
      raccoonHome: raccoon?.home === undefined ? null : { x: raccoon.home.x, y: raccoon.home.y },
      battle: battle === null ? null : {
        critterId: battle.critterId,
        phase: battle.phase,
        message: battle.message,
        shown: battle.revealed >= battle.message.length,
      },
    };
  });
}

test("real keys: cleared towns stay safe while open-world critters respawn and become old friends",
  async ({ page }) => {
    const path = "tests/sim/scripts/park/recurring.json";
    const expectedHash = bunHash(path, "park");
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "park");
    const rewards: string[] = [];
    const pupStates: string[] = [];
    const raccoonHomes: { x: number; y: number }[] = [];
    let battles = 0;
    let inBattle = false;
    let rewarded = 0;
    let friend = false;
    let sawSafeClearedPark = false;
    let leftParkToPlaza = false;
    await playWithKeys(page, recording(path), 10, async () => {
      const state = await probe(page);
      const seenPup = `${state.area}: ${state.pup ?? "no"} pup`;
      if (!state.fading && pupStates.at(-1) !== seenPup) pupStates.push(seenPup);
      if (state.area === "plaza") {
        leftParkToPlaza = true;
        expect(state.wildCount).toBe(0);
      }
      if (leftParkToPlaza && state.area === "park" && !state.fading) {
        expect(state.wildCount).toBe(0);
        sawSafeClearedPark = true;
      }
      if (
        !state.fading &&
        state.area === "hills" &&
        state.raccoon === "chaos" &&
        state.raccoonHome !== null
      ) {
        const last = raccoonHomes.at(-1);
        if (
          last === undefined ||
          Math.hypot(last.x - state.raccoonHome.x, last.y - state.raccoonHome.y) > 1
        ) {
          raccoonHomes.push(state.raccoonHome);
        }
      }
      const battle = state.battle;
      if (battle !== null && !inBattle) battles += 1;
      inBattle = battle !== null;
      if (battle?.phase === "soothed" && battle.shown && battles === 5 && !friend) {
        friend = true;
        await expect(page.locator(".sticker-text-revealed"))
          .toHaveText("The Sneaky Raccoon remembers Fae and calms right down!");
      }
      if (battle?.phase === "reward" && battle.shown && rewarded !== battles) {
        rewarded = battles;
        rewards.push(battle.message);
        const card = page.locator(".battle-reward");
        if (rewards.length <= 2) await expect(card).toBeVisible();
        else {
          await expect(card, "no new sticker, so no card").toBeHidden();
          await expect(page.locator(".sticker-text-revealed")).toHaveText("+8 coins, +30 XP!");
        }
      }
    });
    expect({ sawSafeClearedPark, friend, battles }).toEqual({
      sawSafeClearedPark: true,
      friend: true,
      battles: 5,
    });
    expect(pupStates.slice(0, 4)).toEqual([
      "park: chaos pup",
      "park: calm pup",
      "plaza: no pup",
      "park: no pup",
    ]);
    expect(raccoonHomes.length).toBeGreaterThanOrEqual(4);
    const distinctHomes = new Set(
      raccoonHomes.map((h) => `${Math.round(h.x)},${Math.round(h.y)}`),
    );
    expect(distinctHomes.size).toBeGreaterThanOrEqual(3);
    expect(rewards).toEqual([
      "New sticker: Pond Pup! +8 coins, +20 XP!",
      "New sticker: Ringtail Raccoon! +8 coins, +30 XP!",
      "+8 coins, +30 XP!",
      "+8 coins, +30 XP!",
      "+8 coins, +30 XP!",
    ]);
    const end = await readState(page);
    expect({ coins: end.coins, stickers: end.stickers, calms: end.calms }).toEqual({
      coins: 40,
      stickers: ["pond-pup", "ringtail-raccoon"],
      calms: { pup: 1, raccoon: 4 },
    });
    expect(await readHash(page)).toBe(await expectedHash);
  });

test("Town Plaza stays safe after the fountain frog is calm while Pouncy Cat roams early park",
  async ({ page }) => {
    const frogWin = "tests/sim/scripts/plaza/frog-win.json";
    const segments = recording(frogWin);
    const totalTicks = segments.reduce((sum, seg) => sum + seg.ticks, 0);
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");
    await queueScript(page, segments);
    await step(page, totalTicks);
    expect((await readState(page)).critters["fountain-frog"]).toBe("calm");

    const press = async (key = "z"): Promise<void> => {
      await page.keyboard.down(key);
      await step(page, 1);
      await page.keyboard.up(key);
      await step(page, 1);
    };
    const escapeBattle = async (): Promise<void> => {
      for (let i = 0; i < 40; i += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        if (battle.phase === "check" && battle.check !== null) await playBattleCheck(page);
        else if (battle.phase === "command" && battle.revealed >= battle.message.length) {
          await press("ArrowUp");
          await press("z");
        } else await press("z");
      }
    };
    const enterParkFromPlaza = async (): Promise<void> => {
      await walk(page, "y", 930);
      await walk(page, "x", 1470);
      await page.keyboard.down("ArrowDown");
      await step(page, 30);
      await page.keyboard.up("ArrowDown");
      await step(page, 40);
      expect((await readState(page)).area).toBe("park");
    };
    const returnPlazaFromPark = async (): Promise<void> => {
      await walk(page, "y", 910);
      if ((await readBattle(page)) !== null) await escapeBattle();
      await walk(page, "x", 200);
      if ((await readBattle(page)) !== null) await escapeBattle();
      await page.keyboard.down("ArrowDown");
      await step(page, 40);
      await page.keyboard.up("ArrowDown");
      await step(page, 40);
      const plazaState = await readState(page);
      expect(plazaState.area).toBe("plaza");
      expect(plazaState.wild).toEqual([]);
    };

    let catFound = false;
    for (let visit = 0; visit < 10; visit += 1) {
      await enterParkFromPlaza();
      if ((await readState(page)).wild.some((c) => c.kind === "cat" && c.mood === "chaos")) {
        catFound = true;
        break;
      }
      await returnPlazaFromPark();
    }
    expect(catFound).toBe(true);

    for (let tries = 0; tries < 6; tries += 1) {
      const battle = await readBattle(page);
      if (battle?.critterId === "cat") break;
      if (battle !== null) await escapeBattle();
      const cat = (await readState(page)).wild.find((c) => c.kind === "cat" && c.mood === "chaos");
      if (cat === undefined) throw new Error("cat disappeared from park");
      await walk(page, "y", cat.y);
      if ((await readBattle(page))?.critterId === "cat") break;
      await walk(page, "x", cat.x);
    }
    expect((await readState(page)).battle).toMatchObject({ critterId: "cat", phase: "intro" });
    for (let action = 0; action < 40; action += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
      if (battle?.phase === "check" && battle.check !== null) await playBattleCheck(page);
      else await press("z");
    }
    expect((await readState(page)).battle?.phase).toBe("command");
    expect((await renderInfo(page)).battle.critter).toEqual({ id: "cat", frame: "chaos_idle_01" });
    await expect(page.locator(".battle-meter-label").last())
      .toHaveText("LV 2 · POUNCY CAT", { useInnerText: true });
    // Escape and verify returning to Town Plaza remains completely safe.
    await escapeBattle();
    await returnPlazaFromPark();
  });

test("real keys: Meadow Park rolls varied walkable pup locations across repeated visits", {
  tag: "@smoke",
}, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "park");

  const homes: { x: number; y: number }[] = [];
  const recordPupHome = async (): Promise<void> => {
    const state = await readState(page);
    expect(state.area).toBe("park");
    const pup = state.wild.find((critter) => critter.den === 0);
    expect(pup?.kind).toBe("pup");
    expect(pup?.home).toBeDefined();
    if (pup?.home !== undefined) homes.push({ x: pup.home.x, y: pup.home.y });
  };

  await recordPupHome();
  for (let trip = 0; trip < 3; trip += 1) {
    // Exit park south-west into plaza, then step right back into park with real keys.
    await walk(page, "x", 200);
    await page.keyboard.down("ArrowDown");
    await step(page, 40);
    await page.keyboard.up("ArrowDown");
    await step(page, 40);
    expect((await readState(page)).area).toBe("plaza");
    await page.keyboard.down("ArrowDown");
    await step(page, 30);
    await page.keyboard.up("ArrowDown");
    await step(page, 40);
    await recordPupHome();
  }

  expect(homes).toHaveLength(4);
  const distinct = new Set(homes.map((h) => `${Math.round(h.x)},${Math.round(h.y)}`));
  expect(distinct.size).toBeGreaterThanOrEqual(3);
  expect(homes.some((h) => Math.hypot(h.x - 880, h.y - 600) > 100)).toBe(true);
});
