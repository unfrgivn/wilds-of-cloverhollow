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

async function openFieldTreasures(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await settleAnimations(page, ".journal-treasures-backdrop");
}

test.describe(
  "Milestone 391: Fae & Jordan's 54-Area Illustrated World Explorer Atlas Modal",
  () => {
    test(
      "browses all 54 areas, Jordan medallion, §1.2 secrecy, Digit/[/] filters, Esc focus & touch",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        // 1. Desktop 1280x720 (pre-reveal Plaza state with Keepsakes unlocked for Treasures).
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["keepsakes on"]);
        await openFieldTreasures(page);

        const treasuresCard = page.locator(".journal-treasures-card");
        const atlasBtn = treasuresCard.locator(".journal-world-atlas-btn");
        await expect(atlasBtn).toBeVisible();
        await expect(atlasBtn).toContainText("🧭 Atlas");

        // Launch World Explorer Atlas modal.
        await atlasBtn.click();
        const modal = page.locator(".journal-world-atlas-card");
        await expect(modal).toBeVisible();
        await settleAnimations(page, ".journal-world-atlas-overlay");

        await expect(modal.locator(".journal-world-atlas-title")).toHaveText("WORLD ATLAS");
        await expect(modal.locator(".journal-world-atlas-count")).toHaveText("46/54 Areas");

        // Jordan's smiling watercolor curator medallion loads from portraits.webp.
        const curator = modal.locator(".journal-world-atlas-curator");
        await expect(curator).toHaveAttribute("data-cast", "jordan");
        await expect(curator).toHaveAttribute("data-expression", "happy");
        await expect(curator).toHaveAttribute("data-portrait-loaded", "true");
        const curatorBg = await curator.evaluate((el) => getComputedStyle(el).backgroundImage);
        expect(curatorBg).toContain("portraits.webp");

        // Town Plaza shows ★ Here, ☕ Rest, 🚌 Bus, and OST title.
        const plazaItem = modal.locator('.journal-world-atlas-item[data-area="plaza"]');
        await expect(plazaItem).toHaveAttribute("data-current", "true");
        await expect(plazaItem).toContainText("Town Plaza");
        await expect(plazaItem).toContainText("★ Here");
        await expect(plazaItem).toContainText("☕ Rest");
        await expect(plazaItem).toContainText("🚌 Bus");
        await expect(plazaItem).toContainText("♪ Cloverhollow Town");

        // Strict spec.md §1.2 Milo secrecy pre-reveal: ZERO "Milo" text or data attributes.
        await expect(modal.locator('[data-area="quiet-house"]')).toContainText("Quiet House");
        const modalMarkup = await modal.evaluate((el) => el.innerHTML);
        expect(modalMarkup).not.toMatch(/milo/i);

        // Verify all 54 items rendered under All · 54 and desktop layout has zero horiz overflow.
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(54);
        const desktopOverflow = await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
        expect(desktopOverflow).toBe(true);

        if (testInfo.project.name === "chromium") {
          await page.screenshot({
            path: "art/review/m391-world-atlas-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // Real keyboard Digit2 -> Cloverhollow (24 areas), ] -> Bubblegum Bay (8 areas),
        // Digit1 -> All · 54 (54 areas).
        await page.keyboard.press("Digit2");
        await expect(
          modal.locator('.journal-world-atlas-filter[data-atlas-filter="cloverhollow"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(24);

        await page.keyboard.press("BracketRight");
        await expect(
          modal.locator('.journal-world-atlas-filter[data-atlas-filter="bay"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(8);

        await page.keyboard.press("Digit1");
        await expect(
          modal.locator('.journal-world-atlas-filter[data-atlas-filter="all"]'),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(modal.locator(".journal-world-atlas-item")).toHaveCount(54);

        // Escape dismisses World Explorer Atlas and restores focus to .journal-world-atlas-btn.
        await page.keyboard.press("Escape");
        await step(page, 1);
        await expect(modal).toBeHidden();
        await expect(treasuresCard).toBeVisible();
        await expect(atlasBtn).toBeFocused();

        // 2. Symmetrical 12 Albums & Guides verification when all 12 launchers are unlocked.
        await resetPaused(page, "plaza");
        const unlocked = await page.evaluate(async () => {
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
        expect(unlocked).toBe(true);
        await step(page, 2);
        await runQaCommands(page, ["keepsakes on", "stickers all"]);
        await openFieldTreasures(page);
        await expect(treasuresCard.locator(".journal-treasures-hub-count")).toHaveText(
          "12 Albums & Guides",
        );

        // 3. Phone touch 874x402 parity (>= 44 px filter pills & close button, zero overflow).
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["keepsakes on"]);
        await openFieldTreasures(page);
        await page.locator(".journal-world-atlas-btn").click();
        await expect(modal).toBeVisible();
        await settleAnimations(page, ".journal-world-atlas-overlay");
        await expect(modal.locator(".journal-world-atlas-curator")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const phoneMetrics = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-world-atlas-card");
          const close = card?.querySelector<HTMLElement>(".journal-world-atlas-close");
          const filters = [
            ...(card?.querySelectorAll<HTMLElement>(".journal-world-atlas-filter") ?? []),
          ];
          if (!card || !close) return null;
          const closeRect = close.getBoundingClientRect();
          return {
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            closeMin: Math.min(closeRect.width, closeRect.height),
            filterCount: filters.length,
            minFilterHeight: Math.min(...filters.map((f) => f.getBoundingClientRect().height)),
          };
        });

        expect(phoneMetrics).not.toBeNull();
        expect(phoneMetrics?.noHorizontalOverflow).toBe(true);
        expect(phoneMetrics?.closeMin ?? 0).toBeGreaterThanOrEqual(44);
        expect(phoneMetrics?.filterCount).toBe(8);
        expect(phoneMetrics?.minFilterHeight ?? 0).toBeGreaterThanOrEqual(44);

        if (testInfo.project.name === "chromium") {
          await page.screenshot({
            path: "art/review/m391-world-atlas-874.jpg",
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
