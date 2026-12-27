import { expect, test, type Page } from "@playwright/test";
import {
  hold, loadSave, pageErrors, patch, readState, start, step, talkThrough, tap, throughDoor, walk,
} from "./helpers";

test("arrows walk Fae, and walls stop her @smoke", async ({ page }) => {
  await start(page, "new-game");
  const before = (await readState(page)).player;
  await hold(page, "ArrowRight", 20);
  expect((await readState(page)).player.x).toBeGreaterThan(before.x + 60);
  await hold(page, "ArrowRight", 200);
  const atWall = (await readState(page)).player.x;
  await hold(page, "ArrowRight", 30);
  expect((await readState(page)).player.x).toBeCloseTo(atWall, 0);
});

test("doors lead downstairs and outside @smoke", async ({ page }) => {
  const errors = pageErrors(page);
  await start(page, "new-game");
  await throughDoor(page, "ArrowUp", "kitchen");
  await walk(page, "x", 640);
  await walk(page, "y", 530);
  await throughDoor(page, "ArrowRight", "plaza");
  await expect.poll(() => page.evaluate(() => window.__play3d?.area())).toBe("plaza");
  expect(errors).toEqual([]);
});

/** The arrow keys closest to where the guide points, as a player would read it. */
async function keysAlongArrow(page: Page): Promise<string[]> {
  return page.locator(".guide-arrow").evaluate((arrow) => {
    const { a: up, b: right } = new DOMMatrix(getComputedStyle(arrow).transform);
    return [
      ...(up > 0.4 ? ["ArrowUp"] : up < -0.4 ? ["ArrowDown"] : []),
      ...(right > 0.4 ? ["ArrowRight"] : right < -0.4 ? ["ArrowLeft"] : []),
    ];
  });
}

test("the guide arrow leads out of the first room", async ({ page }) => {
  await start(page, "new-game");
  await expect(page.locator(".guide")).toHaveText("Kitchen Breakfast");
  await expect(page.locator(".guide")).toHaveClass(/is-pointing/);
  for (let i = 0; i < 40 && (await readState(page)).area === "bedroom"; i += 1) {
    await hold(page, await keysAlongArrow(page), 12);
  }
  expect((await readState(page)).area).not.toBe("bedroom");
});

test("a prompt sits on the thing beside Fae", async ({ page }) => {
  await start(page, "new-game");
  await hold(page, "ArrowRight", 75);
  await hold(page, "ArrowDown", 4);
  const prompt = page.locator(".sticker-prompt");
  await expect(prompt).toBeVisible();
  const tip = await prompt.evaluate((node) => ({
    x: Number(node.dataset.tipX), y: Number(node.dataset.tipY),
  }));
  expect(tip.x).toBeGreaterThan(640);
  expect(tip.x).toBeLessThan(1120);
  expect(tip.y).toBeGreaterThan(120);
});

test("a shut path turns Fae back until the story opens it", async ({ page }) => {
  await start(page, "new-game");
  await loadSave(page, "field", { area: "field", player: { x: 1500, y: 955 } });
  await hold(page, "ArrowRight", 30);
  await talkThrough(page);
  expect((await readState(page)).area).toBe("field");
  await patch(page, { player: { x: 1500, y: 955 } }, { stash_found: true });
  await throughDoor(page, "ArrowRight", "mist");
});

test("touching a wild critter starts a fight", async ({ page }) => {
  await start(page, "new-game");
  await loadSave(page, "breakfast", { area: "plaza", player: { x: 870, y: 820 } });
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40 && (await readState(page)).battle === null; i += 1) await step(page, 6);
  await page.keyboard.up("ArrowRight");
  expect((await readState(page)).battle?.critterId).toBe("fountain-frog");
  await expect(page.locator(".arena-help")).toBeVisible();
});

test("the lantern lights and goes out", async ({ page }) => {
  await start(page, "mist");
  await tap(page, "l");
  expect((await readState(page)).lantern).toBe(true);
  await tap(page, "l");
  expect((await readState(page)).lantern).toBe(false);
});

test("a bench seats Fae even with Maddie beside her, and any step gets up", async ({ page }) => {
  await start(page, "clubhouse");
  await patch(page, { player: { x: 790, y: 475 }, facing: "up" });
  await tap(page, "z", 8);
  await expect.poll(() =>
    page.evaluate(() => window.__cloverhollow?.renderInfo().resting)).not.toBeNull();
  await hold(page, "ArrowLeft", 6);
  expect(await page.evaluate(() => window.__cloverhollow?.renderInfo().resting)).toBeNull();
});

test("the old greenhouse opens off Clover Hills and leads back there", async ({ page }) => {
  await start(page, "hills");
  await patch(page, { player: { x: 340, y: 385 }, facing: "up" }, { club_open: true });
  await throughDoor(page, "ArrowUp", "greenhouse");
  await throughDoor(page, "ArrowUp", "hills");
  const { player } = await readState(page);
  expect(Math.hypot(player.x - 340, player.y - 385)).toBeLessThan(60);
});
