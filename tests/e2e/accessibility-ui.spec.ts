import { expect, test, type Page } from "@playwright/test";
import { gallery, phone } from "./gallery";
import {
  bunClawLayout,
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function enterFrogBattleCommand(page: Page): Promise<void> {
  const path: readonly [string, number][] = [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ];
  for (const [key, ticks] of path) await hold(page, key, ticks);
  expect(await readBattle(page)).not.toBeNull();
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await page.keyboard.down("Enter");
    await step(page, 1);
    await page.keyboard.up("Enter");
    await step(page, 1);
  }
  throw new Error("Never reached command phase against fountain-frog");
}

type Contrast = { label: string; ratio: number; opacity: number };

function measureContrast(selectors: string): Contrast[] {
  const channel = (value: number): number => {
    const part = value / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  };
  const parse = (colour: string): number[] => colour.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const luminance = (colour: string): number => {
    const [red = 0, green = 0, blue = 0] = parse(colour);
    return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
  };
  const background = (element: Element): string | null => {
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      const colour = getComputedStyle(node).backgroundColor;
      const alpha = parse(colour)[3] ?? 1;
      if (alpha === 0) continue;
      return alpha === 1 ? colour : null;
    }
    return null;
  };
  const opacity = (element: Element): number => {
    let total = 1;
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      total *= Number(getComputedStyle(node).opacity);
    }
    return total;
  };
  return [...document.querySelectorAll(selectors)]
    .filter((element) => element.getClientRects().length > 0)
    .map((element) => {
      const back = background(element);
      const text = luminance(getComputedStyle(element).color);
      const behind = back === null ? text : luminance(back);
      return {
        label: `${element.className} "${(element.textContent ?? "").trim()}"`,
        opacity: opacity(element),
        ratio: (Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05),
      };
    });
}

test.describe("Accessibility, Settings, Contrast, and Responsive UI", () => {
  test(
    "Key Hints ribbon shows/hides cleanly and Gentle Timing persists across reload",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");

      const ribbon = page.locator(".hud-hints");
      await expect(ribbon).toBeHidden();

      // Turn Key Hints on via Journal OPTIONS.
      await page.keyboard.press("j");
      await step(page, 2);
      await page.locator(".journal-options-tab").click();
      await page.locator(".journal-opt-hints").click();
      await page.keyboard.press("Escape");
      await step(page, 2);

      // Visible while roaming in bedroom with J, Z, M (no lantern/flute yet).
      await expect(ribbon).toBeVisible();
      await expect(ribbon.locator('[data-hint="journal"]')).toBeVisible();
      await expect(ribbon.locator('[data-hint="interact"]')).toBeVisible();
      await expect(ribbon.locator('[data-hint="mute"]')).toBeVisible();
      await expect(ribbon.locator('[data-hint="lantern"]')).toBeHidden();
      await expect(ribbon.locator('[data-hint="flute"]')).toBeHidden();

      // Hides while Journal is open.
      await page.keyboard.press("j");
      await step(page, 2);
      await expect(ribbon).toBeHidden();
      await page.keyboard.press("j");
      await step(page, 2);
      await expect(ribbon).toBeVisible();

      // Walk to the bedroom window so Z highlights, verify Chromium baseline, then open dialogue.
      await hold(page, "ArrowRight", 28);
      await hold(page, "ArrowUp", 18);
      await expect(ribbon.locator('[data-hint="interact"]')).toHaveClass(/is-active/);
      if (testInfo.project.name === "chromium") {
        await expect(page).toHaveScreenshot("desktop-key-hints-1280.png");
      }
      await page.keyboard.press("z");
      await step(page, 2);
      expect((await readState(page)).dialogue).not.toBeNull();
      await expect(ribbon).toBeHidden();

      // Standard vs Gentle Timing on identical seeded Soothe roll, plus reload persistence.
      await page.evaluate(() => window.__cloverhollow?.settings.setGentleTiming(false));
      await resetPaused(page, "plaza", 1);
      await enterFrogBattleCommand(page);
      await expect(ribbon).toBeHidden();
      await page.keyboard.down("Enter");
      await step(page, 1);
      await page.keyboard.up("Enter");
      expect((await readBattle(page))?.lastGrade).toBe("miss");

      await resetPaused(page, "plaza", 1);
      await page.keyboard.press("j");
      await step(page, 2);
      await page.locator(".journal-options-tab").click();
      const gentle = page.locator(".journal-opt-gentle");
      await expect(gentle).toHaveText("off");
      await gentle.click();
      await expect(gentle).toHaveText("on");
      await page.keyboard.press("Escape");
      await step(page, 2);

      await enterFrogBattleCommand(page);
      await page.keyboard.down("Enter");
      await step(page, 1);
      await page.keyboard.up("Enter");
      const gentleBattle = await readBattle(page);
      expect(gentleBattle?.lastGrade).toBe("great");
      expect(gentleBattle?.calm).toBeGreaterThan(0);

      // Reload confirms both toggles persisted in Preferences.
      await page.reload();
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.settings.gentleTiming()))
        .toBe(true);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.settings.keyHints()))
        .toBe(true);

      await page.evaluate(() => {
        window.__cloverhollow?.settings.setGentleTiming(false);
        window.__cloverhollow?.settings.setKeyHints(false);
      });
    },
  );

  test(
    "Reduced Motion suppresses puffs and ambient motion, and interactive UI disables selection",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(String(err)));
      await page.setViewportSize({ width: 1280, height: 720 });
      const readUserSelect = async (selector: string): Promise<string> =>
        page
          .locator(selector)
          .first()
          .evaluate((el) => {
            const style = getComputedStyle(el);
            return style.userSelect || style.getPropertyValue("-webkit-user-select");
          });

      // Title screen interactive option disables text selection.
      await page.goto("./classic.html");
      await expect(page.locator(".title-option").first()).toBeVisible();
      expect(await readUserSelect(".title-option")).toBe("none");

      // Footstep puffs spawn normally, then clear and stay suppressed under Reduced Motion.
      await openHarness(page);
      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));
      await resetPaused(page, "plaza");
      await page.keyboard.down("ArrowDown");
      for (let i = 0; i < 10; i += 1) await step(page, 2);
      await page.keyboard.up("ArrowDown");
      expect((await renderInfo(page)).footstepPuffs).toBeGreaterThan(0);

      await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
      await step(page, 1);
      expect((await renderInfo(page)).footstepPuffs).toBe(0);
      await page.keyboard.down("ArrowDown");
      for (let i = 0; i < 10; i += 1) await step(page, 2);
      await page.keyboard.up("ArrowDown");
      expect((await renderInfo(page)).footstepPuffs).toBe(0);

      // Ambient flyers drift normally when off, then stay perched when Reduced Motion is on.
      await page.goto("./classic.html?qa=woods");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => {
        window.__cloverhollow?.pause();
        window.__cloverhollow?.settings.setReducedMotion(false);
      });
      await step(page, 2);
      const movingBefore = (await renderInfo(page)).ambient;
      expect(movingBefore.length).toBeGreaterThan(0);
      await step(page, 35);
      expect((await renderInfo(page)).ambient).not.toEqual(movingBefore);

      await page.keyboard.press("j");
      await step(page, 2);
      expect(await readUserSelect(".journal-tab")).toBe("none");
      await page.locator(".journal-options-tab").click();
      await page.locator(".journal-option-reduced-motion").click();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.reducedMotion))
        .toBe("on");
      await page.keyboard.press("Escape");
      await step(page, 2);

      const calmBefore = (await renderInfo(page)).ambient;
      for (const flyer of calmBefore) expect(flyer.frame).toBe(0);
      await step(page, 40);
      expect((await renderInfo(page)).ambient).toEqual(calmBefore);

      // Dialogue choices disable accidental selection.
      await openHarness(page);
      await resetPaused(page, "new-game");
      await hold(page, "ArrowRight", 28);
      await hold(page, "ArrowUp", 18);
      for (let i = 0; i < 3; i += 1) {
        await page.keyboard.press("z");
        await step(page, 2);
      }
      await step(page, 100);
      await expect(page.locator(".sticker-choice").first()).toBeVisible();
      expect(await readUserSelect(".sticker-choice")).toBe("none");

      // Live battle under Reduced Motion keeps data-reduced-motion="on" and steady VFX/HUD.
      await page.evaluate(() => {
        window.__cloverhollow?.settings.setReducedMotion(true);
        window.__cloverhollow?.settings.setGentleTiming(true);
      });
      await resetPaused(page, "plaza", 1);
      await enterFrogBattleCommand(page);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.reducedMotion))
        .toBe("on");
      await page.keyboard.down("Enter");
      await step(page, 1);
      await page.keyboard.up("Enter");
      await step(page, 4);
      const rmBattle = await readBattle(page);
      expect(rmBattle?.phase).toBe("result");
      expect(rmBattle?.lastGrade).toBe("great");
      const rmInfo = await renderInfo(page);
      expect(rmInfo.battle?.vfxCount ?? 0).toBeGreaterThanOrEqual(8);
      await expect(page.locator(".battle-hud")).toBeVisible();
      await expect(page.locator(".battle-calm")).toBeVisible();
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.dataset.reducedMotion),
      ).toBe("on");
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" && testInfo.project.name === "chromium") {
        await page.screenshot({
          path: "art/review/m606-battle-reduced-motion-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      expect(consoleErrors).toEqual([]);

      await page.evaluate(() => {
        window.__cloverhollow?.settings.setGentleTiming(false);
        window.__cloverhollow?.settings.setReducedMotion(false);
      });
    },
  );

  test("UI text pairs across title, battle, and journal meet WCAG 4.5:1 contrast", async ({
    page,
  }) => {
    const titleSelectors =
      ".title-option-label, .title-option-detail, .title-confirm-text, " +
      ".title-confirm-button, .title-logo";
    const uiSelectors =
      ".battle-command-label, .battle-command-detail, .battle-meter-label, .battle-grade, " +
      ".battle-check-hint, .battle-feeling-label, .battle-reward-title, .battle-reward-name, " +
      ".battle-echo-name, .battle-echo-arrow, .battle-action-label, .battle-action-key, " +
      ".journal-label, .journal-tab, .journal-heading, .journal-supply, .journal-note, " +
      ".journal-empty, .journal-name, .journal-unknown, .journal-close, .journal-now-playing, " +
      ".journal-opt-label, .journal-opt-sub, .journal-opt-toggle, .journal-controls-title";

    const results: Contrast[] = [];
    for (const state of ["title-continue", "title-confirm"]) {
      await gallery(page, state);
      results.push(...(await page.evaluate(measureContrast, titleSelectors)));
    }
    for (const state of [
      "battle-command",
      "battle-grade",
      "battle-reward",
      "battle-feelings",
      "battle-together",
      "battle-echo",
      "journal-empty",
      "journal-notes",
      "journal-options",
    ]) {
      await gallery(page, state);
      results.push(...(await page.evaluate(measureContrast, uiSelectors)));
    }

    expect(results.length).toBeGreaterThanOrEqual(35);
    for (const entry of results) {
      expect(entry.ratio, entry.label).toBeGreaterThanOrEqual(4.5);
      expect(entry.opacity, entry.label).toBe(1);
    }
  });

  test("identical UI renders across title, battle, and journal produce zero DOM churn", async ({
    page,
  }) => {
    const checks: readonly [string, string][] = [
      ["title-continue", ".title-screen"],
      ["title-confirm", ".title-screen"],
      ["battle-command", ".battle-hud, .battle-commands"],
      ["battle-together", ".battle-hud, .battle-commands, .battle-feeling"],
      ["battle-reward", ".battle-reward"],
      ["journal-notes", ".journal-book"],
      ["journal-options", ".journal-book"],
    ];
    for (const [state, selector] of checks) {
      await gallery(page, state);
      const changes = await page.evaluate((query) => {
        const nodes = [...document.querySelectorAll(query)];
        if (nodes.length === 0) return -1;
        const observer = new MutationObserver(() => undefined);
        for (const node of nodes) {
          observer.observe(node, { childList: true, characterData: true, subtree: true });
        }
        window.__stickerGallery.renderState();
        window.__stickerGallery.renderState();
        const count = observer.takeRecords().length;
        observer.disconnect();
        return count;
      }, selector);
      expect(changes, `DOM churn for ${state}`).toBe(0);
    }
  });

  test("phone 874x402 safe-area bounds, >=44px touch targets, and minigame layout", async ({
    page,
  }) => {
    // 1. Title screen safe-area & >=44px options.
    await gallery(page, "title-continue", true, "0,62,21,62", phone);
    const titleGeom = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      const safe = (name: string): number => parseFloat(style.getPropertyValue(name)) || 0;
      const safeLeft = 20 + safe("--safe-left");
      const safeRight = innerWidth - 20 - safe("--safe-right");
      const safeBottom = innerHeight - safe("--safe-bottom");
      const options = [...document.querySelectorAll(".title-option")].map((el) =>
        el.getBoundingClientRect(),
      );
      return {
        count: options.length,
        insideSafe: options.every(
          (r) => r.left >= safeLeft && r.right <= safeRight && r.bottom <= safeBottom,
        ),
        touchSized: options.every((r) => Math.min(r.width, r.height) >= 44),
      };
    });
    expect(titleGeom).toEqual({ count: 2, insideSafe: true, touchSized: true });

    // 2. Dialogue choices fit safe-area and stay >=44px tall.
    await gallery(page, "five-choices", true, "0,62,21,62", phone);
    const dialogueGeom = await page.evaluate(() => {
      const choices = [...document.querySelectorAll(".sticker-choice")].map((el) =>
        el.getBoundingClientRect(),
      );
      const box = document.querySelector(".sticker-dialogue")?.getBoundingClientRect();
      return {
        count: choices.length,
        touchSized: choices.every((r) => r.height >= 44),
        onScreen:
          box !== undefined &&
          box.left >= 0 &&
          box.right <= innerWidth &&
          choices.every((r) => r.top >= 0 && r.bottom <= innerHeight),
      };
    });
    expect(dialogueGeom).toEqual({ count: 5, touchSized: true, onScreen: true });

    // 3. Battle together & Journal options phone geometry (>=44px controls, inside safe-area).
    await gallery(page, "battle-together", true, "0,62,21,62", phone);
    const battleGeom = await page.evaluate(() => {
      const actions = [
        ...document.querySelectorAll(".battle-together-btn, .battle-flute-btn, .battle-lasso-btn"),
      ].map((el) => el.getBoundingClientRect());
      return {
        count: actions.length,
        touchSized: actions.every((r) => r.height >= 44),
        onScreen: actions.every(
          (r) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
        ),
      };
    });
    expect(battleGeom).toEqual({ count: 3, touchSized: true, onScreen: true });

    await gallery(page, "journal-options", true, "0,62,21,62", phone);
    const journalGeom = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll(".journal-tab")].map((el) =>
        el.getBoundingClientRect(),
      );
      const controls = [
        ...document.querySelectorAll(
          ".journal-opt-toggle, .journal-opt-slider, .journal-jukebox-prev, .journal-jukebox-next",
        ),
      ].map((el) => el.getBoundingClientRect());
      return {
        tabsSized: tabs.length === 3 && tabs.every((r) => r.width >= 44 && r.height >= 44),
        controlsSized:
          controls.length === 12 && controls.every((r) => r.width >= 44 && r.height >= 44),
      };
    });
    expect(journalGeom).toEqual({ tabsSized: true, controlsSized: true });

    // 4. Representative arcade layout check (Claw Machine matches bunClawLayout geometry).
    await gallery(page, "arcade-ready", true, "0,62,21,62", phone);
    const claw = await page.evaluate(() => {
      const machine = document.querySelector<HTMLElement>(".arcade-machine");
      const plate = document.querySelector<HTMLElement>(".arcade-plate-text");
      if (machine === null || plate === null) return null;
      const rect = machine.getBoundingClientRect();
      return {
        scale: Number(machine.dataset.scale),
        width: rect.width,
        height: rect.height,
        plateFits: plate.scrollWidth <= plate.clientWidth + 1,
        plushCount: document.querySelectorAll(".arcade-plush").length,
      };
    });
    if (claw === null) throw new Error("Claw machine failed to render");
    const expected = bunClawLayout("arcade-ready", claw.scale);
    expect(Math.abs(claw.width - expected.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(claw.height - expected.height)).toBeLessThanOrEqual(1);
    expect(claw.plushCount).toBe(expected.plushes.length);
    expect(claw.plateFits).toBe(true);
  });
});
