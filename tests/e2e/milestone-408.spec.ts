import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function openCastYearbook(page: Page): Promise<void> {
  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await settleAnimations(page, ".journal-treasures-backdrop");
  await page.locator(".journal-cast-btn").click();
  await expect(page.locator(".journal-cast-card")).toBeVisible();
  await settleAnimations(page, ".journal-cast-overlay");
}

test.describe("Milestone 407: Cast Yearbook Live Expression-Prosody Voice Audition", () => {
  test(
    "auditions character voices with live timbre badges, KeyV, §1.2 secrecy, & phone touch parity",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 flow.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on", "stickers all"]);
      await openCastYearbook(page);

      const card = page.locator(".journal-cast-card");
      const voiceRow = card.locator(".journal-cast-voice-row");
      const timbre = card.locator(".journal-cast-timbre");
      const voiceBtn = card.locator(".journal-cast-voice-btn");
      const voiceStatus = card.locator(".journal-cast-voice-status");

      // Fae is active first: verify Bright Flute-Chime timbre & Say Hello! button.
      await expect(voiceRow).toBeVisible();
      await expect(timbre).toHaveAttribute("data-cast-timbre", "Bright Flute-Chime");
      await expect(timbre).toHaveText("♪ Bright Flute-Chime");
      await expect(voiceBtn).toHaveAttribute("data-cast-voice", "fae");
      await expect(voiceBtn).toContainText("Say Hello!");
      await expect(voiceStatus).toHaveText("");

      // Switch expression to Happy (key "2"), verify Ctrl+V is ignored, then press V!
      await page.keyboard.press("2");
      await expect(card.locator('[data-cast-expr="happy"]')).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(voiceBtn).toHaveAttribute("aria-label", "Hear Fae's happy voice (V)");
      await page.keyboard.press("Control+v");
      await expect(voiceStatus).toHaveText("");

      await page.keyboard.press("v");
      await expect(voiceStatus).toHaveText("♪ Fae says hello! (Happy)");

      const desktopGeom = await page.evaluate(() => {
        const c = document.querySelector<HTMLElement>(".journal-cast-card");
        const d = document.querySelector<HTMLElement>(".journal-cast-detail");
        const bio = document.querySelector<HTMLElement>(".journal-cast-bio-box");
        const dRect = d?.getBoundingClientRect();
        const bRect = bio?.getBoundingClientRect();
        return {
          noOverflow: c !== null && c.scrollWidth <= c.clientWidth + 1,
          bioVisible:
            dRect !== undefined && bRect !== undefined && bRect.bottom <= dRect.bottom + 1,
        };
      });
      expect(desktopGeom).toEqual({ noOverflow: true, bioVisible: true });

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(80);
        await page.screenshot({
          path: "art/review/m407-cast-voice-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Step to Maddie -> verify Sweet Purr-Chime timbre & click Say Hello!
      await card.locator('[data-cast-id="maddie"]').click();
      await expect(timbre).toHaveAttribute("data-cast-timbre", "Sweet Purr-Chime");
      await expect(voiceBtn).toHaveAttribute("data-cast-voice", "maddie");
      await voiceBtn.click();
      await expect(voiceStatus).toHaveText("♪ Maddie says hello! (Happy)");

      // Step to unmet mystery friend pre-reveal -> zero voice strip & zero Milo spoiler!
      await card.locator('[data-cast-id="mystery-friend"]').click();
      await expect(card.locator(".journal-cast-detail")).toHaveAttribute("data-cast-mode", "unmet");
      await expect(voiceRow).toHaveCount(0);
      await page.keyboard.press("v");
      await expect(voiceRow).toHaveCount(0);
      expect(await card.innerText()).not.toMatch(/milo/i);

      // 2. Phone touch 874x402 flow: verify >= 44 px Say Hello! button & zero horizontal overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

      await resetPaused(page, "plaza");
      await runQaCommands(page, ["keepsakes on", "stickers all"]);
      await openCastYearbook(page);

      await card.locator('[data-cast-expr="happy"]').click();
      await voiceBtn.click();
      await expect(voiceStatus).toHaveText("♪ Fae says hello! (Happy)");

      const phoneGeom = await page.evaluate(() => {
        const c = document.querySelector<HTMLElement>(".journal-cast-card");
        const d = document.querySelector<HTMLElement>(".journal-cast-detail");
        const bio = document.querySelector<HTMLElement>(".journal-cast-bio-box");
        const btn = document.querySelector<HTMLElement>(".journal-cast-voice-btn");
        if (c === null || d === null || bio === null || btn === null) return null;
        const dRect = d.getBoundingClientRect();
        const bRect = bio.getBoundingClientRect();
        const btnRect = btn.getBoundingClientRect();
        return {
          noHorizontalOverflow: c.scrollWidth <= c.clientWidth + 1,
          bioVisible: bRect.bottom <= dRect.bottom + 1,
          voiceBtnHeight: Math.round(btnRect.height),
        };
      });
      expect(phoneGeom).not.toBeNull();
      expect(phoneGeom?.noHorizontalOverflow).toBe(true);
      expect(phoneGeom?.bioVisible).toBe(true);
      expect(phoneGeom?.voiceBtnHeight ?? 0).toBeGreaterThanOrEqual(44);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForTimeout(80);
        await page.screenshot({
          path: "art/review/m407-cast-voice-874.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      expect(errors).toEqual([]);
    },
  );
});
