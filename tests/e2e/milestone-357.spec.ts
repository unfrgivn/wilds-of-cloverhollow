import { expect, test, type Page } from "@playwright/test";
import { longFlowTimeout, openHarness, resetPaused, step } from "./helpers";

async function dispatchMediaKey(
  page: Page,
  key: "MediaTrackNext" | "MediaTrackPrevious",
): Promise<void> {
  await page.evaluate((mediaKey) => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: mediaKey,
        code: mediaKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, key);
  await step(page, 2);
}

test.describe(
  "Milestone 357: Photo Digit1-4/[/]/KeyB & Journal OPTIONS Music Box Shortcuts (E19CF)",
  () => {
    test.setTimeout(longFlowTimeout);

    test(
      "Photo Mode switches frames with Digit1-4, steps sky with [/], and exits with KeyB",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-weather");
        });
        await resetPaused(page, "plaza");
        await step(page, 2);

        const html = page.locator("html");
        const toast = page.locator(".photo-toast");
        const readFrame = (): Promise<string | null> =>
          page.evaluate(() => localStorage.getItem("cloverhollow-postcard-frame"));

        // Enter Photo Mode via real KeyP.
        await page.keyboard.press("KeyP");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "on");

        // Digit3 -> Starlight Night ("starlight").
        await page.keyboard.press("Digit3");
        await step(page, 1);
        await expect.poll(readFrame).toBe("starlight");
        await expect(toast).toContainText("Frame · Starlight Night");

        // Digit2 -> Clover Meadow ("meadow").
        await page.keyboard.press("Digit2");
        await step(page, 1);
        await expect.poll(readFrame).toBe("meadow");
        await expect(toast).toContainText("Frame · Clover Meadow");

        // BracketRight (]) cycles Photo Sky Weather forward cleanly.
        await page.keyboard.press("]");
        await step(page, 1);
        await expect(toast).toContainText("Sky ·");
        const weatherAfterNext = await toast.textContent();

        // BracketLeft ([) steps Photo Sky Weather back cleanly.
        await page.keyboard.press("[");
        await step(page, 1);
        await expect(toast).toContainText("Sky ·");
        const weatherAfterPrev = await toast.textContent();
        expect(weatherAfterPrev).not.toBe(weatherAfterNext);

        // KeyB exits Photo Mode cleanly.
        await page.keyboard.press("KeyB");
        await step(page, 2);
        await expect(html).toHaveAttribute("data-photo", "off");

        await page.evaluate(() => {
          localStorage.removeItem("cloverhollow-postcard-frame");
          localStorage.removeItem("cloverhollow-weather");
        });
        expect(errors).toEqual([]);
      },
    );

    test(
      "Journal OPTIONS Music Box steps tracks via real Period/Comma and hardware media keys",
      { tag: "@smoke" },
      async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "plaza");
        await step(page, 2);

        const readTrack = (): Promise<string | null> =>
          page.evaluate(() => window.__cloverhollow?.sound.music().track ?? null);

        // Open Journal -> flip to OPTIONS spread.
        await page.keyboard.press("j");
        await step(page, 2);
        const book = page.locator(".journal-book");
        await expect(book).toHaveAttribute("data-journal-page", "notes");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        const nowPlaying = page.locator(".journal-now-playing");
        await expect(nowPlaying).toHaveText("♫ Cloverhollow Town");
        const track0 = await readTrack();
        expect(track0).toBe("home");

        // Real Period (.) steps Music Box forward -> track1.
        await page.keyboard.press(".");
        await step(page, 2);
        await expect.poll(readTrack).not.toBe(track0);
        const track1 = await readTrack();
        await expect(nowPlaying).not.toHaveText("♫ Cloverhollow Town");

        // Hardware MediaTrackNext steps forward again -> track2.
        await dispatchMediaKey(page, "MediaTrackNext");
        await expect.poll(readTrack).not.toBe(track1);
        const track2 = await readTrack();
        expect(track2).not.toBe(track0);

        // Real Comma (,) steps back -> track1.
        await page.keyboard.press(",");
        await step(page, 2);
        await expect.poll(readTrack).toBe(track1);

        // Hardware MediaTrackPrevious steps back -> track0 ("home").
        await dispatchMediaKey(page, "MediaTrackPrevious");
        await expect.poll(readTrack).toBe(track0);
        await expect(nowPlaying).toHaveText("♫ Cloverhollow Town");

        // Close Journal cleanly.
        await page.keyboard.press("j");
        await step(page, 2);
        await expect(book).toBeHidden();
        expect(errors).toEqual([]);
      },
    );
  },
);
