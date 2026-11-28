import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";
import type { State } from "../../src/core";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<State> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [k, v] of Object.entries(inkVars)) vars[k] = v;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "importBackup should accept patched state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

async function openFishingAtDock(page: Page): Promise<void> {
  await expect(page.locator(".sticker-prompt")).toContainText("LOOK");
  await tapKey(page, "KeyZ");
  await expect(page.locator(".sticker-dialogue")).toBeVisible();
  for (let tries = 0; tries < 20; tries += 1) {
    const state = await readState(page);
    if (state.arcade?.game === "fish") break;
    if (state.dialogue !== null && state.dialogue.choices.length > 0) {
      await tapKey(page, "KeyZ");
      continue;
    }
    await tapKey(page, "KeyZ");
  }
  await expect(page.locator(".fish-overlay")).toBeVisible();
}

async function castAndHookIntoReeling(page: Page): Promise<{
  zonePct: number;
  zoneHeightPx: number;
}> {
  // Wait for cast power to reach >= 0.55 so deeper fish can bite, then cast with KeyZ.
  for (let i = 0; i < 120; i += 1) {
    const state = await readState(page);
    if (
      state.arcade?.game === "fish" &&
      state.arcade.phase === "aim" &&
      state.arcade.power >= 0.55
    ) {
      break;
    }
    await step(page, 2);
  }
  await tapKey(page, "KeyZ");

  // Step through casting & waiting until the big SPLASH bite arrives.
  for (let i = 0; i < 400; i += 1) {
    const state = await readState(page);
    if (state.arcade?.game === "fish" && state.arcade.phase === "bite") break;
    await step(page, 2);
  }
  const atBite = await readState(page);
  expect(atBite.arcade?.game).toBe("fish");
  if (atBite.arcade?.game !== "fish") throw new Error("Expected fish game at bite");
  expect(atBite.arcade.phase).toBe("bite");

  // Single KeyZ edge hooks into reeling at hookPos = 0.5 (centered, unclipped).
  await page.keyboard.down("KeyZ");
  await step(page, 1);
  await page.keyboard.up("KeyZ");

  const info = await renderInfo(page);
  expect(info.arcade?.game).toBe("fish");
  if (info.arcade?.game !== "fish") throw new Error("Expected fish view during reeling");
  expect(info.arcade.phase).toBe("reeling");

  const zoneLocator = page.locator(".fish-reel-zone");
  const zoneBox = await zoneLocator.boundingBox();
  if (zoneBox === null) throw new Error("Expected visible .fish-reel-zone during reeling");
  const zonePct = await zoneLocator.evaluate((el) => Number.parseFloat(el.style.height));
  return { zonePct, zoneHeightPx: zoneBox.height };
}

async function reelAndCloseCatch(page: Page): Promise<void> {
  let holding = false;
  for (let ticks = 0; ticks < 520; ticks += 1) {
    const state = await readState(page);
    if (state.arcade?.game !== "fish" || state.arcade.phase !== "reeling") break;
    const wantHold = state.arcade.hookPos < state.arcade.fishPos - 0.02;
    if (wantHold !== holding) {
      if (wantHold) await page.keyboard.down("KeyZ");
      else await page.keyboard.up("KeyZ");
      holding = wantHold;
    }
    await step(page, 2);
  }
  if (holding) await page.keyboard.up("KeyZ");

  const resultState = await readState(page);
  expect(resultState.arcade?.game).toBe("fish");
  if (resultState.arcade?.game !== "fish") throw new Error("Expected fish result phase");
  expect(resultState.arcade.phase).toBe("result");
  expect(resultState.arcade.caught).not.toBeNull();

  // Dismiss catch card cleanly with KeyZ presses.
  for (let tries = 0; tries < 12; tries += 1) {
    if ((await readState(page)).arcade === null) break;
    await tapKey(page, "KeyZ");
  }
  await expect(page.locator(".fish-overlay")).toBeHidden();
}

test.describe("Track E22: Cross-Track Gameplay Synergy Wiring", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Sunshower Garden Dew blooms bed in 1 watering & lights live Garden Ready Valley Atlas pin",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          garden: {
            starterClaimed: true,
            beds: [
              { seedId: "sunberry", growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: {},
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          visited_woods: true,
        },
      );

      // 1. Activate Rainbow Sunshower and walk to the garden box with real keys.
      await runQaCommands(page, ["weather sunshower"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await expect(page.locator(".sticker-prompt")).toContainText("LOOK");

      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();

      // 2. Water Bed 0 with Sunshower Dew -> blooms straight to growth 2 ("blooming")!
      const waterBtn = page.locator('[data-wb-water="0"]');
      await expect(waterBtn).toHaveText("Water Bed (+2 Dew)");
      await waterBtn.click();

      const bedCard = page.locator('[data-wb-bed="0"]');
      await expect(bedCard).toHaveAttribute("data-wb-stage", "blooming");
      const afterWater = await readState(page);
      expect(afterWater.garden?.beds[0]?.growth).toBe(2);

      // 3. Dismiss Workbench, open Journal (J), switch to MAP (Valley Atlas) tab.
      await page.keyboard.press("Escape");
      await expect(wb).toBeHidden();

      await tapKey(page, "KeyJ");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");

      // 4. Verify live blooming-flower Garden Ready pin on Whispering Woods (zero <text> SVG).
      const gardenPin = page.locator(
        '.journal-atlas-badge.is-garden[data-badge="garden"][data-land="forest"]',
      );
      await expect(gardenPin).toBeVisible();
      const pinSvgTexts = await gardenPin.locator("svg text").count();
      expect(pinSvgTexts).toBe(0);

      // 5. Select Whispering Woods -> inspector lists "Garden ready · 1 bloom!" cleanly.
      await page.locator('.journal-map-land[data-land="forest"]').click();
      const inspector = page.locator(".journal-atlas-inspector");
      const gardenObjective = inspector.locator('[data-kind="garden"]');
      await expect(gardenObjective).toBeVisible();
      await expect(gardenObjective).toHaveText("Garden ready · 1 bloom!");

      const bounds = await page.evaluate(() => {
        const book = document.querySelector<HTMLElement>(".journal-book");
        const insp = document.querySelector<HTMLElement>(".journal-atlas-inspector");
        if (book === null || insp === null) return null;
        const br = book.getBoundingClientRect();
        const ir = insp.getBoundingClientRect();
        return {
          insideBook:
            ir.left >= br.left - 1 &&
            ir.right <= br.right + 1 &&
            ir.top >= br.top - 1 &&
            ir.bottom <= br.bottom + 1,
          noHorizOverflow: insp.scrollWidth <= insp.clientWidth + 1,
        };
      });
      expect(bounds).toEqual({ insideBook: true, noHorizOverflow: true });

      await captureReview(page, testInfo, "e22-atlas-garden-ready-1280");

      // 6. Close Journal & reset weather cleanly to clear.
      await tapKey(page, "KeyJ");
      await expect(page.locator(".journal-book")).toBeHidden();
      await runQaCommands(page, ["weather clear"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      expect(errors).toEqual([]);
    },
  );

  test(
    "Sunshower Fishing widens live bobber zone at Bubblegum Bay dock with clean catch flow",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "harness");

      // Position Fae at the end of Sue's dock with Sue joined & map done so dock_end opens fishing.
      await patchState(
        page,
        (state) => ({
          ...state,
          area: "bay",
          player: { x: 1520, y: 280 },
          facing: "down",
          wild: [],
        }),
        {
          visited_bay: true,
          sue_joined: true,
          has_map: true,
        },
      );

      // 1. Clear skies baseline: open fishing, hook bite, measure base zone% & DOM zone height.
      await runQaCommands(page, ["weather clear"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      await openFishingAtDock(page);
      const clearMetrics = await castAndHookIntoReeling(page);
      expect(clearMetrics.zonePct).toBeCloseTo(31, 1);
      await reelAndCloseCatch(page);

      // 2. Rainbow Sunshower: open fishing, hook bite, verify wider zone% (37%) & DOM height!
      await runQaCommands(page, ["weather sunshower"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");
      await openFishingAtDock(page);
      const sunMetrics = await castAndHookIntoReeling(page);
      expect(sunMetrics.zonePct).toBeCloseTo(37, 1);
      expect(sunMetrics.zonePct).toBeGreaterThan(clearMetrics.zonePct);
      expect(sunMetrics.zoneHeightPx).toBeGreaterThan(clearMetrics.zoneHeightPx + 4);

      await captureReview(page, testInfo, "e22-sunshower-fishing-1280");

      // Complete the sunshower catch cleanly and reset weather to clear.
      await reelAndCloseCatch(page);
      await runQaCommands(page, ["weather clear"]);
      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      expect(errors).toEqual([]);
    },
  );
});
