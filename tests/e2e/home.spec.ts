import { expect, test } from "@playwright/test";
import { patch, readState, start, step, talkThrough, tap } from "./helpers";

test("the plaza bakery sells a snack for coins @smoke", async ({ page }) => {
  await start(page, "plaza");
  await patch(page, { coins: 30, player: { x: 1180, y: 435 }, facing: "up", wild: [] });
  const { snacks } = await readState(page);
  await expect(page.locator(".sticker-prompt")).toContainText("TALK");
  await tap(page, "Space", 20);
  await talkThrough(page, 0);
  const after = await readState(page);
  expect(after.coins).toBe(25);
  expect(after.snacks).toBe(snacks + 1);
});

test("the grocery sells a treat, and an empty purse buys nothing", async ({ page }) => {
  await start(page, "plaza");
  await patch(page, { coins: 8, player: { x: 655, y: 380 }, facing: "up", wild: [] });
  await tap(page, "Space", 20);
  await talkThrough(page, 1);
  expect((await readState(page)).treats).toEqual({ "fish-cracker": 1 });
  await tap(page, "Space", 20);
  await talkThrough(page, 1);
  const after = await readState(page);
  expect(after.coins).toBe(0);
  expect(after.treats).toEqual({ "fish-cracker": 1 });
});

test("the garden is harvested, planted and watered, and the bench crafts", async ({ page }) => {
  await start(page, "clubhouse");
  await patch(page, {
    coins: 160, calms: { frog: 4, pup: 4 }, player: { x: 425, y: 542 }, facing: "down",
    garden: {
      beds: [
        { seedId: "sunberry", growth: 2, watered: false },
        { seedId: "bubblegum-mint", growth: 2, watered: false },
        { seedId: "snowdrop-clover", growth: 3, watered: false },
        { seedId: "starlight-berry", growth: 3, watered: false },
      ],
      blooms: { sunberry: 1, "mint-leaf": 1 },
    },
  }, {
    clubhouse_claimed: true, fridge_fixed: true, has_lantern: true, has_lasso: true,
    has_flute: true, has_chest: true,
  });
  await tap(page, "z", 20);
  await talkThrough(page);
  const bench = page.locator('.workbench-backdrop[data-workbench="open"]');
  await expect(bench).toBeVisible();
  for (const bed of [0, 1, 2, 3]) await page.locator(`[data-wb-harvest="${bed}"]`).click();
  expect((await readState(page)).garden?.blooms?.sunberry).toBe(3);
  await page.locator('[data-wb-action="claim-starter"]').click();
  await page.locator('[data-wb-plant="0:sunberry"]').click();
  await page.locator('[data-wb-water="0"]').click();
  await expect(page.locator('[data-wb-water="0"]')).toBeDisabled();
  await page.locator('[data-wb-tab="snacks"]').click();
  await page.locator('[data-wb-craft="starberry-mac"]').click();
  expect((await readState(page)).treats?.["starberry-mac"]).toBe(1);
  await page.locator('[data-wb-tab="upgrades"]').click();
  await page.locator('[data-wb-upgrade="lantern"]').click();
  expect((await readState(page)).toolTiers?.lantern).toBe(2);
  await page.keyboard.press("Escape");
  await expect(bench).toBeHidden();
});

test("the clubhouse can be redecorated, and it is remembered", async ({ page }) => {
  await start(page, "clubhouse");
  await patch(page, { coins: 220 }, {
    clubhouse_claimed: true, fridge_fixed: true, garden_planted: true, milo_revealed: true,
  });
  await page.keyboard.press("KeyB");
  const picker = page.locator('[data-decor-picker="open"]');
  await picker.locator('[data-swatch-buy-coins="starlight-cozy"]').click();
  await expect(picker.locator('[data-decor-coins="165"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await step(page, 4);
  const backup = await page.evaluate(() => window.__cloverhollow?.save.exportBackup?.() ?? "");
  expect(backup).toContain("starlight-cozy");
});

test("Fae can pet Maddie without starting a conversation", async ({ page }) => {
  await start(page, "clubhouse");
  await tap(page, "ArrowLeft");
  await tap(page, "z", 6);
  const info = await page.evaluate(() => window.__cloverhollow?.renderInfo());
  expect(info?.petting).toBe("maddie");
  expect(info?.dialogue.open).toBe(false);
});
