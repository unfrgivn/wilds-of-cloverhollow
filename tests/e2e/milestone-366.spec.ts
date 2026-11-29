import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readHash,
  readState,
  recording,
  resetPaused,
  step,
} from "./helpers";

const STORAGE_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
} as const;

const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

async function bootGame(page: Page, query = ""): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
}

async function clearAllSaves(page: Page): Promise<void> {
  await page.evaluate(async (keys) => {
    await window.__cloverhollow?.save.clear();
    for (const key of keys) localStorage.removeItem(key);
  }, ALL_STORAGE_KEYS);
}

test.describe(
  "Milestone 366: Title Confirm KeyB & Digit1/Digit2 + Credits Digit1–Digit4 Frame Jump",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Title Screen Digit2 opens Confirm, KeyB cancels back to Title, and Digit1 launches Continue",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await bootGame(page, "?qa=breakfast");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 0);
        const savedState = await readState(page);
        const savedHash = await readHash(page);
        const payload = serializeSave(savedState);

        try {
          await page.evaluate(
            ({ keys, allKeys, slotPayload }) => {
              for (const key of allKeys) localStorage.removeItem(key);
              localStorage.setItem(keys.slot1, slotPayload);
              localStorage.setItem(keys.active, "1");
            },
            { keys: STORAGE_KEYS, allKeys: ALL_STORAGE_KEYS, slotPayload: payload },
          );

          await bootGame(page);
          await step(page, 1);

          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "continue",
          );
          const confirmDialog = page.locator(".title-confirm");
          await expect(confirmDialog).toBeHidden();

          // Real Digit2 in continue mode opens the "Start a new game?" confirm modal.
          await page.keyboard.press("Digit2");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "confirm",
          );
          await expect(confirmDialog).toBeVisible();

          // Real KeyB in confirm mode cancels back to Title Screen (does not open Save Bookmarks).
          await page.keyboard.press("KeyB");
          await step(page, 1);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
            "continue",
          );
          await expect(confirmDialog).toBeHidden();
          await expect(page.locator(".save-bookmarks-overlay")).toBeHidden();

          // Real Digit1 in continue mode launches Continue cleanly with exact saved hash.
          await page.keyboard.press("Digit1");
          await step(page, 0);
          expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBeNull();
          expect(await readHash(page)).toBe(savedHash);
          expect(errors).toEqual([]);
        } finally {
          await clearAllSaves(page);
        }
      },
    );

    test(
      "Ending Credits Digit3 jumps to starlight and Digit4 jumps to seaside with live status",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.addInitScript(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
        });
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        const frame = page.locator(".credits-postcard-frame");
        const figure = page.locator("figure.credits-postcard");
        const frameLive = page.locator(".credits-frame-live");

        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");
        await expect(frame).toHaveAttribute("data-frame", "classic");

        // Real Digit3 jumps directly to starlight ("Starlight Night").
        await page.keyboard.press("Digit3");
        await expect(frame).toHaveAttribute("data-frame", "starlight");
        await expect(figure).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Starlight Night frame)",
        );
        await expect(frameLive).toHaveText("Postcard frame: Starlight Night");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("starlight");

        // Real Digit4 jumps directly to seaside ("Seaside Shell").
        await page.keyboard.press("Digit4");
        await expect(frame).toHaveAttribute("data-frame", "seaside");
        await expect(figure).toHaveAttribute(
          "aria-label",
          "Save commemorative ending postcard (Seaside Shell frame)",
        );
        await expect(frameLive).toHaveText("Postcard frame: Seaside Shell");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("seaside");

        // Real Digit1 jumps directly back to classic ("Classic Cream").
        await page.keyboard.press("Digit1");
        await expect(frame).toHaveAttribute("data-frame", "classic");
        await expect(frameLive).toHaveText("Postcard frame: Classic Cream");
        expect(
          await page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame")),
        ).toBe("classic");

        expect(errors).toEqual([]);
      },
    );
  },
);
