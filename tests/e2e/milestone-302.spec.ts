import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, readState, resetPaused, step } from "./helpers";

const WALK_PER_TICK = 4;
const UNDER_WINDOW = { x: 612, y: 338 };

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function walkToWindow(page: Page): Promise<void> {
  const start = await readState(page);
  await hold(page, "ArrowRight", Math.round((UNDER_WINDOW.x - start.player.x) / WALK_PER_TICK));
  const below = await readState(page);
  await hold(page, "ArrowUp", Math.round((below.player.y - UNDER_WINDOW.y) / WALK_PER_TICK));
}

test.describe("Milestone 302: Touch Prompt ARIA/Tap & Photo Flow E2E (Track E19AZ)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "taps aria-labelled .sticker-prompt to open dialogue (hiding stick surface) & runs Photo Mode",
    { tag: "@smoke" },
    async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.addInitScript(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-weather");
        });
        await page.goto("./?touch=1");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "new-game");
        await step(page, 2);

        const html = page.locator("html");
        const prompt = page.locator(".sticker-prompt");
        const stickSurface = page.locator(".touch-stick-surface");
        const dialogueBox = page.locator(".sticker-dialogue");

        await expect(html).toHaveAttribute("data-touch", "on");
        await expect(stickSurface).toBeVisible();

        await walkToWindow(page);
        await expect(prompt).toBeVisible();
        await expect(prompt).toHaveAttribute("role", "button");
        await expect(prompt).toHaveAttribute("aria-label", "LOOK");

        await prompt.tap();
        await step(page, 3);

        await expect(dialogueBox).toBeVisible();
        await expect(html).toHaveAttribute("data-dialogue", "open");
        await expect(stickSurface).toBeHidden();

        // Exercise extracted photo-flow.ts end-to-end in an outdoor area on touch phone.
        await resetPaused(page, "bay");
        await step(page, 2);
        await expect(stickSurface).toBeVisible();

        await page.evaluate(() => window.__cloverhollow?.settings.setPhotoMode(true));
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");
        await expect(stickSurface).toBeHidden();

        const gridBtn = page.locator(".photo-touch-grid");
        const weatherBtn = page.locator(".photo-touch-weather");
        const frameBtn = page.locator(".photo-touch-frame");
        const closeBtn = page.locator(".photo-touch-close");
        const gridOverlay = page.locator(".photo-grid-overlay");
        const toast = page.locator(".photo-toast");

        await expect(gridBtn).toBeVisible();
        await expect(weatherBtn).toBeVisible();
        await expect(frameBtn).toBeVisible();
        await expect(closeBtn).toBeVisible();

        // Grid toggle through photo-flow.ts
        await expect(gridOverlay).toBeHidden();
        await gridBtn.tap();
        await step(page, 2);
        await expect(gridOverlay).toBeVisible();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
        await expect(toast).toContainText("Framing grid · On");

        await gridBtn.tap();
        await step(page, 2);
        await expect(gridOverlay).toBeHidden();
        await expect(gridBtn).toHaveAttribute("aria-pressed", "false");

        // Weather cycler through photo-flow.ts
        await weatherBtn.tap();
        await step(page, 2);
        await expect(toast).toContainText("Sky · ");

        // Stationery frame cycler through photo-flow.ts
        await expect(frameBtn).toHaveAttribute("data-frame", "classic");
        await frameBtn.tap();
        await step(page, 2);
        await expect(frameBtn).toHaveAttribute("data-frame", "meadow");

        // Clean exit back to overworld
        await closeBtn.tap();
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");
        await expect(stickSurface).toBeVisible();

        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
});
