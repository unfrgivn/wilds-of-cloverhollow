import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  resetPaused,
  step,
  walk,
} from "./helpers";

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
  for (let tick = 0; tick < 200; tick += 1) {
    if ((await readBattle(page))?.phase !== "check") return;
    await step(page, 1);
  }
}

async function advanceToCommand(
  page: Page,
  predicate?: (energy: number) => boolean,
): Promise<void> {
  for (let action = 0; action < 140; action += 1) {
    const battle = await readBattle(page);
    if (battle === null) throw new Error("battle ended unexpectedly");
    if (
      battle.phase === "command" &&
      (await shown(page)) &&
      (predicate === undefined || predicate(battle.energy))
    ) {
      return;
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
      await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");

      // Enter battle: starts at Life 5/5 and Magic 4/4, hiding overworld vitals.
      await enterFrogBattle(page);
      await expect(vitalsPill).toBeHidden();
      const magicRow = page.locator(".battle-magic-row");
      await expect(page.locator(".battle-leaf.is-full")).toHaveCount(5);
      await expect(magicRow).toHaveAttribute("data-magic", "4/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(4);

      // Take burst damage until energy <= 2, then cast Recover (+3 leaves, -2 MP: 4 -> 2).
      await advanceToCommand(page, (energy) => energy <= 2);
      const beforeFirstRecover = (await readBattle(page))?.energy ?? 0;
      expect(beforeFirstRecover).toBeGreaterThanOrEqual(1);
      expect(beforeFirstRecover).toBeLessThanOrEqual(2);
      await selectCommandSlot(page, 1);
      const selectedCmd = page.locator('.battle-command[aria-selected="true"]');
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Recover");
      await expect(selectedCmd.locator(".battle-command-detail")).toHaveText("+3 · 2 MP");
      await press(page);
      expect((await readBattle(page))?.energy).toBe(beforeFirstRecover + 3);
      await expect(magicRow).toHaveAttribute("data-magic", "2/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(2);

      // Advance past frog burst so Recover can spend remaining 2 MP (2 -> 0).
      await advanceToCommand(page);
      await selectCommandSlot(page, 1);
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Recover");
      await press(page);
      await expect(magicRow).toHaveAttribute("data-magic", "0/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(0);

      // With 0 MP, slot 1 switches to Breathe (+1 MP); using it restores +1 MP and spawns MP popup.
      await advanceToCommand(page);
      await selectCommandSlot(page, 1);
      await expect(selectedCmd.locator(".battle-command-label")).toHaveText("Breathe");
      await expect(selectedCmd.locator(".battle-command-detail")).toHaveText("+1 MP");
      await expect(page.locator(".sticker-subtitle")).toHaveText(
        "Take a slow breath to restore 1 MP and ready your move.",
      );
      await press(page);
      await expect(magicRow).toHaveAttribute("data-magic", "1/4");
      await expect(page.locator(".battle-magic-star.is-full")).toHaveCount(1);
      await expect(page.locator(".battle-popup-magic")).toHaveText("+1 MP ★");

      // Take burst damage down to <= 2 leaves (keeping MP at 1), then Run away.
      await advanceToCommand(page, (energy) => energy <= 2);
      const lifeBeforeRun = (await readBattle(page))?.energy ?? 0;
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

      // Eat a Snack in Journal: +2 leaves, +1 MP -> MP becomes 2/4, enabling Recover.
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
      await expect(vitalsPill).toHaveAttribute("data-magic", "4/4");
      const healToast = page.locator(".overworld-heal-toast");
      await expect(healToast).toBeVisible();
      await expect(healToast).toHaveText("Rested! Life & Magic full");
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
});
