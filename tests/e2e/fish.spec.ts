import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import {
  bunHash,
  longFlowTimeout,
  openHarness,
  playAfter,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

// Bubblegum Bay Fishing Minigame e2e (spec 8.2): chains from golden-bay.json,
// walks out to Sue's dock with real keyboard keys, opens fishing, aims, casts,
// waits for the splash bite, reels in a Sunny Perch, celebrates the catch card,
// matches Bun's exact state hash, and captures desktop & phone baselines.
test.describe.configure({ timeout: longFlowTimeout });

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}-1280.png`);
  await page.setViewportSize({ width: 874, height: 402 });
  await expect(page).toHaveScreenshot(`${name}-874.png`);
  await page.setViewportSize({ width: 1280, height: 720 });
}

test("real keys: Bubblegum Bay fishing dock aim, bite, reel, and catch", async ({ page }) => {
  const path = "tests/sim/scripts/new-game/fish.json";
  const expectedHash = bunHash(path, "new-game");
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");

  const captureMontage = process.env.CAPTURE_FISH_REVIEW === "1";
  if (captureMontage) mkdirSync("art/scratch/fish-review", { recursive: true });

  const phasesSeen: string[] = [];
  let aimShot = false;
  let biteShot = false;
  let reelShot = false;
  let catchShot = false;

  await playAfter(page, "tests/sim/scripts/new-game/golden-bay.json", path, async () => {
    const state = await readState(page);
    if (state.arcade?.game !== "fish") return;
    const info = await renderInfo(page);
    const arcade = info.arcade;
    if (arcade?.game !== "fish") return;
    if (phasesSeen.at(-1) !== arcade.phase) phasesSeen.push(arcade.phase);

    if (!aimShot && arcade.phase === "aim" && arcade.power >= 0.7) {
      aimShot = true;
      if (captureMontage) {
        await page.screenshot({
          path: "art/scratch/fish-review/01-aim.png",
          animations: "disabled",
        });
      }
      await shoot(page, "fish-aim");
    }
    if (!biteShot && arcade.phase === "bite") {
      biteShot = true;
      if (captureMontage) {
        await page.screenshot({
          path: "art/scratch/fish-review/02-bite.png",
          animations: "disabled",
        });
      }
    }
    if (!reelShot && arcade.phase === "reeling" && arcade.reelProgress >= 0.65) {
      reelShot = true;
      if (captureMontage) {
        await page.screenshot({
          path: "art/scratch/fish-review/03-reeling.png",
          animations: "disabled",
        });
      }
      await shoot(page, "fish-reeling");
    }
    if (!catchShot && arcade.phase === "result" && arcade.caught !== null &&
      state.arcade.revealed >= state.arcade.message.length) {
      catchShot = true;
      expect(arcade.catchCard).not.toBeNull();
      expect(arcade.caughtSpecies).toBe(1);
      expect(arcade.totalSpecies).toBe(6);
      if (captureMontage) {
        await page.screenshot({
          path: "art/scratch/fish-review/04-catch.png",
          animations: "disabled",
        });
      }
      await shoot(page, "fish-catch");
    }
  });

  expect({ aimShot, biteShot, reelShot, catchShot }).toEqual({
    aimShot: true,
    biteShot: true,
    reelShot: true,
    catchShot: true,
  });
  expect(phasesSeen).toContain("aim");
  expect(phasesSeen).toContain("bite");
  expect(phasesSeen).toContain("reeling");
  expect(phasesSeen).toContain("result");

  const end = await readState(page);
  expect(end.area).toBe("bay");
  expect(end.arcade).toBeNull();
  expect(end.caughtFish).toEqual({ starfish: 1 });
  expect(await readHash(page)).toBe(await expectedHash);
});

test("touch: tapping Pack up button closes Bubblegum Bay fishing without casting", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 874, height: 402 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./?touch=1");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await resetPaused(page, "bay");

  const current = await readState(page);
  const inkObj: unknown = JSON.parse(current.ink);
  if (
    typeof inkObj !== "object" ||
    inkObj === null ||
    !("variablesState" in inkObj) ||
    typeof inkObj.variablesState !== "object" ||
    inkObj.variablesState === null
  ) {
    throw new Error("Expected ink variablesState");
  }
  const patched = {
    ...current,
    player: { x: 1495, y: 315 },
    facing: "right" as const,
    ink: JSON.stringify({
      ...inkObj,
      variablesState: { ...inkObj.variablesState, sue_joined: true, has_map: true },
    }),
  };
  const ok = await page.evaluate(
    async (raw) => window.__cloverhollow?.save.importBackup?.(raw) ?? false,
    JSON.stringify({ version: 11, state: patched }),
  );
  expect(ok).toBe(true);
  await step(page, 2);

  // Tap LOOK prompt -> reveal -> choose "Go fishing with Sue!" -> advance Sue's intro line.
  await expect(page.locator(".sticker-prompt")).toBeVisible();
  await page.locator(".sticker-prompt").tap();
  await step(page, 160);
  await expect(page.locator(".sticker-choice").first()).toBeVisible();
  await page.locator(".sticker-choice").first().tap();
  await step(page, 160);
  await page.locator(".sticker-dialogue").tap();
  await step(page, 6);

  expect((await readState(page)).arcade?.game).toBe("fish");
  const packUp = page.locator("button.fish-escape");
  await expect(packUp).toBeVisible();
  await expect(packUp).toHaveText("Pack up");
  await expect(page.locator(".touch-cancel")).toHaveCount(0);

  // Tapping Pack up exits fishing cleanly without triggering a cast.
  await packUp.tap();
  await step(page, 4);
  expect((await readState(page)).arcade).toBeNull();
  await expect(page.locator(".fish-overlay")).toBeHidden();
  await context.close();
});
