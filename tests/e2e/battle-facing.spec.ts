import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function advanceToCommand(page: Page): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing to battle command phase");
}

async function walkIntoPoint(page: Page, target: { x: number; y: number }): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) return;
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? (dx >= 0 ? "ArrowRight" : "ArrowLeft")
      : (dy >= 0 ? "ArrowDown" : "ArrowUp");
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    await page.keyboard.down(key);
    await step(page, Math.max(2, Math.min(18, Math.ceil(dist / 4))));
    await page.keyboard.up(key);
  }
  throw new Error("did not trigger battle while walking toward target");
}

test("battle foe facing mirrors right-drawn foes and preserves left-drawn foes", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);

  // 1. Single right-drawn boss: Dreamweaver Stag in Starlight Nexus.
  await resetPaused(page, "mist");
  const base = await readState(page);
  const startPoint = { x: 750, y: 635 };
  const patched = serializeSave({
    ...base,
    area: "starlight-nexus",
    player: startPoint,
    facing: "up",
    party: base.party.map((member, index) => ({
      ...member,
      x: startPoint.x - (index + 1) * 14,
      y: startPoint.y,
      trail: [startPoint],
    })),
    wild: [],
    puzzleArea: undefined,
    transition: null,
    dialogue: null,
    battle: null,
  });
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(saveJson);
  }, patched);
  expect(imported).toBe(true);
  await step(page, 4);

  await walkIntoPoint(page, { x: 750, y: 495 });
  await advanceToCommand(page);
  const stagInfo = (await renderInfo(page)).battle;
  expect(stagInfo.critter).toEqual({ id: "dream-stag", frame: "chaos_idle_01" });
  expect(stagInfo.foeFlips).toEqual([true]);

  const snapPath = process.env.BATTLE_FACING_SNAP;
  if (testInfo.project.name === "chromium" && snapPath !== undefined && snapPath.length > 0) {
    await page.screenshot({ path: snapPath, type: "jpeg", quality: 90 });
  }

  // 2. Single left-drawn critter: Fizzy Frog in Bubblegum Bay.
  await resetPaused(page, "bay", 1);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) break;
    const frog = state.wild.find((item) => item.kind === "frog");
    if (frog === undefined) throw new Error("expected recurring frog in bay seed 1");
    const dx = frog.x - state.player.x;
    const dy = frog.y - state.player.y;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? (dx >= 0 ? "ArrowRight" : "ArrowLeft")
      : (dy >= 0 ? "ArrowDown" : "ArrowUp");
    await page.keyboard.down(key);
    await step(page, 10);
    await page.keyboard.up(key);
  }
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
  await advanceToCommand(page);
  const frogInfo = (await renderInfo(page)).battle;
  expect(frogInfo.critter).toEqual({ id: "frog", frame: "chaos_idle_01" });
  expect(frogInfo.foeFlips).toEqual([false]);

  // 3. Multi-foe formation: woods-duo (raccoon=right-drawn, squirrel=left-drawn).
  await resetPaused(page, "woods-duo", 26);
  await advanceToCommand(page);
  const multiInfo = (await renderInfo(page)).battle;
  const multiBattle = await readBattle(page);
  expect(multiBattle?.foes?.map((foe) => foe.critterId)).toEqual(["raccoon", "squirrel"]);
  expect(multiInfo.foeFlips).toEqual([true, false]);
});
