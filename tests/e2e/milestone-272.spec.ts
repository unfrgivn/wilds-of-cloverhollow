import { expect, test, type Page } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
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

async function readMusic(page: Page): Promise<MusicDebugInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.sound.music());
  if (info === undefined) throw new Error("sound.music hook unavailable");
  return info;
}

async function playCutscene(page: Page, id: string): Promise<boolean> {
  return page.evaluate(async (cutsceneId) => {
    const fn = window.__cloverhollow?.cutscene?.play;
    if (fn === undefined) throw new Error("cutscene hook unavailable");
    return fn(cutsceneId);
  }, id);
}

async function soundEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

async function finishCutscene(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const state = await readState(page);
    if (state.cutscene === undefined) return;
    if (state.dialogue !== null) {
      await tapKey(page, "Enter");
    } else {
      await page.keyboard.down("Escape");
      await step(page, 35);
      await page.keyboard.up("Escape");
      await step(page, 2);
    }
  }
}

test.describe("Milestone 269: Playground Tab Titles, Seal Scoring & Save Bookmarks Foley", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "updates tab title on swing, scores forest-seal-ritual, and plays bookmark foley",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Unlock Web Audio with a real user gesture before verifying UI foley effects.
      await page.mouse.click(10, 10);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");

      // 1. On Title Screen, open Save Bookmarks with real B key and verify cozy tactile foley.
      const beforeOpen = (await soundEffects(page)).length;
      await page.keyboard.press("KeyB");
      const overlay = page.locator(".save-bookmarks-overlay");
      await expect(overlay).toBeVisible();
      await expect
        .poll(async () => (await soundEffects(page)).slice(beforeOpen))
        .toContain("card-open");

      const beforeNav = (await soundEffects(page)).length;
      await page.keyboard.press("ArrowDown");
      await expect
        .poll(async () => (await soundEffects(page)).slice(beforeNav))
        .toContain("paper-flip");

      const beforeClose = (await soundEffects(page)).length;
      await page.keyboard.press("Escape");
      await expect(overlay).toBeHidden();
      await expect
        .poll(async () => (await soundEffects(page)).slice(beforeClose))
        .toContain("card-close");

      // Dismiss title with Enter to unlock Web Audio cleanly.
      await page.keyboard.press("Enter");
      await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();

      // 2. Enter Playground -> walk to Swing -> board -> live document.title updates & restores.
      await resetPaused(page, "playground");
      await expect.poll(() => page.title()).toBe(
        "Cloverhollow Playground · Wilds of Cloverhollow",
      );

      await walkTo(page, 620, 620);
      await walkTo(page, 500, 418);
      expect((await renderInfo(page)).prompt.label).toBe("SWING");

      await tapKey(page, "z", 6);
      expect((await renderInfo(page)).playground.activeKind).toBe("swing");
      await expect.poll(() => page.title()).toBe(
        "Swinging · Cloverhollow Playground · Wilds of Cloverhollow",
      );

      await tapKey(page, "x", 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect.poll(() => page.title()).toBe(
        "Cloverhollow Playground · Wilds of Cloverhollow",
      );

      // 3. Trigger forest-seal-ritual in mist -> rises into "enchanted" ("Misty Dream")!
      await resetPaused(page, "mist");
      await expect.poll(() => page.title()).toBe("Misty Path · Wilds of Cloverhollow");
      await expect.poll(async () => (await readMusic(page)).track).toBe("misty-path");

      expect(await playCutscene(page, "forest-seal-ritual")).toBe(true);
      await step(page, 2);

      await expect.poll(() => page.title()).toBe(
        "Story Scene · Misty Path · Wilds of Cloverhollow",
      );
      await expect.poll(async () => await readMusic(page)).toMatchObject({
        track: "enchanted",
        title: "Misty Dream",
        ambience: "enchanted-shimmer",
        playing: true,
      });

      await finishCutscene(page);
      await expect.poll(() => page.title()).toBe("Misty Path · Wilds of Cloverhollow");
      await expect.poll(async () => (await readMusic(page)).track).toBe("misty-path");

      expect(pageErrors).toEqual([]);
    },
  );
});
