import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

const SHOT_DIR = "/private/var/folders/vh/53q4qxpx6jd37xysdw6ngzg40000gn/T/opencode";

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

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function seedKoParty(page: Page): Promise<void> {
  const backup = await page.evaluate(() => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;
    st.xp = 0;
    delete st.life;
    delete st.energy;
    delete st.magic;
    st.snacks = 1;
    st.treats = { "wake-up-tea": 1 };
    const existingParty = Array.isArray(st.party) ? st.party : [];
    const template = existingParty.find(isObj) ?? {
      id: "maddie",
      xp: 0,
      x: 420,
      y: 420,
      facing: "down",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    };
    const makeFriend = (id: string, life?: number): Record<string, unknown> => {
      const next: Record<string, unknown> = { ...template, id, xp: 0 };
      if (life === undefined) delete next.life;
      else next.life = life;
      delete next.energy;
      delete next.magic;
      return next;
    };
    st.party = [makeFriend("maddie"), makeFriend("sue", 0)];
    return JSON.stringify(payload);
  });
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported).toBe(true);
  await step(page, 2);
}

async function advanceToBattleCommand(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const battle = await readBattle(page);
    if (
      battle?.phase === "command" &&
      battle.revealed >= battle.message.length &&
      battle.allyTarget === undefined &&
      battle.treatMenu !== true
    ) {
      return;
    }
    await tapKey(page, "Enter");
  }
  throw new Error("Battle never reached command phase");
}

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === targetIndex) return;
    await tapKey(page, "ArrowDown");
  }
  throw new Error(`Could not select battle command slot ${targetIndex}`);
}

test.describe("Battle KO fallen-down pose & Clover Wake-Up Tea revival", () => {
  test.setTimeout(longFlowTimeout);

  test("renders fallen 0-HP Sue, blocks Recover, and revives her with Wake-Up Tea", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    try {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedKoParty(page);

      for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
      await advanceToBattleCommand(page);
      await step(page, 20);

      // 1. Resting Sue renders visibly fallen (pose_sit, not idle_left) while Maddie stands.
      const fallenInfo = await renderInfo(page);
      expect(fallenInfo.battle.partyPoses.sue).toMatch(/^pose_(sit|shock)$/);
      expect(fallenInfo.battle.partyPoses.maddie).toBe("idle_left");

      mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({
        path: `${SHOT_DIR}/battle-ko-fallen.jpg`,
        type: "jpeg",
        quality: 90,
      });

      // 2. Recover disables resting Sue ("Resting · Needs Wake-Up Tea") and skips her cursor.
      await selectCommandSlot(page, 1);
      await tapKey(page, "Enter");
      const allyTray = page.locator('[data-ally-target-tray="open"]');
      await expect(allyTray).toBeVisible();
      const recoverSue = allyTray.locator('[data-ally-target="sue"]');
      await expect(recoverSue).toBeDisabled();
      await expect(recoverSue).toHaveAttribute("aria-disabled", "true");
      await expect(recoverSue).toContainText("Needs Wake-Up Tea");
      await expect(recoverSue).toHaveAttribute("aria-selected", "false");

      // Cancel Recover back to command menu.
      await tapKey(page, "Escape");
      await expect(allyTray).toBeHidden();

      // 3. Open Snack / Treat Tray -> Clover Wake-Up Tea enables and selects resting Sue.
      await selectCommandSlot(page, 2);
      await tapKey(page, "Enter");
      const treatTray = page.locator(".battle-treat-tray");
      await expect(treatTray).toBeVisible();
      const teaBtn = treatTray.locator('[data-treat="wake-up-tea"]');
      await expect(teaBtn).toBeVisible();
      await expect(teaBtn).toContainText("Revives");

      // Step down from Plain Snack (0) to Clover Wake-Up Tea (1) and confirm.
      await tapKey(page, "ArrowDown");
      await tapKey(page, "Enter");

      await expect(allyTray).toBeVisible();
      const teaSue = allyTray.locator('[data-ally-target="sue"]');
      await expect(teaSue).toBeEnabled();
      await expect(teaSue).toHaveAttribute("aria-selected", "true");
      await expect(teaSue).toContainText("Revives");

      // Confirm to revive Sue!
      await tapKey(page, "Enter");
      await step(page, 10);

      const afterRevive = await readBattle(page);
      expect(afterRevive?.phase).toBe("result");
      expect(afterRevive?.partyVitals?.sue?.life).toBe(4);

      // Sue stands right back up on the battle stage!
      const revivedInfo = await renderInfo(page);
      expect(revivedInfo.battle.partyPoses.sue).not.toMatch(/^pose_(sit|shock)$/);

      await page.screenshot({
        path: `${SHOT_DIR}/battle-ko-revived.jpg`,
        type: "jpeg",
        quality: 90,
      });

      expect(errors).toEqual([]);
    } finally {
      await page.evaluate(() => window.__cloverhollow?.save.clear());
    }
  });
});
