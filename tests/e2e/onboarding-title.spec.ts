import { expect, test, type Page } from "@playwright/test";
import { serializeSave } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

type TitleMode = "fresh" | "continue" | "confirm" | null;
type ButtonBox = { label: string; x: number; y: number; width: number; height: number };

const STORAGE_KEYS: readonly string[] = [
  "CapacitorStorage.cloverhollow-save",
  "CapacitorStorage.cloverhollow-save-slot-1",
  "CapacitorStorage.cloverhollow-save-slot-2",
  "CapacitorStorage.cloverhollow-save-slot-3",
  "CapacitorStorage.cloverhollow-active-slot",
  "CapacitorStorage.cloverhollow-save-meta",
  "CapacitorStorage.cloverhollow-discoveries",
];

const SLOT1_KEY = "CapacitorStorage.cloverhollow-save-slot-1";
const ACTIVE_SLOT_KEY = "CapacitorStorage.cloverhollow-active-slot";
const DISCOVERY_STORAGE_KEY = "CapacitorStorage.cloverhollow-discoveries";

const FORBIDDEN_BOOT_OVERLAYS: readonly string[] = [
  ".sticker-dialogue",
  ".sticker-prompt",
  ".battle-echo",
  ".battle-peekaboo",
  ".credits-screen",
  ".battle-defeat",
];

async function bootGame(page: Page, query = ""): Promise<void> {
  await page.goto(`./classic.html${query}`);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
}

async function titleMode(page: Page): Promise<TitleMode> {
  return page.evaluate(() => window.__cloverhollow?.boot.title() ?? null);
}

async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await step(page, 2);
}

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
): Promise<void> {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(predicate, undefined, { timeout: 15_000, polling: "raf" });
  } finally {
    await page.keyboard.up(key);
  }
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

async function playDownstairs(page: Page): Promise<string> {
  await page.evaluate(() => window.__cloverhollow?.save.clear());
  await resetPaused(page, "new-game");
  await page.keyboard.down("ArrowUp");
  await step(page, 30);
  await page.keyboard.up("ArrowUp");
  await step(page, 60);
  expect((await readState(page)).area).toBe("kitchen");
  await page.waitForFunction(() => window.__cloverhollow?.save.last() !== null);
  const saved = await page.evaluate(() => window.__cloverhollow?.save.last() ?? null);
  if (saved === null) throw new Error("no save");
  return saved.hash;
}

async function readTitleTelemetry(page: Page): Promise<{
  life: string | undefined;
  clock: number;
  driftX: number;
  driftY: number;
  particles: number;
}> {
  return page.evaluate(() => {
    const ds = document.documentElement.dataset;
    const [dx = "0", dy = "0"] = (ds.titleDrift ?? "0,0").split(",");
    return {
      life: ds.titleLife,
      clock: Number(ds.titleClock ?? "0"),
      driftX: Number(dx),
      driftY: Number(dy),
      particles: Number(ds.titleParticles ?? "0"),
    };
  });
}

test.describe("onboarding and title flow", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Title renders cleanly and New Game runs Dawn Wakeup through Bedroom, Kitchen, and Plaza",
    { tag: "@smoke" },
    async ({ page }) => {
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
        await bootGame(page);
        await expect(page.locator(".title-screen")).toBeVisible();
        await expect(page.locator(".title-option-label")).toHaveText(["New game"]);
        await expect(page.locator('.title-option[data-id="new-game"]')).toHaveAttribute(
          "title",
          "Start a new adventure in Cloverhollow",
        );
        await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
        await expect(page.locator(".title-bookmarks-btn")).toHaveAttribute(
          "title",
          "Open Storybook Save Bookmarks (B)",
        );
        expect(await titleMode(page)).toBe("fresh");
        expect(await page.evaluate(() => window.__cloverhollow?.isPaused())).toBe(false);

        await page.locator(".title-bookmarks-btn").click();
        const overlay = page.locator(".save-bookmarks-overlay");
        await expect(overlay).toBeVisible();
        await expect(page.locator(".save-bookmark-card")).toHaveCount(3);
        const buttons = await measureVisibleButtons(page, ".save-bookmarks-overlay button");
        expect(buttons.length).toBeGreaterThanOrEqual(4);
        assertNoButtonOverlap(buttons);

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
        expect((await readState(page)).area).toBe("bedroom");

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
        await expect(page.locator(".discovery-card")).toBeHidden();
        expect((await renderInfo(page)).area).toBe("plaza");

        expect(failedAssets, "HTTP >= 400 asset failures").toEqual([]);
        expect(errors, "page/console errors").toEqual([]);
      } finally {
        await clearAllSaveStorage(page);
      }
    },
  );

  test("Continue resumes exact save hash and New Game confirm guards replacement", async ({
    page,
  }) => {
    await bootGame(page);
    await clearAllSaveStorage(page);

    try {
      const hash = await playDownstairs(page);

      await bootGame(page);
      await step(page, 1);
      expect(await titleMode(page)).toBe("continue");
      await expect(page.locator(".title-option-label")).toHaveText(["Continue", "New game"]);
      await expect(page.locator(".title-option-detail")).toHaveText("Kitchen · 0 stickers");
      await expect(page.locator(".title-option").first()).toHaveAttribute("aria-selected", "true");
      await expect(page.locator('.title-option[data-id="continue"]')).toHaveAttribute(
        "title",
        "Continue saved adventure (Enter)",
      );
      const slotPill = page.locator(".title-continue-pill.is-slot");
      const levelPill = page.locator(".title-continue-pill.is-level");
      const masteryPill = page.locator(".title-continue-pill.is-mastery");
      await expect(slotPill).toHaveAttribute("aria-label", "Active save: Bookmark 1");
      await expect(slotPill).toHaveAttribute("title", "Active save: Bookmark 1");
      await expect(levelPill).toHaveAttribute("aria-label", /^Party Level \d+$/);
      await expect(levelPill).toHaveAttribute("title", /^Party Level \d+$/);
      await expect(masteryPill).toHaveAttribute(
        "aria-label",
        /^Valley Mastery: \d+%( \(Complete!\))?$/,
      );
      await expect(masteryPill).toHaveAttribute(
        "title",
        /^Valley Mastery: \d+%( \(Complete!\))?$/,
      );
      await expect(page.locator('.title-option[data-id="new-game"]')).toHaveAttribute(
        "title",
        "Start a new adventure in Cloverhollow",
      );
      await expect(page.locator(".title-bookmarks-btn")).toHaveAttribute(
        "title",
        "Open Storybook Save Bookmarks (B)",
      );

      await page.keyboard.press("Enter");
      await step(page, 1);
      expect(await titleMode(page)).toBeNull();
      expect(await readHash(page)).toBe(hash);
      const resumed = await readState(page);
      expect(resumed.area).toBe("kitchen");
      await step(page, 1);
      expect((await readState(page)).tick).toBe(resumed.tick + 1);

      await bootGame(page);
      await press(page, "ArrowDown");
      await expect(page.locator(".title-option").nth(1)).toHaveAttribute("aria-selected", "true");
      await press(page, "z");
      expect(await titleMode(page)).toBe("confirm");
      await expect(page.locator('.title-confirm-button[data-id="confirm-yes"]')).toHaveAttribute(
        "title",
        "Replace current save and start over",
      );
      await expect(page.locator('.title-confirm-button[data-id="confirm-no"]')).toHaveAttribute(
        "title",
        "Keep current save and go back (Esc)",
      );
      await expect(page.locator(".title-confirm-button").nth(1)).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await press(page, "z");
      expect(await titleMode(page), "No, go back keeps save").toBe("continue");
      expect(await page.evaluate(() => window.__cloverhollow?.save.last()?.hash ?? null)).toBe(
        hash,
      );

      await press(page, "ArrowDown");
      await press(page, "z");
      await press(page, "x");
      expect(await titleMode(page), "X cancels confirm dialog").toBe("continue");

      await press(page, "ArrowDown");
      await press(page, "z");
      await press(page, "ArrowLeft");
      await expect(page.locator(".title-confirm-button").nth(0)).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await press(page, "z");
      expect(await titleMode(page)).toBeNull();
      expect((await readState(page)).area).toBe("bedroom");

      await bootGame(page);
      expect(await titleMode(page), "old save is replaced").toBe("fresh");
    } finally {
      await clearAllSaveStorage(page);
    }
  });

  test("Boot loader gates overlays and Living Title freezes under Reduced Motion", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    let delayWebp = true;
    await page.route("**/*.webp", async (route) => {
      const url = route.request().url();
      if (delayWebp && !url.endsWith("/fae.webp")) {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
      try {
        await route.continue();
      } catch {
        // Ignore if page already navigated or route was unrouted while delayed.
      }
    });

    await page.goto("./classic.html", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#boot-loader")).toBeVisible();
    await expect(page.locator("#boot-loader .boot-loader-label")).toHaveText("Loading...");

    for (let sample = 0; sample < 2; sample += 1) {
      for (const selector of FORBIDDEN_BOOT_OVERLAYS) {
        await expect(
          page.locator(selector),
          `${selector} must stay hidden during boot`,
        ).toBeHidden();
      }
      if (sample === 0) await page.waitForTimeout(150);
    }

    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await expect(page.locator("#boot-loader")).toHaveCount(0);
    await expect(page.locator(".title-screen")).toBeVisible();
    delayWebp = false;
    await page.unroute("**/*.webp");

    try {
      await bootGame(page, "?qa=fountain-frog");
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 0);
      const savedState = await readState(page);
      const savedHash = await readHash(page);
      const payload = serializeSave(savedState);

      await page.evaluate(
        ({ slotKey, activeKey, discKey, saveRaw }) => {
          localStorage.removeItem(discKey);
          localStorage.setItem(slotKey, saveRaw);
          localStorage.setItem(activeKey, "1");
        },
        {
          slotKey: SLOT1_KEY,
          activeKey: ACTIVE_SLOT_KEY,
          discKey: DISCOVERY_STORAGE_KEY,
          saveRaw: payload,
        },
      );

      await bootGame(page);
      await expect(page.locator(".title-screen")).toBeVisible();
      expect(await titleMode(page)).toBe("continue");

      await expect
        .poll(async () => (await readTitleTelemetry(page)).clock, { timeout: 5000 })
        .toBeGreaterThan(0.4);
      const first = await readTitleTelemetry(page);
      expect(first.life).toBe("live");
      expect(first.particles).toBeGreaterThanOrEqual(34);
      expect(Math.abs(first.driftX)).toBeLessThanOrEqual(10.01);
      expect(Math.abs(first.driftY)).toBeLessThanOrEqual(7.51);

      await page.waitForTimeout(450);
      const second = await readTitleTelemetry(page);
      expect(second.clock).toBeGreaterThan(first.clock + 0.15);
      expect(Math.hypot(second.driftX, second.driftY)).toBeGreaterThan(0.1);
      expect((await readState(page)).tick).toBe(savedState.tick);
      expect(await readHash(page)).toBe(savedHash);

      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
      await expect
        .poll(async () => (await readTitleTelemetry(page)).life, { timeout: 3000 })
        .toBe("frozen");
      const reduced = await readTitleTelemetry(page);
      expect(reduced.clock).toBe(0);
      expect(reduced.driftX).toBe(0);
      expect(reduced.driftY).toBe(0);
      expect(reduced.particles).toBe(0);

      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));
      await expect
        .poll(async () => (await readTitleTelemetry(page)).life, { timeout: 3000 })
        .toBe("live");

      await step(page, 1);
      const paused = await readTitleTelemetry(page);
      expect(paused.life).toBe("frozen");
      expect(paused.clock).toBe(0);

      await page.keyboard.press("Enter");
      await step(page, 1);
      expect(await titleMode(page)).toBeNull();
      expect(await readHash(page)).toBe(savedHash);
      expect(errors).toEqual([]);
    } finally {
      await clearAllSaveStorage(page);
    }
  });
});

test.describe("title continue visual baseline", () => {
  test.use({ deviceScaleFactor: 2 });

  test("title-continue phone layout matches baseline", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("/cloverhollow/ui-gallery.html?state=title-continue&touch=1&insets=0,62,21,62");
    await expect(page.locator(".gallery-stage")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((item) => item.effect?.getComputedTiming().iterations !== Infinity)
          .map((item) => item.finished),
      ),
    );

    await expect(page.locator(".title-option-label")).toHaveText(["Continue", "New game"]);
    await expect(page.locator(".title-option-detail").first()).toHaveText(
      "Town plaza · 1 sticker",
    );
    await expect(page.locator(".title-option").first()).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".title-confirm")).toBeHidden();

    if (testInfo.project.name === "chromium") {
      await expect(page).toHaveScreenshot("title-continue.png", {
        animations: "disabled",
        scale: "device",
      });
    }
  });
});
