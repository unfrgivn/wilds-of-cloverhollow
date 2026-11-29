import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { openHarness, readBattle, readState, resetPaused, step } from "./helpers";

type TouchViolation = { label: string; width: number; height: number };

async function auditVisibleButtons(
  page: Page,
  containerSelector: string,
): Promise<{ checked: number; violations: TouchViolation[] }> {
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  });
  return page.evaluate((selector) => {
    const roots = [...document.querySelectorAll(selector)];
    const seen = new Set<HTMLElement>();
    const violations: TouchViolation[] = [];
    let checked = 0;
    for (const root of roots) {
      const nodes = [...root.querySelectorAll("button, [role='button'], [role='tab']")];
      for (const node of nodes) {
        if (!(node instanceof HTMLElement) || seen.has(node)) continue;
        seen.add(node);
        if (node.closest("[hidden]") !== null) continue;
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
          continue;
        }
        const rect = node.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        checked += 1;
        const after = getComputedStyle(node, "::after");
        const hasHitPad =
          after.content !== "none" &&
          after.content !== "" &&
          after.position === "absolute" &&
          after.pointerEvents !== "none";
        const effWidth = Math.max(
          rect.width,
          hasHitPad ? parseFloat(after.minWidth) || 0 : 0,
          hasHitPad ? parseFloat(after.width) || 0 : 0,
        );
        const effHeight = Math.max(
          rect.height,
          hasHitPad ? parseFloat(after.minHeight) || 0 : 0,
          hasHitPad ? parseFloat(after.height) || 0 : 0,
        );
        if (effWidth < 43.5 || effHeight < 43.5) {
          const cls = node.className.toString().trim() || node.tagName.toLowerCase();
          const text = (node.textContent ?? "").trim().slice(0, 24);
          violations.push({
            label: `${cls}(${text})`,
            width: Math.round(effWidth * 10) / 10,
            height: Math.round(effHeight * 10) / 10,
          });
        }
      }
    }
    return { checked, violations };
  }, containerSelector);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function pressConfirm(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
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

async function captureShowcaseShot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_RELEASE_SHOWCASE !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await step(page, 2);
  await page.screenshot({
    path: `captures/e2e-review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

test(
  "E19 release readiness: 44px touch targets, Reduced Motion, TextSpeed, Gentle Timing & showcase",
  { tag: "@smoke" },
  async ({ page }, testInfo) => {
    const errors: string[] = [];
    const failedAssets: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) {
        failedAssets.push(`${response.status()} ${response.url()}`);
      }
    });

    // 1. Title screen (real boot with no save, plus 1280 showcase & 874 touch check).
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await page.evaluate(() => window.__cloverhollow?.save.clear());
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await expect(page.locator(".title-screen")).toBeVisible();
    await captureShowcaseShot(page, testInfo, "e19-showcase-title-1280");

    await page.setViewportSize({ width: 874, height: 402 });
    const titleAudit = await auditVisibleButtons(page, ".title-screen");
    expect(titleAudit.checked, "title controls checked").toBeGreaterThanOrEqual(1);
    expect(titleAudit.violations, "title 44px touch audit").toEqual([]);

    // 2. Overworld (Cloverhollow Plaza with Living NPCs & touch controls at 874x402).
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./?qa=fountain-frog");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await hold(page, "ArrowUp", 26);
    await step(page, 6);
    if (process.env.CLOVERHOLLOW_RELEASE_SHOWCASE === "1" && testInfo.project.name === "chromium") {
      await page.keyboard.press("p");
      await step(page, 2);
      await captureShowcaseShot(page, testInfo, "e19-showcase-overworld-1280");
      await page.keyboard.press("p");
      await step(page, 2);
    }
    await page.goto("./?qa=fountain-frog&touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.setViewportSize({ width: 874, height: 402 });
    await step(page, 2);
    const touchAudit = await auditVisibleButtons(page, ".touch-controls");
    expect(touchAudit.checked, "overworld touch controls checked").toBeGreaterThanOrEqual(1);
    expect(touchAudit.violations, "overworld touch 44px audit").toEqual([]);

    // 3. Dialogue (Bedroom window choice stickers + storybook portrait card).
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "new-game");
    await hold(page, "ArrowRight", 28);
    await hold(page, "ArrowUp", 18);
    await page.keyboard.press("z");
    await step(page, 90);
    for (let guard = 0; guard < 8; guard += 1) {
      const dlg = (await readState(page)).dialogue;
      if (dlg !== null && dlg.choices.length >= 2 && dlg.revealed >= dlg.text.length) break;
      await pressConfirm(page);
      await step(page, 80);
    }
    expect((await readState(page)).dialogue?.choices.length).toBeGreaterThanOrEqual(2);
    await expect(page.locator(".sticker-dialogue")).toBeVisible();
    await captureShowcaseShot(page, testInfo, "e19-showcase-dialogue-1280");
    await page.setViewportSize({ width: 874, height: 402 });
    await step(page, 2);
    const dialogueAudit = await auditVisibleButtons(page, ".sticker-dialogue, .sticker-choices");
    expect(dialogueAudit.checked, "dialogue choice buttons checked").toBeGreaterThanOrEqual(2);
    expect(dialogueAudit.violations, "dialogue 44px touch audit").toEqual([]);

    // 4. Battle (Plaza Fountain Frog battle commands + Gentle Timing & TextSpeed parity).
    await page.setViewportSize({ width: 1280, height: 720 });
    await resetPaused(page, "plaza");
    for (const [key, ticks] of [
      ["ArrowDown", 25],
      ["ArrowLeft", 15],
      ["ArrowDown", 50],
      ["ArrowLeft", 35],
    ] as const) {
      await hold(page, key, ticks);
    }
    expect(await readBattle(page)).not.toBeNull();
    for (let guard = 0; guard < 120; guard += 1) {
      const battle = await readBattle(page);
      if (battle?.phase === "command") break;
      await pressConfirm(page);
    }
    await step(page, 40);
    expect((await readBattle(page))?.phase).toBe("command");
    await expect(page.locator(".battle-hud")).toBeVisible();
    await captureShowcaseShot(page, testInfo, "e19-showcase-battle-1280");

    await page.setViewportSize({ width: 874, height: 402 });
    await step(page, 2);
    const battleAudit = await auditVisibleButtons(
      page,
      ".battle-hud, .battle-commands, .battle-actions-left",
    );
    expect(battleAudit.checked, "battle command buttons checked").toBeGreaterThanOrEqual(3);
    expect(battleAudit.violations, "battle 44px touch audit").toEqual([]);

    // Verify Gentle Timing genuinely boosts live PR #60 RNG odds shown in Battle Peek.
    await page.setViewportSize({ width: 1280, height: 720 });
    await step(page, 1);
    await page.keyboard.press("i");
    const oddsRow = page.locator(".battle-peek-odds-text");
    await expect(oddsRow).toBeVisible();
    const baseOddsText = (await oddsRow.textContent()) ?? "";
    await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(true));
    await step(page, 1);
    const gentleOddsText = (await oddsRow.textContent()) ?? "";
    expect(gentleOddsText).not.toBe(baseOddsText);
    const baseGreat = Number(/Great (\d+)%/.exec(baseOddsText)?.[1] ?? 0);
    const gentleGreat = Number(/Great (\d+)%/.exec(gentleOddsText)?.[1] ?? 0);
    expect(gentleGreat).toBeGreaterThan(baseGreat);
    await page.keyboard.press("Escape");
    await step(page, 1);

    // 5. Journal (Smart Valley Atlas + OPTIONS Reduced Motion / TextSpeed / Gentle Timing + Modal).
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "festival");
    await step(page, 4);
    await page.keyboard.press("j");
    await step(page, 2);
    await page.keyboard.press("ArrowRight");
    await step(page, 2);
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
    await captureShowcaseShot(page, testInfo, "e19-showcase-journal-1280");

    await page.setViewportSize({ width: 874, height: 402 });
    await step(page, 2);
    const mapAudit = await auditVisibleButtons(page, ".journal-book");
    expect(mapAudit.checked, "journal map controls checked").toBeGreaterThanOrEqual(4);
    expect(mapAudit.violations, "journal map 44px touch audit").toEqual([]);

    await page.keyboard.press("ArrowRight");
    await step(page, 2);
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
    const optionsAudit = await auditVisibleButtons(page, ".journal-book");
    expect(optionsAudit.checked, "journal options controls checked").toBeGreaterThanOrEqual(5);
    expect(optionsAudit.violations, "journal options 44px touch audit").toEqual([]);

    // Toggle Reduced Motion + TextSpeed live via OPTIONS and verify DOM + state effects.
    const reducedBtn = page.locator(".journal-option-reduced-motion");
    await reducedBtn.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.reducedMotion))
      .toBe("on");
    const speedBtn = page.locator(".journal-option-text-speed");
    await speedBtn.click();
    await expect.poll(() =>
      page.evaluate(() => window.__cloverhollow?.settings.textSpeed()),
    ).not.toBe("cozy");

    // Open Field Treasures Card from MAP, audit all 6 launchers, then open Postcard Album.
    await page.locator(".journal-map-tab").click();
    await step(page, 2);
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
    await page.locator(".journal-treasures-btn").click();
    await expect(page.locator(".journal-treasures-card")).toBeVisible();
    const treasuresAudit = await auditVisibleButtons(page, ".journal-treasures-card");
    expect(treasuresAudit.checked, "field treasures buttons checked").toBeGreaterThanOrEqual(6);
    expect(treasuresAudit.violations, "field treasures 44px touch audit").toEqual([]);

    await page.locator(".journal-postcards-btn").click();
    await expect(page.locator(".journal-postcards-card")).toBeVisible();
    const albumAudit = await auditVisibleButtons(page, ".journal-postcards-card");
    expect(albumAudit.checked, "postcard album buttons checked").toBeGreaterThanOrEqual(1);
    expect(albumAudit.violations, "postcard album 44px touch audit").toEqual([]);
    await page.keyboard.press("Escape");
    await step(page, 2);
    await page.keyboard.press("Escape");
    await step(page, 2);
    await page.keyboard.press("Escape");
    await step(page, 2);

    // 6. Minigame (Boop-a-Mole inside ?qa=arcade via real keys) + 44px audit.
    await page.goto("./?qa=arcade&touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await step(page, 4);
    await hold(page, "ArrowUp", 18);
    await page.keyboard.press("z");
    await step(page, 90);
    await pressConfirm(page);
    await step(page, 20);
    const arcadeState = await readState(page);
    if (arcadeState.arcade !== null) {
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 2);
      const miniAudit = await auditVisibleButtons(page, ".mole-stage, .arcade-stage");
      expect(miniAudit.violations, "minigame 44px touch audit").toEqual([]);
    }

    // 7. Living Clubhouse showcase (?qa=clubhouse) & Finale showcase (festival fixture).
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./?qa=clubhouse");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await runQaCommands(page, ["keepsakes on", "prizes all"]);
    await step(page, 6);
    if (process.env.CLOVERHOLLOW_RELEASE_SHOWCASE === "1" && testInfo.project.name === "chromium") {
      await page.keyboard.press("p");
      await step(page, 2);
      await captureShowcaseShot(page, testInfo, "e19-showcase-clubhouse-1280");
      await page.keyboard.press("p");
      await step(page, 2);
    }

    await resetPaused(page, "festival");
    await hold(page, "ArrowRight", 36);
    await step(page, 6);
    if (process.env.CLOVERHOLLOW_RELEASE_SHOWCASE === "1" && testInfo.project.name === "chromium") {
      await page.keyboard.press("p");
      await step(page, 2);
      await captureShowcaseShot(page, testInfo, "e19-showcase-finale-1280");
      await page.keyboard.press("p");
      await step(page, 2);
    }

    // Restore default settings cleanly so later specs start fresh.
    await page.evaluate(() => {
      window.__cloverhollow?.settings.setGentleTiming(false);
      window.__cloverhollow?.settings.setReducedMotion(false);
      window.__cloverhollow?.settings.setTextSpeed("cozy");
    });

    expect(failedAssets, "HTTP >= 400 asset failures").toEqual([]);
    expect(errors, "page/console errors").toEqual([]);
  },
);
