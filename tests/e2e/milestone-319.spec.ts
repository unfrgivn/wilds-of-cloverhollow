import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const EXPECTED_SHELF_SELECTORS = [
  ".journal-chronicle-btn",
  ".journal-skill-book-btn",
  ".journal-cast-btn",
  ".journal-hearts-btn",
  ".journal-pins-treasures-btn",
  ".journal-ribbons-btn",
  ".journal-encore-btn",
  ".journal-arcade-btn",
  ".journal-world-atlas-btn",
  ".journal-album-btn",
  ".journal-postcards-btn",
  ".journal-weather-btn",
] as const;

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

async function unlockAllLaunchers(page: Page): Promise<void> {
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
  await runQaCommands(page, ["keepsakes on", "stickers all"]);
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

test.describe("Milestone 317: Field Treasures Dedicated Storybook Collections Hub Shelf", () => {
  test(
    "renders uncluttered 11-album shelf, Arrow/Home/End/Enter nav, X/B dismiss & touch parity",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 with all 11 albums & guides unlocked.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await unlockAllLaunchers(page);
      await openFieldTreasures(page);

      const card = page.locator(".journal-treasures-card");
      await expect(card.locator(".journal-treasures-title")).toHaveText("FIELD TREASURES");
      await expect(card.locator(".journal-treasures-hub-count")).toHaveText("12 Albums & Guides");
      await expect(card.locator('.journal-treasures-shelf[role="toolbar"]')).toBeVisible();

      const desktopLayout = await page.evaluate((expectedSelectors) => {
        const modal = document.querySelector<HTMLElement>(".journal-treasures-card");
        const head = modal?.querySelector<HTMLElement>(".journal-treasures-head");
        const titleWrap = modal?.querySelector<HTMLElement>(".journal-treasures-title-wrap");
        const closeBtn = modal?.querySelector<HTMLElement>(".journal-treasures-close");
        const shelf = modal?.querySelector<HTMLElement>(".journal-treasures-shelf");
        const visibleChildren = [...(modal?.children ?? [])].filter(
          (el): el is HTMLElement => el instanceof HTMLElement && !el.hidden,
        );
        const shelfIdx = shelf ? visibleChildren.indexOf(shelf) : -1;
        const nextBlock = shelfIdx >= 0 ? visibleChildren[shelfIdx + 1] : undefined;
        if (!modal || !head || !titleWrap || !closeBtn || !shelf || !nextBlock) return null;

        const mRect = modal.getBoundingClientRect();
        const hRect = head.getBoundingClientRect();
        const tRect = titleWrap.getBoundingClientRect();
        const cRect = closeBtn.getBoundingClientRect();
        const sRect = shelf.getBoundingClientRect();
        const nRect = nextBlock.getBoundingClientRect();
        const buttons = [...shelf.querySelectorAll<HTMLButtonElement>("button")].filter(
          (btn) => !btn.hidden,
        );
        const rows = new Set(buttons.map((btn) => Math.round(btn.getBoundingClientRect().top / 6)));
        const orderMatches =
          buttons.length === expectedSelectors.length &&
          expectedSelectors.every((sel, idx) => buttons[idx]?.matches(sel) === true);
        const allInside = buttons.every((btn) => {
          const r = btn.getBoundingClientRect();
          return (
            r.left >= mRect.left - 1 &&
            r.right <= mRect.right + 1 &&
            r.top >= sRect.top - 1 &&
            r.bottom <= sRect.bottom + 1
          );
        });
        return {
          titleButtonsCount: titleWrap.querySelectorAll("button").length,
          headSingleRow: hRect.height <= 54 && tRect.right <= cRect.left - 4,
          shelfBelowHead: sRect.top >= hRect.bottom - 1 && sRect.top >= cRect.bottom - 1,
          shelfClearOfNext: sRect.bottom <= nRect.top + 1,
          visibleCount: buttons.length,
          rowCount: rows.size,
          orderMatches,
          allInside,
          noHorizontalOverflow: modal.scrollWidth <= modal.clientWidth + 1,
        };
      }, EXPECTED_SHELF_SELECTORS);

      expect(desktopLayout).toEqual({
        titleButtonsCount: 0,
        headSingleRow: true,
        shelfBelowHead: true,
        shelfClearOfNext: true,
        visibleCount: 12,
        rowCount: 2,
        orderMatches: true,
        allInside: true,
        noHorizontalOverflow: true,
      });

      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "art/review/m317-treasures-hub-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Real keyboard ArrowRight -> ArrowRight -> Home -> End -> Enter -> Escape -> B & X.
      await page.keyboard.press("ArrowRight");
      await expect(card.locator(".journal-chronicle-btn")).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(card.locator(".journal-skill-book-btn")).toBeFocused();
      await page.keyboard.press("Home");
      await expect(card.locator(".journal-chronicle-btn")).toBeFocused();
      await page.keyboard.press("End");
      await expect(card.locator(".journal-weather-btn")).toBeFocused();

      // Enter launches the focused showcase modal directly from keyboard.
      await page.keyboard.press("Enter");
      const weatherCard = page.locator(".journal-weather-card");
      await expect(weatherCard).toBeVisible();
      await settleAnimations(page, ".journal-weather-overlay");

      // Escape dismisses child modal and restores focus cleanly to the launcher pill.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(weatherCard).toBeHidden();
      await expect(card).toBeVisible();
      await expect(card.locator(".journal-weather-btn")).toBeFocused();

      // Modified Ctrl+B must NOT dismiss Field Treasures; unmodified B closes cleanly.
      await page.keyboard.press("Control+b");
      await step(page, 1);
      await expect(card).toBeVisible();

      await page.keyboard.press("b");
      await step(page, 1);
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-book")).toBeVisible();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");

      // Re-open Field Treasures and confirm X also dismisses cleanly while keeping Journal open.
      await page.locator(".journal-treasures-btn").click();
      await expect(card).toBeVisible();
      await page.keyboard.press("x");
      await step(page, 1);
      await expect(card).toBeHidden();
      await expect(page.locator(".journal-book")).toBeVisible();

      // 3. Phone touch 874x402 parity (>= 44 px height on all 11 shelf launchers & zero overflow).
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");
      await resetPaused(page, "plaza");
      await unlockAllLaunchers(page);
      await openFieldTreasures(page);

      const phoneLayout = await page.evaluate(() => {
        const modal = document.querySelector<HTMLElement>(".journal-treasures-card");
        const head = modal?.querySelector<HTMLElement>(".journal-treasures-head");
        const closeBtn = modal?.querySelector<HTMLElement>(".journal-treasures-close");
        const shelf = modal?.querySelector<HTMLElement>(".journal-treasures-shelf");
        if (!modal || !head || !closeBtn || !shelf) return null;
        const mRect = modal.getBoundingClientRect();
        const cRect = closeBtn.getBoundingClientRect();
        const sRect = shelf.getBoundingClientRect();
        const buttons = [...shelf.querySelectorAll<HTMLButtonElement>("button")].filter(
          (btn) => !btn.hidden,
        );
        return {
          noHorizontalOverflow: modal.scrollWidth <= modal.clientWidth + 1,
          closeMin: Math.min(cRect.width, cRect.height),
          shelfClearOfClose: sRect.top >= cRect.bottom - 1,
          buttons: buttons.map((btn) => {
            const r = btn.getBoundingClientRect();
            return {
              label: (btn.textContent ?? "").trim(),
              height: r.height,
              insideX: r.left >= mRect.left - 1 && r.right <= mRect.right + 1,
            };
          }),
        };
      });

      expect(phoneLayout).not.toBeNull();
      expect(phoneLayout?.noHorizontalOverflow).toBe(true);
      expect(phoneLayout?.closeMin ?? 0).toBeGreaterThanOrEqual(44);
      expect(phoneLayout?.shelfClearOfClose).toBe(true);
      expect(phoneLayout?.buttons).toHaveLength(12);
      for (const btn of phoneLayout?.buttons ?? []) {
        expect(btn.height, `${btn.label} height`).toBeGreaterThanOrEqual(44);
        expect(btn.insideX, `${btn.label} inside horizontally`).toBe(true);
      }

      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "art/review/m317-treasures-hub-874.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
