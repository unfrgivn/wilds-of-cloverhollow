import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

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

async function dismissBattleIfAny(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const cur = await readState(page);
    if (cur.battle === null) return;
    if (cur.battle.phase === "command") {
      await tapKey(page, "ArrowUp", 1, 1);
      await tapKey(page, "z", 1, 6);
    } else {
      await tapKey(page, "z", 1, 8);
    }
  }
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
    if (state.battle !== null) {
      await dismissBattleIfAny(page);
      continue;
    }
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;
    const keys: string[] = [];
    if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
    if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));
    for (const key of keys) await page.keyboard.down(key);
    await step(page, ticks);
    for (const key of keys) await page.keyboard.up(key);
  }
  throw new Error(`walkTo(${tx}, ${ty}) did not arrive`);
}

async function patchRng(page: Page, rng: number): Promise<void> {
  const current = await readState(page);
  const raw = JSON.stringify({ version: 11, state: { ...current, rng } });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched rng seed").toBe(true);
  await step(page, 2);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test.describe("Milestone 307: Active-Actor Prompts, Miss/Dodge VFX & Exit-Markers Hygiene", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "localizes Maddie's turn prompt, renders miss/dodge VFX, and hides exit markers on Swing",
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
      await resetPaused(page, "plaza");
      // Deterministic PRNG seed 8: Turn 1 Soothe -> result miss, Frog burst -> burstResult miss.
      await patchRng(page, 8);

      // 1. Walk with real arrow keys into the Fountain Frog battle.
      await hold(page, "ArrowDown", 25);
      await hold(page, "ArrowLeft", 15);
      await hold(page, "ArrowDown", 50);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

      for (let i = 0; i < 16; i += 1) {
        const b = await readBattle(page);
        if (b?.phase === "command" && b.revealed >= b.message.length) break;
        await tapKey(page, "Enter");
      }
      await expect(page.locator(".battle-turn-header")).toHaveText("FAE'S TURN");
      await expect(page.locator(".sticker-dialogue")).toContainText("What should Fae do?");

      // 2. Confirm Soothe -> live seeded-RNG whiff (result + lastGrade === "miss").
      await tapKey(page, "Enter");
      const whiff = await readBattle(page);
      expect(whiff?.phase).toBe("result");
      expect(whiff?.lastGrade).toBe("miss");
      const whiffStep = Math.max(0, 6 - (whiff?.phaseTicks ?? 0));
      if (whiffStep > 0) await step(page, whiffStep);
      expect((await readBattle(page))?.phaseTicks).toBe(6);

      // 3. Advance through result -> burst -> live burstResult + lastGrade === "miss" VFX!
      for (let i = 0; i < 24; i += 1) {
        const b = await readBattle(page);
        if (b?.phase === "burstResult") break;
        await tapKey(page, "Enter");
      }
      const dodge = await readBattle(page);
      expect(dodge?.phase).toBe("burstResult");
      expect(dodge?.lastGrade).toBe("miss");
      const dodgeStep = Math.max(0, 6 - (dodge?.phaseTicks ?? 0));
      if (dodgeStep > 0) await step(page, dodgeStep);
      expect((await readBattle(page))?.phaseTicks).toBe(6);
      await captureReview(page, testInfo, "m307-battle-miss-vfx-1280.jpg");

      // 4. Advance to Maddie's turn -> verify prompt reads "What should Maddie do?" (not "Fae").
      for (let i = 0; i < 24; i += 1) {
        const b = await readBattle(page);
        if (b?.phase === "command" && b.actorIndex === 1 && b.revealed >= b.message.length) break;
        await tapKey(page, "Enter");
      }
      await expect(page.locator(".battle-turn-header")).toHaveText("MADDIE'S TURN");
      const dialogueText = (await page.locator(".sticker-dialogue").innerText()).trim();
      expect(dialogueText).toContain("What should Maddie do?");
      expect(dialogueText).not.toContain("What should Fae do?");
      await captureReview(page, testInfo, "m307-maddie-turn-prompt-1280.jpg");

      // 5. Playground rides (Slide with on-screen exit + Swing) hide .exit-markers cleanly.
      await resetPaused(page, "playground");
      await step(page, 2);
      const exitLayer = page.locator(".exit-markers");
      const html = page.locator("html");
      await expect(exitLayer).toBeVisible();

      // Slide at (470, 660): plaza-path exit is ON-SCREEN (hidden === false) before & after ride!
      await walkTo(page, 470, 660);
      expect((await renderInfo(page)).prompt.label).toBe("SLIDE");
      await expect(exitLayer).toBeVisible();
      await tapKey(page, "z", 1, 6);
      expect((await renderInfo(page)).playground.activeKind).toBe("slide");
      await expect(html).toHaveAttribute("data-playground", "open");
      const slideState = await page.evaluate(() => {
        const layer = document.querySelector<HTMLElement>(".exit-markers");
        return layer === null
          ? null
          : { hidden: layer.hidden, display: getComputedStyle(layer).display };
      });
      expect(slideState).toEqual({ hidden: false, display: "none" });
      await step(page, 60);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(html).not.toHaveAttribute("data-playground", "open");
      await expect(exitLayer).toBeVisible();

      // Swing at (535, 472): data-playground="open" hides .exit-markers; dismount + return shows.
      await walkTo(page, 535, 472);
      expect((await renderInfo(page)).prompt.label).toBe("SWING");
      await tapKey(page, "z", 1, 4);
      expect((await renderInfo(page)).playground.activeKind).toBe("swing");
      await expect(html).toHaveAttribute("data-playground", "open");
      const displayOnSwing = await page.evaluate(() => {
        const layer = document.querySelector<HTMLElement>(".exit-markers");
        return layer === null ? null : getComputedStyle(layer).display;
      });
      expect(displayOnSwing).toBe("none");

      await tapKey(page, "x", 1, 4);
      expect((await renderInfo(page)).playground.activeKind).toBeNull();
      await expect(html).not.toHaveAttribute("data-playground", "open");
      await walkTo(page, 620, 660);
      await expect(exitLayer).toBeVisible();

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    },
  );
});
