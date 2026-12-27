import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";
import type { State } from "../../src/core";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function patchState(
  page: Page,
  mutate: (state: State) => State,
  inkVars?: Record<string, boolean | number>,
): Promise<State> {
  const current = await readState(page);
  let nextState = mutate(current);
  if (inkVars !== undefined) {
    const inkObj: unknown = JSON.parse(nextState.ink);
    if (isRecord(inkObj) && isRecord(inkObj.variablesState)) {
      const vars: Record<string, unknown> = { ...inkObj.variablesState };
      for (const [key, value] of Object.entries(inkVars)) vars[key] = value;
      nextState = {
        ...nextState,
        ink: JSON.stringify({ ...inkObj, variablesState: vars }),
      };
    }
  }
  const payload = JSON.stringify({ version: 11, state: nextState });
  const imported = await page.evaluate(async (raw) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined) return false;
    return hook.save.importBackup(raw);
  }, payload);
  expect(imported, "importBackup should accept patched state").toBe(true);
  await step(page, 3);
  return readState(page);
}

async function finishDialogue(page: Page, choiceIndex: number): Promise<void> {
  for (let count = 0; count < 40; count += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) return;
    if (dialogue.revealed < dialogue.text.length) {
      await tapKey(page, "z", 1);
      continue;
    }
    if (dialogue.choices.length > 0) {
      for (let stepDown = 0; stepDown < choiceIndex; stepDown += 1) {
        await tapKey(page, "ArrowDown", 1);
      }
      await tapKey(page, "z", 1);
      continue;
    }
    await tapKey(page, "z", 1);
  }
  expect((await readState(page)).dialogue).toBeNull();
}

async function walkSafe(page: Page, axis: "x" | "y", target: number): Promise<void> {
  for (let tries = 0; tries < 5; tries += 1) {
    await walk(page, axis, target);
    if ((await readBattle(page)) === null) return;
    for (let stepIdx = 0; stepIdx < 40; stepIdx += 1) {
      const battle = await readBattle(page);
      if (battle === null) break;
      if (battle.phase === "check" && battle.check !== null) await playBattleCheck(page);
      else if (battle.phase === "command" && battle.revealed >= battle.message.length) {
        await tapKey(page, "ArrowUp", 1);
        await tapKey(page, "z", 1);
      } else await tapKey(page, "z", 1);
    }
  }
}

test.describe("Economy, Shops, Garden, Workbench, and Clubhouse", () => {
  test("Plaza bakery and specialty treat purchases work in battle", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./classic.html?qa=arcade");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await page.evaluate(() => window.__cloverhollow?.pause());
    await step(page, 2);

    // Exit arcade door into Cloverhollow Plaza.
    await page.keyboard.down("ArrowLeft");
    await page.keyboard.down("ArrowUp");
    for (let tries = 0; tries < 20; tries += 1) {
      await step(page, 4);
      if ((await readState(page)).transition !== null) break;
    }
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("ArrowUp");
    for (let wait = 0; wait < 20; wait += 1) {
      if ((await readState(page)).transition === null) break;
      await step(page, 4);
    }
    expect((await readState(page)).area).toBe("plaza");
    const start = await readState(page);
    expect(start.coins).toBeGreaterThanOrEqual(23);

    // Buy Fish Cracker at Grocery (8 coins).
    await walkSafe(page, "y", 860);
    await walkSafe(page, "x", 560);
    await walkSafe(page, "y", 380);
    await walkSafe(page, "x", 655);
    await tapKey(page, "ArrowUp", 1);
    await expect(page.locator(".sticker-prompt")).toContainText("TALK");
    await tapKey(page, "z", 1);
    await finishDialogue(page, 1);
    expect((await readState(page)).coins).toBe(start.coins - 8);
    expect((await readState(page)).treats).toEqual({ "fish-cracker": 1 });

    // Buy a Bakery snack (5 coins) at (1180, 420).
    await walkSafe(page, "x", 560);
    await walkSafe(page, "y", 860);
    await walkSafe(page, "x", 1180);
    await walkSafe(page, "y", 435);
    await tapKey(page, "ArrowUp", 1);
    await expect(page.locator(".sticker-prompt")).toContainText("TALK");
    await tapKey(page, "z", 1);
    await finishDialogue(page, 0);
    expect((await readState(page)).coins).toBe(start.coins - 13);
    expect((await readState(page)).snacks).toBe(start.snacks + 1);

    // Buy Berry Swirl Cone at Ice Cream (10 coins).
    await walkSafe(page, "x", 920);
    await walkSafe(page, "y", 375);
    await walkSafe(page, "x", 895);
    await tapKey(page, "ArrowUp", 1);
    await tapKey(page, "z", 1);
    await finishDialogue(page, 0);
    expect((await readState(page)).coins).toBe(start.coins - 23);
    expect((await readState(page)).treats).toEqual({
      "fish-cracker": 1,
      "berry-cone": 1,
    });

    // Walk back into the Arcade and feed Mr. Pip his favourite Berry Swirl Cone.
    await walkSafe(page, "x", 920);
    await walkSafe(page, "y", 420);
    await walkSafe(page, "x", 560);
    await walkSafe(page, "y", 860);
    await walkSafe(page, "x", 1280);
    await walkSafe(page, "y", 560);
    await walkSafe(page, "x", 1412);
    await page.keyboard.down("ArrowUp");
    for (let tries = 0; tries < 50; tries += 1) {
      await step(page, 4);
      const cur = await readState(page);
      if (cur.area === "arcade" && cur.transition === null) break;
    }
    await page.keyboard.up("ArrowUp");
    expect((await readState(page)).area).toBe("arcade");

    await walk(page, "x", 630);
    await walk(page, "y", 392);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    for (let action = 0; action < 40; action += 1) {
      const battle = await readBattle(page);
      if (battle === null) throw new Error("battle ended unexpectedly");
      if (battle.phase === "command" && battle.revealed >= battle.message.length) break;
      if (battle.phase === "check" && battle.check !== null) await playBattleCheck(page);
      else await tapKey(page, "z", 1);
    }

    const snackBtn = page.locator(".battle-command", { hasText: "Snack" });
    await snackBtn.click();
    await step(page, 2);

    const tray = page.locator(".battle-treat-tray");
    await expect(tray).toBeVisible();
    const coneItem = tray.locator('.battle-treat-item[data-treat="berry-cone"]');
    await expect(coneItem.locator(".battle-treat-fav")).toHaveText("Fav!");

    const calmBefore = (await readBattle(page))?.calm ?? 0;
    await coneItem.click();
    await step(page, 2);
    const allyTargetFae = page.locator('[data-ally-target-tray="open"] [data-ally-target="fae"]');
    if (await allyTargetFae.isVisible()) {
      await allyTargetFae.click();
      await step(page, 2);
    }
    const afterTreat = await readBattle(page);
    expect(afterTreat?.phase).toBe("result");
    expect((afterTreat?.calm ?? 0) - calmBefore).toBeGreaterThanOrEqual(50);
    expect(afterTreat?.message).toContain("Berry Swirl Cone! Their favourite scoop!");
    expect((await readState(page)).treats).toEqual({ "fish-cracker": 1 });
  });

  test("Sunberry Garden planting, watering, harvesting, and Workbench crafting", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "clubhouse");

    await patchState(
      page,
      (state) => ({
        ...state,
        coins: 160,
        calms: { frog: 4, pup: 4 },
        garden: {
          beds: [
            { seedId: "sunberry", growth: 2, watered: false },
            { seedId: "bubblegum-mint", growth: 2, watered: false },
            { seedId: "snowdrop-clover", growth: 3, watered: false },
            { seedId: "starlight-berry", growth: 3, watered: false },
          ],
          blooms: { sunberry: 1, "mint-leaf": 1 },
        },
      }),
      {
        clubhouse_claimed: true,
        fridge_fixed: true,
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        has_chest: true,
      },
    );

    const info = await renderInfo(page);
    expect(info.drawOrder.filter((d) => d.label.startsWith("clubhouse:garden-bed:"))).toHaveLength(
      4,
    );
    expect(info.drawOrder.some((d) => d.label === "prop:inventor-workbench")).toBe(true);

    // Walk to the front-left garden rail & open Magical Garden via Z.
    await walk(page, "x", 425);
    await walk(page, "y", 542);
    await tapKey(page, "ArrowDown");
    await expect(page.locator(".sticker-prompt")).toContainText("LOOK");

    await tapKey(page, "KeyZ");
    for (let tries = 0; tries < 25; tries += 1) {
      if ((await readState(page)).dialogue === null) break;
      await tapKey(page, "KeyZ");
    }

    const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
    await expect(wb).toBeVisible();

    // Harvest 4 blooming beds, claim starter seeds, plant & water Bed 0.
    for (const bedIdx of [0, 1, 2, 3]) {
      await page.locator(`[data-wb-harvest="${bedIdx}"]`).click();
    }
    const afterHarvest = await readState(page);
    expect(afterHarvest.garden?.blooms?.sunberry).toBe(3);
    expect(afterHarvest.garden?.blooms?.["mint-leaf"]).toBe(3);

    await page.locator('[data-wb-action="claim-starter"]').click();
    await page.locator('[data-wb-plant="0:sunberry"]').click();
    await page.locator('[data-wb-water="0"]').click();
    await expect(page.locator('[data-wb-water="0"]')).toBeDisabled();

    // Craft specialty snacks & upgrade tools on Workbench tabs.
    await page.locator('[data-wb-tab="snacks"]').click();
    await page.locator('[data-wb-craft="starberry-mac"]').click();
    await page.locator('[data-wb-craft="fizzy-mint-cocoa"]').click();
    const afterCraft = await readState(page);
    expect(afterCraft.treats?.["starberry-mac"]).toBe(1);
    expect(afterCraft.treats?.["fizzy-mint-cocoa"]).toBe(1);

    await page.locator('[data-wb-tab="upgrades"]').click();
    await page.locator('[data-wb-upgrade="lantern"]').click();
    await page.locator('[data-wb-upgrade="lasso"]').click();
    const afterUpgrade = await readState(page);
    expect(afterUpgrade.toolTiers?.lantern).toBe(2);
    expect(afterUpgrade.toolTiers?.lasso).toBe(2);

    // Dismiss Workbench, ignite Tier 2 Lantern, and verify backup persistence.
    await page.keyboard.press("Escape");
    await expect(wb).toBeHidden();
    await tapKey(page, "KeyL");
    expect((await readState(page)).lantern).toBe(true);

    const backup = await page.evaluate(() => window.__cloverhollow?.save.exportBackup?.() ?? "");
    const reimported = await page.evaluate(
      (raw) => window.__cloverhollow?.save.importBackup?.(raw) ?? false,
      backup,
    );
    expect(reimported).toBe(true);
    const reloaded = await readState(page);
    expect(reloaded.toolTiers?.lantern).toBe(2);
    expect(reloaded.treats?.["starberry-mac"]).toBe(1);
    expect(errors).toEqual([]);
  });

  test("Clubhouse decor swatches, pedestals, companion petting, and save round-trip", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "clubhouse");

    await patchState(
      page,
      (state) => ({
        ...state,
        coins: 220,
        tickets: 95,
        prizes: ["frog-plush", "cat-plush", "pup-plush", "bunny-plush", "toy-rocket"],
        stickers: ["starry-owl", "taco-chef"],
      }),
      {
        clubhouse_claimed: true,
        fridge_fixed: true,
        garden_planted: true,
        milo_revealed: true,
        rosie_cottage_visited: true,
        barnaby_gift: true,
        sanctuary_visited: true,
      },
    );

    const beforeInfo = await renderInfo(page);
    expect(beforeInfo.npcs.length).toBe(1);

    // Open Decor Picker with KeyB, buy swatch + pedestals + ticket swatch, cycle visitor.
    await page.keyboard.press("KeyB");
    const picker = page.locator('[data-decor-picker="open"]');
    await expect(picker).toBeVisible();
    await picker.locator('[data-swatch-buy-coins="starlight-cozy"]').click();
    await expect(picker.locator('[data-decor-coins="165"]')).toBeVisible();
    await picker.locator("[data-pedestal-buy-coins]").click();
    await expect(picker.locator('[data-pedestal-state="unlocked"]')).toBeVisible();
    await picker.locator('[data-swatch-buy-tickets="bubblegum-beach"]').click();
    await expect(picker.locator('[data-decor-tickets="45"]')).toBeVisible();

    const visitorBefore = await picker
      .locator("[data-active-visitor]")
      .getAttribute("data-active-visitor");
    await picker.locator("[data-cycle-visitor]").click();
    const visitorAfter = await picker
      .locator("[data-active-visitor]")
      .getAttribute("data-active-visitor");
    expect(visitorAfter).not.toBe(visitorBefore);

    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await step(page, 4);
    expect((await renderInfo(page)).npcs[0]?.id).toBe(visitorAfter);

    // Export and re-import save backup to confirm decor state round-trip.
    const exported = await page.evaluate(
      () => window.__cloverhollow?.save.exportBackup?.() ?? null,
    );
    expect(exported).not.toBeNull();
    await resetPaused(page, "new-game");
    const reloaded = await page.evaluate(async (payload) => {
      const hook = window.__cloverhollow;
      if (hook?.save.importBackup === undefined || payload === null) return false;
      return hook.save.importBackup(payload);
    }, exported);
    expect(reloaded).toBe(true);
    await step(page, 2);
    const restored = await readState(page);
    expect(restored.decor?.swatch).toBe("bubblegum-beach");
    expect(restored.decor?.pedestals).toBe(true);

    // Companion petting (zero hash drift) and beanbag resting in Clubhouse.
    await resetPaused(page, "clubhouse");
    await holdKey(page, "ArrowLeft", 2);
    await tapKey(page, "z", 6);
    const petInfo = await renderInfo(page);
    expect(petInfo.petting).toBe("maddie");
    expect(petInfo.dialogue.open).toBe(false);
    const hashAfterPet = await readHash(page);

    await resetPaused(page, "clubhouse");
    await holdKey(page, "ArrowLeft", 2);
    await step(page, 7);
    expect(await readHash(page)).toBe(hashAfterPet);

    await walk(page, "y", 470);
    await walk(page, "x", 790);
    await tapKey(page, "z", 8);
    expect((await renderInfo(page)).resting).toBe("clubhouse-beanbag");
    await holdKey(page, "ArrowLeft", 2);
    expect((await renderInfo(page)).resting).toBeNull();
    expect(errors).toEqual([]);
  });

  test("Sunshower weather garden dew blooms bed in one watering and lights Atlas pin", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "clubhouse");

    await patchState(
      page,
      (state) => ({
        ...state,
        garden: {
          starterClaimed: true,
          beds: [
            { seedId: "sunberry", growth: 0, watered: false },
            { seedId: null, growth: 0, watered: false },
            { seedId: null, growth: 0, watered: false },
            { seedId: null, growth: 0, watered: false },
          ],
          blooms: {},
        },
      }),
      { clubhouse_claimed: true, fridge_fixed: true, visited_woods: true },
    );

    await runQaCommands(page, ["weather sunshower"]);
    await expect(page.locator("html")).toHaveAttribute("data-weather", "sunshower");

    await walk(page, "x", 425);
    await walk(page, "y", 542);
    await tapKey(page, "ArrowDown");
    await tapKey(page, "KeyZ");
    for (let tries = 0; tries < 25; tries += 1) {
      if ((await readState(page)).dialogue === null) break;
      await tapKey(page, "KeyZ");
    }

    const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
    await expect(wb).toBeVisible();
    const waterBtn = page.locator('[data-wb-water="0"]');
    await expect(waterBtn).toHaveText("Water Bed (+2 Dew)");
    await waterBtn.click();

    await expect(page.locator('[data-wb-bed="0"]')).toHaveAttribute("data-wb-stage", "blooming");
    expect((await readState(page)).garden?.beds[0]?.growth).toBe(2);

    await page.keyboard.press("Escape");
    await expect(wb).toBeHidden();
    await tapKey(page, "KeyJ");
    await page.locator(".journal-map-tab").click();
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");

    const gardenPin = page.locator(
      '.journal-atlas-badge.is-garden[data-badge="garden"][data-land="forest"]',
    );
    await expect(gardenPin).toBeVisible();
    await page.locator('.journal-map-land[data-land="forest"]').click();
    await expect(page.locator('.journal-atlas-inspector [data-kind="garden"]')).toHaveText(
      "Garden ready · 1 bloom!",
    );

    await tapKey(page, "KeyJ");
    await runQaCommands(page, ["weather clear"]);
    await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
    expect(errors).toEqual([]);
  });

  test(
    "Clubhouse styling burst VFX and Wild Critter Field Scout & Bond plaque",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 120,
          stickers: ["fountain-frog"],
          calms: { frog: 3 },
          decor: { swatch: "classic", unlockedSwatches: ["classic", "sunlit-meadow"] },
        }),
        { clubhouse_claimed: true, fridge_fixed: true, garden_planted: true },
      );

      // 1. Open Room Decor Picker, switch rug/bunting swatch, close -> decor-style burst VFX!
      await tapKey(page, "ArrowDown", 1);
      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();
      await picker.locator('[data-swatch-equip="sunlit-meadow"]').click();
      await expect(picker.locator('[data-swatch="sunlit-meadow"] [data-swatch-state="equipped"]'))
        .toBeVisible();
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();
      await step(page, 1);
      await step(page, 7);

      const burstInfo = await renderInfo(page);
      expect(burstInfo.healBurst.active).toBe(true);
      expect(burstInfo.healBurst.kind).toBe("decor-style");
      expect(burstInfo.healBurst.particles).toBeGreaterThan(0);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m491-decor-style-burst-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 2. Open Journal NOTES & inspect Fizzy Frog (Old Friend!) -> Field Scout & Bond Plaque.
      await tapKey(page, "KeyJ");
      await expect(page.locator(".journal-book")).toBeVisible();
      const frogSlot = page.locator(
        '.journal-stickers .journal-slot[data-sticker="fountain-frog"]',
      );
      await frogSlot.scrollIntoViewIfNeeded();
      await frogSlot.click();

      const fieldNote = page.locator(".journal-field-note");
      const extraPlaque = fieldNote.locator(".journal-field-extra-plaque");
      await expect(fieldNote).toBeVisible();
      await expect(extraPlaque).toBeVisible();
      await expect(extraPlaque).toHaveClass(/is-critter/);
      await expect(extraPlaque).toHaveClass(/is-complete/);
      await expect(extraPlaque.locator(".journal-field-extra-eyebrow")).toHaveText(
        "FIELD SCOUT · CRITTER BOND",
      );
      await expect(extraPlaque.locator(".journal-field-extra-title")).toHaveText(
        "Old Friend Bond Reached!",
      );
      await expect(extraPlaque.locator(".journal-field-extra-badge")).toHaveText("★ Old Friend!");
      await expect(extraPlaque.locator(".journal-field-extra-summary")).toContainText(
        "Cloverhollow Plaza's fountain",
      );
      await expect(fieldNote.locator(".journal-blessing-plaque")).toBeHidden();

      const desktopFit = await fieldNote.evaluate((card) => {
        const plaque = card.querySelector(".journal-field-extra-plaque");
        const cRect = card.getBoundingClientRect();
        const pRect = plaque?.getBoundingClientRect();
        return {
          hOverflow: card.scrollWidth - card.clientWidth,
          vOverflow: card.scrollHeight - card.clientHeight,
          insideRight: pRect !== undefined && pRect.right <= cRect.right + 1,
          insideBottom: pRect !== undefined && pRect.bottom <= cRect.bottom + 1,
        };
      });
      expect(desktopFit.hOverflow).toBeLessThanOrEqual(1);
      expect(desktopFit.vOverflow).toBeLessThanOrEqual(1);
      expect(desktopFit.insideRight).toBe(true);
      expect(desktopFit.insideBottom).toBe(true);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m491-field-note-critter-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // 3. Phone touch (874x402): verify Wild Critter Field Scout plaque fits with zero clipping.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "clubhouse");
        await patchState(
          phonePage,
          (state) => ({ ...state, stickers: ["fountain-frog"], calms: { frog: 3 } }),
          { clubhouse_claimed: true },
        );
        const menuBounds = await phonePage.locator(".touch-menu").boundingBox();
        if (menuBounds === null) throw new Error(".touch-menu is not visible");
        await phonePage.touchscreen.tap(
          menuBounds.x + menuBounds.width / 2,
          menuBounds.y + menuBounds.height / 2,
        );
        await step(phonePage, 2);
        await expect(phonePage.locator(".journal-book")).toBeVisible();
        const phoneFrog = phonePage.locator(
          '.journal-stickers .journal-slot[data-sticker="fountain-frog"]',
        );
        await phoneFrog.scrollIntoViewIfNeeded();
        await phoneFrog.click();
        const phoneCard = phonePage.locator(".journal-field-note");
        const phonePlaque = phoneCard.locator(".journal-field-extra-plaque");
        await expect(phonePlaque).toBeVisible();
        await expect(phonePlaque).toHaveClass(/is-critter/);
        await expect(phonePlaque).toHaveClass(/is-complete/);
        const fit = await phoneCard.evaluate((card) => {
          const plaque = card.querySelector(".journal-field-extra-plaque");
          const cRect = card.getBoundingClientRect();
          const pRect = plaque?.getBoundingClientRect();
          return {
            hOverflow: card.scrollWidth - card.clientWidth,
            vOverflow: card.scrollHeight - card.clientHeight,
            insideRight: pRect !== undefined && pRect.right <= cRect.right + 1,
            insideBottom: pRect !== undefined && pRect.bottom <= cRect.bottom + 1,
          };
        });
        expect(fit.hOverflow).toBeLessThanOrEqual(1);
        expect(fit.vOverflow).toBeLessThanOrEqual(1);
        expect(fit.insideRight).toBe(true);
        expect(fit.insideBottom).toBe(true);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m491-field-note-critter-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Room Decor Cozy Style 0..7 progress bar, visitor watercolor medallions, and one-tap invites",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 180,
          tickets: 80,
          party: state.party.filter((m) => m.id === "maddie"),
          prizes: ["frog-plush", "cat-plush"],
          decor: {
            swatch: "sunlit-meadow",
            unlockedSwatches: ["sunlit-meadow", "starlight-cozy"],
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          garden_planted: true,
          milo_revealed: true,
          rosie_cottage_visited: true,
          barnaby_gift: true,
          sanctuary_visited: true,
        },
      );

      // Seed one unpinned postcard so all 6 Room Ambiance buttons render (style stays 2/7).
      await page.evaluate(() => {
        const tinyPng =
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/" +
          "x8AAwMCAO7Z0ioAAAAASUVORK5CYII=";
        localStorage.setItem(
          "cloverhollow-postcards",
          JSON.stringify([
            {
              id: "clubhouse-test-1",
              filename: "clubhouse-test-1.png",
              caption: "Clubhouse Cozy Corner",
              subcaption: "Meadow Park",
              dataUrl: tinyPng,
            },
          ]),
        );
      });

      await page.keyboard.press("KeyB");
      const picker = page.locator('[data-decor-picker="open"]');
      await expect(picker).toBeVisible();

      // Milestone 563: all 6 Room Ambiance transport buttons expose aria-label + matching title.
      const ambianceBtns = picker.locator(".decor-ambiance-btn[data-decor-ambiance]");
      await expect(ambianceBtns).toHaveCount(6);
      const ambianceAttrs = await ambianceBtns.evaluateAll((nodes) =>
        nodes.map((node) => ({
          action: node.getAttribute("data-decor-ambiance"),
          aria: node.getAttribute("aria-label"),
          title: node.getAttribute("title"),
        })),
      );
      expect(ambianceAttrs).toEqual([
        {
          action: "photo-prev",
          aria: "Pin previous photo postcard",
          title: "Pin previous photo postcard",
        },
        {
          action: "photo-next",
          aria: "Pin next photo postcard",
          title: "Pin next photo postcard",
        },
        {
          action: "photo-clear",
          aria: "Remove pinned postcard from Clubhouse wall",
          title: "Remove pinned postcard from Clubhouse wall",
        },
        {
          action: "record-prev",
          aria: "Spin previous room record",
          title: "Spin previous room record",
        },
        {
          action: "record-next",
          aria: "Spin next room record",
          title: "Spin next room record",
        },
        {
          action: "record-clear",
          aria: "Reset Clubhouse room music to default",
          title: "Reset Clubhouse room music to default",
        },
      ]);

      const banner = picker.locator(".decor-style-banner");
      await expect(banner).toBeVisible();
      await expect(banner.locator(".decor-style-label")).toHaveText("COZY ROOM STYLE");
      const meter = banner.locator(".decor-style-meter");
      await expect(meter).toHaveAttribute("role", "progressbar");
      await expect(meter).toHaveAttribute("aria-valuemax", "7");
      await expect(meter).toHaveAttribute("aria-valuenow", "2");
      await expect(meter).toHaveAttribute("aria-valuetext", "2/7 styled (29%)");
      await expect(meter).toHaveAttribute(
        "title",
        "Cozy room style progress: 2 of 7 milestones completed (29%)",
      );
      await expect(banner.locator(".decor-style-chip")).toHaveCount(4);
      await expect(banner.locator('[data-style-chip="swatches"]')).toHaveText("Swatches 2/4");

      // Verify Digit1-Digit5 section jumps still target all 5 .decor-section cards cleanly.
      const expectedSections = [
        "decorSwatches",
        "decorPedestals",
        "decorShelf",
        "decorAmbianceSection",
        "decorVisitors",
      ];
      for (let i = 0; i < expectedSections.length; i += 1) {
        await page.keyboard.press(`Digit${i + 1}`);
        const focusedSection = await page.evaluate(() => {
          const active = document.activeElement;
          const sec = active instanceof HTMLElement ? active.closest(".decor-section") : null;
          if (!(sec instanceof HTMLElement)) return null;
          return Object.keys(sec.dataset).find((k) => k.startsWith("decor")) ?? null;
        });
        expect(focusedSection).toBe(expectedSections[i]);
      }

      // Milestone 581: Swatch Equip/Buy & Velvet Plush Pedestals ARIA labels + hover tooltips.
      const equipStarlight = picker.locator('[data-swatch-equip="starlight-cozy"]');
      await expect(equipStarlight).toHaveAttribute("aria-label", "Equip Starlight Cozy room style");
      await expect(equipStarlight).toHaveAttribute("title", "Equip Starlight Cozy room style");
      const buyBeachCoins = picker.locator('[data-swatch-buy-coins="bubblegum-beach"]');
      await expect(buyBeachCoins).toHaveAttribute(
        "aria-label",
        /^Buy Bubblegum Beach for \d+ coins$/,
      );
      await expect(buyBeachCoins).toHaveAttribute("title", /^Buy Bubblegum Beach for \d+ coins$/);
      const buyBeachTickets = picker.locator('[data-swatch-buy-tickets="bubblegum-beach"]');
      await expect(buyBeachTickets).toHaveAttribute(
        "aria-label",
        /^Buy Bubblegum Beach for \d+ tickets$/,
      );
      await expect(buyBeachTickets).toHaveAttribute(
        "title",
        /^Buy Bubblegum Beach for \d+ tickets$/,
      );
      const pedestalCoinsBtn = picker.locator("[data-pedestal-buy-coins]");
      await expect(pedestalCoinsBtn).toHaveAttribute(
        "aria-label",
        /^Buy Velvet Plush Pedestals for \d+ Coins$/,
      );
      await expect(pedestalCoinsBtn).toHaveAttribute(
        "title",
        /^Buy Velvet Plush Pedestals for \d+ Coins$/,
      );
      const pedestalTicketsBtn = picker.locator("[data-pedestal-buy-tickets]");
      await expect(pedestalTicketsBtn).toHaveAttribute(
        "aria-label",
        /^Buy Velvet Plush Pedestals for \d+ Tickets$/,
      );
      await expect(pedestalTicketsBtn).toHaveAttribute(
        "title",
        /^Buy Velvet Plush Pedestals for \d+ Tickets$/,
      );

      // Buy Velvet Pedestals & verify progress bar increments live from 2/7 -> 3/7.
      await pedestalCoinsBtn.click();
      await expect(meter).toHaveAttribute("aria-valuenow", "3");
      await expect(meter).toHaveAttribute("aria-valuetext", "3/7 styled (43%)");
      await expect(meter).toHaveAttribute(
        "title",
        "Cozy room style progress: 3 of 7 milestones completed (43%)",
      );
      await expect(banner.locator('[data-style-chip="pedestals"]')).toHaveClass(/is-done/);

      // Inspect Visiting Friends section: active watercolor medallion, count pill, one-tap chips.
      const visitors = picker.locator('[data-decor-visitors="true"]');
      await visitors.scrollIntoViewIfNeeded();
      await expect(visitors.locator('[data-visitor-count="4"]')).toHaveText("4 Friends");
      const cycleBtn = visitors.locator("[data-cycle-visitor]");
      await expect(cycleBtn).toHaveAttribute(
        "aria-label",
        "Invite next visiting friend (4 friends available)",
      );
      await expect(cycleBtn).toHaveAttribute(
        "title",
        "Invite next visiting friend (4 friends available)",
      );
      const medallion = visitors.locator(".decor-visitor-medallion");
      await expect(medallion).toBeVisible();
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(visitors.locator(".decor-visitor-chip")).toHaveCount(4);

      // Invite Rosie first if Fern happened to start active, then one-tap invite Ranger Fern.
      const initialVisitor = await visitors
        .locator("[data-active-visitor]")
        .getAttribute("data-active-visitor");
      if (initialVisitor === "fern") {
        await visitors.locator('[data-invite-visitor="rosie"]').click();
        await expect(visitors.locator('[data-active-visitor="rosie"]')).toBeVisible();
      }
      const fernChip = visitors.locator('[data-invite-visitor="fern"]');
      await fernChip.click();
      await expect(visitors.locator('[data-active-visitor="fern"]')).toBeVisible();
      await expect(visitors.locator(".decor-visitor-name")).toHaveText("Ranger Fern");
      await expect(medallion).toHaveAttribute("data-cast", "fern");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(fernChip).toHaveAttribute("aria-pressed", "true");
      const fernLabel = (await fernChip.getAttribute("aria-label")) ?? "";
      expect(fernLabel).toMatch(/^Ranger Fern — currently visiting: .+/);
      await expect(fernChip).toHaveAttribute("title", fernLabel);
      const rosieChip = visitors.locator('[data-invite-visitor="rosie"]');
      const rosieLabel = (await rosieChip.getAttribute("aria-label")) ?? "";
      expect(rosieLabel).toMatch(/^.+ — invite to Clubhouse: .+/);
      await expect(rosieChip).toHaveAttribute("title", rosieLabel);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m496-decor-style-visitors-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Phone touch (874x402): verify >= 44 px touch visitor chips & zero horizontal overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "clubhouse");
        await patchState(
          phonePage,
          (state) => ({
            ...state,
            decor: {
              swatch: "starlight-cozy",
              unlockedSwatches: ["sunlit-meadow", "starlight-cozy"],
              pedestals: true,
            },
          }),
          {
            clubhouse_claimed: true,
            fridge_fixed: true,
            garden_planted: true,
            milo_revealed: true,
            rosie_cottage_visited: true,
            barnaby_gift: true,
            sanctuary_visited: true,
          },
        );
        await phonePage.keyboard.press("KeyB");
        const phonePicker = phonePage.locator('[data-decor-picker="open"]');
        await expect(phonePicker).toBeVisible();
        const phoneVisitors = phonePicker.locator('[data-decor-visitors="true"]');
        await phoneVisitors.scrollIntoViewIfNeeded();
        const phoneFern = phoneVisitors.locator('[data-invite-visitor="fern"]');
        await phoneFern.click();
        await expect(phoneVisitors.locator('[data-active-visitor="fern"]')).toBeVisible();
        await expect(phoneVisitors.locator(".decor-visitor-medallion")).toHaveAttribute(
          "data-portrait-loaded",
          "true",
        );

        const phoneMetrics = await phonePicker.evaluate((root) => {
          const body = root.querySelector(".decor-picker-body");
          const chips = Array.from(root.querySelectorAll(".decor-visitor-chip"));
          const minChipH = chips.reduce(
            (min, el) => Math.min(min, el.getBoundingClientRect().height),
            Infinity,
          );
          return {
            hOverflow: body !== null ? body.scrollWidth - body.clientWidth : 999,
            chipCount: chips.length,
            minChipH,
          };
        });
        expect(phoneMetrics.hOverflow).toBeLessThanOrEqual(1);
        expect(phoneMetrics.chipCount).toBe(4);
        expect(phoneMetrics.minChipH).toBeGreaterThanOrEqual(43.5);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m496-decor-style-visitors-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Magical Garden one-tap Plant All, planter growth progressbars, and Explorer Gear Mastery",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 120,
          calms: { frog: 4, pup: 4 },
          caughtFish: { koi: 3 },
          seedPouch: {
            sunberry: 2,
            "bubblegum-mint": 1,
            "snowdrop-clover": 1,
            "starlight-berry": 1,
          },
          garden: {
            starterClaimed: true,
            beds: [
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: { sunberry: 4, "mint-leaf": 4 },
          },
          toolTiers: { lantern: 2 },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
          has_chest: true,
        },
      );

      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();

      const plantAllBtn = wb.locator('.workbench-quick-btn.is-plant[data-wb-quick="plant-all"]');
      await expect(plantAllBtn).toBeVisible();
      await expect(plantAllBtn).toHaveText("🌱 Plant All (4)");
      await expect(plantAllBtn).toHaveAttribute(
        "title",
        "Plant 4 empty beds with seeds from pouch",
      );
      await expect(wb.locator('[data-wb-plant="0:sunberry"]')).toHaveAttribute(
        "title",
        "Plant Sunberry Seed in Bed 1 (2 calms to bloom)",
      );
      await plantAllBtn.click();

      await expect(plantAllBtn).toHaveCount(0);
      const waterAllBtn = wb.locator('.workbench-quick-btn[data-wb-quick="water-all"]');
      await expect(waterAllBtn).toHaveText("💧 Water All (4)");
      await expect(waterAllBtn).toHaveAttribute(
        "title",
        "Water 4 thirsty beds in the Magical Garden",
      );
      const wbTabs = wb.locator(".workbench-tab");
      await expect(wbTabs).toHaveCount(3);
      for (let t = 0; t < 3; t += 1) {
        const tabBtn = wbTabs.nth(t);
        const tabAria = (await tabBtn.getAttribute("aria-label")) ?? "";
        expect(tabAria.length).toBeGreaterThan(0);
        await expect(tabBtn).toHaveAttribute("title", tabAria);
      }
      for (let i = 0; i < 4; i += 1) {
        const bed = wb.locator(`[data-wb-bed="${i}"]`);
        await expect(bed).toHaveAttribute("data-wb-stage", "seedling");
        const bar = bed.locator('.workbench-pips[role="progressbar"]');
        await expect(bar).toHaveAttribute("aria-valuemin", "0");
        await expect(bar).toHaveAttribute("aria-valuenow", "0");
        await expect(bar).toHaveAttribute("aria-valuemax", i < 2 ? "2" : "3");
        await expect(bar).toHaveAttribute("aria-valuetext", i < 2 ? "0/2 calms" : "0/3 calms");
        await expect(bar).toHaveAttribute("title", new RegExp(`^Bed ${i + 1} .+: 0/[23] calms$`));
        await expect(bed.locator(`[data-wb-water="${i}"]`)).toHaveAttribute(
          "title",
          `Water Bed ${i + 1} (+1 growth)`,
        );
      }

      // Milestone 581: Affordable Seed Jar highlights & descriptive aria-label/title tooltips.
      await expect(wb.locator('.workbench-seed-card.is-affordable[data-wb-affordable="true"]'))
        .toHaveCount(4);
      const buySunberryBtn = wb.locator('[data-wb-buy-seed="sunberry"]');
      const expectedSunberryTip = "Buy Sunberry Seed for 6 coins (2 calms → Sunberry)";
      await expect(buySunberryBtn).toHaveAttribute("aria-label", expectedSunberryTip);
      await expect(buySunberryBtn).toHaveAttribute("title", expectedSunberryTip);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await wb.locator(".workbench-seed-grid").scrollIntoViewIfNeeded();
        await page.screenshot({
          path: "art/review/m581-garden-affordable-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      await page.keyboard.press("Digit3");
      const gearBanner = wb.locator(".workbench-gear-banner");
      await expect(gearBanner).toBeVisible();
      const jordan = gearBanner.locator(".workbench-gear-jordan");
      await expect(jordan).toHaveAttribute("data-cast", "jordan");
      await expect(jordan).toHaveAttribute("data-portrait-loaded", "true");
      await expect(gearBanner.locator(".workbench-gear-eyebrow")).toHaveText(
        "EXPLORER GEAR MASTERY",
      );
      await expect(gearBanner.locator(".workbench-gear-tier")).toHaveText("4/9 Tiers · 44%");
      await expect(gearBanner.locator(".workbench-gear-puzzles")).toHaveText(
        /^🧩 \d+\/32 Puzzles$/,
      );
      const gearMeter = gearBanner.locator('.workbench-gear-meter[role="progressbar"]');
      await expect(gearMeter).toHaveAttribute("aria-valuemin", "0");
      await expect(gearMeter).toHaveAttribute("aria-valuemax", "9");
      await expect(gearMeter).toHaveAttribute("aria-valuenow", "4");
      await expect(gearMeter).toHaveAttribute("aria-valuetext", "4/9 tiers (44%)");
      await expect(gearMeter).toHaveAttribute("title", "Explorer Gear Mastery: 4/9 tiers (44%)");
      const toolPuzzleBars = wb.locator('.workbench-tool-puzzles[role="progressbar"]');
      await expect(toolPuzzleBars).toHaveCount(3);
      for (let i = 0; i < 3; i += 1) {
        const toolBar = toolPuzzleBars.nth(i);
        await expect(toolBar).toHaveAttribute("aria-valuetext", /^\d+\/\d+ solved \(\d+%\)$/);
        await expect(toolBar).toHaveAttribute("title", /^.+: \d+\/\d+ solved \(\d+%\)$/);
      }

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m497-workbench-gear-banner-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Milestone 618: verify Windows High Contrast forced-colors on active Inventor Workbench.
      if (testInfo.project.name === "chromium") {
        await page.emulateMedia({ forcedColors: "active" });
        try {
          const fcCheck = await page.evaluate(() => {
            const modal = document.querySelector<HTMLElement>(".workbench-modal");
            const fill = document.querySelector<HTMLElement>(".workbench-gear-fill");
            const fillBg = fill === null ? "" : getComputedStyle(fill).backgroundColor;
            const tabs = [...document.querySelectorAll<HTMLElement>(".workbench-tab")];
            return {
              forcedMatches: window.matchMedia("(forced-colors: active)").matches,
              modalShadow: modal === null ? "" : getComputedStyle(modal).boxShadow,
              hasGearFill: fill !== null && fillBg !== "" && fillBg !== "rgba(0, 0, 0, 0)",
              hasTabTitles:
                tabs.length === 3 &&
                tabs.every((btn) => (btn.getAttribute("title") ?? "").length > 0),
            };
          });
          expect(fcCheck).toEqual({
            forcedMatches: true,
            modalShadow: "none",
            hasGearFill: true,
            hasTabTitles: true,
          });
          if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
            await page.screenshot({
              path: "art/review/m618-workbench-forced-colors-1280.jpg",
              type: "jpeg",
              quality: 90,
              animations: "disabled",
            });
          }
        } finally {
          await page.emulateMedia({ forcedColors: "none" });
        }
      }

      // Phone touch (874x402): verify mastered 9/9 golden banner & zero horizontal overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "clubhouse");
        await patchState(
          phonePage,
          (state) => ({
            ...state,
            coins: 8,
            toolTiers: { lantern: 3, lasso: 3, flute: 3 },
          }),
          {
            clubhouse_claimed: true,
            fridge_fixed: true,
            has_lantern: true,
            has_lasso: true,
            has_flute: true,
          },
        );
        await walk(phonePage, "x", 425);
        await walk(phonePage, "y", 542);
        await tapKey(phonePage, "ArrowDown");
        await tapKey(phonePage, "KeyZ");
        for (let tries = 0; tries < 25; tries += 1) {
          if ((await readState(phonePage)).dialogue === null) break;
          await tapKey(phonePage, "KeyZ");
        }
        const phoneWb = phonePage.locator('.workbench-backdrop[data-workbench="open"]');
        await expect(phoneWb).toBeVisible();
        await expect(phoneWb.locator('[data-wb-action="claim-starter"]')).toHaveAttribute(
          "title",
          "Claim 2 free Sunberry Seeds from Jordan's seed jar",
        );
        await expect(phoneWb.locator(".workbench-seed-card.is-affordable")).toHaveCount(2);
        await expect(phoneWb.locator('.workbench-seed-card[data-wb-affordable="false"]'))
          .toHaveCount(2);
        const unaffordableBtn = phoneWb.locator('[data-wb-buy-seed="starlight-berry"]');
        await expect(unaffordableBtn).toBeDisabled();
        await expect(unaffordableBtn).toHaveAttribute(
          "aria-label",
          "Need 2 more coins to buy Starlight Berry Seed",
        );
        await expect(unaffordableBtn).toHaveAttribute(
          "title",
          "Need 2 more coins to buy Starlight Berry Seed",
        );
        const phoneGardenOverflow = await phoneWb.evaluate((root) => {
          const body = root.querySelector(".workbench-body");
          return body !== null ? body.scrollWidth - body.clientWidth : 999;
        });
        expect(phoneGardenOverflow).toBeLessThanOrEqual(1);
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phoneWb.locator(".workbench-seed-grid").scrollIntoViewIfNeeded();
          await phonePage.screenshot({
            path: "art/review/m581-garden-affordable-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
        await phonePage.keyboard.press("Digit3");
        const phoneBanner = phoneWb.locator(".workbench-gear-banner.is-complete");
        await expect(phoneBanner).toBeVisible();
        const phoneJordan = phoneBanner.locator(".workbench-gear-jordan");
        await expect(phoneJordan).toHaveAttribute("data-cast", "jordan");
        await expect(phoneJordan).toHaveAttribute("data-portrait-loaded", "true");
        await expect(phoneBanner.locator(".workbench-gear-tier")).toHaveText(
          "★ 9/9 All Tier-3 Mastered!",
        );
        await expect(
          phoneBanner.locator('.workbench-gear-meter[role="progressbar"]'),
        ).toHaveAttribute("aria-valuenow", "9");

        const phoneOverflow = await phoneWb.evaluate((root) => {
          const body = root.querySelector(".workbench-body");
          return body !== null ? body.scrollWidth - body.clientWidth : 999;
        });
        expect(phoneOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m497-workbench-gear-banner-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "Workbench Craft Snacks MAGICAL SNACK KITCHEN banner shows Sue medallion & bloom meter",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "clubhouse");

      await patchState(
        page,
        (state) => ({
          ...state,
          coins: 80,
          calms: { frog: 3, pup: 2 },
          treats: { "starberry-mac": 2 },
          garden: {
            starterClaimed: true,
            beds: [
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
              { seedId: null, growth: 0, watered: false },
            ],
            blooms: { sunberry: 3, "mint-leaf": 2 },
          },
        }),
        {
          clubhouse_claimed: true,
          fridge_fixed: true,
          has_lantern: true,
          has_lasso: true,
          has_flute: true,
        },
      );

      await walk(page, "x", 425);
      await walk(page, "y", 542);
      await tapKey(page, "ArrowDown");
      await tapKey(page, "KeyZ");
      for (let tries = 0; tries < 25; tries += 1) {
        if ((await readState(page)).dialogue === null) break;
        await tapKey(page, "KeyZ");
      }

      const wb = page.locator('.workbench-backdrop[data-workbench="open"]');
      await expect(wb).toBeVisible();
      await page.keyboard.press("Digit2");

      const snackBanner = wb.locator(".workbench-snack-banner");
      await expect(snackBanner).toBeVisible();
      const sue = snackBanner.locator(".workbench-gear-jordan");
      await expect(sue).toHaveAttribute("data-cast", "sue");
      await expect(sue).toHaveAttribute("data-portrait-loaded", "true");
      await expect(snackBanner.locator(".workbench-gear-eyebrow")).toHaveText(
        "MAGICAL SNACK KITCHEN",
      );
      await expect(snackBanner.locator(".workbench-snack-ready")).toHaveText(
        "2/4 Ready to Craft",
      );
      await expect(snackBanner.locator(".workbench-snack-pack")).toHaveText("🍪 2 in Pack");
      const meter = snackBanner.locator('.workbench-snack-meter[role="progressbar"]');
      await expect(meter).toHaveAttribute("aria-valuemin", "0");
      await expect(meter).toHaveAttribute("aria-valuemax", "4");
      await expect(meter).toHaveAttribute("aria-valuenow", "2");
      await expect(meter).toHaveAttribute("aria-valuetext", "2/4 bloom kinds (50%)");
      await expect(meter).toHaveAttribute("title", "Bloom Pantry: 2/4 bloom kinds stocked (50%)");
      await expect(wb.locator(".workbench-lovers-row[title]")).toHaveCount(4);

      // Milestone 563: Craftable card highlights, action tooltips & pantry bloom chip tooltips.
      await expect(wb.locator(".workbench-card.is-craftable")).toHaveCount(2);
      await expect(wb.locator('.workbench-card[data-wb-ready="true"]')).toHaveCount(2);
      await expect(wb.locator('.workbench-card[data-wb-ready="false"]')).toHaveCount(2);
      await expect(wb.locator('[data-wb-craft="starberry-mac"]')).toHaveAttribute(
        "title",
        /^Craft .+ \(\+\d+\/\d+ Calm, \+\d+ Sparkle\)$/,
      );
      await expect(
        wb.locator('.workbench-card[data-wb-ready="false"] [data-wb-craft]').first(),
      ).toHaveAttribute("title", /^Cannot craft .+ yet — Need /);
      const bloomChips = wb.locator(".workbench-bloom-chip[title]");
      await expect(bloomChips).toHaveCount(4);
      await expect(bloomChips.first()).toHaveAttribute(
        "title",
        /^Sunberry: 3 in pantry — harvest blooms in the Magical Garden$/,
      );

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m563-workbench-craftable-1280.jpg",
          type: "jpeg",
          quality: 90,
          animations: "disabled",
        });
      }

      // Crafting a snack increments carried pack count live.
      await wb.locator('[data-wb-craft="starberry-mac"]').click();
      await expect(wb.locator(".workbench-snack-pack")).toHaveText("🍪 3 in Pack");

      // Phone touch (874x402): verify all-ready 4/4 golden banner & zero horizontal overflow.
      const phoneCtx = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phonePage = await phoneCtx.newPage();
      try {
        await phonePage.goto("./classic.html?touch=1");
        await phonePage.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phonePage, "clubhouse");
        await patchState(
          phonePage,
          (state) => ({
            ...state,
            coins: 120,
            calms: { frog: 4, pup: 4 },
            treats: { "starberry-mac": 1, "golden-dino-nuggets": 2 },
            garden: {
              starterClaimed: true,
              beds: [
                { seedId: null, growth: 0, watered: false },
                { seedId: null, growth: 0, watered: false },
                { seedId: null, growth: 0, watered: false },
                { seedId: null, growth: 0, watered: false },
              ],
              blooms: {
                sunberry: 4,
                "mint-leaf": 4,
                "frost-clover": 4,
                "starlight-petal": 4,
              },
            },
          }),
          {
            clubhouse_claimed: true,
            fridge_fixed: true,
            has_lantern: true,
            has_lasso: true,
            has_flute: true,
          },
        );
        await walk(phonePage, "x", 425);
        await walk(phonePage, "y", 542);
        await tapKey(phonePage, "ArrowDown");
        await tapKey(phonePage, "KeyZ");
        for (let tries = 0; tries < 25; tries += 1) {
          if ((await readState(phonePage)).dialogue === null) break;
          await tapKey(phonePage, "KeyZ");
        }
        const phoneWb = phonePage.locator('.workbench-backdrop[data-workbench="open"]');
        await expect(phoneWb).toBeVisible();
        await phonePage.keyboard.press("Digit2");
        const phoneBanner = phoneWb.locator(".workbench-snack-banner.is-complete");
        await expect(phoneBanner).toBeVisible();
        const phoneSue = phoneBanner.locator(".workbench-gear-jordan");
        await expect(phoneSue).toHaveAttribute("data-cast", "sue");
        await expect(phoneSue).toHaveAttribute("data-portrait-loaded", "true");
        await expect(phoneBanner.locator(".workbench-snack-ready")).toHaveText(
          "★ All 4 Recipes Ready!",
        );
        await expect(phoneBanner.locator(".workbench-snack-pack")).toHaveText("🍪 3 in Pack");
        await expect(
          phoneBanner.locator('.workbench-snack-meter[role="progressbar"]'),
        ).toHaveAttribute("aria-valuenow", "4");
        await expect(phoneWb.locator(".workbench-card.is-craftable")).toHaveCount(4);

        const phoneOverflow = await phoneWb.evaluate((root) => {
          const body = root.querySelector(".workbench-body");
          return body !== null ? body.scrollWidth - body.clientWidth : 999;
        });
        expect(phoneOverflow).toBeLessThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await phonePage.screenshot({
            path: "art/review/m563-workbench-craftable-874.jpg",
            type: "jpeg",
            quality: 90,
            animations: "disabled",
          });
        }
      } finally {
        await phoneCtx.close();
      }
      expect(errors).toEqual([]);
    },
  );
});
