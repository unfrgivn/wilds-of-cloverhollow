import { expect, test, type Page } from "@playwright/test";
import { pageErrors, patch, readState, start, step, tap } from "./helpers";

async function openJournal(page: Page): Promise<void> {
  await start(page, "plaza");
  await tap(page, "j");
  await expect(page.locator(".journal-book")).toBeVisible();
}

test("J opens the journal and Escape closes it, with the game held @smoke", async ({ page }) => {
  await openJournal(page);
  await expect(page.locator("html")).toHaveAttribute("data-journal", "open");
  const before = (await readState(page)).player;
  await tap(page, "ArrowDown", 10);
  expect((await readState(page)).player).toEqual(before);
  await tap(page, "Escape");
  await expect(page.locator(".journal-book")).toBeHidden();
});

test("arrows turn the journal's pages, and every picture on them loads", async ({ page }) => {
  const errors = pageErrors(page);
  await openJournal(page);
  const book = page.locator(".journal-book");
  const seen: string[] = [];
  for (let turn = 0; turn < 6; turn += 1) {
    const name = await book.getAttribute("data-journal-page") ?? "";
    if (seen.includes(name)) break;
    seen.push(name);
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(
      ".journal-book img")].every((image) => image.complete && image.naturalWidth > 0));
    await tap(page, "ArrowRight");
  }
  expect(seen.length).toBeGreaterThanOrEqual(3);
  expect(seen).toContain("map");
  expect(errors).toEqual([]);
});

test("the sticker shelf counts the stickers Fae has", async ({ page }) => {
  await start(page, "plaza");
  await patch(page, { stickers: ["starry-owl", "taco-chef"] });
  await tap(page, "j");
  const shelf = page.locator(".journal-stickers-page");
  await expect(shelf).toBeVisible();
  await expect(shelf.locator(".journal-section-count").first()).toContainText("2");
});

test("the map opens full screen, zooms, and closes", async ({ page }) => {
  await openJournal(page);
  await tap(page, "ArrowRight");
  await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-map-expand-btn").click();
  const map = page.locator(".map-fs-overlay");
  await expect(map).toBeVisible();
  const zoom = () => map.getAttribute("data-zoom");
  const before = Number(await zoom());
  await page.locator(".map-fs-zoom-in").click();
  await page.keyboard.press("=");
  await expect.poll(async () => Number(await zoom())).toBeGreaterThan(before);
  await page.keyboard.press("Escape");
  await expect(map).toBeHidden();
});

test("the charm pins open and close, and the jukebox changes tracks", async ({ page }) => {
  await openJournal(page);
  await page.locator(".journal-pins-banner").click();
  const pins = page.locator(".journal-pins-card");
  await expect(pins).toBeVisible();
  await page.keyboard.press("Escape");
  await step(page, 2);
  await expect(pins).toBeHidden();
  await page.locator(".journal-options-tab").click();
  const playing = page.locator(".journal-now-playing");
  const before = await playing.textContent();
  await page.locator(".journal-jukebox-next").click();
  await expect(playing).not.toHaveText(before ?? "");
});
