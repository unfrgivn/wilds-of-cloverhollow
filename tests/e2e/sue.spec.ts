import { expect, test, type Page } from "@playwright/test";
import { readBattle, renderInfo, resetPaused, step } from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

const VALID_GRADES = ["great", "good", "miss"] as const;
const settleTicks = 120;
const approach = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
] as const;

test.describe("Sue party member", () => {
  test("real keys: Sue walks and Cast appears in the frog battle", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza-party");

    const initial = await renderInfo(page);
    expect(initial.party.map((member) => member.id)).toEqual(["sue", "maddie"]);
    expect(initial.party.every((member) => member.frame >= 0)).toBe(true);

    for (const [key, ticks] of approach) await hold(page, key, ticks);
    const walking = await renderInfo(page);
    expect(walking.party.map((member) => member.id)).toEqual(["sue", "maddie"]);
    expect(walking.party.some((member) => member.animation.startsWith("walk_"))).toBe(true);
    expect(walking.party.find((member) => member.id === "sue")?.frame).not.toBe(
      initial.party.find((member) => member.id === "sue")?.frame,
    );
    expect(walking.drawOrder.map((item) => item.label)).toEqual(
      expect.arrayContaining(["fae", "maddie", "sue"]),
    );
    // Walking toward the camera, the party trails straight behind Fae, where
    // Maddie is hidden; standing still, everyone settles where they're seen.
    await step(page, settleTicks);
    await expect(page).toHaveScreenshot("sue-plaza-1280.png");

    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    for (let tick = 0; tick < 20; tick += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
      await press(page);
    }
    await expect(page.locator(".battle-turn-header")).toHaveText("FAE'S TURN");
    await expect(page.locator(".battle-command-label")).toHaveText([
      "Soothe",
      "Recover",
      "Snack",
      "Run",
    ]);
    const battleLayout = (await renderInfo(page)).battle.layout;
    expect(battleLayout?.party).toHaveLength(2);
    expect(battleLayout?.party[0]?.y).toBeGreaterThan(battleLayout?.fae.baseline ?? 0);
    expect(battleLayout?.party[1]?.y).toBeGreaterThan(battleLayout?.party[0]?.y ?? 0);
    expect(battleLayout?.party[0]?.x).toBeLessThan(battleLayout?.fae.x ?? 0);
    expect(battleLayout?.party[1]?.x).toBeLessThan(battleLayout?.party[0]?.x ?? 0);
    await expect(page).toHaveScreenshot("sue-battle-1280.png");

    // Complete Fae's turn with Recover to rotate to Sue's turn.
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
    expect((await readBattle(page))?.selected).toBe(1);
    await press(page);
    for (let count = 0; count < 80; count += 1) {
      const battle = await readBattle(page);
      expect(battle?.phase).not.toBe("check");
      if (battle?.phase === "command" && battle.actorIndex === 1 &&
          battle.revealed >= battle.message.length) break;
      await press(page);
    }
    await expect(page.locator(".battle-turn-header")).toHaveText("SUE'S TURN");
    await expect(page.locator(".battle-command-label")).toHaveText([
      "Cast",
      "Recover",
      "Snack",
      "Run",
    ]);
    expect((await readBattle(page))?.selected).toBe(0);
    await press(page);
    const castResult = await readBattle(page);
    expect(castResult?.phase).toBe("result");
    expect(castResult?.command).toBe("cast");
    expect(castResult?.check).toBeNull();
    expect(VALID_GRADES).toContain(castResult?.lastGrade);
    if (castResult?.lastGrade !== "miss") {
      expect(castResult?.calm).toBeGreaterThan(0);
    }
    await expect(page.locator(".battle-charge")).toBeHidden();
    await expect(page.locator(".battle-check-hint")).toBeHidden();
    await step(page, 60);
    await expect(page.locator(".sticker-text-revealed")).toContainText("Sue");
    await expect(page.locator(".sticker-text-revealed")).toHaveText(
      /Sue's bobber|Sue casts her ribbon bobber|Sue's ribbon/,
    );
    expect((await readBattle(page))?.rest.cast).toBeGreaterThan(0);
  });

  test("touch: Cast taps the command sticker and resolves via RNG", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza-party");
      for (const [key, ticks] of approach) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator(".touch-confirm")).toHaveCount(0);
      await expect(page.locator(".touch-cancel")).toHaveCount(0);
      const tap = async (selector: string): Promise<void> => {
        const bounds = await page.locator(selector).boundingBox();
        if (bounds === null) throw new Error(`${selector} is not visible`);
        await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await step(page, 2);
      };
      for (let count = 0; count < 20; count += 1) {
        const battle = await readBattle(page);
        expect(battle?.phase).not.toBe("check");
        if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
        await tap(".sticker-dialogue");
      }
      await tap(".battle-command:has-text('Recover')");
      if ((await readBattle(page))?.allyTarget !== undefined) {
        await tap('.battle-ally-target-item[data-ally-target="fae"]');
      }
      for (let count = 0; count < 80; count += 1) {
        const battle = await readBattle(page);
        expect(battle?.phase).not.toBe("check");
        if (battle?.phase === "command" && battle.actorIndex === 1 &&
            battle.revealed >= battle.message.length) break;
        await tap(".sticker-dialogue");
      }
      await tap(".battle-command:has-text('Cast')");
      const castResult = await readBattle(page);
      expect(castResult?.phase).toBe("result");
      expect(castResult?.command).toBe("cast");
      expect(castResult?.check).toBeNull();
      expect(VALID_GRADES).toContain(castResult?.lastGrade);
      expect(castResult?.rest.cast).toBeGreaterThan(0);
      await expect(page.locator(".battle-charge")).toBeHidden();
      await expect(page.locator(".battle-check-hint")).toBeHidden();
      await expect(page.locator(".touch-confirm")).toHaveCount(0);
      await expect(page.locator(".touch-cancel")).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test("the compact battle composition fits", async ({ page }) => {
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "plaza-party");
    for (const [key, ticks] of approach) await hold(page, key, ticks);
    const walking = await renderInfo(page);
    expect(walking.party.map((member) => member.id)).toEqual(["sue", "maddie"]);
    await step(page, settleTicks);
    await expect(page).toHaveScreenshot("sue-plaza-874.png");
    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    for (let tick = 0; tick < 20; tick += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
      await press(page);
    }
    await expect(page.locator(".battle-turn-header")).toHaveText("FAE'S TURN");
    await expect(page.locator(".battle-command-label")).toHaveText([
      "Soothe",
      "Recover",
      "Snack",
      "Run",
    ]);
    await expect(page).toHaveScreenshot("sue-battle-874.png");
  });
});
