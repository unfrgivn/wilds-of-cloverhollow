import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

const VALID_GRADES = ["great", "good", "miss"] as const;

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function advanceUntil(
  page: Page,
  predicate: (battle: Awaited<ReturnType<typeof readBattle>>) => boolean,
): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
}

test(
  "Milestone 198: woods-duo, arcade-encore & bay-duo Dual Combo resolve via PR #60 seeded RNG",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // 1. woods-duo: direct PR #60 RNG attack & burst resolution with hidden .battle-which-one.
    await resetPaused(page, "woods-duo");
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );
    await tapKey(page, "Enter");
    const woodsAtk = await readBattle(page);
    expect(woodsAtk?.phase).toBe("result");
    expect(woodsAtk?.check).toBeNull();
    expect(VALID_GRADES).toContain(woodsAtk?.lastGrade);

    await advanceUntil(page, (battle) => battle?.phase === "burstResult");
    const afterWhich = await readBattle(page);
    expect(afterWhich?.phase).toBe("burstResult");
    expect(afterWhich?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterWhich?.lastGrade);
    await expect(page.locator(".battle-which-one")).toBeHidden();

    // 2. arcade-encore: direct PR #60 RNG attack & Mr. Pip burst with hidden .battle-whack.
    await resetPaused(page, "arcade-encore");
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );
    await tapKey(page, "Enter");
    const arcadeAtk = await readBattle(page);
    expect(arcadeAtk?.phase).toBe("result");
    expect(arcadeAtk?.check).toBeNull();
    expect(VALID_GRADES).toContain(arcadeAtk?.lastGrade);

    await advanceUntil(page, (battle) => battle?.phase === "burstResult");
    const afterWhack = await readBattle(page);
    expect(afterWhack?.phase).toBe("burstResult");
    expect(afterWhack?.check).toBeNull();
    expect(VALID_GRADES).toContain(afterWhack?.lastGrade);
    await expect(page.locator(".battle-whack")).toBeHidden();

    // 3. bay-duo (seed 25): charge 2 stars, target Snappy Crab, fire Bubblegum Lasso Spin combo.
    await resetPaused(page, "bay-duo", 25);
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );
    await tapKey(page, "Enter");
    await advanceUntil(
      page,
      (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
    );
    expect((await readBattle(page))?.sparkle).toBe(2);

    // Target Snappy Crab (slot 1) before firing Bubblegum Lasso Spin.
    await tapKey(page, "ArrowRight");
    expect((await readBattle(page))?.targetIndex).toBe(1);

    const comboBtn = page.locator(".battle-commands .battle-command.is-combo", {
      hasText: "Bubblegum Lasso Spin",
    });
    await expect(comboBtn).toBeVisible();
    for (let presses = 0; presses < 8; presses += 1) {
      if ((await comboBtn.getAttribute("aria-selected")) === "true") break;
      await tapKey(page, "ArrowDown");
    }
    await expect(comboBtn).toHaveAttribute("aria-selected", "true");
    await tapKey(page, "Enter");

    const afterSnag = await readBattle(page);
    expect(afterSnag?.phase).toBe("result");
    expect(afterSnag?.check).toBeNull();
    expect(afterSnag?.command).toBe("combo:bubblegum-lasso-spin");
    expect(VALID_GRADES).toContain(afterSnag?.lastGrade);
    await expect(page.locator(".battle-spin-snag")).toBeHidden();
    expect(errors).toEqual([]);
  },
);
