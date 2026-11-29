import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readBattle, readState, resetPaused, step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const SHOT_DIR = "/private/var/folders/vh/53q4qxpx6jd37xysdw6ngzg40000gn/T/opencode";

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function stepUntilBattle(page: Page, heldKey?: string): Promise<void> {
  if (heldKey !== undefined) await page.keyboard.down(heldKey);
  try {
    for (let i = 0; i < 180; i += 1) {
      if ((await readBattle(page)) !== null) return;
      await step(page, 1);
    }
    throw new Error("battle did not start");
  } finally {
    if (heldKey !== undefined) await page.keyboard.up(heldKey);
  }
}

async function pressZ(page: Page): Promise<void> {
  await page.keyboard.down("KeyZ");
  await step(page, 1);
  await page.keyboard.up("KeyZ");
  await step(page, 1);
}

test.describe("directional sneak-up & enemy ambush encounters", () => {
  test("Fae sneaks up behind an unaware critter for a surprise big first hit (+45 calm)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "park", 6);
    await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

    // Walk up and right behind the unaware Zoomie Pup with real arrow keys.
    await holdKey(page, "ArrowUp", 35);
    await stepUntilBattle(page, "ArrowRight");

    const battle = await readBattle(page);
    expect(battle).toMatchObject({
      critterId: "pup",
      phase: "intro",
      turn: 1,
      calm: 45,
      ambush: "player",
      message: "Fae sneaks up behind the Zoomie Pup for a big surprise first hit!",
    });

    await expect(page.locator(".battle-popup")).toContainText(["SURPRISE HIT! ★", "+45 ★"]);
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "Fae sneaks up behind the Zoomie Pup for a big surprise first hit!",
    );

    // Step a few ticks into intro so the gold/mint starburst VFX expands nicely for capture.
    await step(page, 6);
    await page.screenshot({
      path: `${SHOT_DIR}/sneak-player.jpg`,
      type: "jpeg",
      quality: 90,
    });

    // Confirm intro with KeyZ -> opens Turn 1 command menu with 45 calm already banked.
    await pressZ(page);
    const turn1 = await readBattle(page);
    expect(turn1).toMatchObject({ phase: "command", turn: 1, calm: 45 });
  });

  test("an enemy sneaking up behind Fae triggers an ambush with Turn 0 bigBurst damage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "park", 6);
    await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

    // Step near the pup, then turn Fae's back to it with ArrowLeft and wait to be ambushed.
    await holdKey(page, "ArrowUp", 35);
    await holdKey(page, "ArrowRight", 30);
    await holdKey(page, "ArrowLeft", 1);
    await stepUntilBattle(page);

    const opened = await readBattle(page);
    expect(opened).toMatchObject({
      critterId: "pup",
      phase: "intro",
      turn: 0,
      calm: 0,
      ambush: "enemy",
      message: "The Zoomie Pup sneaks up behind Fae for a big surprise first hit!",
    });

    const lifeBefore = opened?.partyVitals?.fae?.life ?? opened?.energy ?? 0;
    await expect(page.locator(".battle-popup")).toContainText(["AMBUSHED! !"]);
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "The Zoomie Pup sneaks up behind Fae for a big surprise first hit!",
    );

    // Step a few ticks into intro so the coral/magenta ambush starburst VFX expands nicely.
    await step(page, 6);
    await page.screenshot({
      path: `${SHOT_DIR}/sneak-enemy.jpg`,
      type: "jpeg",
      quality: 90,
    });

    // Advance intro -> Turn 0 burst -> Turn 0 burstResult (guaranteed bigBurst hit) -> Turn 1.
    await pressZ(page);
    expect((await readBattle(page))?.phase).toBe("burst");
    expect((await readBattle(page))?.turn).toBe(0);

    await pressZ(page);
    const afterBurst = await readBattle(page);
    expect(afterBurst?.phase).toBe("burstResult");
    expect(afterBurst?.lastGrade).toBe("miss");
    const lifeAfter = afterBurst?.partyVitals?.fae?.life ?? afterBurst?.energy ?? lifeBefore;
    // Zoomie Pup bigBurst is 2 at Lv1 (guard 0), so Fae loses 2 life on the Turn 0 ambush hit.
    expect(lifeBefore - lifeAfter).toBe(2);

    await pressZ(page);
    const turn1 = await readBattle(page);
    expect(turn1).toMatchObject({ phase: "command", turn: 1 });
    const finalState = await readState(page);
    expect(finalState.battle?.turn).toBe(1);
  });
});
