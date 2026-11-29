import { expect, test, type Page } from "@playwright/test";
import { serializeSave, setInkVariables, type Direction, type State } from "../../src/core";
import { openHarness, readState, renderInfo, resetPaused, step, walk } from "./helpers";

async function loadPatchedArea(
  page: Page,
  area: string,
  player: { x: number; y: number },
  facing: Direction,
  variables: Record<string, boolean>,
): Promise<void> {
  const current = await readState(page);
  const patched: State = {
    ...current,
    area,
    player,
    facing,
    party: current.party.map((member) => ({
      ...member,
      x: player.x,
      y: player.y,
      facing,
      trail: [{ x: player.x, y: player.y }],
    })),
    puzzleArea: undefined,
    transition: null,
    dialogue: null,
    battle: null,
    ink: setInkVariables(current.ink, variables),
  };
  const payload = serializeSave(patched);
  const ok = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(ok, `importBackup into ${area}`).toBe(true);
  await step(page, 2);
}

async function finishTransition(page: Page, expectedArea: string): Promise<void> {
  for (let i = 0; i < 40; i += 1) {
    const state = await readState(page);
    if (state.area === expectedArea && state.transition === null) return;
    await step(page, 2);
  }
  expect((await readState(page)).area).toBe(expectedArea);
}

test(
  "Act 1 Expansion: real-key traversal and rendering across all 5 new areas",
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "east-hall");

    const flags = {
      pe_time: true,
      club_open: true,
      art_open: true,
      has_lasso: true,
      has_flute: true,
      mill_gears_solved: true,
    };

    // 1. East Hall -> School Craft & Supply Cellar (real-key door entry + Caretaker Bramble)
    await loadPatchedArea(page, "east-hall", { x: 1190, y: 690 }, "right", flags);
    await walk(page, "x", 1320);
    await finishTransition(page, "school-basement");
    await step(page, 4);

    const basementInfo = await renderInfo(page);
    expect(basementInfo.area).toBe("school-basement");
    expect(basementInfo.critters.some((c) => c.id === "custodian")).toBe(true);
    expect(basementInfo.atmosphereParticles).toBeGreaterThan(0);
    await page.screenshot({
      path: "art/scratch/exp-act1-school-basement.jpg",
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });

    // Real-key walk back north through the cellar door to East Hall.
    await walk(page, "y", 440);
    await finishTransition(page, "east-hall");

    // 2. Meadow Park -> Cloverhollow Old Greenhouse (real-key entry + Sunlight Prism)
    await loadPatchedArea(page, "park", { x: 722, y: 370 }, "up", flags);
    await walk(page, "y", 290);
    await finishTransition(page, "greenhouse");
    await step(page, 4);

    const greenhouseInfo = await renderInfo(page);
    expect(greenhouseInfo.area).toBe("greenhouse");
    expect(greenhouseInfo.puzzles.activeBeams).toBeGreaterThan(0);
    await page.screenshot({
      path: "art/scratch/exp-act1-greenhouse.jpg",
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });

    // 3. Playing Field -> Old Mill Creek Yard (real-key entry + Lasso swing + roaming yard)
    await loadPatchedArea(page, "field", { x: 1375, y: 310 }, "right", flags);
    await walk(page, "x", 1475);
    await finishTransition(page, "mill-yard");
    await step(page, 4);

    const yardInfo = await renderInfo(page);
    expect(yardInfo.area).toBe("mill-yard");
    expect(yardInfo.atmosphereParticles).toBeGreaterThan(0);
    await page.screenshot({
      path: "art/scratch/exp-act1-mill-yard.jpg",
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });

    // 4. Old Mill Creek Yard -> Mill Gearhouse -> Mill Bell Loft (real-key dungeon climb)
    await loadPatchedArea(page, "mill-yard", { x: 1100, y: 295 }, "up", flags);
    await walk(page, "y", 225);
    await finishTransition(page, "mill-gearhouse");
    await step(page, 4);

    const gearInfo = await renderInfo(page);
    expect(gearInfo.area).toBe("mill-gearhouse");
    expect(gearInfo.atmosphereParticles).toBeGreaterThan(0);
    await page.screenshot({
      path: "art/scratch/exp-act1-mill-gearhouse.jpg",
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });

    // Real-key walk through the unlocked loft ladder trigger into Mill Bell Loft.
    await walk(page, "x", 1100);
    await walk(page, "y", 555);
    await finishTransition(page, "mill-loft");
    await step(page, 4);

    const loftInfo = await renderInfo(page);
    expect(loftInfo.area).toBe("mill-loft");
    expect(loftInfo.critters.some((c) => c.id === "mill-keeper")).toBe(true);
    await page.screenshot({
      path: "art/scratch/exp-act1-mill-loft.jpg",
      type: "jpeg",
      quality: 88,
      animations: "disabled",
    });

    expect(errors).toEqual([]);
  },
);
