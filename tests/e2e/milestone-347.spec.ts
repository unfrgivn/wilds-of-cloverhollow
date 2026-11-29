import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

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
  mkdirSync("art/review", { recursive: true });
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test.describe("Milestone 346: Tier-3 Ultimate Battle Stage VFX & Skill Tray Gold Styling", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders gold ★ Tier-3 Skill Tray row & Prism Lullaby prismatic stage VFX cleanly",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      // 1. Seed Lv 12 4-friend battle on desktop 1280x720 and open Fae's Battle Skill Tray.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "bay-duo");
      await runQaCommands(page, [
        "level fae 12",
        "level maddie 12",
        "level sue 12",
        "level jordan 12",
      ]);
      await advanceToCommand(page);
      await selectCommandSlot(page, 4);
      await tapKey(page, "Enter");

      const tray = page.locator(".battle-skill-tray");
      await expect(tray).toBeVisible();
      await expect(
        tray.locator('.battle-skill-actor-medallion[data-portrait-loaded="true"]'),
      ).toBeVisible();

      const prismBtn = tray.locator('.battle-skill-item[data-skill="skill:prism-lullaby"]');
      await expect(prismBtn).toBeVisible();
      await expect(prismBtn).toHaveClass(/is-tier3/);
      await expect(prismBtn).toHaveAttribute("data-tier", "3");
      await expect(prismBtn.locator(".battle-skill-kind")).toHaveText("★ Spell");
      const prismAria = (await prismBtn.getAttribute("aria-label")) ?? "";
      expect(prismAria).toContain("Prism Lullaby, Tier-3 Spell");

      // Tier 1-2 rows keep standard pills and omit data-tier.
      const lullabyBtn = tray.locator('.battle-skill-item[data-skill="skill:lullaby-glow"]');
      await expect(lullabyBtn).not.toHaveClass(/is-tier3/);
      await expect(lullabyBtn).not.toHaveAttribute("data-tier", "3");
      await expect(lullabyBtn.locator(".battle-skill-kind")).toHaveText("Spell");

      const trayAudit = await page.evaluate(() => {
        const trayEl = document.querySelector<HTMLElement>(".battle-skill-tray");
        const prismEl = document.querySelector<HTMLElement>(
          '.battle-skill-item[data-skill="skill:prism-lullaby"]',
        );
        const dialogueEl = document.querySelector<HTMLElement>(".sticker-dialogue");
        if (trayEl === null || prismEl === null || dialogueEl === null) return null;
        const tr = trayEl.getBoundingClientRect();
        const pr = prismEl.getBoundingClientRect();
        const dr = dialogueEl.getBoundingClientRect();
        const overlapsDialogue =
          tr.left < dr.right && tr.right > dr.left && tr.top < dr.bottom && tr.bottom > dr.top;
        return {
          prismHeightAtLeast44: pr.height >= 44,
          inViewport: tr.left >= 0 && tr.top >= 0 && tr.right <= 1281 && tr.bottom <= 721,
          noOverflowX: trayEl.scrollWidth <= trayEl.clientWidth + 1,
          overlapsDialogue,
        };
      });
      expect(trayAudit).toEqual({
        prismHeightAtLeast44: true,
        inViewport: true,
        noOverflowX: true,
        overlapsDialogue: false,
      });

      await captureReview(page, testInfo, "m346-battle-tray-tier3-1280.jpg");

      // 2. Cast Prism Lullaby via real click with instant text speed -> live prismatic VFX!
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      await prismBtn.click();
      await step(page, 2);
      const afterCast = await readBattle(page);
      expect(afterCast?.phase).toBe("result");
      expect(afterCast?.command).toBe("skill:prism-lullaby");
      expect(["great", "good"]).toContain(afterCast?.lastGrade);

      const toPeak = Math.max(0, 10 - (afterCast?.phaseTicks ?? 0));
      if (toPeak > 0) await step(page, toPeak);
      const peakBattle = await readBattle(page);
      expect(peakBattle?.phase).toBe("result");
      expect(peakBattle?.phaseTicks).toBe(10);
      await expect(page.locator(".sticker-dialogue")).toContainText(/prism lullaby/i);

      await captureReview(page, testInfo, "m346-prism-lullaby-vfx-1280.jpg");
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("cozy"));

      expect(pageErrors).toEqual([]);
    },
  );
});
