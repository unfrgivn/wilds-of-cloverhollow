import { expect, test } from "@playwright/test";
import { loadSave, pageErrors, patch, ready, readState, reset, step, tap } from "./helpers";

const DOORS = [
  { area: "pass", at: { x: 1300, y: 625 }, who: "lodge-keeper", out: "keeper_back",
    when: "lodge_open", cue: "come in, come in" },
  { area: "east-hall", at: { x: 1040, y: 535 }, who: "art-teacher", out: "art_teacher_out",
    when: "art_open", cue: "Come in, Fae" },
];

for (const { area, at, who, out, when, cue } of DOORS) {
  test(`the door swings open in ${area} when its owner says so @render`, async ({ page }) => {
    const errors = pageErrors(page);
    await page.goto("./?touch=0"); await ready(page); await reset(page, "new-game");
    await loadSave(page, "field", { area, player: at, facing: "up", critters: { [who]: "calm" } });
    await patch(page, {}, { [out]: true, [when]: false }); await step(page, 20);
    const door = () => page.evaluate((name) =>
      window.__play3d?.turned().find((part) => part.when === name) ?? null, when);
    expect(await door()).toBeNull();
    await tap(page, "Space", 4);
    for (let i = 0; i < 20; i += 1) {
      const { dialogue } = await readState(page);
      if (dialogue === null || dialogue.text.includes(cue)) break;
      await tap(page, "Space", 4);
    }
    expect((await readState(page)).dialogue?.text).toContain(cue);
    expect(await door()).toEqual({ when, moving: true });
    await expect.poll(async () => { await step(page, 10); return door(); }, { intervals: [40] })
      .toEqual({ when, moving: false });
    expect(errors).toEqual([]);
  });
}
