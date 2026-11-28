import { expect, test, type Page } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { openHarness, readState, resetPaused, step } from "./helpers";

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

test.describe("Milestone 241: 36th OST Theme Footprints in Purple & Cutscene Scoring", () => {
  test(
    "scores Purple-Hood & mini-boss cutscenes, updates document.title, and plays Track 35 in OST",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Unlock Web Audio with a real Enter key press on the title screen.
      await page.keyboard.press("Enter");
      await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();

      // 1. Plaza Purple-Hood sighting -> switches immediately to "mystery" & Story Scene title.
      await resetPaused(page, "plaza");
      await expect.poll(() => page.title()).toBe("Town plaza · Wilds of Cloverhollow");
      expect(await readMusic(page)).toMatchObject({
        track: "home",
        title: "Cloverhollow Town",
        ambience: "town-breeze",
      });

      expect(await playCutscene(page, "plaza-hood-sighting")).toBe(true);
      await step(page, 2);

      await expect.poll(() => page.title()).toBe(
        "Story Scene · Town plaza · Wilds of Cloverhollow",
      );
      await expect.poll(async () => await readMusic(page)).toMatchObject({
        track: "mystery",
        title: "Footprints in Purple",
        ambience: "town-breeze",
        playing: true,
      });

      await finishCutscene(page);
      await expect.poll(() => page.title()).toBe("Town plaza · Wilds of Cloverhollow");
      await expect.poll(async () => (await readMusic(page)).track).toBe("home");

      // 2. Empathetic mini-boss vignette (miniboss-ms-rowan) -> plays "talk" ("Listening Heart").
      await resetPaused(page, "east-hall");
      expect(await playCutscene(page, "miniboss-ms-rowan")).toBe(true);
      await step(page, 2);

      await expect.poll(() => page.title()).toBe(
        "Story Scene · East Hall · Wilds of Cloverhollow",
      );
      await expect.poll(async () => await readMusic(page)).toMatchObject({
        track: "talk",
        title: "Listening Heart",
        playing: true,
      });

      await finishCutscene(page);
      await expect.poll(() => page.title()).toBe("East Hall · Wilds of Cloverhollow");

      // 3. Open Journal -> MAP -> Treasures -> Soundtrack Album (♫ OST · 40) -> play "mystery".
      await page.goto("./?qa=clubhouse");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);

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
      await expect(card.locator(".journal-jukebox-count")).toHaveText("40 Themes");

      const mysteryTrack = card.locator('.journal-album-track[data-track="mystery"]');
      await mysteryTrack.scrollIntoViewIfNeeded();
      await mysteryTrack.click();

      await expect.poll(async () => await readMusic(page)).toMatchObject({
        track: "mystery",
        title: "Footprints in Purple",
        duck: false,
        playing: true,
      });
      await expect(card).toHaveAttribute("data-jukebox-active", "true");
      await expect(card.locator(".journal-jukebox-count")).toHaveText(
        "♪ Playing: Footprints in Purple",
      );

      expect(errors).toEqual([]);
    },
  );
});
