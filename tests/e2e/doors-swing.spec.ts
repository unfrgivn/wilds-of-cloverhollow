import { expect, test, type Page } from "@playwright/test";
import { loadSave, pageErrors, readState, start, step } from "./helpers";

const doors = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(() => window.__play3d?.doors() ?? {});
const wide = (page: Page, id: string): Promise<number> =>
  doors(page).then((open) => open[id] ?? -1);

/** Holds a real key until she steps into a way out. */
async function walkOut(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  for (let i = 0; i < 60 && (await readState(page)).transition === null; i += 1) {
    await step(page, 1);
  }
  await page.keyboard.up(key);
  expect((await readState(page)).transition?.phase).toBe("out");
}

async function untilPhase(page: Page, phase: "in" | null): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    if (((await readState(page)).transition?.phase ?? null) === phase) return;
    await step(page, 1);
  }
  throw new Error(`The door never got to ${phase}`);
}

test("a door swings open as Fae walks in and shuts behind her on the other side", async ({
  page,
}) => {
  const errors = pageErrors(page);
  await start(page, "new-game");
  await loadSave(page, "kitchen", { area: "kitchen", player: { x: 965, y: 560 } });
  await expect.poll(() => doors(page)).toEqual({ "front-door": 0 });

  await walkOut(page, "ArrowRight");
  await step(page, 9);
  await expect.poll(() => wide(page, "front-door")).toBe(1);

  await untilPhase(page, "in");
  await page.waitForFunction(() => window.__play3d?.area() === "plaza");
  await expect.poll(() => wide(page, "house-front-door")).toBe(1);
  expect((await doors(page))["cafe-door"]).toBe(0);
  await untilPhase(page, null);
  await expect.poll(() => wide(page, "house-front-door")).toBe(0);

  // The café, from the square, is a leaf going out and an open arch coming in.
  await loadSave(page, "kitchen", { area: "plaza", player: { x: 1068, y: 440 } });
  await walkOut(page, "ArrowUp");
  await step(page, 9);
  await expect.poll(() => wide(page, "cafe-door")).toBe(1);
  await untilPhase(page, "in");
  await page.waitForFunction(() => window.__play3d?.area() === "cafe");
  expect(await doors(page)).toEqual({});
  expect(errors).toEqual([]);
});

// The hallway sews its own door, so it has to hang its own leaf.
test("the school hall's east door swings open as Fae walks in", async ({ page }) => {
  const errors = pageErrors(page);
  await start(page, "new-game");
  await loadSave(page, "kitchen", { area: "school", player: { x: 1285, y: 700 } });
  await expect.poll(() => doors(page)).toEqual({ "east-hall": 0 });

  await walkOut(page, "ArrowRight");
  await step(page, 9);
  await expect.poll(() => wide(page, "east-hall")).toBe(1);

  await untilPhase(page, "in");
  await page.waitForFunction(() => window.__play3d?.area() === "east-hall");
  await untilPhase(page, null);
  await expect.poll(() => doors(page)).toEqual({ west: 0 });
  expect(errors).toEqual([]);
});

test("reduced motion leaves the door shut", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "new-game");
  await loadSave(page, "kitchen", { area: "kitchen", player: { x: 965, y: 560 } });
  await walkOut(page, "ArrowRight");
  await step(page, 9);
  expect((await readState(page)).transition?.phase).toBe("out");
  // Nothing swings, however long the frame has had to draw.
  await page.evaluate(() => new Promise((done) =>
    requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await doors(page)).toEqual({ "front-door": 0 });
});
