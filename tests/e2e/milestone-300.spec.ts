import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page, key = "Enter"): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function enterFrogBattle(page: Page): Promise<void> {
  for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
  await hold(page, "ArrowLeft", 35);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
}

async function advanceToCommand(page: Page): Promise<void> {
  for (let action = 0; action < 60; action += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended unexpectedly");
    if (
      battle.phase === "command" &&
      battle.revealed >= battle.message.length &&
      battle.allyTarget === undefined &&
      battle.treatMenu !== true
    ) {
      return;
    }
    await press(page);
  }
  throw new Error("timed out waiting for battle command menu");
}

async function selectCommandByLabel(page: Page, label: string): Promise<void> {
  const selectedLabel = page.locator('.battle-command[aria-selected="true"] .battle-command-label');
  for (let tries = 0; tries < 8; tries += 1) {
    if ((await selectedLabel.textContent())?.trim() === label) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  await expect(selectedLabel).toHaveText(label);
}

test.describe("Milestone 300: Battle Peek Ally-Target Isolation & VoiceOver Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "exposes descriptive aria-labels on Ally Target Tray and blocks KeyI Battle Peek while open",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await enterFrogBattle(page);
      await advanceToCommand(page);

      const peekCard = page.locator(".battle-peek-card");
      const allyTray = page.locator('.battle-ally-target-tray[data-ally-target-tray="open"]');

      // Confirm KeyI opens Battle Peek during normal command selection, then opening
      // the Ally Target Tray via Recover automatically dismisses the Peek Card.
      await page.keyboard.press("KeyI");
      await step(page, 2);
      await expect(peekCard).toBeVisible();

      await selectCommandByLabel(page, "Recover");
      await press(page, "Enter");
      await step(page, 2);
      await expect(allyTray).toBeVisible();
      await expect(peekCard).toBeHidden();

      // Verify VoiceOver aria-labels on every .battle-ally-target-item.
      const items = allyTray.locator(".battle-ally-target-item");
      await expect(items).toHaveCount(4);
      await expect(allyTray.locator('[data-ally-target="fae"]')).toHaveAttribute(
        "aria-label",
        /Fae/,
      );
      await expect(allyTray.locator('[data-ally-target="maddie"]')).toHaveAttribute(
        "aria-label",
        /Maddie/,
      );
      await expect(allyTray.locator('[data-ally-target="all"]')).toHaveAttribute(
        "aria-label",
        /All Party/i,
      );
      await expect(allyTray.locator('[data-ally-target="back"]')).toHaveAttribute(
        "aria-label",
        /Back/i,
      );

      // Pressing real KeyI while the Ally Target Tray is open must NOT open Battle Peek.
      await page.keyboard.press("KeyI");
      await step(page, 2);
      await expect(allyTray).toBeVisible();
      await expect(peekCard).toBeHidden();

      // Pressing real Escape closes the Ally Target Tray and restores KeyI Battle Peek.
      await press(page, "Escape");
      await step(page, 2);
      await expect(allyTray).toBeHidden();
      expect((await readBattle(page))?.allyTarget).toBeUndefined();

      await page.keyboard.press("KeyI");
      await step(page, 2);
      await expect(peekCard).toBeVisible();
      await page.keyboard.press("KeyI");
      await step(page, 2);
      await expect(peekCard).toBeHidden();

      // Verify Snack Ally Target Tray also blocks KeyI Battle Peek cleanly.
      await selectCommandByLabel(page, "Snack");
      await press(page, "Enter");
      await step(page, 2);
      await expect(allyTray).toBeVisible();
      await expect(allyTray.locator('[data-ally-target="all"]')).toHaveAttribute(
        "aria-label",
        /All Party/i,
      );
      await expect(allyTray.locator('[data-ally-target="back"]')).toHaveAttribute(
        "aria-label",
        /Back/i,
      );

      await page.keyboard.press("KeyI");
      await step(page, 2);
      await expect(peekCard).toBeHidden();

      await press(page, "Escape");
      await step(page, 2);
      await expect(allyTray).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
