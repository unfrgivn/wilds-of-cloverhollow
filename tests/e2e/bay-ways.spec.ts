import { expect, test } from "@playwright/test";
import { loadSave, pageErrors, patch, ready, readState, reset, step, tap } from "./helpers";

test("a row to the cove really goes out and comes back @render", async ({ page }) => {
  const errors = pageErrors(page);
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  await loadSave(page, "bay-bluebird", { area: "bay", player: { x: 1350, y: 680 }, facing: "up" });
  await step(page, 30);
  const boat = () => page.evaluate(() =>
    window.__play3d?.rides().find(({ kind }) => kind === "boat")?.off ?? NaN);
  expect(await boat()).toBe(0);

  await tap(page, "Space", 4);
  for (let i = 0; i < 20 && (await readState(page)).dialogue?.sail === undefined; i += 1) {
    await step(page, 40); await tap(page, "Space", 4);
  }
  expect((await readState(page)).dialogue?.sail).toBe("bay-boats");
  const often = { intervals: [40] };
  await expect.poll(async () => { await step(page, 20); return boat(); }, often)
    .toBeGreaterThan(8);
  // Fae is out there too, a long way from the pier's foot.
  const fae = () => page.evaluate(() => window.__play3d?.actors()?.fae.x ?? NaN);
  const out = await fae();

  await expect.poll(async () => {
    await tap(page, "Space", 20); return (await readState(page)).dialogue;
  }, often).toBeNull();
  await expect.poll(async () => { await step(page, 20); return boat(); }, often).toBe(0);
  await step(page, 60);
  expect(out - await fae()).toBeGreaterThan(5);
  expect((await readState(page)).area).toBe("bay");
  expect(errors).toEqual([]);
});

test("the trail gate is shut until the beach is calm, and says so @render", async ({ page }) => {
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  const south = async (open: boolean): Promise<void> => {
    await loadSave(page, "bay-bluebird", {
      area: "bay", player: { x: 850, y: 1040 }, facing: "down",
    });
    await patch(page, {}, { bay_trail_open: open }); await step(page, 10);
    await page.keyboard.down("ArrowDown"); await step(page, 40);
    await page.keyboard.up("ArrowDown");
  };
  const gate = () => page.evaluate(() =>
    window.__play3d?.turned().some(({ when }) => when === "bay_trail_open"));
  await south(false);
  expect(await gate()).toBe(false);
  expect((await readState(page)).dialogue?.text).toContain("gate is shut");
  await south(true); await step(page, 60);
  expect((await readState(page)).area).toBe("trail");
});
