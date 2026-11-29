import { readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

function stickerCatalogueTotal(): number {
  const parsed: unknown = JSON.parse(readFileSync("content/stickers.json", "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("catalogue" in parsed)) return 0;
  return Array.isArray(parsed.catalogue) ? parsed.catalogue.length : 0;
}

const TOTAL_STICKERS = stickerCatalogueTotal();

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

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

async function walkToShrine(page: Page): Promise<void> {
  await page.keyboard.down("ArrowUp");
  await step(page, 60);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await step(page, 30);
  await page.keyboard.up("ArrowRight");
  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await page.keyboard.down("ArrowRight");
    await step(page, 10);
    await page.keyboard.up("ArrowRight");
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await page.keyboard.down("ArrowUp");
    await step(page, 10);
    await page.keyboard.up("ArrowUp");
  }
  await page.keyboard.down("ArrowUp");
  await step(page, 2);
  await page.keyboard.up("ArrowUp");
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
}

test.describe("Track E23: Tactical Strategy Bestiary & Phase-2 Signature Checks", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "opens mystery silhouettes, tactical boss cards, and passes phone touch layout",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Boot with 1 calmed sticker (Fountain Frog) and 25 mystery silhouettes.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=fountain-frog");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 2);

      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      // Owned sticker slot still opens classic Field Note overlay.
      const frogSlot = page.locator(
        '.journal-stickers:not(.journal-prizes) .journal-slot[data-sticker="fountain-frog"]',
      );
      await frogSlot.click();
      await expect(page.locator(".journal-field-note")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-field-note")).toBeHidden();

      // Clicking any uncalmed "?" slot opens the Strategy Bestiary Mystery Silhouette Card.
      const crabSlot = page.locator(
        '.journal-stickers:not(.journal-prizes) .journal-slot[data-sticker="sandy-crab"]',
      );
      await crabSlot.click();
      const overlay = page.locator(".journal-bestiary-overlay");
      const detail = page.locator(".journal-bestiary-detail");
      await expect(overlay).toBeVisible();
      await expect(detail).toHaveAttribute("data-bestiary-mode", "silhouette");
      await expect(detail.locator(".journal-bestiary-name")).toHaveText("???");
      await expect(detail).toContainText("Bubblegum Bay");
      await expect(detail).toContainText("Salt-Marsh Boardwalk");
      const silhouetteText = (await detail.innerText()).toLowerCase();
      expect(silhouetteText).not.toContain("milo");

      const desktopFit = await page.evaluate(() => {
        const book = document.querySelector<HTMLElement>(".journal-book");
        const card = document.querySelector<HTMLElement>(".journal-bestiary-card");
        if (book === null || card === null) return null;
        const b = book.getBoundingClientRect();
        const c = card.getBoundingClientRect();
        return {
          overflowX: card.scrollWidth > card.clientWidth + 1,
          insideBook:
            c.left >= b.left - 1 &&
            c.top >= b.top - 1 &&
            c.right <= b.right + 1 &&
            c.bottom <= b.bottom + 1,
        };
      });
      expect(desktopFit).toEqual({ overflowX: false, insideBook: true });
      await page.waitForTimeout(80);
      await captureReview(page, testInfo, "e23-bestiary-silhouette-1280");

      // Escape closes cleanly and restores focus to the sticker slot.
      await page.keyboard.press("Escape");
      await expect(overlay).toBeHidden();
      await expect(crabSlot).toBeFocused();

      // 2. Unlock all stickers via QA console, then open via the Strategy Bestiary banner.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();
      await runQaCommands(page, ["stickers all"]);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const banner = page.locator(".journal-bestiary-banner");
      await expect(banner).toBeVisible();
      await expect(banner).toContainText(`${TOTAL_STICKERS}/${TOTAL_STICKERS}`);
      await banner.click();
      await expect(overlay).toBeVisible();
      await expect(detail).toHaveAttribute("data-bestiary-mode", "tactical");

      // Cycle filter with "[" to Mini-Bosses and inspect Chef Mateo (taco-chef).
      await page.keyboard.press("[");
      await expect(page.locator('[data-bestiary-filter="bosses"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.locator('[data-bestiary-id="taco-chef"]').click();
      await expect(detail).toHaveAttribute("data-bestiary-mode", "tactical");
      await expect(detail.locator(".journal-bestiary-name")).toHaveText("Chef Mateo");
      await expect(detail.locator(".journal-bestiary-feelings")).toBeVisible();
      await expect(detail.locator(".journal-bestiary-treats")).toBeVisible();
      await expect(detail.locator(".journal-bestiary-check")).toContainText("Rhythm Chain");
      await expect(detail.locator(".journal-bestiary-windup")).toBeVisible();
      await expect(detail.locator(".journal-bestiary-phase2")).toContainText("Sizzling Fiesta!");
      await expect(detail.locator(".journal-bestiary-phase2")).toContainText("Shell Shuffle");
      const tacticalVisibility = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>(".journal-bestiary-detail");
        const p2 = document.querySelector<HTMLElement>(".journal-bestiary-phase2");
        const wu = document.querySelector<HTMLElement>(".journal-bestiary-windup");
        if (!box || !p2 || !wu) return null;
        const br = box.getBoundingClientRect();
        const pr = p2.getBoundingClientRect();
        const wr = wu.getBoundingClientRect();
        return {
          windUpVisible: wr.top >= br.top - 1 && wr.bottom <= br.bottom + 1,
          phase2Visible: pr.top >= br.top - 1 && pr.bottom <= br.bottom + 1,
        };
      });
      expect(tacticalVisibility).toEqual({ windUpVisible: true, phase2Visible: true });
      await page.waitForTimeout(100);
      await captureReview(page, testInfo, "e23-bestiary-tactical-1280");

      // Step to next boss with ArrowRight and verify entry & counter update.
      const counterBefore = await page.locator(".journal-bestiary-counter").innerText();
      const nameBefore = await detail.locator(".journal-bestiary-name").innerText();
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".journal-bestiary-counter")).not.toHaveText(counterBefore);
      await expect(detail.locator(".journal-bestiary-name")).not.toHaveText(nameBefore);
      await page.keyboard.press("Escape");
      await expect(overlay).toBeHidden();

      // 3. Phone touch viewport (874x402, data-touch="on"): zero overflow & >= 44 px targets.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1&qa=fountain-frog");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await runQaCommands(page, ["stickers all"]);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const bannerBox = await page.locator(".journal-bestiary-banner").boundingBox();
      expect(bannerBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      await page.locator(".journal-bestiary-banner").click();
      await expect(overlay).toBeVisible();
      await page.locator('[data-bestiary-filter="bosses"]').click();
      await page.locator('[data-bestiary-id="taco-chef"]').click();
      await page.waitForTimeout(100);

      const phoneLayout = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-bestiary-card");
        const closeBtn = document.querySelector<HTMLElement>(".journal-bestiary-close");
        const filters = [...document.querySelectorAll<HTMLElement>(".journal-bestiary-filter")];
        const navs = [...document.querySelectorAll<HTMLElement>(".journal-bestiary-nav")];
        const items = [...document.querySelectorAll<HTMLElement>(".journal-bestiary-item")];
        const rect = card?.getBoundingClientRect();
        return {
          overflowX: (card?.scrollWidth ?? 0) > (card?.clientWidth ?? 0) + 1,
          withinViewport:
            rect !== undefined &&
            rect.left >= 0 &&
            rect.top >= 0 &&
            rect.right <= window.innerWidth + 1 &&
            rect.bottom <= window.innerHeight + 1,
          closeW: closeBtn?.getBoundingClientRect().width ?? 0,
          closeH: closeBtn?.getBoundingClientRect().height ?? 0,
          minFilterH: Math.min(...filters.map((el) => el.getBoundingClientRect().height)),
          minNavW: Math.min(...navs.map((el) => el.getBoundingClientRect().width)),
          minNavH: Math.min(...navs.map((el) => el.getBoundingClientRect().height)),
          minItemH: Math.min(...items.map((el) => el.getBoundingClientRect().height)),
        };
      });
      expect(phoneLayout.overflowX).toBe(false);
      expect(phoneLayout.withinViewport).toBe(true);
      expect(phoneLayout.closeW).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.closeH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minFilterH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minNavW).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minNavH).toBeGreaterThanOrEqual(44);
      expect(phoneLayout.minItemH).toBeGreaterThanOrEqual(44);
      await captureReview(page, testInfo, "e23-bestiary-phone-874");

      expect(errors).toEqual([]);
    },
  );

  test(
    "triggers Chef Mateo's Phase-2 Sizzling Fiesta banner & direct PR #60 burst live",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");
      await step(page, 2);

      // Walk to Sanctuary Dream Memory Shrine and launch Chef Mateo Encore rematch.
      await walkToShrine(page);
      await openShrineByDialogue(page);
      await expect(page.locator(".encore-shrine")).toBeVisible();
      await page.locator('[data-encore-boss="taco-chef"]').click();
      await page.locator(".encore-launch").click();
      await expect(page.locator(".encore-shrine")).toBeHidden();
      await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);

      // Play turns with real keys until Phase 2 triggers Chef Mateo's Sizzling Fiesta burst!
      let sawPhase2Burst = false;
      for (let guard = 0; guard < 180; guard += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        expect(battle.phase).not.toBe("check");
        expect(battle.check).toBeNull();
        if (battle.calm >= 80 && battle.phase === "burst") {
          await expect(page.locator(".battle-phase2-banner")).toBeVisible();
          await expect(page.locator(".battle-phase2-banner")).toContainText("Sizzling Fiesta!");
          const bannersClear = await page.evaluate(() => {
            const enc = document.querySelector(".encore-battle-banner")?.getBoundingClientRect();
            const p2 = document.querySelector(".battle-phase2-banner")?.getBoundingClientRect();
            if (!enc || !p2) return false;
            return p2.top >= enc.bottom - 1;
          });
          expect(bannersClear).toBe(true);
          await captureReview(page, testInfo, "e23-boss-phase2-signature-1280");
          if (battle.revealed >= battle.message.length) {
            await tapKey(page, "KeyZ");
            const resolved = await readBattle(page);
            expect(resolved?.phase).toBe("burstResult");
            expect(resolved?.check).toBeNull();
            expect(["great", "good", "miss"]).toContain(resolved?.lastGrade);
            await expect(page.locator(".battle-which-one")).toBeHidden();
            sawPhase2Burst = true;
            break;
          }
        }
        await tapKey(page, "KeyZ");
      }

      expect(sawPhase2Burst).toBe(true);
      expect(errors).toEqual([]);
    },
  );
});
