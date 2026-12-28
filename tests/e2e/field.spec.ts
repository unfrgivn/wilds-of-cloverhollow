import { expect, test } from "@playwright/test";
import {
  hold, loadSave, pageErrors, readState, start, step, talkThrough, tap, walk,
} from "./helpers";

test("Fae swings over the creek, finds the stash, drops the bridge and walks home", async ({
  page,
}) => {
  const errors = pageErrors(page);
  await start(page, "new-game");
  await loadSave(page, "field", { area: "field", player: { x: 985, y: 425 }, facing: "up" });
  const { critters } = await readState(page);
  await loadSave(page, "field", {
    area: "field", player: { x: 985, y: 425 }, facing: "up",
    critters: { ...critters, "oak-squirrel": "calm" },
  });
  await tap(page, "Space", 20);
  expect((await readState(page)).dialogue).not.toBeNull();
  expect(await talkThrough(page)).toContain("WHEEEE");
  let swing = (await readState(page)).transition; expect(swing?.by).toBe("swing");
  for (let i = 0; i < 30 && swing !== null; i += 1) {
    await step(page, 4); swing = (await readState(page)).transition;
  }
  expect((await readState(page)).player).toEqual({ x: 1340, y: 330 });

  await walk(page, "y", 440); await walk(page, "x", 1455); await walk(page, "y", 505);
  await hold(page, "ArrowUp", 1); await tap(page, "Space", 20);
  expect(await talkThrough(page)).toContain("purple backpack");

  await walk(page, "x", 1470); await walk(page, "y", 790); await walk(page, "x", 1452);
  await hold(page, "ArrowUp", 1); await tap(page, "Space", 20);
  expect(await talkThrough(page)).toContain("swings down across the creek");

  await walk(page, "y", 940); await walk(page, "x", 1330);
  await hold(page, ["ArrowLeft", "ArrowUp"], 20); await walk(page, "x", 1160);
  await hold(page, ["ArrowLeft", "ArrowUp"], 30); await walk(page, "x", 1000);
  expect((await readState(page)).player.x).toBeLessThan(1040);
  expect(errors).toEqual([]);
});
