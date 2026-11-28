import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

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

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 10; tries += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === targetIndex) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.selected).toBe(targetIndex);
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

test.describe("Milestone 291: Battle Skills/Treat & Journal Skills WCAG/VoiceOver Parity", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "live battle skill tray aria-live/aria-label and journal learned-skill list ARIA",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay-duo");
      await runConsoleCommands(page, ["level fae 5", "level jordan 4"]);
      await advanceToCommand(page);

      // Treat tray title live-region attributes match turn header.
      const treatTitle = page.locator(".battle-treat-title");
      await expect(treatTitle).toHaveAttribute("aria-live", "polite");
      await expect(treatTitle).toHaveAttribute("aria-atomic", "true");

      // Open Skills & Spells tray with real keys (slot 4 = Skills).
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      const tray = page.locator(".battle-skill-tray");
      await expect(tray).toBeVisible();

      const skillTitle = tray.locator(".battle-skill-title");
      await expect(skillTitle).toHaveAttribute("aria-live", "polite");
      await expect(skillTitle).toHaveAttribute("aria-atomic", "true");

      // Verify descriptive aria-label on every skill row (Spell, Attack, Back).
      const items = tray.locator(".battle-skill-item");
      await expect(items).toHaveCount(3);

      const spellBtn = tray.locator('.battle-skill-item[data-skill="skill:lullaby-glow"]');
      const spellLabel = await spellBtn.getAttribute("aria-label");
      expect(spellLabel ?? "").toContain("Lullaby Glow, Spell, 2 MP");
      expect(spellLabel ?? "").toContain("Warm lantern hum");

      const attackBtn = tray.locator('.battle-skill-item[data-skill="skill:brush-flurry"]');
      const attackLabel = await attackBtn.getAttribute("aria-label");
      expect(attackLabel ?? "").toContain("Brush Flurry, Attack, Free");
      expect(attackLabel ?? "").toContain("—");

      const backBtn = tray.locator('.battle-skill-item[data-skill="back"]');
      await expect(backBtn).toHaveAttribute("aria-label", "Back to battle commands");

      // Close Skill Tray and Run back to overworld, then inspect Journal skills ARIA.
      await press(page, "Escape");
      await expect(tray).toBeHidden();
      await selectCommandSlot(page, 3);
      await press(page, "Enter");
      for (let i = 0; i < 8 && (await readBattle(page)) !== null; i += 1) {
        await press(page, "Enter");
      }
      expect(await readBattle(page)).toBeNull();

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const faeCard = page.locator(".journal-member").nth(0);
      const faeSkills = faeCard.locator(".journal-member-skills");
      await expect(faeSkills).toHaveAttribute("role", "list");
      await expect(faeSkills).toHaveAttribute("aria-label", "Learned skills");

      const faeChips = faeSkills.locator(".journal-skill-chip");
      await expect(faeChips).toHaveCount(2);
      await expect(faeChips.nth(0)).toHaveAttribute("role", "listitem");
      expect((await faeChips.nth(0).getAttribute("aria-label")) ?? "").toContain("Lullaby Glow");
      await expect(faeChips.nth(1)).toHaveAttribute("role", "listitem");
      expect((await faeChips.nth(1).getAttribute("aria-label")) ?? "").toContain("Brush Flurry");

      const faeNext = faeSkills.locator(".journal-skill-next");
      await expect(faeNext).toHaveAttribute("role", "listitem");
      await expect(faeNext).toHaveAttribute(
        "aria-label",
        "Next spell unlocks at Level 7: Clover Shield",
      );

      // Jordan at Lv 4 shows upcoming Attack unlock with kind announced in aria-label.
      const jordanCard = page.locator(".journal-member").nth(2);
      const jordanSkills = jordanCard.locator(".journal-member-skills");
      await expect(jordanSkills).toHaveAttribute("role", "list");
      await expect(jordanSkills).toHaveAttribute("aria-label", "Learned skills");
      const jordanNext = jordanSkills.locator(".journal-skill-next");
      await expect(jordanNext).toHaveAttribute("role", "listitem");
      await expect(jordanNext).toHaveAttribute(
        "aria-label",
        "Next attack unlocks at Level 5: Acorn Lob",
      );
    },
  );
});
