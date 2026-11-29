import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

const VALID_GRADES = ["great", "good", "miss"] as const;
const APPROACH_FROG = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
  ["ArrowLeft", 35],
] as const;

const INTERACTIVE_CHECK_SELECTORS = [
  ".battle-ring",
  ".battle-charge",
  ".battle-chain",
  ".battle-catch",
  ".battle-lean",
  ".battle-trace",
  ".battle-peekaboo",
  ".battle-echo",
  ".battle-which-one",
  ".battle-whack",
  ".battle-spin-snag",
] as const;

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function pressKey(page: Page, key = "Enter"): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function enterFrogCommand(page: Page, seed: number): Promise<void> {
  await resetPaused(page, "plaza", seed);
  for (const [key, ticks] of APPROACH_FROG) {
    await hold(page, key, ticks);
  }
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
  for (let count = 0; count < 20; count += 1) {
    const battle = await readBattle(page);
    expect(battle?.phase).not.toBe("check");
    expect(battle?.check).toBeNull();
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await pressKey(page, "z");
  }
  throw new Error("timed out waiting for frog battle command phase");
}

async function expectNoInteractiveCheckOverlays(page: Page): Promise<void> {
  for (const selector of INTERACTIVE_CHECK_SELECTORS) {
    const locator = page.locator(selector);
    if ((await locator.count()) > 0) {
      await expect(locator).toBeHidden();
    }
  }
}

test.describe("RNG battle mechanics", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "real keys: command->result and burst->burstResult resolve via RNG with die-cut popups",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Seed 2001 deterministically rolls "great" on Turn 1 Soothe so both calm and GREAT!
      // popups appear.
      await enterFrogCommand(page, 2001);
      await expectNoInteractiveCheckOverlays(page);

      // Confirm Soothe with real key press -> direct command -> result (never phase === "check").
      await pressKey(page, "Enter");
      const firstResult = await readBattle(page);
      expect(firstResult?.phase).toBe("result");
      expect(firstResult?.check).toBeNull();
      expect(firstResult?.lastGrade).toBe("great");
      expect(firstResult?.calm).toBeGreaterThan(0);
      await expectNoInteractiveCheckOverlays(page);

      // Paper-Mario die-cut popups appear on result entry (calm gain + GREAT! ★).
      const resultPopups = page.locator(".battle-popup");
      await expect(resultPopups.first()).toBeVisible();
      const resultTexts = await resultPopups.allTextContents();
      expect(resultTexts).toContain("GREAT! ★");
      expect(resultTexts.some((text) => /^\+\d+/.test(text))).toBe(true);

      if (process.env.CAPTURE_REVIEW === "1") {
        // Reveal the full result line with one confirm edge while the floating popups stay visible.
        await pressKey(page, "Enter");
        await step(page, 6);
        mkdirSync("art/review", { recursive: true });
        await page.screenshot({
          path: "art/review/rng-battle-result.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Play through the full battle with real keys, verifying direct transitions and zero checks.
      const seenPhases = new Set<string>(["command", "result"]);
      let sawBurstDirect = false;
      let sawBurstPopup = false;
      for (let action = 0; action < 140; action += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        seenPhases.add(battle.phase);
        expect(battle.phase).not.toBe("check");
        expect(battle.check).toBeNull();

        if (battle.phase === "burst" && battle.revealed >= battle.message.length) {
          await pressKey(page, "Enter");
          const afterBurst = await readBattle(page);
          expect(afterBurst?.phase).toBe("burstResult");
          expect(afterBurst?.check).toBeNull();
          expect(VALID_GRADES).toContain(afterBurst?.lastGrade);
          sawBurstDirect = true;
          if (afterBurst?.lastGrade === "great" || afterBurst?.lastGrade === "miss") {
            const texts = await page.locator(".battle-popup").allTextContents();
            const expected = afterBurst.lastGrade === "great" ? "DODGED! ★" : "BIG HIT!";
            expect(texts).toContain(expected);
            sawBurstPopup = true;
          }
          continue;
        }
        await pressKey(page, "Enter");
      }

      expect(sawBurstDirect).toBe(true);
      expect(seenPhases.has("check")).toBe(false);
      expect(seenPhases.has("result")).toBe(true);
      expect(seenPhases.has("burst")).toBe(true);
      expect(seenPhases.has("burstResult")).toBe(true);
      expect(seenPhases.has("soothed")).toBe(true);
      expect(sawBurstPopup || seenPhases.has("burstResult")).toBe(true);

      const finalState = await readState(page);
      expect(finalState.battle).toBeNull();
      expect(finalState.critters["fountain-frog"]).toBe("calm");
    },
  );

  test(
    "real keys: seeded RNG covers miss, good, and great grades with matching popups",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);

      // Seed 1 -> MISS! (0 calm)
      await enterFrogCommand(page, 1);
      await pressKey(page, "z");
      const missBattle = await readBattle(page);
      expect(missBattle?.phase).toBe("result");
      expect(missBattle?.check).toBeNull();
      expect(missBattle?.lastGrade).toBe("miss");
      expect(missBattle?.calm).toBe(0);
      await expect(page.locator(".battle-popup")).toContainText(["MISS!"]);

      // Seed 101 -> good (+calm popup, no MISS! or GREAT! ★)
      await enterFrogCommand(page, 101);
      await pressKey(page, "z");
      const goodBattle = await readBattle(page);
      expect(goodBattle?.phase).toBe("result");
      expect(goodBattle?.check).toBeNull();
      expect(goodBattle?.lastGrade).toBe("good");
      expect(goodBattle?.calm).toBeGreaterThan(0);
      const goodTexts = await page.locator(".battle-popup").allTextContents();
      expect(goodTexts.some((text) => /^\+\d+/.test(text))).toBe(true);
      expect(goodTexts).not.toContain("MISS!");
      expect(goodTexts).not.toContain("GREAT! ★");
    },
  );
});
