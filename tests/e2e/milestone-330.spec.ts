import { expect, test, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

type LiveBattle = NonNullable<State["battle"]>;

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

async function press(page: Page, key = "Enter"): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function shown(page: Page): Promise<boolean> {
  const battle = await readBattle(page);
  return battle !== null && battle.revealed >= battle.message.length;
}

async function enterFrogBattle(page: Page): Promise<void> {
  for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
  await hold(page, "ArrowLeft", 35);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
}

async function advanceToCommand(
  page: Page,
  predicate?: (battle: LiveBattle) => boolean,
): Promise<LiveBattle> {
  for (let action = 0; action < 180; action += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended unexpectedly");
    if (
      battle.phase === "command" &&
      (await shown(page)) &&
      battle.allyTarget === undefined &&
      battle.treatMenu !== true &&
      (predicate === undefined || predicate(battle))
    ) {
      return battle;
    }
    await press(page);
  }
  throw new Error("timed out waiting for battle command menu");
}

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 8; tries += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === targetIndex) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.selected).toBe(targetIndex);
}

async function pickAllyTargetWithKeys(page: Page, targetId: string): Promise<void> {
  const tray = page.locator('[data-ally-target-tray="open"]');
  await expect(tray).toBeVisible();
  const target = tray.locator(`[data-ally-target="${targetId}"]`);
  await expect(target).toBeVisible();
  for (let tries = 0; tries < 8; tries += 1) {
    if ((await target.getAttribute("aria-selected")) === "true") break;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  await expect(target).toHaveAttribute("aria-selected", "true");
  await press(page);
}

async function seedVitals(
  page: Page,
  seed: { faeLife: number; maddieLife: number },
): Promise<void> {
  const backup = await page.evaluate((patch) => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;
    st.life = patch.faeLife;
    st.energy = 5;
    st.magic = 4;
    if (Array.isArray(st.party)) {
      for (const entry of st.party) {
        if (isObj(entry) && entry.id === "maddie") {
          entry.life = patch.maddieLife;
          entry.energy = 6;
          entry.magic = 2;
        }
      }
    }
    return JSON.stringify(payload);
  }, seed);
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 330: Battle Party VoiceOver Live Alerts", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "real keys: .battle-party-alert-live announces low health, resting, and revival cleanly",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza", 1);

      // Start Fae at 2/5 HP (caution) & Maddie at 1/4 HP (danger) so initial open stays silent.
      await seedVitals(page, { faeLife: 2, maddieLife: 1 });
      await enterFrogBattle(page);

      const alertLive = page.locator(".battle-party-alert-live");
      await expect(alertLive).toHaveCount(1);
      await expect(alertLive).toHaveAttribute("role", "status");
      await expect(alertLive).toHaveAttribute("aria-live", "polite");
      await expect(alertLive).toHaveAttribute("aria-atomic", "true");
      await expect(alertLive).toHaveText("");

      // Advance through frog bursts until Maddie drops to resting ("Maddie is resting!")
      // and Fae drops to low health ("Fae is low on health!").
      let sawLowHealth = false;
      let sawResting = false;
      for (let round = 0; round < 8 && !(sawLowHealth && sawResting); round += 1) {
        await advanceToCommand(page);
        await selectCommandSlot(page, 0);
        await press(page);
        for (let stepIdx = 0; stepIdx < 24; stepIdx += 1) {
          const text = (await alertLive.textContent()) ?? "";
          if (text === "Fae is low on health!") sawLowHealth = true;
          if (text === "Maddie is resting!") sawResting = true;
          const b = await readBattle(page);
          if (b === null || (b.phase === "command" && (await shown(page)))) break;
          await press(page);
        }
      }

      expect(sawResting).toBe(true);
      expect(sawLowHealth).toBe(true);
      await expect(alertLive).toHaveText("Fae is low on health!");

      // On Fae's command turn, cast Recover on resting Maddie -> "Maddie is back up!".
      await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      await selectCommandSlot(page, 1);
      await press(page);
      await pickAllyTargetWithKeys(page, "maddie");
      await expect(alertLive).toHaveText("Maddie is back up!");

      // Run away and verify the live region clears cleanly when battle portraits hide.
      await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      await selectCommandSlot(page, 3);
      await press(page);
      for (let i = 0; i < 8 && (await readBattle(page)) !== null; i += 1) {
        await press(page);
      }
      expect(await readBattle(page)).toBeNull();
      await expect(alertLive).toHaveText("");
    },
  );
});
