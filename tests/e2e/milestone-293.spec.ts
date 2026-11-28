import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

const approachFrog = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
  ["ArrowLeft", 35],
] as const;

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

async function winFrogBattle(page: Page): Promise<void> {
  for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

  // Battle prompt is speakerless: confirm clean VoiceOver text (no leading ": ") & no portrait.
  await step(page, 40);
  const promptLive = await page.locator(".sticker-live").first().textContent();
  expect(promptLive?.startsWith(":")).toBe(false);
  await expect(page.locator(".sticker-dialogue")).not.toHaveClass(/has-portrait/);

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
}

async function assertHappyLevelUpMedallion(
  page: Page,
  expectedText: string,
  expectedAccent: string,
): Promise<void> {
  const box = page.locator(".sticker-dialogue");
  const portrait = page.locator(".sticker-portrait");
  const portraitImg = page.locator(".sticker-portrait-img");
  const speaker = page.locator(".sticker-speaker");
  const live = page.locator(".sticker-live").first();

  await expect(box).toBeVisible();
  await expect(box).toHaveClass(/has-portrait/);
  await expect(box).toHaveAttribute("data-expression", "happy");
  await expect(box).toHaveAttribute("data-accent", expectedAccent);
  await expect(speaker).toBeHidden();
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveAttribute("data-expression", "happy");
  await expect(page.locator(".sticker-text-revealed")).toHaveText(expectedText);

  // Clean narrator VoiceOver announcement: exact text with ZERO leading ": " colon.
  await expect(live).toHaveText(expectedText);
  const liveText = (await live.textContent()) ?? "";
  expect(liveText.startsWith(":")).toBe(false);

  // Watercolor bust portrait loaded from portraits.webp with clean clearance from body copy.
  const layout = await page.evaluate(async () => {
    const med = document.querySelector<HTMLElement>(".sticker-portrait");
    if (med !== null) {
      await Promise.all(med.getAnimations().map((anim) => anim.finished.catch(() => undefined)));
    }
    const img = document.querySelector<HTMLElement>(".sticker-portrait-img");
    const txt = document.querySelector<HTMLElement>(".sticker-text");
    const bg = img === null ? "" : getComputedStyle(img).backgroundImage;
    const medRect = med?.getBoundingClientRect() ?? null;
    const txtRect = txt?.getBoundingClientRect() ?? null;
    return {
      bg,
      medRect,
      txtRect,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  expect(layout.bg).toContain("portraits.webp");
  expect(layout.medRect).not.toBeNull();
  expect(layout.txtRect).not.toBeNull();
  if (layout.medRect !== null && layout.txtRect !== null) {
    expect(layout.medRect.width).toBeGreaterThanOrEqual(56);
    expect(layout.medRect.height).toBeGreaterThanOrEqual(56);
    expect(layout.medRect.top).toBeGreaterThanOrEqual(0);
    expect(layout.medRect.left).toBeGreaterThanOrEqual(0);
    expect(layout.medRect.right).toBeLessThanOrEqual(layout.txtRect.left);
  }
  await expect(portraitImg).toBeVisible();
}

test.describe(
  "Milestone 293: Joyful Level-Up Portrait Medallions & Clean Narrator VoiceOver",
  () => {
  test.setTimeout(longFlowTimeout);

  test(
    "live battle level-up renders beaming happy watercolor bust medallions & clean VoiceOver",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await runConsoleCommands(page, ["xp fae 60", "xp maddie 60"]);
      await winFrogBattle(page);

      // Fae Lv 3 with learned Lullaby Glow shows Fae's beaming happy bust + clean VoiceOver.
      await assertHappyLevelUpMedallion(
        page,
        "Fae reached level 3! Power +2. Learned Lullaby Glow!",
        "fae",
      );
      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/m292-levelup-fae-desktop.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Advance to Maddie's queued level-up celebration (when Maddie joined or earned XP).
      await press(page);
      if (await page.locator(".sticker-dialogue").isVisible()) {
        await assertHappyLevelUpMedallion(page, "Maddie reached level 3! Power +2.", "family");
        await press(page);
      }
      await expect(page.locator(".sticker-dialogue")).toBeHidden();
    },
  );

  test(
    "phone 874x402 level-up portrait medallion sits clear of text with zero clipping",
    async ({ browser }, testInfo) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await winFrogBattle(page);

      await assertHappyLevelUpMedallion(page, "Fae reached level 2! Power +2.", "fae");
      if (testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "captures/e2e-review/m292-levelup-fae-phone.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      await press(page);
      if (await page.locator(".sticker-dialogue").isVisible()) {
        await assertHappyLevelUpMedallion(page, "Maddie reached level 2! Power +2.", "family");
        await press(page);
      }
      await expect(page.locator(".sticker-dialogue")).toBeHidden();
      await context.close();
    },
  );
});
