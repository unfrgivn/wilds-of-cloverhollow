import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function openWorldAtlas(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await settleAnimations(page, ".journal-treasures-backdrop");
  await page.locator(".journal-world-atlas-btn").click();
  await expect(page.locator(".journal-world-atlas-card")).toBeVisible();
  await settleAnimations(page, ".journal-world-atlas-overlay");
}

test.describe(
  "Milestone 399: World Explorer Atlas Area Field Spotlight Cards & Live OST Preview",
  () => {
    test(
      "inspects Bubblegum Bay Spotlight, plays live bay OST, steps areas, Esc restores & touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        // 1. Desktop 1280x720: Plaza pre-reveal with Keepsakes enabled for Field Treasures.
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["keepsakes on"]);
        await openWorldAtlas(page);

        const modal = page.locator(".journal-world-atlas-card");
        const atlasBtn = page.locator(".journal-world-atlas-btn");

        // Filter to Bubblegum Bay via Digit3 -> 8 areas.
        await page.keyboard.press("Digit3");
        await expect(
          modal.locator('.journal-world-atlas-filter[data-atlas-filter="bay"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(8);

        // Click Bubblegum Bay card to open its Area Field Spotlight Card.
        const bayCard = modal.locator('.journal-world-atlas-item[data-area="bay"]');
        await bayCard.click();

        const spotlight = modal.locator(".journal-world-atlas-spotlight");
        await expect(spotlight).toBeVisible();
        await expect(modal.locator(".journal-world-atlas-filters")).toBeHidden();
        await expect(modal.locator(".journal-world-atlas-grid")).toBeHidden();
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "bay");
        await expect(spotlight.locator(".journal-atlas-spot-title")).toHaveText("Bubblegum Bay");
        await expect(spotlight).toContainText("Coastal Sky");
        await expect(spotlight).toContainText("☕ Rest Spot");
        await expect(spotlight).toContainText("🚌 Star-Line Bus");

        // Spatial puzzle details with mechanic chips.
        const solarPuzzle = spotlight.locator('[data-atlas-puzzle="bay-solar-cache"]');
        await expect(solarPuzzle).toBeVisible();
        await expect(solarPuzzle).toContainText("Bay Solar Cache");
        await expect(solarPuzzle).toContainText("Sunlight Prism");
        await expect(solarPuzzle).toContainText("Sue Co-op");

        // Spoiler-safe critter roster (ZERO "Milo" anywhere in Spotlight markup).
        const critterChips = spotlight.locator('[data-atlas-critter]');
        await expect(critterChips).toHaveCount(3);
        const spotHtml = await spotlight.evaluate((el) => el.innerHTML);
        expect(spotHtml).not.toMatch(/milo/i);
        expect(spotHtml).not.toMatch(/hooded-kid/i);

        // Live ♪ Preview Theme button switches real Web Audio soundtrack to "bay"!
        const playBtn = spotlight.locator('.journal-atlas-spot-play[data-atlas-play="bay"]');
        await expect(playBtn).toBeVisible();
        await expect(playBtn).toHaveText("▶ Listen");
        await playBtn.click();
        await expect(playBtn).toHaveText("♪ Playing!");
        await expect(playBtn).toHaveAttribute("aria-pressed", "true");
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null))
          .toBe("bay");

        const desktopNoOverflow = await modal.evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        );
        expect(desktopNoOverflow).toBe(true);

        if (testInfo.project.name === "chromium") {
          await page.screenshot({
            path: "art/review/m399-atlas-spotlight-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Keyboard stepping inside Spotlight: ArrowRight -> 2 / 8, ArrowLeft -> 1 / 8.
        await expect(spotlight.locator(".journal-atlas-spot-index")).toHaveText("1 / 8");
        await page.keyboard.press("ArrowRight");
        await expect(spotlight.locator(".journal-atlas-spot-index")).toHaveText("2 / 8");
        await page.keyboard.press("ArrowLeft");
        await expect(spotlight.locator(".journal-atlas-spot-index")).toHaveText("1 / 8");
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "bay");

        // First Escape closes ONLY Spotlight and restores focus cleanly to Bubblegum Bay card!
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(spotlight).toBeHidden();
        await expect(modal).toBeVisible();
        await expect(bayCard).toBeFocused();

        // Enter on focused revealed area card re-opens Spotlight via keyboard.
        await page.keyboard.press("Enter");
        await expect(spotlight).toBeVisible();
        await expect(spotlight).toHaveAttribute("data-spotlight-area", "bay");

        // Escape twice: first back to Grid, second closes Atlas & focuses .journal-world-atlas-btn!
        await page.keyboard.press("Escape");
        await expect(spotlight).toBeHidden();
        await expect(bayCard).toBeFocused();
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(modal).toBeHidden();
        await expect(atlasBtn).toBeFocused();

        // 2. Phone touch 874x402 parity (>= 44 px Spotlight touch buttons & zero horiz overflow).
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["keepsakes on"]);
        await openWorldAtlas(page);

        await modal.locator('.journal-world-atlas-filter[data-atlas-filter="bay"]').click();
        await modal.locator('.journal-world-atlas-item[data-area="bay"]').click();
        await expect(spotlight).toBeVisible();

        const phoneMetrics = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-world-atlas-card");
          const back = card?.querySelector<HTMLElement>(".journal-atlas-spot-back");
          const play = card?.querySelector<HTMLElement>(".journal-atlas-spot-play");
          const navs = [
            ...(card?.querySelectorAll<HTMLElement>(".journal-atlas-spot-nav") ?? []),
          ];
          if (!card || !back || !play || navs.length < 2) return null;
          const minDim = (el: HTMLElement): number => {
            const r = el.getBoundingClientRect();
            return Math.min(r.width, r.height);
          };
          return {
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            backMin: minDim(back),
            playMin: minDim(play),
            navMin: Math.min(...navs.map(minDim)),
          };
        });

        expect(phoneMetrics).not.toBeNull();
        expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
        expect(phoneMetrics?.backMin ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneMetrics?.playMin ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneMetrics?.navMin ?? 0).toBeGreaterThanOrEqual(44);

        if (testInfo.project.name === "chromium") {
          await page.screenshot({
            path: "art/review/m399-atlas-spotlight-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
