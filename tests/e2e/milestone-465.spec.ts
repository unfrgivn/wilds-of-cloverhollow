import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, readBattle, resetPaused, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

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

async function settleAnimations(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const root = document.querySelector(sel);
    if (root === null) return;
    await Promise.all(
      root
        .getAnimations({ subtree: true })
        .filter((anim) => anim.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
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

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
  ] as const) {
    await hold(page, key, ticks);
  }
  for (let count = 0; count < 25; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "Enter");
  }
  throw new Error("timed out advancing to Plaza Frog battle command menu");
}

async function seedBattlePinsAndKeepsakes(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const hook = window.__cloverhollow;
    if (hook === undefined) return false;
    const raw = hook.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isRecord(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isRecord(payload) || !isRecord(payload.state)) return false;
    const st = payload.state;
    const pins = ["lucky-clover", "steady-star"];
    st.badges = pins;
    st.equippedBadges = pins;
    const existingStickers = Array.isArray(st.stickers) ? st.stickers : [];
    st.stickers = [...new Set([...existingStickers, "starry-owl", "taco-chef"])];
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isRecord(inkObj) || !isRecord(inkObj.variablesState)) return false;
    Object.assign(inkObj.variablesState, {
      cavern_chime_rung: true,
      spice_returned: true,
      gem_reward_all: true,
      sanctuary_reward_14: true,
      sue_compass: true,
      jordan_clover: true,
      buster_reward: true,
      milo_loft_visited: true,
      rosie_cottage_visited: true,
      summit_aurora_read: true,
      island_shells_solved: true,
      festival_toast_done: true,
    });
    st.ink = JSON.stringify(inkObj);
    env.save = JSON.stringify(payload);
    return (await hook.save.importBackup?.(JSON.stringify(env))) === true;
  });
  expect(ok, "seedBattlePinsAndKeepsakes importBackup should succeed").toBe(true);
  await step(page, 2);
}

test.describe(
  "Milestone 463: Field Treasures Dream Blessings Inspector + Battle Peek BLESSINGS Row",
  () => {
    test(
      "inspects Dream Blessings with 0..13 meter in Field Treasures & shows BLESSINGS in Peek",
      { tag: "@smoke" },
      async ({ page }, testInfo) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        // 1. Field Treasures Interactive Dream Blessings Inspector & 0..13 Progress Bar.
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        await runQaCommands(page, ["stickers all", "prizes all", "fish all", "keepsakes on"]);

        await tapKey(page, "j");
        await expect(page.locator(".journal-book")).toBeVisible();
        await page.locator(".journal-map-tab").click();
        await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
        await page.locator(".journal-treasures-btn").click();
        const treasuresCard = page.locator(".journal-treasures-card");
        await expect(treasuresCard).toBeVisible();
        await settleAnimations(page, ".journal-treasures-backdrop");

        const strip = treasuresCard.locator(".journal-treasures-blessings");
        const meter = strip.locator('.journal-blessings-meter[role="progressbar"]');
        const inspector = strip.locator(".journal-blessing-inspector");

        await expect(meter).toBeVisible();
        await expect(meter).toHaveAttribute("aria-valuemin", "0");
        await expect(meter).toHaveAttribute("aria-valuemax", "13");
        await expect(meter).toHaveAttribute("aria-valuenow", "13");
        await expect(meter).toHaveAttribute(
          "aria-label",
          "Dream Blessings progress: 13 of 13 active",
        );
        await expect(inspector).toBeHidden();

        const coastalChip = strip.locator(
          'button.journal-blessing-chip[data-blessing="shell-shard"]',
        );
        await expect(coastalChip).toHaveAttribute("type", "button");
        await expect(coastalChip).toHaveAttribute("aria-pressed", "false");
        await coastalChip.click();

        await expect(coastalChip).toHaveAttribute("aria-pressed", "true");
        await expect(inspector).toBeVisible();
        await expect(inspector).toHaveAttribute("data-blessing", "shell-shard");
        await expect(inspector.locator(".journal-blessing-inspector-cat")).toHaveText("CRAFT");
        await expect(inspector.locator(".journal-blessing-inspector-title")).toHaveText(
          "Coastal Harmony",
        );
        await expect(inspector.locator(".journal-blessing-inspector-effect")).toHaveText(
          "+4% Great/Dodge & +4 Flute Calm",
        );
        await expect(inspector.locator(".journal-blessing-inspector-summary")).toHaveText(
          "Tide-pool shells hum in tune with the sea breeze.",
        );
        await settleAnimations(page, ".journal-treasures-blessings");

        const desktopInspectorVisible = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-treasures-card");
          const insp = document.querySelector<HTMLElement>(".journal-blessing-inspector");
          if (card === null || insp === null) return false;
          const cRect = card.getBoundingClientRect();
          const iRect = insp.getBoundingClientRect();
          return iRect.top >= cRect.top - 1 && iRect.bottom <= cRect.bottom + 1;
        });
        expect(desktopInspectorVisible).toBe(true);

        await captureReview(page, testInfo, "m463-blessings-inspector-1280.jpg");

        // Verify 874x402 phone touch layout has zero horizontal overflow with inspector open.
        await page.setViewportSize({ width: 874, height: 402 });
        await page.evaluate(() => {
          document.documentElement.dataset.touch = "on";
        });
        await step(page, 1);
        await inspector.scrollIntoViewIfNeeded();

        const phoneCheck = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-treasures-card");
          const stripEl = document.querySelector<HTMLElement>(".journal-treasures-blessings");
          const inspEl = document.querySelector<HTMLElement>(".journal-blessing-inspector");
          if (card === null || stripEl === null || inspEl === null) return null;
          const sRect = stripEl.getBoundingClientRect();
          const iRect = inspEl.getBoundingClientRect();
          return {
            cardNoHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
            stripNoHorizontalOverflow: stripEl.scrollWidth <= stripEl.clientWidth + 1,
            inspectorInsideStripX: iRect.left >= sRect.left - 1 && iRect.right <= sRect.right + 1,
          };
        });
        expect(phoneCheck).toEqual({
          cardNoHorizontalOverflow: true,
          stripNoHorizontalOverflow: true,
          inspectorInsideStripX: true,
        });

        await captureReview(page, testInfo, "m463-blessings-inspector-874.jpg");

        // Toggle Coastal Harmony off and confirm inspector collapses cleanly.
        await coastalChip.click();
        await expect(coastalChip).toHaveAttribute("aria-pressed", "false");
        await expect(inspector).toBeHidden();

        // 2. Battle Field Guide Peek Live BLESSINGS Row (hidden when 0 owned, visible when active).
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.evaluate(() => {
          delete document.documentElement.dataset.touch;
        });
        await openHarness(page);
        await resetPaused(page, "plaza-party");
        await walkToFrogCommand(page);

        const peekCard = page.locator(".battle-peek-card");
        const peekBlessingsRow = peekCard.locator(".battle-peek-row.is-blessings");
        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        await expect(peekBlessingsRow).toBeHidden();
        await expect(peekBlessingsRow).toHaveAttribute("hidden", "");
        await page.keyboard.press("Escape");
        await expect(peekCard).toBeHidden();

        // Now seed keepsakes + pins and re-enter battle to inspect live PINS + BLESSINGS rows.
        await resetPaused(page, "plaza-party");
        await seedBattlePinsAndKeepsakes(page);
        await walkToFrogCommand(page);

        await page.keyboard.press("i");
        await expect(peekCard).toBeVisible();
        const peekPinsRow = peekCard.locator(".battle-peek-row.is-pins");
        await expect(peekPinsRow).toBeVisible();
        await expect(peekBlessingsRow).toBeVisible();
        await expect(peekBlessingsRow.locator(".battle-peek-label")).toHaveText("BLESSINGS");
        await expect(peekBlessingsRow.locator(".battle-peek-blessings-text")).toHaveText(
          "✦ Chime Resonance · ✦ Prismatic Calm · ✦ Quiet Footsteps · " +
            "✦ Pinecone Footing · ✦ Coastal Harmony",
        );

        const peekOrderAndBounds = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".battle-peek-card");
          const pins = document.querySelector<HTMLElement>(".battle-peek-row.is-pins");
          const blessings = document.querySelector<HTMLElement>(".battle-peek-row.is-blessings");
          if (card === null || pins === null || blessings === null) return null;
          const cRect = card.getBoundingClientRect();
          const pRect = pins.getBoundingClientRect();
          const bRect = blessings.getBoundingClientRect();
          return {
            blessingsBelowPins: bRect.top >= pRect.bottom - 1,
            cardInViewport:
              cRect.left >= 0 &&
              cRect.top >= 0 &&
              cRect.right <= window.innerWidth &&
              cRect.bottom <= window.innerHeight,
          };
        });
        expect(peekOrderAndBounds).toEqual({
          blessingsBelowPins: true,
          cardInViewport: true,
        });

        await captureReview(page, testInfo, "m463-battle-peek-blessings-1280.jpg");

        await page.keyboard.press("Escape");
        await expect(peekCard).toBeHidden();
        await page.evaluate(() => window.__cloverhollow?.save.clear());
        expect(errors).toEqual([]);
      },
    );
  },
);
