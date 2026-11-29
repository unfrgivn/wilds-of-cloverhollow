import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

function withInkFlag(inkJson: string, key: string, value: boolean): string {
  const parsed: unknown = JSON.parse(inkJson);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return inkJson;
  const vars = Object.entries(parsed).find(([name]) => name === "variablesState")?.[1];
  const nextVars =
    typeof vars === "object" && vars !== null && !Array.isArray(vars)
      ? { ...vars, [key]: value }
      : { [key]: value };
  return JSON.stringify({ ...parsed, variablesState: nextVars });
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
  return readState(page);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 363: Overworld Celebration Watercolor Burst VFX", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders ribbon-earned party burst and puzzle-solve prism burst in live play and auto-clears",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // 1. Ribbon-Earned Burst: live play in Clubhouse with Fae + Maddie cleanly framed on rug.
      await resetPaused(page, "clubhouse");
      await patchState(page, (state) => {
        const maddie = state.party.find((member) => member.id === "maddie") ?? state.party[0];
        return {
          ...state,
          player: { x: 560, y: 452 },
          facing: "left",
          coins: 120,
          decor: {},
          ink: withInkFlag(state.ink, "clubhouse_claimed", true),
          party:
            maddie === undefined
              ? state.party
              : [{ ...maddie, x: 610, y: 452, facing: "left" as const, trail: [] }],
        };
      });
      await walk(page, "x", 495);
      await page.keyboard.down("ArrowDown");
      await step(page, 2);
      await page.keyboard.up("ArrowDown");

      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      // Switch to live real-time ticking and let baseline settle for a few ticks.
      const ribbonBaseTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(ribbonBaseTick + 4);

      // Open Clubhouse Decor Picker via real KeyB, buy & equip Sunlit Meadow, then close.
      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();
      await picker.locator('[data-swatch-buy-coins="sunlit-meadow"]').click();
      await expect(
        picker.locator('[data-swatch="sunlit-meadow"] [data-swatch-state="equipped"]'),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();

      // Freeze immediately in-browser once ribbon-earned burst + .ribbon-toast are both live.
      await page.waitForFunction(() => {
        const hook = window.__cloverhollow;
        if (hook === undefined) return false;
        const burst = hook.renderInfo().healBurst;
        const toast = document.querySelector(".ribbon-toast");
        if (burst.active && burst.kind === "ribbon-earned" && toast !== null) {
          hook.pause();
          return true;
        }
        return false;
      });

      const toast = page.locator(".ribbon-toast");
      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-ribbon-id", "cozy-decorator");

      const ribbonStart = (await renderInfo(page)).healBurst;
      expect(ribbonStart.active).toBe(true);
      expect(ribbonStart.kind).toBe("ribbon-earned");
      expect(ribbonStart.particles).toBe(14);

      // Advance to peak bloom (~tick 12) and capture review JPEG.
      await step(page, 10);
      const ribbonPeak = (await renderInfo(page)).healBurst;
      expect(ribbonPeak).toEqual({
        active: true,
        kind: "ribbon-earned",
        particles: 14,
      });
      await captureReview(page, testInfo, "m363-ribbon-burst-vfx-1280");

      // Advance 50 ticks -> burst auto-clears cleanly with 0 residual particles.
      await step(page, 50);
      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      // 2. Puzzle-Solve Burst: live play pushing Sunberry Lane crate onto pressure plate.
      await resetPaused(page, "plaza");
      await patchState(page, (state) => {
        const maddie = state.party[0];
        return {
          ...state,
          area: "lane",
          player: { x: 1082, y: 840 },
          facing: "right",
          puzzles: { "gym-supply-puzzle": true },
          party:
            maddie === undefined
              ? state.party
              : [{ ...maddie, x: 1030, y: 842, facing: "right" }],
        };
      });

      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      const puzzleBaseTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(puzzleBaseTick + 4);

      // Hold real ArrowRight key to push lane-crate onto lane-plate and solve lane-sunberry-cache.
      await page.keyboard.down("ArrowRight");
      try {
        await page.waitForFunction(() => {
          const hook = window.__cloverhollow;
          if (hook === undefined) return false;
          const burst = hook.renderInfo().healBurst;
          if (burst.active && burst.kind === "puzzle-solve") {
            hook.pause();
            return true;
          }
          return false;
        });
      } finally {
        await page.keyboard.up("ArrowRight");
      }

      const solvedState = await readState(page);
      expect(solvedState.puzzles?.["lane-sunberry-cache"]).toBe(true);

      const puzzleStart = (await renderInfo(page)).healBurst;
      expect(puzzleStart).toEqual({
        active: true,
        kind: "puzzle-solve",
        particles: 9,
      });

      // Advance ~10 ticks to peak dual-ring + spiraling prism bloom and capture review JPEG.
      await step(page, 10);
      const puzzlePeak = (await renderInfo(page)).healBurst;
      expect(puzzlePeak).toEqual({
        active: true,
        kind: "puzzle-solve",
        particles: 9,
      });
      await captureReview(page, testInfo, "m363-puzzle-solve-vfx-1280");

      // Advance 50 ticks -> puzzle burst auto-clears cleanly.
      await step(page, 50);
      expect((await renderInfo(page)).healBurst).toEqual({
        active: false,
        kind: null,
        particles: 0,
      });

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
