import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, readState, resetPaused, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function advanceUntilCommand(page: Page): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle to command phase");
}

async function recordedEffects(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window.__cloverhollow?.sound.effects() ?? [])]);
}

async function seedBadgesAtSixPp(page: Page): Promise<void> {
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
    st.xp = 339;
    st.badges = [
      "steady-star",
      "lucky-clover",
      "bubble-charm",
      "cozy-apron",
      "encore-ribbon",
      "friendship-ribbon",
      "buddy-beat",
      "sparkle-magnet",
    ];
    st.equippedBadges = [];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 3);
}

test.describe(
  "Milestone 371: Battle Peek [/] & KeyB/KeyX Close + Backpack Charm Pins U Unpin All (E19CP)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "steps multi-foe Battle Field Guide Peek via ] / [ and closes via KeyB / KeyX",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "bay-duo");
        await advanceUntilCommand(page);

        const peekCard = page.locator(".battle-peek-card");
        const count = peekCard.locator(".battle-peek-count");

        // Open Battle Field Guide Peek via KeyI on foe 0 (Zoomie Pup).
        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        await expect(count).toHaveText("1 / 2");
        await expect(peekCard.locator(".battle-peek-name")).toHaveText("Zoomie Pup");

        // Real BracketRight ("]") steps to foe 2 (Snappy Crab) with atlas-pin foley.
        const beforeNext = (await recordedEffects(page)).length;
        await page.keyboard.press("BracketRight");
        await step(page, 1);
        await expect(peekCard).toBeVisible();
        await expect(count).toHaveText("2 / 2");
        await expect(peekCard.locator(".battle-peek-name")).toHaveText("Snappy Crab");
        expect((await readBattle(page))?.targetIndex).toBe(1);
        expect((await recordedEffects(page)).slice(beforeNext)).toContain("atlas-pin");

        // Real BracketLeft ("[") steps back to foe 1 (Zoomie Pup).
        const beforePrev = (await recordedEffects(page)).length;
        await page.keyboard.press("BracketLeft");
        await step(page, 1);
        await expect(peekCard).toBeVisible();
        await expect(count).toHaveText("1 / 2");
        await expect(peekCard.locator(".battle-peek-name")).toHaveText("Zoomie Pup");
        expect((await readBattle(page))?.targetIndex).toBe(0);
        expect((await recordedEffects(page)).slice(beforePrev)).toContain("atlas-pin");

        // Real KeyB closes Battle Field Guide Peek immediately.
        await page.keyboard.press("KeyB");
        await step(page, 1);
        await expect(peekCard).toBeHidden();

        // Reopen with KeyI and verify real KeyX also closes Peek immediately.
        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        await page.keyboard.press("KeyX");
        await step(page, 1);
        await expect(peekCard).toBeHidden();

        expect(errors).toEqual([]);
      },
    );

    test(
      "triggers Backpack Charm Pins Unpin All via real keyboard u / U shortcut",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "new-game");
        await seedBadgesAtSixPp(page);

        // Open Journal (J) and Backpack Charm Pins (B) with real keys.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.keyboard.press("b");

        const pinsCard = page.locator(".journal-pins-card");
        await expect(pinsCard).toBeVisible();
        const ppPill = pinsCard.locator(".journal-pins-pp");
        const equippedPp = pinsCard.locator(".journal-pins-col-count");
        const luckBtn = pinsCard.locator('[data-pins-preset="lucky"]');
        const clearBtn = pinsCard.locator(".journal-pins-clear-btn");

        // Equip Luck preset -> 4/6 PP equipped, Unpin All enabled.
        await luckBtn.click();
        await step(page, 2);
        await expect(ppPill).toContainText("PP 4/6");
        await expect(equippedPp).toHaveText("4 / 6 PP");
        await expect(clearBtn).toBeEnabled();

        // Press real lowercase "u" -> Unpin All clears all pins cleanly!
        await page.keyboard.press("u");
        await step(page, 2);
        expect((await readState(page)).equippedBadges ?? []).toEqual([]);
        await expect(ppPill).toContainText("PP 0/6");
        await expect(equippedPp).toHaveText("0 / 6 PP");
        await expect(clearBtn).toBeDisabled();

        // Re-equip Luck preset and verify uppercase "U" works identically.
        await luckBtn.click();
        await step(page, 2);
        await expect(clearBtn).toBeEnabled();
        await page.keyboard.press("Shift+KeyU");
        await step(page, 2);
        expect((await readState(page)).equippedBadges ?? []).toEqual([]);
        await expect(equippedPp).toHaveText("0 / 6 PP");
        await expect(clearBtn).toBeDisabled();

        expect(errors).toEqual([]);
      },
    );
  },
);
