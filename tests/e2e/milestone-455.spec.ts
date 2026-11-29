import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout, openHarness, readBattle, readState, resetPaused, step, walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function openQaFlutePaused(page: Page): Promise<void> {
  await page.goto("./?qa=flute");
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 2);
}

async function walkParkToHills(page: Page): Promise<void> {
  await walk(page, "x", 1300);
  await walk(page, "y", 390);
  await page.keyboard.down("ArrowUp");
  for (let i = 0; i < 40; i += 1) {
    const state = await readState(page);
    if (state.area === "hills" && state.transition === null) break;
    await step(page, 2);
  }
  await page.keyboard.up("ArrowUp");
  expect((await readState(page)).area).toBe("hills");
}

async function walkNearWildCritter(page: Page, maxDist = 165, minDist = 85): Promise<void> {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const state = await readState(page);
    if (state.battle !== null) return;
    const target = state.wild.find((w) => w.mood === "chaos" && w.cooldownTicks <= 0);
    if (target === undefined) throw new Error("no active roaming chaos critter in area");
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxDist && dist >= minDist) return;
    const key = Math.abs(dx) >= Math.abs(dy)
      ? dx > 0 ? "ArrowRight" : "ArrowLeft"
      : dy > 0 ? "ArrowDown" : "ArrowUp";
    const ticks = dist > 260 ? 18 : 6;
    await page.keyboard.down(key);
    await step(page, ticks);
    await page.keyboard.up(key);
  }
  throw new Error("could not walk into First-Strike range of roaming critter");
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string, holdTicks = 1, afterTicks = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, holdTicks);
  await page.keyboard.up(key);
  await step(page, afterTicks);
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

async function patchStateViaBackup(
  page: Page,
  patch: (state: Awaited<ReturnType<typeof readState>>) => Record<string, unknown>,
): Promise<void> {
  const current = await readState(page);
  const raw = JSON.stringify({
    version: 11,
    state: {
      ...current,
      ...patch(current),
    },
  });
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched state").toBe(true);
  await step(page, 2);
}

async function advanceToCommand(page: Page): Promise<void> {
  for (let i = 0; i < 40; i += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("Battle never reached command phase");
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

async function auditCutinGeometry(page: Page): Promise<{
  inViewport: boolean;
  overlaps: string[];
}> {
  return page.evaluate(() => {
    const ribbon = document.querySelector<HTMLElement>(".battle-cutin-ribbon");
    if (ribbon === null || ribbon.hidden) {
      return { inViewport: false, overlaps: ["missing-ribbon"] };
    }
    const r = ribbon.getBoundingClientRect();
    const inViewport =
      r.width > 0 &&
      r.height > 0 &&
      r.left >= 0 &&
      r.top >= 0 &&
      r.right <= window.innerWidth &&
      r.bottom <= window.innerHeight;
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const obstacles = [
      ".battle-energy",
      ".battle-portraits",
      ".battle-actions-left",
      ".battle-pins-strip",
      ".battle-calm",
      ".battle-foes",
      ".battle-phase2-banner",
      ".sticker-dialogue",
    ];
    const overlaps: string[] = [];
    for (const sel of obstacles) {
      const node = document.querySelector<HTMLElement>(sel);
      if (node === null || node.hidden) continue;
      if (getComputedStyle(node).display === "none") continue;
      const box = node.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) continue;
      if (intersects(r, box)) overlaps.push(sel);
    }
    return { inViewport, overlaps };
  });
}

test.describe(
  "Milestone 453: Opening First-Strike/Ambush Cut-Ins & Live Encore Ribbon Streak Badge + Popup",
  () => {
    test(
      "renders Lasso First-Strike & Enemy Ambush cut-ins and live Encore Ribbon ★ 1/2 streak badge",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        const ribbon = page.locator(".battle-cutin-ribbon");

        // 1. Real Rainbow Lasso First-Strike in Clover Hills -> opening:lasso cut-in ribbon.
        await openQaFlutePaused(page);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await walkParkToHills(page);
        await walkNearWildCritter(page);
        await tapKey(page, "r", 1, 2);

        const lassoBattle = await readBattle(page);
        expect(lassoBattle).toMatchObject({
          phase: "intro",
          firstStrike: "lasso",
        });

        await expect(ribbon).toBeVisible();
        await expect(ribbon).toHaveAttribute("role", "status");
        await expect(ribbon).toHaveAttribute("aria-live", "polite");
        await expect(ribbon).toHaveAttribute("aria-atomic", "true");
        await expect(ribbon).toHaveAttribute("data-cutin", "opening:lasso");
        await expect(ribbon).toHaveAttribute("data-cutin-kind", "first-strike");
        await expect(ribbon.locator(".battle-cutin-eyebrow")).toHaveText("➰ FIRST-STRIKE!");
        await expect(ribbon.locator(".battle-cutin-title")).toHaveText("Rainbow Lasso Snag!");
        await expect(ribbon.locator(".battle-cutin-sub")).toHaveText("Bonus Calm + Tangled");
        await expect(
          ribbon.locator(
            '.portrait-medallion[data-cast="fae"][data-expression="determined"]' +
              '[data-portrait-loaded="true"]',
          ),
        ).toBeVisible();
        expect(await auditCutinGeometry(page)).toEqual({ inViewport: true, overlaps: [] });
        await captureReview(page, testInfo, "m453-first-strike-cutin-1280.jpg");

        // Advancing from intro -> command cleanly hides the opening cut-in ribbon.
        await advanceToCommand(page);
        await expect(ribbon).toBeHidden();

        // 2. Real PR #66 Enemy Ambush in Meadow Park -> opening:ambush cut-in ribbon.
        await openHarness(page);
        await resetPaused(page, "park", 6);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await holdKey(page, "ArrowUp", 35);
        await holdKey(page, "ArrowRight", 30);
        await holdKey(page, "ArrowLeft", 1);
        await stepUntilBattle(page);

        const ambushBattle = await readBattle(page);
        expect(ambushBattle).toMatchObject({
          critterId: "pup",
          phase: "intro",
          turn: 0,
          ambush: "enemy",
        });

        await expect(ribbon).toBeVisible();
        await expect(ribbon).toHaveAttribute("data-cutin", "opening:ambush");
        await expect(ribbon).toHaveAttribute("data-cutin-kind", "ambush");
        await expect(ribbon.locator(".battle-cutin-eyebrow")).toHaveText("! WATCH OUT");
        await expect(ribbon.locator(".battle-cutin-title")).toHaveText("Critter Ambush!");
        await expect(ribbon.locator(".battle-cutin-sub")).toHaveText("Critter acts first!");
        await expect(
          ribbon.locator(
            '.portrait-medallion[data-cast="fae"][data-expression="surprised"]' +
              '[data-portrait-loaded="true"]',
          ),
        ).toBeVisible();
        // Step 6 ticks so the coral/magenta ambush starburst VFX frames cleanly behind the ribbon.
        await step(page, 6);
        expect(await auditCutinGeometry(page)).toEqual({ inViewport: true, overlaps: [] });
        await captureReview(page, testInfo, "m453-ambush-cutin-1280.jpg");

        // 3. Real Encore Ribbon live ★ 1/2 streak badge + ENCORE SPARKLE! popup.
        await resetPaused(page, "plaza-party", 5);
        await page.evaluate(() => {
          window.__cloverhollow?.settings.setTextSpeed("instant");
          window.__cloverhollow?.settings.setGentleTiming(true);
        });
        await patchStateViaBackup(page, () => ({
          rng: 5,
          badges: ["encore-ribbon", "lucky-clover", "steady-star"],
          equippedBadges: ["encore-ribbon", "lucky-clover", "steady-star"],
        }));

        await holdKey(page, "ArrowDown", 25);
        await holdKey(page, "ArrowLeft", 15);
        await holdKey(page, "ArrowDown", 50);
        await holdKey(page, "ArrowLeft", 35);
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
        // Normal Plaza Frog intro must NOT show an opening cut-in ribbon.
        await expect(ribbon).toBeHidden();
        await advanceToCommand(page);

        const encorePill = page.locator('.battle-pin-pill[data-pin="encore-ribbon"]');
        await expect(encorePill).toBeVisible();
        await expect(encorePill).not.toHaveClass(/has-streak/);
        await expect(encorePill.locator(".battle-pin-badge")).toHaveCount(0);

        // Turn 1 Soothe -> Frog burst dodge (GREAT -> greatStreak: 1) -> Turn 2 command!
        await tapKey(page, "Enter");
        await advanceToCommand(page);
        const turn2Cmd = await readBattle(page);
        expect(turn2Cmd?.phase).toBe("command");
        expect(turn2Cmd?.greatStreak).toBe(1);

        await expect(encorePill).toHaveClass(/has-streak/);
        await expect(encorePill.locator(".battle-pin-badge")).toHaveText("★ 1/2");
        await captureReview(page, testInfo, "m453-encore-streak-pin-1280.jpg");

        // Turn 2 Soothe lands 2nd consecutive GREAT -> cashes in ENCORE SPARKLE! ✦ popup!
        await tapKey(page, "Enter");
        const afterCashIn = await readBattle(page);
        expect(afterCashIn?.phase).toBe("result");
        expect(afterCashIn?.lastGrade).toBe("great");
        expect(afterCashIn?.greatStreak).toBeUndefined();
        await expect(
          page.locator(".battle-popups .battle-popup", { hasText: "ENCORE SPARKLE! ✦" }),
        ).toBeVisible();
        await expect(encorePill).not.toHaveClass(/has-streak/);
        await expect(encorePill.locator(".battle-pin-badge")).toHaveCount(0);

        await page.evaluate(() => {
          window.__cloverhollow?.settings.setGentleTiming(false);
          window.__cloverhollow?.settings.setTextSpeed("cozy");
          window.__cloverhollow?.save.clear();
        });
        expect(pageErrors).toEqual([]);
      },
    );
  },
);
