import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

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
        .filter((anim) => anim.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((anim) => anim.finished.catch(() => undefined)),
    );
  }, selector);
}

async function setStarGems(page: Page, gemFlags: Record<string, boolean>): Promise<void> {
  const backup = await page.evaluate((flags) => {
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;
    if (typeof st.ink !== "string") return null;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return null;
    for (const [key, value] of Object.entries(flags)) {
      inkObj.variablesState[key] = value;
    }
    st.ink = JSON.stringify(inkObj);
    return JSON.stringify(payload);
  }, gemFlags);
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported).toBe(true);
  await step(page, 2);
}

async function captureReview(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || testInfo.project.name !== "chromium") {
    return;
  }
  await page.screenshot({
    path: `art/review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

test.describe("Milestone 322: Final 4 Journal Curator Medallions & Almanac Battle Calm", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders Ranger Fern, Barnaby, Fae & Maddie medallions plus live Battle Calm forecast",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await setStarGems(page, {
        gem_park: true,
        gem_bay: true,
        gem_trail: false,
        gem_pass: true,
        gem_cavern: false,
        gem_woods: false,
        gem_hills: false,
      });
      await runQaCommands(page, ["keepsakes on"]);

      // 1. Open Journal -> MAP -> Field Treasures -> Valley Sky Almanac.
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-map-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
      await page.locator(".journal-treasures-btn").click();
      await expect(page.locator(".journal-treasures-card")).toBeVisible();

      await page.locator(".journal-weather-btn").click();
      const almanac = page.locator(".journal-weather-card");
      await expect(almanac).toBeVisible();
      await settleAnimations(page, ".journal-weather-overlay");

      const fernCurator = almanac.locator(".journal-weather-curator");
      await expect(fernCurator).toHaveAttribute("data-cast", "fern");
      await expect(fernCurator).toHaveAttribute("data-expression", "happy");
      await expect(fernCurator).toHaveAttribute("data-portrait-loaded", "true");

      // Select Rainbow Sunshower -> verify live Track E22 Battle Calm resonance row.
      await almanac.locator('.journal-weather-option[data-weather-mode="sunshower"]').click();
      await expect(almanac.locator(".journal-weather-pill")).toHaveText("Rainbow Sunshower");
      const effectRows = almanac.locator(".journal-weather-effect-row");
      await expect(effectRows).toHaveCount(4);
      await expect(effectRows.nth(3).locator(".journal-weather-effect-key")).toHaveText(
        "Battle Calm",
      );
      await expect(effectRows.nth(3).locator(".journal-weather-effect-val")).toHaveText(
        "+2 bonus Calm when matching Curious or Hungry feelings under Rainbow Sunshower!",
      );

      for (const vp of [
        { width: 1280, height: 720, size: 34 },
        { width: 874, height: 402, size: 26 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await step(page, 1);
        const check = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-weather-card");
          const cur = document.querySelector<HTMLElement>(".journal-weather-curator");
          if (card === null || cur === null) return null;
          const cardRect = card.getBoundingClientRect();
          const curRect = cur.getBoundingClientRect();
          return {
            bg: getComputedStyle(cur).backgroundImage,
            width: Math.round(curRect.width),
            height: Math.round(curRect.height),
            insideCard:
              curRect.left >= cardRect.left - 1 &&
              curRect.right <= cardRect.right + 1 &&
              curRect.top >= cardRect.top - 1 &&
              curRect.bottom <= cardRect.bottom + 1,
            noVerticalScroll: card.scrollHeight <= card.clientHeight + 1,
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          };
        });
        expect(check, `Almanac ${vp.width}x${vp.height}`).not.toBeNull();
        expect(check?.bg).toContain("portraits-cast.webp");
        expect(check?.width).toBe(vp.size);
        expect(check?.height).toBe(vp.size);
        expect(check?.insideCard).toBe(true);
        expect(check?.noVerticalScroll).toBe(true);
        expect(check?.noHorizontalOverflow).toBe(true);
        if (vp.width === 1280) {
          await captureReview(page, testInfo, "m322-weather-almanac-fern-1280.jpg");
        }
      }

      // Reset weather preference back to "clear" before closing Almanac.
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 1);
      await almanac.locator('.journal-weather-option[data-weather-mode="clear"]').click();
      await expect(almanac.locator(".journal-weather-pill")).toHaveText("Clear Skies");
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(almanac).toBeHidden();

      // 2. Valley Merit Ribbons -> Fae + Maddie twin medallion stack at 1280x720 & 874x402.
      await page.locator(".journal-ribbons-btn").click();
      const ribbonsCard = page.locator(".journal-ribbons-card");
      await expect(ribbonsCard).toBeVisible();
      await settleAnimations(page, ".journal-ribbons-overlay");
      const ribbonsMedallions = ribbonsCard.locator(
        ".journal-ribbons-curators .portrait-medallion",
      );
      await expect(ribbonsMedallions).toHaveCount(2);
      await expect(ribbonsMedallions.nth(0)).toHaveAttribute("data-cast", "fae");
      await expect(ribbonsMedallions.nth(1)).toHaveAttribute("data-cast", "maddie");
      await expect(ribbonsMedallions.nth(0)).toHaveAttribute("data-portrait-loaded", "true");
      await expect(ribbonsMedallions.nth(1)).toHaveAttribute("data-portrait-loaded", "true");

      for (const vp of [
        { width: 1280, height: 720, size: 30 },
        { width: 874, height: 402, size: 24 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await step(page, 1);
        const check = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-ribbons-card");
          const nodes = [
            ...document.querySelectorAll<HTMLElement>(
              ".journal-ribbons-curators .portrait-medallion",
            ),
          ];
          if (card === null || nodes.length !== 2) return null;
          const cardRect = card.getBoundingClientRect();
          return {
            bgs: nodes.map((n) => getComputedStyle(n).backgroundImage),
            sizes: nodes.map((n) => Math.round(n.getBoundingClientRect().width)),
            allInside: nodes.every((n) => {
              const r = n.getBoundingClientRect();
              return (
                r.left >= cardRect.left - 1 &&
                r.right <= cardRect.right + 1 &&
                r.top >= cardRect.top - 1 &&
                r.bottom <= cardRect.bottom + 1
              );
            }),
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          };
        });
        expect(check, `Ribbons ${vp.width}x${vp.height}`).not.toBeNull();
        expect(check?.bgs.every((bg) => bg.includes("portraits.webp"))).toBe(true);
        expect(check?.sizes).toEqual([vp.size, vp.size]);
        expect(check?.allInside).toBe(true);
        expect(check?.noHorizontalOverflow).toBe(true);
      }

      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 1);
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(ribbonsCard).toBeHidden();

      // 3. Backpack Charm Pins -> smiling Fae medallion at 1280x720 & 874x402.
      await page.locator(".journal-pins-treasures-btn").click();
      const pinsCard = page.locator(".journal-pins-card");
      await expect(pinsCard).toBeVisible();
      await settleAnimations(page, ".journal-pins-overlay");
      const faePinCurator = pinsCard.locator(".journal-badges-curator");
      await expect(faePinCurator).toHaveAttribute("data-cast", "fae");
      await expect(faePinCurator).toHaveAttribute("data-expression", "happy");
      await expect(faePinCurator).toHaveAttribute("data-portrait-loaded", "true");

      for (const vp of [
        { width: 1280, height: 720, size: 34 },
        { width: 874, height: 402, size: 26 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await step(page, 1);
        const check = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-pins-card");
          const cur = document.querySelector<HTMLElement>(".journal-badges-curator");
          if (card === null || cur === null) return null;
          const cardRect = card.getBoundingClientRect();
          const curRect = cur.getBoundingClientRect();
          return {
            bg: getComputedStyle(cur).backgroundImage,
            width: Math.round(curRect.width),
            height: Math.round(curRect.height),
            insideCard:
              curRect.left >= cardRect.left - 1 &&
              curRect.right <= cardRect.right + 1 &&
              curRect.top >= cardRect.top - 1 &&
              curRect.bottom <= cardRect.bottom + 1,
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          };
        });
        expect(check, `Pins ${vp.width}x${vp.height}`).not.toBeNull();
        expect(check?.bg).toContain("portraits.webp");
        expect(check?.width).toBe(vp.size);
        expect(check?.height).toBe(vp.size);
        expect(check?.insideCard).toBe(true);
        expect(check?.noHorizontalOverflow).toBe(true);
      }

      // Close Pins + Field Treasures and switch to NOTES for Star Gem Field Ledger.
      await page.setViewportSize({ width: 1280, height: 720 });
      await step(page, 1);
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(pinsCard).toBeHidden();
      await page.keyboard.press("Escape");
      await step(page, 1);
      await expect(page.locator(".journal-treasures-card")).toBeHidden();

      await page.locator(".journal-notes-tab").click();
      await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "notes");
      await page.locator("button.journal-supply.journal-gems").click();
      const gemsCard = page.locator(".journal-gems-card");
      await expect(gemsCard).toBeVisible();
      await settleAnimations(page, ".journal-gems-overlay");

      const barnabyCurator = gemsCard.locator(".journal-gems-curator");
      await expect(barnabyCurator).toHaveAttribute("data-cast", "barnaby");
      await expect(barnabyCurator).toHaveAttribute("data-expression", "happy");
      await expect(barnabyCurator).toHaveAttribute("data-portrait-loaded", "true");

      for (const vp of [
        { width: 1280, height: 720, size: 36 },
        { width: 874, height: 402, size: 28 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await step(page, 1);
        const check = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>(".journal-gems-card");
          const cur = document.querySelector<HTMLElement>(".journal-gems-curator");
          if (card === null || cur === null) return null;
          const cardRect = card.getBoundingClientRect();
          const curRect = cur.getBoundingClientRect();
          return {
            bg: getComputedStyle(cur).backgroundImage,
            width: Math.round(curRect.width),
            height: Math.round(curRect.height),
            insideCard:
              curRect.left >= cardRect.left - 1 &&
              curRect.right <= cardRect.right + 1 &&
              curRect.top >= cardRect.top - 1 &&
              curRect.bottom <= cardRect.bottom + 1,
            noHorizontalOverflow: card.scrollWidth <= card.clientWidth + 1,
          };
        });
        expect(check, `Gems ${vp.width}x${vp.height}`).not.toBeNull();
        expect(check?.bg).toContain("portraits.webp");
        expect(check?.width).toBe(vp.size);
        expect(check?.height).toBe(vp.size);
        expect(check?.insideCard).toBe(true);
        expect(check?.noHorizontalOverflow).toBe(true);
        if (vp.width === 1280) {
          await captureReview(page, testInfo, "m322-gems-ledger-barnaby-1280.jpg");
        }
      }

      await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
      expect(errors).toEqual([]);
    },
  );
});
