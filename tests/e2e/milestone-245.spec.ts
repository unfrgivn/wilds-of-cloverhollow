import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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

async function seedChronicleState(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    const vars = inkObj.variablesState;
    vars.star_chart_quest = true;
    vars.star_chart_plaza = true;
    vars.star_chart_bay = true;
    vars.star_chart_pass = true;
    vars.star_chart_done = true;
    vars.kite_chain_quest = true;
    vars.kite_tail_park = true;
    vars.kite_tail_lane = true;
    vars.milo_beat_school = true;
    vars.milo_beat_plaza = true;
    vars.milo_beat_bay = true;
    vars.milo_revealed = false;
    st.ink = JSON.stringify(inkObj);
    st.cutscenesSeen = ["dawn-wakeup", "plaza-hood-sighting"];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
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

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test.describe("Milestone 243: Valley Chronicle & Photo Mode Framing Grid", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "tracks Town Quests, spoiler-safe Mystery Clues, and Photo Mode Rule-of-Thirds Grid (G)",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await seedChronicleState(page);
      await runQaCommands(page, ["keepsakes on"]);

      // 1. Open Journal -> MAP -> Treasures -> Quests · 1/4.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      const chronicleBtn = page.locator(".journal-chronicle-btn");
      await expect(chronicleBtn).toBeVisible();
      await expect(chronicleBtn).toHaveText("📖 Quests · 1/4");
      await chronicleBtn.click();

      const chronicleCard = page.locator(".journal-chronicle-card");
      await expect(chronicleCard).toBeVisible();
      await settleAnimations(page, ".journal-chronicle-overlay");
      await expect(chronicleCard.locator(".journal-chronicle-title")).toHaveText(
        "VALLEY CHRONICLE",
      );
      await expect(chronicleCard.locator(".journal-chronicle-count")).toHaveText("1/4 Quests");
      await expect(chronicleCard.locator('.journal-quest-card[data-quest="star-chart"]'))
        .toContainText("✓ Completed");
      await expect(chronicleCard.locator('.journal-quest-card[data-quest="star-chart"]'))
        .toContainText("✓ Town Plaza");
      await expect(chronicleCard.locator('.journal-quest-card[data-quest="kite-chain"]'))
        .toContainText("In Progress");
      await expect(chronicleCard.locator('.journal-quest-card[data-quest="kite-chain"]'))
        .toContainText("✓ Meadow Park");
      await expect(chronicleCard.locator('.journal-quest-card[data-quest="kite-chain"]'))
        .toContainText("○ Bay Boardwalk");

      const questsFit = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-chronicle-card");
        if (card === null) return null;
        const svgs = [...card.querySelectorAll("svg")];
        return {
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          svgCount: svgs.length,
          svgTextNodes: svgs.reduce((n, svg) => n + svg.querySelectorAll("text").length, 0),
        };
      });
      expect(questsFit).toEqual({
        noHorizontalOverflow: true,
        svgCount: 1,
        svgTextNodes: 0,
      });
      await captureReview(page, testInfo, "m243-chronicle-quests-1280");

      // 2. Switch to Mystery Clues tab at 874x402 phone viewport and verify §1.2 secrecy.
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 1);
      await chronicleCard.locator('.journal-chronicle-tab[data-chronicle-tab="clues"]').click();
      await expect(chronicleCard).toHaveAttribute("data-chronicle-tab", "clues");
      await expect(chronicleCard.locator(".journal-chronicle-count")).toHaveText("3/5 Clues");
      await expect(chronicleCard.locator(".journal-clue-card.is-found")).toHaveCount(3);
      await expect(chronicleCard.locator(".journal-clue-card.is-unfound")).toHaveCount(2);

      const cluesAudit = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>(".journal-chronicle-card");
        if (card === null) return null;
        return {
          text: card.textContent ?? "",
          noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
        };
      });
      expect(cluesAudit?.noHorizontalOverflow).toBe(true);
      expect(cluesAudit?.text ?? "").not.toMatch(/milo/i);
      await captureReview(page, testInfo, "m243-chronicle-clues-874");

      // 3. Escape closes Chronicle and restores Field Treasures + focus to .journal-chronicle-btn.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(chronicleCard).toBeHidden();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();
      const focusedClass = await page.evaluate(() =>
        document.activeElement instanceof HTMLElement ? document.activeElement.className : "",
      );
      expect(focusedClass).toContain("journal-chronicle-btn");

      // Close Field Treasures & Journal, restore 1280x720 for Photo Mode test.
      await page.keyboard.press("Escape");
      await step(page, 1);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 1);

      // 4. Enter Photo Mode (P) in plaza: grid hidden by default, G toggles on/off, Esc hides.
      await page.keyboard.press("p");
      await step(page, 2);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "on");
      const photoGrid = page.locator(".photo-grid-overlay");
      await expect(photoGrid).toBeHidden();

      await page.keyboard.press("g");
      await step(page, 1);
      await expect(photoGrid).toBeVisible();
      await expect(page.locator(".photo-toast")).toContainText("Framing grid · On");
      await captureReview(page, testInfo, "m243-photo-grid-1280");

      await page.keyboard.press("g");
      await step(page, 1);
      await expect(photoGrid).toBeHidden();
      await expect(page.locator(".photo-toast")).toContainText("Framing grid · Off");

      await page.keyboard.press("g");
      await step(page, 1);
      await expect(photoGrid).toBeVisible();

      await page.keyboard.press("Escape");
      await step(page, 2);
      await expect(page.locator("html")).toHaveAttribute("data-photo", "off");
      await expect(photoGrid).toBeHidden();

      expect(errors).toEqual([]);
    },
  );
});
