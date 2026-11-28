import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave } from "../../src/core";
import { atlasCrop, atlasImage, parseAtlasJson } from "../../src/ui/atlas";
import {
  cropPortraitFrame,
  PORTRAITS_ATLAS,
  type PortraitExpression,
} from "../../src/ui/portraits";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

const portraitsRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsSheet = parseAtlasJson(portraitsRaw, PORTRAITS_ATLAS);

const STORAGE_KEYS = {
  legacy: "CapacitorStorage.cloverhollow-save",
  slot1: "CapacitorStorage.cloverhollow-save-slot-1",
  slot2: "CapacitorStorage.cloverhollow-save-slot-2",
  slot3: "CapacitorStorage.cloverhollow-save-slot-3",
  active: "CapacitorStorage.cloverhollow-active-slot",
  meta: "CapacitorStorage.cloverhollow-save-meta",
} as const;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

function parsePercentPair(value: string): [number, number] {
  const parts = value
    .trim()
    .split(/\s+/)
    .map((part) => Number.parseFloat(part));
  const x = parts[0];
  const y = parts[1] ?? x;
  if (x === undefined || y === undefined || Number.isNaN(x) || Number.isNaN(y)) {
    throw new Error(`Expected CSS percentage pair, got: "${value}"`);
  }
  return [x, y];
}

function expectedPortraitPosition(
  castId: string,
  expression: PortraitExpression,
): [number, number] {
  const image = atlasImage(portraitsSheet, PORTRAITS_ATLAS, `${castId}_${expression}`);
  const crop = atlasCrop({ ...image, frame: cropPortraitFrame(image.frame, "bust") });
  return parsePercentPair(crop.backgroundPosition);
}

async function readBackgroundImageAndPosition(
  page: Page,
  selector: string,
): Promise<{ backgroundImage: string; position: [number, number] }> {
  const raw = await page.locator(selector).evaluate((node) => {
    if (!(node instanceof HTMLElement)) {
      throw new Error("Expected HTMLElement");
    }
    return {
      backgroundImage: node.style.backgroundImage,
      backgroundPosition: node.style.backgroundPosition,
    };
  });
  return {
    backgroundImage: raw.backgroundImage,
    position: parsePercentPair(raw.backgroundPosition),
  };
}

async function expectPortraitExpression(
  page: Page,
  selector: string,
  castId: string,
  expression: PortraitExpression,
): Promise<void> {
  const actual = await readBackgroundImageAndPosition(page, selector);
  expect(actual.backgroundImage, `${selector} uses portraits.webp`).toContain("portraits.webp");
  const [expX, expY] = expectedPortraitPosition(castId, expression);
  expect(actual.position[0], `${selector} ${castId}_${expression} X%`).toBeCloseTo(expX, 1);
  expect(actual.position[1], `${selector} ${castId}_${expression} Y%`).toBeCloseTo(expY, 1);
}

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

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
  for (let count = 0; count < 50; count += 1) {
    const battle = await readBattle(page);
    if (predicate(battle)) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing battle phase");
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
  await advanceUntil(
    page,
    (battle) => battle?.phase === "command" && battle.revealed >= battle.message.length,
  );
}

async function captureReview(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  mkdirSync("art/review", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({
    path: `art/review/${name}.jpg`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 283: Live Battle Party Expressions & Crowned Bookmark Portraits", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "live battle medallions transition across determined, neutral, happy, and worried expressions",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza-party");

      await walkToFrogCommand(page);

      const faeCard = page.locator('.battle-portrait[data-member="fae"]');
      const maddieCard = page.locator('.battle-portrait[data-member="maddie"]');
      const sueCard = page.locator('.battle-portrait[data-member="sue"]');

      // 1. Command phase (Fae's active turn): Fae determined, bench companions neutral.
      await expect(faeCard).toHaveAttribute("data-mood", "eager");
      await expect(faeCard).toHaveAttribute("data-active", "true");
      await expect(maddieCard).toHaveAttribute("data-mood", "cozy");
      await expect(sueCard).toHaveAttribute("data-mood", "cozy");

      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="fae"] .battle-portrait-img',
        "fae",
        "determined",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="maddie"] .battle-portrait-img',
        "maddie",
        "neutral",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="sue"] .battle-portrait-img',
        "sue",
        "neutral",
      );

      // 2. Land a GREAT Soothe check -> cheering -> whole party beams happy!
      await tapKey(page, "Enter");
      await playBattleCheck(page);
      const afterGreat = await readBattle(page);
      expect(afterGreat?.phase).toBe("result");
      expect(afterGreat?.lastGrade).toBe("great");

      await expect(faeCard).toHaveAttribute("data-mood", "cheering");
      await expect(maddieCard).toHaveAttribute("data-mood", "cheering");
      await expect(sueCard).toHaveAttribute("data-mood", "cheering");

      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="fae"] .battle-portrait-img',
        "fae",
        "happy",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="maddie"] .battle-portrait-img',
        "maddie",
        "happy",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="sue"] .battle-portrait-img',
        "sue",
        "happy",
      );

      // Wait for the result line to reveal cleanly before capturing the review still.
      for (let tick = 0; tick < 60; tick += 1) {
        const b = await readBattle(page);
        if (b === null || b.phase !== "result" || b.revealed >= b.message.length) break;
        await step(page, 2);
      }
      await captureReview(page, testInfo, "m283-battle-expressions-1280");

      // 3. Advance to critter burst and let it land unblocked -> flustered -> worried!
      await advanceUntil(page, (battle) => battle?.phase === "check");
      for (let tick = 0; tick < 240; tick += 1) {
        const b = await readBattle(page);
        if (b?.phase === "burstResult") break;
        await step(page, 2);
      }
      const afterBurst = await readBattle(page);
      expect(afterBurst?.phase).toBe("burstResult");
      expect(afterBurst?.lastGrade).not.toBe("great");

      await expect(faeCard).toHaveAttribute("data-mood", "flustered");
      await expect(maddieCard).toHaveAttribute("data-mood", "flustered");
      await expect(sueCard).toHaveAttribute("data-mood", "flustered");

      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="fae"] .battle-portrait-img',
        "fae",
        "worried",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="maddie"] .battle-portrait-img',
        "maddie",
        "worried",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="sue"] .battle-portrait-img',
        "sue",
        "worried",
      );

      expect(errors).toEqual([]);
    },
  );

  test(
    "crowned Save Bookmarks beam happy while standard bookmarks show neutral bust portraits",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize({ width: 1280, height: 720 });

      // Build Slot 1 crowned Valley Explorer save.
      await page.goto("./?qa=clubhouse");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 1);
      await page.keyboard.press("`");
      await expect(page.locator(".qa-console")).toBeVisible();
      for (const cmd of [
        "stickers all",
        "prizes all",
        "fish all",
        "gems all",
        "keepsakes on",
      ]) {
        await page.keyboard.type(cmd);
        await page.keyboard.press("Enter");
      }
      await page.keyboard.press("Escape");
      await expect(page.locator(".qa-console")).toBeHidden();
      await step(page, 1);
      const crownedPayload = serializeSave(await readState(page));

      // Build Slot 2 normal save.
      await page.goto("./?qa=plaza-party");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await page.evaluate(() => window.__cloverhollow?.pause());
      await step(page, 0);
      const normalPayload = serializeSave(await readState(page));

      // Seed both slots and open Save Bookmarks from Title.
      await page.evaluate(
        ({ keys, slot1, slot2 }) => {
          for (const key of Object.values(keys)) localStorage.removeItem(key);
          localStorage.setItem(keys.slot1, slot1);
          localStorage.setItem(keys.slot2, slot2);
          localStorage.setItem(keys.active, "1");
        },
        { keys: STORAGE_KEYS, slot1: crownedPayload, slot2: normalPayload },
      );

      await page.goto("./");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await expect(page.locator(".title-bookmarks-btn")).toBeVisible();
      await page.keyboard.press("KeyB");
      await expect(page.locator(".save-bookmarks-overlay")).toBeVisible();

      await page.waitForFunction(() => {
        const imgs = Array.from(
          document.querySelectorAll(
            ".save-bookmarks-overlay .save-bookmark-portrait:not([hidden]) " +
              ".save-bookmark-portrait-img",
          ),
        ).filter((node): node is HTMLElement => node instanceof HTMLElement);
        return (
          imgs.length > 0 &&
          imgs.every((el) => !el.hidden && el.style.backgroundImage.includes("portraits.webp"))
        );
      });

      const slot1Card = page.locator('.save-bookmark-card[data-slot="1"]');
      const slot2Card = page.locator('.save-bookmark-card[data-slot="2"]');
      await expect(slot1Card.locator(".save-bookmark-crown-pill")).toBeVisible();
      await expect(slot2Card.locator(".save-bookmark-crown-pill")).toBeHidden();

      // Slot 1 (crowned): Fae beams happy.
      await expectPortraitExpression(
        page,
        '.save-bookmark-card[data-slot="1"] .save-bookmark-portrait:first-child ' +
          ".save-bookmark-portrait-img",
        "fae",
        "happy",
      );

      // Slot 2 (normal): Fae shows neutral.
      await expectPortraitExpression(
        page,
        '.save-bookmark-card[data-slot="2"] .save-bookmark-portrait:first-child ' +
          ".save-bookmark-portrait-img",
        "fae",
        "neutral",
      );

      await page.keyboard.press("Escape");
      await expect(page.locator(".save-bookmarks-overlay")).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
});
