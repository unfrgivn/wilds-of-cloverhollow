import { expect, test, type Page } from "@playwright/test";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playWithKeys,
  readHash,
  readState,
  resetPaused,
} from "./helpers";
import { readFileSync } from "node:fs";
import { parseScript } from "../../src/content/script";

test.describe.configure({ timeout: longFlowTimeout });

async function settle(page: Page, afterResize = false): Promise<void> {
  await page.evaluate(async (resized) => {
    await Promise.all(
      document
        .getAnimations()
        .filter((item) => item.effect?.getComputedTiming().iterations !== Infinity)
        .map((item) => item.finished.catch(() => undefined)),
    );
    if (resized) {
      for (const img of document.querySelectorAll<HTMLElement>(".sticker-portrait-img")) {
        img.style.display = "none";
        void img.offsetWidth;
        img.style.display = "";
      }
    }
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
  }, afterResize);
}

async function shoot(page: Page, name: string): Promise<void> {
  await settle(page);
  await expect(page).toHaveScreenshot(`${name}-1280.png`);
  await page.setViewportSize({ width: 874, height: 402 });
  await settle(page, true);
  await expect(page).toHaveScreenshot(`${name}-874.png`);
  await page.setViewportSize({ width: 1280, height: 720 });
  await settle(page, true);
}

const VALID_GRADES = ["great", "good", "miss"] as const;

test("real keys: the lifeguard returns, battles via RNG, and shares watermelon",
  { tag: "@smoke" }, async ({ page }) => {
  const path = "tests/sim/scripts/bay/lifeguard.json";
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "bay");
  const moments: [string, string][] = [
    ["A sharp whistle", "lifeguard-whistle"],
    ["Here, share my watermelon", "lifeguard-calm"],
  ];
  const shot: string[] = [];
  let sawResult = false;
  let sawBurstResult = false;
  const lifeguardScript = parseScript(JSON.parse(readFileSync(path, "utf8")), path);
  await playWithKeys(page, lifeguardScript, 10, async () => {
    const state = await readState(page);
    const battle = state.battle;
    if (battle !== null) {
      expect(battle.phase).not.toBe("check");
      expect(battle.check).toBeNull();
      if (battle.critterId === "lifeguard" && battle.phase === "result") {
        sawResult = true;
        if (battle.lastGrade !== null) expect(VALID_GRADES).toContain(battle.lastGrade);
      }
      if (battle.critterId === "lifeguard" && battle.phase === "burstResult") {
        sawBurstResult = true;
        expect(VALID_GRADES).toContain(battle.lastGrade);
      }
      return;
    }
    const dialogue = state.dialogue;
    if (dialogue === null || dialogue.revealed < dialogue.text.length) return;
    for (const [start, name] of moments)
      if (!shot.includes(name) && dialogue.text.startsWith(start)) {
        shot.push(name);
        await shoot(page, name);
      }
  });
  expect(shot).toEqual(["lifeguard-whistle", "lifeguard-calm"]);
  expect(sawResult).toBe(true);
  expect(sawBurstResult).toBe(true);
  const end = await readState(page);
  expect([end.area, end.critters.lifeguard]).toEqual(["bay", "calm"]);
  expect(end.stickers).toContain("lifeguard");
  expect(await readHash(page)).toBe(await bunHash(path, "bay"));
});
