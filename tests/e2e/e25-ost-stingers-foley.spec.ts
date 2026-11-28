import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import {
  longFlowTimeout,
  openHarness,
  readState,
  resetPaused,
  step,
} from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function readMusic(page: Page): Promise<MusicDebugInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.sound.music());
  if (info === undefined) throw new Error("sound.music hook unavailable");
  return info;
}

async function soundCuesSince(page: Page, tick: number): Promise<string[]> {
  return page.evaluate(
    (since) =>
      (window.__cloverhollow?.sound.log() ?? [])
        .filter((entry) => entry.tick > since)
        .map((entry) => entry.cue),
    tick,
  );
}

async function playCutscene(page: Page, id: string): Promise<boolean> {
  return page.evaluate(async (cutsceneId) => {
    const fn = window.__cloverhollow?.cutscene?.play;
    if (fn === undefined) throw new Error("cutscene hook unavailable");
    return fn(cutsceneId);
  }, id);
}

async function finishCutscene(page: Page): Promise<void> {
  await page.keyboard.down("Escape");
  await step(page, 35);
  await page.keyboard.up("Escape");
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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("captures/e2e-review", { recursive: true });
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Track E25: 40-Track Studio OST, Dramatic Stingers & Organic Footsteps", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "routes Wave 3 areas, fires dramatic cutscene stingers, emits footsteps, and previews 40 OST",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Unlock Web Audio with a real Enter key press on the title screen.
      await page.keyboard.press("Enter");
      await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
      await expect.poll(async () => (await readMusic(page)).playing).toBe(true);

      // 1. Live area routing for all 4 Wave 3 themes + real walking footsteps.
      await resetPaused(page, "new-game");
      expect(await readMusic(page)).toMatchObject({
        track: "morning-home",
        title: "Pancake Sunbeams",
        ambience: "none",
        playing: true,
      });

      const walkStartTick = (await readState(page)).tick;
      await hold(page, "ArrowRight", 24);
      const bedroomCues = await soundCuesSince(page, walkStartTick);
      expect(bedroomCues.some((cue) => cue.startsWith("footstep-"))).toBe(true);

      await resetPaused(page, "park");
      await hold(page, "ArrowRight", 18);
      expect(await readMusic(page)).toMatchObject({
        track: "meadow-park",
        title: "Clover & Swings",
        ambience: "town-breeze",
        playing: true,
      });

      // Walk west out of Bubblegum Bay onto Salt-Marsh Boardwalk -> Sea-Glass Breeze!
      await resetPaused(page, "bay");
      for (let i = 0; i < 6; i += 1) {
        if ((await readState(page)).area === "boardwalk") break;
        await hold(page, "ArrowLeft", 18);
      }
      expect((await readState(page)).area).toBe("boardwalk");
      await step(page, 2);
      expect(await readMusic(page)).toMatchObject({
        track: "coastal-trail",
        title: "Sea-Glass Breeze",
        ambience: "ocean",
        playing: true,
      });

      await resetPaused(page, "mist");
      await hold(page, "ArrowRight", 10);
      expect(await readMusic(page)).toMatchObject({
        track: "misty-path",
        title: "Lantern in the Mist",
        ambience: "enchanted-shimmer",
        playing: true,
      });

      // 2. Dramatic cutscene stingers fire cleanly via real play.
      await resetPaused(page, "new-game");
      const dawnTick = (await readState(page)).tick;
      expect(await playCutscene(page, "dawn-wakeup")).toBe(true);
      await step(page, 3);
      expect(await soundCuesSince(page, dawnTick)).toContain("stinger-dawn");
      await finishCutscene(page);

      await resetPaused(page, "plaza");
      const hoodTick = (await readState(page)).tick;
      expect(await playCutscene(page, "plaza-hood-sighting")).toBe(true);
      await step(page, 3);
      expect(await soundCuesSince(page, hoodTick)).toContain("stinger-hood");
      await finishCutscene(page);

      // 3. Open Journal -> MAP -> Field Treasures -> Soundtrack Album (♫ OST · 40)
      //    and preview all 4 Wave 3 themes.
      await page.goto("./?qa=clubhouse");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);
      await tapKey(page, "ArrowRight");

      await page.keyboard.press("`");
      await expect(page.locator(".qa-console")).toBeVisible();
      await page.keyboard.type("keepsakes on");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Escape");
      await expect(page.locator(".qa-console")).toBeHidden();
      await step(page, 2);

      await tapKey(page, "j");
      const book = page.locator(".journal-book");
      await expect(book).toBeVisible();

      await page.locator(".journal-map-tab").click();
      await expect(book).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const albumBtn = page.locator(".journal-album-btn");
      await expect(albumBtn).toHaveText("♫ OST · 40");
      await albumBtn.click();

      const card = page.locator(".journal-jukebox-card");
      await expect(card).toBeVisible();
      await settleAnimations(page, ".journal-jukebox-overlay");
      await expect(card.locator(".journal-jukebox-count")).toHaveText("40 Themes");
      await expect(card.locator(".journal-album-track")).toHaveCount(40);

      const wave3Previews: readonly (readonly [string, string])[] = [
        ["morning-home", "Pancake Sunbeams"],
        ["meadow-park", "Clover & Swings"],
        ["coastal-trail", "Sea-Glass Breeze"],
        ["misty-path", "Lantern in the Mist"],
      ];
      for (const [track, title] of wave3Previews) {
        const btn = card.locator(`.journal-album-track[data-track="${track}"]`);
        await btn.scrollIntoViewIfNeeded();
        await btn.click();
        await expect.poll(async () => await readMusic(page)).toMatchObject({
          track,
          title,
          duck: false,
          playing: true,
        });
        await expect(card.locator(".journal-jukebox-count")).toHaveText(`♪ Playing: ${title}`);
      }

      // Scroll back up to highlight morning-home & meadow-park for the 40-track album review shot.
      const morningBtn = card.locator('.journal-album-track[data-track="morning-home"]');
      await morningBtn.scrollIntoViewIfNeeded();
      await morningBtn.click();
      await expect(card.locator(".journal-jukebox-count")).toHaveText(
        "♪ Playing: Pancake Sunbeams",
      );
      await settleAnimations(page, ".journal-jukebox-overlay");
      await step(page, 1);
      await captureReview(page, testInfo, "e25-ost-40-album-1280");

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
