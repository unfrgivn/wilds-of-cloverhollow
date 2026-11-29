import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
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
  await step(page, 2);
}

test.describe(
  "Milestone 424: Soundtrack Album Repeat-Safe Hotkeys & Room Jump Toolbar Parity",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "ignores repeating KeyF, toggles Favorite on fresh KeyF, and arrow-steps onto jumpBtn",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-home-record");
          localStorage.removeItem("CapacitorStorage.cloverhollow-home-record");
          localStorage.removeItem("cloverhollow-favorite-tracks");
          window.__cloverhollow?.pause();
        });
        await step(page, 1);

        await openAlbumFromJournal(page);

        const card = page.locator(".journal-jukebox-card");
        const favBtn = card.locator(".journal-jukebox-fav-btn");
        const homeRecordBtn = card.locator(".journal-album-home-btn");
        const jumpBtn = card.locator(".journal-jukebox-room-jump");

        // 1. Pin active track with real P -> reveals nowEnhancer.jumpBtn (`♪ Room: ...`).
        await expect(jumpBtn).toBeHidden();
        await page.keyboard.press("p");
        await step(page, 2);
        await expect(jumpBtn).toBeVisible();
        await expect(jumpBtn).toContainText("♪ Room:");

        // 2. Synthetic repeating KeyF (repeat: true) must NOT toggle Favorite!
        await expect(favBtn).toHaveAttribute("aria-pressed", "false");
        await page.evaluate(() => {
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "f",
              code: "KeyF",
              repeat: true,
              bubbles: true,
              cancelable: true,
            }),
          );
        });
        await step(page, 1);
        await expect(favBtn).toHaveAttribute("aria-pressed", "false");

        // 3. Fresh non-repeating KeyF DOES toggle Favorite cleanly!
        await page.keyboard.press("f");
        await step(page, 2);
        await expect(favBtn).toHaveAttribute("aria-pressed", "true");

        // 4. Focusing homeRecordBtn -> ArrowRight moves focus directly onto jumpBtn,
        //    and ArrowLeft moves focus cleanly back onto homeRecordBtn!
        await homeRecordBtn.focus();
        await expect(homeRecordBtn).toBeFocused();

        await page.keyboard.press("ArrowRight");
        await step(page, 1);
        await expect(jumpBtn).toBeFocused();

        await page.keyboard.press("ArrowLeft");
        await step(page, 1);
        await expect(homeRecordBtn).toBeFocused();

        expect(errors).toEqual([]);
      },
    );
  },
);
