import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

const VALID_GRADES = ["great", "good", "miss"] as const;

async function pressKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

type RestAction = "attack" | "recover-fae" | "recover-mad" | "snack-fae" | "snack-mad";

// Deterministic stall plans for losing the plaza Fountain Frog battle under RNG
// (matching tools/sim/record-frog.ts for fresh seed=1 and after Turn 1 Soothe miss).
const FRESH_REST_PLAN: readonly RestAction[] = [
  "snack-fae", "recover-mad", "recover-mad", "recover-fae", "recover-mad",
  "recover-fae", "snack-mad", "recover-mad", "recover-fae", "recover-fae",
  "recover-fae", "recover-fae", "attack", "attack", "attack",
];

const AFTER_MISS_REST_PLAN: readonly RestAction[] = [
  "attack", "recover-fae", "recover-fae", "recover-fae", "recover-fae",
  "recover-fae", "recover-fae", "recover-fae", "recover-fae", "recover-fae",
  "recover-fae", "recover-fae", "recover-fae", "attack",
];

async function loseFrogBattle(
  page: Page,
  plan: readonly RestAction[] = FRESH_REST_PLAN,
): Promise<void> {
  let stepIndex = 0;
  let pendingTarget = 0;
  for (let action = 0; action < 320; action += 1) {
    const battle = await readBattle(page);
    if (battle === null || battle.phase === "rest") break;
    if (battle.phase === "command" && (await shown(page))) {
      if (battle.allyTarget !== undefined) {
        if (battle.allyTarget.selected !== pendingTarget) {
          await hold(page, "ArrowDown", 1);
          await step(page, 1);
          continue;
        }
        await press(page);
        continue;
      }
      const act = plan[stepIndex] ?? "attack";
      pendingTarget = act.endsWith("-mad") ? 1 : 0;
      const playResting = (battle.actorIndex ?? 0) === 1 && (battle.rest.play ?? 0) > 0;
      const wantIdx = act === "attack"
        ? (playResting ? 1 : 0)
        : act.startsWith("snack")
          ? 2
          : 1;
      if (battle.selected !== wantIdx) {
        await hold(page, "ArrowDown", 1);
        await step(page, 1);
        continue;
      }
      stepIndex += 1;
    }
    await press(page);
  }
}

async function selectAllyTarget(page: Page, targetId: string): Promise<void> {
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

// One press of Enter, then a released tick so the next press is a new edge.
async function press(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

// From the plaza fixture (the fountain spawn) to beside the frog; walking
// left from there enters his touch circle at (1062, 855).
const approach = [["ArrowDown", 25], ["ArrowLeft", 15], ["ArrowDown", 50]] as const;

async function shown(page: Page): Promise<boolean> {
  const battle = (await readBattle(page));
  return battle !== null && battle.revealed >= battle.message.length;
}

test.describe("frog battle", () => {
  test.setTimeout(longFlowTimeout);

  test("real keys: calm the frog, win his sticker, and talk with him", { tag: "@smoke" },
    async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza");
    for (const [key, ticks] of approach) await hold(page, key, ticks);
    const before = await renderInfo(page);
    expect(before.critters).toEqual([
      { id: "fountain-frog", kind: "fountain-frog", frame: "chaos_idle_01", x: 1000, y: 820 },
    ]);
    expect(before.drawOrder.map((item) => item.label))
      .toEqual(expect.arrayContaining(["critter:fountain-frog", "critter:fountain-frog:aura"]));
    await expect(page).toHaveScreenshot("overworld-frog-chaos.png");
    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    const entry = (await readState(page)).player;

    const seen = new Set<string>();
    const track = page.locator(".battle-calm-track");
    const fill = page.locator(".battle-calm-fill");
    const meterValues: number[] = [];
    for (let action = 0; action < 120; action += 1) {
      const battle = (await readBattle(page));
      if (battle === null) break;
      if (battle.phase === "intro" && !seen.has("intro") && await shown(page)) {
        seen.add("intro");
        // Countdown battle meter starts full (100% fizz remaining).
        await expect(track).toHaveAttribute("aria-label", "Lv 2 · Fizzy Frog fizz");
        await expect(track).toHaveAttribute("aria-valuenow", "100");
        expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 100%");
        meterValues.push(100);
        await expect(page.locator(".sticker-text-revealed")).toHaveText(
          "A fizzy frog hops out of the fountain, puffing pink bubbles!");
        await expect(page).toHaveScreenshot("battle-intro.png");
      }
      expect(battle.phase).not.toBe("check");
      expect(battle.check).toBeNull();
      if (battle.phase === "result") {
        seen.add("result");
        expect(VALID_GRADES).toContain(battle.lastGrade);
        const expectedPct = Math.round((1 - battle.calm / 100) * 100);
        await expect(track).toHaveAttribute("aria-valuenow", String(expectedPct));
        const last = meterValues.at(-1) ?? 101;
        expect(expectedPct).toBeLessThanOrEqual(last);
        if (expectedPct < last) meterValues.push(expectedPct);
      }
      if (battle.phase === "burstResult") {
        seen.add("burstResult");
        expect(VALID_GRADES).toContain(battle.lastGrade);
      }
      if (battle.phase === "soothed" && !seen.has("soothed")) {
        seen.add("soothed");
        await expect(track).toHaveAttribute("aria-valuenow", "0");
        expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 0%");
        if (meterValues.at(-1) !== 0) meterValues.push(0);
      }
      if (battle.phase === "reward" && await shown(page)) {
        await expect(page.locator(".battle-reward")).toBeVisible();
        await expect(page.locator(".battle-reward-name")).toHaveText("Fountain Frog");
        await expect(page.locator(".battle-hud")).toBeHidden();
        await expect(page).toHaveScreenshot("battle-reward.png");
      }
      await press(page);
    }

    const after = await readState(page);
    expect(after.battle, "the battle ends").toBeNull();
    expect(after.critters["fountain-frog"]).toBe("calm");
    expect(after.stickers).toEqual(["fountain-frog"]);
    expect(after.player).toEqual(entry);
    await expect(page.locator("html")).not.toHaveAttribute("data-battle", "open");
    expect(meterValues[0]).toBe(100);
    expect(meterValues.at(-1)).toBe(0);
    expect(meterValues.length).toBeGreaterThanOrEqual(3);
    expect([...seen].sort()).toEqual(["burstResult", "intro", "result", "soothed"]);
    await step(page, 2);
    // Dismiss any post-battle level-up notices (e.g. Maddie leveling up after Play).
    for (let notices = 0; notices < 6; notices += 1) {
      if (!(await page.locator(".sticker-dialogue").isVisible())) break;
      await press(page);
    }
    expect((await renderInfo(page)).critters)
      .toEqual([
        { id: "fountain-frog", kind: "fountain-frog", frame: "calm_idle_01", x: 1000, y: 820 },
      ]);
    await expect(page).toHaveScreenshot("overworld-frog-calm.png");

    // Walking into the calm frog starts no battle; he talks instead.
    await hold(page, "ArrowLeft", 4);
    expect((await readBattle(page))).toBeNull();
    const prompt = page.locator(".sticker-prompt");
    await expect(prompt).toBeVisible();
    await expect(prompt.locator("span")).toHaveText("TALK");
    await press(page);
    await step(page, 120);
    await expect(page.locator(".sticker-speaker")).toHaveText("FOUNTAIN FROG", {
      useInnerText: true });
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "Ribbit! Thank you for the gentle rhythm, Fae. My brain finally stopped doing backflips!");
    await press(page);
    await step(page, 220);
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "Something fizzy and purple splashed into my fountain last night." +
        " Tasted like trouble, smelled like grape thunder!");
    await press(page);
    await expect(page.locator(".sticker-dialogue")).toBeHidden();
    await press(page);
    await step(page, 220);
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      "Ribbit! The fountain is humming in tune again, and not a single bubble smells like candy.");
  });

  test("touch: run away by tapping the Run sticker", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 874, height: 402 },
      hasTouch: true });
    const page = await context.newPage();
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza");
    for (const [key, ticks] of approach) await hold(page, key, ticks);
    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    await expect(page.locator("html")).not.toHaveAttribute("data-battle-commands", "open");
    await expect(page.locator(".touch-stick")).toBeHidden();
    await expect(page.locator(".touch-confirm")).toHaveCount(0);
    await expect(page.locator(".touch-cancel")).toHaveCount(0);
    await expect(page.locator(".touch-menu")).toBeHidden();
    const entry = (await readState(page)).player;
    const tap = async (selector: string): Promise<void> => {
      const bounds = await page.locator(selector).boundingBox();
      if (bounds === null) throw new Error(`${selector} is not visible`);
      await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await step(page, 2);
    };
    const tapOpenStage = async (): Promise<void> => {
      const dialogueBounds = await page.locator(".sticker-dialogue").boundingBox();
      if (dialogueBounds === null) throw new Error(".sticker-dialogue is not visible");
      const stageY = Math.max(120, Math.round(dialogueBounds.y / 2));
      expect(stageY).toBeLessThan(dialogueBounds.y);
      await page.touchscreen.tap(437, stageY);
      await step(page, 2);
    };

    // During intro, dialogue uses full width and tapping open stage advances text.
    const introDialogueBox = await page.locator(".sticker-dialogue").boundingBox();
    if (introDialogueBox === null) throw new Error("intro dialogue missing");
    expect(introDialogueBox.width).toBeGreaterThan(750);
    await expect(page.locator(".dialogue-advance-tap")).toBeVisible();
    for (let taps = 0; taps < 8; taps += 1) {
      const battle = (await readBattle(page));
      if (battle?.phase === "command" && await shown(page)) break;
      await tapOpenStage();
    }

    // In command phase, dialogue narrows for bottom-right commands with no green pre-selection.
    await expect(page.locator("html")).toHaveAttribute("data-battle-commands", "open");
    await expect(page.locator(".battle-command")).toHaveCount(4);
    await expect(page.locator(".sticker-subtitle")).toBeHidden();
    const commandDialogueBox = await page.locator(".sticker-dialogue").boundingBox();
    const commandsBox = await page.locator(".battle-commands").boundingBox();
    if (commandDialogueBox === null || commandsBox === null)
      throw new Error("command phase boxes missing");
    expect(commandDialogueBox.width).toBeLessThan(introDialogueBox.width - 200);
    expect(Math.abs(commandsBox.y + commandsBox.height - (402 - 20))).toBeLessThanOrEqual(2);
    const selectedStyle = await page
      .locator('.battle-command[aria-selected="true"]')
      .evaluate((node) => ({
        backgroundColor: getComputedStyle(node).backgroundColor,
        transform: getComputedStyle(node).transform,
        beforeDisplay: getComputedStyle(node, "::before").display,
      }));
    expect(selectedStyle.backgroundColor).toBe("rgb(255, 253, 247)");
    expect(selectedStyle.transform).toBe("none");
    expect(selectedStyle.beforeDisplay).toBe("none");

    // Single tap on Run executes immediately; run text returns to full width & taps anywhere.
    await tap(".battle-command:has-text('Run')");
    expect((await readBattle(page))?.phase).toBe("run");
    await expect(page.locator("html")).not.toHaveAttribute("data-battle-commands", "open");
    const runDialogueBox = await page.locator(".sticker-dialogue").boundingBox();
    if (runDialogueBox === null) throw new Error("run dialogue missing");
    expect(runDialogueBox.width).toBeGreaterThan(commandDialogueBox.width + 200);
    for (let taps = 0; taps < 4 && (await readBattle(page)) !== null; taps += 1)
      await tapOpenStage();
    const after = await readState(page);
    expect(after.battle).toBeNull();
    expect(after.critters["fountain-frog"]).toBe("chaos");
    expect(after.player).toEqual(entry);
    await expect(page.locator("html")).not.toHaveAttribute("data-battle", "open");
    await context.close();
  });

  test("real keys: enemy battle meter starts at 100% fizz and counts down to 0%", {
    tag: "@smoke",
  }, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza");
    for (const [key, ticks] of approach) await hold(page, key, ticks);
    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

    const track = page.locator(".battle-calm-track");
    const fill = page.locator(".battle-calm-fill");
    await expect(track).toHaveAttribute("aria-label", /fizz$/);
    await expect(track).toHaveAttribute("aria-valuenow", "100");
    expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 100%");

    const meterValues: number[] = [100];
    let sawSoothedZero = false;
    for (let action = 0; action < 140; action += 1) {
      const battle = await readBattle(page);
      if (battle === null) break;
      expect(battle.phase).not.toBe("check");
      if (
        battle.phase === "command" ||
        battle.phase === "result" ||
        battle.phase === "burstResult" ||
        battle.phase === "soothed"
      ) {
        const expectedPct = Math.round((1 - battle.calm / 100) * 100);
        await expect(track).toHaveAttribute("aria-valuenow", String(expectedPct));
        const last = meterValues.at(-1) ?? 101;
        expect(expectedPct).toBeLessThanOrEqual(last);
        if (expectedPct < last) meterValues.push(expectedPct);
      }
      if (battle.phase === "soothed" && !sawSoothedZero) {
        sawSoothedZero = true;
        await expect(track).toHaveAttribute("aria-valuenow", "0");
        expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 0%");
      }
      await press(page);
    }
    expect(sawSoothedZero).toBe(true);
    expect(meterValues[0]).toBe(100);
    expect(meterValues.at(-1)).toBe(0);
    expect(meterValues.length).toBeGreaterThanOrEqual(4);
  });

  test("real keys: missing Soothe deals 0 calm and losing plays defeat cutscene + options",
    { tag: "@smoke" }, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      const fountainSpawn = (await readState(page)).player;
      for (const [key, ticks] of approach) await hold(page, key, ticks);
      // Persist an explicit save right before entering the frog battle.
      const savedHash = await page.evaluate(async () => {
        const hook = window.__cloverhollow!;
        const backup = hook.save.exportBackup?.();
        if (!backup) throw new Error("missing exportBackup");
        const ok = await hook.save.importBackup?.(backup);
        if (!ok) throw new Error("importBackup failed");
        return hook.hash();
      });
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

      const track = page.locator(".battle-calm-track");
      const fill = page.locator(".battle-calm-fill");

      // Advance through intro to command, pick Soothe; on seed=1 RNG rolls MISS directly.
      for (let i = 0; i < 20; i += 1) {
        const battle = await readBattle(page);
        if (battle?.phase === "command" && await shown(page)) break;
        await press(page);
      }
      await press(page);
      const missed = await readBattle(page);
      expect(missed?.phase).toBe("result");
      expect(missed?.check).toBeNull();
      expect(missed?.lastGrade).toBe("miss");
      expect(missed?.calm).toBe(0);
      await expect(page.locator(".battle-popup")).toContainText(["MISS!"]);
      await expect(track).toHaveAttribute("aria-valuenow", "100");
      expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 100%");

      // Stall until every party member reaches 0 HP -> phase === "rest".
      await loseFrogBattle(page, AFTER_MISS_REST_PLAN);
      const resting = await readBattle(page);
      expect(resting?.phase).toBe("rest");
      expect(resting?.energy).toBeLessThanOrEqual(0);
      expect(resting?.partyVitals?.fae?.life).toBe(0);
      expect(resting?.partyVitals?.maddie?.life).toBe(0);
      await expect(page.locator("html")).toHaveAttribute("data-defeat", "open");
      await expect(page.locator(".battle-hud")).toBeHidden();
      await expect(page.locator(".sticker-dialogue")).toBeHidden();
      await expect(page.locator(".battle-defeat")).toBeHidden();

      // Verify all 5 defeat cutscene stages: fade -> spin -> kneel -> fall -> settled.
      await step(page, 10);
      const fadeInfo = (await renderInfo(page)).battle.defeat;
      expect(fadeInfo?.stage).toBe("fade");
      expect(fadeInfo?.blackout).toBeGreaterThan(0);
      expect(fadeInfo?.blackout).toBeLessThan(1);
      expect(fadeInfo?.optionsReady).toBe(false);

      await step(page, 20);
      const spinInfo = (await renderInfo(page)).battle.defeat;
      expect(spinInfo?.stage).toBe("spin");
      expect(spinInfo?.blackout).toBe(1);
      expect(spinInfo?.optionsReady).toBe(false);

      await step(page, 54);
      const kneelInfo = (await renderInfo(page)).battle.defeat;
      expect(kneelInfo?.stage).toBe("kneel");
      expect(kneelInfo?.frame).toBe("faint_kneel");
      expect(kneelInfo?.optionsReady).toBe(false);

      await step(page, 12);
      const fallInfo = (await renderInfo(page)).battle.defeat;
      expect(fallInfo?.stage).toBe("fall");
      expect(fallInfo?.frame).toBe("faint_down");
      expect(fallInfo?.optionsReady).toBe(false);

      await step(page, 20);
      const settledInfo = (await renderInfo(page)).battle.defeat;
      expect(settledInfo?.stage).toBe("settled");
      expect(settledInfo?.frame).toBe("faint_down");
      expect(settledInfo?.optionsReady).toBe(true);
      await expect(page.locator(".battle-defeat")).toBeVisible();
      await expect(page.locator('.battle-defeat-option[data-id="resume"]'))
        .toHaveAttribute("aria-selected", "true");

      // Real "z" key resumes exact saved state hash on the confirm tick.
      await page.keyboard.down("z");
      await step(page, 1);
      await page.keyboard.up("z");
      const resumed = await readState(page);
      expect(resumed.battle).toBeNull();
      expect(await page.evaluate(() => window.__cloverhollow!.hash())).toBe(savedHash);
      await expect(page.locator(".battle-defeat")).toBeHidden();
      await expect(page.locator("html")).not.toHaveAttribute("data-defeat", "open");
      await step(page, 1);

      // Re-enter frog battle, lose again, and choose "Main menu" via ArrowRight + z.
      await hold(page, "ArrowLeft", 35);
      await loseFrogBattle(page);
      await step(page, 114);
      await expect(page.locator(".battle-defeat")).toBeVisible();
      await pressKey(page, "ArrowRight");
      await expect(page.locator('.battle-defeat-option[data-id="title"]'))
        .toHaveAttribute("aria-selected", "true");
      await pressKey(page, "z");
      expect(await page.evaluate(() => window.__cloverhollow!.boot.title())).toBe("continue");
      await expect(page.locator("html")).toHaveAttribute("data-title", "open");
      await expect(page.locator(".battle-defeat")).toBeHidden();

      // Clear save and verify no-save fallback respawns cleanly at safeSpot (plaza.fountain).
      await page.evaluate(() => window.__cloverhollow!.save.clear());
      await resetPaused(page, "plaza");
      for (const [key, ticks] of approach) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await loseFrogBattle(page);
      await step(page, 114);
      await expect(page.locator('.battle-defeat-option[data-id="resume"]'))
        .toContainText("safe spot");
      await page.keyboard.down("z");
      await step(page, 1);
      await page.keyboard.up("z");
      const fallback = await readState(page);
      expect(fallback.battle).toBeNull();
      expect(fallback.area).toBe("plaza");
      expect(fallback.player).toEqual(fountainSpawn);
      expect(fallback.critters["fountain-frog"]).toBe("chaos");
      await expect(page.locator("html")).not.toHaveAttribute("data-battle", "open");
      await expect(page.locator("html")).not.toHaveAttribute("data-defeat", "open");
    });

  test("real keys: Recover displays +3 leaves and restores 3 energy after burst damage",
    { tag: "@smoke" }, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      for (const [key, ticks] of approach) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

      // Take burst damage without spending Fae's MP until Fae's turn arrives with energy <= 2
      // leaves.
      for (let action = 0; action < 200; action += 1) {
        const battle = await readBattle(page);
        if (battle === null) throw new Error("battle ended unexpectedly");
        if (
          battle.phase === "command" &&
          (await shown(page)) &&
          battle.allyTarget === undefined &&
          (battle.actorIndex ?? 0) === 0 &&
          battle.energy <= 2
        ) {
          break;
        }
        if (battle.phase === "command" && (await shown(page))) {
          if (battle.allyTarget !== undefined) {
            if (battle.allyTarget.selected !== 1) {
              await hold(page, "ArrowDown", 1);
              await step(page, 1);
              continue;
            }
            await press(page);
            continue;
          }
          const snacks = (await readState(page)).snacks;
          // Maddie uses Recover on Maddie (0 calm); Fae uses Snack on Maddie while snacks remain
          // (0 MP spent, heals Maddie not Fae), then Soothe (0 MP spent) until burst drops
          // Fae <= 2.
          const wantIdx = (battle.actorIndex ?? 0) === 1 ? 1 : (snacks > 0 ? 2 : 0);
          if (battle.selected !== wantIdx) {
            await hold(page, "ArrowDown", 1);
            await step(page, 1);
            continue;
          }
        }
        await press(page);
      }

      const lowEnergy = await readBattle(page);
      expect(lowEnergy?.phase).toBe("command");
      expect(lowEnergy?.actorIndex ?? 0).toBe(0);
      const beforeEnergy = lowEnergy?.energy ?? 0;
      expect(beforeEnergy).toBeGreaterThanOrEqual(1);
      expect(beforeEnergy).toBeLessThanOrEqual(2);

      // Select Recover with real keys if the cursor is not already on it.
      if (lowEnergy?.selected !== 1) {
        await hold(page, "ArrowDown", 1);
        await step(page, 1);
      }
      expect((await readBattle(page))?.selected).toBe(1);
      const selectedButton = page.locator('.battle-command[aria-selected="true"]');
      await expect(selectedButton.locator(".battle-command-label")).toHaveText("Recover");
      await expect(selectedButton.locator(".battle-command-detail")).toHaveText("+3 · 2 MP");
      await expect(page.locator(".sticker-subtitle")).toHaveText(
        "Cast Recover (2 MP) to restore 3 leaves and ready your move.",
      );
      const magicRow = page.locator(".battle-magic-row");
      await expect(magicRow).toHaveAttribute("data-magic", "4/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(4);

      // Confirm Recover -> pick Fae in Ally Target Tray -> verify +3 leaves and 2 MP spent.
      await press(page);
      await selectAllyTarget(page, "fae");
      const afterRecover = await readBattle(page);
      expect(afterRecover?.phase).toBe("result");
      expect(afterRecover?.command).toBe("recover");
      expect(afterRecover?.energy).toBe(beforeEnergy + 3);
      await expect(page.locator(".battle-leaf.is-full")).toHaveCount(beforeEnergy + 3);
      await expect(magicRow).toHaveAttribute("data-magic", "2/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(2);
    });
});
