import { expect, test, type Page } from "@playwright/test";
import {
  loadSave, pageErrors, patch, readState, ready, reset,
  step, tap, throughDoor, walk,
} from "./helpers";

const gold = (page: Page): Promise<number> =>
  page.locator(".stage-gold").evaluate((veil) => Number(getComputedStyle(veil).opacity));

test("Milo's hood, the waking tree, and gold light into the morning @render", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = pageErrors(page);
  await page.goto("./?touch=0");
  await ready(page);
  await reset(page, "new-game");
  await loadSave(page, "kid", { area: "enchanted" });
  await patch(page, {}, { milo_revealed: false });
  expect(await page.evaluate(() =>
    window.__cloverhollow?.cutscene?.play("milo-hood-drop"))).toBe(true);
  // The tree wakes with nobody talking over it, and only then does Fae say so.
  let quiet = 0; let heard = "";
  for (let i = 0; i < 400; i += 1) {
    const state = await readState(page);
    if (state.cutscene === undefined && state.dialogue === null) break;
    if (state.dialogue !== null) {
      heard = state.dialogue.text; await tap(page, "Space", 4); continue;
    }
    if (heard.includes("Look up!")) quiet += 10;
    await step(page, 10);
  }
  expect(quiet).toBeGreaterThan(200);
  expect(heard).toContain("Ancient Tree");

  await patch(page, { player: { x: 1126, y: 774 }, facing: "up" });
  await step(page, 5);
  await tap(page, "Space", 6);
  for (let i = 0; i < 20; i += 1) {
    const { dialogue } = await readState(page);
    if (dialogue === null || dialogue.ending === true) break;
    if (dialogue.choices.length > 0) await step(page, 40);
    expect(await gold(page)).toBe(0);
    await tap(page, "Space", 6);
  }
  await step(page, 200);
  expect(await page.evaluate(() => window.__play3d?.treeCalls() ?? 0)).toBeGreaterThan(0.9);
  await expect.poll(() => gold(page)).toBeGreaterThan(0.8);
  await tap(page, "Space", 2);
  await page.waitForFunction(() => window.__play3d?.area() === "bedroom");
  expect((await readState(page)).finale).toBe("morning");
  await step(page, 150);
  await expect.poll(() => gold(page)).toBe(0);

  // Mom finds her in bed, and she stays in pyjamas until she is out of the room.
  const fae = () => page.evaluate(() => {
    const { abed, pyjamas } = window.__play3d?.actors() ?? {}; return { abed, pyjamas };
  });
  expect(await fae()).toEqual({ abed: true, pyjamas: true });
  // She goes out by the same door Fae will, and shuts it.
  const door = () => page.evaluate(() => window.__play3d?.doors()["hall-door"] ?? -1);
  let widest = await door(); expect(widest).toBe(0);
  for (let i = 0; i < 60 && (await readState(page)).dialogue !== null; i += 1) {
    await step(page, 20); widest = Math.max(widest, await door());
    await tap(page, "Space", 4); widest = Math.max(widest, await door());
  }
  for (let i = 0; i < 12; i += 1) {
    await step(page, 12); widest = Math.max(widest, await door());
  }
  expect(widest).toBeGreaterThan(0.9);
  expect(await door()).toBe(0);
  await expect.poll(async () => { await step(page, 30); return fae(); })
    .toEqual({ abed: false, pyjamas: true });
  await walk(page, "x", 500); await throughDoor(page, "ArrowUp", "kitchen");
  await page.waitForFunction(() => window.__play3d?.area() === "kitchen");
  await step(page, 10);
  expect(await fae()).toEqual({ abed: false, pyjamas: false });
  expect(errors).toEqual([]);
});
