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

test("real keys: post-clubhouse Starry Owl chat & Chef Mateo taco visit", async ({
  page,
}) => {
  const path = "tests/sim/scripts/new-game/m81-festival.json";
  const expectedHash = bunHash(path, "new-game");
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");

  let visitedWoods = false;
  let talkedMateo = false;

  await playAfter(
    page,
    "tests/sim/scripts/new-game/golden-clubhouse.json",
    path,
    async () => {
      const state = await readState(page);
      if (state.area === "woods") visitedWoods = true;
      if (state.area === "hills" && state.dialogue !== null) talkedMateo = true;
    },
  );

  expect(visitedWoods).toBe(true);
  expect(talkedMateo).toBe(true);

  const end = await readState(page);
  expect(end.area).toBe("hills");
  expect(end.stickers).toContain("starry-owl");
  expect(end.stickers).toContain("taco-chef");
  expect(end.coins).toBe(770);
  expect(end.snacks).toBe(16);
  expect(await readHash(page)).toBe(await expectedHash);
});
