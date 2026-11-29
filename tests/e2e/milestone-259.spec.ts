import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, readState, resetPaused, step } from "./helpers";
import type { State } from "../../src/core";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function patchState(page: Page, mutate: (state: State) => State): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = JSON.stringify({ version: 11, state: nextState });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function advanceUntilCommand(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle to command phase");
}

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 8; tries += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === targetIndex) return;
    await holdKey(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.selected).toBe(targetIndex);
}

test.describe(
  "Milestone 259: Unified Low-Life Caution Cues Across Battle HUD & Journal Camp",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "toggles .battle-energy data-low-life on/off across low energy and Recover",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        await patchState(page, (state) => ({ ...state, life: 1, magic: 4 }));

        for (const [key, ticks] of approachFrog) await holdKey(page, key, ticks);
        await holdKey(page, "ArrowLeft", 35);
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
        await advanceUntilCommand(page);

        const battleBefore = await readBattle(page);
        expect(battleBefore?.energy).toBe(1);

        const energyMeter = page.locator(".battle-energy");
        const energyRow = page.locator(".battle-energy-row");
        await expect(energyMeter).toBeVisible();
        await expect(energyMeter).toHaveAttribute("data-low-life", "on");
        await expect(energyMeter).toHaveAttribute(
          "aria-label",
          "Fae Lv 1: Health 1 of 5, Energy 5 of 5, Magic 4 of 4",
        );
        await expect(energyRow).toHaveAttribute(
          "aria-label",
          "Life 1 of 5, low life — use Recover or Snack",
        );

        await page.evaluate(() => {
          document.documentElement.dataset.reducedMotion = "on";
        });
        const reducedAnim = await page.evaluate(() => {
          const leaf = document.querySelector<HTMLElement>(
            '.battle-energy[data-low-life="on"] .battle-leaf.is-full',
          );
          return leaf === null ? "missing" : getComputedStyle(leaf).animationName;
        });
        expect(reducedAnim).toBe("none");
        await page.evaluate(() => {
          delete document.documentElement.dataset.reducedMotion;
        });
        await step(page, 1);

        await selectCommandSlot(page, 1);
        const selectedCmd = page.locator('.battle-command[aria-selected="true"]');
        await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Recover");
        await tapKey(page, "Enter");
        if ((await readBattle(page))?.allyTarget !== undefined) {
          await tapKey(page, "Enter");
        }

        const battleAfter = await readBattle(page);
        expect(battleAfter?.energy ?? 0).toBeGreaterThanOrEqual(2);
        await expect(energyMeter).toHaveAttribute("data-low-life", "off");
        const recoveredAria = (await energyRow.getAttribute("aria-label")) ?? "";
        expect(recoveredAria).not.toContain("low life");
        expect(recoveredAria).toBe(`Life ${battleAfter?.energy ?? 4} of 5`);

        expect(errors).toEqual([]);
      },
    );

    test(
      "toggles .journal-camp-life data-low-life on/off across low life and Camp Recover",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");

        await patchState(page, (state) => ({ ...state, life: 1, magic: 4 }));

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();

        const campLife = page.locator(".journal-camp-life");
        await expect(campLife).toBeVisible();
        await expect(campLife).toHaveAttribute("data-life", "1/5");
        await expect(campLife).toHaveAttribute("data-low-life", "on");

        const recoverBtn = page.locator('.journal-camp-btn[data-camp="recover"]');
        await expect(recoverBtn).toBeEnabled();
        await recoverBtn.click();
        await step(page, 2);

        const afterState = await readState(page);
        expect(afterState.life ?? 0).toBeGreaterThan(1);
        await expect(campLife).toHaveAttribute("data-low-life", "off");

        expect(errors).toEqual([]);
      },
    );
  },
);
