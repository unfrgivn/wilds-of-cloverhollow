import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readBattle,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

async function centerOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = await page.locator(selector).boundingBox();
  if (box === null) throw new Error(`Missing bounding box for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function replayTicks(
  page: Page,
  path: string,
  fixture: string,
  targetTicks: number,
): Promise<void> {
  const upTo: ReturnType<typeof recording> = [];
  let ticks = 0;
  for (const segment of recording(path)) {
    if (ticks >= targetTicks) break;
    const take = Math.min(segment.ticks, targetTicks - ticks);
    upTo.push({ frame: segment.frame, ticks: take });
    ticks += take;
  }
  await resetPaused(page, fixture);
  await queueScript(page, upTo);
  await step(page, targetTicks);
}

test.describe("Milestone 128: Complete Mouse & Touch Pointer Play", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "plays Claw Machine slide and push holds directly with mouse presses (zero keyboard)",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "arcade");

      // Advance recorded arcade setup until the Claw Machine opens in ready phase.
      for (const segment of recording("tests/sim/scripts/arcade/claw.json")) {
        await queueScript(page, [segment]);
        await step(page, segment.ticks);
        const state = await readState(page);
        if (state.arcade?.game === "claw" && state.arcade.phase === "ready") break;
      }
      await step(page, 1);

      const start = await readState(page);
      if (start.arcade?.game !== "claw") throw new Error("Expected Claw Machine open");
      expect(start.arcade.phase).toBe("ready");
      const startX = start.arcade.x;
      const startZ = start.arcade.z;

      // Zero keyboard presses from here: press and hold directly on .arcade-machine.
      const point = await centerOf(page, ".arcade-machine");
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await step(page, 18);

      const sliding = await readState(page);
      if (sliding.arcade?.game !== "claw") throw new Error("Expected claw while sliding");
      expect(sliding.arcade.phase).toBe("sliding");
      expect(sliding.arcade.x).toBeGreaterThan(startX);

      // Release mouse: claw stops sliding and transitions cleanly to aiming.
      await page.mouse.up();
      await step(page, 2);
      const aiming = await readState(page);
      if (aiming.arcade?.game !== "claw") throw new Error("Expected claw while aiming");
      expect(aiming.arcade.phase).toBe("aiming");
      const aimX = aiming.arcade.x;

      // Second mouse press-and-hold pushes the claw back into the box.
      await page.mouse.down();
      await step(page, 18);
      const pushing = await readState(page);
      if (pushing.arcade?.game !== "claw") throw new Error("Expected claw while pushing");
      expect(pushing.arcade.phase).toBe("pushing");
      expect(pushing.arcade.x).toBe(aimX);
      expect(pushing.arcade.z).toBeGreaterThan(startZ);

      // Release mouse: claw drops cleanly.
      await page.mouse.up();
      await step(page, 2);
      const dropping = await readState(page);
      if (dropping.arcade?.game !== "claw") throw new Error("Expected claw while dropping");
      expect(dropping.arcade.phase).toBe("dropping");
      expect(errors).toEqual([]);
    },
  );

  test(
    "plays Comet Cruise directly with mouse clicks on field lanes & keycaps (zero keyboard)",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "arcade");

      // Advance recorded arcade setup until Comet Cruise opens in ready phase.
      for (const segment of recording("tests/sim/scripts/arcade/comet.json")) {
        await queueScript(page, [segment]);
        await step(page, segment.ticks);
        const state = await readState(page);
        if (state.arcade?.game === "comet") break;
      }

      const ready = await readState(page);
      if (ready.arcade?.game !== "comet") throw new Error("Expected Comet Cruise open");
      expect(ready.arcade.phase).toBe("ready");

      // Click .comet-machine while ready (confirm releases cleanly) and step into playing.
      const cabinet = await centerOf(page, ".comet-machine");
      await page.mouse.click(cabinet.x, cabinet.y);
      for (let tries = 0; tries < 70; tries += 1) {
        await step(page, 1);
        const current = await readState(page);
        if (current.arcade?.game === "comet" && current.arcade.phase === "playing") break;
      }

      const playing = await readState(page);
      if (playing.arcade?.game !== "comet") throw new Error("Expected Comet Cruise playing");
      expect(playing.arcade.phase).toBe("playing");
      expect(playing.arcade.lane).toBe(1);

      const fieldBox = await page.locator(".comet-field").boundingBox();
      if (fieldBox === null) throw new Error("Missing .comet-field bounding box");
      const laneCenter = (lane: 0 | 1 | 2): { x: number; y: number } => ({
        x: fieldBox.x + fieldBox.width * ((lane + 0.5) / 3),
        y: fieldBox.y + fieldBox.height * 0.5,
      });

      // Click left third of .comet-field: rocket shifts from lane 1 -> 0.
      const leftLane = laneCenter(0);
      await page.mouse.click(leftLane.x, leftLane.y);
      await step(page, 2);
      expect((await readState(page)).arcade).toMatchObject({ game: "comet", lane: 0 });

      // Click right third of .comet-field twice: rocket shifts 0 -> 1 -> 2.
      const rightLane = laneCenter(2);
      await page.mouse.click(rightLane.x, rightLane.y);
      await step(page, 2);
      expect((await readState(page)).arcade).toMatchObject({ game: "comet", lane: 1 });
      await page.mouse.click(rightLane.x, rightLane.y);
      await step(page, 2);
      expect((await readState(page)).arcade).toMatchObject({ game: "comet", lane: 2 });

      // Click the ← keycap on the cabinet: rocket shifts back 2 -> 1.
      const leftKey = await centerOf(page, ".comet-key.is-left");
      await page.mouse.click(leftKey.x, leftKey.y);
      await step(page, 2);
      expect((await readState(page)).arcade).toMatchObject({ game: "comet", lane: 1 });
      expect(errors).toEqual([]);
    },
  );

  test(
    "plays Bubblegum Bay Bluebird battle turn with mouse clicks only under PR #60 RNG",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await replayTicks(page, "tests/sim/scripts/bay/bay.json", "bay", 728);

      const start = await readBattle(page);
      expect(start?.critterId).toBe("bluebird");
      expect(start?.phase).toBe("command");

      const dialogue = page.locator(".sticker-dialogue");
      const tapStage = page.locator(".battle-check-tap");
      await expect(tapStage).toBeHidden();

      // Zero keyboard presses: click Soothe -> direct PR #60 RNG result -> burstResult -> command.
      await page.locator(".battle-command").first().click();
      await step(page, 2);
      const afterCommand = await readBattle(page);
      expect(afterCommand?.phase).toBe("result");
      expect(afterCommand?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(afterCommand?.lastGrade);
      await expect(tapStage).toBeHidden();

      let sawBurstResult = false;
      for (let clicks = 0; clicks < 24; clicks += 1) {
        const cur = await readBattle(page);
        if (cur === null || cur.phase === "soothed" || cur.phase === "reward") break;
        if (cur.phase === "burstResult") {
          sawBurstResult = true;
          expect(cur.check).toBeNull();
          expect(["great", "good", "miss"]).toContain(cur.lastGrade);
          await expect(tapStage).toBeHidden();
        }
        if (sawBurstResult && cur.phase === "command") break;
        await dialogue.click();
        await step(page, 4);
      }
      expect(sawBurstResult).toBe(true);
      expect((await readBattle(page))?.phase).toBe("command");
      await expect(tapStage).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "plays Meadow Park Pup battle turn with mouse clicks only under PR #60 RNG",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await replayTicks(page, "tests/sim/scripts/park/pup-win.json", "park", 254);

      const start = await readBattle(page);
      expect(start?.critterId).toBe("pup");
      expect(start?.phase).toBe("command");

      const dialogue = page.locator(".sticker-dialogue");
      const tapStage = page.locator(".battle-check-tap");
      await expect(tapStage).toBeHidden();

      // Zero keyboard presses: click Soothe -> direct PR #60 RNG result -> burstResult -> command.
      await page.locator(".battle-command").first().click();
      await step(page, 2);
      const afterCommand = await readBattle(page);
      expect(afterCommand?.phase).toBe("result");
      expect(afterCommand?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(afterCommand?.lastGrade);
      await expect(tapStage).toBeHidden();

      let sawBurstResult = false;
      for (let clicks = 0; clicks < 24; clicks += 1) {
        const cur = await readBattle(page);
        if (cur === null || cur.phase === "soothed" || cur.phase === "reward") break;
        if (cur.phase === "burstResult") {
          sawBurstResult = true;
          expect(cur.check).toBeNull();
          expect(["great", "good", "miss"]).toContain(cur.lastGrade);
          await expect(tapStage).toBeHidden();
        }
        if (sawBurstResult && cur.phase === "command") break;
        await dialogue.click();
        await step(page, 4);
      }
      expect(sawBurstResult).toBe(true);
      expect((await readBattle(page))?.phase).toBe("command");
      await expect(tapStage).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
