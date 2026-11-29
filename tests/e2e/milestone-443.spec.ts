import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

function expectedExpressionForTone(tone: string): string {
  if (tone === "worry") return "worried";
  if (tone === "lantern") return "surprised";
  if (tone === "warm" || tone === "music" || tone === "banter") return "happy";
  return "neutral";
}

async function stepUntilChatter(
  page: Page,
  predicate: (chatter: {
    npcId: string;
    speakerName: string;
    text: string;
    tone: string;
  }) => boolean,
  maxSteps = 480,
): Promise<{ npcId: string; speakerName: string; text: string; tone: string }> {
  for (let tick = 0; tick < maxSteps; tick += 4) {
    const info = await renderInfo(page);
    const chatter = info.npcLife.chatter;
    if (chatter !== null && predicate(chatter)) {
      for (let settle = 0; settle < 16; settle += 2) {
        const opacity = await page.locator(".npc-chatter").evaluate((node) =>
          node instanceof HTMLElement ? Number.parseFloat(node.style.opacity || "0") : 0,
        );
        if (opacity >= 0.99) break;
        await step(page, 2);
      }
      const settled = (await renderInfo(page)).npcLife.chatter;
      if (settled !== null && predicate(settled)) return settled;
    }
    await step(page, 4);
  }
  throw new Error("Timed out waiting for matching NPC chatter bubble");
}

async function assertChatterInViewport(
  page: Page,
  width: number,
  height: number,
): Promise<void> {
  const box = await page.locator(".npc-chatter").boundingBox();
  if (box === null) throw new Error("Expected .npc-chatter bounding box");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 442: Ambient NPC Chatter Tone-Reactive Watercolor Medallions", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "desktop 1280x720: Café portrait-backed chatter renders 22px tone-reactive medallion cleanly",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "cafe", 1);

      const chatter = await stepUntilChatter(
        page,
        (bubble) => bubble.npcId === "dad" || bubble.npcId === "barnaby",
        480,
      );
      const expectedExpr = expectedExpressionForTone(chatter.tone);

      const bubble = page.locator(".npc-chatter");
      const slot = bubble.locator(".npc-chatter-portrait");
      const medallion = slot.locator(".npc-chatter-medallion");

      await expect(bubble).toBeVisible();
      await expect(bubble).toHaveClass(/\bhas-portrait\b/);
      await expect(slot).toBeVisible();
      await expect(slot).toHaveAttribute("aria-hidden", "true");
      await expect(medallion).toHaveAttribute("data-cast", chatter.npcId);
      await expect(medallion).toHaveAttribute("data-expression", expectedExpr);
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(medallion).toHaveAttribute("aria-hidden", "true");

      const medBox = await medallion.boundingBox();
      expect(medBox).not.toBeNull();
      expect(Math.round(medBox!.width)).toBe(22);
      expect(Math.round(medBox!.height)).toBe(22);

      await assertChatterInViewport(page, 1280, 720);
      await captureReview(page, testInfo, "m442-chatter-portrait-1280.jpg");

      expect(errors).toEqual([]);
    },
  );

  test(
    "phone 874x402 touch: Café portrait-backed chatter scales medallion to 18px with zero clipping",
    { tag: "@smoke" },
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "cafe", 1);

      const chatter = await stepUntilChatter(
        page,
        (bubble) => bubble.npcId === "barnaby",
        560,
      );
      const expectedExpr = expectedExpressionForTone(chatter.tone);

      const bubble = page.locator(".npc-chatter");
      const medallion = bubble.locator(".npc-chatter-medallion");

      await expect(bubble).toBeVisible();
      await expect(bubble).toHaveClass(/\bhas-portrait\b/);
      await expect(medallion).toHaveAttribute("data-cast", chatter.npcId);
      await expect(medallion).toHaveAttribute("data-expression", expectedExpr);
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

      const medBox = await medallion.boundingBox();
      expect(medBox).not.toBeNull();
      expect(Math.round(medBox!.width)).toBe(18);
      expect(Math.round(medBox!.height)).toBe(18);

      await assertChatterInViewport(page, 874, 402);
      const noHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      expect(noHorizontalOverflow).toBe(true);

      await captureReview(page, testInfo, "m442-chatter-portrait-874.jpg");

      expect(errors).toEqual([]);
      await context.close();
    },
  );

  test(
    "non-portrait Plaza townsfolk hide portrait slot & Summit L-key lantern reacts with surprised",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // 1. Non-portrait townsfolk in Town Plaza keep portrait slot strictly hidden.
      await resetPaused(page, "plaza", 1);
      const plazaChatter = await stepUntilChatter(
        page,
        (bubble) =>
          bubble.npcId === "flora" || bubble.npcId === "gus" || bubble.npcId === "sammy",
        480,
      );
      expect(["flora", "gus", "sammy"]).toContain(plazaChatter.npcId);

      const bubble = page.locator(".npc-chatter");
      const slot = bubble.locator(".npc-chatter-portrait");
      await expect(bubble).toBeVisible();
      await expect(bubble).not.toHaveClass(/\bhas-portrait\b/);
      await expect(slot).toBeHidden();
      await expect(slot.locator(".npc-chatter-medallion")).toHaveCount(0);

      // 2. Real L-key Blacklight Lantern awe in Summit reacts dynamically with "surprised".
      await resetPaused(page, "summit", 1);
      await page.keyboard.press("l");
      await step(page, 24);

      const medallion = slot.locator(".npc-chatter-medallion");
      await expect(bubble).toBeVisible();
      await expect(bubble).toHaveAttribute("data-tone", "lantern");
      await expect(bubble).toHaveAttribute("data-npc", "jordan");
      await expect(bubble).toHaveClass(/\bhas-portrait\b/);
      await expect(slot).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "jordan");
      await expect(medallion).toHaveAttribute("data-expression", "surprised");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await assertChatterInViewport(page, 1280, 720);

      expect(errors).toEqual([]);
    },
  );
});
