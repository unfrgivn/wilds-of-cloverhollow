import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readBattle,
  readHash,
  readState,
  recording,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

const STORAGE_KEYS = [
  "CapacitorStorage.cloverhollow-save",
  "CapacitorStorage.cloverhollow-save-slot-1",
  "CapacitorStorage.cloverhollow-save-slot-2",
  "CapacitorStorage.cloverhollow-save-slot-3",
  "CapacitorStorage.cloverhollow-active-slot",
  "CapacitorStorage.cloverhollow-save-meta",
  "CapacitorStorage.cloverhollow-discoveries",
] as const;

type ButtonBox = { label: string; x: number; y: number; width: number; height: number };

async function clearAllSaveStorage(page: Page): Promise<void> {
  await page.evaluate(async (keys) => {
    await window.__cloverhollow?.save.clear();
    for (const key of keys) localStorage.removeItem(key);
  }, STORAGE_KEYS);
}

async function waitForAutosaveAfter(
  page: Page,
  afterTick: number,
): Promise<{ tick: number; hash: string }> {
  await page.waitForFunction(
    (minTick) => {
      const last = window.__cloverhollow?.save.last();
      return last !== null && last !== undefined && last.tick > minTick;
    },
    afterTick,
    { timeout: 15_000 },
  );
  const saved = await page.evaluate(() => window.__cloverhollow?.save.last() ?? null);
  if (saved === null) throw new Error("autosave did not finish");
  return saved;
}

async function holdLiveUntil(
  page: Page,
  key: string,
  predicate: () => boolean,
  arg?: unknown,
): Promise<void> {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(predicate, arg, { timeout: 15_000, polling: "raf" });
  } finally {
    await page.keyboard.up(key);
  }
}

async function tapKeyPaused(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function measureVisibleButtons(page: Page, selector: string): Promise<ButtonBox[]> {
  return page.evaluate((sel) => {
    const out: ButtonBox[] = [];
    for (const node of document.querySelectorAll(sel)) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.closest("[hidden]") !== null || node.offsetParent === null) continue;
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        continue;
      }
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      out.push({
        label: (node.textContent ?? node.getAttribute("aria-label") ?? "").trim().slice(0, 28),
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    }
    return out;
  }, selector);
}

function assertNoButtonOverlap(boxes: readonly ButtonBox[]): void {
  for (let i = 0; i < boxes.length; i += 1) {
    const a = boxes[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < boxes.length; j += 1) {
      const b = boxes[j];
      if (b === undefined) continue;
      const apart =
        a.x + a.width <= b.x + 1 ||
        b.x + b.width <= a.x + 1 ||
        a.y + a.height <= b.y + 1 ||
        b.y + b.height <= a.y + 1;
      expect(apart, `controls "${a.label}" and "${b.label}" must not overlap`).toBe(true);
    }
  }
}

async function captureShowcase(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_E29_SHOWCASE !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Elevation Track E29: Final Ship Sign-Off & Onboarding Verification", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "live onboarding: Title -> Save Bookmarks -> Dawn Wakeup -> Bedroom -> Kitchen -> Plaza",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      const failedAssets: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("response", (res) => {
        if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await clearAllSaveStorage(page);

      try {
        // 1. Real unpaused boot shows Living Title Screen + 3-Slot Save Bookmarks trigger.
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator(".title-screen")).toBeVisible();
        await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
        expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("fresh");
        expect(await page.evaluate(() => window.__cloverhollow?.isPaused())).toBe(false);

        // Verify Living Title ambient clock advances while underlying state hash stays frozen.
        const initialTitleHash = await readHash(page);
        await page.waitForFunction(
          () =>
            document.documentElement.dataset.titleLife === "live" &&
            Number(document.documentElement.dataset.titleClock ?? "0") > 0,
          undefined,
          { timeout: 10_000, polling: "raf" },
        );
        expect(await readHash(page)).toBe(initialTitleHash);

        // Open Save Bookmarks overlay, verify 3 clean slots with zero control overlap.
        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await expect(page.locator(".save-bookmark-card")).toHaveCount(3);
        const bookmarkButtons = await measureVisibleButtons(
          page,
          ".save-bookmarks-overlay button",
        );
        expect(bookmarkButtons.length).toBeGreaterThanOrEqual(4);
        assertNoButtonOverlap(bookmarkButtons);

        // 2. Start fresh in Bookmark 1 -> live Dawn Wakeup cutscene auto-triggers cleanly.
        await page
          .locator('.save-bookmark-card[data-slot="1"] [data-action="start-fresh"]')
          .click();

        await page.waitForFunction(
          () =>
            document.documentElement.dataset.cutscene === "open" &&
            window.__cloverhollow?.renderInfo().cutscene?.id === "dawn-wakeup",
          undefined,
          { timeout: 20_000, polling: "raf" },
        );

        // Confirm Dawn Wakeup finishes naturally without freezing and unlocks live control.
        await page.waitForFunction(
          () => {
            const st = window.__cloverhollow?.getState();
            return (
              st !== undefined &&
              st.cutscene === undefined &&
              st.cutscenesSeen?.includes("dawn-wakeup") === true &&
              document.documentElement.dataset.cutscene === undefined
            );
          },
          undefined,
          { timeout: 25_000, polling: "raf" },
        );

        // 3. Walk Bedroom -> Kitchen -> Cloverhollow Plaza with real live key presses.
        await holdLiveUntil(page, "ArrowUp", () => {
          const st = window.__cloverhollow?.getState();
          return st?.area === "kitchen" && st.transition === null;
        });
        expect((await readState(page)).area).toBe("kitchen");
        const kitchenSave = await waitForAutosaveAfter(page, 0);

        await holdLiveUntil(page, "ArrowRight", () => {
          const st = window.__cloverhollow?.getState();
          return st !== undefined && st.player.x >= 640;
        });
        await holdLiveUntil(page, "ArrowUp", () => {
          const st = window.__cloverhollow?.getState();
          return st !== undefined && st.player.y <= 530;
        });
        await holdLiveUntil(page, "ArrowRight", () => {
          const st = window.__cloverhollow?.getState();
          return st?.area === "plaza" && st.transition === null;
        });

        expect((await readState(page)).area).toBe("plaza");
        await waitForAutosaveAfter(page, kitchenSave.tick);

        // Confirm E27 "New Discovery!" Cozy Dash card triggers cleanly on first outdoor arrival
        // and dismisses smoothly with Enter without blocking gameplay or colliding with HUD.
        const discoveryCard = page.locator(".discovery-card");
        await expect(discoveryCard).toBeVisible({ timeout: 10_000 });
        await expect(discoveryCard).toContainText("Cozy Dash");
        await page.keyboard.press("Enter");
        await expect(discoveryCard).toBeHidden();

        // Confirm E28 "Ask Maddie" Guiding Golden Butterfly summons cleanly via KeyH in Plaza
        // with zero overlay collisions or frozen movement.
        await page.keyboard.press("KeyH");
        await expect(page.locator(".maddie-hint")).toBeVisible({ timeout: 10_000 });
        await expect(page.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
        expect((await renderInfo(page)).wayfinder?.active).toBe(true);

        // 4. Reload, verify Slot 1 Plaza save, run fresh Bookmark 2, confirm exact isolation.
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator(".title-screen")).toBeVisible();
        const slot1PlazaHash = await readHash(page);
        const slot1RawBefore = await page.evaluate(() =>
          localStorage.getItem("CapacitorStorage.cloverhollow-save-slot-1"),
        );
        expect(slot1RawBefore).not.toBeNull();

        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await expect(
          page.locator('.save-bookmark-card[data-slot="1"] .save-bookmark-area'),
        ).toContainText("Town plaza");

        await page
          .locator('.save-bookmark-card[data-slot="2"] [data-action="start-fresh"]')
          .click();
        await page.waitForFunction(
          () => {
            const st = window.__cloverhollow?.getState();
            return (
              st !== undefined &&
              st.area === "bedroom" &&
              st.cutscene === undefined &&
              st.cutscenesSeen?.includes("dawn-wakeup") === true
            );
          },
          undefined,
          { timeout: 25_000, polling: "raf" },
        );
        // Move to kitchen on Slot 2 so Slot 2 autosaves cleanly without affecting Slot 1.
        await holdLiveUntil(page, "ArrowUp", () => {
          const st = window.__cloverhollow?.getState();
          return st?.area === "kitchen" && st.transition === null;
        });
        await waitForAutosaveAfter(page, 0);

        // Reload and verify Slot 1 stayed byte-identical and restores exact Plaza hash.
        await page.goto("./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        const slot1RawAfter = await page.evaluate(() =>
          localStorage.getItem("CapacitorStorage.cloverhollow-save-slot-1"),
        );
        expect(slot1RawAfter).toBe(slot1RawBefore);
        await page.locator(".title-bookmarks-btn").click();
        await expect(overlay).toBeVisible();
        await captureShowcase(page, testInfo, "e29-showcase-title-bookmarks-1280");
        await page.evaluate(() => window.__cloverhollow?.pause());
        await page
          .locator('.save-bookmark-card[data-slot="1"] [data-action="play"]')
          .click();
        await page.waitForFunction(
          () => window.__cloverhollow?.boot.title() === null,
          undefined,
          { timeout: 15_000 },
        );
        await step(page, 0);
        expect((await readState(page)).area).toBe("plaza");
        expect(await readHash(page)).toBe(slot1PlazaHash);

        expect(failedAssets, "HTTP >= 400 asset failures").toEqual([]);
        expect(errors, "page/console errors").toEqual([]);
      } finally {
        await clearAllSaveStorage(page);
      }
    },
  );

  test(
    "cross-track cohesion: Playground, Dialogue, Phase-2 Battle, Garden, Bestiary, Ending",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      const failedAssets: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("response", (res) => {
        if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // 1. Living Overworld + Meadow Park Playground view (walk to swing/slide/seesaw/sandbox).
      await resetPaused(page, "park");
      await page.keyboard.down("ArrowRight");
      await step(page, 68);
      await page.keyboard.up("ArrowRight");
      await page.keyboard.down("ArrowUp");
      await step(page, 46);
      await page.keyboard.up("ArrowUp");
      await step(page, 6);
      expect((await readState(page)).area).toBe("park");
      await captureShowcase(page, testInfo, "e29-showcase-overworld-playground-1280");

      // 2. Multi-Expression Dialogue Card (Bedroom window choices + portrait medallion).
      await resetPaused(page, "new-game");
      await page.keyboard.down("ArrowRight");
      await step(page, 28);
      await page.keyboard.up("ArrowRight");
      await page.keyboard.down("ArrowUp");
      await step(page, 18);
      await page.keyboard.up("ArrowUp");
      await tapKeyPaused(page, "z");
      await step(page, 90);
      for (let guard = 0; guard < 8; guard += 1) {
        const dlg = (await readState(page)).dialogue;
        if (dlg !== null && dlg.choices.length >= 2 && dlg.revealed >= dlg.text.length) break;
        await tapKeyPaused(page, "Enter");
        await step(page, 80);
      }
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-portrait")).toBeVisible();
      await captureShowcase(page, testInfo, "e29-showcase-dialogue-1280");

      // 3. Full-Party Multi-Foe Formation Battle HUD + phone 874x402 non-overlap check.
      await resetPaused(page, "bay-duo");
      expect(await readBattle(page)).not.toBeNull();
      for (let guard = 0; guard < 120; guard += 1) {
        if ((await readBattle(page))?.phase === "command") break;
        await tapKeyPaused(page, "Enter");
      }
      await step(page, 30);
      await expect(page.locator(".battle-hud")).toBeVisible();
      await captureShowcase(page, testInfo, "e29-showcase-battle-phase2-1280");

      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);
      const battleButtons = await measureVisibleButtons(
        page,
        ".battle-commands button, .battle-actions-left button",
      );
      expect(battleButtons.length).toBeGreaterThanOrEqual(3);
      assertNoButtonOverlap(battleButtons);
      await page.setViewportSize({ width: 1280, height: 720 });

      // 4. Clubhouse Magical Garden (4 blooming beds) & Workbench showcase.
      await resetPaused(page, "clubhouse");
      const clubState = await readState(page);
      const bloomingPayload = JSON.stringify({
        version: 11,
        state: {
          ...clubState,
          garden: {
            beds: [
              { seedId: "sunberry", growth: 2, watered: false },
              { seedId: "bubblegum-mint", growth: 2, watered: false },
              { seedId: "snowdrop-clover", growth: 3, watered: false },
              { seedId: "starlight-berry", growth: 3, watered: false },
            ],
            blooms: { sunberry: 1, "mint-leaf": 1 },
          },
        },
      });
      const imported = await page.evaluate(async (payload) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined) return false;
        return hook.save.importBackup(payload);
      }, bloomingPayload);
      expect(imported).toBe(true);
      await step(page, 2);
      await page.keyboard.press("`");
      await expect(page.locator(".qa-console")).toBeVisible();
      for (const cmd of ["keepsakes on", "prizes all"]) {
        await page.keyboard.type(cmd);
        await page.keyboard.press("Enter");
      }
      await page.keyboard.press("Escape");
      await expect(page.locator(".qa-console")).toBeHidden();
      await step(page, 4);
      expect((await readState(page)).area).toBe("clubhouse");
      if (process.env.CLOVERHOLLOW_E29_SHOWCASE === "1" && testInfo.project.name === "chromium") {
        await page.keyboard.press("p");
        await step(page, 2);
        await captureShowcase(page, testInfo, "e29-showcase-clubhouse-garden-1280");
        await page.keyboard.press("p");
        await step(page, 2);
      }

      // 5. Journal Valley Atlas & Strategy Bestiary.
      await resetPaused(page, "festival");
      await step(page, 4);
      await page.keyboard.press("j");
      await step(page, 2);
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await step(page, 2);
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await captureShowcase(page, testInfo, "e29-showcase-journal-bestiary-1280");
      await page.keyboard.press("Escape");
      await step(page, 2);

      // 6. Illustrated Ending Postcard Credits spread.
      const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
      const totalTicks = endingScript.reduce((sum, seg) => sum + seg.ticks, 0);
      await resetPaused(page, "new-game");
      await queueScript(page, endingScript);
      await step(page, totalTicks);
      const credits = page.locator(".credits-screen");
      await expect(credits).toBeVisible();
      await expect(credits).toHaveAttribute("data-stickers", "ready");
      await expect(page.locator(".credits-postcard-img")).toBeVisible();
      await captureShowcase(page, testInfo, "e29-showcase-ending-postcard-1280");

      expect((await renderInfo(page)).area.length).toBeGreaterThan(0);

      expect(failedAssets, "HTTP >= 400 asset failures").toEqual([]);
      expect(errors, "page/console errors").toEqual([]);
    },
  );
});
