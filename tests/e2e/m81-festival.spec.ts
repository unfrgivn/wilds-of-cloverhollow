import { expect, test, type Page } from "@playwright/test";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playAfter,
  readHash,
  readState,
  resetPaused,
} from "./helpers";

// Milestone 81 (Starry Owl RNG battle & Chef Mateo Taco Truck Talk mini-boss),
// played with real keys on from golden-clubhouse.json: Starry Owl summoned at
// moon-perch in Whispering Woods and calmed via RNG battle, then Clover Hills
// taco-flyer -> Chef Mateo battle + 3 graded Talk knots + taco snack shop at
// 1280x720 and 874x402, matching Bun's exact deterministic state hash.
test.describe.configure({ timeout: longFlowTimeout });

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}-1280.png`);
  await page.setViewportSize({ width: 874, height: 402 });
  await expect(page).toHaveScreenshot(`${name}-874.png`);
  await page.setViewportSize({ width: 1280, height: 720 });
}

test("real keys: Starry Owl RNG battle & Chef Mateo Talk", async ({
  page,
}) => {
  const path = "tests/sim/scripts/new-game/m81-festival.json";
  const expectedHash = bunHash(path, "new-game");
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");

  const shot = new Set<string>();
  const owlPhases = new Set<string>();

  await playAfter(
    page,
    "tests/sim/scripts/new-game/golden-clubhouse.json",
    path,
    async () => {
      const state = await readState(page);
      const battle = state.battle;
      if (battle !== null) {
        expect(battle.phase).not.toBe("check");
        expect(battle.check).toBeNull();
        if (battle.critterId === "moon-owl") owlPhases.add(battle.phase);
      }
      if (
        !shot.has("mateo-talk") &&
        battle !== null &&
        battle.critterId === "taco-chef" &&
        battle.phase === "talk" &&
        battle.talk !== null &&
        battle.talk !== undefined &&
        battle.talk.choices.length === 3 &&
        battle.talk.revealed >= battle.talk.text.length
      ) {
        shot.add("mateo-talk");
        await expect(page.locator(".sticker-choice")).toHaveCount(3);
        await shoot(page, "m81-mateo-talk");
      }
    },
  );

  expect([...shot]).toEqual(["mateo-talk"]);
  expect(owlPhases.has("result")).toBe(true);
  expect(owlPhases.has("burstResult")).toBe(true);
  expect(owlPhases.has("soothed")).toBe(true);

  const end = await readState(page);
  expect(end.area).toBe("hills");
  expect(end.stickers).toContain("starry-owl");
  expect(end.stickers).toContain("taco-chef");
  expect(await readHash(page)).toBe(await expectedHash);
});
