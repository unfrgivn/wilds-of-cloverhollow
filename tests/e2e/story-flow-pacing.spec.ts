import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { serializeSave, setInkVariables } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function patchInkVars(page: Page, vars: Record<string, boolean>): Promise<void> {
  const current = await readState(page);
  const patched = serializeSave({
    ...current,
    ink: setInkVariables(current.ink, vars),
  });
  const ok = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(saveJson);
  }, patched);
  expect(ok).toBe(true);
  await step(page, 2);
}

async function dismissDialogue(page: Page): Promise<void> {
  for (let count = 0; count < 40; count += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) return;
    await page.keyboard.press("z");
    await step(page, 2);
  }
  throw new Error("dialogue did not close");
}

async function finishTransition(page: Page): Promise<void> {
  for (let count = 0; count < 80; count += 1) {
    if ((await readState(page)).transition === null) return;
    await step(page, 2);
  }
  throw new Error("area transition did not finish");
}

async function walkUntilDialogueOrTransition(
  page: Page,
  key: string,
  maxTicks: number,
): Promise<void> {
  await page.keyboard.down(key);
  for (let tick = 0; tick < maxTicks; tick += 1) {
    const state = await readState(page);
    if (state.dialogue !== null || state.transition !== null) break;
    await step(page, 2);
  }
  await page.keyboard.up(key);
  if ((await readState(page)).transition !== null) {
    await finishTransition(page);
  }
}

test.describe("4-Act story-flow pacing gates (real keys)", () => {
  test(
    "after club_open, Arcade opens in Cloverhollow while East Road stays locked",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await patchInkVars(page, { club_open: true, bay_road_open: false });

      // Walking east along the plaza road toward Bubblegum Bay triggers bay_road_closed.
      await walk(page, "x", 1620);
      const eastState = await readState(page);
      expect(eastState.area).toBe("plaza");
      expect(eastState.dialogue?.knot).toBe("bay_road_closed");
      await dismissDialogue(page);

      // Walking back to the arcade entrance and up into the door enters the Arcade directly.
      await walk(page, "x", 1412);
      await walkUntilDialogueOrTransition(page, "ArrowUp", 80);
      const arcadeState = await readState(page);
      expect(arcadeState.area).toBe("arcade");
      expect(arcadeState.dialogue).toBeNull();
      expect(errors).toEqual([]);
    },
  );

  test(
    "in Act 1 Clover Hills, north path to Whispering Woods stays locked until found_old_trail",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "hills-north");
      await patchInkVars(page, { found_old_trail: false });

      // Walking north into the Whispering Woods exit stays in Hills with hills_woods_closed.
      await walkUntilDialogueOrTransition(page, "ArrowUp", 80);
      const lockedState = await readState(page);
      expect(lockedState.area).toBe("hills");
      expect(lockedState.dialogue?.knot).toBe("hills_woods_closed");
      await dismissDialogue(page);

      // Step out of the trigger polygon, unlock Act 3's Old Pine Trail, then walk north again.
      await walk(page, "y", 180);
      await patchInkVars(page, { found_old_trail: true });
      await walkUntilDialogueOrTransition(page, "ArrowUp", 80);
      expect((await readState(page)).area).toBe("woods");
      expect(errors).toEqual([]);
    },
  );

  test(
    "in Bubblegum Bay, Cliffside Trail stays locked after Bluebird alone until bay_trail_open",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay");

      // Load the real golden-path bay-bluebird QA save (Sue joined, Bay Bluebird calm,
      // Ms. Coral and Starlight Island shells not yet complete).
      const qaSave = readFileSync("content/qa/saves/bay-bluebird.json", "utf8");
      const loaded = await page.evaluate(async (saveJson) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined) return false;
        return hook.save.importBackup(saveJson);
      }, qaSave);
      expect(loaded).toBe(true);
      await step(page, 2);

      // Walking south to the Cliffside Trail trigger (staying west of roaming beach frog)
      // stays in Bay with bay_cliff_path.
      await walk(page, "x", 650);
      await walkUntilDialogueOrTransition(page, "ArrowDown", 240);
      const lockedState = await readState(page);
      expect(lockedState.area).toBe("bay");
      expect(lockedState.dialogue?.knot).toBe("bay_cliff_path");
      await dismissDialogue(page);

      // Step out of the trigger polygon, unlock bay_trail_open, then walk south into Trail.
      await walk(page, "y", 980);
      await patchInkVars(page, { bay_trail_open: true });
      await walkUntilDialogueOrTransition(page, "ArrowDown", 120);
      expect((await readState(page)).area).toBe("trail");
      expect(errors).toEqual([]);
    },
  );

  test(
    "in Act 1 after Ms. Rowan alone, East Road hints School Basement until bay_road_open",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await patchInkVars(page, { art_open: true, bay_road_open: false });

      await walk(page, "x", 1620);
      const lockedState = await readState(page);
      expect(lockedState.area).toBe("plaza");
      expect(lockedState.dialogue?.knot).toBe("bay_road_closed");
      // Advance past opening line to read School Basement / Caretaker Bramble hint.
      await page.keyboard.press("z");
      await step(page, 2);
      await page.keyboard.press("z");
      await step(page, 2);
      const hintLine = (await readState(page)).dialogue?.text ?? "";
      expect(hintLine).toContain("Caretaker Bramble");
      await dismissDialogue(page);

      // Step out of trigger, unlock bay_road_open (all 4 late-Act-1 bosses calm), enter Lane.
      await walk(page, "x", 1560);
      await patchInkVars(page, { bay_road_open: true });
      await walkUntilDialogueOrTransition(page, "ArrowRight", 80);
      expect((await readState(page)).area).toBe("lane");
      expect(errors).toEqual([]);
    },
  );

  test(
    "in Act 3 Misty Path, stepping stones stay blocked before Fix-Up & Ancient Hollow",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "mist");
      await patchInkVars(page, {
        has_lantern: true,
        clubhouse_claimed: true,
        fridge_fixed: true,
        garden_planted: true,
        hollow_crest_awakened: false,
        found_mist_way: false,
      });

      // Turn lantern on with L and walk right toward the mist band — blocked before Hollow Crest!
      await walk(page, "x", 340);
      await walk(page, "y", 575);
      await page.keyboard.press("l");
      await step(page, 2);
      await page.keyboard.down("ArrowRight");
      await step(page, 40);
      await page.keyboard.up("ArrowRight");
      const blocked = await readState(page);
      expect(blocked.area).toBe("mist");
      expect(blocked.player.x).toBeLessThan(390);

      // Awaken Ancient Hollow Heartwood Crest, then walk right across the lit stepping stones!
      await patchInkVars(page, { hollow_crest_awakened: true });
      await page.keyboard.down("ArrowRight");
      await step(page, 45);
      await page.keyboard.up("ArrowRight");
      const crossed = await readState(page);
      expect(crossed.player.x).toBeGreaterThan(420);
      expect(errors).toEqual([]);
    },
  );

  test(
    "in Act 4 Misty Path, direct Forest path requires Dreamweaver Stag while Root Arch opens",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "mist");
      await patchInkVars(page, {
        found_mist_way: true,
        rope_bridge: true,
        seal_open: true,
        starlight_nexus_cleared: false,
      });

      // Walk east along y=575 across the cleared mist & rope bridge to the sealed forest gate.
      await walk(page, "y", 575);
      await walk(page, "x", 1280);
      await walkUntilDialogueOrTransition(page, "ArrowRight", 80);
      const canopyBlocked = await readState(page);
      expect(canopyBlocked.area).toBe("mist");
      expect(canopyBlocked.dialogue?.knot).toBe("mist_forest_canopy_gate");
      await dismissDialogue(page);

      // Southeast Root Labyrinth archway is open on seal_open and leads into root-entry!
      await walk(page, "x", 1260);
      await walk(page, "y", 775);
      await walkUntilDialogueOrTransition(page, "ArrowRight", 120);
      expect((await readState(page)).area).toBe("root-entry");
      expect(errors).toEqual([]);
    },
  );
});
