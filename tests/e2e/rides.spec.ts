import { expect, test } from "@playwright/test";
import { loadSave, pageErrors, patch, ready, readState, reset, step, tap } from "./helpers";

test("the rowboat is seen leaving the bay, then coming in at the island @render", async ({
  page,
}) => {
  const errors = pageErrors(page);
  await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
  await loadSave(page, "field", { area: "bay", player: { x: 1350, y: 615 }, facing: "down" });
  await patch(page, {}, { sue_joined: true }); await step(page, 5);
  const off = () => page.evaluate(() =>
    window.__play3d?.rides().find(({ kind }) => kind === "boat")?.off ?? -1);
  expect(await off()).toBe(0);

  await tap(page, "Space", 20);
  for (let i = 0; i < 20 && (await readState(page)).dialogue?.choices.length === 0; i += 1) {
    await tap(page, "Space", 20);
  }
  expect((await readState(page)).dialogue?.choices).toContain("Row out to Starlight Island!");
  // The choices ignore keys until the line has settled.
  for (let i = 0; i < 20 && (await readState(page)).dialogue?.selected !== 1; i += 1) {
    await tap(page, "ArrowDown", 6);
  }
  await tap(page, "Space", 20);
  expect((await readState(page)).dialogue?.travel?.area).toBe("island");
  for (let i = 0; i < 6 && (await readState(page)).dialogue !== null; i += 1) {
    await tap(page, "Space", 4);
  }

  // It goes further and further while the bay is still in the picture, then draws nearer.
  const seen: { area: string; off: number }[] = [];
  for (let i = 0; i < 60; i += 1) {
    const { area, transition } = await readState(page); if (transition === null) break;
    await page.waitForTimeout(60); seen.push({ area, off: await off() }); await step(page, 6);
  }
  const at = (area: string) => seen.filter((shot) => shot.area === area).map((shot) => shot.off);
  expect(Math.max(...at("bay"))).toBeGreaterThan(2);
  expect(Math.max(...at("island"))).toBeGreaterThan(4);
  await expect.poll(async () => { await step(page, 20); return off(); }).toBeLessThan(0.1);
  expect((await readState(page)).area).toBe("island");
  expect(errors).toEqual([]);
});
