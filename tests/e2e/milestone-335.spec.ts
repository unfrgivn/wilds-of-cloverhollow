import { expect, test, type Page } from "@playwright/test";
import { JUKEBOX_ALBUM, jukeboxTracks } from "../../src/core/music";
import type { MusicDebugInfo } from "../../src/platform/audio";
import { stepAlbumPlaylist } from "../../src/platform/score-liner-notes";
import { longFlowTimeout, openHarness, openMap, resetPaused, step } from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__gamepadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          mapping: "standard",
          buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
          axes: state.axes,
        },
      ],
    });
  });
}

async function pressGamepadButton(page: Page, button: number): Promise<void> {
  const waitFrames = async (): Promise<void> => {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
        ),
    );
  };
  await page.evaluate((idx) => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
    state.buttons[idx] = true;
  }, button);
  await waitFrames();
  await page.evaluate(() => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.buttons.fill(false);
  });
  await waitFrames();
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function recordedEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

async function readMusic(page: Page): Promise<MusicDebugInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.sound.music());
  if (info === undefined) throw new Error("sound.music hook unavailable");
  return info;
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

async function dispatchMediaKey(
  page: Page,
  key: "MediaTrackNext" | "MediaTrackPrevious",
): Promise<void> {
  await page.evaluate((mediaKey) => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: mediaKey,
        code: mediaKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, key);
  await step(page, 2);
}

test.describe("Milestone 335: Valley Map KeyH Objective Jump & OST Media Keys (E19BT)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "KeyH on Journal MAP jumps focus & selection to story objective land with atlas-pin foley",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      // Unlock Web Audio with a real key press before asserting map pin foley.
      await tapKey(page, "ArrowRight");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");

      await openMap(page);
      const book = page.locator(".journal-book");
      await expect(book).toHaveAttribute("data-journal-page", "map");

      const beacon = page.locator('.journal-map-story-beacon[data-story-land="cloverhollow"]');
      await expect(beacon).toBeVisible();

      const townPin = page.locator('.journal-map-land.is-revealed[data-land="cloverhollow"]');
      await expect(townPin).toBeVisible();
      await expect(townPin).not.toHaveClass(/is-selected/);

      // Activate & focus a filter pill first so focus is away from the land pin.
      const gemsFilter = page.locator('.journal-atlas-filter[data-filter="gems"]');
      await gemsFilter.click();
      await gemsFilter.focus();
      await expect(gemsFilter).toHaveAttribute("aria-pressed", "true");
      await expect(gemsFilter).toBeFocused();

      // Press real KeyH ("Where Next?") -> jumps selection & focus to Cloverhollow + atlas-pin!
      const beforeJump = (await recordedEffects(page)).length;
      await page.keyboard.press("h");
      await step(page, 1);

      await expect(townPin).toHaveClass(/is-selected/);
      await expect(townPin).toBeFocused();
      const storyRow = page.locator(".journal-atlas-objective.is-story-objective");
      await expect(storyRow).toHaveCount(1);
      await expect(storyRow).toBeVisible();
      await expect(storyRow).toContainText("★ Next Story:");
      expect((await recordedEffects(page)).slice(beforeJump)).toContain("atlas-pin");

      // When Guiding Butterfly is toggled OFF, KeyH is a no-op (no atlas-pin foley).
      await page.locator(".journal-options-tab").click();
      const wayfinderBtn = page.locator(".journal-option-wayfinder");
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("off");
      await step(page, 1);

      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-map-story-beacon")).toBeHidden();
      const beforeNoop = (await recordedEffects(page)).length;
      await page.keyboard.press("h");
      await step(page, 1);
      expect((await recordedEffects(page)).slice(beforeNoop)).not.toContain("atlas-pin");

      // Restore Guiding Butterfly to ON so persisted setting stays clean.
      await page.locator(".journal-options-tab").click();
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("on");
      await step(page, 1);

      expect(pageErrors).toEqual([]);
    },
  );

  test(
    "Gamepad L3 (button 10) on Journal MAP jumps focus & selection to story objective land",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await installGamepad(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      await tapKey(page, "ArrowRight");
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.sound.state()))
        .toBe("running");

      await openMap(page);
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");

      const townPin = page.locator('.journal-map-land.is-revealed[data-land="cloverhollow"]');
      await expect(townPin).toBeVisible();
      await expect(townPin).not.toHaveClass(/is-selected/);

      const gemsFilter = page.locator('.journal-atlas-filter[data-filter="gems"]');
      await gemsFilter.click();
      await gemsFilter.focus();
      await expect(gemsFilter).toBeFocused();

      // Press synthetic Steam Deck / Gamepad L3 (button 10) -> jumps straight to Cloverhollow!
      const beforeJump = (await recordedEffects(page)).length;
      await pressGamepadButton(page, 10);
      await step(page, 1);

      await expect(townPin).toHaveClass(/is-selected/);
      await expect(townPin).toBeFocused();
      const storyRow = page.locator(".journal-atlas-objective.is-story-objective");
      await expect(storyRow).toHaveCount(1);
      await expect(storyRow).toContainText("★ Next Story:");
      expect((await recordedEffects(page)).slice(beforeJump)).toContain("atlas-pin");

      // Turning Guiding Butterfly OFF suppresses Gamepad L3 objective jump cleanly.
      await page.locator(".journal-options-tab").click();
      const wayfinderBtn = page.locator(".journal-option-wayfinder");
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("off");
      await step(page, 1);

      await page.locator(".journal-map-tab").click();
      const beforeNoop = (await recordedEffects(page)).length;
      await pressGamepadButton(page, 10);
      await step(page, 1);
      expect((await recordedEffects(page)).slice(beforeNoop)).not.toContain("atlas-pin");

      // Restore Guiding Butterfly to ON.
      await page.locator(".journal-options-tab").click();
      await wayfinderBtn.click();
      await expect(wayfinderBtn).toHaveText("on");
      await step(page, 1);

      expect(pageErrors).toEqual([]);
    },
  );

  test(
    "Soundtrack Album MediaTrackNext & MediaTrackPrevious step live OST & filtered playlists",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          window.__cloverhollow?.pause();
        });
        await step(page, 1);

        await tapKey(page, "ArrowRight");
        await runQaCommands(page, ["keepsakes on"]);

        // Open Journal -> MAP -> Field Treasures -> Soundtrack Album.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-album-btn").click();
        const card = page.locator(".journal-jukebox-card");
        await expect(card).toBeVisible();

        // Dispatch MediaTrackNext / MediaTrackPrevious in All · 40 playlist.
        const nextAfterClubhouse = stepAlbumPlaylist(jukeboxTracks, "clubhouse", 1);
        if (nextAfterClubhouse === null) throw new Error("Expected next track after clubhouse");
        await dispatchMediaKey(page, "MediaTrackNext");
        await expect.poll(async () => (await readMusic(page)).track).toBe(nextAfterClubhouse);
        await expect(card).toHaveAttribute("data-jukebox-active", "true");

        await dispatchMediaKey(page, "MediaTrackPrevious");
        await expect.poll(async () => (await readMusic(page)).track).toBe("clubhouse");

        // Switch to Festive category -> MediaTrackNext / MediaTrackPrevious steps inside Festive!
        const festivePool = JUKEBOX_ALBUM.filter((m) => m.category === "festive").map(
          (m) => m.track,
        );
        await card.locator('.journal-album-filter[data-album-category="festive"]').click();
        await dispatchMediaKey(page, "MediaTrackNext");
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[0]);

        await dispatchMediaKey(page, "MediaTrackNext");
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[1]);

        await dispatchMediaKey(page, "MediaTrackPrevious");
        await expect.poll(async () => (await readMusic(page)).track).toBe(festivePool[0]);

        expect(pageErrors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-favorite-tracks");
          return window.__cloverhollow?.save.clear();
        });
      }
    },
  );
});
