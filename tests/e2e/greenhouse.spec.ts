import { expect, test, type Page } from "@playwright/test";
import {
  hold, patch, readState, start, step, talkThrough, tap, throughDoor, walk,
} from "./helpers";

async function enter(page: Page): Promise<void> {
  await start(page, "hills");
  await patch(page, {
    area: "greenhouse", player: { x: 455, y: 590 }, facing: "down", wild: [], party: [],
  }, { club_open: true, has_flute: true });
  await step(page, 2);
}

const prompt = (page: Page) =>
  page.evaluate(() => window.__cloverhollow?.renderInfo().prompt.label);

async function openWheel(page: Page): Promise<void> {
  await walk(page, "y", 785);
  await walk(page, "x", 420);
  await tap(page, "ArrowLeft");
  expect(await prompt(page)).toBe("PLAY");
  await tap(page, "Enter");
  await expect(page.locator(".flute-wheel")).toBeVisible();
}

async function play(page: Page): Promise<void> {
  for (const key of ["ArrowUp", "ArrowRight", "ArrowDown"]) await tap(page, key);
}

test("sun blooms the bed, the bed's song wakes the bees, the bees open the hive", async ({
  page,
}) => {
  await enter(page);
  // The vines shut the corner: walking at the hive stops short of it.
  await walk(page, "x", 860);
  await walk(page, "y", 760);
  await walk(page, "x", 960);
  await hold(page, "ArrowUp", 40);
  expect((await readState(page)).player.y).toBeGreaterThan(625);
  expect(await prompt(page)).not.toBe("LOOK");

  await walk(page, "x", 860);
  await walk(page, "y", 590);
  await walk(page, "x", 455);
  await hold(page, "ArrowDown", 30);
  expect((await readState(page)).puzzleArea?.pushables?.["greenhouse-beam-crate"]?.y)
    .toBeGreaterThan(670);

  // Before the sun, the bell keeps its song to itself.
  await walk(page, "x", 420);
  await openWheel(page);
  await expect(page.locator(".flute-wheel-clue-dot")).toHaveText(["?", "?", "?"]);
  await expect(page.locator(".flute-wheel-clue"))
    .toHaveAttribute("aria-label", "Melody clue not found yet");
  await expect(page.locator(".flute-wheel-status")).toHaveText("Find the song first");
  await tap(page, "Backspace");

  await walk(page, "x", 560);
  await walk(page, "y", 635);
  await hold(page, "ArrowLeft", 3);
  expect(await prompt(page)).toBe("ROTATE");
  await tap(page, "Enter");
  await tap(page, "Enter");
  await walk(page, "y", 785);
  await tap(page, "ArrowLeft");
  await tap(page, "Enter", 4);
  expect((await readState(page)).puzzles?.["greenhouse-sun"]).toBe(true);
  expect((await readState(page)).dialogue?.knot).toBe("greenhouse_sun_bloom");
  expect(await talkThrough(page)).toContain("that's a song");

  await openWheel(page);
  await expect(page.locator(".flute-wheel-clue"))
    .toHaveAttribute("aria-label", "Red · Yellow · Green");
  await play(page);
  await expect(page.locator(".flute-wheel-status")).toContainText("That's the song");
  expect((await readState(page)).dialogue).toBeNull();
  await step(page, 30);
  expect((await readState(page)).dialogue?.knot).toBe("greenhouse_bees_wake");
  await talkThrough(page);

  const before = await readState(page);
  await walk(page, "y", 565);
  if ((await readState(page)).player.y > 570) {
    await walk(page, "x", 860);
    await walk(page, "y", 565);
  }
  await walk(page, "x", 950);
  await tap(page, "ArrowRight");
  await tap(page, "Enter");
  expect(await talkThrough(page)).toContain("Honey!");
  const rewarded = await readState(page);
  expect(rewarded.coins).toBe(before.coins + 5);
  expect(rewarded.snacks).toBe(before.snacks + 1);
  await tap(page, "Enter");
  expect(await talkThrough(page)).toContain("happy little hello");

  // Out and back: everything is still solved, and playing again pays nothing more.
  await walk(page, "x", 725);
  await throughDoor(page, "ArrowUp", "hills");
  await throughDoor(page, "ArrowUp", "greenhouse");
  expect((await readState(page)).dialogue).toBeNull();
  const coins = (await readState(page)).coins;
  await walk(page, "y", 560);
  await walk(page, "x", 640);
  await walk(page, "y", 590);
  await walk(page, "x", 420);
  await openWheel(page);
  await play(page);
  await step(page, 40);
  expect((await readState(page)).dialogue).toBeNull();
  expect((await readState(page)).coins).toBe(coins);
});
