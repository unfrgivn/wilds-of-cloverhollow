import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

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
  for (let i = 0; i < 90; i += 1) {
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

async function auditCutinGeometry(page: Page): Promise<{
  inViewport: boolean;
  overlaps: string[];
}> {
  return page.evaluate(() => {
    const ribbon = document.querySelector<HTMLElement>(".battle-cutin-ribbon");
    if (ribbon === null || ribbon.hidden) {
      return { inViewport: false, overlaps: ["missing-ribbon"] };
    }
    const r = ribbon.getBoundingClientRect();
    const inViewport =
      r.width > 0 &&
      r.height > 0 &&
      r.left >= 0 &&
      r.top >= 0 &&
      r.right <= window.innerWidth &&
      r.bottom <= window.innerHeight;
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const obstacles = [
      ".battle-energy",
      ".battle-portraits",
      ".battle-actions-left",
      ".battle-pins-strip",
      ".battle-calm",
      ".battle-foes",
      ".battle-phase2-banner",
      ".sticker-dialogue",
    ];
    const overlaps: string[] = [];
    for (const sel of obstacles) {
      const node = document.querySelector<HTMLElement>(sel);
      if (node === null || node.hidden) continue;
      if (getComputedStyle(node).display === "none") continue;
      const box = node.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) continue;
      if (intersects(r, box)) overlaps.push(sel);
    }
    return { inViewport, overlaps };
  });
}

test.describe(
  "Milestone 428: Battle Painted Watercolor Portrait Cut-In Callout Ribbon",
  () => {
    test(
      "hides on command, renders Cloverhollow Harmony (1280/874) & Prism Lullaby cut-ins cleanly",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        // 1. Seed 4-friend Lv 12 battle (bay-duo) and verify hidden during command.
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "bay-duo", 25);
        await runQaCommands(page, [
          "level fae 12",
          "level maddie 12",
          "level sue 12",
          "level jordan 12",
        ]);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await advanceToCommand(page);

        const ribbon = page.locator(".battle-cutin-ribbon");
        await expect(ribbon).toBeHidden();
        await expect(ribbon).toHaveAttribute("hidden", "");

        // Build Sparkle to 3 via real Flute Assist ('f') + non-lethal support skills.
        for (let turn = 0; turn < 6; turn += 1) {
          const cur = await readBattle(page);
          if (cur === null) throw new Error("Battle ended before reaching 3 Sparkle");
          if ((cur.sparkle ?? 0) >= 3) break;
          if (!cur.fluteUsed) {
            await tapKey(page, "f");
            await advanceToCommand(page);
            if (((await readBattle(page))?.sparkle ?? 0) >= 3) break;
          }
          await selectCommandSlot(page, 4);
          await tapKey(page, "Enter");
          const supportSkill = page
            .locator(
              '.battle-skill-item[data-skill="skill:clover-shield"], ' +
                '.battle-skill-item[data-skill="skill:bubble-dome"], ' +
                '.battle-skill-item[data-skill="skill:campfire-glow"], ' +
                '.battle-skill-item[data-skill="skill:cozy-purr"]',
            )
            .first();
          if (await supportSkill.isVisible()) {
            await supportSkill.click();
            await step(page, 2);
          } else {
            await tapKey(page, "Escape");
            await tapKey(page, "Enter");
          }
          await advanceToCommand(page);
        }

        const readyForHarmony = await readBattle(page);
        expect(readyForHarmony?.phase).toBe("command");
        expect(readyForHarmony?.sparkle ?? 0).toBeGreaterThanOrEqual(3);
        await expect(ribbon).toBeHidden();

        // Trigger Cloverhollow Harmony with real ArrowDown + Enter keys.
        const harmonyBtn = page.locator(".battle-commands .battle-command.is-combo", {
          hasText: "Cloverhollow Harmony",
        });
        await expect(harmonyBtn).toBeVisible();
        for (let presses = 0; presses < 10; presses += 1) {
          if ((await harmonyBtn.getAttribute("aria-selected")) === "true") break;
          await tapKey(page, "ArrowDown");
        }
        await expect(harmonyBtn).toHaveAttribute("aria-selected", "true");
        await tapKey(page, "Enter");

        const afterHarmony = await readBattle(page);
        expect(afterHarmony?.phase).toBe("result");
        expect(afterHarmony?.command).toBe("combo:cloverhollow-harmony");
        expect(["great", "good"]).toContain(afterHarmony?.lastGrade);
        const harmonyToPeak = Math.max(0, 10 - (afterHarmony?.phaseTicks ?? 0));
        if (harmonyToPeak > 0) await step(page, harmonyToPeak);

        await expect(ribbon).toBeVisible();
        await expect(ribbon).toHaveAttribute("role", "status");
        await expect(ribbon).toHaveAttribute("aria-live", "polite");
        await expect(ribbon).toHaveAttribute("aria-atomic", "true");
        await expect(ribbon).toHaveAttribute("data-cutin", "combo:cloverhollow-harmony");
        await expect(ribbon).toHaveAttribute("data-cutin-kind", "harmony-combo");
        await expect(ribbon.locator(".battle-cutin-eyebrow")).toHaveText("✦ QUAD HARMONY");
        await expect(ribbon.locator(".battle-cutin-title")).toHaveText("Cloverhollow Harmony!");
        await expect(ribbon.locator(".battle-cutin-sub")).toHaveText(
          "Fae · Maddie · Sue · Jordan",
        );

        for (const cast of ["fae", "maddie", "sue", "jordan"] as const) {
          const med = ribbon.locator(
            `.portrait-medallion[data-cast="${cast}"][data-expression="happy"]` +
              '[data-portrait-loaded="true"]',
          );
          await expect(med).toBeVisible();
        }
        expect(await auditCutinGeometry(page)).toEqual({ inViewport: true, overlaps: [] });
        await captureReview(page, testInfo, "m428-combo-harmony-cutin-1280.jpg");

        // Phone touch viewport (874x402): verify zero HUD overlap & all 4 medallions crisp.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.evaluate(() => {
          document.documentElement.dataset.touch = "on";
        });
        await step(page, 1);

        await expect(ribbon).toBeVisible();
        expect(await auditCutinGeometry(page)).toEqual({ inViewport: true, overlaps: [] });
        await captureReview(page, testInfo, "m428-combo-harmony-cutin-874.jpg");

        // 2. Trigger Prism Lullaby (Tier-3 Ultimate) on 4-friend Lv 12 bay-duo at 1280x720.
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.evaluate(() => {
          delete document.documentElement.dataset.touch;
        });
        await resetPaused(page, "bay-duo", 25);
        await runQaCommands(page, [
          "level fae 12",
          "level maddie 12",
          "level sue 12",
          "level jordan 12",
        ]);
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
        await advanceToCommand(page);
        await expect(ribbon).toBeHidden();

        await selectCommandSlot(page, 4);
        await tapKey(page, "Enter");
        const prismBtn = page.locator('.battle-skill-item[data-skill="skill:prism-lullaby"]');
        await expect(prismBtn).toBeVisible();
        await prismBtn.click();
        await step(page, 2);

        const afterPrism = await readBattle(page);
        expect(afterPrism?.phase).toBe("result");
        expect(afterPrism?.command).toBe("skill:prism-lullaby");
        expect(["great", "good"]).toContain(afterPrism?.lastGrade);
        const prismToPeak = Math.max(0, 10 - (afterPrism?.phaseTicks ?? 0));
        if (prismToPeak > 0) await step(page, prismToPeak);

        await expect(ribbon).toBeVisible();
        await expect(ribbon).toHaveAttribute("data-cutin", "skill:prism-lullaby");
        await expect(ribbon).toHaveAttribute("data-cutin-kind", "tier3-ultimate");
        await expect(ribbon.locator(".battle-cutin-eyebrow")).toHaveText("★ TIER-3 ULTIMATE");
        await expect(ribbon.locator(".battle-cutin-title")).toHaveText("Prism Lullaby!");
        await expect(ribbon.locator(".battle-cutin-sub")).toHaveText("Fae's Signature Spell");
        await expect(
          ribbon.locator(
            '.portrait-medallion[data-cast="fae"][data-expression="determined"]' +
              '[data-portrait-loaded="true"]',
          ),
        ).toBeVisible();
        expect(await auditCutinGeometry(page)).toEqual({ inViewport: true, overlaps: [] });
        await captureReview(page, testInfo, "m428-tier3-cutin-1280.jpg");

        // Advancing past result hides the cut-in ribbon cleanly again.
        await tapKey(page, "Enter");
        await expect(ribbon).toBeHidden();
        await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("cozy"));

        expect(pageErrors).toEqual([]);
      },
    );
  },
);
