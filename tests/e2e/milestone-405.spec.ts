import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedFilteredGridSave(
  page: Page,
  config: {
    stickers?: string[];
    decorSwatch?: string;
    inkVars?: Record<string, boolean>;
    encoreBosses?: readonly { id: string; trophy: string; stars: number }[];
  },
): Promise<void> {
  const ok = await page.evaluate(async (cfg) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (cfg.stickers !== undefined) st.stickers = cfg.stickers;
    if (cfg.decorSwatch !== undefined) {
      st.decor = { swatch: cfg.decorSwatch, unlockedSwatches: [cfg.decorSwatch] };
    }
    if (cfg.inkVars !== undefined) {
      if (typeof st.ink !== "string") return false;
      const inkObj: unknown = JSON.parse(st.ink);
      if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
      for (const [key, value] of Object.entries(cfg.inkVars)) {
        inkObj.variablesState[key] = value;
      }
      st.ink = JSON.stringify(inkObj);
    }
    if (cfg.encoreBosses !== undefined) {
      const mods = ["brisk-breeze", "windup-surge", "pure-heart"];
      const bosses: Record<
        string,
        { clears: number; bestStars: number; modifiersCleared: string[] }
      > = {};
      for (const boss of cfg.encoreBosses) {
        bosses[boss.id] = {
          clears: 1,
          bestStars: boss.stars,
          modifiersCleared: mods.slice(0, boss.stars),
        };
      }
      st.encore = {
        bosses,
        trophies: cfg.encoreBosses.map((boss) => boss.trophy).sort(),
      };
    }
    return (await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload))) === true;
  }, config);
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 405: Filtered-Grid ArrowUp Wrap on Merit Ribbons (5-col) & Dream Encore (4-col)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ArrowUp from card 0 never loses focus when filtered to < cols on Ribbons & Encore",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        // 1. Merit Ribbons Tapestry (5-col grid) filtered to Earned · 2 (< 5 cols).
        await seedFilteredGridSave(page, {
          stickers: ["fountain-frog"],
          decorSwatch: "sunlit-meadow",
        });

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        const ribbonsBanner = page.locator(".journal-ribbons-banner");
        await ribbonsBanner.scrollIntoViewIfNeeded();
        await expect(ribbonsBanner).toContainText("★ Valley Merit Ribbons · 2/20");
        await ribbonsBanner.click();

        const ribbonsCard = page.locator(".journal-ribbons-card");
        await expect(ribbonsCard).toBeVisible();
        await expect(ribbonsCard.locator('[data-ribbon-filter="earned"]')).toHaveText("Earned · 2");

        await page.keyboard.press("Digit2");
        const ribbonTiles = ribbonsCard.locator(".journal-ribbon-tile");
        await expect(ribbonTiles).toHaveCount(2);

        await ribbonTiles.nth(0).focus();
        await expect(ribbonTiles.nth(0)).toBeFocused();
        // Real ArrowUp on 2 cards in a 5-col grid: previously (0 - 5 + 2) % 2 === -1 -> focus lost!
        await page.keyboard.press("ArrowUp");
        await expect(ribbonTiles.nth(1)).toBeFocused();
        // Real ArrowDown wraps cleanly back to card 0.
        await page.keyboard.press("ArrowDown");
        await expect(ribbonTiles.nth(0)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(ribbonsCard).toBeHidden();
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeHidden();

        // 2. Dream Encore Gallery (4-col grid) filtered to Earned · 3 (< 4 cols).
        await seedFilteredGridSave(page, {
          inkVars: {
            cavern_chime_rung: true,
            spice_returned: true,
            milo_revealed: true,
          },
          encoreBosses: [
            { id: "arcade-keeper", trophy: "pip-star-token", stars: 3 },
            { id: "lifeguard", trophy: "coral-shell-whistle", stars: 2 },
            { id: "lodge-keeper", trophy: "flurry-cocoa-cup", stars: 3 },
          ],
        });

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        await expect(page.locator(".journal-treasures-card")).toBeVisible();
        await page.locator(".journal-encore-btn").click();

        const encoreCard = page.locator(".journal-encore-card");
        await expect(encoreCard).toBeVisible();
        await expect(encoreCard.locator('[data-encore-filter="earned"]')).toHaveText("Earned · 3");

        await page.keyboard.press("Digit2");
        const encoreTiles = encoreCard.locator(".journal-encore-tile");
        await expect(encoreTiles).toHaveCount(3);

        await encoreTiles.nth(0).focus();
        await expect(encoreTiles.nth(0)).toBeFocused();
        // Real ArrowUp on 3 cards in a 4-col grid: previously (0 - 4 + 3) % 3 === -1 -> focus lost!
        await page.keyboard.press("ArrowUp");
        await expect(encoreTiles.nth(2)).toBeFocused();
        // Real ArrowDown wraps cleanly back to card 0.
        await page.keyboard.press("ArrowDown");
        await expect(encoreTiles.nth(0)).toBeFocused();
        // Real ArrowLeft from card 0 wraps to card 2, ArrowRight returns to card 0.
        await page.keyboard.press("ArrowLeft");
        await expect(encoreTiles.nth(2)).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await expect(encoreTiles.nth(0)).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(encoreCard).toBeHidden();
        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
