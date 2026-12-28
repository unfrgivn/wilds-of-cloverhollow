import { expect, test, type Page } from "@playwright/test";
import { hold, patch, readState, start, step, tap, walk } from "./helpers";

const info = (page: Page) => page.evaluate(() => window.__cloverhollow?.renderInfo());

test("lantern, lasso and flute open the Misty Path seal @smoke", async ({ page }) => {
  await start(page, "mist");
  await walk(page, "x", 320);
  await walk(page, "y", 575);
  await tap(page, "l");
  await walk(page, "x", 600);
  expect((await readState(page)).puzzles?.["mist-lantern-ritual"]).toBe(true);
  await tap(page, "l");

  await walk(page, "x", 765);
  await walk(page, "y", 580);
  await tap(page, "ArrowRight", 1);
  await tap(page, "r", 14);
  expect((await readState(page)).puzzles?.["mist-lasso-ritual"]).toBe(true);

  await walk(page, "x", 1235);
  await walk(page, "y", 535);
  await tap(page, "f");
  await expect(page.locator(".flute-wheel")).toBeVisible();
  await tap(page, "ArrowUp");
  await tap(page, "ArrowRight");
  await tap(page, "ArrowLeft", 28);
  expect((await readState(page)).puzzles?.["mist-forest-seal"]).toBe(true);
});

test("the playground swing is mounted, pumped and left", async ({ page }) => {
  await start(page, "playground");
  await walk(page, "x", 620);
  await walk(page, "y", 620);
  await walk(page, "x", 535);
  await walk(page, "y", 472);
  expect((await info(page))?.prompt.label).toBe("SWING");
  await tap(page, "z", 12);
  expect((await info(page))?.playground.activeKind).toBe("swing");
  await tap(page, "z", 8);
  await tap(page, "ArrowUp", 6);
  expect((await info(page))?.playground.pumps).toBeGreaterThanOrEqual(2);
  await tap(page, "x", 4);
  expect((await info(page))?.playground.activeKind).toBeNull();
});

for (const ride of [
  { kind: "slide", label: "SLIDE", x: 446, y: 647 },
  { kind: "seesaw", label: "SEESAW", x: 946, y: 462 },
]) {
  test(`the playground ${ride.kind} is got on, got off, and left behind`, async ({ page }) => {
    await start(page, "playground");
    await patch(page, { player: { x: ride.x, y: ride.y }, facing: "up", wild: [] });
    await step(page, 30);
    expect((await info(page))?.prompt.label).toBe(ride.label);
    await tap(page, "z", 90);
    expect((await info(page))?.playground.activeKind).toBe(ride.kind);
    await tap(page, "x", 60);
    expect((await info(page))?.playground.activeKind).toBeNull();
    const before = (await readState(page)).player;
    await hold(page, "ArrowDown", 20);
    expect((await readState(page)).player.y).toBeGreaterThan(before.y);
  });
}

test("a kicked boulder can be put back where it started", async ({ page }) => {
  await start(page, "cavern");
  await patch(page, {
    area: "cavern-resonance", player: { x: 740, y: 930 }, facing: "down", wild: [], party: [],
  });
  await hold(page, "ArrowDown", 6);
  await step(page, 60);
  await walk(page, "x", 690);
  await walk(page, "y", 997);
  await hold(page, "ArrowRight", 8);
  await step(page, 90);
  await walk(page, "x", 1210);
  expect((await info(page))?.prompt.label).toBe("RESET");
  await tap(page, "Enter");
  expect((await readState(page)).puzzleArea?.pushables?.["resonance-boulder-2"]).toBeUndefined();
});

test("a crate pushed with an arrow key parks on its plate", async ({ page }) => {
  await start(page, "cavern");
  await patch(page, {
    area: "mill-yard", player: { x: 408, y: 505 }, facing: "down", wild: [], party: [],
  });
  await hold(page, "ArrowDown", 120);
  expect((await readState(page)).puzzleArea?.pushables?.["mill-dock-crate"])
    .toEqual({ x: 400, y: 735 });
});

test("H asks Maddie where to go next", async ({ page }) => {
  await start(page, "new-game");
  await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
  await step(page, 1);
  await page.keyboard.press("KeyH");
  await step(page, 2);
  await expect(page.locator(".maddie-hint")).toBeVisible();
  await expect(page.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
  await expect.poll(async () => (await info(page))?.wayfinder?.active).toBe(true);
});
