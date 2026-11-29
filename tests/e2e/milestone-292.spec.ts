import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, readBattle, resetPaused, step } from "./helpers";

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

async function advanceToCommand(page: Page): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("Battle never reached command phase");
}

async function selectCommandSlot(page: Page, target: number): Promise<void> {
  for (let i = 0; i < 12; i += 1) {
    const battle = await readBattle(page);
    if (battle?.selected === target) return;
    await tapKey(page, "ArrowDown");
  }
  throw new Error(`Could not select command slot ${target}`);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 289: Party Skill Book Modal & Battle Skill Tray Polish", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Party Skill Book modal (1280x720 + 874x402) & Battle Skill Tray medallion, ARIA, RM",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Seed Lv 7 full 4-friend party in Clubhouse with Field Treasures enabled.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./?qa=clubhouse");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);

      await runQaCommands(page, [
        "keepsakes on",
        "level fae 7",
        "level maddie 7",
        "level sue 7",
        "level jordan 7",
      ]);

      // Open Journal -> MAP -> Treasures -> Party Skill Book.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const skillBookBtn = page.locator(".journal-skill-book-btn");
      await expect(skillBookBtn).toBeVisible();
      await expect(skillBookBtn).toHaveText("✨ Skills · 9/20");
      await skillBookBtn.click();

      const modal = page.locator(".journal-skill-book-card");
      await expect(modal).toBeVisible();
      await expect(modal).toHaveAttribute("data-skill-actor", "fae");
      await expect(modal.locator(".journal-skill-book-count")).toHaveText("9/20 Learned");

      // Wait for watercolor portrait medallions on all 4 character tabs to finish loading.
      await expect(modal.locator('.journal-skill-tab-medallion[data-portrait-loaded="true"]'))
        .toHaveCount(4);
      await settleAnimations(page, ".journal-skill-book-overlay");

      // Verify Fae's 5 cards: 3 learned + 2 upcoming Lv 9 moves (Starlight Chorus & Prism Lullaby).
      await expect(modal.locator(".journal-skill-card")).toHaveCount(5);
      await expect(modal.locator(".journal-skill-card.is-learned")).toHaveCount(3);
      await expect(modal.locator(".journal-skill-card.is-locked")).toHaveCount(2);
      await expect(modal.locator('.journal-skill-card[data-skill="skill:starlight-chorus"]'))
        .toContainText("Unlocks at Lv 9");

      // Press ] to switch to Maddie (Lv 7 · 2/5) and verify 2 learned + 3 upcoming.
      await page.keyboard.press("]");
      await expect(modal).toHaveAttribute("data-skill-actor", "maddie");
      await expect(modal.locator('.journal-skill-book-tab[data-actor="maddie"]'))
        .toHaveAttribute("aria-pressed", "true");
      await expect(modal.locator('.journal-skill-book-tab[data-actor="maddie"]'))
        .toContainText("Lv 7 · 2/5");
      await expect(modal.locator(".journal-skill-card.is-learned")).toHaveCount(2);
      await expect(modal.locator(".journal-skill-card.is-locked")).toHaveCount(3);

      // Switch back to Fae with [ for the crisp desktop review capture.
      await page.keyboard.press("[");
      await expect(modal).toHaveAttribute("data-skill-actor", "fae");
      await captureReview(page, testInfo, "m289-skill-book-1280.jpg");

      // Check zero horizontal overflow at desktop 1280x720 AND phone 874x402.
      for (const size of [
        { width: 1280, height: 720, shot: null },
        { width: 874, height: 402, shot: "m289-skill-book-874.jpg" },
      ] as const) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await step(page, 1);
        const fit = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-skill-book-card");
          const book = document.querySelector<HTMLElement>(".journal-book");
          if (card === null || book === null) return null;
          const cr = card.getBoundingClientRect();
          const br = book.getBoundingClientRect();
          const svgs = [...card.querySelectorAll("svg")];
          return {
            inside: cr.left >= br.left - 1 && cr.right <= br.right + 1 &&
              cr.top >= br.top - 1 && cr.bottom <= br.bottom + 1,
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            svgTextNodes: svgs.reduce((n, svg) => n + svg.querySelectorAll("text").length, 0),
          };
        });
        expect(fit, `${size.width}x${size.height} Skill Book fit`).toEqual({
          inside: true,
          noHorizontalOverflow: true,
          svgTextNodes: 0,
        });
        if (size.shot !== null) {
          await page.keyboard.press("]");
          await expect(modal).toHaveAttribute("data-skill-actor", "maddie");
          await captureReview(page, testInfo, size.shot);
        }
      }

      // Press Escape -> closes Skill Book and restores focus directly to .journal-skill-book-btn.
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 1);
      await page.keyboard.press("Escape");
      await expect(modal).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      await expect(skillBookBtn).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.locator(".journal-treasures-card")).toBeHidden();
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();

      // 2. Enter battle with Lv 7 party -> open Skills tray -> check medallion, ARIA & RM.
      await resetPaused(page, "bay-duo");
      await runQaCommands(page, [
        "level fae 7",
        "level maddie 7",
        "level sue 7",
        "level jordan 7",
      ]);
      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await tapKey(page, "Enter");

      const tray = page.locator(".battle-skill-tray");
      await expect(tray).toBeVisible();

      const medallion = tray.locator(".battle-skill-title .battle-skill-actor-medallion");
      await expect(medallion).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "fae");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");

      const detail = tray.locator(".battle-skill-detail");
      await expect(detail).toHaveAttribute("role", "status");
      await expect(detail).toHaveAttribute("aria-live", "polite");
      await expect(detail).toHaveAttribute("aria-atomic", "true");
      await expect(detail).toContainText("Warm lantern hum");

      await captureReview(page, testInfo, "m289-battle-skill-tray-1280.jpg");

      // Verify Reduced Motion flattens selected .battle-skill-item transform to "none".
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
      await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "on");
      const selectedTransform = await tray
        .locator('.battle-skill-item[aria-selected="true"]')
        .evaluate((el) => window.getComputedStyle(el).transform);
      expect(selectedTransform).toBe("none");

      // Restore clean default Reduced Motion setting.
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));
      await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "off");
      expect(errors).toEqual([]);
    },
  );
});
