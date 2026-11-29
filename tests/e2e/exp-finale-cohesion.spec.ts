import { expect, test, type Page } from "@playwright/test";
import { openHarness, resetPaused, step } from "./helpers";

const EXPANSION_BOSS_IDS = [
  "custodian",
  "mill-keeper",
  "harbor-master",
  "glass-sculptor",
  "quartz-guardian",
  "ski-captain",
  "dream-stag",
] as const;

const EXPANSION_RIBBON_IDS = [
  "mill-restorer",
  "grotto-harmonist",
  "cavern-trailblazer",
  "canopy-dreamweaver",
] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe("Phase D: 16-Boss Dream Memory Shrine & 20 Valley Merit Ribbons", () => {
  test(
    "renders all 16 Encore bosses in Dream Memory Shrine and all 20 Merit Ribbons in Journal",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");

      // Position Fae directly south of Dream Memory Shrine (770, 395) and face up.
      await page.evaluate(() => {
        const isRecord = (v: unknown): v is Record<string, unknown> =>
          typeof v === "object" && v !== null && !Array.isArray(v);
        const hook = window.__cloverhollow;
        if (!hook) return;
        const raw = hook.save.exportBackup?.();
        if (!raw) return;
        const env: unknown = JSON.parse(raw);
        if (!isRecord(env) || typeof env.save !== "string") return;
        const payload: unknown = JSON.parse(env.save);
        if (!isRecord(payload) || !isRecord(payload.state)) return;
        payload.state.player = { x: 770, y: 440 };
        payload.state.facing = "up";
        env.save = JSON.stringify(payload);
        hook.save.importBackup?.(JSON.stringify(env));
      });
      await step(page, 2);

      // Interact with the Dream Memory Shrine using real keyboard Confirm presses.
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      for (let guard = 0; guard < 12; guard += 1) {
        if (await page.locator(".encore-shrine").isVisible()) break;
        await tapKey(page, "KeyZ");
      }

      const shrine = page.locator(".encore-shrine");
      await expect(shrine).toBeVisible();

      // Verify all 16 bosses appear and all 7 expansion bosses are unlocked.
      await expect(shrine.locator(".encore-boss-card")).toHaveCount(16);
      await expect(shrine.locator(".encore-stat-pill").first()).toContainText("Trophies 0/16");
      await expect(shrine.locator(".encore-stat-pill.is-stars")).toContainText("★ 0/48");
      for (const bossId of EXPANSION_BOSS_IDS) {
        const card = shrine.locator(`.encore-boss-card[data-encore-boss="${bossId}"]`);
        await expect(card).toBeVisible();
        await expect(card).toHaveAttribute("data-unlocked", "true");
      }

      // Click Dreamweaver Stag and toggle a Star Challenge modifier with keyboard Digit1.
      const stagCard = shrine.locator('.encore-boss-card[data-encore-boss="dream-stag"]');
      await stagCard.scrollIntoViewIfNeeded();
      await stagCard.click();
      await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Dreamweaver Stag");
      await expect(shrine.locator(".encore-spotlight-region")).toContainText(
        "Heartwood Sanctuary Gate",
      );
      await page.keyboard.press("Digit1");
      await expect(shrine.locator('[data-encore-modifier="brisk-breeze"]')).toHaveAttribute(
        "aria-checked",
        "true",
      );

      // Verify zero horizontal overflow on desktop.
      const shrineOverflowX = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".encore-card");
        return card === null ? true : card.scrollWidth > card.clientWidth + 1;
      });
      expect(shrineOverflowX).toBe(false);

      // Close Shrine via Escape.
      await page.keyboard.press("Escape");
      await expect(shrine).toBeHidden();

      // Open Journal via real J key -> Map -> Field Treasures -> Valley Merit Ribbons.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const ribbonsBtn = page.locator(".journal-ribbons-btn");
      await expect(ribbonsBtn).toBeVisible();
      await expect(ribbonsBtn).toContainText("/20");
      await ribbonsBtn.click();

      const ribbonsCard = page.locator(".journal-ribbons-card");
      await expect(ribbonsCard).toBeVisible();
      await expect(ribbonsCard.locator(".journal-ribbon-tile")).toHaveCount(20);
      for (const id of EXPANSION_RIBBON_IDS) {
        await expect(
          ribbonsCard.locator(`.journal-ribbon-tile[data-ribbon="${id}"]`),
        ).toBeVisible();
      }

      // Verify zero horizontal overflow in the 20-ribbon tapestry.
      const ribbonsOverflowX = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-ribbons-card");
        return card === null ? true : card.scrollWidth > card.clientWidth + 1;
      });
      expect(ribbonsOverflowX).toBe(false);

      await page.keyboard.press("Escape");
      await expect(ribbonsCard).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
