import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { serializeSave, type State } from "../../src/core";
import { atlasCrop, atlasImage, parseAtlasJson } from "../../src/ui/atlas";
import {
  cropPortraitFrame,
  PORTRAITS_ATLAS,
  type PortraitExpression,
} from "../../src/ui/portraits";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  resetPaused,
  step,
} from "./helpers";

const portraitsRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsSheet = parseAtlasJson(portraitsRaw, PORTRAITS_ATLAS);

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

async function expectPortraitExpression(
  page: Page,
  selector: string,
  castId: string,
  expression: PortraitExpression,
): Promise<void> {
  const raw = await page.locator(selector).evaluate((node) => {
    if (!(node instanceof HTMLElement)) throw new Error("Expected HTMLElement");
    return {
      backgroundImage: node.style.backgroundImage,
      backgroundPosition: node.style.backgroundPosition,
    };
  });
  expect(raw.backgroundImage, `${selector} uses portraits.webp`).toContain("portraits.webp");
  const actual = parsePercentPair(raw.backgroundPosition);
  const [expX, expY] = expectedPortraitPosition(castId, expression);
  expect(actual[0], `${selector} ${castId}_${expression} X%`).toBeCloseTo(expX, 1);
  expect(actual[1], `${selector} ${castId}_${expression} Y%`).toBeCloseTo(expY, 1);
}

async function patchOverworldState(
  page: Page,
  mutate: (state: State) => State,
): Promise<State> {
  const nextState = mutate(await readState(page));
  const raw = serializeSave(nextState);
  const ok = await page.evaluate(async (payload) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(payload);
  }, raw);
  expect(ok, "v11 importBackup should accept patched overworld state").toBe(true);
  await step(page, 1);
  return readState(page);
}

function makeFollower(
  state: State,
  id: string,
  xp: number,
  life: number,
): State["party"][number] {
  return {
    id,
    xp,
    life,
    x: state.player.x,
    y: state.player.y,
    facing: state.facing,
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  };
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

async function stepUntilBattle(page: Page): Promise<void> {
  for (let i = 0; i < 180; i += 1) {
    if ((await readBattle(page)) !== null) return;
    await step(page, 1);
  }
  throw new Error("battle did not start");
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

test.describe(
  "Milestone 328: Per-Character Health-Reactive Portraits & Enemy Ambush Surprised",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "shows per-character moods for mixed health and surprised expressions on Enemy Ambush",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors = collectErrors(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);

        // 1. Mixed-health 4-friend battle in Cloverhollow Plaza:
        // Fae 6/6 (eager), Maddie 1/5 (Low HP), Sue 0/6 (Resting), Jordan 8/8 (cozy).
      await resetPaused(page, "plaza-party", 9);
      await patchOverworldState(page, (state) => ({
        ...state,
        xp: 180,
        life: 6,
        party: [
          makeFollower(state, "maddie", 180, 1),
          makeFollower(state, "sue", 180, 0),
          makeFollower(state, "jordan", 340, 8),
        ],
      }));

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

      const faeCard = page.locator('.battle-portrait[data-member="fae"]');
      const maddieCard = page.locator('.battle-portrait[data-member="maddie"]');
      const sueCard = page.locator('.battle-portrait[data-member="sue"]');
      const jordanCard = page.locator('.battle-portrait[data-member="jordan"]');

      await expect(faeCard).toHaveAttribute("data-mood", "eager");
      await expect(faeCard).toHaveAttribute("data-life", "6/6");
      await expect(maddieCard).toHaveAttribute("data-mood", "flustered");
      await expect(maddieCard).toHaveAttribute("data-health-state", "danger");
      await expect(maddieCard).toHaveAttribute("data-life", "1/5");
      await expect(sueCard).toHaveAttribute("data-mood", "flustered");
      await expect(sueCard).toHaveAttribute("data-resting", "true");
      await expect(sueCard).toHaveAttribute("data-life", "0/6");
      await expect(jordanCard).toHaveAttribute("data-mood", "cozy");
      await expect(jordanCard).toHaveAttribute("data-life", "8/8");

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
        "worried",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="sue"] .battle-portrait-img',
        "sue",
        "worried",
      );
      await expectPortraitExpression(
        page,
        '.battle-portrait[data-member="jordan"] .battle-portrait-img',
        "jordan",
        "neutral",
      );

      await captureReview(page, testInfo, "m328-per-member-portrait-moods-1280");

      // 2. Real PR #66 Enemy Ambush in Meadow Park -> standing party gasps startled/surprised!
      await resetPaused(page, "park", 6);
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
      await patchOverworldState(page, (state) => ({
        ...state,
        xp: 180,
        life: 6,
        party: [
          makeFollower(state, "maddie", 180, 5),
          makeFollower(state, "sue", 180, 6),
          makeFollower(state, "jordan", 340, 8),
        ],
      }));

      await hold(page, "ArrowUp", 35);
      await hold(page, "ArrowRight", 30);
      await hold(page, "ArrowLeft", 1);
      await stepUntilBattle(page);

      const ambushBattle = await readBattle(page);
      expect(ambushBattle).toMatchObject({
        critterId: "pup",
        phase: "intro",
        turn: 0,
        ambush: "enemy",
      });

      for (const member of ["fae", "maddie", "sue", "jordan"] as const) {
        const card = page.locator(`.battle-portrait[data-member="${member}"]`);
        await expect(card).toHaveAttribute("data-mood", "startled");
        await expect(card).toHaveAttribute("aria-label", /surprised/);
        await expect(card.locator(".battle-portrait-icon-startled")).toBeVisible();
        await expectPortraitExpression(
          page,
          `.battle-portrait[data-member="${member}"] .battle-portrait-img`,
          member,
          "surprised",
        );
      }

      // Step 6 ticks so the coral/magenta Enemy Ambush starburst VFX expands cleanly for capture.
      await step(page, 6);
      await captureReview(page, testInfo, "m328-enemy-ambush-surprised-1280");
      expect(errors).toEqual([]);
    },
  );
});
