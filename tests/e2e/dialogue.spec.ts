import { expect, test, type Page } from "@playwright/test";
import {
  hold, patch, readState, start, step, talkThrough, tap, walk,
} from "./helpers";

async function meetMom(page: Page): Promise<void> {
  await start(page, "kitchen");
  await walk(page, "x", 615);
  await walk(page, "y", 575);
  await hold(page, "ArrowUp", 4);
  await expect(page.locator(".sticker-prompt")).toHaveAttribute("aria-label", "TALK · Mom");
  await tap(page, "Space", 240);
}

test("speech hangs beside whoever talks, and its answers can be picked @smoke", async ({
  page,
}) => {
  await meetMom(page);
  const box = page.locator(".sticker-dialogue");
  await expect(page.locator(".sticker-speaker")).toHaveText("Mom");
  await expect(page.locator(".pop-sheet polygon").last()).toHaveAttribute("points", /\d/);
  const answers = page.locator(".sticker-choice");
  for (let line = 0; line < 4 && await answers.count() === 0; line += 1) {
    await tap(page, "Space", 240);
  }
  await expect(answers).toHaveText(["Eat a pancake", "Give Mom a hug"]);
  const paper = await box.boundingBox();
  const list = await page.locator(".sticker-choices").boundingBox();
  if (paper === null || list === null) throw new Error("no balloon");
  expect(paper.x).toBeGreaterThanOrEqual(0);
  expect(paper.x + paper.width).toBeLessThanOrEqual(1280);
  expect(list.x >= paper.x + paper.width || list.x + list.width <= paper.x ||
    list.y >= paper.y + paper.height || list.y + list.height <= paper.y).toBe(true);
  await tap(page, "ArrowDown");
  await expect(answers.nth(1)).toHaveAttribute("aria-selected", "true");
  await tap(page, "Space", 240);
  await expect(page.locator(".sticker-text-full")).toHaveText("Aww. Now eat up, sweetie.");
});

test("eating breakfast ends the talk and is remembered", async ({ page }) => {
  await meetMom(page);
  await talkThrough(page, 0);
  await expect(page.locator(".sticker-dialogue")).toBeHidden();
  const state = await readState(page);
  expect(state.ink).toContain('"ate_breakfast":true');
  await tap(page, "Space", 20);
  expect((await readState(page)).dialogue).not.toBeNull();
});

test("looking at the bedroom window types its line and closes", async ({ page }) => {
  await start(page, "new-game");
  await hold(page, "ArrowRight", 28);
  await hold(page, "ArrowUp", 18);
  await tap(page, "z", 0);
  const box = page.locator(".sticker-dialogue");
  await expect(box).toBeVisible();
  const half = (await readState(page)).dialogue;
  expect(half?.revealed).toBeLessThan(half?.text.length ?? 0);
  await talkThrough(page);
  await expect(box).toBeHidden();
});

test("a painted portrait stands beside a friend who speaks in one", async ({ page }) => {
  await start(page, "new-game");
  await patch(page, {}, { ate_breakfast: true });
  await walk(page, "y", 485);
  await walk(page, "x", 700);
  await hold(page, "ArrowLeft", 6);
  const prompt = page.locator(".sticker-prompt");
  await expect(prompt).toHaveClass(/is-heart/);
  const coins = (await readState(page)).coins;
  await tap(page, "Enter", 30);
  expect((await readState(page)).dialogue?.knot).toBe("h2h_fae_maddie");
  await expect(page.locator(".sticker-speaker")).not.toBeEmpty();
  const heard = await talkThrough(page);
  expect(heard).toContain("Baby Oliver");
  expect((await readState(page)).coins).toBe(coins + 10);
  await tap(page, "j");
  await expect(page.locator(".journal-note").filter({ hasText: /Heart-to-Heart Memory/ }))
    .toBeVisible();
});

test("instant text speed shows a whole line at once", async ({ page }) => {
  await start(page, "new-game");
  await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));
  await hold(page, "ArrowRight", 28);
  await hold(page, "ArrowUp", 18);
  await tap(page, "z", 1);
  await step(page, 2);
  const line = (await readState(page)).dialogue;
  expect(line?.revealed).toBe(line?.text.length);
});
