import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readBattle, readState, resetPaused, step, walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function openQaFlutePaused(page: Page): Promise<void> {
  await page.goto("./?qa=flute");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 2);
}

async function walkParkToHills(page: Page): Promise<void> {
  await walk(page, "x", 1300);
  await walk(page, "y", 390);
  await page.keyboard.down("ArrowUp");
  for (let i = 0; i < 40; i += 1) {
    const state = await readState(page);
    if (state.area === "hills" && state.transition === null) break;
    await step(page, 2);
  }
  await page.keyboard.up("ArrowUp");
  expect((await readState(page)).area).toBe("hills");
}

async function walkNearWildCritter(page: Page, maxDist = 165, minDist = 85): Promise<void> {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) return;
    const target = state.wild.find((w) => w.mood === "chaos" && w.cooldownTicks <= 0);
    if (target === undefined) throw new Error("no active roaming chaos critter in area");
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxDist && dist >= minDist) return;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? dx > 0 ? "ArrowRight" : "ArrowLeft"
      : dy > 0 ? "ArrowDown" : "ArrowUp";
    const ticks = dist > 260 ? 18 : 6;
    await page.keyboard.down(key);
    await step(page, ticks);
    await page.keyboard.up(key);
  }
  throw new Error("could not walk into First-Strike range of roaming critter");
}

async function checkNonOverlappingStatusPills(page: Page): Promise<{
  tangledVisible: boolean;
  bubbledVisible: boolean;
  calmOverlap: boolean;
  energyOverlap: boolean;
  inViewport: boolean;
}> {
  return page.evaluate(() => {
    const tangled = document.querySelector<HTMLElement>(
      '.battle-status-pill[data-status="tangled"]',
    );
    const bubbled = document.querySelector<HTMLElement>(
      '.battle-status-pill[data-status="bubbled"]',
    );
    const calm = document.querySelector<HTMLElement>(".battle-calm");
    const energy = document.querySelector<HTMLElement>(".battle-energy");
    if (tangled === null || bubbled === null || calm === null || energy === null) {
      return {
        tangledVisible: tangled !== null,
        bubbledVisible: bubbled !== null,
        calmOverlap: true,
        energyOverlap: true,
        inViewport: false,
      };
    }
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const inside = (r: DOMRect): boolean =>
      r.width > 0 && r.height > 0 &&
      r.left >= 0 && r.top >= 0 &&
      r.right <= window.innerWidth && r.bottom <= window.innerHeight;
    const tRect = tangled.getBoundingClientRect();
    const bRect = bubbled.getBoundingClientRect();
    const cRect = calm.getBoundingClientRect();
    const eRect = energy.getBoundingClientRect();
    return {
      tangledVisible: tRect.width > 0 && tRect.height > 0,
      bubbledVisible: bRect.width > 0 && bRect.height > 0,
      calmOverlap: intersects(tRect, cRect) || intersects(bRect, cRect),
      energyOverlap: intersects(tRect, eRect) || intersects(bRect, eRect),
      inViewport: inside(tRect) && inside(bRect),
    };
  });
}

test(
  "real keys & clicks: Charm Pins board, shop buy, PP cap, First-Strike & Battle Statuses",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openQaFlutePaused(page);

    const initial = await readState(page);
    expect(initial.area).toBe("park");
    expect(initial.coins).toBeGreaterThanOrEqual(18);

    // Open Journal with real J key and open Backpack Charm Pins via banner click.
    await tapKey(page, "j");
    await expect(page.locator(".journal-book")).toBeVisible();
    const pinsBanner = page.locator(".journal-pins-banner");
    await expect(pinsBanner).toBeVisible();
    await pinsBanner.scrollIntoViewIfNeeded();
    await pinsBanner.click();

    const pinsCard = page.locator(".journal-pins-card");
    await expect(pinsCard).toBeVisible();
    await expect(pinsCard).toBeFocused();

    // Verify Escape closes ONLY the Pins overlay, keeping Journal open, and restores focus.
    await page.keyboard.press("Escape");
    await expect(pinsCard).toBeHidden();
    await expect(page.locator(".journal-book")).toBeVisible();
    await expect(pinsBanner).toBeFocused();

    // Re-open Pins board with real B shortcut key.
    await page.keyboard.press("b");
    await expect(pinsCard).toBeVisible();

    // Verify PP pill starts at 0 used PP and badge atlas renders from badges.webp.
    const ppPill = page.locator(".journal-pins-pp");
    await expect(ppPill).toContainText("PP 0/");
    const steadyArtBg = await page
      .locator('.journal-pin-card[data-badge="steady-star"] .journal-pin-art')
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(steadyArtBg).toContain("badges.webp");

    // Buy Bubble Charm (18 coins) from Shop filter.
    await page.locator('[data-pins-filter="shop"]').click();
    const bubbleCard = page.locator('.journal-pin-card[data-badge="bubble-charm"]');
    await expect(bubbleCard).toBeVisible();
    const coinsBefore = (await readState(page)).coins;
    await bubbleCard.locator('[data-pin-action="buy"]').click();
    await step(page, 1);
    expect((await readState(page)).coins).toBe(coinsBefore - 18);
    await expect(bubbleCard).toHaveAttribute("data-owned", "true");

    // Switch back to Owned filter and equip Steady Star (1) + Lucky Clover (2) + Bubble Charm (2).
    await page.locator('[data-pins-filter="owned"]').click();
    await page
      .locator('.journal-pin-card[data-badge="steady-star"] [data-pin-action="equip"]')
      .click();
    await page
      .locator('.journal-pin-card[data-badge="lucky-clover"] [data-pin-action="equip"]')
      .click();
    await page
      .locator('.journal-pin-card[data-badge="bubble-charm"] [data-pin-action="equip"]')
      .click();
    await step(page, 1);

    const equippedState = await readState(page);
    expect(equippedState.equippedBadges).toEqual([
      "steady-star",
      "lucky-clover",
      "bubble-charm",
    ]);
    await expect(ppPill).toContainText("PP 5/");
    await expect(page.locator(".journal-pin-chip")).toHaveCount(3);

    // Fill remaining PP budget so a 2-PP pin becomes disabled with "Need 2 PP".
    const maxPpText = await ppPill.textContent();
    const maxPpMatch = /PP \d+\/(\d+)/.exec(maxPpText ?? "");
    const maxPp = maxPpMatch === null ? 6 : Number(maxPpMatch[1]);
    if (maxPp >= 6) {
      await page
        .locator('.journal-pin-card[data-badge="sparkle-magnet"] [data-pin-action="equip"]')
        .click();
      await step(page, 1);
    }
    if (maxPp >= 7) {
      const feelingsEquip = page.locator(
        '.journal-pin-card[data-badge="feelings-glasses"] [data-pin-action="equip"]',
      );
      if ((await feelingsEquip.count()) > 0) {
        await feelingsEquip.click();
        await step(page, 1);
      }
    }
    const overBudgetBtn = page.locator(
      '.journal-pin-card[data-badge="lullaby-bell"] [data-pin-action="over-pp"]',
    );
    await expect(overBudgetBtn).toBeDisabled();
    await expect(overBudgetBtn).toContainText("Need 2 PP");

    // Verify no horizontal overflow inside Pins card on desktop and phone.
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 874, height: 402 },
      { width: 667, height: 375 },
    ]) {
      await page.setViewportSize(viewport);
      const fit = await page.evaluate(() => {
        const book = document.querySelector<HTMLElement>(".journal-book");
        const card = document.querySelector<HTMLElement>(".journal-pins-card");
        if (book === null || card === null) return null;
        const bRect = book.getBoundingClientRect();
        const cRect = card.getBoundingClientRect();
        return {
          insideBook:
            cRect.left >= bRect.left - 1 &&
            cRect.right <= bRect.right + 1 &&
            cRect.top >= bRect.top - 1 &&
            cRect.bottom <= bRect.bottom + 1,
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
        };
      });
      expect(fit).toEqual({ insideBook: true, noHorizontalOverflow: true });
    }
    await page.setViewportSize({ width: 1280, height: 720 });

    // Close Pins with B key, then close Journal with J key.
    await page.keyboard.press("b");
    await expect(pinsCard).toBeHidden();
    await tapKey(page, "j");
    await expect(page.locator(".journal-book")).toBeHidden();

    // Cleared Meadow Park is safe; step north into open-world Clover Hills for Lasso.
    await walkParkToHills(page);
    await walkNearWildCritter(page);
    await tapKey(page, "r");

    const battle = await readBattle(page);
    expect(battle).not.toBeNull();
    expect(battle?.firstStrike).toBe("lasso");
    expect(battle?.statuses?.tangled).toBeGreaterThanOrEqual(2);
    expect(battle?.statuses?.bubbled).toBe(2);

    // First-Strike popup callout and both status pills render cleanly.
    await expect(page.locator(".battle-popup")).toContainText("LASSO FIRST-STRIKE!");
    await expect(page.locator('.battle-status-pill[data-status="tangled"]')).toBeVisible();
    await expect(page.locator('.battle-status-pill[data-status="bubbled"]')).toBeVisible();

    // Advance into command phase and verify status pills never overlap HUD at 1280x720 and 874x402.
    for (let i = 0; i < 10; i += 1) {
      const b = await readBattle(page);
      if (b?.phase === "command") break;
      await tapKey(page, "Enter");
    }
    expect((await readBattle(page))?.phase).toBe("command");

    expect(await checkNonOverlappingStatusPills(page)).toEqual({
      tangledVisible: true,
      bubbledVisible: true,
      calmOverlap: false,
      energyOverlap: false,
      inViewport: true,
    });

    await page.setViewportSize({ width: 874, height: 402 });
    expect(await checkNonOverlappingStatusPills(page)).toEqual({
      tangledVisible: true,
      bubbledVisible: true,
      calmOverlap: false,
      energyOverlap: false,
      inViewport: true,
    });
  },
);

test("equipped Charm Pins persist to Save v11 when closing the Journal", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openHarness(page);
  await resetPaused(page, "new-game");

  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.keyboard.press("b");
  await expect(page.locator(".journal-pins-card")).toBeVisible();
  await expect(page.locator(".journal-pins-pp")).toContainText("PP 0/4");

  await page
    .locator('.journal-pin-card[data-badge="steady-star"] [data-pin-action="equip"]')
    .click();
  await step(page, 1);
  await expect(page.locator(".journal-pins-pp")).toContainText("PP 1/4");

  // Close Pins via Escape, then close Journal via J (triggers Save v11 autosave).
  await page.keyboard.press("Escape");
  await expect(page.locator(".journal-pins-card")).toBeHidden();
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeHidden();

  const savedJson = await page.evaluate(() =>
    localStorage.getItem("CapacitorStorage.cloverhollow-save"),
  );
  expect(savedJson).not.toBeNull();
  const parsed: unknown = JSON.parse(savedJson ?? "{}");
  expect(parsed).toMatchObject({
    version: 11,
    state: {
      badges: ["steady-star"],
      equippedBadges: ["steady-star"],
    },
  });
});
