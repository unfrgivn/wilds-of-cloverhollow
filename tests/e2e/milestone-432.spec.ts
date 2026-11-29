import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function dispatchRepeatKey(
  page: Page,
  payload: { key: string; code: string },
): Promise<void> {
  await page.evaluate(({ key, code }) => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        code,
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, payload);
}

async function walkToShrine(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await step(page, 60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await step(page, 30);
  await page.keyboard.up("ArrowRight");
  await step(page, 2);

  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await page.keyboard.down("ArrowRight");
    await step(page, 10);
    await page.keyboard.up("ArrowRight");
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await page.keyboard.down("ArrowUp");
    await step(page, 10);
    await page.keyboard.up("ArrowUp");
  }
  await page.keyboard.down("ArrowUp");
  await step(page, 2);
  await page.keyboard.up("ArrowUp");
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

test.describe(
  "Milestone 432: Repeat-Safe Digit1-Digit9 Quick-Picks & Music Box ,/. Stepping (E19EB)",
  () => {
    test(
      "ignores repeating Digit1 while toggling Brisk Timing on fresh Digit1 in Dream Memory Shrine",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "festival");
        await step(page, 2);

        await walkToShrine(page);
        await openShrineByDialogue(page);

        const shrine = page.locator(".encore-shrine");
        const activePills = page.locator('[data-encore-modifier][aria-checked="true"]');
        const briskPill = page.locator('[data-encore-modifier="brisk-breeze"]');
        await expect(shrine).toBeVisible();
        await expect(activePills).toHaveCount(0);
        await expect(briskPill).toHaveAttribute("aria-checked", "false");

        // 1. Repeating Digit1 must NOT toggle Brisk Timing ON.
        await dispatchRepeatKey(page, { key: "1", code: "Digit1" });
        await expect(activePills).toHaveCount(0);
        await expect(briskPill).toHaveAttribute("aria-checked", "false");

        // 2. Fresh Digit1 toggles Brisk Timing ON (1 active modifier).
        await page.keyboard.press("Digit1");
        await expect(activePills).toHaveCount(1);
        await expect(briskPill).toHaveAttribute("aria-checked", "true");

        // 3. A second repeating Digit1 must NOT turn Brisk Timing back OFF!
        await dispatchRepeatKey(page, { key: "1", code: "Digit1" });
        await expect(activePills).toHaveCount(1);
        await expect(briskPill).toHaveAttribute("aria-checked", "true");

        await page.keyboard.press("Escape");
        await expect(shrine).toBeHidden();
        expect(errors).toEqual([]);
      },
    );

    test(
      "ignores repeating Period while advancing active track on fresh Period in Soundtrack Album",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> MAP -> Field Treasures Hub -> Soundtrack Album.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-album-btn").click();

        const card = page.locator(".journal-jukebox-card");
        await expect(card).toBeVisible();
        await step(page, 2);

        const playingBtn = card.locator('.journal-album-track[aria-pressed="true"]');
        await expect(playingBtn).toHaveCount(1);
        const initialTrack = await playingBtn.getAttribute("data-track");
        expect(initialTrack).not.toBeNull();

        // 1. Repeating Period must NOT skip the active track.
        await dispatchRepeatKey(page, { key: ".", code: "Period" });
        await step(page, 2);
        await expect(playingBtn).toHaveAttribute("data-track", initialTrack ?? "");

        // 2. Fresh Period advances cleanly to the next track.
        await page.keyboard.press("Period");
        await step(page, 2);
        const nextTrack = await playingBtn.getAttribute("data-track");
        expect(nextTrack).not.toBeNull();
        expect(nextTrack).not.toBe(initialTrack);

        expect(errors).toEqual([]);
      },
    );
  },
);
