import { expect, test, type Page } from "@playwright/test";
import { boot, hold, readState, reset, start, step, tap } from "./helpers";

const sound = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => window.__cloverhollow?.sound.state());

const cues = (page: Page): Promise<string[]> => page.evaluate(() =>
  (window.__cloverhollow?.sound.log() ?? []).filter((entry) => entry.played)
    .map((entry) => entry.cue));

// No check that it is silent before: Playwright looking at the page counts as a tap.
test("a key press starts the sound, and footsteps follow the floor @smoke", async ({ page }) => {
  const steps = new Set<string>();
  page.on("response", (response) => {
    const clip = /footsteps\/(.+)\.mp3$/.exec(response.url())?.[1];
    if (clip !== undefined && response.ok()) steps.add(clip);
  });
  await start(page, "new-game");
  await hold(page, "ArrowRight", 1);
  await expect.poll(() => sound(page)).toBe("running");
  await hold(page, "ArrowRight", 20);
  expect(await cues(page)).toContain("footstep-carpet");
  await expect.poll(() => [...steps].sort())
    .toEqual(["carpet-1", "carpet-2", "carpet-3", "carpet-4"]);
  // Every recording opens, in this engine too.
  const lengths = await page.evaluate(async () => {
    const audio = new OfflineAudioContext(1, 1, 44_100);
    return Promise.all(["grass", "sand", "wood", "snow", "stone", "tile", "carpet"]
      .flatMap((surface) => [1, 2, 3, 4].map(async (take) => {
        const clip = await fetch(`assets/audio/footsteps/${surface}-${take}.mp3`);
        return (await audio.decodeAudioData(await clip.arrayBuffer())).duration;
      })));
  });
  for (const seconds of lengths) expect(seconds).toBeGreaterThan(0.15);
});

test("M mutes, and the volume is remembered", async ({ page }) => {
  await start(page, "new-game");
  await page.keyboard.press("m");
  expect(await page.evaluate(() => window.__cloverhollow?.sound.muted())).toBe(true);
  await page.keyboard.press("m");
  await tap(page, "j");
  await page.locator(".journal-options-tab").click();
  await page.locator(".journal-opt-sfx-slider").click(); // Full wraps to the quietest.
  const level = (): Promise<number | undefined> =>
    page.evaluate(() => window.__cloverhollow?.sound.level());
  expect(await level()).toBe(0.25);
  await boot(page);
  expect(await level()).toBe(0.25);
});

test("walking out of the house changes the music", async ({ page }) => {
  await start(page, "new-game");
  await hold(page, "ArrowRight", 1);
  await step(page, 30);
  const indoors = await page.evaluate(() => window.__cloverhollow?.sound.music().track);
  await reset(page, "plaza");
  await step(page, 120);
  const outdoors = await page.evaluate(() => window.__cloverhollow?.sound.music().track);
  expect(indoors).toBeTruthy();
  expect(outdoors).not.toBe(indoors);
});

test("the sound stops in the background and comes back @smoke", async ({ page }) => {
  await start(page, "new-game");
  await hold(page, "ArrowRight", 1);
  await expect.poll(() => sound(page)).toBe("running");
  const setHidden = (hidden: boolean): Promise<void> => page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  const clock = (): Promise<number> =>
    page.evaluate(() => window.__cloverhollow?.sound.clock() ?? 0);
  await setHidden(true);
  await expect.poll(() => sound(page)).toBe("suspended");
  const stopped = await clock();
  await setHidden(false);
  await expect.poll(() => sound(page)).toBe("running");
  await expect.poll(clock).toBeGreaterThan(stopped);
  // There and back before the first suspend has finished.
  await setHidden(true);
  await setHidden(false);
  const returned = await clock();
  await expect.poll(clock).toBeGreaterThan(returned + 0.5);
  expect(await sound(page)).toBe("running");
});

type Pad = { buttons: number[]; axes: [number, number] };

async function gamepad(page: Page): Promise<(pad: Pad) => Promise<void>> {
  await page.addInitScript(() => {
    const state = { buttons: [] as number[], axes: [0, 0] };
    Object.defineProperty(window, "__pad", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [{
        mapping: "standard", axes: state.axes,
        buttons: Array.from({ length: 16 }, (_, index) => ({
          pressed: state.buttons.includes(index), value: state.buttons.includes(index) ? 1 : 0,
        })),
      }],
    });
  });
  // The pad is read once a frame, so wait two frames before stepping.
  return (pad) => page.evaluate(async (next) => {
    const state: unknown = Reflect.get(window, "__pad");
    if (typeof state === "object" && state !== null) Object.assign(state, next);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, pad);
}

test("a gamepad walks, opens the journal and talks", async ({ page }) => {
  const press = await gamepad(page);
  await start(page, "new-game");
  const before = (await readState(page)).player;
  await press({ buttons: [], axes: [1, 0] });
  await step(page, 8);
  expect((await readState(page)).player.x).toBeGreaterThan(before.x);
  await press({ buttons: [9], axes: [0, 0] });
  await step(page, 2);
  await expect(page.locator(".journal-book")).toBeVisible();
  await press({ buttons: [], axes: [0, 0] });
  await step(page, 2);
  await press({ buttons: [1], axes: [0, 0] });
  await step(page, 2);
  await expect(page.locator(".journal-book")).toBeHidden();
});
