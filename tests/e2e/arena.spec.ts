import { expect, test, type Page } from "@playwright/test";
import {
  besideGull, hold, loadSave, playFight, readBattle, readState, readTurn, ready, start, step, tap,
} from "./helpers";

async function walkInto(page: Page, critter: string): Promise<void> {
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40 && (await readBattle(page)) === null; i += 1) await step(page, 6);
  await page.keyboard.up("ArrowRight");
  await step(page, 1);
  expect((await readBattle(page))?.critterId).toBe(critter);
}

async function meetFrog(page: Page): Promise<void> {
  await start(page, "new-game");
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await walkInto(page, "fountain-frog");
}

const place = (page: Page) => page.evaluate(() => window.__play3d?.fight()?.x);

async function until(page: Page, phase: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if ((await readTurn(page))?.phase === phase) return;
    await step(page, 6);
  }
  throw new Error(`Never reached ${phase}`);
}

test("a fight waits for Fae, then picking commands and hopping wins it @smoke", async ({
  page,
}) => {
  await meetFrog(page);
  await expect(page.locator(".arena-foe")).toBeVisible();
  await expect(page.locator(".guide")).toBeHidden();
  await expect(page.locator(".turn-menu")).toBeVisible();
  const from = await place(page);
  await step(page, 600);
  expect((await readTurn(page))?.phase).toBe("choose");
  // Arrows move down the list here; they do not walk her.
  await tap(page, "ArrowDown");
  expect((await readTurn(page))?.selected).toBe(1);
  await tap(page, "ArrowUp");
  expect(await place(page)).toBe(from);
  await tap(page, "Space");
  expect((await readTurn(page))?.phase).toBe("act");
  await expect(page.locator(".turn-menu")).toBeHidden();
  await until(page, "dodge");
  await hold(page, "ArrowLeft", 12);
  expect(await place(page)).not.toBe(from);

  expect(await playFight(page)).toBe("reward");
  await step(page, 60);
  await expect(page.locator(".battle-reward")).toBeVisible();
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1) await tap(page, "Space", 20);
  expect(await readBattle(page)).toBeNull();
  await expect(page.locator(".turn-menu")).toBeHidden();
  expect((await readState(page)).critters["fountain-frog"]).toBe("calm");
});

test("hearts carry from the world into a fight and back out of it", async ({ page }) => {
  await start(page, "new-game");
  // Far enough along that the frog brings no new level, which would heal her.
  await loadSave(page, "breakfast", {
    area: "plaza", player: { x: 870, y: 820 }, life: 3, xp: 600,
  });
  await walkInto(page, "fountain-frog");
  const hearts = () => page.evaluate(() => window.__play3d?.fight()?.hearts);
  await expect.poll(hearts).toBe(3);
  // One ring is taken on purpose, then the rest are hopped.
  await until(page, "choose");
  await step(page, 30);
  await tap(page, "Space");
  await until(page, "dodge");
  await until(page, "choose");
  expect(await hearts()).toBe(2);
  expect(await playFight(page)).toBe("reward");
  const kept = (await readBattle(page))?.partyVitals?.["fae"]?.life;
  expect(kept).toBeLessThanOrEqual(3);
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1) await tap(page, "Space", 20);
  expect((await readState(page)).life).toBe(kept);
});

test("a new level is the one thing after a fight that heals", async ({ page }) => {
  await start(page, "new-game");
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 }, life: 3 });
  const { xp } = await readState(page);
  await walkInto(page, "fountain-frog");
  expect(await playFight(page)).toBe("reward");
  for (let i = 0; i < 20 && (await readBattle(page)) !== null; i += 1) await tap(page, "Space", 20);
  const won = await readState(page);
  expect(won.xp).toBeGreaterThan(xp);
  expect(won.life, "no life is stored while she is whole").toBeUndefined();
});

test("standing in every ring loses, and the rest card hands back the game", async ({ page }) => {
  await start(page, "new-game");
  await besideGull(page);
  await walkInto(page, "gull");
  expect(await playFight(page, { hops: false })).toBe("rest");
  // The dark closes round her as she spins and drops, and only then is there a card to read.
  const night = page.locator(".stage-night");
  await step(page, 60);
  await expect(night).toHaveCSS("opacity", "1");
  await expect(page.locator(".battle-defeat")).toBeHidden();
  await step(page, 180);
  await expect(page.locator(".battle-defeat")).toContainText("Star Chorus costs a full star");
  await page.keyboard.press("Enter");
  await step(page, 4);
  expect((await readState(page)).battle).toBeNull();
  expect((await readState(page)).critters.gull).not.toBe("calm");
  await expect(night).toHaveCSS("opacity", "0");
});

test("songs open in a second list, the lasso buys a turn, and a song spends a star", async ({
  page,
}) => {
  await page.goto("./?no-render&touch=0&qa=squirrel&foe=lifeguard");
  await ready(page);
  for (let i = 0; i < 40 && (await readTurn(page)) === null; i += 1) await step(page, 6);
  expect((await readBattle(page))?.critterId).toBe("lifeguard");
  const lists = page.locator(".turn-list");
  await step(page, 30);
  // The second list opens to the right and shuts again without spending the turn.
  await tap(page, "ArrowDown");
  await tap(page, "ArrowRight");
  await expect(lists).toHaveCount(2);
  const [first, second] = [await lists.first().boundingBox(), await lists.last().boundingBox()];
  expect(second?.x ?? 0).toBeGreaterThanOrEqual((first?.x ?? 0) + (first?.width ?? 0));
  // No star yet: it can be read, not sung.
  await tap(page, "Space");
  expect((await readTurn(page))?.phase).toBe("choose");
  await tap(page, "x");
  await expect(lists).toHaveCount(1);
  await page.locator('.turn-row[data-choice="songs"]').click();
  await step(page, 2);
  await expect(lists).toHaveCount(2);
  await page.locator('.turn-row[data-choice="lasso"]').click();
  await step(page, 2);
  expect((await readTurn(page))?.phase).toBe("act");
  // It is held fast, so she goes again.
  await until(page, "choose");
  expect((await readTurn(page))?.round).toBe(2);
  expect(await page.evaluate(() => window.__play3d?.fight()?.pulses.length)).toBe(0);

  const stars = () => page.evaluate(() => window.__play3d?.fight()?.charge ?? 0);
  for (let round = 0; round < 4 && await stars() < 1; round += 1) {
    await step(page, 30); await tap(page, "j"); await until(page, "choose");
  }
  await step(page, 30);
  const before = await stars();
  await tap(page, "ArrowDown"); await tap(page, "Space"); await tap(page, "Space", 6);
  expect((await readTurn(page))?.choice?.id).toBe("star-chorus");
  expect(await stars()).toBeLessThan(before);
});
