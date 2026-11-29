import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, resetPaused, step } from "./helpers";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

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

async function unlockEncoreFlag(page: Page): Promise<void> {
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
    inkObj.variablesState.milo_revealed = true;
    st.ink = JSON.stringify(inkObj);
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 277: Modal WCAG Live-Regions, List Roles & Save Bookmarks", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "exposes live count regions and list/listitem roles across Ribbons, Hearts & Encore modals",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      await resetPaused(page, "plaza");
      await unlockEncoreFlag(page);
      await runQaCommands(page, ["keepsakes on"]);

      // Open Journal -> Map -> Field Treasures via real keyboard + click.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      // 1. Merit Ribbons modal: polite atomic count pill + list/listitem tiles.
      await page.locator(".journal-ribbons-btn").click();
      await expect(page.locator(".journal-ribbons-card")).toBeVisible();
      const ribbonsCount = page.locator(".journal-ribbons-count");
      await expect(ribbonsCount).toHaveAttribute("aria-live", "polite");
      await expect(ribbonsCount).toHaveAttribute("aria-atomic", "true");
      await expect(page.locator(".journal-ribbons-grid")).toHaveAttribute("role", "list");
      expect(await page.locator('.journal-ribbon-tile[role="listitem"]').count()).toBe(20);
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-ribbons-card")).toBeHidden();

      // 2. Heart-to-Hearts modal: polite atomic count pill + list/listitem tiles.
      await page.locator(".journal-hearts-btn").click();
      await expect(page.locator(".journal-hearts-card")).toBeVisible();
      const heartsCount = page.locator(".journal-hearts-count");
      await expect(heartsCount).toHaveAttribute("aria-live", "polite");
      await expect(heartsCount).toHaveAttribute("aria-atomic", "true");
      await expect(page.locator(".journal-hearts-grid")).toHaveAttribute("role", "list");
      expect(await page.locator('.journal-heart-tile[role="listitem"]').count()).toBe(6);
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-hearts-card")).toBeHidden();

      // 3. Dream Encore Trophy Case modal: polite atomic count pill + list/listitem tiles.
      await page.locator(".journal-encore-btn").click();
      await expect(page.locator(".journal-encore-card")).toBeVisible();
      const encoreCount = page.locator(".journal-encore-count");
      await expect(encoreCount).toHaveAttribute("aria-live", "polite");
      await expect(encoreCount).toHaveAttribute("aria-atomic", "true");
      await expect(page.locator(".journal-encore-grid")).toHaveAttribute("role", "list");
      expect(await page.locator('.journal-encore-tile[role="listitem"]').count()).toBe(16);
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-encore-card")).toBeHidden();

      expect(errors).toEqual([]);
    },
  );

  test(
    "renders 3-Slot Storybook Save Bookmarks on Title Screen with full keyboard navigation",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      const trigger = page.locator(".title-bookmarks-btn");
      await expect(trigger).toBeVisible();

      // Open via real B key on Title Screen.
      await page.keyboard.press("b");
      const overlay = page.locator(".save-bookmarks-overlay");
      await expect(overlay).toBeVisible();
      await expect(overlay).toHaveAttribute("role", "dialog");
      await expect(overlay).toHaveAttribute("aria-modal", "true");
      await expect(page.locator(".save-bookmarks-list")).toHaveAttribute("role", "list");

      const cards = page.locator('.save-bookmark-card[role="listitem"]');
      await expect(cards).toHaveCount(3);
      await expect(page.locator('.save-bookmark-card[data-slot="1"]')).toHaveClass(/is-selected/);

      // Keyboard navigation steps across all 3 bookmark cards cleanly.
      await page.keyboard.press("ArrowDown");
      await expect(page.locator('.save-bookmark-card[data-slot="2"]')).toHaveClass(/is-selected/);
      await page.keyboard.press("ArrowDown");
      await expect(page.locator('.save-bookmark-card[data-slot="3"]')).toHaveClass(/is-selected/);
      await page.keyboard.press("ArrowUp");
      await expect(page.locator('.save-bookmark-card[data-slot="2"]')).toHaveClass(/is-selected/);

      // Escape closes drawer and restores focus to Title trigger.
      await page.keyboard.press("Escape");
      await expect(overlay).toBeHidden();
      await expect(trigger).toBeFocused();

      expect(errors).toEqual([]);
    },
  );
});
