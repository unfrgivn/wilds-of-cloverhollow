import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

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
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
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

async function openMasteredSkillBook(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 1);

  await runQaCommands(page, [
    "keepsakes on",
    "level fae 12",
    "level maddie 12",
    "level sue 12",
    "level jordan 12",
  ]);

  await tapKey(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();

  const skillBookBtn = page.locator(".journal-skill-book-btn");
  await expect(skillBookBtn).toBeVisible();
  await expect(skillBookBtn).toHaveText("✨ Skills · 20/20");
  await expect(skillBookBtn).toHaveClass(/is-complete/);
  await skillBookBtn.click();

  const modal = page.locator(".journal-skill-book-card");
  await expect(modal).toBeVisible();
  await expect(modal.locator('.journal-skill-tab-medallion[data-portrait-loaded="true"]'))
    .toHaveCount(4);
  await settleAnimations(page, ".journal-skill-book-overlay");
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

test.describe("Milestone 341: Party Skill Book 20-Skill Tier-3 Signature Showcase Card", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders full-width ★ Tier-3 showcase cards across all 4 fighters (1280x720 + 874x402)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720: mastered Lv 12 4-friend party -> 20/20 MASTERED!
      await page.setViewportSize({ width: 1280, height: 720 });
      await openMasteredSkillBook(page, "./?qa=clubhouse");

      const modal = page.locator(".journal-skill-book-card");
      await expect(modal.locator(".journal-skill-book-count")).toHaveText("★ 20/20 MASTERED!");
      await expect(modal.locator(".journal-skill-book-footer")).toContainText(
        "All 20 Party Skills Mastered",
      );

      const fighters = [
        { id: "fae", skill: "skill:prism-lullaby", label: "Prism Lullaby" },
        { id: "maddie", skill: "skill:sunbeam-nap", label: "Sunbeam Nap" },
        { id: "sue", skill: "skill:bubble-reef-chorus", label: "Bubble Reef Chorus" },
        { id: "jordan", skill: "skill:trailblazer-campfire", label: "Trailblazer Campfire" },
      ] as const;

      for (let i = 0; i < fighters.length; i += 1) {
        const fighter = fighters[i];
        if (fighter === undefined) continue;
        if (i > 0) await page.keyboard.press("]");

        await expect(modal).toHaveAttribute("data-skill-actor", fighter.id);
        await expect(modal.locator(".journal-skill-card")).toHaveCount(5);
        await expect(modal.locator(".journal-skill-card.is-signature")).toHaveCount(1);

        const sigCard = modal.locator(`.journal-skill-card[data-skill="${fighter.skill}"]`);
        await expect(sigCard).toHaveClass(/is-signature/);
        await expect(sigCard).toHaveAttribute("data-tier", "3");
        await expect(sigCard).toContainText(fighter.label);
        await expect(sigCard.locator(".journal-skill-tier-pill")).toHaveText("★ Tier-3");

        const layout = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-skill-book-card");
          const book = document.querySelector<HTMLElement>(".journal-book");
          const grid = document.querySelector<HTMLElement>(".journal-skill-book-grid");
          const items = [...document.querySelectorAll<HTMLElement>(".journal-skill-card")];
          const first = items[0];
          const fifth = items[4];
          if (
            card === null ||
            book === null ||
            grid === null ||
            first === undefined ||
            fifth === undefined
          ) {
            return null;
          }
          const cr = card.getBoundingClientRect();
          const br = book.getBoundingClientRect();
          const gr = grid.getBoundingClientRect();
          const r0 = first.getBoundingClientRect();
          const r4 = fifth.getBoundingClientRect();
          const svgs = [...card.querySelectorAll("svg")];
          return {
            insideBook:
              cr.left >= br.left - 1 &&
              cr.right <= br.right + 1 &&
              cr.top >= br.top - 1 &&
              cr.bottom <= br.bottom + 1,
            noOverflowX:
              card.scrollWidth <= card.clientWidth + 1 && grid.scrollWidth <= grid.clientWidth + 1,
            allFiveVisible: r4.bottom <= gr.bottom + 2,
            fullWidthSpan: r4.width > r0.width * 1.6,
            svgTextNodes: svgs.reduce((n, svg) => n + svg.querySelectorAll("text").length, 0),
          };
        });

        expect(layout, `${fighter.id} 1280x720 Tier-3 layout`).toEqual({
          insideBook: true,
          noOverflowX: true,
          allFiveVisible: true,
          fullWidthSpan: true,
          svgTextNodes: 0,
        });

        if (fighter.id === "fae") {
          await captureReview(page, testInfo, "m341-skill-book-tier3-1280.jpg");
        }
      }

      // 2. Phone touch 874x402: >= 44px touch tabs, full-width Tier-3 card, zero X overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await openMasteredSkillBook(page, "./?qa=clubhouse&touch=1");
      await expect(page.locator("html")).toHaveAttribute("data-touch", "on");

      const phoneModal = page.locator(".journal-skill-book-card");
      await expect(phoneModal).toHaveAttribute("data-skill-actor", "fae");
      await expect(
        phoneModal.locator('.journal-skill-card[data-skill="skill:prism-lullaby"]'),
      ).toHaveAttribute("data-tier", "3");

      const phoneAudit = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-skill-book-card");
        const book = document.querySelector<HTMLElement>(".journal-book");
        const grid = document.querySelector<HTMLElement>(".journal-skill-book-grid");
        const tabs = [...document.querySelectorAll<HTMLElement>(".journal-skill-book-tab")];
        const items = [...document.querySelectorAll<HTMLElement>(".journal-skill-card")];
        const first = items[0];
        const fifth = items[4];
        if (
          card === null ||
          book === null ||
          grid === null ||
          first === undefined ||
          fifth === undefined
        ) {
          return null;
        }
        const cr = card.getBoundingClientRect();
        const br = book.getBoundingClientRect();
        const r0 = first.getBoundingClientRect();
        const r4 = fifth.getBoundingClientRect();
        return {
          insideBook:
            cr.left >= br.left - 1 &&
            cr.right <= br.right + 1 &&
            cr.top >= br.top - 1 &&
            cr.bottom <= br.bottom + 1,
          noOverflowX:
            card.scrollWidth <= card.clientWidth + 1 && grid.scrollWidth <= grid.clientWidth + 1,
          fullWidthSpan: r4.width > r0.width * 1.6,
          tabCount: tabs.length,
          allTabsAtLeast44: tabs.every((tab) => tab.getBoundingClientRect().height >= 44),
        };
      });

      expect(phoneAudit, "874x402 phone touch Skill Book audit").toEqual({
        insideBook: true,
        noOverflowX: true,
        fullWidthSpan: true,
        tabCount: 4,
        allTabsAtLeast44: true,
      });

      // Scroll the 5th Tier-3 Signature card cleanly into view if the compact grid scrolled,
      // then capture the 874x402 review shot showing the golden ★ Tier-3 showcase card.
      await phoneModal
        .locator('.journal-skill-card[data-skill="skill:prism-lullaby"]')
        .scrollIntoViewIfNeeded();
      await captureReview(page, testInfo, "m341-skill-book-tier3-874.jpg");

      expect(errors).toEqual([]);
    },
  );
});
