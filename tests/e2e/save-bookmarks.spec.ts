import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { readHash, readState, step } from "./helpers";

function stickerCatalogueTotal(): number {
  const parsed: unknown = JSON.parse(readFileSync("content/stickers.json", "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("catalogue" in parsed)) return 0;
  return Array.isArray(parsed.catalogue) ? parsed.catalogue.length : 0;
}

const TOTAL_STICKERS = stickerCatalogueTotal();

declare global {
  interface Window {
    __gamepadState?: { buttons: boolean[]; axes: number[] };
  }
}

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
} as const;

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
  await page.goto(`./${query}`);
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

async function waitForPortraitsDecoded(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const imgs = Array.from(
      document.querySelectorAll(
        ".save-bookmarks-overlay .save-bookmark-portrait:not([hidden]) " +
          ".save-bookmark-portrait-img",
      ),
    ).filter((node): node is HTMLElement => node instanceof HTMLElement);
    return (
      imgs.length > 0 &&
      imgs.every((el) => !el.hidden && el.style.backgroundImage.includes("url("))
    );
  });
  await page.evaluate(async () => {
    const urls = new Set<string>();
    const imgs = document.querySelectorAll(
      ".save-bookmarks-overlay .save-bookmark-portrait:not([hidden]) " +
        ".save-bookmark-portrait-img",
    );
    for (const node of imgs) {
      if (!(node instanceof HTMLElement)) continue;
      const match = node.style.backgroundImage.match(/url\("?([^")]+)"?\)/);
      const src = match?.[1];
      if (src !== undefined) urls.add(src);
    }
    await Promise.all(
      Array.from(urls).map(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
      }),
    );
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function buildQaSave(page: Page, pack: string): Promise<BuiltSave> {
  await bootGame(page, `?qa=${pack}`);
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 0);
  const state = await readState(page);
  return { payload: serializeSave(state), hash: await readHash(page) };
}

async function buildRichExplorerSave(page: Page): Promise<BuiltSave> {
  await bootGame(page, "?qa=clubhouse");
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 1);
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const cmd of [
    "stickers all",
    "prizes all",
    "fish all",
    "gems all",
    "keepsakes on",
  ]) {
    await page.keyboard.type(cmd);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 1);
  const state = await readState(page);
  return { payload: serializeSave(state), hash: await readHash(page) };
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

async function pressTitlePad(page: Page, button: number): Promise<void> {
  await setPad(page, { buttons: [button] });
  await step(page, 1);
  await setPad(page, {});
  await step(page, 1);
}

async function pressBookmarksPad(page: Page, button: number): Promise<void> {
  await setPad(page, { buttons: [button] });
  await setPad(page, {});
}

async function tapLocator(page: Page, locator: Locator): Promise<void> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("target element is not visible for touch tap");
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function waitForAutosave(page: Page): Promise<{ tick: number; hash: string }> {
  await page.waitForFunction(() => window.__cloverhollow?.save.last() !== null);
  const saved = await page.evaluate(() => window.__cloverhollow?.save.last() ?? null);
  if (saved === null) throw new Error("autosave did not complete");
  return saved;
}

async function walkDownstairsToKitchen(page: Page): Promise<string> {
  await page.keyboard.down("ArrowUp");
  await step(page, 30);
  await page.keyboard.up("ArrowUp");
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
  await page.keyboard.down("ArrowRight");
  await step(page, 28);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowUp");
  await step(page, 18);
  await page.keyboard.up("ArrowUp");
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

async function measureButtonBoxes(
  page: Page,
  selector: string,
): Promise<
  Array<{ label: string; x: number; y: number; width: number; height: number }>
> {
  return page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel)).filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    );
    const results: Array<{
      label: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }> = [];
    for (const node of nodes) {
      if (node.hidden || node.offsetParent === null) continue;
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = node.getBoundingClientRect();
      results.push({
        label: (node.textContent ?? node.getAttribute("aria-label") ?? "").trim(),
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    }
    return results;
  }, selector);
}

function assertButtonsInViewportNoOverlap(
  boxes: readonly { label: string; x: number; y: number; width: number; height: number }[],
  viewport: { width: number; height: number },
): void {
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.width, `button "${box.label}" width >= 44`).toBeGreaterThanOrEqual(44);
    expect(box.height, `button "${box.label}" height >= 44`).toBeGreaterThanOrEqual(44);
    expect(box.x, `button "${box.label}" left >= 0`).toBeGreaterThanOrEqual(0);
    expect(box.y, `button "${box.label}" top >= 0`).toBeGreaterThanOrEqual(0);
    expect(
      box.x + box.width,
      `button "${box.label}" right <= ${viewport.width}`,
    ).toBeLessThanOrEqual(viewport.width + 0.5);
    expect(
      box.y + box.height,
      `button "${box.label}" bottom <= ${viewport.height}`,
    ).toBeLessThanOrEqual(viewport.height + 0.5);
  }
  for (let i = 0; i < boxes.length; i += 1) {
    const a = boxes[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < boxes.length; j += 1) {
      const b = boxes[j];
      if (b === undefined) continue;
      const separated =
        a.x + a.width <= b.x + 0.5 ||
        b.x + b.width <= a.x + 0.5 ||
        a.y + a.height <= b.y + 0.5 ||
        b.y + b.height <= a.y + 0.5;
      expect(
        separated,
        `buttons "${a.label}" and "${b.label}" must not overlap`,
      ).toBe(true);
    }
  }
}

test.describe("3-Slot Storybook Save Bookmarks & Title Experience", () => {
  test.describe.configure({ timeout: 120_000 });

  test(
    "3-slot creation, active-slot isolation, and exact hash restoration across reload",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await bootGame(page);
      await clearAllSaves(page);

      try {
        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("fresh");
        await expect(page.locator(".title-option-label")).toHaveText(["New game"]);
        await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 1 · Save Slots",
        );

        await page.keyboard.press("Enter");
        await step(page, 1);
        expect(await titleMode(page)).toBeNull();

        const slot1Hash = await walkDownstairsToKitchen(page);
        const afterSlot1Storage = await page.evaluate((keys) => ({
          slot1: localStorage.getItem(keys.slot1),
          legacy: localStorage.getItem(keys.legacy),
          slot2: localStorage.getItem(keys.slot2),
          slot3: localStorage.getItem(keys.slot3),
        }), STORAGE_KEYS);
        expect(afterSlot1Storage.slot1).not.toBeNull();
        expect(afterSlot1Storage.legacy).toBe(afterSlot1Storage.slot1);
        expect(afterSlot1Storage.slot2).toBeNull();
        expect(afterSlot1Storage.slot3).toBeNull();

        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("continue");
        await expect(page.locator(".title-option-detail")).toHaveText("Kitchen · 0 stickers");

        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await expect(overlay).toHaveAttribute("role", "dialog");
        await expect(overlay).toHaveAttribute("aria-modal", "true");
        await expect(overlay).toHaveAttribute("aria-labelledby", "save-bookmarks-title");
        await waitForPortraitsDecoded(page);

        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card1.locator(".save-bookmark-active-badge")).toBeVisible();
        await expect(card1.locator(".save-bookmark-active-badge")).toHaveText("Active");
        const slot1Members = await card1
          .locator(".save-bookmark-portrait:not([hidden])")
          .evaluateAll((nodes) =>
            nodes
              .filter((node): node is HTMLElement => node instanceof HTMLElement)
              .map((node) => node.dataset.member ?? ""),
          );
        expect(slot1Members).toEqual(["fae", "maddie"]);
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await expect(card3.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");

        await card2.locator('[data-action="start-fresh"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect((await readState(page)).area).toBe("bedroom");

        const slot2Hash = await talkAtBedroomWindow(page);
        expect(slot2Hash).not.toBe(slot1Hash);

        const afterSlot2Storage = await page.evaluate((keys) => ({
          active: localStorage.getItem(keys.active),
          slot1: localStorage.getItem(keys.slot1),
          slot2: localStorage.getItem(keys.slot2),
          slot3: localStorage.getItem(keys.slot3),
        }), STORAGE_KEYS);
        expect(afterSlot2Storage.active).toBe("2");
        expect(afterSlot2Storage.slot2).not.toBeNull();
        expect(afterSlot2Storage.slot1).toBe(afterSlot1Storage.slot1);
        expect(afterSlot2Storage.slot3).toBeNull();

        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("continue");
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 2 · Save Slots",
        );
        await expect(page.locator(".title-option-detail")).toContainText("Fae's bedroom");

        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await waitForPortraitsDecoded(page);
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Kitchen");
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Fae's bedroom");
        await expect(card2).toHaveClass(/is-active/);
        await expect(card3.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await captureReview(page, testInfo, "e24-save-bookmarks-desktop-1280");

        await card1.locator('[data-action="play"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(slot1Hash);
        expect((await readState(page)).area).toBe("kitchen");

        await bootGame(page);
        await step(page, 1);
        await expect(page.locator(".title-bookmarks-label")).toHaveText(
          "Bookmark 1 · Save Slots",
        );
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await card2.locator('[data-action="play"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(slot2Hash);
        expect((await readState(page)).area).toBe("bedroom");

        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );

  test(
    "populated bookmarks showcase (4 party portraits, explorer/legend crown), " +
      "Copy Slot, and two-step cozy Erase",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });

      try {
        const richSave = await buildRichExplorerSave(page);
        const baySave = await buildQaSave(page, "bay-bluebird");
        await seedSlots(page, {
          slot1: richSave.payload,
          slot2: baySave.payload,
          activeSlot: "1",
        });

        await bootGame(page);
        await step(page, 1);
        expect(await titleMode(page)).toBe("continue");
        await expect(page.locator(".title-option-detail")).toHaveText(
          "Clubhouse · ★ 100% Valley Explorer",
        );
        await captureReview(page, testInfo, "e24-title-bookmarks-1280");

        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await waitForPortraitsDecoded(page);

        const card1 = page.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = page.locator('.save-bookmark-card[data-slot="3"]');

        const members = await card1
          .locator(".save-bookmark-portrait:not([hidden])")
          .evaluateAll((nodes) =>
            nodes
              .filter((node): node is HTMLElement => node instanceof HTMLElement)
              .map((node) => node.dataset.member ?? ""),
          );
        expect(members.slice().sort()).toEqual(["fae", "jordan", "maddie", "sue"]);
        await expect(
          card1.locator('[data-stat="stickers"] .save-bookmark-stat-val'),
        ).toHaveText(`${TOTAL_STICKERS}/${TOTAL_STICKERS}`);
        await expect(
          card1.locator('[data-stat="gems"] .save-bookmark-stat-val'),
        ).toHaveText("7/7");
        await expect(card1.locator(".save-bookmark-crown-pill")).toBeVisible();
        await expect(card1.locator(".save-bookmark-crown-pill")).toHaveText(
          /★ (Explorer|Legend)/,
        );
        await expect(card1.locator(".save-bookmark-crown-banner")).toBeVisible();
        await captureReview(page, testInfo, "e24-save-bookmarks-rich-1280");

        // Copy Slot 1 -> Slot 3.
        await card1.locator('[data-action="copy"]').click();
        const prompt = page.locator('.save-bookmarks-prompt[role="alertdialog"]');
        await expect(prompt).toBeVisible();
        await expect(prompt.locator(".save-bookmarks-prompt-title")).toHaveText(
          "Copy Bookmark 1",
        );
        await prompt
          .locator('[data-prompt-action="copy-target"][data-target="3"]')
          .click();
        await expect(prompt).toBeHidden();
        await expect(page.locator(".save-bookmarks-status")).toHaveText(
          "Copied Bookmark 1 to Bookmark 3!",
        );
        await expect(card3.locator(".save-bookmark-area")).toHaveText("Clubhouse");
        await expect(
          card3.locator('[data-stat="stickers"] .save-bookmark-stat-val'),
        ).toHaveText(`${TOTAL_STICKERS}/${TOTAL_STICKERS}`);
        await expect(
          card3.locator('[data-stat="gems"] .save-bookmark-stat-val'),
        ).toHaveText("7/7");

        // Two-step Erase on Bookmark 2: Keep first, then confirm.
        await card2.locator('[data-action="erase"]').click();
        await expect(prompt).toBeVisible();
        await expect(prompt.locator(".save-bookmarks-prompt-title")).toHaveText(
          "Clear Bookmark 2?",
        );
        const keepBtn = prompt.locator('[data-prompt-action="cancel"]', {
          hasText: "Keep bookmark",
        });
        await expect(keepBtn).toBeFocused();
        await captureReview(page, testInfo, "e24-save-bookmarks-erase-1280");

        await keepBtn.click();
        await expect(prompt).toBeHidden();
        await expect(card2.locator(".save-bookmark-area")).toHaveText("Bubblegum Bay");

        await card2.locator('[data-action="erase"]').click();
        await expect(prompt).toBeVisible();
        await prompt.locator('[data-prompt-action="confirm-erase"]').click();
        await expect(prompt).toBeHidden();
        await expect(page.locator(".save-bookmarks-status")).toHaveText(
          "Cleared Bookmark 2.",
        );
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await expect(card2.locator('[data-action="start-fresh"]')).toBeVisible();
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Clubhouse");
        await expect(card3.locator(".save-bookmark-area")).toHaveText("Clubhouse");

        // Reload and verify persistence + exact hash of Bookmark 3 copy.
        await bootGame(page);
        await step(page, 1);
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");
        await expect(card1.locator(".save-bookmark-area")).toHaveText("Clubhouse");
        await expect(card3.locator(".save-bookmark-area")).toHaveText("Clubhouse");
        await card3.locator('[data-action="play"]').click();
        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(richSave.hash);

        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );

  test(
    "keyboard (B, Arrows, Enter, Escape), gamepad (Y, D-Pad, A, B), and WCAG focus restoration",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await installGamepad(page);

      try {
        const slot1Save = await buildQaSave(page, "breakfast");
        const slot2Save = await buildQaSave(page, "bay-bluebird");
        await seedSlots(page, {
          slot1: slot1Save.payload,
          slot2: slot2Save.payload,
          activeSlot: "1",
        });

        await bootGame(page);
        await step(page, 1);
        const overlay = page.locator(".save-bookmarks-overlay");
        const trigger = page.locator(".title-bookmarks-btn");
        const card1Play = page.locator('.save-bookmark-card[data-slot="1"] [data-action="play"]');
        const card2 = page.locator('.save-bookmark-card[data-slot="2"]');
        const card2Play = card2.locator('[data-action="play"]');
        const card2Copy = card2.locator('[data-action="copy"]');

        // Keyboard navigation & WCAG focus restoration.
        await page.keyboard.press("KeyB");
        await expect(overlay).toBeVisible();
        await expect(card1Play).toBeFocused();

        await page.keyboard.press("ArrowDown");
        await expect(card2Play).toBeFocused();
        await expect(card2).toHaveClass(/is-selected/);

        await page.keyboard.press("ArrowRight");
        await expect(card2Copy).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(overlay).toBeHidden();
        await expect(trigger).toBeFocused();

        // Gamepad navigation (Y open, D-Pad Down, B close + focus restore).
        await pressTitlePad(page, 3);
        await expect(overlay).toBeVisible();
        await expect(card1Play).toBeFocused();

        await pressBookmarksPad(page, 13);
        await expect(card2).toHaveClass(/is-selected/);
        await expect(card2Play).toBeFocused();

        await pressBookmarksPad(page, 1);
        await expect(overlay).toBeHidden();
        await expect(trigger).toBeFocused();

        // Re-open with Y, move to Bookmark 2 with D-Pad Down, launch with A.
        await pressTitlePad(page, 3);
        await expect(overlay).toBeVisible();
        await pressBookmarksPad(page, 13);
        await expect(card2).toHaveClass(/is-selected/);
        await pressBookmarksPad(page, 0);

        await expect.poll(() => titleMode(page)).toBeNull();
        await step(page, 0);
        expect(await readHash(page)).toBe(slot2Save.hash);

        expect(errors).toEqual([]);
      } finally {
        await clearAllSaves(page);
      }
    },
  );

  test(
    "phone landscape (874x402 touch): >=44px touch targets, zero clipping/overlap, copy & erase",
    { tag: "@smoke" },
    async ({ browser, page }, testInfo) => {
      const desktopErrors = collectErrors(page);
      const richSave = await buildRichExplorerSave(page);
      const baySave = await buildQaSave(page, "bay-bluebird");
      await clearAllSaves(page);

      const viewport = { width: 874, height: 402 };
      const context = await browser.newContext({ viewport, hasTouch: true });
      const phone = await context.newPage();
      const phoneErrors = collectErrors(phone);

      try {
        await bootGame(phone, "?touch=1");
        await seedSlots(phone, {
          slot1: richSave.payload,
          slot2: baySave.payload,
          activeSlot: "1",
        });
        await bootGame(phone, "?touch=1");
        await step(phone, 1);

        const trigger = phone.locator(".title-bookmarks-btn");
        await expect(trigger).toBeVisible();
        const titleGeometry = await phone.evaluate((vp) => {
          const btn = document.querySelector(".title-bookmarks-btn");
          const plate = document.querySelector(".title-plate");
          const options = Array.from(document.querySelectorAll(".title-option"));
          if (!(btn instanceof HTMLElement) || !(plate instanceof HTMLElement)) return null;
          const bRect = btn.getBoundingClientRect();
          const intersects = (other: DOMRect): boolean =>
            !(
              bRect.right <= other.left ||
              other.right <= bRect.left ||
              bRect.bottom <= other.top ||
              other.bottom <= bRect.top
            );
          const optionOverlap = options.some((opt) => {
            if (!(opt instanceof HTMLElement) || opt.offsetParent === null) return false;
            return intersects(opt.getBoundingClientRect());
          });
          return {
            height: bRect.height,
            inside:
              bRect.left >= 0 &&
              bRect.top >= 0 &&
              bRect.right <= vp.width + 0.5 &&
              bRect.bottom <= vp.height + 0.5,
            overlapsPlate: intersects(plate.getBoundingClientRect()),
            overlapsOption: optionOverlap,
          };
        }, viewport);
        expect(titleGeometry).not.toBeNull();
        expect(titleGeometry?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(titleGeometry?.inside).toBe(true);
        expect(titleGeometry?.overlapsPlate).toBe(false);
        expect(titleGeometry?.overlapsOption).toBe(false);

        await captureReview(phone, testInfo, "e24-title-bookmarks-874");

        await tapLocator(phone, trigger);
        const overlay = phone.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await waitForPortraitsDecoded(phone);
        await phone.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((item) => item.effect?.getComputedTiming().iterations !== Infinity)
              .map((item) => item.finished.catch(() => undefined)),
          ),
        );
        await captureReview(phone, testInfo, "e24-save-bookmarks-phone-874");

        const cardRect = await phone.locator(".save-bookmarks-card").boundingBox();
        expect(cardRect).not.toBeNull();
        if (cardRect !== null) {
          expect(cardRect.x).toBeGreaterThanOrEqual(0);
          expect(cardRect.y).toBeGreaterThanOrEqual(0);
          expect(cardRect.x + cardRect.width).toBeLessThanOrEqual(viewport.width + 0.5);
          expect(cardRect.y + cardRect.height).toBeLessThanOrEqual(viewport.height + 0.5);
        }

        const cardButtons = await measureButtonBoxes(
          phone,
          ".save-bookmarks-card .save-bookmarks-close, " +
            ".save-bookmarks-card .save-bookmark-btn",
        );
        assertButtonsInViewportNoOverlap(cardButtons, viewport);

        // Verify WCAG AA contrast >= 4.5:1 on visible bookmark text & buttons.
        const contrastFailures = await phone.evaluate(() => {
          const channel = (value: number): number => {
            const part = value / 255;
            return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
          };
          const lum = (r: number, g: number, b: number): number =>
            0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
          const parseRgba = (
            raw: string,
          ): { r: number; g: number; b: number; a: number } | null => {
            const nums = raw.match(/\d+(?:\.\d+)?/g)?.map(Number);
            if (nums === undefined || nums.length < 3) return null;
            return {
              r: nums[0] ?? 0,
              g: nums[1] ?? 0,
              b: nums[2] ?? 0,
              a: nums[3] ?? 1,
            };
          };
          const bgLuminances = (el: HTMLElement): number[] => {
            let cur: HTMLElement | null = el;
            while (cur !== null) {
              const style = getComputedStyle(cur);
              const bg = parseRgba(style.backgroundColor);
              if (bg !== null && bg.a > 0.5) return [lum(bg.r, bg.g, bg.b)];
              if (style.backgroundImage.includes("gradient")) {
                const matches = style.backgroundImage.match(/rgba?\([^)]+\)/g) ?? [];
                const stops = matches
                  .map(parseRgba)
                  .filter(
                    (c): c is { r: number; g: number; b: number; a: number } =>
                      c !== null && c.a > 0.5,
                  );
                if (stops.length > 0) return stops.map((c) => lum(c.r, c.g, c.b));
              }
              cur = cur.parentElement;
            }
            return [lum(251, 246, 232)];
          };
          const selectors = [
            ".save-bookmarks-title",
            ".save-bookmarks-count",
            ".save-bookmarks-close",
            ".save-bookmark-label",
            ".save-bookmark-active-badge",
            ".save-bookmark-crown-pill",
            ".save-bookmark-area",
            ".save-bookmark-meta",
            ".save-bookmark-stat",
            ".save-bookmark-crown-banner",
            ".save-bookmark-empty-title",
            ".save-bookmark-empty-sub",
            ".save-bookmark-btn",
            ".save-bookmarks-hint",
          ];
          const failures: Array<{ text: string; ratio: number }> = [];
          for (const sel of selectors) {
            for (const node of document.querySelectorAll(sel)) {
              if (!(node instanceof HTMLElement)) continue;
              if (node.hidden || node.offsetParent === null) continue;
              const style = getComputedStyle(node);
              if (style.display === "none" || style.visibility === "hidden") continue;
              const fg = parseRgba(style.color);
              if (fg === null) continue;
              const fgLum = lum(fg.r, fg.g, fg.b);
              const bgs = bgLuminances(node);
              const minRatio = Math.min(
                ...bgs.map((bgLum) => (Math.max(fgLum, bgLum) + 0.05) /
                  (Math.min(fgLum, bgLum) + 0.05)),
              );
              if (minRatio < 4.5) {
                failures.push({
                  text: (node.textContent ?? sel).trim(),
                  ratio: Number(minRatio.toFixed(2)),
                });
              }
            }
          }
          return failures;
        });
        expect(contrastFailures).toEqual([]);

        // Tap Copy on Bookmark 1 -> verify prompt buttons -> copy to Bookmark 3.
        const card1 = phone.locator('.save-bookmark-card[data-slot="1"]');
        const card2 = phone.locator('.save-bookmark-card[data-slot="2"]');
        const card3 = phone.locator('.save-bookmark-card[data-slot="3"]');
        const prompt = phone.locator('.save-bookmarks-prompt[role="alertdialog"]');

        await tapLocator(phone, card1.locator('[data-action="copy"]'));
        await expect(prompt).toBeVisible();
        const copyPromptButtons = await measureButtonBoxes(
          phone,
          ".save-bookmarks-prompt .save-bookmarks-prompt-btn",
        );
        assertButtonsInViewportNoOverlap(copyPromptButtons, viewport);
        await tapLocator(
          phone,
          prompt.locator('[data-prompt-action="copy-target"][data-target="3"]'),
        );
        await expect(prompt).toBeHidden();
        await expect(phone.locator(".save-bookmarks-status")).toHaveText(
          "Copied Bookmark 1 to Bookmark 3!",
        );
        await expect(card3.locator(".save-bookmark-area")).toHaveText("Clubhouse");

        // Tap Erase on Bookmark 2 -> verify prompt buttons -> confirm clear.
        await tapLocator(phone, card2.locator('[data-action="erase"]'));
        await expect(prompt).toBeVisible();
        const erasePromptButtons = await measureButtonBoxes(
          phone,
          ".save-bookmarks-prompt .save-bookmarks-prompt-btn",
        );
        assertButtonsInViewportNoOverlap(erasePromptButtons, viewport);
        await tapLocator(phone, prompt.locator('[data-prompt-action="confirm-erase"]'));
        await expect(prompt).toBeHidden();
        await expect(phone.locator(".save-bookmarks-status")).toHaveText(
          "Cleared Bookmark 2.",
        );
        await expect(card2.locator(".save-bookmark-empty-title")).toHaveText("Empty Bookmark");

        expect(desktopErrors).toEqual([]);
        expect(phoneErrors).toEqual([]);
      } finally {
        await clearAllSaves(phone);
        await context.close();
      }
    },
  );

  test(
    "automatic one-time legacy migration from cloverhollow-save into Bookmark 1",
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });

      try {
        const legacySave = await buildQaSave(page, "bay-bluebird");
        await seedSlots(page, { legacy: legacySave.payload });

        await bootGame(page);
        await step(page, 1);

        const migrated = await page.evaluate((keys) => ({
          slot1: localStorage.getItem(keys.slot1),
          slot2: localStorage.getItem(keys.slot2),
          slot3: localStorage.getItem(keys.slot3),
        }), STORAGE_KEYS);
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
});
