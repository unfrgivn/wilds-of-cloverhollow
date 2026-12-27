import { expect, test, type Page } from "@playwright/test";
import { loadSave, readBattle, readState, start, step, stepUntil } from "./helpers";

async function meetFrog(page: Page): Promise<void> {
  await start(page, "new-game");
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40 && (await readBattle(page)) === null; i += 1) await step(page, 6);
  await page.keyboard.up("ArrowRight");
  expect((await readBattle(page))?.critterId).toBe("fountain-frog");
}

test("singing and hopping wins a fight and calms the critter @smoke", async ({ page }) => {
  await meetFrog(page);
  await page.keyboard.down("j");
  for (let i = 0; i < 80; i += 1) {
    await stepUntil(page, "ring", 2400);
    const phase = (await readBattle(page))?.phase;
    if (phase === undefined || phase === "reward" || phase === "rest") break;
    await page.keyboard.down("Space");
    await step(page, 2);
    await page.keyboard.up("Space");
    await step(page, 4);
  }
  await page.keyboard.up("j");
  expect((await readBattle(page))?.phase).toBe("reward");
  await step(page, 60);
  await expect(page.locator(".battle-reward")).toBeVisible();
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1) {
    await page.keyboard.down("Space");
    await step(page, 2);
    await page.keyboard.up("Space");
    await step(page, 20);
  }
  expect(await readBattle(page)).toBeNull();
  expect((await readState(page)).critters["fountain-frog"]).toBe("calm");
});

test("standing in every ring loses, and the rest card hands back the game", async ({ page }) => {
  await meetFrog(page);
  await stepUntil(page, "fight-over", 6000, 30);
  expect((await readBattle(page))?.phase).toBe("rest");
  await step(page, 240); // The card waits for the dust to settle.
  const card = page.locator(".battle-defeat");
  await expect(card).toContainText("Keep moving");
  await page.keyboard.press("Enter");
  await step(page, 4);
  expect((await readState(page)).battle).toBeNull();
  expect((await readState(page)).critters["fountain-frog"]).not.toBe("calm");
});

test("the arena takes over from the overworld and pauses for the journal", async ({ page }) => {
  await meetFrog(page);
  await expect(page.locator(".arena-foe")).toBeVisible();
  await expect(page.locator(".guide")).toBeHidden();
  const from = await page.evaluate(() => window.__play3d?.fight()?.x);
  await page.keyboard.down("a");
  await step(page, 20);
  await page.keyboard.up("a");
  expect(await page.evaluate(() => window.__play3d?.fight()?.x)).not.toBe(from);
});
