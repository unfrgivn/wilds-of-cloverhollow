import { expect, test, type Page } from "@playwright/test";
import { loadSave, pageErrors, patch, ready, readState, reset, step, tap } from "./helpers";

/** Reads and chooses the first answer until a line says `cue`. */
async function readTo(page: Page, cue: string): Promise<void> {
  await tap(page, "Space", 4);
  for (let i = 0; i < 20; i += 1) {
    const { dialogue } = await readState(page);
    if (dialogue === null || dialogue.text.includes(cue)) break;
    if (dialogue.choices.length > 0) await step(page, 40);
    await tap(page, "Space", 4);
  }
  expect((await readState(page)).dialogue?.text).toContain(cue);
}
const often = { intervals: [40] };

test("the Starey Owl glides down to its clearing @render", async ({ page }) => {
  const errors = pageErrors(page);
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  await loadSave(page, "field", { area: "woods", player: { x: 1400, y: 820 }, facing: "up" });
  await patch(page, {}, { clubhouse_claimed: true, moon_owl_out: false }); await step(page, 20);
  const up = () => page.evaluate(() => window.__play3d?.actors()?.critters
    .find(({ id }) => id === "moon-owl")?.up ?? null);
  expect(await up()).toBeNull();
  await readTo(page, "WHOO"); expect(await up()).toBeGreaterThan(1);
  await expect.poll(async () => { await step(page, 10); return up(); }, often).toBeCloseTo(0);
  expect(errors).toEqual([]);
});

test("the treasure under the X is dug up @render", async ({ page }) => {
  const errors = pageErrors(page);
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  await loadSave(page, "field", { area: "bay", player: { x: 1600, y: 960 }, facing: "up" });
  await patch(page, {}, { has_map: true }); await step(page, 20);
  const dig = () => page.evaluate(() => window.__play3d?.dig() ?? null);
  expect(await dig()).toBeNull();
  await readTo(page, "digs, and digs"); await step(page, 10); expect(await dig()).toBe("digging");
  await readTo(page, "Clunk!");
  await expect.poll(async () => { await step(page, 5); return dig(); }, often).toBe("found");
  for (let i = 0; i < 10 && (await readState(page)).dialogue !== null; i += 1) {
    await tap(page, "Space", 6);
  }
  await expect.poll(async () => { await step(page, 10); return dig(); }, often).toBeNull();
  expect(errors).toEqual([]);
});
