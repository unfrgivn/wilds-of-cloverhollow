import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
  ["ArrowLeft", 35],
] as const;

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

async function enterFrogBattle(page: Page): Promise<void> {
  for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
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

async function selectSkillSlot(page: Page, targetIndex: number): Promise<void> {
  for (let tries = 0; tries < 10; tries += 1) {
    const battle = await readBattle(page);
    if (battle?.skillSelected === targetIndex) return;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  expect((await readBattle(page))?.skillSelected).toBe(targetIndex);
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

async function checkSkillTrayClearance(page: Page, label: string): Promise<void> {
  const tray = page.locator(".battle-skill-tray");
  await expect(tray).toBeVisible();
  const vp = page.viewportSize();
  const trayBox = await tray.boundingBox();
  expect(trayBox, `${label} tray box`).not.toBeNull();
  if (vp !== null && trayBox !== null) {
    expect(trayBox.x, `${label} tray left`).toBeGreaterThanOrEqual(0);
    expect(trayBox.y, `${label} tray top`).toBeGreaterThanOrEqual(0);
    expect(trayBox.x + trayBox.width, `${label} tray right`).toBeLessThanOrEqual(vp.width + 1);
    expect(trayBox.y + trayBox.height, `${label} tray bottom`).toBeLessThanOrEqual(vp.height + 1);
  }
  await expectNoOverlap(tray, page.locator(".battle-energy"), `${label} tray/energy`);
  await expectNoOverlap(tray, page.locator(".sticker-dialogue"), `${label} tray/dialogue`);
  const foes = page.locator(".battle-foes");
  if (await foes.isVisible()) {
    await expectNoOverlap(tray, foes, `${label} tray/foes`);
  }
  const calm = page.locator(".battle-calm");
  if (await calm.isVisible()) {
    await expectNoOverlap(tray, calm, `${label} tray/calm`);
  }
}

test.describe("Character skill progression", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "real keys & clicks: Lv 1-2 basics, Lv 3 stagger unlock, Lv 11 tray, Low-MP guard, Journal",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      // 1a. Lv 1 frog battle has NO Skills command yet.
      await enterFrogBattle(page);
      await advanceToCommand(page);
      await expect(page.locator(".battle-command-label")).toHaveText([
        "Soothe",
        "Recover",
        "Snack",
        "Run",
      ]);

      // 1b. Lv 2 (60 XP, right below Lv 3 = 76 XP) ALSO omits Skills on both Fae and Maddie.
      await resetPaused(page, "plaza");
      await runConsoleCommands(page, ["xp fae 60", "xp maddie 60"]);
      await enterFrogBattle(page);
      await advanceToCommand(page);
      await expect(page.locator(".battle-command-label")).toHaveText([
        "Soothe",
        "Recover",
        "Snack",
        "Run",
      ]);

      // Win the frog battle (+20 XP -> 80 XP = Lv 3) with real keys:
      // Fae unlocks Lullaby Glow at Lv 3 while Maddie does NOT unlock yet (proving the stagger!).
      for (let action = 0; action < 180; action += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        if (battle.phase === "check" && battle.check !== null) {
          await playBattleCheck(page);
          await step(page, 1);
        } else {
          await press(page);
        }
      }
      expect(await readBattle(page)).toBeNull();
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-text-revealed")).toHaveText(
        "Fae reached level 3! Power +2. Learned Lullaby Glow!",
      );
      await press(page);
      if (await page.locator(".sticker-dialogue").isVisible()) {
        await expect(page.locator(".sticker-text-revealed")).toHaveText(
          "Maddie reached level 3! Power +2.",
        );
        await press(page);
      }
      await expect(page.locator(".sticker-dialogue")).toBeHidden();

      // 2. Journal at Lv 3 shows Fae's Lullaby Glow + Next Lv 5: Brush Flurry,
      // while Maddie still has 0 learned chips + Next Lv 4: Double Pounce.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      const faeCardLv3 = page.locator(".journal-member").first();
      await expect(faeCardLv3.locator(".journal-skill-chip")).toHaveText(["Lullaby Glow · 2 MP"]);
      await expect(faeCardLv3.locator(".journal-skill-next")).toHaveText("Next Lv 5: Brush Flurry");
      const maddieCardLv3 = page.locator(".journal-member").nth(1);
      await expect(maddieCardLv3.locator(".journal-skill-chip")).toHaveCount(0);
      await expect(maddieCardLv3.locator(".journal-skill-next")).toHaveText(
        "Next Lv 4: Double Pounce",
      );
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();

      // 3. Full progressed party (Lv 11 Fae/Maddie/Sue/Jordan) in bay-duo battle.
      await resetPaused(page, "bay-duo");
      await runConsoleCommands(page, [
        "level fae 11",
        "level maddie 11",
        "level sue 11",
        "level jordan 11",
      ]);
      await advanceToCommand(page);

      // Verify Skills appears at index 4 and shows subtitle preview on highlight.
      await expect(page.locator(".battle-command-label")).toHaveText([
        "Soothe",
        "Recover",
        "Snack",
        "Run",
        "Skills",
      ]);
      await selectCommandSlot(page, 4);
      await expect(page.locator(".sticker-subtitle")).toHaveText(
        "Choose a learned attack or spell.",
      );

      // Press Enter to open Skill Tray and inspect Fae's 5 skills + Back.
      await press(page, "Enter");
      const tray = page.locator(".battle-skill-tray");
      await expect(tray).toBeVisible();
      await expect(tray.locator(".battle-skill-name")).toHaveText([
        "Lullaby Glow",
        "Brush Flurry",
        "Clover Shield",
        "Starlight Chorus",
        "Prism Lullaby",
        "Back",
      ]);
      await expect(tray.locator(".battle-skill-kind:not([hidden])")).toHaveText([
        "Spell",
        "Attack",
        "Spell",
        "Spell",
        "★ Spell",
      ]);
      await expect(page.locator(".sticker-subtitle")).toContainText(
        "Warm lantern hum calms one critter and makes it Sleepy (2t).",
      );
      await checkSkillTrayClearance(page, "desktop-1280");
      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/skills-tray-desktop.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Press Escape -> Skill Tray closes cleanly without firing Together! or spending a turn.
      await press(page, "Escape");
      await expect(tray).toBeHidden();
      await expect(page.locator(".battle-commands")).toBeVisible();
      const afterEscape = await readBattle(page);
      expect(afterEscape?.phase).toBe("command");
      expect(afterEscape?.turn).toBe(1);
      expect(afterEscape?.skillMenu).not.toBe(true);

      // Re-open Skill Tray, select Lullaby Glow with real keys -> -2 MP, direct RNG result, Sleepy.
      await press(page, "Enter");
      await expect(tray).toBeVisible();
      await selectSkillSlot(page, 0);
      const magicRow = page.locator(".battle-magic-row");
      await expect(magicRow).toHaveAttribute("data-magic", "9/9");
      await press(page, "Enter");
      await expect(magicRow).toHaveAttribute("data-magic", "7/9");
      const afterLullaby = await readBattle(page);
      expect(afterLullaby?.phase).toBe("result");
      expect(afterLullaby?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(afterLullaby?.lastGrade);
      const pupAfterLullaby = afterLullaby?.foes?.[0]?.calm ?? 0;
      expect(pupAfterLullaby).toBeGreaterThan(0);
      await expect(page.locator('.battle-status-pill[data-status="sleepy"]')).toBeVisible();

      // Advance past enemy burst to Turn 2 (Sue's turn).
      await advanceToCommand(page);
      const turn2Labels = await page.locator(".battle-command-label").allTextContents();
      expect(turn2Labels.slice(0, 5)).toEqual(["Cast", "Recover", "Snack", "Run", "Skills"]);
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await expect(tray).toBeVisible();
      await expect(tray.locator(".battle-skill-name")).toHaveText([
        "Bubble Dome",
        "Skip Stone",
        "Tide Wave",
        "Rainbow Net",
        "Bubble Reef Chorus",
        "Back",
      ]);

      // Click Bubble Dome -> instant result, Bubbled pill, Sue -2 MP (10 -> 8), calm rises.
      await tray.locator('.battle-skill-item[data-skill="skill:bubble-dome"]').click();
      await step(page, 2);
      const afterBubble = await readBattle(page);
      expect(afterBubble?.phase).toBe("result");
      expect(afterBubble?.check).toBeNull();
      expect(afterBubble?.foes?.[0]?.calm ?? 0).toBeGreaterThan(pupAfterLullaby);
      await expect(magicRow).toHaveAttribute("data-magic", "8/10");
      await expect(page.locator('.battle-status-pill[data-status="bubbled"]')).toBeVisible();

      // Turn 3 (Jordan: Campfire Glow, 3 MP -> 3/6) & Turn 4 (Maddie: Double Pounce, 0 MP).
      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await tray.locator('.battle-skill-item[data-skill="skill:campfire-glow"]').click();
      await step(page, 2);
      await expect(magicRow).toHaveAttribute("data-magic", "3/6");

      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await tray.locator('.battle-skill-item[data-skill="skill:double-pounce"]').click();
      await step(page, 2);
      const afterPounce = await readBattle(page);
      expect(afterPounce?.phase).toBe("result");
      expect(afterPounce?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(afterPounce?.lastGrade);

      // Turn 5 (Fae: 7/9 MP): cast Clover Shield (3 MP -> 4/9), then Turn 9 Recover (2 MP -> 2/9)
      // so Fae arrives with 2/9 MP and Starlight Chorus (4 MP) is disabled!
      await advanceToCommand(page);
      await expect(magicRow).toHaveAttribute("data-magic", "7/9");
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await tray.locator('.battle-skill-item[data-skill="skill:clover-shield"]').click();
      await step(page, 2);
      await expect(magicRow).toHaveAttribute("data-magic", "4/9");

      // Turns 6..8 (Sue, Jordan, Maddie): Recover (0 calm) to cycle cleanly back to Fae.
      for (let skipTurn = 0; skipTurn < 3; skipTurn += 1) {
        await advanceToCommand(page);
        await selectCommandSlot(page, 1);
        await press(page, "Enter");
        const allyBtn = page.locator('[data-ally-target-tray="open"] [data-ally-target="fae"]');
        if (await allyBtn.isVisible()) {
          await allyBtn.click();
          await step(page, 2);
        }
      }

      // Turn 9 (Fae: 4/9 MP): Recover Fae (2 MP -> 2/9), then cycle back to Fae at 2/9 MP.
      await advanceToCommand(page);
      await selectCommandSlot(page, 1);
      await press(page, "Enter");
      const faeRecoverBtn = page.locator('[data-ally-target-tray="open"] [data-ally-target="fae"]');
      if (await faeRecoverBtn.isVisible()) {
        await faeRecoverBtn.click();
        await step(page, 2);
      }
      await expect(magicRow).toHaveAttribute("data-magic", "2/9");
      for (let skipTurn = 0; skipTurn < 3; skipTurn += 1) {
        await advanceToCommand(page);
        await selectCommandSlot(page, 1);
        await press(page, "Enter");
        const allyBtn = page.locator('[data-ally-target-tray="open"] [data-ally-target="fae"]');
        if (await allyBtn.isVisible()) {
          await allyBtn.click();
          await step(page, 2);
        }
      }

      // Fae's turn with 2/9 MP: Starlight Chorus (4 MP) is disabled and un-launchable.
      await advanceToCommand(page);
      await expect(magicRow).toHaveAttribute("data-magic", "2/9");
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await expect(tray).toBeVisible();
      await selectSkillSlot(page, 3);
      const starlightBtn = tray.locator('.battle-skill-item[data-skill="skill:starlight-chorus"]');
      await expect(starlightBtn).toHaveAttribute("aria-disabled", "true");
      await expect(page.locator(".sticker-subtitle")).toContainText("Needs 4 MP");

      // Neither Enter nor direct click launches the Low-MP skill.
      await press(page, "Enter");
      await starlightBtn.click({ force: true });
      await step(page, 1);
      expect((await readBattle(page))?.skillMenu).toBe(true);
      await expect(magicRow).toHaveAttribute("data-magic", "2/9");

      // Close tray and Run to Bay overworld, then open Journal to inspect all 4 Lv 11 cards.
      await press(page, "Escape");
      await selectCommandSlot(page, 3);
      await press(page, "Enter");
      for (let i = 0; i < 8 && (await readBattle(page)) !== null; i += 1) {
        await press(page, "Enter");
      }
      expect(await readBattle(page)).toBeNull();
      expect((await readState(page)).party.map((m) => m.id)).toEqual(["sue", "jordan", "maddie"]);

      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      const cards = page.locator(".journal-member");
      await expect(cards).toHaveCount(4);
      await expect(cards.nth(0).locator(".journal-skill-chip")).toHaveText([
        "Lullaby Glow · 2 MP",
        "Brush Flurry",
        "Clover Shield · 3 MP",
        "Starlight Chorus · 4 MP",
        "Prism Lullaby · 3 MP",
      ]);
      await expect(cards.nth(1).locator(".journal-skill-chip")).toHaveText([
        "Bubble Dome · 2 MP",
        "Skip Stone",
        "Tide Wave · 3 MP",
        "Rainbow Net",
        "Bubble Reef Chorus · 3 MP",
      ]);
      await expect(cards.nth(2).locator(".journal-skill-chip")).toHaveText([
        "Acorn Lob",
        "Pine Breeze · 2 MP",
        "Campfire Glow · 3 MP",
        "Comet Toss",
      ]);
      await expect(cards.nth(2).locator(".journal-skill-next")).toHaveText(
        "Next Lv 12: Trailblazer Campfire",
      );
      await expect(cards.nth(3).locator(".journal-skill-chip")).toHaveText([
        "Double Pounce",
        "Cozy Purr · 2 MP",
        "Yarn Whirl",
        "Moonbeam Nap · 3 MP",
        "Sunbeam Nap · 3 MP",
      ]);
      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/skills-journal.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
    },
  );

  test(
    "phone 874x402 layout clearance: skill tray stays clear of HUD and dialogue",
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));

      // Multi-foe bay-duo at Lv 11 on phone viewport.
      await resetPaused(page, "bay-duo");
      await runConsoleCommands(page, [
        "level fae 11",
        "level maddie 11",
        "level sue 11",
        "level jordan 11",
      ]);
      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await expect(page.locator(".battle-skill-tray .battle-skill-item")).toHaveCount(6);
      await checkSkillTrayClearance(page, "phone-874-multi");
      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/skills-tray-phone.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Single-foe plaza frog battle at Lv 11 on phone viewport (checks .battle-calm clearance).
      await resetPaused(page, "plaza");
      await runConsoleCommands(page, ["level fae 11"]);
      await enterFrogBattle(page);
      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await press(page, "Enter");
      await expect(page.locator(".battle-skill-tray .battle-skill-item")).toHaveCount(6);
      await checkSkillTrayClearance(page, "phone-874-single");
      await context.close();
    },
  );
});
