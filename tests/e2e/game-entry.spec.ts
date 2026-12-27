import { expect, test } from "@playwright/test";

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
