import { expect, test, type Page } from "@playwright/test";
import type { MusicDebugInfo } from "../../src/platform/audio";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

test.describe.configure({ timeout: longFlowTimeout });

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function soundLog(
  page: Page,
): Promise<{ tick: number; cue: string; played: boolean }[]> {
  return page.evaluate(() => window.__cloverhollow?.sound.log() ?? []);
}

async function readMusic(page: Page): Promise<MusicDebugInfo> {
  const info = await page.evaluate(() => window.__cloverhollow?.sound.music());
  if (info === undefined) throw new Error("hook unavailable");
  return info;
}

const dockPolygon: readonly (readonly [number, number])[] = [
  [812, 513],
  [1014, 649],
  [1590, 262],
  [1385, 109],
];

function insideDock(point: { x: number; y: number }): boolean {
  let inside = false;
  for (let index = 0, prev = dockPolygon.length - 1; index < dockPolygon.length; prev = index++) {
    const curr = dockPolygon[index];
    const prior = dockPolygon[prev];
    if (curr === undefined || prior === undefined) continue;
    const [x, y] = curr;
    const [oldX, oldY] = prior;
    if (
      (y > point.y) !== (oldY > point.y) &&
      point.x < ((oldX - x) * (point.y - y)) / (oldY - y) + x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0] };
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

async function setPad(
  page: Page,
  options: { axes?: [number, number]; buttons?: number[] },
): Promise<void> {
  await page.evaluate((next) => {
    const state = window.__gamepadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = next.axes ?? [0, 0];
    state.buttons.fill(false);
    for (const button of next.buttons ?? []) state.buttons[button] = true;
  }, options);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function pressPad(page: Page, button: number): Promise<void> {
  await setPad(page, { buttons: [button] });
  await step(page, 1);
  await setPad(page, {});
  await step(page, 2);
}

test.describe("Audio, Soundtrack, Foley, and Gamepad", () => {
  test("audio unlocks on gesture, plays dialogue cues, M toggles mute, volume persists", async ({
    page,
  }) => {
    await page.route("**/*.js", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      await route.continue();
    });
    await openHarness(page);
    await resetPaused(page, "new-game");

    const audioState = (): Promise<string | undefined> =>
      page.evaluate(() => window.__cloverhollow?.sound.state());
    expect(["suspended", "interrupted"]).toContain(await audioState());
    await hold(page, "ArrowRight", 1);
    await expect.poll(audioState).toBe("running");
    await hold(page, "ArrowRight", 16);
    expect(
      (await soundLog(page)).some((entry) => entry.cue === "footstep-carpet" && entry.played),
    ).toBe(true);

    // Dialogue open, advance, and blip cues from bedroom window.
    await resetPaused(page, "new-game");
    await hold(page, "ArrowRight", 28);
    await hold(page, "ArrowUp", 18);
    await page.keyboard.press("z");
    await step(page, 1);
    await page.keyboard.press("z");
    await step(page, 52);
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press("z");
      await step(page, 2);
    }
    const cues = (await soundLog(page)).map((entry) => entry.cue);
    expect(cues).toContain("dialogue-open");
    expect(cues).toContain("dialogue-advance");
    expect(cues).toContain("dialogue-blip");

    // M toggles mute; Journal audio toggle unmutes; volume slider persists across reload.
    await resetPaused(page, "new-game");
    await page.keyboard.press("m");
    await hold(page, "ArrowRight", 16);
    expect(await page.evaluate(() => window.__cloverhollow?.sound.muted())).toBe(true);
    expect(
      (await soundLog(page)).some((entry) => entry.cue === "footstep-carpet" && !entry.played),
    ).toBe(true);

    await page.keyboard.down("j");
    await step(page, 1);
    await page.keyboard.up("j");
    await step(page, 1);
    await expect(page.locator(".journal-book")).toBeVisible();
    await page.locator(".journal-audio").click();
    expect(await page.evaluate(() => window.__cloverhollow?.sound.muted())).toBe(false);

    const slider = page.locator(".journal-volume-slider");
    await slider.focus();
    await page.keyboard.press("Home");
    expect(await page.evaluate(() => window.__cloverhollow?.sound.level())).toBe(0.25);
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => window.__cloverhollow?.sound.level())).toBe(0.5);
    await slider.click();
    const selectedLevel = await page.evaluate(() => window.__cloverhollow?.sound.level());
    expect(selectedLevel).toBe(0.75);

    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await expect
      .poll(() => page.evaluate(() => window.__cloverhollow?.sound.level()))
      .toBe(selectedLevel);
    await expect.poll(() => page.evaluate(() => window.__cloverhollow?.sound.muted())).toBe(false);
  });

  test("soundtrack switches across title, overworld, battle, and Jukebox previews", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // Title screen -> overworld -> dialogue duck.
    await expect.poll(async () => (await readMusic(page)).track).toBe("title");
    expect((await readMusic(page)).title).toBe("Watercolor Morning");
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
    await expect.poll(async () => (await readMusic(page)).track).toBe("morning-home");
    await expect.poll(async () => (await readMusic(page)).playing).toBe(true);

    await resetPaused(page, "new-game");
    await hold(page, "ArrowRight", 28);
    await hold(page, "ArrowUp", 18);
    await page.keyboard.press("z");
    await step(page, 2);
    expect((await readMusic(page)).duck).toBe(true);

    // Plaza -> Battle -> Calm returns to Cloverhollow Town.
    await resetPaused(page, "plaza");
    expect(await readMusic(page)).toMatchObject({
      track: "home",
      ambience: "town-breeze",
      title: "Cloverhollow Town",
    });
    const walkToFrog: readonly [string, number][] = [
      ["ArrowDown", 25],
      ["ArrowLeft", 15],
      ["ArrowDown", 50],
      ["ArrowLeft", 35],
    ];
    for (const [key, ticks] of walkToFrog) await hold(page, key, ticks);
    expect(await readBattle(page)).not.toBeNull();
    expect(await readMusic(page)).toMatchObject({
      track: "battle",
      ambience: "none",
      title: "Fizzy Calm-Down!",
    });
    for (let action = 0; action < 150; action += 1) {
      const battle = await readBattle(page);
      if (battle === null) break;
      if (battle.phase === "check" && battle.check !== null) await playBattleCheck(page);
      else {
        await page.keyboard.down("Enter");
        await step(page, 1);
        await page.keyboard.up("Enter");
        await step(page, 1);
      }
    }
    expect((await readState(page)).critters["fountain-frog"]).toBe("calm");
    expect((await readMusic(page)).track).toBe("home");

    // Journal OPTIONS Jukebox previews multiple tracks and restores live theme on close.
    await page.keyboard.press("j");
    await step(page, 2);
    await page.locator(".journal-options-tab").click();
    await expect(page.locator(".journal-now-playing")).toHaveText("♫ Cloverhollow Town");
    const nextBtn = page.locator(".journal-jukebox-next");
    const previewed = new Set<string>();
    let prev = "home";
    for (let i = 0; i < 6; i += 1) {
      await nextBtn.click();
      await expect.poll(async () => (await readMusic(page)).track).not.toBe(prev);
      const info = await readMusic(page);
      prev = info.track;
      previewed.add(info.track);
      expect(info.duck).toBe(false);
      await expect(page.locator(".journal-now-playing")).toHaveText(`♫ ${info.title}`);
    }
    expect(previewed.size).toBe(6);

    await page.keyboard.press("j");
    await step(page, 2);
    expect((await readMusic(page)).track).toBe("home");
  });

  test("footstep foley tracks ground surface changes from sand to dock wood", async ({ page }) => {
    await openHarness(page);
    await resetPaused(page, "bay");
    let firstWoodPosition: { x: number; y: number } | undefined;
    const legs: readonly [string, number][] = [
      ["ArrowRight", 170],
      ["ArrowUp", 5],
      ["ArrowRight", 110],
      ["ArrowUp", 44],
    ];
    for (const [key, ticks] of legs) {
      await page.keyboard.down(key);
      for (let done = 0; done < ticks; done += 2) {
        await step(page, Math.min(2, ticks - done));
        if (firstWoodPosition === undefined) {
          const hasWood = await page.evaluate(() =>
            window.__cloverhollow?.sound.log().some((entry) => entry.cue === "footstep-wood"),
          );
          if (hasWood) firstWoodPosition = (await readState(page)).player;
        }
      }
      await page.keyboard.up(key);
    }
    const cues = await page.evaluate(
      () =>
        window.__cloverhollow?.sound
          .log()
          .map((entry) => entry.cue)
          .filter((cue) => cue === "footstep-sand" || cue === "footstep-wood") ?? [],
    );
    expect(cues).toContain("footstep-sand");
    expect(cues).toContain("footstep-wood");
    expect(cues.indexOf("footstep-sand")).toBeLessThan(cues.indexOf("footstep-wood"));
    if (firstWoodPosition === undefined) throw new Error("Expected wood footstep on dock");
    expect(insideDock(firstWoodPosition)).toBe(true);
  });

  test("gamepad stick/d-pad priority, Start/B journal, A dialogue, and X lantern", async ({
    page,
  }) => {
    await installGamepad(page);
    await openHarness(page);
    await resetPaused(page, "new-game");

    // Left stick moves right; d-pad left overrides stick.
    const start = await readState(page);
    await setPad(page, { axes: [1, 0] });
    await step(page, 8);
    const afterStick = await readState(page);
    expect(afterStick.player.x).toBeGreaterThan(start.player.x);

    await setPad(page, { axes: [1, 0], buttons: [14] });
    await step(page, 2);
    const afterDpad = await readState(page);
    expect(afterDpad.player.x).toBeLessThan(afterStick.player.x);
    await setPad(page, {});

    // Start (9) opens journal and B (1) closes it.
    await pressPad(page, 9);
    await expect(page.locator(".journal-book")).toBeVisible();
    await pressPad(page, 1);
    await expect(page.locator(".journal-book")).toBeHidden();

    // Stick walks to bedroom window and A (0) opens dialogue.
    await resetPaused(page, "new-game");
    await setPad(page, { axes: [1, 0] });
    await step(page, 28);
    await setPad(page, { axes: [0, -1] });
    await step(page, 18);
    await setPad(page, {});
    await expect(page.locator(".sticker-prompt")).toBeVisible();
    await pressPad(page, 0);
    await expect(page.locator(".sticker-dialogue")).toBeVisible();

    // X (2) toggles the Blacklight Lantern in Pinecone Pass (?qa=lantern).
    await page.goto("./classic.html?qa=lantern");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 1);
    expect((await readState(page)).lantern).toBe(false);
    await pressPad(page, 2);
    expect((await readState(page)).lantern).toBe(true);
    await pressPad(page, 2);
    expect((await readState(page)).lantern).toBe(false);
  });
});
