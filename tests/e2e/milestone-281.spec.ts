import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  step,
} from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

async function holdKey(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function walkToShrine(page: Page): Promise<void> {
  await holdKey(page, "ArrowUp", 60);
  await holdKey(page, "ArrowRight", 30);
  for (let guard = 0; guard < 18; guard += 1) {
    const st = await readState(page);
    if (st.player.x >= 764) break;
    await holdKey(page, "ArrowRight", 10);
  }
  for (let guard = 0; guard < 24; guard += 1) {
    const st = await readState(page);
    const info = await renderInfo(page);
    if (st.player.y <= 442 && info.prompt.visible) break;
    await holdKey(page, "ArrowUp", 10);
  }
  await holdKey(page, "ArrowUp", 2);
  await step(page, 2);
}

async function openShrineByDialogue(page: Page): Promise<void> {
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator(".encore-shrine").isVisible()) return;
    await tapKey(page, "KeyZ");
  }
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

async function advanceUntilCommand(page: Page): Promise<void> {
  for (let count = 0; count < 60; count += 1) {
    const battle = await readBattle(page);
    if (battle?.phase === "command" && battle.revealed >= battle.message.length) return;
    await tapKey(page, "KeyZ");
  }
  throw new Error("timed out advancing battle to command phase");
}

async function walkToFrogCommand(page: Page): Promise<void> {
  for (const [key, ticks] of [
    ["ArrowDown", 25],
    ["ArrowLeft", 15],
    ["ArrowDown", 50],
    ["ArrowLeft", 35],
    ["ArrowUp", 38],
  ] as const) {
    await holdKey(page, key, ticks);
  }
  await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
  await advanceUntilCommand(page);
}

async function waitPortraitLoaded(page: Page, selector: string): Promise<{
  count: number;
  allLoaded: boolean;
  allHaveWebp: boolean;
  allDecoded: boolean;
}> {
  await expect
    .poll(() =>
      page.evaluate((sel) => {
        const nodes = [...document.querySelectorAll<HTMLElement>(sel)];
        return nodes.length > 0 && nodes.every((n) => n.dataset.portraitLoaded === "true");
      }, selector),
    )
    .toBe(true);

  return page.evaluate(async (sel) => {
    const nodes = [...document.querySelectorAll<HTMLElement>(sel)];
    const urls = new Set<string>();
    let allLoaded = true;
    let allHaveWebp = true;
    for (const node of nodes) {
      if (node.dataset.portraitLoaded !== "true") allLoaded = false;
      const bg = getComputedStyle(node).backgroundImage;
      const match = /url\("?([^")]+)"?\)/.exec(bg);
      const url = match?.[1] ?? "";
      if (!url.includes("portraits.webp") && !url.includes("portraits-cast.webp")) {
        allHaveWebp = false;
      } else {
        urls.add(url);
      }
    }
    let allDecoded = urls.size > 0;
    for (const url of urls) {
      const ok = await new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
        img.onerror = () => resolve(false);
        img.src = url;
      });
      if (!ok) allDecoded = false;
    }
    return { count: nodes.length, allLoaded, allHaveWebp, allDecoded };
  }, selector);
}

async function seedEncoreTrophy(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    payload.state.encore = {
      bosses: {
        lifeguard: { clears: 1, bestStars: 2, modifiersCleared: ["brisk-breeze", "pure-heart"] },
      },
      trophies: ["coral-shell-whistle"],
    };
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 2);
}

test.describe("Milestone 281: Boss Watercolor Medallions (Shrine, Bestiary & Peek)", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "renders boss portrait medallions in Dream Memory Shrine, Peek Card & Strategy Bestiary",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Dream Memory Shrine: roster & spotlight boss medallions (happy vs determined).
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "festival");
      await seedEncoreTrophy(page);
      await walkToShrine(page);
      await openShrineByDialogue(page);

      const shrine = page.locator(".encore-shrine");
      await expect(shrine).toBeVisible();

      // Launch Mr. Pip mini-boss battle & verify Battle Peek portrait + Encore banner hide.
      await shrine.locator('[data-encore-boss="arcade-keeper"]').click();
      await shrine.locator(".encore-launch").click();
      await expect(shrine).toBeHidden();
      await expect.poll(async () => (await readBattle(page)) !== null).toBe(true);
      await advanceUntilCommand(page);

      await page.keyboard.press("i");
      const peekCard = page.locator(".battle-peek-card");
      await expect(peekCard).toBeVisible();
      await expect(page.locator(".encore-battle-banner")).toBeHidden();
      const peekAvatar = peekCard.locator(".battle-peek-avatar");
      await expect(peekAvatar).toBeVisible();
      const peekPortrait = peekAvatar.locator(".battle-peek-portrait");
      await expect(peekPortrait).toHaveAttribute("data-cast", "arcade-keeper");
      await expect(peekPortrait).toHaveAttribute("data-expression", "determined");
      expect(await waitPortraitLoaded(page, ".battle-peek-portrait")).toEqual({
        count: 1,
        allLoaded: true,
        allHaveWebp: true,
        allDecoded: true,
      });

      // Verify compact phone landscape sizing on boss Peek card.
      await page.setViewportSize({ width: 874, height: 402 });
      await step(page, 1);
      const peekPhoneBox = await peekPortrait.boundingBox();
      expect(peekPhoneBox?.width ?? 0).toBeLessThanOrEqual(33);
      expect(peekPhoneBox?.height ?? 0).toBeLessThanOrEqual(33);

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.keyboard.press("Escape");
      await expect(peekCard).toBeHidden();

      // 3. Fountain Frog battle: .battle-peek-avatar stays strictly hidden & empty!
      await resetPaused(page, "plaza-party");
      await walkToFrogCommand(page);
      await page.keyboard.press("i");
      await expect(peekCard).toBeVisible();
      await expect(peekCard.locator(".battle-peek-name")).toHaveText("Fizzy Frog");
      await expect(peekAvatar).toBeHidden();
      await expect(peekCard.locator(".battle-peek-portrait")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(peekCard).toBeHidden();

      // 4. Strategy Bestiary: calmed mini-boss bust vs non-human die-cut sprite!
      await resetPaused(page, "plaza");
      await runQaCommands(page, ["stickers all"]);
      await tapKey(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await page.locator(".journal-bestiary-banner").click();
      await expect(page.locator(".journal-bestiary-overlay")).toBeVisible();

      await page.locator('[data-bestiary-filter="bosses"]').click();
      await page.locator('[data-bestiary-id="taco-chef"]').click();
      const bestiaryBust = page.locator(".journal-bestiary-bust");
      await expect(bestiaryBust).toBeVisible();
      await expect(bestiaryBust).toHaveAttribute("data-cast", "taco-chef");
      await expect(bestiaryBust).toHaveAttribute("data-expression", "happy");
      await expect(bestiaryBust).toHaveAttribute("role", "img");
      await expect(bestiaryBust).toHaveAttribute("aria-label", "Chef Mateo");
      expect(await waitPortraitLoaded(page, ".journal-bestiary-bust")).toEqual({
        count: 1,
        allLoaded: true,
        allHaveWebp: true,
        allDecoded: true,
      });

      // Non-human critter keeps die-cut sticker sprite, no bust medallion.
      await page.locator('[data-bestiary-filter="all"]').click();
      await page.locator('[data-bestiary-id="fountain-frog"]').click();
      await expect(page.locator(".journal-bestiary-bust")).toHaveCount(0);
      await expect(page.locator(".journal-bestiary-portrait.die-cut")).toBeVisible();

      await page.evaluate(() => window.__cloverhollow?.save.clear());
      expect(errors).toEqual([]);
    },
  );
});
