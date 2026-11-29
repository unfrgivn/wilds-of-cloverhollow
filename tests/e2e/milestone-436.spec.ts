import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, step } from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 2);
}

test.describe(
  "Milestone 436: Journal OPTIONS Music Box Repeat-Safe Arrows & KeyR Reset (E19ED)",
  () => {
    test(
      "guards held ArrowRight on .journal-jukebox and resets to Area Music on unmodified KeyR",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("./?qa=woods");
        await page.waitForFunction(() => Boolean(window.__cloverhollow));
        await page.evaluate(() => window.__cloverhollow?.pause());
        await step(page, 1);

        // Open Journal -> OPTIONS tab.
        await tapKey(page, "j");
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await page.locator(".journal-options-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "options");
        await step(page, 2);

        const jukebox = page.locator(".journal-jukebox");
        const nowPlaying = page.locator(".journal-now-playing");
        await expect(jukebox).toBeVisible();
        await expect(nowPlaying).toHaveAttribute("data-browsing", "false");
        const areaTrackText = await nowPlaying.innerText();

        // 1. Pressing real "." steps the Music Box to a browsed track (data-browsing="true").
        await page.keyboard.press("Period");
        await step(page, 2);
        await expect(nowPlaying).toHaveAttribute("data-browsing", "true");
        const firstBrowsedText = await nowPlaying.innerText();
        expect(firstBrowsedText).not.toBe(areaTrackText);

        // 2. Focus .journal-jukebox: repeating ArrowRight is absorbed and MUST NOT skip tracks,
        //    while fresh ArrowRight advances cleanly to the next track!
        const repeatPrevented = await page.evaluate(() => {
          const box = document.querySelector<HTMLElement>(".journal-jukebox");
          if (box === null) return false;
          box.focus();
          const ev = new KeyboardEvent("keydown", {
            key: "ArrowRight",
            code: "ArrowRight",
            repeat: true,
            bubbles: true,
            cancelable: true,
          });
          box.dispatchEvent(ev);
          return ev.defaultPrevented;
        });
        expect(repeatPrevented).toBe(true);
        await step(page, 2);
        await expect(nowPlaying).toHaveText(firstBrowsedText);
        await expect(nowPlaying).toHaveAttribute("data-browsing", "true");

        await page.keyboard.press("ArrowRight");
        await step(page, 2);
        const secondBrowsedText = await nowPlaying.innerText();
        expect(secondBrowsedText).not.toBe(firstBrowsedText);
        await expect(nowPlaying).toHaveAttribute("data-browsing", "true");

        // 3. Control+KeyR MUST NOT reset the Music Box (browser-reload chord stays untouched),
        //    while unmodified KeyR resets immediately back to Area Auto-Music!
        await page.keyboard.press("Control+KeyR");
        await step(page, 2);
        await expect(nowPlaying).toHaveAttribute("data-browsing", "true");
        await expect(nowPlaying).toHaveText(secondBrowsedText);

        await page.keyboard.press("KeyR");
        await step(page, 2);
        await expect(nowPlaying).toHaveAttribute("data-browsing", "false");
        await expect(nowPlaying).toHaveText(areaTrackText);

        expect(errors).toEqual([]);
      },
    );
  },
);
