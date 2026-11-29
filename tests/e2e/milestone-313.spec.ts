import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const STALE_TIMING_COPY = new RegExp(
  [
    "shrinking ring",
    "green sweet spot",
    "bouncing beat",
    "intercept every flying toy",
    "lean right into",
    "glowing dot",
    "freeze the moment",
    "replay each note",
    "hiding cup",
    "popping target",
    "circle directions",
    "7 swift spins",
    "Hold confirm",
  ].join("|"),
  "i",
);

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

test.describe(
  "Milestone 312: Seeded-RNG Tactical Bestiary & Battle Field Guide Peek Modernization",
  () => {
    test(
      "shows live Base Dodge % & PR #60 strategy copy in Strategy Bestiary and Battle Peek",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await runQaCommands(page, ["stickers all"]);

        // 1. Open Journal -> Strategy Bestiary and verify Fizzy Frog + Mr. Pip.
        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-bestiary-banner").click();
        const detail = page.locator(".journal-bestiary-detail");
        await expect(page.locator(".journal-bestiary-overlay")).toBeVisible();
        await expect(detail).toHaveAttribute("data-bestiary-mode", "tactical");

        // Inspect Fizzy Frog: live Base Dodge 28% + modernized Rhythm Chain tip.
        await page.locator('[data-bestiary-id="fountain-frog"]').click();
        await expect(detail.locator(".journal-bestiary-sub")).toContainText("Base Dodge 28%");
        const frogText = await detail.innerText();
        expect(frogText).toContain("Rhythm Chain");
        expect(frogText).toContain("Together!");
        expect(frogText).not.toMatch(STALE_TIMING_COPY);

        // Switch to Mini-Bosses and inspect Mr. Pip: Base Dodge 24% + modernized Phase-2 tip.
        await page.locator('[data-bestiary-filter="bosses"]').click();
        await page.locator('[data-bestiary-id="arcade-keeper"]').click();
        await expect(detail.locator(".journal-bestiary-name")).toHaveText("Mr. Pip");
        await expect(detail.locator(".journal-bestiary-sub")).toContainText("Base Dodge 24%");
        const pipText = await detail.innerText();
        expect(pipText).toContain("Jackpot Fever");
        expect(pipText).toContain("[R] Lasso");
        expect(pipText).not.toMatch(STALE_TIMING_COPY);

        const bestiaryOverflow = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-bestiary-card");
          return card !== null && card.scrollWidth > card.clientWidth + 1;
        });
        expect(bestiaryOverflow).toBe(false);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(80);
          await page.screenshot({
            path: "art/review/m312-bestiary-tactics-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        // 2. Enter Plaza Frog battle and open Battle Field Guide Peek (KeyI).
        await resetPaused(page, "plaza-party");
        await walkToFrogCommand(page);
        await page.keyboard.press("i");

        const peekCard = page.locator(".battle-peek-card");
        await expect(peekCard).toBeVisible();
        await expect(peekCard.locator(".battle-peek-odds-text")).toHaveText(
          "Great 20% · Miss 5% · Dodge 28%",
        );
        const tipEl = peekCard.locator(".battle-peek-tip");
        await expect(tipEl).toHaveText(
          "Match feelings & press confirm for big Calm + Great odds!",
        );
        const peekText = await peekCard.innerText();
        expect(peekText).not.toMatch(STALE_TIMING_COPY);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForTimeout(80);
          await page.screenshot({
            path: "art/review/m312-battle-peek-tactics-1280.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }

        expect(errors).toEqual([]);
      },
    );
  },
);
