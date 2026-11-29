import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, readState, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string, holdTicks = 1, afterTicks = 1): Promise<void> {
  await page.keyboard.down(key);
  await step(page, holdTicks);
  await page.keyboard.up(key);
  await step(page, afterTicks);
}

async function seedOverworldLoadout(
  page: Page,
  rng: number,
  pins: readonly string[],
  snacks = 5,
): Promise<void> {
  const current = await readState(page);
  const raw = JSON.stringify({
    version: 11,
    state: {
      ...current,
      rng,
      snacks,
      badges: [...pins],
      equippedBadges: [...pins],
    },
  });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched loadout + rng").toBe(true);
  await step(page, 2);
}

async function walkToFrogCommand(page: Page): Promise<void> {
  await hold(page, "ArrowDown", 25);
  await hold(page, "ArrowLeft", 15);
  await hold(page, "ArrowDown", 50);
  await hold(page, "ArrowLeft", 35);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
  for (let i = 0; i < 24; i += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("Plaza Fountain Frog battle never reached command phase");
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.waitForFunction(() => {
    const popup = document.querySelector<HTMLElement>(".battle-popups .battle-popup");
    return popup !== null && Number(getComputedStyle(popup).opacity) >= 0.99;
  }, undefined, { timeout: 1000 }).catch(() => undefined);
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe(
  "Milestone 434: Lucky Dodge, Counter-Bell Riposte & Treat-Saver VFX + Charm-Pin Popups",
  () => {
    test(
      "renders Counter-Bell + Lucky Dodge VFX & popups, Bubble Block, and Treat Saver VFX & popup",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        const consoleErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        // 1. Counter-Bell Riposte + Lucky Dodge (seed 2 + counter-bell & lucky-clover).
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await seedOverworldLoadout(page, 2, ["counter-bell", "lucky-clover"]);
        await walkToFrogCommand(page);

        await tapKey(page, "Enter");
        // Let Turn-1 Soothe result popups expire cleanly before entering Frog's burstResult.
        await step(page, 40);
        await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
        for (let i = 0; i < 24; i += 1) {
          const b = await readBattle(page);
          if (b?.phase === "burstResult") break;
          await tapKey(page, "Enter");
        }
        const bellBattle = await readBattle(page);
        expect(bellBattle?.phase).toBe("burstResult");
        expect(bellBattle?.lastGrade).toBe("great");
        expect(bellBattle?.message).toMatch(/Counter Bell chimes for \+10 Calm!/i);

        const bellPopups = page.locator(".battle-popups .battle-popup");
        await expect(bellPopups.filter({ hasText: "DODGED! ★" })).toBeVisible();
        await expect(bellPopups.filter({ hasText: "COUNTER BELL! ♪" })).toBeVisible();
        const bellStep = Math.max(0, 8 - (bellBattle?.phaseTicks ?? 0));
        if (bellStep > 0) await step(page, bellStep);
        expect((await readBattle(page))?.phaseTicks).toBe(8);
        await captureReview(page, testInfo, "m434-counter-bell-vfx-1280.jpg");

        // 2. Bubble Block status consumption on burstResult (seed 8 + bubble-charm).
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await seedOverworldLoadout(page, 8, ["bubble-charm"]);
        await walkToFrogCommand(page);
        expect((await readBattle(page))?.statuses?.bubbled ?? 0).toBeGreaterThan(0);

        await tapKey(page, "Enter");
        // Let Turn-1 Soothe result popups expire cleanly before entering Frog's burstResult.
        await step(page, 40);
        await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
        for (let i = 0; i < 24; i += 1) {
          const b = await readBattle(page);
          if (b?.phase === "burstResult") break;
          await tapKey(page, "Enter");
        }
        const blockBattle = await readBattle(page);
        expect(blockBattle?.phase).toBe("burstResult");
        expect(blockBattle?.statuses?.bubbled ?? 0).toBe(0);
        await expect(
          page.locator(".battle-popups .battle-popup", { hasText: "BUBBLE BLOCK! ○" }),
        ).toBeVisible();

        // 3. Treat Saver lucky proc on Snack result (seed 1 + treat-saver).
        await resetPaused(page, "plaza");
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await seedOverworldLoadout(page, 1, ["treat-saver"], 5);
        await walkToFrogCommand(page);

        const snackBtn = page.locator(".battle-commands .battle-command", { hasText: "Snack" });
        await expect(snackBtn).toBeVisible();
        for (let i = 0; i < 8; i += 1) {
          if ((await snackBtn.getAttribute("aria-selected")) === "true") break;
          await tapKey(page, "ArrowDown");
        }
        await expect(snackBtn).toHaveAttribute("aria-selected", "true");
        await tapKey(page, "Enter");
        if ((await readBattle(page))?.phase === "command") {
          await tapKey(page, "Enter");
        }

        const treatBattle = await readBattle(page);
        expect(treatBattle?.phase).toBe("result");
        expect(treatBattle?.message).toMatch(/Treat Saver/i);
        const treatStep = Math.max(0, 8 - (treatBattle?.phaseTicks ?? 0));
        if (treatStep > 0) await step(page, treatStep);
        await expect(
          page.locator(".battle-popups .battle-popup", { hasText: "TREAT SAVED! ★" }),
        ).toBeVisible();
        await captureReview(page, testInfo, "m434-treat-saver-vfx-1280.jpg");
        expect((await readBattle(page))?.phaseTicks).toBe(8);
        expect((await readState(page)).snacks).toBe(5);

        await page.evaluate(() => {
          window.__cloverhollow?.settings.setTextSpeed("cozy");
          window.__cloverhollow?.save.clear();
        });
        expect(pageErrors).toEqual([]);
        expect(consoleErrors).toEqual([]);
      },
    );
  },
);
