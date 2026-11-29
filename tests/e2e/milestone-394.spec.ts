import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  queueScript,
  readBattle,
  readState,
  recording,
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
  "Milestone 394: Battle role=button Enter Isolation & Ending Credits Backspace Dismiss (E19DD)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "opens Battle Field Guide Peek via focused .battle-calm Enter without launching a command",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        await resetPaused(page, "plaza-party");
        for (const [key, ticks] of approachFrog) await hold(page, key, ticks);
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
        await advanceUntilCommand(page);

        const calm = page.locator(".battle-calm");
        const peekCard = page.locator(".battle-peek-card");
        await expect(calm).toHaveAttribute("role", "button");
        await expect(calm).toHaveAttribute("aria-expanded", "false");
        await expect(peekCard).toBeHidden();

        // Focusing .battle-calm and pressing real Enter must open Peek WITHOUT bubbling into
        // global Keyboard (GAME_KEYS) to launch the selected battle command!
        await calm.focus();
        await page.keyboard.press("Enter");
        await step(page, 4);

        await expect(peekCard).toBeVisible();
        await expect(calm).toHaveAttribute("aria-expanded", "true");
        expect((await readBattle(page))?.phase).toBe("command");

        // Closing Peek with Backspace leaves the battle cleanly in command phase.
        await page.keyboard.press("Backspace");
        await step(page, 2);
        await expect(peekCard).toBeHidden();
        expect((await readBattle(page))?.phase).toBe("command");

        expect(errors).toEqual([]);
      },
    );

    test(
      "ignores Control+Backspace and dismisses Ending Credits via unmodified Backspace",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        const endingScript = recording("tests/sim/scripts/new-game/golden-ending.json");
        const totalTicks = endingScript.reduce((total, segment) => total + segment.ticks, 0);
        await resetPaused(page, "new-game");
        await queueScript(page, endingScript);
        await step(page, totalTicks);

        const credits = page.locator(".credits-screen");
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        // Step past CREDITS_BEAT_TICKS (12) so dismiss input is active.
        await step(page, 14);

        // Control+Backspace must NOT close Ending Credits.
        await page.keyboard.press("Control+Backspace");
        await step(page, 3);
        await expect(credits).toBeVisible();
        expect((await readState(page)).finale).toBe("credits");

        // Real unmodified Backspace closes Ending Credits cleanly into the Title continue screen.
        await page.keyboard.press("Backspace");
        await step(page, 3);
        await expect(credits).toBeHidden();
        expect(await page.evaluate(() => window.__cloverhollow?.boot.title() ?? null)).toBe(
          "continue",
        );

        expect(errors).toEqual([]);
      },
    );
  },
);
