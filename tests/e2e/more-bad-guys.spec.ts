import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playAfter,
  readHash,
  readState,
  resetPaused,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}-1280.png`);
  await page.setViewportSize({ width: 874, height: 402 });
  await expect(page).toHaveScreenshot(`${name}-874.png`);
  await page.setViewportSize({ width: 1280, height: 720 });
}

test("real keys: crabs roam Salt-Marsh Boardwalk while cleared Bubblegum Bay stays safe",
  { tag: "@smoke" }, async ({ page }) => {
  const before = "tests/sim/scripts/new-game/golden-bay.json";
  const path = "tests/sim/scripts/new-game/crab.json";
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");
  const seen: string[] = [];
  await playAfter(page, before, path, async () => {
    const state = await readState(page);
    const battle = state.battle;
    if (battle !== null && battle.phase === "command") {
      if (!seen.includes("crab-battle") && battle.critterId === "crab") {
        seen.push("crab-battle");
      }
      return;
    }
    const dialogue = state.dialogue;
    if (dialogue === null || dialogue.revealed < dialogue.text.length) return;
    if (!seen.includes("crab-calm") && dialogue.text.startsWith("Click-click! Thank you")) {
      seen.push("crab-calm");
    }
  });
  expect(seen).toEqual(["crab-battle", "crab-calm"]);
  const end = await readState(page);
  expect([end.area, end.critters.lifeguard]).toEqual(["boardwalk", "calm"]);
  expect(end.wild.find((critter) => critter.kind === "crab")?.mood).toBe("calm");
  expect(end.stickers).toContain("sandy-crab");
  expect(await readHash(page)).toBe(await bunHash(path, "new-game"));
});

test("real keys: penguins roam Cliffside Trail once the lodge keeper is calm while pass stays safe",
  { tag: "@smoke" }, async ({ page }) => {
  const before = "tests/sim/scripts/new-game/golden-lodge.json";
  const path = "tests/sim/scripts/new-game/penguin.json";
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");
  const seen: string[] = [];
  await playAfter(page, before, path, async () => {
    const state = await readState(page);
    if (state.area === "pass" && state.transition === null) {
      expect(state.wild).toEqual([]);
    }
    const battle = state.battle;
    if (battle !== null && battle.phase === "command") {
      if (!seen.includes("penguin-battle") && battle.critterId === "penguin") {
        seen.push("penguin-battle");
      }
      return;
    }
    const dialogue = state.dialogue;
    if (dialogue === null || dialogue.revealed < dialogue.text.length) return;
    if (!seen.includes("penguin-calm") && dialogue.text.startsWith("Awrk! My flippers feel")) {
      seen.push("penguin-calm");
    }
  });
  expect(seen).toEqual(["penguin-battle", "penguin-calm"]);
  const end = await readState(page);
  expect([end.area, end.critters["lodge-keeper"]]).toEqual(["trail", "calm"]);
  expect(end.wild.find((critter) => critter.kind === "penguin")?.mood).toBe("calm");
  expect(end.stickers).toContain("waddle-penguin");
  expect(await readHash(page)).toBe(await bunHash(path, "new-game"));
});

test("real keys: the megaphone brings out a fizzy principal",
  { tag: "@smoke" }, async ({ page }) => {
  const before = "tests/sim/scripts/new-game/golden-arcade.json";
  const path = "tests/sim/scripts/new-game/principal.json";
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");
  const shot: string[] = [];
  await playAfter(page, before, path, async () => {
    const state = await readState(page);
    const battle = state.battle;
    if (battle !== null && battle.revealed >= battle.message.length) {
      if (!shot.includes("principal-battle") &&
        battle.message.startsWith("Mr. Bell marches out")) {
        shot.push("principal-battle");
        await shoot(page, "principal-battle");
      }
      return;
    }
    const dialogue = state.dialogue;
    if (dialogue === null || dialogue.revealed < dialogue.text.length) return;
    if (!shot.includes("principal-summon") &&
      dialogue.text.startsWith("Somebody shouts \"GOOD MORNING")) {
      shot.push("principal-summon");
      await shoot(page, "principal-summon");
    }
    if (!shot.includes("principal-calm") && dialogue.text.startsWith("Oh my stars.")) {
      shot.push("principal-calm");
      await shoot(page, "principal-calm");
    }
  });
  expect(shot).toEqual(["principal-summon", "principal-battle", "principal-calm"]);
  const end = await readState(page);
  expect([end.area, end.critters.principal]).toEqual(["school", "calm"]);
  expect(end.stickers).toContain("principal");
  expect(await readHash(page)).toBe(await bunHash(path, "new-game"));
});
