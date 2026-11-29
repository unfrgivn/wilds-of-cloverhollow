import { expect, test, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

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

async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function readMuted(page: Page): Promise<boolean> {
  const muted = await page.evaluate(() => window.__cloverhollow?.sound.muted());
  expect(muted).not.toBeUndefined();
  return muted === true;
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
  await step(page, 1);
  return readState(page);
}

async function walkToShrine(page: Page): Promise<void> {
  await hold(page, "ArrowUp", 60);
  await hold(page, "ArrowRight", 30);
  await step(page, 2);

  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await hold(page, "ArrowRight", 10);
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await hold(page, "ArrowUp", 10);
  }
  await hold(page, "ArrowUp", 2);
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

async function loseFrogBattle(page: Page): Promise<void> {
  for (let action = 0; action < 120; action += 1) {
    const battle = await readBattle(page);
    if (battle === null || battle.phase === "rest") break;
    await pressEnter(page);
  }
  expect((await readBattle(page))?.phase).toBe("rest");
}

test.describe(
  "Milestone 364: Universal KeyM Mute Across Overlays & Battle Defeat Digit1/Digit2",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "toggles mute via M in Room Decor Picker & Dream Shrine while ignoring Cmd/Ctrl+M",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "new-game");
        await step(page, 2);

        // Ensure audio starts unmuted.
        if (await readMuted(page)) await page.keyboard.press("m");
        expect(await readMuted(page)).toBe(false);

        // 1. Open Room Decor Picker in bedroom via KeyB.
        await page.keyboard.press("KeyB");
        const picker = page.locator('[data-decor-picker="open"]');
        await expect(picker).toBeVisible();

        // Press real `m` -> mutes ON, then `m` again -> mutes OFF.
        await page.keyboard.press("m");
        expect(await readMuted(page)).toBe(true);
        await page.keyboard.press("m");
        expect(await readMuted(page)).toBe(false);

        // Meta+m and Control+m must NOT toggle mute.
        await page.keyboard.press("Meta+m");
        expect(await readMuted(page)).toBe(false);
        await page.keyboard.press("Control+m");
        expect(await readMuted(page)).toBe(false);

        // Close Room Decor Picker cleanly.
        await page.keyboard.press("Escape");
        await expect(picker).toBeHidden();

        // 2. Open Dream Memory Shrine in Sanctuary and verify `m` + Meta+m / Control+m safety.
        await resetPaused(page, "festival");
        await step(page, 2);
        await walkToShrine(page);
        await openShrineByDialogue(page);

        const shrine = page.locator(".encore-shrine");
        await expect(shrine).toBeVisible();

        await page.keyboard.press("m");
        expect(await readMuted(page)).toBe(true);
        await page.keyboard.press("m");
        expect(await readMuted(page)).toBe(false);
        await page.keyboard.press("Meta+m");
        expect(await readMuted(page)).toBe(false);
        await page.keyboard.press("Control+m");
        expect(await readMuted(page)).toBe(false);

        await page.keyboard.press("KeyB");
        await expect(shrine).toBeHidden();
        expect(errors).toEqual([]);
      },
    );

    test(
      "selects Main menu directly on Battle Defeat via real Digit2 key press",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza", 1);
        await patchState(page, (state) => ({
          ...state,
          life: 1,
          party: state.party.map((member) => ({ ...member, life: 0 })),
        }));
        await page.evaluate(() => window.__cloverhollow?.save.clear());

        for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
        await hold(page, "ArrowLeft", 35);
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

        await loseFrogBattle(page);
        await step(page, 114);

        const overlay = page.locator(".battle-defeat");
        await expect(overlay).toBeVisible();

        // Press real Digit2 -> directly picks Main menu without Arrow keys or clicks.
        await page.keyboard.press("Digit2");
        await step(page, 2);

        await expect(overlay).toBeHidden();
        const titleMode = await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null);
        expect(titleMode).not.toBeNull();
        await expect(page.locator(".title-screen")).toBeVisible();
        expect(errors).toEqual([]);
      },
    );
  },
);
