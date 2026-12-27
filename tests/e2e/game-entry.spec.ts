import { expect, test, type Page } from "@playwright/test";
import { resetPaused, step } from "./helpers";

// Every other spec drives the shared shell through `classic.html`. This one keeps
// the address players open on the 3D game.
test("the game opens in 3D at its root address, and the old address leads there", async ({
  page,
}) => {
  await page.goto("./play.html?touch=0");
  await expect(page).toHaveURL(/\/cloverhollow\/\?touch=0$/);
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await page.waitForFunction(() => window.__cloverhollow?.boot.title() === "fresh");
  await expect(async () => {
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.__cloverhollow?.boot.title())).toBeNull();
  }).toPass();
  await page.waitForFunction(() => window.__play3d?.area() === "bedroom");
  expect(await page.evaluate(() => window.__play3d?.draw().calls ?? 0)).toBeGreaterThan(10);
});

async function hold(page: Page, keys: readonly string[], ticks: number): Promise<void> {
  for (const key of keys) await page.keyboard.down(key);
  await step(page, ticks);
  for (const key of keys) await page.keyboard.up(key);
  await step(page, 1);
}

/** The arrow keys closest to where the guide points, as a player would read it. */
async function keysAlongArrow(page: Page): Promise<string[]> {
  return page.locator(".guide-arrow").evaluate((arrow) => {
    const { a: up, b: right } = new DOMMatrix(getComputedStyle(arrow).transform);
    return [
      ...(up > 0.4 ? ["ArrowUp"] : up < -0.4 ? ["ArrowDown"] : []),
      ...(right > 0.4 ? ["ArrowRight"] : right < -0.4 ? ["ArrowLeft"] : []),
    ];
  });
}

test("the guide leads to the next stop and turns off, and prompts sit on targets", async ({
  page,
}) => {
  await page.goto("./?touch=0");
  await page.waitForFunction(() =>
    window.__cloverhollow !== undefined && window.__play3d?.area() !== undefined);
  await resetPaused(page, "new-game");
  await page.waitForFunction(() => window.__play3d?.area() === "bedroom");
  const guide = page.locator(".guide");
  await expect(guide).toHaveText("Kitchen Breakfast");
  await expect(guide).toHaveClass(/is-pointing/);

  // A misplaced prompt is pushed to a screen edge, which leaves its tip about 90 px down.
  await hold(page, ["ArrowRight"], 75);
  await hold(page, ["ArrowDown"], 4);
  const prompt = page.locator(".sticker-prompt");
  await expect(prompt).toBeVisible();
  const tip = await prompt.evaluate((node) => ({
    x: Number(node.dataset.tipX), y: Number(node.dataset.tipY),
  }));
  expect(tip.x).toBeGreaterThan(640);
  expect(tip.x).toBeLessThan(1120);
  expect(tip.y).toBeGreaterThan(120);

  await page.keyboard.press("j");
  await step(page, 2);
  await expect(guide).toBeHidden();
  await page.locator(".journal-options-tab").click();
  const option = page.locator(".journal-option-wayfinder");
  await option.click();
  await expect(option).toHaveText("off");
  await page.keyboard.press("Escape");
  await step(page, 2);
  await expect(page.locator("html")).not.toHaveAttribute("data-journal", "open");
  await expect(guide).toBeHidden();
  await page.keyboard.press("j");
  await step(page, 2);
  await page.locator(".journal-options-tab").click();
  await option.click();
  await page.keyboard.press("Escape");
  await step(page, 2);
  await expect(guide).toBeVisible();

  // Walk only where the arrow says until the next room.
  const area = () => page.evaluate(() => window.__cloverhollow?.getState().area);
  for (let i = 0; i < 40 && await area() === "bedroom"; i += 1) {
    await hold(page, await keysAlongArrow(page), 12);
  }
  expect(await area()).not.toBe("bedroom");
});
