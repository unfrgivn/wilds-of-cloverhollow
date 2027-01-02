import { expect, test } from "@playwright/test";
import {
  loadSave, pageErrors, readState, start, step, talkThrough, tap, throughDoor, walk,
} from "./helpers";

test("Maddie curls up in her own bed when asked, and gets up as Fae leaves", async ({ page }) => {
  const errors = pageErrors(page);
  await start(page, "new-game");
  await loadSave(page, "breakfast", {
    area: "bedroom", player: { x: 720, y: 560 }, facing: "right",
  });
  const napping = () => page.evaluate(() => window.__play3d?.actors()?.napping);
  expect(await napping()).toBe(false);
  await walk(page, "x", 800);
  await tap(page, "Space", 4);
  expect((await readState(page)).dialogue?.knot).toBe("cat_bed");
  expect(await talkThrough(page)).toContain("Curl up");
  await step(page, 240);
  await expect.poll(napping).toBe(true);

  // She sleeps on while Fae is about, and comes along when Fae goes.
  await walk(page, "x", 525); await step(page, 30);
  await expect.poll(napping).toBe(true);
  await throughDoor(page, "ArrowUp", "kitchen");
  await expect.poll(napping).toBe(false);
  expect(errors).toEqual([]);
});
