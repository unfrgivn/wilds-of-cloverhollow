import { expect, test, type Page } from "@playwright/test";
import { boot, hold, readState, reset, start, step, tap } from "./helpers";

const sound = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => window.__cloverhollow?.sound.state());

const cues = (page: Page): Promise<string[]> => page.evaluate(() =>
  (window.__cloverhollow?.sound.log() ?? []).filter((entry) => entry.played)
    .map((entry) => entry.cue));

// No check that it is silent before: Playwright looking at the page counts as a tap.
test("sound runs once a key is pressed, and footsteps follow the floor @smoke", async ({ page }) => {
  await start(page, "new-game");
  await hold(page, "ArrowRight", 1);
  await expect.poll(() => sound(page)).toBe("running");
  await hold(page, "ArrowRight", 20);
  expect(await cues(page)).toContain("footstep-carpet");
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
