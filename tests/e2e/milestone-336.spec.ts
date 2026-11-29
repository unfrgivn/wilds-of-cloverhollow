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

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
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

test.describe(
  "Milestone 334: Overworld Cozy Rest-Heal & Camp Healing Watercolor Sparkle/Heart Burst VFX",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "renders rest-heal and camp-recover/camp-snack watercolor bursts and auto-clears",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "new-game");

        // Build a 4-friend party (Fae + Maddie + Sue + Jordan) in Fae's bedroom with depleted
        // HP/MP, then walk left with real keys onto bedroom-rug (560, 515) for full clarity.
        await patchState(page, (state) => {
          const facing: State["facing"] = "left";
          const base = state.party[0];
          const template = base ?? {
            id: "maddie",
            xp: 0,
            x: 726,
            y: 520,
            facing,
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          };
          const party = [
            { ...template, id: "maddie", x: 726, y: 520, facing, life: 2, magic: 1 },
            { ...template, id: "sue", x: 774, y: 520, facing, life: 2, magic: 1 },
            { ...template, id: "jordan", x: 822, y: 520, facing, life: 2, energy: 4, magic: 1 },
          ];
          return {
            ...state,
            player: { x: 680, y: 520 },
            facing,
            life: 1,
            magic: 1,
            snacks: 3,
            party,
          };
        });

        await walk(page, "x", 560);

        // Inactive at rest: 0 particles before sitting.
        expect((await renderInfo(page)).healBurst).toEqual({
          active: false,
          kind: null,
          particles: 0,
        });

        // Press Enter to sit at the cozy bench and trigger rest-heal.
        await page.keyboard.down("Enter");
        await step(page, 1);
        await page.keyboard.up("Enter");

        const healToast = page.locator(".overworld-heal-toast");
        await expect(healToast).toBeVisible();
        const burstAtStart = (await renderInfo(page)).healBurst;
        expect(burstAtStart.active).toBe(true);
        expect(burstAtStart.kind).toBe("rest-heal");
        expect(burstAtStart.particles).toBe(28);

        // Advance to peak sparkle/heart bloom (~tick 12 of burst) and capture review JPEG.
        await step(page, 12);
        const burstAtPeak = (await renderInfo(page)).healBurst;
        expect(burstAtPeak).toEqual({
          active: true,
          kind: "rest-heal",
          particles: 28,
        });
        await captureReview(page, testInfo, "m334-rest-heal-vfx-1280");

        // Advance 50 ticks -> burst auto-clears cleanly with 0 residual particles.
        await step(page, 50);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: false,
          kind: null,
          particles: 0,
        });

        // Deplete HP/MP and verify Journal Camp Recover + Snack healing bursts.
        await patchState(page, (state) => ({
          ...state,
          life: 1,
          magic: 3,
          snacks: 2,
        }));
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();

        const recoverBtn = page.locator('.journal-camp-btn[data-camp="recover"]');
        const snackBtn = page.locator('.journal-camp-btn[data-camp="snack"]');
        await expect(recoverBtn).toBeEnabled();
        await recoverBtn.click();
        await step(page, 1);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: true,
          kind: "camp-recover",
          particles: 6,
        });

        await expect(snackBtn).toBeEnabled();
        await snackBtn.click();
        await step(page, 1);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: true,
          kind: "camp-snack",
          particles: 6,
        });

        // Close Journal and advance 50 ticks -> camp burst auto-clears cleanly.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeHidden();
        await step(page, 50);
        expect((await renderInfo(page)).healBurst).toEqual({
          active: false,
          kind: null,
          particles: 0,
        });

        expect(errors).toEqual([]);
      },
    );
  },
);
