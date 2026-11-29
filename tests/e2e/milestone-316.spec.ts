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

async function openCastYearbook(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await settleAnimations(page, ".journal-treasures-backdrop");
  await page.locator(".journal-cast-btn").click();
  await expect(page.locator(".journal-cast-card")).toBeVisible();
  await settleAnimations(page, ".journal-cast-overlay");
}

test.describe("Milestone 314: Fae's Illustrated Cast Yearbook & 5-Expression Viewer", () => {
  test(
    "switches live 5-expression portraits, guards Milo secrecy, and meets touch parity",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 flow: open Cast Yearbook, test 5-expression switcher & §1.2 secrecy.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on", "stickers all"]);
      await openCastYearbook(page);

      const card = page.locator(".journal-cast-card");
      const hero = card.locator(".journal-cast-hero");
      await expect(hero).toHaveAttribute("data-cast", "fae");
      await expect(hero).toHaveAttribute("data-expression", "neutral");
      await expect(hero).toHaveAttribute("data-portrait-loaded", "true");

      const neutralInfo = await hero.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          bgImg: style.backgroundImage,
          bgPos: style.backgroundPosition,
        };
      });
      expect(neutralInfo.width).toBe(84);
      expect(neutralInfo.height).toBe(84);
      expect(neutralInfo.bgImg).toContain("portraits.webp");

      // Click Surprised and verify live background-position swap + aria-checked.
      const surprisedBtn = card.locator('[data-cast-expr="surprised"]');
      await surprisedBtn.click();
      await expect(surprisedBtn).toHaveAttribute("aria-checked", "true");
      await expect(hero).toHaveAttribute("data-expression", "surprised");
      await expect(hero).toHaveAttribute("data-portrait-loaded", "true");
      const surprisedPos = await hero.evaluate((el) => getComputedStyle(el).backgroundPosition);
      expect(surprisedPos).not.toBe(neutralInfo.bgPos);

      // Press "4" (Determined) and verify keyboard shortcut swaps expression live.
      await page.keyboard.press("4");
      await expect(card.locator('[data-cast-expr="determined"]')).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(hero).toHaveAttribute("data-expression", "determined");
      await expect(hero).toHaveAttribute("data-portrait-loaded", "true");
      const determinedPos = await hero.evaluate((el) => getComputedStyle(el).backgroundPosition);
      expect(determinedPos).not.toBe(surprisedPos);
      expect(determinedPos).not.toBe(neutralInfo.bgPos);

      // Press "]" twice to cycle filter All -> Party & Family -> Town & Valley.
      await page.keyboard.press("]");
      await expect(card.locator('[data-cast-filter="party"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.keyboard.press("]");
      await expect(card.locator('[data-cast-filter="town"]')).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // Verify mystery entry pre-reveal has ZERO "Milo" text and hides Expression Switcher.
      const mysteryRow = card.locator('[data-cast-id="mystery-friend"]');
      await expect(mysteryRow).toBeVisible();
      await mysteryRow.click();
      await expect(card.locator(".journal-cast-detail")).toHaveAttribute("data-cast-mode", "unmet");
      await expect(card.locator(".journal-cast-name")).toHaveText("???");
      await expect(card.locator(".journal-cast-expr-bar")).toHaveCount(0);
      expect(await card.innerText()).not.toMatch(/milo/i);

      // Return to All · 22, select Maddie with Happy expression for desktop review shot.
      await card.locator('[data-cast-filter="all"]').click();
      await card.locator('[data-cast-id="maddie"]').click();
      await card.locator('[data-cast-expr="happy"]').click();
      await expect(hero).toHaveAttribute("data-cast", "maddie");
      await expect(hero).toHaveAttribute("data-expression", "happy");
      await expect(hero).toHaveAttribute("data-portrait-loaded", "true");

      const desktopGeom = await page.evaluate(() => {
        const c = document.querySelector<HTMLElement>(".journal-cast-card");
        const detail = document.querySelector<HTMLElement>(".journal-cast-detail");
        const bio = document.querySelector<HTMLElement>(".journal-cast-bio-box");
        const svgs = [...document.querySelectorAll(".journal-cast-card svg")];
        const detailRect = detail?.getBoundingClientRect();
        const bioRect = bio?.getBoundingClientRect();
        return {
          noOverflow: c !== null && c.scrollWidth <= c.clientWidth + 1,
          bioVisible: detailRect !== undefined && bioRect !== undefined &&
            bioRect.bottom <= detailRect.bottom + 1,
          svgTextNodes: svgs.reduce((sum, svg) => sum + svg.querySelectorAll("text").length, 0),
        };
      });
      expect(desktopGeom).toEqual({ noOverflow: true, bioVisible: true, svgTextNodes: 0 });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(80);
        await page.screenshot({
          path: "art/review/m314-cast-yearbook-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Press Escape -> Cast Yearbook closes, Field Treasures & focus restore to .journal-cast-btn!
      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      const restoredFocus = await page.evaluate(() =>
        document.activeElement?.classList.contains("journal-cast-btn") === true,
      );
      expect(restoredFocus).toBe(true);

      // 2. Phone touch 874x402 flow: verify >= 44 px touch targets & Wave-D portrait atlas.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on", "stickers all"]);
      await openCastYearbook(page);

      // Switch to Valley Leaders -> select Mr. Pip (Wave D atlas portraits-cast.webp) + Happy.
      await card.locator('[data-cast-filter="leaders"]').click();
      await card.locator('[data-cast-id="arcade-keeper"]').click();
      await card.locator('[data-cast-expr="happy"]').click();
      await expect(hero).toHaveAttribute("data-cast", "arcade-keeper");
      await expect(hero).toHaveAttribute("data-expression", "happy");
      await expect(hero).toHaveAttribute("data-portrait-loaded", "true");

      const phoneMetrics = await page.evaluate(() => {
        const c = document.querySelector<HTMLElement>(".journal-cast-card");
        const h = document.querySelector<HTMLElement>(".journal-cast-hero");
        if (c === null || h === null) return null;
        const selectors = [
          ".journal-cast-close",
          ".journal-cast-filter",
          ".journal-cast-item",
          ".journal-cast-expr-btn",
          ".journal-cast-nav",
        ];
        const tooSmall: string[] = [];
        for (const sel of selectors) {
          for (const el of c.querySelectorAll<HTMLElement>(sel)) {
            if (el.hidden) continue;
            const rect = el.getBoundingClientRect();
            if (rect.height < 44) tooSmall.push(`${sel}:${Math.round(rect.height)}`);
          }
        }
        const detailEl = c.querySelector<HTMLElement>(".journal-cast-detail");
        const bioEl = c.querySelector<HTMLElement>(".journal-cast-bio-box");
        const detailRect = detailEl?.getBoundingClientRect();
        const bioRect = bioEl?.getBoundingClientRect();
        return {
          noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
          bioVisible: detailRect !== undefined && bioRect !== undefined &&
            bioRect.bottom <= detailRect.bottom + 1,
          heroSize: Math.round(h.getBoundingClientRect().width),
          bgImg: getComputedStyle(h).backgroundImage,
          tooSmall,
        };
      });
      expect(phoneMetrics).not.toBeNull();
      expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
      expect(phoneMetrics?.bioVisible).toBe(true);
      expect(phoneMetrics?.heroSize).toBe(60);
      expect(phoneMetrics?.bgImg).toContain("portraits-cast.webp");
      expect(phoneMetrics?.tooSmall).toEqual([]);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(80);
        await page.screenshot({
          path: "art/review/m314-cast-yearbook-874.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await page.keyboard.press("Escape");
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      const touchRestored = await page.evaluate(() =>
        document.activeElement?.classList.contains("journal-cast-btn") === true,
      );
      expect(touchRestored).toBe(true);

      expect(errors).toEqual([]);
    },
  );
});
