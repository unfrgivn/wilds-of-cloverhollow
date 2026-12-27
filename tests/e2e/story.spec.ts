import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { ActionFrame } from "../../src/core";
import {
  hold, patch, readState, start, step, talkThrough, tap, throughDoor, walk,
} from "./helpers";

test("a cutscene bars the screen, runs, and hands back the game @smoke", async ({ page }) => {
  await start(page, "plaza");
  expect(await page.evaluate(() =>
    window.__cloverhollow?.cutscene?.play("plaza-hood-sighting"))).toBe(true);
  await step(page, 30);
  await expect(page.locator("html")).toHaveAttribute("data-cutscene", "open");
  const info = await page.evaluate(() => window.__cloverhollow?.renderInfo().cutscene);
  expect(info?.letterboxPx).toBeGreaterThan(0);
  expect(info?.tempActors).toContain("hooded-kid");
  for (let i = 0; i < 80 && (await readState(page)).cutscene !== undefined; i += 1) {
    await step(page, 30);
    if ((await readState(page)).dialogue !== null) await tap(page, "Space", 20);
  }
  const done = await readState(page);
  expect(done.cutscenesSeen).toContain("plaza-hood-sighting");
  await expect(page.locator("html")).not.toHaveAttribute("data-cutscene", "open");
});

test("holding cancel skips a cutscene", async ({ page }) => {
  await start(page, "new-game");
  await page.evaluate(() => window.__cloverhollow?.cutscene?.play("dawn-wakeup"));
  await step(page, 2);
  await hold(page, "x", 40);
  const state = await readState(page);
  expect(state.cutscene).toBeUndefined();
  expect(state.cutscenesSeen).toContain("dawn-wakeup");
});

test("story time leads from Ms. Maple to Rosie, the hood in the hall, and PE", async ({ page }) => {
  await start(page, "classroom");
  const critters = (await readState(page)).critters;
  await patch(page, { critters: { ...critters, "arcade-keeper": "calm", principal: "calm" } },
    { story_time: true, maple_in_hall: false });
  const talkTo = async (x: number, y: number, facing: string): Promise<string> => {
    await patch(page, { player: { x, y }, facing });
    await tap(page, "Space", 20);
    return talkThrough(page);
  };
  expect(await talkTo(850, 510, "up")).toContain("dragon");
  expect(await talkTo(850, 510, "up")).toContain("Rosie has been waving at you");
  await patch(page, { player: { x: 280, y: 535 }, facing: "up" });
  await walk(page, "y", 500);
  await tap(page, "Space", 20);
  expect(await talkThrough(page)).toContain("purple hood just peeked in");
  expect(await talkTo(850, 510, "up")).toContain("out in the hall");
  await patch(page, { player: { x: 280, y: 535 }, facing: "left" });
  await throughDoor(page, "ArrowLeft", "school");
  expect(await talkTo(1250, 640, "right")).toContain("purple marker");
  await patch(page, { area: "classroom" });
  expect(await talkTo(850, 510, "up")).toContain("Time for PE");
});

const scripts = "tests/sim/scripts/new-game";

test("the ending rolls credits with Fae's friends, and Continue returns", async ({ page }) => {
  // Play on from the last recorded talk with Milo: the sim provides the save before it.
  const before: { save: string; segments: number } = JSON.parse(execFileSync(
    "bun", ["tools/sim/save-after.ts", `${scripts}/golden-kid.json`], { encoding: "utf8" }));
  const ending: { frame: ActionFrame; ticks: number }[] =
    JSON.parse(readFileSync(`${scripts}/golden-ending.json`, "utf8"));
  await start(page, "new-game");
  expect(await page.evaluate(async (raw) =>
    await window.__cloverhollow?.save.importBackup?.(raw), before.save)).toBe(true);
  await page.evaluate((rest) => {
    for (const segment of rest) window.__cloverhollow?.input(segment.frame, segment.ticks);
  }, ending.slice(before.segments));
  await step(page, ending.slice(before.segments).reduce((sum, { ticks }) => sum + ticks, 0));
  expect((await readState(page)).finale).toBe("credits");
  const credits = page.locator(".credits-screen");
  await expect(credits).toBeVisible();
  const names = await page.evaluate(() =>
    window.__cloverhollow?.renderInfo().credits?.entries.map((entry) => entry.name));
  expect(names).toContain("Milo");
  for (let i = 0; i < 40 && await credits.isVisible(); i += 1) {
    await step(page, 120);
    await tap(page, "Space", 10);
  }
  await expect(credits).toBeHidden();
});
