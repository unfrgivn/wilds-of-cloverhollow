import { expect, test } from "@playwright/test";
import { loadSave, pageErrors, patch, ready, readState, reset, step, tap } from "./helpers";

test("the Pond Pup is seen diving for the tin and bringing it to Fae @render", async ({ page }) => {
  const errors = pageErrors(page); await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  await loadSave(page, "field", { area: "park", player: { x: 930, y: 838 }, facing: "up" });
  await patch(page, {}, { pup_friend: true, pup_with_me: true }); await step(page, 30);
  const errand = () => page.evaluate(() => window.__play3d?.errand() ?? null);
  const pup = () => page.evaluate(() => window.__play3d?.actors()?.party
    .find(({ id }) => id === "pond-pup")?.x ?? NaN);
  expect(await errand()).toBeNull(); const before = await pup();

  await tap(page, "Space", 4);
  for (let i = 0; i < 20; i += 1) {
    const { dialogue } = await readState(page);
    if (dialogue === null || dialogue.errand !== undefined) break;
    if (dialogue.choices.length > 0) await step(page, 40);
    await tap(page, "Space", 4);
  }
  expect((await readState(page)).dialogue?.errand).toBe("pond");
  // The words keep to one corner, however far the camera goes with it.
  const words = page.locator(".sticker-dialogue"); await page.waitForTimeout(100);
  const corner = await words.boundingBox();
  // It goes, and stays under for as long as the line is up.
  await step(page, 240);
  expect(await errand()).toEqual({ id: "pond-pup", way: "out" });
  expect(await words.boundingBox()).toEqual(corner);
  expect(Math.abs(await pup() - before)).toBeGreaterThan(1);

  await tap(page, "Space", 1); await tap(page, "Space", 1);
  const often = { intervals: [40] };
  await expect.poll(async () => { await step(page, 5); return (await errand())?.way; }, often)
    .toBe("home");
  await expect.poll(async () => { await step(page, 10); return errand(); }, often).toBeNull();
  expect(await pup()).toBeCloseTo(before, 1);
  expect(errors).toEqual([]);
});
