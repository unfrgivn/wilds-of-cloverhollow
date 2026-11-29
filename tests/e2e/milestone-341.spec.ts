import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readState, resetPaused, step, walk } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function seedClubhouseReady(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    const vars = inkObj.variablesState;
    vars.clubhouse_claimed = true;
    vars.club_open = true;
    vars.fridge_fixed = true;
    vars.has_lantern = true;
    vars.has_lasso = true;
    vars.has_flute = true;
    vars.has_chest = true;
    vars.sue_joined = true;
    vars.jordan_joined = true;
    vars.cavern_chime_rung = true;
    vars.spice_returned = true;
    st.ink = JSON.stringify(inkObj);
    st.coins = 160;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 3);
}

async function openTreasures(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
}

test.describe("Milestone 341: Universal Digit1-N Instant Tab/Filter/Frame Jump Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "jumps tabs/actors/filters/frames with Digit keys across Chronicle, Skills, OST & Workbench",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");
      await seedClubhouseReady(page);

      await openTreasures(page);
      const treasures = page.locator(".journal-treasures-card");

      // 1. Valley Chronicle: Digit4 -> 4-Act Story, Digit2 -> Mystery Clues, Ctrl+Digit1 ignored.
      await page.locator(".journal-chronicle-btn").click();
      const chronicle = page.locator(".journal-chronicle-card");
      await expect(chronicle).toBeVisible();
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "quests");

      await page.keyboard.press("Digit4");
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "campaign");
      await expect(
        chronicle.locator('.journal-chronicle-tab[data-chronicle-tab="campaign"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Digit2");
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "clues");
      await expect(
        chronicle.locator('.journal-chronicle-tab[data-chronicle-tab="clues"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Control+Digit1");
      await expect(chronicle).toHaveAttribute("data-chronicle-tab", "clues");

      await page.keyboard.press("Escape");
      await expect(chronicle).toBeHidden();
      await expect(treasures).toBeVisible();

      // 2. Party Skill Book: Digit2 -> Maddie, Digit1 -> Fae.
      await page.locator(".journal-skill-book-btn").click();
      const skillBook = page.locator(".journal-skill-book-card");
      await expect(skillBook).toBeVisible();
      await expect(skillBook).toHaveAttribute("data-skill-actor", "fae");

      await page.keyboard.press("Digit2");
      await expect(skillBook).toHaveAttribute("data-skill-actor", "maddie");
      await expect(
        skillBook.locator('.journal-skill-book-tab[data-actor="maddie"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Digit1");
      await expect(skillBook).toHaveAttribute("data-skill-actor", "fae");
      await expect(
        skillBook.locator('.journal-skill-book-tab[data-actor="fae"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Escape");
      await expect(skillBook).toBeHidden();
      await expect(treasures).toBeVisible();

      // 3. Soundtrack Album: Digit2 -> Favorites, Digit8 -> Stingers, Digit1 -> All.
      await page.locator(".journal-album-btn").click();
      const jukebox = page.locator(".journal-jukebox-card");
      await expect(jukebox).toBeVisible();
      await expect(jukebox).toHaveAttribute("data-album-filter", "all");

      await page.keyboard.press("Digit2");
      await expect(jukebox).toHaveAttribute("data-album-filter", "favorites");
      await expect(
        jukebox.locator('.journal-album-filter[data-album-category="favorites"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Digit8");
      await expect(jukebox).toHaveAttribute("data-album-filter", "stingers");

      await page.keyboard.press("Digit1");
      await expect(jukebox).toHaveAttribute("data-album-filter", "all");
      await expect(
        jukebox.locator('.journal-album-filter[data-album-category="all"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Escape");
      await expect(jukebox).toBeHidden();
      await expect(treasures).toBeVisible();

      // 4. Backpack Charm Pins: Digit2 -> Owned, Digit3 -> Shop, Digit1 -> All.
      await page.locator(".journal-pins-treasures-btn").click();
      const pins = page.locator(".journal-pins-card");
      await expect(pins).toBeVisible();
      await page.keyboard.press("Digit2");
      await expect(
        pins.locator('.journal-pins-filter[data-pins-filter="owned"]'),
      ).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Digit3");
      await expect(
        pins.locator('.journal-pins-filter[data-pins-filter="shop"]'),
      ).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Digit1");
      await expect(
        pins.locator('.journal-pins-filter[data-pins-filter="all"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Escape");
      await expect(pins).toBeHidden();
      await expect(treasures).toBeVisible();

      // 5. Postcard Scrapbook: Digit3 -> Starlight, Digit1 -> Classic.
      await page.locator(".journal-postcards-btn").click();
      const postcards = page.locator(".journal-postcards-card");
      await expect(postcards).toBeVisible();
      await page.keyboard.press("Digit3");
      await expect(
        postcards.locator('.journal-frame-btn[data-frame-id="starlight"]'),
      ).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Digit1");
      await expect(
        postcards.locator('.journal-frame-btn[data-frame-id="classic"]'),
      ).toHaveAttribute("aria-pressed", "true");

      await page.keyboard.press("Escape");
      await expect(postcards).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(treasures).toBeHidden();
      await tapKey(page, "Escape");
      await expect(page.locator(".journal-book")).toBeHidden();

      // 6. Clubhouse Workbench: walk, open, Digit2 -> Craft Snacks, Digit1 -> Garden.
      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const workbench = page.locator(".workbench-modal");
      await expect(workbench).toBeVisible();

      await page.keyboard.press("Digit2");
      await expect(workbench.locator('.workbench-tab[data-wb-tab="snacks"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await page.keyboard.press("Digit3");
      await expect(workbench.locator('.workbench-tab[data-wb-tab="upgrades"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await page.keyboard.press("Digit1");
      await expect(workbench.locator('.workbench-tab[data-wb-tab="garden"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await page.keyboard.press("Control+Digit2");
      await expect(workbench.locator('.workbench-tab[data-wb-tab="garden"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await page.keyboard.press("Escape");
      await expect(workbench).toBeHidden();
      expect(pageErrors).toEqual([]);
    },
  );
});
