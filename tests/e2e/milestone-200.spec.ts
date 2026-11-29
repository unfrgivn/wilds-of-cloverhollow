import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const VALID_GRADES = ["great", "good", "miss"] as const;

declare global {
  interface Window {
    __m199PadState?: { buttons: boolean[]; axes: number[] };
  }
}

async function installGamepad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = { buttons: Array.from({ length: 16 }, () => false), axes: [0, 0, 0, 0] };
    Object.defineProperty(window, "__m199PadState", { value: state });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          mapping: "standard",
          buttons: state.buttons.map((pressed) => ({ pressed, value: pressed ? 1 : 0 })),
          axes: state.axes,
        },
      ],
    });
  });
}

async function setPad(
  page: Page,
  options: { axes?: [number, number, number, number]; buttons?: number[] },
): Promise<void> {
  await page.evaluate((next) => {
    const state = window.__m199PadState;
    if (state === undefined) throw new Error("gamepad unavailable");
    state.axes = next.axes ?? [0, 0, 0, 0];
    state.buttons.fill(false);
    for (const button of next.buttons ?? []) state.buttons[button] = true;
  }, options);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function advanceUntil(
  page: Page,
  predicate: (battle: Awaited<ReturnType<typeof readBattle>>) => boolean,
): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

test(
  "Dual-Friend Synergy Combo spawns SYNERGY! popup under PR #60 RNG and adapts HUD/Peek to gamepad",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await installGamepad(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    // Seed 25 deterministically rolls great on Turn 1 Soothe + Burst (sparkle 2) and Dual Combo.
    await resetPaused(page, "bay-duo", 25);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    // Turn 1: Fae Soothe resolves straight to result -> sparkle 1, enemy burst -> sparkle 2.
    await tapKey(page, "Enter");
    const afterSoothe = await readBattle(page);
    expect(afterSoothe?.phase).toBe("result");
    expect(afterSoothe?.check).toBeNull();
    expect(afterSoothe?.sparkle).toBe(1);

    await advanceUntil(page, (battle) => battle?.phase === "burstResult");
    const afterBurst = await readBattle(page);
    expect(afterBurst?.check).toBeNull();
    expect(afterBurst?.sparkle).toBe(2);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    // Verify live keyboard <-> gamepad Battle HUD & Peek tip adaptation before launching Synergy.
    const fluteKey = page.locator(".battle-flute-btn .battle-action-key");
    const lassoKey = page.locator(".battle-lasso-btn .battle-action-key");
    const peekCard = page.locator(".battle-peek-card");
    await expect(fluteKey).toBeVisible();
    await expect(fluteKey).toHaveText("F");
    await expect(lassoKey).toHaveText("R");

    await page.keyboard.press("i");
    await expect(peekCard).toBeVisible();
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );

    await setPad(page, { axes: [0, 0, 0, 0.8] });
    await expect(fluteKey).toHaveText("RB");
    await expect(lassoKey).toHaveText("LB");
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );
    await setPad(page, {});

    await page.keyboard.press("Shift");
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await expect(fluteKey).toHaveText("F");
    await expect(lassoKey).toHaveText("R");
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );

    await page.keyboard.press("Escape");
    await expect(peekCard).toBeHidden();

    const comboBtn = page.locator(".battle-commands .battle-command.is-combo", {
      hasText: "Bubblegum Lasso Spin",
    });
    await expect(comboBtn).toBeVisible();
    for (let presses = 0; presses < 8; presses += 1) {
      if ((await comboBtn.getAttribute("aria-selected")) === "true") break;
      await tapKey(page, "ArrowDown");
    }
    await expect(comboBtn).toHaveAttribute("aria-selected", "true");

    // Launch Dual-Friend Synergy Combo -> direct RNG result + die-cut "SYNERGY! ★" popup.
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");

    const afterCombo = await readBattle(page);
    expect(afterCombo?.phase).toBe("result");
    expect(afterCombo?.check).toBeNull();
    expect(afterCombo?.command).toBe("combo:bubblegum-lasso-spin");
    expect(VALID_GRADES).toContain(afterCombo?.lastGrade);
    await expect(page.locator(".battle-spin-snag-btn")).toBeHidden();

    const synergyPopup = page.locator(".battle-popup-assist", { hasText: "SYNERGY! ★" });
    await expect(synergyPopup).toBeVisible();
    await expect(synergyPopup).toHaveText("SYNERGY! ★");
    await expect(synergyPopup).toHaveAttribute("data-popup-kind", "assist");

    expect(errors).toEqual([]);
  },
);

test(
  "arcade-encore resolves Mr. Pip bursts via direct PR #60 RNG and adapts HUD/Peek to gamepad",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await installGamepad(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "arcade-encore");

    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );

    // Complete Turn 1 command & Mr. Pip's burst -> direct RNG resolution, zero whack overlay.
    await tapKey(page, "Enter");
    const afterTurn1 = await readBattle(page);
    expect(afterTurn1?.phase).toBe("result");
    expect(afterTurn1?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterTurn1?.lastGrade);

    await advanceUntil(
      page,
      (battle) => battle?.phase === "burst" && battle.revealed >= battle.message.length,
    );
    await tapKey(page, "Enter");
    const afterBurst = await readBattle(page);
    expect(afterBurst?.phase).toBe("burstResult");
    expect(afterBurst?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
    await expect(page.locator(".battle-whack")).toBeHidden();

    // Advance back to command phase and verify live keyboard <-> gamepad HUD & Peek prompts.
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );
    const fluteKey = page.locator(".battle-flute-btn .battle-action-key");
    const lassoKey = page.locator(".battle-lasso-btn .battle-action-key");
    const peekCard = page.locator(".battle-peek-card");
    await expect(fluteKey).toBeVisible();
    await expect(fluteKey).toHaveText("F");
    await expect(lassoKey).toHaveText("R");

    await page.keyboard.press("i");
    await expect(peekCard).toBeVisible();
    // Flip to foe 2 (Pup) inside Peek to inspect its modernized PR #60 tactical tip.
    await page.keyboard.press("ArrowRight");
    await step(page, 1);
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );

    // Activate gamepad right stick -> Battle HUD keycaps adapt live to RB / LB.
    await setPad(page, { axes: [0, 0, 0, 0.8] });
    await expect(fluteKey).toHaveText("RB");
    await expect(lassoKey).toHaveText("LB");
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );
    await setPad(page, {});

    // Keyboard input restores Battle HUD keycaps back to F / R.
    await page.keyboard.press("Shift");
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await expect(fluteKey).toHaveText("F");
    await expect(lassoKey).toHaveText("R");
    await expect(peekCard.locator(".battle-peek-tip")).toContainText(
      "Tangled or Distracted lifts dodge odds",
    );
    await page.keyboard.press("Escape");
    await expect(peekCard).toBeHidden();

    expect(errors).toEqual([]);
  },
);
