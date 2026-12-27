import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  readBattle,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

type Rect = { x: number; y: number; width: number; height: number };
type RestAction = "attack" | "recover-fae" | "recover-mad" | "snack-fae" | "snack-mad";

const VALID_GRADES: readonly string[] = ["great", "good", "miss"];
const APPROACH_FROG: readonly [string, number][] = [
  ["ArrowDown", 25],
  ["ArrowLeft", 15],
  ["ArrowDown", 50],
];

const FRESH_REST_PLAN: readonly RestAction[] = [
  "snack-fae",
  "recover-mad",
  "recover-mad",
  "recover-fae",
  "recover-mad",
  "recover-fae",
  "snack-mad",
  "recover-mad",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "attack",
  "attack",
  "attack",
];

const AFTER_MISS_REST_PLAN: readonly RestAction[] = [
  "attack",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "recover-fae",
  "attack",
];

const BATTLE_HEIGHT = 145;
const VIEW_HEIGHT = 720;

const viewWidth = (width: number, height: number): number =>
  Math.min(1600, Math.max(960, (720 * width) / height));

function intersects(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

function figureBox(
  figure: { x: number; baseline: number; height: number },
  aspect: number,
): Rect {
  return {
    x: figure.x - (figure.height * aspect) / 2,
    y: figure.baseline - figure.height,
    width: figure.height * aspect,
    height: figure.height,
  };
}

async function press(page: Page): Promise<void> {
  await page.keyboard.down("Enter");
  await step(page, 1);
  await page.keyboard.up("Enter");
  await step(page, 1);
}

async function pressKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function shown(page: Page): Promise<boolean> {
  const battle = await readBattle(page);
  return battle !== null && battle.revealed >= battle.message.length;
}

async function loseFrogBattle(
  page: Page,
  plan: readonly RestAction[] = FRESH_REST_PLAN,
): Promise<void> {
  let stepIndex = 0;
  let pendingTarget = 0;
  for (let action = 0; action < 320; action += 1) {
    const battle = await readBattle(page);
    if (battle === null || battle.phase === "rest") break;
    if (battle.phase === "command" && (await shown(page))) {
      if (battle.allyTarget !== undefined) {
        if (battle.allyTarget.selected !== pendingTarget) {
          await hold(page, "ArrowDown", 1);
          await step(page, 1);
          continue;
        }
        await press(page);
        continue;
      }
      const act = plan[stepIndex] ?? "attack";
      pendingTarget = act.endsWith("-mad") ? 1 : 0;
      const playResting = (battle.actorIndex ?? 0) === 1 && (battle.rest.play ?? 0) > 0;
      const wantIdx =
        act === "attack" ? (playResting ? 1 : 0) : act.startsWith("snack") ? 2 : 1;
      if (battle.selected !== wantIdx) {
        await hold(page, "ArrowDown", 1);
        await step(page, 1);
        continue;
      }
      stepIndex += 1;
    }
    await press(page);
  }
}

async function selectAllyTarget(page: Page, targetId: string): Promise<void> {
  const tray = page.locator('[data-ally-target-tray="open"]');
  await expect(tray).toBeVisible();
  const target = tray.locator(`[data-ally-target="${targetId}"]`);
  await expect(target).toBeVisible();
  for (let tries = 0; tries < 8; tries += 1) {
    if ((await target.getAttribute("aria-selected")) === "true") break;
    await hold(page, "ArrowDown", 1);
    await step(page, 1);
  }
  await expect(target).toHaveAttribute("aria-selected", "true");
  await press(page);
}

async function rects(page: Page, selector: string): Promise<Rect[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }),
  );
}

async function corners(page: Page): Promise<{ rgb: number[]; spread: number }[]> {
  const encoded = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("no 2d context");
    context.drawImage(image, 0, 0);
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    return [
      [2, 2],
      [w - 11, 2],
      [2, h - 11],
      [w - 11, h - 11],
    ].map(([x = 0, y = 0]) => {
      const pixels = context.getImageData(x, y, 9, 9).data;
      const values: number[] = [];
      for (let index = 0; index < pixels.length; index += 4) {
        values.push(
          0.2126 * (pixels[index] ?? 0) +
            0.7152 * (pixels[index + 1] ?? 0) +
            0.0722 * (pixels[index + 2] ?? 0),
        );
      }
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      const spread = Math.sqrt(
        values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
      );
      return { rgb: [pixels[0] ?? 0, pixels[1] ?? 0, pixels[2] ?? 0], spread };
    });
  }, encoded);
}

test.describe("core battle loop and scene composition", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "full calm battle victory drains fizz meter, wins sticker, and unlocks post-battle talk",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);
      const before = await renderInfo(page);
      expect(before.critters).toEqual([
        { id: "fountain-frog", kind: "fountain-frog", frame: "chaos_idle_01", x: 1000, y: 820 },
      ]);

      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
      const entry = (await readState(page)).player;

      const seen = new Set<string>();
      let capturedSoothedShot = false;
      const track = page.locator(".battle-calm-track");
      const fill = page.locator(".battle-calm-fill");
      const meterValues: number[] = [];
      for (let action = 0; action < 120; action += 1) {
        const battle = await readBattle(page);
        if (battle === null) break;
        if (battle.phase === "intro" && !seen.has("intro") && (await shown(page))) {
          seen.add("intro");
          await expect(track).toHaveAttribute("aria-label", "Lv 2 · Fizzy Frog fizz");
          await expect(track).toHaveAttribute("aria-valuenow", "100");
          expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain(
            "width: 100%",
          );
          meterValues.push(100);
          await expect(page.locator(".sticker-text-revealed")).toHaveText(
            "A fizzy frog hops out of the fountain, puffing pink bubbles!",
          );
          if (testInfo.project.name === "chromium") {
            await expect(page).toHaveScreenshot("battle-intro.png");
          }
        }
        expect(battle.phase).not.toBe("check");
        expect(battle.check).toBeNull();
        if (battle.phase === "result") {
          seen.add("result");
          expect(VALID_GRADES).toContain(battle.lastGrade);
          const expectedPct = Math.round((1 - battle.calm / 100) * 100);
          await expect(track).toHaveAttribute("aria-valuenow", String(expectedPct));
          const last = meterValues.at(-1) ?? 101;
          expect(expectedPct).toBeLessThanOrEqual(last);
          if (expectedPct < last) meterValues.push(expectedPct);
        }
        if (battle.phase === "burstResult") {
          seen.add("burstResult");
          expect(VALID_GRADES).toContain(battle.lastGrade);
        }
        if (battle.phase === "soothed" && !seen.has("soothed")) {
          seen.add("soothed");
          await expect(track).toHaveAttribute("aria-valuenow", "0");
          expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 0%");
          if (meterValues.at(-1) !== 0) meterValues.push(0);
          await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
          expect((await renderInfo(page)).battle.vfxCount).toBeGreaterThanOrEqual(17);
        }
        if (battle.phase === "soothed" && !capturedSoothedShot && (await shown(page))) {
          capturedSoothedShot = true;
          await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
          expect((await renderInfo(page)).battle.vfxCount).toBeGreaterThanOrEqual(17);
          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await page.screenshot({
              path: "art/review/m661-battle-victory-clean-stage-1280.jpg",
              type: "jpeg",
              quality: 90,
            });
          }
        }
        if (battle.phase === "reward" && (await shown(page))) {
          await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
          await expect(page.locator(".battle-reward")).toBeVisible();
          await expect(page.locator(".battle-reward-name")).toHaveText("Fountain Frog");
          await expect(page.locator(".battle-hud")).toBeHidden();
          if (testInfo.project.name === "chromium") {
            await expect(page).toHaveScreenshot("battle-reward.png");
          }
        }
        await press(page);
      }

      const after = await readState(page);
      expect(after.battle, "the battle ends").toBeNull();
      expect(after.critters["fountain-frog"]).toBe("calm");
      expect(after.stickers).toEqual(["fountain-frog"]);
      expect(after.player).toEqual(entry);
      await expect(page.locator("html")).not.toHaveAttribute("data-battle", "open");
      expect(meterValues[0]).toBe(100);
      expect(meterValues.at(-1)).toBe(0);
      expect(meterValues.length).toBeGreaterThanOrEqual(3);
      expect([...seen].sort()).toEqual(["burstResult", "intro", "result", "soothed"]);

      await step(page, 2);
      for (let notices = 0; notices < 6; notices += 1) {
        if (!(await page.locator(".sticker-dialogue").isVisible())) break;
        await press(page);
      }
      expect((await renderInfo(page)).critters).toEqual([
        { id: "fountain-frog", kind: "fountain-frog", frame: "calm_idle_01", x: 1000, y: 820 },
      ]);

      await hold(page, "ArrowLeft", 4);
      expect(await readBattle(page)).toBeNull();
      const prompt = page.locator(".sticker-prompt");
      await expect(prompt).toBeVisible();
      await expect(prompt.locator("span")).toHaveText("TALK");
      await press(page);
      await step(page, 120);
      await expect(page.locator(".sticker-speaker")).toHaveText("FOUNTAIN FROG", {
        useInnerText: true,
      });
      await expect(page.locator(".sticker-text-revealed")).toHaveText(
        "Ribbit! Thank you for the gentle rhythm, Fae. My brain finally stopped doing backflips!",
      );
    },
  );

  test(
    "miss deals 0 calm and defeat cutscene supports resume, main menu, and safe-spot fallback",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      const fountainSpawn = (await readState(page)).player;
      for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);

      const savedHash = await page.evaluate(async () => {
        const hook = window.__cloverhollow;
        if (hook === undefined) throw new Error("hook unavailable");
        const backup = hook.save.exportBackup?.();
        if (backup === undefined) throw new Error("missing exportBackup");
        const ok = await hook.save.importBackup?.(backup);
        if (ok !== true) throw new Error("importBackup failed");
        return hook.hash();
      });

      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
      const track = page.locator(".battle-calm-track");
      const fill = page.locator(".battle-calm-fill");

      for (let i = 0; i < 20; i += 1) {
        const battle = await readBattle(page);
        if (battle?.phase === "command" && (await shown(page))) break;
        await press(page);
      }
      await press(page);
      const missed = await readBattle(page);
      expect(missed?.phase).toBe("result");
      expect(missed?.check).toBeNull();
      expect(missed?.lastGrade).toBe("miss");
      expect(missed?.calm).toBe(0);
      await expect(page.locator(".battle-popup")).toContainText(["MISS!"]);
      await expect(track).toHaveAttribute("aria-valuenow", "100");
      expect(await fill.evaluate((node) => node.getAttribute("style"))).toContain("width: 100%");

      await loseFrogBattle(page, AFTER_MISS_REST_PLAN);
      const resting = await readBattle(page);
      expect(resting?.phase).toBe("rest");
      expect(resting?.partyVitals?.fae?.life).toBe(0);
      expect(resting?.partyVitals?.maddie?.life).toBe(0);
      await expect(page.locator(".battle-popups .battle-popup")).toHaveCount(0);
      await expect(page.locator("html")).toHaveAttribute("data-defeat", "open");
      await expect(page.locator(".battle-hud")).toBeHidden();
      await expect(page.locator(".battle-defeat")).toBeHidden();

      await step(page, 10);
      expect((await renderInfo(page)).battle.defeat?.stage).toBe("fade");
      await step(page, 20);
      expect((await renderInfo(page)).battle.defeat?.stage).toBe("spin");
      await step(page, 54);
      expect((await renderInfo(page)).battle.defeat?.stage).toBe("kneel");
      await step(page, 12);
      expect((await renderInfo(page)).battle.defeat?.stage).toBe("fall");
      await step(page, 20);
      const settled = (await renderInfo(page)).battle.defeat;
      expect(settled?.stage).toBe("settled");
      expect(settled?.optionsReady).toBe(true);
      await expect(page.locator(".battle-defeat")).toBeVisible();
      await expect(page.locator('.battle-defeat-option[data-id="resume"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );

      // Resume saved hash.
      await page.keyboard.down("z");
      await step(page, 1);
      await page.keyboard.up("z");
      expect((await readState(page)).battle).toBeNull();
      expect(await readHash(page)).toBe(savedHash);
      await expect(page.locator(".battle-defeat")).toBeHidden();
      await step(page, 1);

      // Lose again and choose Main menu.
      await hold(page, "ArrowLeft", 35);
      await loseFrogBattle(page);
      await step(page, 114);
      await expect(page.locator(".battle-defeat")).toBeVisible();
      await pressKey(page, "ArrowRight");
      await expect(page.locator('.battle-defeat-option[data-id="title"]')).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await pressKey(page, "z");
      expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBe("continue");
      await expect(page.locator("html")).toHaveAttribute("data-title", "open");

      // Clear save and verify safe-spot fallback.
      await page.evaluate(() => window.__cloverhollow?.save.clear());
      await resetPaused(page, "plaza");
      for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await loseFrogBattle(page);
      await step(page, 114);
      await expect(page.locator('.battle-defeat-option[data-id="resume"]')).toContainText(
        "safe spot",
      );
      await page.keyboard.down("z");
      await step(page, 1);
      await page.keyboard.up("z");
      const fallback = await readState(page);
      expect(fallback.battle).toBeNull();
      expect(fallback.area).toBe("plaza");
      expect(fallback.player).toEqual(fountainSpawn);
      expect(fallback.critters["fountain-frog"]).toBe("chaos");
    },
  );

  test(
    "Recover restores +3 leaves while spending 2 MP after burst damage",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

      for (let action = 0; action < 200; action += 1) {
        const battle = await readBattle(page);
        if (battle === null) throw new Error("battle ended unexpectedly");
        if (
          battle.phase === "command" &&
          (await shown(page)) &&
          battle.allyTarget === undefined &&
          (battle.actorIndex ?? 0) === 0 &&
          battle.energy <= 2
        ) {
          break;
        }
        if (battle.phase === "command" && (await shown(page))) {
          if (battle.allyTarget !== undefined) {
            if (battle.allyTarget.selected !== 1) {
              await hold(page, "ArrowDown", 1);
              await step(page, 1);
              continue;
            }
            await press(page);
            continue;
          }
          const snacks = (await readState(page)).snacks;
          const wantIdx = (battle.actorIndex ?? 0) === 1 ? 1 : snacks > 0 ? 2 : 0;
          if (battle.selected !== wantIdx) {
            await hold(page, "ArrowDown", 1);
            await step(page, 1);
            continue;
          }
        }
        await press(page);
      }

      const lowEnergy = await readBattle(page);
      expect(lowEnergy?.phase).toBe("command");
      const beforeEnergy = lowEnergy?.energy ?? 0;
      expect(beforeEnergy).toBeGreaterThanOrEqual(1);
      expect(beforeEnergy).toBeLessThanOrEqual(2);

      if (lowEnergy?.selected !== 1) {
        await hold(page, "ArrowDown", 1);
        await step(page, 1);
      }
      const selectedBtn = page.locator('.battle-command[aria-selected="true"]');
      await expect(selectedBtn.locator(".battle-command-label")).toHaveText("Recover");
      await expect(selectedBtn.locator(".battle-command-detail")).toHaveText("+3 · 2 MP");
      const magicRow = page.locator(".battle-magic-row");
      await expect(magicRow).toHaveAttribute("data-magic", "4/4");

      await press(page);
      await selectAllyTarget(page, "fae");
      const afterRecover = await readBattle(page);
      expect(afterRecover?.phase).toBe("result");
      expect(afterRecover?.command).toBe("recover");
      expect(afterRecover?.energy).toBe(beforeEnergy + 3);
      await expect(page.locator(".battle-leaf.is-full")).toHaveCount(beforeEnergy + 3);
      await expect(magicRow).toHaveAttribute("data-magic", "2/4");
    },
  );

  test("touch phone Run tap flees cleanly and returns to overworld", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      for (const [key, ticks] of APPROACH_FROG) await hold(page, key, ticks);
      await hold(page, "ArrowLeft", 35);
      await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
      await expect(page.locator(".touch-stick")).toBeHidden();
      await expect(page.locator(".touch-menu")).toBeHidden();

      const entry = (await readState(page)).player;
      const tap = async (selector: string): Promise<void> => {
        const bounds = await page.locator(selector).boundingBox();
        if (bounds === null) throw new Error(`${selector} is not visible`);
        await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await step(page, 2);
      };
      const tapOpenStage = async (): Promise<void> => {
        const dialogueBounds = await page.locator(".sticker-dialogue").boundingBox();
        if (dialogueBounds === null) throw new Error(".sticker-dialogue is not visible");
        const stageY = Math.max(120, Math.round(dialogueBounds.y / 2));
        await page.touchscreen.tap(437, stageY);
        await step(page, 2);
      };

      const introDialogueBox = await page.locator(".sticker-dialogue").boundingBox();
      if (introDialogueBox === null) throw new Error("intro dialogue missing");
      expect(introDialogueBox.width).toBeGreaterThan(750);
      for (let taps = 0; taps < 8; taps += 1) {
        const battle = await readBattle(page);
        if (battle?.phase === "command" && (await shown(page))) break;
        await tapOpenStage();
      }

      await expect(page.locator("html")).toHaveAttribute("data-battle-commands", "open");
      await expect(page.locator(".battle-command")).toHaveCount(4);
      const commandDialogueBox = await page.locator(".sticker-dialogue").boundingBox();
      if (commandDialogueBox === null) throw new Error("command dialogue missing");
      expect(commandDialogueBox.width).toBeLessThan(introDialogueBox.width - 200);

      await tap(".battle-command:has-text('Run')");
      expect((await readBattle(page))?.phase).toBe("run");
      for (let taps = 0; taps < 4 && (await readBattle(page)) !== null; taps += 1) {
        await tapOpenStage();
      }
      const after = await readState(page);
      expect(after.battle).toBeNull();
      expect(after.critters["fountain-frog"]).toBe("chaos");
      expect(after.player).toEqual(entry);
    } finally {
      await context.close();
    }
  });

  test("desktop and phone battle scenes keep HUD and combatants non-overlapping", async ({
    browser,
  }, testInfo) => {
    const sizes: readonly { name: string; width: number; height: number; touch: boolean }[] = [
      { name: "desktop", width: 1280, height: 720, touch: false },
      { name: "phone", width: 874, height: 402, touch: true },
    ];

    for (const size of sizes) {
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        hasTouch: size.touch,
      });
      const page = await context.newPage();
      try {
        await page.goto(size.touch ? "./classic.html?touch=1" : "./classic.html");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(page, "plaza");

        const walkIn: readonly [string, number][] = [
          ["ArrowDown", 25],
          ["ArrowLeft", 15],
          ["ArrowDown", 50],
          ["ArrowLeft", 35],
          ["ArrowUp", 38],
        ];
        for (const [key, ticks] of walkIn) await hold(page, key, ticks);
        await expect(page.locator("html")).toHaveAttribute("data-battle", "open");

        for (let presses = 0; presses < 12; presses += 1) {
          const battle = (await readState(page)).battle;
          if (battle?.phase === "command" && battle.revealed >= battle.message.length) break;
          await press(page);
        }

        const info = (await renderInfo(page)).battle;
        expect(info.overworldVisible).toBe(false);
        const backdrop = info.backdrop;
        expect(backdrop).toBeTruthy();
        if (backdrop !== null) {
          expect(backdrop.x).toBeLessThanOrEqual(0);
          expect(backdrop.y).toBeLessThanOrEqual(0);
          expect(backdrop.x + backdrop.width).toBeGreaterThanOrEqual(size.width);
          expect(backdrop.y + backdrop.height).toBeGreaterThanOrEqual(size.height);
        }

        for (const corner of await corners(page)) {
          const [red = 0, green = 0, blue = 0] = corner.rgb;
          const distance = Math.abs(red - 0xf8) + Math.abs(green - 0xed) + Math.abs(blue - 0xcf);
          expect(distance, "a corner shows the bare canvas").toBeGreaterThan(12);
          expect(red + green + blue, "a corner is darkened").toBeGreaterThan(420);
          expect(corner.spread, "a corner is a flat fill").toBeGreaterThan(1);
        }

        const layout = info.layout;
        expect(layout).toBeTruthy();
        if (layout === null) throw new Error("battle layout missing");
        const scale = Math.min(
          size.width / viewWidth(size.width, size.height),
          size.height / VIEW_HEIGHT,
        );
        expect(Math.abs(layout.critter.height - BATTLE_HEIGHT * scale)).toBeLessThanOrEqual(1);
        expect(Math.abs(layout.critter.x - size.width * 0.5)).toBeLessThanOrEqual(
          size.width * 0.02,
        );
        expect(info.auraAlpha).toBeGreaterThanOrEqual(0.5);

        const critter = figureBox(layout.critter, 0.9);
        const fae = figureBox(layout.fae, 0.6);
        const hud = await rects(page, ".battle-meter");
        const commands = await rects(page, ".battle-commands");
        const message = await rects(page, ".sticker-dialogue");
        const buttons = await rects(page, ".touch-menu");
        expect(hud.length).toBe(2);
        expect(commands.length).toBe(1);
        expect(message.length).toBe(1);

        for (const blocker of [...hud, ...commands, ...message, ...buttons]) {
          expect(intersects(critter, blocker), `critter vs ${JSON.stringify(blocker)}`).toBe(false);
          expect(intersects(fae, blocker), `Fae vs ${JSON.stringify(blocker)}`).toBe(false);
        }
        for (const figure of [critter, fae]) {
          expect(figure.x).toBeGreaterThanOrEqual(0);
          expect(figure.y).toBeGreaterThanOrEqual(0);
          expect(figure.x + figure.width).toBeLessThanOrEqual(size.width);
        }

        if (size.name === "phone" && testInfo.project.name === "chromium") {
          await expect(page).toHaveScreenshot("battle-scene-command-phone.png", {
            maxDiffPixels: 60,
          });
        }

        await press(page);
        const afterSoothe = (await readState(page)).battle;
        expect(afterSoothe?.phase).toBe("result");
        expect(afterSoothe?.command).toBe("soothe");
        expect(afterSoothe?.check).toBeNull();
        expect(VALID_GRADES).toContain(afterSoothe?.lastGrade);
      } finally {
        await context.close();
      }
    }
  });
});
