import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const FOUR_PINS = ["lucky-clover", "steady-star", "bubble-charm", "counter-bell"] as const;

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ] as const) {
    await hold(page, key, ticks);
  }
  for (let count = 0; count < 25; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing to Plaza Frog battle command menu");
}

async function equipPinsViaSave(page: Page, pins: readonly string[]): Promise<void> {
  const ok = await page.evaluate(async (pinIds) => {
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const hook = window.__cloverhollow;
    if (hook === undefined) return false;
    const raw = hook.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isRecord(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isRecord(payload) || !isRecord(payload.state)) return false;
    payload.state.badges = [...pinIds];
    payload.state.equippedBadges = [...pinIds];
    env.save = JSON.stringify(payload);
    return (await hook.save.importBackup?.(JSON.stringify(env))) === true;
  }, pins);
  expect(ok, "equipPinsViaSave importBackup should succeed").toBe(true);
  await step(page, 2);
}

async function checkStripLayout(page: Page): Promise<{
  pillCount: number;
  inViewport: boolean;
  overlaps: string[];
}> {
  return page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>(".battle-pins-strip");
    if (strip === null || strip.hidden) {
      return { pillCount: 0, inViewport: false, overlaps: ["missing-strip"] };
    }
    const sRect = strip.getBoundingClientRect();
    const pills = [...strip.querySelectorAll<HTMLElement>(".battle-pin-pill")];
    const inViewport =
      sRect.width > 0 &&
      sRect.height > 0 &&
      sRect.left >= 0 &&
      sRect.top >= 0 &&
      sRect.right <= window.innerWidth &&
      sRect.bottom <= window.innerHeight &&
      pills.every((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.left >= 0 &&
          r.top >= 0 &&
          r.right <= window.innerWidth &&
          r.bottom <= window.innerHeight
        );
      });
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const obstacles = [
      ".battle-energy",
      ".battle-actions-left",
      ".battle-portraits",
      ".battle-calm",
      ".battle-commands",
      ".battle-peek-card",
      ".sticker-dialogue",
    ];
    const overlaps: string[] = [];
    for (const sel of obstacles) {
      const node = document.querySelector<HTMLElement>(sel);
      if (node === null || node.hidden) continue;
      if (getComputedStyle(node).display === "none") continue;
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (intersects(sRect, r)) overlaps.push(sel);
    }
    return { pillCount: pills.length, inViewport, overlaps };
  });
}

test.describe(
  "Milestone 423: Live Active Charm Pins Battle HUD Strip & Battle Peek PINS Row",
  () => {
  test(
    "hides on empty build, renders 4 pins on HUD + Peek cleanly at 1280x720 and 874x402",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Empty Build (0 pins): HUD strip and Peek PINS row are strictly hidden.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza-party");
      await walkToFrogCommand(page);

      const pinsStrip = page.locator(".battle-pins-strip");
      const peekCard = page.locator(".battle-peek-card");
      const peekOddsRow = peekCard.locator(".battle-peek-row.is-odds");
      const peekPinsRow = peekCard.locator(".battle-peek-row.is-pins");

      await expect(pinsStrip).toBeHidden();
      await expect(pinsStrip).toHaveAttribute("hidden", "");

      await page.keyboard.press("i");
      await expect(peekCard).toBeVisible();
      await expect(peekOddsRow).toBeVisible();
      await expect(peekPinsRow).toBeHidden();
      await expect(peekPinsRow).toHaveAttribute("hidden", "");

      await page.keyboard.press("Escape");
      await expect(peekCard).toBeHidden();

      // 2. Equipped Build (4 Charm Pins): HUD strip + Peek PINS row render with zero overlap.
      await resetPaused(page, "plaza-party");
      await equipPinsViaSave(page, FOUR_PINS);
      await walkToFrogCommand(page);

      await expect(pinsStrip).toBeVisible();
      await expect(pinsStrip).toHaveAttribute("role", "list");
      await expect(pinsStrip).toHaveAttribute("aria-label", "Active Charm Pins");
      await expect(pinsStrip.locator(".battle-pin-pill")).toHaveCount(4);
      for (const id of FOUR_PINS) {
        const pill = pinsStrip.locator(`.battle-pin-pill[data-pin="${id}"]`);
        await expect(pill).toBeVisible();
        await expect(pill).toHaveAttribute("role", "listitem");
      }
      // Bubble Charm also grants Bubbled in .battle-actions-left, exercising shift-below geometry.
      await expect(page.locator('.battle-status-pill[data-status="bubbled"]')).toBeVisible();

      expect(await checkStripLayout(page)).toEqual({
        pillCount: 4,
        inViewport: true,
        overlaps: [],
      });

      // Open Battle Field Guide Peek (KeyI) and verify PINS row directly beneath ODDS.
      await page.keyboard.press("i");
      await expect(peekCard).toBeVisible();
      await expect(peekOddsRow).toBeVisible();
      await expect(peekPinsRow).toBeVisible();
      await expect(peekPinsRow.locator(".battle-peek-label")).toHaveText("PINS");
      await expect(peekPinsRow.locator(".battle-peek-pins-text")).toHaveText(
        "🍀 Lucky Clover · ★ Steady Star · 🫧 Bubble Charm · 🔔 Counter Bell",
      );

      const orderOk = await page.evaluate(() => {
        const odds = document.querySelector<HTMLElement>(".battle-peek-row.is-odds");
        const pins = document.querySelector<HTMLElement>(".battle-peek-row.is-pins");
        if (odds === null || pins === null) return false;
        return pins.getBoundingClientRect().top >= odds.getBoundingClientRect().bottom - 1;
      });
      expect(orderOk).toBe(true);

      expect(await checkStripLayout(page)).toEqual({
        pillCount: 4,
        inViewport: true,
        overlaps: [],
      });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        mkdirSync("art/review", { recursive: true });
        await page.screenshot({
          path: "art/review/m423-battle-pins-hud-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Phone touch viewport (874x402): zero overlap & zero clipping with Peek open.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.evaluate(() => {
        document.documentElement.dataset.touch = "on";
      });
      await step(page, 1);

      expect(await checkStripLayout(page)).toEqual({
        pillCount: 4,
        inViewport: true,
        overlaps: [],
      });

      const peekFitsPhone = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".battle-peek-card");
        if (card === null || card.hidden) return false;
        const r = card.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.top >= 0 &&
          r.right <= window.innerWidth &&
          r.bottom <= window.innerHeight
        );
      });
      expect(peekFitsPhone).toBe(true);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m423-battle-pins-hud-874.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await page.keyboard.press("Escape");
      await expect(peekCard).toBeHidden();
      await expect(pinsStrip).toBeVisible();
      expect(errors).toEqual([]);
    },
  );
});
