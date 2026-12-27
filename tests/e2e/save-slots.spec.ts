import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { openHarness, readHash, readState, resetPaused, step } from "./helpers";

type TitleMode = "fresh" | "continue" | "confirm" | null;
type BuiltSave = { payload: string; hash: string };
type SlotSeed = {
  slot1?: string | null;
  slot2?: string | null;
  slot3?: string | null;
  activeSlot?: "1" | "2" | "3" | null;
  legacy?: string | null;
};

const STORAGE_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
};

const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function bootGame(page: Page, query = ""): Promise<void> {
  await page.goto(`./classic.html${query}`);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
}

async function titleMode(page: Page): Promise<TitleMode> {
  return page.evaluate(() => window.__cloverhollow?.boot.title() ?? null);
}

async function clearAllSaves(page: Page): Promise<void> {
  await page.evaluate(async (keys) => {
    await window.__cloverhollow?.save.clear();
    for (const key of keys) localStorage.removeItem(key);
  }, ALL_STORAGE_KEYS);
}

async function seedSlots(page: Page, seed: SlotSeed): Promise<void> {
  await page.evaluate(
    ({ keys, allKeys, values }) => {
      for (const key of allKeys) localStorage.removeItem(key);
      if (values.slot1 !== undefined && values.slot1 !== null) {
        localStorage.setItem(keys.slot1, values.slot1);
      }
      if (values.slot2 !== undefined && values.slot2 !== null) {
        localStorage.setItem(keys.slot2, values.slot2);
      }
      if (values.slot3 !== undefined && values.slot3 !== null) {
        localStorage.setItem(keys.slot3, values.slot3);
      }
      if (values.activeSlot !== undefined && values.activeSlot !== null) {
        localStorage.setItem(keys.active, values.activeSlot);
      }
      if (values.legacy !== undefined && values.legacy !== null) {
        localStorage.setItem(keys.legacy, values.legacy);
      }
    },
    { keys: STORAGE_KEYS, allKeys: ALL_STORAGE_KEYS, values: seed },
  );
}

async function buildQaSave(page: Page, pack: string): Promise<BuiltSave> {
  await bootGame(page, `?qa=${pack}`);
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 0);
  const state = await readState(page);
  return { payload: serializeSave(state), hash: await readHash(page) };
}

async function waitForAutosave(page: Page): Promise<{ tick: number; hash: string }> {
  await page.waitForFunction(() => window.__cloverhollow?.save.last() !== null);
  const saved = await page.evaluate(() => window.__cloverhollow?.save.last() ?? null);
  if (saved === null) throw new Error("autosave did not complete");
  return saved;
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function walkDownstairsToKitchen(page: Page): Promise<string> {
  await hold(page, "ArrowUp", 30);
  for (let tick = 0; tick < 60; tick += 1) {
    await step(page, 1);
    const current = await readState(page);
    if (current.area === "kitchen" && current.transition === null) break;
  }
  expect((await readState(page)).area).toBe("kitchen");
  const saved = await waitForAutosave(page);
  const liveHash = await readHash(page);
  expect(saved.hash).toBe(liveHash);
  return liveHash;
}

async function talkAtBedroomWindow(page: Page): Promise<string> {
  await hold(page, "ArrowRight", 28);
  await hold(page, "ArrowUp", 18);
  await expect(page.locator(".sticker-prompt")).toBeVisible();

  await page.keyboard.down("z");
  await step(page, 1);
  await page.keyboard.up("z");
  await step(page, 2);
  await expect(page.locator(".sticker-dialogue")).toBeVisible();

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const current = await readState(page);
    if (current.dialogue === null) break;
    await page.keyboard.down("z");
    await step(page, 1);
    await page.keyboard.up("z");
    if ((await readState(page)).dialogue === null) break;
    await step(page, 2);
  }

  expect((await readState(page)).dialogue).toBeNull();
  expect((await readState(page)).area).toBe("bedroom");
  const saved = await waitForAutosave(page);
  const liveHash = await readHash(page);
  expect(saved.hash).toBe(liveHash);
  return liveHash;
}

test.describe("save slots and persistence", () => {
  test.describe.configure({ timeout: 120_000 });

  test(
    "3-slot Save Bookmarks isolate slots, restore exact hashes, and handle copy & erase",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await bootGame(page);
      await clearAllSaves(page);

      try {
        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("fresh");
        await expect(page.locator(".title-option-label")).toHaveText(["New game"]);
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 1 · Save Slots",
        );

        await page.keyboard.press("Enter");
        await step(page, 1);
        expect(await titleMode(page)).toBeNull();

        const slot1Hash = await walkDownstairsToKitchen(page);
        const afterSlot1 = await page.evaluate(
          (keys) => ({
            slot1: localStorage.getItem(keys.slot1),
            legacy: localStorage.getItem(keys.legacy),
            slot2: localStorage.getItem(keys.slot2),
            slot3: localStorage.getItem(keys.slot3),
          }),
          STORAGE_KEYS,
        );
        expect(afterSlot1.slot1).not.toBeNull();
        expect(afterSlot1.legacy).toBe(afterSlot1.slot1);
        expect(afterSlot1.slot2).toBeNull();
        expect(afterSlot1.slot3).toBeNull();

        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("continue");
        await expect(page.locator(".title-option-detail")).toHaveText("Kitchen · 0 stickers");

        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await expect(overlay).toHaveAttribute("role", "dialog");
        await expect(overlay).toHaveAttribute("aria-modal", "true");

        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card1.locator(".save-bookmark-active-badge")).toHaveText("Active");
        await expect(card1.locator(".save-bookmark-level")).toHaveAttribute(
          "title",
          /^Party Level \d+$/,
        );
        const card1Mastery = card1.locator(".save-bookmark-mastery-track[aria-valuetext][title]");
        await expect(card1Mastery).toHaveAttribute("aria-valuetext", /^\d+% Valley Mastery$/);
        await expect(card1Mastery).toHaveAttribute("title", /^Valley Mastery: \d+%$/);
        for (const [statKind, pattern] of [
          ["stickers", /^Stickers collected: \d+ of \d+$/],
          ["gems", /^Rainbow Star Gems found: \d+ of \d+$/],
          ["ribbons", /^Valley Merit Ribbons earned: \d+ of \d+$/],
        ] as const) {
          const statPill = card1.locator(`.save-bookmark-stat[data-stat="${statKind}"]`);
          await expect(statPill).toHaveAttribute("aria-label", pattern);
          await expect(statPill).toHaveAttribute("title", pattern);
        }
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await expect(card3.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");

        // Start a separate adventure in Bookmark 2 and verify Slot 1 remains untouched.
        await card2.locator('[data-action="start-fresh"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect((await readState(page)).area).toBe("bedroom");

        const slot2Hash = await talkAtBedroomWindow(page);
        expect(slot2Hash).not.toBe(slot1Hash);
        const afterSlot2 = await page.evaluate(
          (keys) => ({
            active: localStorage.getItem(keys.active),
            slot1: localStorage.getItem(keys.slot1),
            slot2: localStorage.getItem(keys.slot2),
            slot3: localStorage.getItem(keys.slot3),
          }),
          STORAGE_KEYS,
        );
        expect(afterSlot2.active).toBe("2");
        expect(afterSlot2.slot1).toBe(afterSlot1.slot1);
        expect(afterSlot2.slot2).not.toBeNull();
        expect(afterSlot2.slot3).toBeNull();

        // Reload, switch to Slot 1 and confirm exact state-hash restoration.
        await bootGame(page);
        await step(page, 1);
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 2 · Save Slots",
        );
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Fae's bedroom");

        await card1.locator('[data-action="play"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(slot1Hash);
        expect((await readState(page)).area).toBe("kitchen");

        // Reload, copy Slot 1 -> Slot 3, and verify two-step Erase confirmation on Slot 2.
        await bootGame(page);
        await step(page, 1);
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();

        const prompt = page.locator('.save-bookmarks-prompt[role="alertdialog"]');
        await card1.locator('[data-action="copy"]').click();
        await expect(prompt).toBeVisible();
        await expect(prompt.locator(".save-bookmarks-prompt-title")).toHaveText(
          "Copy Bookmark 1",
        );
        await prompt.locator('[data-prompt-action="copy-target"][data-target="3"]').click();
        await expect(prompt).toBeHidden();
        await expect(page.locator(".save-bookmarks-status")).toHaveText(
          "Copied Bookmark 1 to Bookmark 3!",
        );
        await expect(card3.locator(".save-bookmark-area")).toHaveText("Kitchen");

        await card2.locator('[data-action="erase"]').click();
        await expect(prompt).toBeVisible();
        await expect(prompt.locator(".save-bookmarks-prompt-title")).toHaveText(
          "Clear Bookmark 2?",
        );
        const keepBtn = prompt.locator('[data-prompt-action="cancel"]', {
          hasText: "Keep bookmark",
        });
        await expect(keepBtn).toBeFocused();
        await keepBtn.click();
        await expect(prompt).toBeHidden();
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Fae's bedroom");

        await card2.locator('[data-action="erase"]').click();
        await expect(prompt).toBeVisible();
        await prompt.locator('[data-prompt-action="confirm-erase"]').click();
        await expect(prompt).toBeHidden();
        await expect(page.locator(".save-bookmarks-status")).toHaveText("Cleared Bookmark 2.");
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");

        // Reload and verify Slot 3 copy launches with Slot 1's exact hash.
        await bootGame(page);
        await step(page, 1);
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await card3.locator('[data-action="play"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(slot1Hash);

        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );

  test(
    "legacy single-key save migrates cleanly into Bookmark 1 without data loss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });

      try {
        const legacySave = await buildQaSave(page, "bay-bluebird");
        await seedSlots(page, { legacy: legacySave.payload });

        await bootGame(page);
        await step(page, 1);

        const migrated = await page.evaluate(
          (keys) => ({
            slot1: localStorage.getItem(keys.slot1),
            slot2: localStorage.getItem(keys.slot2),
            slot3: localStorage.getItem(keys.slot3),
          }),
          STORAGE_KEYS,
        );
        expect(migrated.slot1).toBe(legacySave.payload);
        expect(migrated.slot2).toBeNull();
        expect(migrated.slot3).toBeNull();

        expect(await titleMode(page)).toBe("continue");
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 1 · Save Slots",
        );

        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Bubblegum Bay");
        await expect(card1).toHaveClass(/is-active/);
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await expect(card3.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");

        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden();

        await page.keyboard.press("Enter");
        await step(page, 1);
        expect(await titleMode(page)).toBeNull();
        expect(await readHash(page)).toBe(legacySave.hash);
        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );

  test("autosave on area arrival survives full page reload", async ({ page }) => {
    await openHarness(page);
    await clearAllSaves(page);

    try {
      await resetPaused(page, "new-game");
      await hold(page, "ArrowUp", 30);
      await step(page, 60);
      expect((await readState(page)).area, "bedroom door leads downstairs").toBe("kitchen");
      const saved = await waitForAutosave(page);
      expect(saved.hash).toMatch(/^[0-9a-f]{8}$/);

      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      const loaded = await page.evaluate(() => window.__cloverhollow?.save.loaded() ?? null);
      expect(loaded, "reload resumes from save with identical hash").toEqual(saved);
      expect((await readState(page)).area).toBe("kitchen");

      await clearAllSaves(page);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      expect(await page.evaluate(() => window.__cloverhollow?.save.loaded() ?? null)).toBeNull();
      expect((await readState(page)).area).toBe("bedroom");
    } finally {
      await clearAllSaves(page);
    }
  });

  test(
    "@smoke Saved Slot 1 autosave toast pauses on hover/focus with hairline bar & Enter dismiss",
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await clearAllSaves(page);

      try {
        await resetPaused(page, "plaza");
        await step(page, 2);

        const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
        await page.evaluate(() => window.__cloverhollow?.resume());
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
          .toBeGreaterThanOrEqual(startTick + 3);

        const toast = page.locator(".save-toast");
        await expect(toast).toBeHidden();

        // Open and close Journal in live overworld so Slot 1 autosave fires live with .save-toast.
        await page.keyboard.down("j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.keyboard.up("j");

        await page.locator(".journal-close").click();
        await expect(page.locator(".journal-book")).toBeHidden();

        await expect(toast).toBeVisible();
        // Hover immediately to engage WCAG 2.2.1 pause before 1800ms auto-dismiss elapses.
        await toast.hover();
        await expect(toast).toHaveClass(/is-paused/);
        await expect(toast).toHaveAttribute("data-slot", "1");
        await expect(toast).toHaveAttribute("tabindex", "0");
        await expect(toast).toHaveAttribute("title", "Click or press Enter to dismiss");
        await expect(toast.locator(".save-toast-label")).toHaveText("Saved");
        await expect(toast.locator(".save-toast-slot")).toHaveText("Slot 1");
        await expect(toast.locator(".toast-pause-bar")).toBeVisible();
        await expect(toast.locator(".toast-pause-fill")).toHaveCount(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForFunction(() => {
            const el = document.querySelector(".save-toast");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
          });
          await page.screenshot({
            path: "art/review/m554-save-toast-pause-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }
        await page.mouse.move(8, 8);
        await expect(toast).not.toHaveClass(/is-paused/);

        // WCAG 2.2.1 focus pause + WCAG 2.1.1 Enter dismiss
        await toast.focus();
        await expect(toast).toHaveClass(/is-paused/);
        await page.keyboard.press("Enter");
        await expect(toast).toBeHidden();
        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );
});
