import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readState, renderInfo, resetPaused, step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function dismissBattleIfAny(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const cur = await readState(page);
    if (cur.battle === null) return;
    if (cur.battle.phase === "command") {
      await page.keyboard.press("ArrowUp");
      await step(page, 2);
      await page.keyboard.press("z");
      await step(page, 8);
    } else {
      await page.keyboard.press("z");
      await step(page, 10);
    }
  }
}

async function crossDoor(page: Page): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const state = await readState(page);
    if (state.transition === null) return;
    await step(page, 2);
  }
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
    if (state.transition !== null) {
      await crossDoor(page);
      return;
    }
    if (state.battle !== null) {
      await dismissBattleIfAny(page);
      continue;
    }
    if (state.playground?.active !== undefined) return;
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;

    const keys: string[] = [];
    if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
    if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));

    for (const key of keys) await page.keyboard.down(key);
    await step(page, ticks);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function walkWaypoints(
  page: Page,
  points: readonly [number, number][],
): Promise<void> {
  const startArea = (await readState(page)).area;
  for (const [tx, ty] of points) {
    await walkTo(page, tx, ty);
    if ((await readState(page)).area !== startArea) return;
  }
}

const captureReview = process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1";

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

function readInkFlag(inkJson: string, name: string): boolean {
  const parsed: unknown = JSON.parse(inkJson);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
  const vars = Object.entries(parsed).find(([key]) => key === "variablesState")?.[1];
  if (typeof vars !== "object" || vars === null || Array.isArray(vars)) return false;
  return Object.entries(vars).find(([key]) => key === name)?.[1] === true;
}

async function advanceDialogue(page: Page, key = "z"): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const cur = await readState(page);
    if (cur.dialogue === null) return;
    await tapKey(page, key, 6);
  }
}

test("@smoke Cloverhollow Playground: swing, companion seesaw, slide & sandbox", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "playground");

  // 1. Walk with real arrow keys to the Cloverhollow Playground swing set at (535, 445).
  await walkTo(page, 620, 620);
  await walkTo(page, 535, 472);
  const swingPrompt = (await renderInfo(page)).prompt;
  expect(swingPrompt.visible).toBe(true);
  expect(swingPrompt.label).toBe("SWING");

  // Hop on with Z and pump higher rhythmically with Z and ArrowUp!
  await tapKey(page, "z", 12);
  expect((await renderInfo(page)).playground.activeKind).toBe("swing");
  await tapKey(page, "z", 8);
  await tapKey(page, "ArrowUp", 6);
  const midSwing = await renderInfo(page);
  expect(midSwing.playground.pumps).toBeGreaterThanOrEqual(2);
  if (captureReview && testInfo.project.name === "chromium") {
    await page.screenshot({
      path: "captures/e2e-review/e26-park-swing-1280.jpg",
      type: "jpeg",
      quality: 90,
    });
  }

  // Dismount with X!
  await tapKey(page, "x", 4);
  expect((await renderInfo(page)).playground.activeKind).toBeNull();

  // 2. Step directly onto the left end of the Cloverhollow Playground seesaw at (936, 440)!
  await walkTo(page, 898, 440);
  await page.keyboard.down("ArrowRight");
  await step(page, 18);
  await page.keyboard.up("ArrowRight");
  await step(page, 18);
  const onSeesaw = await renderInfo(page);
  expect(onSeesaw.playground.activeKind).toBe("seesaw");
  expect(onSeesaw.playground.partnerId).toBeTruthy();
  await tapKey(page, "z", 10);
  expect((await renderInfo(page)).playground.bounces).toBeGreaterThanOrEqual(1);
  if (captureReview && testInfo.project.name === "chromium") {
    await page.screenshot({
      path: "captures/e2e-review/e26-park-seesaw-1280.jpg",
      type: "jpeg",
      quality: 90,
    });
  }
  await tapKey(page, "x", 4);
  expect((await renderInfo(page)).playground.activeKind).toBeNull();

  // 3. Walk to the sunny coral slide at (470, 635) and swoosh down!
  await walkTo(page, 470, 660);
  expect((await renderInfo(page)).prompt.label).toBe("SLIDE");
  await tapKey(page, "z", 64);
  expect((await renderInfo(page)).playground.activeKind).toBeNull();

  // 4. Walk to the cozy sandbox at (1015, 635) and dig for a shiny shell!
  await walkTo(page, 1015, 662);
  const coinsBefore = (await readState(page)).coins;
  expect((await renderInfo(page)).prompt.label).toBe("DIG");
  await tapKey(page, "z", 40);
  expect((await readState(page)).coins).toBeGreaterThan(coinsBefore);
});

test(
  "Cloverhollow Playground story beats: swing childhood memory & sandbox Brass Seed Locket",
  async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "playground");

  // 1. Walk to park-swing, mount with Z, and pump 3 times (Z / ArrowUp / Z) -> childhood memory!
  await walkTo(page, 620, 620);
  await walkTo(page, 535, 472);
  expect((await renderInfo(page)).prompt.label).toBe("SWING");
  await tapKey(page, "z", 6);
  expect((await renderInfo(page)).playground.activeKind).toBe("swing");
  await tapKey(page, "z", 6);
  await tapKey(page, "ArrowUp", 6);
  await tapKey(page, "z", 4);

  const swingMem = await readState(page);
  expect(swingMem.playground?.active).toBeUndefined();
  expect(swingMem.dialogue?.knot).toBe("playground_swing_memory");
  await expect(page.locator(".sticker-dialogue")).toBeVisible();
  await advanceDialogue(page, "Enter");
  const afterSwing = await readState(page);
  expect(afterSwing.dialogue).toBeNull();
  expect(readInkFlag(afterSwing.ink, "playground_swing_memory_seen")).toBe(true);

  // 2. Walk to park-sandbox: dig #1 stays quiet; dig #2 finds Flora's Brass Seed Locket!
  await walkTo(page, 1015, 662);
  expect((await renderInfo(page)).prompt.label).toBe("DIG");
  await tapKey(page, "z", 40);
  const afterDig1 = await readState(page);
  expect(afterDig1.dialogue).toBeNull();
  expect(readInkFlag(afterDig1.ink, "playground_locket_found")).toBe(false);

  await tapKey(page, "z", 40);
  const afterDig2 = await readState(page);
  expect(afterDig2.dialogue?.knot).toBe("playground_sandbox_locket");
  await expect(page.locator(".sticker-dialogue")).toBeVisible();
  await advanceDialogue(page, "z");
  const afterLocket = await readState(page);
  expect(afterLocket.dialogue).toBeNull();
  expect(readInkFlag(afterLocket.ink, "playground_locket_found")).toBe(true);
});

test("@smoke Town Square NW path behind Fae's house walks into Playground and back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "plaza");

  // Walk with real arrow keys across the plaza to the cobblestone gap behind Fae's house.
  await walkWaypoints(page, [
    [1160, 445],
    [975, 445],
    [965, 400],
    [535, 400],
    [478, 335],
    [478, 255],
  ]);
  await crossDoor(page);

  const arrived = await readState(page);
  expect(arrived.area).toBe("playground");
  expect(arrived.player.x).toBeCloseTo(750, 0);
  expect(arrived.player.y).toBeCloseTo(880, 0);
  expect((await renderInfo(page)).playground.propCount).toBe(4);

  // Walk south down the cobblestone path back into Town Square.
  await walkWaypoints(page, [[750, 975]]);
  await crossDoor(page);

  const returned = await readState(page);
  expect(returned.area).toBe("plaza");
  expect(returned.player.x).toBeCloseTo(545, 0);
  expect(returned.player.y).toBeCloseTo(425, 0);
});

test("Bubblegum Bay & Pinecone Pass diegetic stands, beach sandbox & vista binoculars", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);

  // Bubblegum Bay: coastal pennant banners, beach sandbox dig & bay vista binoculars!
  await resetPaused(page, "bay");
  await walkTo(page, 822, 355);
  expect((await renderInfo(page)).prompt.label).toBe("PEEK");
  await tapKey(page, "z", 52);
  const bayVista = await renderInfo(page);
  expect(bayVista.playground.activeKind).toBe("binoculars");
  expect(bayVista.playground.vistaLabel).toContain("Bubblegum Bay");
  await tapKey(page, "x", 4);
  expect((await renderInfo(page)).playground.activeKind).toBeNull();
  await walkTo(page, 955, 565);
  if (captureReview && testInfo.project.name === "chromium") {
    await page.screenshot({
      path: "captures/e2e-review/e26-bay-world-life-1280.jpg",
      type: "jpeg",
      quality: 90,
    });
  }

  // Pinecone Pass: pine-wreath souvenir signpost & brass vista binoculars!
  await resetPaused(page, "pass");
  await walkTo(page, 1344, 892);
  expect((await renderInfo(page)).prompt.label).toBe("PEEK");
  if (captureReview && testInfo.project.name === "chromium") {
    await page.screenshot({
      path: "captures/e2e-review/e26-pass-souvenir-stand-1280.jpg",
      type: "jpeg",
      quality: 90,
    });
  }
  await tapKey(page, "z", 52);
  const passVista = await renderInfo(page);
  expect(passVista.playground.activeKind).toBe("binoculars");
  expect(passVista.playground.vistaLabel).toContain("Pinecone Lodge");
  await tapKey(page, "x", 4);
  expect((await renderInfo(page)).playground.activeKind).toBeNull();
});

test("@smoke East Road spatial micro-puzzles: Lane crate + plate with real arrow keys", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "bay");

  // Walk west from Bubblegum Bay across Boardwalk & Crossing into Sunberry Lane!
  await walkWaypoints(page, [[20, 545]]);
  expect((await readState(page)).area).toBe("boardwalk");
  await walkWaypoints(page, [
    [2050, 515], [1880, 440], [1560, 480], [1340, 610], [1100, 650],
    [820, 530], [620, 460], [400, 260], [20, 210],
  ]);
  expect((await readState(page)).area).toBe("crossing");
  await walkWaypoints(page, [
    [1900, 580], [1580, 580], [1360, 520], [1050, 500], [600, 440], [20, 415],
  ]);
  expect((await readState(page)).area).toBe("lane");

  // Walk to the west side of the weathered garden crate (1120, 840) and push onto (1240, 840)!
  await walkTo(page, 1800, 600);
  await walkTo(page, 1060, 600);
  await walkTo(page, 1060, 840);
  await walkTo(page, 1085, 840);
  const coinsBefore = (await readState(page)).coins;

  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 65; i += 1) {
    await step(page, 1);
    const cur = await readState(page);
    if (cur.puzzles?.["lane-sunberry-cache"] === true) break;
  }
  await step(page, 14);
  await page.keyboard.up("ArrowRight");
  await step(page, 4);

  const afterLane = await readState(page);
  expect(afterLane.puzzles?.["lane-sunberry-cache"]).toBe(true);
  expect(afterLane.coins).toBe(coinsBefore + 12);
  expect((await renderInfo(page)).puzzles.solved).toContain("lane-sunberry-cache");
  if (captureReview && testInfo.project.name === "chromium") {
    await page.screenshot({
      path: "captures/e2e-review/e26-lane-crate-puzzle-1280.jpg",
      type: "jpeg",
      quality: 90,
    });
  }
});
