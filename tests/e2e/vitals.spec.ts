import { expect, test, type Locator, type Page } from "@playwright/test";
import type { State } from "../../src/core";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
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

async function missActiveCheck(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const hook = window.__cloverhollow;
    if (hook === undefined) return;
    for (let tick = 0; tick < 200; tick += 1) {
      if (hook.getState().battle?.phase !== "check") return;
      await hook.step(1);
    }
  });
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
    if (battle.phase === "check") {
      await missActiveCheck(page);
      continue;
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

async function pickTreatWithKeys(page: Page, treatId: string): Promise<void> {
  const tray = page.locator(".battle-treat-tray:not(.battle-ally-target-tray)");
  await expect(tray).toBeVisible();
  const item = tray.locator(`.battle-treat-item[data-treat="${treatId}"]`);
  await expect(item).toBeVisible();
  for (let tries = 0; tries < 8; tries += 1) {
    if ((await item.getAttribute("aria-selected")) === "true") break;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  await expect(item).toHaveAttribute("aria-selected", "true");
  await press(page);
}

type VitalSeed = {
  fae?: { life?: number; energy?: number; magic?: number };
  maddie?: { life?: number; energy?: number; magic?: number };
  snacks?: number;
  treats?: Record<string, number>;
};

async function seedPartyVitalsAndSupplies(page: Page, seed: VitalSeed): Promise<void> {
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
    if (patch.fae !== undefined) {
      if (patch.fae.life !== undefined) st.life = patch.fae.life;
      if (patch.fae.energy !== undefined) st.energy = patch.fae.energy;
      if (patch.fae.magic !== undefined) st.magic = patch.fae.magic;
    }
    if (patch.maddie !== undefined && Array.isArray(st.party)) {
      for (const entry of st.party) {
        if (isObj(entry) && entry.id === "maddie") {
          if (patch.maddie.life !== undefined) entry.life = patch.maddie.life;
          if (patch.maddie.energy !== undefined) entry.energy = patch.maddie.energy;
          if (patch.maddie.magic !== undefined) entry.magic = patch.maddie.magic;
        }
      }
    }
    if (patch.snacks !== undefined) st.snacks = patch.snacks;
    if (patch.treats !== undefined) st.treats = { ...patch.treats };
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

type Rect = { x: number; y: number; width: number; height: number };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function expectNoOverlap(first: Locator, second: Locator, label: string): Promise<void> {
  const [boxA, boxB] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  if (boxA === null || boxB === null) return;
  expect(
    rectsOverlap(boxA, boxB),
    `${label}: ${JSON.stringify(boxA)} overlaps ${JSON.stringify(boxB)}`,
  ).toBe(false);
}

test.describe("RPG Life & Magic vitals", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "real keys: Recover/Breathe MP cycle, overworld persistence, Journal camp bar, and bench rest",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const vitalsPill = page.locator(".overworld-vitals");
      await expect(vitalsPill).toBeVisible();
      await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-energy", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");

      // Enter battle: starts at Life 5/5, Energy 5/5, and Magic 4/4, hiding overworld vitals.
      await enterFrogBattle(page);
      await expect(vitalsPill).toBeHidden();
      const staminaRow = page.locator(".battle-stamina-row");
      const magicRow = page.locator(".battle-magic-row");
      await expect(page.locator(".battle-leaf.is-full")).toHaveCount(5);
      await expect(staminaRow).toHaveAttribute("data-energy", "5/5");
      await expect(magicRow).toHaveAttribute("data-magic", "4/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(4);

      // Take burst damage until Fae's turn with energy <= 2, then cast Recover on Fae
      // (+3 leaves, -2 MP: 4 -> 2).
      const beforeFirst = await advanceToCommand(
        page,
        (battle) => (battle.actorIndex ?? 0) === 0 && battle.energy <= 2,
      );
      const beforeFirstRecover = beforeFirst.energy;
      expect(beforeFirstRecover).toBeGreaterThanOrEqual(1);
      expect(beforeFirstRecover).toBeLessThanOrEqual(2);
      await selectCommandSlot(page, 1);
      const selectedCmd = page.locator('.battle-command[aria-selected="true"]');
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Recover");
      await expect(selectedCmd.locator(".battle-command-detail")).toHaveText("+3 · 2 MP");
      await press(page);
      await pickAllyTargetWithKeys(page, "fae");
      expect((await readBattle(page))?.energy).toBe(beforeFirstRecover + 3);
      await expect(magicRow).toHaveAttribute("data-magic", "2/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(2);

      // Advance to Fae's next turn so Recover spends remaining 2 MP (2 -> 0).
      await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      await selectCommandSlot(page, 1);
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Recover");
      await press(page);
      await pickAllyTargetWithKeys(page, "fae");
      await expect(magicRow).toHaveAttribute("data-magic", "0/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(0);

      // With 0 MP on Fae's turn, slot 1 switches to Breathe (+1 MP · +2 EN);
      // using it restores +1 MP and spawns an MP popup.
      await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      await selectCommandSlot(page, 1);
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Breathe");
      await expect(selectedCmd.locator(".battle-command-detail")).toHaveText("+1 MP · +2 EN");
      await expect(page.locator(".sticker-subtitle")).toHaveText(
        "Take a slow breath to restore 1 MP and ready your move.",
      );
      await press(page);
      await expect(magicRow).toHaveAttribute("data-magic", "1/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(1);
      await expect(page.locator(".battle-popup-magic")).toHaveText("+1 MP ★");

      // Take burst damage down to <= 2 leaves on Fae's turn (keeping MP at 1), then Run away.
      const beforeRun = await advanceToCommand(
        page,
        (battle) => (battle.actorIndex ?? 0) === 0 && battle.energy <= 2,
      );
      const lifeBeforeRun = beforeRun.energy;
      expect(lifeBeforeRun).toBeGreaterThanOrEqual(1);
      expect(lifeBeforeRun).toBeLessThanOrEqual(2);
      await selectCommandSlot(page, 3);
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Run");
      await press(page);
      expect((await readBattle(page))?.phase).toBe("run");
      for (let i = 0; i < 6 && (await readBattle(page)) !== null; i += 1) {
        await press(page);
      }
      expect(await readBattle(page)).toBeNull();

      // Overworld vitals carry remaining Life & Magic out of battle.
      await expect(vitalsPill).toBeVisible();
      await expect(vitalsPill).toHaveAttribute("data-life", `${lifeBeforeRun}/5`);
      await expect(vitalsPill).toHaveAttribute("data-magic", "1/4");

      // Open Journal with real key J: inspect .journal-camp, eat Snack, then cast Recover.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      const campLife = page.locator(".journal-camp-life");
      const campMagic = page.locator(".journal-camp-magic");
      const campRecover = page.locator('.journal-camp-btn[data-camp="recover"]');
      const campSnack = page.locator('.journal-camp-btn[data-camp="snack"]');
      const campStatus = page.locator(".journal-camp-status");

      await expect(campLife).toHaveAttribute("data-life", `${lifeBeforeRun}/5`);
      await expect(campMagic).toHaveAttribute("data-magic", "1/4");
      await expect(campRecover).toBeDisabled();
      await expect(campRecover).toContainText("Low MP");
      await expect(campSnack).toBeEnabled();

      // Eat a Snack in Journal: +2 leaves, +2 EN, +1 MP -> MP becomes 2/4, enabling Recover.
      await campSnack.click();
      await step(page, 1);
      const lifeAfterSnack = Math.min(5, lifeBeforeRun + 2);
      expect(lifeAfterSnack).toBeLessThan(5);
      await expect(campLife).toHaveAttribute("data-life", `${lifeAfterSnack}/5`);
      await expect(campMagic).toHaveAttribute("data-magic", "2/4");
      await expect(campStatus).toContainText("Ate a snack:");
      await expect(campRecover).toBeEnabled();

      // Cast Recover in Journal: restores Life to 5/5 and spends 2 MP -> Magic 0/4.
      await campRecover.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "5/5");
      await expect(campMagic).toHaveAttribute("data-magic", "0/4");
      await expect(campStatus).toContainText("Recovered");
      await expect(campRecover).toBeDisabled();

      // Close Journal and confirm overworld vitals updated to 5/5 Life and 0/4 Magic.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();
      await expect(vitalsPill).toBeVisible();
      await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-magic", "0/4");

      // Walk clear of the frog to Plaza bench (plaza-sw-bench at 690, 640) and press Confirm.
      await walk(page, "y", 920);
      await walk(page, "x", 690);
      await walk(page, "y", 640);
      const beforeBench = await readState(page);
      expect(Math.hypot(beforeBench.player.x - 690, beforeBench.player.y - 640)).toBeLessThan(64);
      await press(page, "Enter");

      await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-energy", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");
      const healToast = page.locator(".overworld-heal-toast");
      await expect(healToast).toBeVisible();
      await expect(healToast).toHaveText("Rested! Life & Magic full");
    },
  );

  test(
    "real keys: battle per-member vitals, Ally Target Tray, All Party Recover, and low-MP gating",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await enterFrogBattle(page);

      const faePortrait = page.locator('.battle-portrait[data-member="fae"]');
      const maddiePortrait = page.locator('.battle-portrait[data-member="maddie"]');
      const activeStamina = page.locator(".battle-energy .battle-stamina-row");
      const activeMagic = page.locator(".battle-energy .battle-magic-row");

      // Turn 1 (Fae): check per-member vitals on portraits and Fae's active Energy/Magic rows.
      const turn1 = await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      const turn1FaeLife = turn1.partyVitals?.fae?.life ?? 0;
      expect(turn1FaeLife).toBe(5);
      await expect(faePortrait).toHaveAttribute("data-active", "true");
      await expect(faePortrait).toHaveAttribute("data-life", "5/5");
      await expect(faePortrait).toHaveAttribute("data-energy", "5/5");
      await expect(faePortrait).toHaveAttribute("data-magic", "4/4");
      await expect(maddiePortrait).toHaveAttribute("data-active", "false");
      await expect(maddiePortrait).toHaveAttribute("data-life", "4/4");
      await expect(maddiePortrait).toHaveAttribute("data-energy", "6/6");
      await expect(maddiePortrait).toHaveAttribute("data-magic", "2/2");
      await expect(activeStamina).toHaveAttribute("data-energy", "5/5");
      await expect(activeMagic).toHaveAttribute("data-magic", "4/4");

      // Miss checks until both Fae and Maddie have taken burst damage on Fae's turn.
      const beforeAllRecover = await advanceToCommand(page, (battle) => {
        const fae = battle.partyVitals?.fae;
        const maddie = battle.partyVitals?.maddie;
        return (
          (battle.actorIndex ?? 0) === 0 &&
          fae !== undefined &&
          maddie !== undefined &&
          fae.life > 0 &&
          fae.life <= 2 &&
          maddie.life > 0 &&
          maddie.life <= 3
        );
      });
      const faeLifeBeforeAll = beforeAllRecover.partyVitals?.fae?.life ?? 0;
      const maddieLifeBeforeAll = beforeAllRecover.partyVitals?.maddie?.life ?? 0;
      const faeEnergyBeforeAll = beforeAllRecover.partyVitals?.fae?.energy ?? 0;
      expect(faeEnergyBeforeAll).toBeLessThan(5);
      await expect(activeStamina).toHaveAttribute("data-energy", `${faeEnergyBeforeAll}/5`);

      // Choose Recover with real keys -> Ally Target Tray opens with Fae, Maddie, All Party, Back.
      await selectCommandSlot(page, 1);
      await press(page);
      const allyTray = page.locator('[data-ally-target-tray="open"]');
      await expect(allyTray).toBeVisible();
      await expect(allyTray.locator('[data-ally-target="fae"]')).toBeVisible();
      await expect(allyTray.locator('[data-ally-target="maddie"]')).toBeVisible();
      const allPartyOption = allyTray.locator('[data-ally-target="all"]');
      await expect(allPartyOption).toBeVisible();
      await expect(allPartyOption).toBeEnabled();
      await expect(allyTray.locator('[data-ally-target="back"]')).toBeVisible();

      // Target All Party with real keys -> both heal +2 HP (capped), Fae spends 3 MP (4 -> 1).
      await pickAllyTargetWithKeys(page, "all");
      const afterAllRecover = await readBattle(page);
      expect(afterAllRecover?.phase).toBe("result");
      const expectedFaeAfterAll = Math.min(5, faeLifeBeforeAll + 2);
      const expectedMaddieAfterAll = Math.min(4, maddieLifeBeforeAll + 2);
      expect(afterAllRecover?.partyVitals?.fae?.life).toBe(expectedFaeAfterAll);
      expect(afterAllRecover?.partyVitals?.maddie?.life).toBe(expectedMaddieAfterAll);
      expect(afterAllRecover?.partyVitals?.fae?.magic).toBe(1);
      await expect(faePortrait).toHaveAttribute("data-life", `${expectedFaeAfterAll}/5`);
      await expect(faePortrait).toHaveAttribute("data-magic", "1/4");
      await expect(maddiePortrait).toHaveAttribute("data-life", `${expectedMaddieAfterAll}/4`);
      await expect(activeMagic).toHaveAttribute("data-magic", "1/4");

      // Advance to Maddie's turn: Maddie has 2/2 MP (< 3 MP), so All Party is disabled
      // while single-ally Recover remains enabled.
      const beforeMaddieRecover = await advanceToCommand(
        page,
        (battle) => (battle.actorIndex ?? 0) === 1,
      );
      const faeLifeBeforeSingle = beforeMaddieRecover.partyVitals?.fae?.life ?? 0;
      const maddieEnergyNow = beforeMaddieRecover.partyVitals?.maddie?.energy ?? 0;
      expect(faeLifeBeforeSingle).toBeLessThan(5);
      await expect(maddiePortrait).toHaveAttribute("data-active", "true");
      await expect(activeStamina).toHaveAttribute("data-energy", `${maddieEnergyNow}/6`);
      await expect(activeMagic).toHaveAttribute("data-magic", "2/2");

      await selectCommandSlot(page, 1);
      await press(page);
      await expect(allyTray).toBeVisible();
      await expect(allPartyOption).toBeDisabled();
      await expect(allPartyOption).toHaveAttribute("aria-disabled", "true");
      await expect(allPartyOption).toContainText("Need 3 MP");

      // Target Fae individually with real keys -> Fae heals +3 HP (capped at 5),
      // Maddie spends 2 MP (2 -> 0).
      await pickAllyTargetWithKeys(page, "fae");
      const afterSingleRecover = await readBattle(page);
      expect(afterSingleRecover?.phase).toBe("result");
      const expectedFaeAfterSingle = Math.min(5, faeLifeBeforeSingle + 3);
      expect(afterSingleRecover?.partyVitals?.fae?.life).toBe(expectedFaeAfterSingle);
      expect(afterSingleRecover?.partyVitals?.fae?.magic).toBe(1);
      expect(afterSingleRecover?.partyVitals?.maddie?.magic).toBe(0);
      await expect(faePortrait).toHaveAttribute("data-life", `${expectedFaeAfterSingle}/5`);
      await expect(maddiePortrait).toHaveAttribute("data-magic", "0/2");
      await expect(activeMagic).toHaveAttribute("data-magic", "0/2");
    },
  );

  test(
    "real keys: battle Snack & Specialty Treat targeting individual ally and All Party",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedPartyVitalsAndSupplies(page, {
        fae: { life: 2, energy: 2, magic: 1 },
        maddie: { life: 1, energy: 2, magic: 0 },
        snacks: 2,
        treats: { "berry-cone": 1 },
      });
      await enterFrogBattle(page);

      const faePortrait = page.locator('.battle-portrait[data-member="fae"]');
      const maddiePortrait = page.locator('.battle-portrait[data-member="maddie"]');

      // Fae's turn: open Snack -> pick Plain Snack -> Ally Target Tray -> target Maddie.
      const beforePlain = await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);
      const faeBeforePlain = beforePlain.partyVitals?.fae;
      const maddieBeforePlain = beforePlain.partyVitals?.maddie;
      expect(faeBeforePlain).toBeDefined();
      expect(maddieBeforePlain).toBeDefined();

      await selectCommandSlot(page, 2);
      await press(page);
      await pickTreatWithKeys(page, "snack");
      await pickAllyTargetWithKeys(page, "maddie");

      const afterPlain = await readBattle(page);
      expect(afterPlain?.phase).toBe("result");
      expect(afterPlain?.partyVitals?.maddie).toEqual({
        life: Math.min(4, (maddieBeforePlain?.life ?? 0) + 2),
        energy: Math.min(6, (maddieBeforePlain?.energy ?? 0) + 2),
        magic: Math.min(2, (maddieBeforePlain?.magic ?? 0) + 1),
      });
      expect(afterPlain?.partyVitals?.fae).toEqual(faeBeforePlain);
      await expect(maddiePortrait).toHaveAttribute(
        "data-life",
        `${Math.min(4, (maddieBeforePlain?.life ?? 0) + 2)}/4`,
      );
      await expect(maddiePortrait).toHaveAttribute(
        "data-energy",
        `${Math.min(6, (maddieBeforePlain?.energy ?? 0) + 2)}/6`,
      );
      await expect(maddiePortrait).toHaveAttribute(
        "data-magic",
        `${Math.min(2, (maddieBeforePlain?.magic ?? 0) + 1)}/2`,
      );

      // Maddie's turn: open Snack -> pick Berry Swirl Cone -> target All Party (+2/+2/+1 each).
      const beforeAllTreat = await advanceToCommand(
        page,
        (battle) => (battle.actorIndex ?? 0) === 1,
      );
      const faeBeforeTreat = beforeAllTreat.partyVitals?.fae;
      const maddieBeforeTreat = beforeAllTreat.partyVitals?.maddie;
      expect(faeBeforeTreat).toBeDefined();
      expect(maddieBeforeTreat).toBeDefined();

      await selectCommandSlot(page, 2);
      await press(page);
      await pickTreatWithKeys(page, "berry-cone");
      await pickAllyTargetWithKeys(page, "all");

      const afterAllTreat = await readBattle(page);
      expect(afterAllTreat?.phase).toBe("result");
      const expectedFae = {
        life: Math.min(5, (faeBeforeTreat?.life ?? 0) + 2),
        energy: Math.min(5, (faeBeforeTreat?.energy ?? 0) + 2),
        magic: Math.min(4, (faeBeforeTreat?.magic ?? 0) + 1),
      };
      const expectedMaddie = {
        life: Math.min(4, (maddieBeforeTreat?.life ?? 0) + 2),
        energy: Math.min(6, (maddieBeforeTreat?.energy ?? 0) + 2),
        magic: Math.min(2, (maddieBeforeTreat?.magic ?? 0) + 1),
      };
      expect(afterAllTreat?.partyVitals?.fae).toEqual(expectedFae);
      expect(afterAllTreat?.partyVitals?.maddie).toEqual(expectedMaddie);
      await expect(faePortrait).toHaveAttribute("data-life", `${expectedFae.life}/5`);
      await expect(faePortrait).toHaveAttribute("data-energy", `${expectedFae.energy}/5`);
      await expect(faePortrait).toHaveAttribute("data-magic", `${expectedFae.magic}/4`);
      await expect(maddiePortrait).toHaveAttribute("data-life", `${expectedMaddie.life}/4`);
      await expect(maddiePortrait).toHaveAttribute("data-energy", `${expectedMaddie.energy}/6`);
      await expect(maddiePortrait).toHaveAttribute("data-magic", `${expectedMaddie.magic}/2`);
      expect((await readState(page)).treats?.["berry-cone"]).toBeUndefined();
    },
  );

  test(
    "real keys: overworld HUD & Journal Camp Individual and All targeting (Recover, Snack, Treat)",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedPartyVitalsAndSupplies(page, {
        fae: { life: 1, energy: 1, magic: 4 },
        maddie: { life: 1, energy: 1, magic: 0 },
        snacks: 3,
        treats: { "berry-cone": 2 },
      });

      const vitalsPill = page.locator(".overworld-vitals");
      await expect(vitalsPill).toBeVisible();
      await expect(vitalsPill).toHaveAttribute("data-life", "1/5");
      await expect(vitalsPill).toHaveAttribute("data-energy", "1/5");
      await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");

      // Open Journal with real key J and verify target selector + per-member roster vitals.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();

      const targetFae = page.locator('[data-camp-target="fae"]');
      const targetMaddie = page.locator('[data-camp-target="maddie"]');
      const targetAll = page.locator('[data-camp-target="all"]');
      await expect(targetFae).toHaveAttribute("aria-checked", "true");
      await expect(targetMaddie).toHaveAttribute("aria-checked", "false");
      await expect(targetAll).toHaveAttribute("aria-checked", "false");

      const memberVitals = page.locator(".journal-members .journal-member-vitals");
      await expect(memberVitals).toHaveCount(2);
      await expect(memberVitals.nth(0)).toHaveAttribute("data-life", "1/5");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-energy", "1/5");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-magic", "4/4");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-life", "1/4");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-energy", "1/6");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-magic", "0/2");

      const campLife = page.locator(".journal-camp-life");
      const campEnergy = page.locator(".journal-camp-energy");
      const campMagic = page.locator(".journal-camp-magic");
      const campRecover = page.locator('.journal-camp-btn[data-camp="recover"]');
      const campSnack = page.locator('.journal-camp-btn[data-camp="snack"]');
      const campStatus = page.locator(".journal-camp-status");
      const berryPill = page.locator('.journal-treat-pill[data-treat="berry-cone"]');

      // 1. Individual Snack on Maddie: +2 HP, +2 EN, +1 MP -> 3/4 HP, 3/6 EN, 1/2 MP.
      await targetMaddie.click();
      await expect(targetMaddie).toHaveAttribute("aria-checked", "true");
      await expect(campLife).toHaveAttribute("data-life", "1/4");
      await expect(campEnergy).toHaveAttribute("data-energy", "1/6");
      await expect(campMagic).toHaveAttribute("data-magic", "0/2");
      await campSnack.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "3/4");
      await expect(campEnergy).toHaveAttribute("data-energy", "3/6");
      await expect(campMagic).toHaveAttribute("data-magic", "1/2");
      await expect(campStatus).toHaveText("Gave Maddie a snack: +2 leaves, +2 EN, +1 MP!");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-life", "3/4");

      // 2. All Party Recover: +2 HP each (Fae 1->3/5, Maddie 3->4/4), spends 3 MP (4->1/4).
      await targetAll.click();
      await expect(targetAll).toHaveAttribute("aria-checked", "true");
      await expect(campLife).toHaveAttribute("data-life", "4/9");
      await expect(campEnergy).toHaveAttribute("data-energy", "4/11");
      await expect(campMagic).toHaveAttribute("data-magic", "5/6");
      await expect(campRecover).toContainText("Recover All");
      await expect(campRecover).toBeEnabled();
      await campRecover.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "7/9");
      await expect(campMagic).toHaveAttribute("data-magic", "2/6");
      await expect(campStatus).toHaveText("Recovered everyone: +2 leaves each!");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-life", "3/5");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-magic", "1/4");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-life", "4/4");
      await expect(campRecover).toBeDisabled();

      // 3. All Party Share Snack: +1/+1/+1 each -> Fae 4/5, 2/5, 2/4; Maddie 4/4, 4/6, 2/2.
      await expect(campSnack).toContainText("Share Snack");
      await campSnack.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "8/9");
      await expect(campEnergy).toHaveAttribute("data-energy", "6/11");
      await expect(campMagic).toHaveAttribute("data-magic", "4/6");
      await expect(campStatus).toHaveText(
        "Shared a snack with everyone: +1 leaf, +1 EN, +1 MP each!",
      );

      // 4. Individual Recover on Fae: heals Fae 4->5/5, spends 2 MP (2->0/4).
      await targetFae.click();
      await expect(campRecover).toBeEnabled();
      await campRecover.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "5/5");
      await expect(campMagic).toHaveAttribute("data-magic", "0/4");
      await expect(campStatus).toHaveText("Recovered +1 leaf!");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-life", "5/5");
      await expect(memberVitals.nth(0)).toHaveAttribute("data-magic", "0/4");

      // 5. Individual Specialty Treat (Berry Swirl Cone) on Fae: +3 EN (2->5/5), +2 MP (0->2/4).
      await expect(berryPill).toBeEnabled();
      await berryPill.click();
      await step(page, 1);
      await expect(campEnergy).toHaveAttribute("data-energy", "5/5");
      await expect(campMagic).toHaveAttribute("data-magic", "2/4");
      await expect(campStatus).toHaveText("Enjoyed Berry Swirl Cone: +3 EN, +2 MP!");

      // 6. All Party Specialty Treat (Berry Swirl Cone): Maddie EN 4->6/6 & Fae MP 2->3/4.
      await targetAll.click();
      await expect(berryPill).toBeEnabled();
      await berryPill.click();
      await step(page, 1);
      await expect(campLife).toHaveAttribute("data-life", "9/9");
      await expect(campEnergy).toHaveAttribute("data-energy", "11/11");
      await expect(campMagic).toHaveAttribute("data-magic", "5/6");
      await expect(campStatus).toHaveText(
        "Shared Berry Swirl Cone with everyone: +2 EN, +1 MP each!",
      );
      await expect(memberVitals.nth(0)).toHaveAttribute("data-magic", "3/4");
      await expect(memberVitals.nth(1)).toHaveAttribute("data-energy", "6/6");

      // Close Journal with real key J and verify overworld HUD mirrors Fae's updated vitals.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();
      await expect(vitalsPill).toBeVisible();
      await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-energy", "5/5");
      await expect(vitalsPill).toHaveAttribute("data-magic", "3/4");
    },
  );

  test(
    "layout clearance: overworld vitals & battle energy/magic stay clear across mobile and desktop",
    async ({ browser }) => {
      const viewports = [
        { name: "phone-se", width: 667, height: 375, touch: true },
        { name: "phone-16pro", width: 874, height: 402, touch: true },
        { name: "desktop", width: 1280, height: 720, touch: false },
      ] as const;

      for (const vp of viewports) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: vp.touch,
        });
        const page = await context.newPage();
        await page.goto(vp.touch ? "./?touch=1" : "./");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "plaza-party");

        const vitalsPill = page.locator(".overworld-vitals");
        await expect(vitalsPill).toBeVisible();

        if (vp.touch) {
          await expectNoOverlap(
            vitalsPill,
            page.locator(".touch-stick"),
            `${vp.name} vitals/stick`,
          );
          await expectNoOverlap(vitalsPill, page.locator(".touch-menu"), `${vp.name} vitals/menu`);
          await expectNoOverlap(
            vitalsPill,
            page.locator(".touch-buttons"),
            `${vp.name} vitals/buttons`,
          );
        } else {
          await expectNoOverlap(vitalsPill, page.locator(".hud-hints"), `${vp.name} vitals/hints`);
        }

        // Cross into Park briefly to trigger .area-banner and check clearance.
        await walk(page, "x", 1470);
        await walk(page, "y", 960);
        await step(page, 40);
        const banner = page.locator(".area-banner");
        if (await banner.isVisible()) {
          await expectNoOverlap(vitalsPill, banner, `${vp.name} vitals/banner`);
        }

        // Reset to plaza-party, start battle, land 1 GREAT check so .battle-actions-left appears,
        // and verify .battle-energy (with .battle-magic-row) never overlaps .battle-actions-left.
        await resetPaused(page, "plaza-party");
        await enterFrogBattle(page);
        await advanceToCommand(page);
        await press(page);
        await playBattleCheck(page);
        // Complete burst check with GREAT so command phase shows .battle-actions-left.
        for (let action = 0; action < 40; action += 1) {
          const battle = await readBattle(page);
          if (battle === null) throw new Error("battle ended unexpectedly");
          if (battle.phase === "command" && (await shown(page))) break;
          if (battle.phase === "check") {
            await playBattleCheck(page);
            await step(page, 1);
            continue;
          }
          await press(page);
        }
        const battleEnergy = page.locator(".battle-energy");
        const actionsLeft = page.locator(".battle-actions-left");
        await expect(battleEnergy).toBeVisible();
        await expect(page.locator(".battle-magic-row")).toBeVisible();
        await expect(actionsLeft).toBeVisible();
        await expectNoOverlap(battleEnergy, actionsLeft, `${vp.name} battle-energy/actions-left`);
        await context.close();
      }
    },
  );

  test(
    "real keys: vertical party formation, RPG party status cards, trouble alert, and HUD clearance",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza-party");
      await seedPartyVitalsAndSupplies(page, {
        fae: { life: 5, energy: 5, magic: 4 },
        maddie: { life: 1, energy: 4, magic: 2 },
      });
      await enterFrogBattle(page);
      await advanceToCommand(page, (battle) => (battle.actorIndex ?? 0) === 0);

      // Party formation spreads vertically down the battlefield (strictly increasing y baselines).
      const layout = (await renderInfo(page)).battle.layout;
      expect(layout?.party).toHaveLength(2);
      const faeY = layout?.fae.baseline ?? 0;
      const sueY = layout?.party[0]?.y ?? 0;
      const maddieY = layout?.party[1]?.y ?? 0;
      expect(sueY).toBeGreaterThan(faeY + 60);
      expect(maddieY).toBeGreaterThan(sueY + 60);

      // RPG party status cards render names, HP/MP progress bars, and danger indicators.
      const portraits = page.locator(".battle-portraits");
      await expect(portraits).toBeVisible();
      await expect(page.locator(".battle-portrait")).toHaveCount(3);

      const faeCard = page.locator('.battle-portrait[data-member="fae"]');
      const sueCard = page.locator('.battle-portrait[data-member="sue"]');
      const maddieCard = page.locator('.battle-portrait[data-member="maddie"]');

      await expect(faeCard.locator(".battle-portrait-name")).toHaveText("Fae");
      await expect(sueCard.locator(".battle-portrait-name")).toHaveText("Sue");
      await expect(maddieCard.locator(".battle-portrait-name")).toHaveText("Maddie");

      await expect(faeCard).toHaveAttribute("data-health-state", "ok");
      await expect(faeCard.locator(".battle-portrait-alert")).toBeHidden();
      await expect(faeCard.locator(".battle-portrait-stat.is-hp")).toHaveText("HP 5/5");
      await expect(faeCard.locator(".battle-portrait-stat.is-mp")).toHaveText("MP 4/4");
      await expect(faeCard.locator(".battle-party-bar.is-hp .battle-party-bar-fill")).toBeVisible();
      await expect(faeCard.locator(".battle-party-bar.is-mp .battle-party-bar-fill")).toBeVisible();

      await expect(maddieCard).toHaveAttribute("data-health-state", "danger");
      await expect(maddieCard.locator(".battle-portrait-alert")).toBeVisible();
      await expect(maddieCard.locator(".battle-portrait-alert")).toHaveText("LOW!");
      await expect(maddieCard.locator(".battle-portrait-stat.is-hp")).toHaveText("HP 1/4");

      // Zero overlap between .battle-portraits and all other desktop battle HUD chrome.
      await expectNoOverlap(portraits, page.locator(".battle-energy"), "portraits/energy");
      await expectNoOverlap(portraits, page.locator(".battle-calm"), "portraits/calm");
      await expectNoOverlap(portraits, page.locator(".battle-actions-left"), "portraits/actions");
      await expectNoOverlap(portraits, page.locator(".battle-commands"), "portraits/commands");
      await expectNoOverlap(portraits, page.locator(".sticker-dialogue"), "portraits/dialogue");

      // Real keys: Fae casts Recover on Maddie -> Maddie heals 1 -> 4/4 and exits danger state.
      await selectCommandSlot(page, 1);
      await press(page);
      await pickAllyTargetWithKeys(page, "maddie");

      await expect(maddieCard).toHaveAttribute("data-life", "4/4");
      await expect(maddieCard).toHaveAttribute("data-health-state", "ok");
      await expect(maddieCard.locator(".battle-portrait-alert")).toBeHidden();
      await expect(maddieCard.locator(".battle-portrait-stat.is-hp")).toHaveText("HP 4/4");
      await expect(faeCard).toHaveAttribute("data-magic", "2/4");
      await expect(faeCard.locator(".battle-portrait-stat.is-mp")).toHaveText("MP 2/4");
    },
  );
});
