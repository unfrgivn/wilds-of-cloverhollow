import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
  ["ArrowLeft", 35],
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

async function shown(page: Page): Promise<boolean> {
  const battle = await readBattle(page);
  return battle !== null && battle.revealed >= battle.message.length;
}

async function advanceToCommand(page: Page): Promise<void> {
  for (let action = 0; action < 140; action += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended unexpectedly");
    if (battle.phase === "command" && (await shown(page))) return;
    if (battle.phase === "check" && battle.check !== null) {
      await playBattleCheck(page);
      await step(page, 1);
      continue;
    }
    await press(page);
  }
  throw new Error("timed out waiting for battle command phase");
}

async function runConsoleCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 1);
}

test.describe("Milestone 348: Battle Instant Digit1-Digit6 Keyboard Picking (E19CA)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Digit1-Digit6 pick Battle Commands, Skill Tray, Ally Target Tray & obey Battle Peek guard",
    { tag: "@smoke" },
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza-party");
      await runConsoleCommands(page, ["level fae 9"]);

      for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
      await advanceToCommand(page);

      await expect(page.locator(".battle-command-label")).toHaveText([
        "Soothe",
        "Recover",
        "Snack",
        "Run",
        "Skills",
      ]);

      // 1. Digit5 opens Fae's 6-row Skill Tray (5 learned skills + Back); Digit6 (Back) closes it.
      await page.keyboard.press("Digit5");
      await step(page, 2);
      const skillTray = page.locator(".battle-skill-tray");
      await expect(skillTray).toBeVisible();
      expect((await readBattle(page))?.skillMenu).toBe(true);
      await expect(skillTray.locator(".battle-skill-item")).toHaveCount(6);

      await page.keyboard.press("Digit6");
      await step(page, 2);
      await expect(skillTray).toBeHidden();
      await expect(page.locator(".battle-commands")).toBeVisible();
      const afterBack = await readBattle(page);
      expect(afterBack?.phase).toBe("command");
      expect(afterBack?.skillMenu).not.toBe(true);

      // 2. While Battle Field Guide Peek (KeyI) is open, Digit1 must NOT fire Soothe.
      await page.keyboard.press("KeyI");
      await step(page, 1);
      await expect(page.locator(".battle-peek-card")).toBeVisible();
      await page.keyboard.press("Digit1");
      await step(page, 2);
      const whilePeek = await readBattle(page);
      expect(whilePeek?.phase).toBe("command");
      expect(whilePeek?.turn).toBe(1);
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(page.locator(".battle-peek-card")).toBeHidden();

      // 3. Digit2 (Recover) opens Ally Target Tray; Digit1 selects Fae directly (no arrows/clicks).
      await page.keyboard.press("Digit2");
      await step(page, 2);
      const allyTray = page.locator('[data-ally-target-tray="open"]');
      await expect(allyTray).toBeVisible();
      await expect(allyTray.locator('[data-ally-target="fae"]')).toBeVisible();

      await page.keyboard.press("Digit1");
      await step(page, 2);
      await expect(allyTray).toBeHidden();
      const afterRecover = await readBattle(page);
      expect(afterRecover?.phase).toBe("result");
      expect(afterRecover?.message).toContain("Fae");

      expect(pageErrors).toEqual([]);
    },
  );
});
