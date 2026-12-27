import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { serializeSave, type State } from "../../src/core";
import {
  bunFindReplayTick,
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  queueScript,
  readBattle,
  readState,
  recording,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

type LiveBattle = NonNullable<State["battle"]>;

const VALID_GRADES: readonly string[] = ["great", "good", "miss"];
const APPROACH_FROG: readonly [string, number][] = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
  ["ArrowLeft", 35],
];
const WOODS_SCRIPT = "tests/sim/scripts/new-game/golden-woods.json";

function stickerCatalogueTotal(): number {
  const parsed: unknown = JSON.parse(readFileSync("content/stickers.json", "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("catalogue" in parsed)) return 0;
  return Array.isArray(parsed.catalogue) ? parsed.catalogue.length : 0;
}

const TOTAL_STICKERS = stickerCatalogueTotal();

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key = "Enter", afterTicks = 1): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, afterTicks);
}

async function shown(page: Page): Promise<boolean> {
  const battle = await readBattle(page);
  return battle !== null && battle.revealed >= battle.message.length;
}

async function enterFrogBattle(page: Page): Promise<void> {
  for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
}

async function advanceUntil(
  page: Page,
  predicate: (battle: LiveBattle | null) => boolean,
  maxSteps = 120,
): Promise<void> {
  for (let count = 0; count < maxSteps; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

async function selectCommandSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 10; tries += 1) {
    if ((await readBattle(page))?.selected === targetIndex) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.selected).toBe(targetIndex);
}

async function selectSkillSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 10; tries += 1) {
    if ((await readBattle(page))?.skillSelected === targetIndex) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.skillSelected).toBe(targetIndex);
}

async function pickAllyTarget(page: Page, targetId: string): Promise<void> {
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
  await tapKey(page, "Enter");
}

async function runQaCommands(page: Page, commands: readonly string[]): Promise<void> {
  await page.keyboard.press("`");
  await expect(page.locator(".qa-console")).toBeVisible();
  for (const command of commands) {
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".qa-console")).toBeHidden();
  await step(page, 2);
}

async function seedPartyVitals(
  page: Page,
  seed: {
    fae?: { life?: number; energy?: number; magic?: number };
    maddie?: { life?: number; energy?: number; magic?: number };
  },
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

async function stepUntilBattle(page: Page, heldKey?: string): Promise<void> {
  if (heldKey !== undefined) await page.keyboard.down(heldKey);
  try {
    for (let i = 0; i < 180; i += 1) {
      if ((await readBattle(page)) !== null) return;
      await step(page, 1);
    }
    throw new Error("battle did not start");
  } finally {
    if (heldKey !== undefined) await page.keyboard.up(heldKey);
  }
}

async function walkToShrine(page: Page): Promise<void> {
  await hold(page, "ArrowUp", 60);
  await hold(page, "ArrowRight", 30);
  for (let guard = 0; guard < 18; guard += 1) {
    if ((await readState(page)).player.x >= 764) break;
    await hold(page, "ArrowRight", 10);
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await hold(page, "ArrowUp", 10);
  }
  await hold(page, "ArrowUp", 2);
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ", 2);
  }
}

test.describe("advanced battle systems", () => {
  test.setTimeout(longFlowTimeout);

  test("feelings counter, Lantern peek, Together! 3-star finisher, and seeded RNG", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Seeded battle RNG resolves command -> result directly with matching die-cut popups.
    await resetPaused(page, "plaza", 2001);
    await enterFrogBattle(page);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await tapKey(page, "Enter");
    const greatResult = await readBattle(page);
    expect(greatResult?.phase).toBe("result");
    expect(greatResult?.check).toBeNull();
    expect(greatResult?.lastGrade).toBe("great");
    expect(greatResult?.calm).toBeGreaterThan(0);
    await expect(page.locator(".battle-popup")).toContainText(["GREAT! ★"]);

    await resetPaused(page, "plaza", 101);
    await enterFrogBattle(page);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await tapKey(page, "z");
    const goodResult = await readBattle(page);
    expect(goodResult?.lastGrade).toBe("good");
    expect(goodResult?.calm).toBeGreaterThan(0);

    // 2. Feelings counter: frog is Curious, Sue's Cast wears badge and adds +15 bonus (51 total).
    await resetPaused(page, "plaza-party");
    await enterFrogBattle(page);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    expect((await readBattle(page))?.feelings).toEqual(["curious", "curious", "zoomy"]);
    await expect(page.locator(".battle-feeling-label")).toHaveText("Curious");
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
    await tapKey(page, "Enter");
    await advanceUntil(
      page,
      (b) => b?.phase === "command" && b.actorIndex === 1 && b.revealed >= b.message.length,
    );
    const badged = page.locator(".battle-command:has(.battle-command-badge:not([hidden]))");
    await expect(badged).toHaveCount(1);
    await expect(badged.locator(".battle-command-label")).toHaveText("Cast");
    await tapKey(page, "Enter");
    const castResult = await readBattle(page);
    expect(castResult?.command).toBe("cast");
    expect(castResult?.answered).toBe(true);
    expect(castResult?.calm).toBe(51);
    await expect(page.locator(".battle-feeling-heart")).toBeVisible();

    // 3. Together! charges 3 sparkle stars (seed 14) and unleashes finisher with party XP sharing.
    await resetPaused(page, "plaza-party", 14);
    const startState = await readState(page);
    const startSueXp = startState.party.find((m) => m.id === "sue")?.xp ?? 0;
    await enterFrogBattle(page);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await advanceUntil(
      page,
      (b) => b?.sparkle === 3 && b.phase === "command" && b.revealed >= b.message.length,
    );
    await expect(page.locator(".battle-together-btn")).toBeVisible();
    await page.keyboard.down("x");
    await step(page, 1);
    await page.keyboard.up("x");
    const togetherResult = await readBattle(page);
    expect(togetherResult?.phase).toBe("result");
    expect(togetherResult?.command).toBe("together");
    expect(togetherResult?.calm).toBe(100);
    await advanceUntil(page, (b) => b === null);
    expect(
      (await readState(page)).party.find((m) => m.id === "sue")?.xp ?? 0,
    ).toBeGreaterThan(startSueXp);

    // 4. Lantern L peeks at the owl's turn-after feeling without advancing PRNG.
    const owlMenuTick = bunFindReplayTick(WOODS_SCRIPT, "new-game", "owl-peek");
    await resetPaused(page, "new-game");
    const upTo: ReturnType<typeof recording> = [];
    let ticks = 0;
    for (const segment of recording(WOODS_SCRIPT)) {
      if (ticks >= owlMenuTick) break;
      const take = Math.min(segment.ticks, owlMenuTick - ticks);
      upTo.push({ frame: segment.frame, ticks: take });
      ticks += take;
    }
    await queueScript(page, upTo);
    await step(page, owlMenuTick);
    const beforePeek = await readState(page);
    expect(beforePeek.battle?.critterId).toBe("owl");
    expect(beforePeek.battle?.lanternPeek).toBe(false);
    await tapKey(page, "l");
    const afterPeek = await readState(page);
    expect(afterPeek.battle?.lanternPeek).toBe(true);
    expect(afterPeek.rng).toBe(beforePeek.rng);
    await expect(page.locator(".battle-feeling-later")).toHaveClass(/is-peeked/);
  });

  test("Lv 3+ Skill tray, Charm Pins PP cap, and Lasso First-Strike statuses", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Lv 1-2 omit Skills; reaching Lv 3 unlocks Lullaby Glow for Fae first.
    await resetPaused(page, "plaza");
    await runQaCommands(page, ["xp fae 60", "xp maddie 60"]);
    await enterFrogBattle(page);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await expect(page.locator(".battle-command-label")).toHaveText([
      "Soothe",
      "Recover",
      "Snack",
      "Run",
    ]);
    for (let action = 0; action < 180; action += 1) {
      const battle = await readBattle(page);
      if (battle === null) break;
      if (battle.phase === "check" && battle.check !== null) await playBattleCheck(page);
      else await tapKey(page, "Enter");
    }
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "Fae reached level 3! Power +2. Learned Lullaby Glow!",
    );
    await tapKey(page, "Enter");
    if (await page.locator(".sticker-dialogue").isVisible()) await tapKey(page, "Enter");

    // 2. Lv 11 Skill Tray casts Lullaby Glow (Sleepy status, -2 MP) and guards Low-MP spells.
    await resetPaused(page, "bay-duo");
    await runQaCommands(page, [
      "level fae 11",
      "level maddie 11",
      "level sue 11",
      "level jordan 11",
    ]);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await expect(page.locator(".battle-command-label")).toHaveText([
      "Soothe",
      "Recover",
      "Snack",
      "Run",
      "Skills",
    ]);
    await selectCommandSlot(page, 4);
    await tapKey(page, "Enter");
    const tray = page.locator(".battle-skill-tray");
    await expect(tray).toBeVisible();
    await selectSkillSlot(page, 0);
    await expect(page.locator(".battle-magic-row")).toHaveAttribute("data-magic", "9/9");
    await tapKey(page, "Enter");
    await expect(page.locator(".battle-magic-row")).toHaveAttribute("data-magic", "7/9");
    await expect(page.locator('.battle-status-pill[data-status="sleepy"]')).toBeVisible();

    // Verify Charm Pins shop buy, equip, PP budget cap, and Lasso First-Strike statuses.
    await page.goto("./classic.html?qa=flute");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 2);

    await tapKey(page, "j");
    await expect(page.locator(".journal-book")).toBeVisible();
    await page.keyboard.press("b");
    const pinsCard = page.locator(".journal-pins-card");
    await expect(pinsCard).toBeVisible();

    await page.locator('[data-pins-filter="shop"]').click();
    const bubbleCard = page.locator('.journal-pin-card[data-badge="bubble-charm"]');
    const coinsBefore = (await readState(page)).coins;
    await bubbleCard.locator('[data-pin-action="buy"]').click();
    await step(page, 1);
    expect((await readState(page)).coins).toBe(coinsBefore - 18);

    await page.locator('[data-pins-filter="owned"]').click();
    for (const badgeId of ["steady-star", "lucky-clover", "bubble-charm"]) {
      await page
        .locator(`.journal-pin-card[data-badge="${badgeId}"] [data-pin-action="equip"]`)
        .click();
    }
    await step(page, 1);
    expect((await readState(page)).equippedBadges).toEqual([
      "steady-star",
      "lucky-clover",
      "bubble-charm",
    ]);
    const ppPill = page.locator(".journal-pins-pp");
    await expect(ppPill).toContainText("PP 5/");
    const maxPpMatch = /PP \d+\/(\d+)/.exec((await ppPill.textContent()) ?? "");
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
    await page.keyboard.press("b");
    await tapKey(page, "j");

    // Step north to Clover Hills and land a Rainbow Lasso First-Strike (tangled + bubbled).
    await walk(page, "x", 1300);
    await walk(page, "y", 390);
    await page.keyboard.down("ArrowUp");
    for (let i = 0; i < 40; i += 1) {
      const st = await readState(page);
      if (st.area === "hills" && st.transition === null) break;
      await step(page, 2);
    }
    await page.keyboard.up("ArrowUp");
    expect((await readState(page)).area).toBe("hills");

    for (let attempt = 0; attempt < 90; attempt += 1) {
      const st = await readState(page);
      if (st.battle !== null) break;
      const target = st.wild.find((w) => w.mood === "chaos" && w.cooldownTicks <= 0);
      if (target === undefined) throw new Error("no active roaming critter in hills");
      const dx = target.x - st.player.x;
      const dy = target.y - st.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 165 && dist >= 85) break;
      const key =
        Math.abs(dx) >= Math.abs(dy)
          ? dx > 0
            ? "ArrowRight"
            : "ArrowLeft"
          : dy > 0
            ? "ArrowDown"
            : "ArrowUp";
      await hold(page, key, dist > 260 ? 18 : 6);
    }
    await tapKey(page, "r");
    const firstStrikeBattle = await readBattle(page);
    expect(firstStrikeBattle?.firstStrike).toBe("lasso");
    expect(firstStrikeBattle?.statuses?.tangled).toBeGreaterThanOrEqual(2);
    expect(firstStrikeBattle?.statuses?.bubbled).toBe(2);
    await expect(page.locator(".battle-popup")).toContainText("LASSO FIRST-STRIKE!");
    await expect(page.locator('.battle-status-pill[data-status="tangled"]')).toBeVisible();
    await expect(page.locator('.battle-status-pill[data-status="bubbled"]')).toBeVisible();
  });

  test("overworld vitals persist from battle through Journal camp heal and bench rest", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");

    const vitalsPill = page.locator(".overworld-vitals");
    await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
    await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");

    await seedPartyVitals(page, {
      fae: { life: 1, energy: 5, magic: 4 },
      maddie: { life: 2, energy: 6, magic: 2 },
    });
    await enterFrogBattle(page);
    const magicRow = page.locator(".battle-magic-row");

    // Turn 1 (Fae): Recover Fae (+3 leaves, -2 MP -> 2/4).
    await advanceUntil(
      page,
      (b) => b?.phase === "command" && (b.actorIndex ?? 0) === 0 && b.revealed >= b.message.length,
    );
    await selectCommandSlot(page, 1);
    await tapKey(page, "Enter");
    await pickAllyTarget(page, "fae");
    await expect(magicRow).toHaveAttribute("data-magic", "2/4");

    // Next Fae turn: Recover Maddie (-2 MP -> 0/4).
    await advanceUntil(
      page,
      (b) => b?.phase === "command" && (b.actorIndex ?? 0) === 0 && b.revealed >= b.message.length,
    );
    await selectCommandSlot(page, 1);
    await tapKey(page, "Enter");
    await pickAllyTarget(page, "maddie");
    await expect(magicRow).toHaveAttribute("data-magic", "0/4");

    // Next Fae turn at 0 MP: slot 1 switches to Breathe (+1 MP).
    await advanceUntil(
      page,
      (b) => b?.phase === "command" && (b.actorIndex ?? 0) === 0 && b.revealed >= b.message.length,
    );
    await selectCommandSlot(page, 1);
    await expect(
      page.locator('.battle-command[aria-selected="true"] .battle-command-label'),
    ).toHaveText("Breathe");
    await tapKey(page, "Enter");
    await expect(magicRow).toHaveAttribute("data-magic", "1/4");

    // Run away when Fae has <= 2 HP and 1 MP; verify overworld vitals persist.
    await advanceUntil(
      page,
      (b) =>
        b?.phase === "command" &&
        (b.actorIndex ?? 0) === 0 &&
        b.energy <= 2 &&
        b.revealed >= b.message.length,
    );
    const lifeBeforeRun = (await readBattle(page))?.energy ?? 0;
    await selectCommandSlot(page, 3);
    await tapKey(page, "Enter");
    for (let i = 0; i < 6 && (await readBattle(page)) !== null; i += 1) {
      await tapKey(page, "Enter");
    }
    await expect(vitalsPill).toHaveAttribute("data-life", `${lifeBeforeRun}/5`);
    await expect(vitalsPill).toHaveAttribute("data-magic", "1/4");

    // Journal camp: Snack restores MP to 2/4, enabling Recover to 5/5 HP and 0/4 MP.
    await tapKey(page, "j");
    const campRecover = page.locator('.journal-camp-btn[data-camp="recover"]');
    const campSnack = page.locator('.journal-camp-btn[data-camp="snack"]');
    await expect(campRecover).toBeDisabled();
    await campSnack.click();
    await step(page, 1);
    await expect(campRecover).toBeEnabled();
    await campRecover.click();
    await step(page, 1);
    await expect(page.locator(".journal-camp-life")).toHaveAttribute("data-life", "5/5");
    await expect(page.locator(".journal-camp-magic")).toHaveAttribute("data-magic", "0/4");
    await tapKey(page, "j");

    // Rest at Plaza bench to restore full Life, Energy, and Magic.
    await walk(page, "y", 920);
    await walk(page, "x", 690);
    await walk(page, "y", 640);
    await tapKey(page, "Enter");
    await expect(vitalsPill).toHaveAttribute("data-life", "5/5");
    await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");
    await expect(page.locator(".overworld-heal-toast")).toHaveText("Rested! Life & Magic full");
  });

  test("directional sneak-from-behind first strike vs enemy ambush Turn 0 hit", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Player sneak-from-behind lands +45 calm surprise hit before Turn 1.
    await resetPaused(page, "park", 6);
    await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
    await hold(page, "ArrowUp", 35);
    await stepUntilBattle(page, "ArrowRight");

    const sneakBattle = await readBattle(page);
    expect(sneakBattle).toMatchObject({
      critterId: "pup",
      phase: "intro",
      turn: 1,
      calm: 45,
      ambush: "player",
    });
    await expect(page.locator(".battle-popup")).toContainText(["SURPRISE HIT! ★", "+45 ★"]);
    await tapKey(page, "KeyZ");
    expect(await readBattle(page)).toMatchObject({ phase: "command", turn: 1, calm: 45 });

    // 2. Turning Fae's back lets the critter ambush with a Turn 0 bigBurst hit (-2 life).
    await resetPaused(page, "park", 6);
    await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
    await hold(page, "ArrowUp", 35);
    await hold(page, "ArrowRight", 30);
    await hold(page, "ArrowLeft", 1);
    await stepUntilBattle(page);

    const ambushBattle = await readBattle(page);
    expect(ambushBattle).toMatchObject({
      critterId: "pup",
      phase: "intro",
      turn: 0,
      calm: 0,
      ambush: "enemy",
    });
    const lifeBefore = ambushBattle?.partyVitals?.fae?.life ?? ambushBattle?.energy ?? 0;
    await expect(page.locator(".battle-popup")).toContainText(["AMBUSHED! !"]);

    await tapKey(page, "KeyZ");
    expect((await readBattle(page))?.phase).toBe("burst");
    await tapKey(page, "KeyZ");
    const afterBurst = await readBattle(page);
    expect(afterBurst?.phase).toBe("burstResult");
    expect(afterBurst?.lastGrade).toBe("miss");
    const lifeAfter = afterBurst?.partyVitals?.fae?.life ?? afterBurst?.energy ?? lifeBefore;
    expect(lifeBefore - lifeAfter).toBe(2);

    await tapKey(page, "KeyZ");
    expect(await readBattle(page)).toMatchObject({ phase: "command", turn: 1 });
  });

  test("multi-foe bay-duo formation targeting, Dual Combo execution, and Flute Chorus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "bay-duo", 25);

    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    await expect(page.locator(".battle-foe-plate")).toHaveCount(2);
    await expect(page.locator(".battle-foe-plate .battle-intent-sticker")).toHaveCount(2);

    // Cycle target with real ArrowRight / ArrowLeft keys.
    expect((await readBattle(page))?.targetIndex).toBe(0);
    await tapKey(page, "ArrowRight");
    expect((await readBattle(page))?.critterId).toBe("crab");
    await tapKey(page, "ArrowLeft");
    expect((await readBattle(page))?.critterId).toBe("pup");

    // Turn 1 Soothe + Burst charge 2 sparkle stars -> Turn 2 unlocks Bubblegum Lasso Spin combo.
    await tapKey(page, "Enter");
    expect((await readBattle(page))?.sparkle).toBe(1);
    await advanceUntil(page, (b) => b?.phase === "burstResult");
    expect((await readBattle(page))?.sparkle).toBe(2);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

    const comboBtn = page.locator(".battle-commands .battle-command.is-combo", {
      hasText: "Bubblegum Lasso Spin",
    });
    await expect(comboBtn).toBeVisible();
    for (let presses = 0; presses < 8; presses += 1) {
      if ((await comboBtn.getAttribute("aria-selected")) === "true") break;
      await tapKey(page, "ArrowDown");
    }
    await expect(comboBtn).toHaveAttribute("aria-selected", "true");

    const beforeCombo = await readState(page);
    const pupBefore = beforeCombo.battle?.foes?.[0]?.calm ?? 0;
    const crabBefore = beforeCombo.battle?.foes?.[1]?.calm ?? 0;
    await tapKey(page, "Enter");

    const afterCombo = await readState(page);
    expect(afterCombo.battle?.phase).toBe("result");
    expect(afterCombo.battle?.command).toBe("combo:bubblegum-lasso-spin");
    expect(afterCombo.battle?.lastGrade).toBe("great");
    expect(afterCombo.coins - beforeCombo.coins).toBe(4);
    expect(afterCombo.battle?.foes?.[0]?.calm ?? 0).toBeGreaterThan(pupBefore);
    expect(afterCombo.battle?.foes?.[1]?.calm ?? 0).toBeGreaterThan(crabBefore);

    await advanceUntil(
      page,
      (b) => b === null || (b.phase === "command" && b.revealed >= b.message.length),
    );
    if ((await readBattle(page))?.phase === "command") {
      await tapKey(page, "f");
      expect((await readBattle(page))?.fluteUsed).toBe(true);
    }

    await advanceUntil(page, (b) => b === null, 180);
    const done = await readState(page);
    expect(done.battle).toBeNull();
    expect(done.calms.pup).toBeGreaterThanOrEqual(1);
    expect(done.calms.crab).toBeGreaterThanOrEqual(1);
  });

  test("Dream Memory Shrine Encore rematch, Strategy Bestiary, and Phase-2 boss flow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // 1. Strategy Bestiary mystery silhouettes & tactical boss cards.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./classic.html?qa=fountain-frog");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 2);

    await tapKey(page, "j", 2);
    const crabSlot = page.locator(
      '.journal-stickers:not(.journal-prizes) .journal-slot[data-sticker="sandy-crab"]',
    );
    await crabSlot.click();
    const overlay = page.locator(".journal-bestiary-overlay");
    const detail = page.locator(".journal-bestiary-detail");
    await expect(overlay).toBeVisible();
    await expect(detail).toHaveAttribute("data-bestiary-mode", "silhouette");
    await expect(detail.locator(".journal-bestiary-name")).toHaveText("???");
    await page.keyboard.press("Escape");
    await tapKey(page, "j", 2);

    await runQaCommands(page, ["stickers all"]);
    await tapKey(page, "j", 2);
    const bestiaryBanner = page.locator(".journal-bestiary-banner");
    await expect(bestiaryBanner).toContainText(`${TOTAL_STICKERS}/${TOTAL_STICKERS}`);
    await bestiaryBanner.click();
    await expect(detail).toHaveAttribute("data-bestiary-mode", "tactical");
    await page.keyboard.press("[");
    await page.locator('[data-bestiary-id="taco-chef"]').click();
    await expect(detail.locator(".journal-bestiary-name")).toHaveText("Chef Mateo");
    await expect(detail.locator(".journal-bestiary-phase2")).toContainText("Sizzling Fiesta!");
    await page.keyboard.press("Escape");
    await tapKey(page, "j", 2);

    // 2. Sanctuary Dream Memory Shrine launches Chef Mateo Encore and triggers Phase-2 burst.
    await resetPaused(page, "festival");
    await step(page, 2);
    await walkToShrine(page);
    await openShrineByDialogue(page);
    const shrine = page.locator(".encore-shrine");
    await expect(shrine).toBeVisible();
    await expect(page.locator("[data-encore-boss]")).toHaveCount(16);

    await page.keyboard.press("Digit1");
    await expect(page.locator('[data-encore-modifier="brisk-breeze"]')).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.locator('[data-encore-boss="taco-chef"]').click();
    await page.locator(".encore-launch").click();
    await expect(shrine).toBeHidden();
    await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);
    await expect(page.locator(".encore-battle-banner")).toContainText("Brisk Breeze");

    let sawPhase2Burst = false;
    for (let guard = 0; guard < 180; guard += 1) {
      const battle = await readBattle(page);
      if (battle === null) break;
      expect(battle.phase).not.toBe("check");
      if (battle.calm >= 80 && battle.phase === "burst") {
        await expect(page.locator(".battle-phase2-banner")).toBeVisible();
        await expect(page.locator(".battle-phase2-banner")).toContainText("Sizzling Fiesta!");
        if (await shown(page)) {
          await tapKey(page, "KeyZ", 2);
          const resolved = await readBattle(page);
          expect(resolved?.phase).toBe("burstResult");
          expect(VALID_GRADES).toContain(resolved?.lastGrade);
          sawPhase2Burst = true;
          break;
        }
      }
      await tapKey(page, "KeyZ", 2);
    }

    expect(sawPhase2Burst).toBe(true);
    const phase2Effects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
    expect(phase2Effects).toContain("boss-phase2");
    expect(errors).toEqual([]);
  });

  test("battle foe facing mirrors right-drawn foes and preserves left-drawn foes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. Single right-drawn boss: Dreamweaver Stag in Starlight Nexus.
    await resetPaused(page, "mist");
    const base = await readState(page);
    const startPoint = { x: 750, y: 635 };
    const patched = serializeSave({
      ...base,
      area: "starlight-nexus",
      player: startPoint,
      facing: "up",
      party: base.party.map((member, index) => ({
        ...member,
        x: startPoint.x - (index + 1) * 14,
        y: startPoint.y,
        trail: [startPoint],
      })),
      wild: [],
      puzzleArea: undefined,
      transition: null,
      dialogue: null,
      battle: null,
    });
    const imported = await page.evaluate(async (saveJson) => {
      const hook = window.__cloverhollow;
      if (hook?.save.importBackup === undefined) return false;
      return hook.save.importBackup(saveJson);
    }, patched);
    expect(imported).toBe(true);
    await step(page, 4);

    for (let attempt = 0; attempt < 30; attempt += 1) {
      const state = await readState(page);
      if (state.battle !== null) break;
      const dx = 750 - state.player.x;
      const dy = 495 - state.player.y;
      const key =
        Math.abs(dx) >= Math.abs(dy)
          ? dx >= 0
            ? "ArrowRight"
            : "ArrowLeft"
          : dy >= 0
            ? "ArrowDown"
            : "ArrowUp";
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      await hold(page, key, Math.max(2, Math.min(18, Math.ceil(dist / 4))));
    }
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    const stagInfo = (await renderInfo(page)).battle;
    expect(stagInfo.critter).toEqual({ id: "dream-stag", frame: "chaos_idle_01" });
    expect(stagInfo.foeFlips).toEqual([true]);

    // 2. Single left-drawn critter: Fizzy Frog in Bubblegum Bay.
    await resetPaused(page, "bay", 1);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const state = await readState(page);
      if (state.battle !== null) break;
      const frog = state.wild.find((item) => item.kind === "frog");
      if (frog === undefined) throw new Error("expected recurring frog in bay seed 1");
      const dx = frog.x - state.player.x;
      const dy = frog.y - state.player.y;
      const key =
        Math.abs(dx) >= Math.abs(dy)
          ? dx >= 0
            ? "ArrowRight"
            : "ArrowLeft"
          : dy >= 0
            ? "ArrowDown"
            : "ArrowUp";
      await hold(page, key, 10);
    }
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    const frogInfo = (await renderInfo(page)).battle;
    expect(frogInfo.critter).toEqual({ id: "frog", frame: "chaos_idle_01" });
    expect(frogInfo.foeFlips).toEqual([false]);

    // 3. Multi-foe formation: woods-duo (raccoon=right-drawn, squirrel=left-drawn).
    await resetPaused(page, "woods-duo", 26);
    await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
    const multiInfo = (await renderInfo(page)).battle;
    const multiBattle = await readBattle(page);
    expect(multiBattle?.foes?.map((foe) => foe.critterId)).toEqual(["raccoon", "squirrel"]);
    expect(multiInfo.foeFlips).toEqual([true, false]);
  });

  test("@smoke New Party Skill Learned toast celebrates Tier-3 Ultimate on Plaza level-up", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    const winPlazaBattleToLevel9 = async (pauseOnSkillBurst = false): Promise<void> => {
      await resetPaused(page, "plaza", 2001);
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      const base = await readState(page);
      const patched = serializeSave({
        ...base,
        xp: 1676,
        stickers: base.stickers.includes("fountain-frog")
          ? base.stickers
          : [...base.stickers, "fountain-frog"],
      });
      const imported = await page.evaluate(async (saveJson) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined) return false;
        return hook.save.importBackup(saveJson);
      }, patched);
      expect(imported).toBe(true);
      await step(page, 2);

      // Resume briefly so ribbonSync baselines at Lv 8 with zero false toast on load.
      const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(startTick + 4);
      await expect(page.locator(".skill-toast")).toBeHidden();

      await page.evaluate(() => window.__cloverhollow?.pause());
      await enterFrogBattle(page);

      // Fight until frog is calmed into reward phase while paused, keeping last confirm live.
      for (let guard = 0; guard < 120; guard += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        if (battle.phase === "reward") break;
        if (battle.phase === "check") {
          await playBattleCheck(page);
          continue;
        }
        await tapKey(page, "Enter", 2);
      }
      await expect.poll(async () => (await readBattle(page))?.phase).toBe("reward");

      // Resume live loop during reward -> skill toast stays hidden during battle, then shines!
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect(page.locator(".skill-toast")).toBeHidden();
      for (let i = 0; i < 16; i += 1) {
        if ((await readBattle(page)) === null) break;
        await page.keyboard.down("Enter");
        await page.waitForTimeout(45);
        await page.keyboard.up("Enter");
        if ((await readBattle(page)) === null) break;
        await page.waitForTimeout(55);
      }
      await expect(page.locator("html")).not.toHaveAttribute("data-battle", "open");
      const skillBurstHandle = await page.waitForFunction(
        () => {
          const burst = window.__cloverhollow?.renderInfo().healBurst;
          return burst !== undefined &&
            burst.active &&
            burst.kind === "skill-learned" &&
            burst.particles > 0
            ? burst
            : null;
        },
        undefined,
        { timeout: 3000 },
      );
      const skillBurst = await skillBurstHandle.jsonValue();
      expect(skillBurst).toMatchObject({ active: true, kind: "skill-learned" });
      expect(skillBurst?.particles ?? 0).toBeGreaterThan(0);
      if (pauseOnSkillBurst) {
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 6);
      }
      if ((await page.locator("html").getAttribute("data-discovery")) === "open") {
        await page.keyboard.press("Enter");
        await expect(page.locator("html")).not.toHaveAttribute("data-discovery", "open");
      }
    };

    const toast = page.locator(".skill-toast");

    // 1. Desktop 1280x720: Starlight Chorus queues first, Enter advances to Tier-3 Prism Lullaby!
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await winPlazaBattleToLevel9(true);

    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("data-skill-id", "skill:starlight-chorus");
    await expect(toast).not.toHaveClass(/is-tier3/);
    await expect(toast.locator(".skill-toast-eyebrow")).toHaveText("✦ NEW SKILL LEARNED!");
    await expect(toast.locator(".skill-toast-title")).toHaveText("Starlight Chorus");
    await toast.focus();
    await page.keyboard.press("Enter");

    await expect(toast).toBeVisible();
    await expect(toast).toHaveClass(/is-tier3/);
    await expect(toast).toHaveAttribute("data-skill-id", "skill:prism-lullaby");
    await expect(toast).toHaveAttribute("data-actor", "fae");
    const medallion = toast.locator(".skill-toast-medallion");
    await expect(medallion).toHaveAttribute("data-cast", "fae");
    await expect(medallion).toHaveAttribute("data-expression", "determined");
    await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
    await expect(toast.locator(".skill-toast-eyebrow")).toHaveText("★ TIER-3 ULTIMATE!");
    await expect(toast.locator(".skill-toast-count")).toHaveText("5/20");
    await expect(toast.locator(".skill-toast-title")).toHaveText("Prism Lullaby ★");
    await expect(toast.locator(".skill-toast-owner")).toHaveText("Fae · Lv 9");
    await expect(toast.locator(".skill-toast-chip.is-mp")).toHaveText("3 MP");
    await expect(toast.locator(".skill-toast-chip.is-scope")).toHaveText("All Foes");
    await expect(toast.locator(".skill-toast-summary")).toContainText(
      "prism hum calms all critters",
    );

    const desktopBurst = (await renderInfo(page)).healBurst;
    expect(desktopBurst).toMatchObject({ active: true, kind: "skill-learned" });
    expect(desktopBurst?.particles ?? 0).toBeGreaterThan(0);

    if (
      process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
      testInfo.project.name === "chromium"
    ) {
      await page.waitForFunction(() => {
        const el = document.querySelector(".skill-toast");
        return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
      });
      await page.screenshot({
        path: "art/review/m590-skill-learned-burst-1280.jpg",
        type: "jpeg",
        quality: 90,
      });
    }

    if (
      process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
      process.env.CAPTURE_M475_REVIEW === "1"
    ) {
      await page.waitForFunction(() => {
        const el = document.querySelector(".skill-toast");
        return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
      });
      await page.screenshot({
        path: "art/review/m475-skill-toast-tier3-1280.jpg",
        type: "jpeg",
        quality: 90,
      });
    }

    await page.evaluate(() => window.__cloverhollow?.resume());
    await toast.focus();
    await page.keyboard.press("Enter");
    await expect(toast).toBeHidden();

    // 2. Phone touch 874x402: verify clean clearance against .touch-menu & .sticker-dialogue.
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("./classic.html?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await winPlazaBattleToLevel9();

    await expect(toast).toBeVisible();
    await toast.focus();
    await page.keyboard.press("Enter");
    await expect(toast).toHaveClass(/is-tier3/);
    await expect(toast).toHaveAttribute("data-skill-id", "skill:prism-lullaby");
    await expect(toast.locator(".skill-toast-medallion")).toHaveAttribute(
      "data-portrait-loaded",
      "true",
    );

    const phoneBox = await toast.boundingBox();
    if (phoneBox === null) {
      throw new Error("Expected .skill-toast bounding box at 874x402");
    }
    expect(phoneBox.x).toBeGreaterThanOrEqual(0);
    expect(phoneBox.x + phoneBox.width).toBeLessThanOrEqual(874);
    const dialogueBox = await page.locator(".sticker-dialogue").boundingBox();
    if (dialogueBox !== null) {
      expect(
        phoneBox.y + phoneBox.height <= dialogueBox.y,
        ".skill-toast overlaps .sticker-dialogue at 874x402",
      ).toBe(true);
    }

    // Dismiss the overworld level-up dialogue to verify clearance against .touch-menu too.
    if (dialogueBox !== null) {
      await page.locator(".sticker-dialogue").click();
      await expect(page.locator(".touch-menu")).toBeVisible();
    }
    const touchMenuBox = await page.locator(".touch-menu").boundingBox();
    if (touchMenuBox === null) {
      throw new Error("Expected .touch-menu bounding box at 874x402");
    }
    const overlapsMenu =
      phoneBox.x < touchMenuBox.x + touchMenuBox.width &&
      phoneBox.x + phoneBox.width > touchMenuBox.x &&
      phoneBox.y < touchMenuBox.y + touchMenuBox.height &&
      phoneBox.y + phoneBox.height > touchMenuBox.y;
    expect(overlapsMenu, ".skill-toast overlaps .touch-menu at 874x402").toBe(false);

    if (
      process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
      process.env.CAPTURE_M475_REVIEW === "1"
    ) {
      await page.waitForFunction(() => {
        const el = document.querySelector(".skill-toast");
        return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
      });
      await page.screenshot({
        path: "art/review/m475-skill-toast-tier3-874.jpg",
        type: "jpeg",
        quality: 90,
      });
    }

    await toast.focus();
    await page.keyboard.press("Enter");
    await expect(toast).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("@smoke Clover Wake-Up Tea revival cut-in ribbon, REVIVED! popup, and stage VFX", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    const seedKoTeaParty = async (): Promise<void> => {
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
    };

    const runRevivalFlow = async (capturePath: string | null): Promise<void> => {
      await resetPaused(page, "plaza");
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      await seedKoTeaParty();
      await enterFrogBattle(page);
      await advanceUntil(
        page,
        (b) =>
          b?.phase === "command" &&
          b.revealed >= b.message.length &&
          b.allyTarget === undefined &&
          b.treatMenu !== true,
      );
      await step(page, 12);

      // Sue starts visibly fallen; cut-in stays strictly hidden during command phase.
      expect((await renderInfo(page)).battle.partyPoses.sue).toMatch(/^pose_(sit|shock)$/);
      const cutin = page.locator(".battle-cutin-ribbon");
      await expect(cutin).toBeHidden();

      // Open Snack / Treat tray -> select Clover Wake-Up Tea -> confirm fallen Sue.
      await selectCommandSlot(page, 2);
      await tapKey(page, "Enter", 2);
      await expect(page.locator(".battle-treat-tray")).toBeVisible();
      await tapKey(page, "ArrowDown", 2);
      await tapKey(page, "Enter", 2);
      const allyTray = page.locator('[data-ally-target-tray="open"]');
      await expect(allyTray).toBeVisible();
      await expect(allyTray.locator('[data-ally-target="sue"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      // Confirm revival and step into active VFX window [0, 28).
      await tapKey(page, "Enter", 6);
      await expect(
        page.locator(".battle-popups .battle-popup", { hasText: "REVIVED! ★" }),
      ).toBeVisible();
      const afterRevive = await readBattle(page);
      expect(afterRevive?.phase).toBe("result");
      expect(afterRevive?.partyVitals?.sue?.life).toBe(4);
      expect((await renderInfo(page)).battle.partyPoses.sue).not.toMatch(/^pose_(sit|shock)$/);
      const reviveEffects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
      expect(reviveEffects).toContain("ally-revive");

      // Painted emerald-gold Wake-Up Revival cut-in ribbon!
      await expect(cutin).toBeVisible();
      await expect(cutin).toHaveAttribute("data-cutin", "revive:wake-up-tea");
      await expect(cutin).toHaveAttribute("data-cutin-kind", "revive");
      const medallion = cutin.locator(".portrait-medallion");
      await expect(medallion).toHaveAttribute("data-cast", "fae");
      await expect(medallion).toHaveAttribute("data-expression", "happy");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(cutin.locator(".battle-cutin-eyebrow")).toHaveText("☕ WAKE-UP REVIVAL!");
      await expect(cutin.locator(".battle-cutin-title")).toHaveText("Clover Wake-Up Tea!");
      await expect(cutin.locator(".battle-cutin-sub")).toHaveText("Back in the fight!");
      await expect(cutin).toHaveAttribute(
        "aria-label",
        "☕ WAKE-UP REVIVAL! Clover Wake-Up Tea!: Back in the fight!",
      );

      if (capturePath !== null && process.env.CAPTURE_M481_REVIEW === "1") {
        await page.waitForFunction(() => {
          const el = document.querySelector(".battle-cutin-ribbon");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
      }
    };

    try {
      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await runRevivalFlow("art/review/m481-wakeup-revival-1280.jpg");

      // 2. Phone touch 874x402: verify zero HUD overlap or viewport clipping.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await runRevivalFlow("art/review/m481-wakeup-revival-874.jpg");

      const cutinBox = await page.locator(".battle-cutin-ribbon").boundingBox();
      if (cutinBox === null) {
        throw new Error("Expected .battle-cutin-ribbon bounding box at 874x402");
      }
      expect(cutinBox.x).toBeGreaterThanOrEqual(0);
      expect(cutinBox.y).toBeGreaterThanOrEqual(0);
      expect(cutinBox.x + cutinBox.width).toBeLessThanOrEqual(874);
      expect(cutinBox.y + cutinBox.height).toBeLessThanOrEqual(402);

      const dialogueBox = await page.locator(".sticker-dialogue").boundingBox();
      if (dialogueBox !== null) {
        expect(
          cutinBox.y + cutinBox.height <= dialogueBox.y,
          ".battle-cutin-ribbon overlaps .sticker-dialogue at 874x402",
        ).toBe(true);
      }

      const calmBox = await page.locator(".battle-calm").boundingBox();
      if (calmBox !== null) {
        const overlapsCalm =
          cutinBox.x < calmBox.x + calmBox.width &&
          cutinBox.x + cutinBox.width > calmBox.x &&
          cutinBox.y < calmBox.y + calmBox.height &&
          cutinBox.y + cutinBox.height > calmBox.y;
        expect(overlapsCalm, ".battle-cutin-ribbon overlaps .battle-calm").toBe(false);
      }

      const energyBox = await page.locator(".battle-energy").boundingBox();
      if (energyBox !== null) {
        const overlapsEnergy =
          cutinBox.x < energyBox.x + energyBox.width &&
          cutinBox.x + cutinBox.width > energyBox.x &&
          cutinBox.y < energyBox.y + energyBox.height &&
          cutinBox.y + cutinBox.height > energyBox.y;
        expect(overlapsEnergy, ".battle-cutin-ribbon overlaps .battle-energy").toBe(false);
      }

      expect(errors).toEqual([]);
    } finally {
      await page.evaluate(() => window.__cloverhollow?.save.clear());
    }
  });

  test(
    "@smoke Battle Treat Tray actor medallion, revive/fav styling, and live detail footer",
    async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    const seedTreatPouch = async (): Promise<void> => {
      const base = await readState(page);
      const patched = serializeSave({
        ...base,
        snacks: 1,
        stickers: base.stickers.includes("fountain-frog")
          ? base.stickers
          : [...base.stickers, "fountain-frog"],
        treats: { "berry-cone": 2, "wake-up-tea": 1 },
      });
      const imported = await page.evaluate(async (saveJson) => {
        const hook = window.__cloverhollow;
        if (hook?.save.importBackup === undefined) return false;
        return hook.save.importBackup(saveJson);
      }, patched);
      expect(imported).toBe(true);
      await step(page, 2);
    };

    const runTreatTrayFlow = async (
      capturePath: string | null,
      phoneCheck: boolean,
    ): Promise<void> => {
      await resetPaused(page, "plaza");
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      await seedTreatPouch();
      await enterFrogBattle(page);
      await advanceUntil(
        page,
        (b) =>
          b?.phase === "command" &&
          b.revealed >= b.message.length &&
          b.allyTarget === undefined &&
          b.treatMenu !== true,
      );
      await step(page, 4);

      // Open Snack / Treat Tray with real keys.
      await selectCommandSlot(page, 2);
      await tapKey(page, "Enter", 2);
      const tray = page.locator(".battle-treat-tray");
      await expect(tray).toBeVisible();

      // Header shows Fae's circular watercolor medallion + FAE'S TREATS + live stock pill.
      const title = tray.locator(".battle-treat-title");
      const titleText = title.locator(".battle-treat-title-text");
      const stockPill = title.locator('.battle-treat-stock-pill[role="status"]');
      await expect(title).toBeVisible();
      await expect(titleText).toHaveText("FAE'S TREATS");
      await expect(stockPill).toBeVisible();
      await expect(stockPill).toHaveText("🍪 4 Treats");
      await expect(stockPill).toHaveClass(/has-revive/);
      await expect(stockPill).toHaveAttribute(
        "aria-label",
        "4 specialty treats in pack (includes revive tea)",
      );
      await expect(stockPill).toHaveAttribute(
        "title",
        "4 specialty treats in pack (includes revive tea)",
      );
      const medallion = title.locator(".battle-treat-actor-medallion");
      await expect(medallion).toHaveAttribute("aria-hidden", "true");
      await expect(medallion).toHaveAttribute("data-cast", "fae");
      await expect(medallion).toHaveAttribute("data-expression", "happy");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

      // Preserve exact Fav! & Revives badges while applying .is-favourite & .is-revive.
      const berryBtn = tray.locator('[data-treat="berry-cone"]');
      const teaBtn = tray.locator('[data-treat="wake-up-tea"]');
      await expect(berryBtn).toHaveClass(/is-favourite/);
      await expect(berryBtn.locator(".battle-treat-fav")).toHaveText("Fav!");
      await expect(berryBtn).toHaveAttribute(
        "title",
        /^Berry Swirl Cone \(2\) — ♥ Favourite · \+3 leaves/,
      );
      await expect(teaBtn).toHaveClass(/is-revive/);
      await expect(teaBtn.locator(".battle-treat-count")).toHaveText("Revives · ×1");
      await expect(teaBtn).toHaveAttribute(
        "title",
        /^Clover Wake-Up Tea \(3\) — Revives friend · /,
      );
      await expect(tray.locator('[data-treat="back"]')).toHaveAttribute(
        "title",
        "Back to battle commands (Esc)",
      );

      // Detail footer starts on Plain Snack (slot 0), then steps onto Berry Swirl Cone (slot 1).
      const detail = tray.locator(".battle-treat-detail");
      const detailTag = detail.locator(".battle-treat-detail-tag");
      const detailText = detail.locator(".battle-treat-detail-text");
      await expect(detail).toBeVisible();
      await expect(detailTag).toBeHidden();
      await expect(detailText).toHaveText("+2 leaves, +1 MP, +5 calm");

      await tapKey(page, "ArrowDown", 2);
      await expect(berryBtn).toHaveAttribute("aria-selected", "true");
      await expect(detailTag).toBeVisible();
      await expect(detailTag).toHaveClass(/is-fav/);
      await expect(detailTag).toHaveText("♥ Critter Favorite!");
      await expect(detailText).toHaveText("+3 leaves, +2 MP, +50 calm");

      // Step onto Clover Wake-Up Tea (slot 2) -> emerald revive tag & full description!
      await tapKey(page, "ArrowDown", 2);
      await expect(teaBtn).toHaveAttribute("aria-selected", "true");
      await expect(detailTag).toBeVisible();
      await expect(detailTag).toHaveClass(/is-revive/);
      await expect(detailTag).toHaveText("☕ Revives Fallen Friend");
      await expect(detailText).toHaveText("Revives · +4 leaves, +2 MP, +15 calm");

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const trayBox = await tray.boundingBox();
      const titleBox = await title.boundingBox();
      const textBox = await titleText.boundingBox();
      const pillBox = await stockPill.boundingBox();
      const detailBox = await detail.boundingBox();
      if (
        trayBox === null ||
        titleBox === null ||
        textBox === null ||
        pillBox === null ||
        detailBox === null
      ) {
        throw new Error("Expected treat tray/title/pill/detail bounding boxes");
      }
      expect(pillBox.x).toBeGreaterThanOrEqual(textBox.x + textBox.width - 0.5);
      expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(titleBox.x + titleBox.width + 1);
      expect(overlaps(textBox, pillBox)).toBe(false);

      const dialogueBox = await page.locator(".sticker-dialogue").boundingBox();
      if (dialogueBox !== null) {
        expect(overlaps(trayBox, dialogueBox), "treat tray overlaps .sticker-dialogue").toBe(
          false,
        );
      }
      const foesBox = await page.locator(".battle-foes").boundingBox();
      if (foesBox !== null) {
        expect(overlaps(trayBox, foesBox), "treat tray overlaps .battle-foes").toBe(false);
        expect(overlaps(titleBox, foesBox), "treat title overlaps .battle-foes").toBe(false);
      }
      const calmBox = await page.locator(".battle-calm").boundingBox();
      if (calmBox !== null) {
        expect(overlaps(trayBox, calmBox), "treat tray overlaps .battle-calm").toBe(false);
        expect(overlaps(titleBox, calmBox), "treat title overlaps .battle-calm").toBe(false);
      }

      if (phoneCheck) {
        expect(trayBox.x).toBeGreaterThanOrEqual(0);
        expect(trayBox.x + trayBox.width).toBeLessThanOrEqual(874);
        expect(trayBox.y + trayBox.height).toBeLessThanOrEqual(402);
        expect(titleBox.y).toBeGreaterThanOrEqual(0);
        expect(detailBox.y + detailBox.height).toBeLessThanOrEqual(trayBox.y + trayBox.height);

        const overflow = await page.evaluate(() => {
          const el = document.querySelector(".battle-treat-tray");
          return {
            docOverflow: document.documentElement.scrollWidth > 874,
            trayOverflow: el instanceof HTMLElement ? el.scrollWidth > el.clientWidth + 1 : true,
          };
        });
        expect(overflow).toEqual({ docOverflow: false, trayOverflow: false });
      }

      if (
        capturePath !== null &&
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(180);
        await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
      }

      // Step onto Back (slot 3) -> detail footer hides cleanly!
      await tapKey(page, "ArrowDown", 2);
      await expect(tray.locator('[data-treat="back"]')).toHaveAttribute("aria-selected", "true");
      await expect(detail).toBeHidden();
    };

    try {
      // 1. Desktop 1280x720
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await runTreatTrayFlow("art/review/m586-battle-treat-stock-1280.jpg", false);

      // 2. Phone touch 874x402
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await runTreatTrayFlow(null, true);

      expect(errors).toEqual([]);
    } finally {
      await page.evaluate(() => window.__cloverhollow?.save.clear());
    }
  });

  test(
    "@smoke Battle Ally-Target Tray actor medallion, revive highlight, and live status footer",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedAllyTargetParty = async (): Promise<void> => {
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
          st.party = [makeFriend("maddie", 1), makeFriend("sue", 0)];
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
      };

      const runAllyTrayFlow = async (
        capturePath: string | null,
        phoneCheck: boolean,
      ): Promise<void> => {
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await seedAllyTargetParty();
        await enterFrogBattle(page);
        await advanceUntil(
          page,
          (b) =>
            b?.phase === "command" &&
            b.revealed >= b.message.length &&
            b.allyTarget === undefined &&
            b.treatMenu !== true,
        );
        await step(page, 6);

        // Open Snack -> select Clover Wake-Up Tea -> opens Choose Party Target Tray on fallen Sue!
        await selectCommandSlot(page, 2);
        await tapKey(page, "Enter", 2);
        await expect(page.locator(".battle-treat-tray")).toBeVisible();
        await tapKey(page, "ArrowDown", 2);
        await tapKey(page, "Enter", 2);

        const allyTray = page.locator('[data-ally-target-tray="open"]');
        await expect(allyTray).toBeVisible();

        // Acting friend circular watercolor medallion header + live party triage pill.
        const title = allyTray.locator(".battle-ally-target-title");
        const titleText = title.locator(".battle-ally-title-text");
        const triagePill = title.locator('.battle-ally-triage-pill[role="status"]');
        await expect(title).toBeVisible();
        await expect(titleText).toHaveText("FAE · PICK ALLY");
        await expect(triagePill).toBeVisible();
        await expect(triagePill).toHaveText("☕ 1 Resting");
        await expect(triagePill).toHaveClass(/is-revive/);
        await expect(triagePill).toHaveAttribute(
          "aria-label",
          "1 resting friend need revival",
        );
        await expect(triagePill).toHaveAttribute("title", "1 resting friend need revival");
        const medallion = title.locator(".battle-ally-actor-medallion");
        await expect(medallion).toHaveAttribute("aria-hidden", "true");
        await expect(medallion).toHaveAttribute("data-cast", "fae");
        await expect(medallion).toHaveAttribute("data-expression", "happy");
        await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

        // Inline 4px ARIA 1.2 HP progressbars on party rows (hidden on All Party & Back).
        const faeBar = allyTray.locator(
          '[data-ally-target="fae"] .battle-ally-hp-bar[role="progressbar"]',
        );
        const maddieBar = allyTray.locator(
          '[data-ally-target="maddie"] .battle-ally-hp-bar[role="progressbar"]',
        );
        const sueBar = allyTray.locator(
          '[data-ally-target="sue"] .battle-ally-hp-bar[role="progressbar"]',
        );
        await expect(faeBar).toBeVisible();
        await expect(faeBar).not.toHaveClass(/is-low/);
        await expect(faeBar).toHaveAttribute("aria-valuetext", /^\d+\/\d+ HP$/);
        await expect(maddieBar).toBeVisible();
        await expect(maddieBar).toHaveClass(/is-low/);
        await expect(maddieBar).not.toHaveClass(/is-resting/);
        await expect(maddieBar).toHaveAttribute("aria-valuenow", "1");
        await expect(maddieBar).toHaveAttribute("aria-valuetext", /^1\/\d+ HP$/);
        await expect(sueBar).toBeVisible();
        await expect(sueBar).toHaveClass(/is-low/);
        await expect(sueBar).toHaveClass(/is-resting/);
        await expect(sueBar).toHaveAttribute("aria-valuenow", "0");
        await expect(sueBar).toHaveAttribute("aria-valuetext", "0/1 HP");
        await expect(
          allyTray.locator('[data-ally-target="all"] .battle-ally-hp-bar'),
        ).toBeHidden();
        await expect(
          allyTray.locator('[data-ally-target="back"] .battle-ally-hp-bar'),
        ).toBeHidden();

        // Fallen Sue is selected by default with emerald .is-revive-target and Ready to Revive!
        const sueBtn = allyTray.locator('[data-ally-target="sue"]');
        await expect(sueBtn).toHaveAttribute("aria-selected", "true");
        await expect(sueBtn).toHaveClass(/is-revive-target/);
        await expect(sueBtn).toHaveAttribute(
          "title",
          /^Sue \(2\) — Resting · Revives/,
        );
        await expect(allyTray.locator('[data-ally-target="fae"]')).toHaveAttribute(
          "title",
          /^Fae \(1\) — HP \d+\/\d+/,
        );
        await expect(allyTray.locator('[data-ally-target="back"]')).toHaveAttribute(
          "title",
          "Back (Esc)",
        );
        const detail = allyTray.locator(".battle-ally-detail");
        const detailTag = detail.locator(".battle-ally-detail-tag");
        const detailText = detail.locator(".battle-ally-detail-text");
        await expect(detail).toBeVisible();
        await expect(detailTag).toHaveClass(/is-revive/);
        await expect(detailTag).toHaveText("☕ Ready to Revive!");
        await expect(detailText).toHaveText("Brings Sue right back into the fight!");

        const overlaps = (
          a: { x: number; y: number; width: number; height: number },
          b: { x: number; y: number; width: number; height: number },
        ): boolean =>
          a.x < b.x + b.width &&
          a.x + a.width > b.x &&
          a.y < b.y + b.height &&
          a.y + a.height > b.y;

        const trayBox = await allyTray.boundingBox();
        const titleBox = await title.boundingBox();
        const textBox = await titleText.boundingBox();
        const pillBox = await triagePill.boundingBox();
        const detailBox = await detail.boundingBox();
        if (
          trayBox === null ||
          titleBox === null ||
          textBox === null ||
          pillBox === null ||
          detailBox === null
        ) {
          throw new Error("Expected ally tray/title/pill/detail bounding boxes");
        }
        expect(pillBox.x).toBeGreaterThanOrEqual(textBox.x + textBox.width - 0.5);
        expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(titleBox.x + titleBox.width + 1);
        expect(overlaps(textBox, pillBox)).toBe(false);

        const dialogueBox = await page.locator(".sticker-dialogue").boundingBox();
        if (dialogueBox !== null) {
          expect(overlaps(trayBox, dialogueBox), "ally tray overlaps .sticker-dialogue").toBe(
            false,
          );
        }
        const foesBox = await page.locator(".battle-foes").boundingBox();
        if (foesBox !== null) {
          expect(overlaps(trayBox, foesBox), "ally tray overlaps .battle-foes").toBe(false);
          expect(overlaps(titleBox, foesBox), "ally title overlaps .battle-foes").toBe(false);
        }
        const calmBox = await page.locator(".battle-calm").boundingBox();
        if (calmBox !== null) {
          expect(overlaps(trayBox, calmBox), "ally tray overlaps .battle-calm").toBe(false);
          expect(overlaps(titleBox, calmBox), "ally title overlaps .battle-calm").toBe(false);
        }

        if (phoneCheck) {
          expect(trayBox.x).toBeGreaterThanOrEqual(0);
          expect(trayBox.x + trayBox.width).toBeLessThanOrEqual(874);
          expect(trayBox.y + trayBox.height).toBeLessThanOrEqual(402);
          expect(titleBox.y).toBeGreaterThanOrEqual(0);
          expect(detailBox.y + detailBox.height).toBeLessThanOrEqual(
            trayBox.y + trayBox.height,
          );

          const overflow = await page.evaluate(() => {
            const el = document.querySelector(".battle-ally-target-tray");
            return {
              docOverflow: document.documentElement.scrollWidth > 874,
              trayOverflow: el instanceof HTMLElement ? el.scrollWidth > el.clientWidth + 1 : true,
            };
          });
          expect(overflow).toEqual({ docOverflow: false, trayOverflow: false });
        }

        if (
          capturePath !== null &&
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(180);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        // Step up onto healthy Fae -> ♥ Ready, then down across Sue onto low-HP Maddie -> ! Low HP!
        await tapKey(page, "ArrowUp", 2);
        await expect(allyTray.locator('[data-ally-target="fae"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(detailTag).toHaveClass(/is-ready/);
        await expect(detailTag).toHaveText("♥ Ready");
        await expect(detailText).toContainText("Helps Fae");

        await tapKey(page, "ArrowDown", 2);
        await tapKey(page, "ArrowDown", 2);
        await expect(allyTray.locator('[data-ally-target="maddie"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(detailTag).toHaveClass(/is-low/);
        await expect(detailTag).toHaveText("! Low HP");
        await expect(detailText).toContainText("Maddie needs a boost");

        // Step down onto All Party -> ♥ Full Party, then Back -> hidden!
        await tapKey(page, "ArrowDown", 2);
        await expect(allyTray.locator('[data-ally-target="all"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(detailTag).toHaveClass(/is-all/);
        await expect(detailTag).toHaveText("♥ Full Party");
        await expect(detailText).toContainText("Shares care with all active friends");

        await tapKey(page, "ArrowDown", 2);
        await expect(allyTray.locator('[data-ally-target="back"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(detail).toBeHidden();
      };

      try {
        // 1. Desktop 1280x720
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await runAllyTrayFlow("art/review/m586-battle-ally-triage-1280.jpg", false);

        // 2. Phone touch 874x402
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await runAllyTrayFlow("art/review/m586-battle-ally-triage-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Dream Memory Shrine quick filter bar (F/Shift+F) and live 0..48 star mastery meter",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const seedShrineMastery = async (): Promise<void> => {
        const base = await readState(page);
        const patched = serializeSave({
          ...base,
          encore: {
            bosses: {
              "arcade-keeper": {
                clears: 2,
                bestStars: 3,
                modifiersCleared: ["brisk-breeze", "windup-surge", "pure-heart"],
              },
              lifeguard: {
                clears: 1,
                bestStars: 2,
                modifiersCleared: ["brisk-breeze", "pure-heart"],
              },
              gull: {
                clears: 1,
                bestStars: 1,
                modifiersCleared: ["brisk-breeze"],
              },
            },
            trophies: ["pip-star-token", "coral-shell-whistle", "gull-weathervane"],
          },
        });
        const imported = await page.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(imported).toBe(true);
        await step(page, 2);
      };

      try {
        // 1. Desktop 1280x720: filter pills, mastery progressbar, F/Shift+F/Ctrl+F, and click.
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "festival");
        await seedShrineMastery();
        await walkToShrine(page);
        await openShrineByDialogue(page);

        const shrine = page.locator(".encore-shrine");
        await expect(shrine).toBeVisible();
        const toolbar = shrine.locator(".encore-roster-toolbar");
        await expect(toolbar).toBeVisible();

        const allPill = toolbar.locator('[data-encore-filter="all"]');
        const toMasterPill = toolbar.locator('[data-encore-filter="to-master"]');
        const masteredPill = toolbar.locator('[data-encore-filter="mastered"]');
        const meter = toolbar.locator(".encore-mastery-meter");

        await expect(allPill).toHaveText("All · 16");
        await expect(allPill).toHaveAttribute("aria-pressed", "true");
        await expect(toMasterPill).toHaveText("To Master · 15");
        await expect(toMasterPill).toHaveAttribute("aria-pressed", "false");
        await expect(masteredPill).toHaveText("★★★ · 1");
        await expect(masteredPill).toHaveAttribute("aria-pressed", "false");
        await expect(meter).toHaveAttribute("role", "progressbar");
        await expect(meter).toHaveAttribute("aria-valuemin", "0");
        await expect(meter).toHaveAttribute("aria-valuenow", "6");
        await expect(meter).toHaveAttribute("aria-valuemax", "48");
        await expect(meter).toHaveAttribute("aria-valuetext", "6 of 48 stars (13%)");
        await expect(meter).toHaveAttribute(
          "aria-label",
          "Dream Memory Shrine mastery: 6 of 48 stars earned",
        );
        await expect(meter).toHaveAttribute(
          "title",
          "Dream Memory Shrine mastery: 6 of 48 stars (13%)",
        );
        await expect(meter.locator(".encore-mastery-label")).toHaveText("6/48 ★ · 13%");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(16);

        // Milestone 563 / 645: Clubhouse Shelf ARIA 1.2 progressbar & Boss/Mod/Pip/Launch tooltips.
        const shelfPips = shrine.locator('.encore-shelf-pips[role="progressbar"]');
        await expect(shelfPips).toHaveAttribute("aria-valuemin", "0");
        await expect(shelfPips).toHaveAttribute("aria-valuemax", "16");
        await expect(shelfPips).toHaveAttribute("aria-valuenow", "3");
        await expect(shelfPips).toHaveAttribute("aria-valuetext", "3 of 16 Clubhouse trophies");
        await expect(shelfPips).toHaveAttribute(
          "aria-label",
          "Clubhouse trophies earned: 3 of 16",
        );
        await expect(shelfPips).toHaveAttribute(
          "title",
          "Clubhouse Shelf: 3/16 trophies earned",
        );
        await expect(shrine.locator(".encore-shelf-pip[title]")).toHaveCount(16);
        await expect(shrine.locator(".encore-shelf-pip.is-earned")).toHaveCount(3);
        await expect(shrine.locator(".encore-shelf-pip.is-earned").first()).toHaveAttribute(
          "title",
          /— .+ \([1-3]\/3 ★\)$/,
        );
        await expect(shrine.locator(".encore-boss-card[title]")).toHaveCount(16);
        await expect(shrine.locator('[data-encore-boss="arcade-keeper"]')).toHaveAttribute(
          "title",
          /Mr\. Pip.*3\/3 ★/,
        );
        await expect(shrine.locator(".encore-mod-pill[title]")).toHaveCount(3);
        await expect(shrine.locator('[data-encore-modifier="brisk-breeze"]')).toHaveAttribute(
          "title",
          /^Brisk Breeze \(1\):/,
        );
        await expect(shrine.locator(".encore-launch[title]")).toHaveAttribute(
          "title",
          /^Start .* rematch \(\+\d+ coins · Cozy\) \(Enter\)$/,
        );

        if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
          await page.waitForTimeout(180);
          await page.screenshot({
            path: "art/review/m494-encore-shrine-filters-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Press F -> To Master (excludes 3-star arcade-keeper).
        await page.keyboard.press("KeyF");
        await expect(toMasterPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(15);
        await expect(shrine.locator('[data-encore-boss="arcade-keeper"]')).toHaveCount(0);

        // Press F again -> ★★★ Mastered (strictly arcade-keeper).
        await page.keyboard.press("KeyF");
        await expect(masteredPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(1);
        await expect(shrine.locator('[data-encore-boss="arcade-keeper"]')).toBeVisible();

        // Milestone 567: Interactive 16-Boss Clubhouse Shelf Jump-Bar (Desktop 1280x720).
        const shelfButtons = shrine.locator(
          'button.encore-shelf-pip[type="button"][data-shelf-boss]',
        );
        await expect(shelfButtons).toHaveCount(16);
        const pipPip = shrine.locator('button.encore-shelf-pip[data-shelf-boss="arcade-keeper"]');
        const stagPip = shrine.locator('button.encore-shelf-pip[data-shelf-boss="dream-stag"]');
        await expect(pipPip).toHaveClass(/is-selected/);
        await expect(pipPip).toHaveAttribute("aria-pressed", "true");
        await stagPip.click();
        await expect(allPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(16);
        await expect(shrine.locator('[data-encore-boss="dream-stag"]')).toHaveClass(/is-selected/);
        await expect(shrine.locator('[data-encore-boss="dream-stag"]')).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await expect(stagPip).toHaveClass(/is-selected/);
        await expect(stagPip).toHaveAttribute("aria-pressed", "true");
        await expect(pipPip).toHaveAttribute("aria-pressed", "false");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Dreamweaver Stag");
        await expect(shrine.locator(".encore-launch[title]")).toHaveAttribute(
          "title",
          /^Start Dreamweaver Stag rematch/,
        );
        const desktopShelfOverflow = await page.evaluate(() => {
          const pane = document.querySelector(".encore-roster-pane");
          const shelf = document.querySelector(".encore-shelf-bar");
          return {
            paneOverflow:
              pane instanceof HTMLElement ? pane.scrollWidth > pane.clientWidth + 1 : true,
            shelfOverflow:
              shelf instanceof HTMLElement ? shelf.scrollWidth > shelf.clientWidth + 1 : true,
          };
        });
        expect(desktopShelfOverflow).toEqual({ paneOverflow: false, shelfOverflow: false });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(180);
          await page.screenshot({
            path: "art/review/m567-encore-shelf-jump-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Restore ★★★ Mastered before continuing Shift+F / Ctrl+F checks.
        await masteredPill.click();
        await expect(masteredPill).toHaveAttribute("aria-pressed", "true");

        // Press Shift+F -> steps back to To Master; Ctrl+F is ignored!
        await page.keyboard.press("Shift+KeyF");
        await expect(toMasterPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(15);

        await page.keyboard.press("Control+KeyF");
        await expect(toMasterPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(15);

        // Click All · 16 -> restores all 16 bosses & verify roving ArrowRight inside filter group.
        await allPill.click();
        await expect(allPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(16);

        await allPill.focus();
        await page.keyboard.press("ArrowRight");
        await expect(toMasterPill).toBeFocused();

        await page.keyboard.press("Escape");
        await expect(shrine).toBeHidden();

        // 2. Phone touch 874x402: verify >= 44px touch filter pills & zero horizontal overflow.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "festival");
        await seedShrineMastery();
        await walkToShrine(page);
        await openShrineByDialogue(page);

        await expect(shrine).toBeVisible();
        await expect(toolbar).toBeVisible();
        for (const id of ["all", "to-master", "mastered"] as const) {
          const box = await toolbar.locator(`[data-encore-filter="${id}"]`).boundingBox();
          if (box === null) throw new Error(`Missing bounding box for filter ${id} at 874x402`);
          expect(box.height, `touch height for ${id}`).toBeGreaterThanOrEqual(44);
          expect(box.width, `touch width for ${id}`).toBeGreaterThanOrEqual(44);
        }
        const overflow = await page.evaluate(() => {
          const pane = document.querySelector(".encore-roster-pane");
          const bar = document.querySelector(".encore-roster-toolbar");
          return {
            docOverflow: document.documentElement.scrollWidth > 874,
            paneOverflow:
              pane instanceof HTMLElement ? pane.scrollWidth > pane.clientWidth + 1 : true,
            barOverflow:
              bar instanceof HTMLElement ? bar.scrollWidth > bar.clientWidth + 1 : true,
          };
        });
        expect(overflow).toEqual({ docOverflow: false, paneOverflow: false, barOverflow: false });

        if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
          await page.waitForTimeout(180);
          await page.screenshot({
            path: "art/review/m494-encore-shrine-filters-874.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        await toolbar.locator('[data-encore-filter="mastered"]').click();
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(1);
        await expect(shrine.locator('[data-encore-boss="arcade-keeper"]')).toBeVisible();

        // Milestone 567: Phone touch 874x402 Clubhouse Shelf jump resets filter, zero overflow.
        const phoneStagPip = shrine.locator(
          'button.encore-shelf-pip[data-shelf-boss="dream-stag"]',
        );
        await phoneStagPip.click();
        await expect(allPill).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator("[data-encore-boss]")).toHaveCount(16);
        await expect(shrine.locator('[data-encore-boss="dream-stag"]')).toHaveClass(/is-selected/);
        await expect(phoneStagPip).toHaveClass(/is-selected/);
        await expect(phoneStagPip).toHaveAttribute("aria-pressed", "true");
        await expect(shrine.locator(".encore-spotlight-title")).toHaveText("Dreamweaver Stag");

        const phoneShelfOverflow = await page.evaluate(() => {
          const pane = document.querySelector(".encore-roster-pane");
          const shelf = document.querySelector(".encore-shelf-bar");
          const pips = document.querySelector(".encore-shelf-pips");
          return {
            docOverflow: document.documentElement.scrollWidth > 874,
            paneOverflow:
              pane instanceof HTMLElement ? pane.scrollWidth > pane.clientWidth + 1 : true,
            shelfOverflow:
              shelf instanceof HTMLElement ? shelf.scrollWidth > shelf.clientWidth + 1 : true,
            pipsOverflow:
              pips instanceof HTMLElement ? pips.scrollWidth > pips.clientWidth + 1 : true,
          };
        });
        expect(phoneShelfOverflow).toEqual({
          docOverflow: false,
          paneOverflow: false,
          shelfOverflow: false,
          pipsOverflow: false,
        });

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await shrine.locator(".encore-shelf-bar").scrollIntoViewIfNeeded();
          await page.waitForTimeout(180);
          await page.screenshot({
            path: "art/review/m567-encore-shelf-jump-874.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Live Dream Encore Star-Challenge Battle HUD Pill (1280x720 + 874x402 phone touch)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const launchMrPipThreeStarEncore = async (): Promise<void> => {
        await resetPaused(page, "festival");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        const base = await readState(page);
        const patched = serializeSave({
          ...base,
          encore: { bosses: {}, trophies: [] },
        });
        const imported = await page.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(imported).toBe(true);
        await step(page, 2);

        await walkToShrine(page);
        await openShrineByDialogue(page);
        const shrine = page.locator(".encore-shrine");
        await expect(shrine).toBeVisible();

        // Enable all 3 Star Challenges for a 3-Star rematch against Mr. Pip (trophy unowned).
        await page.keyboard.press("Digit1");
        await page.keyboard.press("Digit2");
        await page.keyboard.press("Digit3");
        await page.locator('[data-encore-boss="arcade-keeper"]').click();
        await page.locator(".encore-launch").click();
        await expect(shrine).toBeHidden();
        await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);

        await advanceUntil(
          page,
          (b) => b?.phase === "command" && b.revealed >= b.message.length,
        );
        await step(page, 4);
      };

      const verifyEncorePill = async (
        width: number,
        height: number,
        capturePath: string,
        auraCapturePath: string,
        checkTouchMenu: boolean,
      ): Promise<void> => {
        const pill = page.locator(".battle-encore-pill");
        await expect(pill).toBeVisible();
        await expect(pill).toHaveAttribute("role", "status");
        await expect(pill).toHaveAttribute("aria-live", "polite");
        await expect(pill).toHaveAttribute("aria-atomic", "true");
        await expect(pill).toHaveAttribute("data-stars", "3");
        await expect(pill).toHaveAttribute("title", /Dream Encore 3-Star Challenge/);
        const encoreRank = pill.locator(".battle-encore-rank");
        await expect(encoreRank).toHaveText("★★★");
        await expect(encoreRank).toHaveAttribute("role", "progressbar");
        await expect(encoreRank).toHaveAttribute("aria-valuemin", "0");
        await expect(encoreRank).toHaveAttribute("aria-valuemax", "3");
        await expect(encoreRank).toHaveAttribute("aria-valuenow", "3");
        await expect(encoreRank).toHaveAttribute("aria-valuetext", "3/3 stars");
        await expect(encoreRank).toHaveAttribute(
          "aria-label",
          "Dream Encore challenge rank: 3 of 3 stars",
        );
        await expect(pill.locator(".battle-encore-tag")).toHaveText("ENCORE");
        await expect(pill.locator('[data-encore-mod="brisk-breeze"]')).toHaveText("⚡ Brisk");
        await expect(pill.locator('[data-encore-mod="windup-surge"]')).toHaveText("✦ Surge");
        await expect(pill.locator('[data-encore-mod="pure-heart"]')).toHaveText("♥ Pure Heart");
        await expect(pill.locator('[data-encore-mod="brisk-breeze"]')).toHaveAttribute(
          "title",
          /Brisk Breeze:/,
        );
        await expect(pill.locator('[data-encore-mod="pure-heart"]')).toHaveAttribute(
          "aria-label",
          /Pure Heart:/,
        );
        await expect(pill.locator(".battle-encore-coins")).toHaveText("+45c");
        await expect(pill.locator(".battle-encore-coins")).toHaveAttribute(
          "title",
          "+45 bonus coins on victory",
        );
        await expect(pill.locator(".battle-encore-trophy")).toHaveText("🏆 Trophy");
        await expect(pill.locator(".battle-encore-trophy")).toHaveAttribute(
          "title",
          "Win this Dream Encore rematch to earn the Clubhouse Trophy!",
        );
        await expect(page.locator(".encore-battle-banner")).toBeHidden();

        // 3★ Grand Encore Starlight Aura renders >= 9 Pixi battle VFX particles in Phase-1 command.
        const battleInfo = (await renderInfo(page)).battle;
        expect(battleInfo.vfxCount).toBeGreaterThanOrEqual(9);

        const pillBox = await pill.boundingBox();
        if (pillBox === null) {
          throw new Error(`Expected .battle-encore-pill bounding box at ${width}x${height}`);
        }
        expect(pillBox.x).toBeGreaterThanOrEqual(0);
        expect(pillBox.y).toBeGreaterThanOrEqual(0);
        expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(width);
        expect(pillBox.y + pillBox.height).toBeLessThanOrEqual(height);

        const hudSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-calm",
          ".battle-commands",
          ".battle-windup",
          ".battle-feeling",
          ...(checkTouchMenu ? [".touch-menu"] : []),
        ];
        for (const selector of hudSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(pillBox, box),
              `.battle-encore-pill overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }

        if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
          await page.waitForFunction(() => {
            const el = document.querySelector(".battle-encore-pill");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
          });
          if (process.env.CAPTURE_M558_REVIEW === "1") {
            if (testInfo.project.name === "chromium") {
              await page.screenshot({ path: auraCapturePath, type: "jpeg", quality: 90 });
            }
          } else {
            await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
          }
        }
      };

      try {
        // 1. Desktop 1280x720 + Field Guide Peek (I) defensive hiding & clean restore.
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await launchMrPipThreeStarEncore();
        await verifyEncorePill(
          1280,
          720,
          "art/review/m521-battle-encore-pill-1280.jpg",
          "art/review/m558-encore-stage-aura-1280.jpg",
          false,
        );

        await page.keyboard.press("KeyI");
        const peekCard = page.locator(".battle-peek-card");
        await expect(peekCard).toBeVisible();
        await expect(page.locator(".battle-encore-pill")).toBeHidden();
        const peekEncoreRow = peekCard.locator(".battle-peek-row.is-encore");
        await expect(peekEncoreRow).toBeVisible();
        await expect(peekEncoreRow.locator(".battle-peek-label")).toHaveText("ENCORE");
        const peekEncoreText = peekEncoreRow.locator(".battle-peek-encore-text");
        await expect(peekEncoreText).toContainText("★★★");
        await expect(peekEncoreText).toContainText("Brisk Breeze");
        await expect(peekEncoreText).toContainText("Wind-Up Surge");
        await expect(peekEncoreText).toContainText("Pure Heart");
        await expect(peekEncoreText).toContainText("+45 Coins");
        await expect(peekEncoreText).toContainText("🏆 New Trophy");
        const peekBox = await peekCard.boundingBox();
        const dlgBox = await page.locator(".sticker-dialogue").boundingBox();
        const encoreRowBox = await peekEncoreRow.boundingBox();
        if (peekBox === null || dlgBox === null || encoreRowBox === null) {
          throw new Error("Expected peek card, dialogue, and ENCORE row bounding boxes");
        }
        expect(encoreRowBox.x).toBeGreaterThanOrEqual(peekBox.x);
        expect(encoreRowBox.y).toBeGreaterThanOrEqual(peekBox.y);
        expect(encoreRowBox.x + encoreRowBox.width).toBeLessThanOrEqual(
          peekBox.x + peekBox.width + 1,
        );
        expect(encoreRowBox.y + encoreRowBox.height).toBeLessThanOrEqual(
          peekBox.y + peekBox.height + 1,
        );
        expect(overlaps(peekBox, dlgBox), "Peek card overlaps dialogue at 1280x720").toBe(false);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          process.env.CAPTURE_M558_REVIEW !== "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m523-battle-peek-encore-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
        await page.keyboard.press("Escape");
        await expect(peekCard).toBeHidden();
        await expect(page.locator(".battle-encore-pill")).toBeVisible();

        // 2. Phone touch 874x402: verify zero overlap and zero horizontal overflow.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await launchMrPipThreeStarEncore();
        await verifyEncorePill(
          874,
          402,
          "art/review/m521-battle-encore-pill-874.jpg",
          "art/review/m558-encore-stage-aura-874.jpg",
          true,
        );
        const docOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > 874,
        );
        expect(docOverflow).toBe(false);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Battle TOGETHER! active-party medallion stack, Sparkle ARIA progressbar & assist copy",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const verifyTogetherFlow = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "bay-duo", 25);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

        // 1. Assist button descriptive tooltips & ARIA labels on Turn 1.
        const lassoBtn = page.locator(".battle-lasso-btn");
        const fluteBtn = page.locator(".battle-flute-btn");
        await expect(lassoBtn).toBeVisible();
        await expect(fluteBtn).toBeVisible();
        await expect(lassoBtn).toHaveAttribute(
          "aria-label",
          /Rainbow Lasso Snag · Bonus Calm & Tangled/,
        );
        await expect(lassoBtn).toHaveAttribute(
          "title",
          /Rainbow Lasso Snag · Bonus Calm & Tangled \(R\)/,
        );
        await expect(fluteBtn).toHaveAttribute(
          "aria-label",
          /Harmony Flute Chime · Bonus Calm & Sparkle/,
        );
        await expect(fluteBtn).toHaveAttribute(
          "title",
          /Harmony Flute Chime · Bonus Calm & Sparkle \(F\)/,
        );

        // 2. Charge Sparkle to 1..2 -> W3C ARIA 1.2 role="progressbar" meter.
        await tapKey(page, "Enter");
        const sparklePill = page.locator(".battle-sparkle-pill");
        await expect(sparklePill).toBeVisible();
        await expect(sparklePill).toHaveAttribute("role", "progressbar");
        await expect(sparklePill).toHaveAttribute("aria-valuemin", "0");
        await expect(sparklePill).toHaveAttribute("aria-valuemax", "3");
        await expect(sparklePill).toHaveAttribute("aria-valuenow", "1");
        await expect(sparklePill).toHaveAttribute("aria-valuetext", "1 of 3 Sparkle stars");
        await expect(sparklePill).toHaveAttribute("aria-label", "Sparkle 1 of 3");

        // 3. Fill Sparkle to 3/3 in command phase -> TOGETHER! quad harmony medallion stack!
        await advanceUntil(
          page,
          (b) => b?.sparkle === 3 && b.phase === "command" && b.revealed >= b.message.length,
          160,
        );
        await step(page, 4);

        await expect(sparklePill).toBeHidden();
        const togetherBtn = page.locator(".battle-together-btn");
        await expect(togetherBtn).toBeVisible();
        await expect(togetherBtn).toHaveClass(/is-synergy-ready/);
        await expect(togetherBtn).toHaveClass(/is-quad-harmony/);
        await expect(togetherBtn).toHaveAttribute("data-together-cast", "fae,maddie,sue,jordan");
        await expect(togetherBtn).toHaveAttribute(
          "aria-label",
          "Together! · Cloverhollow Harmony",
        );
        await expect(togetherBtn).toHaveAttribute(
          "title",
          "Together! · Cloverhollow Harmony (X)",
        );

        const medallions = togetherBtn.locator(".battle-together-stack .portrait-medallion");
        await expect(medallions).toHaveCount(4);
        const expectedCast = ["fae", "maddie", "sue", "jordan"] as const;
        for (let i = 0; i < expectedCast.length; i += 1) {
          const item = medallions.nth(i);
          await expect(item).toHaveAttribute("data-cast", expectedCast[i]!);
          await expect(item).toHaveAttribute("data-expression", "happy");
          await expect(item).toHaveAttribute("data-portrait-loaded", "true");
        }

        const btnBox = await togetherBtn.boundingBox();
        if (btnBox === null) {
          throw new Error(`Expected .battle-together-btn bounding box at ${width}x${height}`);
        }
        expect(btnBox.height).toBeGreaterThanOrEqual(44);
        expect(btnBox.x).toBeGreaterThanOrEqual(0);
        expect(btnBox.y).toBeGreaterThanOrEqual(0);
        expect(btnBox.x + btnBox.width).toBeLessThanOrEqual(width);
        expect(btnBox.y + btnBox.height).toBeLessThanOrEqual(height);

        for (let i = 0; i < 4; i += 1) {
          const medBox = await medallions.nth(i).boundingBox();
          if (medBox === null) {
            throw new Error(`Expected medallion ${i} bounding box at ${width}x${height}`);
          }
          expect(medBox.x).toBeGreaterThanOrEqual(btnBox.x - 1);
          expect(medBox.y).toBeGreaterThanOrEqual(btnBox.y - 1);
          expect(medBox.x + medBox.width).toBeLessThanOrEqual(btnBox.x + btnBox.width + 1);
          expect(medBox.y + medBox.height).toBeLessThanOrEqual(btnBox.y + btnBox.height + 1);
        }

        const hudSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-pins-strip",
          ".battle-commands",
          ".battle-foes",
          ".battle-calm",
          ".sticker-dialogue",
          ...(checkTouch ? [".touch-menu"] : []),
        ];
        for (const selector of hudSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(btnBox, box),
              `.battle-together-btn overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }

        if (checkTouch) {
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await step(page, 48);
          await page.waitForTimeout(180);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }
      };

      try {
        // 1. Desktop 1280x720
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyTogetherFlow(
          1280,
          720,
          "art/review/m544-battle-together-medallions-1280.jpg",
          false,
        );

        // 2. Phone touch 874x402
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyTogetherFlow(
          874,
          402,
          "art/review/m544-battle-together-medallions-874.jpg",
          true,
        );

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Multi-foe formation target badge, live fizz percent & Tab target switching",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay-duo", 25);
      await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

      const plates = page.locator(".battle-foe-plate");
      await expect(plates).toHaveCount(2);
      const first = plates.nth(0);
      const second = plates.nth(1);

      // Targeted 1st foe displays ▶ badge, 100% fizz, and Tab-switch tooltip.
      await expect(first).toHaveClass(/is-targeted/);
      await expect(first.locator(".battle-foe-target-badge")).toBeVisible();
      await expect(first.locator(".battle-foe-target-badge")).toHaveText("▶");
      await expect(first.locator(".battle-foe-pct")).toBeVisible();
      await expect(first.locator(".battle-foe-pct")).toHaveText("100%");
      await expect(first).toHaveAttribute(
        "title",
        /^Targeted: .+ \(100% fizz · Tab to switch\)$/,
      );
      await expect(first.locator(".battle-foe-track")).toHaveAttribute(
        "aria-valuetext",
        "100% fizz",
      );

      // Untargeted 2nd foe hides ▶ badge, displays 100% fizz, and Click/Tab tooltip.
      await expect(second).not.toHaveClass(/is-targeted/);
      await expect(second.locator(".battle-foe-target-badge")).toBeHidden();
      await expect(second.locator(".battle-foe-pct")).toBeVisible();
      await expect(second.locator(".battle-foe-pct")).toHaveText("100%");
      await expect(second).toHaveAttribute(
        "title",
        /^Target .+ \(100% fizz · Click or Tab\)$/,
      );
      await expect(second.locator(".battle-foe-track")).toHaveAttribute(
        "aria-valuetext",
        "100% fizz",
      );

      // Real Tab press shifts ▶ golden badge & targeted state cleanly to 2nd foe.
      await page.keyboard.press("Tab");
      await step(page, 2);
      expect((await readBattle(page))?.targetIndex).toBe(1);
      await expect(second).toHaveClass(/is-targeted/);
      await expect(second.locator(".battle-foe-target-badge")).toBeVisible();
      await expect(second.locator(".battle-foe-target-badge")).toHaveText("▶");
      await expect(second).toHaveAttribute(
        "title",
        /^Targeted: .+ \(100% fizz · Tab to switch\)$/,
      );
      await expect(first).not.toHaveClass(/is-targeted/);
      await expect(first.locator(".battle-foe-target-badge")).toBeHidden();

      // Shift+Tab cycles cleanly back to 1st foe.
      await page.keyboard.press("Shift+Tab");
      await step(page, 2);
      expect((await readBattle(page))?.targetIndex).toBe(0);
      await expect(first).toHaveClass(/is-targeted/);
      await expect(first.locator(".battle-foe-target-badge")).toBeVisible();

      // Land a Soothe hit on 1st foe and verify live fizz % drops below 100%.
      await tapKey(page, "Enter");
      await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
      const droppedText = (await first.locator(".battle-foe-pct").textContent()) ?? "";
      const droppedPct = Number.parseInt(droppedText, 10);
      expect(droppedPct).toBeGreaterThanOrEqual(0);
      expect(droppedPct).toBeLessThan(100);
      await expect(first.locator(".battle-foe-track")).toHaveAttribute(
        "aria-valuetext",
        `${droppedPct}% fizz`,
      );
      await expect(first.locator(".battle-foe-pct")).toHaveText(`${droppedPct}%`);
      await expect(first).toHaveAttribute(
        "title",
        new RegExp(`^Targeted: .+ \\(${droppedPct}% fizz · Tab to switch\\)$`),
      );

      // Verify plates, ▶ badges, and % chips fit cleanly inside bounds.
      for (const idx of [0, 1] as const) {
        const plateBox = await plates.nth(idx).boundingBox();
        const pctBox = await plates.nth(idx).locator(".battle-foe-pct").boundingBox();
        if (plateBox === null || pctBox === null) {
          throw new Error(`Expected bounding boxes for foe plate ${idx}`);
        }
        expect(plateBox.x).toBeGreaterThanOrEqual(0);
        expect(plateBox.x + plateBox.width).toBeLessThanOrEqual(1280);
        expect(pctBox.x + pctBox.width).toBeLessThanOrEqual(plateBox.x + plateBox.width + 1);
      }

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await step(page, 8);
        await page.screenshot({
          path: "art/review/m547-battle-multi-foe-target-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Battle Party Status Cards expose ARIA 1.2 HP/MP progressbars & live vitals tooltips",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay-duo", 25);
      await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

      const energyMeter = page.locator(".battle-energy");
      await expect(energyMeter).toBeVisible();
      const energySummary = (await energyMeter.getAttribute("aria-label")) ?? "";
      expect(energySummary).toMatch(
        /^.+ Lv \d+: Health \d+ of \d+, Energy \d+ of \d+, Magic \d+ of \d+$/,
      );
      await expect(energyMeter).toHaveAttribute("title", energySummary);
      await expect(energyMeter.locator(".battle-energy-row")).toHaveAttribute(
        "aria-valuetext",
        /^\d+\/\d+$/,
      );
      await expect(energyMeter.locator(".battle-stamina-row")).toHaveAttribute(
        "aria-valuetext",
        /^\d+\/\d+$/,
      );
      await expect(energyMeter.locator(".battle-magic-row")).toHaveAttribute(
        "aria-valuetext",
        /^\d+\/\d+$/,
      );

      const cards = page.locator(".battle-portraits .battle-portrait");
      await expect(cards).toHaveCount(4);

      for (let i = 0; i < 4; i += 1) {
        const card = cards.nth(i);
        await expect(card).toBeVisible();
        const ariaLabel = (await card.getAttribute("aria-label")) ?? "";
        expect(ariaLabel).toMatch(/HP \d+\/\d+, EN \d+\/\d+, MP \d+\/\d+/);
        await expect(card).toHaveAttribute("title", ariaLabel);

        const hpBar = card.locator('.battle-party-bar.is-hp[role="progressbar"]');
        const mpBar = card.locator('.battle-party-bar.is-mp[role="progressbar"]');
        await expect(hpBar).toHaveCount(1);
        await expect(mpBar).toHaveCount(1);

        await expect(hpBar).toHaveAttribute("aria-valuemin", "0");
        await expect(mpBar).toHaveAttribute("aria-valuemin", "0");
        await expect(hpBar).toHaveAttribute("aria-label", /HP: \d+ of \d+/);
        await expect(mpBar).toHaveAttribute("aria-label", /MP: \d+ of \d+/);
        await expect(hpBar).toHaveAttribute("aria-valuetext", /^\d+\/\d+$/);
        await expect(mpBar).toHaveAttribute("aria-valuetext", /^\d+\/\d+$/);

        const hpNow = Number.parseInt((await hpBar.getAttribute("aria-valuenow")) ?? "-1", 10);
        const hpMax = Number.parseInt((await hpBar.getAttribute("aria-valuemax")) ?? "-1", 10);
        const mpNow = Number.parseInt((await mpBar.getAttribute("aria-valuenow")) ?? "-1", 10);
        const mpMax = Number.parseInt((await mpBar.getAttribute("aria-valuemax")) ?? "-1", 10);
        expect(hpMax).toBeGreaterThan(0);
        expect(hpNow).toBeGreaterThan(0);
        expect(hpNow).toBeLessThanOrEqual(hpMax);
        expect(mpMax).toBeGreaterThan(0);
        expect(mpNow).toBeGreaterThanOrEqual(0);
        expect(mpNow).toBeLessThanOrEqual(mpMax);
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Track E7 V2 battle action-checks expose ARIA 1.2 progressbars & input-mode tooltips",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("/cloverhollow/ui-gallery.html?state=battle-timing&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );

      const crop = (x: number, y: number) => ({
        src: "assets/battle/battle-checks-v2.webp",
        frame: { x, y, w: 160, h: 160 },
        atlas: { w: 640, h: 640 },
      });

      // 1. Which-One cup shuffle: timer progressbar + pickable vs non-pickable cup tooltips.
      await page.evaluate(
        (art) => {
          window.__stickerGallery.renderCheck({
            kind: "which-one",
            x: 640,
            y: 330,
            cupSize: 108,
            cupSpacing: 146,
            phase: "pick",
            hidingCup: 1,
            cupSlots: [0, 1, 2],
            activeSwap: null,
            cursor: 1,
            picked: null,
            targetSlot: 1,
            time: 0.65,
            revealProgress: 0,
            cups: [art.mint, art.butter, art.sky],
            star: art.star,
            grade: null,
            hint: "Watch the shuffling cups, then pick where it's hiding!",
            hintAt: { x: 640, y: 470 },
          });
        },
        {
          mint: crop(0, 0),
          butter: crop(160, 0),
          sky: crop(320, 0),
          star: crop(480, 0),
        },
      );
      const whichTimer = page.locator('.battle-which-one-timer[role="progressbar"]');
      await expect(whichTimer).toBeVisible();
      await expect(whichTimer).toHaveAttribute("aria-valuemin", "0");
      await expect(whichTimer).toHaveAttribute("aria-valuemax", "100");
      await expect(whichTimer).toHaveAttribute("aria-valuenow", "65");
      await expect(whichTimer).toHaveAttribute("aria-valuetext", "65% time left");
      await expect(whichTimer).toHaveAttribute("aria-label", "Cup pick time remaining");
      for (const idx of [0, 1, 2] as const) {
        await expect(page.locator(`.battle-which-one-cup.is-cup-${idx}`)).toHaveAttribute(
          "title",
          `Pick cup ${idx + 1} (${idx + 1})`,
        );
      }

      // 2. Whack-a-Ticket: dots progressbar + input-mode slot keycap tooltips.
      await page.evaluate(
        (art) => {
          window.__stickerGallery.renderCheck({
            kind: "whack",
            x: 640,
            y: 330,
            slotSize: 78,
            spread: 98,
            activeSlot: "right",
            activeIndex: 2,
            activeProgress: 0.4,
            results: ["hit", "hit", "pending", "pending", "pending"],
            lastSwing: { slot: "up", hit: true },
            art,
            grade: null,
            hint: "Press each popping ticket's direction (confirm for middle)!",
            hintAt: { x: 640, y: 496 },
          });
        },
        { slot: crop(0, 160), pop: crop(160, 160), hit: crop(320, 160) },
      );
      const whackDots = page.locator('.battle-whack-dots[role="progressbar"]');
      await expect(whackDots).toBeVisible();
      await expect(whackDots).toHaveAttribute("aria-valuemin", "0");
      await expect(whackDots).toHaveAttribute("aria-valuemax", "5");
      await expect(whackDots).toHaveAttribute("aria-valuenow", "2");
      await expect(whackDots).toHaveAttribute("aria-valuetext", "2 of 5 targets booped");
      await expect(whackDots).toHaveAttribute("aria-label", "Whack hits: 2 of 5");
      await expect(page.locator(".battle-whack-slot.is-up")).toHaveAttribute(
        "title",
        "Up ticket slot (↑)",
      );
      await expect(page.locator(".battle-whack-slot.is-middle")).toHaveAttribute(
        "title",
        "Center ticket slot (Z)",
      );

      // 3. Spin-Snag lasso: status phase, beads & timer progressbars, petal & snag tooltips.
      await page.evaluate((coil) => {
        window.__stickerGallery.renderCheck({
          kind: "spin-snag",
          rect: { x: 470, y: 170, width: 340, height: 340 },
          phase: "spin",
          turns: 2,
          spinsNeeded: 4,
          lastSector: 1,
          spinTime: 0.72,
          snagProgress: 0,
          snagTarget: 0.6,
          greatWindow: [0.54, 0.66],
          goodWindow: [0.46, 0.74],
          coil,
          grade: null,
          hint: "Circle directions to spin the lasso, then press confirm to snag!",
          hintAt: { x: 640, y: 545 },
        });
      }, crop(480, 160));
      const spinPhase = page.locator('.battle-spin-snag-phase[role="status"]');
      await expect(spinPhase).toBeVisible();
      await expect(spinPhase).toHaveAttribute("aria-live", "polite");
      await expect(spinPhase).toHaveAttribute("aria-atomic", "true");
      await expect(spinPhase).toHaveText("SPIN!");
      const spinBeads = page.locator('.battle-spin-snag-beads[role="progressbar"]');
      await expect(spinBeads).toHaveAttribute("aria-valuemin", "0");
      await expect(spinBeads).toHaveAttribute("aria-valuemax", "4");
      await expect(spinBeads).toHaveAttribute("aria-valuenow", "2");
      await expect(spinBeads).toHaveAttribute("aria-valuetext", "2 of 4 spins");
      await expect(spinBeads).toHaveAttribute("aria-label", "Lasso spin progress: 2 of 4");
      const spinTimer = page.locator('.battle-spin-snag-timer[role="progressbar"]');
      await expect(spinTimer).toHaveAttribute("aria-valuemin", "0");
      await expect(spinTimer).toHaveAttribute("aria-valuemax", "100");
      await expect(spinTimer).toHaveAttribute("aria-valuenow", "72");
      await expect(spinTimer).toHaveAttribute("aria-valuetext", "72% time left");
      await expect(spinTimer).toHaveAttribute("aria-label", "Spin time remaining");
      await expect(page.locator(".battle-spin-snag-petal.is-up")).toHaveAttribute(
        "title",
        "Spin up (↑)",
      );
      await expect(page.locator(".battle-spin-snag-petal.is-right")).toHaveAttribute(
        "title",
        "Spin right (→)",
      );

      // Advance to SNAG phase & verify snag button tooltip + optional review capture.
      await page.evaluate((coil) => {
        window.__stickerGallery.renderCheck({
          kind: "spin-snag",
          rect: { x: 470, y: 170, width: 340, height: 340 },
          phase: "snag",
          turns: 4,
          spinsNeeded: 4,
          lastSector: 3,
          spinTime: 0.45,
          snagProgress: 0.48,
          snagTarget: 0.62,
          greatWindow: [0.56, 0.68],
          goodWindow: [0.48, 0.76],
          coil,
          grade: null,
          hint: "Circle directions to spin the lasso, then press confirm to snag!",
          hintAt: { x: 640, y: 545 },
        });
      }, crop(480, 160));
      await expect(spinPhase).toHaveText("SNAG!");
      await expect(spinBeads).toHaveAttribute("aria-valuenow", "4");
      await expect(spinBeads).toHaveAttribute("aria-valuetext", "4 of 4 spins");
      await expect(spinBeads).toHaveAttribute("aria-label", "Lasso spin progress: 4 of 4");
      await expect(spinTimer).toHaveAttribute("aria-valuetext", "100% time left");
      await expect(page.locator(".battle-spin-snag-btn")).toBeVisible();
      await expect(page.locator(".battle-spin-snag-btn")).toHaveAttribute(
        "title",
        "Snag lasso now (Space / Enter / Z)",
      );

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(120);
        await page.screenshot({
          path: "art/review/m554-v2-check-aria-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke 11-of-11 battle checks ARIA 1.2 progressbars, echo tooltips & hint mechanic badges",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const measureBadgeContrast = async (): Promise<number> =>
        page.evaluate(() => {
          const el = document.querySelector(".battle-check-kind-tag");
          if (!(el instanceof HTMLElement)) return 0;
          const style = getComputedStyle(el);
          const parse = (c: string): number[] => c.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
          const ch = (v: number): number => {
            const p = v / 255;
            return p <= 0.03928 ? p / 12.92 : ((p + 0.055) / 1.055) ** 2.4;
          };
          const lum = (c: string): number => {
            const [r = 0, g = 0, b = 0] = parse(c);
            return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
          };
          const fg = lum(style.color);
          const bg = lum(style.backgroundColor);
          return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        });

      // 1. Classic Ring, Charge, Chain, Catch & Lean + Mid Trace & Peekaboo ARIA progressbars.
      await page.setViewportSize({ width: 1280, height: 720 });
      const checkHint = page.locator(".battle-check-hint");
      await page.goto("/cloverhollow/ui-gallery.html?state=battle-timing&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      await page.evaluate(() => {
        window.__stickerGallery.renderCheck({
          kind: "ring",
          x: 640,
          y: 260,
          radius: 68,
          progress: 0.45,
          target: 0.72,
          grade: null,
          hint: "Press when the ring meets the green!",
          hintAt: { x: 640, y: 360 },
        });
      });
      await expect(checkHint).toBeVisible();
      await expect(checkHint).toHaveAttribute("data-check-kind", "ring");
      await expect(checkHint.locator(".battle-check-kind-tag")).toHaveText("✦ RING");
      expect(await measureBadgeContrast()).toBeGreaterThanOrEqual(4.5);

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-charge&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      await expect(checkHint).toBeVisible();
      await expect(checkHint).toHaveAttribute("data-check-kind", "charge");
      await expect(checkHint.locator(".battle-check-kind-tag")).toHaveText("⚡ CHARGE");
      const chargeMeter = page.locator('.battle-charge-meter[role="progressbar"]');
      await expect(chargeMeter).toBeVisible();
      await expect(chargeMeter).toHaveAttribute("aria-valuemin", "0");
      await expect(chargeMeter).toHaveAttribute("aria-valuemax", "100");
      await expect(chargeMeter).toHaveAttribute("aria-valuenow", "55");
      await expect(chargeMeter).toHaveAttribute("aria-valuetext", "55% charged");
      await expect(chargeMeter).toHaveAttribute("aria-label", "Charge meter");
      expect(await measureBadgeContrast()).toBeGreaterThanOrEqual(4.5);

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-chain&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      await expect(checkHint).toHaveAttribute("data-check-kind", "chain");
      await expect(checkHint.locator(".battle-check-kind-tag")).toHaveText("★ CHAIN");
      const chainBeats = page.locator('.battle-chain-beats[role="progressbar"]');
      await expect(chainBeats).toHaveAttribute("aria-valuemax", "2");
      await expect(chainBeats).toHaveAttribute("aria-valuenow", "1");
      await expect(chainBeats).toHaveAttribute("aria-valuetext", "1 of 2 beats hit");
      await expect(chainBeats).toHaveAttribute("aria-label", "Beat chain progress: 1 of 2");

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-catch&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      await expect(checkHint).toHaveAttribute("data-check-kind", "catch");
      await expect(checkHint.locator(".battle-check-kind-tag")).toHaveText("🧤 CATCH");
      await expect(page.locator('.battle-catch[role="region"]')).toHaveAttribute(
        "aria-label",
        "Toy catch lane",
      );

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-lean&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      const leanPuffs = page.locator('.battle-lean-puffs[role="progressbar"]');
      await expect(leanPuffs).toHaveAttribute("aria-valuemax", "2");
      await expect(leanPuffs).toHaveAttribute("aria-valuenow", "1");
      await expect(leanPuffs).toHaveAttribute("aria-valuetext", "1 of 2 gusts held");
      await expect(leanPuffs).toHaveAttribute("aria-label", "Wind balance progress: 1 of 2");

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-trace&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      await expect(checkHint).toHaveAttribute("data-check-kind", "trace");
      await expect(checkHint.locator(".battle-check-kind-tag")).toHaveText("🎨 TRACE");
      const traceDots = page.locator('.battle-trace-dots[role="progressbar"]');
      await expect(traceDots).toHaveAttribute("aria-valuemin", "0");
      await expect(traceDots).toHaveAttribute("aria-valuetext", /^0 of \d+ points traced$/);
      await expect(traceDots).toHaveAttribute("aria-label", /^Paint trace progress: 0 of \d+$/);

      await page.goto("/cloverhollow/ui-gallery.html?state=battle-peekaboo&touch=0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );
      const peekTrack = page.locator('.battle-peekaboo-track[role="progressbar"]');
      await expect(peekTrack).toHaveAttribute("aria-valuemin", "0");
      await expect(peekTrack).toHaveAttribute("aria-valuemax", "100");
      await expect(peekTrack).toHaveAttribute("aria-valuenow", "58");
      await expect(peekTrack).toHaveAttribute("aria-valuetext", "58% sneaked");
      await expect(peekTrack).toHaveAttribute("aria-label", "Peekaboo sneak progress");

      // 3. Echo check on desktop 1280x720 and phone touch 874x402.
      const verifyEcho = async (
        width: number,
        height: number,
        touch: 0 | 1,
        capturePath: string,
      ): Promise<void> => {
        await page.setViewportSize({ width, height });
        await page.goto(`/cloverhollow/ui-gallery.html?state=battle-echo&touch=${touch}`);
        await page.waitForFunction(
          () => document.querySelector("#gallery[data-ready='true']") !== null,
        );
        const hint = page.locator(".battle-check-hint");
        const tag = hint.locator(".battle-check-kind-tag");
        await expect(hint).toBeVisible();
        await expect(hint).toHaveAttribute("data-check-kind", "echo");
        await expect(tag).toHaveText("♪ ECHO");
        await expect(hint.locator(".battle-check-hint-text")).toHaveText(
          "Listen, then echo the chimes!",
        );
        expect(await measureBadgeContrast()).toBeGreaterThanOrEqual(4.5);

        const echoDots = page.locator('.battle-echo-dots[role="progressbar"]');
        await expect(echoDots).toHaveAttribute("aria-valuemin", "0");
        await expect(echoDots).toHaveAttribute("aria-valuemax", "4");
        await expect(echoDots).toHaveAttribute("aria-valuenow", "1");
        await expect(echoDots).toHaveAttribute("aria-valuetext", "1 of 4 notes matched");
        await expect(echoDots).toHaveAttribute("aria-label", "Echo melody progress: 1 of 4");

        const echoTimer = page.locator('.battle-echo-timer[role="progressbar"]');
        await expect(echoTimer).toHaveAttribute("aria-valuemin", "0");
        await expect(echoTimer).toHaveAttribute("aria-valuemax", "100");
        await expect(echoTimer).toHaveAttribute("aria-valuenow", "68");
        await expect(echoTimer).toHaveAttribute("aria-valuetext", "68% time left");
        await expect(echoTimer).toHaveAttribute("aria-label", "Echo chime time remaining");

        const chimeTitles: readonly [string, string][] = [
          ["red", "Red chime (Up)"],
          ["yellow", "Yellow chime (Right)"],
          ["green", "Green chime (Down)"],
          ["blue", "Blue chime (Left)"],
        ];
        for (const [key, title] of chimeTitles) {
          await expect(page.locator(`.battle-echo-chime-${key}`)).toHaveAttribute("title", title);
        }

        const hintBox = await hint.boundingBox();
        const tagBox = await tag.boundingBox();
        const echoBox = await page.locator(".battle-echo").boundingBox();
        if (hintBox === null || tagBox === null || echoBox === null) {
          throw new Error(`Expected bounding boxes for echo check at ${width}x${height}`);
        }
        expect(hintBox.x).toBeGreaterThanOrEqual(0);
        expect(hintBox.y).toBeGreaterThanOrEqual(0);
        expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(width);
        expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(height);
        expect(tagBox.x).toBeGreaterThanOrEqual(hintBox.x);
        expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(hintBox.x + hintBox.width + 1);
        const overlapsEcho =
          hintBox.x < echoBox.x + echoBox.width &&
          hintBox.x + hintBox.width > echoBox.x &&
          hintBox.y < echoBox.y + echoBox.height &&
          hintBox.y + hintBox.height > echoBox.y;
        expect(overlapsEcho, `hint overlaps .battle-echo at ${width}x${height}`).toBe(false);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(120);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        const redChime = page.locator(".battle-echo-chime-red");
        await redChime.focus();
        await expect(redChime).toBeFocused();
        await page.keyboard.press("Enter");
      };

      await verifyEcho(1280, 720, 0, "art/review/m556-battle-check-badge-1280.jpg");
      await verifyEcho(874, 402, 1, "art/review/m556-battle-check-badge-874.jpg");
      expect(errors).toEqual([]);
    },
  );

  test(
    "@smoke Boss Phase-2 Callout Banner shows live signature rhythm badge (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const verifyMrPipPhase2 = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "arcade", 1);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

        // Walk Fae to Fizzy Mr. Pip in Cloverhollow Arcade until battle begins.
        for (let attempt = 0; attempt < 40; attempt += 1) {
          const state = await readState(page);
          if (state.battle !== null) break;
          const dx = 630 - state.player.x;
          const dy = 392 - state.player.y;
          const key =
            Math.abs(dx) >= Math.abs(dy)
              ? dx >= 0
                ? "ArrowRight"
                : "ArrowLeft"
              : dy >= 0
                ? "ArrowDown"
                : "ArrowUp";
          await hold(page, key, 10);
        }
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

        // Turn 1 (calm < 80): Phase-2 banner is strictly hidden so baselines stay pixel-identical.
        const banner = page.locator(".battle-phase2-banner");
        await expect(banner).toBeHidden();

        // Advance with real confirm presses until Mr. Pip enters Phase 2 (calm >= 80) in command.
        let enteredPhase2 = false;
        for (let guard = 0; guard < 180; guard += 1) {
          const battle = await readBattle(page);
          if (battle === null) break;
          if (
            battle.calm >= 80 &&
            battle.calm < 160 &&
            battle.phase === "command" &&
            battle.revealed >= battle.message.length
          ) {
            enteredPhase2 = true;
            break;
          }
          await tapKey(page, "Enter", 2);
        }
        expect(enteredPhase2, `Mr. Pip entered Phase 2 at ${width}x${height}`).toBe(true);
        await step(page, 50);

        await expect(banner).toBeVisible();
        await expect(banner).toHaveAttribute("data-boss", "arcade-keeper");
        await expect(banner).toHaveAttribute("role", "status");
        await expect(banner).toHaveAttribute("aria-live", "polite");
        await expect(banner).toHaveAttribute("aria-atomic", "true");
        await expect(banner).toHaveAttribute(
          "aria-label",
          "Phase 2, Jackpot Fever!: Whack-a-Ticket Rush. " +
            "Bonus round! Mr. Pip's ticket slots light up in neon gold!",
        );
        const medallion = banner.locator(".battle-phase2-medallion");
        await expect(medallion).toHaveAttribute("data-cast", "arcade-keeper");
        await expect(medallion).toHaveAttribute("data-expression", "determined");
        await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
        await expect(banner.locator(".battle-phase2-crest")).toHaveText(
          "PHASE 2 · Jackpot Fever!",
        );
        const rhythm = banner.locator(".battle-phase2-rhythm");
        await expect(rhythm).toBeVisible();
        await expect(rhythm).toHaveText("✦ Whack-a-Ticket Rush");

        const bannerBox = await banner.boundingBox();
        const rhythmBox = await rhythm.boundingBox();
        if (bannerBox === null || rhythmBox === null) {
          throw new Error(`Expected Phase-2 banner/rhythm bounding boxes at ${width}x${height}`);
        }
        expect(bannerBox.x).toBeGreaterThanOrEqual(0);
        expect(bannerBox.y).toBeGreaterThanOrEqual(0);
        expect(bannerBox.x + bannerBox.width).toBeLessThanOrEqual(width);
        expect(bannerBox.y + bannerBox.height).toBeLessThanOrEqual(height);
        expect(rhythmBox.x).toBeGreaterThanOrEqual(bannerBox.x - 1);
        expect(rhythmBox.x + rhythmBox.width).toBeLessThanOrEqual(
          bannerBox.x + bannerBox.width + 1,
        );
        expect(rhythmBox.y + rhythmBox.height).toBeLessThanOrEqual(
          bannerBox.y + bannerBox.height + 1,
        );

        const hudSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-calm",
          ".battle-commands",
          ".sticker-dialogue",
          ...(checkTouch ? [".touch-menu"] : []),
        ];
        for (const selector of hudSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(bannerBox, box),
              `.battle-phase2-banner overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }

        if (checkTouch) {
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForFunction(() => {
            const el = document.querySelector(".battle-phase2-banner");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
          });
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyMrPipPhase2(1280, 720, "art/review/m577-boss-phase2-rhythm-1280.jpg", false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyMrPipPhase2(874, 402, "art/review/m577-boss-phase2-rhythm-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Battle Field Guide Peek (I) shows live SKY weather resonance row (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const verifyPeekSky = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "plaza", 2001);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await runQaCommands(page, ["weather sunshower"]);
        await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

        await enterFrogBattle(page);
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
        await step(page, 6);

        const weatherPill = page.locator(".battle-weather-pill");
        await expect(weatherPill).toBeVisible();
        await expect(weatherPill).toHaveAttribute("data-weather", "sunshower");
        const weatherTip = "Rainbow Sunshower: +2 Curious/Hungry Calm resonance";
        await expect(weatherPill).toHaveAttribute("aria-label", weatherTip);
        await expect(weatherPill).toHaveAttribute("title", weatherTip);

        // Open Field Guide Peek (I): weather pill yields while SKY row shows live resonance!
        await page.keyboard.press("KeyI");
        const peekCard = page.locator(".battle-peek-card");
        await expect(peekCard).toBeVisible();
        await expect(weatherPill).toBeHidden();

        const skyRow = peekCard.locator(".battle-peek-row.is-sky");
        await expect(skyRow).toBeVisible();
        await expect(skyRow.locator(".battle-peek-label")).toHaveText("SKY");
        await expect(skyRow.locator(".battle-peek-sky-text")).toHaveText(
          "Rainbow Sunshower · +2 Curious/Hungry Calm resonance",
        );

        const peekBox = await peekCard.boundingBox();
        const skyBox = await skyRow.boundingBox();
        const dlgBox = await page.locator(".sticker-dialogue").boundingBox();
        if (peekBox === null || skyBox === null || dlgBox === null) {
          throw new Error(`Expected peek/sky/dialogue bounding boxes at ${width}x${height}`);
        }
        expect(peekBox.x).toBeGreaterThanOrEqual(0);
        expect(peekBox.y).toBeGreaterThanOrEqual(0);
        expect(peekBox.x + peekBox.width).toBeLessThanOrEqual(width);
        expect(peekBox.y + peekBox.height).toBeLessThanOrEqual(height);
        expect(skyBox.x).toBeGreaterThanOrEqual(peekBox.x);
        expect(skyBox.y).toBeGreaterThanOrEqual(peekBox.y);
        expect(skyBox.x + skyBox.width).toBeLessThanOrEqual(peekBox.x + peekBox.width + 1);
        expect(skyBox.y + skyBox.height).toBeLessThanOrEqual(peekBox.y + peekBox.height + 1);
        expect(overlaps(peekBox, dlgBox), `Peek overlaps dialogue at ${width}x${height}`).toBe(
          false,
        );

        if (checkTouch) {
          const energyBox = await page.locator(".battle-energy").boundingBox();
          if (energyBox !== null) {
            expect(
              overlaps(peekBox, energyBox),
              `Peek overlaps .battle-energy at ${width}x${height}`,
            ).toBe(false);
          }
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(180);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        await page.keyboard.press("Escape");
        await expect(peekCard).toBeHidden();
        await expect(weatherPill).toBeVisible();
      };

      try {
        // 1. Desktop 1280x720 + verify Clear sky strictly hides SKY row.
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyPeekSky(1280, 720, "art/review/m578-battle-peek-sky-1280.jpg", false);

        await runQaCommands(page, ["weather clear"]);
        await expect(page.locator(".battle-weather-pill")).toBeHidden();
        expect(await page.locator(".battle-weather-pill").getAttribute("title")).toBeNull();
        await page.keyboard.press("KeyI");
        await expect(page.locator(".battle-peek-card")).toBeVisible();
        await expect(page.locator(".battle-peek-row.is-sky")).toBeHidden();
        await page.keyboard.press("Escape");

        // 2. Phone touch 874x402.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyPeekSky(874, 402, "art/review/m578-battle-peek-sky-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await runQaCommands(page, ["weather clear"]).catch(() => undefined);
        await page.evaluate(() => {
          localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
          localStorage.removeItem("cloverhollow-weather-mode");
          window.__cloverhollow?.save.clear();
        });
      }
    },
  );

  test(
    "@smoke Battle Skill Tray shows live actor MP meter pill (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const verifySkillMpPill = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "bay-duo");
        await runQaCommands(page, ["level fae 11", "level maddie 11"]);
        await advanceUntil(
          page,
          (b) => b?.phase === "command" && b.revealed >= b.message.length,
        );
        await expect(
          page.locator(".battle-command", { hasText: "Recover" }),
        ).toHaveAttribute("title", /^Recover \(2\) — .+\bMP\b/);
        await selectCommandSlot(page, 4);
        await tapKey(page, "Enter");

        const tray = page.locator(".battle-skill-tray");
        const title = tray.locator(".battle-skill-title");
        const titleText = title.locator(".battle-skill-title-text");
        const medallion = title.locator(".battle-skill-actor-medallion");
        const mpPill = title.locator('.battle-skill-mp-pill[role="meter"]');

        await expect(tray).toBeVisible();
        await expect(tray.locator(".battle-skill-item:not(.is-back)").first()).toHaveAttribute(
          "title",
          /\(1\) — .+ · .+/,
        );
        await expect(tray.locator(".battle-skill-item.is-back")).toHaveAttribute(
          "title",
          "Back to battle commands (Esc)",
        );
        await expect(title).toBeVisible();
        await expect(medallion).toHaveAttribute("data-cast", "fae");
        await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
        await expect(titleText).toHaveText("FAE'S SKILLS");
        await expect(mpPill).toBeVisible();
        await expect(mpPill).toHaveText("✦ 9/9 MP");
        await expect(mpPill).toHaveAttribute("aria-valuemin", "0");
        await expect(mpPill).toHaveAttribute("aria-valuemax", "9");
        await expect(mpPill).toHaveAttribute("aria-valuenow", "9");
        await expect(mpPill).toHaveAttribute("aria-valuetext", "9/9 MP");
        await expect(mpPill).toHaveAttribute("aria-label", "Fae Magic: 9 of 9 MP");
        await expect(mpPill).toHaveAttribute("title", "Fae Magic: 9 of 9 MP");
        await expect(mpPill).not.toHaveClass(/is-low/);

        const titleBox = await title.boundingBox();
        const textBox = await titleText.boundingBox();
        const medBox = await medallion.boundingBox();
        const pillBox = await mpPill.boundingBox();
        if (titleBox === null || textBox === null || medBox === null || pillBox === null) {
          throw new Error(`Missing Skill Tray header bounding boxes at ${width}x${height}`);
        }
        expect(titleBox.x).toBeGreaterThanOrEqual(0);
        expect(titleBox.y).toBeGreaterThanOrEqual(0);
        expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(width);
        expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(height);
        expect(pillBox.x).toBeGreaterThanOrEqual(textBox.x + textBox.width - 0.5);
        expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(titleBox.x + titleBox.width + 1);
        expect(overlaps(medBox, textBox)).toBe(false);
        expect(overlaps(textBox, pillBox)).toBe(false);

        const obstacles = [
          ".battle-calm",
          ".battle-foes",
          ".battle-energy",
          ".battle-portraits",
          ".sticker-dialogue",
        ];
        for (const selector of obstacles) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(titleBox, box),
              `.battle-skill-title overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }
        const firstRowBox = await tray.locator(".battle-skill-item").first().boundingBox();
        if (firstRowBox !== null) {
          expect(
            overlaps(titleBox, firstRowBox),
            `.battle-skill-title overlaps first skill row at ${width}x${height}`,
          ).toBe(false);
        }

        if (checkTouch) {
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(150);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifySkillMpPill(1280, 720, "art/review/m584-battle-skill-mp-1280.jpg", false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifySkillMpPill(874, 402, "art/review/m584-battle-skill-mp-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Clover Shield casts dome VFX & non-overlapping popup lanes (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const assertPopupsSeparated = async (
        width: number,
        height: number,
        minCount: number,
      ): Promise<string[]> => {
        const faePopups = page.locator(".battle-popups .battle-popup.is-fae");
        await expect.poll(() => faePopups.count()).toBeGreaterThanOrEqual(minCount);
        const popupMetrics = await page.evaluate(() => {
          const nodes = Array.from(
            document.querySelectorAll<HTMLElement>(".battle-popups .battle-popup.is-fae"),
          );
          return nodes
            .filter((el) => {
              const style = getComputedStyle(el);
              return style.display !== "none" && style.visibility !== "hidden";
            })
            .map((el) => {
              const r = el.getBoundingClientRect();
              return {
                text: el.textContent ?? "",
                lane: el.dataset.popupLane ?? "",
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
              };
            });
        });

        expect(
          popupMetrics.length,
          `Expected >=${minCount} simultaneous fae popups at ${width}x${height}`,
        ).toBeGreaterThanOrEqual(minCount);
        const lanes = popupMetrics.map((item) => item.lane);
        expect(
          new Set(lanes).size,
          `Distinct lanes at ${width}x${height}: ${JSON.stringify(popupMetrics)}`,
        ).toBe(popupMetrics.length);
        for (const item of popupMetrics) {
          expect(item.lane, `valid lane on ${item.text}`).toMatch(/^\d+$/);
          expect(
            item.top,
            `${item.text} top inside viewport at ${width}x${height}`,
          ).toBeGreaterThanOrEqual(0);
          expect(
            item.bottom,
            `${item.text} bottom inside viewport at ${width}x${height}`,
          ).toBeLessThanOrEqual(height);
          expect(
            item.left,
            `${item.text} left inside viewport at ${width}x${height}`,
          ).toBeGreaterThanOrEqual(0);
          expect(
            item.right,
            `${item.text} right inside viewport at ${width}x${height}`,
          ).toBeLessThanOrEqual(width);
        }
        for (let i = 0; i < popupMetrics.length; i += 1) {
          for (let j = i + 1; j < popupMetrics.length; j += 1) {
            const a = popupMetrics[i]!;
            const b = popupMetrics[j]!;
            const separated =
              a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left;
            expect(
              separated,
              `"${a.text}" (L${a.lane}) & "${b.text}" (L${b.lane}) overlap at ${width}x${height}`,
            ).toBe(true);
          }
        }
        return lanes;
      };

      const verifyCloverShield = async (
        width: number,
        height: number,
        capturePath: string | null,
        clearCheatPopup: boolean,
      ): Promise<void> => {
        await resetPaused(page, "bay-duo");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await runQaCommands(page, ["level fae 8", "level maddie 8"]);
        await advanceUntil(
          page,
          (b) => b?.phase === "command" && b.revealed >= b.message.length,
        );
        if (clearCheatPopup) {
          await step(page, 40);
          await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
        }

        await selectCommandSlot(page, 4);
        await tapKey(page, "Enter");
        const tray = page.locator(".battle-skill-tray");
        await expect(tray).toBeVisible();
        const shieldRow = tray.getByRole("option", { name: /Clover Shield/ });
        await expect(shieldRow).toBeVisible();
        for (let tries = 0; tries < 8; tries += 1) {
          if ((await shieldRow.getAttribute("aria-selected")) === "true") break;
          await hold(page, "ArrowDown", 1);
          await step(page, 1);
        }
        await expect(shieldRow).toHaveAttribute("aria-selected", "true");
        await tapKey(page, "Enter", 6);

        const battle = await readBattle(page);
        expect(battle?.phase).toBe("result");
        expect(battle?.command).toBe("skill:clover-shield");
        expect(battle?.burstSoften).toBeGreaterThanOrEqual(1);
        expect(battle?.statuses?.bubbled ?? 0).toBeGreaterThan(0);
        const shieldEffects = await page.evaluate(
          () => window.__cloverhollow?.sound.effects() ?? [],
        );
        expect(shieldEffects).toContain("shield-up");

        const info = await renderInfo(page);
        expect(info.battle?.vfxCount ?? 0).toBeGreaterThanOrEqual(6);

        const lanes = await assertPopupsSeparated(width, height, 3);
        if (clearCheatPopup) {
          expect(lanes).toEqual(["0", "1", "2"]);
        }

        if (
          capturePath !== null &&
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(150);
          const shotPath =
            process.env.CAPTURE_M590_REVIEW === "1" && width === 1280
              ? "art/review/m590-battle-shield-vfx-1280.jpg"
              : capturePath;
          await page.screenshot({
            path: shotPath,
            type: "jpeg",
            quality: 90,
          });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyCloverShield(1280, 720, "art/review/m591-battle-popups-stack-1280.jpg", true);
        // Also verify cross-tick rising-lane non-overlap when an earlier popup (+3 MP ★) is live.
        await verifyCloverShield(1280, 720, null, false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyCloverShield(874, 402, "art/review/m591-battle-popups-stack-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Crafted Golden Dino Nuggets triggers 6-heart favourite theater VFX & rosy ♥ popup",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

        const base = await readState(page);
        const patched = serializeSave({
          ...base,
          snacks: 1,
          stickers: base.stickers.includes("fountain-frog")
            ? base.stickers
            : [...base.stickers, "fountain-frog"],
          treats: { "golden-dino-nuggets": 1 },
        });
        const imported = await page.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(imported).toBe(true);
        await step(page, 2);

        await enterFrogBattle(page);
        await advanceUntil(
          page,
          (b) =>
            b?.phase === "command" &&
            b.revealed >= b.message.length &&
            b.allyTarget === undefined &&
            b.treatMenu !== true,
        );
        await step(page, 4);

        // Open Snack / Treat tray and select crafted Golden Dino Nuggets.
        await selectCommandSlot(page, 2);
        await tapKey(page, "Enter", 2);
        const tray = page.locator(".battle-treat-tray");
        await expect(tray).toBeVisible();
        const nuggetsBtn = tray.locator('[data-treat="golden-dino-nuggets"]');
        await expect(nuggetsBtn).toBeVisible();
        await expect(nuggetsBtn).toHaveClass(/is-favourite/);
        for (let tries = 0; tries < 8; tries += 1) {
          if ((await nuggetsBtn.getAttribute("aria-selected")) === "true") break;
          await tapKey(page, "ArrowDown", 1);
        }
        await expect(nuggetsBtn).toHaveAttribute("aria-selected", "true");
        await tapKey(page, "Enter", 2);

        // Confirm ally target (Fae) and step into peak 6-heart rainbow favourite theater VFX.
        await expect(page.locator('[data-ally-target-tray="open"]')).toBeVisible();
        await tapKey(page, "Enter", 8);

        const afterShare = await readBattle(page);
        expect(afterShare?.phase).toBe("result");
        expect(afterShare?.message).toContain("Golden Dino Nuggets! A legendary clubhouse feast!");
        const vfxCount = (await renderInfo(page)).battle?.vfxCount ?? 0;
        expect(vfxCount).toBeGreaterThanOrEqual(10);

        const favPopup = page.locator(".battle-popups .battle-popup.is-fav");
        await expect(favPopup.first()).toBeVisible();
        await expect(favPopup.first()).toContainText("♥");

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(120);
          await page.screenshot({
            path: "art/review/m604-crafted-snack-favourite-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Battle Active Charm Pins +N overflow pill shows at 5+ pins (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const fivePins = [
        "steady-star",
        "feelings-glasses",
        "sparkle-magnet",
        "lucky-clover",
        "cozy-apron",
      ];
      const expectedTip = "+1 more Charm Pin: Cozy Apron — press I for full loadout";

      const verifyOverflow = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "plaza", 2001);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

        const base = await readState(page);
        const patched = serializeSave({
          ...base,
          xp: 1200,
          badges: fivePins,
          equippedBadges: fivePins,
        });
        const imported = await page.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(imported).toBe(true);
        await step(page, 2);

        await enterFrogBattle(page);
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
        await step(page, 6);

        const strip = page.locator(".battle-pins-strip");
        await expect(strip).toBeVisible();
        await expect(strip.locator(".battle-pin-pill:not(.battle-pin-more)")).toHaveCount(4);

        const more = strip.locator('.battle-pin-more[data-pin-overflow="1"][title][aria-label]');
        await expect(more).toBeVisible();
        await expect(more).toHaveText("+1");
        await expect(more).toHaveAttribute("role", "listitem");
        await expect(more).toHaveAttribute("title", expectedTip);
        await expect(more).toHaveAttribute("aria-label", expectedTip);

        const stripBox = await strip.boundingBox();
        const moreBox = await more.boundingBox();
        if (stripBox === null || moreBox === null) {
          throw new Error(`Expected pins strip & overflow boxes at ${width}x${height}`);
        }
        expect(stripBox.x).toBeGreaterThanOrEqual(0);
        expect(stripBox.y).toBeGreaterThanOrEqual(0);
        expect(stripBox.x + stripBox.width).toBeLessThanOrEqual(width);
        expect(stripBox.y + stripBox.height).toBeLessThanOrEqual(height);
        expect(moreBox.x).toBeGreaterThanOrEqual(stripBox.x - 1);
        expect(moreBox.y).toBeGreaterThanOrEqual(stripBox.y - 1);
        expect(moreBox.x + moreBox.width).toBeLessThanOrEqual(stripBox.x + stripBox.width + 1);
        expect(moreBox.y + moreBox.height).toBeLessThanOrEqual(stripBox.y + stripBox.height + 1);

        const guardSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-calm",
          ".sticker-dialogue",
          ...(checkTouch ? [".touch-menu"] : []),
        ];
        for (const selector of guardSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(stripBox, box),
              `.battle-pins-strip overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }

        if (checkTouch) {
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(160);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyOverflow(1280, 720, "art/review/m607-battle-pins-overflow-1280.jpg", false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyOverflow(874, 402, "art/review/m607-battle-pins-overflow-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Together! 3-Star Finisher painted portrait cut-in ribbon (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const verifyTogetherCutin = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "bay-duo", 25);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);

        const cutin = page.locator(".battle-cutin-ribbon");
        await expect(cutin).toBeHidden();

        await advanceUntil(
          page,
          (b) => b?.sparkle === 3 && b.phase === "command" && b.revealed >= b.message.length,
          160,
        );
        await step(page, 4);
        await expect(cutin).toBeHidden();
        await expect(page.locator(".battle-together-btn")).toBeVisible();

        await page.keyboard.down("x");
        await step(page, 2);
        await page.keyboard.up("x");
        await step(page, 8);

        const afterTogether = await readBattle(page);
        expect(afterTogether?.phase).toBe("result");
        expect(afterTogether?.command).toBe("together");

        await expect(cutin).toBeVisible();
        await expect(cutin).toHaveAttribute("data-cutin", "together:fae-maddie-sue-jordan");
        await expect(cutin).toHaveAttribute("data-cutin-kind", "harmony-combo");
        await expect(cutin.locator(".battle-cutin-eyebrow")).toHaveText("★ FRIENDSHIP FINISHER");
        await expect(cutin.locator(".battle-cutin-title")).toHaveText("Together!");
        await expect(cutin.locator(".battle-cutin-sub")).toHaveText("Fae · Maddie · Sue · Jordan");
        await expect(cutin).toHaveAttribute(
          "aria-label",
          "★ FRIENDSHIP FINISHER Together!: Fae · Maddie · Sue · Jordan",
        );

        const medallions = cutin.locator(".battle-cutin-portraits .portrait-medallion");
        await expect(medallions).toHaveCount(4);
        const expectedCast = ["fae", "maddie", "sue", "jordan"] as const;
        for (let i = 0; i < expectedCast.length; i += 1) {
          const item = medallions.nth(i);
          await expect(item).toHaveAttribute("data-cast", expectedCast[i]!);
          await expect(item).toHaveAttribute("data-expression", "happy");
          await expect(item).toHaveAttribute("data-portrait-loaded", "true");
        }

        await page.waitForFunction(() => {
          const el = document.querySelector(".battle-cutin-ribbon");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });

        const cutinBox = await cutin.boundingBox();
        if (cutinBox === null) {
          throw new Error(`Expected .battle-cutin-ribbon bounding box at ${width}x${height}`);
        }
        expect(cutinBox.x).toBeGreaterThanOrEqual(0);
        expect(cutinBox.y).toBeGreaterThanOrEqual(0);
        expect(cutinBox.x + cutinBox.width).toBeLessThanOrEqual(width);
        expect(cutinBox.y + cutinBox.height).toBeLessThanOrEqual(height);

        const clipped = await page.evaluate(() => {
          const el = document.querySelector(".battle-cutin-ribbon");
          if (!(el instanceof HTMLElement)) return true;
          const copy = el.querySelector(".battle-cutin-copy");
          if (!(copy instanceof HTMLElement)) return true;
          const cr = el.getBoundingClientRect();
          const tr = copy.getBoundingClientRect();
          return tr.right > cr.right + 1 || copy.scrollWidth > copy.clientWidth + 1;
        });
        expect(clipped, `.battle-cutin-ribbon text clipped at ${width}x${height}`).toBe(false);

        const hudSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-calm",
          ".battle-foes",
          ".battle-feeling",
          ".sticker-dialogue",
          ...(checkTouch ? [".touch-menu"] : []),
        ];
        for (const selector of hudSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(cutinBox, box),
              `.battle-cutin-ribbon overlaps ${selector} at ${width}x${height}`,
            ).toBe(false);
          }
        }
        const livePopups = page.locator(".battle-popups .battle-popup");
        const popupCount = await livePopups.count();
        for (let i = 0; i < popupCount; i += 1) {
          const p = livePopups.nth(i);
          if (!(await p.isVisible())) continue;
          const pBox = await p.boundingBox();
          if (pBox !== null) {
            expect(
              overlaps(cutinBox, pBox),
              `.battle-cutin-ribbon overlaps .battle-popup[${i}] at ${width}x${height}`,
            ).toBe(false);
          }
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyTogetherCutin(1280, 720, "art/review/m613-together-cutin-1280.jpg", false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyTogetherCutin(874, 402, "art/review/m613-together-cutin-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Mid-battle Harmony Flute (F) & Rainbow Lasso (R) cut-in ribbons (1280x720 + 874x402)",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const assertCutinClear = async (
        width: number,
        height: number,
        checkTouch: boolean,
        label: string,
      ): Promise<void> => {
        const cutin = page.locator(".battle-cutin-ribbon");
        await page.waitForFunction(() => {
          const el = document.querySelector(".battle-cutin-ribbon");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        const cutinBox = await cutin.boundingBox();
        if (cutinBox === null) {
          throw new Error(
            `Expected .battle-cutin-ribbon bounding box (${label} ${width}x${height})`,
          );
        }
        expect(cutinBox.x).toBeGreaterThanOrEqual(0);
        expect(cutinBox.y).toBeGreaterThanOrEqual(0);
        expect(cutinBox.x + cutinBox.width).toBeLessThanOrEqual(width);
        expect(cutinBox.y + cutinBox.height).toBeLessThanOrEqual(height);

        const clipped = await page.evaluate(() => {
          const el = document.querySelector(".battle-cutin-ribbon");
          if (!(el instanceof HTMLElement)) return true;
          const copy = el.querySelector(".battle-cutin-copy");
          if (!(copy instanceof HTMLElement)) return true;
          const cr = el.getBoundingClientRect();
          const tr = copy.getBoundingClientRect();
          return tr.right > cr.right + 1 || copy.scrollWidth > copy.clientWidth + 1;
        });
        expect(clipped, `cut-in text clipped (${label} ${width}x${height})`).toBe(false);

        const hudSelectors = [
          ".battle-portraits",
          ".battle-energy",
          ".battle-calm",
          ".battle-foes",
          ".battle-feeling",
          ".sticker-dialogue",
          ...(checkTouch ? [".touch-menu"] : []),
        ];
        for (const selector of hudSelectors) {
          const el = page.locator(selector);
          if (!(await el.isVisible())) continue;
          const box = await el.boundingBox();
          if (box !== null) {
            expect(
              overlaps(cutinBox, box),
              `.battle-cutin-ribbon overlaps ${selector} (${label} ${width}x${height})`,
            ).toBe(false);
          }
        }
      };

      const verifyToolAssistCutins = async (
        width: number,
        height: number,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "bay-duo", 25);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await advanceUntil(page, (b) => b?.phase === "command" && b.revealed >= b.message.length);
        await step(page, 4);

        const cutin = page.locator(".battle-cutin-ribbon");
        await expect(cutin).toBeHidden();

        // 1. Trigger Harmony Flute Chorus (F) during command phase.
        await page.keyboard.down("f");
        await step(page, 2);
        await page.keyboard.up("f");
        await step(page, 6);

        await expect(cutin).toBeVisible();
        await expect(cutin).toHaveAttribute("data-cutin", /^assist:flute:/);
        await expect(cutin).toHaveAttribute("data-cutin-kind", "first-strike");
        await expect(cutin.locator(".battle-cutin-eyebrow")).toHaveText("♪ HARMONY FLUTE");
        await expect(cutin.locator(".battle-cutin-title")).toHaveText("Harmony Flute Chorus!");
        await expect(cutin.locator(".battle-cutin-sub")).toHaveText("Chorus calms every foe!");
        const fluteMedallion = cutin.locator(".battle-cutin-portraits .portrait-medallion");
        await expect(fluteMedallion).toHaveCount(1);
        await expect(fluteMedallion).toHaveAttribute("data-cast", "fae");
        await expect(fluteMedallion).toHaveAttribute("data-expression", "happy");
        await expect(fluteMedallion).toHaveAttribute("data-portrait-loaded", "true");
        await assertCutinClear(width, height, checkTouch, "flute");

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        // Stepping past the 48-tick window hides the Flute cut-in cleanly.
        await step(page, 46);
        await expect(cutin).toBeHidden();

        // 2. Trigger Rainbow Lasso Snag (R) during command phase.
        await page.keyboard.down("r");
        await step(page, 2);
        await page.keyboard.up("r");
        await step(page, 6);

        await expect(cutin).toBeVisible();
        await expect(cutin).toHaveAttribute("data-cutin", /^assist:lasso:/);
        await expect(cutin).toHaveAttribute("data-cutin-kind", "first-strike");
        await expect(cutin.locator(".battle-cutin-eyebrow")).toHaveText("➰ RAINBOW LASSO");
        await expect(cutin.locator(".battle-cutin-title")).toHaveText("Rainbow Lasso Snag!");
        await expect(cutin.locator(".battle-cutin-sub")).toHaveText("Steady Snag · +4 Coins!");
        const lassoMedallion = cutin.locator(".battle-cutin-portraits .portrait-medallion");
        await expect(lassoMedallion).toHaveCount(1);
        await expect(lassoMedallion).toHaveAttribute("data-cast", "fae");
        await expect(lassoMedallion).toHaveAttribute("data-expression", "determined");
        await expect(lassoMedallion).toHaveAttribute("data-portrait-loaded", "true");
        await assertCutinClear(width, height, checkTouch, "lasso");

        // Stepping past the 48-tick window hides the Lasso cut-in cleanly.
        await step(page, 46);
        await expect(cutin).toBeHidden();
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await verifyToolAssistCutins(1280, 720, "art/review/m615-assist-cutin-1280.jpg", false);

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await verifyToolAssistCutins(874, 402, "art/review/m615-assist-cutin-874.jpg", true);

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "@smoke Dream Encore 3-Star Victory Trophy Card ARIA, continue prompt & encore-trophy fanfare",
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const clearThreeStarMrPip = async (
        width: number,
        height: number,
        capturePath: string,
        isTouch: boolean,
      ): Promise<void> => {
        await resetPaused(page, "festival");
        await page.evaluate(() => {
          window.__cloverhollow?.settings.setTextSpeed("instant");
          window.__cloverhollow?.settings.setGentleTiming(true);
        });
        const base = await readState(page);
        const patched = serializeSave({
          ...base,
          xp: 1800,
          party: base.party.map((member) => ({ ...member, xp: 1800 })),
          encore: { bosses: {}, trophies: [] },
        });
        const imported = await page.evaluate(async (saveJson) => {
          const hook = window.__cloverhollow;
          if (hook?.save.importBackup === undefined) return false;
          return hook.save.importBackup(saveJson);
        }, patched);
        expect(imported).toBe(true);
        await step(page, 2);

        await walkToShrine(page);
        await openShrineByDialogue(page);
        const shrine = page.locator(".encore-shrine");
        await expect(shrine).toBeVisible();

        // Enable all 3 Star Challenges for a 3-Star Grand Encore against Mr. Pip.
        await page.keyboard.press("Digit1");
        await page.keyboard.press("Digit2");
        await page.keyboard.press("Digit3");
        await page.locator('[data-encore-boss="arcade-keeper"]').click();
        await page.locator(".encore-launch").click();
        await expect(shrine).toBeHidden();
        await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);

        // Clear the 3-Star rematch with real KeyZ presses until phase === "reward".
        let reachedReward = false;
        for (let guard = 0; guard < 240; guard += 1) {
          const battle = await readBattle(page);
          if (battle === null) break;
          if (battle.phase === "reward" && battle.revealed >= battle.message.length) {
            reachedReward = true;
            break;
          }
          await tapKey(page, "KeyZ", 2);
        }
        expect(reachedReward, `Reached Encore reward phase at ${width}x${height}`).toBe(true);
        await step(page, 6);

        const card = page.locator(".encore-victory-card");
        await expect(card).toBeVisible();
        await expect(card).toHaveAttribute("role", "status");
        await expect(card).toHaveAttribute("aria-live", "polite");
        await expect(card).toHaveAttribute("aria-atomic", "true");
        await expect(card).toHaveAttribute("tabindex", "0");
        await expect(card).toHaveAttribute("data-boss", "arcade-keeper");
        await expect(card).toHaveAttribute("data-stars", "3");
        await expect(card).toHaveAttribute("data-trophy", "new");
        const expectedSummary =
          "Mr. Pip soothed · 3 of 3 stars · +45 coins · New trophy: Golden Star Token Trophy";
        await expect(card).toHaveAttribute("aria-label", expectedSummary);
        await expect(card).toHaveAttribute(
          "title",
          `${expectedSummary} — Click or press Enter to continue`,
        );

        const stars = card.locator('.encore-victory-stars[role="progressbar"]');
        await expect(stars).toBeVisible();
        await expect(stars).toHaveAttribute("aria-valuemin", "0");
        await expect(stars).toHaveAttribute("aria-valuemax", "3");
        await expect(stars).toHaveAttribute("aria-valuenow", "3");
        await expect(stars).toHaveAttribute("aria-valuetext", "3/3 stars");
        await expect(stars).toHaveAttribute("aria-label", "3 of 3 Star Challenges cleared");

        const continuePill = card.locator(".encore-victory-continue");
        await expect(continuePill).toBeVisible();
        const kbdText = continuePill.locator(".encore-victory-continue-kbd");
        const touchText = continuePill.locator(".encore-victory-continue-touch");
        if (isTouch) {
          await expect(touchText).toBeVisible();
          await expect(touchText).toHaveText("Tap to continue");
          await expect(kbdText).toBeHidden();
        } else {
          await expect(kbdText).toBeVisible();
          await expect(kbdText).toHaveText("Press Enter or Click to continue");
          await expect(touchText).toBeHidden();
        }

        const medallions = card.locator(".encore-victory-portraits .portrait-medallion");
        await expect(medallions.first()).toHaveAttribute("data-portrait-loaded", "true");
        await page.waitForFunction(() => {
          const el = document.querySelector(".encore-victory-card");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });

        const cardBox = await card.boundingBox();
        const continueBox = await continuePill.boundingBox();
        const dlgBox = await page.locator(".sticker-dialogue").boundingBox();
        if (cardBox === null || continueBox === null || dlgBox === null) {
          throw new Error(`Expected victory card/continue/dialogue boxes at ${width}x${height}`);
        }
        expect(cardBox.x).toBeGreaterThanOrEqual(0);
        expect(cardBox.y).toBeGreaterThanOrEqual(0);
        expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(width);
        expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(height);
        expect(continueBox.x).toBeGreaterThanOrEqual(cardBox.x);
        expect(continueBox.y).toBeGreaterThanOrEqual(cardBox.y);
        expect(continueBox.x + continueBox.width).toBeLessThanOrEqual(
          cardBox.x + cardBox.width + 1,
        );
        expect(continueBox.y + continueBox.height).toBeLessThanOrEqual(
          cardBox.y + cardBox.height + 1,
        );
        expect(
          overlaps(cardBox, dlgBox),
          `.encore-victory-card overlaps .sticker-dialogue at ${width}x${height}`,
        ).toBe(false);

        if (isTouch) {
          const docOverflow = await page.evaluate(
            (w) => document.documentElement.scrollWidth > w,
            width,
          );
          expect(docOverflow).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(160);
          await page.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        // Confirm via keyboard Enter on desktop card or tap on phone -> awards trophy + fanfare!
        if (isTouch) {
          await card.click();
        } else {
          await card.focus();
          await expect(card).toBeFocused();
          await page.keyboard.press("Enter");
        }
        await step(page, 6);

        await expect(card).toBeHidden();
        expect(await card.getAttribute("title")).toBeNull();
        expect(await readBattle(page)).toBeNull();
        const afterState = await readState(page);
        expect(afterState.encore?.trophies ?? []).toContain("pip-star-token");
        const effects = await page.evaluate(() => window.__cloverhollow?.sound.effects() ?? []);
        expect(effects).toContain("encore-trophy");

        // Milestone 629: Sanctuary Dream Memory Shrine lavender-gold dual-ring trophy burst!
        const overworldBurst = (await renderInfo(page)).healBurst;
        expect(overworldBurst.active).toBe(true);
        expect(overworldBurst.kind).toBe("encore-trophy");
        expect(overworldBurst.particles).toBeGreaterThanOrEqual(8);
        if (
          !isTouch &&
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          // Step into peak burst bloom (elapsed ~12/32) clear of companions & shrine LOOK pill.
          await hold(page, "ArrowRight", 6);
          await hold(page, "ArrowDown", 6);
          const peakBurst = (await renderInfo(page)).healBurst;
          expect(peakBurst).toMatchObject({ active: true, kind: "encore-trophy" });
          expect(peakBurst.particles).toBeGreaterThanOrEqual(10);
          await page.waitForTimeout(80);
          await page.screenshot({
            path: "art/review/m629-encore-trophy-overworld-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }
      };

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await clearThreeStarMrPip(
          1280,
          720,
          "art/review/m627-encore-victory-card-1280.jpg",
          false,
        );

        await page.setViewportSize({ width: 874, height: 402 });
        await page.goto("./classic.html?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await clearThreeStarMrPip(
          874,
          402,
          "art/review/m627-encore-victory-card-874.jpg",
          true,
        );

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          window.__cloverhollow?.settings.setGentleTiming(false);
          window.__cloverhollow?.save.clear();
        });
      }
    },
  );
});
