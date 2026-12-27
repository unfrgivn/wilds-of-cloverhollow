import { expect, test, type Page } from "@playwright/test";
import { readBattle, ready, step, stepUntil, tap } from "./helpers";

const turn = (page: Page) => page.evaluate(() => window.__play3d?.turn()?.turns ?? null);

async function meet(page: Page, qa: string, foe: string): Promise<void> {
  await page.goto(`./?no-render&touch=0&qa=${qa}&fight=turns&foe=${foe}`);
  await ready(page);
  for (let i = 0; i < 40 && (await turn(page)) === null; i += 1) await step(page, 6);
  expect((await readBattle(page))?.critterId).toBe(foe);
}

async function until(page: Page, phase: string): Promise<boolean> {
  for (let i = 0; i < 200; i += 1) {
    const now = await turn(page);
    if (now === null) return false;
    if (now.phase === phase) return true;
    await step(page, 6);
  }
  throw new Error(`Never reached ${phase}`);
}

test("a fight in turns waits, then is won by picking commands and hopping", async ({ page }) => {
  await meet(page, "fountain-frog", "fountain-frog");
  await expect(page.locator(".turn-menu")).toBeVisible();
  const at = () => page.evaluate(() => window.__play3d?.fight()?.x);
  const from = await at();
  await step(page, 600);
  expect((await turn(page))?.phase).toBe("choose");
  // Arrows move down the list here; they do not walk her.
  await tap(page, "ArrowDown");
  expect((await turn(page))?.selected).toBe(1);
  await tap(page, "ArrowUp");
  expect(await at()).toBe(from);
  let walked = false;
  for (let round = 0; round < 12 && await until(page, "choose"); round += 1) {
    await step(page, 24);
    await tap(page, "Space");
    expect((await turn(page))?.phase).toBe("act");
    await expect(page.locator(".turn-menu")).toBeHidden();
    if (!(await until(page, "dodge"))) break;
    if (!walked) {
      const before = await at();
      await page.keyboard.down("ArrowLeft"); await step(page, 12);
      await page.keyboard.up("ArrowLeft"); await step(page, 1);
      expect(await at()).not.toBe(before);
      walked = true;
    }
    for (let i = 0; i < 8 && (await turn(page))?.phase === "dodge"; i += 1) {
      await stepUntil(page, "ring", 60);
      await tap(page, "Space", 6);
    }
  }
  expect(walked).toBe(true);
  await stepUntil(page, "fight-over", 600);
  expect((await readBattle(page))?.phase).toBe("reward");
});

test("songs open in a second list, by key and by click", async ({ page }) => {
  await meet(page, "squirrel", "lifeguard");
  const lists = page.locator(".turn-list");
  expect(await lists.first().locator(".turn-row").count()).toBeGreaterThan(3);
  await step(page, 30);
  // The second list opens to the right and shuts again without spending the turn.
  await tap(page, "ArrowDown");
  await tap(page, "ArrowRight");
  await expect(lists).toHaveCount(2);
  const [first, second] = [await lists.first().boundingBox(), await lists.last().boundingBox()];
  expect(second?.x ?? 0).toBeGreaterThanOrEqual((first?.x ?? 0) + (first?.width ?? 0));
  await tap(page, "x");
  await expect(lists).toHaveCount(1);
  await page.locator('.turn-row[data-choice="songs"]').click();
  await step(page, 2);
  await expect(lists).toHaveCount(2);
  expect((await turn(page))?.phase).toBe("choose");
  await page.locator('.turn-row[data-choice="lasso"]').click();
  await step(page, 2);
  expect((await turn(page))?.phase).toBe("act");
  // It is held fast, so she goes again.
  expect(await until(page, "choose")).toBe(true);
  expect((await turn(page))?.round).toBe(2);
  expect(await page.evaluate(() => window.__play3d?.fight()?.pulses.length)).toBe(0);
});
