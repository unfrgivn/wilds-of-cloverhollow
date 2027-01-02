import { expect, test } from "@playwright/test";
import { besideGull, readBattle, start, step } from "./helpers";

test("the QA console opens from its button and from Shift+Q, in play and in a fight", async ({
  page,
}) => {
  await start(page, "new-game");
  const console = page.getByLabel("QA console", { exact: true });
  const button = page.getByLabel("Open QA console");
  await expect(button).toBeVisible();
  await button.click();
  await expect(console).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(console).toBeHidden();
  await page.keyboard.press("Shift+KeyQ");
  await expect(console).toBeVisible();
  await page.keyboard.press("Escape");

  await besideGull(page);
  await page.keyboard.down("ArrowRight");
  for (let i = 0; i < 40 && (await readBattle(page)) === null; i += 1) await step(page, 6);
  await page.keyboard.up("ArrowRight");
  expect(await readBattle(page)).not.toBeNull();
  await page.keyboard.press("Shift+KeyQ");
  await expect(console).toBeVisible();
});
