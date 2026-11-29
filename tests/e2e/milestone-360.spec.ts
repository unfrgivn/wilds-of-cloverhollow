import { expect, test, type Page } from "@playwright/test";
import { parseHomeRecord } from "../../src/platform/home-record-prefs";
import { longFlowTimeout, step } from "./helpers";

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

async function openAlbumFromJournal(page: Page): Promise<void> {
  await tapKey(page, "j");
  const book = page.locator(".journal-book");
  await expect(book).toBeVisible();
  await page.locator(".journal-map-tab").click();
  await expect(book).toHaveAttribute("data-journal-page", "map");
  await page.locator(".journal-treasures-btn").click();
  await expect(page.locator(".journal-treasures-card")).toBeVisible();
  await page.locator(".journal-album-btn").click();
  await expect(page.locator(".journal-jukebox-card")).toBeVisible();
}

async function readStoredHomeRecord(page: Page): Promise<string | null> {
  const raw = await page.evaluate(
    () =>
      localStorage.getItem("CapacitorStorage.cloverhollow-home-record") ??
      localStorage.getItem("cloverhollow-home-record"),
  );
  return parseHomeRecord(raw);
}

test.describe("Milestone 360: Soundtrack Album P Instant Pin-as-Home-Record Shortcut", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "pressing real p pins and unpins the active soundtrack track as Fae's Home Record",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=clubhouse");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-home-record");
          localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
          localStorage.removeItem("cloverhollow-favorite-tracks");
          window.__cloverhollow?.pause();
        });
        await step(page, 1);

        await tapKey(page, "ArrowRight");
        await runQaCommands(page, ["keepsakes on"]);
        await openAlbumFromJournal(page);

        const card = page.locator(".journal-jukebox-card");
        const homeBtn = card.locator(".journal-album-home-btn");

        // Starts unpinned.
        await expect(homeBtn).toBeEnabled();
        await expect(homeBtn).toHaveText("☆ Home Record");
        await expect(homeBtn).toHaveAttribute("aria-pressed", "false");
        expect(await readStoredHomeRecord(page)).toBeNull();

        // Press real `p` -> pins active track ("clubhouse") as Home Record!
        await page.keyboard.press("p");
        await step(page, 2);
        await expect(homeBtn).toHaveText("★ Home Record");
        await expect(homeBtn).toHaveAttribute("aria-pressed", "true");
        await expect(card).toHaveAttribute("data-home-record", "clubhouse");
        await expect.poll(() => readStoredHomeRecord(page)).toBe("clubhouse");

        // Press real `p` again -> unpins Home Record cleanly!
        await page.keyboard.press("p");
        await step(page, 2);
        await expect(homeBtn).toHaveText("☆ Home Record");
        await expect(homeBtn).toHaveAttribute("aria-pressed", "false");
        await expect(card).toHaveAttribute("data-home-record", "");
        await expect.poll(() => readStoredHomeRecord(page)).toBeNull();

        expect(errors).toEqual([]);
      } finally {
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-home-record");
          localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
          localStorage.removeItem("cloverhollow-favorite-tracks");
          return window.__cloverhollow?.save.clear();
        });
      }
    },
  );
});
