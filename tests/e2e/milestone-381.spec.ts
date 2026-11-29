import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readState,
  recording,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 1);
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

test.describe("Milestone 379: Weather Companion Sky Play & Credits Postcard Stamp Cycling", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "plays weather-reactive companion sky idle in Blossom Breeze and respects Reduced Motion",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      try {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-weather");
          localStorage.removeItem("cloverhollow-reduced-motion");
        });
        await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));

        // Load full party (Fae + Maddie + Sue + Jordan) and stand outdoors in Meadow Park.
        await resetPaused(page, "festival");
        await patchState(page, (state) => ({
          ...state,
          area: "park",
          facing: "right",
          player: { x: 640, y: 660 },
          motion: { moving: false, distance: 0 },
          party: state.party.map((member, index) => ({
            ...member,
            x: 586 - index * 54,
            y: 660,
            facing: "right",
            stillTicks: 0,
            motion: { moving: false, distance: 0 },
          })),
        }));
        // Walk a brief stretch right into open sunlit grass so all four sprites line up cleanly.
        await page.keyboard.down("ArrowRight");
        await step(page, 28);
        await page.keyboard.up("ArrowRight");
        await step(page, 40);

        // Step cleanly onto Maddie's peak petal-swat hop tick (tick % 144 === 7) while still.
        const settled = await readState(page);
        expect(settled.party.every((member) => !member.motion.moving)).toBe(true);
        const toPeak = (144 + 7 - (settled.tick % 144)) % 144;
        if (toPeak > 0) await step(page, toPeak);

        // Clear sky default: strict 0 active companion sky plays.
        const clearInfo = await renderInfo(page);
        expect(clearInfo.microDelights.activeCompanionSkyPlays).toBe(0);

        // Activate Blossom Breeze via Photo Mode W keys (clear -> sunshower -> breeze-petals).
        await page.keyboard.press("KeyP");
        await step(page, 0);
        await page.keyboard.press("KeyW");
        await page.keyboard.press("KeyW");
        await page.keyboard.press("Escape");
        await step(page, 0);

        await expect(page.locator("html")).toHaveAttribute("data-active-weather", "breeze-petals");
        const breezeInfo = await renderInfo(page);
        expect(breezeInfo.microDelights.activeCompanionSkyPlays).toBeGreaterThanOrEqual(1);

        await captureReview(page, testInfo, "m379-companion-sky-play-1280");

        // Enable Reduced Motion -> strictly 0 active companion sky plays.
        await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
        await step(page, 1);
        await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "on");
        const reducedInfo = await renderInfo(page);
        expect(reducedInfo.microDelights.activeCompanionSkyPlays).toBe(0);

        // Cycle weather cleanly back to clear (breeze -> snow -> fireflies -> clear).
        await page.keyboard.press("KeyP");
        await page.keyboard.press("KeyW");
        await page.keyboard.press("KeyW");
        await page.keyboard.press("KeyW");
        await page.keyboard.press("Escape");
        await step(page, 0);
        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-weather");
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-reduced-motion");
          localStorage.removeItem("CapacitorStorage.cloverhollow-reduced-motion");
          window.__cloverhollow?.settings.setReducedMotion(false);
        });
      }
    },
  );

  test(
    "cycles Postcard Corner Stamps via T/Shift+T in Ending Credits and ignores Ctrl+T",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.addInitScript(() => {
        localStorage.removeItem("cloverhollow-postcard-stamp");
        localStorage.removeItem("cloverhollow-postcard-frame");
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      try {
        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        const frameLive = page.locator(".credits-frame-live");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");
        await expect(frameLive).toHaveText("");

        // Real T: none -> clover ("Clover Seal").
        await page.keyboard.press("KeyT");
        await expect(frameLive).toHaveText("Postcard stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        // Real T: clover -> paw ("Maddie Paw").
        await page.keyboard.press("KeyT");
        await expect(frameLive).toHaveText("Postcard stamp: Maddie Paw");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("paw");

        // Real Shift+T: paw -> clover ("Clover Seal").
        await page.keyboard.press("Shift+KeyT");
        await expect(frameLive).toHaveText("Postcard stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");

        // Modified Ctrl+T must be ignored cleanly (no stamp change, Credits stays open).
        await page.keyboard.press("Control+KeyT");
        await expect(frameLive).toHaveText("Postcard stamp: Clover Seal");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-stamp")),
        ).toBe("clover");
        await expect(credits).toBeVisible();

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-weather");
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-reduced-motion");
        });
      }
    },
  );
});
