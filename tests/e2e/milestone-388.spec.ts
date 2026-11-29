import { expect, test } from "@playwright/test";
import { openHarness, resetPaused, step } from "./helpers";

test.describe(
  "Milestone 388: W3C ARIA 1.2 Slider PageUp/PageDown & Bubble-Isolation (E19CZ)",
  () => {
    test(
      "adjusts Journal volume & music sliders via PageDown/PageUp/Home/End without flipping pages",
      { tag: "@smoke" },
      async ({ page }) => {
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));

        await openHarness(page);
        await resetPaused(page, "plaza");

        // Open Journal -> lands on NOTES page.
        await page.keyboard.press("j");
        await step(page, 2);
        const book = page.locator(".journal-book");
        await expect(book).toBeVisible();
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        // 1. Focus header .journal-volume-slider on NOTES: PageDown & PageUp adjust without flip.
        const notesVolume = page.locator(".journal-volume-slider");
        await expect(notesVolume).toBeVisible();
        await notesVolume.focus();
        await page.keyboard.press("End");
        await expect(notesVolume).toHaveAttribute("aria-valuenow", "100");
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        await page.keyboard.press("PageDown");
        await expect(notesVolume).toHaveAttribute("aria-valuenow", "75");
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        await page.keyboard.press("PageUp");
        await expect(notesVolume).toHaveAttribute("aria-valuenow", "100");
        await expect(book).toHaveAttribute("data-journal-page", "notes");

        // Modifier chord (Control+PageDown) must NOT alter volume.
        await page.keyboard.press("Control+PageDown");
        await expect(notesVolume).toHaveAttribute("aria-valuenow", "100");

        // 2. Navigate to Journal OPTIONS tab.
        await page.locator(".journal-options-tab").click();
        await expect(book).toHaveAttribute("data-journal-page", "options");

        // 3. Focus OPTIONS Sound Effects slider: PageDown lowers (100 -> 75), PageUp raises back.
        const sfxSlider = page.locator(".journal-opt-sfx-slider");
        await expect(sfxSlider).toBeVisible();
        await sfxSlider.focus();
        await expect(sfxSlider).toHaveAttribute("aria-valuenow", "100");

        await page.keyboard.press("PageDown");
        await expect(sfxSlider).toHaveAttribute("aria-valuenow", "75");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        await page.keyboard.press("PageUp");
        await expect(sfxSlider).toHaveAttribute("aria-valuenow", "100");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        // 4. Focus OPTIONS Music slider: Home -> PageUp -> End steps 25 -> 50 -> 100 on OPTIONS.
        const musicSlider = page.locator(".journal-music-slider");
        await expect(musicSlider).toBeVisible();
        await musicSlider.focus();

        await page.keyboard.press("Home");
        await expect(musicSlider).toHaveAttribute("aria-valuenow", "25");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        await page.keyboard.press("PageUp");
        await expect(musicSlider).toHaveAttribute("aria-valuenow", "50");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        await page.keyboard.press("End");
        await expect(musicSlider).toHaveAttribute("aria-valuenow", "100");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        // Restore default music level (75%) via PageDown while staying on OPTIONS.
        await page.keyboard.press("PageDown");
        await expect(musicSlider).toHaveAttribute("aria-valuenow", "75");
        await expect(book).toHaveAttribute("data-journal-page", "options");

        expect(pageErrors).toEqual([]);
      },
    );
  },
);
