import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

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

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function advanceUntilCommand(page: Page): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle to command phase");
}

test.describe(
  "Milestone 392: Shell & Journal OS-Modifier Safety + Backspace Exit Parity (E19DC)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "guards Photo Mode, Journal NOTES & Battle Peek from OS chords and exits via Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-stamp");
          localStorage.removeItem("cloverhollow-postcard-frame");
        });

        // 1. Town Plaza: Control+KeyP does NOT open Photo Mode; real KeyP opens it;
        //    Control+KeyT does NOT change stamp; real unmodified Backspace exits cleanly.
        await resetPaused(page, "plaza");
        await step(page, 2);
        const html = page.locator("html");
        await expect(html).toHaveAttribute("data-photo", "off");

        await page.keyboard.press("Control+KeyP");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");

        await page.keyboard.press("KeyP");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        const stampChip = page.locator(".photo-frame-bar .photo-stamp-chip");
        await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");

        await page.keyboard.press("Control+KeyT");
        await step(page, 1);
        await expect(stampChip).toHaveAttribute("data-photo-stamp", "none");

        await page.keyboard.press("Backspace");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");

        // 2. Journal NOTES: Control+KeyD & Control+BracketRight do NOT flip away from NOTES.
        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        await page.keyboard.press("Control+KeyD");
        await step(page, 1);
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        await page.keyboard.press("Control+BracketRight");
        await step(page, 1);
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        await tapKey(page, "j");
        await expect(book).toBeHidden();

        // 3. Battle (plaza-party -> frog): KeyI opens Peek, Control+KeyI does NOT toggle it,
        //    and real unmodified Backspace closes Battle Field Guide Peek cleanly.
        await resetPaused(page, "plaza-party");
        for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
        await expect(html).toHaveAttribute("data-battle", "open");
        await advanceUntilCommand(page);

        const peekCard = page.locator(".battle-peek-card");
        await expect(peekCard).toBeHidden();

        await page.keyboard.press("KeyI");
        await step(page, 1);
        await expect(peekCard).toBeVisible();

        await page.keyboard.press("Control+KeyI");
        await step(page, 1);
        await expect(peekCard).toBeVisible();

        await page.keyboard.press("Backspace");
        await step(page, 1);
        await expect(peekCard).toBeHidden();

        expect(errors).toEqual([]);
      },
    );
  },
);
